/**
 * The ways through a station that draws its own halls (shells.ts): passages, halls for tickets, stairs, escalators and ramps, laid as
 * strips of floor between the platforms and the street. Strips run a little into each other, or into a hall, and where they do the walls
 * between them are left out. No graphics: whoever walks and whatever digs in the ground ask here; passages.ts draws what is laid.
 */
import type { NetworkData } from '../../../map';
import { off, sides, type Point, type Side } from './shells';

export type { Point } from './shells';
/** A place on the way: x, z, the height of the floor, and how one gets there from the place before, on the level or a gentle slope if not said. */
export type Stop = readonly [x: number, z: number, y: number, by?: 'stairs' | 'escalator'];
/**
 * Where a strip ends in the street: `open` to the sky with a railing round it, `housed` in a small house of its own, or in a doorway of a
 * `house`. The last `sky` metres are dug out of the ground, which is `lip` high where that begins and `street` high at the end.
 */
export interface Mouth { kind: 'open' | 'housed' | 'roofed' | 'house'; name: string; sky: number; lip: number; street: number }
export interface StripPlan {
  id: string; wide: number; /** Height of the walls over the floor. */ high: number;
  path: readonly Stop[];
  /** Ends that have a wall across them. The others are open, into what they run into. */
  shut?: 'start' | 'end' | 'both';
  mouth?: Mouth;
  /** The last metres are dug out of the ground, though the strip does not end in the street: under a house that another strip's mouth has. */
  dug?: number;
}
export interface StationPlan { station: string; strips: readonly StripPlan[] }

export interface Leg { kind: 'walk' | 'ramp' | 'stairs' | 'escalator'; a: Point; b: Point; /** Steps. */ n: number; /** Metres along the ground. */ l: number }
export interface Strip extends StripPlan { index: number; legs: Leg[]; /** Edges of the floor to the left and the right, mitred at the turns. */ left: Point[]; right: Point[]; length: number }
/** A piece of wall. Its foot goes from a to b (y is the floor), and it is `ha` and `hb` high there. A `lintel` is what is left over an opening: y is its underside. */
export interface Piece { of: number; /** 1 left, -1 right, 0 across an end. */ side: 1 | -1 | 0; leg: number; a: Point; b: Point; ha: number; hb: number; lintel: boolean; /** How far along the strip, or the hall. */ s: [number, number] }
export interface Laid { station: string; halls: Side[]; strips: Strip[]; /** Of the strips, and of the halls behind the platforms (`of` is the hall there). */ walls: Piece[]; backs: Piece[]; box: [number, number, number, number] }

/** The top of a platform over the rails. */
export const PLATFORM = 1;
/** What a hall's wall is high over the platform as far as openings go: enough for any of them. */
const BACK = 2.6;
/** Half the width that stands open in the front of a small house over a way down. */
export const DOORS = 1.5;
const RISER = 0.167, ESCALATOR = 0.2;

/** How high the floor is `t` of the way along a leg. Steps rise at the start of each tread, going up. */
export function rise(l: Leg, t: number): number {
  const up = l.b.y - l.a.y; if (!l.n) return l.a.y + up * t;
  const low = up > 0 ? l.a.y : l.b.y, k = up > 0 ? t : 1 - t; return low + ((Math.min(l.n - 1, Math.max(0, Math.floor(k * l.n))) + 1) * Math.abs(up)) / l.n;
}
export const slope = (l: Leg, t: number): number => l.a.y + (l.b.y - l.a.y) * t;
export const corners = (s: Strip, i: number): [Point, Point, Point, Point] => [s.left[i], s.right[i], s.right[i + 1], s.left[i + 1]];
const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t });
/** A place `t` of the way along a leg and `o` metres to the left of its middle; y is on the slope. */
export function across(s: Strip, i: number, t: number, o: number): Point {
  const [lf, rf, rh, lh] = corners(s, i), f = o / s.wide + 0.5; return lerp(lerp(rf, lf, f), lerp(rh, lh, f), t);
}
/** A place `d` metres along a strip: the leg and how far along it. */
export function along(s: Strip, d: number): { leg: number; t: number } {
  for (let i = 0; i < s.legs.length; i++) { if (d <= s.legs[i].l || i === s.legs.length - 1) return { leg: i, t: Math.max(0, Math.min(1, d / s.legs[i].l)) }; d -= s.legs[i].l; }
  return { leg: 0, t: 0 };
}

function strip(p: StripPlan, index: number): Strip {
  const pts: Point[] = p.path.map(([x, z, y]) => ({ x, z, y }));
  const legs = pts.slice(1).map((b, i): Leg => {
    const a = pts[i], by = p.path[i + 1][3], up = Math.abs(b.y - a.y), l = Math.hypot(b.x - a.x, b.z - a.z);
    return { kind: by ?? (up < 0.005 ? 'walk' : 'ramp'), a, b, l, n: by === 'stairs' ? Math.round(up / RISER) : by === 'escalator' ? Math.round(up / ESCALATOR) : 0 };
  });
  const left: Point[] = [], right: Point[] = [], dir = (l: Leg): [number, number] => [(l.b.x - l.a.x) / l.l, (l.b.z - l.a.z) / l.l];
  pts.forEach((q, i) => {
    const u = dir(legs[Math.max(0, i - 1)]), v = dir(legs[Math.min(legs.length - 1, i)]); let mx = u[1] + v[1], mz = -u[0] - v[0]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = (Math.min(2.5, 1 / Math.max(0.2, mx * u[1] - mz * u[0])) * p.wide) / 2;
    left.push({ x: q.x + mx * k, z: q.z + mz * k, y: q.y }); right.push({ x: q.x - mx * k, z: q.z - mz * k, y: q.y });
  });
  return { ...p, index, legs, left, right, length: legs.reduce((n, l) => n + l.l, 0) };
}

type Flat = { x: number; z: number };
/** Which way round a piece of floor goes. */
const turn = (q: readonly Flat[]): 1 | -1 => (q.reduce((n, a, i) => { const b = q[(i + 1) % q.length]; return n + a.x * b.z - b.x * a.z; }, 0) < 0 ? -1 : 1);
const area = (q: readonly Flat[]): number => Math.abs(q.reduce((n, a, i) => { const b = q[(i + 1) % q.length]; return n + a.x * b.z - b.x * a.z; }, 0)) / 2;
/** Which part of the line from a to b lies in a four-cornered piece of floor, from 0 to 1. */
export function inQuad(a: Flat, b: Flat, q: readonly Flat[]): [number, number] | undefined {
  let t0 = 0, t1 = 1; const s = turn(q);
  for (let i = 0; i < q.length; i++) {
    const p = q[i], r = q[(i + 1) % q.length], ex = r.x - p.x, ez = r.z - p.z, d = (v: Flat): number => s * (ex * (v.z - p.z) - ez * (v.x - p.x)), da = d(a), db = d(b);
    if (da < 0 && db < 0) return undefined;
    if (da >= 0 && db >= 0) continue;
    const t = da / (da - db); if (da < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
  }
  return t1 - t0 > 1e-4 ? [t0, t1] : undefined;
}
/** What is left of a flat piece when a four-cornered one is taken out of it. Neither has corners that point in. */
export function minus(poly: Point[], q: readonly Flat[]): Point[][] {
  const out: Point[][] = [], s = turn(q); let rest = poly;
  for (let i = 0; i < q.length && rest.length > 2; i++) {
    const p = q[i], r = q[(i + 1) % q.length], d = (v: Flat): number => s * ((r.x - p.x) * (v.z - p.z) - (r.z - p.z) * (v.x - p.x)), inn: Point[] = [], outer: Point[] = [];
    rest.forEach((v, k) => { const w = rest[(k + 1) % rest.length], a = d(v), b = d(w); if (a >= 0) inn.push(v); if (a <= 0) outer.push(v); if ((a > 0 && b < 0) || (a < 0 && b > 0)) { const m = lerp(v, w, a / (a - b)); inn.push(m); outer.push(m); } });
    if (area(outer) > 1e-3) out.push(outer);
    rest = inn;
  }
  return area(rest) > 1e-3 ? out : [poly];
}

interface Opening { q: Point[]; /** The height of its floor at a place in it. */ y: (p: Point) => number; high: number }
/** A line of wall with openings taken out of it, and lintels over them. */
function cut(w: Omit<Piece, 'lintel'>, all: readonly Opening[]): Piece[] {
  const gone: { t: [number, number]; o: Opening }[] = [];
  for (const o of all) { const t = inQuad(w.a, w.b, o.q); if (t) { const m = lerp(w.a, w.b, (t[0] + t[1]) / 2); if (Math.abs(o.y(m) - m.y) < 1.3) gone.push({ t, o }); } }
  const out: Piece[] = [], marks = [...new Set([0, 1, ...gone.flatMap((g) => g.t)])].sort((a, b) => a - b), h = (t: number): number => w.ha + (w.hb - w.ha) * t;
  for (let i = 1; i < marks.length; i++) {
    const t0 = marks[i - 1], t1 = marks[i]; if (t1 - t0 < 1e-4) continue;
    const m = (t0 + t1) / 2, holes = gone.filter((g) => g.t[0] < m && g.t[1] > m), a = lerp(w.a, w.b, t0), b = lerp(w.a, w.b, t1), s: [number, number] = [w.s[0] + (w.s[1] - w.s[0]) * t0, w.s[0] + (w.s[1] - w.s[0]) * t1];
    if (!holes.length) { out.push({ ...w, a, b, ha: h(t0), hb: h(t1), s, lintel: false }); continue; }
    const ya = Math.max(...holes.map((g) => g.o.y(a) + g.o.high)), yb = Math.max(...holes.map((g) => g.o.y(b) + g.o.high)), ha = a.y + h(t0) - ya, hb = b.y + h(t1) - yb;
    if (ha > 0.02 || hb > 0.02) out.push({ ...w, a: { ...a, y: ya }, b: { ...b, y: yb }, ha: Math.max(0, ha), hb: Math.max(0, hb), s, lintel: true });
  }
  return out;
}

/** The strips alone, which are the same on every map. */
export const stripsOf = (plan: StationPlan): Strip[] => plan.strips.map(strip);

export function lay(net: NetworkData, plan: StationPlan): Laid {
  const strips = stripsOf(plan), halls = sides(net, plan.station);
  const floors = strips.flatMap((s) => s.legs.map((l, i) => ({ of: s.index, q: corners(s, i), high: s.high, y: (p: Point) => slope(l, Math.max(0, Math.min(1, ((p.x - l.a.x) * (l.b.x - l.a.x) + (p.z - l.a.z) * (l.b.z - l.a.z)) / (l.l * l.l)))) })));
  const rooms: Opening[] = halls.flatMap((h) => h.track.slice(1).flatMap((_, k) => {
    if (!h.on[k] || !h.on[k + 1]) return [];
    const y = off(h, k, 0, 0.5).y + PLATFORM; return [{ q: [off(h, k, 1.7), off(h, k + 1, 1.7), off(h, k + 1, h.back[k + 1]), off(h, k, h.back[k])], high: 9, y: () => y }];
  }));
  const walls = strips.flatMap((s) => {
    const others = [...floors.filter((f) => f.of !== s.index), ...rooms], out: Piece[] = []; let from = 0;
    s.legs.forEach((l, i) => {
      for (const [edge, side] of [[s.left, 1], [s.right, -1]] as const) out.push(...cut({ of: s.index, side, leg: i, a: edge[i], b: edge[i + 1], ha: s.high, hb: s.high, s: [from, from + l.l] }, others));
      from += l.l;
    });
    const end = (i: number, leg: number): void => { out.push(...cut({ of: s.index, side: 0, leg, a: s.left[i], b: s.right[i], ha: s.high, hb: s.high, s: [0, s.wide] }, others)); };
    if (s.shut === 'start' || s.shut === 'both') end(0, 0);
    if (s.shut === 'end' || s.shut === 'both') end(s.legs.length, s.legs.length - 1);
    return out;
  });
  const backs = halls.flatMap((h, of) => h.track.slice(1).flatMap((_, k) => {
    if (!h.on[k] || !h.on[k + 1]) return [];
    const a = off(h, k, h.back[k]), b = off(h, k + 1, h.back[k + 1]); a.y += PLATFORM; b.y += PLATFORM;
    return cut({ of, side: (-h.side) as 1 | -1, leg: k, a, b, ha: BACK, hb: BACK, s: [h.s[k], h.s[k + 1]] }, floors);
  }));
  const all = [...strips.flatMap((s) => [...s.left, ...s.right]), ...backs.map((p) => p.a)], xs = all.map((p) => p.x), zs = all.map((p) => p.z);
  return { station: plan.station, halls, strips, walls, backs, box: all.length ? [Math.min(...xs) - 15, Math.min(...zs) - 15, Math.max(...xs) + 15, Math.max(...zs) + 15] : [0, 0, 0, 0] };
}

/** How far along a leg a place on its floor lies. */
function on(s: Strip, i: number, x: number, z: number): number | undefined {
  const q = corners(s, i), [lf, rf, rh, lh] = q; let sign = 0;
  for (let k = 0; k < 4; k++) { const a = q[k], b = q[(k + 1) % 4], c = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x); if (Math.abs(c) < 1e-9) continue; if (sign && Math.sign(c) !== sign) return undefined; sign = Math.sign(c); }
  // The line across the floor through the place, found by halving.
  const at = (t: number): number => { const ax = lf.x + (lh.x - lf.x) * t, az = lf.z + (lh.z - lf.z) * t, bx = rf.x + (rh.x - rf.x) * t, bz = rf.z + (rh.z - rf.z) * t; return (bx - ax) * (z - az) - (bz - az) * (x - ax); };
  let lo = 0, hi = 1; const first = Math.sign(at(0)); for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (Math.sign(at(m)) === first) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** The floor under somebody at about height y, on a strip or between the edge of a platform and the wall behind it. */
export function floor(u: Laid, x: number, z: number, y: number, reach = 0.6): number | undefined {
  if (!within(u, x, z)) return undefined;
  // Where stairs begin on the floor of a hall, the step is what one stands on, not the floor under it: the highest that is one step up at most, else the nearest.
  let best: number | undefined; const far = (h: number): number => (h - y < 0.25 ? y - h : 1 + h - y), take = (h: number): void => { if (Math.abs(h - y) < reach && (best === undefined || far(h) < far(best))) best = h; };
  for (const s of u.strips) for (let i = 0; i < s.legs.length; i++) { const t = on(s, i, x, z); if (t !== undefined) take(rise(s.legs[i], t)); }
  for (const h of u.halls) for (let k = 1; k < h.track.length; k++) {
    if (!h.on[k - 1] || !h.on[k]) continue;
    const a = h.track[k - 1], b = h.track[k], ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz || 1, t = ((x - a.x) * ux + (z - a.z) * uz) / l2; if (t < 0 || t > 1) continue;
    const o = (((z - a.z) * ux - (x - a.x) * uz) / Math.sqrt(l2)) * h.side; if (o > 1.75 && o < h.back[k - 1] + (h.back[k] - h.back[k - 1]) * t + 0.05) take(a.y + (b.y - a.y) * t + PLATFORM - 0.02);
  }
  return best;
}
export const within = (u: Laid, x: number, z: number): boolean => x > u.box[0] && x < u.box[2] && z > u.box[1] && z < u.box[3];

/** Where along a strip the ground over it is cut open, in metres from its start. */
export const opens = (s: Strip): number => Math.max(0, s.length - (s.mouth?.sky ?? s.dug ?? 0));
/** Whether the end of a strip is open to the sky, or to a glass house over it. In a `roofed` one the strip's own ceiling and walls go on to the doors (fronts.ts draws the outside). */
export const skyward = (s: Strip): boolean => s.mouth?.kind === 'open' || s.mouth?.kind === 'housed';
/** How high the street is beside the cut, `d` metres along the strip. */
export function lip(s: Strip, d: number): number { const m = s.mouth!, t = Math.max(0, Math.min(1, (d - opens(s)) / m.sky)); return m.lip + (m.street - m.lip) * t; }

type Wall = [ax: number, az: number, bx: number, bz: number, low: number, high: number];
/** What stops whoever walks: the walls of ways and halls, in pieces short enough to follow a slope, and the end of a cut in the street. */
export function walls(u: Laid): Wall[] {
  const out: Wall[] = [];
  for (const [list, strips] of [[u.walls, true], [u.backs, false]] as const) for (const p of list) {
    if (p.lintel) continue;
    const s = strips ? u.strips[p.of] : undefined, long = p.s[1] - p.s[0], open = s && skyward(s) && p.side ? Math.max(0, Math.min(1, (opens(s) - p.s[0]) / long)) : 1;
    // Parted where the sky begins; from there on the walls go up to the street, in pieces short enough to follow that too.
    for (const [t0, t1, sky] of [[0, open, false], [open, 1, true]] as const) {
      if (t1 - t0 < 1e-4) continue;
      const n = Math.max(1, Math.ceil(((t1 - t0) * Math.abs(p.b.y - p.a.y)) / 0.8), sky ? Math.ceil(((t1 - t0) * long) / 3) : 1), at = (i: number): number => t0 + ((t1 - t0) * i) / n;
      for (let i = 0; i < n; i++) { const a = lerp(p.a, p.b, at(i)), b = lerp(p.a, p.b, at(i + 1)); out.push([a.x, a.z, b.x, b.z, Math.min(a.y, b.y) - 0.3, sky ? lip(s!, p.s[0] + long * at(i + 0.5)) + 1.7 : Math.max(a.y, b.y) + 2.1]); }
    }
  }
  for (const s of u.strips) if (skyward(s)) { const { leg, t } = along(s, opens(s)), p = across(s, leg, t, s.wide / 2), q = across(s, leg, t, -s.wide / 2); out.push([p.x, p.z, q.x, q.z, s.mouth!.lip - 0.4, s.mouth!.lip + 1.7]); }
  // The glass on both sides of the doors in a roofed one.
  for (const s of u.strips) if (s.mouth?.kind === 'roofed') for (const o of [1, -1]) { const n = s.legs.length - 1, p = across(s, n, 1, (o * s.wide) / 2), q = across(s, n, 1, o * DOORS); out.push([p.x, p.z, q.x, q.z, p.y - 0.3, p.y + 2.1]); }
  return out;
}
/** Across the top of each way: cars stop there. */
export const gates = (u: Laid): Wall[] => u.strips.flatMap((s) => { if (!s.mouth) return []; const n = s.legs.length, a = s.left[n], b = s.right[n]; return [[a.x, a.z, b.x, b.z, s.mouth.street - 0.3, s.mouth.street + 1.5] as Wall]; });
/** Outlines, x and z in turn, where the ground is cut open over the ways. */
export function holes(strips: readonly Strip[], by = 0.18): number[][] {
  return strips.flatMap((s) => {
    if (!s.mouth && !s.dug) return [];
    const { leg, t } = along(s, Math.max(0, opens(s) - by)), half = s.wide / 2 + by, l: Point[] = [across(s, leg, t, half)], r: Point[] = [across(s, leg, t, -half)];
    for (let i = leg; i < s.legs.length; i++) { l.push(across(s, i, 1, half)); r.push(across(s, i, 1, -half)); }
    return [[...l, ...r.reverse()].flatMap((p) => [p.x, p.z])];
  });
}
/** The same, as pieces with four corners, one for each leg: for paving that an area lays over the ground. */
export function pits(strips: readonly Strip[], by = 0.18): [x: number, z: number][][] {
  return strips.flatMap((s) => {
    if (!s.mouth && !s.dug) return [];
    const { leg, t } = along(s, opens(s) - by), half = s.wide / 2 + by;
    return s.legs.slice(leg).map((_, j) => [[j ? 0 : t, half], [j ? 0 : t, -half], [1, -half], [1, half]].map(([k, o]): [number, number] => { const p = across(s, leg + j, k, o); return [p.x, p.z]; }));
  });
}
