import type { NetworkData } from '../../../map';
import { Kind, lamps } from '../../../shade/lamps';
import { drawCut, sills } from '../../cuts/model';
import { Deck, out, type Station } from '../../decks';
import { drawDeck, railing, Works } from '../../decks/model';
import { FINE_STEP } from '../../cuts/site';
import { surface as smooth } from '../../land';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { bench, bin, Boards, name, post, roundel } from '../../metro/furniture';
import { cut, platform, track } from '../../metro/track';
import type { Cut } from '../../cuts/cut';
import { BEYOND, CUTS, FLIGHTS, FORECOURT, PROBLEMVEIEN, TYRIHANSVEIEN, UNDERGROUND } from './cuts';
import { CROSSING, EDGE, FENCES, GAPS, INWARD, LANDINGS, LEFT, MIDDLE, OUTWARD, PLATFORMS, RIGHT, ROOF, ROOFS, SMALL, STAIRS, THICK, BED, WALLED, WIDE, along } from './plan';

export const CORNER = [-390, -2812] as const;
const DARK = rgb('#8c8982'), COPING = rgb('#bdb9af'), GIRDER = rgb('#857b70'), /** Cold, as the light that comes up from the street is brown. */ SOFFIT = rgb('#75879b'), STEP = rgb('#a5a29a'), NOSE = rgb('#c4c1b8');
const STEEL = rgb('#8f979b'), PANEL = rgb('#8fa19c'), WHITE = rgb('#ffffff'), ROOFING = rgb('#e8e9e6'), BROWN = rgb('#6d4a37'), DOOR = rgb('#3d4448'), AWNING = rgb('#2c5a86'), PANE = rgb('#33475c');
const SIDE = rgb('#6f685d'), IVY = ['#4d6a35', '#587640', '#42602f', '#64803f'].map((c) => rgb(c));

export const inward = new Deck({ name: 'Towards town', line: INWARD, half: [EDGE, EDGE], beam: 0, span: null }), outward = new Deck({ name: 'Towards Ullevål stadion', line: OUTWARD, half: [EDGE, EDGE], beam: 0, span: null });
const middle = new Deck({ name: 'Middle', line: MIDDLE, half: [3.7, 3.7], beam: 0, span: null }), platforms = PLATFORMS.map((p) => new Deck(p)), crossing = new Deck(CROSSING), small = new Deck(SMALL), street = PROBLEMVEIEN.deck, slabs = [crossing, ...platforms];
/** Metres along a track nearest to a place. */
const on = (d: Deck, l: typeof INWARD, [x, z]: readonly [number, number]): number => { const p = along(l, x, z); let best = 0, near = Infinity; for (const q of d.stations) { const r = Math.hypot(q.x - p.x, q.z - p.z); if (r < near) { near = r; best = q.s; } } const q = d.at(best); return best + (p.x - q.x) * q.dx + (p.z - q.z) * q.dz; };
/** Where the trains stop. */
export const HALT = { inward: on(inward, INWARD, [-402, -2809]), outward: on(outward, OUTWARD, [-395, -2802]) };

/** The underside of the bridge over a place, if it is there at all. `more` reaches outside the edges, or stays inside if below 0. */
export function soffit(x: number, z: number, more = 0): number | undefined {
  let y: number | undefined;
  for (const d of slabs) { const f = d.find(x, z, more); if (f && d.open(f.s)) y = Math.min(y ?? Infinity, f.y - d.thick); }
  return y;
}
/** The land beside the cuttings as its triangles are drawn, not rounded between their corners. */
function surface(x: number, z: number, h: number): number {
  const S = FINE_STEP, a = Math.floor(x / S) * S, b = Math.floor(z / S) * S, u = (x - a) / S, v = (z - b) / S, B = smooth(a + S, b, h), C = smooth(a, b + S, h);
  if (u + v < 1) { const A = smooth(a, b, h); return A + (B - A) * u + (C - A) * v; }
  const D = smooth(a + S, b + S, h); return D + (C - D) * (1 - u) + (B - D) * (1 - v);
}
/** How high the walls beside the street are, with a parapet where the stairs run behind them. `land` is what is behind. */
export function brow(side: number, s: number): { x: number; z: number; foot: number; top: number; under: boolean; stairs: boolean } {
  const q = street.at(s), [x, , z] = out(q, side), o = Math.sign(side), [bx, , bz] = out(q, side + o * 0.35), [sx, , sz] = out(q, side + o * 1.3), low = soffit(x, z, -0.05), land = surface(bx, bz, q.y);
  if (low !== undefined) return { x, z, foot: q.y, top: low + 0.1, under: true, stairs: false };
  const step = side < 0 ? STAIR.map((d) => d.find(sx, sz, 0.1)?.y).find((y) => y !== undefined) : undefined;
  if (step === undefined && side > 0) { // a smooth line over the unevenness of the survey
    const high = (t: number): number => { const r = street.at(Math.max(0, Math.min(street.length, t))), [px, , pz] = out(r, side + 0.35); return surface(px, pz, r.y); };
    let sum = 0; for (let k = -4; k <= 4; k++) sum += Math.max(high(s + k * 1.5 - 3), high(s + k * 1.5), high(s + k * 1.5 + 3)); return { x, z, foot: q.y, top: sum / 9 + 0.2, under: false, stairs: false };
  }
  // Between the bridge and the northern landing the land behind is low: there the wall goes on as by the landing.
  return step === undefined ? { x, z, foot: q.y, top: s > 88 && s < 93 ? Math.max(land + 0.3, 93.64) : land + 0.3, under: false, stairs: false } : { x, z, foot: q.y, top: step + 1.05, under: false, stairs: true };
}
const STAIR = [STAIRS[0], STAIRS[2]].map((p) => new Deck(p));

export interface Built { works: Works; /** What gets white in snow between the rails. */ stones: Mesher; brick: Mesher; grass: Mesher; glass: Mesher; boards: Boards }

/** The whole place, a piece at a time. `ground` is the land as it is drawn. */
export function* build(net: NetworkData, ground: (x: number, z: number) => number): Generator<void, Built> {
  const w = new Works(...CORNER), stones = new Mesher(...CORNER), brick = new Mesher(...CORNER, true), grass = new Mesher(...CORNER), glass = new Mesher(...CORNER), into = { stone: stones, steel: w.steel, paint: w.paint }, set = { steel: w.steel, lamp: w.lamp };
  const boards = new Boards(['Forskningsparken', 'T', '1  Sentrum', '2  Ullevål stadion', 'Kiosk'], ...CORNER);

  /** Bricks on an upright face: corners as for a quad, `u` metres along it at the first and the second. */
  const bricks = (a: Vec, b: Vec, c: Vec, d: Vec, u0: number, u1: number, tint: RGB = WHITE): void => {
    const n = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / n, nz = (b[0] - a[0]) / n, i = brick.count, T = 2.2;
    for (const [p, u] of [[a, u0], [b, u1], [c, u1], [d, u0]] as const) brick.vertex(...p, nx, 0, nz, tint, 255, u / T, p[1] / T);
    brick.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };

  // ---------- tracks ----------
  const spots = [[-346, -2833.5], [-459, -2762]] as const, gap = [[-103.9, -2916], [-118.6, -2910.5]] as const;
  for (const [d, l, o] of [[inward, INWARD, 1], [outward, OUTWARD, -1]] as const) {
    const [a, b] = spots.map((p) => on(d, l, p)), [c, e] = gap.map((p) => on(d, l, p)), wide = (far: number): [number, number] => (o > 0 ? [2.02, far] : [far, 2.02]), bank = (deep: number): [number, number] => (o > 0 ? [0, deep] : [deep, 0]);
    for (const [from, till, far, deep] of [[0, c, 1.6, 0.7], [c, e, 2, 0], [e, a, 1.6, 0.7], [a, b, 1.85, 0], [b, d.length, 1.6, 0.7]] as const) { track(into, d, { third: o > 0 ? -1 : 1, from, till, half: wide(far), bank: bank(deep) }); yield; }
  }

  // ---------- the bridge ----------
  const lines = (d: Deck): Station[] => (d.plan.span ? cut(d, ...d.plan.span) : [...d.stations]);
  for (const d of slabs) { const l = lines(d), y = -d.thick; for (let i = 1; i < l.length; i++) w.stone.quad(out(l[i - 1], l[i - 1].r, y), out(l[i - 1], -l[i - 1].l, y), out(l[i], -l[i].l, y), out(l[i], l[i].r, y), SOFFIT); }
  // Platforms: a lip of concrete, and under it the girder, the wall towards the tracks, or the wall at the back down to the land.
  for (const [n, d] of platforms.entries()) {
    platform(w, d, { edges: n ? [false, true] : [true, false], deep: 0.32 });
    const back = n ? -1 : 1, bed = -d.thick + THICK, over = (q: Station, o = back): boolean => { const [x, , z] = out(q, o * (WIDE / 2 - 0.3)); return street.find(x, z, 0.12) !== undefined; };
    const l = cut(d, 0.2, d.length - 0.2).flatMap((q, i, all) => (i && over(all[i - 1]) !== over(q) ? [...Array(24)].map((_, k) => d.at(all[i - 1].s + ((q.s - all[i - 1].s) * (k + 1)) / 24)) : [q])); // short pieces where the bridge meets its wall
    for (let i = 1; i < l.length; i++) for (const o of [back, -back]) {
      const [a, b] = o > 0 ? [l[i - 1], l[i]] : [l[i], l[i - 1]], r = o * (WIDE / 2 - (o === back ? 0.3 : 0.12)), bridge = over(a, o) && over(b, o);
      const low = (q: Station): number => { if (o !== back) return bed - 0.1; if (over(q)) return -d.thick; const [x, , z] = out(q, o * (WIDE / 2 + 0.1)); return Math.min(-0.3, ground(x, z) - q.y - 0.4, d.open(q.s) ? -d.thick - 1.2 : 0); };
      w.stone.quad(out(a, r, low(a)), out(b, r, low(b)), out(b, r, -0.32), out(a, r, -0.32), o === back && bridge ? GIRDER : DARK);
      w.stone.quad(out(a, r, -0.32), out(b, r, -0.32), out(b, (o * WIDE) / 2, -0.32), out(a, (o * WIDE) / 2, -0.32), DARK);
      // Where the land at the back is higher, a wall of brick holds it.
      if (o !== back) continue;
      const e = o * (WIDE / 2 + 0.02), high = (q: Station): number => { const [x, , z] = out(q, o * (WIDE / 2 + 0.3)); return surface(x, z, q.y) - q.y; }, A = high(a), B = high(b);
      if (bridge || Math.max(A, B) < 0.1) continue;
      const p = (q: Station, f: number, y: number): Vec => out(q, e + o * f, y);
      bricks(p(b, 0, -0.2), p(a, 0, -0.2), p(a, 0, Math.max(0, A) + 0.1), p(b, 0, Math.max(0, B) + 0.1), b.s, a.s);
      w.stone.quad(p(a, 0, Math.max(0, A) + 0.1), p(a, 0.3, Math.max(0, A) + 0.1), p(b, 0.3, Math.max(0, B) + 0.1), p(b, 0, Math.max(0, B) + 0.1), COPING);
    }
    for (const [q, o] of [[d.at(0), 1], [d.at(d.length), -1]] as const) w.stone.quad(out(q, (-o * WIDE) / 2, bed - 0.5), out(q, (o * WIDE) / 2, bed - 0.5), out(q, (o * WIDE) / 2, -0.3), out(q, (-o * WIDE) / 2, -0.3), DARK);
    yield;
  }
  for (const p of LANDINGS) { const d = new Deck(p); platform(w, d, { edges: [false, false], deep: 0.6 }); }
  // Beyond the platforms only the crack between the bed and the land is closed.
  {
    const l = UNDERGROUND.deck.stations.flatMap((q, i, all) => (i ? [UNDERGROUND.deck.at((all[i - 1].s + q.s) / 2), q] : [q])), close = (p: Vec, q: Vec, A: number, B: number): void => { for (const [a, b, c, d] of [[p, q, A, B], [q, p, B, A]] as const) stones.quad([a[0], Math.min(a[1], c) - 0.05, a[2]], [b[0], Math.min(b[1], d) - 0.05, b[2]], [b[0], Math.max(b[1], d) + 0.03, b[2]], [a[0], Math.max(a[1], c) + 0.03, a[2]], SIDE); };
    for (const o of [-1, 1]) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]].map((q) => out(q, o * 3.7)), g = (q: Station): number => { const [x, y, z] = out(q, o * 3.75); return surface(x, z, y); }, m = out(UNDERGROUND.deck.at((l[i - 1].s + l[i].s) / 2), o * 4.5); if (!platforms.some((d) => d.find(m[0], m[2], 0.1)) && street.find(m[0], m[2]) === undefined) close(a, b, g(l[i - 1]), g(l[i])); }
    for (const [q, f] of [[l[0], -0.05], [l[l.length - 1], 0.05]] as const) for (let k = 0; k < 4; k++) { const [a, b] = [k, k + 1].map((n) => out(q, -3.7 + n * 1.85)), g = (p: Vec): number => surface(p[0] + q.dx * f, p[2] + q.dz * f, p[1]); close(a, b, g(a), g(b)); }
  }
  yield;

  // Walls of brick on both sides of the street, up to the bridge where that lies on them.
  for (const side of [LEFT, RIGHT]) {
    const o = Math.sign(side), [from, to] = o < 0 ? [WALLED[0] - 0.2, WALLED[1] + 2] : [0, street.length], tops: Vec[] = [], end = (): void => {
      if (tops.length > 2) railing(w, new Deck({ name: '', line: tops.map(([x, y, z]) => [x, z, y]), half: [0, 0], beam: 0 }), 'bars', () => 0);
      tops.length = 0;
    };
    let last: ReturnType<typeof brow> & { s: number } | undefined;
    for (let k = 0, n = Math.ceil(to - from); k <= n; k++) {
      const s = from + ((to - from) * k) / n, q = { ...brow(side, s), s }; if (k % 24 === 23) yield;
      if (q.top - q.foot < 0.55) { end(); last = undefined; continue; }
      if (last) {
        const [a, b] = o > 0 ? [last, q] : [q, last], A = street.at(a.s), B = street.at(b.s), up = a.under === b.under ? [a.top, b.top] : Array(2).fill(Math.max(a.top, b.top)) as number[], p = (S: Station, f: number, y: number): Vec => { const [x, , z] = out(S, side + o * f); return [x, y, z]; };
        bricks(p(B, 0, b.foot - 0.5), p(A, 0, a.foot - 0.5), p(A, 0, up[0]), p(B, 0, up[1]), b.s, a.s);
        if (!a.under && !b.under) {
          const low = (S: Station, y: number): number => { const [x, , z] = out(S, side + o * 0.4); return Math.min(y - 0.3, surface(x, z, S.y) - 0.4) - (a.stairs || b.stairs ? 0.8 : 0); };
          for (const [f, c, h] of [[-0.04, COPING, 0.12]] as const) { w.stone.quad(p(B, f, b.top - h), p(A, f, a.top - h), p(A, f, a.top), p(B, f, b.top), c); w.stone.quad(p(A, f, a.top), p(A, 0.32, a.top), p(B, 0.32, b.top), p(B, f, b.top), c); w.stone.quad(p(A, f, a.top - h), p(B, f, b.top - h), p(B, 0, b.top - h), p(A, 0, a.top - h), DARK); }
          bricks(p(A, 0.32, low(A, a.top)), p(B, 0.32, low(B, b.top)), p(B, 0.32, b.top), p(A, 0.32, a.top), a.s, b.s);
        }
      }
      if (!q.under && !q.stairs && q.top - q.foot > 1.5) { const [x, , z] = out(street.at(s), side + o * 0.16); tops.push([x, q.top, z]); } else end();
      last = q;
    }
    end();
  }
  // Where the tracks go on there is only an edge of stone.
  for (const side of [-1, 1]) for (let s = 0, d = BEYOND.deck; s < d.length; s++) {
    const [a, b] = side > 0 ? [d.at(s), d.at(Math.min(d.length, s + 1))] : [d.at(Math.min(d.length, s + 1)), d.at(s)], foot = (q: Station): number => (side < 0 ? -q.l : q.r), high = (q: Station): number => { const [x, , z] = out(q, foot(q) + side * 0.02); return Math.max(0, surface(x, z, q.y) - q.y) + 0.03; };
    w.stone.quad(out(b, foot(b) - side * 0.12, -0.02), out(a, foot(a) - side * 0.12, -0.02), out(a, foot(a) + side * 0.06, high(a)), out(b, foot(b) + side * 0.06, high(b)), COPING);
  }
  // Elsewhere on the left the land begins with a little bank. Where one comes to the southern stairs, and beside all stairs, low walls hold it.
  for (let s = 0; s < street.length; s++) {
    if (s > 50 && s < WALLED[1] - 0.6) continue;
    const a = street.at(Math.min(street.length, s + 1)), b = street.at(s), up = (q: Station): number => { const [x, , z] = out(q, -q.l - 0.02); return FORECOURT.deck.find(x, z) ? 0 : surface(x, z, q.y) - q.y; }, A = up(a), B = up(b), p = (q: Station, o: number, y: number): Vec => out(q, -q.l - o, y), at = grass.count;
    if (s > 106 && s < 115) { w.stone.quad(p(b, -0.12, -0.02), p(a, -0.12, -0.02), p(a, 0.06, Math.max(0, A) + 0.03), p(b, 0.06, Math.max(0, B) + 0.03), COPING); continue; } // where paths cross it
    for (const v of [p(b, -0.3, -0.02), p(a, -0.3, -0.02), p(a, 0.06, Math.max(0, A) + 0.05), p(b, 0.06, Math.max(0, B) + 0.05)]) grass.vertex(...v, -a.dz * 0.5, 0.85, a.dx * 0.5, [235, 235, 235]);
    grass.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  yield;
  /** A wall of brick between two places in a cutting, up to the land behind; seen from `a` the land is on the right. */
  const hold = (a: readonly [x: number, z: number, foot: number], b: readonly [x: number, z: number, foot: number], u: number): void => {
    // In short pieces, and only where no other cutting goes on behind.
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]), many = Math.round(far / 0.3); if (many > 1) { const at = (k: number): [number, number, number] => [0, 1, 2].map((i) => a[i] + ((b[i] - a[i]) * k) / many) as [number, number, number]; for (let k = 0; k < many; k++) hold(at(k), at(k + 1), u + (far * k) / many); return; }
    const [mx, mz] = [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / (far || 1)) * 0.12, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / (far || 1)) * 0.12]; if (CUTS.some((c) => c.deck.find(mx, mz)) || [a, b].some((q) => street.find(q[0], q[1], 0.3))) return;
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = -(b[1] - a[1]) / n, oz = (b[0] - a[0]) / n, high = (q: typeof a): number => Math.max(q[2], surface(q[0] + ox * 0.05, q[1] + oz * 0.05, q[2])) + 0.12, A = high(a), B = high(b), p = (q: typeof a, o: number, y: number): Vec => [q[0] + ox * o, y, q[1] + oz * o];
    if (Math.max(A - a[2], B - b[2]) < 0.14) return;
    bricks(p(b, 0, b[2] - 0.4), p(a, 0, a[2] - 0.4), p(a, 0, A), p(b, 0, B), u + n, u);
    bricks(p(a, 0.25, A - 0.9), p(b, 0.25, B - 0.9), p(b, 0.25, B), p(a, 0.25, A), u, u + n);
    w.stone.quad(p(a, -0.03, A), p(a, 0.28, A), p(b, 0.28, B), p(b, -0.03, B), COPING); w.stone.quad(p(b, -0.03, B - 0.1), p(a, -0.03, A - 0.1), p(a, -0.03, A), p(b, -0.03, B), COPING);
  };
  /** Along one side of a cutting. */
  const beside = (c: Cut, side: -1 | 1): void => {
    const n = Math.round(c.deck.length * 2), l = Array.from({ length: n + 1 }, (_, i) => c.deck.at((c.deck.length * i) / n)), foot = (q: Station): [number, number, number] => { const [x, y, z] = out(q, side < 0 ? -q.l : q.r); return [x, z, y]; }, rail: Vec[] = [];
    for (let i = 1; i < l.length; i++) {
      const [a, b] = side > 0 ? [foot(l[i - 1]), foot(l[i])] : [foot(l[i]), foot(l[i - 1])]; hold(a, b, side > 0 ? l[i - 1].s : -l[i].s);
      if (i % 3) continue;
      const q = l[i], [x, y, z] = out(q, side < 0 ? -q.l - 0.12 : q.r + 0.12), g = surface(x, z, y); if (g - y > 1.3 && !CUTS.some((k) => k.deck.find(x, z))) rail.push([x, g + 0.12, z]);
    }
    if (rail.length > 1) railing(w, new Deck({ name: '', line: rail.map(([x, y, z]) => [x, z, y]), half: [0, 0], beam: 0 }), 'bars', () => 0);
  };
  {
    const c = FORECOURT.deck, l = c.stations, foot = (q: Station, o: number): [number, number, number] => { const [x, y, z] = out(q, o); return [x, z, y]; };
    for (let i = 1; i < l.length; i++) hold(foot(l[i], -l[i].l), foot(l[i - 1], -l[i - 1].l), -l[i].s);
    for (let o = 0; o < 4; o++) hold(foot(l[0], -2.65 + o * 1.325), foot(l[0], -2.65 + (o + 1) * 1.325), o);
    hold(foot(l[l.length - 1], 2.65), foot(l[l.length - 1], -2.65), 0);
  }
  yield;
  // Something dark under the floors of the cuttings, or the sky would show in the hairlines between their pieces.
  sills(w, PROBLEMVEIEN); sills(w, BEYOND);
  for (const c of [PROBLEMVEIEN, BEYOND, FORECOURT, TYRIHANSVEIEN]) { const l = c.deck.stations; for (let i = 1; i < l.length; i++) w.stone.quad(out(l[i - 1], -l[i - 1].l, -0.12), out(l[i - 1], l[i - 1].r, -0.12), out(l[i], l[i].r, -0.12), out(l[i], -l[i].l, -0.12), SIDE); }
  // A light band in the long wall, and ivy that hangs down over it beyond the bridge.
  const crest = Array.from({ length: Math.floor(street.length) + 1 }, (_, s) => brow(RIGHT, s)); yield;
  for (let s = 8; s < 100; s += 1) {
    const a = street.at(s), b = street.at(s + 1), y = (q: Station): number => q.y + 2.15, p = (q: Station, h: number): Vec => { const [x, , z] = out(q, RIGHT - 0.015); return [x, y(q) + h, z]; };
    if (Math.min(crest[s].top, crest[s + 1].top) > y(a) + 0.4) w.stone.quad(p(b, 0), p(a, 0), p(a, 0.14), p(b, 0.14), COPING);
  }
  for (let i = 0; i < 560; i++) {
    const r = (k: number): number => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, s = 89.5 + r(1) * 27, q = street.at(s), m = Math.floor(s), b = crest[m], c = crest[m + 1], f1 = s - m, high = b.top + (c.top - b.top) * f1, h = high - q.y; if (b.under || c.under || h < 1) continue;
    const deep = r(2) ** 2 * Math.min(2.4, h * 0.6), y = high + 0.16 - deep, f = 0.06 + r(3) * 0.16, size = 0.2 + r(4) * 0.22, tilt = (r(5) - 0.5) * 0.5, p = (g: number, u: number, e: number): Vec => { const [x, , z] = out(q, RIGHT - f - e); return [x + q.dx * g, y + u, z + q.dz * g]; };
    w.stone.quad(p(size, -size + tilt * size, 0.1), p(-size, -size - tilt * size, 0.1), p(-size, size * 0.8, 0), p(size, size * 0.8, 0), IVY[i % 4]);
  }
  yield;

  // ---------- stairs ----------
  for (const c of FLIGHTS) { for (const side of [-1, 1] as const) beside(c, side); yield; }
  const foot = (q: Station, o: number): [number, number, number] => { const [x, y, z] = out(q, o); return [x, z, y]; };
  for (const c of [FLIGHTS[0], FLIGHTS[2]]) { const q = c.deck.at(c.deck.length); hold(foot(q, q.r), foot(q, -q.l), 0); }
  // The landings lie a little in the ground, too.
  for (const [n, p] of LANDINGS.entries()) { const d = new Deck(p), [a, b] = [d.at(0), d.at(d.length)], o = n ? -1 : 1, w2 = a.r, m = d.at(d.length / 2), side = (q: Station, r: Station): void => { if (o > 0) hold(foot(q, w2), foot(r, w2), q.s); else hold(foot(r, -w2), foot(q, -w2), q.s); }; side(a, m); side(m, b); hold(foot(b, w2), foot(b, -w2), 0); hold(foot(a, -w2), foot(a, w2), 0); }
  for (const [n, plan] of STAIRS.entries()) {
    const d = new Deck(plan), y0 = d.at(0).y, rise = d.at(d.length).y - y0, count = Math.round(rise / 0.163), up = rise / count, at: number[] = [0];
    for (let s = 0, k = 1; s < d.length && k <= count; s += 0.04) if (d.at(s).y - y0 >= k * up - up * 0.5) { at.push(s); k++; }
    at.push(d.length);
    const [left, right] = FLIGHTS[n].deck.half(0), level = (q: Station, o: number, y: number): Vec => { const p = out(q, o); return [p[0], y, p[2]]; };
    for (let k = 0; k + 1 < at.length; k++) {
      const a = d.at(at[k]), b = d.at(at[k + 1]), y = y0 + k * up + 0.01;
      w.stone.quad(level(a, -left, y), level(a, right, y), level(b, right, y), level(b, -left, y), STEP);
      if (!k) continue;
      w.stone.quad(level(a, -left, y - up), level(a, right, y - up), level(a, right, y), level(a, -left, y), DARK);
      const e = d.at(at[k] + 0.06); w.paint.quad(level(a, -left, y + 0.004), level(a, right, y + 0.004), level(e, right, y + 0.004), level(e, -left, y + 0.004), NOSE);
    }
    // A handrail on both sides.
    for (const o of [-left + 0.1, right - 0.1]) {
      const l = cut(d, n % 2 ? 2 : 0.4, d.length - (n % 2 ? 1.4 : 2.8)); for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; w.steel.quad(out(a, o + 0.03, 0.9), out(b, o + 0.03, 0.9), out(b, o + 0.03, 0.96), out(a, o + 0.03, 0.96), STEEL); w.steel.quad(out(b, o - 0.03, 0.9), out(a, o - 0.03, 0.9), out(a, o - 0.03, 0.96), out(b, o - 0.03, 0.96), STEEL); w.steel.quad(out(a, o - 0.03, 0.96), out(a, o + 0.03, 0.96), out(b, o + 0.03, 0.96), out(b, o - 0.03, 0.96), STEEL); w.steel.post(...out(a, o), 0.02, 0.93, STEEL, 4); }
    }
    yield;
  }

  // ---------- on the platforms ----------
  for (const p of FENCES) {
    const d = new Deck(p), l = d.stations, pane = (a: Station, b: Station, lo: number, hi: number, t: number, c: RGB): void => { w.steel.quad(out(a, t, lo), out(b, t, lo), out(b, t, hi), out(a, t, hi), c); w.steel.quad(out(b, -t, lo), out(a, -t, lo), out(a, -t, hi), out(b, -t, hi), c); w.steel.quad(out(a, -t, hi), out(a, t, hi), out(b, t, hi), out(b, -t, hi), c); };
    for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; pane(a, b, 0.14, 1, 0.012, PANEL); pane(a, b, 1.05, 1.12, 0.035, STEEL); w.steel.box(...out(a, 0), a.dx, a.dz, 0.06, 1.06, 0.06, STEEL); }
  }
  yield;
  for (const [n, d] of platforms.entries()) {
    const back = n ? -1 : 1, number = (n + 1) as 1 | 2, roof = new Deck(ROOFS[n]), gap = GAPS[number], at = (s: number, o: number): Station => { const q = d.at(s); return { ...q, x: q.x - q.dz * o, z: q.z + q.dx * o }; };
    // The roof: two white wings that rise from a gutter in the middle, on slim posts and pillars of brick.
    const l = roof.stations, wing = [[-1.85, 0.34], [0.35, 0], [1.85, 0.26]] as const;
    for (let i = 1; i < l.length; i++) for (let k = 1; k < 3; k++) {
      const a = l[i - 1], b = l[i], [[o0, y0], [o1, y1]] = back > 0 ? [wing[k - 1], wing[k]] : [[-wing[k][0], wing[k][1]], [-wing[k - 1][0], wing[k - 1][1]]];
      w.steel.quad(out(a, o0, y0 + 0.1), out(a, o1, y1 + 0.1), out(b, o1, y1 + 0.1), out(b, o0, y0 + 0.1), ROOFING); w.steel.quad(out(a, o1, y1 - 0.04), out(a, o0, y0 - 0.04), out(b, o0, y0 - 0.04), out(b, o1, y1 - 0.04), ROOFING);
      if (Math.abs(o1) > 1) w.steel.quad(out(a, o1, y1 - 0.04), out(b, o1, y1 - 0.04), out(b, o1, y1 + 0.1), out(a, o1, y1 + 0.1), STEEL);
      if (Math.abs(o0) > 1) w.steel.quad(out(b, o0, y0 - 0.04), out(a, o0, y0 - 0.04), out(a, o0, y0 + 0.1), out(b, o0, y0 + 0.1), STEEL);
      if (i === 1) w.steel.quad(out(a, o0, y0 - 0.04), out(a, o1, y1 - 0.04), out(a, o1, y1 + 0.1), out(a, o0, y0 + 0.1), STEEL);
      if (i === l.length - 1) w.steel.quad(out(b, o1, y1 - 0.04), out(b, o0, y0 - 0.04), out(b, o0, y0 + 0.1), out(b, o1, y1 + 0.1), STEEL);
    }
    const [from] = [0.9], many = 4, step = (roof.length - 2 * from) / (many - 1), start = on(d, PLATFORMS[n].line, [l[0].x, l[0].z]);
    for (let k = 0; k < many; k++) {
      const s = start + from + k * step, q = at(s, back * 0.35), [hx, hz] = [0.2, 0.55], c = (o: number, f: number, y: number): Vec => { const [x, , z] = out(q, o * hx); return [x + q.dx * f * hz, q.y + y, z + q.dz * f * hz]; };
      if (s > gap[0] - 0.6 && s < gap[1] + 0.6) { w.steel.post(q.x, q.y, q.z, 0.06, ROOF, STEEL, 8); continue; } // where the stairs come up there is no room for a pillar
      for (const [a, b, u] of [[[-1, -1], [1, -1], hx], [[1, -1], [1, 1], hz], [[1, 1], [-1, 1], hx], [[-1, 1], [-1, -1], hz]] as const) bricks(c(a[0], a[1], 0), c(b[0], b[1], 0), c(b[0], b[1], 2.5), c(a[0], a[1], 2.5), 0, 2 * u);
      w.stone.box(q.x, q.y + 2.5, q.z, q.dx, q.dz, 0.5, 0.1, 1.2, COPING);
      for (const f of [-0.35, 0.35]) w.steel.post(q.x + q.dx * f, q.y + 2.6, q.z + q.dz * f, 0.045, ROOF - 2.6, STEEL, 6);
    }
    for (const t of [0.2, 0.5, 0.8]) { const q = roof.at(roof.length * t), [x, y, z] = out(q, -back * 0.5, 0.08); w.steel.box(x, y, z, q.dx, q.dz, 0.16, 0.09, 1.6, STEEL); w.lamp.box(x, y - 0.02, z, q.dx, q.dz, 0.1, 0.03, 1.5, WHITE); lamps.add(x, y - 0.05, z, { power: 0.8, reach: 1.3, kind: Kind.own }); }
    for (const t of [0.17, 0.5]) bench(set, at(start + roof.length * t, 0), back * 1.2);
    bin(set, d.at(start - 1.5), back * 1.4); bin(set, d.at(start + roof.length + 3), back * 1.4);
    for (const s of [6, 20, 34, 48, 82, 96, 109]) post(set, d.at(Math.min(s, d.length - 2)), back * 1.5);
    for (const s of [28, 90]) name(set, boards, 'Forskningsparken', d.at(s), back * 1.55);
    const s = start + (n ? 3 : 4), q = at(s, -back * 0.4); boards.add(n ? '2  Ullevål stadion' : '1  Sentrum', q.x, q.y + 2.95, q.z, -q.dz, q.dx, 2, 0.38); for (const o of [-0.8, 0.8]) w.steel.post(...out(q, o, 3.1), 0.015, 0.55, STEEL, 3);
    yield;
  }
  for (const s of [60.5, 102.5]) post(set, street.at(s), LEFT - 2.75, 4.6); // beside the stairs
  // By the street: the sign of the underground and the name at the foot of both stairs, and a kiosk in the wall under the southern ones.
  for (const [s, f] of [[56.2, 1], [108.2, -1]] as const) { const q = street.at(s); roundel(set, boards, q, LEFT + 0.15); const r = street.at(s + f * 4.2); boards.add('Forskningsparken', ...((v: Vec) => [v[0], v[1], v[2]] as const)(out(r, LEFT + 0.06, 1.5)), r.dx, r.dz, 2.2, 0.41); }
  {
    const p = (s: number, y: number, f = 0.02): Vec => { const q = street.at(s); return out(q, LEFT + f, y); }, pane = (m: Mesher, a: number, b: number, lo: number, hi: number, c: RGB, f: number): void => m.quad(p(a, lo, f), p(b, lo, f), p(b, hi, f), p(a, hi, f), c);
    pane(w.steel, 66, 71.2, 0.05, 2.5, DOOR, 0.02); pane(glass, 66.15, 67.2, 0.25, 2.35, PANE, 0.03); for (const a of [67.4, 68.7, 70]) pane(glass, a, a + 1.12, 0.75, 2.35, PANE, 0.03);
    w.steel.quad(p(66, 2.5, 0.8), p(71.2, 2.5, 0.8), p(71.2, 2.95, 0.02), p(66, 2.95, 0.02), AWNING); w.steel.quad(p(71.2, 2.5, 0.8), p(66, 2.5, 0.8), p(66, 2.94, 0.02), p(71.2, 2.94, 0.02), AWNING);
    const q = street.at(68.6), [x, y, z] = out(q, LEFT + 0.06, 3.2); boards.add('Kiosk', x, y, z, q.dx, q.dz, 1.6, 0.3); lamps.add(...out(q, LEFT + 0.9, 2.4), { power: 0.6, reach: 1, kind: Kind.own });
  }
  // Lamps under the bridge over the path, the platforms of the tram and the road, and what the wires hang from.
  for (const [o, list] of [[-7, [75, 81, 87]], [4.2, [75, 81, 87]], [11.4, [73, 79, 85]]] as const) for (const s of list) { const q = street.at(s), [x, , z] = out(q, o), y = soffit(x, z); if (y === undefined) continue; w.steel.box(x, y - 0.09, z, q.dx, q.dz, 0.3, 0.1, 1.1, STEEL); w.lamp.box(x, y - 0.11, z, q.dx, q.dz, 0.2, 0.03, 1, WHITE); lamps.add(x, y - 0.14, z, { kind: Kind.tunnel, power: 1.1 }); }
  for (const id of [14, 171]) {
    const p = net.edges[id].p;
    for (let i = 2, since = 5; i < p.length; i += 2) {
      if (Math.abs(p[i] + 388) > 20 || Math.abs(p[i + 1] + 2813) > 20) continue;
      const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], d = Math.hypot(dx, dz) || 1, y = soffit(p[i], p[i + 1], -0.3); since += d;
      if (y === undefined || since < 5) continue;
      since = 0; w.steel.box(p[i], y - 0.05, p[i + 1], dx / d, dz / d, 0.7, 0.06, 0.12, STEEL); w.steel.box(p[i], y - 0.12, p[i + 1], dx / d, dz / d, 0.08, 0.08, 0.16, BROWN);
    }
  }
  yield;

  // ---------- out along the tracks ----------
  drawCut(w, stones, TYRIHANSVEIEN); yield; drawDeck(w, small, ground);
  yield;
  const [a, b] = spots.map((p) => on(middle, MIDDLE, p)), [c, e] = gap.map((p) => on(middle, MIDDLE, p));
  for (const [from, till] of [[0, c], [e, a], [b, middle.length]] as const) {
    const l = cut(middle, from, till);
    for (const o of [-1, 1]) {
      let last: { q: Station; foot: number; low: number } | undefined; const TOP = -0.88, OUT = 4.6;
      for (let i = 0; i < l.length; i++) {
        const q = l[i]; let foot = OUT, low = TOP; // where a slope of 1 : 1.6 reaches the land
        while (foot < 16) { const [x, , z] = out(q, o * foot), g = ground(x, z) - q.y; if (g > low - 0.1) break; foot += 0.5; low -= 0.5 / 1.6; }
        if (last && (foot > OUT || last.foot > OUT)) {
          const [A, B] = o > 0 ? [last, { q, foot, low }] : [{ q, foot, low }, last], at = grass.count, nx = -q.dz * o * 0.53, nz = q.dx * o * 0.53;
          for (const p of [out(B.q, o * OUT, TOP), out(A.q, o * OUT, TOP), out(A.q, o * A.foot, A.low - 0.2), out(B.q, o * B.foot, B.low - 0.2)]) { const t = 228 + 27 * Math.abs(Math.sin(p[0] * 12.9 + p[2] * 78.2)); grass.vertex(...p, nx, 0.85, nz, [t, t, t]); }
          grass.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
        }
        // By the small bridge it ends steeply.
        if (foot > 7 && ((i === 0 && from === e) || (i === l.length - 1 && till === c))) { const f = from === e ? 1 : -1, p = (r: number, y: number): Vec => out(q, o * r, y), four = [p(4.2, low - 1.5), p(foot, low - 1.5), p(foot, low - 0.2), p(4.2, -BED)] as const; if (o * f > 0) grass.quad(four[0], four[1], four[2], four[3], [215, 215, 215]); else grass.quad(four[1], four[0], four[3], four[2], [215, 215, 215]); }
        last = { q, foot, low }; if (i % 40 === 39) yield;
      }
      yield;
    }
  }
  return { works: w, stones, brick, grass, glass, boards };
}
