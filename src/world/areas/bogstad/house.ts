import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import { PANES, bar, block, dice, flat, on, prism, sides, type Set, type Side, type Spot } from '../gronland/kit';

/**
 * The manor of Bogstad from the outside: its ground plan from OpenStreetMap, heights from Kartverket's laser (dom1 and dtm1), and walls, windows and roofs as
 * photographs on Wikimedia Commons show them (for looking only). `u` runs along the front to the garden from the west, `v` from it to the yard behind, in metres.
 * Guesses: the sides nobody has photographed (the west end, the walls round the yard, the brick of the western wing) are like those that are known.
 */
const O: Spot = [-5723.1, -5881.1], L = Math.hypot(56, 8.9), U: Spot = [56 / L, 8.9 / L];
export const at = (u: number, v: number): Spot => [O[0] + U[0] * u + U[1] * v, O[1] + U[1] * u - U[0] * v];
export const SPOT: Spot = at(28, 6);
/** The house by the water south of the manor (Lysthuset) and the bathing house to the west of it, from OpenStreetMap, with the height of the ground there. */
export const PAVILIONS: { y: number; p: Spot[] }[] = [
  { y: 146.2, p: [[-5712.2, -5788.3], [-5713.6, -5780.4], [-5707.5, -5779.3], [-5706.1, -5787.3]] },
  { y: 146.1, p: [[-5824.9, -5914.7], [-5818.2, -5917.9], [-5815.2, -5911.4], [-5821.9, -5908.3]] },
];
/** The map's plain houses round these spots are left out. */
export const OWN: readonly Spot[] = [SPOT, ...PAVILIONS.map(({ p }): Spot => [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2])];

const OCHRE = rgb('#dcab66'), DEEP = rgb('#c4853f'), PLINTH = rgb('#8f8c84'), FRAME = rgb('#8a5530'), CROSS = rgb('#5d3a26'), TILE = rgb('#35353b'), TILE2 = rgb('#3c3c43'), BRICK = rgb('#b9715a'), BRICK2 = rgb('#a9634e'), METAL = rgb('#7b8488'), HOOD = rgb('#666c72'),
  STONE = rgb('#b3aea3'), SHADE = rgb('#a87a42'), GATE = rgb('#5a3a2a'), CHIMNEY = rgb('#a8644c'), FACE = rgb('#2b2c30'), GOLD = rgb('#d9b45c'), PALE = rgb('#e6d8bb');
/** Everything goes down to here, under the ground on all sides. */
const LOW = 156;

type Rect = readonly [u0: number, u1: number, v0: number, v1: number];
type Way = 's' | 'n' | 'e' | 'w';
const point = (u: number, v: number, y: number): Vec => { const [x, z] = at(u, v); return [x, y, z]; };
const ring = ([u0, u1, v0, v1]: Rect): Spot[] => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
const TO: Record<Way, Spot> = { s: [0, -1], n: [0, 1], e: [1, 0], w: [-1, 0] };
/** One wall of a rectangle, seen from outside. */
const wall = (r: Rect, way: Way): Side => { const [a, b] = TO[way], x = U[0] * a + U[1] * b, z = U[1] * a - U[0] * b; return sides(ring(r)).find((s) => s.nx * x + s.nz * z > 0.9)!; };
/** A piece of roof, whichever way its corners go round: it is seen from above. */
const up = (to: Mesher, a: Vec, b: Vec, c: Vec, d: Vec, col: RGB): void => { const y = (p: Vec, q: Vec, r: Vec): number => (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]); if (y(a, b, c) + y(a, c, d) > 0) to.quad(a, b, c, d, col); else to.quad(d, c, b, a, col); };
/** The boards under eaves that hang over, seen from below. */
const under = (to: Mesher, a: Vec, b: Vec, c: Vec, d: Vec): void => { if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0) to.quad(d, c, b, a, SHADE); else to.quad(a, b, c, d, SHADE); };
/** A triangle in a wall that looks along `way`. */
const gable = (to: Mesher, a: Vec, b: Vec, c: Vec, way: Way, col: RGB): void => {
  const [p, q] = TO[way], x = U[0] * p + U[1] * q, z = U[1] * p - U[0] * q, nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (nx * x + nz * z > 0) to.quad(a, b, c, c, col); else to.quad(a, c, b, b, col);
};

/** A window with a brown frame and a cross in it. */
function pane(to: Set, s: Side, t: number, w: number, y0: number, y1: number, k: number, out = 0): void {
  flat(to.wall, s, t - w / 2 - 0.14, t + w / 2 + 0.14, y0 - 0.12, y1 + 0.14, FRAME, out + 0.03); flat(to.glass, s, t - w / 2, t + w / 2, y0, y1, PANES[(dice(k, Math.round(y0 * 3)) < 0.45 ? 2 : 0) + (k & 1)], out + 0.05);
  flat(to.wall, s, t - 0.04, t + 0.04, y0, y1, CROSS, out + 0.07); const m = y1 - y0 > 1.6 ? 3 : 2; for (let i = 1; i < m; i++) { const y = y0 + ((y1 - y0) * i) / m; flat(to.wall, s, t - w / 2, t + w / 2, y - 0.03, y + 0.03, CROSS, out + 0.07); }
}
const row = (to: Set, s: Side, from: number, till: number, n: number, w: number, y0: number, y1: number, k = 0): void => { for (let i = 0; i < n; i++) pane(to, s, from + ((till - from) * (i + 0.5)) / n, w, y0, y1, i + k); };
/** The band under the eaves and the grey foot of a wall. */
const trim = (to: Set, s: Side, foot: number, eaves: number, c = DEEP): void => { flat(to.wall, s, 0, s.long, LOW, foot, PLINTH, 0.03); bar(to.wall, s, 0, s.long, eaves - 0.35, eaves, 0.16, c); };

/** A house with a ridge along `u` or `v` and gables at its ends. `over` is how far the roof hangs over. */
function gabled(to: Set, r: Rect, eaves: number, ridge: number, along: 'u' | 'v', col: RGB, roof: RGB, walls: number[], over = 0.35): void {
  const [u0, u1, v0, v1] = r, P = (a: number, c: number, y: number): Vec => (along === 'u' ? point(a, c, y) : point(c, a, y)), [a0, a1, c0, c1] = along === 'u' ? [u0, u1, v0, v1] : [v0, v1, u0, u1], m = (c0 + c1) / 2, fall = (over * (ridge - eaves)) / (m - c0);
  for (const s of sides(ring(r))) flat(to.wall, s, 0, s.long, LOW, eaves, col);
  gable(to.wall, P(a0, c0, eaves), P(a0, c1, eaves), P(a0, m, ridge), along === 'u' ? 'w' : 's', col); gable(to.wall, P(a1, c0, eaves), P(a1, c1, eaves), P(a1, m, ridge), along === 'u' ? 'e' : 'n', col);
  for (const [c, d] of [[c0, -over], [c1, over]]) { const lo = eaves - fall + 0.12, hi = ridge + 0.12; up(to.wall, P(a0 - 0.2, c + d, lo), P(a1 + 0.2, c + d, lo), P(a1 + 0.2, m, hi), P(a0 - 0.2, m, hi), roof); under(to.wall, P(a0, c, eaves), P(a1, c, eaves), P(a1 + 0.2, c + d, lo - 0.02), P(a0 - 0.2, c + d, lo - 0.02)); }
  prism(walls, ring(r), LOW, eaves);
}

/** The main house: a storey over a low one, a bent roof with hips, and a gable in the middle of each long side. */
const MAIN: Rect = [0, 56.7, 0, 13.3], EAVES = 166.75, BREAK = 172.2, RIDGE = 174.8, IN = 2.9;
function* main(to: Set, walls: number[]): Generator<void> {
  const [, u1, , v1] = MAIN, FOOT = 160.95, s = wall(MAIN, 's'), n = wall(MAIN, 'n');
  // The front to the garden: open porches at both ends, two and two, as high as the house.
  const PORCH = [[2.6, 7.2], [8.9, 14], [42.7, 47.8], [49.5, 54.1]], DEPTH = 2.6, TOP = 166; let t = 0;
  for (const [a, b] of [...PORCH, [s.long, s.long]]) { flat(to.wall, s, t, a, LOW, EAVES, OCHRE); if (b > a) flat(to.wall, s, a, b, TOP, EAVES, OCHRE); t = b; }
  for (const [a, b] of PORCH) {
    const p = (x: number, y: number, o: number): Vec => on(s, x, y, o), back = { ...s, a: [s.a[0] - s.nx * DEPTH, s.a[1] - s.nz * DEPTH] as Spot, b: [s.b[0] - s.nx * DEPTH, s.b[1] - s.nz * DEPTH] as Spot };
    flat(to.wall, back, a, b, LOW, TOP, OCHRE); to.wall.quad(p(a, LOW, 0), p(a, LOW, -DEPTH), p(a, TOP, -DEPTH), p(a, TOP, 0), SHADE); to.wall.quad(p(b, LOW, -DEPTH), p(b, LOW, 0), p(b, TOP, 0), p(b, TOP, -DEPTH), SHADE); to.wall.quad(p(a, TOP, -DEPTH), p(b, TOP, -DEPTH), p(b, TOP, 0), p(a, TOP, 0), PALE); to.wall.quad(p(a, FOOT - 0.35, 0), p(b, FOOT - 0.35, 0), p(b, FOOT - 0.35, -DEPTH), p(a, FOOT - 0.35, -DEPTH), STONE);
    row(to, back, a + 0.15, b - 0.15, 3, 1, 163.2, 165.6, Math.round(a)); row(to, back, a + 0.15, b - 0.15, 3, 0.95, 161.1, 162.2, Math.round(b));
    for (const x of [a - 0.85, b + 0.85]) for (let y = FOOT; y < EAVES - 0.7; y += 0.62) bar(to.wall, s, x - 0.75, x + 0.75, y, y + 0.52, 0.07, DEEP); // piers of rusticated plaster
  }
  yield;
  for (const x of [17, 19.7, 37, 39.7]) { pane(to, s, x, 1.15, 163.2, 165.7, Math.round(x)); pane(to, s, x, 1.05, 161, 161.9, Math.round(x) + 3); }
  const C0 = 21.7, C1 = 35, mid = (C0 + C1) / 2; bar(to.wall, s, C0, C1, LOW, EAVES, 0.3, OCHRE); for (const x of [C0, C1 - 0.7]) bar(to.wall, s, x, x + 0.7, FOOT, EAVES, 0.38, DEEP);
  for (let i = 0; i < 5; i++) { const x = mid + (i - 2) * 2.25; pane(to, s, x, 1.15, i === 2 ? 162.85 : 163.2, 165.7, i + 40, 0.3); if (Math.abs(i - 2) === 2) pane(to, s, x, 1, 161, 161.9, i, 0.3); }
  // Stairs up to the door in the middle from both sides.
  for (const [a, b, h] of [[mid - 1.9, mid + 1.9, 162.75], ...[1, 2, 3, 4, 5].flatMap((i) => [[mid - 1.9 - i * 0.55, mid - 1.35 - i * 0.55, 162.75 - i * 0.36], [mid + 1.35 + i * 0.55, mid + 1.9 + i * 0.55, 162.75 - i * 0.36]])]) { bar(to.wall, s, a, b, LOW, h, 2.1, STONE); bar(to.wall, { ...s, a: [s.a[0] + s.nx * 2, s.a[1] + s.nz * 2] as Spot, b: [s.b[0] + s.nx * 2, s.b[1] + s.nz * 2] as Spot }, a, b, h + 0.75, h + 0.9, 0.14, STONE); }
  for (let x = mid - 4.4; x < mid + 4.5; x += 0.42) { const h = 162.75 - Math.max(0, Math.ceil((Math.abs(x - mid) - 1.9) / 0.55)) * 0.36; bar(to.wall, { ...s, a: [s.a[0] + s.nx * 2, s.a[1] + s.nz * 2] as Spot, b: [s.b[0] + s.nx * 2, s.b[1] + s.nz * 2] as Spot }, x - 0.06, x + 0.06, h, h + 0.76, 0.1, STONE); }
  // To the yard: windows on both floors beside a wing of its own with a gable.
  flat(to.wall, n, 0, n.long, LOW, EAVES, OCHRE); for (const x of [9.3, 12.8, 16.4, 20, 36.8, 40.3, 43.8, 47.4]) { pane(to, n, n.long - x, 1.1, 163.4, 165.8, Math.round(x)); pane(to, n, n.long - x, 1.05, 161.9, 162.8, Math.round(x) + 5); }
  for (const way of ['e', 'w'] as const) { const e = wall(MAIN, way); flat(to.wall, e, 0, e.long, LOW, EAVES, OCHRE); trim(to, e, FOOT, EAVES); for (const x of [0, e.long - 0.8]) bar(to.wall, e, x, x + 0.8, FOOT, EAVES, 0.08, DEEP); row(to, e, 1.1, e.long - 1.1, 5, 1.15, 163.3, 165.8, 7); row(to, e, 1.1, e.long - 1.1, 5, 1.1, 161.2, 162.5, 11); }
  trim(to, s, FOOT, EAVES); trim(to, n, 161.6, EAVES); yield;
  // The bent roof: steep to the break, with a pale band there, and flatter over it.
  const E = 0.45, step = (d: number, y: number): Vec[] => [point(-d, -d, y), point(u1 + d, -d, y), point(u1 + d, v1 + d, y), point(-d, v1 + d, y)], a = step(E, EAVES - 0.02), w0 = step(0, EAVES - 0.03), k = step(0.1 - 1, EAVES + 2), b = step(-IN, BREAK), c = step(0.25 - IN, BREAK), c2 = step(0.25 - IN, BREAK + 0.2), q = v1 / 2, r0 = point(q + 0.6, q, RIDGE), r1 = point(u1 - q - 0.6, q, RIDGE);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; up(to.wall, a[i], a[j], k[j], k[i], TILE); up(to.wall, k[i], k[j], b[j], b[i], TILE2); under(to.wall, w0[i], w0[j], a[j], a[i]); }
  sides(c.map((p): Spot => [p[0], p[2]])).forEach((e) => flat(to.wall, e, 0, e.long, BREAK, BREAK + 0.2, OCHRE));
  up(to.wall, c2[0], c2[1], r1, r0, TILE); up(to.wall, c2[2], c2[3], r0, r1, TILE); up(to.wall, c2[1], c2[2], r1, r1, TILE); up(to.wall, c2[3], c2[0], r0, r0, TILE);
  // Dormers, chimneys.
  const dormer = (way: Way, x: number): void => {
    const e = wall(MAIN, way), f = 168.15, h = 170, o = -0.75, p = (d: number, y: number, z: number): Vec => on(e, x + d, y, z), w = 0.85; flat(to.wall, e, x - w, x + w, f, h, OCHRE, o); pane(to, e, x, 0.95, f + 0.3, h - 0.15, Math.round(x), o);
    for (const m of [-1, 1]) { const g = [p(m * w, f, o), p(m * w, h, o), p(m * w, h, -2.3), p(m * w, f, -1.2)] as const; if (m > 0) to.wall.quad(g[0], g[3], g[2], g[1], OCHRE); else to.wall.quad(g[3], g[0], g[1], g[2], OCHRE); up(to.wall, p(m * (w + 0.2), h - 0.06, o + 0.2), p(0, h + 0.55, o + 0.2), p(0, h + 0.55, -2.7), p(m * (w + 0.2), h - 0.06, -2.4), HOOD); }
    to.wall.quad(p(-w, h, o), p(w, h, o), p(0, h + 0.5, o), p(0, h + 0.5, o), DEEP);
  };
  for (const x of [7.9, 18.4, 38.3, 48.8]) { dormer('s', x); dormer('n', x); } dormer('e', v1 / 2); dormer('w', v1 / 2);
  for (const x of [10.3, 18, 23, 33.7, 46.4]) for (const [d, y, col] of [[0.42, 175.9, CHIMNEY], [0.5, 176.1, STONE]] as const) block(to.wall, at(x, q), U[0], U[1], -d, d, -d, d, y - (d > 0.45 ? 0.2 : 2.4), y, col);
  yield;
  // The gable over the middle of the front, with half a round window in it.
  const g0 = C0 - 0.35, g1 = C1 + 0.35, ph = 169.75, F = 0.3, R = (x: number, y: number, z: number): Vec => on(s, x, y, z); to.wall.quad(R(C0, EAVES, F), R(C1, EAVES, F), R(mid, ph - 0.25, F), R(mid, ph - 0.25, F), OCHRE);
  for (const [x, m] of [[g0, -1], [g1, 1]] as const) { const lo = EAVES - 0.05, g = [R(x, lo, F + 0.4), R(mid, ph, F + 0.4), R(mid, ph + 0.3, F + 0.4), R(x, lo + 0.3, F + 0.4)] as const; if (m < 0) to.wall.quad(...g, DEEP); else to.wall.quad(g[1], g[0], g[3], g[2], DEEP); up(to.wall, R(x, lo + 0.3, F + 0.4), R(mid, ph + 0.3, F + 0.4), R(mid, ph + 0.3, -2), R(x, lo + 0.3, -0.1), HOOD); }
  bar(to.wall, s, g0, g1, EAVES - 0.35, EAVES, 0.62, DEEP);
  const arc = (y: number, r: number, o: number, m: Mesher, col: RGB): void => { for (let i = 0; i < 8; i++) { const [f, g] = [i, i + 1].map((v) => (v * Math.PI) / 8); m.quad(R(mid, y, o), R(mid + r * Math.cos(f), y + r * Math.sin(f), o), R(mid + r * Math.cos(g), y + r * Math.sin(g), o), R(mid + r * Math.cos(g), y + r * Math.sin(g), o), col); } };
  arc(167.4, 1.15, F + 0.03, to.wall, FRAME); arc(167.5, 0.95, F + 0.05, to.glass, PANES[2]);
  // The wing with its gable to the yard.
  const W: Rect = [22.2, 34.9, 13, 16.5], w = wall(W, 'n'); gabled(to, W, EAVES, 170.8, 'v', OCHRE, HOOD, walls, 0.45); trim(to, w, 161.7, EAVES); row(to, w, 0.6, w.long - 0.6, 5, 1.1, 163.4, 165.8, 60); for (const i of [0, 1, 3, 4]) pane(to, w, 0.6 + ((w.long - 1.2) * (i + 0.5)) / 5, 1, 161.9, 162.8, i); flat(to.wall, w, w.long / 2 - 0.8, w.long / 2 + 0.8, 161.2, 162.95, GATE, 0.05);
  for (const x of [28.55]) up(to.wall, point(x - 6.8, 13, EAVES), point(x, 13, 170.9), point(x, 9.6, 170.9), point(x - 6.8, 12.6, EAVES), HOOD), up(to.wall, point(x + 6.8, 13, EAVES), point(x, 13, 170.9), point(x, 9.6, 170.9), point(x + 6.8, 12.6, EAVES), HOOD);
  prism(walls, ring(MAIN), LOW, EAVES); prism(walls, ring([C0 + 2.5, C1 - 2.5, -2.3, 0]), LOW, 162.8);
}

/** The low wings round the first yard, and the brick barns round the second with the clock tower. */
function* wings(to: Set, walls: number[]): Generator<void> {
  const low = (r: Rect, eaves: number, ridge: number, along: 'u' | 'v', foot: number, show: [Way, number][]): void => { gabled(to, r, eaves, ridge, along, OCHRE, TILE, walls); for (const [way, n] of show) { const s = wall(r, way); trim(to, s, foot, eaves); row(to, s, 0.6, s.long - 0.6, n, 1.05, foot + 1.25, Math.min(foot + 2.95, eaves - 0.5), n); } };
  low([49.9, 56.5, 13.3, 37.2], 165.5, 167.7, 'v', 161.75, [['e', 6], ['w', 6]]); low([0.5, 7.2, 13.3, 38], 165.4, 167.7, 'v', 161.75, [['e', 6], ['w', 2]]); low([-11, 0.6, 20.5, 30.2], 165.8, 168.3, 'u', 161, [['s', 4], ['w', 3], ['n', 2]]);
  low([-7.7, 0.6, 30.2, 35.3], 164.3, 165.6, 'u', 161, [['w', 1], ['n', 3]]); low([0.2, 19.2, 37.6, 48.2], 166.3, 169.5, 'u', 162.2, [['s', 4], ['w', 3], ['e', 2]]); low([38.2, 57.1, 37.1, 47.4], 166.3, 169.6, 'u', 162.2, [['s', 4], ['e', 3], ['w', 2]]); yield;
  // Brick, with a band at half height, small windows in two rows, and doors into the yard.
  const barn = (r: Rect, along: 'u' | 'v', eaves: number, ridge: number, roof: RGB, show: [Way, boolean][]): void => {
    gabled(to, r, eaves, ridge, along, BRICK, roof, walls, 0.45);
    for (const [way, doors] of show) {
      const s = wall(r, way), n = Math.max(2, Math.round(s.long / 3)); flat(to.wall, s, 0, s.long, LOW, 161.9, PLINTH, 0.03); for (const y of [164.6, eaves - 0.35]) bar(to.wall, s, 0, s.long, y, y + 0.22, 0.09, BRICK2);
      for (let i = 0; i < n; i++) { const x = ((i + 0.5) * s.long) / n; if (doors && i % 4 === 1) { flat(to.wall, s, x - 1.3, x + 1.3, 161.4, 164.4, GATE, 0.05); continue; } pane(to, s, x, 0.7, 163.2, 164.05, i); pane(to, s, x, 0.6, 165.2, 165.7, i + 9); }
    }
  };
  barn([37.5, 49.2, 46.9, 95.6], 'v', 166.7, 171.3, TILE, [['e', false], ['w', true], ['n', false]]); yield;
  barn([8, 19.8, 47.6, 77.3], 'v', 166.7, 171.3, TILE, [['w', false], ['e', true], ['n', false]]); barn([13.9, 43.4, 62.5, 77.3], 'u', 167, 171.9, METAL, [['s', true], ['n', true]]); yield;
  // The clock tower on the ridge between them.
  const T: Spot = at(28.8, 69.9), h = 1.65, tower: Rect = [28.8 - h, 28.8 + h, 69.9 - h, 69.9 + h], top = 175.2, cap = (d: number, y: number): Vec[] => [point(28.8 - d, 69.9 - d, y), point(28.8 + d, 69.9 - d, y), point(28.8 + d, 69.9 + d, y), point(28.8 - d, 69.9 + d, y)];
  for (const s of sides(ring(tower))) {
    flat(to.wall, s, 0, s.long, 168, top, OCHRE); for (const x of [0, s.long - 0.28]) bar(to.wall, s, x, x + 0.28, 169, top, 0.06, DEEP); for (const y of [171.6, top - 0.28]) bar(to.wall, s, 0, s.long, y, y + 0.28, 0.12, DEEP);
    const m = s.long / 2, y = 173.35, disc = (r: number, o: number, col: RGB): void => { for (let i = 0; i < 16; i++) { const [f, g] = [i, i + 1].map((v) => (v * Math.PI) / 8), p = (e: number): Vec => on(s, m + r * Math.cos(e), y + r * Math.sin(e), o); to.wall.quad(on(s, m, y, o), p(f), p(g), p(g), col); } };
    flat(to.wall, s, m - 1.1, m + 1.1, y - 1.1, y + 1.1, FRAME, 0.05); disc(1, 0.08, GOLD); disc(0.9, 0.1, FACE); flat(to.wall, s, m - 0.04, m + 0.04, y, y + 0.72, GOLD, 0.13); flat(to.wall, s, m, m + 0.5, y - 0.05, y + 0.05, GOLD, 0.13);
  }
  const hood = [[h + 0.4, top], [h + 0.05, top + 0.55], [0.95, top + 1.5], [0.62, top + 2.1], [0.75, top + 2.15], [0.3, top + 3.1], [0.16, top + 3.3], [0, top + 5.2]].map(([d, y]) => cap(d, y));
  for (let k = 1; k < hood.length; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; up(to.wall, hood[k - 1][i], hood[k - 1][j], hood[k][j], hood[k][i], k > 5 ? PLINTH : HOOD); }
  block(to.wall, T, U[0], U[1], -0.03, 0.03, -0.03, 0.03, top + 5, top + 6.2, FACE);
  yield;
}
export function* manor(to: Set, walls: number[]): Generator<void> { yield* main(to, walls); yield* wings(to, walls); }

/** An open pavilion by the water: a floor, posts with a rail between them, and a roof of dark tiles that rises to a point. `p` is its outline. */
export function pavilion(to: Set, p: readonly Spot[], y: number, walls: number[]): void {
  const l = sides(p), c: Spot = [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length], tip: Vec = [c[0], y + 5, c[1]];
  l.forEach((s, i) => {
    flat(to.wall, s, 0, s.long, y - 2, y + 0.25, STONE); up(to.wall, on(s, 0, y + 0.25), on(s, s.long, y + 0.25), [c[0], y + 0.25, c[1]], [c[0], y + 0.25, c[1]], SHADE);
    const n = Math.max(1, Math.round(s.long / 2.2)), inner = { ...s, a: [s.a[0] - s.nx * 0.3, s.a[1] - s.nz * 0.3] as Spot, b: [s.b[0] - s.nx * 0.3, s.b[1] - s.nz * 0.3] as Spot };
    for (let k = 0; k <= n; k++) { const t = 0.3 + ((s.long - 0.6) * k) / n; block(to.wall, [on(inner, t, 0)[0], on(inner, t, 0)[2]], -s.nz, s.nx, -0.1, 0.1, -0.1, 0.1, y + 0.2, y + 2.9, DEEP); }
    bar(to.wall, inner, 0.3, s.long - 0.3, y + 2.6, y + 2.9, 0.12, DEEP);
    if (i) { bar(to.wall, inner, 0.3, s.long - 0.3, y + 1.05, y + 1.17, 0.1, DEEP); for (let t = 0.5; t < s.long - 0.4; t += 0.3) bar(to.wall, inner, t - 0.05, t + 0.05, y + 0.25, y + 1.05, 0.05, PALE); }
    const o = (t: number, d: number, h: number): Vec => on(s, t, h, d); up(to.wall, o(-0.5, 0.6, y + 2.75), o(s.long + 0.5, 0.6, y + 2.75), tip, tip, TILE); const under = [o(-0.5, 0.6, y + 2.74), o(s.long + 0.5, 0.6, y + 2.74)] as const; to.wall.quad(under[1], under[0], [c[0], y + 4.9, c[1]], [c[0], y + 4.9, c[1]], SHADE);
  });
  prism(walls, p, y - 2, y + 1.2);
}
/** A pier: planks a little over the water, on posts. */
export function pier(to: Set, p: readonly Spot[], water: number): void {
  for (const s of sides(p)) { flat(to.wall, s, 0, s.long, water + 0.15, water + 0.42, SHADE); for (let t = 0.3; t < s.long; t += 3) bar(to.wall, s, t, t + 0.18, water - 2, water + 0.4, 0.08, GATE); }
  const [a, b, c, d] = p; if (d) up(to.wall, [a[0], water + 0.42, a[1]], [b[0], water + 0.42, b[1]], [c[0], water + 0.42, c[1]], [d[0], water + 0.42, d[1]], STONE);
}
