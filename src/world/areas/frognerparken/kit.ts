import type { Flight, Landing } from '../../steps';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { solid } from '../youngstorget/kit';
import { out } from '../sthanshaugen/kit';
import { local, park, U, V, type Spot, type Steps } from './plan';

export type Ground = (x: number, z: number) => number;
export const GRANITE = rgb('#cdc7b9'), PALE = rgb('#d6d1c5'), DARK = rgb('#a49f95'), BRONZE = rgb('#617d70'), IRON = rgb('#23282a'), GLASS = rgb('#e9e4cf'), SOIL = rgb('#4a3f33'), GRASS = rgb('#6d8a3f');

/** Where a figure stands: which one, its place, which way it turns (radians from east towards south), and its size. */
export interface Put { kind: string; x: number; y: number; z: number; turn: number; k: number }
/** What the park is drawn into, and what one bumps into, stands on and sees in many copies. */
export class Works {
  readonly stone: Mesher; readonly paving: Mesher; readonly metal: Mesher; readonly leaf: Mesher; readonly flat: Mesher; readonly bloom: Mesher; readonly water: Mesher; readonly glow: Mesher;
  /** What is drawn from near the Monolith only, of iron and of granite, and what stands in for it further off. */
  readonly iron: Mesher; /** Fences of wire round the baths and the tennis courts. */ readonly wire: Mesher; readonly people: Mesher; readonly afar: Mesher;
  readonly hard: number[] = []; readonly flights: Flight[] = []; readonly landings: Landing[] = [];
  /** Lengths of balustrade: x, y, z, along x and z, and how long. */
  readonly rails: number[] = []; /** Benches and lamp posts in the same way. */ readonly seats: number[] = []; readonly posts: number[] = []; readonly put: Put[] = [];
  constructor(at: Spot) { const m = (): Mesher => new Mesher(at[0], at[1]); [this.stone, this.paving, this.metal, this.leaf, this.flat, this.bloom, this.water, this.glow, this.iron, this.wire, this.people, this.afar] = [m(), m(), m(), m(), m(), m(), m(), m(), m(), m(), m(), m()]; }
  *[Symbol.iterator](): Generator<Mesher> { yield* [this.stone, this.paving, this.metal, this.leaf, this.flat, this.bloom, this.water, this.glow, this.iron, this.wire, this.people, this.afar]; }
}

export const P = (u: number, v: number, y: number): Vec => { const [x, z] = park(u, v); return [x, y, z]; };
/** The way a direction in u and v points, in radians from east towards south. */
export const turn = (du: number, dv: number): number => Math.atan2(du * U[1] + dv * V[1], du * U[0] + dv * V[0]);
/** A level piece facing up, cut into squares no bigger than `most` so that light falls evenly on it. */
export function top(to: Mesher, u0: number, u1: number, v0: number, v1: number, y: number, c: RGB): void { to.quad(P(u0, v0, y), P(u1, v0, y), P(u1, v1, y), P(u0, v1, y), c); }
/** A block along the axis. */
export function block(to: Mesher, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, c: RGB): void { const [x, z] = park((u0 + u1) / 2, (v0 + v1) / 2); to.box(x, y0, z, V[0], V[1], u1 - u0, y1 - y0, v1 - v0, c); }
export function hardBlock(w: Works, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number): void { const [x, z] = park((u0 + u1) / 2, (v0 + v1) / 2); solid(w.hard, x, z, V[0], V[1], v1 - v0, u1 - u0, y0, y1); }
/** An upright wall from one spot in u and v to another, seen from the side where `from` is not. */
export function face(to: Mesher, a: Spot, b: Spot, y0: number, y1: number, c: RGB, from: Spot): void { out(to, P(...a, y0), P(...b, y0), P(...b, y1), P(...a, y1), P(...from, (y0 + y1) / 2), c); }

/** A flat shape in u and v at one height, as triangles round its first corner that does it, for shapes without holes. */
export function shape(to: Mesher, p: readonly Spot[], y: (u: number, v: number) => number, c: RGB): void {
  // Ears are cut off one by one, which is enough for the small beds and lawns here.
  let l = [...p]; const area = l.reduce((s, q, i) => { const r = l[(i + 1) % l.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0); if (area < 0) l.reverse();
  const cross = (a: Spot, b: Spot, d: Spot): number => (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
  for (let guard = 0; l.length > 2 && guard < 400; guard++) {
    const n = l.length; let cut = -1;
    for (let i = 0; i < n && cut < 0; i++) {
      const a = l[(i + n - 1) % n], b = l[i], d = l[(i + 1) % n]; if (cross(a, b, d) <= 1e-6) { if (Math.abs(cross(a, b, d)) <= 1e-6) cut = i; continue; }
      if (!l.some((q) => q !== a && q !== b && q !== d && cross(a, b, q) >= 0 && cross(b, d, q) >= 0 && cross(d, a, q) >= 0)) cut = i;
    }
    if (cut < 0) break;
    const a = l[(cut + n - 1) % n], b = l[cut], d = l[(cut + 1) % n]; if (cross(a, b, d) > 1e-6) { const v = [a, b, d].map((q) => P(q[0], q[1], y(...q))); to.quad(v[0], v[1], v[2], v[2], c); }
    l = l.filter((_, i) => i !== cut);
  }
}

/** Steps drawn one by one, with their sides, and laid to be walked on. */
export function stair(w: Works, s: Steps, c: RGB = PALE): void {
  const dv = (s.v1 - s.v0) / s.n, dy = (s.y1 - s.y0) / s.n, back = Math.sign(dv), low = s.y0 - 0.3;
  for (let i = 0; i < s.n; i++) {
    const v = s.v0 + i * dv, y = s.y0 + (i + 1) * dy, a: Spot = [s.u0, v], b: Spot = [s.u1, v];
    face(w.stone, a, b, y - dy, y, GRANITE, [(s.u0 + s.u1) / 2, v + back]);
    if (back > 0) top(w.paving, s.u0, s.u1, v, v + dv, y, c); else top(w.paving, s.u0, s.u1, v + dv, v, y, c);
    for (const u of [s.u0, s.u1]) face(w.stone, [u, v], [u, v + dv], low, y, GRANITE, [(s.u0 + s.u1) / 2, v]);
  }
  const q = (u: number, v: number): Spot => park(u, v);
  w.flights.push({ foot: [q(s.u0, s.v0), q(s.u1, s.v0)], head: [q(s.u0, s.v1), q(s.u1, s.v1)], y0: s.y0, y1: s.y1, n: s.n });
}
/** A level floor to stand on, from corners in u and v. */
export const land = (w: Works, p: readonly Spot[], y: number): void => { w.landings.push({ y, p: p.flatMap(([u, v]) => park(u, v)) }); };
export const rect = (u0: number, u1: number, v0: number, v1: number): Spot[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

export const RAIL = 1.02;
/** A balustrade of granite along a line in u and v, with a square post where it bends, at its ends and now and then between. */
export function balustrade(w: Works, line: readonly Spot[], y: number | ((u: number, v: number) => number), o: { ends?: boolean; every?: number } = {}): void {
  const h = typeof y === 'number' ? () => y : y, post = (u: number, v: number, along: Spot): void => { const [x, z] = park(u, v), g = h(u, v); w.stone.box(x, g - 0.25, z, along[0], along[1], 0.46, 1.36, 0.46, GRANITE); w.stone.box(x, g + 1.11, z, along[0], along[1], 0.56, 0.09, 0.56, PALE); };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 2)), at = (t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const A = park(...a), B = park(...b), d: Spot = [(B[0] - A[0]) / long, (B[1] - A[1]) / long];
    for (let k = 0; k < n; k++) { const m = at((k + 0.5) / n), [x, z] = park(...m); w.rails.push(x, h(...m), z, d[0], d[1], long / n); if (k && k % (o.every ?? 3) === 0) post(...at(k / n), d); }
    if (i > 1 || o.ends !== false) post(...a, d); if (i === line.length - 1 && o.ends !== false) post(...b, d);
    const [x, z] = park(...at(0.5)), g = Math.min(h(...a), h(...b)); solid(w.hard, x, z, d[0], d[1], long + 0.3, 0.34, g - 0.5, Math.max(h(...a), h(...b)) + RAIL);
  }
}
/** Heights over the park's own floors, by u and v. */
export const over = (g: Ground) => (u: number, v: number): number => g(...park(u, v));
export { local };
