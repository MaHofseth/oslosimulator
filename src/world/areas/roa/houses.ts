import { lamps } from '../../../shade/lamps';
import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import { bar, dice, flat, lid, on, panes, prism, sides, type Side, type Spot } from '../gronland/kit';
import { box, tube, v, type Built } from './model';
import { HALL, HOUSES, spot } from './plan';

/**
 * The houses by Røa station: Samfunnshuset with its bands of brick and glass, the low red one over the tunnel's mouth, the grey-blue one with
 * the red tiles behind it, and the glass hall on the square. Outlines from the map, heights from the laser survey, looks after photographs.
 */
const CON = rgb('#a3a099'), DARK = rgb('#2b2d2f'), BLACK = rgb('#232527'), RED = rgb('#8a2a22'), REDS = rgb('#7a231c'), BROWN = rgb('#3a2c26'), WHITE = rgb('#e8e9e6'), PALE = rgb('#dcdcd4'), BLUE = rgb('#7f94a5'), BLUES = rgb('#71869a'), TILE = '#a4482f', FRAME = rgb('#6f7a7e'), GLASS = rgb('#5e7283'), PANE = rgb('#b9ccd6'), PANE2 = rgb('#a9bfcb'),  PLATE = rgb('#55595b');
const facing = (l: readonly Side[], s: number, d: number, to: readonly [number, number]): Side => { // the side of a house that looks from there towards `to`, both [along, right]
  const [ax, az] = spot(s, d), [bx, bz] = spot(...to), long = Math.hypot(bx - ax, bz - az); return l.reduce((a, b) => (b.nx * (bx - ax) + b.nz * (bz - az) - (b.long < 8 ? long : 0) > a.nx * (bx - ax) + a.nz * (bz - az) - (a.long < 8 ? long : 0) ? b : a));
};

const SKY = ['#7f95a5', '#6f8799', '#8ea3b1', '#5f7688', '#3f5262', '#b4bfc4'].map((c) => rgb(c));
/** Samfunnshuset: in every storey a band of brick, a band of windows and a band of black sheet that stands out a little. */
function* samfunnshus(b: Built): Generator<void> {
  const { p, low, floor, top } = HOUSES.samfunnshus, l = sides(p as readonly Spot[]), set = { wall: b.works.stone, glass: b.glass }, m = set.wall, n = 5, high = (top - floor) / n, brick = ['#a45a45', '#97503d', '#ad634c', '#9c5642'].map((c) => rgb(c));
  for (const q of l) {
    flat(m, q, 0, q.long, low - 1, floor + 0.02, CON);
    for (let k = 0; k < n; k++) {
      const y = floor + high * k, bays = Math.max(1, Math.round(q.long / 1.2)), w = q.long / bays;
      for (let c = 0; c < 4; c++) for (let i = 0; i < bays; i++) flat(m, q, w * i, w * (i + 1), y + (0.95 * c) / 4, y + (0.95 * (c + 1)) / 4, brick[Math.floor(dice(i + c * 31, k * 7 + q.i) * 4)]);
      flat(m, q, 0, q.long, y + 0.95, y + 2.72, BLACK, -0.06); for (let i = 0; i < bays; i++) flat(set.glass, q, Math.max(0.05, w * i), Math.min(q.long - 0.05, w * (i + 1)), y + 1, y + 2.68, SKY[Math.floor(dice(i * 3 + q.i, k * 5) * SKY.length)], -0.03); // much sky in them, and here and there a blind
      for (let i = 0; i <= bays; i++) bar(m, q, Math.max(0, w * i - 0.05), Math.min(q.long, w * i + 0.05), y + 0.95, y + 2.72, 0.03, BLACK);
      bar(m, q, -0.1, q.long + 0.1, y + 0.9, y + 0.98, 0.07, DARK);
      const y0 = y + 2.7, y1 = y + high + (k === n - 1 ? 0.25 : 0.02); bar(m, q, -0.14, q.long + 0.14, y0, y1, 0.14, DARK); for (let h = y0 + 0.1; h < y1 - 0.05; h += 0.11) flat(m, q, -0.14, q.long + 0.14, h, h + 0.03, BLACK, 0.146);
      m.quad(on(q, q.long + 0.1, y0, 0), on(q, q.long + 0.1, y0, 0.14), on(q, -0.1, y0, 0.14), on(q, -0.1, y0, 0), BLACK);
    }
    yield;
  }
  lid(b.top, p as readonly Spot[], top + 0.02, PLATE); box(m, 22, 28, 37, 45, top, top + 3, DARK, b.top, PLATE); box(m, 23, 26, 27, 30, top, top + 1.4, PLATE, b.top, PLATE);
  // The way in from the square, under a flat roof on dark posts, and the house's name towards the station.
  const door = facing(l, 14, 38, [-6, 38]), t = door.long * 0.42; bar(m, door, t - 4.5, t + 4.5, floor + 2.75, floor + 3.05, 2.6, DARK); m.quad(on(door, t + 4.5, floor + 2.75, 0), on(door, t + 4.5, floor + 2.75, 2.6), on(door, t - 4.5, floor + 2.75, 2.6), on(door, t - 4.5, floor + 2.75, 0), BLACK);
  for (const k of [-4.2, 0, 4.2]) { const [x, , z] = on(door, t + k, 0, 2.3); m.post(x, floor, z, 0.09, 2.8, BLACK, 6); } flat(set.glass, door, t - 3.8, t + 3.8, floor + 2.75 - 0.1, floor + 2.72, GLASS, 0.05);
  const lit = on(door, t, floor + 2.7, 1.4); lamps.add(...lit, { power: 0.9, reach: 1.4 });
  const name = facing(l, 24, 20, [24, 0]), y = floor + high + 2.8; b.signs.push({ row: 2, at: [on(name, 2.6, y, 0.17), on(name, 7.4, y, 0.17), on(name, 7.4, y + 0.42, 0.17), on(name, 2.6, y + 0.42, 0.17)] }); yield;
}

/** The low red house over the mouth: boards with battens on a foot of concrete, a deep brown edge of the roof, and a banner towards the platforms. */
function* red(b: Built): Generator<void> {
  const { p, low, top } = HOUSES.red, l = sides(p as readonly Spot[]), m = b.works.stone, foot = 149.55, edge = top - 0.95;
  for (const q of l) {
    flat(m, q, 0, q.long, low - 1, foot, CON, 0.05); m.quad(on(q, 0, foot, 0.05), on(q, q.long, foot, 0.05), on(q, q.long, foot, 0), on(q, 0, foot, 0), CON); flat(m, q, 0, q.long, foot, edge + 0.1, RED);
    for (let t = 0.12, n = Math.round(q.long / 0.3); t < q.long - 0.05; t += q.long / Math.max(1, n)) flat(m, q, t, t + 0.055, foot, edge, REDS, 0.022);
    bar(m, q, -0.4, q.long + 0.4, edge, top, 0.4, BROWN); m.quad(on(q, q.long + 0.4, edge, 0), on(q, q.long + 0.4, edge, 0.4), on(q, -0.4, edge, 0.4), on(q, -0.4, edge, 0), BROWN); flat(m, q, -0.4, q.long + 0.4, top - 0.08, top, DARK, 0.405);
  }
  lid(b.top, p as readonly Spot[], top, PLATE); yield;
  const east = facing(l, -6, 2, [10, 2]), at = (d: number): number => { const [x, z] = spot(-6, d); return ((x - east.a[0]) * (east.b[0] - east.a[0]) + (z - east.a[1]) * (east.b[1] - east.a[1])) / east.long; }, mid = (at(-4.8) + at(6.2)) / 2, half = 5.5;
  b.signs.push({ row: 1, at: [on(east, mid - half, 151, 0.07), on(east, mid + half, 151, 0.07), on(east, mid + half, 151.95, 0.07), on(east, mid - half, 151.95, 0.07)] }); bar(m, east, mid - half - 0.05, mid + half + 0.05, 150.95, 152, 0.06, WHITE);
  // Three notice boards in black frames on the foot, a door by them, and a rail along the walk.
  for (const [i, k] of [-3.8, -1.6, 0.6].entries()) { const t = mid + k; bar(b.works.steel, east, t, t + 1.7, 149.65, 150.8, 0.09, DARK); for (let j = 0; j < 3; j++) flat(m, east, t + 0.1 + j * 0.52, t + 0.55 + j * 0.52, 149.78 + 0.1 * dice(i, j), 150.45 + 0.2 * dice(j, i), [PALE, rgb('#c9d3d6'), rgb('#d8cfae')][(i + j) % 3], 0.1); }
  bar(m, east, mid + 3.4, mid + 4.5, 148.5, 150.75, 0.07, WHITE); flat(b.glass, east, mid + 3.55, mid + 4.35, 149.3, 150.6, GLASS, 0.08);
  const rail = (t0: number, t1: number): void => { for (const y of [148.95, 149.42]) tube(b.works.steel, on(east, t0, y, 0.55), on(east, t1, y, 0.55)); for (let t = t0; t <= t1 + 0.01; t += (t1 - t0) / 6) { const [x, , z] = on(east, t, 0, 0.55); b.works.steel.post(x, 148.45, z, 0.02, 1, DARK, 4); } }; rail(mid - 5.2, mid + 2.8); lamps.add(...on(east, mid, 152.2, 0.7), { power: 0.8, reach: 1.6 }); yield;
}

/** The grey-blue house: shops with big panes below, small white windows above, and a hipped roof of red tiles. */
function* blue(b: Built): Generator<void> {
  const { p, low, eaves, ridge } = HOUSES.blue, l = sides(p as readonly Spot[]), m = b.works.stone, set = { wall: m, glass: b.glass }, floor = 148.6;
  for (const q of l) {
    flat(m, q, 0, q.long, low - 1, floor + 0.35, CON, 0.03); flat(m, q, 0, q.long, floor + 0.35, eaves, BLUE); for (let y = floor + 3.3; y < eaves; y += 0.2) flat(m, q, 0, q.long, y, y + 0.03, BLUES, 0.012);
    const n = Math.max(1, Math.round(q.long / 3.4)), w = q.long / n;
    for (let i = 0; i < n; i++) {
      const c = w * (i + 0.5); bar(m, q, c - 1.35, c + 1.35, floor + 0.4, floor + 2.75, 0.03, WHITE); panes(set, q, c - 1.27, c + 1.27, floor + 0.5, floor + 2.65, 1.3, 0.04);
      bar(m, q, c - 0.8, c + 0.8, eaves - 2.1, eaves - 0.75, 0.04, WHITE); panes(set, q, c - 0.72, c - 0.03, eaves - 2.02, eaves - 0.83, 1, 0.05); panes(set, q, c + 0.03, c + 0.72, eaves - 2.02, eaves - 0.83, 1, 0.05);
    }
    if (q.long > 15) { bar(m, q, 0.3, q.long - 0.3, floor + 2.95, floor + 3.12, 1.1, DARK); m.quad(on(q, q.long - 0.3, floor + 2.95, 0), on(q, q.long - 0.3, floor + 2.95, 1.1), on(q, 0.3, floor + 2.95, 1.1), on(q, 0.3, floor + 2.95, 0), BLACK); }
  }
  yield; hipped(b, p as readonly Spot[], eaves, ridge); yield;
}
/** A hipped roof over four corners, in strips of tiles of slightly different reds. */
function hipped({ works: { stone: m }, top }: Built, p: readonly Spot[], eaves: number, ridge: number): void {
  const c = [0, 1].map((k) => p.reduce((a, q) => a + q[k], 0) / 4), q = p.map(([x, z]): Spot => { const l = Math.hypot(x - c[0], z - c[1]), f = (l + 0.8) / l; return [c[0] + (x - c[0]) * f, c[1] + (z - c[1]) * f]; }), long = (i: number): number => Math.hypot(q[(i + 1) % 4][0] - q[i][0], q[(i + 1) % 4][1] - q[i][1]);
  const k = long(0) < long(1) ? 0 : 1, r = [0, 1, 2, 3].map((i) => q[(i + k) % 4]), mid = (a: Spot, b: Spot, t = 0.5): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], e0 = mid(r[0], r[1]), e1 = mid(r[2], r[3]), w = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]) / 2, len = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]), h0 = mid(e0, e1, w / len), h1 = mid(e1, e0, w / len);
  const plane = (a: Spot, b: Spot, u: Spot, o: Spot): void => { const n = 14; for (let i = 0; i < n; i++) { const t = i / n, z = (i + 1) / n, at = (x: Spot, y: Spot, f: number, up: number): Vec => { const [s, d] = mid(x, y, f); return [s, eaves + (ridge - eaves) * f + up, d]; }, col = rgb(TILE, 0.88 + 0.2 * dice(i, a[0])), A = at(a, o, t, 0.06), B = at(b, u, t, 0.06), C = at(b, u, z, 0.02), D = at(a, o, z, 0.02), up = (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]) > 0; if (up) top.quad(A, B, C, D, col); else top.quad(B, A, D, C, col); } };
  plane(r[0], r[1], h0, h0); plane(r[1], r[2], h1, h0); plane(r[2], r[3], h1, h1); plane(r[3], r[0], h0, h1);
  for (const q of sides(r)) { flat(m, q, 0, q.long, eaves - 0.12, eaves + 0.08, WHITE); } lid(m, r, eaves - 0.12, PALE, true);
  for (const t of [0.35, 0.72]) { const [x, z] = mid(h0, h1, t); m.box(x + 1.2, ridge - 1.2, z, 1, 0, 0.7, 2.3, 0.9, rgb('#8c5a48')); m.box(x + 1.2, ridge + 1.1, z, 1, 0, 0.8, 0.12, 1, DARK); }
}

/** The glass hall on the square, which gives light to the shops below: a long pitched roof of glass on thin frames. */
function* hall(b: Built): Generator<void> {
  const { corners: [a, c, e, g], floor, eaves, ridge } = HALL, m = b.works.steel, mix = (p: readonly number[], q: readonly number[], t: number): [number, number] => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], n = 12, at = (p: readonly number[], y: number): Vec => v(p[0], p[1], y);
  const pane = (p: Vec, q: Vec, r: Vec, s: Vec, k: number): void => { const col = k % 3 ? PANE : PANE2; b.clear.quad(p, q, r, s, col); };
  for (let i = 0; i <= n; i++) {
    const t = i / n, N = mix(a, c, t), S = mix(g, e, t), M = mix(N, S, 0.5), l = [at(N, floor - 0.6), at(N, eaves), at(M, ridge), at(S, eaves), at(S, floor - 0.6)]; for (let k = 1; k < 5; k++) beam(m, l[k - 1], l[k], 0.055);
    if (i === n) break; const u = (i + 1) / n, N2 = mix(a, c, u), S2 = mix(g, e, u), M2 = mix(N2, S2, 0.5);
    pane(at(N, floor), at(N2, floor), at(N2, eaves), at(N, eaves), i); pane(at(S2, floor), at(S, floor), at(S, eaves), at(S2, eaves), i + 1); pane(at(N, eaves), at(N2, eaves), at(M2, ridge), at(M, ridge), i + 2); pane(at(S2, eaves), at(S, eaves), at(M, ridge), at(M2, ridge), i);
    for (const [p, q, y] of [[N, N2, eaves], [S, S2, eaves], [M, M2, ridge], [N, N2, floor + 2.3], [S, S2, floor + 2.3]] as const) beam(m, at(p, y), at(q, y), 0.05); yield;
  }
  for (const [p, q] of [[a, g], [c, e]] as const) for (let k = 0; k < 4; k++) { const P = mix(p, q, k / 4), Q = mix(p, q, (k + 1) / 4), high = (x: number): number => eaves + (ridge - eaves) * (1 - Math.abs(x - 0.5) * 2); pane(at(P, floor), at(Q, floor), at(Q, high((k + 1) / 4)), at(P, high(k / 4)), k); beam(m, at(P, floor), at(P, high(k / 4)), 0.045); beam(m, at(P, floor + 2.3), at(Q, floor + 2.3), 0.045); }
  const ring = [a, c, e, g]; ring.forEach((p, i) => { const q = ring[(i + 1) % 4], P = at(p, 0), Q = at(q, 0), k = (y: number, w: Vec): Vec => [w[0], y, w[2]]; for (const [x, y] of [[P, Q], [Q, P]]) b.works.stone.quad(k(floor - 1.2, x), k(floor - 1.2, y), k(floor + 0.35, y), k(floor + 0.35, x), CON); });
  for (const t of [0.2, 0.5, 0.8]) lamps.add(...at(mix(mix(a, c, t), mix(g, e, t), 0.5), floor + 3), { power: 1, reach: 2 }); yield;
}
/** A square bar between two places, whichever way it runs. */
function beam(m: Mesher, p: Vec, q: Vec, r: number, c: RGB = FRAME): void {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, u = d.map((k) => k / l), side = Math.abs(u[1]) > 0.95 ? [1, 0, 0] : [-u[2], 0, u[0]], n = Math.hypot(...side), a = side.map((k) => (k / n) * r), w = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
  const at = (o: Vec, i: number, j: number): Vec => [o[0] + a[0] * i + w[0] * j, o[1] + a[1] * i + w[1] * j, o[2] + a[2] * i + w[2] * j]; for (const [i, j, k, h] of [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]]) m.quad(at(p, i, j), at(q, i, j), at(q, k, h), at(p, k, h), c);
}

export function* houses(b: Built): Generator<void> { yield* samfunnshus(b); yield* red(b); yield* blue(b); yield* hall(b); }
/** Their walls, for the van, people and cameras. */
export function hard(pos: number[]): void {
  for (const h of [HOUSES.samfunnshus, HOUSES.red, HOUSES.blue]) prism(pos, h.p as readonly Spot[], h.low, 'top' in h ? h.top : h.eaves); prism(pos, HALL.corners.map(([s, d]) => spot(s, d)), HALL.floor - 1, HALL.eaves);
}
