import type { Cell, Face, Point } from '../../landmarks/builder';
import { PLAIN, face, lantern, type Works } from '../karljohan/kit';
import { bench, disc, type Sets } from '../karljohansgate/street';
import type { Built, Height, House } from './houses';
import { STREETS, along } from './line';
import { DECAL } from './textures';

type Spot = readonly [x: number, z: number];
const GRANITE = '#a9a59d', IRON = '#262a2b', STEEL = '#4a4f52', WOOD = '#8a6644';

/** A table outdoors: where, which way its two chairs stand, and the colour of the parasol if it has one. */
export interface Table { x: number; z: number; dx: number; dz: number; css?: string }
/** Parasols where there is room for them: middle of the row, its direction, how many tables and the colour. At Villa Paradiso and the brewery as in photographes, the rest is typical. */
const PARASOLS: readonly [x: number, z: number, dx: number, dz: number, n: number, css: string][] = [
  [1782.4, 30.2, 0.85, 0.53, 5, '#e9dfb8'], [1762.5, -213, 0, 1, 4, '#37474a'], [1694.6, -530.8, 1, 0, 3, '#e4e0d2'],
];
/** Outdoor tables along the front of a house that is a café, two to four of them close to the wall. */
export function tables(h: House, { main: { f, street }, corner }: Built): Table[] {
  if (street < 0 || !h.show?.length || h.show.some((s) => s !== 'cafe' && s !== 'dim') || h.show[0] !== 'cafe') return [];
  const n = Math.min(4, Math.floor(f.len / 4)), out = 0.62, from = corner ? 1 : 1.4;
  return Array.from({ length: n }, (_, i): Table => { const x = from + ((f.len - 2 * from) * (i + 0.5)) / n; return { x: f.u + f.du * x + f.dv * out, z: -(f.v + f.dv * x - f.du * out), dx: f.du, dz: -f.dv }; });
}
export const parasols = (): Table[] => PARASOLS.flatMap(([x, z, dx, dz, n, css]) => Array.from({ length: n }, (_, i): Table => { const k = (i - (n - 1) / 2) * 3.1; return { x: x + dx * k, z: z + dz * k, dx, dz, css }; }));
/** Where one sits at a table and which way one looks. */
export const seats = (t: Table): { x: number; z: number; yaw: number }[] => [-1, 1].map((s) => ({ x: t.x + t.dx * s * 0.72, z: t.z + t.dz * s * 0.72, yaw: Math.atan2(t.dx * s, t.dz * s) }));

export function dressTables(o: Sets, list: readonly Table[], y: Height): void {
  const b = o.summer;
  for (const t of list) {
    const g = y(t.x, t.z), v = -t.z;
    b.lathe('stone', [t.x, v], [[0.2, g + 0.01], [0.03, g + 0.05], [0.03, g + 0.72]], STEEL, 5); b.lathe('stone', [t.x, v], [[0.33, g + 0.71], [0.33, g + 0.745], [0.01, g + 0.75]], WOOD, 8);
    b.lathe('stone', [t.x + t.dx * 0.15, v - t.dz * 0.15], [[0.035, g + 0.75], [0.04, g + 0.84], [0.01, g + 0.841]], '#f2efe8', 5);
    for (const s of [-1, 1]) { // chairs, with their backs away from the table
      const f: Face = { u: t.x + t.dx * s * 0.72 + t.dz * 0.2 * s, v: v - t.dz * s * 0.72 + t.dx * 0.2 * s, du: -t.dz * s, dv: -t.dx * s, len: 0.4 };
      b.bar(f, 0, 0.4, g + 0.4, g + 0.45, -0.2, 0.2, '#b79a6a'); b.bar(f, 0, 0.4, g + 0.6, g + 0.86, -0.22, -0.19, '#b79a6a');
      for (const x of [0.02, 0.35]) { b.bar(f, x, x + 0.03, g, g + 0.86, -0.22, -0.19, IRON); b.bar(f, x, x + 0.03, g, g + 0.4, 0.16, 0.19, IRON); }
    }
    if (t.css) { b.lathe('stone', [t.x, v], [[0.025, g + 0.75], [0.025, g + 2.4]], '#c9c4b6', 4); b.lathe('stone', [t.x, v], [[1.4, g + 2.12], [1.36, g + 2.24], [0.02, g + 2.8]], t.css, 8); b.lathe('stone', [t.x, v], [[0.02, g + 2.72], [1.36, g + 2.14]], t.css, 8, -Math.PI, Math.PI, false, 0.7); }
  }
}

/** A bicycle against its rack, seen from both sides. */
export function bicycle(b: Works, x: number, z: number, g: number, turn: number, css: string): void {
  const c = Math.cos(turn), s = Math.sin(turn), at = (a: number, h: number): Point => [x + c * a, g + h, -(z + s * a)], f: Face = { u: x - c * 0.85, v: -z + s * 0.85, du: c, dv: -s, len: 1.7 };
  for (const a of [0.34, 1.38]) b.panel('decal', f, a - 0.34, a + 0.34, g, g + 0.68, 0, '#ffffff', 1, DECAL.wheel);
  for (const [p, q] of [[[-0.51, 0.34], [-0.15, 0.3]], [[-0.15, 0.3], [-0.28, 0.85]], [[-0.28, 0.78], [0.36, 0.82]], [[-0.15, 0.3], [0.36, 0.74]], [[0.53, 0.34], [0.34, 0.98]], [[-0.51, 0.34], [-0.28, 0.78]]] as [Spot, Spot][]) b.tube([{ p: at(...p), r: 0.018 }, { p: at(...q), r: 0.018 }], css, 4);
  b.box('stone', [x - c * 0.28 - 0.09, -(z - s * 0.28) - 0.07, x - c * 0.28 + 0.09, -(z - s * 0.28) + 0.07], g + 0.87, g + 0.93, '#1c1d1f');
  b.tube([{ p: [x + c * 0.34 + s * 0.24, g + 1, -(z + s * 0.34 - c * 0.24)], r: 0.016 }, { p: [x + c * 0.34 - s * 0.24, g + 1, -(z + s * 0.34 + c * 0.24)], r: 0.016 }], '#2a2c2e', 4);
}
/** Rows of bicycles: the first one, the step to the next, how many, and the way they point. */
export const RACKS: readonly [x: number, z: number, dx: number, dz: number, n: number, turn: number][] = [[1760.4, -281.4, 0.75, 0, 7, 1.57], [1727.5, -537.8, -0.75, 0, 8, 1.57], [1761.6, 1, 0, 0.75, 5, 0]];

/** Fountain, beds, benches and lamps on Olaf Ryes plass: middle of the basin, then the ring of the path. */
export const OLAF = { x: 1693.8, z: -488.4, r: 4.5, ring: 33 };
/** Flower beds between the park and the platform, west and north edge to east and south edge. */
export const BEDS: readonly [x0: number, z0: number, x1: number, z1: number][] = [[1734.2, -508.8, 1736.3, -502.4], [1734.4, -501.8, 1736.5, -495.4], [1734.8, -488, 1736.9, -478.3], [1735.1, -477.8, 1737.3, -471.3], [1735.3, -470.7, 1737.5, -464.2], [1735.4, -463.8, 1737.4, -458]];
export const LAMPS: readonly Spot[] = [...Array.from({ length: 8 }, (_, i): Spot => [OLAF.x + Math.cos(i * 0.785 + 0.42) * 35.4, OLAF.z + Math.sin(i * 0.785 + 0.42) * 35.4]),
  // Birkelunden, from OpenStreetMap
  [1807.4, -865.7], [1817.2, -865.5], [1797.5, -865.4], [1788, -865.3], [1787.5, -889.3], [1777.2, -889.5], [1796.7, -889.4], [1807, -889.2], [1777.2, -904.3], [1777.6, -865], [1765.7, -865.4], [1778.3, -849.8], [1816.5, -923.1], [1776.7, -921.9], [1816.6, -905.4]];
/** Benches: place, the way they look, with 0 to the east and a quarter turn to the south. */
export const BENCHES: readonly [x: number, z: number, look: number][] = [
  ...[0.3, 1.25, 1.9, 2.8, 3.5, -1.2, -1.95].map((a): [number, number, number] => [OLAF.x + Math.cos(a) * 9.2, OLAF.z + Math.sin(a) * 9.2, a + Math.PI]), // between the paths
  ...[0.35, 0.6, 1.1, 2, 2.7, 3.6, -0.5, -1.3, -2].map((a): [number, number, number] => [OLAF.x + Math.cos(a) * 30.6, OLAF.z + Math.sin(a) * 30.6, a + Math.PI]),
  ...[-884.5, -871].flatMap((z): [number, number, number][] => [[1779.6, z, 0], [1812.5, z - 3, Math.PI]]), ...[-855, -842, -830].flatMap((z): [number, number, number][] => [[1775.4, z, 0], [1815.6, z, Math.PI]]), [1791, -860.4, -1.571], [1801, -860.4, -1.571], [1791, -893.4, 1.571], [1801, -893.4, 1.571],
  [1779, -245.6, -1.571], [1787, -244.6, -1.571], [1812, -245, -1.571], [1819, -246.4, -1.571], [1771, -262, 0], [1771, -268, 0],
];

/** Low basin or bed of granite with something in it. */
function kerb(b: Works, u: number, v: number, r: number, g: number, h: number, css = GRANITE, n = 28): void { b.lathe('stone', [u, v], [[r - 0.45, g - 0.3], [r - 0.45, g + h - 0.04], [r - 0.4, g + h], [r - 0.04, g + h], [r, g + h - 0.04], [r, g - 0.6]].reverse() as [number, number][], css, n); }
function box(b: Works, x0: number, z0: number, x1: number, z1: number, y: Height, high: number, css: string): number {
  const g = Math.max(y(x0, z0), y(x1, z0), y(x0, z1), y(x1, z1)), t = g + high, d = 0.22;
  for (const [a, c, e, f] of [[x0, z0, x1, z0 + d], [x0, z1 - d, x1, z1], [x0, z0 + d, x0 + d, z1 - d], [x1 - d, z0 + d, x1, z1 - d]]) b.box('stone', [a, -f, e, -c], g - 0.7, t, css);
  return t;
}
/** A bed full of flowers: a low mound, so that it shows from the side too. */
function flowers(o: Sets, x0: number, z0: number, x1: number, z1: number, t: number): void {
  for (const [b, cell, high] of [[o.warm, DECAL.flowers, 0.34], [o.winter, DECAL.heather, 0.14]] as [Works, Cell, number][]) {
    const w = x1 - x0, d = z1 - z0, nx = Math.max(1, Math.round(w / 2)), nz = Math.max(1, Math.round(d / 2)), e = 0.35, top = t - 0.05 + high, low = t - 0.1;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + e + ((w - 2 * e) * i) / nx, c = x0 + e + ((w - 2 * e) * (i + 1)) / nx, p = z0 + e + ((d - 2 * e) * j) / nz, q = z0 + e + ((d - 2 * e) * (j + 1)) / nz; b.quad('decal', [a, top, -q], [c, top, -q], [c, top, -p], [a, top, -p], '#ffffff', cell); }
    const rim: Point[] = [[x0, low, -z1], [x1, low, -z1], [x1, low, -z0], [x0, low, -z0]], inner: Point[] = [[x0 + e, top, -z1 + e], [x1 - e, top, -z1 + e], [x1 - e, top, -z0 - e], [x0 + e, top, -z0 - e]];
    rim.forEach((r, i) => { const n = Math.max(1, Math.round((i % 2 ? d : w) / 2)), k = (i + 1) % 4, mix = (a: Point, c: Point, s: number): Point => [a[0] + (c[0] - a[0]) * s, a[1], a[2] + (c[2] - a[2]) * s]; for (let j = 0; j < n; j++) b.quad('decal', mix(r, rim[k], j / n), mix(r, rim[k], (j + 1) / n), mix(inner[i], inner[k], (j + 1) / n), mix(inner[i], inner[k], j / n), '#ffffff', [cell[0], cell[1], cell[2], cell[1] + (cell[3] - cell[1]) * 0.3], 0.95); });
  }
}
const WATER = '#5f7f88';

function olaf(o: Sets, y: Height): void {
  const b = o.always, { x, z, r } = OLAF, v = -z, g = y(x, z) + 0.05;
  kerb(b, x, v, r, g, 0.5, '#b2a9a0'); b.lathe('top', [x, v], [[r - 0.4, g + 0.1], [0.01, g + 0.11]], '#7c7f7c', 28);
  o.warm.lathe('stone', [x, v], [[r - 0.42, g + 0.36], [0.01, g + 0.361]], WATER, 28); b.lathe('stone', [x, v], [[0.5, g], [0.45, g + 0.45], [0.12, g + 0.6]], '#8b8f8e', 10);
  for (const a of [0, 0.79, 1.57, 2.36]) { const f: Face = { u: x - Math.cos(a) * 1.3, v: v - Math.sin(a) * 1.3, du: Math.cos(a), dv: Math.sin(a), len: 2.6 }; o.warm.panel('decal', f, 0, 2.6, g + 0.36, g + 6.6, 0, '#ffffff', 1.15, DECAL.jet); }
  b.block([x - r * 0.75, v - r * 0.75, x + r * 0.75, v + r * 0.75], g - 1, g + 0.5);
  for (const [x0, z0, x1, z1] of BEDS) { const t = box(b, x0, z0, x1, z1, y, 0.3, GRANITE); flowers(o, x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2, t); }
  // Eilert Sundt, who wrote about how ordinary people lived: a bust on red granite, at the south end.
  const [bx, bz] = [1694.2, -455], h = y(bx, bz), red = '#8d5a4e', bronze = '#3f4b42';
  b.box('stone', [bx - 0.75, -bz - 0.75, bx + 0.75, -bz + 0.75], h - 0.4, h + 0.35, red); b.box('stone', [bx - 0.45, -bz - 0.45, bx + 0.45, -bz + 0.45], h + 0.35, h + 2.1, red); b.box('stone', [bx - 0.55, -bz - 0.55, bx + 0.55, -bz + 0.55], h + 2.1, h + 2.25, red);
  b.tube([{ p: [bx, h + 2.25, -bz], r: 0.22, r2: 0.16 }, { p: [bx, h + 2.5, -bz], r: 0.36, r2: 0.22 }, { p: [bx, h + 2.72, -bz], r: 0.3, r2: 0.18 }, { p: [bx, h + 2.82, -bz], r: 0.11 }, { p: [bx, h + 2.95, -bz], r: 0.1 }], bronze, 8); b.egg([bx, h + 3.1, -bz], [0.16, 0.22, 0.19], bronze); b.block([bx - 0.7, -bz - 0.7, bx + 0.7, -bz + 0.7], h - 0.5, h + 3);
}

function birkelunden(o: Sets, y: Height): void {
  const b = o.always, [x0, z0, x1, z1] = [1785.4, -887, 1795.3, -868.5], t = box(b, x0, z0, x1, z1, y, 0.42, '#b4aea2'), low = t - 0.42;
  b.flat([x0 + 0.2, -z1 + 0.2, x1 - 0.2, -z0 - 0.2], low + 0.12, '#84857f'); o.warm.quad('stone', [x0 + 0.2, t - 0.12, -z1 + 0.2], [x1 - 0.2, t - 0.12, -z1 + 0.2], [x1 - 0.2, t - 0.12, -z0 - 0.2], [x0 + 0.2, t - 0.12, -z0 - 0.2], WATER, PLAIN);
  for (const z of [-882, -877.7, -873.4]) { b.lathe('stone', [1790.3, -z], [[0.3, low], [0.26, t - 0.02], [0.08, t + 0.04]], '#8b8f8e', 8); for (const a of [0, 1.05, 2.1]) { const f: Face = { u: 1790.3 - Math.cos(a) * 0.5, v: -z - Math.sin(a) * 0.5, du: Math.cos(a), dv: Math.sin(a), len: 1 }; o.warm.panel('decal', f, 0, 1, t - 0.1, t + 2, 0, '#ffffff', 1.1, DECAL.jet); } }
  // Granite steps down to the water on the long sides.
  for (const [a, c] of [[x0 - 0.75, x0], [x1, x1 + 0.75]]) b.box('stone', [a, -z1 + 1, c, -z0 - 1], low - 0.5, low + 0.2, '#b4aea2'); b.block([x0, -z1, x1, -z0], low - 1, t);
  // The round bed to the north.
  const [u, v] = [1796.8, 920.2], g = y(u, -v); kerb(b, u, v, 2.1, g, 0.3, GRANITE, 18); disc(o.warm, 'decal', u, v, g + 0.36, 1.75, DECAL.flowers); disc(o.winter, 'decal', u, v, g + 0.3, 1.75, DECAL.heather);
}

function schous(o: Sets, y: Height): void {
  const b = o.always;
  for (const [x0, x1] of [[1790.5, 1799.5], [1805.5, 1814.5]]) { const t = box(b, x0, -244.6, x1, -241.6, y, 0.5, GRANITE); flowers(o, x0 + 0.2, -244.4, x1 - 0.2, -241.8, t); }
  for (const x of [1795.6, 1809.8]) { const g = y(x, -250.6); lantern(b, x, 250.6, g, 4.2, 5); b.block([x - 0.2, 250.4, x + 0.2, 250.8], g - 0.5, g + 4); }
}

const deck = 8.62;
/** The pavements of Nybrua on both sides of the rails: the ground dips towards the river there. Drawn with the houses, as snow lies on it. */
export function pavements(b: Works): void {
  for (const p of [[[1727.7, 85.5], [1735, 89.4], [1742.4, 75.5], [1747.2, 67.4], [1739.4, 63.2]], [[1758.8, 73.3], [1755.2, 71.5], [1750.5, 78.9], [1742.5, 93.3], [1747, 95.7]]]) { const q = p.map(([x, z]): [number, number] => [x, -z]); b.cap(q, deck + 0.02, '#b3aea5'); b.belt(q, deck - 1, deck + 0.02, 0.01, '#c9c5bc'); }
}
/** Both sides of Nybrua, from south to north: an edge of concrete with dark iron railings on it. */
export const NYBRUA: readonly (readonly [Spot, Spot])[] = [[[1727.7, 85.5], [1739.4, 63.2]], [[1758.8, 73.3], [1747, 95.7]]];
function nybrua(b: Works): void {
  for (const [p, q] of NYBRUA) {
    const f = face([p[0], -p[1]], [q[0], -q[1]]), n = 8;
    b.bar(f, -0.4, f.len + 0.4, deck - 1.3, deck + 0.22, -0.45, 0.12, '#a8a59c'); b.bar(f, -0.4, f.len + 0.4, deck - 0.5, deck - 0.2, 0.1, 0.26, '#b5b2a9');
    for (let i = 0; i < n; i++) { const x0 = (f.len * i) / n, x1 = (f.len * (i + 1)) / n; b.panel('decal', f, x0, x1, deck + 0.24, deck + 1.22, -0.16, '#ffffff', 1, DECAL.rail); }
    for (let i = 0; i <= n; i++) { const x = (f.len * i) / n, big = i % 4 === 0; b.bar(f, x - (big ? 0.3 : 0.05), x + (big ? 0.3 : 0.05), deck + 0.2, deck + (big ? 1.4 : 1.3), big ? -0.45 : -0.21, big ? 0.12 : -0.11, big ? '#a8a59c' : IRON); }
    for (const i of [0, 4, 8]) { const [u, , v] = b.at(f, (f.len * i) / n, 0, -0.16); lantern(b, u, v, deck + 1.7, 2.4, 0); }
    b.prism([b.at(f, 0, 0, -0.45), b.at(f, 0, 0, 0.12), b.at(f, f.len, 0, 0.12), b.at(f, f.len, 0, -0.45)].map(([u, , v]) => [u, v]), deck - 1, deck + 1.25);
  }
}

/** What stands in each part of town: from the river to Schous plass, Olaf Ryes plass, and Birkelunden. */
export function dressPlace(part: number, o: Sets, y: Height): void {
  const b = o.always, here = (z: number): boolean => part === (z > -400 ? 0 : z > -700 ? 1 : 2);
  if (part === 0) { nybrua(b); schous(o, y); } else if (part === 1) olaf(o, y); else birkelunden(o, y);
  for (const [x, z] of LAMPS) if (here(z)) { const g = y(x, z); lantern(b, x, -z, g, 3.6, 0); b.block([x - 0.15, -z - 0.15, x + 0.15, -z + 0.15], g - 0.5, g + 3.6); }
  for (const [x, z, look] of BENCHES) if (here(z)) bench(b, x, z, y(x, z), look - Math.PI / 2, true);
  for (const [x, z, dx, dz, n, turn] of RACKS) if (here(z)) for (let i = 0; i < n; i++) { const u = x + dx * i, w = z + dz * i; bicycle(b, u, w, y(u, w), turn + (i % 3) * 0.04, ['#2f4858', '#8d2f2a', '#3c3f42', '#c9b25a', '#48705a', '#d8d5cc'][(i * 5) % 6]); }
}

/** Rounds for people to stroll: up one side of a pavement and back, between the streets that cross it; `d` metres from the middle of Thorvald Meyers gate, the wall to one side and the rails to the other. */
const PAVEMENTS: readonly [line: number, s0: number, s1: number, d: number, r: number][] = [
  [0, 50, 88, -4.9, 0.2], [0, 104, 128, -4.9, 0.2], [0, 318, 440, -4.9, 0.2], [0, 584, 690, -5.05, 0.2], [0, 704, 796, -4.9, 0.2], [0, 812, 868, -4.9, 0.2],
  [0, 48, 84, 7.1, 1.2], [0, 96, 196, 7.1, 1.2], [0, 318, 428, 4.95, 0.25], [0, 582, 690, 6.7, 1.2], [0, 704, 796, 6.7, 1.2],
  [1, 56, 126, -7.6, 1.3], [1, 146, 240, -7.6, 1.3], [1, 22, 126, 7.6, 1.3], [1, 146, 236, 7.6, 1.3],
];
export const rounds = (): [number, number][][] => [
  ...PAVEMENTS.map(([line, s0, s1, d, r]) => loop(line, s0, s1, d, r)),
  ring(OLAF.x, OLAF.z, OLAF.ring, 1.1), ring(OLAF.x, OLAF.z, 7, 0.8),
  [[1776.6, -806], [1776.6, -938], [1814.4, -938], [1814.4, -806]], [[1781, -862.6], [1812, -862.6], [1812, -864], [1781, -864]], [[1781, -891.2], [1812, -891.2], [1812, -892.4], [1781, -892.4]], [[1772, -247.6], [1785, -251.2], [1818, -250.6], [1822, -248.8], [1806, -247]],
];
const ring = (x: number, z: number, r: number, wide: number): [number, number][] => Array.from({ length: 48 }, (_, i) => { const a = (i / 24) * Math.PI * 2, q = i < 24 ? r + wide : r - wide, t = i < 24 ? a : -a; return [x + Math.cos(t) * q, z + Math.sin(t) * q]; });
/** A long thin loop beside a street. */
function loop(line: number, s0: number, s1: number, d: number, r: number): [number, number][] {
  const out: [number, number][] = [], l = STREETS[line], n = Math.max(1, Math.ceil((s1 - s0) / 12));
  for (const side of [1, -1]) for (let i = 0; i <= n; i++) { const t = side > 0 ? i / n : 1 - i / n, q = along(l, s0 + (s1 - s0) * t, d + side * r); out.push([q.x, q.z]); }
  return out;
}
