import * as THREE from 'three';

/**
 * Collects a landmark's geometry, one buffer per material, in the landmark's own frame:
 * u = along the main front, left to right for someone looking at it; v = into the building; y = up. Metres.
 * In three.js terms x = u and z = -v, so a landmark is placed by moving and turning one group.
 */
export type Layer = 'brick' | 'yellow' | 'stone' | 'glass' | 'decal' | 'top';
export type Point = readonly [u: number, y: number, v: number];
/** A place on a wall plane: distance along it and height. */
export type Spot = readonly [x: number, y: number];
export type Rect = readonly [u0: number, v0: number, u1: number, v1: number];
/**
 * A vertical plane: origin and unit direction from left to right as seen from outside. With `round`, a drum instead:
 * u, v is its axis and the wall runs along the circle from the angle a0, where -90 degrees looks to the front.
 */
export interface Face { u: number; v: number; du: number; dv: number; len: number; round?: { r: number; a0: number } }
/** Texture area in an atlas: u0, v0, u1, v1. */
export type Cell = readonly [number, number, number, number];
export interface Opening {
  x: number; w: number; y0: number; y1: number; depth: number;
  /** Round head: the upper half-width of the opening is a half circle. */
  arch?: boolean;
  /** What closes it: an atlas cell of the glass layer, or plain brick. Omit for a way through. */
  fill?: Cell | 'brick' | 'yellow';
  /** Brightness of the reveals; deep openings are darker than the sun alone makes them. */
  shade?: number;
}

/**
 * Pictures that stand for a whole kind of them, as one shop window stands for all shops of its sort. A panel given such a
 * cell shows one of `cells` instead, in one of `tints`. Which one follows from where the panel is, so that it stays the same
 * from one load to the next; along a wall the windows take the pictures in turn, so that neighbours differ. The atlases
 * that have such kinds fill this in.
 */
export const KINDS = new Map<Cell, { cells: readonly Cell[]; tints: readonly (readonly [r: number, g: number, b: number])[] }>();
/** A number from 0 to 1 that depends only on the numbers given, to an eighth. */
export const hashed = (...n: number[]): number => {
  let h = 0x2545f491;
  for (const v of n) { h = Math.imul(h ^ Math.round(v * 8), 0x9e3779b1); h ^= h >>> 15; }
  h = Math.imul(h ^ (h >>> 13), 0x85ebca6b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const BRICK_TILE = 4.4, STONE_TILE = 4;
const PLAIN = [0.3, 0.4]; // a spot on the stone texture away from the joints, for sculpture
const color = new THREE.Color();
const tile = (layer: Layer) => (layer === 'brick' || layer === 'yellow' ? BRICK_TILE : STONE_TILE);
/** Points on a half circle from its left end over the top to the right. */
const ring = (x: number, y: number, r: number, n: number): Spot[] => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

export class Builder {
  private readonly buffers = new Map<Layer, { pos: number[]; nor: number[]; uv: number[]; col: number[]; idx: number[] }>();
  readonly solid: number[] = [];

  private layer(name: Layer) {
    let b = this.buffers.get(name);
    if (!b) this.buffers.set(name, (b = { pos: [], nor: [], uv: [], col: [], idx: [] }));
    return b;
  }

  /** Corners counter-clockwise as seen from the front. uv is given for corners a and c. */
  quad(layer: Layer, a: Point, b: Point, c: Point, d: Point, css: string, uv: Cell, k = 1): void {
    const g = this.layer(layer), i = g.pos.length / 3;
    const p = [a, b, c, d].map(([u, y, v]) => new THREE.Vector3(u, y, -v));
    const along = p[1].clone().sub(p[0]), n = along.clone().cross(p[2].clone().sub(p[0])), back = p[2].clone().sub(p[0]).cross(p[3].clone().sub(p[0]));
    if (n.dot(back) < 0 && along.dot(p[2].clone().sub(p[3])) < 0) { // a slope of a roof over so short a wall that its sides cross: it ends where they meet, as past that it would be seen from behind, black
      const l = along.length(), top = p[2].distanceTo(p[3]); p[3].copy(p[2].lerpVectors(p[1], p[2], l / (l + top)));
    }
    (n.lengthSq() < 1e-12 ? n.copy(back) : n).normalize(); // two corners in one place
    color.set(css).multiplyScalar(k);
    p.forEach((q, j) => {
      g.pos.push(q.x, q.y, q.z); g.nor.push(n.x, n.y, n.z); g.col.push(color.r, color.g, color.b);
      g.uv.push(uv[j === 1 || j === 2 ? 2 : 0], uv[j > 1 ? 3 : 1]);
    });
    g.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  at(f: Face, x: number, y: number, out = 0): Point {
    if (f.round) { const { r, a0 } = f.round, a = a0 + x / r; return [f.u + Math.cos(a) * (r + out), y, f.v + Math.sin(a) * (r + out)]; }
    return [f.u + f.du * x + f.dv * out, y, f.v + f.dv * x - f.du * out];
  }

  /** A piece of wall plane, textured in metres. */
  panel(layer: Layer, f: Face, x0: number, x1: number, y0: number, y1: number, out: number, css: string, k = 1, cell?: Cell): void {
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) return;
    if (f.round && !cell && x1 - x0 > 1.3) { const m = (x0 + x1) / 2; this.panel(layer, f, x0, m, y0, y1, out, css, k); this.panel(layer, f, m, x1, y0, y1, out, css, k); return; }
    const t = tile(layer), kind = cell && KINDS.get(cell);
    if (kind) {
      // The wall and the floor choose where to start in the list, the place along the wall how far on: 1.6 m a step.
      const n = kind.cells.length, m = (x0 + x1) / 2, start = Math.floor(hashed(f.u, f.v, f.du, f.dv, f.round?.a0 ?? 0, Math.floor(y0 / 3)) * n);
      cell = kind.cells[(((start + Math.round(m / 1.6)) % n) + n) % n];
      const g = this.layer(layer), tint = kind.tints[Math.floor(hashed(f.u, f.v, m, y0, 7) * kind.tints.length)];
      this.quad(layer, this.at(f, x0, y0, out), this.at(f, x1, y0, out), this.at(f, x1, y1, out), this.at(f, x0, y1, out), css, cell, k);
      for (let i = g.col.length - 12; i < g.col.length; i++) g.col[i] *= tint[i % 3];
      return;
    }
    this.quad(layer, this.at(f, x0, y0, out), this.at(f, x1, y0, out), this.at(f, x1, y1, out), this.at(f, x0, y1, out), css, cell ?? [x0 / t, y0 / t, x1 / t, y1 / t], k);
  }

  /** Wall with real openings: it is cut into strips at every sill and lintel. */
  wall(layer: Layer, f: Face, x0: number, x1: number, y0: number, y1: number, css: string, openings: Opening[] = []): void {
    const ys = [...new Set([y0, y1, ...openings.flatMap((o) => [o.y0, o.y1])])].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) {
      const cuts = openings.filter((o) => o.y0 < ys[i] && o.y1 > ys[i - 1]).sort((a, b) => a.x - b.x);
      let x = x0;
      for (const o of cuts) { this.panel(layer, f, x, o.x - o.w / 2, ys[i - 1], ys[i], 0, css); x = o.x + o.w / 2; }
      this.panel(layer, f, x, x1, ys[i - 1], ys[i], 0, css);
    }
    for (const o of openings) {
      const a = o.x - o.w / 2, b = o.x + o.w / 2, d = -o.depth, k = o.shade ?? 0.85, t = tile(layer), head = o.arch ? o.y1 - o.w / 2 : o.y1;
      const uv: Cell = [0, o.y0 / t, o.depth / t, head / t], flat: Cell = [0, 0, o.w / t, o.depth / t];
      const p = (x: number, y: number, out: number) => this.at(f, x, y, out);
      this.quad(layer, p(a, o.y0, 0), p(a, o.y0, d), p(a, head, d), p(a, head, 0), css, uv, k);
      this.quad(layer, p(b, o.y0, d), p(b, o.y0, 0), p(b, head, 0), p(b, head, d), css, uv, k);
      if (o.arch) {
        const n = o.w > 2 ? 10 : 6, arc = ring(o.x, head, o.w / 2, n);
        for (let i = 0; i < n; i++) {
          const [q, r] = [arc[i], arc[i + 1]];
          this.shape(layer, f, [q, r, [r[0], o.y1], [q[0], o.y1]], 0, css);
          this.quad(layer, p(q[0], q[1], d), p(r[0], r[1], d), p(r[0], r[1], 0), p(q[0], q[1], 0), css, flat, k * 0.85);
        }
      } else this.quad(layer, p(a, o.y1, d), p(b, o.y1, d), p(b, o.y1, 0), p(a, o.y1, 0), css, flat, k * 0.8);
      this.quad('top', p(a, o.y0, 0), p(b, o.y0, 0), p(b, o.y0, d), p(a, o.y0, d), '#8d8880', flat);
      if (o.fill === 'brick' || o.fill === 'yellow') this.panel(o.fill, f, a, b, o.y0, o.y1, d, o.fill === 'brick' ? '#ffffff' : css, 0.62);
      else if (o.fill) this.panel('glass', f, a, b, o.y0, o.y1, d, '#ffffff', 0.78 + 0.3 * noise(a * 7.3 + o.y0 * 3.1 + f.u + f.v), o.fill);
    }
  }

  /** Upright box. Its upper side goes to the `top` layer, which is what turns white in snow. */
  box(layer: Layer, [u0, v0, u1, v1]: Rect, y0: number, y1: number, css: string, k = 1, under = true): void {
    for (const f of faces([u0, v0, u1, v1])) this.panel(layer, f, 0, f.len, y0, y1, 0, css, k);
    this.flat([u0, v0, u1, v1], y1, css, k);
    if (under) this.quad(layer, [u0, y0, v1], [u1, y0, v1], [u1, y0, v0], [u0, y0, v0], css, [u0 / 4, v0 / 4, u1 / 4, v1 / 4], k * 0.8);
  }

  /** Box standing out from a wall, between `in` and `out` metres from it. */
  ledge(layer: Layer, f: Face, x0: number, x1: number, y0: number, y1: number, from: number, to: number, css: string, k = 1): void {
    const a = this.at(f, x0, 0, from), b = this.at(f, x1, 0, to);
    this.box(layer, [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])], y0, y1, css, k);
  }

  /** Like `ledge`, for a wall in any direction, and without the side against the wall. Leave the `lid` off where something rests on it. */
  slab(layer: Layer, f: Face, x0: number, x1: number, y0: number, y1: number, from: number, to: number, css: string, k = 1, lid = true): void {
    const p = (x: number, y: number, o: number) => this.at(f, x, y, o), w = (x1 - x0) / 4, d = (to - from) / 4, side: Cell = [0, y0 / 4, d, y1 / 4];
    this.panel(layer, f, x0, x1, y0, y1, to, css, k);
    this.quad(layer, p(x0, y0, from), p(x0, y0, to), p(x0, y1, to), p(x0, y1, from), css, side, k);
    this.quad(layer, p(x1, y0, to), p(x1, y0, from), p(x1, y1, from), p(x1, y1, to), css, side, k);
    this.quad(layer, p(x0, y0, from), p(x1, y0, from), p(x1, y0, to), p(x0, y0, to), css, [0, 0, w, d], k * 0.8);
    if (lid) this.quad('top', p(x0, y1, to), p(x1, y1, to), p(x1, y1, from), p(x0, y1, from), css, [0, 0, w, d], k);
  }

  /** Moulding that slopes along a wall from one point to another, `h` high: the edges of a gable, a stair rail. */
  rake(layer: Layer, f: Face, [x0, y0]: Spot, [x1, y1]: Spot, h: number, from: number, to: number, css: string, k = 1): void {
    const p = (x: number, y: number, o: number) => this.at(f, x, y, o), w = Math.hypot(x1 - x0, y1 - y0) / 4, d = (to - from) / 4, uv: Cell = [0, 0.02, w, h / 4];
    this.quad(layer, p(x0, y0, to), p(x1, y1, to), p(x1, y1 + h, to), p(x0, y0 + h, to), css, uv, k);
    this.quad(layer, p(x1, y1, from), p(x0, y0, from), p(x0, y0 + h, from), p(x1, y1 + h, from), css, uv, k);
    this.quad(layer, p(x0, y0, from), p(x1, y1, from), p(x1, y1, to), p(x0, y0, to), css, [0, 0, w, d], k * 0.8);
    this.quad('top', p(x0, y0 + h, to), p(x1, y1 + h, to), p(x1, y1 + h, from), p(x0, y0 + h, from), css, [0, 0, w, d], k);
    for (const [x, y, s] of [[x0, y0, 1], [x1, y1, -1]]) this.quad(layer, p(x, y, s > 0 ? from : to), p(x, y, s > 0 ? to : from), p(x, y + h, s > 0 ? to : from), p(x, y + h, s > 0 ? from : to), css, [0, 0, d, h / 4], k);
  }

  /** Convex outline on a wall plane, counter-clockwise as seen from outside, textured in metres. */
  shape(layer: Layer, f: Face, outline: readonly Spot[], out: number, css: string, k = 1): void {
    const g = this.layer(layer), i = g.pos.length / 3, t = tile(layer);
    color.set(css).multiplyScalar(k);
    const a = f.round ? f.round.a0 + outline.reduce((m, q) => m + q[0], 0) / outline.length / f.round.r : 0, nu = f.round ? Math.cos(a) : f.dv, nv = f.round ? Math.sin(a) : -f.du;
    for (const [x, y] of outline) {
      const [u, h, v] = this.at(f, x, y, out);
      g.pos.push(u, h, -v); g.nor.push(nu, 0, -nv); g.col.push(color.r, color.g, color.b); g.uv.push(x / t, y / t);
    }
    for (let j = 2; j < outline.length; j++) g.idx.push(i, i + j - 1, i + j);
  }

  /** Raised moulding around a round head: centre, inner radius, width, how far it stands out. */
  archivolt(layer: Layer, f: Face, x: number, y: number, r: number, wide: number, out: number, css: string, k = 1): void {
    const n = r > 1 ? 10 : 6, a = ring(x, y, r, n), b = ring(x, y, r + wide, n), p = (q: Spot, o: number) => this.at(f, q[0], q[1], o);
    for (let i = 0; i < n; i++) {
      this.shape(layer, f, [a[i], a[i + 1], b[i + 1], b[i]], out, css, k);
      this.quad(layer, p(b[i], out), p(b[i + 1], out), p(b[i + 1], 0), p(b[i], 0), css, [0, 0, 0.2, 0.05], k);
    }
  }

  /**
   * Round masonry and roofs: a profile of [radius, height] pairs turned about a vertical axis, from angle a0 to a1.
   * Angles run left to right for someone outside; -90 degrees faces the front. Edges in the profile stay sharp unless `soft`.
   */
  lathe(layer: Layer, [cu, cv]: Spot, profile: readonly Spot[], css: string, n: number, a0 = -Math.PI, a1 = Math.PI, soft = false, k = 1): void {
    const g = this.layer(layer), t = tile(layer), slope = profile.slice(1).map(([r, y], i) => { const dr = r - profile[i][0], dy = y - profile[i][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    color.set(css).multiplyScalar(k);
    for (let j = 0; j < slope.length; j++) {
      const first = g.pos.length / 3, r = Math.max(profile[j][0], profile[j + 1][0]);
      for (const e of [0, 1]) {
        const other = soft ? slope[j + (e ? 1 : -1)] ?? slope[j] : slope[j], nr = slope[j][0] + other[0], ny = slope[j][1] + other[1], l = Math.hypot(nr, ny) || 1, [pr, y] = profile[j + e];
        for (let i = 0; i <= n; i++) {
          const a = a0 + ((a1 - a0) * i) / n, c = Math.cos(a), s = Math.sin(a);
          g.pos.push(cu + c * pr, y, -(cv + s * pr)); g.nor.push((c * nr) / l, ny / l, (-s * nr) / l); g.col.push(color.r, color.g, color.b); g.uv.push((a * r) / t, y / t);
        }
      }
      for (let i = 0; i < n; i++) { const a = first + i, b = a + n + 1; g.idx.push(a, a + 1, b + 1, a, b + 1, b); }
    }
  }

  /** Saddle roof over a rectangle with its ridge along v, or along u. The gables are left open. */
  saddle([u0, v0, u1, v1]: Rect, y: number, ridge: number, along: 'u' | 'v', css: string): void {
    const w = (along === 'v' ? v1 - v0 : u1 - u0) / 4, uv: Cell = [0, 0, w, 1.5];
    if (along === 'v') {
      const m = (u0 + u1) / 2;
      this.quad('top', [u0, y, v1], [u0, y, v0], [m, ridge, v0], [m, ridge, v1], css, uv);
      this.quad('top', [u1, y, v0], [u1, y, v1], [m, ridge, v1], [m, ridge, v0], css, uv);
    } else {
      const m = (v0 + v1) / 2;
      this.quad('top', [u0, y, v0], [u1, y, v0], [u1, ridge, m], [u0, ridge, m], css, uv);
      this.quad('top', [u1, y, v1], [u0, y, v1], [u0, ridge, m], [u1, ridge, m], css, uv);
    }
  }

  /** Rail on small posts along a wall line, with its own foot. `y0` and `y1` are the levels at the two ends. */
  balustrade(f: Face, x0: number, x1: number, y0: number, y1: number, h: number, css: string, out = 0, thick = 0.35): void {
    this.rake('stone', f, [x0, y0], [x1, y1], 0.18, out - thick, out, css);
    this.rake('stone', f, [x0, y0 + h - 0.2], [x1, y1 + h - 0.2], 0.2, out - thick, out, css);
    const n = Math.max(1, Math.round((x1 - x0) / 0.5));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, p = this.at(f, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, out - thick / 2);
      this.tube([{ p: [p[0], p[1] + 0.18, p[2]], r: 0.11 }, { p: [p[0], p[1] + h - 0.2, p[2]], r: 0.09 }], css, 4, Math.PI / 4);
    }
  }

  flat([u0, v0, u1, v1]: Rect, y: number, css: string, k = 1): void {
    this.quad('top', [u0, y, v0], [u1, y, v0], [u1, y, v1], [u0, y, v1], css, [u0 / 4, v0 / 4, u1 / 4, v1 / 4], k);
  }

  /** Ring of boxes around a rectangle: copings, string courses and balconies. `out` beyond the walls, `inside` within them. */
  band(layer: Layer, [u0, v0, u1, v1]: Rect, y0: number, y1: number, out: number, inside: number, css: string, sides = 'SENW'): void {
    if (sides.includes('S')) this.box(layer, [u0 - out, v0 - out, u1 + out, v0 + inside], y0, y1, css);
    if (sides.includes('N')) this.box(layer, [u0 - out, v1 - inside, u1 + out, v1 + out], y0, y1, css);
    const a = sides.includes('S') ? v0 + inside : v0, b = sides.includes('N') ? v1 - inside : v1;
    if (sides.includes('W')) this.box(layer, [u0 - out, a, u0 + inside, b], y0, y1, css);
    if (sides.includes('E')) this.box(layer, [u1 - inside, a, u1 + out, b], y0, y1, css);
  }

  /** Round shape through a list of rings, each a centre and two radii (across and along the turn). Covers columns, limbs, necks. */
  tube(rings: { p: Point; r: number; r2?: number }[], css: string, sides = 8, turn = 0, k = 1): void {
    const g = this.layer('stone'), first = g.pos.length / 3, n = sides + 1;
    color.set(css).multiplyScalar(k);
    const c = rings.map(({ p }) => new THREE.Vector3(p[0], p[1], -p[2]));
    rings.forEach((ring, i) => {
      const t = c[Math.min(i + 1, c.length - 1)].clone().sub(c[Math.max(i - 1, 0)]).normalize();
      const side = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
      side.addScaledVector(t, -side.dot(t)).normalize();
      const up = t.clone().cross(side);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2, d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        const q = c[i].clone().addScaledVector(side, Math.cos(a) * ring.r).addScaledVector(up, Math.sin(a) * (ring.r2 ?? ring.r));
        g.pos.push(q.x, q.y, q.z); g.nor.push(d.x, d.y, d.z); g.col.push(color.r, color.g, color.b); g.uv.push(...PLAIN);
        if (i && j) { const x = first + i * n + j; g.idx.push(x - n - 1, x, x - 1, x - n - 1, x - n, x); }
      }
    });
    // Flat ends.
    for (const [i, flip] of [[0, true], [rings.length - 1, false]] as const) {
      if (rings[i].r < 0.03) continue;
      const t = c[i].clone().sub(c[i ? i - 1 : 1]).normalize(), base = g.pos.length / 3;
      for (let j = 0; j < sides; j++) {
        const from = (first + i * n + j) * 3;
        g.pos.push(g.pos[from], g.pos[from + 1], g.pos[from + 2]); g.nor.push(t.x, t.y, t.z); g.col.push(color.r, color.g, color.b); g.uv.push(...PLAIN);
      }
      for (let j = 2; j < sides; j++) g.idx.push(base, base + (flip ? j : j - 1), base + (flip ? j - 1 : j));
    }
  }

  /** Egg shape: centre, half sizes, and a turn about the vertical axis. */
  egg([u, y, v]: Point, [a, b, c]: Point, css: string, turn = 0, sides = 8): void {
    const g = this.layer('stone'), first = g.pos.length / 3, rows = sides / 2, n = sides + 1;
    color.set(css);
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= sides; j++) {
      const t = (i / rows) * Math.PI, s = (j / sides) * Math.PI * 2;
      const x = Math.sin(t) * Math.cos(s), h = Math.cos(t), z = Math.sin(t) * Math.sin(s), ct = Math.cos(turn), st = Math.sin(turn);
      const nn = new THREE.Vector3(x / a, h / b, z / c).normalize();
      g.pos.push(u + x * a * ct - z * c * st, y + h * b, -v + x * a * st + z * c * ct);
      g.nor.push(nn.x * ct - nn.z * st, nn.y, nn.x * st + nn.z * ct);
      g.col.push(color.r, color.g, color.b); g.uv.push(...PLAIN);
      if (i && j) { const k = first + i * n + j; g.idx.push(k - n - 1, k - n, k, k - n - 1, k, k - 1); }
    }
  }

  post(u: number, v: number, y0: number, y1: number, r: number, css: string, sides = 6): void {
    this.tube([{ p: [u, y0, v], r }, { p: [u, y1, v], r }], css, sides);
  }

  /** Plain box for camera collision only. */
  block([u0, v0, u1, v1]: Rect, y0: number, y1: number): void {
    const g = new THREE.BoxGeometry(u1 - u0, y1 - y0, v1 - v0).toNonIndexed().translate((u0 + u1) / 2, (y0 + y1) / 2, -(v0 + v1) / 2);
    this.solid.push(...(g.attributes.position.array as Float32Array));
  }

  has(name: Layer): boolean { return !!this.buffers.get(name)?.idx.length; }

  geometry(name: Layer): THREE.BufferGeometry {
    const b = this.layer(name), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.setIndex(b.idx);
    return g;
  }

  collider(): THREE.BufferGeometry {
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.solid, 3));
  }
}

/** The four walls of a rectangle in the order south (front), east, north, west. */
export function faces([u0, v0, u1, v1]: Rect): [Face, Face, Face, Face] {
  return [
    { u: u0, v: v0, du: 1, dv: 0, len: u1 - u0 },
    { u: u1, v: v0, du: 0, dv: 1, len: v1 - v0 },
    { u: u1, v: v1, du: -1, dv: 0, len: u1 - u0 },
    { u: u0, v: v1, du: 0, dv: -1, len: v1 - v0 },
  ];
}

/** The outside of a drum, from angle a0 to a1. */
export const drum = (u: number, v: number, r: number, a0: number, a1: number): Face => ({ u, v, du: 0, dv: 0, len: (a1 - a0) * r, round: { r, a0 } });

export const noise = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** The back of a wall `thick` metres deep, as a face of its own. */
export const turned = (f: Face, thick: number): Face => ({ u: f.u + f.du * f.len - f.dv * thick, v: f.v + f.dv * f.len + f.du * thick, du: -f.du, dv: -f.dv, len: f.len });

/**
 * Places a building from its footprint alone: the frame follows the common direction of the walls, turned so that the
 * front looks towards `bearing` (degrees from north), with its origin at the front left corner of the bounding rectangle.
 */
export function frame(p: readonly number[], bearing: number): { x: number; z: number; turn: number; width: number; depth: number } {
  const pts = Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]] as const);
  let s = 0, c = 0;
  pts.forEach(([x, z], i) => { const q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - x, q[1] - z), t = Math.atan2(q[1] - z, q[0] - x); s += l * Math.sin(4 * t); c += l * Math.cos(4 * t); });
  const quarter = Math.PI / 2, back = ((bearing + 180) * Math.PI) / 180, want = Math.atan2(-Math.cos(back), Math.sin(back));
  let t = Math.atan2(s, c) / 4;
  t += Math.round((want - t) / quarter) * quarter;
  const dx = Math.cos(t), dz = Math.sin(t), us = pts.map(([x, z]) => -x * dz + z * dx), vs = pts.map(([x, z]) => x * dx + z * dz);
  const u0 = Math.min(...us), v0 = Math.min(...vs);
  return { x: -u0 * dz + v0 * dx, z: u0 * dx + v0 * dz, turn: -Math.atan2(dx, -dz), width: Math.max(...us) - u0, depth: Math.max(...vs) - v0 };
}

/** Standing figure, about 120 triangles. pose: 0 arms down, 1 one arm raised, 2 robed with arms crossed. */
export function figure(b: Builder, [u, y, v]: Point, h: number, css: string, pose: number, depth = 1): void {
  const k = h / 1.9, r = (n: number) => n * k;
  if (pose === 2) b.tube([{ p: [u, y, v], r: r(0.28), r2: r(0.22) }, { p: [u, y + r(0.9), v], r: r(0.2), r2: r(0.17) }], css, 7);
  else for (const s of [-1, 1]) b.tube([{ p: [u + s * r(0.13), y, v], r: r(0.08) }, { p: [u + s * r(0.1), y + r(0.9), v], r: r(0.12) }], css, 5);
  b.tube([{ p: [u, y + r(0.85), v], r: r(0.19), r2: r(0.14) * depth }, { p: [u, y + r(1.15), v], r: r(0.17), r2: r(0.13) }, { p: [u, y + r(1.48), v], r: r(0.24), r2: r(0.14) }, { p: [u, y + r(1.6), v], r: r(0.07) }], css, 7);
  b.egg([u, y + r(1.76), v], [r(0.1), r(0.14), r(0.11)], css, 0, 6);
  for (const s of [-1, 1]) {
    const up = pose === 1 && s > 0, elbow: Point = [u + s * r(0.34), y + r(up ? 1.75 : 1.2), v];
    const hand: Point = pose === 2 ? [u + s * r(0.06), y + r(1.15), v - r(0.18)] : [u + s * r(up ? 0.3 : 0.36), y + r(up ? 2.1 : 0.92), v - r(0.08)];
    b.tube([{ p: [u + s * r(0.23), y + r(1.46), v], r: r(0.075) }, { p: elbow, r: r(0.06) }, { p: hand, r: r(0.045) }], css, 5);
  }
}
