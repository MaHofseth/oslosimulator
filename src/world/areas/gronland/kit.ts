import * as THREE from 'three';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';

/** Small tools for houses drawn from the map's outlines, in the manner of storo/buildings.ts: vertex colours, and panes in a mesh of their own that lights up at night. */
export type Spot = readonly [x: number, z: number];
/** One side of an outline, from `a` to `b` as seen from outside, left to right; (nx, nz) points out. */
export interface Side { a: Spot; b: Spot; long: number; nx: number; nz: number; i: number }
export interface Set { wall: Mesher; glass: Mesher }

export const spots = (p: readonly number[]): Spot[] => Array.from({ length: p.length / 2 }, (_, i): Spot => [p[2 * i], p[2 * i + 1]]);
const turned = (p: readonly Spot[]): readonly Spot[] => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s > 0 ? [...p].reverse() : p; };
export const sides = (p: readonly Spot[]): Side[] => turned(p).flatMap((a, i, l) => { const b = l[(i + 1) % l.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]); return long < 0.05 ? [] : [{ a, b, long, i, nx: -(b[1] - a[1]) / long, nz: (b[0] - a[0]) / long }]; });
/** A spot on a side: metres along it, height, and metres out. */
export const on = (s: Side, t: number, y: number, out = 0): Vec => [s.a[0] + ((s.b[0] - s.a[0]) * t) / s.long + s.nx * out, y, s.a[1] + ((s.b[1] - s.a[1]) * t) / s.long + s.nz * out];
export const flat = (to: Mesher, s: Side, t0: number, t1: number, y0: number, y1: number, c: RGB, out = 0): void => to.quad(on(s, t0, y0, out), on(s, t1, y0, out), on(s, t1, y1, out), on(s, t0, y1, out), c);
/** Something square that stands out from a side: a fin, a band, a buttress. */
export const bar = (to: Mesher, s: Side, t0: number, t1: number, y0: number, y1: number, out: number, c: RGB): void => {
  flat(to, s, t0, t1, y0, y1, c, out); const p = (t: number, y: number, o: number): Vec => on(s, t, y, o);
  to.quad(p(t0, y0, 0), p(t0, y0, out), p(t0, y1, out), p(t0, y1, 0), c); to.quad(p(t1, y0, out), p(t1, y0, 0), p(t1, y1, 0), p(t1, y1, out), c); to.quad(p(t0, y1, out), p(t1, y1, out), p(t1, y1, 0), p(t0, y1, 0), c);
};
/** Pane colours: the first two stay dark at night, behind the others there is light (see `LIT`). */
export const PANES = ['#3f5262', '#465a6b', '#56697a', '#5e7283'].map((c) => rgb(c));
/** Shader code for `rooms()`: how much of a pane is lit, told by how light it is. */
export const LIT = 'step(.091, diffuseColor.r)';
/** A number from 0 to 1, always the same for the same two. */
export const dice = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Panes side by side, some of them lit. */
export const panes = (to: Set, s: Side, t0: number, t1: number, y0: number, y1: number, wide: number, out = 0.02): void => {
  const n = Math.max(1, Math.round((t1 - t0) / wide));
  for (let k = 0; k < n; k++) flat(to.glass, s, t0 + ((t1 - t0) * k) / n, t0 + ((t1 - t0) * (k + 1)) / n, y0, y1, PANES[(dice(Math.floor(k / 2) + s.i * 17, Math.round(y0)) < 0.5 ? 2 : 0) + (k % 2)], out);
};
/** A flat roof over an outline, or a floor seen from below. */
export const lid = (to: Mesher, p: readonly Spot[], y: number, c: RGB, down = false): void => {
  const l = turned(p).map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(l, [])) { const [A, B, C] = [l[i], l[j], l[k]].map((v): Vec => [v.x, y, v.y]); const up = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]) > 0; if (up !== down) to.quad(A, B, C, C, c); else to.quad(A, C, B, B, c); }
};
/** The outline as walls for the camera and the walker, from `low` to `high`. */
export const prism = (pos: number[], p: readonly Spot[], low: number, high: number): void => p.forEach(([x, z], i) => { const [a, b] = p[(i + 1) % p.length]; pos.push(x, low, z, a, low, b, a, high, b, x, low, z, a, high, b, x, high, z); });
/** A box along (ux, uz) from s0 to s1 and across from d0 to d1 (to the right, which is (-uz, ux)), round the point o. */
export const block = (to: Mesher, o: Spot, ux: number, uz: number, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, c: RGB, top = true): void => {
  const at = (s: number, d: number, y: number): Vec => [o[0] + ux * s - uz * d, y, o[1] + uz * s + ux * d], q = (a: [number, number], b: [number, number]): void => to.quad(at(...a, y0), at(...b, y0), at(...b, y1), at(...a, y1), c);
  // Corners in order round the outside, whichever way the axes turn.
  const ring: [number, number][] = [[s0, d0], [s0, d1], [s1, d1], [s1, d0]], cw = (s1 - s0) * (d1 - d0) > 0;
  for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4]; if (cw) q(a, b); else q(b, a); }
  if (top) { const r = ring.map(([s, d]) => at(s, d, y1)); if (cw) to.quad(r[0], r[1], r[2], r[3], c); else to.quad(r[0], r[3], r[2], r[1], c); }
};
