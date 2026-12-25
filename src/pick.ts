import type { Base } from './car/bases';
import type { DepotId, LineData, NetworkData, StopSite } from './map';
import type { Mode } from './sim/types';

/** A shift in the fagleder's van, from one of `bases`, or from the street by a platform (the id of a StopSite). */
export interface CarShift { kind: 'car'; from: string; site?: number }

/**
 * What to drive and from where, as picked in the start menu. `what` is a line, 'free' or 'car'. The parts not in use are
 * kept, so switching back and forth loses nothing: `site`, the platform picked, also counts for nothing while the line
 * does not call there. Without one a line starts from its first stop, and the others from the depot or the base.
 * `metro` drives the metro instead, for any vehicle but the van, from `station`: metro line `tbane` in direction `tdir`, or roaming
 * if that is 'free'. The tram's choice waits meanwhile, as the metro's does while a tram is driven.
 * `both` shows the two networks together, to pick from either; `metro` still says which of them the drive is on.
 * The van drops in at either network's stops: with it `site` may be a metro station.
 */
export interface Start { what: string; dir: 0 | 1; depot: DepotId; base: string; site?: number; metro: boolean; station?: number; tbane: string; tdir: 0 | 1; both: boolean }

/** Lines that do not run in real life, though they can be driven here. */
export const CLOSED = ['11'];
/** The running lines first. */
const byUse = (lines: LineData[]) => [...lines].sort((a, b) => Number(CLOSED.includes(a.id)) - Number(CLOSED.includes(b.id)));

type Dir = LineData['dirs'][number];
/** A line of the metro's (src/sim/metrolines.ts), on its own track; the trams' lines run in the streets. */
export const isMetro = (net: NetworkData, l: LineData): boolean => !!net.edges[l.dirs[0]?.path[0]?.edge]?.third;
/** Any line, tram or metro. */
export const lineOf = (net: NetworkData, what: string): LineData | undefined => net.lines.find((l) => l.id === what);
/** A tram line, and the trams' lines. */
export const tramLine = (net: NetworkData, what: string): LineData | undefined => net.lines.find((l) => l.id === what && !isMetro(net, l));
export const tramLines = (net: NetworkData): LineData[] => net.lines.filter((l) => !isMetro(net, l));
/** A metro line, and the metro's lines. */
export const metroLine = (net: NetworkData, what: string): LineData | undefined => net.lines.find((l) => l.id === what && isMetro(net, l));
export const metroLines = (net: NetworkData): LineData[] => net.lines.filter((l) => isMetro(net, l));
export const siteOf = (net: NetworkData, id: number | undefined): StopSite | undefined => (id === undefined ? undefined : net.stops.find((s) => s.id === id));

/** Where along a direction a trip can start from the stop of this name. -1 if it does not call there, or ends there. */
function starts(net: NetworkData, dir: Dir | undefined, name: string | undefined): number {
  const i = dir ? dir.stops.findIndex((s) => net.stops[s].name === name) : -1;
  return dir && i < dir.stops.length - 1 ? i : -1;
}
/** The stop a trip starts from, as an index into those of the direction. */
export const startIndex = (net: NetworkData, dir: Dir, site: number | undefined): number => Math.max(0, starts(net, dir, siteOf(net, site)?.name));

/** The same for a tram with doors on its right only (the SL79): it cannot take anybody on where the platform is on its left, as on the way out from the buffers at Bekkestua. */
export function boardsFrom(net: NetworkData, dir: Dir, from: number, right: boolean): number {
  const i = right ? dir.stops.findIndex((s, k) => k >= from && net.stops[s].side === 1) : from;
  return i < 0 || i > dir.stops.length - 2 ? from : i;
}

/** Metres along the path to each stop. */
export function along(net: NetworkData, dir: Dir): number[] {
  const out: number[] = [];
  let at = 0;
  for (const { edge, dir: way } of dir.path) {
    const { length } = net.edges[edge];
    for (let s = net.stops[dir.stops[out.length]]; s && s.edge === edge && s.dir === way; s = net.stops[dir.stops[out.length]]) out.push(at + (way === 1 ? s.s : length - s.s));
    at += length;
  }
  return out;
}

/** The first of these directions that can start from the stop, put into the choice: the tram's, or on a metro line the metro's. */
function set(net: NetworkData, c: Start, line: LineData, name: string, order: number[]): Start | undefined {
  for (const dir of order) {
    const i = starts(net, line.dirs[dir], name);
    if (i < 0) continue;
    const site = net.stops[line.dirs[dir].stops[i]].id;
    return isMetro(net, line) ? { ...c, tbane: line.id, tdir: dir as 0 | 1, station: site } : { ...c, what: line.id, dir: dir as 0 | 1, site };
  }
}

/** On the metro's own track (tools/metro.mjs), where trams on their lines never go. */
export const onMetro = (net: NetworkData, s: StopSite): boolean => !!net.edges[s.edge]?.third;
/** Where the metro starts when no station is picked. */
export const HOME = 'Majorstuen';
/** Whether a choice roams the metro: not in the van, and only where there is a metro. */
export const metroOf = (net: NetworkData, c: Start): boolean => c.metro && c.what !== 'car' && net.stops.some((s) => onMetro(net, s));
/** Whether a choice of what to drive on is made among both networks at once. The van goes by neither. */
export const bothOf = (net: NetworkData, c: Start): boolean => c.both && metroOf(net, { ...c, metro: true });
/** Whether a drive can start at the stops of both networks: when both are shown, and always in the van. */
export const anyOf = (net: NetworkData, c: Start): boolean => bothOf(net, c) || (c.what === 'car' && net.stops.some((s) => onMetro(net, s)));
/** The metro line a choice drives, if it drives one. */
export const metroLineOf = (net: NetworkData, c: Start): LineData | undefined => (metroOf(net, c) ? metroLine(net, c.tbane) : undefined);
/** The mode a vehicle opens in: the MX3000 on the metro, the trams in the street. The van keeps what was there. */
export const railOf = (vehicle: string, was: boolean): boolean => (vehicle === 'car' ? was : vehicle === 'mx3000');

/** The platform to roam from: on the metro a station's first, else one that trams go on from, if the stop has any. */
function platform(net: NetworkData, name: string, metro: boolean): number | undefined {
  const sites = net.stops.filter((s) => s.name === name && onMetro(net, s) === metro);
  const onward = (s: StopSite) => net.lines.some((l) => l.dirs.some((d) => d.stops.slice(0, -1).some((i) => net.stops[i] === s)));
  // At an end station one platform faces the buffers: start from the one with track on ahead, which faces the city.
  const rank = (s: StopSite) => (ahead(net, s) >= RUNWAY ? 2 : 0) + (onward(s) ? 1 : 0);
  return sites.reduce<StopSite | undefined>((best, s) => (!best || rank(s) > rank(best) ? s : best), undefined)?.id;
}
/** How far one could drive on from a platform, the way it faces, before the track ends: at most RUNWAY. */
const RUNWAY = 1500;
export function ahead(net: NetworkData, site: StopSite): number {
  const { edges } = net, seen = new Set<number>([site.edge]);
  const go = (node: number, run: number): number => {
    if (run >= RUNWAY) return run;
    let best = run;
    for (let i = 0; i < edges.length && best < RUNWAY; i++) {
      const e = edges[i];
      if (seen.has(i) || (e.a !== node && e.b !== node)) continue;
      seen.add(i);
      best = Math.max(best, go(e.a === node ? e.b : e.a, run + e.length));
    }
    return best;
  };
  const e = edges[site.edge];
  return Math.min(RUNWAY, go(site.dir === 1 ? e.b : e.a, site.dir === 1 ? e.length - site.s : site.s));
}
/** The metro platform a choice starts from: the one picked, or Majorstuen's. */
const stationOf = (net: NetworkData, c: Start): number | undefined => (siteOf(net, c.station) ? c.station : platform(net, HOME, true) ?? net.stops.find((s) => onMetro(net, s))?.id);

/** Another kind of drive. The stop stays if it can be started from there, and the way one was going if possible. */
export function drive(net: NetworkData, c: Start, what: string): Start {
  const line = tramLine(net, what), site = siteOf(net, c.site);
  if (!line) return { ...c, what };
  const exact = line.dirs.findIndex((d) => d.stops.slice(0, -1).some((i) => net.stops[i] === site));
  return (site && set(net, c, line, site.name, [exact, 0, 1])) ?? { ...c, what, dir: 0 };
}
/** The same on the metro: a metro line, or 'free' to roam. The station stays if the line can start from there. */
export function ride(net: NetworkData, c: Start, tbane: string): Start {
  const line = metroLine(net, tbane), site = siteOf(net, c.station);
  if (!line) return { ...c, metro: true, tbane: 'free' };
  const exact = line.dirs.findIndex((d) => d.stops.slice(0, -1).some((i) => net.stops[i] === site));
  return (site && set(net, { ...c, metro: true }, line, site.name, [exact, c.tdir, 0, 1])) ?? { ...c, metro: true, tbane, tdir: 0, station: net.stops[line.dirs[0].stops[0]].id };
}

/** Free roam on the network the choice is on. */
export const roam = (net: NetworkData, c: Start): Start => (metroOf(net, c) ? { ...c, tbane: 'free' } : { ...c, what: 'free' });
/** Any line by its id, tram or metro, or 'free' to roam where the choice is now. */
export function take(net: NetworkData, c: Start, what: string): Start {
  if (metroLine(net, what)) return ride(net, c, what);
  return tramLine(net, what) ? { ...drive(net, c, what), metro: false } : roam(net, c);
}

/** Into the van or out of it: the stop stays where it can, and a tram goes back to the line, or the roaming, it was on `last`. */
export function board(net: NetworkData, c: Start, car: boolean, last: string): Start {
  if (car) return { ...c, what: 'car' };
  if (c.what !== 'car') return c;
  // No tram starts at a metro station: the metro does from there, and the tram from the stop of the same name, if there is one.
  const site = siteOf(net, c.site), at = site && onMetro(net, site) ? { site: platform(net, site.name, false), station: site.id } : {};
  return drive(net, { ...c, ...at }, last);
}

/** The stops a drive can start from, by name: those along the line in order, or every tram stop, or every metro station. */
export function startsOf(net: NetworkData, c: Start): string[] {
  const metro = metroOf(net, c), line = metro ? metroLineOf(net, c) : tramLine(net, c.what), dir = metro ? c.tdir : c.dir;
  if (line) return line.dirs[dir].stops.slice(0, -1).map((i) => net.stops[i].name);
  return [...new Set(net.stops.filter((s) => onMetro(net, s) === metro).map((s) => s.name))].sort((a, b) => a.localeCompare(b, 'nb'));
}

/** The other direction, from the same stop if trams that way go on from it. */
export function turn(net: NetworkData, c: Start, dir: 0 | 1): Start {
  const metro = metroLineOf(net, c);
  if (metro) { const site = siteOf(net, c.station); return (site && set(net, c, metro, site.name, [dir])) ?? { ...c, tdir: dir, station: net.stops[metro.dirs[dir].stops[0]].id }; }
  const line = tramLine(net, c.what), site = siteOf(net, c.site);
  return (line && site && set(net, c, line, site.name, [dir])) ?? { ...c, dir };
}

/**
 * A stop picked on the map. On a line it starts there in the direction chosen, else the other way (it may be where this
 * one ends), else on the first line that calls there, a closed one last of all. Where no line does one can only roam.
 */
export function pickStop(net: NetworkData, c: Start, name: string): Start {
  if (metroOf(net, c)) {
    const line = metroLineOf(net, c);
    if (line) {
      const found = set(net, c, line, name, [c.tdir, 1 - c.tdir]);
      if (found) return found;
      for (const other of metroLines(net)) { const on = set(net, c, other, name, [0, 1]); if (on) return on; }
      return { ...c, tbane: 'free', station: platform(net, name, true) ?? c.station }; // where no line starts one can only roam
    }
    const at = stationOf(net, c);
    return { ...c, station: siteOf(net, at)?.name === name ? at : platform(net, name, true) ?? c.station };
  }
  const line = tramLine(net, c.what);
  if (line) {
    const found = set(net, c, line, name, [c.dir, 1 - c.dir]);
    if (found) return found;
    for (const other of byUse(tramLines(net))) { const on = set(net, c, other, name, [0, 1]); if (on) return on; }
  } else if (siteOf(net, c.site)?.name === name) return c; // keeps the platform
  return { ...c, what: line ? 'free' : c.what, site: platform(net, name, false) ?? c.site };
}

/** The same with both networks on the map: a stop of the trams, or a station of the `metro`. Going over to the other network, a roam stays a roam, and a line gives way to one that calls there. */
export function pickAny(net: NetworkData, c: Start, name: string, metro: boolean): Start {
  if (c.what === 'car') { const site = siteOf(net, c.site); return site?.name === name && onMetro(net, site) === metro ? c : { ...c, site: platform(net, name, metro) ?? c.site }; }
  if (metro === metroOf(net, c)) return pickStop(net, c, name);
  const line = metroOf(net, c) ? metroLineOf(net, c) : tramLine(net, c.what), to = { ...c, metro };
  if (!line) return pickStop(net, metro ? { ...to, tbane: 'free' } : { ...to, what: 'free' }, name);
  if (metro) return pickStop(net, { ...to, tbane: metroLine(net, c.tbane)?.id ?? metroLines(net)[0]?.id ?? 'free' }, name);
  return pickStop(net, { ...to, what: tramLine(net, c.what)?.id ?? byUse(tramLines(net))[0]?.id ?? 'free' }, name);
}

/** The base the van starts from, if any: one of them is a tram stop, and picking that is the same thing. */
export function baseAt(net: NetworkData, bases: Base[], c: Start): Base | undefined {
  const site = siteOf(net, c.site), name = site?.name;
  if (site && onMetro(net, site)) return undefined;
  return bases.find((b) => (name === undefined ? b.id === c.base : b.name === name));
}

export function modeOf(net: NetworkData, bases: Base[], c: Start, right = false): Mode | CarShift {
  const line = tramLine(net, c.what), site = siteOf(net, c.site) && { site: c.site };
  if (c.what === 'car') { const base = baseAt(net, bases, c); return base ? { kind: 'car', from: base.id } : { kind: 'car', from: c.base, ...site }; }
  const metro = metroLineOf(net, c);
  if (metro) { const from = startIndex(net, metro.dirs[c.tdir], c.station); return { kind: 'line', line: metro.id, dir: c.tdir, ...(from > 0 && { from }) }; }
  if (metroOf(net, c)) return { kind: 'free', depot: c.depot, site: stationOf(net, c) };
  if (!line) return { kind: 'free', depot: c.depot, ...site };
  const from = boardsFrom(net, line.dirs[c.dir], startIndex(net, line.dirs[c.dir], c.site), right);
  return { kind: 'line', line: line.id, dir: c.dir, ...(from > 0 && { from }) };
}

/**
 * A choice from the last visit, as far as it still makes sense: it may be damaged, and the network may have changed.
 * `stop` is the name that went with `site`, and `hall` the one that went with `station`. Without a line to go back to, it is free roam.
 */
export function restore(net: NetworkData, bases: Base[], saved: Record<string, unknown>): Start {
  const { depots, stops } = net, lines = tramLines(net), line = lines.find((l) => l.id === saved.what) ?? (depots.length ? undefined : lines[0]), tbane = metroLines(net);
  const named = (name: unknown, metro: boolean) => stops.filter((s) => s.name === name && onMetro(net, s) === metro);
  const same = [...named(saved.stop, false), ...(saved.what === 'car' ? named(saved.stop, true) : [])], hall = named(saved.hall, true);
  return {
    what: saved.what === 'car' && bases.length ? 'car' : line?.id ?? 'free',
    dir: saved.dir === 1 && (line?.dirs.length ?? 2) > 1 ? 1 : 0,
    depot: depots.find((d) => d.id === saved.depot)?.id ?? depots[0]?.id ?? 'grefsen',
    base: bases.find((b) => b.id === saved.base)?.id ?? bases[0]?.id ?? '',
    site: (same.find((s) => s.id === saved.site) ?? same[0])?.id,
    metro: saved.metro === true && stops.some((s) => onMetro(net, s)),
    station: (hall.find((s) => s.id === saved.station) ?? hall[0])?.id,
    tbane: tbane.find((l) => l.id === saved.tbane)?.id ?? 'free',
    tdir: saved.tdir === 1 ? 1 : 0,
    both: saved.both === true && stops.some((s) => onMetro(net, s)),
  };
}

/** The nearest of some points within `reach`, or -1. */
export function nearest(points: readonly { x: number; y: number }[], x: number, y: number, reach: number): number {
  let best = reach, at = -1;
  points.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d <= best) { best = d; at = i; } });
  return at;
}

const WAYS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
/** Where an arrow key leads on the map: to the stop before or after along the line if it lies that way, else to the nearest that does. */
export function step(points: readonly { x: number; y: number }[], from: number, key: string, line: readonly number[] = []): number {
  const way = WAYS[key], here = points[from], i = line.indexOf(from);
  if (!way || !here) return from;
  const cost = (to: number, wide = 1) => {
    const p = points[to], x = p.x - here.x, y = p.y - here.y, on = x * way[0] + y * way[1], off = Math.abs(x * way[1] - y * way[0]);
    return to !== from && on > 0 && off <= on * wide ? Math.hypot(x, y) + off : Infinity;
  };
  if (i >= 0) for (const to of [line[i + 1], line[i - 1]]) if (to !== undefined && cost(to) < Infinity) return to;
  for (const wide of [1, 4]) {
    const best = points.reduce((a, _, to) => (cost(to, wide) < cost(a, wide) ? to : a), from);
    if (best !== from) return best;
  }
  return from;
}
