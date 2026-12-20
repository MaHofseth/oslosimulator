import type { ChunkData, NetworkData } from '../../../map';

/** Where this part of town is: from Middelalderparken to the loop at Ljabru. */
export const BOX = { x0: 1600, x1: 4200, z0: 1250, z1: 7300 };
const HOSPITAL = [2208.4, 1713] as const, STEP = 2;

/** A spot on the line: the middle of the right-hand track towards Ljabru, the way to the left of it, and how far off the track towards town is. */
export interface Spot { x: number; z: number; y: number; nx: number; nz: number; gap: number }

/** The double track towards Ljabru, measured in metres from the stop at Oslo Hospital. Left and right are those of a driver going out of town. */
export class Course {
  readonly length: number;
  private readonly list: Spot[] = [];

  constructor(net: NetworkData) {
    const path = (dir: 0 | 1): [number, number, number][] => (net.lines.find((l) => l.id === '13')?.dirs[dir]?.path ?? []).flatMap(({ edge, dir: way }) => { const e = net.edges[edge], n = e.y.length; return Array.from({ length: n }, (_, k): [number, number, number] => { const i = way > 0 ? k : n - 1 - k; return [e.p[2 * i], e.p[2 * i + 1], e.y[i]]; }); });
    const near = (p: readonly [number, number, number]): boolean => p[0] > BOX.x0 && p[1] > BOX.z0;
    const out = path(0).filter(near), back = path(1).filter(near).reverse();
    if (!out.length) { this.length = 0; return; }
    let i = out.reduce((b, p, k) => (Math.hypot(p[0] - HOSPITAL[0], p[1] - HOSPITAL[1]) < Math.hypot(out[b][0] - HOSPITAL[0], out[b][1] - HOSPITAL[1]) ? k : b), 0), left = 0;
    for (; i < out.length - 1; i++) {
      const [a, b] = [out[i], out[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue;
      let t = left; for (; t < l; t += STEP) { const k = t / l; this.list.push({ x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, nx: (b[1] - a[1]) / l, nz: -(b[0] - a[0]) / l, gap: 0 }); }
      left = t - l;
    }
    // The way across, evened out over the joints between the pieces, and the other track beside it.
    const raw = this.list.map((p) => [p.nx, p.nz]); let j = 0;
    this.list.forEach((p, k) => {
      let u = 0, v = 0; for (let q = -3; q <= 3; q++) { const r = raw[Math.max(0, Math.min(raw.length - 1, k + q))]; u += r[0]; v += r[1]; }
      const l = Math.hypot(u, v); p.nx = u / l; p.nz = v / l;
      const far = (m: number): number => Math.hypot(back[m][0] - p.x, back[m][1] - p.z), from = j; for (let m = from; m < Math.min(back.length, from + 60) || (k === 0 && m < back.length); m++) if (far(m) < far(j)) j = m;
      p.gap = Math.max(3, Math.min(9, far(j)));
    });
    this.length = (this.list.length - 1) * STEP;
  }

  at(s: number): Spot {
    const f = Math.max(0, Math.min(this.list.length - 1.001, s / STEP)), i = Math.floor(f), t = f - i, a = this.list[i], b = this.list[i + 1], mix = (k: keyof Spot): number => a[k] + (b[k] - a[k]) * t;
    return { x: mix('x'), z: mix('z'), y: mix('y'), nx: mix('nx'), nz: mix('nz'), gap: mix('gap') };
  }
  /** Metres left of the track towards town, or right of the one out of it. */
  left(s: number, d: number): [x: number, z: number] { const p = this.at(s); return [p.x + p.nx * (p.gap + d), p.z + p.nz * (p.gap + d)]; }
  right(s: number, d: number): [x: number, z: number] { const p = this.at(s); return [p.x - p.nx * d, p.z - p.nz * d]; }
  /** Where along the line a place is. */
  nearest(x: number, z: number): number { let b = 0; this.list.forEach((p, i) => { if (Math.hypot(p.x - x, p.z - z) < Math.hypot(this.list[b].x - x, this.list[b].z - z)) b = i; }); return b * STEP; }
}

type Road = { ax: number; az: number; bx: number; bz: number; half: number; foot: boolean };
const CELL = 25, key = (x: number, z: number): number => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);

/** What already stands or lies on the ground beside the line, from the map. */
export class Ground {
  private readonly roads = new Map<number, Road[]>();
  private readonly houses = new Map<number, number[][]>();
  private readonly rails = new Map<number, [number, number][]>();
  private readonly stops: (readonly [x: number, z: number])[] = [];
  private readonly signals: [number, number][];
  private readonly homes: [number, number][] = [];
  private readonly hedges = new Map<number, [number, number, number, number][]>();

  constructor(net: NetworkData, chunks: Iterable<ChunkData>, more: number[][] = []) {
    const add = <T>(m: Map<number, T[]>, x0: number, z0: number, x1: number, z1: number, v: T): void => { for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) { const k = x * 4096 + z, l = m.get(k); if (l) l.push(v); else m.set(k, [v]); } };
    const inside = (x: number, z: number): boolean => x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1, house = (p: number[]): void => { const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2); this.homes.push([p[0], p[1]]); add(this.houses, Math.min(...xs) - 3, Math.min(...zs) - 3, Math.max(...xs) + 3, Math.max(...zs) + 3, p); };
    for (const c of chunks) {
      for (const r of c.roads) for (let i = 0; i + 3 < r.p.length; i += 2) { const [ax, az, bx, bz] = r.p.slice(i, i + 4), half = r.w / 2, e = half + 4; if (inside(ax, az)) add(this.roads, Math.min(ax, bx) - e, Math.min(az, bz) - e, Math.max(ax, bx) + e, Math.max(az, bz) + e, { ax, az, bx, bz, half, foot: r.t !== 'r' }); }
      for (const b of c.buildings) if (inside(b.p[0], b.p[1])) house(b.p);
      for (const { p } of c.hedges ?? []) for (let i = 0; i + 3 < p.length; i += 2) { const [ax, az, bx, bz] = p.slice(i, i + 4); if (inside(ax, az)) add(this.hedges, Math.min(ax, bx) - 8, Math.min(az, bz) - 8, Math.max(ax, bx) + 8, Math.max(az, bz) + 8, [ax, az, bx, bz]); }
    }
    more.forEach(house);
    for (const e of net.edges) if (!e.tunnel) for (let i = 0; i < e.y.length; i++) { const x = e.p[2 * i], z = e.p[2 * i + 1]; if (inside(x, z)) add(this.rails, x - 8, z - 8, x + 8, z + 8, [x, z]); }
    const spot = (edge: number, at: number): [number, number] => { const e = net.edges[edge], i = Math.max(0, Math.min(e.y.length - 1, Math.round((at / e.length) * (e.y.length - 1)))); return [e.p[2 * i], e.p[2 * i + 1]]; };
    for (const t of net.stops) if (inside(...spot(t.edge, t.s))) for (let a = t.from; a <= t.to; a += 3) this.stops.push(spot(t.edge, a));
    this.signals = net.signals.map((g) => spot(g.edge, g.s)).filter((p) => inside(...p));
  }

  /** Metres to the edge of the nearest road or path, negative on it. Farther than about 4 m is all the same. */
  road(x: number, z: number, cars = false): number {
    let b = 5;
    for (const r of this.roads.get(key(x, z)) ?? []) if (!cars || !r.foot) b = Math.min(b, segment(x, z, r.ax, r.az, r.bx, r.bz) - r.half);
    return b;
  }
  /** Metres to the nearest rails, up to 8. */
  rail(x: number, z: number): number { let b = 8; for (const [a, c] of this.rails.get(key(x, z)) ?? []) b = Math.min(b, Math.hypot(a - x, c - z)); return b; }
  /** Is anybody at home within so many metres? */
  lived(x: number, z: number, r: number): boolean { return this.homes.some(([a, c]) => Math.abs(a - x) < r && Math.abs(c - z) < r); }
  house(x: number, z: number): number { let b = 3; for (const p of this.houses.get(key(x, z)) ?? []) b = Math.min(b, outline(p, x, z)); return b; }
  /** Metres to the nearest hedge or fence that is measured and stands on the map, up to 8. */
  hedge(x: number, z: number): number { let b = 8; for (const [ax, az, bx, bz] of this.hedges.get(key(x, z)) ?? []) b = Math.min(b, segment(x, z, ax, az, bx, bz)); return b; }
  /** Metres to the track beside the nearest platform. */
  stop(x: number, z: number): number { let b = 50; for (const [a, c] of this.stops) b = Math.min(b, Math.hypot(a - x, c - z)); return b; }
  signal(x: number, z: number): number { let b = 50; for (const [a, c] of this.signals) b = Math.min(b, Math.hypot(a - x, c - z)); return b; }
}

const segment = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
/** Distance to an outline, negative inside it. */
export function outline(p: readonly number[], x: number, z: number): number {
  let d = Infinity, c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    d = Math.min(d, segment(x, z, p[j], p[j + 1], p[i], p[i + 1]));
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  }
  return c ? -d : d;
}
