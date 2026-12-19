import type * as THREE from 'three';
import { Builder, type Cell, type Face, type Layer, type Point, type Spot } from '../../landmarks/builder';
import { PLAIN, Works, face, type Plan } from '../karljohan/kit';

/** What things are made of here. `square` materials (plaster, stone, top) are shared with the other streets. */
export type Skin = 'plaster' | 'stone' | 'glass' | 'decal' | 'top' | 'rubble' | 'boards' | 'tiles' | 'leaf' | 'rock' | 'floor';
/** Height of the ground. */
export type Height = (x: number, z: number) => number;
export type Frame = { x: number; z: number; turn: number };

/**
 * One building or stretch of line. Builder's `brick` walls are rubble masonry here, and its `yellow` ones render or, on
 * wooden houses, boards. Tiled roofs, hedges, rock and the forest floor have textures of their own.
 */
export class Site extends Works {
  readonly tiles = new Builder();
  readonly leaf = new Builder();
  readonly rock = new Builder();
  readonly floor = new Builder();
  constructor(readonly wood = false) { super('plaster'); }

  skin(layer: Layer): Skin { return layer === 'brick' ? 'rubble' : layer === 'yellow' ? (this.wood ? 'boards' : 'plaster') : layer; }
  /** Everything drawn, by material. */
  pieces(): [Skin, THREE.BufferGeometry][] {
    const out: [Skin, THREE.BufferGeometry][] = [];
    for (const l of ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'] as const) if (this.has(l)) out.push([this.skin(l), this.geometry(l)]);
    for (const s of ['tiles', 'leaf', 'rock', 'floor'] as const) if (this[s].has('top')) out.push([s, this[s].geometry('top')]);
    return out;
  }

  /** Roof plane of pantiles: a and b along the eaves from left to right seen from outside, c and d above them. */
  slope(a: Point, b: Point, c: Point, d: Point, css: string, k = 1): void {
    const w = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - d[0], c[2] - d[2])) / 2, h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / 2;
    this.tiles.quad('top', a, b, c, d, css, [0, 0, w, h], k);
  }
  /** Tiled roof with sloping sides all round, `over` metres beyond the walls; `gables` are ends that stay upright. */
  hipped([u0, v0, u1, v1]: readonly [number, number, number, number], y: number, ridge: number, css: string, over = 0.35, gables = ''): void {
    const long = u1 - u0 > v1 - v0, d = Math.min(u1 - u0, v1 - v0) / 2, fall = ((ridge - y) / d) * over, e = y - fall;
    [u0, v0, u1, v1] = [u0 - over, v0 - over, u1 + over, v1 + over];
    const near = (side: string): number => (gables.includes(side) ? 0 : d + over);
    const a: Point = long ? [u0 + near('W'), ridge, (v0 + v1) / 2] : [(u0 + u1) / 2, ridge, v0 + near('S')], b: Point = long ? [u1 - near('E'), ridge, (v0 + v1) / 2] : [(u0 + u1) / 2, ridge, v1 - near('N')];
    const [s, t, n, w]: Point[] = [[u0, e, v0], [u1, e, v0], [u1, e, v1], [u0, e, v1]];
    const sides: [Point, Point, Point, Point, string][] = long ? [[s, t, b, a, 'S'], [t, n, b, b, 'E'], [n, w, a, b, 'N'], [w, s, a, a, 'W']] : [[s, t, a, a, 'S'], [t, n, b, a, 'E'], [n, w, b, b, 'N'], [w, s, a, b, 'W']];
    for (const [p, q, r, o, side] of sides) if (!gables.includes(side)) this.slope(p, q, r, o, css, side === 'S' || side === 'E' ? 1 : 0.94);
    // The edge of the eaves, so that the roof is not as thin as paper.
    for (const [p, q, , , side] of sides) if (!gables.includes(side)) { const f = face([p[0], p[2]], [q[0], q[2]]), w = (x: number, o: number): Point => this.at(f, x, e - 0.16, o); this.panel('stone', f, 0, f.len, e - 0.16, e + 0.01, 0, '#ddd8cc', 0.9, PLAIN); this.quad('stone', w(0, -over), w(f.len, -over), w(f.len, 0), w(0, 0), '#c9c3b5', PLAIN, 0.7); }
  }
  /** Tiled saddle roof with upright ends, its ridge along u or v, with boards along the edges. */
  ridged([u0, v0, u1, v1]: readonly [number, number, number, number], y: number, ridge: number, along: 'u' | 'v', css: string, over = 0.35, edge = '#e6e1d4'): void {
    const half = (along === 'u' ? v1 - v0 : u1 - u0) / 2, e = y - ((ridge - y) / half) * over, o = 0.25;
    const p = (l: number, c: number, h: number): Point => (along === 'u' ? [l, h, c] : [c, h, l]), [l0, l1, c0, c1] = along === 'u' ? [u0 - o, u1 + o, v0 - over, v1 + over] : [v0 - o, v1 + o, u0 - over, u1 + over], m = (c0 + c1) / 2;
    const [a, b, c, d] = [p(l0, c0, e), p(l1, c0, e), p(l1, c1, e), p(l0, c1, e)], [r, s] = [p(l0, m, ridge), p(l1, m, ridge)];
    if (along === 'u') { this.slope(a, b, s, r, css); this.slope(c, d, r, s, css, 0.94); } else { this.slope(b, a, r, s, css, 0.97); this.slope(d, c, s, r, css, 0.94); }
    for (const [q, t, w] of [[a, r, d], [b, s, c]] as const) for (const [g, h] of [[q, t], [t, w]] as const) { const drop = (z: Point): Point => [z[0], z[1] - 0.24, z[2]]; this.quad('stone', drop(g), drop(h), h, g, edge, PLAIN); this.quad('stone', drop(h), drop(g), g, h, edge, PLAIN, 0.8); }
  }
  /** Brick or rendered chimney with a lid. */
  chimney(u: number, v: number, y0: number, y1: number, r: number, css: string): void {
    this.box('stone', [u - r, v - r, u + r, v + r], y0, y1, css, 1, false);
    this.box('stone', [u - r - 0.09, v - r - 0.09, u + r + 0.09, v + r + 0.09], y1 - 0.28, y1, css, 0.92);
    this.box('stone', [u - r * 0.5, v - r * 0.5, u + r * 0.5, v + r * 0.5], y1, y1 + 0.35, '#4a3b35');
  }

  /** Clipped hedge along a line of points, with a slightly uneven top. `y` is the ground. */
  hedge(line: readonly (readonly [x: number, y: number, v: number])[], high: number, thick: number, css: string): void {
    const t = thick / 2, side = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[2] - a[2]) / l, -(b[0] - a[0]) / l] as const; }); // to the right
    const at = (i: number, s: number, up: number, k: number): Point => { const p = line[i], w = Math.sin(p[0] * 3.1 + p[2] * 1.7 + s) * 0.05; return [p[0] + side[i][0] * (s * t * k + w), p[1] + up + (up > 0.5 ? w : 0), p[2] + side[i][1] * (s * t * k + w)]; };
    let run = 0;
    for (let i = 1; i < line.length; i++) {
      const len = Math.hypot(line[i][0] - line[i - 1][0], line[i][2] - line[i - 1][2]), a = run / 1.2, b = (run + len) / 1.2, h = high / 1.2, w = thick / 1.2, k = 0.92 + 0.14 * Math.abs(Math.sin(i * 2.3));
      run += len;
      for (const s of [1, -1]) { const [p, q] = s > 0 ? [i - 1, i] : [i, i - 1]; this.leaf.quad('top', at(p, s, -0.3, 1), at(q, s, -0.3, 1), at(q, s, high, 0.82), at(p, s, high, 0.82), css, [a, 0, b, h], k * 0.88); }
      this.leaf.quad('top', at(i - 1, 1, high, 0.82), at(i, 1, high, 0.82), at(i, -1, high, 0.82), at(i - 1, -1, high, 0.82), css, [a, 0, b, w], k * 1.12);
    }
    for (const [i, s] of [[0, -1], [line.length - 1, 1]] as const) this.leaf.quad('top', at(i, s, -0.3, 1), at(i, -s, -0.3, 1), at(i, -s, high, 0.82), at(i, s, high, 0.82), css, [0, 0, thick / 1.2, high / 1.2], 0.9);
  }
  /** Bush or clipped ball: flat-shaded, with the leaf texture. */
  bush([u, y, v]: Point, r: number, high: number, css: string, n = 7, rough = 0.16): void {
    const rows = 4, p = (i: number, j: number): Point => { const a = (j / n) * Math.PI * 2, t = (i / rows) * Math.PI * 0.62, k = 1 + (Math.sin(u * 7 + i * 4.1 + (j % n) * 2.7) * rough); return [u + Math.cos(a) * Math.sin(t + 0.001) * r * k, y + high * (Math.cos(t) * 0.75 + 0.25) * (i ? k : 1), v + Math.sin(a) * Math.sin(t + 0.001) * r * k]; };
    for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) this.leaf.quad('top', p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), p(i, j), css, [j * 0.7, i * 0.5, j * 0.7 + 0.7, i * 0.5 + 0.5], 1.12 - i * 0.13);
  }

  /** Uneven wall of rubble between two points: what is left of a ruin. `y` is the ground and `high` the mean height. */
  ruin(a: readonly [number, number], b: readonly [number, number], thick: number, high: number, y: (u: number, v: number) => number, seed: number, css = '#b4aea2'): void {
    const f = face(a, b), n = Math.max(1, Math.round(f.len / 1.1)), top = (i: number): number => high * (0.7 + 0.6 * Math.abs(Math.sin(i * 1.9 + seed * 2.3))) , w = f.len / n;
    const p = (x: number, h: number, o: number): Point => { const q = this.at(f, x, 0, o); return [q[0], y(q[0], q[2]) + h, q[2]]; };
    for (let i = 0; i < n; i++) {
      const x0 = i * w, x1 = x0 + w, h0 = top(i), h1 = top(i + 1), t = thick / 2, k = 0.9 + 0.16 * Math.abs(Math.sin(i * 3.3 + seed));
      this.quad('brick', p(x0, -0.5, t), p(x1, -0.5, t), p(x1, h1, t * 0.86), p(x0, h0, t * 0.86), css, [x0 / 4.4, 0, x1 / 4.4, (high + 0.5) / 4.4], k);
      this.quad('brick', p(x1, -0.5, -t), p(x0, -0.5, -t), p(x0, h0, -t * 0.86), p(x1, h1, -t * 0.86), css, [x0 / 4.4, 0, x1 / 4.4, (high + 0.5) / 4.4], k);
      this.quad('brick', p(x0, h0, t * 0.86), p(x1, h1, t * 0.86), p(x1, h1, -t * 0.86), p(x0, h0, -t * 0.86), css, [x0 / 4.4, 0.1, x1 / 4.4, 0.1 + thick / 4.4], 1.05);
    }
    for (const [x, s, h] of [[0, 1, top(0)], [f.len, -1, top(n)]] as const) this.quad('brick', p(x, -0.5, (-s * thick) / 2), p(x, -0.5, (s * thick) / 2), p(x, h, s * thick * 0.43), p(x, h, -s * thick * 0.43), css, [0, 0, thick / 4.4, h / 4.4], 0.85);
  }

  /** Round-headed window on a wall that stays whole: the pane is cut to the shape of the arch and has a raised rim. */
  eye(layer: Layer, f: Face, x: number, w: number, y0: number, y1: number, cell: Cell, css: string, rim = 0.16): void {
    const r = w / 2, n = 6, head = y1 - r, uv = (q: Spot): [number, number] => [cell[0] + ((q[0] - x + r) / w) * (cell[2] - cell[0]), cell[1] + ((q[1] - y0) / (y1 - y0)) * (cell[3] - cell[1])];
    const arc = Array.from({ length: n + 1 }, (_, i): Spot => [x - Math.cos((i / n) * Math.PI) * r, head + Math.sin((i / n) * Math.PI) * r]);
    for (let i = 0; i < n; i++) { const a = arc[i], b = arc[i + 1], lo = uv([a[0], y0]), hi = uv([b[0], (a[1] + b[1]) / 2]); this.quad('glass', this.at(f, a[0], y0, 0.03), this.at(f, b[0], y0, 0.03), this.at(f, b[0], b[1], 0.03), this.at(f, a[0], a[1], 0.03), '#ffffff', [lo[0], lo[1], hi[0], hi[1]], 0.95); }
    this.archivolt(layer, f, x, head, r, rim, 0.09, css);
    for (const s of [-1, 1]) { const m = x + s * (r + rim / 2); this.slab(layer, f, m - rim / 2, m + rim / 2, y0, head, 0, 0.09, css, 1, false); }
    this.slab('stone', f, x - r - rim, x + r + rim, y0 - 0.16, y0, 0, 0.15, css);
  }
}

export const ring = (u: number, v: number, r: number, n: number, turn = 0): Plan => Array.from({ length: n }, (_, i) => [u + Math.cos((i / n) * Math.PI * 2 + turn) * r, v + Math.sin((i / n) * Math.PI * 2 + turn) * r]);
/** Height of the ground at a spot of a building's own frame. */
export const local = (at: Frame, y: Height) => { const c = Math.cos(at.turn), s = Math.sin(at.turn); return (u: number, v: number): number => y(at.x + c * u - s * v, at.z - s * u - c * v); };
