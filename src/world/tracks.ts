import { suburban } from '../sim/rules';
import { Kind } from '../shade/lamps';
import type { EdgeData, NetworkData, StopSite } from '../map';
import { inside } from './index2d';
import type { Platform } from './stops/layout';
import { yard } from './areas/oslos/plan';
import { inBox as sinsen } from './areas/sinsen/land';
import { deckHeight } from './decks';
import { buried, roof } from './land';
import { Cutting } from './metro/cutting';
import { holes as wells, opened, underground, type Underground } from './areas/undergrounds/plan';
import { Mesher, rgb, type Part, type RGB, type SignalPost, type Switch, type Vec } from './mesh';
import { onBridge as overMouth } from './structures/mouth/plan';
import { lidded } from './structures/west/land';

export const WIRE = 5.6, GAUGE = 1.435;
/** How high the wire hangs over the rails, which climb `rise` a metre here: lower under low bridges and in tunnels, and gently down to them, so that it starts to sink 16 m before. */
export function wireOver(p: Pose, rise = 0): number {
  let low = WIRE;
  for (let d = -16; d <= 16; d += 2) {
    const y = p.y + rise * d, r = roof(p.x + p.dx * d, p.z + p.dz * d, y + 2); if (r === undefined) continue;
    const under = r - y - 0.12; low = Math.min(low, under + Math.max(0, Math.abs(d) - 2) * Math.max(0.03, (WIRE - under) / 14));
  }
  return low;
}
/** Nothing may stand closer than this to the middle of any track. */
export const CLEAR = 2.1;
const BLADE = 7; // metres of moving rail at points
/** Vertices per cross-section of a rail; numbers 2 and 3 are its running surface. */
export const RAIL = 6;
const CEILING = 6.3, LID = 6.9;

const STEEL = rgb('#4b5157'), DARK = rgb('#15181a'), RUST = rgb('#5d4a3e'), SHINE = rgb('#c3c8cc'), CONCRETE = rgb('#9b978f');
const SHADE = rgb('#6f6c67'), DECK = rgb('#77746f'), LAMP = rgb('#fff1cf'), BLADE_ON = rgb('#f1f4f6'), BLADE_OFF = rgb('#7d858b');
/** The metro's own track: ballast, the sleepers seen as one band, the yellow cover of the third rail, and the tiled walls of its stations. */
const BALLAST = rgb('#7d756a'), SLEEPERS = rgb('#6a645b'), COVER = rgb('#bfae6c'), TILES = rgb('#cfcabd'), BAND = rgb('#2f5a8a');
/** The top of the ballast under the metro's rails, just over the ground beside them (BED in tools/world.mjs), and the floor of its tunnels. */
const BED = 0.015, FLOOR = -0.35;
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
export interface Surroundings { road(x: number, z: number): boolean; /** `least` leaves out lower ones. */ building(x: number, z: number, least?: number): boolean; height(x: number, z: number): number }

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
  private readonly segments = new Map<number, number[]>(); // 10 m cells -> edge, sample pairs
  private readonly platforms = new Map<number, number[]>();
  private readonly step: number[];
  /** Rails replaced by blades: per edge end, [left, right] seen from node a to b. */
  private readonly bladed = new Map<number, { a: [boolean, boolean]; b: [boolean, boolean] }>();
  /** The halls of the metro's stations underground, by edge. */
  private readonly halls = new Map<number, Hall[]>();
  /** Where the metro's track lies in a cutting between walls. */
  readonly cutting: Cutting;
  /** The ways out of the metro's halls under the middle of town, through doors in their walls and holes in the ground. */
  private readonly under: Underground;
  private readonly wells: number[][];

  /**
   * Places others have taken, as x, z pairs: `posts` put up elsewhere, and points all over the platforms, closer than 1.5 m.
   * Without the latter, platforms are taken to be 4 m wide.
   */
  constructor(readonly net: NetworkData, private readonly posts: number[] = [], platforms?: number[]) {
    const size = net.chunkSize, add = <T>(m: Map<string, T[]>, x: number, z: number, v: T) => push(m, `${Math.floor(x / size)}_${Math.floor(z / size)}`, v);
    this.step = net.edges.map((e) => e.length / (e.y.length - 1));
    this.cutting = new Cutting(net);
    this.under = underground(net); this.wells = wells(this.under);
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
    for (let i = 0; platforms && i < platforms.length; i += 4) push(this.platforms, cell(platforms[i], platforms[i + 1]), ...platforms.slice(i, i + 4));
    if (!platforms) for (const s of net.stops) {
      for (let at = s.from; at <= s.to + 1; at += 2) {
        const p = this.pose(s.edge, at, s.dir);
        for (const side of [2, 3.4]) { const [x, , z] = beside(p, side * s.side); push(this.platforms, cell(x, z), x, z, p.y, net.edges[s.edge].third && net.edges[s.edge].tunnel ? 1 : 0); }
      }
    }
    net.signals.forEach((s, i) => { const p = this.pose(s.edge, s.s); add(this.signals, p.x, p.z, i); });
    for (const s of net.stops) if (net.edges[s.edge].third && net.edges[s.edge].tunnel && !s.own) push(this.halls, s.edge, this.hall(s));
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
  private beside(p: Pose, side: 1 | -1, self: number, most = 7): { d: number; same: boolean } | undefined {
    let best: { d: number; same: boolean } | undefined;
    const own = this.net.edges[self];
    for (const list of this.around(this.segments, p.x, p.z, most > 9 ? 2 : 1)) for (let k = 0; k < list.length; k += 2) {
      if (list[k] === self) continue;
      const e = this.net.edges[list[k]], i = list[k + 1], x = e.p[i * 2] - p.x, z = e.p[i * 2 + 1] - p.z;
      if (Math.abs(e.y[i] - p.y) > 2.5 || Math.abs(x * p.dx + z * p.dz) > 2.2) continue;
      const lateral = (z * p.dx - x * p.dz) * side;
      if (lateral > 0.6 && lateral < (best?.d ?? most)) best = { d: lateral, same: !e.tunnel === !own.tunnel && !e.bridge === !own.bridge };
    }
    return best;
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
    const runs = this.runs.get(key) ?? [];
    for (const whole of runs) for (const r of this.drawn(whole)) {
      const e = this.net.edges[r.edge];
      this.rail(rails, r);
      if (e.third) this.bed(props, r); // the metro has a third rail and no wire
      else for (let i = r.from; i < r.to; i += 4) { const a = this.at(r.edge, i), b = this.at(r.edge, Math.min(r.to, i + 4)); line(beside(a, 0, wireOver(a, this.rise(r.edge, i))), beside(b, 0, wireOver(b, this.rise(r.edge, Math.min(r.to, i + 4))))); }
      if (e.tunnel) { if (!sinsen(e.p[0], e.p[1]) && !lidded(e.p[0], e.p[1])) this.tunnel(props, lights, r, lamps); } // those have a model of their own
      else if (e.bridge && deckHeight(e.p[0], e.p[1], e.y[0]) === undefined && !overMouth(e.p[0], e.p[1])) this.bridge(props, r, near); // or on a road bridge: see decks.ts, or in the street over Akerselva at Bjørvika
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

    // Poles with a bracket over the track. Where the whole width is street, the wire hangs from the houses instead.
    const standing: number[] = [];
    for (const { edge, s } of this.poles.get(key) ?? []) {
      const e = this.net.edges[edge];
      if (e.tunnel || e.third) continue;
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
    const skip = Math.min(Math.round(BLADE / this.step[r.edge]), n);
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
  private edgeOf(p: Pose, side: 1 | -1, self: number, half: number): { w: number; end: boolean } {
    const other = this.beside(p, side, self);
    if (!other) return { w: half, end: true };
    return other.same ? { w: other.d / 2 + 0.02, end: false } : { w: Math.min(half, Math.max(1.7, other.d / 2)), end: true };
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
      out.push({ p, left: this.edgeOf(p, -1, r.edge, half), right: this.edgeOf(p, 1, r.edge, half) });
    }
    return out;
  }

  private tunnel(out: Mesher, lights: Mesher, r: Run, lamps: number[]): void {
    const e = this.net.edges[r.edge], sections = this.sections(r, 2.6), n = e.y.length - 1, low = e.third ? FLOOR : 0.02, halls = this.halls.get(r.edge) ?? [];
    // At a metro station the tunnel opens out over the platform into a lit hall with tiled walls.
    const every = Math.max(1, Math.round(8 / this.step[r.edge]));
    const hall = sections.map((c, k) => { const s = (r.from + k) * this.step[r.edge], h = halls.find((q) => s >= q.from && s <= q.to); if (h) c[h.side > 0 ? 'right' : 'left'] = { w: h.w, end: h.end }; return h; });
    for (let k = 1; k < sections.length; k++) {
      const a = sections[k - 1], b = sections[k], lit = hall[k - 1] && hall[k];
      strip(out, a, b, [-1, low, 0.4], [1, low, 0.4], SHADE);
      strip(out, a, b, [1, CEILING], [-1, CEILING], lit ? CONCRETE : SHADE);
      strip(out, a, b, [-1, LID, 0.4], [1, LID, 0.4], CONCRETE);
      for (const side of [-1, 1] as const) {
        if (!(side > 0 ? a.right.end && b.right.end : a.left.end && b.left.end)) {
          // Two of the metro's tracks under one roof may not lie quite as high: a skirt over the edge of the lower half closes the slit.
          if (e.third) for (const [u, v] of [[a, b], [b, a]]) strip(out, u, v, [side, CEILING + 1], [side, CEILING], SHADE);
          continue;
        }
        const [from, to] = side > 0 ? [a, b] : [b, a], tiled = lit && lit.side === side;
        if (tiled && this.door(a, b, side)) continue; // a way up to the street leaves the hall here
        strip(out, to, from, [side, CEILING], [side, low], tiled ? TILES : SHADE);
        if (tiled) strip(out, to, from, [side, 3.1, -0.01], [side, 2.7, -0.01], BAND);
        strip(out, from, to, [side, LID, 0.4], [side, -1.5, 0.4], CONCRETE);
      }
      if (lit) {
        if ((r.from + k) % every === 0) { // a row of lamps over the platform
          const [x, y, z] = beside(b.p, lit.side * (lit.end ? (1.6 + lit.w) / 2 : lit.w * 0.85), CEILING - 0.1);
          lights.box(x, y, z, b.p.dx, b.p.dz, 0.3, 0.06, 6, LAMP);
          if ((r.from + k) % (2 * every) === 0) lamps.push(x, y, z, b.p.dx, b.p.dz, Kind.tunnel, 0, 0);
        }
      } else if ((r.from + k) % 6 === 0) {
        const [x, y, z] = beside(b.p, b.right.end ? b.right.w - 0.5 : 0, CEILING - 0.12);
        lights.box(x, y, z, b.p.dx, b.p.dz, 0.16, 0.08, 1.4, LAMP); lamps.push(x, y, z, b.p.dx, b.p.dz, Kind.tunnel, 0, 0);
      }
    }
    // Portal faces where the tunnel meets open track.
    for (const [end, i] of [['a', 0], ['b', n]] as const) {
      const at = i === 0 ? r.from === 0 : r.to === n;
      if (!at || e.next[end].some((l) => this.net.edges[l.edge].tunnel)) continue;
      const c = sections[i === 0 ? 0 : sections.length - 1], p = i === 0 ? c.p : { ...c.p, dx: -c.p.dx, dz: -c.p.dz };
      const [left, right] = i === 0 ? [c.left, c.right] : [c.right, c.left];
      const L = -left.w - (left.end ? 1.6 : 0), R = right.w + (right.end ? 1.6 : 0);
      const face = (x: number, y: number): Vec => beside(p, x, y);
      out.quad(face(L, CEILING), face(R, CEILING), face(R, LID + 0.8), face(L, LID + 0.8), CONCRETE);
      if (left.end) out.quad(face(L, -1.5), face(-left.w, -1.5), face(-left.w, CEILING), face(L, CEILING), CONCRETE);
      if (right.end) out.quad(face(right.w, -1.5), face(R, -1.5), face(R, CEILING), face(right.w, CEILING), CONCRETE);
      // Where the metro's track ends in its tunnel, as where the map does, a wall closes it: both ways round, to be seen from either side.
      if (!e.next[end].length) for (const [u, v] of [[-left.w, right.w], [right.w, -left.w]]) out.quad(face(u, low), face(v, low), face(v, CEILING), face(u, CEILING), SHADE);
    }
  }

  /** Whether a door out of a metro hall (areas/undergrounds/plan.ts) leaves the wall open between two sections. */
  private door(a: Section, b: Section, side: 1 | -1): boolean {
    const w = (s: Section): number => (side > 0 ? s.right : s.left).w, p = beside(a.p, side * w(a)), q = beside(b.p, side * w(b));
    return opened(this.under, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2, (p[1] + q[1]) / 2 + 1);
  }

  /** Outlines of ground to cut away so trams can enter tunnels, where the coarse terrain would cover a bridge deck, and over the metro's cuttings and the ways down to its stations. */
  holes(key: string, height: (x: number, z: number) => number): number[][] {
    const out: number[][] = this.cutting.holes(key, this.net.chunkSize), size = this.net.chunkSize, [i, j] = key.split('_').map(Number);
    for (const p of this.wells) { const xs = p.filter((_, k) => k % 2 === 0), zs = p.filter((_, k) => k % 2 === 1); if (Math.max(...xs) > i * size && Math.min(...xs) < (i + 1) * size && Math.max(...zs) > j * size && Math.min(...zs) < (j + 1) * size) out.push(p); }
    for (const r of this.touching.get(key) ?? []) {
      const { tunnel, bridge } = this.net.edges[r.edge];
      if ((!tunnel && !bridge) || (tunnel && (sinsen(this.net.edges[r.edge].p[0], this.net.edges[r.edge].p[1]) || lidded(this.net.edges[r.edge].p[0], this.net.edges[r.edge].p[1]))) || (bridge && overMouth(this.net.edges[r.edge].p[0], this.net.edges[r.edge].p[1]))) continue;
      const s = this.sections(r, tunnel ? 2.6 : 2.5), more = tunnel ? 0.2 : -0.1;
      const inTheWay = ({ p, left, right }: Section) => {
        const h = [-left.w, 0, right.w].map((o) => { const [x, , z] = beside(p, o); return height(x, z) - p.y; });
        return tunnel ? h[1] < LID + 0.5 : Math.max(...h) > -0.15;
      };
      for (let k = 1; k < s.length; k++) {
        const a = s[k - 1], b = s[k];
        if (!inTheWay(a) && !inTheWay(b)) continue;
        const w = (q: Section['left']) => q.w + (q.end ? more : 0.1); // no strip of grass between two decks
        out.push([beside(a.p, -w(a.left)), beside(a.p, w(a.right)), beside(b.p, w(b.right)), beside(b.p, -w(b.left))].flatMap((c) => [c[0], c[2]]));
      }
    }
    return out;
  }
}

interface Section { p: Pose; left: { w: number; end: boolean }; right: { w: number; end: boolean } }
/** A quad between two cross-sections. Corners are [side, height, extra width]; seen from its front, `from` is on the left. */
function strip(out: Mesher, a: Section, b: Section, from: readonly [1 | -1, number, number?], to: readonly [1 | -1, number, number?], c: RGB): void {
  const at = (s: Section, [side, up, extra = 0]: readonly [1 | -1, number, number?]): Vec =>
    beside(s.p, side * ((side > 0 ? s.right : s.left).w + extra * ((side > 0 ? s.right : s.left).end ? 1 : 0)), up);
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
