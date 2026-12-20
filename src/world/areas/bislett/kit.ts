import { lamps } from '../../../shade/lamps';
import * as THREE from 'three';
import { area, face, grow, walls } from '../../jernbanetorget/kit';
import type { Cell, Face, Layer, Point } from '../../landmarks/builder';
import { PLAIN, Works, type Hole, type Material, type Plan } from '../karljohan/kit';
import { corners, type Height } from '../karljohansgate/houses';
import { SIGN, type Word } from './textures';

/** `panes` are the windows of Karl Johans gate, which the plain town houses share. */
export type Skin = Material | 'panes';
export { PLAIN, area, corners, face, grow, walls, type Cell, type Face, type Height, type Plan, type Point };

export interface Row { y: number; h: number; w: number; pitch: number; cell: Cell; n?: number; rise?: number }
/** What a place needs to know to build itself: the ground, footprints by their number in OpenStreetMap, and what else it must fit with. */
export interface Site { y: Height; plan(id: number, straight?: number): Plan; raw(id: number): number[]; others(id: number): Plan[] }
/** Something finished, or nothing yet: the work is cut into pieces short enough for one frame. */
export type Work = Generator<Town | undefined>;
export interface Place {
  name: string; at: readonly [x: number, z: number];
  /** How far from the middle its buildings reach. */
  r: number;
  /** Its landmarks, as numbers in OpenStreetMap, and how high their walls are for the camera. */
  tall: Readonly<Record<number, number>>;
  big(s: Site): Work;
  /** Furniture of the street, only made and drawn close by. */
  small?(s: Site): Work;
  paved?: { p: [x: number, z: number][]; css: string }[];
}

/**
 * Parts for the places along lines 17 and 18. Everything is in map directions, u = x and v = -z, so nothing is turned or moved.
 * Walls are `stone` granite and whatever is loose, `yellow` render or buff brick, `brick` red brick.
 */
export class Town extends Works {
  /** Plants that are gone when there is snow. */
  summer = false;
  /** `small` things cannot be seen from far away; a `house` takes its windows from Karl Johans gate. */
  constructor(walls: 'buff' | 'plaster' = 'plaster', readonly small = false, private readonly house = false) { super(walls, small); }
  skin(layer: Layer): Skin { return layer === 'glass' && this.house ? 'panes' : this.material(layer); }

  /** Rows of windows let into a wall, all rows with their own size and spacing. Gives the openings back for mouldings round them. */
  rows(layer: Layer, f: Face, y0: number, y1: number, css: string, rows: readonly Row[], depth = 0.22, margin = 0.5): Hole[] {
    const holes = rows.flatMap((r): Hole[] => {
      const free = f.len - margin * 2, n = r.n ?? Math.floor(free / r.pitch + 0.15);
      return free < r.w + 0.3 ? [] : Array.from({ length: Math.max(1, n) }, (_, i) => ({ x: margin + (free * (i + 0.5)) / Math.max(1, n), w: r.w, y0: r.y, y1: r.y + r.h, depth, fill: r.cell, rise: r.rise }));
    });
    this.pierce(layer, f, 0, f.len, y0, y1, css, holes);
    return holes;
  }
  /** Underside of a roof or balcony, of any outline. */
  soffit(p: Plan, y: number, css: string): void { for (const t of THREE.ShapeUtils.triangulateShape(p.map(([u, v]) => new THREE.Vector2(u, v)), [])) { const [a, b, c] = t.map((i): Point => [p[i][0], y, p[i][1]]); this.quad('stone', a, c, b, b, css, PLAIN, 0.8); } }
  /** Slab of any outline: a roof that stands out on all sides. */
  plate(p: Plan, y0: number, y1: number, css: string, under = css): void { for (const f of walls(p)) this.panel('stone', f, 0, f.len, y0, y1, 0, css, 1, PLAIN); this.soffit(p, y0, under); this.cap(p, y1, css); }
  /** Dormer window on a steep roof, with a round or flat head. */
  dormer(f: Face, x: number, y: number, w: number, h: number, back: number, css: string, cell: Cell, lead: string): void {
    const p = (a: number, b: number, d: number): Point => this.at(f, a, b, d), l = x - w / 2, r = x + w / 2, n = 4, arc = (i: number): [number, number] => { const t = Math.PI * (1 - i / n); return [x + Math.cos(t) * (w / 2 + 0.12), y + h + Math.sin(t) * w * 0.32]; };
    this.panel('stone', f, l - 0.12, r + 0.12, y - 0.15, y + h, -0.2, css, 1, PLAIN); this.panel('glass', f, l + 0.1, r - 0.1, y, y + h, -0.17, '#ffffff', 0.95, cell);
    this.quad('stone', p(l - 0.12, y - 0.15, -back), p(l - 0.12, y - 0.15, -0.2), p(l - 0.12, y + h, -0.2), p(l - 0.12, y + h, -back), css, PLAIN, 0.9); this.quad('stone', p(r + 0.12, y - 0.15, -0.2), p(r + 0.12, y - 0.15, -back), p(r + 0.12, y + h, -back), p(r + 0.12, y + h, -0.2), css, PLAIN, 0.9);
    this.shape('stone', f, Array.from({ length: n + 1 }, (_, i) => arc(n - i)), -0.2, css);
    for (let i = 0; i < n; i++) { const [a, b] = arc(i), [c, d] = arc(i + 1); this.quad('top', p(a, b, -0.1), p(c, d, -0.1), p(c, d, -back - 0.6), p(a, b, -back - 0.6), lead, [0, 0, 0.3, 0.3]); }
  }

  /** Upright block over any outline with its lid. */
  mass(p: Plan, y0: number, y1: number, css: string, layer: Layer = 'stone', lid: string | undefined = css, k = 1): void {
    for (const f of walls(p)) this.panel(layer, f, 0, f.len, y0, y1, 0, css, k, layer === 'stone' ? PLAIN : undefined);
    if (lid) this.cap(p, y1, lid);
  }
  /** Roof planes from an outline up to the same outline moved inwards, with a flat top. */
  steep(p: Plan, y: number, rise: number, deep: number, css: string): void {
    const up = walls(grow(p, -deep));
    walls(p).forEach((f, i) => { const g = up[i]; this.quad('top', this.at(f, 0, y), this.at(f, f.len, y), this.at(g, g.len, y + rise), this.at(g, 0, y + rise), css, [0, 0, f.len / 4, rise / 4]); });
    this.cap(grow(p, -deep), y + rise, css, 0.95);
  }
  /** Roof with a ridge along a wall, over a house `deep` metres behind it. `hip` is how far in the ridge ends; without it there are gables of `css2`, with a raised edge if `verge` is given. */
  ridge(f: Face, deep: number, y: number, rise: number, hip: number, css: string, css2 = '#ffffff', over = 0.4, verge?: string): void {
    const p = (x: number, d: number, t: number): Point => this.at(f, x, t, -d), L = f.len, o = over, low = y - (over * rise) / (deep / 2);
    const a = p(-o, -o, low), b = p(L + o, -o, low), c = p(L + o, deep + o, low), d = p(-o, deep + o, low), r = p(hip || -o, deep / 2, y + rise), s = p(L - (hip || -o), deep / 2, y + rise);
    this.quad('top', a, b, s, r, css, [0, 0, L / 4, 1.5]); this.quad('top', c, d, r, s, css, [0, 0, L / 4, 1.5]);
    if (hip) { this.quad('top', b, c, s, s, css, [0, 0, 1, 1]); this.quad('top', d, a, r, r, css, [0, 0, 1, 1]); return; }
    this.quad('yellow', p(0, deep, y), p(0, 0, y), p(0, deep / 2, y + rise), p(0, deep / 2, y + rise), css2, [0, 0, 1, 1]); this.quad('yellow', p(L, 0, y), p(L, deep, y), p(L, deep / 2, y + rise), p(L, deep / 2, y + rise), css2, [0, 0, 1, 1]);
    if (!verge) return;
    const q = p(L, 0, 0), t = p(0, deep, 0), m = deep / 2, high = y + rise;
    for (const g of [{ u: q[0], v: q[2], du: -f.dv, dv: f.du, len: deep }, { u: t[0], v: t[2], du: f.dv, dv: -f.du, len: deep }]) { this.rake('stone', g, [-0.3, y - 0.3 * rise / m], [m, high], 0.5, -0.3, over + 0.12, verge); this.rake('stone', g, [m, high], [deep + 0.3, y - 0.3 * rise / m], 0.5, -0.3, over + 0.12, verge); }
  }
  /** A word on a wall, its middle at x. */
  word(f: Face, word: Word, x: number, y: number, high: number, css: string, out = 0.05): void { const { cell, wide } = SIGN[word] ?? { cell: PLAIN, wide: word.length * 0.6 }; // without a canvas, as in the tests, there is no lettering
    this.panel('decal', f, x - (high * wide) / 2, x + (high * wide) / 2, y, y + high, out, css, 1, cell); }
  /** A street lamp with one arm reaching dx, dz, or a globe on a post. */
  lamp(x: number, z: number, g: number, h: number, dx = 0, dz = 0, css = '#2c302f'): void {
    const v = -z; lamps.add(x + dx, g + h + 0.15, z + dz, { reach: h > 6 ? 1.35 : 1 });
    this.lathe('stone', [x, v], [[0.14, g - 0.3], [0.12, g + 1.2], [0.07, g + 1.3], [0.05, g + h]], css, 6);
    if (!dx && !dz) { this.egg([x, g + h + 0.2, v], [0.22, 0.24, 0.22], '#f4efdc', 0, 8); return; }
    this.tube([{ p: [x, g + h, v], r: 0.05 }, { p: [x + dx * 0.4, g + h + 0.5, v - dz * 0.4], r: 0.045 }, { p: [x + dx, g + h + 0.45, v - dz], r: 0.04 }], css, 5);
    this.lathe('stone', [x + dx, v - dz], [[0.3, g + h + 0.2], [0.22, g + h + 0.42], [0.04, g + h + 0.5]], css, 8); this.lathe('stone', [x + dx, v - dz], [[0.01, g + h + 0.12], [0.2, g + h + 0.21]], '#f6f0da', 8);
  }
}

/** The wall of an outline that has its middle nearest to a place on the map. */
export function wallAt(p: Plan, x: number, z: number): Face {
  let best = Infinity, found = walls(p)[0];
  for (const f of walls(p)) { const d = Math.hypot(f.u + (f.du * f.len) / 2 - x, f.v + (f.dv * f.len) / 2 + z); if (d < best) { best = d; found = f; } }
  return found;
}
/** A rectangle round x, z: `w` along the direction ex, ez on the map and `d` across it. */
export const box4 = (x: number, z: number, [ex, ez]: readonly [number, number], w: number, d: number): Plan => outline(...([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [x + (ex * a * w - ez * b * d) / 2, z + (ez * a * w + ex * b * d) / 2] as const));
/** The wall of an outline that looks most towards a direction on the map. */
export const facing = (p: Plan, x: number, z: number): Face => walls(p).reduce((a, f) => (f.dv * x + f.du * z > a.dv * x + a.du * z ? f : a));
/** A rectangle behind part of a wall, from x0 to x1 along it and from a metres behind it to c. */
export const behind = (b: Works, f: Face, x0: number, x1: number, a: number, c: number): Plan => ([[x0, a], [x1, a], [x1, c], [x0, c]] as const).map(([x, d]) => { const q = b.at(f, x, 0, -d); return [q[0], q[2]]; });
/** Places on the map as an outline with its inside on the left, as walls need it. */
export const outline = (...q: (readonly [x: number, z: number])[]): Plan => { const p = q.map(([x, z]): [number, number] => [x, -z]); return area(p) < 0 ? p.reverse() : p; };
/** Lowest and highest ground along an outline. */
export const ground = (p: Plan, y: Height): [number, number] => { const h = walls(p).flatMap((f) => [0, 0.5, 1].map((t) => y(f.u + f.du * f.len * t, -(f.v + f.dv * f.len * t)))); return [Math.min(...h), Math.max(...h)]; };

/** Paving that lies exactly on the ground: cut along the same triangles as the terrain (see ground.ts and karljohansgate/paving.ts). */
export function drape(y: Height, patches: { p: [x: number, z: number][]; css: string }[], tile: number): THREE.BufferGeometry {
  type Spot = [number, number];
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(), G = 10;
  const cut = (p: Spot[], a: number, b: number, m: number): Spot[] => p.flatMap((q, i) => {
    const r = p[(i + 1) % p.length], d = a * q[0] + b * q[1] - m, e = a * r[0] + b * r[1] - m, out: Spot[] = d <= 0 ? [q] : [];
    if (d * e < 0) { const t = d / (d - e); out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); }
    return out;
  });
  for (const { p, css } of patches) {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), dx = (p[1][0] - p[0][0]) / l, dz = (p[1][1] - p[0][1]) / l;
    c.set(css);
    for (let i = Math.floor(Math.min(...xs) / G); i * G < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...zs) / G); j * G < Math.max(...zs); j++) {
      const x = i * G, z = j * G, h = [y(x, z), y(x + G, z), y(x, z + G), y(x + G, z + G)], square = cut(cut(cut(cut(p, -1, 0, -x), 1, 0, x + G), 0, -1, -z), 0, 1, z + G);
      for (const s of [1, -1]) {
        const q = square.length > 2 ? cut(square, s, s, s * (x + z + G)) : [], k = pos.length / 3;
        if (q.length < 3) continue;
        for (const [a, b] of q) {
          const u = (a - x) / G, v = (b - z) / G;
          pos.push(a, s > 0 ? h[0] + (h[1] - h[0]) * u + (h[2] - h[0]) * v : h[3] + (h[2] - h[3]) * (1 - u) + (h[1] - h[3]) * (1 - v), b); col.push(c.r, c.g, c.b);
          uv.push(((a - p[0][0]) * dx + (b - p[0][1]) * dz) / tile, ((a - p[0][0]) * dz - (b - p[0][1]) * dx) / tile);
        }
        const turn = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) > 0;
        for (let n = 2; n < q.length; n++) idx.push(k, k + (turn ? n : n - 1), k + (turn ? n - 1 : n));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
