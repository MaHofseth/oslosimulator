import * as THREE from 'three';
import type { ChunkData } from '../../map';
import { rgb, type Mesher, type RGB, type Vec } from '../mesh';
import { shrink, type Spot } from './skeleton';
import { across, depth, fill, following, linesOf, spread, type Along, type Ring, type Shell } from './shell';
import { luck, oldTown, planOf, plain, wingEnds, type Plan } from './roofplan';
import { COVER, type Cover } from './roofing';
import type { Neighbours } from './neighbours';
import { cornice } from './shape';

type House = ChunkData['buildings'][number];
const PLAIN = 3, HOME = 0, GLASS = 1;
/** The roof lies so much over the top of the wall, and its rim is so thick. */
const SKIN = 0.06, RIM = 0.2;
/** Walls with their window pictures and colour, as buildings.ts paints them, for gables: boards go on up, others are plain. */
export interface Walls { color: RGB; layer: number }
/** What a house got, for tests and counts. */
export interface Made { form: Plan['form'] | 'thin'; plan: Plan; shell?: Shell; /** Highest the roof itself comes over the eaves. */ rise: number }

/** Metres over the eaves so far in under a roof. */
export function lift(p: Plan, t: number): number { const s = Math.min(t, p.cap); return p.knee === undefined || s <= p.knee ? s * p.pitch : p.knee * p.pitch + (s - p.knee) * p.upper; }

const rings = (b: House, tolerance?: number): Ring[] => [b.p, ...b.o].flatMap((flat, i) => {
  const r: Ring = []; for (let k = 0; k < flat.length; k += 2) r.push([flat[k], flat[k + 1]]);
  const p = plain(r, tolerance), up = p.reduce((a, q, k) => { const e = p[(k + 1) % p.length]; return a + q[0] * e[1] - e[0] * q[1]; }, 0) > 0; return p.length < 3 ? [] : [up === !i ? p : p.reverse()];
});

/** The roof a house is to have. Its walls end `lower` metres under the height the map gives. */
export class Roof {
  private readonly rings: Ring[];
  readonly plan: Plan;
  /** Small recesses that the roof goes straight over. */
  private readonly nooks: Ring[] = [];
  constructor(private readonly b: House, next: Neighbours) {
    const all = rings(b), over = nookless(all[0], this.nooks, b.h > 8 && oldTown(b.p[0], b.p[1]) ? 0.62 : 0.33); // less where the eaves stand out by themselves
    this.plan = planOf(b, this.nooks.length ? [over, ...all.slice(1)] : all, next);
    this.rings = this.nooks.length ? [over, ...all.slice(1)] : all;
  }

  /** Draws it with the eaves at `y`: planes and gables in `out`, and what only matters from near by in `near`. */
  draw(out: Mesher, near: Mesher, y: number, walls: Walls): Made {
    const { plan } = this;
    if (plan.form !== 'flat') for (const go of this.shapes()) {
      const shell = go(); if (!shell) continue;
      // The slope follows from how deep the house turned out to be, where the map knows how high the roof is.
      const run = Math.min(shell.end, plan.cap); if (this.b.r && plan.form !== 'mansard') plan.pitch = plan.upper = this.b.r / Math.max(0.3, run); else if (!this.b.r && !plan.box && lift(plan, run) > 5.5 && plan.kind !== 'church' && plan.kind !== 'flats') plan.pitch = plan.upper = 5.5 / run;
      this.pitched(out, near, shell, y, walls); return { form: plan.form, plan, shell, rise: lift(plan, run) };
    }
    return this.flat(out, near, y + (plan.form === 'flat' ? 0 : plan.lower), walls);
  }

  /** A round tower on the corner of two streets, as some of the houses in the closed blocks have. Tells where it stands. */
  turret(out: Mesher, y: number, c: RGB): [x: number, z: number] | undefined {
    const { plan: p, b } = this, [ring] = this.rings, n = Math.abs(Math.round(b.p[0] * 13 + b.p[1] * 7)); if (!p.old || p.kind !== 'flats' || p.form === 'flat' || b.t || (b.f && b.f !== 4) || b.h < 13 || p.party.filter(Boolean).length < 2 || luck(n, 40) > 0.3) return undefined;
    let best: [number, number] | undefined, most = 0;
    ring.forEach((q, i) => {
      const j = (i + ring.length - 1) % ring.length, a = ring[j], e = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]), m = Math.hypot(e[0] - q[0], e[1] - q[1]), ux = (q[0] - a[0]) / l, uz = (q[1] - a[1]) / l, vx = (e[0] - q[0]) / m, vz = (e[1] - q[1]) / m, turn = ux * vz - uz * vx;
      if (p.party[i] || p.party[j] || l < 7 || m < 7 || turn < 0.7 || l + m < most) return; most = l + m; best = [q[0] + ((vx - ux) * 1.3) / turn, q[1] + ((vz - uz) * 1.3) / turn];
    });
    if (!best) return undefined;
    const [x, z] = best, spire = luck(n, 41) < 0.6, roof = p.cover === 'tile' ? '#45484a' : p.css, sides = 10, foot = y - 0.55, head = y + 2.7;
    const ringAt = (r: number, h: number, k: number): Vec => [x + Math.cos((k / sides) * 2 * Math.PI) * r, h, z + Math.sin((k / sides) * 2 * Math.PI) * r];
    const strip = (r0: number, h0: number, r1: number, h1: number, css: RGB, layer: number): void => { for (let k = 0; k < sides; k++) out.quad(ringAt(r0, h0, k + 1), ringAt(r0, h0, k), ringAt(r1, h1, k), ringAt(r1, h1, k + 1), css, layer); };
    const top = rgb(roof), dark = COVER.metal.layer; strip(0.9, foot - 0.7, 1.6, foot, c, PLAIN); strip(1.6, foot, 1.6, head, c, PLAIN); strip(1.6, head - 0.02, 1.85, head, rgb('#d9d4c8'), PLAIN);
    if (spire) { strip(1.85, head, 1, head + 1.5, top, dark); strip(1, head + 1.5, 0.03, head + 5, top, dark); } else { strip(1.85, head, 1.6, head + 1, top, dark); strip(1.6, head + 1, 0.9, head + 1.9, top, dark); strip(0.9, head + 1.9, 0.12, head + 2.3, top, dark); strip(0.12, head + 2.3, 0.02, head + 3.6, top, dark); }
    for (let k = 0; k < sides; k += 2) { const a = ringAt(1.63, 0, k + 0.2), e = ringAt(1.63, 0, k + 0.8), w = (q: Vec, h: number): Vec => [x + (q[0] - x) * 0.985, h, z + (q[2] - z) * 0.985]; out.quad(w(e, y + 0.7), w(a, y + 0.7), w(a, y + 2.1), w(e, y + 2.1), [255, 255, 255], HOME, SASH); }
    return best;
  }

  /** The moulding under the eaves of a town house, or a narrower one between its floors, on the walls that stand free. */
  crown(out: Mesher, y: number, c: RGB, high = 0.5, wide = 0.42): void {
    const { party } = this.plan, far = spread(this.rings, party.map((p) => (p ? 0 : wide))); let from = 0;
    this.rings.forEach((r, i) => { const at = from, v = (q: Ring): THREE.Vector2[] => q.map(([x, z]) => new THREE.Vector2(x, z)); from += r.length; if (far) cornice(out, v(r), y, high, 0, c, v(far[i]), (k) => party[at + k]); });
  }

  /** Ways to roof the house, the one wanted first. Each may come back with nothing. */
  private *shapes(): Generator<() => Shell | undefined> {
    const { plan: p, rings: rs } = this, bent = rs.flatMap((r) => r.map((_, i) => hollow(r, i) || hollow(r, (i + 1) % r.length))), knees = p.knee === undefined ? [] : [p.knee], sizes = [1, 0.4, 0], over = (slopes: readonly boolean[], k: number): number[] => slopes.map((s, i) => (p.party[i] ? 0 : s ? p.eave * k : !p.box && bent[i] ? 0 : p.verge * k)); // a gable beside a hollow corner may go on inside the house as a wall between two roofs
    if (p.box) {
      const lines = linesOf(p.box, p.ends, p.form === 'lean'), way = (i: number): boolean => { const [a, b] = [rs[0][i], rs[0][(i + 1) % rs[0].length]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return p.ends !== undefined || Math.abs(((b[0] - a[0]) * p.box!.ux + (b[1] - a[1]) * p.box!.uz) / l) > 0.7; }, slopes = rs[0].map((_, i) => way(i));
      for (const k of sizes) yield () => across(rs[0], lines, over(slopes, k), knees, p.cap);
    }
    if (p.form === 'gable' && !p.party.some(Boolean)) { const ends = wingEnds(rs[0], p.slopes); if (ends.size) for (const k of sizes) { const slopes = p.slopes.map((s, i) => s && !ends.has(i)); yield () => following(rs, { slopes, over: over(slopes, k), breaks: knees, cap: p.cap }); } }
    for (const k of sizes) yield () => following(rs, { slopes: p.slopes, over: over(p.slopes, k), breaks: knees, cap: p.cap });
    if (p.cap > 1.5 && p.cap < Infinity) for (const less of [0.9, 0.75]) yield () => { p.cap *= less; return following(rs, { slopes: p.slopes, over: over(p.slopes, 1), breaks: knees, cap: p.cap }); };
    if (p.party.some(Boolean)) { const all = p.slopes.map(() => true); yield () => following(rs, { slopes: all, over: all.map(() => 0), breaks: knees, cap: p.cap }); }
  }

  private pitched(out: Mesher, near: Mesher, s: Shell, y: number, walls: Walls): void {
    const { plan: p } = this, css = rgb(p.css), flat = rgb(p.flatCss), up = (t: number): number => y + SKIN + lift(p, t);
    for (const f of s.planes) {
      const slope = p.knee === undefined || !f.band ? p.pitch : p.upper, k = Math.hypot(1, slope), cover = COVER[p.cover], [ox, oz] = f.pts[0], first = out.count;
      for (const [x, z, t] of f.pts) out.vertex(x, up(t), z, (-f.nx * slope) / k, 1 / k, (-f.nz * slope) / k, css, cover.layer, ((x - ox) * f.dx + (z - oz) * f.dz) / cover.u, (t * k) / cover.v);
      for (const [a, b, c] of f.tris) out.idx.push(first + a, first + c, first + b); // seen from above
    }
    for (const t of s.tops) lid(out, t.ring, t.holes, up(p.cap), flat, p.flat);
    for (const r of s.rakes) this.gable(out, r, y, walls);
    for (const r of this.nooks) { const c = rgb(p.trim, 0.6), i = near.count; for (const [x, z] of r) near.vertex(x, y - 0.02, z, 0, -1, 0, c, PLAIN); near.idx.push(i, i + 2, i + 1, i, i + 3, i + 2); } // seen from below
    if (p.kind !== 'shed' && !p.old) this.rim(near, s, up); this.dress(near, s, y);
  }

  /** The wall between the eaves and the roof. */
  private gable(out: Mesher, { pts }: Along, y: number, { color, layer }: Walls): void {
    const { plan: p } = this, [a, b] = pts, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) return;
    const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, line = pts.map(([x, z, t]): [number, number] => [(x - a[0]) * ux + (z - a[1]) * uz, lift(p, t) + (t > 0 ? SKIN / 2 : 0)]), over: Ring = [];
    line.forEach((q, i) => { const o = line[(i + line.length - 1) % line.length]; if (o[1] > 0 !== q[1] > 0) { const s = o[1] / (o[1] - q[1]); over.push([o[0] + (q[0] - o[0]) * s, 0]); } if (q[1] >= 0) over.push(q); });
    const shape = over.filter((q, i) => { const o = over[(i + 1) % over.length]; return Math.abs(q[0] - o[0]) + Math.abs(q[1] - o[1]) > 1e-3; }); if (shape.length < 3) return;
    const tris = fill(shape); if (!tris) return;
    const first = out.count, boards = layer === 9; // of its four bays the last has no window (houses/fronts.ts)
    for (const [q, h] of shape) out.vertex(a[0] + ux * q, y + h, a[1] + uz * q, uz, 0, -ux, color, boards ? layer : PLAIN, 0.8 + 0.15 * (q / l), h / 2.9);
    for (const [i, j, k] of tris) out.idx.push(first + i, first + k, first + j);
  }

  /** The edge of the roof with its gutter or board, and its underside out to there. */
  private rim(near: Mesher, s: Shell, up: (t: number) => number): void {
    const { plan: p } = this, trim = rgb(p.trim), under = rgb(p.trim, 0.6), eaves = s.eaves.flat(), walls = this.rings.flat(), next: number[] = []; let from = 0;
    for (const r of this.rings) { r.forEach((_, i) => next.push(from + ((i + 1) % r.length))); from += r.length; }
    for (const { edge, pts } of s.rims) {
      const a = eaves[edge], b = eaves[next[edge]], c = walls[edge], d = walls[next[edge]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (p.party[edge] || l < 0.05) continue;
      const inner = (q: Spot): Vec => { const k = ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (l * l); return [c[0] + (d[0] - c[0]) * k, up(q[2]) - RIM, c[1] + (d[1] - c[1]) * k]; };
      for (let i = 1; i < pts.length; i++) {
        const q = pts[i - 1], e = pts[i]; if (Math.hypot(q[0] - e[0], q[1] - e[1]) < 0.02) continue; const h = up(q[2]), g = up(e[2]);
        near.quad([q[0], h - RIM, q[1]], [e[0], g - RIM, e[1]], [e[0], g, e[1]], [q[0], h, q[1]], trim, PLAIN);
        const v: Vec[] = [inner(q), inner(e), [e[0], g - RIM, e[1]], [q[0], h - RIM, q[1]]];
        const far = ([x, , z]: Vec): number => Math.abs((x - v[0][0]) * (b[1] - a[1]) - (z - v[0][2]) * (b[0] - a[0])) / l; if (far(v[2]) < 0.005 && far(v[3]) < 0.005) continue; // no overhang here
        if (facing(v[0], v[1], v[3], v[0], v[1], v[2]) > 0.9 && facing(v[0], v[1], v[3], v[0], v[2], v[3]) > 0.9) near.quad(v[0], v[1], v[2], v[3], under, PLAIN);
        else { near.quad(v[0], v[1], v[2], v[2], under, PLAIN); near.quad(v[0], v[2], v[3], v[3], under, PLAIN); } // twisted: each half has a light of its own
      }
    }
  }

  /** What stands on a pitched roof. */
  private dress(near: Mesher, s: Shell, y: number): void {
    const { plan: p, b } = this, n = Math.abs(Math.round(b.p[0] * 13 + b.p[1] * 7)), r = (k: number): number => luck(n, k), top = Math.min(s.end, p.cap), high = (t: number): number => y + SKIN + lift(p, t);
    if (p.kind === 'shed' || p.kind === 'church' || top < 1.2 || (b.y ?? 0) % 10 === 9) return;
    const stands = (x: number, z: number, wide: number, up: number, c: string): boolean => {
      const under = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => depth(s, x + (i * wide) / 2, z + (j * wide) / 2)); if (under.some((t) => t === undefined || t < 0.1)) return false;
      const low = high(Math.min(...(under as number[]))) - 0.1, crown = high(Math.max(...(under as number[]))) + up; stack(near, x, z, wide, low, crown, rgb(c)); return true;
    };
    const brick = r(20) < 0.6 ? '#8a5a48' : r(20) < 0.8 ? '#6b625c' : '#b9b0a2';
    if (!b.t?.some((t) => t[0] === 3)) {
      let put = 0;
      if (p.old) for (const k of s.rakes) { // against the neighbours, where the flues of both houses go up
        if (!p.party[k.edge] || put > 2) continue; const [a, c] = k.pts, l = Math.hypot(c[0] - a[0], c[1] - a[1]), best = k.pts.reduce((m, q) => (q[2] > m[2] ? q : m)), q = ((best[0] - a[0]) * (c[0] - a[0]) + (best[1] - a[1]) * (c[1] - a[1])) / (l || 1); if (l < 6) continue;
        const at = Math.max(1.2, Math.min(l - 1.2, q)), ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l; if (stands(a[0] + ux * at - uz * 0.75, a[1] + uz * at + ux * 0.75, 0.95, 1.3, brick)) put++;
      }
      // On the ridge: a corner of a plane that lies as far in as any, moved a little towards the middle of the house.
      const crest = s.planes.flatMap((f) => f.pts).filter((q) => q[2] > top - 0.05), size = Math.sqrt(this.rings[0].length ? s.planes.length : 0);
      if (crest.length && put < 2 && size && r(21) < 0.85) {
        const mid = [0, 1].map((k) => crest.reduce((a, q) => a + q[k], 0) / crest.length), far = crest.reduce((m, q) => (Math.hypot(q[0] - mid[0], q[1] - mid[1]) > Math.hypot(m[0] - mid[0], m[1] - mid[1]) ? q : m)), k = 0.25 + 0.4 * r(22);
        stands(mid[0] + (far[0] - mid[0]) * k, mid[1] + (far[1] - mid[1]) * k, p.kind === 'house' ? 0.7 : 0.9, p.kind === 'house' ? 0.9 : 1.2, brick);
      }
    }
    // Dormers and roof lights, in a row over the eaves.
    const steep = p.knee !== undefined && p.kind !== 'house', dormers = p.kind !== 'house' && (steep || (p.old && p.pitch > 0.62 && r(23) < 0.55)), lights = !dormers && r(24) < (p.kind === 'house' ? 0.35 : 0.6);
    if (!dormers && !lights) return;
    const t0 = steep ? 0.22 : dormers ? 1 : Math.min(top * 0.45, 2.2), tall = steep ? Math.min(1.7, lift(p, p.knee!) - lift(p, t0) - 0.15) : 1.45, foot = lift(p, t0), inside = (h: number): number => { for (let t = t0; t < top; t += 0.05) if (lift(p, t) >= h) return t; return NaN; }, t1 = dormers ? inside(foot + tall) : t0 + 1.1;
    if (!(t1 < top) || tall < 1) return; let left = p.kind === 'house' ? 3 : 24;
    for (const f of s.planes) {
      if (f.band) continue; const [ox, oz] = f.pts[0], span = (t: number): [number, number] => {
        let a = Infinity, c = -Infinity; f.pts.forEach((q, i) => { const e = f.pts[(i + 1) % f.pts.length]; if (q[2] > t === e[2] > t) return; const k = (t - q[2]) / (e[2] - q[2]), v = (q[0] + (e[0] - q[0]) * k - ox) * f.dx + (q[1] + (e[1] - q[1]) * k - oz) * f.dz; a = Math.min(a, v); c = Math.max(c, v); }); return [a, c];
      };
      const [a0, c0] = span(t0), hi = Math.min(t1, p.knee === undefined ? t1 : p.knee - 0.01), [a1, c1] = span(hi), a = Math.max(a0, a1) + 1.1, c = Math.min(c0, c1) - 1.1, long = c - a; if (!(long > (p.kind === 'house' ? 3.5 : 0.8))) continue;
      const count = Math.min(left, Math.max(1, Math.floor(long / (dormers ? 3.4 : 4.6)))), base = f.pts[0][2], at = (v: number, t: number, h: number): Vec => [ox + f.dx * v + f.nx * (t - base), y + SKIN + h, oz + f.dz * v + f.nz * (t - base)];
      for (let i = 0; i < count; i++) {
        const v = a + (long * (i + 0.5)) / count, w = dormers ? 0.65 : 0.4; left--;
        if (!dormers) { const e = 0.07; near.quad(at(v + w, t0, lift(p, t0) + e), at(v - w, t0, lift(p, t0) + e), at(v - w, t1, lift(p, t1) + e), at(v + w, t1, lift(p, t1) + e), [255, 255, 255], GLASS, PANE); continue; }
        const head = foot + tall, side = rgb(p.css, 1.3), e = 0.14, m = t1 + (head + 0.12 - lift(p, t1)) / Math.max(0.3, p.knee === undefined ? p.pitch : p.upper) * 0.6;
        near.quad(at(v + w, t0, foot - 0.05), at(v - w, t0, foot - 0.05), at(v - w, t0, head), at(v + w, t0, head), [255, 255, 255], HOME, SASH);
        near.quad(at(v - w, t0, foot - 0.05), at(v - w, t1, head), at(v - w, t1, head), at(v - w, t0, head), side, PLAIN); near.quad(at(v + w, t0, foot - 0.05), at(v + w, t0, head), at(v + w, t1, head), at(v + w, t1, head), side, PLAIN);
        near.quad(at(v + w + e, t0 - e, head), at(v - w - e, t0 - e, head), at(v - w - e, Math.min(m, top), head + 0.12), at(v + w + e, Math.min(m, top), head + 0.12), rgb(p.flatCss), COVER.metal.layer);
        near.quad(at(v + w + e, t0 - e, head - 0.12), at(v - w - e, t0 - e, head - 0.12), at(v - w - e, t0 - e, head), at(v + w + e, t0 - e, head), rgb(p.trim), PLAIN);
      }
    }
  }

  /** A flat roof within a parapet, or on a shed a plain slab with a rim. */
  private flat(out: Mesher, near: Mesher, y: number, walls: Walls): Made {
    const { plan: p, b } = this, css = rgb(p.flatCss), made = (form: Made['form'], rise: number): Made => ({ form, plan: p, rise });
    if (p.kind === 'shed') for (const o of [0.18, 0]) {
      const wide = spread(this.rings, p.party.map((q) => (q ? 0 : o))), tris = wide && fill(wide[0], wide.slice(1)); if (!wide || !tris) continue;
      lid(out, wide[0], wide.slice(1), y + RIM, css, p.flat); this.band(out, wide, y, y + RIM, rgb(p.trim)); return made('flat', RIM);
    }
    const exact = rings(b, 0.02), deep = p.kind === 'house' ? 0.35 : p.old ? 0.45 : 0.7, cope = rgb(p.old ? '#8d8b86' : '#b4b4b0'), high = y + 0.04, low = Math.max(y - deep, y - b.h * 0.2);
    for (const [rs, wide] of [[exact, 0.3], [exact, 0.14]] as const) {
      const f = shrink(rs, rs.flatMap((r) => r.map(() => 1)), [], wide); if (!f || !f.tops.length) continue;
      const faces = f.faces.map((q) => ({ ring: q.ring, tris: fill(q.ring) })), tops = f.tops.map((t) => fill(t.ring, t.holes)); if (faces.some((q) => !q.tris) || tops.some((t) => !t)) continue;
      const sum = (r: readonly (readonly number[])[]): number => r.reduce((a, q, i) => { const e = r[(i + 1) % r.length]; return a + q[0] * e[1] - e[0] * q[1]; }, 0) / 2, whole = rs.reduce((a, r) => a + sum(r), 0), got = faces.reduce((a, q) => a + sum(q.ring), 0) + f.tops.reduce((a, t) => a + sum(t.ring) + t.holes.reduce((c, h) => c + sum(h), 0), 0);
      if (Math.abs(whole - got) > 0.02 + whole * 1e-3) continue;
      for (const { ring, tris } of faces) { const first = out.count; for (const [x, z] of ring) out.vertex(x, high, z, 0, 1, 0, cope, COVER.metal.layer, 0.02, 0.02); for (const [i, j, k] of tris!) out.idx.push(first + i, first + k, first + j); }
      this.band(out, rs, y, high, cope);
      for (const t of f.tops) { lid(out, t.ring, t.holes, low, css, p.flat); this.band(out, [t.ring, ...t.holes], low, high, walls.color, true); }
      this.plant(near, f.tops, low, walls); return made('flat', high - y);
    }
    // An outline that crosses itself or is thinner than its parapets: those are then as thin as paper.
    const all = exact.flat(); let tris = fill(exact[0], exact.slice(1)); tris ??= THREE.ShapeUtils.triangulateShape(exact[0].map(([x, z]) => new THREE.Vector2(x, z)), exact.slice(1).map((h) => h.map(([x, z]) => new THREE.Vector2(x, z))));
    const first = out.count; for (const [x, z] of all) out.vertex(x, low, z, 0, 1, 0, css, COVER[p.flat].layer, x / COVER[p.flat].u, z / COVER[p.flat].v);
    for (const [i, j, k] of tris) { const [a, c, d] = [all[i], all[j], all[k]], left = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]) > 0; out.idx.push(first + i, first + (left ? k : j), first + (left ? j : k)); }
    this.band(out, exact, low, y, walls.color, true); return made('thin', 0);
  }

  /** An upright strip along an outline, seen from outside, or from within. */
  private band(out: Mesher, rs: readonly (readonly (readonly number[])[])[], y0: number, y1: number, c: RGB, within = false): void {
    for (const r of rs) r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02) return; const [a, b] = within ? [p, q] : [q, p]; out.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], c, PLAIN); });
  }

  /** Lift houses, vents and roof lights on a flat roof, well away from its edges. */
  private plant(near: Mesher, tops: { ring: Spot[]; holes: Spot[][] }[], y: number, walls: Walls): void {
    const { plan: p, b } = this, n = Math.abs(Math.round(b.p[0] * 13 + b.p[1] * 7)), r = (k: number): number => luck(n, k); if (p.kind === 'house' || b.h < 5) return;
    const main = tops.reduce((m, t) => (t.ring.length && wide(t.ring) > wide(m.ring) ? t : m)), size = wide(main.ring), lines = [main.ring, ...main.holes], g = main.ring, x0 = Math.min(...g.map((q) => q[0])), x1 = Math.max(...g.map((q) => q[0])), z0 = Math.min(...g.map((q) => q[1])), z1 = Math.max(...g.map((q) => q[1]));
    // The house's own directions, along its longest wall.
    const long = g.map((q, i) => { const e = g[(i + 1) % g.length]; return [e[0] - q[0], e[1] - q[1]]; }).reduce((m, v) => (Math.hypot(v[0], v[1]) > Math.hypot(m[0], m[1]) ? v : m)), l = Math.hypot(long[0], long[1]) || 1, dx = long[0] / l, dz = long[1] / l;
    const room = (x: number, z: number): number => { let d = Infinity, hit = false; for (const q of lines) for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [ax, az] = q[j], [bx, bz] = q[i], ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(ax + ux * t - x, az + uz * t - z)); if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit; } return hit ? d : -1; };
    const taken: [number, number, number][] = [], place = (reach: number, tries: number, k: number): [number, number] | undefined => { for (let i = 0; i < tries; i++) { const x = x0 + (x1 - x0) * r(k + i * 2), z = z0 + (z1 - z0) * r(k + i * 2 + 1); if (room(x, z) > reach && taken.every(([a, c, d]) => Math.hypot(a - x, c - z) > d + reach)) { taken.push([x, z, reach]); return [x, z]; } } return undefined; };
    const box = (at: [number, number] | undefined, across: number, up: number, along: number, c: RGB, layer = PLAIN): void => { if (at) lump(near, at[0], y, at[1], dx, dz, across, up, along, c, layer); };
    const lifts = b.h < 11 ? 0 : Math.min(3, Math.max(1, Math.round(size / 700))), tint = p.kind === 'block' ? rgb('#8f9294') : walls.color;
    for (let i = 0; i < lifts; i++) box(place(2.9, 9, 100 + i * 20), 3.2, 2.5, 4.2, tint);
    if (p.kind === 'block' && size > 900) for (let i = 0; i < Math.min(4, size / 900); i++) box(place(3.4, 6, 200 + i * 20), 3, 1.7, 5.4, rgb('#a3a6a6'));
    for (let i = 0; i < Math.min(5, 1 + size / 260); i++) box(place(1.2, 5, 300 + i * 20), 0.8, 0.8, 1.1, rgb('#8b8d8c'));
    if ((p.kind === 'block' && r(9) < 0.5) || (b.y ?? 0) % 10 === 6) for (let i = 0; i < Math.min(8, size / 220); i++) { const at = place(1.9, 5, 400 + i * 20); if (at) { box(at, 1.5, 0.35, 2.4, rgb('#c9c9c4')); const [x, z] = at, q = (s: number, t: number): Vec => [x - dz * s + dx * t, y + 0.37, z + dx * s + dz * t]; near.quad(q(-0.65, -1.1), q(0.65, -1.1), q(0.65, 1.1), q(-0.65, 1.1), [255, 255, 255], GLASS, PANE); } }
  }
}

/** How much two triangles look the same way, 1 for just the same. */
function facing(...t: [Vec, Vec, Vec, Vec, Vec, Vec]): number {
  const n = (a: Vec, b: Vec, c: Vec): Vec => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m: Vec = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1; return [m[0] / l, m[1] / l, m[2] / l]; };
  const p = n(t[0], t[1], t[2]), q = n(t[3], t[4], t[5]); return p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
}
/** The outline with narrow or shallow recesses closed, which are put in `nooks`. */
function nookless(ring: Ring, nooks: Ring[], most: number): Ring {
  let r = ring;
  for (let i = 0; i < r.length && r.length > 6; i++) {
    const at = (k: number): Ring[number] => r[(i + k) % r.length], [a, b, c, d, e, f] = [0, 1, 2, 3, 4, 5].map(at), long = (p: Ring[number], q: Ring[number]): number => Math.hypot(q[0] - p[0], q[1] - p[1]), h = [1, 2, 3, 4].map((k) => hollow(r, (i + k) % r.length));
    if (h[0] || !h[1] || !h[2] || h[3]) continue;
    const l = long(a, b), m = long(e, f), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, wide = long(b, e), deep = Math.max(long(b, c), long(d, e));
    if ((ux * (f[0] - e[0]) + uz * (f[1] - e[1])) / m < 0.98 || Math.abs((e[0] - b[0]) * uz - (e[1] - b[1]) * ux) > 0.3 || (e[0] - b[0]) * ux + (e[1] - b[1]) * uz < 0 || wide > 5 || Math.min(deep, wide / 2) > most || deep > 3.5) continue;
    nooks.push([b, c, d, e]); const gone = new Set([c, d]); r = plain(r.filter((p) => !gone.has(p))); i = -1;
  }
  return r;
}
/** Whether the outline turns inwards at a corner. */
const hollow = (r: Ring, i: number): boolean => { const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < 0; };
/** The middle of a pane of the office picture, and the window of the first picture with its frame. */
const PANE = [0.018, 0.26, 0.115, 0.76] as const, SASH = [0.066, 0.166, 0.184, 0.856] as const;
const wide = (r: readonly (readonly number[])[]): number => Math.abs(r.reduce((a, q, i) => { const e = r[(i + 1) % r.length]; return a + q[0] * e[1] - e[0] * q[1]; }, 0) / 2);
function lid(out: Mesher, ring: readonly (readonly number[])[], holes: readonly (readonly (readonly number[])[])[], y: number, c: RGB, cover: Cover): void {
  const tris = fill(ring, holes); if (!tris) return; const { layer, u, v } = COVER[cover], first = out.count;
  for (const [x, z] of [...ring, ...holes.flat()]) out.vertex(x, y, z, 0, 1, 0, c, layer, x / u, z / v);
  for (const [i, j, k] of tris) out.idx.push(first + i, first + k, first + j);
}
/** A chimney, square to the map, a little wider at its head. */
function stack(m: Mesher, x: number, z: number, wide: number, y0: number, y1: number, c: RGB): void { lump(m, x, y0, z, 1, 0, wide, y1 - y0, wide, c, PLAIN); lump(m, x, y1, z, 1, 0, wide + 0.16, 0.14, wide + 0.16, [70, 66, 62], PLAIN); }
/** A box without a floor, `along` measured on (dx, dz). */
function lump(m: Mesher, x: number, y: number, z: number, dx: number, dz: number, across: number, up: number, along: number, c: RGB, layer: number): void {
  const at = (r: number, h: number, f: number): Vec => [x - dz * r + dx * f, y + h, z + dx * r + dz * f], r = across / 2, f = along / 2;
  m.quad(at(-r, 0, -f), at(r, 0, -f), at(r, up, -f), at(-r, up, -f), c, layer); m.quad(at(r, 0, f), at(-r, 0, f), at(-r, up, f), at(r, up, f), c, layer);
  m.quad(at(r, 0, -f), at(r, 0, f), at(r, up, f), at(r, up, -f), c, layer); m.quad(at(-r, 0, f), at(-r, 0, -f), at(-r, up, -f), at(-r, up, f), c, layer);
  m.quad(at(-r, up, -f), at(r, up, -f), at(r, up, f), at(-r, up, f), c, 4);
}
