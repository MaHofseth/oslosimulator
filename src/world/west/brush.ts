import * as THREE from 'three';
import { FRONTS } from '../houses/fronts';
import { grown } from '../houses/shape';
import { Mesher, rgb, type RGB, type Vec } from '../mesh';

export type P = THREE.Vector2;
export type Spot = readonly [x: number, z: number];
const PLAIN = 3, ROOF = 4, OFFICE = 1;

/** Corners of an outline in the order the houses of the map have: seen from above with the house on the same side. Corners closer than 5 cm are one. */
export function ring(p: readonly number[] | readonly Spot[]): P[] {
  const flat = typeof p[0] === 'number' ? Array.from({ length: p.length / 2 }, (_, i) => new THREE.Vector2(p[i * 2] as number, p[i * 2 + 1] as number)) : (p as readonly Spot[]).map(([x, z]) => new THREE.Vector2(x, z));
  const out = flat.filter((q, i) => q.distanceTo(flat[(i + 1) % flat.length]) > 0.05); return THREE.ShapeUtils.area(out) > 0 ? out : out.reverse();
}
/** The same with round corners, `r` metres wide, where two walls meet that are long enough for them. */
export function rounded(p: P[], r: number, steps = 6): P[] {
  return p.flatMap((c, i) => {
    const a = p[(i + p.length - 1) % p.length].clone().sub(c), b = p[(i + 1) % p.length].clone().sub(c), k = Math.min(r, a.length() * 0.45, b.length() * 0.45); if (k < 0.5) return [c];
    const from = c.clone().addScaledVector(a.normalize(), k), to = c.clone().addScaledVector(b.normalize(), k);
    return Array.from({ length: steps + 1 }, (_, j) => { const t = j / steps; return from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(c, 2 * t * (1 - t)).addScaledVector(to, t * t); });
  });
}
/** A spot on the ground. */
export const at = (x: number, z: number): P => new THREE.Vector2(x, z);
export const middle = (p: readonly P[]): P => p.reduce((s, q) => s.add(q), new THREE.Vector2()).divideScalar(p.length);

/** One side of a house, from left to right for someone who looks at it. */
export interface Side { a: P; b: P; long: number; ux: number; uz: number; /** Out of the wall. */ nx: number; nz: number }
export const side = (a: P, b: P): Side => { const long = a.distanceTo(b) || 1, ux = (b.x - a.x) / long, uz = (b.y - a.y) / long; return { a, b, long, ux, uz, nx: -uz, nz: ux }; };
/** The sides of a ring. */
export const sides = (p: readonly P[]): Side[] => p.map((q, i) => side(p[(i + 1) % p.length], q));
/** The side that looks most towards a place, the longer ones first. */
export function facing(p: readonly P[], x: number, z: number): Side {
  const worth = (s: Side): number => { const mx = (s.a.x + s.b.x) / 2, mz = (s.a.y + s.b.y) / 2, l = Math.hypot(x - mx, z - mz) || 1; return Math.max(0, ((x - mx) * s.nx + (z - mz) * s.nz) / l) ** 2 * Math.min(14, s.long); };
  return sides(p).reduce((a, s) => (worth(s) > worth(a) ? s : a));
}
/** A spot on a side: metres along it, height, metres out. */
export const on = (s: Side, t: number, y: number, out = 0): Vec => [s.a.x + s.ux * t + s.nx * out, y, s.a.y + s.uz * t + s.nz * out];

/** Draws with the façades of the town (materials.ts), so that a model is as good as a house of the map: with lit windows in the evening and snow on its roofs, and in one draw call with all others of its square. */
export class Brush {
  constructor(readonly out: Mesher, /** Height of the ground. */ readonly ground: (x: number, z: number) => number) {}
  /** Where a house stands: the middle and the lowest of the ground at its corners. */
  foot(p: readonly P[]): { y: number; low: number } { const h = p.map((q) => this.ground(q.x, q.y)); return { y: h.reduce((a, v) => a + v, 0) / h.length, low: Math.min(...h) }; }

  flat(s: Side, t0: number, t1: number, y0: number, y1: number, css: string | RGB, o = 0, layer = PLAIN): void { this.out.quad(on(s, t0, y0, o), on(s, t1, y0, o), on(s, t1, y1, o), on(s, t0, y1, o), typeof css === 'string' ? rgb(css) : css, layer); }
  /** Something square that stands out from a side. */
  bar(s: Side, t0: number, t1: number, y0: number, y1: number, o: number, css: string, from = 0): void {
    const c = rgb(css), q = (a: Vec, b: Vec, d: Vec, e: Vec, layer = PLAIN): void => this.out.quad(a, b, d, e, c, layer), p = (t: number, y: number, d: number): Vec => on(s, t, y, d);
    this.flat(s, t0, t1, y0, y1, c, o); q(p(t0, y0, from), p(t0, y0, o), p(t0, y1, o), p(t0, y1, from)); q(p(t1, y0, o), p(t1, y0, from), p(t1, y1, from), p(t1, y1, o));
    q(p(t0, y1, o), p(t1, y1, o), p(t1, y1, from), p(t0, y1, from), ROOF); q(p(t0, y0, from), p(t1, y0, from), p(t1, y0, o), p(t0, y0, o));
  }
  /** Walls without windows. */
  bare(p: readonly P[], y0: number, y1: number, css: string): void { for (const s of sides(p)) if (s.long > 0.05) this.flat(s, 0, s.long, y0, y1, css); }
  /** Walls with the windows of a kind of front (houses/fronts.ts), which go on round the corners, also round ones. */
  wrap(p: readonly P[], y0: number, y1: number, rows: number, front: number, css: string, keep: (s: Side) => boolean = () => true): void {
    const { layer, bay, tone } = FRONTS[front], c = rgb(css, tone ** -2.2); let u = 0;
    for (const s of [...sides(p)].reverse()) { const v = u + s.long / bay / 4; if (keep(s)) this.out.quad(on(s, 0, y0), on(s, s.long, y0), on(s, s.long, y1), on(s, 0, y1), c, layer, [u, 0, v, rows]); u = v; }
  }
  /** Glass from edge to edge, `n` panes side by side and `rows` above each other, each lit by itself. */
  glass(s: Side, t0: number, t1: number, y0: number, y1: number, n: number, rows: number, css = '#ffffff', o = 0.05): void {
    const w = (t1 - t0) / n, h = (y1 - y0) / rows, c = rgb(css);
    for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) this.out.quad(on(s, t0 + i * w, y0 + k * h, o), on(s, t0 + (i + 1) * w, y0 + k * h, o), on(s, t0 + (i + 1) * w, y0 + (k + 1) * h, o), on(s, t0 + i * w, y0 + (k + 1) * h, o), c, OFFICE, [i / 4 + 0.018, k + 0.26, i / 4 + 0.115, k + 0.8]);
  }
  lid(p: readonly P[], y: number, css: string, down = false): void {
    const first = this.out.count, c = rgb(css); for (const q of p) this.out.vertex(q.x, y, q.y, 0, down ? -1 : 1, 0, c, down ? PLAIN : ROOF);
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape([...p], [])) { const up = (p[b].x - p[a].x) * (p[d].y - p[a].y) - (p[b].y - p[a].y) * (p[d].x - p[a].x) < 0; this.out.idx.push(first + a, first + (up !== down ? b : d), first + (up !== down ? d : b)); }
  }
  /** A slab over an outline that goes `over` metres beyond it. */
  slab(p: P[], y0: number, y1: number, over: number, css: string): void { const q = over ? grown(p, over)! : p; this.bare(q, y0, y1, css); this.lid(q, y1, css); if (over) this.lid(q, y0, css, true); }
  /** A roof that rises to one point. */
  spire(p: readonly P[], y: number, rise: number, css: string, over = 0.3): void { const m = middle(p), top: Vec = [m.x, y + rise, m.y]; for (const s of sides(grown([...p], over)!)) this.out.quad(on(s, 0, y), on(s, s.long, y), top, top, rgb(css), ROOF); }
  /** A front that rises over the eaves in the shape of `steps`: half its width and the height it has there, from the bottom up. */
  gable(s: Side, t: number, y: number, steps: readonly (readonly [half: number, up: number])[], css: string, trim?: string, thick = 0.4): void {
    let from = y; for (const [half, up] of steps) { this.bar(s, t - half, t + half, from, y + up, 0.12, css, 0.12 - thick); this.back(s, t - half, t + half, from, y + up, css, 0.12 - thick); if (trim) this.bar(s, t - half - 0.12, t + half + 0.12, y + up, y + up + 0.12, 0.2, trim, -thick); from = y + up; }
  }
  private back(s: Side, t0: number, t1: number, y0: number, y1: number, css: string, o: number): void { this.out.quad(on(s, t1, y0, o), on(s, t0, y0, o), on(s, t0, y1, o), on(s, t1, y1, o), rgb(css), PLAIN); }
  /** A low gable with its roof going back into the house: from `t0` to `t1` along a side. */
  pediment(s: Side, t0: number, t1: number, y: number, rise: number, deep: number, css: string, roof: string, o = 0.15): void {
    const m = (t0 + t1) / 2, c = rgb(css), r = rgb(roof), e = 0.35; this.out.quad(on(s, t0, y, o), on(s, t1, y, o), on(s, m, y + rise, o), on(s, m, y + rise, o), c, PLAIN);
    this.out.quad(on(s, t0 - e, y - 0.1, o + e), on(s, m, y + rise + 0.12, o + e), on(s, m, y + rise + 0.12, -deep), on(s, t0 - e, y - 0.1, -deep), r, ROOF); this.out.quad(on(s, m, y + rise + 0.12, o + e), on(s, t1 + e, y - 0.1, o + e), on(s, t1 + e, y - 0.1, -deep), on(s, m, y + rise + 0.12, -deep), r, ROOF);
  }
  post(x: number, y: number, z: number, r: number, high: number, css: string, n = 8): void {
    const c = rgb(css), first = this.out.count; for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a); for (const h of [y, y + high]) this.out.vertex(x + cx * r, h, z + cz * r, cx, 0, cz, c, PLAIN); if (k) { const i = first + k * 2; this.out.idx.push(i - 2, i - 1, i, i, i - 1, i + 1); } }
    const top = this.out.vertex(x, y + high, z, 0, 1, 0, c, ROOF); for (let k = 0; k < n; k++) this.out.idx.push(top, first + k * 2 + 3, first + k * 2 + 1);
  }
  box(x: number, y: number, z: number, s: { ux: number; uz: number }, across: number, high: number, along: number, css: string): void { this.out.box(x, y, z, s.ux, s.uz, across, high, along, rgb(css), PLAIN); }
  /** Square letters of bars, as they are screwed on to a wall; only those in `GLYPHS`. `t` is the middle of the word. */
  word(text: string, s: Side, t: number, y: number, high: number, css: string, o = 0.2): void {
    const w = high * 0.72, long = text.length * w * 1.3 - w * 0.3, c = rgb(css), k = high * 0.17;
    [...text].forEach((l, i) => { const a = t - long / 2 + i * w * 1.3; for (const [x0, y0, x1, y1] of GLYPHS[l] ?? []) { // a stroke from one point to another
      const A = a + x0 * (w - k) + k / 2, B = a + x1 * (w - k) + k / 2, C = y + y0 * (high - k) + k / 2, D = y + y1 * (high - k) + k / 2, l = Math.hypot(B - A, D - C) || 1, p = (-(D - C) / l) * (k / 2), q = ((B - A) / l) * (k / 2), e = k / 2 / l, dx = (B - A) * e, dy = (D - C) * e;
      this.out.quad(on(s, A - dx - p, C - dy - q, o), on(s, B + dx - p, D + dy - q, o), on(s, B + dx + p, D + dy + q, o), on(s, A - dx + p, C - dy + q, o), c, PLAIN);
    } });
  }
}
type Stroke = readonly [number, number, number, number];
const GLYPHS: Record<string, readonly Stroke[]> = {
  C: [[0, 0, 0, 1], [0, 0, 1, 0], [0, 1, 1, 1]], S: [[0, 1, 1, 1], [0, 0.5, 0, 1], [0, 0.5, 1, 0.5], [1, 0, 1, 0.5], [0, 0, 1, 0]], V: [[0, 1, 0.5, 0], [0.5, 0, 1, 1]],
  T: [[0, 1, 1, 1], [0.5, 0, 0.5, 1]], H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.5, 1, 0.5]], U: [[0, 0, 0, 1], [0, 0, 1, 0], [1, 0, 1, 1]], N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]], E: [[0, 0, 0, 1], [0, 0, 1, 0], [0, 0.5, 0.8, 0.5], [0, 1, 1, 1]],
};
