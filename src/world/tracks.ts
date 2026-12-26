import { suburban } from '../sim/rules';
import { platformOf } from '../sim/cars';
import { Kind } from '../shade/lamps';
import { Lit } from '../shade/lamplit';
import type { EdgeData, NetworkData, StopSite } from '../map';
import { inside } from './index2d';
import type { Platform } from './stops/layout';
import { yard } from './areas/oslos/plan';
import { inBox as sinsen } from './areas/sinsen/land';
import { deckHeight } from './decks';
import { buried, roof, placeAt } from './land';
import { Cutting } from './metro/cutting';
import { Bank } from './metro/bank';
import { buffers, DERAILERS, drawBuffers, drawDerailer } from './metro/tramstops';
import { cover, sides as sidesOf, type Shell, type Side } from './areas/undergrounds/shells';
import { holes as cuts } from './areas/undergrounds/laid';
import { laid } from './areas/undergrounds/plans';
import { Mesher, rgb, type Part, type RGB, type SignalPost, type Switch, type Vec } from './mesh';
import { onBridge as overMouth } from './structures/mouth/plan';
import { lidded } from './structures/west/land';

export const WIRE = 5.6, GAUGE = 1.435;
/** Where a tram's tube is lower than the rest under a metro track, as in the Øraker tunnel: the height of its roof by place, for the wire and the camera behind (camera/tunnel.ts). knowLowTubes fills it in. */
const lowTubes = new Map<number, { x: number; z: number; roof: number }[]>();
/**
 * How high the roof of each tram tunnel is over its rails where tracks in the open pass over it (the Øraker tunnel, under Kolsåsbanen): all of it
 * as low as it must be under their ballast, so that it lies under the land. By edge; worked out once for a network, for whoever draws, films or
 * raises a pantograph in it.
 */
const lowRoofs = new WeakMap<object, Map<number, number>>();
export function knowLowTubes(net: Pick<NetworkData, 'edges'>): Map<number, number> {
  let out = lowRoofs.get(net.edges);
  if (!out) {
    lowRoofs.set(net.edges, out = new Map());
    for (const [edge, e] of net.edges.entries()) {
      if (!e.tunnel || e.third) continue;
      const n = e.y.length, xs = e.p.filter((_, i) => i % 2 === 0), zs = e.p.filter((_, i) => i % 2 === 1), box = [Math.min(...xs) - 5, Math.min(...zs) - 5, Math.max(...xs) + 5, Math.max(...zs) + 5];
      let least = Infinity;
      for (const f of net.edges) if (!f.tunnel) for (let m = 0; m < f.y.length; m++) {
        const x = f.p[m * 2], z = f.p[m * 2 + 1]; if (x < box[0] || x > box[2] || z < box[1] || z > box[3]) continue;
        for (let i = 0; i < n; i++) {
          const up = f.y[m] - e.y[i]; if (up <= 4 || up >= 9 || up >= least || Math.abs(x - xs[i]) > 5 || Math.abs(z - zs[i]) > 5) continue;
          const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = xs[b] - xs[a], dz = zs[b] - zs[a], l = Math.hypot(dx, dz) || 1, ux = x - xs[i], uz = z - zs[i];
          if (Math.abs(ux * dx + uz * dz) / l < 2.2 && Math.abs(uz * dx - ux * dz) / l < 4.4) least = up;
        }
      }
      if (least < Infinity) out.set(edge, Math.max(LOWEST, Math.min(CEILING, least - 1.15)));
    }
  }
  lowTubes.clear();
  for (const [edge, roof] of out) net.edges[edge].y.forEach((y, i) => { const { p } = net.edges[edge]; push(lowTubes, cell(p[i * 2], p[i * 2 + 1]), { x: p[i * 2], z: p[i * 2 + 1], roof: y + roof }); });
  return out;
}
export function lowTube(x: number, z: number, y: number): number | undefined {
  let near = 1.6, top: number | undefined;
  if (lowTubes.size) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of lowTubes.get(cell(x + a * 10, z + b * 10)) ?? []) {
    const d = Math.hypot(q.x - x, q.z - z); if (d < near && q.roof > y && q.roof < y + CEILING) { near = d; top = q.roof; }
  }
  return top;
}
/** How high the wire hangs over the rails, which climb `rise` a metre here: lower under low bridges and in tunnels, and gently down to them, so that it starts to sink 16 m before. */
export function wireOver(p: Pose, rise = 0): number {
  let low = WIRE;
  for (let d = -16; d <= 16; d += 2) {
    const y = p.y + rise * d, x = p.x + p.dx * d, z = p.z + p.dz * d, r = roof(x, z, y + 2) ?? lowTube(x, z, y); if (r === undefined) continue;
    const under = r - y - 0.12; low = Math.min(low, under + Math.max(0, Math.abs(d) - 2) * Math.max(0.03, (WIRE - under) / 14));
  }
  return low;
}
/** Nothing may stand closer than this to the middle of any track. */
export const CLEAR = 2.1;
const BLADE = 7; // metres of moving rail at points
/** Vertices per cross-section of a rail; numbers 2 and 3 are its running surface. */
export const RAIL = 6;
export const CEILING = 6.3, LID = 6.9;
/** The lowest roof of a metro tube over its rails where the land lies shallow over it: room for an MX3000, 3.72 m high, with a little to spare. */
export const LOWEST = 4.4;
/**
 * The roof of a metro tube with land `g` metres over its rails, where it goes a hand's breadth under LOWEST: that is all it takes to stay under
 * a street, as at the mouth at Røa, rather than a heap of earth on it. Else undefined. The camera underground asks too (camera/tunnel.ts).
 */
export const squeezed = (g: number): number | undefined => { const v = g - (LID - CEILING) - 0.18; return v < LOWEST && v >= LOWEST - 0.2 ? v : undefined; };

const STEEL = rgb('#4b5157'), DARK = rgb('#15181a'), RUST = rgb('#5d4a3e'), SHINE = rgb('#c3c8cc');
/** The outside of tubes, decks and portals. */
export const CONCRETE = rgb('#9b978f');
const SHADE = rgb('#6f6c67'), DECK = rgb('#77746f'), LAMP = rgb('#fff1cf'), BLADE_ON = rgb('#f1f4f6'), BLADE_OFF = rgb('#7d858b');
/** The metro's own track: ballast, the sleepers seen as one band, the yellow cover of the third rail, and the tiled walls of its stations. */
const BALLAST = rgb('#7d756a'), SLEEPERS = rgb('#6a645b'), COVER = rgb('#bfae6c'), TILES = rgb('#cfcabd'), BAND = rgb('#2f5a8a');
/** The top of the ballast under the metro's rails, just over the ground beside them (BED in tools/world.mjs), and the floor of its tunnels. */
const BED = 0.015, FLOOR = -0.35;
/** Earth heaped over a tube where the land lies lower, as far as HEAP metres in from a portal: it slopes down from 0.3 m over the lid, 1 in 1.5, at most 8 m out. */
export const EARTH = rgb('#6f9350');
/** The earth over a tube, which lies in the middle of the land: as that comes out with its grain (ground.ts). */
export const TURF = rgb('#869663');
const HEAP = 80;
/** A hall over a metro platform underground: the side of the track it lies on, and from where to where along the edge (from node a). */
interface Hall { from: number; to: number; side: 1 | -1; w: number; end: boolean }

export interface Pose { x: number; y: number; z: number; dx: number; dz: number }
/** Samples from..to (inclusive) of one edge. */
export interface Run { edge: number; from: number; to: number }
interface Sign { edge: number; s: number; dir: 1 | -1; v: number }

/** Nybrua (x and z from and to) is wider than its tracks; its railings are drawn in areas/lokka/street.ts. */
const NYBRUA = [1724, 60, 1762, 98];
/** On Geitabru over the railway the street lies beside the tracks on the same bridge: see areas/oslos/plan.ts. */
const GEITABRU = [2155, 1580, 2205, 1645];
export interface Surroundings { road(x: number, z: number): boolean; /** `least` leaves out lower ones. */ building(x: number, z: number, least?: number): boolean; height(x: number, z: number): number; /** The land as its triangles lie, where that differs from `height`: up to a metre on a steep bank. */ drawn?(x: number, z: number): number }

/** Points all over the platforms as they get built, for the constructor below: x, z, the height of the rails, and 1 for the metro's underground. */
export const platformPoints = (platforms: Platform[]): number[] => platforms.flatMap((p) => p.runs.flat().map((s) => ({ ...s, deep: p.deep ? 1 : 0 }))).flatMap((s) => {
  const out: number[] = [];
  for (let r = s.e; r < s.w + 1; r += 1) { const q = Math.min(r, s.w); out.push(s.x + s.nx * q, s.z + s.nz * q, s.y, s.deep); }
  return out;
}).concat(platforms.flatMap((p) => p.items.filter((i) => i.house)).flatMap((i) => { // and over the houses behind them
  const out: number[] = [];
  for (let r = -i.across / 2; r < i.across / 2 + 1; r += 1) for (let q = -i.along / 2; q < i.along / 2 + 1; q += 1) { const a = i.r + Math.min(r, i.across / 2), b = Math.min(q, i.along / 2); out.push(i.x + i.nx * a + i.tx * b, i.z + i.nz * a + i.tz * b, i.y, 0); }
  return out;
}));

/** Everything about the railway that can be worked out once from network.json, sorted by chunk. */
export class Tracks {
  /** Pieces of track drawn with a chunk: each lies in exactly one. */
  readonly runs = new Map<string, Run[]>();
  /** Pieces within a few metres of a chunk, for painting the ground. */
  readonly touching = new Map<string, Run[]>();
  readonly switches = new Map<string, Switch[]>();
  private readonly signs = new Map<string, Sign[]>();
  private readonly signals = new Map<string, number[]>();
  private readonly poles = new Map<string, { edge: number; s: number }[]>();
  /** Where rails end at buffers. */
  private readonly blunt: ReturnType<typeof buffers>;
  private readonly segments = new Map<number, number[]>(); // 10 m cells -> edge, sample pairs
  private readonly platforms = new Map<number, number[]>();
  private readonly step: number[];
  /** Rails replaced by blades: per edge end, [left, right] seen from node a to b. */
  private readonly bladed = new Map<number, { a: [boolean, boolean]; b: [boolean, boolean] }>();
  /** The halls of the metro's stations underground, by edge. */
  private readonly halls = new Map<number, Hall[]>();
  /** What each tunnel is like piece by piece, worked out when it is first drawn or met by another. */
  private readonly tubes = new Map<number, Tube>();
  private readonly sides = new Map<string, Side[]>();
  /** Where the metro's track lies in a cutting between walls. */
  readonly cutting: Cutting;
  /** The bank of the trams' own track at Bekkestua. */
  readonly bank: Bank;
  /** Holes in the ground over the ways up from the metro's halls. */
  private readonly wells: number[][];

  /**
   * Places others have taken, as x, z pairs: `posts` put up elsewhere, and points all over the platforms, closer than 1.5 m.
   * Without the latter, platforms are taken to be 4 m wide.
   */
  /** The roofs of the trams' tubes that are lower than the rest. */
  private readonly low: ReadonlyMap<number, number>;

  constructor(readonly net: NetworkData, private readonly posts: number[] = [], platforms?: number[]) {
    const size = net.chunkSize, add = <T>(m: Map<string, T[]>, x: number, z: number, v: T) => push(m, `${Math.floor(x / size)}_${Math.floor(z / size)}`, v);
    this.step = net.edges.map((e) => e.length / (e.y.length - 1));
    this.cutting = new Cutting(net); this.bank = new Bank(net);
    this.wells = laid(net).flatMap((u) => cuts(u.strips));
    net.edges.forEach((e, edge) => {
      for (let i = 1; i < e.y.length; i++) {
        const x = (e.p[i * 2] + e.p[i * 2 - 2]) / 2, z = (e.p[i * 2 + 1] + e.p[i * 2 - 1]) / 2;
        push(this.segments, cell(x, z), edge, i);
        extend(this.runs, `${Math.floor(x / size)}_${Math.floor(z / size)}`, edge, i);
        for (const a of new Set([Math.floor((x - 8) / size), Math.floor((x + 8) / size)])) {
          for (const b of new Set([Math.floor((z - 8) / size), Math.floor((z + 8) / size)])) extend(this.touching, `${a}_${b}`, edge, i);
        }
      }
      for (let s = Math.min(15, e.length / 2); e.length > 16 && s < e.length; s += 32) {
        const p = this.pose(edge, s);
        // Depot yards have their own masts: see src/world/depots.ts.
        if (!e.depot || !net.depots.some((d) => d.area && inside(p.x, p.z, d.area))) add(this.poles, p.x, p.z, { edge, s });
      }
    });
    this.blunt = buffers(net);
    this.low = knowLowTubes(net);
    for (let i = 0; platforms && i < platforms.length; i += 4) push(this.platforms, cell(platforms[i], platforms[i + 1]), ...platforms.slice(i, i + 4));
    if (!platforms) for (const s of net.stops) {
      for (let at = s.from; at <= s.to + 1; at += 2) {
        const p = this.pose(s.edge, at, s.dir);
        for (const side of [2, 3.4]) { const [x, , z] = beside(p, side * s.side); push(this.platforms, cell(x, z), x, z, p.y, net.edges[s.edge].third && net.edges[s.edge].tunnel ? 1 : 0); }
      }
    }
    net.signals.forEach((s, i) => { const p = this.pose(s.edge, s.s); add(this.signals, p.x, p.z, i); });
    // MX6: the hall reaches as far as the platform, lengthened for six cars where it is short (sim/cars.ts), also onto the track behind.
    for (const s of net.stops) if (net.edges[s.edge].third && net.edges[s.edge].tunnel && !s.own) for (const q of platformOf(net, s).stretches) if (net.edges[q.edge].tunnel) push(this.halls, q.edge, this.hall({ ...s, ...q }));
    this.findSwitches(add);
    this.findSigns(add);
  }

  pose(edge: number, s: number, dir: 1 | -1 = 1): Pose {
    const e = this.net.edges[edge], n = e.y.length - 1, f = Math.max(0, Math.min(n - 1e-6, s / this.step[edge])), i = Math.floor(f), u = f - i;
    const mix = (a: number, b: number) => a + (b - a) * u;
    const a = this.tangent(e, i), b = this.tangent(e, i + 1);
    let dx = mix(a[0], b[0]), dz = mix(a[1], b[1]);
    const l = (Math.hypot(dx, dz) || 1) * dir;
    dx /= l; dz /= l;
    return { x: mix(e.p[i * 2], e.p[i * 2 + 2]), y: mix(e.y[i], e.y[i + 1]), z: mix(e.p[i * 2 + 1], e.p[i * 2 + 3]), dx, dz };
  }

  at(edge: number, i: number): Pose {
    const e = this.net.edges[edge], [dx, dz] = this.tangent(e, i);
    return { x: e.p[i * 2], y: e.y[i], z: e.p[i * 2 + 1], dx, dz };
  }

  /** How much the rails climb a metre, towards the end of the edge. */
  private rise(edge: number, i: number): number {
    const e = this.net.edges[edge], a = Math.max(0, i - 2), b = Math.min(e.y.length - 1, i + 2);
    return (e.y[b] - e.y[a]) / (Math.hypot(e.p[b * 2] - e.p[a * 2], e.p[b * 2 + 1] - e.p[a * 2 + 1]) || 1);
  }

  private tangent(e: EdgeData, i: number): [number, number] {
    const a = Math.max(0, i - 1) * 2, b = Math.min(e.y.length - 1, i + 1) * 2;
    const dx = e.p[b] - e.p[a], dz = e.p[b + 1] - e.p[a + 1], l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  }

  /** How far it is to the middle of the nearest track: given a height, of those near it; else of those up in the street, not the metro's tunnels. */
  distance(x: number, z: number, y?: number): number {
    let best = Infinity;
    for (const list of this.around(this.segments, x, z)) for (let k = 0; k < list.length; k += 2) {
      const e = this.net.edges[list[k]], i = list[k + 1];
      if (y !== undefined ? Math.abs(e.y[i] - y) > 5 : e.third && e.tunnel) continue;
      const ax = e.p[i * 2 - 2], az = e.p[i * 2 - 1], ux = e.p[i * 2] - ax, uz = e.p[i * 2 + 1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
      best = Math.min(best, Math.hypot(ax + ux * t - x, az + uz * t - z));
    }
    return best;
  }

  /**
   * How far it is to the nearest platform: given the height of the rails, to those whose rails are near it; else to those up in the
   * street, as the metro's underground are nothing to the town over them.
   */
  platform(x: number, z: number, y?: number): number {
    let best = Infinity;
    for (const list of this.around(this.platforms, x, z)) for (let k = 0; k < list.length; k += 4) if (y === undefined ? !list[k + 3] : Math.abs(list[k + 2] - y) <= 3) best = Math.min(best, Math.hypot(list[k] - x, list[k + 1] - z));
    return best;
  }

  /** How far to the side another track runs alongside, if one does within 7 m. */
  private beside(p: Pose, side: 1 | -1, self: number, most = 7): { d: number; same: boolean; up: number } | undefined {
    let best: { d: number; same: boolean; /** how much higher or lower */ up: number } | undefined;
    const own = this.net.edges[self];
    // CLEAN2, one tube for two tracks: at a portal the other track is found both in its tunnel and out of it, as far across. Its tunnel
    // counts, so that the two share one tube and one wide mouth, with no wall or pillar between them; and the first sample of each edge
    // is looked at too, as a tunnel's portal is its first sample where both edges begin at that node.
    for (const list of this.around(this.segments, p.x, p.z, most > 9 ? 2 : 1)) for (let k = 0; k < list.length; k += 2) for (const i of list[k + 1] === 1 ? [1, 0] : [list[k + 1]]) {
      if (list[k] === self) continue;
      const e = this.net.edges[list[k]], x = e.p[i * 2] - p.x, z = e.p[i * 2 + 1] - p.z;
      if (Math.abs(e.y[i] - p.y) > 2.5 || Math.abs(x * p.dx + z * p.dz) > 2.2) continue;
      const lateral = (z * p.dx - x * p.dz) * side, same = !e.tunnel === !own.tunnel && !e.bridge === !own.bridge;
      if (lateral <= 0.6 || lateral >= most) continue;
      if (!best || lateral < best.d - 0.3) best = { d: lateral, same, up: Math.abs(e.y[i] - p.y) };
      else if (lateral < best.d + 0.3) best = { d: Math.min(best.d, lateral), same: best.same || same, up: Math.max(best.up, Math.abs(e.y[i] - p.y)) };
    }
    return best;
  }

  /** The nearest track beside a place on a track, within `most` metres to a side: how far off, and which edge. One that has not parted from it yet counts too. */
  alongside(p: Pose, side: 1 | -1, self: number, most: number): { d: number; edge: number } | undefined {
    let best: { d: number; edge: number } | undefined;
    for (const list of this.around(this.segments, p.x, p.z, most > 9 ? 2 : 1)) for (let k = 0; k < list.length; k += 2) {
      const e = this.net.edges[list[k]], i = list[k + 1], x = e.p[i * 2] - p.x, z = e.p[i * 2 + 1] - p.z, d = (z * p.dx - x * p.dz) * side;
      if (list[k] !== self && Math.abs(e.y[i] - p.y) < 2.5 && Math.abs(x * p.dx + z * p.dz) < 1.6 && d > -0.7 && d < most && (!best || d < best.d)) best = { d, edge: list[k] };
    }
    return best;
  }

  /** Tracks in the open that pass over a tube at a place, or beside it within `most` metres: how far to the right, and how high over its rails. */
  private passing(p: Pose, most: number, least = 2.7): { d: number; up: number }[] {
    const out: { d: number; up: number }[] = [];
    for (const list of this.around(this.segments, p.x, p.z, most > 9 ? 2 : 1)) for (let k = 0; k < list.length; k += 2) {
      const e = this.net.edges[list[k]], i = list[k + 1], x = e.p[i * 2] - p.x, z = e.p[i * 2 + 1] - p.z, up = e.y[i] - p.y, d = z * p.dx - x * p.dz;
      if (!e.tunnel && up > least && up < 9 && Math.abs(x * p.dx + z * p.dz) < 2.2 && Math.abs(d) < most) out.push({ d, up });
    }
    return out;
  }

  private *around(map: Map<number, number[]>, x: number, z: number, r = 1): Generator<number[]> {
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const l = map.get(cell(x + a * 10, z + b * 10)); if (l) yield l; }
  }

  private findSwitches(add: <T>(m: Map<string, T[]>, x: number, z: number, v: T) => void): void {
    const seen = new Set<string>();
    for (const e of this.net.edges) for (const end of ['a', 'b'] as const) {
      const links = e.next[end];
      if (links.length < 2) continue;
      const key = links.map((l) => `${l.edge}:${l.dir}`).join();
      if (seen.has(key)) continue; // several tracks may lead into the same set of points
      seen.add(key);
      const blades: Switch['blades'] = [];
      links.forEach((l, option) => {
        for (const side of [-1, 1] as const) {
          if (option === (side < 0 ? 0 : links.length - 1)) continue; // the outermost rails do not move
          blades.push({ option, side, from: 0, count: 0 });
          let cut = this.bladed.get(l.edge);
          if (!cut) this.bladed.set(l.edge, cut = { a: [false, false], b: [false, false] });
          cut[l.dir === 1 ? 'a' : 'b'][side * l.dir < 0 ? 0 : 1] = true;
        }
      });
      const node = e[end], at = this.net.nodes[node];
      add(this.switches, at.x, at.z, { node, edges: links.map((l) => l.edge), blades });
    }
  }

  private findSigns(add: <T>(m: Map<string, T[]>, x: number, z: number, v: T) => void): void {
    const { edges } = this.net, placed: { x: number; z: number; dx: number; dz: number }[] = [];
    const put = (edge: number, s: number, dir: 1 | -1, v: number) => {
      if (edges[edge].way === -dir) return;
      const p = this.pose(edge, s, dir);
      if (placed.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 6 && q.dx * p.dx + q.dz * p.dz > 0.8)) return;
      placed.push(p);
      add(this.signs, p.x, p.z, { edge, s, dir, v });
    };
    edges.forEach((e, i) => {
      if (e.depot || e.length < 15) return;
      const entry = (end: 'a' | 'b') => e.next[end].some((l) => {
        const o = edges[l.edge];
        return !o.depot && (l.dir === 1 ? o.limits[0].v : o.limits[o.limits.length - 1].v) !== (end === 'a' ? e.limits[0].v : e.limits[e.limits.length - 1].v);
      });
      if (entry('a')) put(i, 2, 1, e.limits[0].v);
      if (entry('b')) put(i, e.length - 2, -1, e.limits[e.limits.length - 1].v);
      for (let k = 1; k < e.limits.length; k++) {
        put(i, e.limits[k].s, 1, e.limits[k].v);
        put(i, e.limits[k].s, -1, e.limits[k - 1].v);
      }
      // The kind of sign changes where other rules take over, so the limit is repeated there.
      const limit = (s: number) => e.limits.filter((l) => l.s <= s).at(-1)!.v, rules = (s: number) => { const p = this.pose(i, s, 1); return suburban(p.x, p.z); };
      for (let s = 5, was = rules(0); s < e.length; s += 5) {
        const now = rules(s);
        if (now !== was) { put(i, s, 1, limit(s)); put(i, s - 5, -1, limit(s - 5)); }
        was = now;
      }
    });
  }

  /**
   * A place for a post beside the track, clear of trams, platforms, walls and other posts: the first of `offsets` metres to
   * the right, at `s` or a little before or after. It stands in a road only where there is no other place (`roads`).
   */
  private spot(edge: number, s: number, dir: 1 | -1, offsets: number[], near: Surroundings, taken: number[], { shifts = [0], roads = true } = {}): { p: Pose; side: number } | undefined {
    const { length } = this.net.edges[edge], apart = 0.6;
    const poses = shifts.map((by) => s + by * dir).filter((at) => at >= 0 && at <= length).map((at) => this.pose(edge, at, dir));
    for (const onRoad of roads ? [false, true] : [false]) for (const p of poses) for (const side of offsets) {
      const [x, , z] = beside(p, side);
      if (!onRoad && near.road(x, z)) continue;
      if (this.distance(x, z, p.y) < CLEAR || this.platform(x, z, p.y) <= 1.3 || near.building(x, z) || buried(x, z, p.y)) continue;
      if (this.cutting.within(p.x, p.z) && !this.cutting.within(x, z)) continue; // not behind the wall of a cutting
      if ([this.posts, taken].some((l) => { for (let i = 0; i < l.length; i += 2) if (Math.abs(l[i] - x) < apart && Math.abs(l[i + 1] - z) < apart) return true; return false; })) continue;
      taken.push(x, z);
      return { p, side };
    }
    return undefined;
  }

  /** A speed sign on its post: yellow and square on suburban track, a yellow triangle pointing down on the metro, a round road sign elsewhere. */
  private sign(props: Mesher, signs: Mesher, p: Pose, side: number, limit: number, near: Surroundings, metro: boolean): void {
    const [x, , z] = beside(p, side), foot = Math.min(p.y, deckHeight(x, z, p.y) ?? near.height(x, z)) - 0.2, up = p.y + 2.5, h = 0.31;
    props.post(x + p.dx * 0.05, foot, z + p.dz * 0.05, 0.035, up + h - foot, STEEL);
    const at = (r: number, u: number): Vec => [x - p.dz * r, up + u, z + p.dx * r];
    const cellAt = Math.max(0, Math.min(15, Math.round(limit / 5) - 1)), u = (cellAt % 4) / 4, road = !metro && !suburban(p.x, p.z), v = 1 - (Math.floor(cellAt / 4) + (metro ? 8 : road ? 4 : 0)) / 12;
    signs.quad(at(-h, -h), at(h, -h), at(h, h), at(-h, h), [255, 255, 255], 255, [u, v - 1 / 12, u + 0.25, v]);
    const back = (r: number, w: number): Vec => [x - p.dz * r + p.dx * 0.02, up + w, z + p.dx * r + p.dz * 0.02];
    if (metro) props.quad(back(0, -h * 0.86), back(0, -h * 0.86), back(-h * 0.89, h * 0.84), back(h * 0.89, h * 0.84), STEEL); // the triangle's back
    else if (!road) props.quad(back(h, -h), back(-h, -h), back(-h, h), back(h, h), STEEL);
    else for (let k = 0; k < 8; k++) {
      const rim = (n: number) => back(-Math.cos((n * Math.PI) / 8) * h * 0.97, Math.sin((n * Math.PI) / 8) * h * 0.97);
      props.quad(back(0, 0), rim(2 * k + 2), rim(2 * k + 1), rim(2 * k), STEEL);
    }
  }

  build(key: string, x0: number, z0: number, near: Surroundings): {
    rails?: Part; props?: Part; signs?: Part; lights?: Part; wires?: Part; signals: SignalPost[];
    points?: { open: Part; closed: Float32Array; switches: Switch[] };
    /** Lamps in its tunnels, as rows for src/shade/lamps.ts. */
    lamps: number[];
  } {
    const rails = new Mesher(x0, z0), props = new Mesher(x0, z0), signs = new Mesher(x0, z0, true), lights = new Mesher(x0, z0), wire: number[] = [], lamps: number[] = [];
    const line = (a: Vec, b: Vec) => wire.push(a[0] - x0, a[1], a[2] - z0, b[0] - x0, b[1], b[2] - z0);
    const runs = this.runs.get(key) ?? [], roof = this.roofs(near.height);
    for (const whole of runs) for (const r of this.drawn(whole)) {
      const e = this.net.edges[r.edge];
      this.rail(rails, r);
      if (e.third) this.bed(props, r); // the metro has a third rail and no wire, but where line 13 runs on its track, from Jar to Bekkestua, it has both
      if (!e.third || e.wire) for (let i = r.from; i < r.to; i += 4) { const a = this.at(r.edge, i), b = this.at(r.edge, Math.min(r.to, i + 4)); line(beside(a, 0, wireOver(a, this.rise(r.edge, i))), beside(b, 0, wireOver(b, this.rise(r.edge, Math.min(r.to, i + 4))))); }
      if (e.tunnel) { if (!sinsen(e.p[0], e.p[1]) && !lidded(e.p[0], e.p[1])) this.tunnel(props, lights, r, lamps, near, roof); } // those have a model of their own
      else if (e.bridge && !this.borne(r.edge) && !overMouth(e.p[0], e.p[1])) this.bridge(props, r, near); // or on a road bridge: see decks.ts, or in the street over Akerselva at Bjørvika
    }

    /** Every post put up so far, the most important first. */
    const taken: number[] = [], signals: SignalPost[] = [];
    for (const index of this.signals.get(key) ?? []) {
      const s = this.net.signals[index], own = this.pose(s.edge, s.s, s.dir);
      const { p, side } = this.spot(s.edge, s.s, s.dir, [2.15, 2.6, 3.2, 4, 5, 6, -2.15, -2.8, -3.6], near, taken, { shifts: [0, 1, 2, 4, 6] }) ?? { p: own, side: 2.15 };
      const [x, , z] = beside(p, side), foot = Math.min(p.y, deckHeight(x, z, p.y) ?? near.height(x, z)) - 0.2;
      props.post(x + p.dx * 0.12, foot, z + p.dz * 0.12, 0.05, p.y + 2.6 - foot, STEEL);
      props.box(x + p.dx * 0.1, p.y + 2.52, z + p.dz * 0.1, p.dx, p.dz, 0.42, 1.15, 0.2, DARK);
      signals.push({ index, x, y: p.y + 3.1, z, dx: p.dx, dz: p.dz });
    }

    for (const g of this.signs.get(key) ?? []) {
      const at = this.spot(g.edge, g.s, g.dir, [2.2, 2.8, 3.5, 4.5, 5.5, -2.2, -2.8], near, taken, { shifts: [0, -3, 3, -6, 6, -10, 10] });
      if (at) this.sign(props, signs, at.p, at.side, g.v, near, !!this.net.edges[g.edge].third);
    }

    this.cutting.draw(props, key, this.net.chunkSize, near.height);
    const mine = (x: number, z: number) => key === `${Math.floor(x / this.net.chunkSize)}_${Math.floor(z / this.net.chunkSize)}`;
    this.bank.draw(props, mine, near.height);
    for (const b of this.blunt) if (mine(b.x, b.z)) drawBuffers(props, lights, b);
    for (const [x, z] of DERAILERS) if (mine(x, z)) {
      const own = runs.flatMap((r) => (this.net.edges[r.edge].metro && !this.net.edges[r.edge].third ? Array.from({ length: r.to - r.from + 1 }, (_, k) => this.at(r.edge, r.from + k)) : [])).map((p) => ({ p, d: Math.hypot(p.x - x, p.z - z) })).sort((a, b) => a.d - b.d)[0];
      if (own?.d < 3) drawDerailer(props, own.p, Math.sign((z - own.p.z) * own.p.dx - (x - own.p.x) * own.p.dz) || 1);
    }

    // Poles with a bracket over the track. Where the whole width is street, the wire hangs from the houses instead.
    const standing: number[] = [];
    for (const { edge, s } of this.poles.get(key) ?? []) {
      const e = this.net.edges[edge];
      if (e.tunnel || (e.third && !e.wire)) continue;
      let p = this.pose(edge, s);
      if (buried(p.x, p.z, p.y, 6.7)) continue; // the wire is fixed to the bridge
      const ahead = e.way === -1 ? -1 : 1, offsets = [2.7, 3.4, 4.4, 5.6, -2.7, -3.4, -4.4, -5.6, 6.8, -6.8, 8, -8, 9.5, -9.5].map((o) => o * ahead);
      let side = this.spot(edge, s, 1, offsets, near, taken, { roads: false })?.side;
      if (side === undefined) {
        const walls = [1, -1].map((way) => { for (let o = 3; o <= 14; o += 0.5) { const [x, , z] = beside(p, o * way); if (near.building(x, z, WIRE + 1)) return o * way; } return undefined; }).filter((o) => o !== undefined);
        for (const o of walls) line(beside(p, 0, WIRE), beside(p, o, WIRE + 0.5));
        if (walls.length || e.bridge || e.depot) continue;
        // Rather a little before or after a street than in it.
        const at = this.spot(edge, s, 1, offsets, near, taken, { shifts: [3, -3, 6, -6, 9, -9, 12, -12], roads: false }) ?? this.spot(edge, s, 1, offsets, near, taken);
        if (!at) continue;
        ({ p, side } = at);
      }
      const [x, , z] = beside(p, side);
      if (standing.some((_, k) => k % 2 === 0 && Math.hypot(standing[k] - x, standing[k + 1] - z) < 8)) continue;
      standing.push(x, z);
      const foot = Math.min(deckHeight(x, z, p.y) ?? near.height(x, z), p.y) - 0.3;
      props.post(x, foot, z, 0.11, p.y + 6.6 - foot, STEEL);
      // The arm runs from the pole to just past the wire; it is a box lying across the track.
      if (Math.abs(side) < 6) {
        const reach = Math.abs(side) + 0.3, sign = Math.sign(side), [ax, , az] = beside(p, side - (sign * reach) / 2);
        props.box(ax, p.y + 5.95, az, p.dx, p.dz, reach, 0.07, 0.07, STEEL);
      }
      line([x, p.y + 6.5, z], beside(p, 0, 6)); // further away there is only this wire
      line(beside(p, 0, 6), beside(p, 0, WIRE));
    }

    return { rails: rails.part(), props: props.part(), signs: signs.part(), lights: lights.part(), signals, lamps, points: this.points(key, x0, z0),
      wires: wire.length ? { pos: new Float32Array(wire), sphere: [250, 60, 250, 450] } : undefined };
  }

  private rail(out: Mesher, r: Run): void {
    const e = this.net.edges[r.edge], cut = this.bladed.get(r.edge), n = e.y.length - 1;
    const skip = Math.min(Math.floor(BLADE / this.step[r.edge]), n); // it goes in under the end of the blade
    for (const side of [0, 1] as const) {
      let from = r.from, to = r.to;
      if (cut?.a[side]) from = Math.max(from, skip);
      if (cut?.b[side]) to = Math.min(to, n - skip);
      if (to <= from) continue;
      const poses: Pose[] = [];
      for (let i = from; i <= to; i++) {
        const b = this.at(r.edge, i), a = poses[poses.length - 1];
        // Tight curves get an extra section half-way, bent like the track.
        if (a && Math.abs(a.dx * b.dz - a.dz * b.dx) > 0.05) {
          const q = this.step[r.edge] / 8, dx = a.dx + b.dx, dz = a.dz + b.dz, l = Math.hypot(dx, dz);
          poses.push({ x: (a.x + b.x) / 2 + (a.dx - b.dx) * q, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 + (a.dz - b.dz) * q, dx: dx / l, dz: dz / l });
        }
        poses.push(b);
      }
      this.ribbon(out, poses, () => (side ? GAUGE / 2 : -GAUGE / 2), 0.055, SHINE);
    }
  }

  /** The pieces of a run that are not drawn by the scenery (`own` in network.json). */
  private drawn(r: Run): Run[] {
    const own = this.net.edges[r.edge].own;
    if (!own) return [r];
    const out: Run[] = [], mine = (i: number) => { for (let k = 0; k < own.length; k += 2) if (i - 1 >= own[k] && i <= own[k + 1]) return false; return true; };
    for (let i = r.from + 1; i <= r.to; i++) if (mine(i)) { const last = out[out.length - 1]; if (last && last.to === i - 1) last.to = i; else out.push({ edge: r.edge, from: i - 1, to: i }); }
    return out;
  }

  /**
   * The metro's track on its ballast, with the sleepers as one dark band and the covered third rail beside it: away from the platforms, else on
   * the right of the way trains run. Few faces, as there are many kilometres of it.
   */
  private bed(out: Mesher, r: Run): void {
    const e = this.net.edges[r.edge], stop = this.net.stops.find((s) => s.edge === r.edge), third = stop ? -stop.side * stop.dir : e.way || 1;
    const n = Math.max(1, Math.round(4 / this.step[r.edge]));
    for (let i = r.from; i < r.to; i += n) {
      const a = this.at(r.edge, i), b = this.at(r.edge, Math.min(r.to, i + n)), q = (p: Pose, o: number, u: number) => beside(p, o, u);
      out.quad(q(a, -1.6, -BED), q(a, 1.6, -BED), q(b, 1.6, -BED), q(b, -1.6, -BED), BALLAST);
      out.quad(q(a, -1.25, -0.008), q(a, 1.25, -0.008), q(b, 1.25, -0.008), q(b, -1.25, -0.008), SLEEPERS);
      const lo = third * 1.42 - 0.11, hi = third * 1.42 + 0.11;
      out.quad(q(a, lo, 0.24), q(a, hi, 0.24), q(b, hi, 0.24), q(b, lo, 0.24), COVER);
      if (third > 0) out.quad(q(a, hi, -0.1), q(b, hi, -0.1), q(b, hi, 0.24), q(a, hi, 0.24), COVER); // the side away from the track
      else out.quad(q(b, lo, -0.1), q(a, lo, -0.1), q(a, lo, 0.24), q(b, lo, 0.24), COVER);
    }
  }

  /** The hall over a platform underground: as wide as its outline, or half-way to the next track where two platforms make an island. */
  private hall(s: StopSite): Hall {
    const side = (s.side * s.dir) as 1 | -1, mid = this.pose(s.edge, (s.from + s.to) / 2);
    let w = 4.6;
    if (s.outline) for (let i = 0; i < s.outline.length; i += 2) {
      const x = s.outline[i] - mid.x, z = s.outline[i + 1] - mid.z, along = x * mid.dx + z * mid.dz, across = (z * mid.dx - x * mid.dz) * side;
      if (Math.abs(along) < 80 && across > 0) w = Math.max(w, Math.min(12, across + 0.4));
    }
    const other = this.beside(mid, side, s.edge, 2 * w + 3);
    return { from: s.from - 6, to: s.to + 6, side, ...(other && other.d < 2 * w + 3 ? { w: other.d / 2 + 0.02, end: false } : { w, end: true }) };
  }

  /** A rail: a bright running surface with rusty flanks. */
  private ribbon(out: Mesher, poses: Pose[], offset: (i: number) => number, up: number, top: RGB): void {
    poses.forEach((p, i) => {
      const o = offset(i), rx = -p.dz, rz = p.dx;
      for (const [w, h, flank, c] of [[-0.05, -0.1, -1, RUST], [-0.036, up, -1, RUST], [-0.036, up, 0, top], [0.036, up, 0, top], [0.036, up, 1, RUST], [0.05, -0.1, 1, RUST]] as const) {
        out.vertex(p.x + rx * (o + w), p.y + h, p.z + rz * (o + w), rx * flank, flank ? 0 : 1, rz * flank, c);
      }
      if (i) for (let k = 0, b = out.count - RAIL; k < 3; k++, b += 2) out.idx.push(b - RAIL, b - RAIL + 1, b, b, b - RAIL + 1, b + 1);
    });
  }

  private points(key: string, x0: number, z0: number) {
    const list = this.switches.get(key);
    if (!list) return undefined;
    const open = new Mesher(x0, z0), shut = new Mesher(x0, z0);
    const switches = list.map((sw) => ({ ...sw, blades: sw.blades.map((b) => {
      const edge = sw.edges[b.option], e = this.net.edges[edge], dir: 1 | -1 = e.a === sw.node ? 1 : -1, from = open.count;
      const length = Math.min(BLADE, e.length), n = 7;
      const poses = Array.from({ length: n + 1 }, (_, i) => { const s = (length * i) / n; return this.pose(edge, dir === 1 ? s : e.length - s, dir); });
      const rest = (b.side * GAUGE) / 2;
      this.ribbon(open, poses, (i) => rest - b.side * 0.13 * (1 - i / n), 0.06, BLADE_OFF);
      this.ribbon(shut, poses, () => rest, 0.064, BLADE_ON);
      return { ...b, from, count: open.count - from };
    }) }));
    const part = open.part(), closed = shut.part();
    return part && closed && { open: part, closed: closed.pos, switches };
  }

  /** Half-width of a deck or tunnel on one side, and whether it ends there or meets the next track's. */
  private edgeOf(p: Pose, side: 1 | -1, self: number, half: number): Reach {
    const other = this.beside(p, side, self);
    if (!other) return { w: half, end: true };
    // Two of the metro's tubes lap more, as the middle between two tracks that part is not quite the same place seen from each.
    if (other.same) {
      if (!this.net.edges[self].third || !this.net.edges[self].tunnel) return { w: other.d / 2 + 0.02, end: false };
      // Over points and where tracks cross, half-way to the next is not half-way to all of them: each takes in a little more, as they lie level.
      return { w: other.d < 3 && other.up < 0.15 ? Math.max(POINTS, other.d / 2 + LAP) : other.d / 2 + LAP, end: false };
    }
    // A track in the open that comes nearer, as over points in the mouth of a tunnel: the tube's wall would stand across it, so there is none.
    const w = Math.min(half, Math.max(1.7, other.d / 2));
    return this.net.edges[self].tunnel && other.d - 1.6 < w + 0.4 ? { w: other.d / 2, end: false, air: true } : { w, end: true };
  }

  private bridge(out: Mesher, r: Run, near: Surroundings): void {
    const sections = this.sections(r, 2.5);
    for (let k = 1; k < sections.length; k++) {
      const a = sections[k - 1], b = sections[k];
      strip(out, a, b, [-1, 0.02], [1, 0.02], DECK);
      strip(out, a, b, [1, -0.9], [-1, -0.9], SHADE);
      for (const side of [-1, 1] as const) {
        const [from, to] = side > 0 ? [a, b] : [b, a];
        strip(out, from, to, [side, 0.02], [side, -0.9], CONCRETE);
        if (!(side > 0 ? a.right.end && b.right.end : a.left.end && b.left.end)) continue;
        const [rx, , rz] = beside(b.p, side * (side > 0 ? b.right : b.left).w);
        if (this.platform(rx, rz, b.p.y) < 1.3 || (this.beside(b.p, side, r.edge)?.d ?? 9) < 4.2) continue; // a platform has its own railing, and between two tracks there is none
        if ([NYBRUA, GEITABRU].some((b) => rx > b[0] && rz > b[1] && rx < b[2] && rz < b[3])) continue;
        strip(out, from, to, [side, 1.05], [side, 0.02], CONCRETE);
        strip(out, to, from, [side, 1.05, -0.2], [side, 0.02, -0.2], CONCRETE);
        strip(out, a, b, side > 0 ? [side, 1.05, -0.2] : [side, 1.05], side > 0 ? [side, 1.05] : [side, 1.05, -0.2], CONCRETE);
      }
      const s = (r.from + k) * this.step[r.edge];
      if (Math.floor(s / 22) !== Math.floor((s - this.step[r.edge]) / 22)) {
        const { x, y, z, dx, dz } = b.p, ground = near.height(x, z);
        const clash = [...this.around(this.segments, x, z)].some((l) => { for (let i = 0; i < l.length; i += 2) { const e = this.net.edges[l[i]], q = l[i + 1]; if (e.y[q] < y - 3 && Math.hypot(e.p[q * 2] - x, e.p[q * 2 + 1] - z) < CLEAR + 1) return true; } return false; });
        if (y - ground > 2.5 && !clash && !near.road(x, z) && !yard(x, z)) out.box(x, ground - 1, z, dx, dz, 2.4, y - 0.9 - ground + 1, 0.9, CONCRETE);
      }
    }
  }

  private sections(r: Run, half: number): Section[] {
    const out: Section[] = [];
    for (let i = r.from; i <= r.to; i++) {
      const p = this.at(r.edge, i);
      out.push({ p, left: this.edgeOf(p, -1, r.edge, half), right: this.edgeOf(p, 1, r.edge, half), roof: CEILING });
    }
    return out;
  }

  /**
   * Where the land lies shallow over a metro tube, as under the streets at Majorstuen, its roof is lower: just under the land, no lower than
   * LOWEST. Where even that would stick out, as near a portal in the open, it keeps its height and earth is heaped on it (heap). It rises
   * and falls no more than 0.3 m from one cross-section to the next, the same in every chunk. A tram's tube keeps its height, as its wire hangs high, but for where a track passes over it (knowLowTubes).
   */
  private shallow(r: Run, sections: Section[], roof: (edge: number, i: number) => number): Section[] {
    sections.forEach((c, k) => { c.roof = roof(r.edge, r.from + k); });
    return sections;
  }

  /** The height of a metro tube's roof over the rails at a sample of an edge. */
  private roofs(height: Height): (edge: number, i: number) => number {
    const memo = new Map<number, number>(), done = new Map<number, number>();
    const want = (edge: number, j: number): number => {
      const key = edge * 1e5 + j; let v = memo.get(key);
      if (v === undefined) {
        const p = this.at(edge, j), left = this.edgeOf(p, -1, edge, 2.6).w, right = this.edgeOf(p, 1, edge, 2.6).w;
        const q = inward(p), g = Math.min(...[-left, 0, right].map((o) => { const [x, , z] = beside(q, o); return height(x, z) - p.y; }));
        // CLEAN2: and LOWEST where the lid on that would stick out no more than a metre, as between the tracks at Hasle, rather than a high heap.
        v = g >= LOWEST - 0.4 ? Math.max(LOWEST, Math.min(CEILING, g - 1.1)) : CEILING;
        v = squeezed(g) ?? v;
        // Under another track the lid lies under its ballast, or a train there would drive through it.
        for (const o of this.passing(p, 5)) v = Math.max(LOWEST, Math.min(v, o.up - 1.15));
        memo.set(key, v);
      }
      return v;
    };
    return (edge, i) => {
      const e = this.net.edges[edge], key = edge * 1e5 + i, n = e.y.length - 1;
      if (!e.third) return this.low.get(edge) ?? CEILING;
      let roof = done.get(key);
      if (roof === undefined) {
        for (const by of [0, 0.5, -0.5]) roof ??= cover(this.net, edge, (i + by) * this.step[edge])?.shell.ceiling; // STNW2: a station with its own hall says how high it is, where its first and last piece end as well
        if (roof === undefined) { roof = want(edge, i); for (let d = 1; d <= 7; d++) for (const j of [i - d, i + d]) if (j >= 0 && j <= n) roof = Math.max(roof, want(edge, j) - 0.3 * d); }
        done.set(key, roof);
      }
      return roof;
    };
  }

  /** Every piece of a tunnel as it is drawn, with the halls over its platforms: from sample k to k + 1. The roofs are not set yet. */
  private tube(edge: number): Tube {
    const known = this.tubes.get(edge); if (known) return known;
    const e = this.net.edges[edge], n = e.y.length - 1, plain = this.sections({ edge, from: 0, to: n }, 2.6), halls = this.halls.get(edge) ?? [], pieces: Piece[] = [];
    // At a node all edges have the same cross-section, or there would be a gap on the outside of the bend between two of them.
    for (const k of [0, n]) { const [dx, dz] = this.square(edge, k); plain[k] = { ...plain[k], p: { ...plain[k].p, dx, dz } }; }
    // At a metro station the tunnel opens out over the platform into a lit hall with tiled walls.
    const hall = plain.map((_, k) => { const s = k * this.step[edge]; return halls.find((q) => s >= q.from && s <= q.to); });
    const wide = plain.map((c, k): Section => {
      const h = hall[k]; if (!h) return c;
      // Between two platforms the middle is where it is just there, as the tracks need not be quite as far apart all along.
      const other = h.end ? undefined : this.beside(c.p, h.side, edge, 2 * h.w + 3);
      return { ...c, [h.side > 0 ? 'right' : 'left']: { w: other ? other.d / 2 + LAP : h.w, end: h.end } };
    });
    for (let k = 0; k < n; k++) {
      // STNW2: what a station with a hall of its own draws itself is left out here (areas/undergrounds/shells.ts).
      const own = e.third ? cover(this.net, edge, (k + 0.5) * this.step[edge])?.shell : undefined;
      // Up to such a hall the tube keeps its width, though the platform begins a little before or after it.
      const site = !own && (hall[k] ?? hall[k + 1]), bare = !!site && !!cover(this.net, edge, (site.from + site.to) / 2), from = bare ? plain : wide;
      pieces.push({ a: from[k], b: from[k + 1], lit: bare ? undefined : hall[k] && hall[k + 1], own });
    }
    const out = { wide, pieces }; this.tubes.set(edge, out);
    return out;
  }

  /** The way across which the tubes that meet at an end of an edge are cut: the mean way of all of them, seen along this one. */
  private square(edge: number, k: number): [number, number] {
    const e = this.net.edges[edge], end = k ? 'b' : 'a', [dx, dz] = this.tangent(e, k), sum = [dx, dz];
    const ways = new Map<number, [number, number]>();
    const meet = (links: readonly { edge: number; dir: 1 | -1 }[]): void => { for (const l of links) { const o = this.net.edges[l.edge]; if (l.edge !== edge && o.tunnel) ways.set(l.edge, this.tangent(o, l.dir > 0 ? 0 : o.y.length - 1)); } };
    meet(e.next[end]);
    for (const l of e.next[end]) meet(this.net.edges[l.edge].next[l.dir > 0 ? 'a' : 'b']); // and the other leg of the points
    for (const [x, z] of ways.values()) { const way = x * dx + z * dz < 0 ? -1 : 1; sum[0] += x * way; sum[1] += z * way; }
    const l = Math.hypot(sum[0], sum[1]) || 1;
    return [sum[0] / l, sum[1] / l];
  }

  /** The outline of every piece of tunnel near a place that shares its room with a tube with rails at height y, but those of the edge itself. */
  private rooms(edge: number, x: number, y: number, z: number, roof: (edge: number, i: number) => number): Room[] {
    const out: Room[] = [];
    for (const list of this.around(this.segments, x, z, 2)) for (let q = 0; q < list.length; q += 2) {
      const e = this.net.edges[list[q]], k = list[q + 1] - 1;
      if (list[q] === edge || !e.tunnel || Math.abs((e.y[k] + e.y[k + 1]) / 2 - y) > 2.7) continue;
      const { a, b, own } = this.tube(list[q]).pieces[k], low = e.third ? FLOOR : 0.02;
      const hall = own?.walls === false ? this.dressed(list[q], k) : undefined;
      const [al, ar, bl, br] = hall ?? [a.left.w, a.right.w, b.left.w, b.right.w], at = (p: Pose, o: number): [number, number] => { const [u, , w] = beside(p, o); return [u, w]; };
      // In front of its mouth as well, as the tunnel of the next track may begin a little further out: no wall stands between the two there.
      const past = (p: Pose, end: 'a' | 'b'): Pose => { const by = k === (end === 'a' ? 0 : e.y.length - 2) && e.next[end].length && e.next[end].every((l) => !this.net.edges[l.edge].tunnel) ? (end === 'a' ? -4 : 4) : 0; return { ...p, x: p.x + p.dx * by, z: p.z + p.dz * by }; }, u = past(a.p, 'a'), v = past(b.p, 'b');
      out.push({ ring: [at(u, -al), at(u, ar), at(v, br), at(v, -bl)], ends: [[a.p.x, a.p.z], [b.p.x, b.p.z]], floor: [a.p.y + low, b.p.y + low], roof: [a.p.y + roof(list[q], k), b.p.y + roof(list[q], k + 1)], hall: !!hall });
    }
    return out;
  }

  /** How far a hall that a station draws itself reaches to the left and right of a piece, at both its ends. */
  private dressed(edge: number, k: number): [number, number, number, number] | undefined {
    const c = cover(this.net, edge, (k + 0.5) * this.step[edge]); if (!c) return undefined;
    let all = this.sides.get(c.site.name); if (!all) this.sides.set(c.site.name, all = sidesOf(this.net, c.site.name));
    const h = all.find((q) => q.edge === edge && q.from === c.from), i = h ? k - Math.round(h.s[0] / this.step[edge]) : -1;
    if (!h || i < 0 || i + 1 >= h.back.length) return undefined;
    return h.side > 0 ? [h.far[i], h.back[i], h.far[i + 1], h.back[i + 1]] : [h.back[i], h.far[i], h.back[i + 1], h.far[i + 1]];
  }

  private tunnel(out: Mesher, lights: Mesher, r: Run, lamps: number[], near: Surroundings, roof = this.roofs(near.height)): void {
    const e = this.net.edges[r.edge], tube = this.tube(r.edge), n = e.y.length - 1, low = e.third ? FLOOR : 0.02;
    const high = (c: Section, i: number): Section => ({ ...c, roof: roof(r.edge, i) }), first = lamps.length, every = Math.max(1, Math.round(8 / this.step[r.edge]));
    const sections = tube.wide.slice(r.from, r.to + 1).map((c, k) => high(c, r.from + k));
    const inner: [from: number, to: number][] = [], from = (n0: number): void => { inner.push([n0, out.count]); };
    for (let k = 1; k < sections.length; k++) {
      const i = r.from + k, { lit, own, ...piece } = tube.pieces[i - 1], a = high(piece.a, i - 1), b = high(piece.b, i);
      const floor = out.count; strip(out, a, b, [-1, low, 0.4], [1, low, 0.4], SHADE); from(floor);
      if (own?.roof !== false) {
        const lid = out.count; strip(out, a, b, [1, UNDER], [-1, UNDER], lit ? CONCRETE : SHADE); from(lid);
        strip(out, a, b, [-1, OVER, 0.4], [1, OVER, 0.4], CONCRETE);
      }
      if (own?.walls !== false) {
        const start = out.count, rooms = this.rooms(r.edge, (a.p.x + b.p.x) / 2, (a.p.y + b.p.y) / 2, (a.p.z + b.p.z) / 2, roof);
        for (const side of [-1, 1] as const) {
          const [u, v] = side > 0 ? [a.right, b.right] : [a.left, b.left], tiled = lit && lit.side === side;
          const P = edgeAt(a, side * u.w, low), Q = edgeAt(b, side * v.w, low);
          shut(out, side > 0 ? P : Q, side > 0 ? Q : P, rooms, !u.air && !v.air, tiled ? TILES : SHADE, tiled);
        }
        // Where one edge ends and the next begins wider, narrower, higher or lower, what lies between the two is closed as well.
        for (const [c, at, way] of [[a, i - 1, -1], [b, i, 1]] as const) if (at === (way > 0 ? n : 0) && e.next[way > 0 ? 'b' : 'a'].some((l) => this.net.edges[l.edge].tunnel)) {
          const L = edgeAt(c, -c.left.w, low), R = edgeAt(c, c.right.w, low), past = [c.p.dx * way * 0.06, c.p.dz * way * 0.06] as const;
          shut(out, way > 0 ? R : L, way > 0 ? L : R, rooms, !c.left.air && !c.right.air && e.next[way > 0 ? 'b' : 'a'].every((l) => this.net.edges[l.edge].tunnel), SHADE, false, past);
        }
        from(start);
        for (const side of [-1, 1] as const) if (side > 0 ? a.right.end && b.right.end : a.left.end && b.left.end) {
          const P = edgeAt(a, side * ((side > 0 ? a.right : a.left).w + 0.4), -1.5), Q = edgeAt(b, side * ((side > 0 ? b.right : b.left).w + 0.4), -1.5);
          for (const [f, t] of free(P, Q, rooms, 0)) panel(out, mix(P, Q, side > 0 ? t : f), mix(P, Q, side > 0 ? f : t), CONCRETE, LID - CEILING);
        }
      }
      const fitted = own?.lights !== false; // a station that has lamps of its own still has their light from here
      if (lit) {
        if ((r.from + k) % every === 0) { // a row of lamps over the platform
          const [x, y, z] = beside(b.p, lit.side * (lit.end ? (1.6 + lit.w) / 2 : lit.w * 0.85), (fitted ? b.roof : Math.min(4.6, b.roof)) - 0.1);
          if (fitted) lights.box(x, y, z, b.p.dx, b.p.dz, 0.3, 0.06, 6, LAMP);
          if ((r.from + k) % (2 * every) === 0) lamps.push(x, y, z, b.p.dx, b.p.dz, Kind.tunnel, 0, 0);
        }
      } else if ((r.from + k) % 6 === 0) {
        const [x, y, z] = beside(b.p, b.right.end ? b.right.w - 0.5 : 0, b.roof - 0.12);
        if (fitted) lights.box(x, y, z, b.p.dx, b.p.dz, 0.16, 0.08, 1.4, LAMP);
        lamps.push(x, y, z, b.p.dx, b.p.dz, Kind.tunnel, 0, 0);
      }
    }
    this.lamplit(out, r, sections, inner, lamps.slice(first));
    this.heap(out, r, sections, near);
    // Portal faces where the tunnel meets open track.
    for (const [end, i] of [['a', 0], ['b', n]] as const) {
      const at = i === 0 ? r.from === 0 : r.to === n;
      if (!at || e.next[end].some((l) => this.net.edges[l.edge].tunnel)) continue;
      const c = sections[i === 0 ? 0 : sections.length - 1], p = i === 0 ? c.p : { ...c.p, dx: -c.p.dx, dz: -c.p.dz };
      const [left, right] = i === 0 ? [c.left, c.right] : [c.right, c.left];
      // The face reaches 1.6 m past the tube to either side, but no nearer another track than a train needs: where the tunnels of two tracks
      // begin a little apart, it would stand across the mouth of the other.
      const wing = (side: 1 | -1, w: number): number => { const o = this.beside(c.p, side, r.edge), by = this.passing(c.p, 7).filter((q) => q.d * side > 0).map((q) => q.d * side); return Math.max(0, Math.min(1.6, Math.min(o ? o.d : Infinity, ...by) - w - CLEAR)); };
      const [wl, wr] = i === 0 ? [wing(-1, left.w), wing(1, right.w)] : [wing(1, left.w), wing(-1, right.w)];
      const L = -left.w - (left.end ? wl : 0), R = right.w + (right.end ? wr : 0);
      const face = (x: number, y: number): Vec => beside(p, x, y), roof = c.roof, top = OVER(c) + 0.8;
      out.quad(face(L, roof), face(R, roof), face(R, top), face(L, top), CONCRETE);
      if (left.end && wl) out.quad(face(L, -1.5), face(-left.w, -1.5), face(-left.w, roof), face(L, roof), CONCRETE);
      if (right.end && wr) out.quad(face(right.w, -1.5), face(R, -1.5), face(R, roof), face(right.w, roof), CONCRETE);
      // Where the metro's track ends in its tunnel, as where the map does, a wall closes it: both ways round, to be seen from either side.
      if (!e.next[end].length) for (const [u, v] of [[-left.w, right.w], [right.w, -left.w]]) out.quad(face(u, low), face(v, low), face(v, roof), face(u, roof), SHADE);
    }
  }

  /** The inside of a tunnel lies in the light of its lamps alone: brightest round each, and dark between them. `rows` are those of this piece; the next ones along the track light its ends. */
  private lamplit(out: Mesher, r: Run, sections: Section[], inner: readonly [number, number][], rows: readonly number[]): void {
    const lit = new Lit(), n = this.net.edges[r.edge].y.length - 1;
    for (let i = 0; i < rows.length; i += 8) lit.add(rows[i] - out.x0, rows[i + 1], rows[i + 2] - out.z0);
    for (let i = Math.max(0, r.from - 9); i <= Math.min(n, r.to + 9); i++) if (i % 6 === 0 && (i <= r.from || i > r.to)) { const p = this.at(r.edge, i), c = sections[i <= r.from ? 0 : sections.length - 1]; lit.add(p.x - out.x0, p.y + c.roof - 0.12, p.z - out.z0); }
    for (const [a, b] of inner) { lit.shade(out, a, b, 0.3); for (let i = a; i < b; i++) out.col[i * 4 + 3] = 0; }
  }

  /**
   * How much the land lacks to cover a tube's lid at a section: over 0 it is cut away (holes) and earth heaped there instead (heap). Half a
   * metre over the middle is enough, and so is a hand's breadth from wall to wall, as under Vækerøveien at Røa; over a low tram tube only that is, or a bank there would come and go in patches.
   */
  private uncovered(edge: number, c: Section, land: (o: number) => number): number {
    const thin = OVER(c) + 0.12 - Math.min(...[-c.left.w - 0.4, -c.left.w / 2, 0, c.right.w / 2, c.right.w + 0.4].map(land));
    return this.low.has(edge) ? thin : Math.min(thin, OVER(c) + 0.5 - land(0));
  }

  /**
   * Earth over a tube that the land beside a portal does not cover (holes() cuts that land away over it), so that no concrete box stands in
   * the open: a top 0.3 m over the lid, and a slope down to the land on each side that is not another track's tube. A slope stops short of
   * another track, a road or a house; where there is no room for it the wall stays bare. Where the portal is, its end is closed.
   */
  private heap(out: Mesher, r: Run, sections: Section[], near: Surroundings): void {
    const e = this.net.edges[r.edge], n = e.y.length - 1, step = this.step[r.edge];
    // The ends by a portal, and how far on it lies: at the end, or past a short piece of tunnel beyond it, as from the points under the lid at Mortensrud.
    const open = (links: readonly { edge: number }[]) => links.some((l) => !this.net.edges[l.edge].tunnel);
    const ends = (['a', 'b'] as const).flatMap((end) => {
      const on = open(e.next[end]) ? 0 : Math.min(...e.next[end].map((l) => { const f = this.net.edges[l.edge]; return l.edge !== r.edge && open(f.next[l.dir > 0 ? 'b' : 'a']) ? f.length : Infinity; }));
      return on < HEAP ? [[end === 'a' ? 0 : n * step, on] as const] : [];
    });
    if (!ends.length) return;
    const ground = (p: Pose, o: number): number => { const [x, , z] = beside(inward(p), o); return near.height(x, z) - p.y; };
    // The rim of the land that holes() cut: as it is drawn, for what has to meet it.
    const rim = (p: Pose, o: number): number => { const [x, , z] = beside(p, o); return (near.drawn ?? near.height)(x, z) - p.y; };
    const free = (p: Pose, o: number): boolean => { const [x, , z] = beside(p, o); return !near.road(x, z) && !near.building(x, z); };
    const bare = sections.map((c, k) => ends.some(([q, on]) => Math.abs(q - (r.from + k) * step) + on < HEAP) && this.uncovered(r.edge, c, (o) => ground(c.p, o)) > 0 && free(c.p, 0));
    // How high it is by either side: lower under a track that passes over it, but always over the lid.
    const high = sections.map((c): [number, number] => { const by = this.passing(c.p, 5), top = (side: 1 | -1): number => Math.min(HEAPED(c), ...by.filter((o) => o.d * side > -1.5).map((o) => Math.max(OVER(c) + 0.05, o.up - 0.45))); return [top(-1), top(1)]; });
    // How far out the slope on one side of a section reaches past the wall, and how high its foot is: none where there is no room.
    const slope = (c: Section, side: 1 | -1, top: number): [number, number] | undefined => {
      const q = side > 0 ? c.right : c.left; if (!q.end) return undefined;
      const o = q.w + 0.4, other = this.beside(c.p, side, r.edge, 14);
      let k = Math.min(8, Math.max(0.5, (top - ground(c.p, side * (o + 3))) * 1.5), other ? other.d - CLEAR - o : 8);
      while (k >= 0.5 && !free(c.p, side * (o + k))) k /= 2;
      for (const { d, up } of this.passing(c.p, 14, 2.3)) if (d * side > 0 && up - 0.4 < top - (d * side - 1.6 - o) / 1.5) k = Math.min(k, d * side - CLEAR - o);
      return k < 0.5 ? undefined : [o + k, ground(c.p, side * (o + k)) - 0.3];
    };
    // As holes() does, a piece is heaped over where the land is low at either end of it.
    const beside_ = (k: number): boolean => bare[k] || bare[k - 1] === true || bare[k + 1] === true;
    const slopes = sections.map((c, k) => (beside_(k) ? ([slope(c, -1, high[k][0]), slope(c, 1, high[k][1])] as const) : ([undefined, undefined] as const)));
    for (let k = 1; k < sections.length; k++) {
      if (!bare[k - 1] && !bare[k]) continue;
      const a = sections[k - 1], b = sections[k];
      const edge = (c: Section, q: number, side: 1 | -1): Vec => { const w = side > 0 ? c.right : c.left, lap = q === 0 ? -0.02 : q === sections.length - 1 ? 0.02 : 0, v = beside(c.p, side * (w.w + (w.end ? 0.4 : 0)), high[q][side > 0 ? 1 : 0]); return [v[0] + c.p.dx * lap, v[1], v[2] + c.p.dz * lap]; }; // a hair over the next edge's
      out.quad(edge(a, k - 1, -1), edge(a, k - 1, 1), edge(b, k, 1), edge(b, k, -1), TURF);
      // Where the land beside is higher than the earth over the tube, its cut edge is closed down to that, or one would look in under the land.
      for (const side of [-1, 1] as const) {
        const i = side > 0 ? 1 : 0, out2 = (c: Section): number | undefined => { const w = side > 0 ? c.right : c.left; return w.end ? w.w + 0.22 : undefined; }, wa = out2(a), wb = out2(b); if (wa === undefined || wb === undefined) continue;
        const la = high[k - 1][i], lb = high[k][i], N = 4; // in short pieces, as the land may peak between two sections
        const posts = Array.from({ length: N + 1 }, (_, n) => {
          const f = n / N, p = { ...a.p, x: a.p.x + (b.p.x - a.p.x) * f, y: a.p.y + (b.p.y - a.p.y) * f, z: a.p.z + (b.p.z - a.p.z) * f, dx: a.p.dx + (b.p.dx - a.p.dx) * f, dz: a.p.dz + (b.p.dz - a.p.dz) * f }, o = side * (wa + (wb - wa) * f), low = la + (lb - la) * f;
          return [beside(p, o, low - 0.05), beside(p, o, Math.max(low, rim(p, o) + 0.02))] as const;
        });
        for (let n = 0; n < N; n++) { const [A, D] = posts[n], [B, C] = posts[n + 1]; if (D[1] - A[1] < 0.08 && C[1] - B[1] < 0.08) continue; out.quad(A, B, C, D, TURF); out.quad(D, C, B, A, TURF); }
      }
      for (const side of [-1, 1] as const) {
        const i = side > 0 ? 1 : 0, sa = slopes[k - 1][i], sb = slopes[k][i];
        if (!sa || !sb) continue;
        const wa = (side > 0 ? a.right : a.left).w + 0.4, wb = (side > 0 ? b.right : b.left).w + 0.4;
        const ha = high[k - 1][i], hb = high[k][i], [from, to, f, t, wf, wt, hf, ht] = side > 0 ? [a, b, sa, sb, wa, wb, ha, hb] : [b, a, sb, sa, wb, wa, hb, ha];
        out.quad(beside(from.p, side * wf, hf), beside(from.p, side * f[0], f[1]), beside(to.p, side * t[0], t[1]), beside(to.p, side * wt, ht), TURF);
      }
    }
    // Where it ends partway along, as the land rises over the tube again, the land's cut edge across the track is closed down to it too, with a lip of turf.
    const heaped = (k: number): boolean => bare[k - 1] || bare[k];
    for (let k = 1; k < sections.length - 1; k++) {
      if (heaped(k) === heaped(k + 1)) continue;
      const c = sections[k], w0 = -(c.left.w + (c.left.end ? 0.42 : 0)), w1 = c.right.w + (c.right.end ? 0.42 : 0), N = 12;
      const posts = Array.from({ length: N + 1 }, (_, i) => { const o = w0 + ((w1 - w0) * i) / N, low = high[k][o > 0 ? 1 : 0] - 0.05; return [beside(c.p, o, low), beside(c.p, o, Math.max(low + 0.05, rim(c.p, o) + 0.25))] as const; });
      for (let i = 0; i < N; i++) { const [A, D] = posts[i], [B, C] = posts[i + 1]; out.quad(A, B, C, D, TURF); out.quad(D, C, B, A, TURF); }
    }
    // Close the heap where it meets a portal, with a wing wall that slopes down with it, both ways round, as one may look at it from in front or from the slope.
    for (const k of [0, sections.length - 1]) {
      const s = (r.from + k) * step;
      if (!bare[k] || !ends.some(([q, on]) => !on && Math.abs(q - s) < 0.01)) continue;
      const c = sections[k];
      for (const side of [-1, 1] as const) {
        const q = slopes[k][side > 0 ? 1 : 0], w = (side > 0 ? c.right : c.left).w + 0.4;
        if (!q) continue;
        const A = beside(c.p, side * w, high[k][side > 0 ? 1 : 0]), B = beside(c.p, side * q[0], q[1]), C = beside(c.p, side * w, Math.min(q[1], ground(c.p, side * w) - 0.3));
        // Just inside the portal's face, which stands in the same plane, and a hand's breadth apart, as both are seen from both sides.
        const inn = (v: Vec, by: number): Vec => [v[0] + c.p.dx * (k ? -by : by), v[1], v[2] + c.p.dz * (k ? -by : by)];
        out.quad(inn(A, 0.06), inn(B, 0.06), inn(C, 0.06), inn(C, 0.06), CONCRETE); out.quad(inn(A, 0.14), inn(C, 0.14), inn(B, 0.14), inn(B, 0.14), CONCRETE);
      }
    }
  }

  /**
   * The room the tunnels take up in and around a chunk, piece by piece: outlines a hand's breadth outside the walls, from under the floor to the
   * top of the lid. Houses that stand over a shallow tunnel leave their plinths and cellars out of it, see buildings.ts.
   */
  tunnelled(key: string, height: (x: number, z: number) => number): { q: { x: number; z: number }[]; low: number; high: number }[] {
    const out: { q: { x: number; z: number }[]; low: number; high: number }[] = [], roof = this.roofs(height);
    for (const r of this.touching.get(key) ?? []) {
      if (!this.net.edges[r.edge].tunnel) continue;
      const at = (c: Section, side: 1 | -1): { x: number; z: number } => { const q = side > 0 ? c.right : c.left, [x, , z] = beside(c.p, side * (q.w + (q.end ? 0.5 : 0.1))); return { x, z }; };
      for (let k = r.from; k < r.to; k++) {
        const p = this.tube(r.edge).pieces[k], a = { ...p.a, roof: roof(r.edge, k) }, b = { ...p.b, roof: roof(r.edge, k + 1) }, high = Math.max(a.p.y + OVER(a), b.p.y + OVER(b)) + 0.02; // with the platforms
        if (high > height(b.p.x, b.p.z) - 12) out.push({ q: [at(a, -1), at(a, 1), at(b, 1), at(b, -1)], low: Math.min(a.p.y, b.p.y) - 1.5, high });
      }
    }
    return out;
  }

  /** STOPS: whether a road's bridge carries a track's, most of the way: it may begin a little before that one's deck, as at Storo. */
  private borne(edge: number): boolean {
    const { p, y } = this.net.edges[edge]; let on = 0;
    for (let i = 0; i < y.length; i++) if (deckHeight(p[i * 2], p[i * 2 + 1], y[i]) !== undefined) on++;
    return on > y.length / 2;
  }

  /** Outlines of ground to cut away so trams can enter tunnels, where the coarse terrain would cover a bridge deck, and over the metro's cuttings and the ways down to its stations. */
  holes(key: string, height: (x: number, z: number) => number): number[][] {
    const out: number[][] = this.cutting.holes(key, this.net.chunkSize), size = this.net.chunkSize, [i, j] = key.split('_').map(Number), roof = this.roofs(height);
    for (const p of this.wells) { const xs = p.filter((_, k) => k % 2 === 0), zs = p.filter((_, k) => k % 2 === 1); if (Math.max(...xs) > i * size && Math.min(...xs) < (i + 1) * size && Math.max(...zs) > j * size && Math.min(...zs) < (j + 1) * size) out.push(p); }
    for (const r of this.touching.get(key) ?? []) {
      const { tunnel, bridge } = this.net.edges[r.edge];
      if ((!tunnel && !bridge) || (tunnel && (sinsen(this.net.edges[r.edge].p[0], this.net.edges[r.edge].p[1]) || lidded(this.net.edges[r.edge].p[0], this.net.edges[r.edge].p[1]))) || (bridge && overMouth(this.net.edges[r.edge].p[0], this.net.edges[r.edge].p[1]))) continue;
      const s = tunnel ? this.shallow(r, this.sections(r, 2.6), roof) : this.sections(r, 2.5), more = tunnel ? 0.2 : -0.1;
      // The first metres that the scenery draws, as at Storo, may still lie in its open cutting, whose floor is all there is under the track: the land there is no higher than the rails.
      const own = this.net.edges[r.edge].own, low = (c: Section): boolean => { const i = r.from + s.indexOf(c); return !!own?.some((a, q) => q % 2 === 0 && i >= a && i <= own[q + 1]) && height(c.p.x, c.p.z) < c.p.y + 0.3; };
      /** How far the land at a section rises past what a deck or tube lets stand there: more than 0 is in the way. */
      const rise = (c: Section) => {
        if (tunnel && low(c)) return 0;
        if (bridge && this.borne(r.edge) && deckHeight(c.p.x, c.p.z, c.p.y) === undefined) return 0; // STOPS: before the road's bridge begins there is no deck to cover a hole
        const { p, left, right } = c, h = [-left.w, 0, right.w].map((o) => { const [x, , z] = beside(p, o); return height(x, z) - p.y; });
        return tunnel ? this.uncovered(r.edge, c, (o) => { const [x, , z] = beside(inward(p), o); return height(x, z) - p.y; }) : Math.max(...h) + 0.15;
      };
      for (let k = 1; k < s.length; k++) {
        const a = s[k - 1], b = s[k], ra = rise(a), rb = rise(b);
        if (ra <= 0 && rb <= 0) continue;
        const w = (q: Section['left']) => q.w + (q.end ? more : 0.1); // no strip of grass between two decks
        const corners = [beside(a.p, -w(a.left)), beside(a.p, w(a.right)), beside(b.p, w(b.right)), beside(b.p, -w(b.left))];
        // CLEAN2, no see-through gaps at an abutment: where the land falls away from the end of a bridge, as it does in front of its
        // abutment, only as much is cut away as lies in the way, and half a metre more, so that the slope in front is left.
        if (bridge && (ra > 0) !== (rb > 0)) {
          const len = Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z) || 1, f = Math.min(1, Math.max(ra, rb) / Math.abs(ra - rb) + 0.5 / len);
          const lerp = (u: Vec, v: Vec): Vec => [u[0] + (v[0] - u[0]) * f, u[1], u[2] + (v[2] - u[2]) * f];
          if (ra > 0) { corners[2] = lerp(corners[1], corners[2]); corners[3] = lerp(corners[0], corners[3]); } else { corners[0] = lerp(corners[3], corners[0]); corners[1] = lerp(corners[2], corners[1]); }
        }
        out.push(corners.flatMap((c) => [c[0], c[2]]));
      }
    }
    return out;
  }
}

/** How far a tube or deck reaches to one side, and whether it ends there with a wall or goes on into the next track's; `air` where that track is in the open. */
interface Reach { w: number; end: boolean; air?: true }
/** `roof` is the underside of a tube's roof over the rails there (CEILING, or lower where the land lies shallow). */
interface Section { p: Pose; left: Reach; right: Reach; roof: number }
type Height = (x: number, z: number) => number;
/** A piece of tunnel between two samples: its ends, the lit hall it is in, and the station that draws a hall of its own over it. */
interface Piece { a: Section; b: Section; lit?: Hall; own?: Shell }
/** A tunnel edge: its cross-sections, and its pieces, which up to a station's own hall are narrower than those over a platform. */
interface Tube { wide: Section[]; pieces: Piece[] }
/** Two of the metro's tubes lap by this much on either side of the middle between them, as that is not quite the same place seen from each. */
const LAP = 0.3, POINTS = 1.5;

/**
 * The walls of the tunnels stand along the outline of all tubes together, wherever those of one end, begin, part, widen or lie higher: each side of
 * each piece is closed where no other tube's room lies behind it, and open where one does. So there is neither a hole nor a wall that crosses a tube.
 */
interface Room { /** Its corners seen from above. */ ring: [number, number][]; ends: [[number, number], [number, number]]; floor: [number, number]; roof: [number, number]; /** Drawn by a station, which alone knows how high its roof is there. */ hall: boolean }
/** The foot of a wall, and how high its top is over it. */
interface Foot { x: number; y: number; z: number; up: number }
const edgeAt = (c: Section, side: number, low: number): Foot => { const [x, y, z] = beside(c.p, side, low); return { x, y, z, up: c.roof - low }; };
const mix = (a: Foot, b: Foot, t: number): Foot => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, up: a.up + (b.up - a.up) * t });
/** A wall from P to Q, seen from the left of the way between them; `from` and `to` are heights over its foot, else it is as high as the tube, and `more`. */
function panel(out: Mesher, P: Foot, Q: Foot, c: RGB, more = 0, from: [number, number] = [0, 0], to: [number, number] = [P.up + more, Q.up + more]): void {
  out.quad([Q.x, Q.y + to[1], Q.z], [Q.x, Q.y + from[1], Q.z], [P.x, P.y + from[0], P.z], [P.x, P.y + to[0], P.z], c);
}
/** Which part of the way from P to Q lies in a room, at least `deep` metres from its sides. */
function within({ ring }: Room, P: Foot, Q: Foot, deep: number, dx = 0, dz = 0): [number, number] | undefined {
  let from = 0, to = 1, area = 0;
  for (let i = 0; i < 4; i++) { const [a, b] = ring[i], [c, d] = ring[(i + 1) % 4]; area += a * d - c * b; }
  const turn = Math.sign(area);
  for (let i = 0; i < 4 && from < to; i++) {
    const [a, b] = ring[i], [c, d] = ring[(i + 1) % 4], l = Math.hypot(c - a, d - b); if (l < 1e-3) continue;
    // The corners are left behind, right behind, right ahead, left ahead: sides 1 and 3 are its walls, 0 and 2 where the next piece goes on.
    const by = i % 2 ? deep : -0.02, off = (x: number, z: number): number => ((c - a) * (z - b) - (d - b) * (x - a)) / l * turn - by, p = off(P.x + dx, P.z + dz), q = off(Q.x + dx, Q.z + dz);
    if (p < 0 && q < 0) return undefined;
    if (p < 0) from = Math.max(from, p / (p - q)); else if (q < 0) to = Math.min(to, p / (p - q));
  }
  return to - from > 1e-4 ? [from, to] : undefined;
}
/** Stretches of a way, in order and without laps. */
function joined(list: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const [f, t] of list.sort((a, b) => a[0] - b[0])) { const last = out[out.length - 1]; if (last && f <= last[1] + 1e-4) last[1] = Math.max(last[1], t); else out.push([f, t]); }
  return out;
}
/** What is left of the way from P to Q outside all rooms. */
function free(P: Foot, Q: Foot, rooms: readonly Room[], deep: number, taken = joined(rooms.flatMap((r) => { const w = within(r, P, Q, deep); return w ? [w] : []; }))): [number, number][] {
  const out: [number, number][] = [], long = Math.hypot(Q.x - P.x, Q.z - P.z); let at = 0;
  for (const [f, t] of [...taken, [1, 1]]) { if ((f - at) * long > 0.01) out.push([at, f]); at = t; }
  return out;
}
/** Closes the side of a tube from P to Q, seen from the left: a wall where nothing lies behind (`walled`), and over and under where the room there is higher or lower. */
function shut(out: Mesher, P: Foot, Q: Foot, rooms: readonly Room[], walled: boolean, c: RGB, tiled = false, [dx, dz]: readonly [number, number] = [0, 0]): void {
  const deep = dx || dz ? 0 : 0.005, met = rooms.flatMap((room) => { const on = within(room, P, Q, deep, dx, dz); return on ? [{ room, on }] : []; }), taken = joined(met.map((m): [number, number] => [...m.on]));
  if (walled) for (const [f, t] of free(P, Q, rooms, deep, taken)) {
    const a = mix(P, Q, f), b = mix(P, Q, t); panel(out, a, b, c);
    if (tiled) { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = ((b.z - a.z) / l) * 0.01, nz = (-(b.x - a.x) / l) * 0.01; panel(out, { ...a, x: a.x + nx, z: a.z + nz }, { ...b, x: b.x + nx, z: b.z + nz }, BAND, 0, [2.7 - FLOOR, 2.7 - FLOOR], [3.1 - FLOOR, 3.1 - FLOOR]); }
  }
  for (const [f, t] of taken) {
    const a = mix(P, Q, f), b = mix(P, Q, t), here = met.filter((m) => m.on[1] > f - 1e-4 && m.on[0] < t + 1e-4);
    const reach = (p: Foot): [low: number, high: number, least: number] => { // the lowest floor and the highest roof behind it there, and the lowest a station's roof may be
      let low = p.y, high = p.y + p.up, least = high;
      for (const { room: { ends: [A, B], floor, roof } } of here) { const ux = B[0] - A[0], uz = B[1] - A[1], s = Math.max(0, Math.min(1, ((p.x - A[0]) * ux + (p.z - A[1]) * uz) / (ux * ux + uz * uz || 1))); low = Math.min(low, floor[0] + (floor[1] - floor[0]) * s); high = Math.max(high, roof[0] + (roof[1] - roof[0]) * s); least = Math.min(least, floor[0] + (floor[1] - floor[0]) * s - FLOOR + LOWEST); }
      return [low - p.y, high - p.y, least - p.y];
    };
    const A = reach(a), B = reach(b);
    if (A[1] > a.up + 0.005 || B[1] > b.up + 0.005) panel(out, b, a, SHADE, 0, [b.up, a.up], [B[1] + 0.1, A[1] + 0.1]);
    if (A[0] < -0.005 || B[0] < -0.005) panel(out, b, a, SHADE, 0, [B[0] - 0.1, A[0] - 0.1], [0, 0]);
    if (here.every((m) => m.room.hall)) { panel(out, a, b, c, 0, [A[2], B[2]]); panel(out, b, a, c, 0, [B[2], A[2]]); }
  }
}
type Up = number | ((s: Section) => number);
/** The underside and the top of a tube's roof, and the top of the earth heaped on it. */
/** Where a tunnel's mouth opens straight into a cutting of a place with land of its own, as at Røa, its last cross-section lies on the edge between them: what land it has over it is asked for a little further in. */
function inward(p: Pose): Pose {
  const floor = (q: Pose): boolean => !!placeAt(q.x, q.z)?.floor(q.x, q.z); if (!floor(p)) return p;
  for (const o of [-0.4, 0.4]) { const q = { ...p, x: p.x + p.dx * o, z: p.z + p.dz * o }; if (!floor(q)) return q; }
  return p;
}
const UNDER = (s: Section): number => s.roof, OVER = (s: Section): number => s.roof + LID - CEILING, HEAPED = (s: Section): number => OVER(s) + 0.3;
/** A quad between two cross-sections. Corners are [side, height, extra width]; seen from its front, `from` is on the left. */
function strip(out: Mesher, a: Section, b: Section, from: readonly [1 | -1, Up, number?], to: readonly [1 | -1, Up, number?], c: RGB): void {
  const at = (s: Section, [side, up, extra = 0]: readonly [1 | -1, Up, number?]): Vec =>
    beside(s.p, side * ((side > 0 ? s.right : s.left).w + extra * ((side > 0 ? s.right : s.left).end ? 1 : 0)), typeof up === 'number' ? up : up(s));
  out.quad(at(a, from), at(a, to), at(b, to), at(b, from), c);
}

/** A point `side` metres to the right of the track at a pose. */
export const beside = (p: Pose, side: number, up = 0): Vec => [p.x - p.dz * side, p.y + up, p.z + p.dx * side];
const cell = (x: number, z: number) => Math.floor(x / 10) * 100003 + Math.floor(z / 10);
function push<K, V>(m: Map<K, V[]>, k: K, ...v: V[]): void { const l = m.get(k); if (l) l.push(...v); else m.set(k, v); }
function extend(m: Map<string, Run[]>, key: string, edge: number, i: number): void {
  const list = m.get(key), last = list?.[list.length - 1];
  if (last && last.edge === edge && last.to === i - 1) last.to = i;
  else push(m, key, { edge, from: i - 1, to: i });
}
