/**
 * The metro's main signals and the blocks of track they guard. No graphics here: src/world/metro/signals.ts draws them.
 *
 * What is known in public: today's signalling dates from the 1960s, with track circuits (the current in the rails is
 * shorted by the axles of a train) and red and green lights that a driver must stop at when red (Teknisk Ukeblad,
 * 29 September 2015); and the metro standard has had automatic train protection from the start (Wikipedia). Where the
 * real signals stand is not public, so they are put where a railway needs them: past the end of every platform, before
 * points that split or join tracks, and on long stretches between. A signal shows stop while a train is anywhere
 * on the track from it to the next signals ahead, and clear otherwise.
 */
import type { Link } from '../map';
import { flip, key, type Network } from './network';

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
  /** The block it guards: from the signal to the next signals ahead. */
  spans: BlockSpan[];
}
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
/** Two signals closer than this are one: a train of 54 m is seen in a block by three places along it. */
const APART = 60;
/** Stretches longer than this between signals get a block signal in the middle. */
const LONGEST = 1600;
/** How far a block is followed at most. */
const REACH = 5000;

/** Track of the metro's own that is driven this way in service. */
export function governed(network: Network, l: Link): boolean {
  const e = network.edge(l);
  return !!e.third && !e.depot && e.way !== -l.dir;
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
  return ours.length || list.length !== 1 || !network.edge(list[0]).third || network.edge(list[0]).length > SHORT ? ours : list;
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

export class MetroBlocks {
  readonly signals: MetroSignal[] = [];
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
    const links: Link[] = data.edges.flatMap((_, edge) => ([1, -1] as const).map((dir) => ({ edge, dir }))).filter((l) => governed(network, l));
    // Past the end of every platform.
    for (const stop of data.stops) {
      if (!governed(network, stop)) continue;
      // How far on the points are, if they come within EXIT + 8.
      const marker = { link: { edge: stop.edge, dir: stop.dir }, s: stop.s }, look = EXIT + 8, points = ahead(network, marker, forth(network, marker, look, 0), look + 1)!;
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
      if (this.signals.some((g) => { const d = ahead(network, g, end, COVERS); return d !== undefined && d >= POINTS / 2; })) continue;
      put(back(network, end, POINTS), 'points', towards(onwards(network, l)[0]));
    }
    // Block signals where the next signal is far away, halfway there.
    for (let k = 0; k < this.signals.length; k++) {
      const g = this.signals[k], far = this.farthest(g);
      if (far > LONGEST) put(forth(network, g, far / 2), 'block', g.name);
    }
    // And the same where a line begins or ends far from the first signal: along each track that has no signal yet.
    for (const l of links) {
      const { length } = network.edge(l);
      if (length < LONGEST || this.signalsOn(l).length) continue;
      for (let s = LONGEST / 2; s < length - APART; s += LONGEST / 2) put({ link: l, s: l.dir === 1 ? s : length - s }, 'block', towards(l));
    }
    this.signals.forEach((g, i) => { g.spans = this.block(g, i); });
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
      for (const l of onwards(network, link)) walk({ link: l, s: l.dir === 1 ? 0 : network.edge(l).length }, left - d, depth + 1);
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

  aspect(index: number): MetroAspect { return this.occupied.has(index) ? 'stop' : 'clear'; }
}

const made = new WeakMap<Network, MetroBlocks>();
/** The one set of metro signals of a network. */
export function metroBlocks(network: Network): MetroBlocks {
  let b = made.get(network);
  if (!b) made.set(network, b = new MetroBlocks(network));
  return b;
}
