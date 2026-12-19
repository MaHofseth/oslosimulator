import { CUTS } from './cuts';
import { BOX, surface } from './land';

/** The ground of Sinsenkrysset as triangles that end exactly at the walls of the cuttings, with the floors between them. */
const STEP = 5;
/** What lies between the walls, for painting: ballast, asphalt or a path, as outlines of x, z pairs. */
export const BEDS = CUTS.flatMap((cut) => cut.parts.filter((p) => p.open).map(({ stations: l }) => ({
  color: ({ tram: 'ballast', road: 'road', path: 'foot' } as const)[cut.plan.kind],
  p: [...l.map((q) => [q.x + q.dz * q.l, q.z - q.dx * q.l]), ...[...l].reverse().map((q) => [q.x - q.dz * q.r, q.z + q.dx * q.r])].flat(),
})));
type P = [x: number, z: number, y: number];
/** Every open cutting as a row of shapes without dents, each between two cross-sections. */
const QUADS = CUTS.flatMap((cut) => cut.parts.filter((p) => p.open).flatMap(({ stations: l }) => l.slice(1).map((b, i) => {
  const a = l[i], at = (q: typeof a, o: number): [number, number] => [q.x - q.dz * o, q.z + q.dx * o], ring = [at(a, -a.l), at(a, a.r), at(b, b.r), at(b, -b.l)];
  const ux = b.x - a.x, uz = b.z - a.z, d = ux * ux + uz * uz, xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  return { ring, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], y: (x: number, z: number): number => a.y + (b.y - a.y) * Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / d)) };
})));

/** Cuts a shape along the line from a to b: what lies to its left, and to its right. */
function split(p: P[], a: readonly number[], b: readonly number[]): [P[], P[]] {
  const left: P[] = [], right: P[] = [], side = (q: P): number => (q[1] - a[1]) * (b[0] - a[0]) - (q[0] - a[0]) * (b[1] - a[1]);
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length], s = side(q), t = side(r);
    if (s <= 1e-7) left.push(q); if (s >= -1e-7) right.push(q);
    if ((s < -1e-7 && t > 1e-7) || (s > 1e-7 && t < -1e-7)) { const u = s / (s - t), m: P = [q[0] + (r[0] - q[0]) * u, q[1] + (r[1] - q[1]) * u, q[2] + (r[2] - q[2]) * u]; left.push(m); right.push(m); }
  });
  return [left, right];
}
const big = (p: P[]): boolean => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return Math.abs(a) > 0.002; };

/** Calls `put` with every shape (turned to face up) of a square of ground, its corner points in world metres; `floor` says it lies in a cutting. */
export function fine(x0: number, z0: number, span: number, coarse: (x: number, z: number) => number, put: (p: P[], floor: boolean) => void): void {
  const from = [Math.max(x0, BOX[0]), Math.max(z0, BOX[1])], to = [Math.min(x0 + span, BOX[2]), Math.min(z0 + span, BOX[3])];
  for (let z = from[1]; z < to[1]; z += STEP) for (let x = from[0]; x < to[0]; x += STEP) {
    const at = (a: number, b: number): P => [a, b, surface(a, b, coarse(a, b))], A = at(x, z), B = at(x + STEP, z), C = at(x, z + STEP), D = at(x + STEP, z + STEP);
    const near = QUADS.filter(({ box }) => box[0] < x + STEP && box[2] > x && box[1] < z + STEP && box[3] > z);
    for (const t of [[A, C, B], [B, C, D]]) {
      let rest: P[][] = [t];
      for (const q of near) {
        const next: P[][] = [];
        for (let p of rest) {
          // What is outside any of its four sides stays; what is left lies inside it.
          for (let i = 0; i < 4 && p.length; i++) { const [inside, out] = split(p, q.ring[i], q.ring[(i + 1) % 4]); if (out.length > 2 && big(out)) next.push(out); p = inside.length > 2 && big(inside) ? inside : []; }
          if (p.length) put(p.map(([a, b]): P => [a, b, q.y(a, b)]), true);
        }
        rest = next;
      }
      for (const p of rest) put(p, false);
    }
  }
}
