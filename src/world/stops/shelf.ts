/**
 * The land round the metro's platforms in the open, and round a few of the tram's. The map's land has a point every 10 m, so a bank beside the track would run over a
 * platform and bury who stands there. Here it is kept below the platform's floor under it, and rises behind it no faster than a bank does.
 * It is only ever lowered: where the land falls away the platform stands on its own walls (build.ts). street/bed.ts lays it into the land
 * with the roads, so it is drawn and stood on alike. Plain numbers, no graphics.
 */
import type { NetworkData } from '../../map';
import { layout, type Section } from './layout';
import { climb } from './station';

/** Under the top of the rails beside the track, and under the platform's floor at its back. */
const RAIL = 0.02, UNDER = 0.14;
/** The bank behind: metres up for each metre out, as far as the first distance, then steeper to the second, where the land is left as it is. */
const SLOPE = 0.55, STEEP = 1.1, FOOT = 5, REACH = 9, LAST = 3;
/** Metres past an end that the land is as low as the track's, for the way down from it. */
const AWAY = 9;
const CELL = 10, WIDEST = 13;
/** Tram stops in the side of a hill, or right against a street that lies a little higher, which would lie under it too. The others lie on a street or on level ground. */
const BANKED: ReadonlySet<string> = new Set(['Sinsenkrysset', 'Sportsplassen', 'Ekebergparken', 'Øraker', 'Furulund', 'Skøyen', 'Kastellet', 'Sinsenterrassen']);

interface Bay { a: Section; b: Section; l: number; /** Whether the platform begins or ends with it. */ first: boolean; last: boolean }
const key = (i: number, j: number): number => (i + 4096) * 8192 + j + 4096;
const unit = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export class Shelves {
  private readonly cells = new Map<number, Bay[]>();
  /** The lines the land bends along: ax, az, bx, bz. */
  private readonly lines = new Map<number, number[]>();

  constructor(net: NetworkData) {
    const all = layout(net); climb(all);
    for (const p of all) {
      if (!(p.metro ? !p.site.own && !p.twin : BANKED.has(p.site.name)) || p.deep || net.edges[p.site.edge].cut) continue;
      for (const run of p.runs) for (let i = 1; i < run.length; i++) {
        const a = run[i - 1], b = run[i], bay: Bay = { a, b, l: Math.hypot(b.x - a.x, b.z - a.z) || 1, first: i === 1, last: i === run.length - 1 }, far = WIDEST + REACH;
        for (let u = Math.floor((Math.min(a.x, b.x) - far) / CELL); u <= Math.floor((Math.max(a.x, b.x) + far) / CELL); u++) for (let v = Math.floor((Math.min(a.z, b.z) - far) / CELL); v <= Math.floor((Math.max(a.z, b.z) + far) / CELL); v++) {
          const mx = (u + 0.5) * CELL - (a.x + b.x) / 2, mz = (v + 0.5) * CELL - (a.z + b.z) / 2, r = mx * a.nx + mz * a.nz, q = Math.abs(mx * a.tx + mz * a.tz);
          if (r < -7.5 || r > Math.max(a.w, b.w) + REACH + LAST + 7.5 || q > (bay.first || bay.last ? AWAY + REACH : 2) + 7.5) continue;
          const l = this.cells.get(key(u, v)); if (l) l.push(bay); else this.cells.set(key(u, v), [bay]);
        }
        // Along the back and along the edge, in long pieces.
        if (i % 4 === 0 || i === run.length - 1) {
          const c = run[i - (i % 4 || 4)] ?? run[0], put = (r0: number, r1: number): void => this.line(c.x + c.nx * r0, c.z + c.nz * r0, b.x + b.nx * r1, b.z + b.nz * r1);
          put(c.w, b.w); put(c.e, b.e);
          // Where a wall holds a road up behind it the land goes straight up, within that wall (build.ts).
          put(c.w + 0.42, b.w + 0.42); put(c.w + 0.6, b.w + 0.6);
        }
        for (const s of [...(bay.first ? [a] : []), ...(bay.last ? [b] : [])]) {
          this.line(s.x, s.z, s.x + s.nx * (s.w + 6), s.z + s.nz * (s.w + 6));
          const o = s === a ? -4 : 4, x = s.x + s.nx * s.w, z = s.z + s.nz * s.w; this.line(x, z, x + s.tx * o, z + s.tz * o); // and the back a little further
        }
      }
    }
  }

  private line(ax: number, az: number, bx: number, bz: number): void {
    for (let u = Math.floor(Math.min(ax, bx) / CELL); u <= Math.floor(Math.max(ax, bx) / CELL); u++) for (let v = Math.floor(Math.min(az, bz) / CELL); v <= Math.floor(Math.max(az, bz) / CELL); v++) {
      const l = this.lines.get(key(u, v)); if (l) l.push(ax, az, bx, bz); else this.lines.set(key(u, v), [ax, az, bx, bz]);
    }
  }

  /** Whether a platform's land reaches the square of CELL metres a place is in. */
  reaches(x: number, z: number): boolean { return this.cells.has(key(Math.floor(x / CELL), Math.floor(z / CELL))); }
  /** The lines the land bends along in a box of squares, each once. */
  creases(x0: number, z0: number, x1: number, z1: number): number[] {
    const out: number[] = [], seen = new Set<string>();
    for (let u = Math.floor(x0 / CELL - 1e-9); u <= Math.floor(x1 / CELL + 1e-9); u++) for (let v = Math.floor(z0 / CELL - 1e-9); v <= Math.floor(z1 / CELL + 1e-9); v++) {
      const l = this.lines.get(key(u, v)); if (!l) continue;
      for (let i = 0; i < l.length; i += 4) { if (Math.max(l[i], l[i + 2]) < x0 || Math.min(l[i], l[i + 2]) > x1 || Math.max(l[i + 1], l[i + 3]) < z0 || Math.min(l[i + 1], l[i + 3]) > z1) continue; const k = `${l[i]},${l[i + 1]},${l[i + 2]}`; if (!seen.has(k)) { seen.add(k); out.push(l[i], l[i + 1], l[i + 2], l[i + 3]); } }
    }
    return out;
  }

  /** Whether the place last asked about lies under a platform, or as good as. */
  under = false;
  /** Or no further from one than the wall behind it. */
  close = false;
  /** The highest the land may be at a place, or nothing where no platform is near. */
  cap(x: number, z: number): number | undefined {
    this.under = this.close = false;
    const l = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) return undefined;
    let best: number | undefined;
    for (const { a, b, l: long, first, last } of l) {
      const ox = x - a.x, oz = z - a.z, q = ox * a.tx + oz * a.tz;
      if ((q < 0 && !first) || (q > long && !last)) { if (q < -0.4 || q > long + 0.4) continue; } // the next bay's, but for the corner between them
      const f = unit(q / long), nx = a.nx + (b.nx - a.nx) * f, nz = a.nz + (b.nz - a.nz) * f, r = (x - a.x - (b.x - a.x) * f) * nx + (z - a.z - (b.z - a.z) * f) * nz;
      if (r < 0) continue;
      const e = a.e + (b.e - a.e) * f, w = a.w + (b.w - a.w) * f, past = q < 0 ? -q : Math.max(0, q - long), out = Math.max(0, r - w), y = a.y + (b.y - a.y) * f;
      const d = Math.hypot(out, Math.max(0, past - AWAY)); if (d > REACH + LAST) continue;
      const floor = (a.h - UNDER + RAIL) * unit((r - e - 0.3) / (w - e - 0.3)) * unit(1 - past / 2);
      const cap = y - RAIL + floor + Math.min(d, FOOT) * SLOPE + Math.max(0, Math.min(d, REACH) - FOOT) * STEEP + Math.max(0, d - REACH) * 6;
      if (best === undefined || cap < best) best = cap;
      if (d < 0.5 && past < 0.5) this.under = true;
      if (d < 0.7 && past < 0.7) this.close = true;
    }
    return best;
  }
}

const made = new WeakMap<object, Shelves>();
/** The shelves of a network, worked out once; none for a network without stops, as some tests have. */
export function shelvesOf(net: Partial<NetworkData>): Shelves | undefined {
  if (!net.stops || !net.lines) return undefined;
  let s = made.get(net); if (!s) made.set(net, s = new Shelves(net as NetworkData));
  return s;
}
