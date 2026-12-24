import * as THREE from 'three';
import { around } from '../../../lean';
import { geometry } from '../../decks/model';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { dice, type Spot } from '../gronland/kit';
import { Lines, inPoly, type Ground } from '../sthanshaugen/kit';
import { lathe } from '../youngstorget/kit';
import { from, OUTLINE, PARTS, PLANS, U, V, type Lay } from './plan';
import { snowy } from './look';

/** The shapes of gravestones, of each only one model: how tall, wide and deep it is comes with every stone. */
export const KINDS = ['slab', 'round', 'wide', 'cross', 'rough', 'plate', 'pillar'] as const;
export type Kind = (typeof KINDS)[number];
/** Numbers for each stone: x, y, z, the way it faces (an angle), width, height, depth, its kind and a number of chance. */
export const WIDE = 9;

/** Metres between rows and between stones in a row, how much of the places is taken, how far stones stray, and how large they are. */
const SPACING: Record<Exclude<Lay, 'none'> | 'plain', { row: number; step: number; full: number; stray: number; size: number }> = {
  plain: { row: 3.1, step: 2.15, full: 0.74, stray: 0.22, size: 1 }, across: { row: 3, step: 2.1, full: 0.76, stray: 0.2, size: 1 }, urn: { row: 2.3, step: 1.35, full: 0.7, stray: 0.1, size: 0.72 }, loose: { row: 5.2, step: 3.4, full: 0.5, stray: 1, size: 1.05 },
};
/** Stones stand this far at least from the edge of a path, from the wall of a house, the trunk of a tree, a hedge and the fence. */
export const CLEAR = { path: 0.9, house: 1.6, tree: 1.1, hedge: 1.3, fence: 2.2 } as const;

export const layAt = (x: number, z: number): Lay | 'plain' => PARTS.find((q) => inPoly(x, z, q.p))?.lay ?? 'plain';

/** Every gravestone of the cemetery, in rows that keep off its paths, houses, trees and hedges: the same ones each time. */
export function* rows(ways: Lines, hedges: Lines, trees: readonly Spot[], g: Ground): Generator<void, Float32Array> {
  const out: number[] = [], C = 4, by = new Map<number, Spot[]>(), key = (x: number, z: number): number => Math.floor(x / C) * 4001 + Math.floor(z / C);
  for (const t of trees) { const k = key(...t), l = by.get(k); if (l) l.push(t); else by.set(k, [t]); }
  const shaded = (x: number, z: number): boolean => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of by.get(key(x + i * C, z + j * C)) ?? []) if ((a - x) ** 2 + (b - z) ** 2 < CLEAR.tree ** 2) return true; return false; };
  const walls = new Lines(), fence = new Lines(), plans = PLANS.map((h) => h.p.map(([u, v]) => from(h.at, u, v))); fence.add([...OUTLINE, OUTLINE[0]], 0); for (const p of plans) walls.add([...p, p[0]], 0); yield;
  for (const lay of ['plain', 'urn', 'across', 'loose'] as const) {
    const { row, step, full, stray, size } = SPACING[lay], [A, B] = lay === 'across' ? [U, V] : [V, U]; // along a row, and from one to the next
    const list = lay === 'plain' ? [OUTLINE] : PARTS.filter((q) => q.lay === lay).map((q) => q.p);
    for (const p of list) {
      const a = p.map(([x, z]) => x * A[0] + z * A[1]), b = p.map(([x, z]) => x * B[0] + z * B[1]), a0 = Math.min(...a), a1 = Math.max(...a), b1 = Math.max(...b);
      let n = 0;
      for (let i = Math.floor(Math.min(...b) / row); i * row < b1; i++) {
        if (++n % 3 === 0) yield;
        for (let t = a0 + dice(i, 3) * step; t < a1; t += step) {
          const k = Math.round(t * 10), r = dice(k, i * 7 + 1), s = dice(i * 3 + 11, k); if (r > full) continue;
          const d = i * row + (s - 0.5) * 2 * stray, e = t + (dice(k, i) - 0.5) * 2 * stray, x = A[0] * e + B[0] * d, z = A[1] * e + B[1] * d;
          // Whole patches are bare, as graves are given up after some twenty years.
          if (!inPoly(x, z, OUTLINE) || layAt(x, z) !== lay || (lay !== 'loose' && dice(Math.floor(x / 9), Math.floor(z / 9)) < 0.13)) continue;
          if (ways.edge(x, z, 3) < CLEAR.path || hedges.edge(x, z, 3) < CLEAR.hedge || walls.edge(x, z, 3) < CLEAR.house || fence.edge(x, z, 4) < CLEAR.fence || shaded(x, z) || plans.some((q) => Math.hypot(q[0][0] - x, q[0][1] - z) < 60 && inPoly(x, z, q))) continue;
          const q = dice(k + 5, i + 9), kind = lay === 'urn' ? (q < 0.4 ? 0 : q < 0.7 ? 1 : q < 0.86 ? 5 : 4) : q < 0.38 ? 0 : q < 0.6 ? 1 : q < 0.76 ? 2 : q < 0.8 ? 3 : q < 0.93 ? 4 : q < 0.965 ? 5 : 6;
          const face = Math.atan2(B[0], B[1]) + (dice(k, 5) - 0.5) * 0.12, m = size * (0.85 + dice(k + 2, i) * 0.35);
          const [w, h, deep] = [[0.62, 0.82, 0.15], [0.6, 0.95, 0.15], [1.25, 0.82, 0.18], [0.55, 1.15, 0.14], [0.85, 0.85, 0.42], [0.55, 0.18, 0.42], [0.42, 1.7, 0.42]][kind];
          out.push(x, g(x, z), z, face, w * m * (0.9 + s * 0.25), h * m * (0.8 + r * 0.5), deep, kind, dice(k + 1, i + 1));
        }
      }
    }
  }
  return Float32Array.from(out);
}

/** Granite in the colours it has here: greys, some of it polished black, some reddish, and older stones that are almost white. */
const TONES: readonly RGB[] = ['#8f8d89', '#767471', '#a7a49d', '#4b4b4e', '#85695f', '#98958e', '#55575a', '#424346', '#b8b4aa', '#6d6a66'].map((c) => rgb(c));
const FLOWERS: readonly RGB[] = ['#b3262f', '#c93a4e', '#d7698a', '#e6e0d6', '#a92b3a', '#d8a23a'].map((c) => rgb(c));

/** One model of each kind, one metre in every direction, its face towards +z and its foot a little under the ground. */
function model(kind: Kind): THREE.BufferGeometry {
  const m = new Mesher(0, 0), W: RGB = [255, 255, 255], D: RGB = [205, 205, 205], box = (w: number, y0: number, y1: number, d: number, c = W, x = 0, z = 0): void => m.box(x, y0, z, 1, 0, d, y1 - y0, w, c);
  if (kind === 'slab') { box(1, -0.3, 0.93, 1); m.quad([-0.5, 0.93, 0.5], [0.5, 0.93, 0.5], [0.42, 1, 0], [-0.42, 1, 0], W); m.quad([0.5, 0.93, -0.5], [-0.5, 0.93, -0.5], [-0.42, 1, 0], [0.42, 1, 0], W); box(0.72, 0.42, 0.8, 1.03, D); }
  else if (kind === 'round') {
    const n = 7, p = (k: number, z: number): Vec => { const a = Math.PI * (k / n); return [Math.cos(a) * 0.5, 0.72 + Math.sin(a) * 0.28, z]; };
    box(1, -0.3, 0.72, 1);
    for (let k = 0; k < n; k++) { m.quad([0, 0.72, 0.5], p(k, 0.5), p(k + 1, 0.5), [0, 0.72, 0.5], W); m.quad([0, 0.72, -0.5], p(k + 1, -0.5), p(k, -0.5), [0, 0.72, -0.5], W); m.quad(p(k, 0.5), p(k, -0.5), p(k + 1, -0.5), p(k + 1, 0.5), W); }
    box(0.7, 0.3, 0.68, 1.04, D);
  } else if (kind === 'wide') { box(1.12, -0.3, 0.16, 1.7, D); box(0.98, 0.16, 0.9, 1); box(1.02, 0.9, 1, 1.25, D); for (const s of [-1, 1]) box(0.12, 0.16, 0.9, 1.3, D, s * 0.46); }
  else if (kind === 'cross') { box(0.7, -0.3, 0.12, 2.2, D); box(0.24, 0.12, 1, 1); box(1, 0.6, 0.77, 1); }
  else if (kind === 'plate') m.quad([-0.5, 0.35, 0.5], [0.5, 0.35, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5], W), m.box(0, -1, 0, 1, 0, 1, 1.34, 1, D);
  else if (kind === 'pillar') { box(1.3, -0.1, 0.14, 1.3, D); lathe(m, 0, 0, [[0.6, 0.14], [0.42, 0.88], [0, 1]], W, 4, Math.PI / 4); }
  else { // a stone as it came out of the field, its face split flat
    const n = 9, at = (k: number, y: number): Vec => { const a = (k / n) * Math.PI * 2, r = 0.5 * (0.84 + dice(k % n, 4) * 0.22) * (y < 0.5 ? 1 : y < 0.9 ? 0.86 : 0.42); return [Math.cos(a) * r, y - (y > 0.5 ? dice(k % n, 8) * 0.14 : 0), Math.max(-1, Math.min(0.62, Math.sin(a) * 1.4)) * r]; };
    for (const [y0, y1] of [[-0.3, 0.45], [0.45, 0.82], [0.82, 1]]) for (let k = 0; k < n; k++) m.quad(at(k + 1, y0), at(k, y0), at(k, y1), at(k + 1, y1), dice(k, y0) > 0.5 ? W : D);
    for (let k = 0; k < n; k++) m.quad(at(k + 1, 1), at(k, 1), [0, 0.98, 0], at(k + 1, 1), W);
  }
  return geometry(m.part()!);
}

/** Far off a stone is a box without a bottom; a bed of flowers is a low mound, and a lantern a small glass on its foot. */
function plain(): THREE.BufferGeometry { const m = new Mesher(0, 0); const W: RGB = [248, 248, 248]; m.quad([-0.5, -0.2, 0.5], [0.5, -0.2, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5], W); m.quad([0.5, -0.2, -0.5], [-0.5, -0.2, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5], W); m.quad([-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5], W); return geometry(m.part()!); }
function mound(): THREE.BufferGeometry {
  const m = new Mesher(0, 0); lathe(m, 0, 0, [[0.5, -0.05], [0.47, 0.05], [0, 0.07]], [70, 60, 48], 6);
  for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 0.12 + 0.045 * k, y = 0.05 + dice(k, 1) * 0.07, green = k % 3 === 1; lathe(m, Math.cos(a) * r, Math.sin(a) * r, [[0.13, y], [0, y + 0.14]], green ? [60, 120, 52] : [255, 255, 255], 4, a); }
  return geometry(m.part()!);
}
function lantern(): THREE.BufferGeometry { const m = new Mesher(0, 0); lathe(m, 0, 0, [[0.07, 0], [0.07, 0.17], [0.045, 0.21], [0, 0.23]], [255, 255, 255], 6); return geometry(m.part()!); }

const CELL = 32, NEAR = 48, FAR = 135, STEP = 8, FLOWER = 34, BEDS = 300, dummy = new THREE.Object3D();
interface Patch { x: number; z: number; /** Where its stones begin in the arrays, sorted by kind: one more than there are kinds. */ at: number[] }

/**
 * Draws the stones: those near the camera by their kind and with flowers, and the others up to FAR as plain boxes. Which are which is worked
 * out again when the camera has moved some metres, by copying whole patches of ready matrices.
 */
export class Stones {
  readonly group = new THREE.Group();
  readonly count: number;
  private readonly patches: Patch[] = [];
  private readonly full: Float32Array;
  private readonly tint: Float32Array;
  private kinds: THREE.InstancedMesh[] = [];
  private far!: THREE.InstancedMesh;
  /** The same boxes stand in for the near stones where shadows are drawn: seven shapes in one, and nobody can tell. */
  private shade!: THREE.InstancedMesh;
  private beds!: THREE.InstancedMesh;
  private lights!: THREE.InstancedMesh;
  readonly candle = new THREE.MeshStandardMaterial({ color: '#d8574a', emissive: '#ff9a48', emissiveIntensity: 0, roughness: 0.4 });
  private last = [NaN, NaN];
  private flowers = true;

  constructor(readonly list: Float32Array) {
    this.count = list.length / WIDE; this.full = new Float32Array(this.count * 16); this.tint = new Float32Array(this.count * 3);
  }
  /** Sorts the stones into patches and makes the meshes, a little at a time. */
  *make(): Generator<void> {
    const { list } = this, n = this.count, cells = new Map<string, number[]>();
    for (let i = 0; i < n; i++) { const k = `${Math.floor(list[i * WIDE] / CELL)}_${Math.floor(list[i * WIDE + 2] / CELL)}`, l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]); }
    yield;
    const order = new Float32Array(list.length); let to = 0;
    for (const [k, l] of cells) {
      const [i, j] = k.split('_').map(Number), at: number[] = [];
      l.sort((a, b) => list[a * WIDE + 7] - list[b * WIDE + 7]);
      for (let kind = 0, q = 0; kind <= KINDS.length; kind++) { at.push(to + q); while (q < l.length && list[l[q] * WIDE + 7] === kind) q++; }
      for (const s of l) {
        order.set(list.subarray(s * WIDE, (s + 1) * WIDE), to * WIDE);
        const [x, y, z, face, w, h, d, , r] = list.subarray(s * WIDE, (s + 1) * WIDE);
        dummy.position.set(x, y, z); dummy.rotation.set((r - 0.5) * 0.05, face, (r * 7 % 1 - 0.5) * 0.05); dummy.scale.set(w, h, d); dummy.updateMatrix(); dummy.matrix.toArray(this.full, to * 16);
        const c = TONES[Math.floor(r * 991) % TONES.length], m = 0.85 + ((r * 37) % 1) * 0.3; for (let v = 0; v < 3; v++) this.tint[to * 3 + v] = (c[v] / 255) * m;
        to++;
      }
      this.patches.push({ x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, at }); if (this.patches.length % 12 === 0) yield;
    }
    list.set(order); yield;
    const most = (f: (p: Patch) => number, r: number): number => Math.max(1, ...this.patches.map((c) => this.patches.reduce((s, p) => s + (Math.hypot(p.x - c.x, p.z - c.z) < r + CELL * 1.5 ? f(p) : 0), 0)));
    const mat = snowy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })), make = (g: THREE.BufferGeometry, m: THREE.Material, size: number, tinted: boolean, shadow: boolean): THREE.InstancedMesh => {
      const o = around(new THREE.InstancedMesh(g, m, size), 3); o.frustumCulled = false; o.count = 0; o.castShadow = shadow; o.receiveShadow = true; o.matrixAutoUpdate = false;
      if (tinted) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3);
      this.group.add(o); return o;
    };
    for (const [i, k] of KINDS.entries()) { this.kinds.push(make(model(k), mat, most((p) => p.at[i + 1] - p.at[i], NEAR), true, false)); yield; }
    this.far = make(plain(), mat, n, true, false);
    this.shade = make(this.far.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), most((p) => p.at[KINDS.length] - p.at[0], NEAR), false, true); yield;
    this.beds = make(mound(), snowy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), BEDS, true, false);
    this.lights = make(lantern(), this.candle, 160, false, false);
  }

  /** In snow there are no flowers, but more lanterns. */
  snow(on: boolean): void { this.flowers = !on; this.last[0] = NaN; }

  update(x: number, z: number): void {
    if (Math.hypot(x - this.last[0], z - this.last[1]) < STEP) return;
    this.last = [x, z];
    const { full, tint, list } = this, n = KINDS.map(() => 0); let f = 0, b = 0, c = 0, h = 0;
    const put = (m: THREE.InstancedMesh, k: number, i: number, j: number): void => { m.instanceMatrix.array.set(full.subarray(i * 16, j * 16), k * 16); m.instanceColor!.array.set(tint.subarray(i * 3, j * 3), k * 3); };
    for (const p of this.patches) {
      const d = Math.hypot(p.x - x, p.z - z), first = p.at[0], end = p.at[KINDS.length];
      if (d > FAR) continue;
      if (d > NEAR) { put(this.far, f, first, end); f += end - first; continue; }
      this.shade.instanceMatrix.array.set(full.subarray(first * 16, end * 16), h * 16); h += end - first;
      for (let k = 0; k < KINDS.length; k++) if (p.at[k + 1] > p.at[k]) { put(this.kinds[k], n[k], p.at[k], p.at[k + 1]); n[k] += p.at[k + 1] - p.at[k]; }
      if (d > FLOWER) continue;
      for (let i = first; i < end; i++) {
        const o = i * WIDE, r = list[o + 8], away = list[o + 6] / 2 + 0.34, fx = Math.sin(list[o + 3]), fz = Math.cos(list[o + 3]);
        if (this.flowers && (r * 13) % 1 < 0.55 && b < BEDS) {
          dummy.position.set(list[o] + fx * away, list[o + 1], list[o + 2] + fz * away); dummy.rotation.set(0, list[o + 3], 0); dummy.scale.set(Math.min(0.95, list[o + 4]) * 1.05, 0.9 + (r * 3) % 0.3, 0.62); dummy.updateMatrix(); dummy.matrix.toArray(this.beds.instanceMatrix.array, b * 16);
          const q = FLOWERS[Math.floor(r * 577) % FLOWERS.length]; for (let v = 0; v < 3; v++) this.beds.instanceColor!.array[b * 3 + v] = q[v] / 255; b++;
        }
        if ((r * 29) % 1 < (this.flowers ? 0.06 : 0.22) && c < 160) { dummy.position.set(list[o] + fx * (away + 0.1) + fz * 0.3, list[o + 1], list[o + 2] + fz * (away + 0.1) - fx * 0.3); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); dummy.matrix.toArray(this.lights.instanceMatrix.array, c++ * 16); }
      }
    }
    const show = (m: THREE.InstancedMesh, count: number): void => { m.count = count; m.visible = count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
    this.kinds.forEach((m, k) => show(m, n[k])); show(this.far, f); show(this.shade, h); show(this.beds, b); show(this.lights, c);
  }

  /** The stones as low walls for the walker and for vehicles, patch by patch. */
  *walls(): Generator<{ x: number; z: number; pos: Float32Array }> {
    for (const p of this.patches) {
      const pos: number[] = [];
      for (let i = p.at[0]; i < p.at[KINDS.length]; i++) {
        const o = i * WIDE, [x, y, z, face, w, h, , kind] = this.list.subarray(o, o + WIDE); if (kind === 5) continue; // one steps over a plate
        const dx = (Math.cos(face) * w) / 2, dz = (-Math.sin(face) * w) / 2; pos.push(x - dx, y, z - dz, x + dx, y, z + dz, x + dx, y + h, z + dz, x - dx, y, z - dz, x + dx, y + h, z + dz, x - dx, y + h, z - dz);
      }
      yield { x: p.x, z: p.z, pos: Float32Array.from(pos) };
    }
  }
}
