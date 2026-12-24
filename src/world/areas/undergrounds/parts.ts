/**
 * Parts the stations underground are put together from: walls and vaults in sheets, round columns, lamps, benches, gates, boards on
 * hangers, escalators and the mouths in the street. Every station draws into a `Rooms` kit; undergrounds.ts makes the meshes.
 * Places are map metres; `f` is a direction along the ground, and what faces somebody faces to the right of it unless it says so.
 */
import { Kind, lamps } from '../../../shade/lamps';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { Faces, SPAN, type Face } from './pictures';

/** What the stations are drawn in without pictures on it: by lamplight only (wall, steel), shining (lamp), and out in the street as well (stone, metal, glass). */
export interface Kit { wall: Mesher; steel: Mesher; lamp: Mesher; stone: Mesher; metal: Mesher; glass: Mesher }
/** Meshers by material. Besides those of Kit, with pictures on them: `tile` (square glazed tiles), `deck` (folded metal), `slab` (stone floor) and `web` (rib with round holes). White where the picture's own colour is wanted. */
export interface Rooms extends Kit { tile: Mesher; deck: Mesher; slab: Mesher; web: Mesher; /** Plain, in the light of its own colour whatever shines on it: ceilings close over lamps. */ lit: Mesher; faces: Faces }
export const rooms = (x: number, z: number): Rooms => ({
  wall: new Mesher(x, z), steel: new Mesher(x, z), lamp: new Mesher(x, z), stone: new Mesher(x, z), metal: new Mesher(x, z), glass: new Mesher(x, z),
  tile: new Mesher(x, z, true), deck: new Mesher(x, z, true), slab: new Mesher(x, z, true), web: new Mesher(x, z, true), lit: new Mesher(x, z), faces: new Faces(x, z),
});
export const MATERIALS = ['wall', 'steel', 'lamp', 'stone', 'metal', 'glass', 'tile', 'deck', 'slab', 'web', 'lit'] as const;
export const triangles = (r: Rooms): number => MATERIALS.reduce((n, k) => n + r[k].idx.length / 3, r.faces.triangles);

export interface Spot { x: number; z: number }
export interface Way { x: number; z: number }
export const WHITE = rgb('#ffffff'), BLACK = rgb('#1b1d20'), STEEL = rgb('#8b9296'), BRUSHED = rgb('#a9aeb0'), WOOD = rgb('#9a7148'), GRANITE = rgb('#8c8d8b'), GLASS = rgb('#a8c2c4');
export const at = (p: Spot, y: number): Vec => [p.x, y, p.z];
export const mix = <P extends Spot>(p: P, q: Spot, t: number): Spot => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
export const toward = (p: Spot, q: Spot): Way & { l: number } => { const x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l, l }; };
/** `a` metres along f from p, and `r` to the right of it. */
export const go = (p: Spot, f: Way, a: number, r = 0): Spot => ({ x: p.x + f.x * a - f.z * r, z: p.z + f.z * a + f.x * r });

/** A flat piece with a picture on it that repeats: `u` and `v` are where its corners a and c lie on it, in metres. The corners go round it; the materials are seen from both sides. */
export function sheet(r: Rooms, kind: keyof typeof SPAN, a: Vec, b: Vec, c: Vec, d: Vec, col: RGB, [u0, v0, u1, v1]: readonly [number, number, number, number]): void {
  const s = SPAN[kind], h = kind === 'web' ? v0 : v0 / s, k = kind === 'web' ? v1 : v1 / s; r[kind].quad(a, b, c, d, col, 255, [u0 / s, h, u1 / s, k]);
}
/** Upright between two places on the ground, plain. */
export const panel = (m: Mesher, p: Spot, q: Spot, y0: number, y1: number, col: RGB): void => m.quad([p.x, y0, p.z], [q.x, y0, q.z], [q.x, y1, q.z], [p.x, y1, p.z], col);
/** The same, tiled. `y0` and `y1` may differ at the two ends: give pairs. */
export function tiled(r: Rooms, p: Spot, q: Spot, y0: number | [number, number], y1: number | [number, number], col: RGB = WHITE): void {
  const [a, b] = typeof y0 === 'number' ? [y0, y0] : y0, [c, d] = typeof y1 === 'number' ? [y1, y1] : y1, l = Math.hypot(q.x - p.x, q.z - p.z);
  sheet(r, 'tile', [p.x, a, p.z], [q.x, b, q.z], [q.x, d, q.z], [p.x, c, p.z], col, [0, 0, l, c - a]);
}
export function triangle(m: Mesher, a: Vec, b: Vec, c: Vec, col: RGB): void { m.quad(a, b, c, c, col); m.idx.length -= 3; }
/** A flat strip from p to q, `wide` across, at heights ya and yb. */
export function band(m: Mesher, p: Spot, q: Spot, ya: number, yb: number, wide: number, col: RGB): void {
  const f = toward(p, q), n = wide / 2, a = go(p, f, 0, n), b = go(q, f, 0, n), c = go(q, f, 0, -n), d = go(p, f, 0, -n); m.quad(at(a, ya), at(b, yb), at(c, yb), at(d, ya), col);
}

/** A round column from y0 to y1, plain in `m`, or tiled if given the kit. */
export function column(to: Mesher | Rooms, p: Spot, y0: number, y1: number, radius: number, col: RGB, sides = 12): void {
  if (to instanceof Mesher) { to.post(p.x, y0, p.z, radius, y1 - y0, col, sides); return; }
  const round = Math.round((2 * Math.PI * radius) / (SPAN.tile / 6)) * (SPAN.tile / 6), first = to.tile.count;
  for (let k = 0; k <= sides; k++) {
    const a = (k / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = (round * k) / sides / SPAN.tile;
    to.tile.vertex(p.x + c * radius, y0, p.z + s * radius, c, 0, s, col, 255, u, 0); to.tile.vertex(p.x + c * radius, y1, p.z + s * radius, c, 0, s, col, 255, u, (y1 - y0) / SPAN.tile);
    if (k) { const i = first + k * 2; to.tile.idx.push(i - 2, i - 1, i, i, i - 1, i + 1); }
  }
}

/** A row of tubes along a line at height ya to yb (their undersides), `long` metres each with gaps between. */
export function tubes(r: Rooms, p: Spot, q: Spot, ya: number, yb: number, { long = 1.5, gap = 0.35, wide = 0.2 } = {}): void {
  const f = toward(p, q), n = Math.max(1, Math.round(f.l / (long + gap))), step = f.l / n;
  for (let i = 0; i < n; i++) {
    const a = mix(p, q, (i * step + gap / 2) / f.l), b = mix(p, q, ((i + 1) * step - gap / 2) / f.l), y = (t: number): number => ya + (yb - ya) * t, y0 = y(i / n), y1 = y((i + 1) / n);
    band(r.lamp, a, b, y0, y1, wide, WHITE);
    for (const s of [-1, 1]) { const c = go(a, f, 0, (s * wide) / 2), d = go(b, f, 0, (s * wide) / 2); r.steel.quad([c.x, y0 - 0.02, c.z], [d.x, y1 - 0.02, d.z], [d.x, y1 + 0.1, d.z], [c.x, y0 + 0.1, c.z], BRUSHED); }
  }
}
/** A round lamp sunk in a ceiling whose underside is at y. */
export function downlight(r: Rooms, p: Spot, y: number, radius = 0.14): void { const n = 8, c = r.lamp.count; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; r.lamp.vertex(p.x + Math.cos(a) * radius, y - 0.015, p.z + Math.sin(a) * radius, 0, -1, 0, WHITE); if (i > 1) r.lamp.idx.push(c, c + i - 1, c + i); } }
/** Light on what is round a place underground: no lamp to be seen. */
export const glow = (p: Spot, y: number, power = 0.8, reach = 1.2): void => lamps.add(p.x, y, p.z, { kind: Kind.tunnel, power, reach });

/** A bench `long` metres along f, its middle at p on a floor at y. `slab` is one along a wall, on brackets. */
export function bench(r: Rooms, p: Spot, f: Way, y: number, long = 1.9, col: RGB = WOOD, slab = false): void {
  r.steel.box(p.x, y + 0.43, p.z, f.x, f.z, slab ? 0.4 : 0.46, 0.06, long, col);
  const n = Math.max(2, Math.round(long / 1.5)); for (let i = 0; i < n; i++) { const q = go(p, f, (-0.5 + (i + 0.5) / n) * long); r.steel.box(q.x, slab ? y + 0.2 : y, q.z, f.x, f.z, 0.34, slab ? 0.23 : 0.43, 0.06, BLACK); }
}
export function bin(r: Rooms, p: Spot, y: number): void { column(r.steel, p, y, y + 0.85, 0.2, STEEL, 8); r.steel.box(p.x, y + 0.85, p.z, 1, 0, 0.36, 0.05, 0.36, BLACK); }

/** A board that hangs across a way under a ceiling at `up`: seen from both sides, along f and against it. Its middle is at height y. */
export function hanging(r: Rooms, p: Spot, f: Way, y: number, up: number, face: Face, wide: number, high: number, back: Face | true = true): void {
  r.steel.box(p.x, y - high / 2 - 0.03, p.z, -f.z, f.x, 0.05, high + 0.06, wide + 0.06, BLACK);
  r.faces.place(face, p.x, y, p.z, -f.x, -f.z, wide, high, back);
  for (const s of [-1, 1]) { const q = go(p, f, 0, s * wide * 0.38); r.steel.box(q.x, y + high / 2, q.z, f.x, f.z, 0.03, Math.max(0.02, up - y - high / 2), 0.03, BLACK); }
}
/** A board flat on a wall: p is on the wall, n the way it faces. */
export function onWall(r: Rooms, p: Spot, n: Way, y: number, face: Face, wide: number, high = 0, frame: RGB = BLACK): void {
  const h = high || wide, f = { x: n.z, z: -n.x }, q = go(p, n, 0.05); if (high) r.steel.box(p.x + n.x * 0.02, y - h / 2 - 0.04, p.z + n.z * 0.02, f.x, f.z, 0.05, h + 0.08, wide + 0.08, frame);
  r.faces.place(face, q.x, y, q.z, n.x, n.z, wide, high);
}

/** Ticket gates across a way, as they stand open today: `n` steel posts a metre apart, the middle of the row at p, for people who walk along f. */
export function gates(r: Rooms, p: Spot, f: Way, y: number, n: number): Spot[] {
  const out: Spot[] = [];
  for (let i = 0; i < n; i++) {
    const q = go(p, f, 0, (i - (n - 1) / 2) * 1.05); out.push(q);
    r.steel.box(q.x, y, q.z, f.x, f.z, 0.24, 0.98, 1.3, BRUSHED); r.steel.box(q.x, y + 0.98, q.z, f.x, f.z, 0.26, 0.05, 1.36, STEEL);
    for (const s of [-1, 1]) { const e = go(q, f, s * 0.665); r.faces.place({ kind: 'gate', open: (i + (s > 0 ? 1 : 0)) % 3 !== 0 }, e.x, y + 0.8, e.z, f.x * s, f.z * s, 0.17); }
  }
  return out;
}

/**
 * Escalators side by side from p up to q (heights a and b), `n` of them over the width `wide`, with steel between, dark handrails and
 * the green and red light by the combs. The steps themselves are the caller's, so that people climb what they see.
 */
export function escalators(r: Rooms, p: Spot, q: Spot, a: number, b: number, wide: number, n = 3): void {
  const f = toward(p, q), each = wide / n, over = 1.1;
  const line = (o: number, half: number, up: number, col: RGB, m: Mesher = r.steel): void => {
    const p0 = go(p, f, -over, o), p1 = go(p, f, 0, o), p2 = go(q, f, 0, o), p3 = go(q, f, over, o);
    for (const [u, v, yu, yv] of [[p0, p1, a, a], [p1, p2, a, b], [p2, p3, b, b]] as const) {
      band(m, u, v, yu + up, yv + up, half * 2, col);
      for (const s of [-1, 1]) { const c = go(u, f, 0, s * half), d = go(v, f, 0, s * half); m.quad([c.x, yu, c.z], [d.x, yv, d.z], [d.x, yv + up, d.z], [c.x, yu + up, c.z], col); }
    }
    for (const [e, y] of [[p0, a], [p3, b]] as const) { const c = go(e, f, 0, half), d = go(e, f, 0, -half); m.quad([c.x, y, c.z], [d.x, y, d.z], [d.x, y + up, d.z], [c.x, y + up, c.z], col); }
  };
  for (let i = 0; i <= n; i++) {
    const o = -wide / 2 + i * each, edge = i === 0 || i === n, w = edge ? 0.09 : 0.2, x = edge ? o + (i ? -w : w) : o;
    line(x, w, 0.62, BRUSHED);
    for (const s of edge ? [i ? -1 : 1] : [-1, 1]) line(x + s * (w - 0.05), 0.045, 0.98, rgb('#23272a'));
  }
  const up = rgb('#35e06a'), no = rgb('#ff4136');
  for (let i = 0; i < n; i++) for (const [e, y, s] of [[p, a, -1], [q, b, 1]] as const) { const o = -wide / 2 + (i + 0.5) * each, c = go(e, f, s * 0.75, o); band(r.lit, go(c, { x: -f.z, z: f.x }, -each * 0.28), go(c, { x: -f.z, z: f.x }, each * 0.28), y + 0.015, y + 0.015, 0.09, (i % 2 === 0) === (s < 0) ? up : no); }
}

/* --- In the street --- */

/** Railings of level steel bars on posts round an opening, `h` high, along these places on the ground (with heights). */
export function railing(m: Mesher, line: readonly (Spot & { y: number })[], h = 1.05, bars = 5, col: RGB = STEEL): void {
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], f = toward(a, b), n = Math.max(1, Math.round(f.l / 1.5));
    for (let k = 1; k <= bars; k++) { const u = (h * k) / bars; m.quad([a.x, a.y + u - 0.035, a.z], [b.x, b.y + u - 0.035, b.z], [b.x, b.y + u, b.z], [a.x, a.y + u, a.z], col); if (k === bars) band(m, a, b, a.y + u, b.y + u, 0.06, col); }
    for (let k = 0; k <= n; k++) { const p = mix(a, b, k / n), y = a.y + ((b.y - a.y) * k) / n; m.box(p.x, y, p.z, f.x, f.z, 0.05, h, 0.05, col); }
  }
}
/** The round T on its post, in front of a way down. */
export function roundel(r: Rooms, p: Spot, y: number, n: Way, up = 3.4, size = 0.85): void { r.metal.post(p.x, y, p.z, 0.05, up - size / 2, STEEL, 6); r.faces.place({ kind: 'tee' }, p.x, y + up, p.z, n.x, n.z, size, size, true); }
/** A revolving door: a drum of glass with steel round it, `high` to the top of its rim. */
export function drum(r: Rooms, p: Spot, y: number, radius = 1.15, high = 2.45): void {
  const n = 10, q = (i: number, k = radius): Spot => ({ x: p.x + Math.cos((i / n) * 2 * Math.PI) * k, z: p.z + Math.sin((i / n) * 2 * Math.PI) * k });
  for (let i = 0; i < n; i++) { if (i % 5 !== 0) panel(r.glass, q(i), q(i + 1), y, y + high - 0.3, GLASS); panel(r.metal, q(i, radius + 0.06), q(i + 1, radius + 0.06), y + high - 0.3, y + high, BRUSHED); r.metal.quad(at(q(i, radius + 0.06), y + high), at(q(i + 1, radius + 0.06), y + high), at(p, y + high), at(p, y + high), BRUSHED); }
  for (let i = 0; i < 3; i++) panel(r.glass, p, q(i * 3.33 + 1), y, y + high - 0.32, GLASS);
}
