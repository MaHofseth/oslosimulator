import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, type Face, type Layer, type Point, type Spot } from '../../landmarks/builder';
import { Kit, PLAIN, face, type Plan } from '../../jernbanetorget/kit';
import { WINDOW } from './textures';

export type P2 = [u: number, v: number];
export const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const dist = (a: P2, b: P2): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** A circle as an outline on a wall. */
export const disc = (x: number, y: number, r: number, n = 14): Spot[] => Array.from({ length: n }, (_, i): Spot => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);
/** Regular polygon, counter-clockwise, with a flat side to the front if `turn` is half a step. */
export const ngon = (u: number, v: number, r: number, n: number, turn = 0): Plan => Array.from({ length: n }, (_, i): P2 => [u + Math.cos((i / n) * Math.PI * 2 + turn) * r, v + Math.sin((i / n) * Math.PI * 2 + turn) * r]);
/** A wall moved outwards by `d`. */
export const ahead = (f: Face, d: number): Face => ({ ...f, u: f.u + f.dv * d, v: f.v - f.du * d });

/** Evenly spaced points along a line, n + 1 of them. */
export function spread(p: Plan, n: number): Plan {
  const s = [0];
  for (let i = 1; i < p.length; i++) s.push(s[i - 1] + dist(p[i - 1], p[i]));
  return Array.from({ length: n + 1 }, (_, i): P2 => {
    const t = (i / n) * s[s.length - 1], k = Math.min(p.length - 1, Math.max(1, s.findIndex((q) => q >= t)));
    return mix(p[k - 1], p[k], (t - s[k - 1]) / (s[k] - s[k - 1]));
  });
}

/** One building in a frame of its own (u along, v in or north, y above the sea), with its tiled and metal roofs kept apart. */
export class Model extends Kit {
  readonly tiles = new Builder();

  /** `plaster`: walls without the joints between the stones. */
  constructor(readonly plaster = false) { super(); }

  /** Roof plane: a and b along the eaves from left to right seen from outside, c and d above them. */
  slope(a: Point, b: Point, c: Point, d: Point, css: string, k = 1): void {
    const w = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - d[0], c[2] - d[2])) / 2, h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / 2;
    this.tiles.quad('top', a, b, c, d, css, [0, 0, w, h], k);
  }

  /** Pointed roof over an outline. */
  spire(p: Plan, y: number, top: number, css: string, at?: P2): void {
    const c = at ?? [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
    p.forEach((a, i) => { const b = p[(i + 1) % p.length]; this.slope([a[0], y, a[1]], [b[0], y, b[1]], [c[0], top, c[1]], [c[0], top, c[1]], css, 0.94 + 0.08 * (i % 2)); });
  }

  /** Plain walls between two outlines with the same number of corners: shafts, domes and skirts of towers. */
  loft(p: Plan, y0: number, q: Plan, y1: number, css: string, tiled = true, k = 1): void {
    p.forEach((a, i) => {
      const j = (i + 1) % p.length, b = p[j], c = q[j], d = q[i];
      if (tiled) this.slope([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], css, k);
      else this.quad('stone', [a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], css, PLAIN, k);
    });
  }

  /** Free-standing box in line with a wall, from `a` to `b` metres in front of it. */
  crate(layer: Layer, f: Face, x0: number, x1: number, y0: number, y1: number, a: number, b: number, css: string, k = 1): void {
    const p = [this.at(f, x0, 0, b), this.at(f, x1, 0, b), this.at(f, x1, 0, a), this.at(f, x0, 0, a)].map((q): P2 => [q[0], q[2]]);
    p.forEach((q, i) => { const g = face(q, p[(i + 1) % 4]); this.panel(layer, g, 0, g.len, y0, y1, 0, css, k); });
    this.cap(p, y1, css, k);
  }

  /** Round-headed or square window set into a wall that stays whole: glass, a shadow line at the sides, and a surround. */
  blind(layer: Layer, f: Face, x: number, w: number, y0: number, y1: number, cell: readonly [number, number, number, number], css: string, rim = 0.16): void {
    const r = w / 2, n = 8, head = y1 - r, c = cell, uv = (q: Spot): [number, number] => [c[0] + ((q[0] - x + r) / w) * (c[2] - c[0]), c[1] + ((q[1] - y0) / (y1 - y0)) * (c[3] - c[1])];
    const arc = Array.from({ length: n + 1 }, (_, i): Spot => [x - Math.cos((i / n) * Math.PI) * r, head + Math.sin((i / n) * Math.PI) * r]);
    for (let i = 0; i < n; i++) {
      const a = arc[i], b = arc[i + 1], lo = uv([a[0], y0]), hi = uv([b[0], (a[1] + b[1]) / 2]);
      this.quad('glass', this.at(f, a[0], y0, 0.03), this.at(f, b[0], y0, 0.03), this.at(f, b[0], b[1], 0.03), this.at(f, a[0], a[1], 0.03), '#ffffff', [lo[0], lo[1], hi[0], hi[1]], 0.95);
    }
    this.archivolt(layer, f, x, head, r, rim, 0.09, css);
    for (const s of [-1, 1]) { const m = x + s * (r + rim / 2); this.slab(layer, f, m - rim / 2, m + rim / 2, y0, head, 0, 0.09, css, 1, false); }
    this.slab('stone', f, x - r - rim, x + r + rim, y0 - 0.18, y0, 0, 0.16, css);
  }

  /** Pinnacle of a buttress: an eight-sided shaft with a metal or stone point. */
  pinnacle(u: number, v: number, y: number, r: number, shaft: number, point: number, css: string, tip: string): void {
    this.tube([{ p: [u, y, v], r }, { p: [u, y + shaft, v], r }], css, 8);
    this.tube([{ p: [u, y + shaft, v], r: r * 1.35 }, { p: [u, y + shaft + 0.14, v], r: r * 1.35 }], css, 8);
    this.tube([{ p: [u, y + shaft + 0.14, v], r: r * 0.78 }, { p: [u, y + shaft + point, v], r: 0.02 }], tip, 8);
  }

  /** Gable: a triangle on top of a wall with raised edges and a row of corbels under them. */
  gable(layer: Layer, f: Face, x0: number, x1: number, y: number, rise: number, css: string, edge: string, corbels = true): void {
    const m = (x0 + x1) / 2, half = m - x0;
    this.shape(layer, f, [[x0, y], [x1, y], [m, y + rise]], 0, css);
    this.rake('stone', f, [x0 - 0.1, y], [m, y + rise], 0.28, -0.35, 0.3, edge); this.rake('stone', f, [m, y + rise], [x1 + 0.1, y], 0.28, -0.35, 0.3, edge);
    if (!corbels) return;
    const n = Math.round((half * 2) / 0.6);
    for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) / n) * half * 2, h = y + rise * (1 - Math.abs(x - m) / half); this.slab('stone', f, x - 0.11, x + 0.11, h - 0.55, h, 0, 0.2, edge, 0.92, false); }
  }

  /** Windows of one size in a row, real recesses with glass. */
  row(xs: number[], w: number, y0: number, y1: number, cell: readonly [number, number, number, number] = WINDOW.sash, arch = false, depth = 0.22) {
    return xs.map((x) => ({ x, w, y0, y1, depth, arch, fill: cell }));
  }
}

/** A model and where it stands, as `frame` in landmarks/builder.ts gives it. */
export interface Part { model: Model; x: number; z: number; turn: number }
export const LAYERS = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top', 'tiles'] as const;
export type Skin = (typeof LAYERS)[number];

/** Joins buildings into one geometry per material. */
export function merged(parts: Part[], skin: Skin): THREE.BufferGeometry | undefined {
  const all = parts.flatMap(({ model, x, z, turn }) => {
    const from: Builder = skin === 'tiles' ? model.tiles : model, layer: Layer = skin === 'tiles' ? 'top' : skin;
    if (!from.has(layer)) return [];
    const g = from.geometry(layer).applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z)), uv = g.attributes.uv;
    if (model.plaster && skin === 'stone') for (let i = 0; i < uv.count; i++) uv.setXY(i, PLAIN[0], PLAIN[1]);
    return [g];
  });
  return all.length ? mergeGeometries(all) : undefined;
}
