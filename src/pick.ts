import type { Base } from './car/bases';
import type { DepotId, LineData, NetworkData, StopSite } from './map';
import type { Mode } from './sim/types';

/** A shift in the fagleder's van, from one of `bases`, or from the street by a platform (the id of a StopSite). */
export interface CarShift { kind: 'car'; from: string; site?: number }

/**
 * What to drive and from where, as picked in the start menu. `what` is a line, 'free' or 'car'. The parts not in use are
 * kept, so switching back and forth loses nothing: `site`, the platform picked, also counts for nothing while the line
 * does not call there. Without one a line starts from its first stop, and the others from the depot or the base.
 * `metro` roams the metro from `station` instead, for any vehicle but the van; the tram's choice waits meanwhile.
 */
export interface Start { what: string; dir: 0 | 1; depot: DepotId; base: string; site?: number; metro: boolean; station?: number }

/** Lines that do not run in real life, though they can be driven here. */
export const CLOSED = ['11'];
/** The running lines first. */
const byUse = (lines: LineData[]) => [...lines].sort((a, b) => Number(CLOSED.includes(a.id)) - Number(CLOSED.includes(b.id)));

type Dir = LineData['dirs'][number];
export const lineOf = (net: NetworkData, what: string): LineData | undefined => net.lines.find((l) => l.id === what);
export const siteOf = (net: NetworkData, id: number | undefined): StopSite | undefined => (id === undefined ? undefined : net.stops.find((s) => s.id === id));

/** Where along a direction a trip can start from the stop of this name. -1 if it does not call there, or ends there. */
function starts(net: NetworkData, dir: Dir | undefined, name: string | undefined): number {
  const i = dir ? dir.stops.findIndex((s) => net.stops[s].name === name) : -1;
  return dir && i < dir.stops.length - 1 ? i : -1;
}
/** The stop a trip starts from, as an index into those of the direction. */
export const startIndex = (net: NetworkData, dir: Dir, site: number | undefined): number => Math.max(0, starts(net, dir, siteOf(net, site)?.name));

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

/** The first of these directions that can start from the stop, put into the choice. */
function set(net: NetworkData, c: Start, line: LineData, name: string, order: number[]): Start | undefined {
  for (const dir of order) {
    const i = starts(net, line.dirs[dir], name);
    if (i >= 0) return { ...c, what: line.id, dir: dir as 0 | 1, site: net.stops[line.dirs[dir].stops[i]].id };
  }
}

/** On the metro's own track (tools/metro.mjs), where trams on their lines never go. */
export const onMetro = (net: NetworkData, s: StopSite): boolean => !!net.edges[s.edge]?.third;
/** Where the metro starts when no station is picked. */
export const HOME = 'Majorstuen';
/** Whether a choice roams the metro: not in the van, and only where there is a metro. */
export const metroOf = (net: NetworkData, c: Start): boolean => c.metro && c.what !== 'car' && net.stops.some((s) => onMetro(net, s));
/** The mode a vehicle opens in: the MX3000 on the metro, the trams in the street. The van keeps what was there. */
export const railOf = (vehicle: string, was: boolean): boolean => (vehicle === 'car' ? was : vehicle === 'mx3000');

/** The platform to roam from: on the metro a station's first, else one that trams go on from, if the stop has any. */
function platform(net: NetworkData, name: string, metro: boolean): number | undefined {
  const sites = net.stops.filter((s) => s.name === name && onMetro(net, s) === metro);
  const onward = (s: StopSite) => net.lines.some((l) => l.dirs.some((d) => d.stops.slice(0, -1).some((i) => net.stops[i] === s)));
  return (sites.find(onward) ?? sites[0])?.id;
}
/** The metro platform a choice starts from: the one picked, or Majorstuen's. */
const stationOf = (net: NetworkData, c: Start): number | undefined => (siteOf(net, c.station) ? c.station : platform(net, HOME, true) ?? net.stops.find((s) => onMetro(net, s))?.id);

/** Another kind of drive. The stop stays if it can be started from there, and the way one was going if possible. */
export function drive(net: NetworkData, c: Start, what: string): Start {
  const line = lineOf(net, what), site = siteOf(net, c.site);
  if (!line) return { ...c, what };
  const exact = line.dirs.findIndex((d) => d.stops.slice(0, -1).some((i) => net.stops[i] === site));
  return (site && set(net, c, line, site.name, [exact, 0, 1])) ?? { ...c, what, dir: 0 };
}

/** Into the van or out of it: the stop stays where it can, and a tram goes back to the line, or the roaming, it was on `last`. */
export function board(net: NetworkData, c: Start, car: boolean, last: string): Start {
  return car ? { ...c, what: 'car' } : c.what === 'car' ? drive(net, c, last) : c;
}

/** The stops a drive can start from, by name: those along the line in order, or every tram stop, or every metro station. */
export function startsOf(net: NetworkData, c: Start): string[] {
  const line = lineOf(net, c.what), metro = metroOf(net, c);
  if (line && !metro) return line.dirs[c.dir].stops.slice(0, -1).map((i) => net.stops[i].name);
  return [...new Set(net.stops.filter((s) => onMetro(net, s) === metro).map((s) => s.name))].sort((a, b) => a.localeCompare(b, 'nb'));
}

/** The other direction, from the same stop if trams that way go on from it. */
export function turn(net: NetworkData, c: Start, dir: 0 | 1): Start {
  const line = lineOf(net, c.what), site = siteOf(net, c.site);
  return (line && site && set(net, c, line, site.name, [dir])) ?? { ...c, dir };
}

/**
 * A stop picked on the map. On a line it starts there in the direction chosen, else the other way (it may be where this
 * one ends), else on the first line that calls there, a closed one last of all. Where no line does one can only roam.
 */
export function pickStop(net: NetworkData, c: Start, name: string): Start {
  if (metroOf(net, c)) { const at = stationOf(net, c); return { ...c, station: siteOf(net, at)?.name === name ? at : platform(net, name, true) ?? c.station }; }
  const line = lineOf(net, c.what);
  if (line) {
    const found = set(net, c, line, name, [c.dir, 1 - c.dir]);
    if (found) return found;
    for (const other of byUse(net.lines)) { const on = set(net, c, other, name, [0, 1]); if (on) return on; }
  } else if (siteOf(net, c.site)?.name === name) return c; // keeps the platform
  return { ...c, what: line ? 'free' : c.what, site: platform(net, name, false) ?? c.site };
}

/** The base the van starts from, if any: one of them is a stop, and picking that is the same thing. */
export function baseAt(net: NetworkData, bases: Base[], c: Start): Base | undefined {
  const name = siteOf(net, c.site)?.name;
  return bases.find((b) => (name === undefined ? b.id === c.base : b.name === name));
}

export function modeOf(net: NetworkData, bases: Base[], c: Start): Mode | CarShift {
  const line = lineOf(net, c.what), site = siteOf(net, c.site) && { site: c.site };
  if (c.what === 'car') { const base = baseAt(net, bases, c); return base ? { kind: 'car', from: base.id } : { kind: 'car', from: c.base, ...site }; }
  if (metroOf(net, c)) return { kind: 'free', depot: c.depot, site: stationOf(net, c) };
  if (!line) return { kind: 'free', depot: c.depot, ...site };
  const from = startIndex(net, line.dirs[c.dir], c.site);
  return { kind: 'line', line: line.id, dir: c.dir, ...(from > 0 && { from }) };
}

/**
 * A choice from the last visit, as far as it still makes sense: it may be damaged, and the network may have changed.
 * `stop` is the name that went with `site`, and `hall` the one that went with `station`.
 */
export function restore(net: NetworkData, bases: Base[], saved: Record<string, unknown>): Start {
  const { lines, depots, stops } = net, line = lines.find((l) => l.id === saved.what) ?? lines[0];
  const named = (name: unknown, metro: boolean) => stops.filter((s) => s.name === name && onMetro(net, s) === metro);
  const same = named(saved.stop, false), hall = named(saved.hall, true);
  const free = (saved.what === 'free' && depots.length > 0) || !line;
  return {
    what: saved.what === 'car' && bases.length ? 'car' : free ? 'free' : line.id,
    dir: saved.dir === 1 && line?.dirs.length > 1 ? 1 : 0,
    depot: depots.find((d) => d.id === saved.depot)?.id ?? depots[0]?.id ?? 'grefsen',
    base: bases.find((b) => b.id === saved.base)?.id ?? bases[0]?.id ?? '',
    site: (same.find((s) => s.id === saved.site) ?? same[0])?.id,
    metro: saved.metro === true && stops.some((s) => onMetro(net, s)),
    station: (hall.find((s) => s.id === saved.station) ?? hall[0])?.id,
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
