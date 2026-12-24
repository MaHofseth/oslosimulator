/** Halls over the platforms, for the stations that draw their own (shells.ts): a vault from wall to wall, with ribs, drawn half by half from `sides()`. */
import type { RGB, Vec } from '../../mesh';
import { across, inQuad, type Strip } from './laid';
import { sheet, tubes, BLACK, band, downlight, type Rooms } from './parts';
import { off, TUBE, type Point, type Side } from './shells';

/** Heights over the rails: where the vault begins at the walls, its top in the middle, and the roof of the tunnel at both ends. */
export interface Roof { spring: number; crown: number; tunnel: number }
/** How high the roof is over the rails `o` metres from the track towards the wall (negative towards the middle), at sample k: part of a circle that is level in the middle. */
export function arch(h: Side, k: number, o: number, r: Roof): number {
  const w = h.back[k] + h.far[k], up = r.crown - r.spring, R = (w * w + up * up) / (2 * up), u = Math.max(0, Math.min(w, o + h.far[k])); return r.crown - (R - Math.sqrt(R * R - u * u));
}
/** The roof over a place, if there is a hall there: its height on the map. */
export function roofAt(halls: readonly Side[], x: number, z: number, r: Roof): number | undefined {
  for (const h of halls) for (let k = 1; k < h.track.length; k++) {
    if (!h.on[k - 1] || !h.on[k]) continue;
    const a = h.track[k - 1], b = h.track[k], ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz || 1, t = ((x - a.x) * ux + (z - a.z) * uz) / l2; if (t < 0 || t > 1) continue;
    const o = (((z - a.z) * ux - (x - a.x) * uz) / Math.sqrt(l2)) * h.side; if (o >= -h.far[k] - 0.02 && o <= h.back[k]) return a.y + (b.y - a.y) * t + arch(h, k, o, r);
  }
  return undefined;
}

/** The stretch of a hall with platform, as samples. */
export function platformed(h: Side): [number, number] { const a = h.on.indexOf(true); return [a, h.on.lastIndexOf(true)]; }
/** Where a strip that crosses over the tracks cuts a line along the hall, `o` metres from the track: from and to, in samples. `by` is how much wider than the strip. */
function gap(h: Side, at: (k: number, i: number) => Point, i: number, s: Strip, legs: readonly number[], by: number): [number, number] | undefined {
  let lo = Infinity, hi = -Infinity; const [k0, k1] = platformed(h);
  for (const leg of legs) { const n = s.wide / 2 + by, q = [across(s, leg, 0, n), across(s, leg, 0, -n), across(s, leg, 1, -n), across(s, leg, 1, n)]; for (let k = k0; k < k1; k++) { const t = inQuad(at(k, i), at(k + 1, i), q); if (t) { lo = Math.min(lo, k + t[0]); hi = Math.max(hi, k + t[1]); } } }
  return hi > lo ? [lo, hi] : undefined;
}

/** Where the ribs of half a hall stand, in samples; `like` is the other half, whose ribs are met in the middle. */
export function ribs(h: Side, every: number, like?: Side): number[] {
  const [k0, k1] = platformed(h), step = h.s[1] - h.s[0], out: number[] = [];
  if (!like || like === h) { for (let q = k0 + every / step / 2; q < k1; q += every / step) out.push(q); return out; }
  for (const q of ribs(like, every)) {
    const j = Math.floor(q), c = off(like, j, -like.far[j], q - j); let best = -1, least = 1;
    for (let k = k0; k < k1; k++) { const a = off(h, k, -h.far[k]), b = off(h, k + 1, -h.far[k + 1]), ux = b.x - a.x, uz = b.z - a.z, t = Math.max(0, Math.min(1, ((c.x - a.x) * ux + (c.z - a.z) * uz) / (ux * ux + uz * uz))), d = Math.hypot(a.x + ux * t - c.x, a.z + uz * t - c.z); if (d < least) { least = d; best = k + t; } }
    if (best >= 0) out.push(best);
  }
  return out;
}

/** A beam along the middle of a hall from sample k to the next, its underside at these heights over the rails. */
function ridge(r: Rooms, h: Side, k: number, ya: number, yb: number, col: RGB): void {
  const p = (j: number, y: number, o: number, up: number): Vec => { const q = off(h, j, -h.far[j] + o); return [q.x, q.y + y + up, q.z]; }, w = 0.16, d = 0.12;
  r.lit.quad(p(k, ya, -w, -d), p(k + 1, yb, -w, -d), p(k + 1, yb, w, -d), p(k, ya, w, -d), col);
  for (const o of [-w, w]) r.lit.quad(p(k, ya, o, -d), p(k + 1, yb, o, -d), p(k + 1, yb, o, 0.4), p(k, ya, o, 0.4), col);
}

export interface VaultLook { deck: RGB; ribs?: { every: number; deep: number; col: RGB; holes?: boolean; /** The half whose ribs these go on from, so that they meet in the middle. */ from?: Side }; purlins?: RGB; /** Pieces the half arch is made of. */ n?: number; /** A strip that crosses over the tracks, and which of its legs: no vault there. */ over?: { strip: Strip; legs: readonly number[]; by: number; /** The underside of its slab on the map: where the vault ends lower than that, a wall goes up to it. */ slab?: number } }
/** One half of a vault. `part` is the stretch of it that has one, in samples, if not all of the platform. */
export function vault(r: Rooms, h: Side, roof: Roof, look: VaultLook, part = platformed(h)): void {
  const n = look.n ?? 8, [k0, k1] = part;
  // Finer towards the wall, where it bends most to the eye.
  const o = (k: number, i: number): number => -h.far[k] + (h.back[k] + h.far[k]) * (1 - (1 - i / n) ** 1.15), at = (k: number, i: number): Point => { const v = o(k, i), p = off(h, k, v); return { ...p, y: p.y + arch(h, k, v, roof) }; };
  const on = (q: number, i: number, down = 0): Vec => { const k = Math.min(k1 - 1, Math.floor(q)), t = q - k, a = at(k, i), b = at(k + 1, i); return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - down, a.z + (b.z - a.z) * t]; };
  const gaps = Array.from({ length: n + 1 }, (_, i) => look.over && gap(h, at, i, look.over.strip, look.over.legs, look.over.by)), step = h.s[1] - h.s[0], w = h.back[k0 + 1] + h.far[k0 + 1], girth = (i: number): number => (w * i) / n;
  const spans = (i: number): [number, number][] => { const g = gaps[i]; return g ? [[k0, g[0]], [g[1], k1]] : [[k0, k1]]; };
  for (let i = 0; i < n; i++) {
    const a = spans(i), b = spans(i + 1), both = a.length === b.length ? a.length : 0;
    for (let j = 0; j < Math.max(1, both); j++) {
      const [a0, a1] = both ? a[j] : [k0, k1], [b0, b1] = both ? b[j] : [k0, k1];
      for (let k = k0; k < k1; k++) {
        const c = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v)), p0 = c(k, a0, a1), p1 = c(k + 1, a0, a1), q0 = c(k, b0, b1), q1 = c(k + 1, b0, b1);
        if (p1 - p0 < 1e-4 && q1 - q0 < 1e-4) continue;
        sheet(r, 'deck', on(p0, i), on(p1, i), on(q1, i + 1), on(q0, i + 1), look.deck, [p0 * step, girth(i), p1 * step, girth(i + 1)]);
      }
    }
  }
  if (look.over?.slab !== undefined) for (let i = 0; i < n; i++) for (const e of [0, 1]) {
    const g = gaps[i], q = gaps[i + 1]; if (!g || !q || g[e] <= k0 || g[e] >= k1 || q[e] <= k0 || q[e] >= k1) continue;
    const a = on(g[e], i), b = on(q[e], i + 1), top = look.over.slab; if (Math.min(a[1], b[1]) < top) r.wall.quad(a, b, [b[0], Math.max(b[1], top), b[2]], [a[0], Math.max(a[1], top), a[2]], look.deck);
  }
  // The two halves follow a track each, whose heights differ a little: a beam along the middle covers the step.
  for (let k = k0; k < k1; k++) if (!gaps[0] || k + 1 <= gaps[0][0] || k >= gaps[0][1]) ridge(r, h, k, arch(h, k, -h.far[k], roof), arch(h, k + 1, -h.far[k + 1], roof), look.ribs?.col ?? BLACK);
  const free = (q: number, i: number): boolean => { const g = gaps[i]; return !g || q < g[0] - 0.05 || q > g[1] + 0.05; };
  if (look.purlins) for (let i = 1; i < n; i += 2) for (let k = k0; k < k1; k++) if (free(k, i) && free(k + 1, i)) { const a = on(k, i, 0.02), b = on(k + 1, i, 0.02); band(r.steel, { x: a[0], z: a[2] }, { x: b[0], z: b[2] }, a[1] - 0.06, b[1] - 0.06, 0.09, look.purlins); }
  const rib = look.ribs; if (!rib) return;
  for (const q of ribs(h, rib.every, rib.from)) {
    if (q < k0 || q > k1 || !free(q, 0) || !free(q, n)) continue;
    const [dx, dz] = h.dirs[Math.min(k1, Math.round(q))], half = 0.09;
    for (let i = 0; i < n; i++) {
      const a = on(q, i, 0), b = on(q, i + 1, 0), a1: Vec = [a[0], a[1] - rib.deep, a[2]], b1: Vec = [b[0], b[1] - rib.deep, b[2]];
      if (rib.holes) sheet(r, 'web', a1, b1, b, a, rib.col, [girth(i), 0, girth(i + 1), 1]); else r.steel.quad(a1, b1, b, a, rib.col);
      r.steel.quad([a1[0] - dx * half, a1[1], a1[2] - dz * half], [a1[0] + dx * half, a1[1], a1[2] + dz * half], [b1[0] + dx * half, b1[1], b1[2] + dz * half], [b1[0] - dx * half, b1[1], b1[2] - dz * half], rib.col);
    }
  }
}

/** How far the walls across the ends go up past the roof, which bends where they are straight. */
export const OVER = 0.3;
/** The underside of the roof of an ordinary tube over its rails, which rises to the hall's own height by it (tracks.ts), and a little more. */
const lid = (h: Side): number => Math.max(6.3, h.shell.ceiling) + 0.15;
/**
 * The plain tunnel on from sample k at the end of a platform to where tracks.ts takes over, `up` high. Where another track runs too close for a
 * wall there is none, as in tracks.ts, and at the joint the end of the higher tube there is closed over this one. `mid` is how low the hall's roof is in the middle.
 */
export function joint(r: Rooms, h: Side, k: number, dir: 1 | -1, up: number, inner: RGB, mid = up): void {
  const CEILING = lid(h), rim = Math.min(up, mid);
  const last = dir < 0 ? 0 : h.track.length - 1, open = (i: number): boolean => (h.next[i] ?? 9) < 4.6, side = (i: number): number => (open(i) ? h.next[i]! / 2 : TUBE);
  const q = (i: number, o: number, y: number): Vec => { const v = off(h, i, o); return [v.x, v.y + y, v.z]; };
  for (let j = k; j !== last; j += dir) {
    const e = j + dir, a = side(j), b = side(e), c = -h.far[j], d = -h.far[e], foot = open(j) || open(e) ? up : -0.4, head = foot < 0 ? up : CEILING;
    r.wall.quad(q(j, a, foot), q(e, b, foot), q(e, b, head), q(j, a, head), inner); r.wall.quad(q(j, a, up), q(e, b, up), q(e, d, up), q(j, c, up), inner);
    if (h.far[j] === TUBE || h.far[e] === TUBE) r.wall.quad(q(j, c, -0.4), q(e, d, -0.4), q(e, d, up), q(j, c, up), inner);
    else r.wall.quad(q(j, c, rim), q(e, d, rim), q(e, d, CEILING), q(j, c, CEILING), inner); // the other half may still be in its higher tube here, or under the hall's roof
  }
  const u = -h.far[last] - (h.far[last] === TUBE ? 0.4 : 0.3), v = side(last) + 0.4;
  r.wall.quad(q(last, u, up), q(last, v, up), q(last, v, CEILING), q(last, u, CEILING), inner);
}
/** Where the platform of the other half ends before this one's: what is left open between the two in the middle, from the tunnel's roof to the hall's. */
export function apart(r: Rooms, halls: readonly Side[], h: Side, top: (k: number, o: number) => number, tunnel: number, wall: RGB): void {
  const [k0, k1] = platformed(h), q = (k: number, y: number): Vec => { const p = off(h, k, -h.far[k]); return [p.x, p.y + y, p.z]; };
  // Whether the other half has its roof as well by the middle at sample k.
  const met = (k: number): boolean => { const m = off(h, k, -h.far[k]); return halls.some((o) => o !== h && o.track.some((_, j) => { if (!o.on[j] || !o.on[Math.min(o.on.length - 1, j + 1)] || !o.on[Math.max(0, j - 1)]) return false; const p = off(o, j, -o.far[j]); return Math.hypot(p.x - m.x, p.z - m.z) < 1.2; })); };
  for (let k = k0; k < k1; k++) if (h.far[k] !== TUBE && !(met(k) && met(k + 1))) r.wall.quad(q(k, tunnel - 0.4), q(k + 1, tunnel - 0.4), q(k + 1, top(k + 1, -h.far[k + 1])), q(k, top(k, -h.far[k])), wall);
}
/** Both ends of half a hall: the wall across, from the platform's back to the tunnel, what is over the tunnel's mouth, and the bit of plain tunnel on to where tracks.ts takes over. */
export function ends(r: Rooms, halls: readonly Side[], h: Side, roof: Roof, wall: RGB, inner: RGB, height: (k: number, o: number) => number = (k, o) => arch(h, k, o, roof)): void {
  const [k0, k1] = platformed(h), n = 8;
  for (const [k, dir] of [[k0, -1], [k1, 1]] as const) {
    const at = (o: number, y: number): Vec => { const p = off(h, k, o); return [p.x, p.y + y, p.z]; };
    for (let i = 0; i < n; i++) {
      const a = TUBE + ((h.back[k] - TUBE) * i) / n, b = TUBE + ((h.back[k] - TUBE) * (i + 1)) / n, c = -h.far[k] + ((TUBE + h.far[k]) * i) / n, d = -h.far[k] + ((TUBE + h.far[k]) * (i + 1)) / n;
      const low = Math.min(roof.tunnel, height(k, c), height(k, d)) - 0.03, high = (o: number): number => Math.max(roof.tunnel, height(k, o) + OVER);
      const out = i === n - 1 ? 0.06 : 0; // past the corner, whose tiles lie a little behind
      r.wall.quad(at(a, 0), at(b + out, 0), at(b + out, height(k, b) + OVER), at(a, height(k, a) + OVER), wall);
      r.wall.quad(at(c, low), at(d, low), at(d, high(d)), at(c, high(c)), wall);
    }
    joint(r, h, k, dir, roof.tunnel, inner, height(k, -h.far[k]));
  }
  apart(r, halls, h, height, roof.tunnel, wall);
}
/** The strip of floor from under the platform's back to the wall, so that there is no ditch behind it. */
export function apron(r: Rooms, h: Side, col: RGB): void {
  const [k0, k1] = platformed(h);
  for (let k = k0; k < k1; k++) {
    const p = (j: number, o: number, y = 0.97): Vec => { const q = off(h, j, o); return [q.x, q.y + y, q.z]; }, a = h.back[k], b = h.back[k + 1];
    r.wall.quad(p(k, a - 1.6), p(k + 1, b - 1.6), p(k + 1, b + 0.03), p(k, a + 0.03), col);
    // Up a little behind the foot of the wall, which stands on the platform 3 cm higher: one would see the sky under it.
    r.wall.quad(p(k, a + 0.03), p(k + 1, b + 0.03), p(k + 1, b + 0.03, 1.06), p(k, a + 0.03, 1.06), col);
  }
}
/** Lamps in a line along a platform, `o` metres from the track and at a height over the rails. `free` leaves some places out. */
export function lights(r: Rooms, h: Side, o: number, up: number, free: (p: Point) => boolean = () => true, long = 1.5): void {
  const [k0, k1] = platformed(h);
  for (let k = k0; k < k1; k += 3) { const j = Math.min(k1, k + 3), a = off(h, k, o), b = off(h, j, o); if (free(a) && free(b)) { tubes(r, a, b, a.y + up, b.y + up, { long }); band(r.steel, a, b, a.y + up + 0.12, b.y + up + 0.12, 0.3, BLACK); } }
}
/** Places along the platform, `every` metres from each other, a little in from the ends: the sample they are nearest, and the wall behind. */
export function spots(h: Side, every: number, from = every / 2): { k: number; p: Point; n: { x: number; z: number }; f: { x: number; z: number }; back: number }[] {
  const [k0, k1] = platformed(h), step = h.s[1] - h.s[0], out: ReturnType<typeof spots> = [];
  for (let q = k0 + from / step; q <= k1 - 0.5; q += every / step) { const k = Math.min(k1 - 1, Math.floor(q)), t = q - k, [x, z] = h.dirs[k], back = h.back[k] + (h.back[k + 1] - h.back[k]) * t, p = off(h, k, back, t); out.push({ k, p: { ...p, y: p.y + 1 }, n: { x: z * h.side, z: -x * h.side }, f: { x, z }, back }); }
  return out;
}
/** A flat ceiling over half a hall from sample k0 to k1, `up` over the rails, with beams across it and round lamps between them; `last` closes the step up or down to a vault at that sample. */
export function level(r: Rooms, h: Side, [k0, k1]: readonly [number, number], up: number, col: RGB, beam: RGB, last?: { at: number; roof: Roof }): void {
  const at = (k: number, o: number, y: number): Vec => { const p = off(h, k, o); return [p.x, p.y + y, p.z]; };
  for (let k = k0; k < k1; k++) {
    r.lit.quad(at(k, -h.far[k], up), at(k + 1, -h.far[k + 1], up), at(k + 1, h.back[k + 1], up), at(k, h.back[k], up), col);
    ridge(r, h, k, up, up, beam);
    if (k + 1 < k1 && (k - k0) % 2 === 0) for (const o of [0.35, 0.62, 0.86]) { const p = off(h, k + 1, h.back[k + 1] * o); downlight(r, p, p.y + up, 0.17); }
    if ((k - k0) % 2) continue;
    const [dx, dz] = h.dirs[k], a = at(k, -h.far[k], up - 0.28), b = at(k, h.back[k], up - 0.28), s = 0.14;
    r.lit.quad([a[0] - dx * s, a[1], a[2] - dz * s], [a[0] + dx * s, a[1], a[2] + dz * s], [b[0] + dx * s, b[1], b[2] + dz * s], [b[0] - dx * s, b[1], b[2] - dz * s], beam);
    for (const e of [-s, s]) r.lit.quad([a[0] + dx * e, a[1], a[2] + dz * e], [b[0] + dx * e, b[1], b[2] + dz * e], [b[0] + dx * e, b[1] + 0.3, b[2] + dz * e], [a[0] + dx * e, a[1] + 0.3, a[2] + dz * e], beam);
  }
  if (last) for (let i = 0, n = 10, k = last.at; i < n; i++) { const o = (j: number): number => -h.far[k] + ((h.back[k] + h.far[k]) * j) / n, a = o(i), b = o(i + 1); r.wall.quad(at(k, a, up), at(k, b, up), at(k, b, arch(h, k, b, last.roof)), at(k, a, arch(h, k, a, last.roof)), beam); }
}
