import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, type Cell, type Face, type Layer, type Point } from '../../landmarks/builder';
import { face, grow } from '../../jernbanetorget/kit';
import { Model } from '../stortorvet/kit';
import type { P2 } from './plan';

/** What a station is made of: `yellow` is concrete here, `tiles` metal roofs, `sheer` glass one sees through, and `net` wire mesh. */
export const SKINS = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top', 'tiles', 'sheer', 'net'] as const;
export type Skin = (typeof SKINS)[number];
export const CONCRETE = '#c9c5bb', STEEL = '#7b8486', DARK = '#33393c';

/** The kit of the churches and squares, with see-through glass, wire mesh and railings along any line. */
export class Station extends Model {
  readonly sheer = new Builder(); readonly net = new Builder();
  /** Lamps, for the light they throw at night. */
  readonly lamps: Point[] = [];

  /** A pane one sees through between four corners. */
  pane(a: Point, b: Point, c: Point, d: Point, css = '#ffffff'): void { this.sheer.quad('stone', a, b, c, d, css, [0, 0, 1, 1]); }
  /** Rods from point to point. */
  pipe(line: readonly Point[], r: number, css: string, sides = 5): void { for (let i = 1; i < line.length; i++) this.tube([{ p: line[i - 1], r }, { p: line[i], r }], css, sides); }
  /** A railing along a line at floor height: posts, a rail on top, `bars` thin ones under it, or wire mesh in the colour `net`. */
  rail(line: readonly Point[], css: string, { high = 1.1, bars = 2, net = '', every = 1.7, r = 0.028 }: { high?: number; bars?: number; net?: string; every?: number; r?: number } = {}): void {
    const up = (p: Point, y: number): Point => [p[0], p[1] + y, p[2]];
    this.pipe(line.map((p) => up(p, high)), r, css);
    for (let k = 1; k <= bars; k++) this.pipe(line.map((p) => up(p, (high * k) / (bars + 1))), r * 0.6, css, 4);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / every));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) { const t = k / n, p: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; this.tube([{ p: up(p, -0.05), r: r * 0.95 }, { p: up(p, high), r: r * 0.95 }], css, 5); }
      if (net) { this.net.quad('stone', up(a, 0.1), up(b, 0.1), up(b, high - 0.04), up(a, high - 0.04), net, [0, 0, l, high - 0.14]); this.pipe([up(a, 0.1), up(b, 0.1)], r * 0.7, css, 4); }
    }
  }
  /** A wall of concrete along a line, `thick` metres of it, from `low` under each point to `high` over it: the sides of stairs and ramps. */
  curb(line: readonly Point[], low: number, high: number, thick: number, css = CONCRETE): void {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], f = face([a[0], a[2]], [b[0], b[2]]), t = thick / 2;
      const p = (q: Point, y: number, o: number): Point => [q[0] + f.dv * o, q[1] + y, q[2] - f.du * o], uv = (y0: number, y1: number): Cell => [0, y0 / 4, f.len / 4, y1 / 4];
      this.quad('yellow', p(a, -low, t), p(b, -low, t), p(b, high, t), p(a, high, t), css, uv(a[1] - low, a[1] + high));
      this.quad('yellow', p(b, -low, -t), p(a, -low, -t), p(a, high, -t), p(b, high, -t), css, uv(a[1] - low, a[1] + high));
      this.quad('top', p(a, high, t), p(b, high, t), p(b, high, -t), p(a, high, -t), css, [0, 0, f.len / 4, 0.1]);
      this.quad('yellow', p(a, -low, -t), p(b, -low, -t), p(b, -low, t), p(a, -low, t), css, uv(0, thick), 0.7);
      for (const [q, k] of [[a, 1], [b, -1]] as const) this.quad('yellow', p(q, -low, -t * k), p(q, -low, t * k), p(q, high, t * k), p(q, high, -t * k), css, uv(0, low + high));
    }
  }
  /** A flat roof over an outline: its edge, its underside and what is on it. */
  lid(p: P2[], y0: number, y1: number, out: number, css: string, felt: string, soffit = css): void {
    const q = grow(p, out) as P2[];
    q.forEach((a, i) => { const f = face(a, q[(i + 1) % q.length]); this.panel('stone', f, 0, f.len, y0, y1, 0, css); });
    this.cap(q, y1 - 0.03, felt);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(q.map(([u, v]) => new THREE.Vector2(u, v)), []).map((t) => t.map((i): Point => [q[i][0], y0, q[i][1]]))) this.quad('stone', a, c, b, b, soffit, [0, 0, 1, 1], 0.8);
  }
  /** Equal panes side by side along a wall, each set in by `deep` under a head and over a sill of `css`. */
  strip(f: Face, x0: number, x1: number, y0: number, y1: number, wide: number, c: Cell, deep = 0.12, k = 1): void {
    const n = Math.max(1, Math.round((x1 - x0) / wide)), w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) this.panel('glass', f, x0 + i * w, x0 + (i + 1) * w, y0, y1, -deep, '#ffffff', k * (0.92 + 0.13 * (((i * 5) % 7) / 6)), c);
  }
  from(skin: Skin): [Builder, Layer] { return skin === 'tiles' ? [this.tiles, 'top'] : skin === 'sheer' ? [this.sheer, 'stone'] : skin === 'net' ? [this.net, 'stone'] : [this, skin]; }
  /** Everything of one material, if there is any. */
  shapes(skin: Skin): THREE.BufferGeometry | undefined { const [b, layer] = this.from(skin); return b.has(layer) ? mergeGeometries([b.geometry(layer)]) : undefined; }
}
