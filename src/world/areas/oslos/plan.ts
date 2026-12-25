/**
 * Oslo S and its railway yard: tracks, platforms, cuttings, the lie of the land and the bridges over it. No graphics: the worker that makes
 * the ground, the van, the walker and the tests ask the same questions as the models. The tracks here are scenery and no part of the tram's net.
 */
import type { DeckPlan, Pier, Spot3 } from '../../decks';
import { FENCES, HELD, LEVEL, MOUTHS, PITS, PLATFORMS, PORTALS, TRACKS } from './survey';

export type Spot2 = readonly [x: number, z: number];
const rows = (s: string): string[] => s.trim().split('\n');
const spots = (s: string): Spot3[] => s.split(' ').map((q) => q.split(',').map(Number) as unknown as Spot3);

/** A track or a wall as a line with lengths along it. */
export interface Track { p: readonly Spot3[]; /** Metres along at every point. */ s: readonly number[]; length: number; held: readonly number[] }
export interface Pose { x: number; y: number; z: number; dx: number; dz: number }
const held = rows(HELD).map((r) => (r === '-' ? [] : r.split(' ').map(Number)));
export const RAILWAY: readonly Track[] = rows(TRACKS).map((r, i) => {
  const p = spots(r), s = [0];
  for (let k = 1; k < p.length; k++) s.push(s[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
  return { p, s, length: s[s.length - 1], held: held[i] };
});
/** A place along a track. Beyond its ends it goes straight on. */
export function along(t: Track, s: number): Pose {
  let i = 1; while (i < t.p.length - 1 && t.s[i] < s) i++;
  const a = t.p[i - 1], b = t.p[i], l = t.s[i] - t.s[i - 1] || 1, u = (s - t.s[i - 1]) / l;
  return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l };
}

const CELL = 12, grid = new Map<string, number[]>(), cell = (x: number, z: number): string => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
RAILWAY.forEach((t, n) => { for (let i = 1; i < t.p.length; i++) {
  const [ax, az] = t.p[i - 1], [bx, bz] = t.p[i], seen = new Set<string>(), m = Math.ceil(Math.hypot(bx - ax, bz - az) / 6) || 1;
  for (let k = 0; k <= m; k++) seen.add(cell(ax + ((bx - ax) * k) / m, az + ((bz - az) * k) / m));
  for (const k of seen) { const l = grid.get(k); if (l) l.push(n, i); else grid.set(k, [n, i]); }
} });
/** The nearest track within 12 m or so: how far off, and how high its rails are there. */
export function rail(x: number, z: number, except?: number): { d: number; y: number; track: number } | undefined {
  let best: { d: number; y: number; track: number } | undefined;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const l = grid.get(cell(x + a * CELL, z + b * CELL)); if (!l) continue;
    for (let k = 0; k < l.length; k += 2) {
      if (l[k] === except) continue;
      const { p } = RAILWAY[l[k]], q = p[l[k + 1] - 1], r = p[l[k + 1]], ux = r[0] - q[0], uz = r[1] - q[1], t = Math.max(0, Math.min(1, ((x - q[0]) * ux + (z - q[1]) * uz) / (ux * ux + uz * uz || 1))), d = Math.hypot(q[0] + ux * t - x, q[1] + uz * t - z);
      if (!best || d < best.d) best = { d, y: q[2] + (r[2] - q[2]) * t, track: l[k] };
    }
  }
  return best;
}
/** Nobody makes up houses or trees here. */
export const yard = (x: number, z: number): boolean => x > 1400 && x < 2500 && z > 740 && z < 1910 && (rail(x, z)?.d ?? 99) < 6;

// ---------- the land ----------
/** Heights at points of the map's 10 m grid, where the map has them too coarse: by "x,z" in tens of metres. */
const LAND = new Map<number, number>(), spot = (a: number, b: number): number => a * 1000 + b;
for (const r of rows(LEVEL)) {
  const [z, list] = r.split(': '); let x = 0;
  for (const w of list.split(' ')) if (w[0] === '@') x = Number(w.slice(1)); else LAND.set(spot(x++, Number(z)), Number(w) / 100);
}
/** Puts the railway yard into the heights of a chunk whose corner is at (x0, z0). */
export function level(h: Float32Array, n: number, x0: number, z0: number, size: number): void {
  const step = size / n;
  if (step !== 10 || x0 > 2500 || z0 > 2000 || x0 + size < 1400 || z0 + size < 700) return;
  for (let b = 0, k = 0; b <= n; b++) for (let a = 0; a <= n; a++, k++) { const y = LAND.get(spot(x0 / 10 + a, z0 / 10 + b)); if (y !== undefined) h[k] = y; }
}

/** Cuttings with walls: half as wide as this, and open to the sky. */
export const PIT = 2.7;
/** They go on a little along their tracks at both ends, as the ground falls away slower than the map's 10 m grid tells. */
export const pits: readonly (readonly Spot3[])[] = rows(PITS).map(spots).map((p) => {
  const on = (q: Spot3, back: Spot3): Spot3[] => { const r = rail(q[0], q[1]); if (!r || r.d > 0.6) return []; const t = RAILWAY[r.track]; let s = 0, d = Infinity; for (let i = 0; i <= t.length; i += 0.5) { const a = along(t, i), e = Math.hypot(a.x - q[0], a.z - q[1]); if (e < d) { d = e; s = i; } } const a = along(t, s), way = (q[0] - back[0]) * a.dx + (q[1] - back[1]) * a.dz > 0 ? 1 : -1; return [4, 8, 12].filter((k) => s + k * way > 0 && s + k * way < t.length).map((k) => { const b = along(t, s + k * way); return [b.x, b.z, b.y]; }); };
  return [...on(p[0], p[1]).reverse(), ...p, ...on(p[p.length - 1], p[p.length - 2])];
});
const side = (p: readonly Spot3[], i: number, o: number): [number, number] => {
  const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [p[i][0] - ((b[1] - a[1]) / l) * o, p[i][1] + ((b[0] - a[0]) / l) * o];
};
/** Where the ground is cut away over them, as outlines of x, z pairs, a piece at a time. */
export const CUTOUT: readonly number[][] = pits.flatMap((p) => p.slice(1).map((_, i) => [...side(p, i, -PIT), ...side(p, i, PIT), ...side(p, i + 1, PIT), ...side(p, i + 1, -PIT)]));
export { side as beside };
/** The tracks as x, z pairs, for painting ballast on the ground around them. */
export const BALLAST: readonly number[][] = RAILWAY.map((t) => t.p.flatMap((q) => [q[0], q[1]]));

export interface Mouth { x: number; z: number; y: number; dx: number; dz: number }
export const mouths: readonly Mouth[] = rows(MOUTHS).map((r) => { const [x, z, y, dx, dz] = r.split(',').map(Number); return { x, z, y, dx, dz }; });
/** Cross-beams of the overhead line: both masts, and the rails below. */
export const portals: readonly { a: Spot2; b: Spot2; y: number }[] = rows(PORTALS).map((r) => { const [a, b, y] = r.split(' '); return { a: a.split(',').map(Number) as unknown as Spot2, b: b.split(',').map(Number) as unknown as Spot2, y: Number(y) }; });
/** High fences of wire that keep people and cars off the railway. */
export const fences: readonly (readonly Spot2[])[] = [FENCES, `
1636,858.5 1633.2,858.4
1756,1085.6 1749.4,1086.3 1748.5,1085.5
1862.1,960 1852,955.2
1418.8,951.1 1428.5,949.1
2194.2,1324 2201,1338 2211,1337 2219,1331 2222.4,1328
2237.8,1168 2280,1178.2
2428,1229.9 2452,1238.3
2460.4,1268 2476,1273.5
2176.9,1584 2173.8,1584
2160.7,1596 2157.9,1596.6
2178.7,1628 2192,1640.9
2192,1612.2 2203.8,1632.4
2028,1786.2 1989.7,1818.3 1951.5,1850.6 1913.5,1883.1 1893,1898`].flatMap(rows).map((r) => r.split(' ').map((q) => q.split(',').map(Number) as unknown as Spot2)); // what is written here closes the gaps at bridges and over tunnels
/** The contact wire over the rails, and the one it hangs from. */
export const CONTACT = 5.35, CARRIER = 6.55;

// ---------- platforms ----------
export interface Section { l: Spot2; r: Spot2; y: number; /** Metres from its western end. */ s: number }
export interface Stage { name: string; sections: readonly Section[]; length: number; /** Stairs down to the passages under the tracks. */ stairs: readonly (readonly Spot2[])[] }
export const STAGES: readonly Stage[] = rows(PLATFORMS).map((r) => {
  const [name, list, holes] = r.split('|'); let s = 0, last: readonly number[] | undefined;
  const sections = list.split(' ').map((q) => { const c = q.split(',').map(Number), m = [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2]; if (last) s += Math.hypot(m[0] - last[0], m[1] - last[1]); last = m; return { l: [c[0], c[1]] as const, r: [c[2], c[3]] as const, y: c[4], s }; });
  return { name, sections, length: s, stairs: holes ? holes.split(';').map((h) => h.split(' ').map((q) => q.split(',').map(Number) as unknown as Spot2)) : [] };
}).sort((a, b) => parseInt(a.name) - parseInt(b.name));
const within = (p: readonly Spot2[], x: number, z: number): boolean => { let odd = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd; return odd; };

/** The open hall behind the buffers of tracks 13 to 19, where one walks from platform to platform. Its floor ends in a ramp up to the street in the south. */
export const HALL = { y: 3.75, p: [[1437.5, 887.5], [1446.1, 891.3], [1418.8, 951.1], [1413.8, 961.7], [1405, 957.5], [1410, 946.8]] as readonly Spot2[], ramp: { from: [1423.5, 936.5] as Spot2, dx: -0.4224, dz: 0.9064, length: 21, rise: 0.95 } };
export function hall(x: number, z: number): number | undefined {
  if (!within(HALL.p, x, z)) return undefined;
  const { from, dx, dz, length, rise } = HALL.ramp, s = (x - from[0]) * dx + (z - from[1]) * dz;
  return HALL.y + rise * Math.max(0, Math.min(1, s / length));
}
/** Posts across the foot of the ramp: people get between them, the van does not. */
export const BOLLARDS: readonly Spot2[] = Array.from({ length: 7 }, (_, i) => { const [a, b] = [HALL.p[3], HALL.p[4]], t = (i + 0.5) / 7; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; });
/** The ways from there on to the platforms: from the hall to the first cross-section of each. */
export const BRIDGES: readonly { from: Spot2; to: Spot2; half: number; y0: number; y1: number }[] = STAGES.filter((s) => parseInt(s.name) > 10).map(({ sections: [a] }) => {
  const x = (a.l[0] + a.r[0]) / 2, z = (a.l[1] + a.r[1]) / 2, w = Math.hypot(a.r[0] - a.l[0], a.r[1] - a.l[1]), off = (x - 1437.5) * 0.9064 + (z - 887.5) * 0.4224;
  return { from: [x - 0.9064 * (off - 8), z - 0.4224 * (off - 8)] as const, to: [x, z] as const, half: Math.min(3, w / 2 - 0.6), y0: HALL.y, y1: a.y };
});
/** The floor under somebody on foot: a platform, the hall or the ways between them. */
export function floor(x: number, z: number): number | undefined {
  if (x < 1400 || x > 1960 || z < 780 || z > 1130) return undefined;
  for (const { sections: l } of STAGES) for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i];
    if (x < Math.min(a.l[0], a.r[0]) - 1 || x > Math.max(b.l[0], b.r[0]) + 1 || !within([a.l, b.l, b.r, a.r], x, z)) continue;
    const m = [(a.l[0] + a.r[0]) / 2, (a.l[1] + a.r[1]) / 2], n = [(b.l[0] + b.r[0]) / 2, (b.l[1] + b.r[1]) / 2], ux = n[0] - m[0], uz = n[1] - m[1];
    return a.y + (b.y - a.y) * Math.max(0, Math.min(1, ((x - m[0]) * ux + (z - m[1]) * uz) / (ux * ux + uz * uz)));
  }
  const h = hall(x, z); if (h !== undefined) return h;
  for (const { from: f, to: t, half, y0, y1 } of BRIDGES) {
    const ux = t[0] - f[0], uz = t[1] - f[1], l = Math.hypot(ux, uz), s = ((x - f[0]) * ux + (z - f[1]) * uz) / l, o = ((z - f[1]) * ux - (x - f[0]) * uz) / l;
    if (s > -0.5 && s < l + 0.5 && Math.abs(o) < half) return y0 + (y1 - y0) * Math.max(0, Math.min(1, s / l));
  }
  return undefined;
}

// ---------- bridges ----------
const lamps = (from: number, to: number, step: number, at: number): [number, number][] => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => [from + i * step, at]);
const pair = (at: readonly number[], ...s: number[]): Pier[] => s.map((q) => ({ s: q, at, size: 0.6, head: 0.8 }));
const open: Pick<DeckPlan, 'abut' | 'thick'> = { abut: [false, false], thick: 1.3 };

/** Nylandsbrua goes over all the platforms. Its columns stand on them, in the middle. */
const nyland: DeckPlan = {
  name: 'Nylandsbrua', rails: ['bars', 'bars'], thick: 1.3, abut: [false, true], knot: true,
  line: [[1658, 737, 10.1], [1655, 757, 10.4], [1651.7, 795, 10.8], [1648.2, 842, 11.8], [1638.5, 888, 12.3], [1628, 918, 12.45], [1616.3, 950, 12.5], [1597.7, 1000, 11.75], [1581, 1045.5, 9], [1573.5, 1066, 7.6], [1563.8, 1092, 5.6], [1558.5, 1106, 4.7], [1553.5, 1119, 4.15]],
  half: [[0, 12.5, 10], [20, 11, 11], [58, 10.3, 10.3], [300, 10.4, 10.4], [400, 9.5, 9.5]], span: [0, 356], solid: [[356, 400]],
  marks: [{ at: -8.2, w: 0.15 }, { at: -4.9, dash: [3, 6] }, { at: -1.5, w: 0.15 }, { at: 1.5, w: 0.15 }, { at: 4.7, dash: [3, 6] }, { at: 7.6, w: 0.15 }],
  lamps: lamps(15, 345, 30, 0),
};
/**
 * Where Nylandsbrua comes up to the roundabout it widens, and its carriageways part: the one out of the roundabout comes past the end of the
 * slip road from Vaterland, which it meets without a railing between them, and the one into it bends east. It ends inside the roundabout, as
 * the other roads up there do, and its last metres go straight on as Nylandsbrua begins.
 */
const neck: DeckPlan = {
  name: 'Nylandsbrua towards the roundabout', rails: ['bars', 'bars'], thick: 1.3, abut: [false, false], knot: true,
  line: [[1664.15, 712.85, 9.3], [1662.37, 717.52, 9.46], [1660.87, 722.29, 9.62], [1659.67, 727.14, 9.78], [1658.76, 732.06, 9.94], [1658, 737, 10.1]],
  half: [[0, 15.3, 15.4], [4, 14.9, 12.2], [8, 14.4, 9.3], [12, 13.9, 7.1], [16, 13.4, 5.2], [20, 12.9, 3.7], [25, 12.5, 2.4]],
  marks: [{ at: -8.2, w: 0.15, from: 6 }, { at: -4.9, dash: [3, 6], from: 7 }, { at: -1.5, w: 0.15, from: 6 }, { at: 1.5, w: 0.15, from: 6 }],
};
/** The roundabout, round and closed. It is as high as the roads that run into it where they do. */
const ringed: Spot3[] = [[1655.2, 700, 9.3], [1657.6, 705.5, 9.35], [1662.5, 711, 9.4], [1671, 714, 9.3], [1680, 713, 9.15], [1687.5, 709, 8.9], [1693, 703.5, 8.8], [1696, 696.5, 8.85], [1696, 689, 9.05], [1692.5, 682.5, 9.2], [1686, 678.5, 9.3], [1678, 677, 9.3], [1670, 679, 9.3], [1662.5, 683.5, 9.25], [1657, 691, 9.25], [1655.2, 700, 9.3]];
const round: DeckPlan = { ...open, name: 'Roundabout on Nylandsbrua', line: ringed, half: [8, 5.5], rails: ['none', 'bars'], knot: true, island: 0.6, marks: [{ at: 5, w: 0.15 }, { at: 0, dash: [1, 3] }], piers: [8, 30, 52, 74, 96, 118].map((s) => ({ s, at: [2], size: 0.7 })) };
const north: DeckPlan = {
  name: 'Nylandsveien', rails: ['bars', 'bars'], thick: 1.2, abut: [false, true], knot: true, half: [[0, 10, 8], [6, 14, 15], [25, 13.2, 13.2], [230, 13, 13]], span: [0, 186], solid: [[186, 222]],
  line: [[1685.5, 674, 9.3], [1690.5, 655, 9.7], [1698, 637, 10.1], [1708, 614, 10.5], [1718, 592, 10.75], [1732, 562, 10.6], [1742, 540, 9.9], [1751, 520, 9], [1758.5, 503.5, 7.9], [1764, 491, 6.8], [1770, 477, 5.7]],
  marks: [{ at: -9.4, w: 0.15 }, { at: -5.2, dash: [3, 6] }, { at: -1.6, w: 0.15 }, { at: 1.6, w: 0.15 }, { at: 5.2, dash: [3, 6] }, { at: 9.4, w: 0.15 }], piers: pair([-9, 0, 9], 30, 54, 78, 102, 138, 162), lamps: lamps(30, 180, 30, 0),
};
const west: DeckPlan = { name: 'Nylandsbrua towards Vaterland', rails: ['bars', 'bars'], thick: 1.1, abut: [false, true], knot: true, half: [[0, 6, 4.5], [6, 5.9, 8], [40, 5.5, 8], [80, 5, 5]], span: [0, 62], solid: [[62, 104]], line: [[1659, 683, 9.25], [1653, 682.8, 9.2], [1646, 682.5, 8.75], [1630, 680.5, 7.8], [1616, 679.5, 7.1], [1604, 680.5, 6.4], [1592, 685, 5.5], [1583.5, 692, 4.7], [1577, 701.5, 4], [1574, 710, 3.62]], marks: [{ at: 0, dash: [3, 6] }], piers: pair([0, 5], 22, 44), lamps: lamps(12, 92, 27, 7) };
const slip: DeckPlan = { ...open, name: 'Slip road on Nylandsbrua', rails: ['bars', 'bars'], knot: true, half: [[0, 4, 4], [17, 4, 4], [23, 8.5, 4], [33, 8.5, 4], [36, 6.5, 4], [41.5, 6.3, 4], [44.5, 4, 4]], line: [[1618, 682, 7.25], [1629, 686.5, 7.8], [1638, 693.5, 8.45], [1644, 703, 9.15], [1648, 715, 9.48], [1650.5, 727, 9.82], [1652, 738, 10.1]], piers: [{ s: 30, at: [0], size: 0.6 }] };
const east: DeckPlan = { name: 'Nylandsbrua towards Schweigaards gate', rails: ['bars', 'bars'], thick: 1.1, abut: [false, true], knot: true, half: [7.5, 6.5], span: [0, 72], solid: [[72, 138]], line: [[1693, 702, 8.8], [1700.5, 704, 8.75], [1708, 706, 8.3], [1722, 709.8, 7.4], [1745, 716, 6.3], [1760, 720, 5.6], [1777, 725, 4.8], [1791, 729, 4.25], [1805, 733, 3.75], [1818, 737, 3.33]], marks: [{ at: -0.4, dash: [3, 6] }, { at: 4, w: 0.15 }], piers: pair([-4, 4], 24, 48), lamps: lamps(10, 126, 29, -7) };

/** Akrobaten, for people on foot, hangs from a truss along its eastern side (bridges.ts). */
export const akrobaten: DeckPlan = { name: 'Akrobaten', foot: true, thick: 0.6, beam: 0.2, half: [3, 3], rails: ['none', 'none'], abut: [false, false], line: [[1813, 914, 11.2], [1801, 938.8, 11.15], [1768, 1007, 11], [1735, 1075.2, 10.7], [1723, 1100, 10.5]] };
const stepsN: DeckPlan = { name: 'Stairs to Akrobaten from Schweigaards gate', foot: true, thick: 0.35, beam: 0.1, half: [2, 2], rails: ['bars', 'bars'], abut: [false, false], line: [[1814.2, 911.6, 11.2], [1819, 908, 9.4], [1833, 897.6, 2.95]] };
const stepsS: DeckPlan = { name: 'Stairs to Akrobaten from Dronning Eufemias gate', foot: true, thick: 0.35, beam: 0.1, half: [2.8, 2.8], rails: ['bars', 'bars'], abut: [false, false], line: [[1722.5, 1101, 10.5], [1720.5, 1105.2, 9.4], [1713.2, 1120.3, 5.3]] };

/** Nordenga bru carries Østre tangent from Schweigaards gate to Dronning Eufemias gate, with a truss along its inner side. */
export const nordenga: DeckPlan = {
  name: 'Nordenga bru', rails: ['screen', 'bars'], thick: 1.4, half: [5.6, 5.6], span: [56, 331], solid: [[0, 56], [331, 398]],
  line: [[1829, 937, 3.64], [1837, 940.6, 3.75], [1846, 945, 4.5], [1858, 950.5, 5.35], [1869, 955.6, 6.1], [1878, 960, 6.8], [1903, 971.9, 8.9], [1929, 984.4, 10.8], [1951.5, 995.5, 12.6], [1963.5, 1002.5, 13.4], [1973.5, 1010.5, 14.1], [1981, 1021.5, 14.7], [1985.5, 1035, 15.2], [1986, 1047, 15.6], [1983, 1061, 15.9], [1977, 1079, 16.3], [1971, 1097, 16], [1962, 1124, 15.1], [1953, 1151, 13.5], [1944, 1178, 11.5], [1940, 1190, 10.6], [1936, 1201, 9.7], [1932, 1212, 8.6], [1927.5, 1226, 7.2], [1923, 1240, 5.9], [1918.5, 1254, 5.25], [1914.5, 1266, 5]],
  marks: [{ at: -5.1, w: 0.15 }, { at: 0, dash: [3, 6] }, { at: 5.1, w: 0.15 }], lamps: lamps(20, 380, 36, -5.3),
};
/** The bridge for people and bicycles beside it, with the ramp that turns back at its northern end. */
export const cycle: DeckPlan = { name: 'Footbridge at Nordenga bru', foot: true, thick: 0.5, beam: 0.15, half: [1.7, 1.7], rails: ['bars', 'bars'], span: [0, 206], solid: [[206, 262]], line: [[2010, 1025.5, 12.8], [2007.3, 1032, 13.2], [2000.5, 1051, 14.6], [1994, 1070.5, 16], [1985, 1098, 16.6], [1978, 1118, 16.1], [1966, 1153, 14.1], [1956, 1183, 11.8], [1947, 1211, 9.6], [1940, 1232, 7.6], [1933, 1253, 5.3], [1928.5, 1267, 4]] };
const turn: DeckPlan = { name: 'Ramp to the footbridge at Nordenga bru', foot: true, thick: 0.4, beam: 0.15, half: [1.5, 1.5], rails: ['bars', 'bars'], span: [0, 108], solid: [[108, 124]], line: [[2008.5, 1023.8, 12.8], [2020, 1028.9, 12.1], [2040, 1037.8, 10.6], [2058, 1045.9, 9.3], [2072, 1052.2, 8.5], [2075.3, 1052.6, 8.4], [2076, 1050.4, 8.3], [2073, 1048, 8.2], [2058, 1041.3, 7.1], [2035, 1031, 5.3], [2021, 1025.1, 3.55]] };
const up: DeckPlan = { name: 'Stairs between Nordenga bru and the footbridge', foot: true, thick: 0.35, beam: 0.1, half: [1.4, 1.4], rails: ['bars', 'bars'], abut: [false, false], line: [[1985.5, 1014.5, 14.2], [1997, 1019.5, 13.3], [2008, 1024.2, 12.8]] };

/** Oslo gate and the tram on Geitabru, over the railway. The tram's own tracks keep their heights, and the road is laid level with them. */
export const geitabru: DeckPlan = { name: 'Geitabru', rails: ['bars', 'bars'], thick: 0.95, half: [[0, 9.8, 9.8], [50, 7, 7]], line: [[2166.3, 1590.2, 14.15], [2180, 1609, 13.72], [2197.5, 1636.5, 13.05]], lamps: [[4, 9.5], [44, 6.8]] };

const decks: readonly DeckPlan[] = [nyland, neck, round, north, west, slip, east, akrobaten, stepsN, stepsS, nordenga, cycle, turn, up, geitabru];

/** Columns under a bridge over the platforms: where its line crosses the middle of each. */
function columns(d: DeckPlan, at: readonly number[], size: Pier['size']): Pier[] {
  const out: Pier[] = []; let s = 0;
  for (let i = 1; i < d.line.length; i++) {
    const a = d.line[i - 1], b = d.line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const { sections: q } of STAGES) for (let k = 1; k < q.length; k++) {
      const m = (c: Section): Spot2 => [(c.l[0] + c.r[0]) / 2, (c.l[1] + c.r[1]) / 2], p = m(q[k - 1]), r = m(q[k]), ux = b[0] - a[0], uz = b[1] - a[1], vx = r[0] - p[0], vz = r[1] - p[1], det = ux * vz - uz * vx, t = ((p[0] - a[0]) * vz - (p[1] - a[1]) * vx) / det, u = ((p[0] - a[0]) * uz - (p[1] - a[1]) * ux) / det;
      if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push({ s: s + l * t, at, size, head: 0.7 });
    }
    s += l;
  }
  return out;
}
/** Columns about so many metres apart, shifted to where none of them comes near a track. `keep` says where else they may not stand. */
function stand(d: DeckPlan, from: number, till: number, gap: number, at: readonly number[], size: Pier['size'], head?: number, keep: (x: number, z: number) => boolean = () => true): Pier[] {
  const out: Pier[] = [], s = [0], l = d.line; for (let i = 1; i < l.length; i++) s.push(s[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
  const good = (q: number): boolean => { let i = 1; while (i < l.length - 1 && s[i] < q) i++; const u = (q - s[i - 1]) / (s[i] - s[i - 1]), a = l[i - 1], b = l[i], m = s[i] - s[i - 1], dx = (b[0] - a[0]) / m, dz = (b[1] - a[1]) / m; return at.every((o) => { const x = a[0] + (b[0] - a[0]) * u - dz * o, z = a[1] + (b[1] - a[1]) * u + dx * o; return (rail(x, z)?.d ?? 9) > 2.7 && keep(x, z); }); };
  for (let q = from; q < till; q += gap) for (const o of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8, 9, -9, 10, -10]) if (q + o > from - 5 && q + o < till && good(q + o)) { out.push({ s: q + o, at, size, head }); break; }
  return out;
}
/** The pillars of Akrobaten: metres along it. */
export const PILLARS = stand(akrobaten, 16, 200, 27, [0], 0.3).map((p) => p.s);
const PIERS: Partial<Record<string, readonly Pier[]>> = {
  [nyland.name]: [...columns(nyland, [-7, 0, 7], 0.55), { s: 33, at: [-8, 0, 8], size: 0.6, head: 0.8 }, { s: 318, at: [-7, 0, 7], size: 0.55, head: 0.8 }],
  [nordenga.name]: stand(nordenga, 70, 325, 30, [-3.2, 3.2], 0.45, 0.9), [cycle.name]: stand(cycle, 14, 204, 24, [0], 0.28), [turn.name]: stand(turn, 12, 106, 16, [0], 0.2),
};
export const OSLOS: readonly DeckPlan[] = decks.map((d) => (PIERS[d.name] ? { ...d, piers: PIERS[d.name] } : d));
