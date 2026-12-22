/**
 * The land where roads cross the metro's open track on bridges (roads.ts), and where paths pass under it in short tunnels (survey.ts UNDERS).
 * Under a road the track runs in a cutting between concrete walls, the abutments of the deck, with Kartverket's land on either side, its
 * own cutting filled in to the foot of the walls; the deck lies on the land at either end. Under the track a path runs in a cutting of its
 * own through the bank, and on through a tunnel under the track, with a portal at each end. No graphics: the worker that makes the ground
 * uses it too.
 */
import { Cut } from '../../cuts/cut';
import { FINE_STEP, Site } from '../../cuts/site';
import { Deck, type Spot3 } from '../../decks';
import { ROADS, type Road } from './roads';
import { UNDERS, type Under } from './survey';

/** The floor of a cutting under the rails, below the ballast that tracks.ts lays. */
const FLOOR = 0.03;
/** How far out from the walls Kartverket's own cutting is filled in, and how far from there the land goes over into Kartverket's. */
const FILL = 7, BLEND = 4;
/** Where a rail is no more than so many metres off along x and along z the land lies at its height, then Kartverket's over BLEND more (as land.ts). */
const LEVEL = 5.5;
/** Room over a path in its tunnel, the roof and the bed of the track over that, and how steep its way down may be where it must be dug down. */
const HEAD = 2.6, ROOF = 0.55, DIG = 0.06, STEEP = 0.08;
/** Kartverket's points along a path no further under the rails than this are on the bank of the track, and those further off than 16 m never. */
const BANK = 2;

type P = { x: number; z: number; y: number };
const points = (l: readonly number[]): P[] => { const o: P[] = []; for (let i = 0; i + 2 < l.length; i += 3) o.push({ x: l[i], z: l[i + 1], y: l[i + 2] }); return o; };
const level = (rails: readonly P[], x: number, z: number): { d: number; y: number } | undefined => {
  let best: { d: number; y: number } | undefined;
  for (const p of rails) { const d = Math.max(Math.abs(p.x - x), Math.abs(p.z - z)); if (d < (best?.d ?? LEVEL + BLEND)) best = { d, y: p.y }; }
  return best;
};

/** Kartverket's land, changed point by point by `shape`, which is given the height there and Kartverket's anywhere. */
class Shaped extends Site {
  constructor(s: { x0: number; z0: number; nx: number; ground: string }, cuts: readonly Cut[], shape: (x: number, z: number, h: number, at: (x: number, z: number) => number) => number) {
    const h = s.ground.trim().split(/\s+/).map((v) => 100 + Number(v) / 100), nx = s.nx, nz = h.length / nx;
    const at = (x: number, z: number): number => {
      const fx = Math.max(0, Math.min(nx - 1.001, (x - s.x0) / FINE_STEP)), fz = Math.max(0, Math.min(nz - 1.001, (z - s.z0) / FINE_STEP)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
      return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + nx] * (1 - u) + h[k + nx + 1] * u) * v;
    };
    const shaped = h.map((y, k) => shape(s.x0 + (k % nx) * FINE_STEP, s.z0 + Math.floor(k / nx) * FINE_STEP, y, at));
    super(s.x0, s.z0, nx, shaped.map((y) => Math.round((y - 100) * 100)).join(' '), cuts);
  }
}

/** The land under a deck: just below its underside over the span, at its road where it lies on the land, and so round its ends. */
function under(d: Deck, x: number, z: number): number | undefined {
  const f = d.find(x, z, d.beam + 1.5); if (f) return d.open(f.s) ? f.y - d.thick - 0.1 : f.y - 0.03;
  for (const s of [0, d.length]) { const q = d.at(s); if (Math.hypot(x - q.x, z - q.z) - Math.max(q.l, q.r) < 5.5) return q.y - 0.03; }
  return undefined;
}

/** One road over the track: its land, the cutting of the track under it, and its deck. */
export interface OverPlace { road: Road; site: Site; cut?: Cut; deck: Deck }

function over(r: Road): OverPlace {
  const deck = new Deck(r.deck), o = r.over;
  if (!o.top) { // high over the track on columns: the map's land, at the road at either end
    const xs = r.deck.line.map((q) => q[0]), zs = r.deck.line.map((q) => q[1]), box = [Math.floor(Math.min(...xs) / 10) * 10 - 20, Math.floor(Math.min(...zs) / 10) * 10 - 20, Math.ceil(Math.max(...xs) / 10) * 10 + 20, Math.ceil(Math.max(...zs) / 10) * 10 + 20] as const;
    return { road: r, site: new Lifted(box, deck), deck };
  }
  // The walls under the deck end just under it: where the deck lies over them, along the cutting, and a little more.
  const line: Spot3[] = r.tracks.line.map(([x, z, y]) => [x, z, y - FLOOR]), probe = new Deck({ name: '', line, half: [r.half, r.half] });
  const under0: number[] = [];
  for (const q of deck.stations) if (deck.open(q.s)) for (const o2 of [-q.l - deck.beam, 0, q.r + deck.beam]) { const f = probe.find(q.x - q.dz * o2, q.z + q.dx * o2, 12); if (f) under0.push(f.s); }
  const a = Math.min(...under0) - 0.5, b = Math.max(...under0) + 0.5;
  const cut = new Cut({ name: `The metro under ${o.name}`, kind: 'plain', line, half: [r.half, r.half], covered: [], inner: 1, clear: 5, meets: true, rail: 'bars', flush: [[-1, a, b], [1, a, b]] });
  const site = new Shaped(o, [cut], (x, z, h, at) => {
    const u = under(deck, x, z); if (u !== undefined) return u;
    // Beside the walls the land comes up to them as it lies further out, where Kartverket's cutting has ended.
    const f = probe.find(x, z, FILL + BLEND + 2); if (!f) return h;
    const q = probe.at(f.s), side = Math.sign(f.side) || 1, w = Math.abs(f.side) - r.half, o2 = side * (r.half + FILL + BLEND), out = Math.max(h, at(q.x - q.dz * o2, q.z + q.dx * o2));
    return w < FILL ? Math.max(out, q.y + 1.2) : h + (out - h) * Math.max(0, 1 - (w - FILL) / BLEND);
  });
  return { road: r, site, cut, deck };
}

/** The map's land, with the ends of a deck that lies on it at its road, and the land going over into the map's a little way round. */
class Lifted extends Site {
  constructor(box: readonly [number, number, number, number], private readonly deck: Deck) {
    const nx = (box[2] - box[0]) / FINE_STEP + 1, nz = (box[3] - box[1]) / FINE_STEP + 1;
    super(box[0], box[1], nx, Array(nx * nz).fill('0').join(' '), []);
  }
  override surface(x: number, z: number, coarse: number): number {
    const d = this.deck, f = d.find(x, z, d.beam + 6);
    if (f && !d.open(f.s)) { const q = d.at(f.s), out = Math.max(0, Math.abs(f.side) - (f.side < 0 ? q.l : q.r) - d.beam); return f.y - 0.03 + (coarse - f.y + 0.03) * Math.min(1, out / 6); }
    for (const s of [0, d.length]) { const q = d.at(s), e = Math.hypot(x - q.x, z - q.z) - Math.max(q.l, q.r); if (e < 8) return q.y - 0.03 + (coarse - q.y + 0.03) * Math.max(0, e / 8); }
    return coarse;
  }
}

/** One path under the track: its land and its cutting with the tunnel in it. */
export interface UnderPlace { under: Under; site: Site; cut: Cut }

function underpass(u: Under): UnderPlace | undefined {
  const rails = u.tracks.flatMap((t) => points(t)), path = points(u.path);
  // The floor: Kartverket's where the path is clear of the bank of the track, carried straight on under it.
  const near = path.map((q) => rails.reduce((m, r) => { const d = Math.hypot(r.x - q.x, r.z - q.z); return d < m.d ? { d, y: r.y } : m; }, { d: Infinity, y: 0 }));
  const kept = path.map((q, k) => (near[k].d > 16 || (near[k].d > 3 && q.y < near[k].y - BANK) ? q.y : undefined));
  const floor = path.map((q, k) => {
    if (kept[k] !== undefined) return q.y;
    let a = k; while (a >= 0 && kept[a] === undefined) a--;
    let b = k; while (b < path.length && kept[b] === undefined) b++;
    const ya = a >= 0 ? kept[a]! : kept[b] ?? q.y, yb = b < path.length ? kept[b]! : ya;
    return a >= 0 && b < path.length ? ya + ((yb - ya) * (k - a)) / (b - a) : ya;
  });
  const smooth = (ys: number[]): void => { const was = [...ys]; ys.forEach((_, k) => { const near = was.slice(Math.max(0, k - 2), k + 3); ys[k] = near.reduce((a, b) => a + b, 0) / near.length; }); };
  smooth(floor); smooth(floor);
  // Dug down where the rails are too low over it, with a ramp to either side.
  let s = 0; const along = path.map((q, k) => (s += k ? Math.hypot(q.x - path[k - 1].x, q.z - path[k - 1].z) : 0));
  const need = path.map((q, k) => Math.max(0, ...rails.filter((r) => Math.hypot(r.x - q.x, r.z - q.z) < 3).map((r) => floor[k] - (r.y - HEAD - ROOF - 0.4))));
  const dug = floor.map((y, k) => y - Math.max(0, ...need.map((n, j) => n - DIG * Math.abs(along[j] - along[k]))));
  smooth(dug);
  // Never steeper than a ramp: from its lowest point under the track outwards, the floor climbs or falls no more than STEEP.
  const low = dug.reduce((m, y, k) => (need[k] > 0 || near[k].d < 4 ? (m < 0 || y < dug[m] ? k : m) : m), -1), from = low < 0 ? dug.indexOf(Math.min(...dug)) : low;
  for (let k = from + 1; k < dug.length; k++) { const d = STEEP * (along[k] - along[k - 1]); dug[k] = Math.max(dug[k - 1] - d, Math.min(dug[k - 1] + d, dug[k])); }
  for (let k = from - 1; k >= 0; k--) { const d = STEEP * (along[k + 1] - along[k]); dug[k] = Math.max(dug[k + 1] - d, Math.min(dug[k + 1] + d, dug[k])); }
  const line: Spot3[] = path.map((q, k) => [q.x, q.z, Math.round(dug[k] * 100) / 100]);
  const half = u.w / 2 + 0.6, probe = new Cut({ name: '', kind: 'path', line, half: [half, half], covered: [], inner: half - 0.1, clear: HEAD, meets: true });
  const shape = (x: number, z: number, h: number): number => {
    const r = level(rails, x, z); if (!r) return h;
    const y = r.y - FLOOR; return r.d < LEVEL ? y : y + ((h - y) * (r.d - LEVEL)) / BLEND;
  };
  // The tunnel: as far either way from the track as the land over it lies high enough over its roof.
  const ground = new Shaped(u, [], (x, z, h) => shape(x, z, h)), deck = probe.deck;
  const mid = deck.find(...nearestOn(rails, line)) ?? deck.at(deck.length / 2);
  const high = (s0: number): boolean => { const q = deck.at(s0); return ground.surface(q.x, q.z, q.y) - q.y > HEAD + ROOF; };
  if (!high(mid.s)) return undefined;
  let a = mid.s, b = mid.s;
  while (a > 1 && high(a - 0.5)) a -= 0.5;
  while (b < deck.length - 1 && high(b + 0.5)) b += 0.5;
  // The cutting to either side takes some of the land off the ends of the tunnel, so they are drawn in till what is left is high enough.
  for (let tries = 0; ; tries++) {
    const cut = new Cut({ name: u.name, kind: 'path', line, half: [half, half], covered: [[a, b]], inner: half - 0.1, clear: HEAD, meets: true, rail: 'bars' });
    const site = new Shaped(u, [cut], (x, z, h) => shape(x, z, h)), low = (s0: number): boolean => { const q = cut.deck.at(s0); return site.surface(q.x, q.z, q.y) - q.y <= HEAD + ROOF; };
    const lowA = [0, 0.5, 1, 1.5, 2, 3].some((d) => low(a + d)), lowB = [0, 0.5, 1, 1.5, 2, 3].some((d) => low(b - d));
    if ((!lowA && !lowB) || tries > 40) return b - a > 6 ? { under: u, site, cut } : undefined;
    if (lowA) a += 0.5;
    if (lowB) b -= 0.5;
  }
}
/** The place where a path crosses the line of the rails nearest it. */
function nearestOn(rails: readonly P[], line: readonly Spot3[]): [number, number] {
  let best = { d: Infinity, x: line[0][0], z: line[0][1] };
  for (const [x, z] of line) for (const r of rails) { const d = Math.hypot(r.x - x, r.z - z); if (d < best.d) best = { d, x, z }; }
  return [best.x, best.z];
}

export const OVER_PLACES: readonly OverPlace[] = ROADS.map(over);
export const UNDER_PLACES: readonly UnderPlace[] = UNDERS.flatMap((u) => underpass(u) ?? []);
