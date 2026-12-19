import * as THREE from 'three';
import { SURFACE, SURFACES, type Surface } from './surfaces';

/**
 * Collects the geometry of Bjørvika in map directions: x = east, y = height above sea level, z = south, in metres.
 * Every wall is a flat outline in space with a surface that repeats across it in metres, so a whole row of towers is one draw.
 */
export type V3 = readonly [x: number, y: number, z: number];
export type Spot = readonly [x: number, z: number];
/** wall: everything upright. top: whatever snow settles on. clear: glass to look through. sign: lettering. */
export type Part = 'wall' | 'top' | 'clear' | 'sign';
export const PARTS = ['wall', 'top', 'clear', 'sign'] as const;
export interface Style {
  /** Brightness; undersides and recesses are darker than the sun alone makes them. */
  k?: number;
  part?: Part;
  /** Stretches the surface sideways, to fit a whole number of windows. */
  wide?: number;
  /** Moves the surface sideways and up, metres. */
  shift?: readonly [number, number];
}
export const ORIGIN = { x: 1560, z: 1130 };

const color = new THREE.Color(), linear = new Map<string, readonly [number, number, number]>();
function rgb(css: string): readonly [number, number, number] {
  let c = linear.get(css);
  if (!c) { color.set(css); linear.set(css, (c = [color.r, color.g, color.b])); }
  return c;
}
export const noise = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export class Kit {
  private readonly buffers = new Map<Part, { pos: number[]; nor: number[]; uv: number[]; col: number[]; idx: number[] }>();
  private readonly solid: number[] = [];
  /** Where surfaces are measured from: a corner of the building being drawn, at street level. */
  from: V3 = [0, 0, 0];

  private buffer(part: Part) {
    let b = this.buffers.get(part);
    if (!b) this.buffers.set(part, (b = { pos: [], nor: [], uv: [], col: [], idx: [] }));
    return b;
  }

  /** A flat outline in space. It faces the way `out` points, whichever way round the corners come. */
  face(surface: Surface, corners: readonly V3[], out: V3, css = '#ffffff', style: Style = {}): void {
    let n: V3 = [0, 0, 0];
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i], b = corners[(i + 1) % corners.length];
      n = [n[0] + (a[1] - b[1]) * (a[2] + b[2]), n[1] + (a[2] - b[2]) * (a[0] + b[0]), n[2] + (a[0] - b[0]) * (a[1] + b[1])];
    }
    if (Math.hypot(...n) < 1e-5) return;
    n = unit(n);
    const pts = dot(n, out) < 0 ? [...corners].reverse() : corners;
    if (pts !== corners) n = [-n[0], -n[1], -n[2]];
    const level = Math.abs(n[1]) > 0.8, right = level ? unit(cross(ALONG, n)) : unit(cross([0, 1, 0], n)), up = cross(n, right);
    const size = SURFACES[surface], [c0, c1, c2] = rgb(css), k = style.k ?? 1, wide = size.w * (style.wide ?? 1), [su, sv] = style.shift ?? [0, 0];
    const g = this.buffer(style.part ?? 'wall'), first = g.pos.length / 3, flat: THREE.Vector2[] = [];
    for (const p of pts) {
      const d: V3 = [p[0] - this.from[0], p[1] - this.from[1], p[2] - this.from[2]], u = dot(d, right) + su, v = (level ? dot(d, up) : d[1] / Math.max(0.3, up[1])) + sv;
      flat.push(new THREE.Vector2(u, dot(d, up)));
      g.pos.push(p[0] - ORIGIN.x, p[1], p[2] - ORIGIN.z); g.nor.push(...n); g.uv.push(u / wide, -v / size.h);
      g.col.push(Math.min(1, c0 * k), Math.min(1, c1 * k), Math.min(1, c2 * k), SURFACE[surface] / 255);
    }
    if (pts.length < 5) for (let j = 2; j < pts.length; j++) g.idx.push(first, first + j - 1, first + j);
    else for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) g.idx.push(first + t[0], first + t[1], first + t[2]);
  }

  /** Lettering: the corner at the lower left, the width and height, and the ground direction it reads along. */
  sign(cell: readonly [number, number, number, number], [x, y, z]: V3, [dx, dz]: Spot, w: number, h: number): void {
    const l = Math.hypot(dx, dz), ex = (dx / l) * w, ez = (dz / l) * w, g = this.buffer('sign'), i = g.pos.length / 3;
    const at: V3[] = [[x, y, z], [x + ex, y, z + ez], [x + ex, y + h, z + ez], [x, y + h, z]];
    at.forEach((p, j) => {
      g.pos.push(p[0] - ORIGIN.x, p[1], p[2] - ORIGIN.z); g.nor.push(-dz / l, 0, dx / l); g.col.push(1, 1, 1, 1);
      g.uv.push(cell[j === 1 || j === 2 ? 2 : 0], cell[j > 1 ? 3 : 1]);
    });
    g.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** Upright walls around an outline, leaving out those `keep` refuses. */
  ring(surface: Surface, p: readonly Spot[], y0: number, y1: number, css?: string, style?: Style, keep: (i: number) => boolean = () => true): void {
    const s = Math.sign(area(p));
    p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (keep(i)) this.face(surface, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [(b[1] - a[1]) * s, 0, (a[0] - b[0]) * s], css, style); });
  }

  /** Level roof or floor over an outline. */
  lid(surface: Surface, p: readonly Spot[], y: number, css?: string, style?: Style): void {
    this.face(surface, p.map(([x, z]): V3 => [x, y, z]), [0, style?.part === 'wall' ? -1 : 1, 0], css, { part: 'top', ...style });
  }

  /** A volume with the same plan all the way up. */
  block(surface: Surface, p: readonly Spot[], y0: number, y1: number, css?: string, roof: readonly [Surface, string] = ['felt', '#ffffff'], style?: Style): void {
    this.ring(surface, p, y0, y1, css, style);
    this.lid(roof[0], p, y1, roof[1]);
  }

  /** Round bar from one point to another. */
  rod(a: V3, b: V3, r: number, css: string, sides = 6, r2 = r): void {
    const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), e = unit(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), f = cross(t, e), g = this.buffer('wall'), first = g.pos.length / 3, c = rgb(css);
    for (let i = 0; i <= sides; i++) {
      const w = (i / sides) * Math.PI * 2, n: V3 = [0, 1, 2].map((q) => e[q] * Math.cos(w) + f[q] * Math.sin(w)) as unknown as V3;
      for (const [p, s] of [[a, r], [b, r2]] as const) {
        g.pos.push(p[0] + n[0] * s - ORIGIN.x, p[1] + n[1] * s, p[2] + n[2] * s - ORIGIN.z); g.nor.push(...n); g.uv.push(0.3, 0.3); g.col.push(c[0], c[1], c[2], SURFACE.plain / 255);
      }
      if (i) { const j = first + i * 2; g.idx.push(j - 2, j, j - 1, j, j + 1, j - 1); }
    }
  }

  /** Coarse volume for cameras to bump into, seen from either side. Never drawn. */
  bulk(p: readonly Spot[], y0: number, y1: number): void {
    const tri = (...c: V3[]) => this.solid.push(...c.flatMap(([x, y, z]) => [x - ORIGIN.x, y, z - ORIGIN.z]));
    p.forEach(([x0, z0], i) => { const [x1, z1] = p[(i + 1) % p.length]; tri([x0, y0, z0], [x1, y0, z1], [x1, y1, z1]); tri([x0, y0, z0], [x1, y1, z1], [x0, y1, z0]); });
    for (const t of THREE.ShapeUtils.triangulateShape(p.map(([x, z]) => new THREE.Vector2(x, z)), [])) tri(...t.map((i): V3 => [p[i][0], y1, p[i][1]]));
  }

  has(part: Part): boolean { return this.buffers.has(part); }

  geometry(part: Part): THREE.BufferGeometry {
    const b = this.buffer(part), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 4));
    g.setIndex(b.idx);
    return g;
  }

  collider(): THREE.BufferGeometry { return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.solid, 3)); }
}

/** Level surfaces are laid along the streets of Bjørvika. */
const ALONG: V3 = [-0.415, 0, 0.91];

export const area = (p: readonly Spot[]): number => p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + (x * b - a * z) / 2; }, 0);

/** The outline moved by `d` metres, outwards if positive. */
export function grow(p: readonly Spot[], d: number): Spot[] {
  const s = Math.sign(area(p)), dir = p.map(([x, z], i) => { const [a, b] = p[(i + 1) % p.length], l = Math.hypot(a - x, b - z); return [((b - z) / l) * s, ((x - a) / l) * s]; });
  return p.map(([x, z], i) => { const a = dir.at(i - 1)!, b = dir[i], k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [x + ((a[0] + b[0]) / k) * d, z + ((a[1] + b[1]) / k) * d]; });
}

export type Side = 'S' | 'N' | 'W' | 'E';
/**
 * A long narrow plot with its own directions: s runs from the street with the trams into the block, t from west to east.
 * The sides need not be parallel.
 */
export class Plot {
  readonly length: number;
  readonly width: number;
  constructor(readonly sw: Spot, readonly se: Spot, readonly ne: Spot, readonly nw: Spot) {
    const d = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    this.length = (d(sw, nw) + d(se, ne)) / 2; this.width = (d(sw, se) + d(nw, ne)) / 2;
  }
  at(s: number, t: number, y: number): V3 {
    const a = s / this.length, b = t / this.width, q = (i: 0 | 1) => mix(mix(this.sw[i], this.se[i], b), mix(this.nw[i], this.ne[i], b), a);
    return [q(0), y, q(1)];
  }
  /** Direction a side looks in. */
  out(side: Side): V3 {
    const [a, b] = side === 'S' || side === 'N' ? [this.sw, this.nw] : [this.sw, this.se], f = side === 'N' || side === 'E' ? 1 : -1;
    return [(b[0] - a[0]) * f, 0, (b[1] - a[1]) * f];
  }
  spots(s0: number, s1: number, t0: number, t1: number): Spot[] { return ([[s0, t0], [s0, t1], [s1, t1], [s1, t0]] as const).map(([s, t]) => { const p = this.at(s, t, 0); return [p[0], p[2]]; }); }
}

/** Draws on one plot. Positions are s and t in metres; `on` says how far in a wall stands from the far west or south side. */
export class Tower {
  constructor(readonly kit: Kit, readonly plot: Plot, readonly ground: number) { kit.from = plot.at(0, 0, ground); }

  /** Outline on a wall plane: [along, height] pairs, where along is s on the long sides and t at the ends. */
  shape(side: Side, on: number, outline: readonly (readonly [number, number])[], surface: Surface, css?: string, style?: Style): void {
    const long = side === 'W' || side === 'E';
    this.kit.face(surface, outline.map(([a, y]) => (long ? this.plot.at(a, on, y) : this.plot.at(on, a, y))), this.plot.out(side), css, style);
  }
  wall(side: Side, on: number, a0: number, a1: number, y0: number, y1: number, surface: Surface, css?: string, style?: Style): void {
    this.shape(side, on, [[a0, y0], [a1, y0], [a1, y1], [a0, y1]], surface, css, style);
  }
  roof(s0: number, s1: number, t0: number, t1: number, y: number, surface: Surface = 'felt', css?: string, style?: Style): void {
    this.kit.lid(surface, this.plot.spots(s0, s1, t0, t1), y, css, style);
  }
  under(s0: number, s1: number, t0: number, t1: number, y: number, surface: Surface = 'plain', css = '#8d9092', k = 0.7): void {
    this.kit.lid(surface, this.plot.spots(s0, s1, t0, t1), y, css, { part: 'wall', k });
  }
  box(s0: number, s1: number, t0: number, t1: number, y0: number, y1: number, surface: Surface, css?: string, o: { sides?: string; roof?: readonly [Surface, string]; style?: Style; under?: boolean } = {}): void {
    const sides = o.sides ?? 'SENW';
    if (sides.includes('S')) this.wall('S', s0, t0, t1, y0, y1, surface, css, o.style);
    if (sides.includes('N')) this.wall('N', s1, t0, t1, y0, y1, surface, css, o.style);
    if (sides.includes('W')) this.wall('W', t0, s0, s1, y0, y1, surface, css, o.style);
    if (sides.includes('E')) this.wall('E', t1, s0, s1, y0, y1, surface, css, o.style);
    this.roof(s0, s1, t0, t1, y1, ...(o.roof ?? (['felt', '#ffffff'] as const)));
    if (o.under) this.under(s0, s1, t0, t1, y0);
  }
  /** Stone along the foot of the walls: the streets rise northwards and would cut windows in half. */
  plinth(s0: number, s1: number, t0: number, t1: number, y: number, css: string): void {
    this.box(s0 - 0.05, s1 + 0.05, t0 - 0.05, t1 + 0.05, this.ground - 2, y, 'plain', css, { roof: ['plain', css] });
  }
  /** Name on a wall, a little in front of it. `a` is its left end for someone in the street, who sees it read to the right. */
  name(cell: readonly [number, number, number, number], side: Side, on: number, a: number, y: number, w: number, h: number): void {
    const out = this.plot.out(side), l = Math.hypot(out[0], out[2]), n = [out[0] / l, out[2] / l] as const, p = side === 'W' || side === 'E' ? this.plot.at(a, on, y) : this.plot.at(on, a, y);
    this.kit.sign(cell, [p[0] + n[0] * 0.15, y, p[2] + n[1] * 0.15], [n[1], -n[0]], w, h);
  }
  bulk(y1: number, s0 = 0, s1 = this.plot.length): void { this.kit.bulk(this.plot.spots(s0, s1, 0, this.plot.width), this.ground - 2, y1); }
}
