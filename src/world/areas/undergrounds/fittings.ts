/**
 * More parts for stations that draw their own halls, first made for those from Jernbanetorget to Carl Berners plass: roofs of any shape over
 * the platforms, walls in bands and panels, round ducts, columns, shut glass doors, and what stands over the ways down in the street.
 */
import { rgb, type RGB, type Vec } from '../../mesh';
import { apart, joint, OVER, platformed, ribs, spots } from './halls';
import { across, along, lip, opens, type Laid, type Piece, type Point, type Strip } from './laid';
import { BLACK, BRUSHED, GLASS, GRANITE, STEEL, at, band, bench, bin, column, glow, go, hanging, mix, onWall, panel, roundel, toward, triangle, type Rooms, type Spot, type Way } from './parts';
import type { Dress } from './passages';
import type { Face } from './pictures';
import { off, TUBE, type Side } from './shells';

const dim = (c: RGB, k: number): RGB => c.map((v) => Math.min(255, v * k)) as unknown as RGB;
const vec = (p: Point, up = 0): Vec => [p.x, p.y + up, p.z];

/* --- The halls over the platforms --- */

/** How high the roof is over the rails, at sample q of a hall (between two of them as well) and `o` metres from the track towards the wall. */
export type Top = (h: Side, q: number, o: number) => number;
/** How far the wall and the middle are from the track at sample q. */
export function wide(h: Side, q: number): { back: number; far: number } {
  const k = Math.max(0, Math.min(h.track.length - 2, Math.floor(q))), f = q - k, m = (a: number[]): number => a[k] + (a[k + 1] - a[k]) * f; return { back: m(h.back), far: m(h.far) };
}
/** A place in a hall at sample q, `o` from the track and `up` over the rails. */
export function spot(h: Side, q: number, o: number, up = 0): Point { const k = Math.max(0, Math.min(h.track.length - 2, Math.floor(q))), p = off(h, k, o, q - k); return { ...p, y: p.y + up }; }
/** Along the hall and in from its wall, at sample q. */
export function facing(h: Side, q: number): { f: Way; n: Way } { const [x, z] = h.dirs[Math.max(0, Math.min(h.dirs.length - 1, Math.round(q)))]; return { f: { x, z }, n: { x: z * h.side, z: -x * h.side } }; }
/** Samples every so many metres, which meet those of the other half (`like`) in the middle. */
export const every = (h: Side, metres: number, like?: Side): number[] => ribs(h, metres, like).sort((a, b) => a - b);

/** A roof over the platform stretch of half a hall, between lines `o` (0 the middle between the tracks, 1 the track, 2 the wall, and between them) and at samples `more` besides the hall's own. */
export function roof(r: Rooms, h: Side, top: Top, lines: readonly number[], col: (o: number, q: number) => RGB, { more = [] as readonly number[], folded = false } = {}): void {
  const [k0, k1] = platformed(h), qs = [...new Set([...Array.from({ length: k1 - k0 + 1 }, (_, i) => k0 + i), ...more.filter((q) => q > k0 && q < k1)])].sort((a, b) => a - b), step = h.s[1] - h.s[0];
  // The two halves lap a little in the middle, as each follows a track of its own.
  const o = (q: number, l: number): number => { const w = wide(h, q); return l < 1 ? -(w.far + (w.far === TUBE ? 0 : 0.08)) * (1 - l) : w.back * (l - 1); };
  for (let i = 1; i < qs.length; i++) for (let j = 1; j < lines.length; j++) {
    const [q0, q1] = [qs[i - 1], qs[i]], p = (q: number, l: number): Vec => { const v = o(q, l); return vec(spot(h, q, v, top(h, q, v))); }, m = (q0 + q1) / 2, c = col(o(m, (lines[j - 1] + lines[j]) / 2), m), a = p(q0, lines[j - 1]), b = p(q1, lines[j - 1]), d = p(q1, lines[j]), e = p(q0, lines[j]);
    // And where one is a little lower, its edge goes up past the other.
    if (lines[j - 1] === 0 && wide(h, m).far !== TUBE) r.lit.quad(a, b, [b[0], b[1] + 0.3, b[2]], [a[0], a[1] + 0.3, a[2]], c);
    // In light of their own: what falls on ceilings from the ground and the sky would make them brown.
    if (!folded) { r.lit.quad(a, b, d, e, c); continue; }
    // Ribs across, light and dark in turn.
    const n = Math.max(2, 2 * Math.round(((q1 - q0) * step) / 0.42)), at = (u: Vec, v: Vec, t: number): Vec => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t];
    for (let k = 0; k < n; k++) r.lit.quad(at(a, b, k / n), at(a, b, (k + 1) / n), at(e, d, (k + 1) / n), at(e, d, k / n), k % 2 ? dim(c, 0.62) : c);
  }
}
/** The wall across both ends of half a hall, the one over the tunnel's mouth, and the plain tunnel from there on. Past a single track also the wall on its other side. */
export function close(r: Rooms, halls: readonly Side[], i: number, top: Top, wall: RGB, inner: RGB, tunnel = 5): void {
  const h = halls[i];
  const [k0, k1] = platformed(h), n = 10;
  for (const [k, dir] of [[k0, -1], [k1, 1]] as const) {
    const p = (o: number, y: number): Vec => vec(spot(h, k, o, y)), t = (o: number): number => top(h, k, o), under = (a: number, b: number): number => Math.min(tunnel, t(a), t(b)) - 0.03, high = (o: number): number => Math.max(tunnel, t(o) + OVER);
    for (let i = 0; i < n; i++) {
      const a = TUBE + ((h.back[k] - TUBE) * i) / n, b = TUBE + ((h.back[k] - TUBE) * (i + 1)) / n, c = -h.far[k] + ((TUBE + h.far[k]) * i) / n, d = -h.far[k] + ((TUBE + h.far[k]) * (i + 1)) / n;
      const out = i === n - 1 ? 0.06 : 0; // past the corner, whose tiles lie a little behind
      r.wall.quad(p(a, 0), p(b + out, 0), p(b + out, t(b) + OVER), p(a, t(a) + OVER), wall); r.wall.quad(p(c, under(c, d)), p(d, under(c, d)), p(d, high(d)), p(c, high(c)), wall);
    }
    joint(r, h, k, dir, tunnel, inner, t(-h.far[k]));
  }
  apart(r, halls, h, (k, o) => top(h, k, o), tunnel, wall);
  for (let k = k0; k < k1; k++) if (h.far[k] === TUBE && h.far[k + 1] === TUBE) r.wall.quad(vec(spot(h, k, -TUBE, -0.4)), vec(spot(h, k + 1, -TUBE, -0.4)), vec(spot(h, k + 1, -TUBE, top(h, k + 1, -TUBE))), vec(spot(h, k, -TUBE, top(h, k, -TUBE))), inner);
}
/** The wall behind a platform: `dress` as high as doorways go, `over` from there to the roof. */
export function behind(r: Rooms, u: Laid, i: number, dress: Dress, top: Top, over: RGB): void {
  const h = u.halls[i], [k0, k1] = platformed(h); for (const p of u.backs) if (p.of === i) dress(r, p, u.strips[0]);
  for (let k = k0; k < k1; k++) { const a = spot(h, k, h.back[k]), b = spot(h, k + 1, h.back[k + 1]); r.wall.quad(vec(a, 3.6), vec(b, 3.6), vec(b, top(h, k + 1, h.back[k + 1]) + OVER), vec(a, top(h, k, h.back[k]) + OVER), over); } // and past the roof, which may bend between two samples
}
/** Whether a place by the wall is clear of doorways in it, by so many metres. */
export const clear = (u: Laid, p: Point, by: number): boolean => u.strips.every((s) => s.legs.every((l) => [l.a, l.b].every((e) => Math.abs(e.y - p.y) > 1.4 || Math.hypot(e.x - p.x, e.z - p.z) > by)));
/** A round duct along the hall, `o` from the track, its middle `up` over the rails. */
export function duct(r: Rooms, h: Side, o: number, up: number, radius: number, col: RGB): void {
  const [k0, k1] = platformed(h), n = 8;
  for (let k = k0; k < k1; k += 4) { const j = Math.min(k1, k + 4), p = (i: number, a: number): Vec => vec(spot(h, i, o + Math.cos(a) * radius, up + Math.sin(a) * radius)); for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI; r.steel.quad(p(k, a), p(j, a), p(j, b), p(k, b), dim(col, 0.75 + 0.35 * ((1 - Math.sin((a + b) / 2)) / 2))); } }
}
/** A bar between two places, `thick` square; one that is not upright. */
export function bar(r: Rooms, a: Vec, b: Vec, thick: number, col: RGB): void {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = (-(b[2] - a[2]) / l) * thick * 0.5, sz = ((b[0] - a[0]) / l) * thick * 0.5, t = thick / 2, p = (v: Vec, s: number, u: number): Vec => [v[0] + sx * s, v[1] + t * u, v[2] + sz * s];
  for (const [s0, u0, s1, u1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) r.steel.quad(p(a, s0, u0), p(b, s0, u0), p(b, s1, u1), p(a, s1, u1), col);
}
/** Screens with adverts between the tracks, seen from both platforms. The place is on the rails' height. */
export function between(r: Rooms, p: Point, f: Way, no: number): void {
  for (const s of [-0.75, 0.75]) { const q = go(p, f, s); r.steel.box(q.x, p.y - 0.3, q.z, f.x, f.z, 0.08, 3.2, 0.08, BLACK); }
  r.steel.box(p.x, p.y + 1.25, p.z, f.x, f.z, 0.04, 1.7, 1.42, BLACK); r.faces.place({ kind: 'advert', no }, p.x, p.y + 2.1, p.z, -f.z, f.x, 1.1, 1.6, { kind: 'advert', no: no + 1 });
}

export interface Furnish { name: string; css: string; ink?: string; /** Colour of the benches. */ seat: RGB; rows: Extract<Face, { kind: 'screen' }>['rows']; /** The way out, on boards over the platform. */ exits: readonly string[]; track: { no: string; to: string }; /** How high the ceiling is over the platform, for the hangers. */ up: number; every?: number }
/** What is on a platform: the name, plans and adverts on the wall with benches and bins under them, screens, clocks and signs from the ceiling. */
export function furnish(r: Rooms, u: Laid, i: number, o: Furnish): void {
  const h = u.halls[i];
  for (const [j, s] of spots(h, o.every ?? 9).entries()) {
    if (!clear(u, s.p, 4)) continue;
    const m = j % 3, face: Face = m === 0 ? { kind: 'name', text: o.name, css: o.css, ink: o.ink } : m === 1 ? (j % 2 ? { kind: 'lines', here: o.name } : { kind: 'streets', here: o.name }) : { kind: 'advert', no: j + i * 2 };
    onWall(r, s.p, s.n, s.p.y + (m ? 1.5 : 2.15), face, m === 0 ? 2.7 : m === 1 ? (j % 2 ? 1.5 : 1.1) : 1.15, m === 0 ? 0.5 : m === 1 ? (j % 2 ? 1 : 1.1) : 1.65);
    if (m === 0) bench(r, go(s.p, s.n, 0.5), s.f, s.p.y, 2.4, o.seat, true); else if (m === 2) bin(r, go(s.p, s.n, 0.42, 1.4), s.p.y);
  }
  for (const [j, s] of spots(h, 22, 12).entries()) {
    // Clear of the trains, however narrow the platform is.
    const board = j % 2 === 0 ? 1.7 : Math.min(2.3, s.back - 2), p = go(s.p, s.n, s.back - Math.min(s.back - board / 2 - 0.05, Math.max(s.back * 0.58, 1.85 + board / 2))), y = s.p.y + 2.7, up = s.p.y + o.up;
    if (j % 2 === 0) hanging(r, p, s.f, y, up, { kind: 'screen', rows: o.rows }, board, 0.47);
    else hanging(r, p, s.f, y, up, { kind: 'exit', to: o.exits[(j >> 1) % o.exits.length], turn: 0 }, board, board / 5.75, { kind: 'track', no: o.track.no, to: o.track.to });
    if (j === 1 || j === 3) { const c = go(p, s.f, 7); r.steel.box(c.x, y + 0.3, c.z, s.f.x, s.f.z, 0.04, Math.max(0.05, up - y - 0.3), 0.04, BLACK); r.faces.place({ kind: 'clock' }, c.x, y, c.z, -s.f.x, -s.f.z, 0.6, 0.6, true); }
  }
}

/* --- Walls --- */

/** A place on a piece of wall: `t` along it, `up` over its foot, `out` from its face. */
const face = (p: Piece): ((t: number, up: number, out?: number) => Vec) => { const f = toward(p.a, p.b), k = p.side || 1, n = { x: -f.z * k, z: f.x * k }; return (t, up, out = 0) => [p.a.x + (p.b.x - p.a.x) * t + n.x * out, p.a.y + (p.b.y - p.a.y) * t + up, p.a.z + (p.b.z - p.a.z) * t + n.z * out]; };
/** Level bands of glass from the floor up: how far up each goes, and its colour; the last goes on to the ceiling. Upright joints every so many metres. */
export const banded = (bands: readonly (readonly [number, RGB])[], joint = 1.2): Dress => (r, p) => {
  const l = Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z); if (l < 0.02) return;
  const q = face(p), base = p.lintel ? 2.6 : 0; let low = 0;
  for (const [i, [to, col]] of bands.entries()) {
    const last = i === bands.length - 1, up = last ? 9 : to - base; if (up <= low + 0.01) continue;
    const a = Math.min(up, p.ha), b = Math.min(up, p.hb); r.wall.quad(q(0, Math.min(low, p.ha)), q(1, Math.min(low, p.hb)), q(1, b), q(0, a), col); low = up; if (low >= Math.max(p.ha, p.hb)) break;
  }
  if (!p.lintel) for (let k = Math.ceil(p.s[0] / joint); k * joint < p.s[1]; k++) { const t = (k * joint - p.s[0]) / (p.s[1] - p.s[0]), d = 0.012 / l; r.wall.quad(q(t - d, 0, 0.01), q(t + d, 0, 0.01), q(t + d, p.ha, 0.01), q(t - d, p.ha, 0.01), dim(bands[0][1], 0.6)); }
};
/** Upright panels `each` metres wide, their colour from the number of the panel along the wall. */
export const panels = (colour: (n: number) => RGB, each = 0.9, foot: RGB = BLACK): Dress => (r, p) => {
  const q = face(p), len = p.s[1] - p.s[0]; if (len < 0.02) return;
  const low = p.lintel ? 0 : 0.14, gap = 0.015 / len;
  if (low) r.wall.quad(q(0, 0), q(1, 0), q(1, low), q(0, low), foot);
  r.wall.quad(q(0, low), q(1, low), q(1, p.hb), q(0, p.ha), dim(foot, 0.8));
  for (let k = Math.floor(p.s[0] / each); k * each < p.s[1]; k++) {
    const t0 = Math.max(0, (k * each - p.s[0]) / len + gap), t1 = Math.min(1, ((k + 1) * each - p.s[0]) / len - gap); if (t1 - t0 < 0.01 / len) continue;
    const h = (t: number): number => p.ha + (p.hb - p.ha) * t; r.wall.quad(q(t0, low + 0.01, 0.02), q(t1, low + 0.01, 0.02), q(t1, h(t1) - 0.02, 0.02), q(t0, h(t0) - 0.02, 0.02), colour(k));
  }
};
/** Another dress for the walls across the ends of a strip. */
export const ended = (sides: Dress, ends: Dress): Dress => (r, p, s) => (p.side === 0 ? ends : sides)(r, p, s);

/** A lit row of glass doors across the shut end of a strip, as they stand at the way into a house that is not in the game; a sign over them. */
export function doors(r: Rooms, s: Strip, sign: Face, end = true): void {
  const n = end ? s.legs.length - 1 : 0, t = end ? 1 : 0, l = s.legs[n], f = end ? toward(l.b, l.a) : toward(l.a, l.b), h = Math.min(2.35, s.high - 0.3), y = (end ? l.b : l.a).y, m = Math.max(2, Math.round(s.wide / 1.1));
  const p = (o: number, by: number): Spot => go(across(s, n, t, o), f, by), w = s.wide / 2 - 0.25;
  r.lamp.quad(at(p(w, 0.04), y), at(p(-w, 0.04), y), at(p(-w, 0.04), y + h), at(p(w, 0.04), y + h), rgb('#c9c3b2')); panel(r.glass, p(w, 0.1), p(-w, 0.1), y, y + h, GLASS);
  for (let i = 0; i <= m; i++) { const q = p(w - (2 * w * i) / m, 0.1); r.steel.box(q.x, y, q.z, f.x, f.z, 0.07, h, 0.08, STEEL); if (i < m) { const g = p(w - (2 * w * (i + (i % 2 ? 0.12 : 0.88))) / m, 0.18); r.steel.box(g.x, y + 0.85, g.z, f.x, f.z, 0.03, 0.5, 0.04, BRUSHED); } }
  { const q = p(0, 0.1); r.steel.box(q.x, y + h, q.z, f.x, f.z, 2 * w + 0.1, 0.1, 0.1, STEEL); } { const q = p(0, 0.18); r.faces.place(sign, q.x, y + h + 0.32, q.z, f.x, f.z, Math.min(2.6, 2 * w), 0.36); }
  glow(p(0, 1.4), y + 2, 0.9, 1.1);
}
/** A shop let into the side of a strip: a lit window with a door, a dark band with its name over it. `o` is 1 on the left, -1 on the right; from and to are parts of a leg. */
export function shop(r: Rooms, s: Strip, leg: number, from: number, to: number, o: 1 | -1, name: string, css: string, goods: readonly RGB[]): void {
  const a = across(s, leg, from, o * (s.wide / 2 - 0.03)), b = across(s, leg, to, o * (s.wide / 2 - 0.03)), f = toward(a, b), n = { x: -f.z * o, z: f.x * o }, y = a.y, p = (d: number, by: number): Spot => { const q = go(a, f, d); return { x: q.x + n.x * by, z: q.z + n.z * by }; };
  r.lit.quad(at(p(0, 0), y + 0.05), at(p(f.l, 0), y + 0.05), at(p(f.l, 0), y + 2.15), at(p(0, 0), y + 2.15), rgb('#8e846c')); r.lit.box(p(f.l / 2, 0.03).x, y + 2.15, p(f.l / 2, 0.03).z, f.x, f.z, 0.12, 0.55, f.l + 0.1, rgb(css));
  for (const up of [0.41, 1.01, 1.56]) { const q = p((f.l - 1.1) / 2, 0.03); r.steel.box(q.x, y + up, q.z, f.x, f.z, 0.06, 0.04, f.l - 1.2, BRUSHED); }
  // Shelves with goods on them, behind the glass.
  for (let i = 0, m = Math.floor((f.l - 1.3) / 0.5); i < m; i++) for (const up of [0.45, 1.05, 1.6]) { const q = p(0.3 + i * 0.5, 0.03); r.steel.box(q.x, y + up, q.z, f.x, f.z, 0.04, 0.22 + ((i * 7 + up * 10) % 3) * 0.08, 0.36, goods[(i + Math.round(up * 3)) % goods.length]); }
  panel(r.glass, p(0, 0.09), p(f.l, 0.09), y, y + 2.15, GLASS); for (const d of [0, f.l - 1.1, f.l]) { const q = p(d, 0.09); r.steel.box(q.x, y, q.z, f.x, f.z, 0.06, 2.15, 0.06, BRUSHED); }
  const q = p(f.l / 2, 0.1); r.faces.place({ kind: 'name', text: name, css }, q.x, y + 2.42, q.z, n.x, n.z, Math.min(2.4, f.l - 0.3), 0.4);
}
/** A round column that widens like a mushroom under the ceiling. */
export function mushroom(r: Rooms, p: Spot, y0: number, y1: number, col: RGB, radius = 0.27, cap = 0.95, tall = 0.8): void {
  column(r.wall, p, y0, y1 - tall, radius, col, 12); const n = 12, q = (i: number, k: number): Spot => ({ x: p.x + Math.cos((i / n) * 2 * Math.PI) * k, z: p.z + Math.sin((i / n) * 2 * Math.PI) * k });
  for (let i = 0; i < n; i++) for (const [a, b, u, v] of [[0, 0.55, radius, radius + (cap - radius) * 0.35], [0.55, 1, radius + (cap - radius) * 0.35, cap]] as const) r.lit.quad(at(q(i, u), y1 - tall + a * tall), at(q(i + 1, u), y1 - tall + a * tall), at(q(i + 1, v), y1 - tall + b * tall), at(q(i, v), y1 - tall + b * tall), dim(col, i % 2 ? 0.72 : 0.66));
}

/* --- In the street --- */

/** The sides of the opening in the street, `by` metres outside it: places from where it begins to the end, with the height of the street. */
function rim(s: Strip, by: number, o: 1 | -1): Point[] {
  const d0 = opens(s), { leg, t } = along(s, d0), out: Point[] = [{ ...across(s, leg, t, o * (s.wide / 2 + by)), y: lip(s, d0) }]; let d = d0 + s.legs[leg].l * (1 - t);
  for (let i = leg; i < s.legs.length; i++) { if (i > leg) d += s.legs[i].l; if (i === leg && t > 0.98) continue; out.push({ ...across(s, i, 1, o * (s.wide / 2 + by)), y: lip(s, d) }); } return out;
}
export interface Lodge { /** Frames and roof, and the underside of the roof. */ frame: RGB; under: RGB; /** Height of the roof over the street, and of the band round it. */ high?: number; rim?: number; /** Solid walls instead of glass. */ wall?: RGB; /** How far the roof reaches out in front. */ out?: number; css: string }
/** A small house over a way down whose mouth is `housed`: glass in steel frames on three sides under a flat roof, open towards the street, with the name over the way in. */
export function lodge(r: Rooms, s: Strip, o: Lodge): void {
  const by = 0.14, high = o.high ?? 2.75, tall = o.rim ?? 0.42, l = rim(s, by, 1), q = rim(s, by, -1), n = l.length - 1, f = toward(across(s, s.legs.length - 1, 0, 0), across(s, s.legs.length - 1, 1, 0)), base = Math.max(s.mouth!.lip, s.mouth!.street), top = base + high;
  const side = (a: Point, b: Point): void => {
    const g = toward(a, b), m = Math.max(1, Math.round(g.l / 1.7));
    r.stone.box((a.x + b.x) / 2, Math.min(a.y, b.y) - 0.5, (a.z + b.z) / 2, g.x, g.z, 0.24, 0.72, g.l + 0.2, o.wall ?? GRANITE);
    if (o.wall) { panel(r.stone, a, b, a.y, top, o.wall); panel(r.stone, go(a, g, 0, 0.12), go(b, g, 0, 0.12), a.y, top, o.wall); panel(r.stone, go(a, g, 0, -0.12), go(b, g, 0, -0.12), a.y, top, o.wall); return; }
    panel(r.glass, a, b, Math.min(a.y, b.y) + 0.2, top, GLASS); for (let i = 0; i <= m; i++) { const p = mix(a, b, i / m); r.metal.box(p.x, Math.min(a.y, b.y), p.z, g.x, g.z, 0.09, top - Math.min(a.y, b.y), 0.07, o.frame); }
  };
  for (const line of [l, q]) for (let i = 1; i <= n; i++) side(line[i - 1], line[i]); side(l[0], q[0]);
  // The face over the way in, below the street.
  const d0 = opens(s), { leg, t } = along(s, d0), a = across(s, leg, t, s.wide / 2), b = across(s, leg, t, -s.wide / 2); r.wall.quad(vec(a, s.high), vec(b, s.high), [b.x, lip(s, d0) + 0.2, b.z], [a.x, lip(s, d0) + 0.2, a.z], GRANITE);
  const L = rim(s, 0.45, 1), R = rim(s, 0.45, -1), out = o.out ?? 0.8; Object.assign(L[n], { ...go(L[n], f, out), y: L[n].y }); Object.assign(R[n], { ...go(R[n], f, out), y: R[n].y }); { const g = toward(L[0], L[1]); Object.assign(L[0], go(L[0], g, -0.35)); Object.assign(R[0], go(R[0], g, -0.35)); }
  for (let i = 1; i <= n; i++) {
    r.metal.quad(at(L[i - 1], top), at(R[i - 1], top), at(R[i], top), at(L[i], top), o.under); r.metal.quad(at(L[i], top + tall), at(R[i], top + tall), at(R[i - 1], top + tall), at(L[i - 1], top + tall), o.frame);
    for (const e of [L, R]) panel(r.metal, e[i - 1], e[i], top, top + tall, o.frame);
  }
  panel(r.metal, L[0], R[0], top, top + tall, o.frame); panel(r.metal, L[n], R[n], top, top + tall, o.frame);
  sign(r, mix(L[n], R[n], 0.5), f, top + tall / 2, s.mouth!.name, o.css, Math.min(s.wide, 3), tall * 0.8);
  roundel(r, go(l[n], f, 0.7, 0), l[n].y - 0.1, f);
}
/** The name of the way down on a board, with the round T beside it. p is on the face, n the way it faces. */
export function sign(r: Rooms, p: Spot, n: Way, y: number, name: string, css: string, wide: number, high: number): void {
  const f = { x: n.z, z: -n.x }, q = go(p, n, 0.04), a = go(q, f, -(wide - high) / 2), b = go(q, f, high * 0.6); r.faces.place({ kind: 'tee' }, a.x, y, a.z, n.x, n.z, high, high); r.faces.place({ kind: 'name', text: name, css }, b.x, y, b.z, n.x, n.z, Math.min(wide - high * 1.4, high * 5.25), high);
}
/** A flat roof on posts over the inner part of an open way down, as long as `cover` metres, and past where it begins by `over`. */
export function canopy(r: Rooms, s: Strip, cover: number, high: number, thick: number, col: RGB, post: RGB, name: string, css: string, over = 0.8): void {
  const d0 = opens(s), { leg } = along(s, d0), from = d0 - s.legs.slice(0, leg).reduce((n, l) => n + l.l, 0), l = s.legs[leg], f = toward(l.a, l.b), h = s.wide / 2 + 0.55, base = Math.max(s.mouth!.lip, s.mouth!.street), y = base + high, m = go(l.a, f, from + (cover - over) / 2);
  r.stone.box(m.x, y, m.z, f.x, f.z, 2 * h, thick, cover + over, col);
  for (const o of [1, -1]) for (const d of [0.1, cover - 0.35]) { const p = go(l.a, f, from + d, o * (s.wide / 2 + 0.15)); r.stone.box(p.x, base - 0.4, p.z, f.x, f.z, 0.16, y - base + 0.4, 0.16, post); }
  sign(r, go(m, f, (cover + over) / 2), f, y + thick / 2, name, css, Math.min(3, s.wide), Math.min(0.42, thick * 0.85)); glow(m, y - 0.3, 0.8, 1);
}
/** Out of the doorway of a house: where its sill is, which way out is, and across. */
export function sill(s: Strip): { p: Point; f: Way; half: number } { const l = s.legs[s.legs.length - 1]; return { p: l.a, f: toward(l.a, l.b), half: s.wide / 2 }; }
/** The front of a doorway in a house: a frame round it and a band over it with the name. `up` is how high the opening is. */
export function doorway(r: Rooms, s: Strip, frame: RGB, bandCol: RGB, css: string, tall = 0.62): void {
  const { p, f, half } = sill(s), up = s.high; for (const o of [1, -1]) { const q = go(p, f, 0.1, o * (half + 0.12)); r.stone.box(q.x, p.y - 0.3, q.z, f.x, f.z, 0.26, up + 0.32, 0.34, frame); }
  const q = go(p, f, 0.14); r.stone.box(q.x, p.y + up, q.z, f.x, f.z, 2 * half + 0.5, tall, 0.4, bandCol); sign(r, go(q, f, 0.21), f, p.y + up + tall / 2, s.mouth!.name, css, Math.min(3, 2 * half), Math.min(0.44, tall * 0.75)); glow(go(p, f, -0.8), p.y + up - 0.4, 0.8, 1);
}
/** An arched roof of glass on steel, out from the front of a house: `deep` metres out, its foot `up` over the street and `rise` higher in the middle. */
export function barrel(r: Rooms, p: Spot, f: Way, half: number, y: number, deep: number, rise: number, frame: RGB): void {
  const n = 8, q = (i: number, d: number, k = 1): Vec => { const a = (i / n) * Math.PI, o = go(p, f, d, -Math.cos(a) * half * k); return [o.x, y + Math.sin(a) * rise * k, o.z]; };
  for (let i = 0; i < n; i++) { r.glass.quad(q(i, 0.05), q(i, deep), q(i + 1, deep), q(i + 1, 0.05), GLASS); for (const d of [0.1, deep / 2, deep]) for (const e of [0, 0.1]) r.metal.quad(q(i, d + e - 0.05), q(i + 1, d + e - 0.05), q(i + 1, d + e - 0.05, 0.93), q(i, d + e - 0.05, 0.93), frame); triangle(r.glass, q(i, 0.12), q(i + 1, 0.12), at(go(p, f, 0.12), y), GLASS); }
  for (const i of [0, n]) { const a = q(i, 0.05), b = q(i, deep), g = { x: a[0], z: a[2] }, e = { x: b[0], z: b[2] }, m = mix(g, e, 0.5); r.metal.box(m.x, y - 0.12, m.z, f.x, f.z, 0.1, 0.14, deep, frame); r.metal.post(e.x - f.x * 0.1, y - 2.7, e.z - f.z * 0.1, 0.05, 2.6, frame, 6); }
  band(r.metal, go(p, f, deep, -half), go(p, f, deep, half), y - 0.02, y - 0.02, 0.1, frame);
}
