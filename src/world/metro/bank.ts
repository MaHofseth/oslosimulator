/**
 * The bank of ballast that the trams' own track lies on where it is higher than the metro's beside it: tracks 3 and 4 at Bekkestua, up to a
 * metre, so that the trams' low platforms and the metro's high ones share one floor. The land keeps to the metro's track there, as a grid of 10 m
 * cannot hold both; `bank` in network.json says where (tools/bekkestua.mjs). Here is its floor, which counts as the land (land.ts), and how it looks.
 */
import type { NetworkData } from '../../map';
import { rgb, type Mesher, type RGB, type Vec } from '../mesh';

/** Half of how wide it is on top, how far that lies under the rails, how steeply its sides fall (metres out for each down), and how deep they go into the land. */
export const HALF = 1.75;
const TOP = 0.03, SLOPE = 1.1, INTO = 0.15;
/** Its sides reach no further out than this from its top. */
const WIDE = 1.1;
/** Beyond the end of the rails it goes on so far, under the buffers. */
const PAST = 1.8;
/** Its foot stays so far from the middle of the metro's track: past the third rail and the trains. */
export const KEEP = 1.95;
const BALLAST = rgb('#7d756a'), SIDE = rgb('#736b60'), SLEEPERS = rgb('#6a645b');

/** A cross-section, and how far out its foot may reach to the left and right. */
type Sec = { x: number; y: number; z: number; dx: number; dz: number; room: [number, number] };
const cell = (x: number, z: number): string => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;

export class Bank {
  /** Its cross-sections, by the edge it carries, each run in order. */
  readonly runs: readonly { edge: number; list: readonly Sec[] }[];
  private readonly cells = new Map<string, [Sec, Sec][]>();

  constructor(net: Pick<NetworkData, 'edges' | 'nodes'>) {
    this.runs = net.edges.flatMap((e, edge) => Array.from({ length: (e.bank?.length ?? 0) / 2 }, (_, r) => {
      const [from, to] = e.bank!.slice(2 * r), n = e.y.length - 1, list: Sec[] = [];
      for (let k = from; k <= to; k++) {
        const a = Math.max(0, k - 1), b = Math.min(n, k + 1), dx = e.p[2 * b] - e.p[2 * a], dz = e.p[2 * b + 1] - e.p[2 * a + 1], l = Math.hypot(dx, dz) || 1;
        list.push({ x: e.p[2 * k], y: e.y[k] - TOP, z: e.p[2 * k + 1], dx: dx / l, dz: dz / l, room: [Infinity, Infinity] });
      }
      const on = (q: Sec, d: number): Sec => ({ ...q, x: q.x + q.dx * d, z: q.z + q.dz * d, room: [Infinity, Infinity] });
      if (from === 0 && net.nodes[e.a].buffers) list.unshift(on(list[0], -PAST));
      if (to === n && net.nodes[e.b].buffers) list.push(on(list[list.length - 1], PAST));
      return { edge, list };
    }));
    const all = this.runs.flatMap((r) => r.list); if (!all.length) return;
    const box = [Math.min(...all.map((q) => q.x)) - 15, Math.min(...all.map((q) => q.z)) - 15, Math.max(...all.map((q) => q.x)) + 15, Math.max(...all.map((q) => q.z)) + 15];
    for (const e of net.edges) if (e.third && !e.tunnel) for (let k = 0; k < e.y.length; k++) {
      const x = e.p[2 * k], z = e.p[2 * k + 1]; if (x < box[0] || z < box[1] || x > box[2] || z > box[3]) continue;
      for (const q of all) { const ox = x - q.x, oz = z - q.z, r = oz * q.dx - ox * q.dz, i = r < 0 ? 0 : 1; if (Math.abs(ox * q.dx + oz * q.dz) < 1.5) q.room[i] = Math.min(q.room[i], Math.abs(r) - KEEP); }
    }
    for (const { list } of this.runs) for (let k = 1; k < list.length; k++) {
      const a = list[k - 1], b = list[k], pair: [Sec, Sec] = [a, b], r = HALF + WIDE;
      for (let i = Math.floor((Math.min(a.x, b.x) - r) / 10); i <= Math.floor((Math.max(a.x, b.x) + r) / 10); i++) for (let j = Math.floor((Math.min(a.z, b.z) - r) / 10); j <= Math.floor((Math.max(a.z, b.z) + r) / 10); j++) {
        const c = `${i},${j}`, l = this.cells.get(c); if (l) l.push(pair); else this.cells.set(c, [pair]);
      }
    }
  }

  /** Whether a place is on it or its sides: nothing grows or stands there. */
  within(x: number, z: number, more = WIDE): boolean {
    return (this.cells.get(cell(x, z)) ?? []).some(([a, b]) => {
      const ux = b.x - a.x, uz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz || 1)));
      return Math.hypot(x - a.x - t * ux, z - a.z - t * uz) < HALF + more;
    });
  }

  /** The height of its top at a place on it. */
  floor(x: number, z: number): number | undefined {
    let y: number | undefined, off = HALF;
    for (const [a, b] of this.cells.get(cell(x, z)) ?? []) {
      const ux = b.x - a.x, uz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz || 1))), d = Math.hypot(x - a.x - t * ux, z - a.z - t * uz);
      if (d <= off) { off = d; y = a.y + (b.y - a.y) * t; }
    }
    return y;
  }

  /** How far out a side reaches at a cross-section, and how deep: into the land there, or onto the other track's bank. `height` is the land with the bank in it. */
  foot(q: Sec, side: -1 | 1, height: (x: number, z: number) => number): { out: number; y: number } {
    const most = Math.min(HALF + WIDE, Math.max(HALF, q.room[side < 0 ? 0 : 1])), land = (o: number): number => Math.min(q.y, height(q.x - q.dz * side * o, q.z + q.dx * side * o));
    let out = Math.min(most, HALF + 0.4); for (let n = 0; n < 3; n++) out = Math.min(most, HALF + 0.05 + (q.y - land(out)) * SLOPE);
    return { out, y: land(out + 0.06) - INTO };
  }

  /** Draws what lies in one chunk (`mine`), down to the land. */
  draw(out: Mesher, mine: (x: number, z: number) => boolean, height: (x: number, z: number) => number): void {
    const at = (q: Sec, o: number, y: number): Vec => [q.x - q.dz * o, y, q.z + q.dx * o], quad = (a: Vec, b: Vec, c: Vec, d: Vec, color: RGB): void => out.quad(a, b, c, d, color);
    for (const { list } of this.runs) {
      const feet = new Map<Sec, [Vec, Vec]>(), of = (q: Sec): [Vec, Vec] => {
        let f = feet.get(q); if (!f) feet.set(q, f = ([-1, 1] as const).map((s) => { const { out, y } = this.foot(q, s, height); return at(q, s * out, y); }) as [Vec, Vec]);
        return f;
      };
      // Every other sample is enough: 4 m.
      for (let k = 0; k < list.length - 1; k += 2) {
        const a = list[k], b = list[Math.min(list.length - 1, k + 2)]; if (!mine((a.x + b.x) / 2, (a.z + b.z) / 2)) continue;
        const [al, ar] = of(a), [bl, br] = of(b);
        quad(at(a, -HALF, a.y), at(a, HALF, a.y), at(b, HALF, b.y), at(b, -HALF, b.y), BALLAST);
        quad(at(a, -1.25, a.y + 0.012), at(a, 1.25, a.y + 0.012), at(b, 1.25, b.y + 0.012), at(b, -1.25, b.y + 0.012), SLEEPERS);
        quad(at(a, HALF, a.y), ar, br, at(b, HALF, b.y), SIDE); quad(al, at(a, -HALF, a.y), at(b, -HALF, b.y), bl, SIDE);
      }
      for (const [q, way] of [[list[0], 1], [list[list.length - 1], -1]] as const) {
        if (!mine(q.x, q.z)) continue;
        const [l, r] = of(q), face = [l, r, at(q, HALF, q.y), at(q, -HALF, q.y)]; if (way < 0) face.reverse(); quad(face[0], face[1], face[2], face[3], SIDE);
      }
    }
  }
}
