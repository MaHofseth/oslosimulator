import * as THREE from 'three';
import type { Terrain } from '../../terrain';
import { PITS } from '../undergrounds/plans';
import { CLEAR, CROSS, LENGTH, LINE, TRAMS, along } from './line';

type Spot = [x: number, z: number];
/** A patch of paving: corners in order, and the directions its courses follow. `css` tints it. */
export interface Patch { p: Spot[]; s0: number; dx: number; dz: number; css: string; /** Where its courses are counted from, if not its first corner. */ o?: Spot }

const PALE = '#ffffff', KERB = '#d9d6cf', ROAD = 3.9;
/** Pedestrian from here on; before it cars drive in the middle. */
export const WALK = CROSS.akersgata + 8;
/** Pieces of the street between the streets that cross it, in metres along it. */
export const STRETCHES: readonly (readonly [from: number, to: number])[] = [[6, CROSS.university - 9], [CROSS.university + 9, CROSS.rosenkrantz - 7], [CROSS.rosenkrantz + 7, CROSS.akersgata - 6],
  [WALK, TRAMS[0] - CLEAR], [TRAMS[0] + CLEAR, TRAMS[1] - CLEAR], [TRAMS[1] + CLEAR, CROSS.dronningens - 5], [CROSS.dronningens + 5, CROSS.skipper - 4], [CROSS.skipper + 4, LENGTH - 8]];

/** The part of a convex shape on one side of a line, where a x + b z <= c. */
function cut(p: Spot[], a: number, b: number, c: number): Spot[] {
  const out: Spot[] = [];
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length], d = a * q[0] + b * q[1] - c, e = a * r[0] + b * r[1] - c;
    if (d <= 0) out.push(q);
    if (d * e < 0) { const t = d / (d - e); out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); }
  });
  return out;
}

/** Lies exactly on the ground: every patch is cut along the same triangles as the terrain (see ground.ts). `tile` is the size of the texture in metres. */
export function drape(terrain: Terrain, patches: Patch[], tile: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], css = new THREE.Color(), G = 10, h = (x: number, z: number): number => terrain.height(x, z) ?? 0;
  for (const { p, s0, dx, dz, css: tint, o } of patches) {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), [ox, oz] = o ?? p[0];
    css.set(tint);
    for (let i = Math.floor(Math.min(...xs) / G); i * G < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...zs) / G); j * G < Math.max(...zs); j++) {
      const x = i * G, z = j * G, a = h(x, z), b = h(x + G, z), c = h(x, z + G), d = h(x + G, z + G);
      const square = cut(cut(cut(cut(p, -1, 0, -x), 1, 0, x + G), 0, -1, -z), 0, 1, z + G);
      for (const upper of [true, false]) {
        const s = upper ? 1 : -1, q = square.length > 2 ? cut(square, s, s, s * (x + z + G)) : [], k = pos.length / 3;
        if (q.length < 3) continue;
        for (const [px, pz] of q) {
          const u = (px - x) / G, v = (pz - z) / G;
          pos.push(px, upper ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v), pz); col.push(css.r, css.g, css.b);
          uv.push((s0 + (px - ox) * dx + (pz - oz) * dz) / tile, ((px - ox) * dz - (pz - oz) * dx) / tile);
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

/** Patches with the ways down to the metro left out of them (undergrounds/plans.ts). */
function spare(patches: Patch[]): Patch[] {
  for (const pit of PITS) patches = patches.flatMap((a) => {
    const turn = pit.reduce((n, [x, z], i) => { const [u, v] = pit[(i + 1) % pit.length]; return n + x * v - u * z; }, 0) < 0 ? -1 : 1, out: Patch[] = []; let rest = a.p;
    pit.forEach(([x, z], i) => { const [u, v] = pit[(i + 1) % pit.length], nx = (v - z) * turn, nz = (x - u) * turn, c = nx * x + nz * z, beyond = cut(rest, -nx, -nz, -c); if (beyond.length > 2) out.push({ ...a, p: beyond, o: a.o ?? a.p[0] }); rest = cut(rest, nx, nz, c); });
    return rest.length > 2 ? out : [a];
  });
  return patches;
}

/** A strip along the street, from s0 to s1 and between two distances from its middle. It bends with the street. */
function strip(s0: number, s1: number, d0: number, d1: number, css: string): Patch[] {
  const stops = [s0], out: Patch[] = []; let s = 0;
  for (let i = 1; i < LINE.length; i++) { s += Math.hypot(LINE[i][0] - LINE[i - 1][0], LINE[i][1] - LINE[i - 1][1]); if (s > s0 + 0.5 && s < s1 - 0.5) stops.push(s); }
  stops.push(s1);
  // Where the street bends, the pieces on both sides end on the line halfway between them.
  const at = (i: number, d: number): Spot => {
    const a = along(stops[i] - (i ? 0.001 : -0.001)), b = along(stops[i] + (i < stops.length - 1 ? 0.001 : -0.001)), k = d / (1 + a.dx * b.dx + a.dz * b.dz);
    return [a.x - (a.dz + b.dz) * k, a.z + (a.dx + b.dx) * k];
  };
  for (let i = 1; i < stops.length; i++) { const { dx, dz } = along((stops[i - 1] + stops[i]) / 2); out.push({ p: [at(i - 1, d0), at(i, d0), at(i, d1), at(i - 1, d1)], s0: stops[i - 1], dx, dz, css }); }
  return out;
}
const patch = (css: string, ...p: Spot[]): Patch => { const l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]); return { p, s0: 0, dx: (p[1][0] - p[0][0]) / l, dz: (p[1][1] - p[0][1]) / l, css }; };

/** `street` is the pedestrian part, kept free of snow; `park` the pavements and squares before it; `road` the setts between them. */
export function paving(terrain: Terrain): Record<'street' | 'park' | 'road', THREE.BufferGeometry> {
  const street: Patch[] = [], park: Patch[] = [], road: Patch[] = [];
  for (const [a, b] of STRETCHES) {
    if (a >= WALK) {
      // Dark bands run along the rows of lamps and benches. Nothing overlaps: two layers on the same ground would flicker.
      const cuts = [a > 900 ? -9.5 : -10.5, -4.2, -3.75, 2.6, 3.05, a > 700 ? 7 : 5.8];
      for (let i = 1; i < cuts.length; i++) street.push(...strip(a, b, cuts[i - 1], cuts[i], i % 2 ? PALE : '#8f8c88'));
      continue;
    }
    road.push(...strip(a, b, -ROAD, ROAD, PALE));
    for (const s of [-1, 1]) { park.push(...strip(a, b, s < 0 ? -10.4 : ROAD + 0.35, s < 0 ? -ROAD - 0.35 : 8.6, PALE)); road.push(...strip(a, b, s < 0 ? -ROAD - 0.35 : ROAD, s < 0 ? -ROAD : ROAD + 0.35, KERB)); }
  }
  // Egertorget opens to the south, with the stairs to the underground.
  street.push(patch('#e6e3dd', ...cut([[746, 606], [802, 637], [787, 666], [740, 642]], 0.49, -0.872, 0.49 * 745.7 - 0.872 * 604.1 - 5.8)));
  // Round the basins of Spikersuppa, and the walk from there to Stortinget.
  park.push(patch('#dedad2', [484.5, 490.5], [557, 532], [547, 549.5], [474.5, 508]), patch('#d8d3ca', [558.5, 535], [604, 561], [600, 568], [554.5, 542]));
  for (const [x, z, r] of [[313.7, 402.6, 9], [426, 454.4, 7.5], [614.2, 575.8, 8.5]]) park.push(patch('#cfc8bb', ...Array.from({ length: 10 }, (_, i): Spot => [x + Math.cos(i * 0.6283) * r, z + Math.sin(i * 0.6283) * r])));
  return { street: drape(terrain, spare(street), 6), park: drape(terrain, park, 6), road: drape(terrain, road, 4) };
}
