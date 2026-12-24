/**
 * How many cars the metro's trains have, and the platforms for them. No graphics here.
 *
 * Ruter runs two MX3000 units coupled, six cars, on every line but line 1, whose platforms up Holmenkollbanen take one unit only
 * (en.wikipedia "Oslo Metro": every station but those of the Holmenkollen Line takes six-car trains). The map's platforms are as long
 * as OSM draws them, and many come out a metre or so short of six cars, some much more. Here a platform on a line of six cars is
 * lengthened back along the track behind it, as far as that runs plain (to the first points), and a six-car train stops a little
 * further on at one that is still short, up to just before its far end. A line with a platform that still can't hold six cars runs three.
 */
import type { Link, NetworkData, StopSite } from '../map';
import { MX3000, MX6, type carsOf } from './drives';
import type { Drive } from './tram';
import type { Mode } from './types';

export type Cars = ReturnType<typeof carsOf>;
/** What Ruter runs, where it is not six cars. */
const RUTER: Record<string, Cars> = { '1': 3 };
/** A platform for six cars holds the train with this much to spare behind it, for one that stops a little short. */
export const SPARE = 0.7;
export const SIX = MX6.length + SPARE;
/** How near the far end of the platform a six-car train may stop, at most. */
const END = 0.5;

/** A stretch of a platform along one edge, as distances from node a, the way the trains run past it. */
export interface Stretch { edge: number; dir: 1 | -1; from: number; to: number }

const isMetroLine = (net: NetworkData, l: NetworkData['lines'][number]): boolean => !!net.edges[l.dirs[0]?.path[0]?.edge]?.third;
/** The metro's lines that call at a platform. */
const linesAt = (net: NetworkData, site: StopSite): string[] => { const i = net.stops.indexOf(site); return net.lines.filter((l) => isMetroLine(net, l) && l.dirs.some((d) => d.stops.includes(i))).map((l) => l.id); };

/** The track just behind where a link begins, if it runs on plain: one way in, and no way off it there. */
function before(net: NetworkData, l: Link): Link | undefined {
  const back = net.edges[l.edge].next[l.dir === 1 ? 'a' : 'b'];
  if (back.length !== 1) return undefined;
  const p: Link = { edge: back[0].edge, dir: -back[0].dir as 1 | -1 }, e = net.edges[p.edge];
  if (!e.third || e.depot || e.next[p.dir === 1 ? 'b' : 'a'].length !== 1) return undefined;
  return p;
}

/** How far a platform reaches behind its marker as the map has it, and how far ahead of it. */
const behind = (s: StopSite): number => (s.dir === 1 ? s.s - s.from : s.to - s.s);
const ahead = (s: StopSite): number => (s.dir === 1 ? s.to - s.s : s.s - s.from);

/** The platform's track, the rear first and its own edge last, reaching `want` metres behind its marker if the plain track allows. */
export function stretches(net: NetworkData, site: StopSite, want: number): Stretch[] {
  const own: Stretch = { edge: site.edge, dir: site.dir, from: site.from, to: site.to }, length = net.edges[site.edge].length;
  if (behind(site) >= want) return [own];
  const room = site.dir === 1 ? site.s : length - site.s, take = Math.min(want, room);
  if (site.dir === 1) own.from = Math.min(own.from, site.s - take); else own.to = Math.max(own.to, site.s + take);
  const out = [own];
  let left = want - take, at: Link = site;
  while (left > 0.01 && out.length < 8) {
    const p = before(net, at);
    if (!p) break;
    const l = net.edges[p.edge].length, t = Math.min(l, left);
    out.unshift({ edge: p.edge, dir: p.dir, from: p.dir === 1 ? l - t : 0, to: p.dir === 1 ? l : t });
    left -= t; at = p;
  }
  return out;
}

interface Laid { stretches: Stretch[]; /** Metres behind the marker, and how far a six-car train stops past it. */ behind: number; shift: number; six: boolean }
const laid = new WeakMap<NetworkData, Map<StopSite, Laid>>();
/** A metro platform as the game has it: lengthened for six cars where a line of six calls. Worked out once. */
export function platformOf(net: NetworkData, site: StopSite): Laid {
  let all = laid.get(net);
  if (!all) laid.set(net, all = new Map());
  let p = all.get(site);
  if (p) return p;
  const six = net.edges[site.edge]?.third && linesAt(net, site).some((l) => (RUTER[l] ?? 6) === 6), list = six ? stretches(net, site, SIX) : [{ edge: site.edge, dir: site.dir, from: site.from, to: site.to }];
  const reach = list.reduce((n, q, i) => n + (i === list.length - 1 ? (site.dir === 1 ? site.s - q.from : q.to - site.s) : q.to - q.from), 0);
  all.set(site, p = { stretches: list, behind: reach, shift: six ? Math.max(0, Math.min(SIX - reach, ahead(site) - END)) : 0, six: !!six });
  return p;
}
/** How much further on than the marker a train this long stops: only a six-car one, and only where it would not fit otherwise. */
export const markerShift = (net: NetworkData, site: StopSite, type: Drive): number => (type === MX6 && net.edges[site.edge]?.third ? platformOf(net, site).shift : 0);
/** Whether six cars, stopped at their marker, are alongside the platform from end to end. */
export const holdsSix = (net: NetworkData, site: StopSite): boolean => { const p = platformOf(net, site); return p.behind + p.shift >= MX6.length - 1e-6; };

/**
 * The cars a line runs: Ruter's number, but three where any of its platforms can't hold six (and `short` names it). Lines that are
 * not the metro's run three, as their stops are a tram's.
 */
export function carsOn(net: NetworkData, line: string): { cars: Cars; short?: string } {
  const l = net.lines.find((q) => q.id === line && isMetroLine(net, q));
  if (!l || (RUTER[line] ?? 6) === 3) return { cars: 3 };
  for (const d of l.dirs) for (const i of d.stops) if (!holdsSix(net, net.stops[i])) return { cars: 3, short: net.stops[i].name };
  return { cars: 6 };
}
/** Whether the metro's six-car trains call at a platform: a line that runs six calls there. */
export const sixCall = (net: NetworkData, site: StopSite): boolean => !!net.edges[site.edge]?.third && linesAt(net, site).some((l) => carsOn(net, l).cars === 6);
/** How the metro's own trains on a line drive: two units or one, as `carsOn` says. */
export const metroDrive = (net: NetworkData, line: string): Drive => (carsOn(net, line).cars === 6 ? MX6 : MX3000);

/**
 * The cars for a drive, when the player would like `wish`: six only on the metro's own track, and on a line only if it runs six.
 * `note` says why it is three after all.
 */
export function carsFor(net: NetworkData, mode: Mode, wish: Cars): { cars: Cars; note?: string } {
  if (wish === 3) return { cars: 3 };
  const line = mode.kind === 'line' ? net.lines.find((l) => l.id === mode.line && isMetroLine(net, l)) : undefined;
  if (mode.kind === 'line' && !line) return { cars: 3, note: 'Three cars on tram tracks: six would not fit a tram stop' };
  if (line) {
    const { cars, short } = carsOn(net, line.id);
    return cars === 6 ? { cars } : { cars, note: short ? `${short} has room for three cars only, so the train has three` : `Line ${line.id} runs three cars: its platforms are short` };
  }
  const site = mode.kind === 'free' && mode.site !== undefined ? net.stops.find((s) => s.id === mode.site) : undefined;
  return site && net.edges[site.edge]?.third ? { cars: 6 } : { cars: 3, note: 'Three cars on tram tracks: six would not fit a tram stop' };
}
