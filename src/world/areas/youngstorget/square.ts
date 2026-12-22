import { rgb, type RGB } from '../../mesh';
import { PANES, type Spot } from '../gronland/kit';
import { box, bench, lathe, solid, table, type Ground, type Kit } from './kit';
import { ACROSS, BASAR, FOUNTAIN, MOLLER, SERVING, STALLS, at, unit } from './plan';

const GRANITE = rgb('#9d9890'), WATER = rgb('#33454f'), IRON = rgb('#2f3a36'), GILT = rgb('#a08a52'), LIGHT = rgb('#f6e7c4');
/** The fountain: a low granite basin with water in it, and the cast iron fountain of 1880 in three bowls. */
export function fountain(k: Kit, g: Ground): void {
  const { x, z, r } = FOUNTAIN, y = Math.min(...[0, 1, 2, 3].map((i) => g(x + Math.cos(i * 1.57) * r, z + Math.sin(i * 1.57) * r))), n = 20;
  lathe(k.things, x, z, [[r, y - 0.3], [r, y + 0.45], [r - 0.45, y + 0.45], [r - 0.45, y + 0.25]], GRANITE, n);
  lathe(k.glass, x, z, [[r - 0.45, y + 0.25], [0.6, y + 0.25]], WATER, n);
  lathe(k.things, x, z, [[1.1, y + 0.2], [0.9, y + 0.5], [0.35, y + 0.7], [0.3, y + 1.4], [1.7, y + 1.55], [1.75, y + 1.75], [0.3, y + 1.6], [0.22, y + 2.5], [0.95, y + 2.6], [1, y + 2.75], [0.2, y + 2.65], [0.15, y + 3.3], [0.45, y + 3.4], [0.47, y + 3.5], [0.1, y + 3.45], [0.08, y + 3.95], [0.16, y + 4.05], [0, y + 4.3]], IRON, 12);
  lathe(k.glass, x, z, [[1.68, y + 1.7], [0.3, y + 1.7]], WATER, 12); lathe(k.glass, x, z, [[0.95, y + 2.7], [0.2, y + 2.7]], WATER, 12);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, b = ((i + 1) / 20) * Math.PI * 2, R = r + 0.05; k.hard.push(x + Math.cos(a) * R, y - 0.3, z + Math.sin(a) * R, x + Math.cos(b) * R, y - 0.3, z + Math.sin(b) * R, x + Math.cos(b) * R, y + 1.2, z + Math.sin(b) * R, x + Math.cos(a) * R, y - 0.3, z + Math.sin(a) * R, x + Math.cos(b) * R, y + 1.2, z + Math.sin(b) * R, x + Math.cos(a) * R, y + 1.2, z + Math.sin(a) * R); }
  // Benches round it, looking at the water.
  for (let i = 0; i < 6; i++) { const a = 0.4 + (i / 6) * Math.PI * 2, bx = x + Math.cos(a) * (r + 3.2), bz = z + Math.sin(a) * (r + 3.2); bench(k.things, bx, bz, g(bx, bz), -Math.sin(a), Math.cos(a)); }
}

/** The stone for peace (Hagbart Solløs), and the gas lamp "Fiat Lux!" of 1880 on the square: an iron post with four lanterns. */
export function monuments(k: Kit, g: Ground): void {
  const [ux, uz] = unit(ACROSS), [sx, sz] = at(ACROSS, 60, -9), y = g(sx, sz);
  box(k.things, sx, sz, ux, uz, 2.2, 2.2, y - 0.2, y + 0.18, GRANITE); box(k.things, sx, sz, ux, uz, 0.9, 0.45, y + 0.18, y + 2.7, rgb('#7b7770'));
  box(k.glass, sx - uz * 0.6, sz + ux * 0.6, ux, uz, 0.5, 0.06, y + 0.2, y + 0.65, PANES[2]);
  solid(k.hard, sx, sz, ux, uz, 2.2, 2.2, y - 0.2, y + 2.7);
  const [lx, lz] = at(ACROSS, 40, -7), ly = g(lx, lz);
  lathe(k.things, lx, lz, [[0.42, ly], [0.4, ly + 0.5], [0.22, ly + 0.7], [0.12, ly + 1.4], [0.09, ly + 3.6], [0.16, ly + 3.8], [0.06, ly + 4.1], [0, ly + 4.4]], IRON, 8);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5 + 0.3, cx = lx + Math.cos(a) * 0.7, cz = lz + Math.sin(a) * 0.7;
    box(k.things, lx + Math.cos(a) * 0.35, lz + Math.sin(a) * 0.35, Math.cos(a), Math.sin(a), 0.7, 0.05, ly + 3.65, ly + 3.71, IRON);
    lathe(k.glass, cx, cz, [[0.13, ly + 3.4], [0.2, ly + 3.9], [0.2, ly + 3.92]], LIGHT, 4, 0.785 + a);
    lathe(k.things, cx, cz, [[0.24, ly + 3.9], [0, ly + 4.15]], IRON, 4, 0.785 + a);
  }
  lathe(k.things, lx, lz, [[0.05, ly + 4.4], [0.1, ly + 4.55], [0, ly + 4.75]], GILT, 6);
  solid(k.hard, lx, lz, 1, 0, 0.8, 0.8, ly, ly + 3);
}

const STRIPES: readonly [RGB, RGB][] = [[rgb('#f4f1ea'), rgb('#b8312f')], [rgb('#f4f1ea'), rgb('#2f6b45')], [rgb('#f4f1ea'), rgb('#2c4f7c')], [rgb('#f0e6c8'), rgb('#d38b2a')]];
const GOODS = ['#c8352b', '#e0a33a', '#6f9b3c', '#9b2f4a', '#e8d65a', '#4e7d32', '#d9662b', '#7a4c8c'].map((c) => rgb(c));
const CRATE = rgb('#a5815a'), POST = rgb('#d9d7d2'), TOP = rgb('#e9e6df');
/** One stall of the market: a counter with crates of fruit and vegetables, four posts and a striped roof, its front towards (fx, fz). */
export function stall(k: Kit, x: number, z: number, g: Ground, fx: number, fz: number, n: number): void {
  const y = Math.min(g(x, z), g(x + fx, z + fz), g(x - fx, z - fz)), dx = -fz, dz = fx, W = 3.2, D = 2.2, at = (a: number, d: number): [number, number] => [x + dx * a + fx * d, z + dz * a + fz * d];
  box(k.things, ...at(0, 0.45), dx, dz, W - 0.2, 0.9, y - 0.1, y + 0.85, TOP);
  for (const [a, d] of [[-W / 2, D / 2], [W / 2, D / 2], [-W / 2, -D / 2], [W / 2, -D / 2]]) { const [px, pz] = at(a, d); k.things.post(px, y, pz, 0.04, d > 0 ? 2.25 : 2.6, POST, 4); }
  // Crates on the counter, three by two, each with something else in it.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const [cx, cz] = at(-0.95 + i * 0.95, 0.25 + j * 0.42), c = GOODS[(n * 3 + i * 5 + j * 7) % GOODS.length];
    box(k.things, cx, cz, dx, dz, 0.8, 0.38, y + 0.85, y + 1.02, CRATE); box(k.things, cx, cz, dx, dz, 0.72, 0.32, y + 1.02, y + 1.1, c);
  }
  // The roof in stripes from back to front, falling towards the front, with a valance on it.
  const [s0, s1] = STRIPES[n % STRIPES.length], m = 8;
  for (let i = 0; i < m; i++) {
    const a0 = -W / 2 - 0.15 + ((W + 0.3) * i) / m, a1 = a0 + (W + 0.3) / m, c = i % 2 ? s1 : s0, p = (a: number, d: number, h: number): [number, number, number] => { const [px, pz] = at(a, d); return [px, y + h, pz]; };
    k.things.quad(p(a0, D / 2 + 0.3, 2.35), p(a1, D / 2 + 0.3, 2.35), p(a1, -D / 2 - 0.1, 2.7), p(a0, -D / 2 - 0.1, 2.7), c);
    k.things.quad(p(a1, D / 2 + 0.3, 2.35), p(a0, D / 2 + 0.3, 2.35), p(a0, -D / 2 - 0.1, 2.7), p(a1, -D / 2 - 0.1, 2.7), c);
    k.things.quad(p(a1, D / 2 + 0.3, 2.05), p(a0, D / 2 + 0.3, 2.05), p(a0, D / 2 + 0.3, 2.35), p(a1, D / 2 + 0.3, 2.35), c);
    k.things.quad(p(a0, D / 2 + 0.3, 2.05), p(a1, D / 2 + 0.3, 2.05), p(a1, D / 2 + 0.3, 2.35), p(a0, D / 2 + 0.3, 2.35), c);
  }
  const [bx, bz] = at(0, -D / 2); box(k.things, bx, bz, dx, dz, W, 0.04, y + 2.1, y + 2.55, s1);
  solid(k.hard, ...at(0, 0), dx, dz, W, D, y - 0.1, y + 2.2);
}

/** All the stalls of the market, by the rows in STALLS. Tells how many there are. */
export function* market(k: Kit, g: Ground): Generator<void, number> {
  const [ux, uz] = unit(ACROSS); let n = 0;
  for (const [i, row] of STALLS.entries()) for (let t = row.t0; t + 3.4 <= row.t1 + 0.01; t += 3.6) {
    const [x, z] = at(ACROSS, t + 1.7, row.d), face = i === 2 ? 1 : -1; // the rows face each other across a lane
    stall(k, x, z, g, -uz * face, ux * face, n++); if (n % 4 === 0) yield;
  }
  return n;
}

const PARASOLS: readonly RGB[] = [rgb('#e7e2d3'), rgb('#3d4a4f'), rgb('#8c2f2a'), rgb('#e7e2d3')];
/** Tables outdoors in front of the bays of Basarene that serve, two rows of them, with a parasol over every other. Tells how many. */
export function* serving(k: Kit, g: Ground): Generator<void, number> {
  const w = (BASAR.t1 - BASAR.t0) / BASAR.bays, [ux, uz] = unit(MOLLER); let n = 0;
  for (const bay of SERVING.bays) for (let row = 0; row < SERVING.rows; row++) for (const s of [-1, 1]) {
    const t = BASAR.t0 + (bay + 0.5) * w + s * 0.95, [x, z] = at(MOLLER, t, BASAR.front - 2.4 - row * 2.6);
    table(k.things, x, z, g(x, z), ux, uz, (bay + row) % 2 && s > 0 ? PARASOLS[(bay + row) % PARASOLS.length] : undefined); if (++n % 8 === 0) yield;
  }
  return n;
}

/** Where people walk on the square: round the fountain, along the lane between the stalls, and along Basarene. */
export function squareRounds(): Spot[][] {
  const ring = Array.from({ length: 16 }, (_, i): Spot => [FOUNTAIN.x + Math.cos((i / 16) * Math.PI * 2) * (FOUNTAIN.r + 1.6), FOUNTAIN.z + Math.sin((i / 16) * Math.PI * 2) * (FOUNTAIN.r + 1.6)]);
  const lane = (l: typeof ACROSS, t0: number, t1: number, d: number, r: number): Spot[] => [at(l, t0, d - r), at(l, t1, d - r), at(l, t1, d + r), at(l, t0, d + r)];
  return [ring, lane(ACROSS, 18, 44, -16.5, 1.1), lane(MOLLER, BASAR.t0 + 3, BASAR.t1 - 3, BASAR.front - 7.6, 0.9)];
}
