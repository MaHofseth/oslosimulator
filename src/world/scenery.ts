import type { ChunkData, NetworkData } from '../map';
import { inside as fortress } from './areas/akershus/ground';
import { built } from './land';
import { canopyOf } from './greenery';
import { inside, type Index2d } from './index2d';
import { plainOf } from './plain';
import { bilinear, type Cell, type Terrain } from './terrain';

/** How far from the track the map has houses and trees: REACH in tools/world.mjs, and PLACES come on top. Beyond that the view is made up. */
const REACH = 300;
const BIN = 50, RASTER = 25, FAR = REACH + 60;
const MAX_WOOD = 1200; // forest trees per chunk

const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
type Area = { p: number[]; o: number[][] };
interface End { x: number; z: number; /** The way the street was going. */ dx: number; dz: number; w: number }
/** Where streets of a chunk end with nothing to go on to, `size` metres from its corner. */
export function streetEnds(roads: ChunkData['roads'], x0: number, z0: number, size: number): End[] {
  const streets = roads.filter((r) => r.t === 'r' && r.p.length >= 4), out: End[] = [];
  const passes = (p: number[], x: number, z: number) => { for (let i = 2; i < p.length; i += 2) {
    const ux = p[i] - p[i - 2], uz = p[i + 1] - p[i - 1], t = Math.max(0, Math.min(1, ((x - p[i - 2]) * ux + (z - p[i - 1]) * uz) / (ux * ux + uz * uz || 1)));
    if (Math.hypot(p[i - 2] + ux * t - x, p[i - 1] + uz * t - z) < 2.5) return true;
  } return false; };
  for (const r of streets) if (r.w >= 5.5 || (r.k && r.o)) for (const last of [0, r.p.length - 2]) {
    const x = r.p[last], z = r.p[last + 1];
    if (x < x0 || z < z0 || x >= x0 + size || z >= z0 + size || streets.some((s) => s !== r && passes(s.p, x, z))) continue;
    let i = last; // a little way back, as the very last piece may be short and askew
    do i += last ? -2 : 2; while (i > 0 && i < r.p.length - 2 && Math.hypot(r.p[i] - x, r.p[i + 1] - z) < 6);
    const l = Math.hypot(x - r.p[i], z - r.p[i + 1]);
    if (l > 0.5) out.push({ x, z, dx: (x - r.p[i]) / l, dz: (z - r.p[i + 1]) / l, w: r.w });
  }
  return out;
}
const within = (list: Area[], x: number, z: number) => list.some((a) => inside(x, z, a.p) && !a.o.some((o) => inside(x, z, o)));

/** Whether a place lies less than `by` metres from a line. */
function near(p: readonly number[], x: number, z: number, by: number): boolean {
  for (let i = 2; i < p.length; i += 2) {
    const ux = p[i] - p[i - 2], uz = p[i + 1] - p[i - 1], t = Math.max(0, Math.min(1, ((x - p[i - 2]) * ux + (z - p[i - 1]) * uz) / (ux * ux + uz * uz || 1)));
    if (Math.hypot(p[i - 2] + ux * t - x, p[i - 1] + uz * t - z) < by) return true;
  }
  return false;
}

/**
 * Judges how built-up a place is from the mapped houses, and continues the town, gardens or woods beyond the mapped
 * strip so that the view does not end in bare ground. The houses it adds are not real, and none are near the track.
 */
export class Scenery {
  private readonly distance = new Map<number, number>();
  private readonly bins = new WeakMap<Cell, Float32Array>();
  private readonly beyond = new WeakMap<Cell, Float32Array>();

  constructor(net: NetworkData, private readonly terrain: Terrain) {
    const r = Math.ceil(FAR / RASTER);
    for (const e of net.edges) for (let i = 0; i < e.p.length; i += 20) {
      const ci = Math.floor(e.p[i] / RASTER), cj = Math.floor(e.p[i + 1] / RASTER);
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
        const d = Math.hypot((ci + a + 0.5) * RASTER - e.p[i], (cj + b + 0.5) * RASTER - e.p[i + 1]), k = (ci + a) * 100003 + cj + b;
        if (d < (this.distance.get(k) ?? FAR)) this.distance.set(k, d);
      }
    }
    for (const { reach, p } of net.places ?? []) for (let i = 2; i < p.length; i += 2) { // the edge of these strips counts as the edge of the one along the tracks
      const n = Math.ceil(Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / RASTER), r = Math.ceil((reach + 60) / RASTER);
      for (let t = 0; t <= n; t++) {
        const x = p[i - 2] + ((p[i] - p[i - 2]) * t) / n, z = p[i - 1] + ((p[i + 1] - p[i - 1]) * t) / n, ci = Math.floor(x / RASTER), cj = Math.floor(z / RASTER);
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
          const d = Math.hypot((ci + a + 0.5) * RASTER - x, (cj + b + 0.5) * RASTER - z) + REACH - reach, k = (ci + a) * 100003 + cj + b;
          if (d < (this.distance.get(k) ?? FAR)) this.distance.set(k, d);
        }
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
    this.weigh(c, c.data?.buildings ?? [], out);
    return out;
  }

  /** The same where the lines are far and the town is filled in all the same (`plain`); -1 elsewhere. */
  private outer(c: Cell): Float32Array {
    let out = this.beyond.get(c);
    if (out) return out;
    const { size } = this.terrain, full = !!c.data?.plain;
    this.beyond.set(c, out = this.mass(c).map((m) => (full && m < 0 ? 0 : -1)));
    if (full) this.weigh(c, [...c.data!.buildings, ...plainOf(c.data, c.i * size, c.j * size).buildings], out);
    return out;
  }

  private weigh(c: Cell, houses: ChunkData['buildings'], out: Float32Array): void {
    const { size } = this.terrain, n = Math.round(size / BIN), x0 = c.i * size, z0 = c.j * size;
    for (const b of houses) {
      const k = Math.min(n - 1, Math.max(0, Math.floor((b.p[1] - z0) / BIN))) * n + Math.min(n - 1, Math.max(0, Math.floor((b.p[0] - x0) / BIN)));
      if (out[k] < 0) continue;
      let area = 0;
      for (let i = 0, j = b.p.length - 2; i < b.p.length; j = i, i += 2) area += b.p[j] * b.p[i + 1] - b.p[i] * b.p[j + 1];
      out[k] += (Math.abs(area / 2) * Math.min(b.h, 22)) / BIN / BIN;
    }
  }

  /** Building mass around a cell's 50 m grid points, carried on outwards from the mapped strip. */
  density(c: Cell): Float32Array {
    const { size } = this.terrain, n = Math.round(size / BIN), out = new Float32Array((n + 1) ** 2), near: { x: number; z: number; m: number; /** Away from the lines, where only what is there too asks for it. */ far?: true }[] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const o = this.terrain.cells.get(`${c.i + a}_${c.j + b}`);
      if (o) this.mass(o).forEach((m, k) => { if (m >= 0) near.push({ x: (a * n + (k % n) + 0.5) * BIN, z: (b * n + Math.floor(k / n) + 0.5) * BIN, m }); });
      if (o?.data?.plain) this.outer(o).forEach((m, k) => { if (m >= 0) near.push({ x: (a * n + (k % n) + 0.5) * BIN, z: (b * n + Math.floor(k / n) + 0.5) * BIN, m, far: true }); });
    }
    for (let b = 0, k = 0; b <= n; b++) for (let a = 0; a <= n; a++, k++) {
      let sum = 0, weight = 0;
      const by = this.toTrack(c.i * size + a * BIN, c.j * size + b * BIN) <= REACH;
      for (const q of near) {
        if (by && q.far) continue;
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
    const yards = plainOf(c.data, x0, z0), water = [...(c.data?.sea ?? []).map((p) => ({ p, o: [] })), ...of('w')], open = [...of('s', 'p'), ...[...yards.asphalt, ...yards.stones].map((p) => ({ p, o: [] }))], parks = of('g'), woods = of('f');

    const taken: [number, number, number][] = [], L = 36;
    // Where the map stops, a street runs up to a house or a clump of trees instead of ending in the open.
    for (const { x, z, dx, dz, w: wide } of c.data && !c.data.plain ? streetEnds(c.data.roads, x0, z0, size) : []) {
      if (this.toTrack(x, z) < REACH - 60 || height(x, z) < 1.5 || fortress(x, z) || built(x, z)) continue;
      const m = at(Math.min(x, x0 + size - 1), Math.min(z, z0 + size - 1)), block = m > 1.6, w = block ? 12 + hash(x, z) * 3 : 6.5, d = block ? 6.5 : 4.5, px = x + dx * (d + 7), pz = z + dz * (d + 7);
      const spot = (a: number, b: number): [number, number] => [px + dx * b - dz * a, pz + dz * b + dx * a]; // a to the side, b onwards
      const clear = (a: number, b: number, by: number) => { const [u, v] = spot(a, b); return height(u, v) > 1 && !index.road(u, v, by) && !index.building(u, v) && ![water, open, woods].some((l) => within(l, u, v)) && !taken.some((t) => Math.hypot(t[0] - u, t[1] - v) < t[2]); };
      if (wide < 9.5 && [-1, -0.5, 0, 0.5, 1].every((a) => [-1, 0, 1].every((b) => clear(a * w, b * d, 2)))) {
        buildings.push({ p: [[-w, -d], [w, -d], [w, d], [-w, d]].flatMap(([a, b]) => spot(a, b)), o: [], h: block ? 12 + Math.floor(hash(z, x) * 3) * 3.3 : 6.2, k: 0 });
        taken.push([px, pz, w + 3]);
      } else for (let k = 0, n = 2 * Math.ceil(wide / 4) + 3; k < n * 3; k++) { // three rows, one standing in the gaps of the other
        const a = ((k % n) - (n - 1) / 2) * 4 + (hash(x + k, z) - 0.5) * 1.5 + (Math.floor(k / n) % 2) * 2, b = Math.floor(k / n) * 4.5 - d - 2 + (hash(z, x + k) - 0.5) * 1.5;
        if (clear(a, b, 1)) trees.push(...spot(a, b));
      }
    }
    if (!c.data?.plain) for (let x = x0 + L / 2; x < x0 + size; x += L) for (let z = z0 + L / 2; z < z0 + size; z += L) {
      const r = hash(x, z), q = hash(z, x), px = x + (r - 0.5) * 12, pz = z + (q - 0.5) * 12, m = at(x, z);
      if (this.toTrack(px, pz) < REACH + 25 || height(px, pz) < 1.5 || r > m / 1.6 || fortress(px, pz) || built(px, pz)) continue;
      const block = m > 2.6, w = block ? 13 + r * 3 : 4.5 + r * 2, d = block ? 8 + q * 3 : 4 + q, turn = (block ? 0 : Math.floor(q * 4) * 0.4) + hash(c.i, c.j) * 1.5;
      if ([[0, 0], [w, 0], [-w, 0], [0, w], [0, -w]].some(([a, b]) => index.road(px + a, pz + b, 4) || index.building(px + a, pz + b)) || [water, open, parks, woods].some((l) => within(l, px, pz))) continue;
      const cos = Math.cos(turn), sin = Math.sin(turn);
      buildings.push({ p: [[-w, -d], [w, -d], [w, d], [-w, d]].flatMap(([a, b]) => [px + a * cos - b * sin, pz + a * sin + b * cos]), o: [], h: block ? 12 + Math.floor(q * 4) * 3.3 : 5.5 + q * 2, k: 0 });
      taken.push([px, pz, w + 3]);
    }
    const { known } = canopyOf(c.data, x0, z0, size); // beside the metro the real trees are known
    const blocked = (x: number, z: number) => height(x, z) < 0.8 || yards.tracks.some((p) => near(p, x, z, 4)) || index.road(x, z, 2.5) || index.building(x, z) || within(water, x, z) || within(open, x, z);

    const T = 15;
    for (let x = x0 + T / 2; x < x0 + size; x += T) for (let z = z0 + T / 2; z < z0 + size; z += T) {
      const px = x + (hash(z, x + 5) - 0.5) * 12, pz = z + (hash(x, z + 9) - 0.5) * 12, m = at(x, z), far = this.toTrack(px, pz);
      if ((c.data?.garden && far < 75) || known(px, pz)) continue; // there the real trees are known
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
        const far = this.toTrack(px, pz); if ((c.data?.groves && far < 60) || known(px, pz)) continue;
        if (within([a], px, pz) && !blocked(px, pz)) wood.push([px, pz, far]);
      }
    }
    if (wood.length > MAX_WOOD) wood.sort((a, b) => a[2] - b[2] || a[0] - b[0]).length = MAX_WOOD;
    return { buildings, trees, wood: wood.flatMap((w) => [w[0], w[1]]) };
  }
}
