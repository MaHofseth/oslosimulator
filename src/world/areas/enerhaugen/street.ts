import { rgb, type Mesher, type Vec } from '../../mesh';
import type { Flight } from '../../steps';
import type { Spot } from '../gronland/kit';
import { shaft } from './blocks';
import { SQUARE, STEPS } from './plan';

type Ground = (x: number, z: number) => number;
/** How high a step is at most, and how long the pieces are that a flight is laid in, so that it follows the hill. */
const RISER = 0.165, PIECE = 1.8;
/** The steps as flights to stand on: they follow the ground, a hair above it. */
export function flights(g: Ground): Flight[] {
  const out: Flight[] = [];
  for (const { l, w } of STEPS) {
    // Points along the line, and the direction across it at each, so that the pieces meet.
    const at: Spot[] = []; for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / PIECE)); for (let k = i > 1 ? 1 : 0; k <= n; k++) at.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
    const edge = at.map(([x, z], i): [Spot, Spot] => { const p = at[Math.max(0, i - 1)], q = at[Math.min(at.length - 1, i + 1)], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d, nz = (q[0] - p[0]) / d; return [[x - (nx * w) / 2, z - (nz * w) / 2], [x + (nx * w) / 2, z + (nz * w) / 2]]; });
    const y = edge.map(([a, b], i) => Math.max(g(...at[i]), g(...a), g(...b)) + 0.02);
    for (let i = 1; i < at.length; i++) { const up = y[i] >= y[i - 1], [lo, hi] = up ? [i - 1, i] : [i, i - 1], turn = ([a, b]: [Spot, Spot]): [Spot, Spot] => (up ? [a, b] : [b, a]); out.push({ foot: turn(edge[lo]), head: turn(edge[hi]), y0: y[lo], y1: y[hi], n: Math.max(1, Math.ceil((y[hi] - y[lo]) / RISER)) }); }
  }
  return out;
}

const STONE = rgb('#8d8981'), STONE2 = rgb('#a09c93'), RAIL = rgb('#34383a');
/** The steps drawn: treads, risers and the cheeks down into the ground, and a handrail on the right going up. */
export function stairs(to: Mesher, all: readonly Flight[]): void {
  for (const f of all) {
    const at = (s: 0 | 1, t: number, y: number): Vec => [f.foot[s][0] + (f.head[s][0] - f.foot[s][0]) * t, y, f.foot[s][1] + (f.head[s][1] - f.foot[s][1]) * t], dy = (f.y1 - f.y0) / f.n;
    for (let k = 0; k < f.n; k++) {
      const a = k / f.n, b = (k + 1) / f.n, y = f.y0 + (k + 1) * dy; to.quad(at(0, a, y), at(1, a, y), at(1, b, y), at(0, b, y), STONE2); to.quad(at(0, a, y - dy - 0.02), at(1, a, y - dy - 0.02), at(1, a, y), at(0, a, y), STONE);
      to.quad(at(0, b, f.y0 - 0.8), at(0, a, f.y0 - 0.8), at(0, a, y), at(0, b, y), STONE); to.quad(at(1, a, f.y0 - 0.8), at(1, b, f.y0 - 0.8), at(1, b, y), at(1, a, y), STONE);
    }
    const [p, q] = [at(1, 0, f.y0 + 0.95), at(1, 1, f.y1 + 0.95)], [u, v] = [at(0, 0, f.y0 + 0.95), at(0, 1, f.y1 + 0.95)], k = 0.03; // thin, but seen from both sides
    for (const [m, n] of [[p, q], [u, v]] as const) { to.quad([m[0], m[1] - k, m[2]], [n[0], n[1] - k, n[2]], [n[0], n[1] + k, n[2]], [m[0], m[1] + k, m[2]], RAIL); to.quad([n[0], n[1] - k, n[2]], [m[0], m[1] - k, m[2]], [m[0], m[1] + k, m[2]], [n[0], n[1] + k, n[2]], RAIL); to.post(m[0], m[1] - 0.97, m[2], 0.025, 0.97, RAIL, 4); }
  }
}

const GRANITE = rgb('#96655a'), GRANITE2 = rgb('#7f544b'), EARTH = rgb('#4a3d30'), GREEN = rgb('#4f7040'), GREEN2 = rgb('#426236'), SEAT = rgb('#2f5247'), POLE = rgb('#31443c'), SHADE = rgb('#5d6a64'), GLOW = rgb('#f1e6c6'), BRONZE = rgb('#4b4335');
/** What stands on Grønlands torg: planters of red granite with a green bench along each side, lamps with a broad flat shade, and the dancer of bronze. */
export function furniture(to: Mesher, g: Ground): number {
  let n = 0;
  for (const [a, b] of SQUARE.planters) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = Math.min(g(...a), g(...b)) - 0.1; n++;
    to.box(x, y, z, dx, dz, 1.9, 0.78, len, GRANITE); to.box(x, y + 0.78, z, dx, dz, 1.4, 0.03, len - 0.5, EARTH);
    for (let k = 0; k < 6; k++) { const t = ((k + 0.5) / 6 - 0.5) * (len - 0.9); to.box(x + dx * t, y + 0.8, z + dz * t, dx, dz, 1 + (k % 2) * 0.2, 0.4 + (k % 3) * 0.09, (len - 0.9) / 6 + 0.05, k % 2 ? GREEN : GREEN2); }
    for (const q of [-1, 1]) { const ox = -dz * q * 1.32, oz = dx * q * 1.32; to.box(x + ox, y + 0.5, z + oz, dx, dz, 0.46, 0.06, len - 1.6, SEAT); for (const t of [-0.35, 0, 0.35]) to.box(x + ox + dx * len * t, y, z + oz + dz * len * t, dx, dz, 0.4, 0.5, 0.12, GRANITE2); }
  }
  for (const [x, z] of SQUARE.lamps) { const y = g(x, z); to.post(x, y - 0.1, z, 0.13, 0.7, POLE, 8); to.post(x, y, z, 0.065, 4.4, POLE, 6); shaft(to, x, z, y + 4.1, y + 4.4, 0.16, 0.2, 8, GLOW); shaft(to, x, z, y + 4.4, y + 4.4, 0.05, 0.62, 12, GLOW); shaft(to, x, z, y + 4.4, y + 4.62, 0.62, 0.05, 12, SHADE); n++; }
  { // the dancer: one leg lifted, one arm up
    const [x, z] = SQUARE.dancer, y = g(x, z); shaft(to, x, z, y - 0.1, y + 0.62, 0.62, 0.6, 14, GRANITE2); shaft(to, x, z, y + 0.62, y + 0.62, 0.6, 0, 14, GRANITE); const h = y + 0.62;
    to.box(x, h, z, 1, 0, 0.16, 0.85, 0.16, BRONZE); to.box(x + 0.25, h + 0.5, z, 1, 0, 0.15, 0.17, 0.55, BRONZE); to.box(x + 0.5, h + 0.18, z, 1, 0, 0.14, 0.4, 0.14, BRONZE); to.box(x, h + 0.85, z, 1, 0, 0.26, 0.62, 0.42, BRONZE); to.box(x, h + 1.5, z, 1, 0, 0.2, 0.25, 0.2, BRONZE); to.box(x - 0.3, h + 1.25, z, 1, 0, 0.12, 0.75, 0.12, BRONZE); to.box(x + 0.42, h + 1.28, z, 1, 0, 0.12, 0.12, 0.5, BRONZE); n++;
  }
  return n;
}
