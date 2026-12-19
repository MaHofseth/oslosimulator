import type { DepotData, Link, StopSite } from '../map';
import type { Network } from './network';
import { RailPath } from './railpath';
import { STOP_MARGIN, type Service } from './service';
import type { Street } from '../world/traffic/drivers';

/** A place and the way to face there. */
export interface Spot { x: number; z: number; dx: number; dz: number }
/** One platform of a stop: where its trams go, or nothing if they end here. */
export interface Platform { site: StopSite; towards: string[]; /** First stop that way. */ next?: string; lines: string[] }
/** Somewhere to travel to: a named stop with all its platforms, or a depot. */
export interface Place { name: string; x: number; z: number; platforms: Platform[]; depot?: DepotData }

const front = (network: Network, at: { edge: number; dir: 1 | -1; s: number }) => (at.dir === 1 ? at.s : network.edge(at).length - at.s);
export const spotOf = (network: Network, at: { edge: number; dir: 1 | -1; s: number }): Spot => network.pose(at.edge, at.s, at.dir);

/** Every stop by name, then the depots. */
export function places(network: Network): Place[] {
  const { stops, lines, depots } = network.data, by = new Map<string, StopSite[]>();
  for (const site of stops) by.set(site.name, [...(by.get(site.name) ?? []), site]);
  const out: Place[] = [...by].sort(([a], [b]) => a.localeCompare(b, 'nb')).map(([name, sites]) => {
    const at = sites.map((site) => spotOf(network, site)), mean = (k: 'x' | 'z') => at.reduce((sum, p) => sum + p[k], 0) / at.length;
    return { name, ...onTrack(mean('x'), mean('z')), platforms: sites.map((site) => platform(site)) };
  });
  return out.concat(depots.map((depot) => ({ name: depot.name, ...spotOf(network, depot.start), platforms: [], depot })));

  /** The middle of a stop may be beside the rails, if its platforms are in several streets. */
  function onTrack(x: number, z: number): { x: number; z: number } {
    let best = Infinity, at = { x, z };
    for (const { p } of network.data.edges) for (let i = 0; i < p.length; i += 2) { const d = (p[i] - x) ** 2 + (p[i + 1] - z) ** 2; if (d < best) { best = d; at = { x: p[i], z: p[i + 1] }; } }
    return best < 25 ? { x, z } : at;
  }
  function platform(site: StopSite): Platform {
    const calls = lines.flatMap((l) => l.dirs.filter((d) => d.stops.some((i) => stops[i] === site)).map((d) => ({ id: l.id, to: d.to, next: stops[d.stops[d.stops.findIndex((i) => stops[i] === site) + 1]] })));
    const onward = calls.filter((c) => c.next), lead = calls.length ? undefined : after(site);
    return {
      site, lines: [...new Set(calls.map((c) => c.id))], next: lead ?? onward[0]?.next.name,
      towards: lead ? [lead] : [...new Set(onward.map((c) => c.to))],
    };
  }
  /** Where the track leads from a platform no line calls at. */
  function after(site: StopSite): string | undefined {
    const at = front(network, site);
    return new RailPath(network, site, at).stops.find((a) => a.s > at + 1 && a.site.name !== site.name)?.site.name;
  }
}

/** Roaming: stand at a platform, or where trams wait at a depot. */
export function toPlace(service: Service, at: StopSite | DepotData): void {
  if (service.mode.kind === 'line') throw new Error('A tram on a line stays on its route');
  const spot = 'start' in at ? at.start : at;
  service.travelled++;
  service.relocate({ edge: spot.edge, dir: spot.dir }, front(service.network, spot));
}

/**
 * On a line: stand at stop `index` of the route, on time. Stops jumped over count neither way. Going back undoes
 * what was earned from there on, so nothing can be earned twice.
 */
export function toStop(service: Service, index: number): void {
  const { mode, route, results, timetable } = service, stop = route[index];
  if (mode.kind !== 'line' || !stop) throw new Error('There is no such stop on this trip');
  for (const r of results.splice(index)) service.score -= r.points;
  while (results.length < index) results.push({ name: route[results.length].site.name, error: null, late: 0, points: 0, skipped: true });
  service.next = index;
  const { path } = service.network.data.lines.find((l) => l.id === mode.line)!.dirs[mode.dir];
  service.travelled++;
  service.relocate(path[0], stop.s, path);
  // Times are shared between trips, so never change the list itself.
  const shift = service.time - timetable[index];
  service.timetable = timetable.map((t) => t + shift);
}

/** Back on the rails from wherever it has been driven: on a line the nearest place along it, else the nearest track, facing about the same way. */
export function toTrack(service: Service, to: Spot): void {
  const { mode, network, route, results } = service;
  let best = Infinity, link: Link | undefined, at = 0;
  const look = (l: Link, from: number, low = -Infinity, high = Infinity) => {
    const { p, length } = network.edge(l), n = p.length / 2 - 1;
    for (let i = 0; i <= n; i++) {
      const s = from + (l.dir === 1 ? i / n : 1 - i / n) * length, d = Math.hypot(p[i * 2] - to.x, p[i * 2 + 1] - to.z);
      if (d < best && s >= low && s <= high) { best = d; link = l; at = s; }
    }
  };
  if (mode.kind === 'line') {
    const { path } = network.data.lines.find((l) => l.id === mode.line)!.dirs[mode.dir], last = route.length - 1;
    let from = 0;
    for (const l of path) { look(l, from, route[0].s, route[last].s); from += network.edge(l).length; }
    const ahead = route.findIndex((r) => r.s > at + 3);
    let index = ahead < 0 ? last : ahead;
    if (index < last && results[index]?.error != null && route[index].s - at < STOP_MARGIN) index++; // served a little short of its marker
    for (const r of results.splice(index)) service.score -= r.points;
    while (results.length < index) results.push({ name: route[results.length].site.name, error: null, late: 0, points: 0, skipped: true });
    service.next = index;
    return service.relocate(path[0], at, path);
  }
  network.data.edges.forEach((e, edge) => { if (!e.depot && !e.tunnel) look({ edge, dir: 1 }, 0); });
  const length = network.edge(link!).length, p = network.pose(link!.edge, at, 1), same = p.dx * to.dx + p.dz * to.dz >= 0;
  service.relocate({ edge: link!.edge, dir: same ? 1 : -1 }, same ? at : length - at);
}

/** For a car: the nearest street, on the right-hand side of it, facing about the same way where the street allows. */
export function nearestStreet(streets: (x: number, z: number) => readonly Street[], to: Spot): Spot | undefined {
  const near = new Set<Street>();
  for (const x of [-200, 0, 200]) for (const z of [-200, 0, 200]) for (const street of streets(to.x + x, to.z + z)) near.add(street); // it may be in the next tile
  let best = Infinity, spot: Spot | undefined;
  for (const { p, w, o } of near) for (let i = 0; i + 3 < p.length; i += 2) {
    let dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1];
    const length = Math.hypot(dx, dz);
    if (length < 8) continue; // room to stand straight
    dx /= length; dz /= length;
    const t = Math.max(4, Math.min(length - 4, (to.x - p[i]) * dx + (to.z - p[i + 1]) * dz)), x = p[i] + dx * t, z = p[i + 1] + dz * t, d = Math.hypot(x - to.x, z - to.z);
    if (d >= best) continue;
    best = d;
    const k = !o && dx * to.dx + dz * to.dz < 0 ? -1 : 1, side = o ? 0 : w / 4;
    dx *= k; dz *= k;
    spot = { x: x - dz * side, z: z + dx * side, dx, dz };
  }
  return spot;
}

/** Letters people without a Norwegian keyboard can type: "ostbane" finds "Østbanehallen". */
export const fold = (text: string): string => text.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/aa/g, 'a').replace(/[^a-z0-9]+/g, ' ').trim();

/** The very name first, then names where every word of the query starts a word, then those that only contain it somewhere. Keeps their order otherwise. */
export function search<T extends { name: string }>(list: readonly T[], query: string): T[] {
  const words = fold(query).split(' ').filter(Boolean);
  if (!words.length) return [...list];
  const rank = (name: string) => {
    const text = ` ${fold(name)}`;
    if (!words.every((w) => text.includes(w))) return 9;
    if (text === ` ${words.join(' ')}`) return -1;
    return text.startsWith(` ${words[0]}`) ? 0 : words.every((w) => text.includes(` ${w}`)) ? 1 : 2;
  };
  return list.map((item) => ({ item, at: rank(item.name) })).filter((r) => r.at < 9).sort((a, b) => a.at - b.at).map((r) => r.item);
}
