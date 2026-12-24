import type { Link, StopSite } from '../map';
import { metroBlocks } from './metroblocks';
import { flip, key, pointsKey, same, type Network, type PointsOption } from './network';
import type { Pose, RailView, StopAhead } from './types';

/** Known track ahead of the front (topped up to AHEAD when it falls below MIN_AHEAD) and kept behind it, metres. */
const AHEAD = 2000, MIN_AHEAD = 1200, BEHIND = 200;
/** Small kinks where edges meet are spread over this distance to each side. */
const BLEND = 4;

interface Segment { link: Link; from: number; to: number; /** Change of heading on entry. */ kink: number }
/** Facing points at the end of segment `seg`. */
export interface Facing { s: number; seg: number }

/** Index of the last item at or before s, or 0. */
function before(list: { s: number }[], s: number): number {
  let a = 0, b = list.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (list[m].s <= s) a = m; else b = m - 1; }
  return a;
}

/**
 * The strip of track a tram is on: the trail behind it and the route the points now give ahead,
 * unrolled along the odometer. With a `route` it is laid out once, and changes only if points on it are moved.
 */
export class RailPath implements RailView {
  /** Answers instead while the tram is off the rails. */
  elsewhere?: (s: number) => Pose;
  end = 0;
  /** Where the path begins, and whether the track does too. */
  get begin(): number { return this.segs[0].from; }
  get blunt(): boolean { return !this.network.exits(flip(this.segs[0].link)).length; }
  /** `end` is a real end of track; otherwise it is only as far as the path has been worked out. */
  deadEnd = false;
  /** In order of `s`, for the direction of travel only. */
  stops: StopAhead[] = [];
  signals: { index: number; s: number }[] = [];
  /** The metro's main signals the same way, by index into metroBlocks(network).signals. */
  metro: { index: number; s: number }[] = [];
  facing: Facing[] = [];
  private segs: Segment[] = [];
  private limits: { s: number; v: number }[] = [];
  private cursor = 0;
  /** Points on the route that now lie another way, and the rest of the route in case they are moved back. */
  detour?: { s: number; rest: Link[] };
  /** Points the driver has moved stay that way. Kept by the ways on, as several tracks may lead into the same points. */
  private readonly moved = new Map<string, number>();
  private described = new Map<number, PointsOption[]>();

  /** The odometer reads 0 where the first link begins. `front` is where the tram stands on it. */
  constructor(readonly network: Network, start: Link, front: number, private route?: Link[], /** How much further on than its marker the train stops at a platform. */ readonly shift?: (site: StopSite) => number, /** A train of the metro's, which its signals lead another way than a tram where the trams have tracks of their own. */ readonly train = false) { this.place(start, front, route); }

  /** Lays the path out afresh, for a new shift or fast travel. On a line the points start as at the depot; roaming, they stay as the driver left them. */
  place(start: Link, front: number, route?: Link[]): void {
    const { network } = this;
    this.route = route; this.segs = []; this.detour = this.elsewhere = undefined;
    for (const id of [...this.moved.keys()]) if (route || network.returns.has(id)) this.moved.delete(id);
    this.described.clear();
    for (const l of route ?? [start]) this.push(l);
    while (front - this.segs[0].from < BEHIND) {
      const back = flip(this.segs[0].link), exits = network.exits(back);
      if (!exits.length) break;
      const link = flip(exits[network.prefer(back)]), to = this.segs[0].from;
      this.segs.unshift({ link, from: to - network.edge(link).length, to, kink: 0 });
    }
    this.extend(front);
  }

  private push(link: Link): void {
    const from = this.segs.at(-1)?.to ?? 0;
    this.segs.push({ link, from, to: from + this.network.edge(link).length, kink: 0 });
  }

  private extend(front: number): void {
    const { network, segs } = this;
    if (!this.route || this.detour) {
      while (segs[segs.length - 1].to - front < AHEAD) {
        const at = segs[segs.length - 1].link, exits = network.exits(at);
        if (!exits.length) break;
        this.push(exits[this.lie(at)]);
      }
      while (segs[0].to < front - BEHIND) segs.shift();
    }
    this.index();
  }

  /** Rebuilds everything looked up by odometer from the list of segments. */
  private index(): void {
    const { network, segs } = this;
    const blocks = metroBlocks(network);
    this.stops = []; this.signals = []; this.metro = []; this.facing = []; this.limits = []; this.cursor = 0;
    segs.forEach((seg, i) => {
      const { link, from, to } = seg, edge = network.edge(link);
      const odo = (s: number) => (link.dir === 1 ? from + s : to - s);
      seg.kink = i ? network.kink(segs[i - 1].link, link) : 0;
      for (const site of network.stopsOn(link)) this.stops.push({ site, s: odo(site.s + (this.shift?.(site) ?? 0) * site.dir) });
      for (const g of network.signalsOn(link)) this.signals.push({ index: g.index, s: odo(g.s) });
      if (edge.metro) for (const g of blocks.signalsOn(link)) this.metro.push({ index: g.index, s: odo(g.s) });
      // Read backwards, each limit starts where it would have ended.
      const { limits } = edge;
      for (let k = 0; k < limits.length; k++) {
        const j = link.dir === 1 ? k : limits.length - 1 - k;
        const s = link.dir === 1 ? from + limits[j].s : to - (limits[j + 1]?.s ?? edge.length);
        if (this.limits.at(-1)?.v !== limits[j].v) this.limits.push({ s, v: limits[j].v });
      }
      if (i < segs.length - 1 && network.exits(link).length > 1) this.facing.push({ s: to, seg: i });
    });
    this.end = segs[segs.length - 1].to;
    this.deadEnd = !network.exits(segs[segs.length - 1].link).length;
  }

  /** Call as the tram moves, to keep enough path ahead and drop what is far behind. */
  advance(front: number): void {
    if ((!this.route || this.detour) && !this.deadEnd && this.end - front < MIN_AHEAD) this.extend(front);
  }

  /** The link travelled before a set of points, and which way on is set. */
  arriving(f: Facing): Link { return this.segs[f.seg].link; }
  chosen(f: Facing): number {
    const on = this.segs[f.seg + 1].link;
    return this.network.exits(this.arriving(f)).findIndex((l) => same(l, on));
  }

  /** How the points at the end of a link lie: index into its exits. */
  lie(at: Link): number { const id = pointsKey(this.network.exits(at)); return this.network.led(at, this.train) ?? this.moved.get(id) ?? this.network.returns.get(id) ?? this.network.prefer(at); }
  /** Whether the metro's signals set these points, so that they are no business of the driver's. */
  signalled(f: Facing): boolean { return this.network.signalled(this.arriving(f), this.train); }
  /** The edges from `s` on, as far as `reach` metres. */
  *edgesOn(s: number, reach: number): Generator<number> { for (const seg of this.segs) if (seg.to > s && seg.from < s + reach) yield seg.link.edge; }
  options(f: Facing): PointsOption[] {
    const from = this.arriving(f);
    let known = this.described.get(key(from));
    if (!known) this.described.set(key(from), known = this.network.options(from, (at) => this.lie(at)));
    return known;
  }

  /** Moves points ahead. Everything beyond them is worked out afresh. */
  choose(f: Facing, option: number, front: number): void {
    const exits = this.network.exits(this.arriving(f)), link = exits[option];
    this.moved.set(pointsKey(exits), option);
    this.described.clear();
    if (this.route) this.detour ??= { s: f.s, rest: this.segs.slice(f.seg + 1).map((seg) => seg.link) };
    this.segs.length = f.seg + 1;
    if (this.detour?.s === f.s && same(link, this.detour.rest[0])) {
      for (const l of this.detour.rest) this.push(l);
      this.detour = undefined;
    } else this.push(link);
    this.extend(front);
  }

  /**
   * The signals lead the tram onto another of the tracks that end at buffers (Network.berths): the way it was to take until now changes, also on a
   * line, and it is still on its line there.
   */
  berth(f: Facing, link: Link, front: number): void {
    if (same(this.segs[f.seg + 1].link, link)) return;
    this.segs.length = f.seg + 1;
    this.push(link);
    if (this.route && !this.detour) this.route = [...this.route.slice(0, -1), link]; // they end a line
    if (!this.route || this.detour) this.moved.set(pointsKey(this.network.exits(this.arriving(f))), this.network.exits(this.arriving(f)).findIndex((l) => same(l, link)));
    this.described.clear();
    this.extend(front);
  }

  /** Points with a return drive go back as the rear of a tram passes them either way, between two odometer readings. */
  release(from: number, to: number, front: number): void {
    const { network } = this, past = (s: number) => s > from && s <= to;
    for (const [id, option] of network.returns) {
      if ((this.moved.get(id) ?? option) === option) continue;
      const here = this.facing.filter((f) => pointsKey(network.exits(this.arriving(f))) === id);
      if (!here.some((f) => past(f.s)) && !this.segs.some((seg, i) => i && past(seg.from) && pointsKey(network.exits(flip(seg.link))) === id)) continue;
      this.moved.set(id, option);
      this.described.clear();
      const again = here.find((f) => f.s > front); // on a loop the same points come round once more
      if (again && !this.route) this.choose(again, option, front);
    }
  }

  /** The route as it is laid out, for a line. */
  get laidOut(): Link[] { return this.route ?? []; }
  /** Gives up the route: from here on the path follows the points. */
  leaveRoute(): void { this.route = this.detour = undefined; }

  /** How the points near `s` lie under this path, also those it runs through from behind. */
  laid(s: number, reach: number): { node: number; edge: number }[] {
    const { network, segs } = this, out: { node: number; edge: number }[] = [];
    for (let i = 1; i < segs.length && segs[i].from < s + reach; i++) {
      if (segs[i].from < s - reach) continue;
      const a = segs[i - 1].link, b = segs[i].link, node = network.edge(b)[b.dir === 1 ? 'a' : 'b'];
      if (network.exits(flip(b)).length > 1) out.push({ node, edge: a.edge });
      if (network.exits(a).length > 1) out.push({ node, edge: b.edge });
    }
    return out;
  }

  /**
   * Turns the path round for a tram of this length whose front is at `front`: its rear becomes the front at
   * the same odometer reading, and the track it came along is what lies ahead.
   */
  reverse(front: number, length: number): void {
    const turned = (s: number) => 2 * front - length - s;
    this.segs = this.segs.reverse().map(({ link, from, to }) => ({ link: flip(link), from: turned(to), to: turned(from), kink: 0 }));
    // Where the metro's signals set the points ahead, they lead it on by the right track, and not back the way it came.
    if (!this.route) {
      const led = this.segs.findIndex(({ link, to }, i) => { const on = to > front && i < this.segs.length - 1 ? this.network.led(link, this.train) : undefined; return on !== undefined && !same(this.network.exits(link)[on], this.segs[i + 1].link); });
      if (led >= 0) { this.segs.length = led + 1; this.described.clear(); }
    }
    this.extend(front);
  }

  private find(s: number): number {
    const { segs } = this;
    let i = Math.min(this.cursor, segs.length - 1); // calls cluster around the tram, so start from the last one
    while (i > 0 && s < segs[i].from) i--;
    while (i < segs.length - 1 && s >= segs[i].to) i++;
    return this.cursor = i;
  }

  /** The edge under a point, and the distance from its node a. */
  locate(s: number): Link & { s: number } {
    const { link, from, to } = this.segs[this.find(s)];
    const d = Math.max(0, Math.min(to - from, s - from));
    return { ...link, s: link.dir === 1 ? d : to - from - d };
  }

  height(s: number): number { const at = this.locate(s); return this.network.height(at.edge, at.s); }

  /** Continues in a straight line past both ends, so a tram's tail always has somewhere to be. */
  pose(s: number): Pose {
    if (this.elsewhere) return this.elsewhere(s);
    const { segs } = this;
    const c = Math.max(segs[0].from, Math.min(this.end, s)), at = this.locate(c), i = this.cursor;
    const p = this.network.pose(at.edge, at.s, at.dir);
    let turn = 0;
    for (let j = i; j > 0 && c - segs[j].from < BLEND; j--) turn -= segs[j].kink * (0.5 - (c - segs[j].from) / (2 * BLEND));
    for (let j = i + 1; j < segs.length && segs[j].from - c < BLEND; j++) turn += segs[j].kink * (0.5 - (segs[j].from - c) / (2 * BLEND));
    if (turn) {
      const cos = Math.cos(turn), sin = Math.sin(turn), { dx, dz } = p;
      p.dx = dx * cos - dz * sin;
      p.dz = dx * sin + dz * cos;
    }
    p.x += p.dx * (s - c);
    p.z += p.dz * (s - c);
    return p;
  }

  grade(s: number): number { return (this.height(s + 4) - this.height(s - 4)) / 8; }

  curvature(s: number): number {
    const a = this.pose(s - 5), b = this.pose(s + 5);
    return Math.asin(Math.max(-1, Math.min(1, a.dx * b.dz - a.dz * b.dx))) / 10;
  }

  limit(s: number): number { return this.limits[before(this.limits, s)].v; }

  /** Lowest limit anywhere under the tram: the whole vehicle must clear a slow section before speeding up. */
  limitOver(from: number, to: number): number {
    let i = before(this.limits, from), v = this.limits[i].v;
    while (++i < this.limits.length && this.limits[i].s <= to) v = Math.min(v, this.limits[i].v);
    return v;
  }

  nextLimit(s: number): { s: number; v: number } | undefined {
    const i = before(this.limits, s);
    return this.limits[this.limits[i].s > s ? i : i + 1];
  }
}
