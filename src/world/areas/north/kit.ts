import type { Cell, Face, Layer, Opening } from '../../landmarks/builder';
import { face, type Hole, type Plan, type Works } from '../karljohan/kit';
import type { Height } from '../storgata/kit';

/** What a builder gets: where to draw, the height of the land, and the outlines from the map by their numbers, simplified by `straight` metres. */
export interface Site { b: Works; y: Height; outline(id: number, straight?: number): Plan }
export type Build = (s: Site) => Generator<void>;

/** Wall plane between two places on the map, x and z, left to right as seen from outside. */
export const wall = (x0: number, z0: number, x1: number, z1: number): Face => face([x0, -z0], [x1, -z1]);
/** A part of a wall plane as a plane of its own, moved `out` metres. */
export const part = (f: Face, x0: number, x1: number, out = 0): Face => ({ u: f.u + f.du * x0 + f.dv * out, v: f.v + f.dv * x0 - f.du * out, du: f.du, dv: f.dv, len: x1 - x0 });
/** The wall at the right-hand end of a block that goes `deep` metres back from `f`, and the one behind it. */
export const right = (f: Face, deep: number): Face => ({ u: f.u + f.du * f.len, v: f.v + f.dv * f.len, du: -f.dv, dv: f.du, len: deep });
export const left = (f: Face, deep: number): Face => ({ u: f.u - f.dv * deep, v: f.v + f.du * deep, du: f.dv, dv: -f.du, len: deep });
export const back = (f: Face, deep: number): Face => ({ u: f.u + f.du * f.len - f.dv * deep, v: f.v + f.dv * f.len + f.du * deep, du: -f.du, dv: -f.dv, len: f.len });
/** The four sides of such a block: front, right, back, left. */
export const block = (f: Face, deep: number): [Face, Face, Face, Face] => [f, right(f, deep), back(f, deep), left(f, deep)];
/** Its outline on the ground. */
export const ground = (f: Face, deep: number): Plan => block(f, deep).map((s): [number, number] => [s.u, s.v]);

export interface Windows { w: number; h: number; sill: number; storey: number; floors: number; bay: number; cell: Cell; rise?: number; skip?: (i: number, k: number) => boolean }
/** Equal windows in rows, ready to be cut into a wall of `len` metres. */
export function holes(len: number, y: number, o: Windows, depth = 0.2): Hole[] {
  const n = Math.max(1, Math.round(len / o.bay)), pitch = len / n, list: Hole[] = [];
  for (let k = 0; k < o.floors; k++) for (let i = 0; i < n; i++) if (!o.skip?.(i, k)) list.push({ x: (i + 0.5) * pitch, w: o.w, y0: y + k * o.storey + o.sill, y1: y + k * o.storey + o.sill + o.h, depth, rise: o.rise, fill: o.cell });
  return list;
}
/** A wall with its windows: cut in where it is seen from the tram, painted on where it is not. */
export function pierced(b: Works, layer: Layer, f: Face, y0: number, y1: number, css: string, list: Hole[], deep = true): void {
  if (deep) { b.pierce(layer, f, 0, f.len, y0, y1, css, list); return; }
  b.panel(layer, f, 0, f.len, y0, y1, 0, css);
  for (const o of list as Opening[]) b.panel('glass', f, o.x - o.w / 2, o.x + o.w / 2, o.y0, o.y1, 0.03, '#ffffff', 0.9, o.fill as Cell);
}

/** Saddle roof over such a block with its ridge along the front, and the overhang of its eaves. */
export function saddle(b: Works, f: Face, deep: number, y: number, ridge: number, css: string, over = 0.35, ends = 0.2): void {
  const g = part(f, -ends, f.len + ends), m = deep / 2, drop = ((ridge - y) / m) * over, p = (x: number, t: number, d: number) => b.at(g, x, t, -d);
  b.quad('top', p(0, y - drop, -over), p(g.len, y - drop, -over), p(g.len, ridge, m), p(0, ridge, m), css, [0, 0, 1, 1]);
  b.quad('top', p(g.len, y - drop, deep + over), p(0, y - drop, deep + over), p(0, ridge, m), p(g.len, ridge, m), css, [0, 0, 1, 1]);
}
/** The same with a slope at each end as well. */
export function hipped(b: Works, f: Face, deep: number, y: number, ridge: number, css: string, over = 0.4): void {
  const g = part(f, -over, f.len + over, over), d = deep + over * 2, m = d / 2, e = Math.min(m, g.len / 2), p = (x: number, t: number, q: number) => b.at(g, x, t, -q), A = p(e, ridge, m), B = p(g.len - e, ridge, m);
  b.quad('top', p(0, y, 0), p(g.len, y, 0), B, A, css, [0, 0, 1, 1]); b.quad('top', p(g.len, y, d), p(0, y, d), A, B, css, [0, 0, 1, 1]);
  b.quad('top', p(g.len, y, 0), p(g.len, y, d), B, B, css, [0, 0, 1, 1]); b.quad('top', p(0, y, d), p(0, y, 0), A, A, css, [0, 0, 1, 1]);
  for (const s of block(g, d)) b.panel('stone', s, 0, s.len, y - 0.22, y, 0, '#e8e4da', 0.9, [0.3, 0.4, 0.3, 0.4]);
}
/** Gable that climbs to its top in `n` steps, each with a coping. It stands on a wall whose upper edge is at `y`. */
export function stepped(b: Works, f: Face, x0: number, x1: number, y: number, top: number, n: number, css: string, coping: string, thick = 0.45): void {
  const m = (x0 + x1) / 2, half = (x1 - x0) / 2, peak = half / (n * 1.6);
  for (let i = 0; i < n; i++) {
    const a = half - ((half - peak) * i) / (n - 1), t0 = y + ((top - y) * i) / n, t1 = y + ((top - y) * (i + 1)) / n;
    b.slab('brick', f, m - a, m + a, t0, t1, -thick, 0, css, 1, false); b.panel('brick', back(part(f, m - a, m + a), thick), 0, a * 2, t0, t1, 0, css, 0.9);
    const c = i < n - 1 ? half - ((half - peak) * (i + 1)) / (n - 1) : 0;
    if (c) for (const s of [-1, 1]) b.bar(f, s < 0 ? m - a - 0.08 : m + c, s < 0 ? m - c : m + a + 0.08, t1, t1 + 0.16, -thick - 0.08, 0.08, coping); else b.bar(f, m - a - 0.08, m + a + 0.08, t1, t1 + 0.18, -thick - 0.08, 0.08, coping);
  }
}
/** Wall of even thickness along points on the map, standing on the ground, with a coping. */
export function fence(b: Works, y: Height, p: readonly (readonly [x: number, z: number])[], high: number, css: string, coping: string, posts = 0, layer: Layer = 'stone'): void {
  for (let i = 1; i < p.length; i++) {
    const [a, c] = [p[i - 1], p[i]], n = Math.max(1, Math.round(Math.hypot(a[0] - c[0], a[1] - c[1]) / 4)), q = (t: number): [number, number] => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
    for (let k = 0; k < n; k++) { // it goes down a slope in steps of four metres
      const s = q(k / n), e = q((k + 1) / n), foot = Math.min(y(...s), y(...e)), top = Math.max(y(...s), y(...e)) + high, f = wall(...s, ...e);
      b.panel(layer, f, 0, f.len, foot - 0.5, top, 0.12, css); b.panel(layer, back(f, 0), 0, f.len, foot - 0.5, top, 0.12, css);
      b.bar(f, -0.05, f.len + 0.05, top, top + 0.14, -0.2, 0.2, coping);
      if (posts) for (let x = 0; x < f.len; x += posts) { b.bar(f, x - 0.05, x + 0.05, foot, top, -0.17, 0.17, css, 0.75); }
    }
  }
}
