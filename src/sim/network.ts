import type { EdgeData, Link, NetworkData, StopSite } from '../map';
import type { Pose, Turn } from './types';

/** A route shorter than this before the buffers counts as "a dead end nearby". */
const DEAD_END = 400;

export interface PointsOption { turn: Turn; edge: number; dir: 1 | -1; lines: string[]; towards: string }

export const flip = (l: Link): Link => ({ edge: l.edge, dir: -l.dir as 1 | -1 });
export const same = (a: Link, b: Link): boolean => a.edge === b.edge && a.dir === b.dir;
export const key = (l: Link): number => l.edge * 2 + (l.dir < 0 ? 1 : 0);
/** Signed angle between two directions, positive to the right (x east, z south). */
const angle = (ax: number, az: number, bx: number, bz: number): number => Math.atan2(ax * bz - az * bx, ax * bx + az * bz);

/** The whole track graph, looked at one directed edge (Link) at a time. */
/** One set of points, whichever track leads into them: they are known by the ways on. */
export const pointsKey = (exits: Link[]): string => exits.map(key).join();

export class Network {
  /** Points that go back by themselves once a tram is clear: the option they return to, by `pointsKey`. */
  readonly returns = new Map<string, number>();
  private readonly stopsBy: StopSite[][];
  private readonly signalsBy: { index: number; s: number }[][];
  private readonly linesBy: string[][];
  /** Longest run possible from each link, capped at DEAD_END. */
  private readonly run: Float64Array;
  private readonly preferred: (number | undefined)[] = [];
  private called?: Set<StopSite>;

  constructor(readonly data: NetworkData) {
    const links = data.edges.length * 2;
    this.stopsBy = Array.from({ length: links }, () => []);
    this.signalsBy = Array.from({ length: links }, () => []);
    this.linesBy = Array.from({ length: links }, () => []);
    for (const stop of data.stops) this.stopsBy[key(stop)].push(stop);
    data.signals.forEach((g, index) => this.signalsBy[key(g)].push({ index, s: g.s }));
    for (const list of [...this.stopsBy, ...this.signalsBy]) list.sort((a, b) => a.s - b.s);
    for (let k = 1; k < links; k += 2) { this.stopsBy[k].reverse(); this.signalsBy[k].reverse(); }
    for (const line of data.lines) for (const d of line.dirs) for (const l of d.path) {
      const on = this.linesBy[key(l)];
      if (!on.includes(line.id)) on.push(line.id);
    }

    this.run = new Float64Array(links);
    for (let changed = true; changed;) {
      changed = false;
      for (let k = 0; k < links; k++) {
        const l: Link = { edge: k >> 1, dir: k & 1 ? -1 : 1 };
        let on = 0;
        for (const n of this.exits(l)) on = Math.max(on, this.run[key(n)]);
        const run = Math.min(DEAD_END, data.edges[l.edge].length + on);
        if (run > this.run[k] + 1e-6) { this.run[k] = run; changed = true; }
      }
    }
  }

  edge(l: { edge: number }): EdgeData { return this.data.edges[l.edge]; }
  /** Where a tram can go on to after this link, left to right. */
  exits(l: Link): Link[] { const { next } = this.edge(l); return l.dir === 1 ? next.b : next.a; }
  /** Stops and signals that apply to this direction, in the order they are met. `s` is from node a. */
  stopsOn(l: Link): StopSite[] { return this.stopsBy[key(l)]; }
  signalsOn(l: Link): { index: number; s: number }[] { return this.signalsBy[key(l)]; }
  /** Lines that run over this link in this direction. */
  linesOn(l: Link): string[] { return this.linesBy[key(l)]; }

  /** Whether any of the trams' lines calls at a platform. */
  tramsCall(site: StopSite): boolean {
    this.called ??= new Set(this.data.lines.filter((l) => !this.data.edges[l.dirs[0]?.path[0]?.edge]?.third).flatMap((l) => l.dirs.flatMap((d) => d.stops.map((i) => this.data.stops[i]))));
    return this.called.has(site);
  }
  /** The trams' own track under the metro's signals (JAR in tools/railway.mjs). */
  tramsOwn(l: { edge: number }): boolean { const e = this.edge(l); return !!e.metro && !e.third; }
  /**
   * Under the metro's signals the points between its track and the trams' own lie by themselves for whatever comes: a tram is led onto the trams'
   * track (at Jar into its stop, at Bekkestua to the buffers, east of Jar towards Øraker), and a metro train straight on along the metro's.
   * Out of the trams' tracks at Bekkestua both take the way out. The exit, or undefined where the points are the driver's.
   */
  led(from: Link, metro: boolean): number | undefined {
    const exits = this.exits(from);
    if (exits.length < 2 || !this.edge(from).metro) return undefined;
    const own = exits.map((l) => this.tramsOwn(l)), mine = own.flatMap((is, i) => (is === !metro ? [i] : []));
    if (!own.includes(true)) return undefined;
    if (own.includes(false)) return mine.length === 1 ? mine[0] : mine.reduce((a, b) => (Math.abs(this.veer(from, exits[b])) < Math.abs(this.veer(from, exits[a])) ? b : a));
    const right = exits.flatMap((l, i) => (this.edge(l).way !== -l.dir ? [i] : []));
    return right.length === 1 ? right[0] : undefined;
  }
  /** Tracks side by side that end at buffers, where the signals lead a tram into a free one (3 and 4 at Bekkestua): the one its line uses first. */
  berths(from: Link): Link[] | undefined {
    const exits = this.exits(from);
    if (exits.length < 2 || !exits.every((l) => this.tramsOwn(l) && !this.exits(l).length)) return undefined;
    return [...exits].sort((a, b) => this.linesOn(b).length - this.linesOn(a).length);
  }
  /** Every track that leads into points where one can go two ways. */
  splits(): Link[] { return this.data.edges.flatMap((_, edge) => ([1, -1] as const).flatMap((dir) => (this.exits({ edge, dir }).length > 1 ? [{ edge, dir }] : []))); }
  /** Whether the signals set the points after this link, and not the driver. */
  signalled(from: Link, metro: boolean): boolean { return this.led(from, metro) !== undefined || !!this.berths(from); }

  height(edge: number, s: number): number {
    const { y, length } = this.data.edges[edge];
    const f = Math.max(0, Math.min(y.length - 1, (s / length) * (y.length - 1)));
    const i = Math.min(y.length - 2, Math.floor(f));
    return y[i] + (f - i) * (y[i + 1] - y[i]);
  }

  /** Position `s` metres from node a, facing along `dir`. Clamped to the edge. */
  pose(edge: number, s: number, dir: 1 | -1 = 1): Pose {
    const { p, y, length } = this.data.edges[edge];
    const last = y.length - 2;
    const f = Math.max(0, Math.min(last + 1, (s / length) * (last + 1)));
    const i = Math.min(last, Math.floor(f)), t = f - i, a = i * 2;
    // Blend neighbouring segment directions so heading changes smoothly between samples.
    const o = Math.max(0, Math.min(last, t < 0.5 ? i - 1 : i + 1)) * 2, w = Math.abs(t - 0.5);
    const ux = p[a + 2] - p[a], uz = p[a + 3] - p[a + 1];
    const dx = ux * (1 - w) + (p[o + 2] - p[o]) * w, dz = uz * (1 - w) + (p[o + 3] - p[o + 1]) * w;
    const l = (Math.hypot(dx, dz) || 1) * dir;
    return { x: p[a] + t * ux, y: y[i] + t * (y[i + 1] - y[i]), z: p[a + 1] + t * uz, dx: dx / l, dz: dz / l };
  }

  /** Pose at the start or end of a link, in its direction. */
  entry(l: Link): Pose { return this.pose(l.edge, l.dir === 1 ? 0 : this.edge(l).length, l.dir); }
  exit(l: Link): Pose { return this.pose(l.edge, l.dir === 1 ? this.edge(l).length : 0, l.dir); }

  /** Change of heading where two links meet; 0 in perfect data. */
  kink(from: Link, to: Link): number {
    const a = this.exit(from), b = this.entry(to);
    return angle(a.dx, a.dz, b.dx, b.dz);
  }

  /** How far to the side a way on leads, judged 25 m out because all ways start out in line at the points. */
  veer(from: Link, to: Link): number {
    const start = this.exit(from);
    let at = to, left = 25;
    for (let i = 0; i < 20 && left > this.edge(at).length; i++) {
      const on = this.exits(at);
      if (!on.length) break;
      left -= this.edge(at).length;
      const here = at;
      at = on.reduce((a, b) => (Math.abs(this.kink(here, b)) < Math.abs(this.kink(here, a)) ? b : a));
    }
    const { length } = this.edge(at), d = Math.min(left, length);
    const p = this.pose(at.edge, at.dir === 1 ? d : length - d);
    return angle(start.dx, start.dz, p.x - start.x, p.z - start.z);
  }

  /** The way points lie until someone moves them: index into exits(). */
  prefer(from: Link): number {
    return this.preferred[key(from)] ??= this.findPreferred(from);
  }

  private findPreferred(from: Link): number {
    const exits = this.exits(from);
    if (exits.length < 2) return 0;
    const wrong = (l: Link) => this.edge(l).way === -l.dir, berth = this.berths(from)?.[0];
    if (berth) return exits.findIndex((l) => same(l, berth));
    // At Øraker one way goes out onto the metro's: the points lie for it if a line of trams goes on there, as 13 does to Bekkestua, else against it.
    const onto = this.edge(from).metro ? undefined : exits.find((l) => this.edge(l).metro), goesOn = !!onto && this.linesOn(onto).some((id) => this.linesOn(from).includes(id));
    const cost = exits.map((l) => Math.abs(this.veer(from, l))
      + (this.run[key(l)] < DEAD_END ? 100 : 0)
      + (this.edge(l).depot && !this.edge(from).depot ? 10 : 0) // never wander into a depot
      + (onto && same(l, onto) !== goesOn ? 20 : 0)
      + (wrong(l) && !wrong(from) ? 10 : 0)); // nor onto the oncoming track
    return cost.indexOf(Math.min(...cost));
  }

  /** Description of each way on from a set of facing points. `lie` tells how other points on the way are set. */
  options(from: Link, lie: (at: Link) => number): PointsOption[] {
    const exits = this.exits(from), veers = exits.map((l) => this.veer(from, l));
    const k = veers.reduce((best, v, i) => (Math.abs(v) < Math.abs(veers[best]) ? i : best), 0);
    const fork = Math.abs(veers[k]) > 0.2 && Math.min(...veers) < 0 && Math.max(...veers) > 0;
    return exits.map((l, i) => ({
      turn: fork ? (veers[i] < 0 ? 'left' : 'right') : i < k ? 'left' : i > k ? 'right' : 'straight',
      edge: l.edge, dir: l.dir, lines: this.linesOn(l), towards: this.towards(from, l, lie),
    }));
  }

  /** The next stop met that way if no later points are moved, else the depot or terminus it leads to. */
  private towards(from: Link, to: Link, lie: (at: Link) => number): string {
    const depot = (l: Link) => this.data.depots.find((d) => d.id === this.edge(l).depot)?.name;
    // The track to turn on at Øraker, where line 13 once ended and a tram can still turn back, goes by that stop.
    const turns = !this.edge(from).metro && !this.edge(to).metro && this.exits(from).some((l) => this.edge(l).metro) && this.stopsOn(from).at(-1);
    if (turns) return turns.name;
    let before = from, at = to;
    for (let d = 0; d < 5000;) {
      if (depot(at) && !depot(before)) return depot(at)!;
      // Against the traffic no stops apply, but those passed still tell where the track leads. Not on the metro, where a tram
      // on the wrong track is only going back: from the end of line 13 at Øraker the track goes on to Jar that way.
      const stop = this.stopsOn(at)[0] ?? (this.edge(at).way === -at.dir && !this.edge(at).metro ? this.stopsOn(flip(at)).at(-1) : undefined);
      if (stop) return stop.name;
      const exits = this.exits(at);
      if (!exits.length) break;
      d += this.edge(at).length;
      before = at;
      at = exits[lie(at)];
    }
    const terminus = this.data.lines.flatMap((l) => l.dirs).find((d) => d.path.some((l) => same(l, to)))?.to;
    return depot(at) ?? terminus ?? 'End of track';
  }
}
