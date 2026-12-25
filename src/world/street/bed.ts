/**
 * Car roads at heights of their own. The map gives each car road a profile (`h` of a road in a chunk, from tools/roadbed.mjs): smooth along
 * it, and agreeing where roads meet and where they cross rails. Here the road lies level across at that height, out over its shoulders, and
 * the land beside is cut or filled to meet it, so the 10 m grid no longer leans or creases it. Rails of street track keep their own height.
 * Where things made by hand stand on the land (bridges, decks, Majorstuen, Gaustad) the road comes back to the land as it was. land.ts
 * answers with it, for everyone who asks how high the ground is, and the worker draws the ground finer where it moves it (laid.ts). No graphics.
 */
import type { ChunkData, NetworkData } from '../../map';
import type { Cut } from '../cuts/cut';
import { streetHeight } from '../decks';
import { paving, placeAt, SITES } from '../land';
import { behind } from '../areas/sinsen/rails';
import { shelvesOf, type Shelves } from '../stops/shelf';
import { driven } from './roads';

type Road = Pick<ChunkData['roads'][number], 'w' | 'p' | 'h'> & Partial<ChunkData['roads'][number]>;

/** Metres: how far beyond its edges the land lies level with a road (under the sidewalks), and the least and most a bank beside it takes. */
export const SHOULDER = 3, BANK = 1.5, STEEPEST = 6;
/** Metres of bank for each metre that the road lies above or below the land. */
const SPREAD = 1.6;
/** No road reaches further from its middle than this: the margin the map clips the roads of each chunk with (tools/world.mjs). */
const REACH = 15;
/** Metres along a road over which it comes back to the land where something made by hand stands on it, and the step of its tables. */
const RETURN = 12, STEP = 1;
/** Within these metres of the middle of a track in a street the land is at the rails' height, and from FREE on the road's own. */
const RAIL = 1.7, FREE = 3.5, BESIDE = 3;
/** Metres past its edge that a road still lies at its own height beside rails that lie lower, on top of a wall, so that the edge itself does not hang down over it; no more, for some platforms stand right against a street (Kastellet). */
const KERB = 0.06;
/** And how much lower the land there must lie for the ground to be cut along that edge. */
const DROP = 0.5;
/** Metres outside that edge where it is cut again, at the foot of the wall, so that the earth between them stays behind the wall. */
const FOOT = 0.1;
/** Rails further than this above or below the road are on something else: a bridge, or a cutting. */
const APART = 1;
/** STOPS: beside rails that lie lower a road raises the land no higher than they are within CLEAR metres of their middle, and from there by RISE metres for each metre out, as far as FAR. */
export const CLEAR = 2;
const RISE = 1.6, FAR = 5, /** And points of a track, some 2 m apart, for each piece of the line along which the land bends there. */ LONG = 5, PAST = 3, /** And so many past its end that the land is kept off them. */ JUST = 0.3;
/** Where the land is made by hand, and the roads come back to it as it was: x0, z0, x1, z1 (Gaustad's bridges, Majorstuen's squares and tracks). */
const HANDMADE: readonly (readonly [number, number, number, number])[] = [[-680, -3102, -500, -2968], [-1020, -1620, -520, -1050]];
/** Half the gauge, half the length of a sleeper, and how far over the land asked for by a track the ground may be drawn there: a tram's rails stand 5.5 cm over it, and the metro's sleepers BALLAST less 1 cm, so this leaves more than 1 cm to spare. */
const GAUGE = 0.72, SLEEPER = 1.25, SHOW = 0.03;
/** The metro's land lies so far under the height of its track (BED in tools/world.mjs and a little more), or it would hide the ballast tracks.ts lays there. */
const BALLAST = 0.055;
const BORDER = 10; // metres outside them over which roads come back to the land
const CELL = 10;
/** How quickly a road counts for less beyond its edges, against another whose carriageway a place is on: by e for each so many metres. */
const FADE = 5;
/** And how quickly the wider of two roads stops counting for more, outside its carriageway. */
const WIDE = 8;

const key = (i: number, j: number): number => (i + 4096) * 8192 + j + 4096;
const smooth = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** How far from things made by hand a place is, from 0 inside them to 1 at BORDER metres and beyond. */
function free(x: number, z: number): number {
  let f = 1;
  for (let i = 0; i < HANDMADE.length; i++) {
    const b = HANDMADE[i], dx = Math.max(b[0] - x, 0, x - b[2]), dz = Math.max(b[1] - z, 0, z - b[3]); if (dx >= BORDER || dz >= BORDER) continue;
    const d = Math.hypot(dx, dz); if (d < BORDER) f = Math.min(f, d / BORDER);
  }
  return f;
}

/** Whether a track lies in a cutting with walls at its k-th point, the map's (metro/cutting.ts) or one of a place with land of its own (cuts/site.ts), or in the hill behind a portal of the scenery's. */
const walled = (e: NetworkData['edges'][number], k: number): boolean => { const c = e.cut; if (c) for (let i = 0; i < c.length; i += 2) if (k >= c[i] && k <= c[i + 1]) return true; const x = e.p[k * 2], z = e.p[k * 2 + 1], f = placeAt(x, z)?.floor(x, z); return behind(x, z) || !!f && Math.abs(f.y - e.y[k]) < APART; };

/** The rails in the open, for the height of street track: segments of every edge but those in tunnels and on bridges. */
export class Rails {
  private readonly cells = new Map<number, number[]>(); // ax, az, ay, bx, bz, by
  private readonly low = new Map<number, number[]>(); // the same as far as FAR, and what kind it is, but not where walls hold up the land beside them (STOPS)
  /** The lines CLEAR metres out on either side, in pieces of LONG points: ax, az, bx, bz, by the squares their boxes touch (STOPS). */
  private readonly sides = new Map<number, number[]>();
  constructor(net: Pick<NetworkData, 'edges'>) {
    // How many tracks in the open end at a place: where one stops at a tunnel's mouth or a bridge, its lines go on PAST metres.
    const ends = new Map<string, number>(), end = (e: NetworkData['edges'][number], k: number): string => `${Math.round(e.p[k * 2] * 10)},${Math.round(e.p[k * 2 + 1] * 10)}`;
    for (const e of net.edges) if (!e.tunnel && !e.bridge) for (const k of [0, e.y.length - 1]) ends.set(end(e, k), (ends.get(end(e, k)) ?? 0) + 1);
    // Where a track comes out of a tunnel straight into a cutting of a place with land of its own, as at Røa, its first point lies on the edge between them, and has walls if the next one has.
    const held = (e: NetworkData['edges'][number], k: number): boolean => { if (walled(e, k)) return true; const n = e.y.length - 1; if ((k && k !== n) || n < 2 || !e.next?.[k ? 'b' : 'a']?.some((l) => net.edges[l.edge]?.tunnel)) return false; const q = k ? n - 1 : 1; return !!placeAt(e.p[q * 2], e.p[q * 2 + 1])?.floor(e.p[q * 2], e.p[q * 2 + 1]) && walled(e, q); };
    for (const e of net.edges) {
      if (e.tunnel || e.bridge) continue;
      const out = (k: number, o: number): [number, number] => { const a = Math.max(0, k - 1), b = Math.min(e.y.length - 1, k + 1), dx = e.p[b * 2] - e.p[a * 2], dz = e.p[b * 2 + 1] - e.p[a * 2 + 1], l = Math.hypot(dx, dz) || 1; return [e.p[k * 2] - (dz / l) * o, e.p[k * 2 + 1] + (dx / l) * o]; };
      for (let k = 0; k + 1 < e.y.length; k += LONG) { const q = Math.min(e.y.length - 1, k + LONG); if (held(e, k) && held(e, q)) continue; for (const o of [-CLEAR, CLEAR]) {
        const seg = [...out(k, o), ...out(q, o)], ux = seg[2] - seg[0], uz = seg[3] - seg[1], l = Math.hypot(ux, uz) || 1;
        if (k === 0 && ends.get(end(e, 0)) === 1) { seg[0] -= (ux / l) * PAST; seg[1] -= (uz / l) * PAST; }
        if (q === e.y.length - 1 && ends.get(end(e, q)) === 1) { seg[2] += (ux / l) * PAST; seg[3] += (uz / l) * PAST; }
        for (let i = Math.floor(Math.min(seg[0], seg[2]) / CELL); i <= Math.floor(Math.max(seg[0], seg[2]) / CELL); i++) for (let j = Math.floor(Math.min(seg[1], seg[3]) / CELL); j <= Math.floor(Math.max(seg[1], seg[3]) / CELL); j++) { const l = this.sides.get(key(i, j)); if (l) l.push(...seg); else this.sides.set(key(i, j), seg.slice()); }
      } }
      const low = e.third ? BALLAST : 0;
      for (let k = 1; k < e.y.length; k++) {
        const seg = [e.p[k * 2 - 2], e.p[k * 2 - 1], e.y[k - 1] - low, e.p[k * 2], e.p[k * 2 + 1], e.y[k] - low];
        // 1 for the metro's, and 2 and 4 where the open track ends at its first and its second point: at a tunnel's mouth, or where walls begin.
        const kind = (e.third ? 1 : 0) + (k === 1 ? (ends.get(end(e, 0)) === 1 ? 2 : 0) : held(e, k - 1) ? 2 : 0) + (k === e.y.length - 1 ? (ends.get(end(e, k)) === 1 ? 4 : 0) : held(e, k) ? 4 : 0);
        if (!held(e, k) || !held(e, k - 1)) for (let i = Math.floor((Math.min(seg[0], seg[3]) - FAR) / CELL); i <= Math.floor((Math.max(seg[0], seg[3]) + FAR) / CELL); i++)
          for (let j = Math.floor((Math.min(seg[1], seg[4]) - FAR) / CELL); j <= Math.floor((Math.max(seg[1], seg[4]) + FAR) / CELL); j++) { const l = this.low.get(key(i, j)); if (l) l.push(...seg, kind); else this.low.set(key(i, j), [...seg, kind]); }
        for (let i = Math.floor((Math.min(seg[0], seg[3]) - FREE) / CELL); i <= Math.floor((Math.max(seg[0], seg[3]) + FREE) / CELL); i++)
          for (let j = Math.floor((Math.min(seg[1], seg[4]) - FREE) / CELL); j <= Math.floor((Math.max(seg[1], seg[4]) + FREE) / CELL); j++) { const l = this.cells.get(key(i, j)); if (l) l.push(...seg); else this.cells.set(key(i, j), seg.slice()); }
      }
    }
  }
  /** Whether any rails come within FAR metres of the square of CELL metres a place is in. */
  about(x: number, z: number): boolean { return this.low.has(key(Math.floor(x / CELL), Math.floor(z / CELL))); }
  /** The lines beside the rails that may cross a square of CELL metres (STOPS). */
  beside(i: number, j: number): readonly number[] { return this.sides.get(key(i, j)) ?? []; }
  /** Places along both rails of the tracks in a square of CELL metres, each with the height the land drawn there must stay under and the way of the track, and how far it is from its middle: x, z, y, dx, dz, o. The metro's at the ends of its sleepers too. */
  tops(i: number, j: number): readonly number[] {
    const k = key(i, j); let out = this.rail.get(k);
    if (!out) {
      const l = this.low.get(k) ?? []; out = [];
      for (let q = 0; q < l.length; q += 7) {
        const dx = l[q + 3] - l[q], dz = l[q + 4] - l[q + 1], d = Math.hypot(dx, dz); if (d < 1e-6) continue;
        const ux = dx / d, uz = dz / d;
        for (const o of l[q + 6] & 1 ? [-SLEEPER, -GAUGE, GAUGE, SLEEPER] : [-GAUGE, GAUGE]) for (const t of [...(l[q + 6] & 2 ? [-JUST / d] : []), 0.02, 0.3, 0.58, 0.85, ...(l[q + 6] & 4 ? [1, 1 + JUST / d] : [])]) { const x = l[q] + dx * t - uz * o, z = l[q + 1] + dz * t + ux * o; if (Math.floor(x / CELL) === i && Math.floor(z / CELL) === j) out.push(x, z, l[q + 2] + (l[q + 5] - l[q + 2]) * t + SHOW, ux, uz, o); }
      }
      this.rail.set(k, out);
    }
    return out;
  }
  private readonly rail = new Map<number, number[]>();
  /** Whether the place cap() was last asked about lies by the rails, where the land drawn a little too high would hide them. */
  close = false;
  /** The highest a road may raise the land at a place for the rails beside it, or nothing where there are none (STOPS). */
  cap(x: number, z: number): number | undefined {
    this.close = false;
    const l = this.low.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) return undefined;
    let best: number | undefined;
    for (let i = 0; i < l.length; i += 7) {
      const ux = l[i + 3] - l[i], uz = l[i + 4] - l[i + 1], t = Math.max(0, Math.min(1, ((x - l[i]) * ux + (z - l[i + 1]) * uz) / (ux * ux + uz * uz || 1)));
      const ex = l[i] + ux * t - x, ez = l[i + 1] + uz * t - z, d = Math.sqrt(ex * ex + ez * ez); if (d >= FAR) continue; if (d < CLEAR + 0.3) this.close = true;
      const h = l[i + 2] + (l[i + 5] - l[i + 2]) * t + Math.max(0, d - CLEAR) * RISE; if (best === undefined || h < best) best = h;
    }
    return best;
  }
  /** The nearest rails within FREE metres about as high as y, or within `apart` of it: how far, and how high. */
  near(x: number, z: number, y: number, apart = APART): { d: number; y: number } | undefined {
    const l = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!l) return undefined;
    let best: { d: number; y: number } | undefined;
    for (let i = 0; i < l.length; i += 6) {
      const ux = l[i + 3] - l[i], uz = l[i + 4] - l[i + 1], t = Math.max(0, Math.min(1, ((x - l[i]) * ux + (z - l[i + 1]) * uz) / (ux * ux + uz * uz || 1)));
      const ex = l[i] + ux * t - x, ez = l[i + 1] + uz * t - z, d = Math.sqrt(ex * ex + ez * ez), h = l[i + 2] + (l[i + 5] - l[i + 2]) * t; // not hypot, which is slow
      if (d < FREE && Math.abs(h - y) < apart && (!best || d < best.d)) best = { d, y: h };
    }
    return best;
  }
}

/** One car road of a chunk: its middle, and tables every STEP metres of its height and of how much it is its own (0 where it meets things made by hand). */
interface Lane { p: number[]; s: Float64Array; half: number; core: number; reach: number; weight: number; y: Float32Array; own: Float32Array }

/** The car roads of one chunk, as heights. */
export class Bed {
  private readonly lanes: Lane[] = [];
  private readonly cells = new Map<number, number[]>(); // lane, segment
  private readonly seen: Float64Array; private readonly at: Float64Array; /** Metres a place lies past the end of a road, 0 beside it. */ private readonly past: Float64Array;

  /** `rails` are those of street track. */
  constructor(roads: readonly Road[], private readonly rails?: Rails, /** STOPS: the land kept low round the metro's platforms. */ private readonly shelves?: Shelves) {
    for (const r of roads) {
      if (!r.h || r.h.length < 4 || r.p.length < 4 || (r.t && !driven(r as ChunkData['roads'][number]))) continue; // the roads cars drive on, as the game has them (a chunk's streets are those already)
      const n = r.p.length / 2, s = new Float64Array(n);
      for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(r.p[i * 2] - r.p[i * 2 - 2], r.p[i * 2 + 1] - r.p[i * 2 - 1]);
      const length = s[n - 1], m = Math.max(2, Math.ceil(length / STEP) + 1), y = new Float32Array(m), own = new Float32Array(m);
      // The profile, between the heights stored.
      for (let k = 0, q = 0; k < m; k++) {
        const t = Math.min(length, k * STEP) * 10;
        while (q + 4 < r.h.length && r.h[q + 2] < t) q += 2;
        const a = r.h[q], b = r.h[q + 2] ?? a, f = b > a ? Math.max(0, Math.min(1, (t - a) / (b - a))) : 0;
        y[k] = (r.h[q + 1] + ((r.h[q + 3] ?? r.h[q + 1]) - r.h[q + 1]) * f) / 100;
      }
      // Where it runs onto a deck or into things made by hand, it comes back to the land over RETURN metres.
      const point = (k: number): [number, number, number, number] => {
        const t = Math.min(length, k * STEP); let i = 1; while (i < n - 1 && s[i] < t) i++;
        const f = (t - s[i - 1]) / (s[i] - s[i - 1] || 1), dx = r.p[i * 2] - r.p[i * 2 - 2], dz = r.p[i * 2 + 1] - r.p[i * 2 - 1];
        return [r.p[i * 2 - 2] + dx * f, r.p[i * 2 - 1] + dz * f, dx, dz];
      };
      const sunk = placed(y, m, point);
      const mine = new Float32Array(m);
      for (let k = 0; k < m; k++) { const [x, z, dx, dz] = point(k); mine[k] = streetHeight(x, z, dx, dz) !== undefined ? 0 : free(x, z); }
      for (let k = 0; k < m; k++) {
        let o = mine[k];
        for (let j = Math.max(0, k - RETURN / STEP); j <= Math.min(m - 1, k + RETURN / STEP) && o > 0; j++) o = Math.min(o, Math.max(mine[j], Math.abs(j - k) * STEP / RETURN));
        own[k] = o;
      }
      if (sunk) for (let k = 0; k < m; k++) if (sunk[k]) own[k] = 0; // STOPS: on the floor of a cutting, whose walls hold up the land beside it
      const half = r.w / 2, core = half + SHOULDER, reach = Math.min(REACH, core + STEEPEST);
      const lane = this.lanes.length;
      this.lanes.push({ p: r.p, s, half, core, reach, weight: (r.w / 6) ** 4, y, own });
      for (let i = 1; i < n; i++) {
        const ax = r.p[i * 2 - 2], az = r.p[i * 2 - 1], bx = r.p[i * 2], bz = r.p[i * 2 + 1];
        for (let a = Math.floor((Math.min(ax, bx) - reach) / CELL); a <= Math.floor((Math.max(ax, bx) + reach) / CELL); a++)
          for (let b = Math.floor((Math.min(az, bz) - reach) / CELL); b <= Math.floor((Math.max(az, bz) + reach) / CELL); b++) { const l = this.cells.get(key(a, b)); if (l) l.push(lane, i); else this.cells.set(key(a, b), [lane, i]); }
      }
    }
    this.seen = new Float64Array(this.lanes.length).fill(Infinity); this.at = new Float64Array(this.lanes.length); this.past = new Float64Array(this.lanes.length);
  }

  /** The roads near a place: how wide, how far, and how high each wants to be there. */
  near(x: number, z: number): { w: number; d: number; y: number; own: number }[] {
    const out: { w: number; d: number; y: number; own: number }[] = [];
    this.lanes.forEach((r) => {
      let d = Infinity, at = 0;
      for (let q = 1; q < r.s.length; q++) { const ax = r.p[q * 2 - 2], az = r.p[q * 2 - 1], ux = r.p[q * 2] - ax, uz = r.p[q * 2 + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))), e = Math.hypot(ax + ux * t - x, az + uz * t - z); if (e < d) { d = e; at = r.s[q - 1] + (r.s[q] - r.s[q - 1]) * t; } }
      if (d >= r.reach) return;
      const f = at / STEP, i = Math.min(r.y.length - 2, Math.floor(f)), u = Math.min(1, f - i);
      out.push({ w: r.half * 2, d, y: r.y[i] + (r.y[i + 1] - r.y[i]) * u, own: r.own[i] + (r.own[i + 1] - r.own[i]) * u });
    });
    return out;
  }

  private folds: { cells: Map<number, number[]>; segs: number[] } | undefined;
  private stamp = 0;
  private stamps = new Uint32Array(0);
  /** Whether any road reaches the square of CELL metres a place is in. */
  reaches(x: number, z: number): boolean {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = key(i, j); let r = this.reached.get(k);
    if (r === undefined) {
      // As near as a road's reach to the square, and not just to the box round one of its pieces.
      const l = this.cells.get(k) ?? [], cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL; r = false;
      for (let q = 0; q < l.length && !r; q += 2) {
        const { p, reach } = this.lanes[l[q]], s = l[q + 1], ax = p[s * 2 - 2], az = p[s * 2 - 1], ux = p[s * 2] - ax, uz = p[s * 2 + 1] - az;
        const t = Math.max(0, Math.min(1, ((cx - ax) * ux + (cz - az) * uz) / (ux * ux + uz * uz || 1)));
        r = Math.hypot(ax + ux * t - cx, az + uz * t - cz) < reach + CELL * 0.75;
      }
      r ||= !!this.shelves?.reaches(x, z);
      this.reached.set(k, r);
    }
    return r;
  }
  private reached = new Map<number, boolean>();
  /**
   * The lines along which the land bends where the roads cut or fill it more than `least` metres: the edges of each road's shoulders, round
   * its ends, and the foot of its banks where they are high, as segments ax, az, bx, bz that cross the box x0, z0, x1, z1. `grid(x, z)` is the
   * land without the roads. The same segments for everyone who asks, so that squares of ground cut along them meet (street/laid.ts).
   */
  creases(x0: number, z0: number, x1: number, z1: number, grid: (x: number, z: number) => number, least: number): number[] {
    // In a place with finer land of its own the roads lie on that (placed), and bend that.
    const under = (x: number, z: number): number => { const h = grid(x, z); return placeAt(x, z)?.surface(x, z, h) ?? h; };
    if (!this.folds) {
      const cells = new Map<number, number[]>(), segs: number[] = [];
      const put = (line: number[]): void => {
        const l = simplify(line, KINK);
        for (let i = 2; i < l.length; i += 2) {
          const ax = l[i - 2], az = l[i - 1], bx = l[i], bz = l[i + 1], q = segs.length;
          segs.push(ax, az, bx, bz);
          for (let a = Math.floor(Math.min(ax, bx) / CELL); a <= Math.floor(Math.max(ax, bx) / CELL); a++) for (let b = Math.floor(Math.min(az, bz) / CELL); b <= Math.floor(Math.max(az, bz) / CELL); b++) { const c = cells.get(key(a, b)); if (c) c.push(q); else cells.set(key(a, b), [q]); }
        }
      };
      // Where roads meet end to end, neither ends there.
      const ends = new Map<number, number>(), end = (x: number, z: number): number => key(Math.round(x), Math.round(z));
      for (const r of this.lanes) for (const i of [0, r.s.length - 1]) { const k = end(r.p[i * 2], r.p[i * 2 + 1]); ends.set(k, (ends.get(k) ?? 0) + 1); }
      const joined = (x: number, z: number): boolean => { let c = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) c += ends.get(end(x + a, z + b)) ?? 0; return c > 1; };
      for (const r of this.lanes) {
        const n = r.s.length; if (n < 2) continue;
        const at = (t: number, k: Float32Array): number => { const f = Math.min(t, r.s[n - 1]) / STEP, i = Math.min(k.length - 2, Math.floor(f)); return k[i] + (k[i + 1] - k[i]) * Math.min(1, Math.max(0, f - i)); };
        // Each piece's way across, and how far the road lies from the land on either side at each point and halfway along each piece.
        const nx = new Float64Array(n), nz = new Float64Array(n), off = [new Float64Array(n), new Float64Array(n)], mid = [new Float64Array(n), new Float64Array(n)];
        for (let i = 1; i < n; i++) { const dx = r.p[i * 2] - r.p[i * 2 - 2], dz = r.p[i * 2 + 1] - r.p[i * 2 - 1], l = Math.hypot(dx, dz) || 1; nx[i] = -dz / l; nz[i] = dx / l; }
        nx[0] = nx[1]; nz[0] = nz[1];
        const gap = (x: number, z: number, ux: number, uz: number, y: number, own: number, k: number): number => {
          let o = 0; for (const d of [0, r.half, r.core]) o = Math.max(o, Math.abs(y - under(x + ux * d * (k ? -1 : 1), z + uz * d * (k ? -1 : 1))));
          return o * own;
        };
        for (let i = 0; i < n; i++) {
          const ux = nx[Math.max(1, i)], uz = nz[Math.max(1, i)], y = at(r.s[i], r.y), own = at(r.s[i], r.own);
          for (const k of [0, 1]) off[k][i] = gap(r.p[i * 2], r.p[i * 2 + 1], ux, uz, y, own, k);
          if (i) { const t = (r.s[i - 1] + r.s[i]) / 2, ym = at(t, r.y), om = at(t, r.own), mx = (r.p[i * 2 - 2] + r.p[i * 2]) / 2, mz = (r.p[i * 2 - 1] + r.p[i * 2 + 1]) / 2; for (const k of [0, 1]) mid[k][i] = gap(mx, mz, ux, uz, ym, om, k); }
        }
        // The pieces that move the land enough, and a piece more either way.
        const pieceOff = (i: number, k: number): number => Math.max(off[k][i - 1], off[k][i], mid[k][i]);
        const runs = (more: number, k: number[]): [number, number][] => {
          const on = new Uint8Array(n + 1), out: [number, number][] = [];
          for (let i = 1; i < n; i++) if (k.some((q) => pieceOff(i, q) > more)) for (let j = Math.max(1, i - 1); j <= Math.min(n - 1, i + 1); j++) on[j] = 1;
          for (let i = 1; i < n; i++) { if (!on[i]) continue; let j = i; while (j + 1 < n && on[j + 1]) j++; out.push([i - 1, j]); i = j; }
          return out;
        };
        /** The line at o metres to one side (1 left, -1 right) from point a to b, its corners mitred. */
        const side = (a: number, b: number, o: (i: number) => number, sign: number): number[] => {
          const l: number[] = [];
          for (let i = a; i <= b; i++) {
            let mx: number, mz: number;
            if (i === a || i === b) { const q = i === a ? a + 1 : b; mx = nx[q]; mz = nz[q]; } // the piece it ends
            else { const sx = nx[i] + nx[i + 1], sz = nz[i] + nz[i + 1], sl = Math.hypot(sx, sz) || 1, c = Math.max(0.5, (sx * nx[i] + sz * nz[i]) / sl); mx = sx / sl / c; mz = sz / sl / c; }
            l.push(r.p[i * 2] + mx * o(i) * sign, r.p[i * 2 + 1] + mz * o(i) * sign);
          }
          return l;
        };
        /** Round the end at point i, at o metres, from one side to the other; `out` is 1 past the last point, -1 before the first. */
        const cap = (i: number, o: number, out: number): number[] => {
          const q = out > 0 ? i : i + 1, ux = nz[q] * out, uz = -nx[q] * out, l: number[] = []; // along the road, outwards
          for (let a = 0; a <= 4; a++) { const t = (Math.PI / 4) * a, c = Math.cos(t), sn = Math.sin(t); l.push(r.p[i * 2] + (nx[q] * c + ux * sn) * o, r.p[i * 2 + 1] + (nz[q] * c + uz * sn) * o); }
          return l;
        };
        for (const [a, b] of runs(least, [0, 1])) {
          put(side(a, b, () => r.core, 1)); put(side(a, b, () => r.core, -1));
          for (const [i, out] of [[a, -1], [b, 1]] as const) if ((i === 0 || i === n - 1) && !joined(r.p[i * 2], r.p[i * 2 + 1])) put(cap(i, r.core, out));
        }
        // Beside rails that lie lower it has no shoulder: the land goes down from the very edge of the carriageway, which would else hang down with it (Voksenlia).
        if (this.rails) for (const k of [0, 1]) {
          const low = (i: number, x: number, z: number, y: number): boolean => { const q = Math.max(1, i), o = (r.half + 0.2) * (k ? -1 : 1), c = this.rails!.cap(x + nx[q] * o, z + nz[q] * o); return c !== undefined && y - c > DROP; };
          const on = new Uint8Array(n + 1);
          for (let i = 1; i < n; i++) if (low(i, r.p[i * 2 - 2], r.p[i * 2 - 1], at(r.s[i - 1], r.y)) || low(i, (r.p[i * 2 - 2] + r.p[i * 2]) / 2, (r.p[i * 2 - 1] + r.p[i * 2 + 1]) / 2, at((r.s[i - 1] + r.s[i]) / 2, r.y)) || low(i, r.p[i * 2], r.p[i * 2 + 1], at(r.s[i], r.y))) for (let q = Math.max(1, i - 1); q <= Math.min(n - 1, i + 1); q++) on[q] = 1;
          for (let i = 1; i < n; i++) { if (!on[i]) continue; const a = i - 1; while (on[i + 1]) i++; for (const out of [KERB / 2, KERB + FOOT]) put(side(a, i, () => r.half + out, k ? -1 : 1)); }
        }
        // The foot of a bank, where a plane from the shoulder to the land would miss it by more than a little.
        for (const k of [0, 1]) for (const [a, b] of runs(TALL, [k])) put(side(a, b, (i) => r.core + Math.max(BANK, Math.min(r.reach - r.core, off[k][i] * SPREAD)), k ? -1 : 1));
      }
      this.folds = { cells, segs };
    }
    const { cells, segs } = this.folds, out: number[] = this.shelves?.creases(x0, z0, x1, z1) ?? [], stamp = ++this.stamp;
    if (this.stamps.length < segs.length / 4) this.stamps = new Uint32Array(segs.length / 4);
    for (let a = Math.floor(x0 / CELL - 1e-9); a <= Math.floor(x1 / CELL + 1e-9); a++) for (let b = Math.floor(z0 / CELL - 1e-9); b <= Math.floor(z1 / CELL + 1e-9); b++) {
      const c = cells.get(key(a, b)); if (!c) continue;
      for (const q of c) {
        if (this.stamps[q / 4] === stamp) continue; this.stamps[q / 4] = stamp;
        if (crosses(segs[q], segs[q + 1], segs[q + 2], segs[q + 3], x0, z0, x1, z1)) out.push(segs[q], segs[q + 1], segs[q + 2], segs[q + 3]);
      }
    }
    // STOPS: and beside rails that a road's bank would have buried.
    if (this.rails) for (let a = Math.floor(x0 / CELL - 1e-9); a <= Math.floor(x1 / CELL + 1e-9); a++) for (let b = Math.floor(z0 / CELL - 1e-9); b <= Math.floor(z1 / CELL + 1e-9); b++) {
      const l = this.rails.beside(a, b);
      for (let i = 0; i < l.length; i += 4) {
        const [ax, az, bx, bz] = [l[i], l[i + 1], l[i + 2], l[i + 3]]; if (!crosses(ax, az, bx, bz, x0, z0, x1, z1)) continue;
        const id = `${ax},${az},${bx}`; let on = this.held.get(id);
        if (on === undefined) { on = false; for (const f of [0, 0.5, 1]) { const x = ax + (bx - ax) * f, z = az + (bz - az) * f; this.roads(x, z, under(x, z)); on ||= this.kept > least; } this.held.set(id, on); }
        if (on && !out.some((v, q) => q % 4 === 0 && v === ax && out[q + 1] === az && out[q + 2] === bx)) out.push(ax, az, bx, bz);
      }
    }
    return out;
  }
  /** Whether rails lie so near a box that they may keep the land in it down. */
  track(x0: number, z0: number, x1: number, z1: number): boolean { return !!this.rails && [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].some(([x, z]) => this.rails!.about(x, z)); }
  /** The lines CLEAR metres to either side of the rails that cross a box, and the places along the rails in it (Rails.tops). */
  flanks(x0: number, z0: number, x1: number, z1: number): number[] {
    const out: number[] = [];
    if (this.rails) for (let a = Math.floor(x0 / CELL - 1e-9); a <= Math.floor(x1 / CELL + 1e-9); a++) for (let b = Math.floor(z0 / CELL - 1e-9); b <= Math.floor(z1 / CELL + 1e-9); b++) {
      const l = this.rails.beside(a, b); for (let i = 0; i < l.length; i += 4) if (crosses(l[i], l[i + 1], l[i + 2], l[i + 3], x0, z0, x1, z1)) out.push(l[i], l[i + 1], l[i + 2], l[i + 3]);
    }
    return out;
  }
  tops(x0: number, z0: number, x1: number, z1: number): number[] {
    const out: number[] = [];
    if (this.rails) for (let a = Math.floor(x0 / CELL + 1e-9); a <= Math.floor(x1 / CELL - 1e-9); a++) for (let b = Math.floor(z0 / CELL + 1e-9); b <= Math.floor(z1 / CELL - 1e-9); b++) {
      const l = this.rails.tops(a, b); for (let i = 0; i < l.length; i += 6) if (l[i] > x0 && l[i] < x1 && l[i + 1] > z0 && l[i + 1] < z1) out.push(l[i], l[i + 1], l[i + 2], l[i + 3], l[i + 4], l[i + 5]);
    }
    return out;
  }
  /** STOPS: which of those lines matter, and by how much the rails kept the land down at the place last asked for the height of. */
  private readonly held = new Map<string, boolean>();
  private kept = 0;

  /** Whether the place last asked for the height of lies on a road or its shoulders, where the road is all its own. */
  inside = false;
  /** STOPS: whether that place lies under a metro platform or within the wall behind it, where the land goes straight up. */
  get sheer(): boolean { return this.capped && !!this.shelves?.close; }
  private capped = false;
  /** STOPS: whether a metro platform's land reaches the square a place is in. */
  station(x: number, z: number): boolean { return !!this.shelves?.reaches(x, z); }
  /** STOPS: the lines along which the land beside platforms bends that touch a box. */
  shelf(x0: number, z0: number, x1: number, z1: number): readonly number[] { return this.shelves?.creases(x0, z0, x1, z1) ?? []; }
  /** The height of the land at a place with the roads in it, where `land` is its height without them. */
  height(x: number, z: number, land: number): number {
    const h = this.roads(x, z, land), cap = this.shelves?.cap(x, z);
    this.capped = cap !== undefined;
    if (cap === undefined) return h;
    // STOPS: a platform keeps the land down, but a road keeps its own height, and beside the platform the land it runs on up to a bridge too.
    const under = this.shelves!.under, own = under ? this.paved : Math.max(this.most, this.beside); // under it only a road's own carriageway counts, not its shoulders: a wall holds them up (build.ts)
    this.inside ||= under;
    return h > cap ? cap + (h - cap) * own : h;
  }
  /** How much of the place last asked for the height of is a road's, 0 to 1. */
  private most = 0;
  /** The same, but also where the road gives way to a bridge or to things made by hand. */
  private beside = 0;
  /** The same on a carriageway, and nothing beside it. */
  private paved = 0;
  private roads(x: number, z: number, land: number): number {
    this.most = 0; this.beside = 0; this.paved = 0; this.kept = 0;
    const l = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    this.inside = false;
    // By the rails the land lies no higher than a bank would: its squares, 5 or 10 m wide, may slope over them.
    if (this.rails) { const c = this.rails.cap(x, z); if (c !== undefined && land > c) land = c; this.inside = this.rails.close; }
    if (!l) return land;
    const { lanes, seen, at, past } = this, used: number[] = [];
    for (let i = 0; i < l.length; i += 2) {
      const k = l[i], q = l[i + 1], { p, s } = lanes[k], ax = p[q * 2 - 2], az = p[q * 2 - 1], ux = p[q * 2] - ax, uz = p[q * 2 + 1] - az;
      const f = ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1), t = Math.max(0, Math.min(1, f)), ex = ax + ux * t - x, ez = az + uz * t - z, d = Math.sqrt(ex * ex + ez * ez);
      if (seen[k] === Infinity) used.push(k);
      if (d < seen[k]) { seen[k] = d; at[k] = s[q - 1] + (s[q] - s[q - 1]) * t; past[k] = (f < 0 && q === 1) || (f > 1 && q === s.length - 1) ? Math.abs(f - t) * (s[q] - s[q - 1]) : 0; }
    }
    // Each road wants its own height out to its shoulders, and less so down its bank; where several do, the wider and the nearer count most.
    let sum = 0, weights = 0, most = 0;
    for (const k of used) {
      const r = lanes[k], d = seen[k]; seen[k] = Infinity;
      if (d >= r.reach) continue;
      const f = at[k] / STEP, i = Math.min(r.y.length - 2, Math.floor(f)), u = Math.min(1, f - i), y = r.y[i] + (r.y[i + 1] - r.y[i]) * u, own = r.own[i] + (r.own[i + 1] - r.own[i]) * u;
      const bank = Math.max(BANK, Math.min(r.reach - r.core, Math.abs(y - land) * SPREAD)), full = smooth((r.core + bank - d) / bank), w = full * own; this.beside = Math.max(this.beside, full);
      if (w <= 0) continue;
      // Past its end it is off the road: the end of a wide road, level all round, made a step in a narrower one that goes on from there.
      const e = Math.max(0, d - r.half, past[k]), v = w * Math.exp(-FADE * e) * (1 + (r.weight - 1) * Math.exp(-WIDE * e));
      sum += v * y; weights += v; most = Math.max(most, w); if (d < r.half + KERB) this.paved = Math.max(this.paved, w);
    }
    if (!weights) { this.rails?.cap(x, z); this.inside = !!this.rails?.close; return land; } // by the rails the land is drawn as closely as on a road
    this.inside = most > 0.999; this.most = most;
    let h = land + (sum / weights - land) * most * free(x, z);
    // Street track keeps its own height, and the road meets it.
    const rail = this.rails?.near(x, z, h, this.paved > 0 ? APART : BESIDE); // beside the carriageway also where the road dives under the rails further on (Bestumveien at Furulund)
    if (rail) h += (rail.y - h) * smooth((FREE - rail.d) / (FREE - RAIL)) * most;
    // STOPS: and beside its carriageway it does not bury rails that lie lower.
    if (this.paved < 1) { const c = this.rails?.cap(x, z); this.inside ||= !!this.rails?.close; if (h > land && c !== undefined && h > c) { const t = Math.max(land, c), was = h; h = t + (h - t) * this.paved; this.kept = was - h; } }
    return h;
  }
}

/** Metres either way that a road is smoothed over in a place with land of its own, as tools/roadbed.mjs does with the map's, and how much more a spot on the floor of a cutting counts. */
const HALF = 24, PIN = 40, EDGE = 10, /** And metres of a cutting that the ends of a deck may leave open under a road that goes over it. */ AJAR = 3;
/** Whether a road goes over a path in a cutting, and not down into it: more across than along it, and well above its floor. */
const across = ({ cut, s, y }: { cut: Cut; s: number; y: number }, [, , dx, dz]: readonly number[], road: number): boolean => {
  if (cut.plan.kind !== 'path' || road - y < 1) return false;
  const q = cut.deck.at(s); return Math.abs(q.dx * dx + q.dz * dz) < 0.75 * Math.hypot(dx, dz);
};
/**
 * Where a road runs through a place with finer land of its own (land.ts), it lies on that land, smoothed along it, and on the floor of any
 * cutting it runs into, but where a deck takes it over the cutting it lies as high as the deck, so that the land meets the bridge (STOPS). The map's profile is for the map's land. It changes from one to the other over the EDGE metres in which that land
 * meets the map's. It gives back which heights lie on such a floor. `y` is the profile every STEP metres, m long, `point(k)` where its k-th height is.
 */
function placed(y: Float32Array, m: number, point: (k: number) => readonly number[]): Uint8Array | undefined {
  const raw = Float64Array.from(y), pin = new Uint8Array(m), part = new Float32Array(m);
  let first = -1, last = -1;
  // How high the deck is where one takes it all the way over a cutting, and as far as that deck goes on either side, where a bank falls away
  // under it. A road that also runs on the floor beside the deck goes under it.
  const deck = new Float32Array(m).fill(NaN), high = (k: number): number => { const [x, z, dx, dz] = point(k); return streetHeight(x, z, dx, dz) ?? NaN; }, dug = (k: number): boolean => { const [x, z] = point(k); return !!placeAt(x, z)?.floor(x, z); };
  for (let k = 0; k < m; k++) {
    if (!dug(k)) continue;
    const a = k; let on = 0, last = NaN; while (k < m && dug(k)) { const y = high(k); if (y === y) on++; deck[k++] = y; }
    // A side road may end out on a deck that runs another way: up there if a deck lies over every bit of it.
    if (!on && (a === 0 || k === m)) for (let i = a; i < k; i++) { const [x, z] = point(i), y = streetHeight(x, z, 1, 0) ?? streetHeight(x, z, 0, 1) ?? streetHeight(x, z, 1, 1) ?? streetHeight(x, z, 1, -1); if (y !== undefined) { deck[i] = y; on++; } }
    if (!on || k - a - on > AJAR) { deck.fill(NaN, a, k); continue; }
    for (let i = a; i < k; i++) if (deck[i] === deck[i]) last = deck[i]; else deck[i] = last;
    for (let i = k - 1; i >= a; i--) if (deck[i] === deck[i]) last = deck[i]; else deck[i] = last;
    for (let i = a - 1, y; i >= 0 && (y = high(i)) === y; i--) deck[i] = y;
    for (let i = k, y; i < m && (y = high(i)) === y; i++) deck[i] = y;
  }
  for (let k = 0; k < m; k++) {
    const [x, z] = point(k), place = placeAt(x, z); if (!place) continue;
    const over = deck[k], cut = Number.isNaN(over) ? place.floor(x, z) : undefined, f = !cut ? (over === over ? { y: over } : undefined) : across(cut, point(k), y[k]) ? undefined : cut;
    for (const { box: b } of SITES) part[k] = Math.max(part[k], Math.min(EDGE, x - b[0], b[2] - x, z - b[1], b[3] - z) / EDGE); // where two such places overlap, a road out of the one is still in the other (STOPS)
    if (f) { raw[k] = f.y; pin[k] = 1; part[k] = 1; } else raw[k] = cut ? y[k] : place.surface(x, z, y[k]);
    if (first < 0) first = k; last = k;
  }
  if (first < 0) return undefined;
  const h = Math.round(HALF / STEP), from = Math.max(0, first - h), to = Math.min(m - 1, last + h), out = new Float64Array(m), weight = new Float64Array(m);
  for (let k = from; k <= to; k++) weight[k] = pin[k] ? PIN : 1;
  for (let round = 0; round < 3; round++) {
    for (let i = from; i <= to; i++) {
      let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, lo = Infinity, hi = -Infinity;
      for (let j = Math.max(from, i - h + 1); j <= Math.min(to, i + h - 1); j++) {
        const d = (j - i) * STEP, t = 1 - (Math.abs(d) / HALF) ** 3, v = t * t * t * weight[j];
        lo = Math.min(lo, raw[j]); hi = Math.max(hi, raw[j]); sw += v; sx += v * d; sy += v * raw[j]; sxx += v * d * d; sxy += v * d * raw[j];
      }
      const den = sw * sxx - sx * sx;
      out[i] = sw < 1e-3 ? raw[i] : Math.max(lo, Math.min(hi, den < sw * sw * 4 ? sy / sw : (sy * sxx - sx * sxy) / den));
    }
    // Kerbs, walls and cars count less the further they lie off the line, as in tools/roadbed.mjs.
    const r: number[] = []; for (let k = from; k <= to; k++) r.push(Math.abs(raw[k] - out[k])); r.sort((a, b) => a - b);
    const scale = Math.max(0.15, 6 * (r[Math.floor(r.length / 2)] ?? 0));
    for (let k = from; k <= to; k++) { const u = Math.abs(raw[k] - out[k]) / scale; weight[k] = pin[k] ? PIN : u < 1 ? (1 - u * u) ** 2 : 0; }
  }
  for (let k = first; k <= last; k++) { const v = Math.min(1, part[k] * 2); y[k] = y[k] + ((pin[k] ? raw[k] : out[k]) - y[k]) * v; }
  return pin.map((v, k) => (v && Number.isNaN(deck[k]) ? 1 : 0));
}

/** Metres a line along a road may stray from its curve, and how high a bank must be before its foot is a line of its own. */
const KINK = 0.15, TALL = 1;

/** A line x, z, x, z, … with the points that lie within `tolerance` of the line through their neighbours left out (Douglas–Peucker). */
function simplify(l: number[], tolerance: number): number[] {
  const n = l.length / 2; if (n < 3) return l;
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!, ax = l[a * 2], az = l[a * 2 + 1], dx = l[b * 2] - ax, dz = l[b * 2 + 1] - az, d = Math.hypot(dx, dz);
    let far = -1, most = tolerance;
    for (let i = a + 1; i < b; i++) { const e = d < 1e-9 ? Math.hypot(l[i * 2] - ax, l[i * 2 + 1] - az) : Math.abs((l[i * 2] - ax) * dz - (l[i * 2 + 1] - az) * dx) / d; if (e > most) { most = e; far = i; } }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  const out: number[] = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(l[i * 2], l[i * 2 + 1]);
  return out;
}

/** Whether the segment from (ax, az) to (bx, bz) touches the box x0, z0, x1, z1 (Liang–Barsky). */
function crosses(ax: number, az: number, bx: number, bz: number, x0: number, z0: number, x1: number, z1: number): boolean {
  let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az, e = 1e-9;
  for (const [p, q] of [[-dx, ax - x0 + e], [dx, x1 - ax + e], [-dz, az - z0 + e], [dz, z1 - az + e]]) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return false; continue; }
    const t = q / p; if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

let current: ((x: number, z: number) => Bed | undefined) | undefined;
/** The bed of the chunk a place is in, once pave() has been called (for street/laid.ts). */
export const bedAt = (x: number, z: number): Bed | undefined => current?.(x, z);

/** The beds of the chunks, made when first asked for. */
const beds = new WeakMap<readonly Road[], Bed>();
let rails: Rails | undefined;
/** The roads of chunks further off than the world has any, for the walls that are built there before it comes (metro/structures.ts): their tops lie on the land with the roads in it. */
const further: ((key: string) => readonly Road[] | undefined)[] = [];
export function lend(roads: (key: string) => readonly Road[] | undefined): void { further.push(roads); }
/**
 * Lays the roads into the land that land.ts gives: `roads(key)` is the list of roads of a chunk, as long as it is loaded.
 * The main thread, the worker that makes the ground and the tests each call it once.
 */
export function pave(net: Pick<NetworkData, 'edges' | 'chunkSize'>, roads: (key: string) => readonly Road[] | undefined): (x: number, z: number) => Bed | undefined {
  rails ??= new Rails(net); const shelves = shelvesOf(net);
  let li = NaN, lj = NaN, lb: Bed | undefined; // the last asked for, as most asks come from the chunk before
  const size = net.chunkSize, of = (x: number, z: number): Bed | undefined => {
    const i = Math.floor(x / size), j = Math.floor(z / size); if (i === li && j === lj && lb) return lb;
    const k = `${i}_${j}`; let list = roads(k); for (let n = 0; !list && n < further.length; n++) list = further[n](k);
    if (!list) return undefined;
    let b = beds.get(list); if (!b) beds.set(list, b = new Bed(list, rails, shelves));
    li = i; lj = j; lb = b;
    return b;
  };
  paving((x, z, h) => of(x, z)?.height(x, z, h) ?? h);
  current = of;
  return of;
}
