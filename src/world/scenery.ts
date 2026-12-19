import type { ChunkData, NetworkData } from '../map';
import { inside as fortress } from './areas/akershus/ground';
import { built } from './land';
import { inside, type Index2d } from './index2d';
import { bilinear, type Cell, type Terrain } from './terrain';

/** How far from the track the map has houses and trees: REACH in tools/world.mjs. Beyond it the view is made up. */
const REACH = 300;
const BIN = 50, RASTER = 25, FAR = REACH + 60;
const MAX_WOOD = 1200; // forest trees per chunk

const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
type Area = { p: number[]; o: number[][] };
const within = (list: Area[], x: number, z: number) => list.some((a) => inside(x, z, a.p) && !a.o.some((o) => inside(x, z, o)));

/**
 * Judges how built-up a place is from the mapped houses, and continues the town, gardens or woods beyond the mapped
 * strip so that the view does not end in bare ground. The houses it adds are not real, and none are near the track.
 */
export class Scenery {
  private readonly distance = new Map<number, number>();
  private readonly bins = new WeakMap<Cell, Float32Array>();

  constructor(net: NetworkData, private readonly terrain: Terrain) {
    const r = Math.ceil(FAR / RASTER);
    for (const e of net.edges) for (let i = 0; i < e.p.length; i += 20) {
      const ci = Math.floor(e.p[i] / RASTER), cj = Math.floor(e.p[i + 1] / RASTER);
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
        const d = Math.hypot((ci + a + 0.5) * RASTER - e.p[i], (cj + b + 0.5) * RASTER - e.p[i + 1]), k = (ci + a) * 100003 + cj + b;
        if (d < (this.distance.get(k) ?? FAR)) this.distance.set(k, d);
      }
    }
  }

  private toTrack(x: number, z: number): number { return this.distance.get(Math.floor(x / RASTER) * 100003 + Math.floor(z / RASTER)) ?? FAR; }

  /** Cubic metres of building per square metre, by 50 m squares; -1 where the map says nothing. */
  private mass(c: Cell): Float32Array {
    let out = this.bins.get(c);
    if (out) return out;
    const { size } = this.terrain, n = Math.round(size / BIN), x0 = c.i * size, z0 = c.j * size;
    this.bins.set(c, out = new Float32Array(n * n));
    for (let b = 0, k = 0; b < n; b++) for (let a = 0; a < n; a++, k++) if (!c.data || this.toTrack(x0 + (a + 0.5) * BIN, z0 + (b + 0.5) * BIN) > REACH - 20) out[k] = -1;
    for (const b of c.data?.buildings ?? []) {
      const k = Math.min(n - 1, Math.max(0, Math.floor((b.p[1] - z0) / BIN))) * n + Math.min(n - 1, Math.max(0, Math.floor((b.p[0] - x0) / BIN)));
      if (out[k] < 0) continue;
      let area = 0;
      for (let i = 0, j = b.p.length - 2; i < b.p.length; j = i, i += 2) area += b.p[j] * b.p[i + 1] - b.p[i] * b.p[j + 1];
      out[k] += (Math.abs(area / 2) * Math.min(b.h, 22)) / BIN / BIN;
    }
    return out;
  }

  /** Building mass around a cell's 50 m grid points, carried on outwards from the mapped strip. */
  density(c: Cell): Float32Array {
    const { size } = this.terrain, n = Math.round(size / BIN), out = new Float32Array((n + 1) ** 2), near: { x: number; z: number; m: number }[] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const o = this.terrain.cells.get(`${c.i + a}_${c.j + b}`);
      if (o) this.mass(o).forEach((m, k) => { if (m >= 0) near.push({ x: (a * n + (k % n) + 0.5) * BIN, z: (b * n + Math.floor(k / n) + 0.5) * BIN, m }); });
    }
    for (let b = 0, k = 0; b <= n; b++) for (let a = 0; a <= n; a++, k++) {
      let sum = 0, weight = 0;
      for (const q of near) {
        const w = 1 / ((q.x - a * BIN) ** 2 + (q.z - b * BIN) ** 2 + 3600) - 1 / (size * size + 3600);
        if (w > 0) { sum += w * q.m; weight += w; }
      }
      out[k] = weight ? sum / weight : 0.6;
    }
    return out;
  }

  /** The same anywhere in the cell and just beyond. */
  mass50(c: Cell): (x: number, z: number) => number {
    const d = this.density(c), n = Math.round(Math.sqrt(d.length)) - 1;
    return (x, z) => bilinear(d, n, this.terrain.size, x - c.i * this.terrain.size, z - c.j * this.terrain.size);
  }

  /** Whether a place is town enough for shops at street level. */
  town(c: Cell): (x: number, z: number) => boolean {
    const d = this.density(c), n = Math.round(Math.sqrt(d.length)) - 1, at = (v: number, i: number) => Math.max(0, Math.min(n, Math.round(v / BIN - i * n)));
    return (x, z) => d[at(z, c.j) * (n + 1) + at(x, c.i)] > 2.4;
  }

  /** Made-up houses beyond the mapped strip, garden trees, and the trees of mapped forests (`wood`). */
  extras(c: Cell, index: Index2d, height: (x: number, z: number) => number): { buildings: ChunkData['buildings']; trees: number[]; wood: number[] } {
    const { size } = this.terrain, n = Math.round(size / BIN), x0 = c.i * size, z0 = c.j * size, density = this.density(c), areas = c.data?.areas ?? [];
    const buildings: ChunkData['buildings'] = [], trees: number[] = [], of = (...t: string[]): Area[] => areas.filter((a) => t.includes(a.t));
    const at = (x: number, z: number) => density[Math.round((z - z0) / BIN) * (n + 1) + Math.round((x - x0) / BIN)];
    const water = [...(c.data?.sea ?? []).map((p) => ({ p, o: [] })), ...of('w')], open = of('s', 'p'), parks = of('g'), woods = of('f');

    const taken: [number, number, number][] = [], L = 36;
    for (let x = x0 + L / 2; x < x0 + size; x += L) for (let z = z0 + L / 2; z < z0 + size; z += L) {
      const r = hash(x, z), q = hash(z, x), px = x + (r - 0.5) * 12, pz = z + (q - 0.5) * 12, m = at(x, z);
      if (this.toTrack(px, pz) < REACH + 25 || height(px, pz) < 1.5 || r > m / 1.6 || fortress(px, pz) || built(px, pz)) continue;
      const block = m > 2.6, w = block ? 13 + r * 3 : 4.5 + r * 2, d = block ? 8 + q * 3 : 4 + q, turn = (block ? 0 : Math.floor(q * 4) * 0.4) + hash(c.i, c.j) * 1.5;
      if ([[0, 0], [w, 0], [-w, 0], [0, w], [0, -w]].some(([a, b]) => index.road(px + a, pz + b, 4) || index.building(px + a, pz + b)) || [water, open, parks, woods].some((l) => within(l, px, pz))) continue;
      const cos = Math.cos(turn), sin = Math.sin(turn);
      buildings.push({ p: [[-w, -d], [w, -d], [w, d], [-w, d]].flatMap(([a, b]) => [px + a * cos - b * sin, pz + a * sin + b * cos]), o: [], h: block ? 12 + Math.floor(q * 4) * 3.3 : 5.5 + q * 2, k: 0 });
      taken.push([px, pz, w + 3]);
    }
    const blocked = (x: number, z: number) => height(x, z) < 0.8 || index.road(x, z, 2.5) || index.building(x, z) || within(water, x, z) || within(open, x, z);

    const T = 15;
    for (let x = x0 + T / 2; x < x0 + size; x += T) for (let z = z0 + T / 2; z < z0 + size; z += T) {
      const px = x + (hash(z, x + 5) - 0.5) * 12, pz = z + (hash(x, z + 9) - 0.5) * 12, m = at(x, z), far = this.toTrack(px, pz);
      if (hash(x + 3, z) > (m < 0.5 ? 0.6 : m < 2.6 ? 0.3 : far > REACH + 25 ? 0.12 : 0) || far < 20) continue;
      if (Math.hypot(px + 1142, pz + 700) < 45 || fortress(px, pz) || built(px, pz)) continue; // the open square before the gate of Vigelandsparken, and Akershus
      if (blocked(px, pz) || within(woods, px, pz) || (far < REACH && within(parks, px, pz)) || taken.some(([a, b, d]) => Math.hypot(a - px, b - pz) < d)) continue;
      trees.push(px, pz);
    }

    // Forests: thick, and when there are too many trees those nearest the track are kept.
    const wood: [number, number, number][] = [], W = 8;
    for (const a of woods) {
      let ax = Infinity, az = Infinity, bx = -Infinity, bz = -Infinity;
      for (let i = 0; i < a.p.length; i += 2) { ax = Math.min(ax, a.p[i]); bx = Math.max(bx, a.p[i]); az = Math.min(az, a.p[i + 1]); bz = Math.max(bz, a.p[i + 1]); }
      for (let x = Math.ceil(Math.max(ax, x0) / W) * W; x < Math.min(bx, x0 + size); x += W) for (let z = Math.ceil(Math.max(az, z0) / W) * W; z < Math.min(bz, z0 + size); z += W) {
        const px = x + (hash(x, z) - 0.5) * 7, pz = z + (hash(z, x) - 0.5) * 7;
        if (within([a], px, pz) && !blocked(px, pz)) wood.push([px, pz, this.toTrack(px, pz)]);
      }
    }
    if (wood.length > MAX_WOOD) wood.sort((a, b) => a[2] - b[2] || a[0] - b[0]).length = MAX_WOOD;
    return { buildings, trees, wood: wood.flatMap((w) => [w[0], w[1]]) };
  }
}
