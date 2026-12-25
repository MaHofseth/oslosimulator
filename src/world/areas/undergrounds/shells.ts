/**
 * Metro stations underground with a hall of their own, in place of the tiled one that tracks.ts draws over every platform in a tunnel.
 * A station says here how much of the plain hall it wants left, and draws the rest itself from `sides()`. To add one: a `Shell` in the
 * station's own plan file, and one line in SHELLS. No graphics: the worker that draws the tunnels asks here too.
 */
import type { NetworkData, StopSite } from '../../../map';
import { platformOf } from '../../../sim/cars';
import { SHELL as CARL_BERNERS } from './carlberners/plan';
import { SHELL as GRONLAND } from './gronland/plan';
import { SHELL as JERNBANETORGET } from './jernbanetorget/plan';
import { SHELL as TOYEN } from './toyen/plan';
import { SHELL as NATIONALTHEATRET } from './nationaltheatret/plan';
import { SHELL as STORTINGET } from './stortinget/plan';
import { SHELL as STOVNER } from './stovner/plan';

export interface Shell {
  /** The station's name, as its stops have it in network.json. */
  station: string;
  /** Height of the ceiling over the rails: of the plain roof if that is still drawn, and what the land over it is cut away for. */
  ceiling: number;
  /** Set to false what the station draws itself: the roof (its lid as well), the walls (tiles inside, concrete outside), the fittings of the lamps in the tunnel and along the platform. Their light stays, and the floor of the tunnel is always drawn. */
  roof?: false; walls?: false; lights?: false;
  /** Set to false to have no benches, bins and boards from the common stops (stops/layout.ts) on the platforms: only the marker where trains stop and the column with the name. */
  furniture?: false;
  /** How far past the ends of the platforms the hall goes on, metres: 6 as in the plain one. */
  past?: number;
}
/** A station joins here, in PLANS (plans.ts) and in DRESSED (dressed.ts) at once, when its hall is drawn. */
export const SHELLS: readonly Shell[] = [CARL_BERNERS, GRONLAND, JERNBANETORGET, NATIONALTHEATRET, STORTINGET, STOVNER, TOYEN];
export const shellOf = (station: string): Shell | undefined => SHELLS.find((s) => s.station === station);

/** A stretch of track with such a hall over it: metres along the edge from its node a. */
export interface Cover { shell: Shell; site: StopSite; edge: number; from: number; to: number; /** The platform itself. */ stand: [number, number]; /** Seen from node a: 1 with the platform on the right. */ side: 1 | -1 }

const known = new WeakMap<NetworkData, Cover[]>();
/** All of them on this map. Where two platforms lie side by side, their halls begin and end together. */
export function covers(net: NetworkData): Cover[] {
  let all = known.get(net);
  if (all) return all;
  all = [];
  for (const site of net.stops) {
    const shell = shellOf(site.name), e = net.edges[site.edge];
    if (!shell || !e?.third || !e.tunnel || site.own) continue;
    const past = shell.past ?? 6;
    for (const q of platformOf(net, site).stretches) if (net.edges[q.edge].tunnel) all.push({ shell, site, edge: q.edge, from: Math.max(0, q.from - past), to: Math.min(net.edges[q.edge].length, q.to + past), stand: [q.from, q.to], side: (site.side * q.dir) as 1 | -1 });
  }
  const ends = all.map((c) => [c.from, c.to].map((s) => pointAt(net, c.edge, s)));
  all.forEach((c, i) => all!.forEach((o, j) => {
    if (i === j || o.edge === c.edge || o.site.name !== c.site.name) return;
    for (const p of ends[j]) {
      const s = nearest(net, c.edge, p.x, p.z, 9);
      if (s === undefined || Math.abs(pointAt(net, c.edge, s).y - p.y) > 2) continue;
      if (s < c.from && c.from - s < 14) c.from = s; else if (s > c.to && s - c.to < 14) c.to = s;
    }
  }));
  known.set(net, all);
  return all;
}
/** The hall over a place on an edge, if the station has its own. */
export const cover = (net: NetworkData, edge: number, s: number): Cover | undefined => covers(net).find((c) => c.edge === edge && s >= c.from - 0.01 && s <= c.to + 0.01);

export interface Point { x: number; z: number; y: number }
/** A sample of an edge with its direction, as Tracks.at does it. */
export function sample(net: NetworkData, edge: number, i: number): { p: Point; dx: number; dz: number } {
  const e = net.edges[edge], n = e.y.length - 1, a = Math.max(0, i - 1) * 2, b = Math.min(n, i + 1) * 2, dx = e.p[b] - e.p[a], dz = e.p[b + 1] - e.p[a + 1], l = Math.hypot(dx, dz) || 1;
  return { p: { x: e.p[i * 2], z: e.p[i * 2 + 1], y: e.y[i] }, dx: dx / l, dz: dz / l };
}
function pointAt(net: NetworkData, edge: number, s: number): Point {
  const e = net.edges[edge], n = e.y.length - 1, f = Math.max(0, Math.min(n - 1e-6, (s / e.length) * n)), i = Math.floor(f), u = f - i, mix = (a: number, b: number): number => a + (b - a) * u;
  return { x: mix(e.p[i * 2], e.p[i * 2 + 2]), z: mix(e.p[i * 2 + 1], e.p[i * 2 + 3]), y: mix(e.y[i], e.y[i + 1]) };
}
/** Metres along an edge of the point on it nearest a place, if within `most`. */
function nearest(net: NetworkData, edge: number, x: number, z: number, most: number): number | undefined {
  const e = net.edges[edge], step = e.length / (e.y.length - 1); let best: number | undefined, far = most;
  for (let i = 1; i < e.y.length; i++) {
    const ax = e.p[i * 2 - 2], az = e.p[i * 2 - 1], ux = e.p[i * 2] - ax, uz = e.p[i * 2 + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))), d = Math.hypot(ax + ux * t - x, az + uz * t - z);
    if (d < far) { far = d; best = (i - 1 + t) * step; }
  }
  return best;
}
/** What each edge lies within, x and z from and to: nearly all of them are nowhere near whatever is asked about. */
const boxes = new WeakMap<NetworkData['edges'], Float64Array>();
function boxesOf(edges: NetworkData['edges']): Float64Array {
  let all = boxes.get(edges);
  if (all?.length === edges.length * 4) return all;
  all = new Float64Array(edges.length * 4);
  edges.forEach(({ p }, k) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    all!.set([x0, x1, z0, z1], k * 4);
  });
  boxes.set(edges, all);
  return all;
}
/** How far to the side another track runs alongside, within `most` metres, as Tracks.beside finds it. */
export function beside(net: NetworkData, p: Point, dx: number, dz: number, side: 1 | -1, self: number, most: number): number | undefined {
  const all = boxesOf(net.edges), reach = most + 3; let best: number | undefined;
  net.edges.forEach((e, k) => {
    if (k === self || p.x < all[k * 4] - reach || p.x > all[k * 4 + 1] + reach || p.z < all[k * 4 + 2] - reach || p.z > all[k * 4 + 3] + reach) return;
    for (let i = 1; i < e.y.length; i++) {
      const x = e.p[i * 2] - p.x, z = e.p[i * 2 + 1] - p.z;
      if (Math.abs(x) > most + 3 || Math.abs(z) > most + 3 || Math.abs(e.y[i] - p.y) > 2.5 || Math.abs(x * dx + z * dz) > 2.2) continue;
      const lateral = (z * dx - x * dz) * side;
      if (lateral > 0.6 && lateral < (best ?? most)) best = lateral;
    }
  });
  return best;
}

/** Half the width of the tube where there is no platform. */
export const TUBE = 2.6;
/**
 * The half of a hall over one track, sample by sample (two metres or so), from the middle between the tracks to the wall behind the
 * platform: the track (y is the rails' height) with its direction, and how far the wall and the middle lie from it.
 */
export interface Side extends Cover { s: number[]; track: Point[]; dirs: [number, number][]; back: number[]; far: number[]; /** Whether there is a platform. */ on: boolean[]; /** How far off another track runs on the wall's side, if one does. */ next: (number | undefined)[] }

/** The halls of one station, one for every platform. The wall stands a hand's breadth behind the platform as it is built (stops/layout.ts). */
export function sides(net: NetworkData, station: string): Side[] {
  return covers(net).filter((c) => c.site.name === station).map((c) => {
    const e = net.edges[c.edge], step = e.length / (e.y.length - 1), out: Side = { ...c, s: [], track: [], dirs: [], back: [], far: [], on: [], next: [] }, wide: (number | undefined)[] = [];
    // As far as tracks.ts leaves its own tunnel out: every piece whose middle is in the hall.
    for (let i = Math.max(0, Math.ceil(c.from / step - 0.505)); i <= Math.min(e.y.length - 1, Math.floor(c.to / step + 0.505)); i++) {
      const { p, dx, dz } = sample(net, c.edge, i), s = i * step, far = beside(net, p, dx, dz, (-c.side) as 1 | -1, c.edge, 7);
      out.s.push(s); out.track.push(p); out.dirs.push([dx, dz]); out.on.push(s > c.stand[0] - 0.6 && s < c.stand[1] + 0.6); out.far.push(far === undefined ? TUBE : far / 2);
      wide.push(c.site.outline && width(c.site.outline, p, -dz * c.side, dx * c.side));
    }
    const sure = wide.filter((v): v is number => v !== undefined && v > 2.2).sort((a, b) => a - b), typical = Math.max(3.1, Math.min(7.5, sure.length ? sure[sure.length >> 1] : 4.9));
    const wish = wide.map((v) => Math.max(typical - 1, Math.min(typical + 1, v ?? typical))), at = (k: number): number => wish[Math.max(0, Math.min(wish.length - 1, k))];
    out.back = wish.map((_, k) => (out.on[k] ? [-2, -1, 0, 1, 2].reduce((n, d) => n + at(k + d) / 5, 0) + 0.2 : TUBE));
    // Where another track runs close behind the platform, the wall stands clear of its trains.
    out.track.forEach((p, k) => { const [dx, dz] = out.dirs[k], next = beside(net, p, dx, dz, c.side, c.edge, 9); out.next.push(next); if (next !== undefined && out.on[k]) out.back[k] = Math.min(out.back[k], Math.max(TUBE, next - 1.9)); });
    return out;
  });
}
/** How far from the track the back of a platform's outline is, along the normal (nx, nz). */
function width(ring: number[], p: Point, nx: number, nz: number): number | undefined {
  let best: number | undefined;
  for (let i = 0; i < ring.length - 2; i += 2) {
    const ax = ring[i] - p.x, az = ring[i + 1] - p.z, bx = ring[i + 2] - p.x, bz = ring[i + 3] - p.z, ta = ax * nz - az * nx, tb = bx * nz - bz * nx;
    if (ta > 0 === tb > 0) continue;
    const k = ta / (ta - tb), o = (ax + (bx - ax) * k) * nx + (az + (bz - az) * k) * nz;
    if (o > 2.2 && o < 12) best = Math.max(best ?? 0, o);
  }
  return best;
}
/** A place `o` metres from the middle of the track towards the wall, at sample k, or `f` of the way from k to k + 1. y is the rails' height. */
export function off(h: Side, k: number, o: number, f = 0): Point {
  const j = Math.min(h.track.length - 1, k + 1), a = h.track[k], b = h.track[j], ux = h.dirs[k][0] + (h.dirs[j][0] - h.dirs[k][0]) * f, uz = h.dirs[k][1] + (h.dirs[j][1] - h.dirs[k][1]) * f, l = Math.hypot(ux, uz) || 1;
  return { x: a.x + (b.x - a.x) * f - (uz / l) * h.side * o, z: a.z + (b.z - a.z) * f + (ux / l) * h.side * o, y: a.y + (b.y - a.y) * f };
}
