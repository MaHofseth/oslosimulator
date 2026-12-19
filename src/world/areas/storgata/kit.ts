import { area, grow, walls } from '../../jernbanetorget/kit';
import type { Face, Layer } from '../../landmarks/builder';
import { Works, type Plan } from '../karljohan/kit';
import { shops } from '../karljohansgate/houses';
import type { Pane } from '../karljohansgate/textures';
import { SIGN, SKIN, part, type Sign, type Skin } from './textures';

export type Height = (x: number, z: number) => number;
/** A wall with its middle and the way it looks, in map metres, so that a builder can say what belongs on it. */
export interface Side { f: Face; x: number; z: number; nx: number; nz: number }
/** What a building gets: where to draw, the height of the land, and the outlines from the map by their numbers. */
export interface Site { b: Works; y: Height; outline(id: number): Plan }
export type Build = (s: Site) => Generator<void>;

/** A footprint given in map metres, x and z, in either order round. */
export const P = (...p: [x: number, z: number][]): Plan => { const q = p.map(([x, z]): [number, number] => [x, -z]); return area(q) < 0 ? q.reverse() : q; };
export const sides = (p: Plan): Side[] => walls(p).map((f) => ({ f, x: f.u + (f.du * f.len) / 2, z: -f.v - (f.dv * f.len) / 2, nx: f.dv, nz: f.du }));
export const looks = (s: Side, x: number, z: number, near = 0.75): boolean => (s.nx * x + s.nz * z) / Math.hypot(x, z) > near;

/** A block with a flat roof behind a low edge; `paint` does each wall. */
export function mass(b: Works, p: Plan, y1: number, roof: string, paint: (s: Side) => void, edge = '#8f9499'): void {
  for (const s of sides(p)) if (s.f.len > 0.05) paint(s);
  const q = grow(p, -0.3), w = walls(p);
  const r = walls(q); w.forEach((f, i) => { const g = r[i]; b.quad('top', b.at(f, 0, y1), b.at(f, f.len, y1), b.at(g, g.len, y1), b.at(g, 0, y1), edge, [0.3, 0.4, 0.3, 0.4]); b.quad('stone', b.at(g, g.len, y1 - 0.5), b.at(g, 0, y1 - 0.5), b.at(g, 0, y1), b.at(g, g.len, y1), edge, [0.3, 0.4, 0.3, 0.4], 0.7); });
  b.cap(q, y1 - 0.5, roof);
}

/** Façade from the atlas: as many whole bays of about `bay` metres as fit, `floors` of them above one another, in big pieces. */
export function sheet(b: Works, s: Skin, f: Face, x0: number, x1: number, y0: number, y1: number, floors: number, bay: number, out = 0, css = '#ffffff'): number {
  const [, , nx, ny] = SKIN[s], n = Math.max(1, Math.round((x1 - x0) / bay)), w = (x1 - x0) / n, h = (y1 - y0) / floors;
  for (let j = 0; j < floors; j += ny) for (let i = 0; i < n; i += nx) {
    const i1 = Math.min(nx, n - i), j1 = Math.min(ny, floors - j);
    b.panel('yellow', f, x0 + i * w, x0 + (i + i1) * w, y0 + j * h, y0 + (j + j1) * h, out, css, 1, part(s, 0, i1, 0, j1));
  }
  return w;
}
/** Upright ribs at every bay of such a façade, or every `step`th. */
export function ribs(b: Works, f: Face, x0: number, x1: number, y0: number, y1: number, bay: number, wide: number, out: number, css: string, step = 1, layer: Layer = 'stone'): void {
  const n = Math.max(1, Math.round((x1 - x0) / bay));
  for (let i = 0; i <= n; i += step) { const x = Math.max(x0 + wide / 2, Math.min(x1 - wide / 2, x0 + ((x1 - x0) * i) / n)); b.slab(layer, f, x - wide / 2, x + wide / 2, y0, y1, 0, out, css); }
}
export const sign = (b: Works, s: Sign, f: Face, mid: number, y: number, high: number, out: number): void => { const w = (high * SIGN[s].wide) / 2; b.panel('decal', f, mid - w, mid + w, y, y + high, out, '#ffffff', 1, SIGN[s].cell); };

/** Shop windows along a wall, following the slope of the ground up to `base`. */
export function front(b: Works, y: Height, { f }: Side, base: number, look: { front: string; band: string; show?: Pane[]; id?: number }): void {
  const g = (x: number): number => { const q = b.at(f, x, 0, 0.6); return y(q[0], -q[2]); };
  shops(b, { id: look.id ?? 0, floors: 1, css: look.front, trim: look.front, ...look }, { f, kind: 'front', y0: g(0), y1: g(f.len) }, base);
}
export const pole = (b: Works, x: number, z: number, y0: number, y1: number): void => b.post(x, -z, y0, y1, 0.06, '#d8dadb', 5);
/** Round shrub or small tree on a terrace. */
export const shrub = (b: Works, x: number, z: number, y: number, h: number): void => { b.lathe('top', [x, -z], [[0.35, y], [h * 0.32, y + h * 0.3], [h * 0.22, y + h * 0.7], [0.02, y + h]], '#56703f', 6); };
