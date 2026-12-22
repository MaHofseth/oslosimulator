import * as THREE from 'three';
import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import { sides, type Side, type Spot } from '../gronland/kit';

/** Small tools for St. Hanshaugen, besides those of Grønland (gronland/kit.ts): houses laid out along their own axes, roofs, and pools of still water. */
export type Ground = (x: number, z: number) => number;

/** A house's own axes: from `o`, s runs along (ux, uz) and d to the right of it, (-uz, ux). Found from the longest side of its outline. */
export interface Frame { o: Spot; ux: number; uz: number }
export function frame(p: readonly Spot[]): Frame & { long: number; wide: number } {
  let best = 0, ux = 1, uz = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; ux = (b[0] - a[0]) / l; uz = (b[1] - a[1]) / l; } }
  const s = p.map(([x, z]) => x * ux + z * uz), d = p.map(([x, z]) => -x * uz + z * ux), s0 = Math.min(...s), d0 = Math.min(...d);
  return { o: [ux * s0 - uz * d0, uz * s0 + ux * d0], ux, uz, long: Math.max(...s) - s0, wide: Math.max(...d) - d0 };
}
export const at = (f: Frame, s: number, d: number, y: number): Vec => [f.o[0] + f.ux * s - f.uz * d, y, f.o[1] + f.uz * s + f.ux * d];
export const spot = (f: Frame, s: number, d: number): Spot => [f.o[0] + f.ux * s - f.uz * d, f.o[1] + f.uz * s + f.ux * d];
/** Where a point lies along a frame and across it. */
export const local = (f: Frame, [x, z]: Spot): [s: number, d: number] => { const dx = x - f.o[0], dz = z - f.o[1]; return [dx * f.ux + dz * f.uz, -dx * f.uz + dz * f.ux]; };

/** A quad that faces away from `inside`, whichever way its corners were given. */
export function out(to: Mesher, a: Vec, b: Vec, c: Vec, d: Vec, inside: Vec, col: RGB): void {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], m = [(a[0] + b[0] + c[0]) / 3 - inside[0], (a[1] + b[1] + c[1]) / 3 - inside[1], (a[2] + b[2] + c[2]) / 3 - inside[2]];
  if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0) to.quad(a, b, c, d, col); else to.quad(a, d, c, b, col);
}
/** One side of a house's frame as a Side of gronland/kit.ts, its front away from the middle (ms, md). */
export function side(f: Frame, a: [number, number], b: [number, number], ms: number, md: number): Side {
  const A = spot(f, ...a), B = spot(f, ...b), long = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = -(B[1] - A[1]) / long, nz = (B[0] - A[0]) / long, [cx, cz] = spot(f, ms, md);
  const flip = nx * ((A[0] + B[0]) / 2 - cx) + nz * ((A[1] + B[1]) / 2 - cz) < 0;
  return flip ? { a: B, b: A, long, nx: -nx, nz: -nz, i: 0 } : { a: A, b: B, long, nx, nz, i: 0 };
}
/** The four sides of a box of the frame, from s0 to s1 and d0 to d1. */
export const four = (f: Frame, s0: number, s1: number, d0: number, d1: number): Side[] => {
  const ms = (s0 + s1) / 2, md = (d0 + d1) / 2;
  return [side(f, [s0, d0], [s1, d0], ms, md), side(f, [s1, d0], [s1, d1], ms, md), side(f, [s1, d1], [s0, d1], ms, md), side(f, [s0, d1], [s0, d0], ms, md)].map((s, i) => ({ ...s, i }));
};

/**
 * A roof over a box of the frame with its ridge along s, or along d if `across`: hipped, or with gables in the colour `gable`.
 * It rises `rise` over the eaves at `y`, and overhangs by `eave`.
 */
export function roof(to: Mesher, f: Frame, s0: number, s1: number, d0: number, d1: number, y: number, rise: number, c: RGB, o: { gable?: RGB; across?: boolean; eave?: number } = {}): void {
  const e = o.eave ?? 0.4, [a0, a1, b0, b1] = o.across ? [d0 - e, d1 + e, s0 - e, s1 + e] : [s0 - e, s1 + e, d0 - e, d1 + e];
  const P = (a: number, b: number, h: number): Vec => (o.across ? at(f, b, a, h) : at(f, a, b, h)), m = (b0 + b1) / 2, hip = o.gable ? 0 : Math.min((b1 - b0) / 2, (a1 - a0) / 2);
  const inside = P((a0 + a1) / 2, m, y - 2), top = y + rise;
  out(to, P(a0, b0, y), P(a1, b0, y), P(a1 - hip, m, top), P(a0 + hip, m, top), inside, c);
  out(to, P(a1, b1, y), P(a0, b1, y), P(a0 + hip, m, top), P(a1 - hip, m, top), inside, c);
  const ends = o.gable ?? c;
  out(to, P(a0, b1, y), P(a0, b0, y), P(a0 + hip, m, top), P(a0 + hip, m, top), inside, ends);
  out(to, P(a1, b0, y), P(a1, b1, y), P(a1 - hip, m, top), P(a1 - hip, m, top), inside, ends);
}
/** A pointed roof of `n` sides over a ring round (x, z), from radius r at y up to the tip. */
export function spire(to: Mesher, x: number, z: number, r: number, y: number, tip: number, c: RGB, n = 8, turn = Math.PI / 8, from = 0, upto = n): void {
  for (let k = from; k < upto; k++) {
    const a = turn + (k / n) * Math.PI * 2, b = turn + ((k + 1) / n) * Math.PI * 2;
    out(to, [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x, tip, z], [x, tip, z], [x, y - 1, z], c);
  }
}
/** Walls round a ring of `n` sides, as for a round tower or an apse. */
export function drum(to: Mesher, x: number, z: number, r: number, y0: number, y1: number, c: RGB, n = 8, turn = Math.PI / 8, from = 0, upto = n): void {
  for (let k = from; k < upto; k++) {
    const a = turn + (k / n) * Math.PI * 2, b = turn + ((k + 1) / n) * Math.PI * 2;
    out(to, [x + Math.cos(a) * r, y0, z + Math.sin(a) * r], [x + Math.cos(b) * r, y0, z + Math.sin(b) * r], [x + Math.cos(b) * r, y1, z + Math.sin(b) * r], [x + Math.cos(a) * r, y1, z + Math.sin(a) * r], [x, (y0 + y1) / 2, z], c);
  }
}

/** The outline as sides facing out. */
export const round = (p: readonly Spot[]): Side[] => sides(p);
/** A flat polygon at height y, facing up. */
export function floor(to: Mesher, p: readonly Spot[], y: number, c: RGB): number {
  const l = p.map(([x, z]) => new THREE.Vector2(x, z)); if (THREE.ShapeUtils.isClockWise(l)) l.reverse();
  const t = THREE.ShapeUtils.triangulateShape(l, []);
  for (const [i, j, k] of t) { const v = [l[i], l[j], l[k]].map((q): Vec => [q.x, y, q.y]), up = (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) - (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) > 0; if (up) to.quad(v[0], v[1], v[2], v[2], c); else to.quad(v[0], v[2], v[1], v[1], c); }
  return t.length;
}

/** The part of a polygon on the side of a line where along · p ≥ cut. */
export function clip(p: readonly Spot[], along: Spot, cut: number, keep: 1 | -1): Spot[] {
  const out: Spot[] = [], v = (q: Spot): number => keep * (q[0] * along[0] + q[1] * along[1] - cut);
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], va = v(a), vb = v(b);
    if (va >= 0) out.push(a);
    if ((va >= 0) !== (vb >= 0)) { const t = va / (va - vb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}

const COPING = rgb('#9c9890'), WALL = rgb('#85817a'), FOAM = rgb('#dfe7ea');
/** What a basin is made of: its stone in `stone`, and its water, each step flat, in `water`. */
export interface Pool { level: number[]; parts: Spot[][]; top: number }
/**
 * A basin of still water with a granite rim: the water lies flat in each of its steps, a little over the highest ground under it, so that
 * the map's ground never shows through. The rim stands 0.3 m over the highest step and goes down into the ground all round.
 */
export function basin(stone: Mesher, water: Mesher, b: { edge: readonly Spot[]; steps: number; fall: Spot; apron?: number }, g: Ground): Pool {
  const along = (q: Spot): number => q[0] * b.fall[0] + q[1] * b.fall[1], lo = Math.min(...b.edge.map(along)), hi = Math.max(...b.edge.map(along)), parts: Spot[][] = [], level: number[] = [];
  for (let k = 0; k < b.steps; k++) {
    const c0 = lo + ((hi - lo) * k) / b.steps, c1 = lo + ((hi - lo) * (k + 1)) / b.steps, part = clip(clip(b.edge, b.fall, c0, 1), b.fall, c1, -1);
    if (part.length < 3) continue;
    // The highest ground under the water, from its edge and a grid inside.
    const xs = part.map((q) => q[0]), zs = part.map((q) => q[1]); let top = Math.max(...part.map((q) => g(...q)));
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1.5) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 1.5) if (inPoly(x, z, part)) top = Math.max(top, g(x, z));
    parts.push(part); level.push(top + 0.08);
  }
  for (let k = 0; k < parts.length; k++) {
    floor(water, parts[k], level[k], [255, 255, 255]);
    // Where the water falls to the next step down: a sheet of foam across the basin.
    if (k + 1 < parts.length) {
      const c = lo + ((hi - lo) * (k + 1)) / b.steps, on = parts[k].filter((q) => Math.abs(along(q) - c) < 1e-6), [ax, az] = [-b.fall[1], b.fall[0]];
      if (on.length >= 2) { on.sort((p, q) => p[0] * ax + p[1] * az - (q[0] * ax + q[1] * az)); const [p, q] = [on[0], on[on.length - 1]]; out(water, [p[0], level[k + 1], p[1]], [q[0], level[k + 1], q[1]], [q[0], level[k], q[1]], [p[0], level[k], p[1]], [p[0] + b.fall[0] * -2, level[k], p[1] + b.fall[1] * -2], FOAM); }
    }
  }
  const top = Math.max(...level) + 0.3, levelAt = (q: Spot): number => { const c = along(q); return level[Math.min(level.length - 1, Math.max(0, Math.floor(((c - lo) / (hi - lo || 1)) * b.steps)))] ?? level[0]; };
  // The rim: 0.4 m of granite round the edge, outside the water, from a little under the ground up to `top` by the highest step and 0.25 m over the water elsewhere.
  for (const s of round(b.edge)) {
    const n = Math.max(1, Math.ceil(s.long / 3));
    for (let k = 0; k < n; k++) {
      const t0 = (s.long * k) / n, t1 = (s.long * (k + 1)) / n, p = (t: number, o: number): Spot => [s.a[0] + ((s.b[0] - s.a[0]) * t) / s.long + s.nx * o, s.a[1] + ((s.b[1] - s.a[1]) * t) / s.long + s.nz * o];
      const h0 = levelAt(p(t0, 0)) + 0.25, h1 = levelAt(p(t1, 0)) + 0.25, w = 0.4, A = p(t0, 0), B = p(t1, 0), C = p(t1, w), D = p(t0, w), mid = p((t0 + t1) / 2, -1);
      const inside: Vec = [mid[0], Math.min(h0, h1) - 5, mid[1]];
      out(stone, [D[0], g(...D) - 0.3, D[1]], [C[0], g(...C) - 0.3, C[1]], [C[0], h1, C[1]], [D[0], h0, D[1]], [mid[0], h0, mid[1]], WALL); // the outer face
      out(stone, [A[0], h0, A[1]], [B[0], h1, B[1]], [C[0], h1, C[1]], [D[0], h0, D[1]], inside, COPING); // the top
      out(stone, [B[0], h1 - 0.6, B[1]], [A[0], h0 - 0.6, A[1]], [A[0], h0, A[1]], [B[0], h1, B[1]], [D[0], h0, D[1]], WALL); // the inner face, down into the water
    }
  }
  if (b.apron) terrace(stone, b.edge, 0.4, b.apron, top - 0.2, g);
  return { level, parts, top };
}
const PAVING = rgb('#a8a39a');
/**
 * A paved walk round a basin that stands up on a slope, `wide` metres beyond its rim (`rim` wide) and as high as `y`, held up by a
 * wall where the ground is lower. The basin's edge must be convex.
 */
export function terrace(to: Mesher, edge: readonly Spot[], rim: number, wide: number, y: number, g: Ground): Spot[] {
  const s = round(edge), line = (k: number, o: number): [Spot, Spot] => [[s[k].a[0] + s[k].nx * o, s[k].a[1] + s[k].nz * o], [s[k].b[0] + s[k].nx * o, s[k].b[1] + s[k].nz * o]];
  const meet = ([a, b]: [Spot, Spot], [c, d]: [Spot, Spot]): Spot => { const r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], den = r[0] * q[1] - r[1] * q[0], t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den; return [a[0] + r[0] * t, a[1] + r[1] * t]; };
  const ring = (o: number): Spot[] => s.map((_, k) => meet(line((k + s.length - 1) % s.length, o), line(k, o))), inner = ring(rim), outer = ring(rim + wide), n = s.length;
  for (let k = 0; k < n; k++) {
    const [a, b, c, d] = [inner[k], inner[(k + 1) % n], outer[(k + 1) % n], outer[k]], mid: Vec = [(a[0] + b[0]) / 2, y - 3, (a[1] + b[1]) / 2];
    out(to, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], mid, PAVING);
    // The wall under its outer edge, in pieces that follow the ground, with a coping on it.
    const len = Math.hypot(c[0] - d[0], c[1] - d[1]), m = Math.max(1, Math.ceil(len / 3)), centre: Vec = [(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2];
    for (let j = 0; j < m; j++) {
      const p = (t: number): Spot => [d[0] + (c[0] - d[0]) * t, d[1] + (c[1] - d[1]) * t], P = p(j / m), Q = p((j + 1) / m);
      out(to, [P[0], g(...P) - 0.3, P[1]], [Q[0], g(...Q) - 0.3, Q[1]], [Q[0], y + 0.35, Q[1]], [P[0], y + 0.35, P[1]], centre, WALL);
    }
    out(to, [d[0], y + 0.35, d[1]], [c[0], y + 0.35, c[1]], [c[0] - (c[0] - b[0]) * 0.06, y + 0.35, c[1] - (c[1] - b[1]) * 0.06], [d[0] - (d[0] - a[0]) * 0.06, y + 0.35, d[1] - (d[1] - a[1]) * 0.06], [centre[0], y - 3, centre[2]], COPING);
  }
  return outer;
}
/** Is a point inside a polygon? */
export function inPoly(x: number, z: number, p: readonly Spot[]): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; }
  return c;
}

/** The lines of streets and paths, sorted into squares so that it is quick to ask whether a point is near one of them. */
export class Lines {
  private readonly cells = new Map<number, number[]>();
  /** Each piece as ax, az, bx, bz and half its width. */
  private readonly seg: number[] = [];
  private widest = 0;
  constructor(private readonly size = 8) {}
  add(l: readonly Spot[], wide: number): void {
    for (let i = 1; i < l.length; i++) {
      const [ax, az] = l[i - 1], [bx, bz] = l[i], k = this.seg.length / 5; this.seg.push(ax, az, bx, bz, wide / 2); this.widest = Math.max(this.widest, wide / 2);
      const r = wide / 2, i0 = Math.floor((Math.min(ax, bx) - r) / this.size), i1 = Math.floor((Math.max(ax, bx) + r) / this.size), j0 = Math.floor((Math.min(az, bz) - r) / this.size), j1 = Math.floor((Math.max(az, bz) + r) / this.size);
      for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) { const c = a * 100003 + b, list = this.cells.get(c); if (list) list.push(k); else this.cells.set(c, [k]); }
    }
  }
  /** How far a point is from the edge of the nearest street or path within `reach` metres of it, or `reach` if there is none so near. */
  edge(x: number, z: number, reach: number): number {
    const s = this.seg, i0 = Math.floor((x - reach) / this.size), i1 = Math.floor((x + reach) / this.size), j0 = Math.floor((z - reach) / this.size), j1 = Math.floor((z + reach) / this.size); let best = reach;
    for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) for (const k of this.cells.get(a * 100003 + b) ?? []) {
      const ax = s[k * 5], az = s[k * 5 + 1], dx = s[k * 5 + 2] - ax, dz = s[k * 5 + 3] - az, l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z) - s[k * 5 + 4]);
    }
    return best;
  }
}
