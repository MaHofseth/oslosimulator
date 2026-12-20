import type { DepotData, Link, NetworkData } from '../../map';

const CELL = 8, cell = (i: number, j: number) => i * 65536 + j; // a number, as it is asked for a hundred thousand times at the start
interface Segment { ax: number; az: number; ay: number; bx: number; bz: number; by: number; edge: number; depot: boolean }
export interface Sample { x: number; y: number; z: number; dx: number; dz: number; s: number }

/** Where the tracks are around one depot: distances for keeping clear, and heights for the ground. */
export class Rails {
  private readonly grid = new Map<number, Segment[]>();
  /** Depot edges a tram leaving from the start position can drive over. */
  readonly wayOut = new Set<number>();
  /** Points on every track where the body of the waiting tram may stand, behind its front. */
  readonly behind: [number, number][] = [];

  constructor(readonly net: NetworkData, readonly depot: DepotData, box: { x0: number; x1: number; z0: number; z1: number }) {
    net.edges.forEach((e, edge) => {
      if (e.tunnel) return;
      for (let i = 1; i < e.y.length; i++) {
        const [ax, az, bx, bz] = [e.p[i * 2 - 2], e.p[i * 2 - 1], e.p[i * 2], e.p[i * 2 + 1]];
        if (ax < box.x0 - 30 || ax > box.x1 + 30 || az < box.z0 - 30 || az > box.z1 + 30) continue;
        const key = cell(Math.floor((ax + bx) / 2 / CELL), Math.floor((az + bz) / 2 / CELL)), list = this.grid.get(key);
        const seg = { ax, az, ay: e.y[i - 1], bx, bz, by: e.y[i], edge, depot: !!e.depot };
        if (list) list.push(seg); else this.grid.set(key, [seg]);
      }
    });
    const todo: Link[] = [depot.start];
    while (todo.length) {
      const { edge, dir } = todo.pop()!;
      if (this.wayOut.has(edge) || !net.edges[edge].depot) continue;
      this.wayOut.add(edge);
      todo.push(...net.edges[edge].next[dir === 1 ? 'b' : 'a']);
    }
    const back = (edge: number, dir: 1 | -1, s: number, left: number) => { // dir points away from the front
      const e = net.edges[edge], room = dir === 1 ? e.length - s : s;
      for (let d = 0; d <= Math.min(room, left); d += 2) { const p = this.sample(edge, s + dir * d); this.behind.push([p.x, p.z]); }
      if (left > room) for (const n of e.next[dir === 1 ? 'b' : 'a']) back(n.edge, n.dir, n.dir === 1 ? 0 : net.edges[n.edge].length, left - room);
    };
    back(depot.start.edge, depot.start.dir === 1 ? -1 : 1, depot.start.s, 42);
  }

  private near(x: number, z: number, reach: number, visit: (s: Segment, d: number, t: number) => void): void {
    const r = Math.ceil((reach + 2) / CELL), i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    for (let a = i - r; a <= i + r; a++) for (let b = j - r; b <= j + r; b++) for (const s of this.grid.get(cell(a, b)) ?? []) {
      const ux = s.bx - s.ax, uz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * ux + (z - s.az) * uz) / (ux * ux + uz * uz || 1)));
      visit(s, Math.hypot(s.ax + ux * t - x, s.az + uz * t - z), t);
    }
  }

  /** Distance to the nearest track centreline, or `reach` if none is closer. */
  distance(x: number, z: number, reach = 8, only?: (edge: number, depot: boolean) => boolean): number {
    let best = reach;
    this.near(x, z, reach, (s, d) => { if (d < best && (!only || only(s.edge, s.depot))) best = d; });
    return best;
  }

  /** Ground level: rail height, blended between tracks, as the terrain is made level with them. */
  height(x: number, z: number): number {
    let sum = 0, weight = 0;
    for (const reach of [8, 24, 60]) {
      this.near(x, z, reach, (s, d, t) => { const w = 1 / (d * d + 0.02) ** 2; sum += w * (s.ay + (s.by - s.ay) * t); weight += w; });
      if (weight) return sum / weight;
    }
    const { edge, s } = this.depot.start, e = this.net.edges[edge];
    return e.y[Math.round((s / e.length) * (e.y.length - 1))];
  }

  sample(edge: number, s: number): Sample {
    const e = this.net.edges[edge], n = e.y.length - 1, f = Math.max(0, Math.min(n - 1e-6, (s / e.length) * n)), i = Math.floor(f), t = f - i;
    const dx = e.p[i * 2 + 2] - e.p[i * 2], dz = e.p[i * 2 + 3] - e.p[i * 2 + 1], l = Math.hypot(dx, dz) || 1;
    return { x: e.p[i * 2] + dx * t, z: e.p[i * 2 + 1] + dz * t, y: e.y[i] + (e.y[i + 1] - e.y[i]) * t, dx: dx / l, dz: dz / l, s };
  }

  /** Straight stretches of at least `min` metres on one edge. */
  straights(edge: number, min: number): { from: number; to: number }[] {
    const e = this.net.edges[edge], out: { from: number; to: number }[] = [], step = e.length / (e.y.length - 1);
    let from = 0, head = this.sample(edge, step / 2);
    for (let s = step * 1.5; ; s += step) {
      const p = this.sample(edge, Math.min(s, e.length)), bent = p.dx * head.dx + p.dz * head.dz < 0.9997; // about 1.4 degrees
      if (bent || s >= e.length) {
        const to = bent ? s - step / 2 : e.length;
        if (to - from >= min) out.push({ from, to });
        if (s >= e.length) return out;
        from = s - step / 2; head = p;
      }
    }
  }
}
