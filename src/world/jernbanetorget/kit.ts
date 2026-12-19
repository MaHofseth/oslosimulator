import * as THREE from 'three';
import { Builder, type Cell, type Face, type Layer, type Point } from '../landmarks/builder';

/**
 * The square is modelled in map directions around ORIGIN: u = east, v = north, y = height above sea level.
 * Builder's layers are used like this: `stone` everything opaque, `glass` the window atlas, `decal` signs and clocks,
 * `top` whatever snow settles on, `brick` the see-through glass of the clock tower.
 */
export const ORIGIN = { x: 1290, z: 800 };
export type Plan = [u: number, v: number][];
/** A spot on the stone texture away from the joints: smooth plaster and metal. */
export const PLAIN: Cell = [0.3, 0.4, 0.3, 0.4];

export const at = (x: number, z: number): [number, number] => [x - ORIGIN.x, ORIGIN.z - z];

/** A footprint as corners in order, interior on the left, without repeated or needless points. */
export function plan(p: number[], straight = 0): Plan {
  let out: Plan = [];
  for (let i = 0; i < p.length; i += 2) out.push(at(p[i], p[i + 1]));
  const a = out[0], b = out.at(-1)!;
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05) out.pop();
  if (area(out) < 0) out.reverse();
  // Drop points that hardly bend the outline, so that one wall is one face.
  for (let again = straight > 0; again;) {
    again = false;
    for (let i = 0; i < out.length; i++) {
      const [p0, p1, p2] = [out.at(i - 1)!, out[i], out[(i + 1) % out.length]];
      const l = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]), off = Math.abs((p2[0] - p0[0]) * (p1[1] - p0[1]) - (p2[1] - p0[1]) * (p1[0] - p0[0])) / l;
      const ahead = (p1[0] - p0[0]) * (p2[0] - p1[0]) + (p1[1] - p0[1]) * (p2[1] - p1[1]);
      if (off < straight && ahead > 0) { out = out.filter((_, j) => j !== i); again = true; break; }
    }
  }
  return out;
}
export const area = (p: Plan): number => p.reduce((s, [u, v], i) => { const [a, b] = p[(i + 1) % p.length]; return s + (u * b - a * v) / 2; }, 0);

/** Wall plane between two points, left to right as seen from outside. */
export function face(a: readonly [number, number], b: readonly [number, number]): Face {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { u: a[0], v: a[1], du: (b[0] - a[0]) / len, dv: (b[1] - a[1]) / len, len };
}
export const walls = (p: Plan): Face[] => p.map((a, i) => face(a, p[(i + 1) % p.length]));

/** The outline moved by `d` metres, outwards if positive. */
export function grow(p: Plan, d: number): Plan {
  const w = walls(p);
  return p.map(([u, v], i) => {
    const a = w.at(i - 1)!, b = w[i], nu = a.dv + b.dv, nv = -a.du - b.du, k = Math.max(0.35, 1 + a.du * b.du + a.dv * b.dv);
    return [u + (nu / k) * d, v + (nv / k) * d];
  });
}

export class Kit extends Builder {
  /** Paving and roofs take the stone pattern straight from above, whatever shape they have. */
  override geometry(name: Layer): THREE.BufferGeometry {
    const g = super.geometry(name), p = g.attributes.position, uv = g.attributes.uv;
    if (name === 'top') for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4);
    return g;
  }

  /** Box standing on a wall at any angle, from `a` to `b` metres in front of it. */
  bar(f: Face, x0: number, x1: number, y0: number, y1: number, a: number, b: number, css: string, k = 1, cell: Cell | undefined = PLAIN): void {
    const p = (x: number, y: number, out: number) => this.at(f, x, y, out);
    this.panel('stone', f, x0, x1, y0, y1, b, css, k, cell);
    this.quad('stone', p(x0, y0, a), p(x0, y0, b), p(x0, y1, b), p(x0, y1, a), css, cell ?? [0, y0 / 4, (b - a) / 4, y1 / 4], k);
    this.quad('stone', p(x1, y0, b), p(x1, y0, a), p(x1, y1, a), p(x1, y1, b), css, cell ?? [0, y0 / 4, (b - a) / 4, y1 / 4], k);
    this.quad('top', p(x0, y1, b), p(x1, y1, b), p(x1, y1, a), p(x0, y1, a), css, PLAIN, k);
    this.quad('stone', p(x0, y0, a), p(x1, y0, a), p(x1, y0, b), p(x0, y0, b), css, PLAIN, k * 0.75);
  }

  /** Continuous moulding around an outline: front, upper side and underside. */
  belt(p: Plan, y0: number, y1: number, out: number, css: string, k = 1, keep: (f: Face) => boolean = () => true): void {
    const q = grow(p, out);
    p.forEach((a, i) => {
      const j = (i + 1) % p.length, b = p[j], c = q[i], d = q[j];
      if (!keep(face(a, b))) return;
      this.panel('stone', face(c, d), 0, face(c, d).len, y0, y1, 0, css, k, PLAIN);
      this.quad('top', [c[0], y1, c[1]], [d[0], y1, d[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], css, PLAIN, k);
      this.quad('stone', [a[0], y0, a[1]], [b[0], y0, b[1]], [d[0], y0, d[1]], [c[0], y0, c[1]], css, PLAIN, k * 0.7);
    });
  }

  /** Flat roof or paving over an outline. */
  cap(p: Plan, y: number, css: string, k = 1, layer: Layer = 'top'): void {
    for (const t of THREE.ShapeUtils.triangulateShape(p.map(([u, v]) => new THREE.Vector2(u, v)), [])) {
      const [a, b, c] = t.map((i): Point => [p[i][0], y, p[i][1]]);
      this.quad(layer, a, b, c, c, css, PLAIN, k);
    }
  }

  /** A row of equal bays from the window atlas. */
  bays(f: Face, x0: number, x1: number, y0: number, y1: number, width: number, cell: Cell, out = 0, k = 1): void {
    const n = Math.max(1, Math.round((x1 - x0) / width)), w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) this.panel('glass', f, x0 + i * w, x0 + (i + 1) * w, y0, y1, out, '#ffffff', k * (0.9 + 0.16 * (((i * 7 + Math.round(y0 * 3)) % 5) / 4)), cell);
  }

  /** Wall bay with a round-arched opening. The glass behind is a plain rectangle; the wall hides its corners. */
  arch(f: Face, x0: number, x1: number, y0: number, y1: number, o: { x: number; w: number; sill: number; spring: number; cell: Cell; rich: boolean }, css: string): void {
    const r = o.w / 2, a = o.x - r, b = o.x + r, depth = 0.38, n = 8, p = (x: number, y: number, out: number) => this.at(f, x, y, out);
    this.panel('stone', f, x0, a, y0, y1, 0, css, 1, PLAIN);
    this.panel('stone', f, b, x1, y0, y1, 0, css, 1, PLAIN);
    this.panel('stone', f, a, b, y0, o.sill, 0, css, 1, PLAIN);
    this.quad('stone', p(a, o.sill, 0), p(a, o.sill, -depth), p(a, o.spring, -depth), p(a, o.spring, 0), css, PLAIN, 0.8);
    this.quad('stone', p(b, o.sill, -depth), p(b, o.sill, 0), p(b, o.spring, 0), p(b, o.spring, -depth), css, PLAIN, 0.8);
    this.quad('top', p(a, o.sill, 0), p(b, o.sill, 0), p(b, o.sill, -depth), p(a, o.sill, -depth), css, PLAIN, 0.9);
    const ring = (i: number, s: number): [number, number] => { const t = Math.PI * (1 - i / n); return [o.x + Math.cos(t) * s, o.spring + Math.sin(t) * s]; };
    for (let i = 0; i < n; i++) {
      const [ax, ay] = ring(i, r), [bx, by] = ring(i + 1, r);
      this.quad('stone', p(ax, ay, 0), p(bx, by, 0), p(bx, y1, 0), p(ax, y1, 0), css, PLAIN);
      this.quad('stone', p(ax, ay, -depth), p(bx, by, -depth), p(bx, by, 0), p(ax, ay, 0), css, PLAIN, 0.62);
      if (!o.rich) continue;
      const [cx, cy] = ring(i, r + 0.3), [dx, dy] = ring(i + 1, r + 0.3);
      this.quad('stone', p(ax, ay, 0.12), p(bx, by, 0.12), p(dx, dy, 0.12), p(cx, cy, 0.12), css, PLAIN, 1.04);
      this.quad('stone', p(cx, cy, 0.12), p(dx, dy, 0.12), p(dx, dy, 0), p(cx, cy, 0), css, PLAIN, 0.9);
    }
    this.panel('glass', f, a, b, o.sill, o.spring + r, -depth, '#ffffff', 0.95, o.cell);
    if (!o.rich) return;
    this.bar(f, a - 0.3, b + 0.3, o.sill - 0.22, o.sill, 0, 0.22, css);
    for (const s of [-1, 1]) this.bar(f, o.x + s * (r + 0.15) - 0.15, o.x + s * (r + 0.15) + 0.15, o.sill, o.spring, 0, 0.1, css, 1.02);
  }

  /** Thin square rod between two points. */
  rod(a: Point, b: Point, r: number, css: string, k = 1): void {
    this.tube([{ p: a, r }, { p: b, r }], css, 4, 0.8, k);
  }

  /** Upright prism for camera collision only. */
  prism(p: Plan, y0: number, y1: number): void {
    const tri = (...c: Point[]) => { for (const [u, y, v] of c) this.solid.push(u, y, -v); };
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      tri([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]]);
      tri([a[0], y0, a[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]);
    });
    for (const t of THREE.ShapeUtils.triangulateShape(p.map(([u, v]) => new THREE.Vector2(u, v)), [])) tri(...t.map((i): Point => [p[i][0], y1, p[i][1]]));
  }
}
