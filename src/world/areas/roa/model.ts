import { lamps } from '../../../shade/lamps';
import { drawCut } from '../../cuts/model';
import { Works } from '../../decks/model';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { FLIGHTS } from './land';
import { ASIDE, ASIDE_HALF, BACK, COURT, EDGE, FLOOR, INNER, LOW, NORTH, NORTH_EAST, PASSAGE, PLATFORM, RAILS, SHELTERS, SOUTH, SQUARE, STAIR, STAIRS, STEPS, STONES, TERRACES, UP, UP_HALF, WIDE, coping, hold, parapet, ramp, spot, way } from './plan';

/** Røa station in shapes, told in the measures of plan.ts: `s` along the line, `d` to its right (south), `y` up. */
export interface Built { works: Works; /** What lies open to the snow: copings, edges, roofs. */ top: Mesher; glass: Mesher; leaf: Mesher; /** Panes one sees through. */ clear: Mesher; /** The way under the path, lit by its own lamps. */ inner: Mesher; signs: Sign[] }
/** A piece of writing or a poster: its row in the picture that writing.ts paints, and its corners from the lower left. */
export interface Sign { row: number; at: readonly [Vec, Vec, Vec, Vec] }
export const CORNER = [-4700, -3150] as const;
export const make = (): Built => ({ works: new Works(...CORNER), top: new Mesher(...CORNER), glass: new Mesher(...CORNER), clear: new Mesher(...CORNER), leaf: new Mesher(...CORNER), inner: new Mesher(...CORNER), signs: [] });

type Along = number | ((s: number) => number);
const get = (f: Along, s: number): number => (typeof f === 'number' ? f : f(s));
export const v = (s: number, d: number, y: number): Vec => { const [x, z] = spot(s, d); return [x, y, z]; };
const cuts = (s0: number, s1: number, step: number): number[] => { const n = Math.max(1, Math.ceil((s1 - s0) / step - 1e-6)); return Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n); };
/** A wall's face along the line, looking to the right (1) or to the left (-1); `tint` may change from piece to piece. */
export const face = (m: Mesher, s0: number, s1: number, d: Along, y0: Along, y1: Along, look: 1 | -1, c: RGB | ((i: number) => RGB), step = 3): void => {
  const l = cuts(s0, s1, step);
  for (let i = 1; i < l.length; i++) { const [a, b] = look > 0 ? [l[i - 1], l[i]] : [l[i], l[i - 1]]; m.quad(v(a, get(d, a), get(y0, a)), v(b, get(d, b), get(y0, b)), v(b, get(d, b), get(y1, b)), v(a, get(d, a), get(y1, a)), typeof c === 'function' ? c(i) : c); }
};
/** What lies flat between two lines, seen from above (or from below), d0 to the left of d1. */
export const flat = (m: Mesher, s0: number, s1: number, d0: Along, d1: Along, y: Along, c: RGB, down = false, step = 3): void => {
  const l = cuts(s0, s1, step);
  for (let i = 1; i < l.length; i++) { const [a, b] = down ? [l[i], l[i - 1]] : [l[i - 1], l[i]]; m.quad(v(a, get(d1, a), get(y, a)), v(b, get(d1, b), get(y, b)), v(b, get(d0, b), get(y, b)), v(a, get(d0, a), get(y, a)), c); }
};
/** A face across the line, looking on along it (1) or back (-1). */
export const across = (m: Mesher, s: number, d0: number, d1: number, y0: number, y1: number, look: 1 | -1, c: RGB): void => { const [a, b] = look > 0 ? [d1, d0] : [d0, d1]; m.quad(v(s, a, y0), v(s, b, y0), v(s, b, y1), v(s, a, y1), c); };
export const box = (m: Mesher, s0: number, s1: number, d0: number, d1: number, y0: Along, y1: Along, c: RGB, top: Mesher | undefined = m, tc = c, under = false): void => {
  face(m, s0, s1, d1, y0, y1, 1, c); face(m, s0, s1, d0, y0, y1, -1, c); across(m, s0, d0, d1, get(y0, s0), get(y1, s0), -1, c); across(m, s1, d0, d1, get(y0, s1), get(y1, s1), 1, c);
  if (top) flat(top, s0, s1, d0, d1, y1, tc); if (under) flat(m, s0, s1, d0, d1, y0, c, true);
};
/** The same number between 0 and 1 for the same place. */
const chance = (n: number): number => { const f = Math.sin(n * 91.7 + 13.1) * 43758.5453; return f - Math.floor(f); };

const CONCRETE = '#a3a099', PLAIN = rgb('#ffffff'), CON = rgb(CONCRETE), SHADE = rgb('#8b8982'), RIB = rgb('#b1aea6'), COPE = rgb('#bab7af'), JOINT = rgb('#6d6b66'), NOSE = rgb('#6a6863'), STEP = rgb('#aeaba3');
const EDGING = rgb('#b4b1a8'), GROOVE = rgb('#96938b'), YELLOW = rgb('#d79a2b'), RED = rgb('#8c241d'), REDS = rgb('#741c17'), TIMBER = rgb('#7c4130'), BOARDS = rgb('#6f211b'), BOARDS2 = rgb('#7d2a22'), DARK = rgb('#2c3033'), WOOD = rgb('#54382a'), ROOF = rgb('#53585b'), POST = rgb('#8497a2'), STEEL = rgb('#9aa1a4'), BENCH = rgb('#a08a6c'), BLUE = rgb('#1c4f9c'), PAPER = rgb('#dfe4e4'), MAP = rgb('#a9c3cf'), LIGHT = PLAIN;
const tinted = (k: number): ((i: number) => RGB) => (i) => rgb(CONCRETE, 0.93 + 0.13 * chance(i * 3.7 + k));

// ---------- walls ----------
/** Raised strips on a wall, as cast in it: about every half metre, each begun and ended at a height of its own. `look` is the way the wall faces. */
function ribs(m: Mesher, from: number, to: number, d: Along, low: Along, high: Along, look: 1 | -1, seed: number, every = 0.56): void {
  for (let s = from + 0.3, i = 0; s < to - 0.2; s += every, i++) {
    const a = get(low, s) + 0.3 + 0.5 * chance(seed + i), b = get(high, s) - 0.18 - 0.75 * chance(seed + 50 + i * 1.7); if (b - a < 0.4) continue;
    const at = get(d, s), out = at + 0.055 * look, w = 0.048, [p, q] = look > 0 ? [at, out] : [out, at];
    face(m, s - w, s + w, out, a, b, look, RIB, 9); across(m, s - w, p, q, a, b, -1, SHADE); across(m, s + w, p, q, a, b, 1, SHADE); flat(m, s - w, s + w, p, q, b, RIB);
  }
}
/** A stone on top of a wall. */
const cope = ({ works, top }: Built, s0: number, s1: number, d0: Along, d1: Along, y: Along, high = 0.11): void => {
  const a = (s: number): number => get(d0, s) - 0.05, b = (s: number): number => get(d1, s) + 0.05, low = (s: number): number => get(y, s) - high;
  flat(top, s0, s1, a, b, y, COPE, false, 1.5); face(works.stone, s0, s1, b, low, y, 1, COPE, 1.5); face(works.stone, s0, s1, a, low, y, -1, COPE, 1.5); flat(works.stone, s0, s1, a, b, low, SHADE, true, 1.5);
  across(works.stone, s0, a(s0), b(s0), low(s0), get(y, s0), -1, COPE); across(works.stone, s1, a(s1), b(s1), low(s1), get(y, s1), 1, COPE);
};
/** The wavy red fence of steel sheets, with a rail on top. */
function fence(m: Mesher, s0: number, s1: number, d: Along, y0: number, y1: number): void {
  const wave = 0.24, n = Math.max(1, Math.round((s1 - s0) / wave));
  for (let i = 0; i < n; i++) {
    const a = s0 + ((s1 - s0) * i) / n, h = (s1 - s0) / n / 2, p = [a, a + h * 0.8, a + h, a + h * 1.8, a + 2 * h], o = [0.03, 0.03, -0.03, -0.03, 0.03];
    for (let k = 1; k < 5; k++) { const A = [p[k - 1], get(d, p[k - 1]) + o[k - 1]], B = [p[k], get(d, p[k]) + o[k]], c = k === 1 ? RED : REDS; m.quad(v(A[0], A[1], y0), v(B[0], B[1], y0), v(B[0], B[1], y1), v(A[0], A[1], y1), c); m.quad(v(B[0], B[1], y0), v(A[0], A[1], y0), v(A[0], A[1], y1), v(B[0], B[1], y1), c); }
  }
  for (let k = 0, l = cuts(s0, s1, 3); k + 1 < l.length; k++) box(m, l[k], l[k + 1], get(d, l[k]) - 0.045, get(d, l[k]) + 0.045, y1 - 0.02, y1 + 0.04, REDS);
}
/** Black bars on top of a wall, as tall as a parapet. */
function bars(m: Mesher, s0: number, s1: number, d: Along, foot: Along, up = 1.05): void {
  const n = Math.round((s1 - s0) / 0.14), at = (s: number, y: number): Vec => v(s, get(d, s), get(foot, s) + y);
  for (const y of [0.12, up]) { const o = 0.022; face(m, s0, s1, (s) => get(d, s) + o, (s) => get(foot, s) + y - 0.03, (s) => get(foot, s) + y, 1, DARK); face(m, s0, s1, (s) => get(d, s) - o, (s) => get(foot, s) + y - 0.03, (s) => get(foot, s) + y, -1, DARK); flat(m, s0, s1, (s) => get(d, s) - o, (s) => get(d, s) + o, (s) => get(foot, s) + y, DARK); }
  for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n, main = i % 14 === 0; m.post(...at(s, main ? -0.1 : 0.12), main ? 0.028 : 0.009, main ? up + 0.1 : up - 0.12, DARK, main ? 5 : 3); }
}
/** A round handrail along a line of [s, y] beside a wall. */
function handrail(m: Mesher, l: readonly (readonly [s: number, y: number])[], d: number, hang: number): void {
  for (let i = 1; i < l.length; i++) { const [a, ya] = l[i - 1], [b, yb] = l[i], y = (s: number): number => ya + ((yb - ya) * (s - a)) / (b - a); for (const o of [1, -1] as const) face(m, a, b, d + 0.022 * o, (s) => y(s) - 0.045, y, o, DARK, 9); flat(m, a, b, d - 0.022, d + 0.022, y, DARK, false, 9); }
  for (const [s, y] of l) { const [p, q] = hang > d ? [d, hang] : [hang, d]; box(m, s - 0.012, s + 0.012, p, q, y - 0.09, y - 0.06, DARK); }
}

function* walls(b: Built, ground: (s: number, d: number) => number): Generator<void> {
  const { works: w } = b, m = w.stone, front = -BACK, back = -INNER;
  // Between the north ramp and the platform.
  face(m, 7.45, 47, front, FLOOR - 0.05, (s) => coping(s) - 0.1, 1, tinted(1), 2.4); face(m, -0.4, 7.6, front, (s) => Math.min(148, flight(s) - 0.4), (s) => coping(s) - 0.1, 1, tinted(2), 2.4);
  face(m, -0.4, 47, back, (s) => ramp('north', s) - 0.1, (s) => coping(s) - 0.1, -1, tinted(3), 2.4); across(m, 47, back, front, FLOOR - 0.05, coping(47) - 0.1, 1, CON); across(m, -0.4, back, front, 148, coping(0) - 0.1, -1, CON);
  cope(b, -0.45, 47.05, back, front, coping); yield;
  ribs(m, 8.2, 46.4, front, FLOOR, coping, 1, 7); for (let s = 9.4; s < 46; s += 4.8) face(m, s, s + 0.02, front + 0.004, FLOOR, (q) => coping(q) - 0.12, 1, JOINT, 9); yield;
  // The south ramp's parapet, with the way to the court under it.
  const gap = [PASSAGE.s - PASSAGE.half, PASSAGE.s + PASSAGE.half], lintel = FLOOR + PASSAGE.clear;
  for (const [a, z, y] of [[7.45, gap[0], FLOOR - 0.05], [...gap, lintel], [gap[1], 49, FLOOR - 0.05]]) face(m, a, z, BACK, y, (s) => parapet(s) - 0.1, -1, tinted(a), 2.4);
  face(m, -0.4, 7.6, BACK, (s) => Math.min(148, flight(s) - 0.4), (s) => parapet(s) - 0.1, -1, tinted(5), 2.4); face(m, -0.4, 49, INNER, (s) => ramp('south', s) - 0.1, (s) => parapet(s) - 0.1, 1, tinted(6), 2.4);
  across(m, 49, BACK, INNER, FLOOR - 0.05, parapet(49) - 0.1, 1, CON); across(m, -0.4, BACK, INNER, 148, parapet(0) - 0.1, -1, CON); cope(b, -0.45, 49.05, BACK, INNER, parapet);
  handrail(w.steel, cuts(8.2, 48.6, 4).map((s): [number, number] => [s, ramp('south', s) + 0.95]), INNER + 0.09, INNER); handrail(w.steel, cuts(1, 46, 5).map((s): [number, number] => [s, ramp('north', s) + 0.95]), -INNER - 0.09, -INNER); yield;
  // The way in under the ramp, up to where the covered part begins.
  across(m, gap[0], BACK, SOUTH, FLOOR - 0.05, lintel + 0.6, 1, SHADE); across(m, gap[1], BACK, SOUTH, FLOOR - 0.05, lintel + 0.6, -1, SHADE); flat(m, gap[0], gap[1], BACK, SOUTH, lintel, CON, true); lamps.add(...v(PASSAGE.s, 9.6, lintel - 0.1), { power: 0.6, reach: 1 });
  // The high wall in the north, stepping down with the land, and the red fence on it.
  for (const [i, [from, to, concrete, top]] of TERRACES.entries()) {
    const a = i ? from : -0.4, d = (s: number): number => hold(Math.min(Math.max(s, a + 0.001), to - 0.001)), low = (s: number): number => (s < 50 ? ramp('north', s) : FLOOR) - 0.1;
    face(m, a, to, d, low, concrete, 1, tinted(i * 9), 2.4); face(m, a, to, (s) => d(s) - 0.35, (s) => ground(s, d(s) - 1.4) - 0.6, concrete, -1, CON); flat(b.top, a, to, (s) => d(s) - 0.35, d, concrete, COPE);
    const before = i ? TERRACES[i - 1] : undefined, after = TERRACES[i + 1]; if (!before || before[2] < concrete) across(m, a, d(a) - 0.35, d(a), before?.[2] ?? 147.8, concrete, -1, CON); if (!after || after[2] < concrete) across(m, to, d(to) - 0.35, d(to), after?.[2] ?? 144, concrete, 1, CON);
    if (i < TERRACES.length - 1) ribs(m, a, to, d, low, concrete, 1, 100 + i * 40); yield;
    fence(w.steel, a, to, (s) => d(s) - 0.2, concrete - 0.02, top); yield;
  }
  across(m, WIDE.to, -NORTH_EAST - 0.35, -BACK - 0.1, FLOOR - 0.1, 146.45, -1, CON); // where the platform is narrow again
  // The end of the north platform.
  box(m, PLATFORM.to, PLATFORM.to + 0.3, -BACK - 0.45, -EDGE - 0.2, STONES - 0.3, 146.3, CON, b.top, COPE);
  // Where the tunnel's floor meets the station's, and where the path comes on to the south ramp between its walls.
  box(m, -0.4, 0.3, -EDGE, EDGE, STONES - 0.3, STONES - 0.01, SHADE); face(m, 11, 14, SOUTH, (s) => ramp('south', s) - 0.15, (s) => ground(s, SOUTH + 0.1) + 0.01, -1, CON, 0.5);
  // And at the far end, where the stones go on a little higher in the land there.
  box(m, PLATFORM.to - 0.05, PLATFORM.to + 0.25, -BACK, EDGE + 0.1, STONES - 0.3, (s) => Math.max(STONES, ...[-3.4, 0, 3.4].map((d) => Math.min(RAILS - 0.05, ground(s + 0.4, d)))) + 0.005, SHADE);
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { const l = k * 2.9 + 0.28 * (k < 0 ? -(i + 1) : i), r = l + 0.28, p = PLATFORM.to + 0.02, y = (d: number): number => Math.max(STONES, ground(p + 0.1, d)) + 0.01; m.quad(v(p, l, STONES - 0.3), v(p, r, STONES - 0.3), v(p, r, y(r)), v(p, l, y(l)), SHADE); }
  // The end of the south one, where the path goes on: a kerb to the stones by the track, and the edge of the earth a little higher behind it.
  box(m, PLATFORM.to - 0.02, PLATFORM.to + 0.3, EDGE, BACK + 0.4, STONES - 0.3, FLOOR, CON, b.top, COPE);
  for (let d = EDGE + 0.6, w = 0.42; d < BACK + 0.35; d += w) { const p = PLATFORM.to, y = (o: number): number => Math.max(FLOOR, ground(p + 0.35, o) + 0.02); m.quad(v(p, d, FLOOR - 0.1), v(p, d + w, FLOOR - 0.1), v(p, d + w, y(d + w)), v(p, d, y(d)), CON); b.top.quad(v(p, d, y(d)), v(p, d + w, y(d + w)), v(p + 0.4, d + w, y(d + w)), v(p + 0.4, d, y(d)), COPE); }
  // The outer wall of the south ramp, the steps up to the path, and the wall behind the platform from there.
  const beside = (s: number): number => Math.max(ramp('south', Math.min(s, 49)) + 0.12, ground(s, SOUTH + 1.1) + 0.2), behind = (s: number): number => Math.max(FLOOR + 0.5, ground(s, BACK + 1.6) + 0.15);
  for (const [a, z] of [[-0.4, 11], [14, STEPS.to + 0.6]]) { face(m, a, z, SOUTH, (s) => ramp('south', s) - 0.1, beside, -1, tinted(a), 2.4); face(m, a, z, SOUTH + 0.3, (s) => ground(s, SOUTH + 1.1) - 0.6, beside, 1, CON, 2.4); cope(b, a, z, SOUTH, SOUTH + 0.3, (s) => beside(s) + 0.06, 0.09); }
  bars(w.steel, 14, STEPS.to + 0.6, SOUTH + 0.15, (s) => beside(s) + 0.06); bars(w.steel, 0, 11, SOUTH + 0.15, (s) => beside(s) + 0.06); yield;
  const e = PLATFORM.to; face(m, STEPS.to + 0.6, e, BACK + 0.1, FLOOR - 0.05, behind, -1, tinted(77), 2.4); face(m, STEPS.to + 0.6, e, BACK + 0.4, (s) => ground(s, BACK + 1.6) - 0.6, behind, 1, CON); cope(b, STEPS.to + 0.6, e, BACK + 0.1, BACK + 0.4, (s) => behind(s) + 0.06, 0.09); bars(w.steel, STEPS.to + 0.7, e, BACK + 0.25, (s) => behind(s) + 0.06);
  across(m, STEPS.to + 0.6, BACK, SOUTH, FLOOR - 0.05, STEPS.high, -1, CON); yield;
}

// ---------- stairs, ramps, platforms ----------
/** How high the slope of the stairs lies. */
const flight = (s: number): number => { let i = 1; while (i < STAIR.length - 1 && s > STAIR[i][0]) i++; const [a, ya] = STAIR[i - 1], [b, yb] = STAIR[i]; return ya + (yb - ya) * Math.max(0, Math.min(1, (s - a) / (b - a))); };
/** Steps between two heights along a line of points (each a place and its height), with dark edges. `half` is half their width. */
export function treads(b: Built, l: readonly (readonly [s: number, d: number, y: number])[], half: number): void {
  for (let i = 1; i < l.length; i++) {
    const [s0, d0, y0] = l[i - 1], [s1, d1, y1] = l[i], long = Math.hypot(s1 - s0, d1 - d0), n = Math.max(1, Math.round(Math.abs(y1 - y0) / 0.165)), us = (s1 - s0) / long, ud = (d1 - d0) / long, flatPart = Math.abs(y1 - y0) < 0.08;
    const at = (t: number, o: number, y: number): Vec => v(s0 + us * t - ud * o, d0 + ud * t + us * o, y), m = b.works.stone;
    if (flatPart) { b.top.quad(at(0, half, y0), at(long, half, y1), at(long, -half, y1), at(0, -half, y0), STEP); continue; }
    for (let k = 0; k < n; k++) {
      const a = (long * k) / n, z = (long * (k + 1)) / n, y = y0 + ((y1 - y0) * (k + 0.5)) / n, was = k ? y - (y1 - y0) / n : y0, up = y1 > y0;
      b.top.quad(at(a, half, y), at(z, half, y), at(z, -half, y), at(a, -half, y), STEP);
      const lip = up ? [a, a + 0.05] : [z - 0.05, z]; b.works.paint.quad(at(lip[0], half - 0.02, y + 0.006), at(lip[1], half - 0.02, y + 0.006), at(lip[1], 0.02 - half, y + 0.006), at(lip[0], 0.02 - half, y + 0.006), NOSE);
      if (up) m.quad(at(a, -half, was), at(a, half, was), at(a, half, y), at(a, -half, y), SHADE); else m.quad(at(a, half, y), at(a, -half, y), at(a, -half, was), at(a, half, was), SHADE);
      if (k === n - 1) { if (up) m.quad(at(z, -half, y), at(z, half, y), at(z, half, y1), at(z, -half, y1), SHADE); else m.quad(at(z, half, y1), at(z, -half, y1), at(z, -half, y), at(z, half, y), SHADE); }
    }
  }
}
function* stairs(b: Built): Generator<void> {
  const { stone: m, steel } = b.works, mid = (STAIRS.inner + STAIRS.outer) / 2, half = (STAIRS.outer - STAIRS.inner) / 2, first = STAIRS.inner - 0.55;
  for (const o of [-1, 1] as const) {
    treads(b, [[-0.4, o * mid, SQUARE], ...STAIR.map(([s, y]): [number, number, number] => [s, o * mid, y])], half + 0.02);
    // The parapet towards the tracks goes down with them, to a block at their foot.
    const top = (s: number): number => (s < 0.5 ? 149.55 : s < 7 ? flight(s) + 1.05 : FLOOR + 1.15), [d0, d1] = o > 0 ? [first, STAIRS.inner] : [-STAIRS.inner, -first], marks = [-0.4, 0.5, 3.4, 4.6, 7, 7.7];
    for (let i = 1; i < marks.length; i++) box(m, marks[i - 1], marks[i], d0, d1, (s) => (s > 7.5 ? FLOOR - 0.1 : STONES - 0.4), (s) => top(Math.min(Math.max(s, marks[i - 1] + 1e-6), marks[i] - 1e-6)), CON, b.top, COPE);
    face(m, 0, 7.5, o * first, STONES - 0.4, 147.75, o > 0 ? -1 : 1, SHADE); across(m, 7.5, Math.min(o * first, o * EDGE), Math.max(o * first, o * EDGE), STONES - 0.4, FLOOR, -1, CON);
    const line = [[0.3, 149.4], [3.4, 147.4], [4.6, 147.4], [7.5, FLOOR + 0.92]] as const; handrail(steel, line, o * (STAIRS.outer - 0.09), o * STAIRS.outer); handrail(steel, line, o * (STAIRS.inner + 0.09), o * STAIRS.inner); yield;
  }
  const n = STEPS; treads(b, [[n.from, n.d, FLOOR], [n.to, n.d, n.high], [n.to + 0.7, n.d, n.high]], n.half + 0.14);
  for (const d of [n.d - n.half - 0.2, n.d + n.half]) { const [p, q] = [d, d + 0.2], y = (s: number): number => FLOOR + ((n.high - FLOOR) * Math.max(0, s - n.from)) / (n.to - n.from); if (d < n.d) box(m, n.from - 0.2, n.to + 0.6, BACK, q, FLOOR - 0.1, (s) => Math.min(n.high, y(s)) + 0.45, CON, b.top, COPE); handrail(steel, [[n.from, FLOOR + 0.95], [n.to, n.high + 0.95]], d < n.d ? q + 0.08 : p - 0.08, d < n.d ? q : p + 0.2); }
  treads(b, UP, UP_HALF); treads(b, ASIDE, ASIDE_HALF); yield;
}
function* floors(b: Built): Generator<void> {
  const { road, stone: m, paint } = b.works, { from, to } = PLATFORM, lie = FLOOR + 0.004;
  for (const [a, z, back] of [[from, WIDE.from, BACK], [WIDE.from, WIDE.to, NORTH_EAST], [WIDE.to, to, BACK + 0.1]]) flat(road, a, z, -back, -EDGE - 0.45, lie, PLAIN);
  for (const [a, z, back] of [[from, 49, BACK], [49, STEPS.from, SOUTH], [STEPS.from, to, BACK + 0.1]]) flat(road, a, z, EDGE + 0.45, back, lie, PLAIN);
  flat(road, -0.4, 47, -NORTH, -INNER, (s) => ramp('north', s), PLAIN); flat(road, 47, 52, (s) => hold(s), -NORTH_EAST, lie, PLAIN); flat(road, -0.4, 49, INNER, SOUTH, (s) => ramp('south', s), PLAIN);
  flat(road, PASSAGE.s - PASSAGE.half, PASSAGE.s + PASSAGE.half, BACK, SOUTH, lie, PLAIN); yield;
  for (const o of [-1, 1] as const) {
    const [e0, e1] = o > 0 ? [EDGE, EDGE + 0.45] : [-EDGE - 0.45, -EDGE], l = cuts(from, to, 1.5), look = (o > 0 ? -1 : 1) as 1 | -1, at = (k: number): number => o * (EDGE + k), pair = (p: number, q: number): [number, number] => (o > 0 ? [at(p), at(q)] : [at(q), at(p)]);
    // Slabs with grooves for feet and canes, a yellow line behind them, and a front of plates on a ledge.
    for (let i = 1; i < l.length; i++) { flat(b.top, l[i - 1], l[i] - 0.015, e0, e1, FLOOR + 0.008, rgb('#b4b1a8', 0.95 + 0.1 * chance(i * 7 + o)), false, 9); flat(m, l[i] - 0.015, l[i], e0, e1, FLOOR, JOINT, false, 9); }
    for (const k of [0.1, 0.17, 0.24, 0.31]) flat(paint, from, to, ...pair(k, k + 0.022), FLOOR + 0.012, GROOVE);
    for (let i = 0; i < 18; i++) if (chance(i * 5 + o * 3) > 0.14) flat(paint, from + 1.2 + i * 6, from + 7 + i * 6, ...pair(0.49, 0.58), FLOOR + 0.012, YELLOW);
    face(m, from, to, at(0), FLOOR - 0.17, FLOOR + 0.008, look, EDGING, 1.5); flat(m, from, to, ...pair(0, 0.2), FLOOR - 0.17, SHADE, true); face(m, from, to, at(0.12), STONES - 0.3, FLOOR - 0.17, look, tinted(o * 31), 2.4);
    for (let s = from + 2.4; s < to; s += 2.4) face(m, s - 0.012, s + 0.012, at(0.115), STONES, FLOOR - 0.17, look, JOINT, 9);
    face(m, from, to, at(-0.16), STONES - 0.2, STONES + 0.2, look, SHADE); flat(b.top, from, to, ...pair(-0.16, 0.13), STONES + 0.2, CON); across(m, to, Math.min(at(0), o * (BACK + 0.4)), Math.max(at(0), o * (BACK + 0.4)), STONES - 0.4, FLOOR, 1, CON); yield;
  }
}

// ---------- the mouth of the tunnel ----------
function portal({ works: { stone: m }, top }: Built): void {
  const d = STAIRS.inner, low = 147.85, high = 149.42;
  box(m, -0.45, 0.4, -d, d, low, high - 0.12, CON, undefined, CON, true); box(m, -0.5, 0.47, -d - 0.03, d + 0.03, high - 0.12, high, COPE, top, COPE, true);
  for (let x = -d + 0.6; x < d; x += 0.6) across(m, 0.404, x, x + 0.012, low, high - 0.12, 1, JOINT); across(m, 0.404, -d, d, low + 0.02, low + 0.09, 1, SHADE);
  // The two sides of the mouth, between the beam and the stones, with the marks of the planks it was cast in.
  for (const o of [-1, 1] as const) box(m, -0.45, 0.02, Math.min(o * 4.45, o * d), Math.max(o * 4.45, o * d), STONES - 0.4, low, SHADE, undefined);
}

// ---------- shelters and what stands on the platforms ----------
function shelter({ works: { stone: m, steel, lamp }, top }: Built, from: number, to: number, o: 1 | -1): void {
  const front = 5.35, back = 8.05, high = (d: number): number => FLOOR + 2.72 + ((back - d) / (back - front)) * 0.62, two = (p: number, q: number): [number, number] => (o > 0 ? [p, q] : [-q, -p]), L = cuts(from, to, 3);
  const sheet = (y: number, c: RGB, mesh: Mesher, down: boolean): void => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], z = L[i], q = [v(a, o * back, high(back) + y), v(z, o * back, high(back) + y), v(z, o * front, high(front) + y), v(a, o * front, high(front) + y)] as const; if (o > 0 !== down) mesh.quad(...q, c); else mesh.quad(q[3], q[2], q[1], q[0], c); } };
  sheet(0.16, ROOF, top, false); sheet(0, WOOD, m, true);
  // Its edges, and the beams under it.
  for (const d of [front, back]) for (const look of [1, -1] as const) face(steel, from, to, o * d + 0.02 * look, high(d) - 0.03, high(d) + 0.19, look, DARK);
  const gable = (s: number, w: number, deep: number, c: RGB, mesh = m): void => { for (const [x, look] of [[s - w, -1], [s + w, 1]] as const) { const p = [v(x, o * front, high(front) - deep), v(x, o * back, high(back) - deep), v(x, o * back, high(back) + (deep > 0.1 ? 0 : 0.19)), v(x, o * front, high(front) + (deep > 0.1 ? 0 : 0.19))] as const; if ((look > 0) === (o < 0)) mesh.quad(...p, c); else mesh.quad(p[1], p[0], p[3], p[2], c); } const u = [v(s - w, o * front, high(front) - deep), v(s + w, o * front, high(front) - deep), v(s + w, o * back, high(back) - deep), v(s - w, o * back, high(back) - deep)] as const; if (o > 0) mesh.quad(...u, c); else mesh.quad(u[3], u[2], u[1], u[0], c); };
  gable(from, 0.03, 0.03, DARK, steel); gable(to, 0.03, 0.03, DARK, steel); for (const s of cuts(from + 0.6, to - 0.6, 0.62)) gable(s, 0.035, 0.12, WOOD);
  for (const d of [5.95, 7.55]) face(steel, from + 0.2, to - 0.2, o * d, high(d) - 0.3, high(d) - 0.1, 1, DARK), face(steel, from + 0.2, to - 0.2, o * d, high(d) - 0.3, high(d) - 0.1, -1, DARK);
  // Big triangles of red-brown timber carry it, on slim black posts.
  const tri = (s: number, d0: number, d1: number, drop: number): void => { for (const [x, look] of [[s - 0.05, -1], [s + 0.05, 1]] as const) { const p = [v(x, o * d0, high(d0) - 0.12), v(x, o * d1, high(d1) - 0.12), v(x, o * ((d0 + d1) / 2), high((d0 + d1) / 2) - drop)] as const; if ((look > 0) === (o > 0)) m.quad(p[0], p[1], p[2], p[2], TIMBER); else m.quad(p[2], p[1], p[0], p[0], TIMBER); } };
  for (const s of cuts(from + 0.5, to - 0.5, 1.9)) { tri(s, 5.45, 6.45, 0.85); tri(s, 7, 8, 0.75); for (const d of [5.95, 7.5]) steel.post(...v(s, o * d, FLOOR), 0.035, high(d) - 0.4 - FLOOR, DARK, 6); }
  // The boarded corner in its east half, with a bench in it.
  const half = (from + to) / 2, tall = FLOOR + 2.35, boards = (s0: number, s1: number, d0: number, d1: number): void => box(m, s0, s1, ...two(d0, d1), FLOOR, tall, BOARDS);
  boards(half, to - 0.35, 7.75, 7.85); boards(to - 0.45, to - 0.35, 6.2, 7.75); boards(half, half + 0.1, 7, 7.75);
  for (let s = half + 0.14; s < to - 0.45; s += 0.14) for (const look of [1, -1] as const) face(m, s, s + 0.03, o * 7.8 + 0.056 * look, FLOOR + 0.05, tall, look, BOARDS2, 9);
  for (let d = 6.3; d < 7.7; d += 0.14) for (const [s, look] of [[to - 0.456, -1], [to - 0.344, 1]] as const) across(m, s, ...two(d, d + 0.03), FLOOR + 0.05, tall, look, BOARDS2);
  bench(m, steel, half + 0.5, to - 0.9, o * 7.45); box(lamp, half - 0.6, half + 0.6, ...two(6.6, 6.72), high(6.66) - 0.17, high(6.66) - 0.13, LIGHT, lamp, LIGHT, true); lamps.add(...v(half, o * 6.6, high(6.6) - 0.2), { power: 0.8, reach: 1.3 });
}
function bench(m: Mesher, steel: Mesher, s0: number, s1: number, d: number): void {
  for (const k of [-0.17, -0.06, 0.05, 0.16]) box(m, s0, s1, d + k - 0.045, d + k + 0.045, FLOOR + 0.43, FLOOR + 0.47, BENCH, m, BENCH, true);
  for (const s of cuts(s0 + 0.2, s1 - 0.2, 1.4)) box(steel, s - 0.03, s + 0.03, d - 0.17, d + 0.17, FLOOR, FLOOR + 0.43, DARK);
}
/** A lamp post with half a dome on it that shines down, a loudspeaker under it, and a foot of concrete. */
function post({ works: { stone, steel, lamp } }: Built, s: number, d: number, up = 4.6): void {
  const o = -Math.sign(d), [x, , z] = v(s, d, 0), { dx, dz } = way(s), arm = 0.42 * o; box(stone, s - 0.28, s + 0.28, d - 0.24, d + 0.24, FLOOR, FLOOR + 0.12, COPE); steel.post(x, FLOOR + 0.1, z, 0.062, up, POST, 8);
  const y = FLOOR + up, p = v(s, d + arm, 0); box(steel, s - 0.03, s + 0.03, Math.min(d, d + arm), Math.max(d, d + arm), y - 0.02, y + 0.04, POST);
  for (const [r, h, t] of [[0.25, 0, 0.09], [0.21, 0.09, 0.08], [0.13, 0.17, 0.06]]) steel.post(p[0], y + 0.02 + h, p[2], r, t, STEEL, 10);
  for (const [r, h] of [[0.25, 0.111], [0.21, 0.191], [0.13, 0.251]]) disc(steel, p[0], y + h, p[2], r, STEEL); disc(lamp, p[0], y + 0.015, p[2], 0.23, LIGHT, true);
  lamps.add(p[0], y - 0.05, p[2], { power: 1, reach: 1.6 }); steel.box(x - dz * 0.2 * o, y - 0.62, z + dx * 0.2 * o, dx, dz, 0.3, 0.15, 0.17, PAPER);
}
function disc(m: Mesher, x: number, y: number, z: number, r: number, c: RGB, down = false, n = 10): void { for (let i = 0; i < n; i += 2) { const p = (k: number): Vec => { const a = (k / n) * Math.PI * 2; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }; if (down) m.quad([x, y, z], p(i), p(i + 1), p(i + 2), c); else m.quad([x, y, z], p(i + 2), p(i + 1), p(i), c); } }
/** The tall blue board with the name, a map and the times, and a bin and a bench to it. */
function board({ works: { stone, steel }, signs }: Built, s: number, d: number): void {
  const look = (d > 0 ? -1 : 1) as 1 | -1, at = d + 0.062 * look, sheet = (a: number, z: number, y0: number, y1: number, c: RGB): void => face(steel, s + a, s + z, at, FLOOR + y0, FLOOR + y1, look, c, 9); box(steel, s - 0.55, s + 0.55, d - 0.06, d + 0.06, FLOOR + 0.05, FLOOR + 2.45, BLUE);
  sheet(-0.45, 0.02, 1.32, 1.98, MAP); sheet(0.07, 0.45, 1.32, 1.98, PAPER); sheet(-0.45, 0.02, 0.72, 1.27, PAPER); sheet(0.07, 0.45, 0.72, 1.27, MAP);
  const [a, z] = look > 0 ? [s - 0.45, s + 0.3] : [s + 0.45, s - 0.3]; signs.push({ row: 0, at: [v(a, at, FLOOR + 2.06), v(z, at, FLOOR + 2.06), v(z, at, FLOOR + 2.36), v(a, at, FLOOR + 2.36)] });
  binAt(stone, steel, s + 0.95, d + 0.1 * look); bench(stone, steel, s + 1.5, s + 3.2, d + 0.2 * look);
}
const binAt = (stone: Mesher, steel: Mesher, s: number, d: number): void => { box(stone, s - 0.26, s + 0.26, d - 0.24, d + 0.24, FLOOR, FLOOR + 0.08, COPE); box(steel, s - 0.2, s + 0.2, d - 0.18, d + 0.18, FLOOR + 0.08, FLOOR + 0.95, STEEL); box(steel, s - 0.15, s + 0.15, d - 0.19, d + 0.19, FLOOR + 0.78, FLOOR + 0.88, DARK); };
function* fittings(b: Built): Generator<void> {
  const { stone, steel, paint, lamp } = b.works;
  for (const s of [9.5, 22.5, 45.5]) post(b, s, -7.75); for (const s of [59, 73, 87, 101]) post(b, s, -10.55); post(b, 113, -7.8); for (const s of [15.5, 29, 45, 60, 74, 88, 102, 114]) post(b, s, 7.75); yield;
  board(b, 14, -7.95); board(b, 64, -10.75); board(b, 92, -10.75); board(b, 20, 7.95); board(b, 80, 8.05);
  // Black cabinets for the station's own things, and where one holds up a card: a slim post on a pale slab.
  for (const [s, d, w] of [[54.5, -10.5, 0.8], [55.7, -10.5, 0.5], [99, -10.5, 0.7]]) { box(stone, s - w / 2 - 0.1, s + w / 2 + 0.1, d - 0.35, d + 0.35, FLOOR, FLOOR + 0.08, COPE); box(steel, s - w / 2, s + w / 2, d - 0.27, d + 0.27, FLOOR + 0.08, FLOOR + 1.95, DARK); }
  for (const [s, d] of [[47.7, -9.8], [68.5, -10.3], [49.6, 9.4], [52.2, 7.6], [104, 7.5]]) { flat(b.top, s - 0.4, s + 0.4, d - 0.3, d + 0.3, FLOOR + 0.015, COPE); steel.post(...v(s, d, FLOOR), 0.045, 1.05, POST, 6); box(steel, s - 0.07, s + 0.07, d - 0.09, d + 0.09, FLOOR + 1.02, FLOOR + 1.32, STEEL); }
  // A bent pipe on the lower wall, as cables run in.
  const pipe = -BACK + 0.09, run = (a: number, z: number, y0: number, y1: number): void => box(steel, a, z, pipe - 0.035, pipe + 0.035, y0, y1, STEEL, steel, STEEL, true); run(13, 13.07, FLOOR + 2.45, FLOOR + 2.75); run(13, 19.2, FLOOR + 2.72, FLOOR + 2.79); run(19.13, 19.2, FLOOR, FLOOR + 2.75);
  for (const [s, d] of [[25.5, -6.6], [31, 6.4], [61, -7.4], [84, 6.3], [96, -8]]) { const [x, y, z] = v(s, d, FLOOR + 0.013); disc(paint, x, y, z, 0.42, NOSE); disc(paint, x, y + 0.003, z, 0.34, JOINT); }
  // Boards that tell the next trains, hung from a post by the stairs' foot.
  for (const [s, d] of [[27.5, -7.6], [26, 7.6], [70, -9.6], [66, 7.5]]) { const o = -Math.sign(d), up = FLOOR + 2.75, [p, q] = o > 0 ? [d, d + 1.7] : [d - 1.7, d]; steel.post(...v(s, d, FLOOR), 0.06, 3.35, POST, 8); box(steel, s - 0.11, s + 0.11, p + 0.05, q, up, up + 0.52, DARK, steel, DARK, true); for (const [x, look] of [[s - 0.115, -1], [s + 0.115, 1]] as const) for (const [k, w] of [[0.34, 1.35], [0.12, 1.05]]) across(lamp, x, Math.max(p + 0.15, q - 0.12 - w), q - 0.12, up + k, up + k + 0.07, look, rgb('#e0a23a')); }
  yield;
}

// ---------- the sunken court ----------
function court(b: Built, ground: (x: number, z: number) => number): void {
  const { stone: m, steel, lamp } = b.works, { s0, s1, d0, d1 } = COURT; for (const c of FLIGHTS) drawCut(b.works, b.inner, c);
  // The way under the path, from the platform's side: walls, a floor that rises a little, and a roof with a lamp.
  const p0 = PASSAGE.s - PASSAGE.half, p1 = PASSAGE.s + PASSAGE.half, rise = (d: number): number => FLOOR + ((LOW - FLOOR) * (d - SOUTH)) / (PASSAGE.to - SOUTH), roof = (d: number): number => rise(d) + PASSAGE.clear, WALLS = rgb('#75726b'), OVER = rgb('#625f59'), UNDERFOOT = rgb('#4b4946');
  for (const [s, look] of [[p0, 1], [p1, -1]] as const) { const q = [v(s, d0, rise(d0)), v(s, SOUTH, FLOOR), v(s, SOUTH, roof(SOUTH)), v(s, d0, roof(d0))] as const; if (look > 0) b.inner.quad(...q, WALLS); else b.inner.quad(q[1], q[0], q[3], q[2], WALLS); }
  b.inner.quad(v(p0, d0, rise(d0)), v(p1, d0, rise(d0)), v(p1, SOUTH, FLOOR), v(p0, SOUTH, FLOOR), UNDERFOOT); b.inner.quad(v(p0, SOUTH, roof(SOUTH)), v(p1, SOUTH, roof(SOUTH)), v(p1, d0, roof(d0)), v(p0, d0, roof(d0)), OVER);
  box(lamp, PASSAGE.s - 0.1, PASSAGE.s + 0.1, 12.6, 13.9, roof(13) - 0.07, roof(13) - 0.02, LIGHT, lamp, LIGHT, true); lamps.add(...v(PASSAGE.s, 13.2, roof(13) - 0.1), { power: 0.8, reach: 1 });
  // The court's four walls, open for that way and the two stairs, with bars on top.
  const up = (s: number, d: number): number => { const [x, z] = spot(s, d); return ground(x, z) + 0.12; }, [a0, a1] = [ASIDE[0][1] - ASIDE_HALF, ASIDE[0][1] + ASIDE_HALF], u0 = UP[0][0] - UP_HALF;
  const wall = (from: number, to: number, d: number, look: 1 | -1, low: Along = LOW - 0.1): void => { if (to - from < 0.06) return; const back = d - 0.3 * look, y = (s: number): number => up(s, back - 0.3 * look); face(m, from, to, d, low, y, look, tinted(from * 7 + d), 1.6); face(m, from, to, back, (s) => y(s) - 0.7, y, look > 0 ? -1 : 1, CON, 1.6); flat(b.top, from, to, Math.min(d, back), Math.max(d, back), y, COPE, false, 1.6); bars(steel, from, to, (d + back) / 2, y); };
  wall(s0, p0, d0, 1); wall(p1, s1, d0, 1); wall(p0, p1, d0, 1, roof(d0)); wall(s0, u0, d1, -1);
  const side = (s: number, from: number, to: number, look: 1 | -1): void => { const back = s - 0.3 * look, n = Math.max(1, Math.round((to - from) / 1.6)), y = (d: number): number => up(back - 0.3 * look, d); for (let i = 0; i < n; i++) { const p = from + ((to - from) * i) / n, q = from + ((to - from) * (i + 1)) / n, [e, f] = look > 0 ? [q, p] : [p, q]; m.quad(v(s, e, LOW - 0.1), v(s, f, LOW - 0.1), v(s, f, y(f)), v(s, e, y(e)), CON); m.quad(v(back, f, y(f) - 0.7), v(back, e, y(e) - 0.7), v(back, e, y(e)), v(back, f, y(f)), CON); const [l, r] = [Math.min(s, back), Math.max(s, back)]; b.top.quad(v(l, q, y(q)), v(r, q, y(q)), v(r, p, y(p)), v(l, p, y(p)), COPE); } const o = (s + back) / 2, k = Math.round((to - from) / 0.14); for (let i = 0; i <= k; i++) { const d = from + ((to - from) * i) / k; steel.post(...v(o, d, y(d)), i % 14 ? 0.009 : 0.028, 1.05, DARK, i % 14 ? 3 : 5); } for (const h of [0.12, 1.05]) for (let i = 0; i < n; i++) { const p = from + ((to - from) * i) / n, q = from + ((to - from) * (i + 1)) / n; tube(steel, v(o, p, y(p) + h), v(o, q, y(q) + h)); } };
  side(s0, d0, d1, 1); side(s1, d0, a0, -1); side(s1, a1, d1, -1);
  // Glass doors to the shops below the square, in its south wall.
  const d = d1 - 0.06; face(b.glass, s0 + 0.5, 8.6, d, LOW + 0.08, LOW + 2.5, -1, rgb('#56697a'), 1.35); for (let s = s0 + 0.5; s < 8.7; s += 1.35) box(steel, s - 0.035, s + 0.035, d - 0.05, d, LOW, LOW + 2.55, DARK); box(steel, s0 + 0.4, 8.75, d - 0.06, d + 0.02, LOW + 2.45, LOW + 2.62, DARK); box(steel, s0 + 0.3, 8.9, d - 1.2, d, LOW + 2.75, LOW + 2.87, DARK, b.top, ROOF, true);
  box(lamp, 3, 7, d - 0.65, d - 0.55, LOW + 2.7, LOW + 2.74, LIGHT, lamp, LIGHT, true); lamps.add(...v(5, d - 0.6, LOW + 2.6), { power: 0.9, reach: 1.4 });
  for (const [l, h] of [[UP, UP_HALF], [ASIDE, ASIDE_HALF]] as const) for (const k of [-1, 1]) for (let i = 1; i < l.length; i++) { const [a, e, y] = l[i - 1], [z, f, w] = l[i], long = Math.hypot(z - a, f - e), n = Math.ceil(long / 1.2), o = (h - 0.12) * k; for (let j = 0; j < n; j++) { const at = (t: number): Vec => v(a + (z - a) * t - ((f - e) / long) * o, e + (f - e) * t + ((z - a) / long) * o, y + (w - y) * t + 0.92), p = at(j / n), q = at((j + 1) / n); tube(steel, p, q); } }
}
/** A thin bar between two places. */
export function tube(m: Mesher, p: Vec, q: Vec, r = 0.025, c = DARK): void { const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, x = (-(q[2] - p[2]) / l) * r, z = ((q[0] - p[0]) / l) * r, at = (a: Vec, k: number, h: number): Vec => [a[0] + x * k, a[1] + h, a[2] + z * k]; m.quad(at(p, 1, -r), at(q, 1, -r), at(q, 1, r), at(p, 1, r), c); m.quad(at(q, -1, -r), at(p, -1, -r), at(p, -1, r), at(q, -1, r), c); m.quad(at(p, 1, r), at(q, 1, r), at(q, -1, r), at(p, -1, r), c); m.quad(at(p, -1, -r), at(q, -1, -r), at(q, 1, -r), at(p, 1, -r), c); }

/** All of the station, piece by piece. `ground` is the height of the land at a place on the map. */
export function* station(b: Built, ground: (x: number, z: number) => number): Generator<void> {
  const here = (s: number, d: number): number => { const [x, z] = spot(s, d); return ground(x, z); };
  yield* walls(b, here); yield* stairs(b); yield* floors(b); portal(b); yield;
  for (const { from, to, side } of SHELTERS) { shelter(b, from, to, side); yield; }
  yield* fittings(b); court(b, ground); yield; yield* leaves(b);
}

/** Bushes and small trees behind the red fence, leaning out over it here and there: [along, how far behind the fence, height over it, radius]. */
export const LEAVES: readonly (readonly [s: number, back: number, up: number, r: number])[] = Array.from({ length: 34 }, (_, i): [number, number, number, number] => [11 + i * 2.35 + 1.2 * chance(i), 0.9 - 0.55 * chance(i * 3), 0.1 + 1.5 * chance(i * 7), 0.95 + 0.85 * chance(i * 11)]).filter((_, i) => chance(i * 13 + 2) > 0.2 && (i < 15 || i > 17));
function* leaves({ leaf }: Built): Generator<void> {
  const greens = ['#4d6f31', '#5c7d38', '#446429', '#6a8840', '#587a3c'];
  for (const [i, [s, back, up, r]] of LEAVES.entries()) {
    const wall = TERRACES.find(([a, b]) => s >= a && s < b)!, [cx, cy, cz] = v(s, hold(s) - 0.2 - back, wall[3] + up), M = 7, N = 12;
    for (let j = 0; j <= M; j++) for (let k = 0; k <= N; k++) {
      const t = (j / M) * Math.PI, a = ((k % N) / N) * Math.PI * 2, [x, y, z] = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)], f = r * (0.86 + 0.26 * chance(i * 17 + j * 5 + (j % M ? (k % N) * 3.1 : 0)));
      leaf.vertex(cx + x * f, cy + y * f * 1.1, cz + z * f, x, y, z, rgb(greens[i % 5], 0.8 + 0.35 * chance(j * 3 + (k % N) * 7 + i) * (1 - (0.4 * j) / M)));
      if (j && k) { const q = leaf.count - 1, o = q - N - 1; leaf.idx.push(o - 1, o, q, o - 1, q, q - 1); }
    }
    if (i % 6 === 5) yield;
  }
}

/** The walls that stop people, as planes: [s, d, s, d, low, high]. */
export function* stops(): Generator<readonly [number, number, number, number, number, number]> {
  const long = function* (s0: number, s1: number, d: Along, low: Along, high: Along, step = 4): Generator<readonly [number, number, number, number, number, number]> { const l = cuts(s0, s1, step); for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]]; yield [a, get(d, a), b, get(d, b), Math.min(get(low, a), get(low, b)), Math.max(get(high, a), get(high, b))]; } };
  const gap = [PASSAGE.s - PASSAGE.half, PASSAGE.s + PASSAGE.half];
  for (const d of [-BACK, -INNER]) yield* long(-0.4, 47, d, FLOOR, (s) => coping(s) + 0.3); yield [47, -INNER, 47, -BACK, FLOOR, coping(47) + 0.3];
  for (const d of [BACK, INNER]) { yield* long(-0.4, gap[0], d, FLOOR, parapet); yield* long(...gap as [number, number], d, FLOOR + PASSAGE.clear + 0.3, parapet); yield* long(gap[1], 49, d, FLOOR, parapet); } yield [49, BACK, 49, INNER, FLOOR, parapet(49)];
  for (const s of gap) yield [s, BACK, s, SOUTH, FLOOR - 0.2, FLOOR + PASSAGE.clear];
  yield* long(-0.4, 104.45, (s) => hold(s), FLOOR, 151); yield* long(104.55, 117, (s) => hold(s), FLOOR, 148); yield [WIDE.to, -NORTH_EAST, WIDE.to, -BACK - 0.1, FLOOR, 148]; yield [117, -BACK - 0.1, 117, -EDGE, FLOOR - 1, 147];
  yield* long(-0.4, gap[0], SOUTH, 147, 149.4); yield* long(...gap as [number, number], SOUTH, 147, 149.4); yield* long(gap[1], 11, SOUTH, FLOOR, 149.4); yield* long(14, STEPS.to + 0.6, SOUTH, FLOOR, 148.8); yield* long(STEPS.to + 0.6, 117, BACK + 0.1, FLOOR, 147.6); yield* long(STEPS.from - 0.2, STEPS.to + 0.6, BACK + 0.3, FLOOR, 147.6); yield [STEPS.to + 0.6, BACK + 0.1, STEPS.to + 0.6, BACK + 0.4, FLOOR, 147.6];
  const { s0, s1, d0, d1 } = COURT; yield [s0, d0, gap[0], d0, LOW, 149]; yield [gap[1], d0, s1, d0, LOW, 149]; yield [s0, d1, UP[0][0] - UP_HALF, d1, LOW, 151];
  for (const o of [-1, 1]) { yield* long(-0.4, 7.7, o * STAIRS.inner, STONES, (s) => flight(Math.max(0, s)) + 1.05); yield* long(-0.4, 7.7, o * 4.45, STONES, (s) => flight(Math.max(0, s)) + 1.05); yield [7.7, o * 4.45, 7.7, o * STAIRS.inner, FLOOR, FLOOR + 1.1]; }
  yield [0.4, -STAIRS.inner, 0.4, STAIRS.inner, 147.85, 149.7]; yield [-0.45, -STAIRS.inner, -0.45, STAIRS.inner, 147.95, 149.7];
  for (const { from, to, side: o } of SHELTERS) { const half = (from + to) / 2; yield [half, o * 7.75, to - 0.35, o * 7.75, FLOOR, FLOOR + 2.4]; yield [to - 0.4, o * 6.2, to - 0.4, o * 7.8, FLOOR, FLOOR + 2.4]; }
}
