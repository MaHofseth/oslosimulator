/**
 * The metro's lines (metroplan.ts) laid onto the metro's track when the map is loaded: network.json keeps `lines` for the trams,
 * and the game adds these to it, with a timetable of their own. No graphics here.
 */
import type { LineData, Link, NetworkData, StopSite } from '../map';
import type { Timetable } from './fleet';
import { buildTimetable } from './autopilot';
import { MX3000 } from './drives';
import { key, Network } from './network';
import { METRO_PLAN, type MetroPlan } from './metroplan';

/** Whether a line is the metro's: it sets out on the metro's own track. The trams' line 13 only comes onto it on the way, to Bekkestua. */
export const isMetroLine = (net: NetworkData, line: LineData): boolean => line.dirs.some((d) => !!net.edges[d.path[0]?.edge]?.third);
export const metroIds = new Set(METRO_PLAN.map((l) => l.id));

/** Track of the metro that trains may run along this way. */
const open = (net: NetworkData, l: Link): boolean => { const e = net.edges[l.edge]; return !!e.third && !e.depot && e.way !== -l.dir; };
/** What running along a link costs, in metres: its length, or nothing if it may not be run that way. */
const cost = (net: NetworkData, l: Link): number | undefined => (open(net, l) ? net.edges[l.edge].length : undefined);
const along = (net: NetworkData, l: Link, s: number): number => (l.dir === 1 ? s : net.edges[l.edge].length - s);

/**
 * The shortest way on from a stop to the first stop of a station, by track that runs that way. `ok` leaves out stops the line cannot go on
 * from: at Brynseng the nearest platform is Østensjøbanen's, and lines 1 and 4 go on along Lambertseterbanen from its own.
 */
function leg(net: NetworkData, network: Network, from: StopSite, name: string, ok: (t: StopSite) => boolean = () => true): { path: Link[]; to: StopSite; d: number } | undefined {
  const start: Link = { edge: from.edge, dir: from.dir }, here = along(net, start, from.s);
  const ahead = (l: Link, s0: number) => network.stopsOn(l).filter((t) => t.name === name && along(net, l, t.s) > s0 + 1 && ok(t)).sort((a, b) => along(net, l, a.s) - along(net, l, b.s))[0];
  const first = ahead(start, here);
  if (first) return { path: [start], to: first, d: along(net, start, first.s) - here };
  const best = new Map<number, number>(), back = new Map<number, Link>(), todo: { l: Link; d: number }[] = [];
  const reach = (l: Link, d: number, prev: Link) => { const k = key(l); if (d < (best.get(k) ?? Infinity)) { best.set(k, d); back.set(k, prev); todo.push({ l, d }); } };
  for (const n of network.exits(start)) if (cost(net, n) !== undefined) reach(n, net.edges[from.edge].length - here + (cost(net, n)! - net.edges[n.edge].length), start);
  let found: { l: Link; to: StopSite; d: number } | undefined;
  while (todo.length) {
    todo.sort((a, b) => b.d - a.d);
    const { l, d } = todo.pop()!;
    if (d > (best.get(key(l)) ?? Infinity) || d > 30000) continue;
    if (found && d >= found.d) break;
    const stop = ahead(l, -2);
    if (stop) { const at = d + along(net, l, stop.s); if (!found || at < found.d) found = { l, to: stop, d: at }; continue; }
    for (const n of network.exits(l)) { const c = cost(net, n); if (c !== undefined) reach(n, d + net.edges[l.edge].length + c - net.edges[n.edge].length, l); }
  }
  if (!found) return undefined;
  const path: Link[] = [found.l];
  for (let at = found.l; key(at) !== key(start);) { at = back.get(key(at))!; path.unshift(at); }
  return { path, to: found.to, d: found.d };
}

/** Whether a line may end at a platform: where trains of the station leave from the track they come in on (platform 1 at Sognsvann), only there. */
const home = (net: NetworkData, t: StopSite): boolean => {
  const both = (s: StopSite) => net.stops.some((o) => o.name === s.name && o.edge === s.edge && o.dir === -s.dir);
  return both(t) || !net.stops.some((s) => s.name === t.name && open(net, s) && both(s));
};

/** One way of a line: from each platform of the first station, the shortest run that calls at all the others in turn. */
function lay(net: NetworkData, network: Network, stations: string[], notes: string[]): LineData['dirs'][number] | undefined {
  let best: { path: Link[]; stops: StopSite[]; d: number } | undefined, far = -1, gap = `no platform at ${stations[0]}`;
  for (const first of net.stops.filter((s) => s.name === stations[0] && open(net, s))) {
    const path: Link[] = [{ edge: first.edge, dir: first.dir }], stops = [first];
    let d = 0, ok = true;
    for (const [i, name] of stations.slice(1).entries()) {
      const then = stations[i + 2], onward = new Map<StopSite, boolean>();
      const goesOn = (t: StopSite) => { if (!onward.has(t)) onward.set(t, !!leg(net, network, t, then)); return onward.get(t)!; };
      const step = leg(net, network, stops.at(-1)!, name, then === undefined ? (t) => home(net, t) : goesOn);
      if (!step) { ok = false; if (stops.length > far) { far = stops.length; gap = `no way from ${stops.at(-1)!.name} (${stops.at(-1)!.id}) to ${name}`; } break; }
      path.push(...step.path.slice(1)); stops.push(step.to); d += step.d;
    }
    if (ok && (!best || d < best.d)) best = { path, stops, d };
  }
  if (!best) { notes.push(`${stations[0]} > ${stations.at(-1)}: ${gap}`); return undefined; }
  return { from: stations[0], to: stations.at(-1)!, length: Math.round(best.d * 10) / 10, path: best.path, stops: best.stops.map((s) => net.stops.indexOf(s)) };
}

const laid = new WeakMap<NetworkData, LineData[]>();
/** Why a line was left out, for the tests. */
export const metroNotes: string[] = [];
/** The metro's lines on this map, both ways: dir 0 as metroplan.ts lists the stations, dir 1 back. A line whose track is not all there is left out. */
export function metroLines(net: NetworkData): LineData[] {
  let out = laid.get(net);
  if (out) return out;
  const plain = { ...net, lines: [] }, network = new Network(plain);
  out = METRO_PLAN.flatMap(({ id, stations }) => {
    const there = lay(plain, network, stations, metroNotes), back = lay(plain, network, [...stations].reverse(), metroNotes);
    return there && back ? [{ id, dirs: [there, back] }] : [];
  });
  laid.set(net, out);
  return out;
}

/** Puts the metro's lines among the trams' in `net.lines`, once. Call before anything else is made from the map. */
export function withMetro(net: NetworkData): NetworkData {
  const lines = metroLines(net);
  if (!net.lines.some((l) => metroIds.has(l.id) && isMetroLine(net, l))) net.lines.push(...lines);
  return net;
}

/** Minutes for a train to turn at an end with one track for both ways. */
const TURN = 5;
/** Departures through the day from the first station, minutes. */
const departures = (every: MetroPlan['every'][number], offset: number): number[] => {
  const out: number[] = [];
  for (const [from, to, gap] of every) for (let t = from * 60 + offset; t < to * 60 + offset; t += gap) if (!out.length || t - out.at(-1)! >= gap - 0.01) out.push(Math.round(t * 2) / 2);
  return out;
};

/** The same, line by line with a pause before each, as driving them all takes a second: buildTimetable keeps what it has driven. */
export async function metroTimetableSoon(network: Network, pause: () => Promise<unknown>): Promise<Timetable['days']> {
  for (const { id } of METRO_PLAN) if (network.data.lines.some((l) => l.id === id && isMetroLine(network.data, l))) for (const dir of [0, 1] as const) {
    await pause();
    buildTimetable(network, { kind: 'line', line: id, dir }, 'clear', undefined, MX3000);
  }
  return metroTimetable(network);
}
/**
 * Timetables for the metro's lines, in the trams' format (fleet.ts): whole minutes to each stop. The game's own running time where
 * its track is slower than Ruter's, Ruter's otherwise, spread over the stops as the game's would be. The game's own is the one the
 * player's MX3000 gets (autopilot.ts drives the line once, and keeps it), so the two can't drift apart when the track changes.
 */
export function metroTimetable(network: Network): Timetable['days'] {
  const days: Timetable['days'] = [{}, {}, {}], { data } = network;
  for (const plan of METRO_PLAN) {
    const line = data.lines.find((l) => l.id === plan.id && isMetroLine(data, l));
    if (!line) continue;
    // The two ways leave their ends at different minutes, so that trains meet along the line rather than at its ends. Where they come in
    // on the track they leave by (Sognsvann), a train is out again well before the next: TURN minutes after it came.
    const [there, back] = line.dirs.map((d) => [data.stops[d.stops[0]], data.stops[d.stops.at(-1)!]]), shared = there[1].edge === back[0].edge;
    let offset = 7;
    line.dirs.forEach((_, dir) => {
      const own = buildTimetable(network, { kind: 'line', line: plan.id, dir: dir as 0 | 1 }, 'clear', undefined, MX3000);
      const total = Math.max(own.at(-1)!, plan.minutes * 60), t = own.map((s) => Math.round((s * total) / own.at(-1)! / 60));
      if (!dir && shared) offset = (t.at(-1)! + TURN) % 15;
      days.forEach((day, k) => {
        const starts = departures(plan.every[k], dir ? offset : 0).map((m): [number, number] => [Math.floor(m), 0]);
        (day[plan.id] ??= [])[dir] = { runs: [{ from: 0, t }], trips: starts };
      });
    });
  }
  return days;
}
