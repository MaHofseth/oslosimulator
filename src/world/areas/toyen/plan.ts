import type { ChunkData } from '../../../map';
import { rgb, type Mesher } from '../../mesh';
import { near } from '../gronland/street';
import type { Spot } from '../gronland/kit';

/**
 * Tøyen: the square over the T-bane, and the fence round Botanisk hage. Lines are OpenStreetMap's (data/raw/tiles): Tøyen torg is way 10425816
 * with the footway along its middle, and the fence is way 4045303. How the benches stand on the square is a guess.
 */
export const BOX = [2130, -275, 2700, 530] as const;
/** The footway along the middle of Tøyen torg, from south-west to north-east, and those at both its ends. */
export const SQUARE: readonly Spot[] = [[2640.2, 488.1], [2683.2, 445.1]];
export const WALKS: readonly (readonly Spot[])[] = [SQUARE, [[2698.1, 455.6], [2690.2, 452.3], [2683.2, 445.1], [2676.8, 438.6], [2664.1, 424.1]], [[2667.9, 523.5], [2646.8, 494.7], [2640.2, 488.1], [2633.2, 481.2], [2628.1, 476.5], [2610.3, 458.1]]];
export const ROOM = [3, 0.8, 0.8] as const;
export const FENCE: readonly Spot[] = [[2512.8, 211.7], [2430.2, 285.4], [2418.5, 290.6], [2364.5, 298.6], [2343.6, 296.2], [2268.1, 270.1], [2259.9, 273.7], [2221.9, 222.9], [2177.3, 160.1], [2165.7, 144.3], [2156.2, 129.7], [2139.5, 101.1], [2138.1, 89.5], [2335.3, -156.1], [2337.5, -163.5], [2400.9, -268.6], [2532.7, -262], [2530.2, -154.7], [2526.5, -69], [2523.1, 18.2], [2520.4, 91.6], [2512.8, 211.7]];
/** How high the fence is, and how long one of its pieces. */
export const HIGH = 1.9, PANEL = 3;

type Ground = (x: number, z: number) => number;
const SEAT = rgb('#7b5a3c'), IRON = rgb('#3b3f42'), SOIL = rgb('#5a4a3a'), LEAVES = rgb('#4f7a3a');
/** Benches facing the footway on both sides of it, every 9 m, and a planter between each two. */
export function square(to: Mesher, g: Ground): number {
  const [[ax, az], [bx, bz]] = SQUARE, len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len; let n = 0;
  for (let s = 8; s < len - 6; s += 9) for (const side of [-1, 1]) {
    const o = 4.2 * side, x = ax + ux * s - uz * o, z = az + uz * s + ux * o, y = g(x, z), back = side; // the back away from the footway
    to.box(x, y + 0.42, z, ux, uz, 0.45, 0.06, 1.8, SEAT); to.box(x - uz * 0.22 * back, y + 0.48, z + ux * 0.22 * back, ux, uz, 0.06, 0.42, 1.8, SEAT);
    for (const f of [-0.75, 0.75]) to.box(x + ux * f, y - 0.05, z + uz * f, ux, uz, 0.45, 0.47, 0.06, IRON); // a little into the ground, which is not quite flat
    const px = x + ux * 4.5, pz = z + uz * 4.5, py = g(px, pz); to.box(px, py - 0.1, pz, ux, uz, 1.2, 0.6, 2.4, SOIL); to.box(px, py + 0.5, pz, ux, uz, 1, 0.35, 2.2, LEAVES);
    n++;
  }
  return n;
}

/** The fence in pieces up to PANEL long, left open where a street or a path goes through it, which is where its gates are. `u` runs along it for the bars. */
export function* fence(to: Mesher, roads: ChunkData['roads'], g: Ground): Generator<void, number> {
  const box = (l: readonly Spot[], by: number): number[] => [Math.min(...l.map((p) => p[0])) - by, Math.min(...l.map((p) => p[1])) - by, Math.max(...l.map((p) => p[0])) + by, Math.max(...l.map((p) => p[1])) + by];
  const all = roads.map((r) => { const l = spots(r.p); return { l, w: r.w, b: box(l, r.w) }; }); let n = 0, u = 0;
  for (let i = 1; i < FENCE.length; i++) {
    const [ax, az] = FENCE[i - 1], [bx, bz] = FENCE[i], len = Math.hypot(bx - ax, bz - az), k = Math.ceil(len / PANEL), [x0, z0, x1, z1] = box([FENCE[i - 1], FENCE[i]], 2);
    // Only the streets whose boxes touch this side of the fence are asked about.
    const cross = all.filter(({ b }) => b[0] < x1 && b[2] > x0 && b[1] < z1 && b[3] > z0); yield;
    for (let j = 0; j < k; j++) {
      const t0 = j / k, t1 = (j + 1) / k, x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1, l = len / k;
      if (cross.some((r) => r.l.some((q, m) => m > 0 && meets([x0, z0], [x1, z1], r.l[m - 1], q, r.w / 2 + 0.3)))) { u += l; continue; }
      const y0 = g(x0, z0) - 0.05, y1 = g(x1, z1) - 0.05;
      to.quad([x0, y0, z0], [x1, y1, z1], [x1, y1 + HIGH, z1], [x0, y0 + HIGH, z0], IRON, 255, [u, 0, u + l, 1]); u += l; n++;
    }
  }
  return n;
}
/** Whether the piece a-b of the fence and the line c-d of a street cross, with the street `wide` to each side. */
function meets(a: Spot, b: Spot, c: Spot, d: Spot, wide: number): boolean {
  const side = (p: Spot, q: Spot, r: Spot): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  return [a, b].some(([x, z]) => near([c, d], x, z).d < wide) && Math.min(near([a, b], ...c).d, near([a, b], ...d).d) < 30 && (side(a, b, c) * side(a, b, d) <= 0);
}
const spots = (p: readonly number[]): Spot[] => Array.from({ length: p.length / 2 }, (_, i): Spot => [p[2 * i], p[2 * i + 1]]);

/** The rounds people walk: each footway there and back, so many metres to each side of its middle. */
export const rounds = (): [number, number][][] => WALKS.map((l, i) => {
  const off = (o: number): [number, number][] => l.map(([x, z], k) => { const [px, pz] = l[Math.max(0, k - 1)], [qx, qz] = l[Math.min(l.length - 1, k + 1)], d = Math.hypot(qx - px, qz - pz); return [x - ((qz - pz) / d) * o, z + ((qx - px) / d) * o]; });
  return [...off(ROOM[i]), ...off(-ROOM[i]).reverse()];
});
