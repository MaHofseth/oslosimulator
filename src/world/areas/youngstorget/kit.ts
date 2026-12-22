import * as THREE from 'three';
import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import type { Spot } from '../gronland/kit';

/** Small things for the square and the street, drawn with vertex colours: what is solid is also put in `hard` as walls for the camera and the walker. */
export interface Kit { things: Mesher; glass: Mesher; crowns: Mesher; hard: number[] }
export type Ground = (x: number, z: number) => number;

/** A round thing turned on a lathe: radius and height from the bottom up, round (x, z), with `n` sides. A radius of 0 closes it. */
export function lathe(to: Mesher, x: number, z: number, ring: readonly (readonly [r: number, y: number])[], c: RGB, n = 8, turn = 0): void {
  const p = (r: number, y: number, k: number): Vec => { const a = turn + (k / n) * Math.PI * 2; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; };
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < n; k++) {
    const [r0, y0] = ring[i], [r1, y1] = ring[i + 1];
    to.quad(p(r0, y0, k + 1), p(r0, y0, k), p(r1, y1, k), p(r1, y1, k + 1), c);
  }
}
/** One triangle, counter-clockwise seen from the front. */
export function tri(to: Mesher, a: Vec, b: Vec, c: Vec, col: RGB): void {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
  const i = to.vertex(...a, nx / l, ny / l, nz / l, col); to.vertex(...b, nx / l, ny / l, nz / l, col); to.vertex(...c, nx / l, ny / l, nz / l, col); to.idx.push(i, i + 1, i + 2);
}
/** A box round (x, z) whose length runs along (dx, dz), from y0 to y1. */
export function box(to: Mesher, x: number, z: number, dx: number, dz: number, along: number, across: number, y0: number, y1: number, c: RGB): void { to.box(x, y0, z, dx, dz, across, y1 - y0, along, c); }
/** The same as walls for the camera and the walker. */
export function solid(hard: number[], x: number, z: number, dx: number, dz: number, along: number, across: number, y0: number, y1: number): void {
  const q = (f: number, r: number): Spot => [x + dx * f - dz * r, z + dz * f + dx * r], c = [q(-along / 2, -across / 2), q(along / 2, -across / 2), q(along / 2, across / 2), q(-along / 2, across / 2)];
  c.forEach(([a, b], i) => { const [e, f] = c[(i + 1) % 4]; hard.push(a, y0, b, e, y0, f, e, y1, f, a, y0, b, e, y1, f, a, y1, b); });
}

const IRON = rgb('#2c3134'), WOOD = rgb('#8a6444'), STEEL = rgb('#5a6064'), TRUNK = rgb('#5a4a3c'), CLOTH = rgb('#f1ede4');
/** A park bench of wood on iron legs, its seat along (dx, dz) and its back to the right of that if `back`. */
export function bench(to: Mesher, x: number, z: number, g: number, dx: number, dz: number, back = true): void {
  const rx = -dz, rz = dx;
  for (const f of [-0.7, 0.7]) box(to, x + dx * f, z + dz * f, dx, dz, 0.06, 0.5, g, g + 0.43, IRON);
  box(to, x, z, dx, dz, 1.8, 0.48, g + 0.43, g + 0.48, WOOD);
  if (back) box(to, x + rx * 0.24, z + rz * 0.24, dx, dz, 1.8, 0.05, g + 0.55, g + 0.9, WOOD);
}
/** A café table for two with its chairs along (dx, dz), and a parasol over it if it has a colour. */
export function table(to: Mesher, x: number, z: number, g: number, dx: number, dz: number, parasol?: RGB): void {
  lathe(to, x, z, [[0.22, g], [0.03, g + 0.06], [0.03, g + 0.72], [0.36, g + 0.72], [0.36, g + 0.76], [0, g + 0.77]], STEEL, 6);
  for (const s of [-1, 1]) {
    const cx = x + dx * s * 0.66, cz = z + dz * s * 0.66;
    box(to, cx, cz, dx, dz, 0.42, 0.42, g + 0.42, g + 0.46, WOOD); box(to, cx + dx * s * 0.2, cz + dz * s * 0.2, dx, dz, 0.04, 0.42, g + 0.46, g + 0.86, WOOD);
    for (const [f, r] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(to, cx + dx * f - dz * r, cz + dz * f + dx * r, dx, dz, 0.03, 0.03, g, g + 0.42, IRON);
  }
  if (!parasol) return;
  to.post(x, g + 0.77, z, 0.025, 1.6, CLOTH, 4);
  lathe(to, x, z, [[1.45, g + 2.12], [1.4, g + 2.18], [0, g + 2.62]], parasol, 8);
  lathe(to, x, z, [[0.02, g + 2.56], [1.38, g + 2.13]], parasol, 8);
}
/** A tree of the street: a trunk and a crown of two lumps, the crown in a mesh of its own, so that it can change with the weather. */
export function tree(k: Kit, x: number, z: number, g: number, size = 1): void {
  k.things.post(x, g, z, 0.13 * size, 3.2 * size, TRUNK, 5);
  for (const [ox, oy, oz, r] of [[0, 4.6, 0, 2], [0.5, 5.7, -0.3, 1.45]]) {
    const ico = new THREE.IcosahedronGeometry(r * size, 1), p = ico.getAttribute('position'), shade = 0.82 + ((x * 7 + z * 3) % 1) * 0.1;
    for (let i = 0; i < p.count; i += 3) {
      const v = (j: number): Vec => [x + ox * size + p.getX(i + j), g + oy * size + p.getY(i + j) * 1.1, z + oz * size + p.getZ(i + j)], up = p.getY(i) + p.getY(i + 1) + p.getY(i + 2);
      tri(k.crowns, v(0), v(1), v(2), rgb('#ffffff', shade + (up > 0 ? 0.12 : 0)));
    }
    ico.dispose();
  }
}
