import type { ChunkData } from '../map';
import { carried } from './decks';
import type { Plain } from './plain';

/** Quick "what is here" questions about one chunk's roads and houses. */
export class Index2d {
  private readonly roads = new Map<number, number[]>(); // ax, az, bx, bz, half width, one way
  private readonly houses = new Map<number, { p: number[]; h: number }[]>();
  private readonly squares = new Map<number, { p: number[]; o: number[][] }[]>(); // paved squares and pedestrian areas

  /** `plain`: what the town away from the lines has here. */
  constructor(data: ChunkData | undefined, plain?: Plain) {
    for (const r of [...(data?.roads ?? []), ...(plain?.roads ?? [])]) {
      if (r.t === 'x' || (r.t === 'f' && r.w < 5)) continue;
      for (let i = 2; i < r.p.length; i += 2) {
        const [ax, az, bx, bz] = [r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]];
        if (carried(ax, az, bx, bz)) continue; // up on a bridge
        each(Math.min(ax, bx) - r.w, Math.min(az, bz) - r.w, Math.max(ax, bx) + r.w, Math.max(az, bz) + r.w, (k) => add(this.roads, k, ax, az, bx, bz, r.w / 2, r.o ? 1 : 0));
      }
    }
    for (const b of [...(data?.buildings ?? []), ...(plain?.buildings ?? [])]) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < b.p.length; i += 2) { x0 = Math.min(x0, b.p[i]); x1 = Math.max(x1, b.p[i]); z0 = Math.min(z0, b.p[i + 1]); z1 = Math.max(z1, b.p[i + 1]); }
      each(x0, z0, x1, z1, (k) => add(this.houses, k, b));
    }
    for (const a of data?.areas ?? []) if (a.t === 'p') {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < a.p.length; i += 2) { x0 = Math.min(x0, a.p[i]); x1 = Math.max(x1, a.p[i]); z0 = Math.min(z0, a.p[i + 1]); z1 = Math.max(z1, a.p[i + 1]); }
      each(x0, z0, x1, z1, (k) => add(this.squares, k, a));
    }
  }

  /** Whether a track here runs in a street. Between the halves of one it does, too, and across a paved square. */
  street(x: number, z: number): boolean { return this.road(x, z, 0.8, 1.7) || this.square(x, z); }

  /** On a paved square or a pedestrian area. */
  square(x: number, z: number): boolean { return !!this.squares.get(cell(x, z))?.some(({ p, o }) => inside(x, z, p) && !o.some((h) => inside(x, z, h))); }

  road(x: number, z: number, margin = 0.2, half = margin): boolean {
    const l = this.roads.get(cell(x, z));
    if (l) for (let i = 0; i < l.length; i += 6) {
      const ux = l[i + 2] - l[i], uz = l[i + 3] - l[i + 1], t = Math.max(0, Math.min(1, ((x - l[i]) * ux + (z - l[i + 1]) * uz) / (ux * ux + uz * uz || 1)));
      if (Math.hypot(l[i] + ux * t - x, l[i + 1] + uz * t - z) < l[i + 4] + (l[i + 5] ? half : margin)) return true;
    }
    return false;
  }

  building(x: number, z: number, least = 0): boolean { return (this.houses.get(cell(x, z)) ?? []).some(({ p, h }) => h >= least && inside(x, z, p)); }
}

/** Outlines near a square of the map, for asking about many places one after the other. */
export class Near {
  private readonly cells = new Map<number, number[][]>();
  constructor(outlines: readonly number[][], x: number, z: number, size: number) {
    for (const p of outlines) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
      if (x1 > x && z1 > z && x0 < x + size && z0 < z + size) each(x0, z0, x1, z1, (k) => { const l = this.cells.get(k); if (l) l.push(p); else this.cells.set(k, [p]); });
    }
  }
  has(x: number, z: number): boolean { return !!this.cells.get(cell(x, z))?.some((p) => inside(x, z, p)); }
}

export function inside(x: number, z: number, p: number[]): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}
const SIZE = 20;
const cell = (x: number, z: number) => Math.floor(x / SIZE) * 100003 + Math.floor(z / SIZE);
function each(x0: number, z0: number, x1: number, z1: number, f: (k: number) => void): void {
  for (let a = Math.floor(x0 / SIZE); a <= Math.floor(x1 / SIZE); a++) for (let b = Math.floor(z0 / SIZE); b <= Math.floor(z1 / SIZE); b++) f(a * 100003 + b);
}
function add<V>(m: Map<number, V[]>, k: number, ...v: V[]): void { const l = m.get(k); if (l) l.push(...v); else m.set(k, v); }
