import type { ChunkData } from '../../../map';
import { rgb, type Mesher, type RGB } from '../../mesh';
import { dice, sides, spots, type Side, type Spot } from '../gronland/kit';
import { near } from '../gronland/street';
import { lathe } from '../youngstorget/kit';
import { Lines, inPoly, out, type Ground } from './kit';
import { CEMETERY, FENCE, GRAVES } from './plan';

const FOOT = rgb('#8e8a83'), IRON = rgb('#33383b');
type Roads = ChunkData['roads'];
const box = (l: readonly Spot[], by: number): number[] => [Math.min(...l.map((p) => p[0])) - by, Math.min(...l.map((p) => p[1])) - by, Math.max(...l.map((p) => p[0])) + by, Math.max(...l.map((p) => p[1])) + by];

/**
 * The fence round Vår Frelsers gravlund: iron bars on a footing of granite, in pieces up to FENCE.panel long, left open where a street or
 * a path goes in, which is where its gates are. The bars are in `bars`, drawn with a picture of them (u runs along the fence); the
 * footing is in `stone`. Tells how many pieces there are. Other places bring their own sides and sizes: Vestre gravlund has one without a footing.
 */
export function* fence(bars: Mesher, stone: Mesher, roads: Roads, g: Ground, line: readonly Side[] = sides(CEMETERY), size: { foot: number; high: number; panel: number; /** So near a path that runs along it there is no fence. */ clear?: number } = FENCE): Generator<void, number> {
  const all = roads.map((r) => { const l = spots(r.p); return { l, w: r.w, b: box(l, r.w) }; }); let n = 0, u = 0;
  for (const s of line) {
    const [x0, z0, x1, z1] = box([s.a, s.b], 3), cross = all.filter(({ b }) => b[0] < x1 && b[2] > x0 && b[1] < z1 && b[3] > z0), k = Math.ceil(s.long / size.panel), l = s.long / k; yield;
    for (let j = 0; j < k; j++) {
      const A: Spot = [s.a[0] + ((s.b[0] - s.a[0]) * j) / k, s.a[1] + ((s.b[1] - s.a[1]) * j) / k], B: Spot = [s.a[0] + ((s.b[0] - s.a[0]) * (j + 1)) / k, s.a[1] + ((s.b[1] - s.a[1]) * (j + 1)) / k];
      if (cross.some((r) => through(A, B, r.l, r.w / 2 + 0.4) || (size.clear && [0, 0.25, 0.5, 0.75, 1].some((t) => near(r.l, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t).d < size.clear!)))) { u += l; continue; }
      const ya = g(...A), yb = g(...B), w = 0.2, ox = s.nx * w, oz = s.nz * w, inside: [number, number, number] = [(A[0] + B[0]) / 2 - s.nx * 3, ya, (A[1] + B[1]) / 2 - s.nz * 3];
      if (size.foot) { // both faces of the footing and its top
        out(stone, [A[0] + ox, ya - 0.3, A[1] + oz], [B[0] + ox, yb - 0.3, B[1] + oz], [B[0] + ox, yb + size.foot, B[1] + oz], [A[0] + ox, ya + size.foot, A[1] + oz], inside, FOOT);
        out(stone, [B[0] - ox, yb - 0.3, B[1] - oz], [A[0] - ox, ya - 0.3, A[1] - oz], [A[0] - ox, ya + size.foot, A[1] - oz], [B[0] - ox, yb + size.foot, B[1] - oz], [A[0] + s.nx * 3, ya, A[1] + s.nz * 3], FOOT);
        stone.quad([A[0] + ox, ya + size.foot, A[1] + oz], [B[0] + ox, yb + size.foot, B[1] + oz], [B[0] - ox, yb + size.foot, B[1] - oz], [A[0] - ox, ya + size.foot, A[1] - oz], FOOT);
      }
      const y0 = ya + size.foot, y1 = yb + size.foot;
      bars.quad([A[0], y0, A[1]], [B[0], y1, B[1]], [B[0], y1 + size.high, B[1]], [A[0], y0 + size.high, A[1]], IRON, 255, [u, 0, u + l, 1]); u += l; n++;
      if (n % 25 === 0) yield;
    }
  }
  return n;
}

/** Whether a street or a path goes through the piece A-B of the fence, not along it: one of its lines crosses the piece made longer by `wide` at both ends. */
function through(A: Spot, B: Spot, l: readonly Spot[], wide: number): boolean {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / len, uz = (B[1] - A[1]) / len, a: Spot = [A[0] - ux * wide, A[1] - uz * wide], b: Spot = [B[0] + ux * wide, B[1] + uz * wide];
  const side = (p: Spot, q: Spot, r: Spot): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (let i = 1; i < l.length; i++) {
    const c = l[i - 1], d = l[i], cl = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1, cos = Math.abs(((d[0] - c[0]) * ux + (d[1] - c[1]) * uz) / cl);
    if (cos < 0.9 && side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0) return true;
    // A path that ends at the fence, as those inside do at their gates.
    for (const e of i === 1 ? [c] : i === l.length - 1 ? [d] : []) if (cos < 0.9 && near([A, B], ...e).d < wide + 1.2) return true;
  }
  return false;
}

const STONES: readonly RGB[] = ['#8d8b87', '#6f6d6a', '#a5a29b', '#4c4b4a', '#7d6a62', '#939089', '#5d5f60'].map((c) => rgb(c));
/**
 * Gravestones in rows along the inside of the fence, as in the older parts of the cemetery: most of them upright slabs, some
 * low crosses and a few obelisks. None on the paths, by a tree or a house. Tells where they stand.
 */
export function* graves(to: Mesher, roads: Roads, trees: readonly Spot[], houses: readonly number[][], g: Ground): Generator<void, Spot[]> {
  const paths = roads.map((r) => { const l = spots(r.p); return { l, w: r.w, b: box(l, r.w + 2) }; }), put: Spot[] = [], cells = new Map<string, Spot[]>(), C = 3;
  const [X0, Z0, X1, Z1] = box(CEMETERY, 30), by = (l: readonly Spot[]): boolean => l.some(([x, z]) => x > X0 && x < X1 && z > Z0 && z < Z1);
  const plans = houses.map((h) => { const p = spots(h); return { p, b: box(p, 2) }; }).filter((h) => by(h.p)), ways = new Lines(), walls = new Lines(); yield;
  for (const p of paths) if (by(p.l)) ways.add(p.l, p.w); for (const h of plans) walls.add([...h.p, h.p[0]], 0); const fence = new Lines(); fence.add([...CEMETERY, CEMETERY[0]], 0); yield;
  const key = (x: number, z: number): string => `${Math.floor(x / C)}_${Math.floor(z / C)}`;
  const crowded = (x: number, z: number): boolean => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of cells.get(`${Math.floor(x / C) + i}_${Math.floor(z / C) + j}`) ?? []) if (Math.hypot(a - x, b - z) < 1.7) return true; return false; };
  for (const s of sides(CEMETERY)) {
    if (s.long < 6) continue;
    const ux = (s.b[0] - s.a[0]) / s.long, uz = (s.b[1] - s.a[1]) / s.long, [x0, z0, x1, z1] = box([s.a, s.b], GRAVES.to + 5);
    const green = trees.filter(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1), built = plans.filter(({ b }) => b[0] < x1 && b[2] > x0 && b[1] < z1 && b[3] > z0);
    for (let d = GRAVES.from; d <= GRAVES.to; d += GRAVES.between) {
      for (let t = 2; t < s.long - 2; t += GRAVES.along) {
        if (put.length >= GRAVES.most) return put;
        const r = dice(t * 1.7 + s.a[0], d * 3.1 + s.a[1]), x = s.a[0] + ux * t - s.nx * d + (r - 0.5) * 0.4, z = s.a[1] + uz * t - s.nz * d + (dice(r, t) - 0.5) * 0.4;
        if (r < 0.12 || fence.edge(x, z, GRAVES.from) < GRAVES.from - 0.5 || !inPoly(x, z, CEMETERY) || crowded(x, z)) continue;
        if (ways.edge(x, z, 12) < 0.9 || green.some(([a, b]) => Math.hypot(a - x, b - z) < 1.4) || walls.edge(x, z, 2) < 1.5 || built.some((h) => x > h.b[0] && x < h.b[2] && z > h.b[1] && z < h.b[3] && inPoly(x, z, h.p))) continue;
        if (put.length % 20 === 0) yield;
        stone(to, x, z, g, -s.nx, -s.nz, r); put.push([x, z]); const k = key(x, z), l = cells.get(k); if (l) l.push([x, z]); else cells.set(k, [[x, z]]);
      }
      yield;
    }
  }
  return put;
}
/** One gravestone at (x, z), its face towards (fx, fz), of a kind chosen by r. */
function stone(to: Mesher, x: number, z: number, g: Ground, fx: number, fz: number, r: number): void {
  const y = g(x, z) - 0.15, c = STONES[Math.floor(r * 97) % STONES.length], dx = -fz, dz = fx; // the slab runs across the way it faces
  if (r > 0.97) { to.box(x, y, z, dx, dz, 0.6, 0.5, 0.6, c); lathe(to, x, z, [[0.24, y + 0.5], [0.08, y + 2.3], [0, y + 2.5]], c, 4, Math.atan2(dz, dx) + Math.PI / 4); return; } // an obelisk
  if (r > 0.88) { to.box(x, y, z, dx, dz, 0.12, 1.05, 0.12, c); to.box(x, y + 0.62, z, dx, dz, 0.12, 0.11, 0.55, c); return; } // a cross
  const w = 0.5 + r * 0.45, h = 0.55 + dice(r, x) * 0.6;
  to.box(x, y, z, dx, dz, 0.13, h, w, c);
}
