/**
 * The metro's main signals and the blocks of track they guard. No graphics here: src/world/metro/signals.ts draws them.
 *
 * What is known in public: today's signalling dates from the 1960s, with track circuits (the current in the rails is
 * shorted by the axles of a train) and red and green lights that a driver must stop at when red (Teknisk Ukeblad,
 * 29 September 2015); and the metro standard has had automatic train protection from the start (Wikipedia). Where the
 * real signals stand is not public, so they are put where a railway needs them: past the end of every platform, before
 * points that split or join tracks, and on long stretches between. A signal shows stop while a train is anywhere
 * on the track from it to the next signals ahead, and clear otherwise.
 *
 * Between Øraker and Bekkestua the trams of line 13 run on the metro's track, with tracks and platforms of their own beside it at Jar and
 * Bekkestua. There the signals also set the points by the kind of vehicle that comes, and give the track where two ways meet to one at a
 * time: see `Route` and `call`. That trams were led into their stop at Jar while the metro ran past is how it was; how the signals did it
 * is not public, so the rules here are plain ones that do the same.
 */
import type { Link } from '../map';
import { holds } from './berths';
import { flip, key, same, type Network } from './network';
import type { Service } from './service';

export type MetroAspect = 'stop' | 'clear';
/** A stretch of one edge, as distances from node a. */
export interface BlockSpan { edge: number; from: number; to: number }
export interface MetroSignal {
  /** The track the signal governs, in the direction it governs; `s` from node a. */
  link: Link; s: number;
  /** Past a platform, before points, or between them on a long stretch. */
  kind: 'exit' | 'points' | 'block';
  /** The station it stands at, or the one the track leads to. */
  name: string;
  /** The block it guards: from the signal to the next signals ahead, along the metro's track where the trams' own parts from it. */
  spans: BlockSpan[];
}
/**
 * What must be free before a train may pass a signal, as it runs along the metro's track or the trams' own: the track up to the next signal, and
 * whatever lies too close beside it. Two that want some of the same track are never given at a time. `plain` is the same without the crossovers
 * to the other track, for a train that does not take one: the metro's trains need not wait there for each other. `berths` are the tracks at
 * the buffers it leads to, one of which must be free.
 */
interface Route { spans: BlockSpan[]; plain: BlockSpan[]; berths: Link[] }
/** A train that has asked for a signal, or been given one. */
interface Call { index: number; own: boolean; /** The track it is given, or wants. */ spans: BlockSpan[]; train: Service; /** It has been given the route. */ given: boolean; berth?: Link; }
/** A place along a train. */
export type Place = { link: Link; s: number };

/** Past the stopping marker, so that a train that stops a little long has not yet passed it. */
const EXIT = 12;
/**
 * Where points come soon after a platform: a signal stands 8 m before them if it can, else NEAR before them and PAST beyond the
 * marker, else halfway between, so that it is plainly before the points and plainly past the train (at Løren west, 10.6 m apart).
 */
const NEAR = 6, PAST = 5.5;
/** Before points. */
const POINTS = 40;
/** A signal this far before points already protects them. */
const COVERS = 300;
/** Two signals closer than this are one. Every block a train is in sees one of its places along it (alongTrain), as they are closer than this. */
const APART = 60;
/** Stretches longer than this between signals get a block signal in the middle. */
const LONGEST = 1600;
/** How far a block is followed at most. */
const REACH = 5000;

/** Out of a track of the trams' own: a signal so far before the points, where both trams clear each other, but at least PAST beyond the marker. */
const OUT = 38;
/** How much of the trams' own track that a tram turns off onto must be free, if no signal stands on it: beyond, it runs on sight. */
const INTO = 110;
/** Two tracks nearer to each other than this, middle to middle, cannot both have a train on them: a tram and an MX3000 (2.65 and 3.2 m wide), and two trams. */
const FOUL = 3.1, TRAMS = 2.85;
/** Metres before a signal at which a train asks for it: a metro train early enough never to brake for a tram that need not go first. */
const CALL = { train: 800, tram: 450 };
/** A train that has not been heard of while so many others asked is gone. */
/** Metres before a clear signal from which it must not turn to stop in a train's face. */
const SUDDEN = 350;
const LOST = 400;

/** Track under the metro's signals that is driven this way in service. */
export function governed(network: Network, l: Link): boolean {
  const e = network.edge(l);
  return !!(e.metro || e.third) && !e.depot && e.way !== -l.dir;
}

/**
 * A piece run the other way in service that is no longer than this still belongs to the block it leads off: the short links of
 * the crossovers by Kringsjå, Sinsen, Vollebekk, Hovseter and Carl Berners plass, so that a train standing on one holds the signal.
 */
const SHORT = 100;
/**
 * Where the track goes on from a link, on governed track; a short piece mapped the other way counts where there is nothing else.
 * A long one is the oncoming track, beyond a crossover (at Stortinget), where a block of this track must not reach.
 */
const plain = (network: Network, list: Link[]): Link[] => {
  const ours = list.filter((n) => governed(network, n));
  return ours.length || list.length !== 1 || !(network.edge(list[0]).metro || network.edge(list[0]).third) || network.edge(list[0]).length > SHORT ? ours : list;
};
const onwards = (network: Network, l: Link): Link[] => plain(network, network.exits(l));
/** The links that lead into this one, the same way. */
const from = (network: Network, l: Link): Link[] => plain(network, network.exits(flip(l)).map(flip));
const room = (network: Network, { link, s }: Place): number => (link.dir === 1 ? network.edge(link).length - s : s);

/** `d` metres on along the track, as long as the way is plain; otherwise as far as it goes, short of the end by `short`. */
function forth(network: Network, at: Place, d: number, short = 2): Place {
  let { link, s } = at;
  for (let i = 0; i < 20; i++) {
    const left = room(network, { link, s });
    if (d <= left) return { link, s: s + d * link.dir };
    const next = onwards(network, link);
    if (next.length !== 1 || from(network, next[0]).length !== 1 || !governed(network, next[0])) return { link, s: s + Math.max(0, left - short) * link.dir };
    d -= left; link = next[0]; s = link.dir === 1 ? 0 : network.edge(link).length;
  }
  return { link, s };
}
/** `d` metres on along every way from a place, through any points. */
function everyWay(network: Network, at: Place, d: number, depth = 0): Place[] {
  const left = room(network, at);
  if (d <= left) return [{ link: at.link, s: at.s + d * at.link.dir }];
  if (depth > 20) return [];
  return onwards(network, at.link).flatMap((l) => everyWay(network, { link: l, s: l.dir === 1 ? 0 : network.edge(l).length }, d - left, depth + 1));
}
/** The same backwards. */
function back(network: Network, at: Place, d: number, short = 2): Place {
  let { link, s } = at;
  for (let i = 0; i < 20; i++) {
    const left = link.dir === 1 ? s : network.edge(link).length - s;
    if (d <= left) return { link, s: s - d * link.dir };
    const before = from(network, link);
    if (before.length !== 1 || onwards(network, before[0]).length !== 1 || !governed(network, before[0])) return { link, s: s - Math.max(0, left - short) * link.dir };
    d -= left; link = before[0]; s = link.dir === 1 ? network.edge(link).length : 0;
  }
  return { link, s };
}

/** Metres along governed track from one place to another, if it lies ahead within `most`. */
function ahead(network: Network, a: Place, b: Place, most: number): number | undefined {
  const d = (b.s - a.s) * a.link.dir;
  if (b.link.edge === a.link.edge && b.link.dir === a.link.dir && d >= 0) return d <= most ? d : undefined;
  const left = room(network, a);
  if (left > most) return undefined;
  let best: number | undefined;
  for (const n of onwards(network, a.link)) {
    const rest = ahead(network, { link: n, s: n.dir === 1 ? 0 : network.edge(n).length }, b, most - left - 0.01);
    if (rest !== undefined && (best === undefined || left + rest < best)) best = left + rest;
  }
  return best;
}

/** Whether two routes want more than a metre of the same track. */
const shares = (a: BlockSpan[], b: BlockSpan[]): boolean => a.some((p) => b.some((q) => q.edge === p.edge && Math.min(p.to, q.to) - Math.max(p.from, q.from) > 1));
/** Of the ways on, those a train takes along the metro's track, or a tram along its own where that parts from it. */
const along = (network: Network, list: Link[], own: boolean): Link[] => {
  const mine = list.filter((l) => network.tramsOwn(l) === own);
  return mine.length && mine.length < list.length ? mine : list;
};

export class MetroBlocks {
  readonly signals: MetroSignal[] = [];
  /** By signal: along the metro's track, and along the trams' own where it parts from it before the next signal. Only where the trams come. */
  private readonly routes = new Map<number, { main: Route; own?: Route; /** The first edge of the trams' own. */ onto?: number }>();
  /** Signals out of the trams' stops from which a tram next comes to one that leads to the buffers, and that one. */
  private readonly before = new Map<number, number>();
  private readonly trains = new Map<Service, number>();
  /** By train: the signal ahead that it has asked for, and those it has passed and still has track of. */
  private readonly calls = new Map<Service, Call>();
  private held: Call[] = [];
  /** Trams let out of a stop on their way to the buffers. */
  private readonly bound = new Set<Service>();
  /** Track by the points where only a train with a clear signal has any business: too close to another track, and between the points at the buffers. */
  private readonly apart: BlockSpan[][] = [];
  private asked = 0;
  /** Signals by link, in the order a train meets them. */
  private readonly on = new Map<number, { index: number; s: number }[]>();
  /** Blocks by edge. */
  private readonly spans = new Map<number, { index: number; from: number; to: number }[]>();
  private occupied = new Set<number>();

  constructor(readonly network: Network) {
    const { data } = network, put = (at: Place, kind: MetroSignal['kind'], name: string): boolean => {
      if (this.signals.some((g) => (ahead(network, g, at, APART) ?? ahead(network, at, g, APART)) !== undefined)) return false;
      this.signals.push({ link: at.link, s: at.s, kind, name, spans: [] });
      this.index();
      return true;
    };
    // The metro's track first: a signal there may cover the points on the trams' own just after.
    const links: Link[] = data.edges.flatMap((_, edge) => ([1, -1] as const).map((dir) => ({ edge, dir }))).filter((l) => governed(network, l)).sort((a, b) => +network.tramsOwn(a) - +network.tramsOwn(b));
    // Past the end of every platform.
    for (const stop of data.stops) {
      if (!governed(network, stop)) continue;
      // How far on the points are, if they come within EXIT + 8.
      const marker = { link: { edge: stop.edge, dir: stop.dir }, s: stop.s };
      if (network.tramsOwn(stop)) { // just before the place where the tracks come too close, or past the platform
        const points = ahead(network, marker, forth(network, marker, COVERS, 0), COVERS + 1)!;
        if (points < COVERS - 1 && network.exits(stop).length) put(forth(network, marker, Math.max(PAST, points - OUT), 0), 'exit', stop.name);
        continue;
      }
      const look = EXIT + 8, points = ahead(network, marker, forth(network, marker, look, 0), look + 1)!;
      const past = points >= look - 0.01 ? EXIT : Math.min(EXIT, points - 8) >= 6 ? Math.min(EXIT, points - 8) : points - NEAR >= PAST ? points - NEAR : points >= 10 ? points / 2 : points - 2;
      const at = forth(network, marker, Math.max(0, past), 0);
      if (this.next(at, APART).some((n) => n.index >= 0 || n.d >= APART)) put(at, 'exit', stop.name); // not at the buffers
    }
    // Before points that split the track, and before those where it joins another, unless a signal stands close before them.
    const towards = (l: Link) => { for (let at = l, i = 0; i < 40; i++) { const stop = network.stopsOn(at)[0]; if (stop) return stop.name; const n = onwards(network, at); if (!n.length) break; at = n[0]; } return ''; };
    const splits = (l: Link) => onwards(network, l).length > 1, joins = (l: Link) => onwards(network, l).length === 1 && from(network, onwards(network, l)[0]).length > 1;
    for (const kind of [splits, joins]) for (const l of links) {
      if (!kind(l)) continue;
      const end: Place = { link: l, s: l.dir === 1 ? network.edge(l).length : 0 };
      // Not one that far back up or down a steep line in the open (Holmenkollbanen climbs at 5 to 6 %), out of sight of the points.
      const y = network.exit(l).y, before = back(network, end, POINTS), climbs = Math.abs(network.pose(before.link.edge, before.s).y - y) > 0.04 * POINTS;
      const steep = (g: Place, d: number) => { const dy = Math.abs(network.pose(g.link.edge, g.s).y - y); return climbs && !network.edge(l).tunnel && dy >= 4 && dy > 0.045 * d; };
      if (this.signals.some((g) => { const d = ahead(network, g, end, COVERS); return d !== undefined && d >= POINTS / 2 && !steep(g, d); })) continue;
      put(back(network, end, POINTS), 'points', towards(onwards(network, l)[0]));
    }
    // Block signals where the next signal is far away, halfway there.
    for (let k = 0; k < this.signals.length; k++) {
      const g = this.signals[k], far = this.farthest(g);
      // EAST: where points come close on (the crossovers at Mortensrud), halfway along each way past them.
      if (far > LONGEST && !put(forth(network, g, far / 2), 'block', g.name)) for (const at of everyWay(network, g, far / 2)) put(at, 'block', g.name);
    }
    // And the same where a line begins or ends far from the first signal: along each track that has no signal yet.
    for (const l of links) {
      const { length } = network.edge(l);
      if (length < LONGEST || this.signalsOn(l).length) continue;
      for (let s = LONGEST / 2; s < length - APART; s += LONGEST / 2) put({ link: l, s: l.dir === 1 ? s : length - s }, 'block', towards(l));
    }
    this.signals.forEach((g, i) => { g.spans = this.block(g, i); });
    this.join();
    for (const [i, g] of this.signals.entries()) for (const p of g.spans) {
      const list = this.spans.get(p.edge);
      if (list) list.push({ index: i, ...p }); else this.spans.set(p.edge, [{ index: i, ...p }]);
    }
  }

  private index(): void {
    this.on.clear();
    this.signals.forEach((g, index) => {
      const k = key(g.link), list = this.on.get(k);
      if (list) list.push({ index, s: g.s }); else this.on.set(k, [{ index, s: g.s }]);
    });
    for (const [k, list] of this.on) list.sort((a, b) => (k & 1 ? b.s - a.s : a.s - b.s));
  }

  /** Signals on this link, in the order they are met. */
  signalsOn(l: Link): { index: number; s: number }[] { return this.on.get(key(l)) ?? []; }

  /** The next signal met from a place, on each way on: index and metres, or none within `most`. */
  private next(at: Place, most: number, out: { index: number; d: number }[] = [], gone = 0, depth = 0): { index: number; d: number }[] {
    const { network } = this, { link, s } = at, g = this.signalsOn(link).find((x) => (x.s - s) * link.dir > 0.5);
    if (g) { out.push({ index: g.index, d: gone + (g.s - s) * link.dir }); return out; }
    const left = room(network, at);
    if (left >= most || depth > 200) { out.push({ index: -1, d: gone + left }); return out; }
    const n = onwards(network, link);
    if (!n.length) out.push({ index: -1, d: gone + left });
    for (const l of n) this.next({ link: l, s: l.dir === 1 ? 0 : network.edge(l).length }, most - left, out, gone + left, depth + 1);
    return out;
  }
  /** How far on the next signal is, the farthest way: Infinity on a way that has none before the end of the track. */
  private farthest(g: MetroSignal): number {
    return Math.max(...this.next(g, REACH).map((n) => (n.index < 0 ? (n.d >= REACH ? n.d : 0) : n.d)));
  }

  /** The track from a signal on to the next signals ahead, on every way on. */
  private block(g: Place, self: number): BlockSpan[] {
    const { network } = this, out: BlockSpan[] = [];
    const walk = ({ link, s }: Place, left: number, depth = 0): void => {
      const n = this.signalsOn(link).find((x) => x.index !== self && (x.s - s) * link.dir > 0.5), end = n ? n.s : link.dir === 1 ? network.edge(link).length : 0;
      out.push({ edge: link.edge, from: Math.min(s, end), to: Math.max(s, end) });
      const d = Math.abs(end - s);
      if (n || d >= left || depth > 200) return;
      for (const l of along(network, onwards(network, link), false)) walk({ link: l, s: l.dir === 1 ? 0 : network.edge(l).length }, left - d, depth + 1);
    };
    walk(g, REACH);
    return out;
  }

  /** Tells the signals where every train is: places along each, as many as make sure that every block it is in sees one. */
  occupy(places: readonly Place[]): void {
    const now = new Set<number>();
    for (const { link, s } of places) for (const p of this.spans.get(link.edge) ?? []) if (s >= p.from - 0.01 && s <= p.to + 0.01) now.add(p.index);
    this.occupied = now;
  }

  /** What a signal shows: to the train that has asked for it, and else whether its block is free. */
  aspect(index: number): MetroAspect {
    let near: Call | undefined;
    if (this.routes.has(index)) for (const c of this.calls.values()) if (c.index === index && (!near || c.given)) near = c;
    return near ? (near.given ? 'clear' : 'stop') : this.occupied.has(index) || (this.routes.has(index) && this.taken(index, this.routes.get(index)!.main.plain)) ? 'stop' : 'clear';
  }

  // ---------- where the trams come ----------

  /** Works out the routes at the signals by the trams' own tracks. */
  private join(): void {
    const { network, signals } = this, { edges } = network.data, own = edges.flatMap((e, i) => (e.metro && !e.third ? [i] : []));
    if (!own.length) return;
    /** By "edge/other": places on the edge, each with one on the other too close to it, as distances from their nodes a. */
    const close = new Map<string, [number, number][]>();
    const box = (i: number) => { const p = edges[i].p; let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity]; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); } return [x0 - 5, x1 + 5, z0 - 5, z1 + 5]; };
    for (const i of own) {
      const [x0, x1, z0, z1] = box(i), e = edges[i], n = e.y.length - 1;
      edges.forEach((f, j) => {
        if (j === i || !(f.metro || f.third) || (j < i && own.includes(j)) || !f.p.some((x, k) => !(k & 1) && x > x0 && x < x1 && f.p[k + 1] > z0 && f.p[k + 1] < z1)) return;
        const within = f.third ? FOUL : TRAMS, m = f.y.length - 1, pairs: [number, number][] = [];
        for (let k = 0; k <= n; k++) for (let q = 0; q <= m; q++) if (Math.hypot(e.p[2 * k] - f.p[2 * q], e.p[2 * k + 1] - f.p[2 * q + 1]) < within && Math.abs(e.y[k] - f.y[q]) < 3) pairs.push([(k / n) * e.length, (q / m) * f.length]);
        if (pairs.length) { close.set(`${i}/${j}`, pairs); close.set(`${j}/${i}`, pairs.map(([a, b]) => [b, a])); }
      });
    }
    /** The parts of other tracks too close to these. */
    const fouls = (spans: BlockSpan[]): BlockSpan[] => {
      const on = new Set(spans.map((p) => p.edge)), more: BlockSpan[] = [];
      for (const [k, pairs] of close) {
        const [edge, other] = k.split('/').map(Number);
        if (!on.has(edge) || on.has(other)) continue;
        const there = pairs.filter(([s]) => spans.some((p) => p.edge === edge && s >= p.from && s <= p.to)).map(([, s]) => s).sort((a, b) => a - b);
        for (const s of there) { const last = more.at(-1); if (last?.edge === other && s - last.to < 8 && s >= last.from) last.to = s; else more.push({ edge: other, from: s, to: s }); }
      }
      return more.filter((p) => p.to > p.from);
    };
    const way = (index: number, mine: boolean, plain: boolean): { spans: BlockSpan[]; berths: Link[]; onto?: number } => {
      const spans: BlockSpan[] = [], berths: Link[] = [];
      let onto: number | undefined;
      const walk = ({ link, s }: Place, left: number, depth = 0): void => {
        const n = this.signalsOn(link).find((x) => x.index !== index && (x.s - s) * link.dir > 0.5), end = n ? n.s : link.dir === 1 ? edges[link.edge].length : 0, d = Math.abs(end - s), stop = !n && d > left ? s + left * link.dir : end;
        spans.push({ edge: link.edge, from: Math.min(s, stop), to: Math.max(s, stop) });
        if (n || d >= left || depth > 200) return;
        const tracks = network.berths(link);
        if (tracks) { if (!berths.length) berths.push(...tracks); return; }
        const list = onwards(network, link), all = along(network, list, mine), straight = network.exits(link)[network.prefer(link)], ways = plain && all.length > 1 && all.some((l) => same(l, straight)) ? [straight] : all;
        for (const l of ways) {
          const parts = mine && network.tramsOwn(l) && !network.tramsOwn(link);
          if (parts) onto ??= l.edge;
          walk({ link: l, s: l.dir === 1 ? 0 : edges[l.edge].length }, parts ? INTO : left - d, depth + 1);
        }
      };
      walk(signals[index], REACH);
      return { spans: [...spans, ...fouls(spans)], berths, onto };
    };
    const route = (index: number, mine: boolean) => { const { spans, berths, onto } = way(index, mine, false); return { route: { spans, berths, plain: way(index, mine, true).spans }, onto }; };
    signals.forEach((g, i) => {
      const main = route(i, false), mine = route(i, true), mixed = mine.onto !== undefined;
      if (!mixed && !main.route.spans.some((p) => own.includes(p.edge))) return;
      this.routes.set(i, { main: main.route, own: mixed ? mine.route : undefined, onto: mine.onto });
      g.spans = main.route.spans;
    });
    for (const [k, pairs] of close) {
      const edge = Number(k.split('/')[0]), spans: BlockSpan[] = [];
      for (const s of pairs.map(([s]) => s).sort((a, b) => a - b)) { const last = spans.at(-1); if (last && s - last.to < 8) last.to = s; else spans.push({ edge, from: s, to: s }); }
      this.apart.push(spans);
    }
    for (const r of this.routes.values()) if (r.own?.berths.length) this.apart.push(r.own.spans.filter((p) => own.includes(p.edge) && !r.own!.berths.some((l) => l.edge === p.edge)));
    // A tram is let out of its stop at Jar only when there is a track for it at the buffers it goes to: it waits there, and not on the metro's track.
    for (const [index, r] of this.routes) {
      if (signals[index].kind !== 'exit' || !network.tramsOwn(signals[index].link) || r.main.berths.length) continue;
      const open = [index], seen = new Set(open);
      for (let far = open.shift(); far !== undefined && seen.size < 30; far = open.shift()) {
        if (this.routes.get(far)?.own?.berths.length) { this.before.set(index, far); break; }
        for (const n of this.next(signals[far], REACH)) if (n.index >= 0 && !seen.has(n.index)) { seen.add(n.index); open.push(n.index); }
      }
    }
  }

  /** The routes given to others that this one cannot be given with, and trains in the way. */
  private taken(index: number, spans: BlockSpan[], train?: Service): boolean {
    for (const c of this.calls.values()) if (c.given && c.train !== train && (c.index === index || shares(c.spans, spans))) return true;
    // One that has passed this same signal is where it is; it is only from elsewhere that its way comes across this one's.
    if (this.held.some((c) => c.train !== train && c.index !== index && shares(c.spans, spans))) return true;
    for (const t of this.trains.keys()) if (t !== train && this.inside(t, spans)) return true;
    return false;
  }
  private inside(t: Service, spans: BlockSpan[]): boolean {
    const { tram, path } = t, n = Math.ceil(tram.type.length / 8);
    if (t.loose) return false;
    for (let i = 0; i <= n; i++) {
      const { edge, s } = path.locate(tram.s - (i / n) * tram.type.length);
      if (spans.some((p) => p.edge === edge && s >= p.from - 0.01 && s <= p.to + 0.01)) return true;
    }
    return false;
  }

  /** Whether another train stands on a train's way to the signal ahead of it, and so comes to that first. */
  private behind(train: Service, signal: number): boolean {
    const { tram, path } = train;
    const way = new Set(path.edgesOn(tram.s, signal - tram.s)); let spans: BlockSpan[] | undefined;
    for (const t of this.trains.keys()) {
      if (t === train || t.loose || !alongTrain(t.tram.type.length).some((part) => way.has(t.path.locate(t.tram.s - part * t.tram.type.length).edge))) continue;
      if (!spans) {
        spans = [];
        for (let at = tram.s + 1; ; at = Math.min(signal, at + 5)) {
          const { edge, s } = path.locate(at), last = spans.at(-1);
          if (last?.edge === edge) { last.from = Math.min(last.from, s); last.to = Math.max(last.to, s); } else spans.push({ edge, from: s, to: s });
          if (at >= signal) break;
        }
      }
      if (this.inside(t, spans)) return true;
    }
    return false;
  }

  /** All there are, from whoever knows them all (fleet.ts). Those it does not name are gone. */
  watch(trains: readonly Service[]): void {
    if (!this.routes.size) return;
    const all = new Set(trains);
    for (const map of [this.trains, this.calls, this.bound] as const) for (const t of map.keys()) if (!all.has(t)) map.delete(t);
    this.held = this.held.filter((c) => all.has(c.train));
    for (const t of trains) this.trains.set(t, this.asked);
  }

  /** Whether a train may be put down where it stands: not among the points where trams and metro meet, nor on track that another has been given. */
  mayAppear(train: Service): boolean {
    // Nor in front of somebody who has the signal there clear and is too near to stop for it.
    for (const t of this.trains.keys()) if (t !== train && !t.loose) for (const { index, s } of t.path.metro) {
      if (s <= t.tram.s) continue;
      if (s > t.tram.s + SUDDEN) break;
      if (this.seenBy(t, index) === 'clear' && this.inside(train, this.signals[index].spans)) return false;
    }
    for (const spans of this.apart) if (this.inside(train, spans)) return false;
    return ![...this.calls.values(), ...this.held].some((c) => c.given && c.train !== train && this.inside(train, c.spans));
  }

  /**
   * A train says where it is, every step, and asks for the signal it comes to: the metro's from far off, unless it has a stop to make before it or
   * its doors are open. The signal is cleared for it if the track is free and nobody else has been given any of it, a metro train before a
   * tram, and stays so until the train has run past and out of that track. Returns the track at the buffers a tram has been given, if any.
   */
  call(train: Service): Link | undefined {
    if (!this.routes.size || train.alone) return undefined;
    const { tram, path } = train, now = ++this.asked, { calls, trains } = this;
    const here = !!this.network.edge(path.locate(tram.s)).metro || !!this.network.edge(path.locate(tram.s - tram.type.length)).metro, before = calls.get(train);
    const next = train.loose ? undefined : path.metro.find((m) => m.s > tram.s);
    if (!here && !before && !(next && next.s - tram.s < CALL.tram)) { if (trains.delete(train)) { this.bound.delete(train); this.held = this.held.filter((c) => c.train !== train); } return undefined; }
    trains.set(train, now);
    if ((now & 63) === 0) for (const [t, at] of trains) if (now - at > LOST) { trains.delete(t); calls.delete(t); this.bound.delete(t); this.held = this.held.filter((c) => c.train !== t); }
    // What it was given stays its own until its tail is out of it.
    if (before?.given && next?.index !== before.index) { this.held.push(before); calls.delete(train); }
    if (this.held.length) this.held = this.held.filter((c) => c.train !== train || this.inside(train, c.spans));
    if (!next || !this.routes.has(next.index)) { if (calls.get(train)?.index !== next?.index) calls.delete(train); return undefined; }
    const d = next.s - tram.s, stop = train.current;
    if (d > (path.train ? CALL.train : CALL.tram) || tram.doorsOpen || tram.rear || (stop && stop.s < next.s && stop.s > tram.s + 0.5) || train.finished) { calls.delete(train); return undefined; }
    const r = this.routes.get(next.index)!;
    let own = false;
    if (r.onto !== undefined) for (const e of path.edgesOn(next.s, 400)) if (e === r.onto) { own = true; break; }
    const call: Call = before?.index === next.index && before.own === own ? before : { index: next.index, own, spans: [], train, given: false };
    calls.set(train, call);
    // Never for one behind another that comes to the signal first; it loses what it was given if somebody is put down in front of it.
    if (this.behind(train, next.s)) { call.given = false; call.berth = undefined; this.bound.delete(train); return undefined; }
    if (call.given) return call.berth;
    const route = own ? r.own! : r.main;
    // By the crossover to the other track, if that is how the points lie for it, else past it.
    call.spans = [...path.edgesOn(next.s, 200)].every((e) => route.plain.some((p) => p.edge === e) || route.berths.some((l) => l.edge === e) || !route.spans.some((p) => p.edge === e)) ? route.plain : route.spans;
    if (this.taken(next.index, call.spans, train)) return undefined;
    // A metro train goes first.
    if (!path.train && [...calls.values()].some((c) => c.train !== train && c.train.path.train && c.index !== next.index && shares(c.spans, call.spans))) return undefined;
    if (route.berths.length) {
      call.berth = this.free(route.berths, train)[0];
      if (!call.berth) return undefined;
      this.bound.delete(train);
    }
    const buffers = this.before.get(next.index), to = buffers === undefined ? undefined : this.routes.get(buffers)!.own!.berths;
    if (to && !path.train) {
      if (this.free(to, train).length <= [...this.bound].filter((t) => t !== train).length) return undefined;
      this.bound.add(train);
    }
    call.given = true;
    return call.berth;
  }
  /** The tracks at the buffers that are free for a train, and long enough for it: the one the line uses first. */
  private free(berths: Link[], train: Service): Link[] {
    return berths.filter((l) => {
      const out = this.signalsOn(flip(l))[0], { length } = this.network.edge(l);
      if (out && !holds(this.network, l, out.s, train.tram.type.length)) return false;
      if ([...this.calls.values(), ...this.held].some((c) => c.train !== train && c.given && c.berth && same(c.berth, l))) return false;
      return ![...this.trains.keys()].some((t) => t !== train && this.inside(t, [{ edge: l.edge, from: 0, to: length }]));
    });
  }
  /** What a train sees at the signal ahead of it. */
  seenBy(train: Service, index: number): MetroAspect {
    if (train.alone) return 'clear';
    const c = this.calls.get(train);
    return c?.index === index ? (c.given ? 'clear' : 'stop') : this.aspect(index);
  }
}

/** Shares of a train's length, front to tail, at which it tells the signals where it is: no more than 25 m apart, so that six cars are seen in every block until the tail has gone. */
export const alongTrain = (length: number): number[] => { const n = Math.max(2, Math.ceil(length / 25)); return Array.from({ length: n + 1 }, (_, i) => i / n); };

const made = new WeakMap<Network, MetroBlocks>();
/** The one set of metro signals of a network. */
export function metroBlocks(network: Network): MetroBlocks {
  let b = made.get(network);
  if (!b) made.set(network, b = new MetroBlocks(network));
  return b;
}
