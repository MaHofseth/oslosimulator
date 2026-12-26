import type { ChunkData, NetworkData } from '../map';
import { carve } from './areas/akershus/ground';
import { shelve } from './areas/forskningsparken/plan';
import { bowlOut } from './areas/lmwest/land';
import { level } from './areas/oslos/plan';
import { settle } from './areas/vestbanen/plan';

/** One cell of the world grid. Cells the map does not cover are filled in from their neighbours' edges. */
export interface Cell { key: string; i: number; j: number; n: number; h: Float32Array; data?: ChunkData; /** What failed to load of the chunks it was filled in from. */ lacks?: string[] }

const REACH = 1300; // how far known heights influence the filled-in land, metres
/** Milliseconds for which a chunk that failed to load is not asked for again. Many ask for what they lack in every picture. */
export const PAUSE = 20000;

/** Loads chunk files and answers height questions across chunk borders. */
export class Terrain {
  readonly size: number;
  private readonly known: Set<string>;
  private readonly files = new Map<string, Promise<Cell>>();
  readonly cells = new Map<string, Cell>();
  /** Until when those that failed to load are left alone. */
  private readonly failed = new Map<string, number>();

  /** `dress` may add to what the map says of a chunk as it is loaded. */
  constructor(net: NetworkData, private readonly base: string, private readonly dress?: (key: string, data: ChunkData) => void) {
    this.size = net.chunkSize;
    this.known = new Set(net.chunks);
  }

  /** A cell, from the map or filled in. After a failure it is refused at once for PAUSE ms, so whoever needs it may simply ask again. */
  load(key: string): Promise<Cell> {
    let p = this.files.get(key);
    const cell = this.cells.get(key);
    if (cell?.lacks?.every((k) => !this.refused(k))) { cell.lacks = undefined; p = undefined; } // filled in without them: once more
    if (!p) {
      if (this.refused(key)) return Promise.reject(new Error(`chunk ${key}: failed a moment ago`));
      p = this.known.has(key) ? this.fetch(key) : this.fill(key);
      this.files.set(key, p);
      p.then((c) => { if (this.files.get(key) === p) this.cells.set(key, c); this.failed.delete(key); }, () => {
        if (this.files.get(key) === p) this.files.delete(key);
        this.failed.set(key, performance.now() + PAUSE);
      });
    }
    return p;
  }

  private refused(key: string): boolean { return performance.now() < (this.failed.get(key) ?? 0); }

  /** Loads a cell and the mapped ones touching it, so heights and slopes are right up to its border. Those that fail are left out: see lacks(). */
  async around(key: string): Promise<Cell> {
    const [i, j] = key.split('_').map(Number), need: Promise<Cell>[] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const k = `${i + a}_${j + b}`;
      if ((a || b) && this.known.has(k)) need.push(this.load(k));
    }
    await Promise.allSettled(need);
    return this.load(key);
  }

  /** Which mapped chunks are missing round a cell, or among those it was filled in from. */
  lacks(key: string): string[] {
    const [i, j] = key.split('_').map(Number), out = new Set(this.cells.get(key)?.lacks);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = `${i + a}_${j + b}`; if ((a || b) && this.known.has(k) && !this.cells.has(k)) out.add(k); }
    return [...out];
  }

  forget(x: number, z: number, beyond: number): void {
    for (const key of this.files.keys()) {
      const [i, j] = key.split('_').map(Number);
      if (Math.hypot((i + 0.5) * this.size - x, (j + 0.5) * this.size - z) > beyond) { this.files.delete(key); this.cells.delete(key); }
    }
  }

  height(x: number, z: number): number | undefined {
    const i = Math.floor(x / this.size), j = Math.floor(z / this.size);
    const c = this.cells.get(`${i}_${j}`);
    return c && bilinear(c.h, c.n, this.size, x - i * this.size, z - j * this.size);
  }

  /** The same on the two triangles that are drawn in each square of the grid (see patch() in ground.ts), a little off from the above where the land bends. */
  drawn(x: number, z: number): number | undefined {
    const i = Math.floor(x / this.size), j = Math.floor(z / this.size), c = this.cells.get(`${i}_${j}`);
    return c && faceted(c.h, c.n, this.size, x - i * this.size, z - j * this.size);
  }

  private async fetch(key: string): Promise<Cell> {
    const res = await fetch(`${this.base}map/chunks/${key}.json`);
    if (!res.ok) throw new Error(`chunk ${key}: HTTP ${res.status}`);
    const data: ChunkData = await res.json(), [i, j] = key.split('_').map(Number);
    this.dress?.(key, data);
    const h = Float32Array.from(data.terrain.h, (v) => v / 100);
    settle(h, data.terrain.n, i * this.size, j * this.size, this.size);
    shelve(h, data.terrain.n, i * this.size, j * this.size, this.size); // the underground past Forskningsparken
    level(h, data.terrain.n, i * this.size, j * this.size, this.size); // the railway yard of Oslo S
    bowlOut(h, data.terrain.n, i * this.size, j * this.size, this.size); // the slope of Holmenkollbakken and its stands
    carve(i, j, data.terrain.n, this.size, h, true); // the rock of Akershus is steeper than the map knows
    return { key, i, j, n: data.terrain.n, h, data };
  }

  private async fill(key: string): Promise<Cell> {
    const [i, j] = key.split('_').map(Number), { size } = this, near: Promise<Cell>[] = [], asked: string[] = [];
    const r = Math.ceil(REACH / size);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const k = `${i + a}_${j + b}`;
      if (this.known.has(k) && gap(i, j, i + a, j + b) * size < REACH) { asked.push(k); near.push(this.load(k)); }
    }
    const got = await Promise.allSettled(near), cells = got.flatMap((c) => (c.status === 'fulfilled' ? [c.value] : [])), lacks = asked.filter((_, k) => got[k].status === 'rejected');
    const n = cells[0]?.n ?? 50, h = new Float32Array((n + 1) ** 2);
    for (let b = 0, k = 0; b <= n; b++) for (let a = 0; a <= n; a++, k++) {
      const x = (i + a / n) * size, z = (j + b / n) * size;
      let sum = 0, weight = 0;
      for (const c of cells) {
        const cx = Math.max(0, Math.min(size, x - c.i * size)), cz = Math.max(0, Math.min(size, z - c.j * size));
        const d = Math.hypot(x - c.i * size - cx, z - c.j * size - cz);
        if (d >= REACH) continue;
        const w = (1 / (d + 0.01) - 1 / REACH) ** 2;
        sum += w * bilinear(c.h, c.n, size, cx, cz); weight += w;
      }
      h[k] = weight ? sum / weight : 0;
    }
    carve(i, j, n, size, h, false);
    return { key, i, j, n, h, ...(lacks.length && { lacks }) };
  }
}

const gap = (i: number, j: number, a: number, b: number) => Math.hypot(Math.max(0, Math.abs(i - a) - 1), Math.max(0, Math.abs(j - b) - 1));

/** The same as `bilinear` on the two flat triangles that each square is drawn with. */
export function faceted(h: Float32Array, n: number, size: number, x: number, z: number): number {
  const fx = Math.max(0, Math.min(n - 1e-6, (x / size) * n)), fz = Math.max(0, Math.min(n - 1e-6, (z / size) * n)), a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, k = b * (n + 1) + a;
  return u + v < 1 ? h[k] + (h[k + 1] - h[k]) * u + (h[k + n + 1] - h[k]) * v : h[k + n + 2] + (h[k + n + 1] - h[k + n + 2]) * (1 - u) + (h[k + 1] - h[k + n + 2]) * (1 - v);
}
/** Height at (x, z) metres from the corner of a square grid of (n + 1)^2 samples. */
export function bilinear(h: Float32Array, n: number, size: number, x: number, z: number): number {
  const fx = Math.max(0, Math.min(n - 1e-6, (x / size) * n)), fz = Math.max(0, Math.min(n - 1e-6, (z / size) * n));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * (n + 1) + i;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n + 1] * (1 - u) + h[k + n + 2] * u) * v;
}
