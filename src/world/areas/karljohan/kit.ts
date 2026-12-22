import { lamps } from '../../../shade/lamps';
import * as THREE from 'three';
import { Kit, PLAIN, face, type Plan } from '../../jernbanetorget/kit';
import type { Cell, Face, Layer, Opening, Point, Rect, Spot } from '../../landmarks/builder';
import type { Flight } from '../../steps';

export type Material = 'red' | 'buff' | 'plaster' | 'stone' | 'glass' | 'decal' | 'top';
/** An opening whose head is an arc `rise` metres high. Half its width makes a round arch. */
export interface Hole extends Opening { rise?: number }

/** Points along a round or flatter arc, left to right, and the circle it lies on. */
function arc(x: number, top: number, w: number, rise: number, n: number, wide = 0): Spot[] {
  const r = ((w / 2) ** 2 + rise ** 2) / (2 * rise), a = rise > w / 2 ? Math.PI / 2 : Math.asin(Math.min(1, w / 2 / r)), y = top - r;
  return Array.from({ length: n + 1 }, (_, i) => { const t = a - (2 * a * i) / n; return [x - Math.sin(t) * (r + wide), y + Math.cos(t) * (r + wide)]; });
}

/** How many straight pieces the arch over an opening is made of. */
const pieces = (w: number): number => (w > 2 ? 8 : w > 1 ? 6 : 4);

/**
 * One building in its own frame (see landmarks/builder.ts). Builder's `brick` and `yellow` walls are red brick and
 * whatever `walls` says: buff brick or painted render.
 */
export class Works extends Kit {
  constructor(readonly walls: 'buff' | 'plaster' = 'plaster', readonly loose = false) { super(); }
  /** Loose things outdoors are drawn with the stone, to save a draw call; snow does not lie on them. */
  material(layer: Layer): Material { return layer === 'brick' ? 'red' : layer === 'yellow' ? this.walls : layer === 'top' && this.loose ? 'stone' : layer; }

  /** A wall with openings of any head. */
  pierce(layer: Layer, f: Face, x0: number, x1: number, y0: number, y1: number, css: string, holes: Hole[]): void {
    this.wall(layer, f, x0, x1, y0, y1, css, holes);
    const t = layer === 'stone' ? 4 : 4.4;
    for (const o of holes) if (o.rise) {
      const n = pieces(o.w), line = arc(o.x, o.y1, o.w, o.rise, n), k = (o.shade ?? 0.85) * 0.85;
      for (let i = 0; i < n; i++) {
        const [a, b] = [line[i], line[i + 1]];
        this.shape(layer, f, [a, b, [b[0], o.y1 + 0.001], [a[0], o.y1 + 0.001]], 0, css);
        this.quad(layer, this.at(f, a[0], a[1], -o.depth), this.at(f, b[0], b[1], -o.depth), this.at(f, b[0], b[1], 0), this.at(f, a[0], a[1], 0), css, [0, 0, o.w / n / t, o.depth / t], k);
      }
    }
  }

  /** Raised moulding round the head of an opening, carried down its sides to `foot` if that is given. */
  hood(layer: Layer, f: Face, o: { x: number; w: number; y1: number; rise?: number }, wide: number, out: number, css: string, foot?: number, k = 1): void {
    const rise = o.rise ?? o.w / 2, n = pieces(o.w), a = arc(o.x, o.y1, o.w, rise, n), b = arc(o.x, o.y1, o.w, rise, n, wide), p = (q: Spot, d: number) => this.at(f, q[0], q[1], d);
    for (let i = 0; i < n; i++) {
      this.shape(layer, f, [a[i], a[i + 1], b[i + 1], b[i]], out, css, k);
      this.quad(layer, p(b[i], out), p(b[i + 1], out), p(b[i + 1], 0), p(b[i], 0), css, [0, 0, 0.1, 0.03], k);
    }
    if (foot !== undefined) for (const s of [-1, 1]) { const x = o.x + s * (o.w / 2 + wide / 2); this.slab(layer, f, x - wide / 2, x + wide / 2, foot, o.y1 - rise, 0, out, css, k, false); }
  }

  /** Flat frame around a square-headed window, with a small cornice over it if `lid` is set. */
  trim(f: Face, o: Opening, wide: number, css: string, lid = 0): void {
    const a = o.x - o.w / 2, b = o.x + o.w / 2, out = 0.07;
    for (const [x0, x1, y0, y1] of [[a - wide, a, o.y0, o.y1 + wide], [b, b + wide, o.y0, o.y1 + wide], [a, b, o.y1, o.y1 + wide]]) this.panel('stone', f, x0, x1, y0, y1, out, css, 1, PLAIN);
    this.bar(f, a - wide - 0.06, b + wide + 0.06, o.y0 - 0.2, o.y0, 0, 0.16, css);
    if (lid) this.bar(f, a - wide - 0.14, b + wide + 0.14, o.y1 + wide + 0.14, o.y1 + wide + 0.36, 0, lid, css);
  }

  /** Mouldings around an outline, one above the other: [height, how far out]. */
  cornice(p: Plan, y: number, steps: readonly (readonly [h: number, out: number])[], css: string, keep?: (f: Face) => boolean): number {
    for (const [h, out] of steps) { this.belt(p, y, y + h, out, css, 1, keep); y += h; }
    return y;
  }

  /** Low roof with sloping sides all round. Its ridge runs along the longer side. */
  hip([u0, v0, u1, v1]: Rect, y: number, ridge: number, css: string): void {
    const long = u1 - u0 > v1 - v0, d = Math.min(u1 - u0, v1 - v0) / 2, a: Point = long ? [u0 + d, ridge, v0 + d] : [u0 + d, ridge, v0 + d], b: Point = long ? [u1 - d, ridge, v0 + d] : [u0 + d, ridge, v1 - d];
    const [s, e, n, w]: Point[] = [[u0, y, v0], [u1, y, v0], [u1, y, v1], [u0, y, v1]];
    const side = long ? [[s, e, b, a], [e, n, b, b], [n, w, a, b], [w, s, a, a]] : [[s, e, a, a], [e, n, b, a], [n, w, b, b], [w, s, a, b]];
    for (const [p, q, r, t] of side) this.quad('top', p, q, r, t, css, [0, 0, 2, 1]);
  }

  /** Ionic column with real flutes: foot, shaft, scrolls and a square slab on top. The scrolls face the front. */
  ionic(u: number, v: number, y0: number, y1: number, r: number, css: string, cap = css, n = 14): void {
    const top = y1 - r * 1.15, foot = y0 + r * 0.75;
    this.box('stone', [u - r * 1.4, v - r * 1.4, u + r * 1.4, v + r * 1.4], y0, y0 + r * 0.35, css, 1, false);
    this.lathe('stone', [u, v], [[r * 1.35, y0 + r * 0.35], [r * 1.35, y0 + r * 0.55], [r * 1.08, foot]], css, 12);
    const ring = (i: number, y: number, k: number): Point => { const a = (i / (n * 2)) * Math.PI * 2, q = r * k * (i % 2 ? 0.88 : 1); return [u + Math.cos(a) * q, y, v + Math.sin(a) * q]; };
    for (let i = 0; i < n * 2; i++) this.quad('stone', ring(i, foot, 1), ring(i + 1, foot, 1), ring(i + 1, top, 0.86), ring(i, top, 0.86), css, PLAIN, i % 2 ? 0.9 : 1);
    for (const s of [-1, 1]) this.tube([{ p: [u + s * r * 0.98, top + r * 0.42, v - r * 1.05], r: r * 0.44 }, { p: [u + s * r * 0.98, top + r * 0.42, v + r * 1.05], r: r * 0.44 }], cap, 8);
    this.box('stone', [u - r * 0.98, v - r * 0.98, u + r * 0.98, v + r * 0.98], top + r * 0.3, top + r * 0.86, cap);
    this.box('stone', [u - r * 1.3, v - r * 1.12, u + r * 1.3, v + r * 1.12], top + r * 0.86, y1, cap);
  }

  /** Low gable on a wall: the field and its raking mouldings. x0 and x1 are the outer edges. */
  pediment(layer: Layer, f: Face, x0: number, x1: number, y: number, rise: number, deep: number, css: string, edge: string, high = 0.55): void {
    const m = (x0 + x1) / 2;
    this.shape(layer, f, [[x0, y], [x1, y], [m, y + rise]], -0.35, css);
    for (const [h, dy, out] of [[high * 0.55, 0, 0.05], [high * 0.45, high * 0.55, 0.35]] as const) { this.rake('stone', f, [x0 - out, y + dy], [m, y + rise + dy], h, -deep, out, edge); this.rake('stone', f, [m, y + rise + dy], [x1 + out, y + dy], h, -deep, out, edge); }
  }

  /** The leaf ornament on the corners of a gable. */
  palmette(u: number, v: number, y: number, h: number, css: string): void {
    this.box('stone', [u - h * 0.3, v - h * 0.2, u + h * 0.3, v + h * 0.2], y, y + h * 0.22, css);
    for (let i = -2; i <= 2; i++) this.tube([{ p: [u, y + h * 0.2, v], r: h * 0.09 }, { p: [u + i * h * 0.14, y + h * (0.75 - Math.abs(i) * 0.08), v], r: h * 0.11, r2: h * 0.06 }, { p: [u + i * h * 0.2, y + h * (1 - Math.abs(i) * 0.14), v], r: h * 0.03 }], css, 5);
  }

  /** Straight flight of stairs along a wall plane's normal: from y0 on the ground up to y1 at the wall. */
  steps(f: Face, x0: number, x1: number, y0: number, y1: number, from: number, to: number, css: string): void {
    const n = Math.max(1, Math.round((y1 - y0) / 0.165));
    for (let i = 0; i < n; i++) this.bar(f, x0, x1, i ? y0 + ((y1 - y0) * i) / n : y0 - 1, y0 + ((y1 - y0) * (i + 1)) / n, from, to - ((to - from) * i) / n, css);
    this.flights.push({ foot: [this.at(f, x0, y0, to), this.at(f, x1, y0, to)], head: [this.at(f, x0, y1, from), this.at(f, x1, y1, from)], n });
  }
  /** The flights of steps, to stand on: in its own frame, see `flightsIn`. */
  readonly flights: { foot: [Point, Point]; head: [Point, Point]; n: number }[] = [];
  /** The flights of steps where the building stands: `m` places it, as it does the meshes. */
  flightsIn(m?: THREE.Matrix4): Flight[] {
    const to = ([u, y, v]: Point): THREE.Vector3 => { const p = new THREE.Vector3(u, y, -v); return m ? p.applyMatrix4(m) : p; };
    return this.flights.map(({ foot, head, n }) => { const a = foot.map(to), b = head.map(to); return { foot: [[a[0].x, a[0].z], [a[1].x, a[1].z]], head: [[b[0].x, b[0].z], [b[1].x, b[1].z]], y0: (a[0].y + a[1].y) / 2, y1: (b[0].y + b[1].y) / 2, n }; });
  }

  /** Iron lattice seen against the sky, or a strip of carving: one piece of a drawing after the other. */
  strip(f: Face, x0: number, x1: number, y0: number, y1: number, out: number, cell: Cell, width: number): void {
    const n = Math.max(1, Math.round((x1 - x0) / width)), w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) this.panel('decal', f, x0 + i * w, x0 + (i + 1) * w, y0, y1, out, '#ffffff', 1, cell);
  }

  /** Cloth on a pole, moving away from it in the wind. */
  flag(u: number, v: number, y: number, w: number, h: number, cell: Cell): void {
    const n = 4, [a, b, c, d] = cell, at = (i: number, s: number): Point => [u + (i / n) * w, y - (i / n) ** 2 * 0.35 * h + s, v + Math.sin(i * 1.7) * 0.18 * (i / n + 0.2)];
    for (let i = 0; i < n; i++) this.quad('decal', at(i, 0), at(i + 1, 0), at(i + 1, h), at(i, h), '#ffffff', [a + ((c - a) * i) / n, b, a + ((c - a) * (i + 1)) / n, d]);
  }
}

export const rect = ([u0, v0, u1, v1]: Rect): Plan => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
export { PLAIN, face, type Plan };

/** Dark iron lamp post with one lantern, or five on curled arms as outside the palace. */
export function lantern(b: Works, u: number, v: number, y: number, h: number, arms: number, css = '#2c302f'): void {
  const head = (x: number, z: number, t: number, s: number): void => {
    b.lathe('stone', [x, z], [[0.09 * s, t], [0.24 * s, t + 0.55 * s]], '#f4efdc', 6); // the glass
    b.lathe('stone', [x, z], [[0.3 * s, t + 0.55 * s], [0.12 * s, t + 0.75 * s], [0.04 * s, t + 0.95 * s]], css, 6);
  };
  b.lathe('stone', [u, v], [[0.3, y - 0.3], [0.3, y + 0.25], [0.16, y + 0.6], [0.1, y + 1.1], [0.065, y + h]], css, 8);
  head(u, v, y + h, 1); lamps.add(u, y + h + 0.3, -v, arms ? { power: 1.2, reach: 1.3 } : undefined);
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + 0.4, c = Math.cos(a), s = Math.sin(a), t = y + h - 0.95, p = (d: number, e: number): Point => [u + c * d, t + e, v + s * d];
    b.tube([{ p: p(0.05, 0), r: 0.05 }, { p: p(0.45, -0.12), r: 0.05 }, { p: p(0.78, 0.12), r: 0.045 }, { p: p(0.8, 0.45), r: 0.04 }], css, 4);
    head(u + c * 0.8, v + s * 0.8, t + 0.45, 0.85);
  }
}

/** Crowns of trees and bushes, flat-shaded like those of the world. They are white in snow, so they have a mesh of their own. */
export class Leaves {
  private readonly pos: number[] = [];
  add(x: number, y: number, z: number, r: number, high = 1.2): void {
    const g = new THREE.IcosahedronGeometry(r, 1).scale(1, high, 1).rotateY(x * 3).translate(x, y, z);
    this.pos.push(...(g.attributes.position.array as Float32Array));
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.computeVertexNormals();
    return g;
  }
}
