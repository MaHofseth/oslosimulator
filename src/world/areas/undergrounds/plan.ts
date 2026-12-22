/**
 * The metro's stations under the middle of town: Nationaltheatret, Stortinget, Jernbanetorget, Grønland and Tøyen. Their halls are the tunnel's
 * (tracks.ts draws a tiled hall over each platform); here are the ways out of them: a door in the wall of the hall, stairs and escalators up
 * through passages, and the mouth at the street, where OpenStreetMap has the entrance (data/raw/tiles, railway=subway_entrance).
 * No graphics: the worker that draws the tunnels, the ground and whoever walks ask here too. Everything is laid from network.json as it is.
 */
import type { NetworkData, StopSite } from '../../../map';
import { inside } from '../../index2d';

export type Spot = readonly [x: number, z: number];
export type Style = 'nationaltheatret' | 'stortinget' | 'jernbanetorget' | 'gronland' | 'toyen';
/** Stairs and escalators go `toward` a place, as long as they need to be, or end at `to`: then the walk before them stops short, on the line from its own end. */
type LegPlan = { kind: 'walk'; to: Spot } | { kind: 'stairs'; n: number; to?: Spot; toward?: Spot } | { kind: 'escalator'; to?: Spot; toward?: Spot };
/**
 * Where a way comes up: `open` stairs in the street with a railing round them, a `pavilion` of glass over the top of the escalators, or a
 * `portal` of stone. `street` is the height of the ground there (map metres, checked against the map by the tests); `roof` a canopy over open stairs.
 */
export interface Mouth { kind: 'open' | 'pavilion' | 'portal'; street: number; roof?: boolean }
interface WayPlan { /** Near the wall of the hall, where the door is. */ door: Spot; wide: number; legs: LegPlan[]; mouth: Mouth; /** How far it runs straight out of the hall, if not OUT. */ out?: number }
interface StationPlan { name: string; style: Style; ways: WayPlan[] }

/** A riser, the tread of a step, and of an escalator. Escalators climb at 30°. */
export const RISER = 0.165, TREAD = 0.3, CLIMB = Math.tan(Math.PI / 6), ESCALATOR_RISER = 0.2;
/** Height of the passages over their floors, and of the halls' platforms over the rails (stops/layout.ts, METRO.rise). */
export const HEAD = 2.7, PLATFORM = 1.0;
/** How far out of the hall the passage runs straight before it turns. */
const OUT = 2.5;
/** The slab under the street over a passage. Where a way comes closer to the street than this, it is open to the sky. */
export const SLAB = 0.3;

/*
 * The ways, from the doors in the halls (on the wall nearest `door`) to the street. Stairs and passages follow OpenStreetMap's footways where it
 * has them (layer -1 for the halls under the street, -2 for the platforms); the escalator of each way takes up whatever height is left, so the
 * way ends at the street. Which entrances: those nearest each platform that stand in the open, not in a house.
 */
export const STATIONS: readonly StationPlan[] = [
  {
    name: 'Nationaltheatret', style: 'nationaltheatret', ways: [
      // From the south-eastern end of the eastern platform, past the end of its railing, up to Johanne Dybwads plass (ways 312826107 and 101782996).
      { door: [271.3, 365.4], wide: 3.6, legs: [{ kind: 'stairs', n: 19, toward: [276.5, 359.8] }, { kind: 'walk', to: [277.5, 360.5] }, { kind: 'escalator', to: [292, 372.6] }, { kind: 'walk', to: [293.2, 373.1] }], mouth: { kind: 'portal', street: 10.9 } },
      // From the western platform under Ruseløkkveien to Vika (ways 312826113 and 317542421).
      { door: [207.4, 323.3], wide: 3.2, legs: [{ kind: 'walk', to: [197, 334] }, { kind: 'stairs', n: 22, toward: [190, 352] }, { kind: 'walk', to: [178, 372] }, { kind: 'escalator', to: [160, 390] }, { kind: 'walk', to: [151, 400] }, { kind: 'stairs', n: 20, to: [148, 409] }], mouth: { kind: 'open', street: 16.17 } },
    ],
  },
  {
    name: 'Stortinget', style: 'stortinget', ways: [
      // From the southern platform to the passage under Karl Johans gate, and up in Øvre Slottsgate (ways 312821452, 312821453, 312821455).
      { door: [845, 572], wide: 3.6, legs: [{ kind: 'stairs', n: 16, toward: [844, 580] }, { kind: 'walk', to: [813, 581] }, { kind: 'stairs', n: 25, toward: [800, 579] }, { kind: 'walk', to: [799, 598] }, { kind: 'walk', to: [778, 660] }, { kind: 'escalator', to: [771, 678] }, { kind: 'walk', to: [768, 686] }, { kind: 'stairs', n: 20, to: [765, 692] }], mouth: { kind: 'open', street: 12.69 } },
      // From the northern platform to the passage under Grensen, and up in Lille Grensen (ways 312821444, 312821451, 372699279).
      { door: [847.5, 554], wide: 3.6, legs: [{ kind: 'stairs', n: 16, toward: [848.5, 546] }, { kind: 'walk', to: [818, 542] }, { kind: 'stairs', n: 25, toward: [806, 540] }, { kind: 'walk', to: [810, 532] }, { kind: 'escalator', to: [801, 516] }, { kind: 'walk', to: [792, 517.5] }, { kind: 'stairs', n: 20, to: [786, 519] }], mouth: { kind: 'open', street: 15.81 } },
    ],
  },
  {
    name: 'Jernbanetorget', style: 'jernbanetorget', ways: [
      // From the northern platform up to Nygata, under a roof, the last stairs along the front of the house where OpenStreetMap has the door (ways 462147544, 462147546 and 462147503).
      { door: [1318.5, 692], wide: 3.6, legs: [{ kind: 'stairs', n: 16, toward: [1319.3, 684] }, { kind: 'walk', to: [1318.5, 679] }, { kind: 'walk', to: [1305, 678] }, { kind: 'escalator', to: [1279, 660] }, { kind: 'walk', to: [1274.9, 653] }, { kind: 'stairs', n: 20, to: [1277.3, 645.8] }], mouth: { kind: 'open', street: 3.92, roof: true } },
      // From the southern platform under Fred. Olsens gate to Europarådets plass (ways 462147543, 462147507 and 264635457).
      { door: [1290, 710], wide: 3.6, legs: [{ kind: 'stairs', n: 16, toward: [1289.5, 718] }, { kind: 'walk', to: [1286, 721] }, { kind: 'escalator', to: [1262, 718] }, { kind: 'walk', to: [1255, 716] }, { kind: 'stairs', n: 20, to: [1243.5, 714.5] }], mouth: { kind: 'open', street: 3.63 } },
    ],
  },
  {
    name: 'Grønland', style: 'gronland', ways: [
      // From the southern platform up to Olafiagangen (ways 333884351 and 333872005).
      { door: [1772, 643], wide: 3.2, legs: [{ kind: 'stairs', n: 20, toward: [1771.5, 652] }, { kind: 'walk', to: [1764, 653.5] }, { kind: 'escalator', to: [1750, 653] }, { kind: 'walk', to: [1742, 652] }, { kind: 'stairs', n: 20, to: [1734, 649.5] }], mouth: { kind: 'open', street: 3.61 } },
      // From the northern platform to the glass roof on Grønlands torg (ways 333884350 and 333872006).
      { door: [1790, 629], wide: 3.6, legs: [{ kind: 'stairs', n: 20, toward: [1790.5, 620] }, { kind: 'walk', to: [1745, 618] }, { kind: 'escalator', to: [1716.5, 614.6] }, { kind: 'walk', to: [1712, 614] }], mouth: { kind: 'pavilion', street: 4.0 } },
    ],
  },
  {
    name: 'Tøyen', style: 'toyen', ways: [
      // From the south-eastern platform: the long stairs behind the hall (way 372702554), then the passage to the entrance by Tøyen senter.
      { door: [2672.5, 335.5], wide: 3.4, legs: [{ kind: 'stairs', n: 35, toward: [2668, 349] }, { kind: 'walk', to: [2667, 355] }, { kind: 'escalator', to: [2645, 361.5] }, { kind: 'walk', to: [2641, 363.5] }], mouth: { kind: 'pavilion', street: 32.74 } },
      // From the north-western platform (way 372702553), narrow between this hall and that of the track to Furuset, over which it goes to Tøyen torg, towards Kampen.
      { door: [2662.6, 325.7], wide: 2.4, out: 1.85, legs: [{ kind: 'stairs', n: 30, toward: [2650, 337.5] }, { kind: 'walk', to: [2638, 345] }, { kind: 'escalator', to: [2631, 361] }, { kind: 'walk', to: [2631.7, 374] }, { kind: 'stairs', n: 20, to: [2632, 380] }], mouth: { kind: 'open', street: 31.79 } },
    ],
  },
];

export interface Point { x: number; z: number; y: number }
export interface Leg { kind: 'walk' | 'stairs' | 'escalator'; a: Point; b: Point; /** Steps, 0 for a walk. */ n: number }
/** An opening in the wall of a hall: its middle on the wall at the platform's height, along the wall (t) and out of the hall (n). */
export interface Door { x: number; z: number; y: number; tx: number; tz: number; nx: number; nz: number; half: number }
/** The wall of a hall over one platform, as tracks.ts draws it: a point on it at every sample of the track, with the rails' height. */
export interface Hall { station: string; style: Style; stop: number; edge: number; side: 1 | -1; w: number; wall: Point[]; track: Point[]; dirs: [number, number][]; /** Metres along the edge. */ s: number[]; /** To the other end of the cross-section: the middle between two tracks, or the tunnel's far wall. */ far: number; /** At each sample, whether no other track comes in between the track and the wall, as where lines part. */ clear: boolean[] }
export interface Way {
  station: string; style: Style; wide: number; mouth: Mouth; door: Door; legs: Leg[];
  /** The edges of the floor, left and right going up, at both ends of every leg: mitred where the way turns. */
  left: Point[]; right: Point[];
  /** How far up the legs (index and 0 to 1) the way is open to the sky, as a way through the slab under the street. */
  open: { leg: number; t: number };
}
export interface Underground { halls: Hall[]; ways: Way[]; /** Round everything, x0, z0, x1, z1, for a quick no. */ box: number[] }

const known = new WeakMap<NetworkData, Underground>();
let last: Underground | undefined;
/** The halls and ways as they lie on this map, worked out once. */
export function underground(net: NetworkData): Underground {
  let u = known.get(net);
  if (!u) known.set(net, (u = lay(net)));
  return (last = u);
}

function lay(net: NetworkData): Underground {
  const halls: Hall[] = [], ways: Way[] = [];
  for (const st of STATIONS) {
    const mine = net.stops.filter((s) => s.name === st.name && net.edges[s.edge].third && net.edges[s.edge].tunnel && !s.own).map((s) => hall(net, s, st));
    halls.push(...mine);
    for (const w of st.ways) { const way = route(net, st, w, mine); if (way) ways.push(way); }
  }
  const xs = [...halls.flatMap((h) => h.wall.map((p) => p.x)), ...ways.flatMap((w) => [...w.left, ...w.right].map((p) => p.x))], zs = [...halls.flatMap((h) => h.wall.map((p) => p.z)), ...ways.flatMap((w) => [...w.left, ...w.right].map((p) => p.z))];
  return { halls, ways, box: xs.length ? [Math.min(...xs) - 30, Math.min(...zs) - 30, Math.max(...xs) + 30, Math.max(...zs) + 30] : [0, 0, 0, 0] };
}

/** A sample of an edge with its direction, as Tracks.at does it. */
function sample(net: NetworkData, edge: number, i: number): { p: Point; dx: number; dz: number } {
  const e = net.edges[edge], n = e.y.length - 1, a = Math.max(0, i - 1) * 2, b = Math.min(n, i + 1) * 2, dx = e.p[b] - e.p[a], dz = e.p[b + 1] - e.p[a + 1], l = Math.hypot(dx, dz) || 1;
  return { p: { x: e.p[i * 2], z: e.p[i * 2 + 1], y: e.y[i] }, dx: dx / l, dz: dz / l };
}

/** The hall over a stop, as Tracks.hall finds it: the wall `w` to the platform's side, at the outline of the platform or half way to another track. */
function hall(net: NetworkData, s: StopSite, st: StationPlan): Hall {
  const e = net.edges[s.edge], n = e.y.length - 1, step = e.length / n, side = (s.side * s.dir) as 1 | -1;
  const mi = Math.round((s.from + s.to) / 2 / step), mid = sample(net, s.edge, Math.max(0, Math.min(n, mi)));
  // Tracks.pose blends the samples; the middle sample is near enough for the outline and the neighbours.
  const f = Math.max(0, Math.min(n - 1e-6, (s.from + s.to) / 2 / step)), i0 = Math.floor(f), u = f - i0, a = sample(net, s.edge, i0), b = sample(net, s.edge, Math.min(n, i0 + 1));
  let dx = a.dx + (b.dx - a.dx) * u, dz = a.dz + (b.dz - a.dz) * u; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  const p = { x: a.p.x + (b.p.x - a.p.x) * u, z: a.p.z + (b.p.z - a.p.z) * u, y: a.p.y + (b.p.y - a.p.y) * u };
  let w = 4.6;
  if (s.outline) for (let k = 0; k < s.outline.length; k += 2) {
    const x = s.outline[k] - p.x, z = s.outline[k + 1] - p.z, along = x * dx + z * dz, across = (z * dx - x * dz) * side;
    if (Math.abs(along) < 80 && across > 0) w = Math.max(w, Math.min(12, across + 0.4));
  }
  const other = beside(net, p, dx, dz, side, s.edge, 2 * w + 3), far = beside(net, p, dx, dz, (-side) as 1 | -1, s.edge, 7);
  if (other && other < 2 * w + 3) w = other / 2 + 0.02;
  const wall: Point[] = [], track: Point[] = [], dirs: [number, number][] = [], at: number[] = [], clear: boolean[] = [];
  for (let i = 0; i <= n; i++) {
    const q = i * step; if (q < s.from - 6 || q > s.to + 6) continue;
    const c = sample(net, s.edge, i); track.push(c.p); dirs.push([c.dx, c.dz]); at.push(q);
    const by = beside(net, c.p, c.dx, c.dz, side, s.edge, w + 2); clear.push(by === undefined || by > w + 1.8);
    wall.push({ x: c.p.x - c.dz * side * w, z: c.p.z + c.dx * side * w, y: c.p.y });
  }
  void mid;
  return { station: st.name, style: st.style, stop: s.id, edge: s.edge, side, w, wall, track, dirs, s: at, far: far !== undefined ? far / 2 : 2.6, clear };
}

/** How far to the side another track runs alongside, within `most` metres, as Tracks.beside finds it. */
function beside(net: NetworkData, p: Point, dx: number, dz: number, side: 1 | -1, self: number, most: number): number | undefined {
  let best: number | undefined;
  net.edges.forEach((e, k) => {
    if (k === self) return;
    for (let i = 1; i < e.y.length; i++) {
      const x = e.p[i * 2] - p.x, z = e.p[i * 2 + 1] - p.z;
      if (Math.abs(x) > most + 3 || Math.abs(z) > most + 3 || Math.abs(e.y[i] - p.y) > 2.5 || Math.abs(x * dx + z * dz) > 2.2) continue;
      const lateral = (z * dx - x * dz) * side;
      if (lateral > 0.6 && lateral < (best ?? most)) best = lateral;
    }
  });
  return best;
}

/** The nearest point on the wall of one of the halls, with the wall's direction there. */
function onWall(halls: readonly Hall[], at: Spot): { h: Hall; k: number; p: Point; tx: number; tz: number; nx: number; nz: number } | undefined {
  let best: ReturnType<typeof onWall>, far = Infinity;
  for (const h of halls) for (let k = 1; k < h.wall.length; k++) {
    const a = h.wall[k - 1], b = h.wall[k], ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((at[0] - a.x) * ux + (at[1] - a.z) * uz) / l2));
    const x = a.x + ux * t, z = a.z + uz * t, d = Math.hypot(x - at[0], z - at[1]), l = Math.sqrt(l2);
    if (d >= far) continue;
    // Out of the hall is away from the track.
    const tr = h.track[k - 1], o = (x - tr.x) * -uz / l + (z - tr.z) * ux / l, s = Math.sign(o) || 1;
    far = d; best = { h, k, p: { x, z, y: a.y + (b.y - a.y) * t }, tx: ux / l, tz: uz / l, nx: (-uz / l) * s, nz: (ux / l) * s };
  }
  return best;
}

/** Lays one way: the door on the wall, straight out of the hall, then the legs, the escalator taking up what height is left. */
function route(net: NetworkData, st: StationPlan, plan: WayPlan, halls: readonly Hall[]): Way | undefined {
  void net;
  const w = onWall(halls, plan.door); if (!w) return undefined;
  const y0 = w.p.y + PLATFORM, half = plan.wide / 2;
  const door: Door = { x: w.p.x, z: w.p.z, y: y0, tx: w.tx, tz: w.tz, nx: w.nx, nz: w.nz, half };
  // The stairs climb so much; the escalator the rest.
  const stairs = plan.legs.reduce((n, l) => n + (l.kind === 'stairs' ? l.n * RISER : 0), 0), rest = plan.mouth.street - y0 - stairs;
  const legs: Leg[] = [];
  let at: Point = { x: door.x, z: door.z, y: y0 };
  const go = (kind: Leg['kind'], b: Point, n: number): void => { legs.push({ kind, a: at, b, n }); at = b; };
  go('walk', { x: at.x + door.nx * (plan.out ?? OUT), z: at.z + door.nz * (plan.out ?? OUT), y: y0 }, 0);
  for (const [i, l] of plan.legs.entries()) {
    if (l.kind === 'walk') {
      // A walk that leads to stairs with an end of their own stops short of them, on the line towards that end.
      const next = plan.legs[i + 1];
      if (next && next.kind !== 'walk' && next.to) { const ux = next.to[0] - l.to[0], uz = next.to[1] - l.to[1], d = Math.hypot(ux, uz) || 1, run = next.kind === 'stairs' ? next.n * TREAD : rest / CLIMB; go('walk', { x: next.to[0] - (ux / d) * run, z: next.to[1] - (uz / d) * run, y: at.y }, 0); }
      else go('walk', { x: l.to[0], z: l.to[1], y: at.y }, 0);
      continue;
    }
    if (l.kind === 'stairs') {
      const end = l.to ?? l.toward!, ux = end[0] - at.x, uz = end[1] - at.z, d = Math.hypot(ux, uz) || 1, run = l.n * TREAD;
      go('stairs', l.to ? { x: l.to[0], z: l.to[1], y: at.y + l.n * RISER } : { x: at.x + (ux / d) * run, z: at.z + (uz / d) * run, y: at.y + l.n * RISER }, l.n);
      continue;
    }
    const end = l.to ?? l.toward!, ux = end[0] - at.x, uz = end[1] - at.z, d = Math.hypot(ux, uz) || 1, run = rest / CLIMB;
    go('escalator', l.to ? { x: l.to[0], z: l.to[1], y: at.y + rest } : { x: at.x + (ux / d) * run, z: at.z + (uz / d) * run, y: at.y + rest }, Math.max(1, Math.round(rest / ESCALATOR_RISER)));
  }
  const { left, right } = mitre(legs, half);
  const way: Way = { station: st.name, style: st.style, wide: plan.wide, mouth: plan.mouth, door, legs, left, right, open: { leg: legs.length, t: 0 } };
  way.open = opening(way);
  return way;
}

/** The edges of a way's floor, mitred at the turns. */
function mitre(legs: readonly Leg[], half: number): { left: Point[]; right: Point[] } {
  const dir = (l: Leg): [number, number] => { const ux = l.b.x - l.a.x, uz = l.b.z - l.a.z, d = Math.hypot(ux, uz) || 1; return [ux / d, uz / d]; };
  const left: Point[] = [], right: Point[] = [];
  for (let i = 0; i <= legs.length; i++) {
    const p = i < legs.length ? legs[i].a : legs[i - 1].b, u1 = dir(legs[Math.max(0, i - 1)]), u2 = dir(legs[Math.min(legs.length - 1, i)]);
    // Left of the way up is (dz, -dx).
    let mx = u1[1] + u2[1], mz = -u1[0] - u2[0]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = Math.min(3, 1 / Math.max(0.2, mx * u1[1] - mz * u1[0])) * half;
    left.push({ x: p.x + mx * k, z: p.z + mz * k, y: p.y }); right.push({ x: p.x - mx * k, z: p.z - mz * k, y: p.y });
  }
  return { left, right };
}

/** The height of the floor of a leg, `t` of the way up it: steps rise at the start of each tread. */
export function rise(l: Leg, t: number): number {
  if (!l.n) return l.a.y + (l.b.y - l.a.y) * t;
  return l.a.y + ((Math.min(l.n - 1, Math.floor(t * l.n)) + 1) * (l.b.y - l.a.y)) / l.n;
}
/** The line under the steps or the escalator, from foot to head: what the ceiling of a leg follows, HEAD over it. */
export const slope = (l: Leg, t: number): number => l.a.y + (l.b.y - l.a.y) * t;

/** Where, going up, a way first comes so close to the street that there is no slab over it. */
function opening(w: Way): Way['open'] {
  const top = w.mouth.street - SLAB - 0.1; // and a little more, as the street is not quite level
  for (let i = 0; i < w.legs.length; i++) {
    const l = w.legs[i], a = l.a.y + HEAD, b = l.b.y + HEAD;
    if (b < top) continue;
    if (a >= top) return { leg: i, t: 0 };
    return { leg: i, t: (top - a) / (b - a) };
  }
  return { leg: w.legs.length, t: 0 };
}

/** The four corners of a leg's floor, left foot, right foot, right head, left head. */
export const corners = (w: Way, i: number): [Point, Point, Point, Point] => [w.left[i], w.right[i], w.right[i + 1], w.left[i + 1]];
/** A point `t` of the way along a leg and `o` metres to its left, mitred as its floor is. */
export function across(w: Way, i: number, t: number, o: number): Point {
  const [lf, rf, rh, lh] = corners(w, i), half = w.wide / 2, f = (o / half + 1) / 2, mix = (p: Point, q: Point, k: number): Point => ({ x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k, y: p.y + (q.y - p.y) * k });
  return mix(mix(rf, lf, f), mix(rh, lh, f), t);
}

/** How far along a leg a place lies, 0 to 1, if it is on its floor. */
function along(w: Way, i: number, x: number, z: number): number | undefined {
  const [lf, rf, rh, lh] = corners(w, i);
  if (!inside(x, z, [lf.x, lf.z, rf.x, rf.z, rh.x, rh.z, lh.x, lh.z])) return undefined;
  // The line across the floor through the place, found by halving, as in steps.ts.
  const side = (t: number): number => { const ax = lf.x + (lh.x - lf.x) * t, az = lf.z + (lh.z - lf.z) * t, bx = rf.x + (rh.x - rf.x) * t, bz = rf.z + (rh.z - rf.z) * t; return (bx - ax) * (z - az) - (bz - az) * (x - ax); };
  let lo = 0, hi = 1; const s0 = Math.sign(side(0));
  for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (Math.sign(side(m)) === s0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** A strip of floor between the back of a platform and the wall of its hall, as high as the platform, so that there is no ditch behind it. It runs under the platform's back, where that is ragged. */
export const APRON = 4.4;
function apron(h: Hall, x: number, z: number): number | undefined {
  for (let k = 1; k < h.wall.length; k++) {
    const a = h.track[k - 1], b = h.track[k], ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz || 1, t = ((x - a.x) * ux + (z - a.z) * uz) / l2;
    if (t < 0 || t > 1 || !h.clear[k - 1] || !h.clear[k]) continue;
    const l = Math.sqrt(l2), o = (((z - a.z) * ux - (x - a.x) * uz) / l) * h.side;
    if (o > Math.max(h.w - APRON, 1.75) && o < h.w + 0.02) return a.y + (b.y - a.y) * t + PLATFORM - 0.03;
  }
  return undefined;
}

/** The floor under somebody at about height y here, on a way or behind a platform, if there is one. `reach` is how far up or down it may be. */
export function floor(u: Underground, x: number, z: number, y: number, reach = 0.6): number | undefined {
  const [x0, z0, x1, z1] = u.box;
  if (x < x0 || x > x1 || z < z0 || z > z1) return undefined;
  let best: number | undefined;
  const take = (h: number | undefined): void => { if (h !== undefined && Math.abs(h - y) < reach && (best === undefined || Math.abs(h - y) < Math.abs(best - y))) best = h; };
  for (const w of u.ways) for (let i = 0; i < w.legs.length; i++) { const t = along(w, i, x, z); if (t !== undefined) take(rise(w.legs[i], t)); }
  for (const h of u.halls) take(apron(h, x, z));
  return best;
}

/** Whether a piece of the wall of a hall, with its middle here, lies in a door and is to be left out. */
export function opened(u: Underground, x: number, z: number, y: number): boolean {
  for (const w of u.ways) {
    const d = w.door, ox = x - d.x, oz = z - d.z;
    if (Math.abs(ox * d.tx + oz * d.tz) < d.half + 1.1 && Math.abs(ox * d.nx + oz * d.nz) < 1 && Math.abs(y - d.y) < 4) return true;
  }
  return false;
}

/** Outlines of x, z pairs where the ground is cut open over the ways, with a margin under the coping (model.ts). */
export function holes(u: Underground): number[][] {
  return u.ways.map((w) => {
    const by = 0.2, half = w.wide / 2 + by, pts: Point[] = [];
    const { leg, t } = w.open, start = across(w, leg, t, 0), l = w.legs[leg], ux = l.b.x - l.a.x, uz = l.b.z - l.a.z, d = Math.hypot(ux, uz) || 1;
    // From a little before the opening to the end of the way, on both sides.
    const back = { x: start.x - (ux / d) * by, z: start.z - (uz / d) * by };
    const left: Spot[] = [[back.x + (uz / d) * half, back.z - (ux / d) * half]], right: Spot[] = [[back.x - (uz / d) * half, back.z + (ux / d) * half]];
    for (let i = leg + 1; i <= w.legs.length; i++) {
      const k = half / (w.wide / 2), lp = w.left[i], rp = w.right[i], cx = (lp.x + rp.x) / 2, cz = (lp.z + rp.z) / 2;
      left.push([cx + (lp.x - cx) * k, cz + (lp.z - cz) * k]); right.push([cx + (rp.x - cx) * k, cz + (rp.z - cz) * k]);
    }
    void pts;
    return [...left, ...right.reverse()].flat();
  });
}

/** The walls of the ways for whoever walks there, as ax, az, bx, bz, low, high: their sides, and where the open part begins, its low end at the street. */
export function walls(u: Underground): [number, number, number, number, number, number][] {
  const out: [number, number, number, number, number, number][] = [];
  for (const w of u.ways) {
    for (const side of [w.left, w.right]) for (let i = 1; i < side.length; i++) {
      const a = side[i - 1], b = side[i];
      out.push([a.x, a.z, b.x, b.z, Math.min(a.y, b.y) - 0.3, Math.max(a.y, b.y) + HEAD - 0.1]);
    }
    const { leg, t } = w.open; if (leg >= w.legs.length) continue;
    const half = w.wide / 2, p = across(w, leg, t, half), q = across(w, leg, t, -half);
    out.push([p.x, p.z, q.x, q.z, w.mouth.street - 0.5, w.mouth.street + 2]);
  }
  return out;
}

/** Whether a place is in one of the stations, deep as it may be: below the sea's level there, it is no shore. */
export function within(u: Underground, x: number, z: number): boolean {
  const [x0, z0, x1, z1] = u.box; return x > x0 && x < x1 && z > z0 && z < z1;
}
/** The same for the stations of the map laid last, for whoever has no network at hand. */
export const deep = (x: number, z: number): boolean => !!last && within(last, x, z);

/** Across the top of each way, at the street: what stops a car from driving down, though people walk through. */
export function gates(u: Underground): [number, number, number, number, number, number][] {
  return u.ways.map((w) => { const n = w.legs.length, a = w.left[n], b = w.right[n]; return [a.x, a.z, b.x, b.z, w.mouth.street - 0.3, w.mouth.street + 1.5]; });
}
