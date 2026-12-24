import * as THREE from 'three';

/** Metres to a cell, and how far round a place houses still take sky from it, in cells. */
export const CELL = 2;
const FAR = 14, STEPS = [1, 2, 3, 5, 8, 13], WAYS: [number, number][] = Array.from({ length: 8 }, (_, k) => [Math.cos((k + 0.5) * Math.PI / 4), Math.sin((k + 0.5) * Math.PI / 4)]);
/** What a chunk of the town says for each of its cells: how much of the sky is hidden from the street there (0 to 255), and how high whatever hides it stands over the street, in half metres. */
export interface Nooks { n: number; hidden: Uint8Array; high: Uint8Array; /** How bright the lamps are of what lies under the land there: 0 where nothing does. */ under?: Uint8Array }
/** A round piece of a tunnel or a hall underground, and how bright its lamps are, 0 to 1. */
export interface Dug { x: number; z: number; r: number; lamps: number }
/** Tunnels, and halls with many more lamps. */
export const TUNNEL = 0.5, HALL = 1;
/** A house by its outline, its courtyards and its height. */
export interface Block { p: readonly number[]; o?: readonly (readonly number[])[]; h: number }

/**
 * How much of the sky houses and trees take from each place of a chunk, worked out once by the worker: from eight sides, how steeply the
 * highest thing within 26 m stands up. The shaders make streets, courtyards and the feet of walls darker by it (`airHide` in chunks.ts).
 */
export function nooks(blocks: Iterable<Block>, trees: readonly { x: number; z: number; r: number }[], x0: number, z0: number, size: number, dug: readonly Dug[] = []): Nooks {
  const n = Math.round(size / CELL), w = n + FAR * 2, up = new Float32Array(w * w), ax = x0 - FAR * CELL, az = z0 - FAR * CELL;
  for (const b of blocks) raise(up, w, b, ax, az);
  const hidden = new Uint8Array(n * n), high = new Uint8Array(n * n), inner: number[] = [];
  const reach = WAYS.flatMap(([c, s]) => STEPS.map((d) => { const i = Math.round(c * d), j = Math.round(s * d); return [j * w + i, (i * i + j * j) * CELL * CELL] as const; }));
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const at = (j + FAR) * w + i + FAR; if (up[at] > 0) { inner.push(k); continue; }
    let sum = 0, tall = 0;
    for (let q = 0; q < reach.length; q += STEPS.length) {
      let most = 0, by = 0; for (let e = q; e < q + STEPS.length; e++) { const h = up[at + reach[e][0]]; if (h > 0) { const v = (h * h) / (h * h + reach[e][1]); if (v > most) { most = v; by = h; } } }
      sum += most; tall += most * by;
    }
    hidden[k] = (sum / WAYS.length) * 255; high[k] = sum ? Math.min(255, (tall / sum) * 2) : 0;
  }
  // Inside houses nobody looks, but the picture is read between two cells: they get what lies beside them, and their own height.
  const beside = new Map<number, number>();
  for (let turn = 0; turn < 2; turn++) {
    for (const k of inner) {
      if (beside.has(k)) continue; let sum = 0, many = 0; const i = k % n, j = (k / n) | 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, q = v * n + u; if (u < 0 || v < 0 || u >= n || v >= n || (up[(v + FAR) * w + u + FAR] > 0 && !(turn && hidden[q]))) continue; sum += hidden[q]; many++; }
      if (many) beside.set(k, sum / many);
    }
    for (const [k, v] of beside) hidden[k] = v;
  }
  for (const k of inner) { if (!beside.has(k)) hidden[k] = 128; high[k] = Math.min(255, up[(((k / n) | 0) + FAR) * w + (k % n) + FAR] * 2); }
  for (const t of trees) {
    const i0 = Math.max(0, Math.floor((t.x - t.r - x0) / CELL)), i1 = Math.min(n - 1, Math.floor((t.x + t.r - x0) / CELL)), j0 = Math.max(0, Math.floor((t.z - t.r - z0) / CELL)), j1 = Math.min(n - 1, Math.floor((t.z + t.r - z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const away = Math.hypot(x0 + (i + 0.5) * CELL - t.x, z0 + (j + 0.5) * CELL - t.z) / t.r; if (away >= 1) continue;
      const k = j * n + i, by = 0.5 * (1 - away * away); hidden[k] = 255 - (255 - hidden[k]) * (1 - by); high[k] = Math.max(high[k], 7);
    }
  }
  let under: Uint8Array | undefined;
  for (const d of dug) {
    const i0 = Math.max(0, Math.ceil((d.x - d.r - x0) / CELL - 0.5)), i1 = Math.min(n - 1, Math.floor((d.x + d.r - x0) / CELL - 0.5)), j0 = Math.max(0, Math.ceil((d.z - d.r - z0) / CELL - 0.5)), j1 = Math.min(n - 1, Math.floor((d.z + d.r - z0) / CELL - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(x0 + (i + 0.5) * CELL - d.x, z0 + (j + 0.5) * CELL - d.z) <= d.r) { under ??= new Uint8Array(n * n); under[j * n + i] = Math.max(under[j * n + i], d.lamps * 255); }
  }
  return { n, hidden, high, under };
}

/** Writes a house into the picture of heights: every cell whose middle is in it. */
function raise(up: Float32Array, w: number, b: Block, ax: number, az: number): void {
  const rings = [b.p, ...(b.o ?? [])]; let low = Infinity, top = -Infinity; for (let i = 1; i < b.p.length; i += 2) { low = Math.min(low, b.p[i]); top = Math.max(top, b.p[i]); }
  for (let j = Math.max(0, Math.ceil((low - az) / CELL - 0.5)); j < w && az + (j + 0.5) * CELL <= top; j++) {
    const z = az + (j + 0.5) * CELL, cuts: number[] = [];
    for (const r of rings) for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1] > z !== r[k + 1] > z) cuts.push(r[i] + ((z - r[i + 1]) / (r[k + 1] - r[i + 1])) * (r[k] - r[i]));
    cuts.sort((a, c) => a - c);
    for (let q = 0; q + 1 < cuts.length; q += 2) for (let i = Math.max(0, Math.ceil((cuts[q] - ax) / CELL - 0.5)); i < w && ax + (i + 0.5) * CELL <= cuts[q + 1]; i++) up[j * w + i] = Math.max(up[j * w + i], b.h);
  }
}

const SIZE = 256, ROWS = 32; // cells across, and how many rows are filled in for one picture
/** Metres across the picture that the shaders read. */
export const WIDE = SIZE * CELL;
/** The eye may go this far before the picture is made again round it. */
const STRAY = 40;
const SHARE = Uint16Array.from({ length: 256 }, (_, i) => THREE.DataUtils.toHalfFloat(i / 255)), HIGH = Uint16Array.from({ length: 256 }, (_, i) => THREE.DataUtils.toHalfFloat(i / 2));

/** The same round wherever the eye is, as one picture from above: how much is hidden, how high the ground is, how far up it reaches, and what lamps there are under it. */
export class NookMap {
  private readonly data = new Uint16Array(SIZE * SIZE * 4);
  /** The next one, filled in a little at a time. */
  private readonly next = new Uint16Array(SIZE * SIZE * 4);
  readonly texture = new THREE.DataTexture(this.data, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType);
  /** The middle of the picture. */
  readonly middle = { x: Infinity, z: Infinity };
  private readonly to = { x: 0, z: 0 };
  private readonly chunks = new Map<string, Nooks & { x: number; z: number; ground: (u: number, v: number) => number }>();
  private row = -1; private due = true;
  constructor() { const t = this.texture; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; t.clone = () => t; } // the same for every material

  /** A chunk whose corner is at (x, z). `ground` is the height of its land, metres from that corner. */
  set(key: string, x: number, z: number, of: Nooks, ground: (u: number, v: number) => number): void {
    this.chunks.set(key, { ...of, x, z, ground }); const { to } = this, half = WIDE / 2, l = of.n * CELL;
    if (x < to.x + half && x + l > to.x - half && z < to.z + half && z + l > to.z - half) this.due = true;
  }
  drop(key: string): void { this.chunks.delete(key); }

  /** Once a picture. Makes it anew, some rows at a time, when the eye has gone far enough or something new lies in it. */
  update(x: number, z: number, rows = ROWS): void {
    const { to, middle, next } = this;
    if (this.row < 0) {
      if (!this.due && Math.max(Math.abs(x - to.x), Math.abs(z - to.z)) < STRAY) return;
      this.due = false; this.row = 0; to.x = Math.round(x / CELL) * CELL; to.z = Math.round(z / CELL) * CELL; next.fill(0);
    }
    const x0 = to.x - WIDE / 2, z0 = to.z - WIDE / 2, end = Math.min(SIZE, this.row + rows);
    for (const c of this.chunks.values()) {
      const a = (c.x - x0) / CELL, b = (c.z - z0) / CELL;
      for (let j = Math.max(this.row, b); j < Math.min(end, b + c.n); j++) for (let i = Math.max(0, a); i < Math.min(SIZE, a + c.n); i++) {
        const k = (j - b) * c.n + i - a, q = (j * SIZE + i) * 4;
        next[q] = SHARE[c.hidden[k]]; next[q + 1] = THREE.DataUtils.toHalfFloat(c.ground((i - a + 0.5) * CELL, (j - b + 0.5) * CELL)); next[q + 2] = HIGH[c.high[k]]; if (c.under) next[q + 3] = SHARE[c.under[k]];
      }
    }
    if ((this.row = end) < SIZE) return;
    this.row = -1; this.data.set(next); middle.x = to.x; middle.z = to.z; this.texture.needsUpdate = true;
  }
}
/** The one for the town. */
export const nookMap = new NookMap();
