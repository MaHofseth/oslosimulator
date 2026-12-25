import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import { footing } from '../gronland/buildings';
import { PANES, bar, dice, flat, lid, on, sides, type Set, type Side, type Spot } from '../gronland/kit';
import { HALLVARD, HEAD, type Block } from './plan';

type Ground = (x: number, z: number) => number;
const RED = rgb('#85503f'), YELLOW = rgb('#c4a878'), PLINTH = rgb('#a08c62'), PALE = rgb('#cfcbc0'), INNER = rgb('#8b8579'), SLATE = rgb('#58635e'), SLATE2 = rgb('#616c66'), OCHRE = rgb('#94793f'), FRAME = rgb('#d9d8d2'), ROOF = rgb('#5d5c59');

/** A house-high front of loggias: pale parapets and walls between the flats, and dark rooms behind them. */
export function loggias(to: Set, s: Side, t0: number, t1: number, y0: number, y1: number, floors: number, deep = 1.2, bay = 3.9): void {
  const high = (y1 - y0) / floors, n = Math.max(1, Math.round((t1 - t0) / bay)), w = (t1 - t0) / n, p = (t: number, y: number, o = 0): Vec => on(s, t, y, o);
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * high, open = y + 1.15, top = y + high - 0.12;
    flat(to.wall, s, t0, t1, y - 0.12, open, PALE);
    to.wall.quad(p(t0, top, -deep), p(t1, top, -deep), p(t1, top), p(t0, top), INNER); // the ceiling
    to.wall.quad(p(t0, open), p(t1, open), p(t1, open, -deep), p(t0, open, -deep), INNER);
    for (let k = 0; k < n; k++) {
      const a = t0 + k * w, lit = dice(k * 3 + s.i, f * 7);
      flat(to.wall, s, a, a + w * 0.42, open, top, INNER, -deep); flat(to.glass, s, a + w * 0.42, a + w, open, top, PANES[(lit < 0.45 ? 2 : 0) + (k % 2)], -deep);
    }
  }
  flat(to.wall, s, t0, t1, y1 - 0.12, y1, PALE);
  for (let k = 0; k <= n; k++) { // the walls between, which go all the way up
    const a = Math.max(t0, t0 + k * w - 0.1), b = Math.min(t1, a + 0.2);
    flat(to.wall, s, a, b, y0, y1, PALE, 0.02);
    if (k > 0) to.wall.quad(p(a, y0, -deep), p(a, y0), p(a, y1), p(a, y1, -deep), INNER); if (k < n) to.wall.quad(p(b, y0), p(b, y0, -deep), p(b, y1, -deep), p(b, y1), INNER);
  }
}

/** The other long side: dark panels in a frame of ochre, with small windows, two to a flat. */
function grid(to: Set, s: Side, y0: number, y1: number, floors: number): void {
  const high = (y1 - y0) / floors, n = Math.max(1, Math.round(s.long / 3.1)), w = s.long / n;
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * high; flat(to.wall, s, 0, s.long, y, y + high, f % 2 ? SLATE : SLATE2); flat(to.wall, s, 0, s.long, y - 0.07, y + 0.07, OCHRE, 0.05);
    for (let k = 0; k < n; k++) {
      const wide = dice(k + 3, s.i) < 0.3 ? 0.34 : 0.24, c = (k + 0.5) * w;
      flat(to.wall, s, c - wide * w - 0.07, c + wide * w + 0.07, y + 1.05, y + 2.25, FRAME, 0.03); flat(to.glass, s, c - wide * w, c - 0.04, y + 1.12, y + 2.18, PANES[dice(k, f + s.i) < 0.4 ? 2 : 0], 0.05); flat(to.glass, s, c + 0.04, c + wide * w, y + 1.12, y + 2.18, PANES[dice(k, f + s.i) < 0.4 ? 3 : 1], 0.05);
    }
  }
  for (let k = 0; k <= n * 2; k++) { const t = Math.min(s.long - 0.05, Math.max(0.05, (k * w) / 2)); flat(to.wall, s, t - 0.05, t + 0.05, y0, y1, OCHRE, 0.05); }
}

/** An end: yellow brick between corners of red, a red band over every second storey, and a small window in the middle of each field, if there are stairs behind. */
function end(to: Set, s: Side, foot: number, y0: number, y1: number, high: number, stairs: boolean): void {
  flat(to.wall, s, 0, s.long, foot, y1, RED); if (s.long < 3) return;
  const edge = Math.min(1.5, s.long * 0.14);
  for (let y = y0; y < y1 - 1; y += 2 * high) {
    const top = Math.min(y1 - 0.5, y + 2 * high - 0.35); flat(to.wall, s, edge, s.long - edge, y, top, YELLOW, 0.03);
    if (stairs && s.long > 7 && top - y > 3) { const c = s.long / 2, m = (y + top) / 2; flat(to.wall, s, c - 0.75, c + 0.75, m - 0.75, m + 0.75, FRAME, 0.05); flat(to.glass, s, c - 0.66, c + 0.66, m - 0.66, m + 0.66, PANES[dice(y, s.i) < 0.5 ? 2 : 0], 0.07); }
  }
}

/** One of the blocks of Enerhaugen (1965): loggias on the side towards the sun of the evening and the town, dark panels on the other, brick at the ends, and a higher tower of stairs. From photographs. */
export function* block(to: Set, b: Block, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), top = base + b.h, first = base + 3.4, high = (top - 0.8 - first) / (b.storeys - 1), eaves = top - 0.8;
  for (const s of sides(p)) {
    if (s.long < 20) { end(to, s, foot, first, top, high, !!b.head); continue; }
    flat(to.wall, s, 0, s.long, foot, first, PLINTH); flat(to.wall, s, 0, s.long, eaves, top, PALE);
    const n = Math.floor(s.long / 4); for (let y = first - 2.5; y > Math.min(g(...s.a), g(...s.b)) + 0.4; y -= 2.9) for (let k = 0; k < n; k++) { const t = ((k + 0.5) * s.long) / n, x = s.a[0] + ((s.b[0] - s.a[0]) * t) / s.long, z = s.a[1] + ((s.b[1] - s.a[1]) * t) / s.long; if (g(x, z) < y - 0.3) flat(to.glass, s, t - 1.2, t + 1.2, y, y + 1.7, PANES[k % 2], 0.03); } // where the hill falls away, cellars with windows too
    if (s.nx < 0) loggias(to, s, 0, s.long, first, eaves, b.storeys - 1); else grid(to, s, first, eaves, b.storeys - 1);
    yield;
  }
  lid(to.wall, p, top, ROOF);
  if (b.head) { for (const s of sides(b.head)) flat(to.wall, s, 0, s.long, top - 0.2, top + HEAD, RED); lid(to.wall, b.head, top + HEAD, ROOF); }
}

const DARKBRICK = rgb('#6a4538'), DARKBRICK2 = rgb('#614034'), CONCRETE = rgb('#b3aea3'), ROCK = rgb('#77706a'), SLIT = rgb('#2f3336');
/** St. Hallvard kirke with the convent round it: dark brick on bare rock, a broad edge of concrete, loggias towards Enerhauggata, and in the middle the round church, a little higher. How the church shows over the roof is judged. */
export function* hallvard(to: Set, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), top = base + HALLVARD.h, eaves = top - 1.1, { r, up } = HALLVARD.drum;
  for (const s of sides(p)) {
    flat(to.wall, s, 0, s.long, foot, base + 0.6, ROCK); const open = s.long >= 15 && s.nx < 0 && s.nz > 0, brick = s.i % 2 ? DARKBRICK : DARKBRICK2;
    if (open) { flat(to.wall, s, 0, s.long, base + 0.6, base + 1.2, brick); for (const t of [0, s.long - 1.5]) flat(to.wall, s, t, t + 1.5, base + 1.2, eaves, brick); } else flat(to.wall, s, 0, s.long, base + 0.6, eaves, brick);
    if (s.long > 5) bar(to.wall, s, 0, s.long, eaves, top, 0.25, CONCRETE); else flat(to.wall, s, 0, s.long, eaves, top, CONCRETE);
    if (s.long < 15) continue;
    if (open) { loggias(to, s, 1.5, s.long - 1.5, base + 1.2, eaves, 3, 1.4, 3.4); continue; }
    const n = 3; for (let k = 0; k < n; k++) for (let f = 0; f < 3; f++) { if (dice(k + s.i, f) < 0.35) continue; const t = ((k + 0.5 + (dice(f, k) - 0.5) * 0.4) * s.long) / n, y = base + 2.2 + f * 2.6; flat(to.wall, s, t - 0.8, t + 0.8, y, y + 0.7, SLIT, 0.03); }
  }
  yield; lid(to.wall, p, top, ROOF);
  const c = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]), ring = Array.from({ length: 20 }, (_, i): Spot => [c[0] + r * Math.cos((i * Math.PI) / 10), c[1] + r * Math.sin((i * Math.PI) / 10)]);
  for (const s of sides(ring)) { flat(to.wall, s, 0, s.long, top, top + up, DARKBRICK); flat(to.wall, s, 0, s.long, top + up - 0.4, top + up, CONCRETE, 0.08); } lid(to.wall, ring, top + up, ROOF);
}

/** The upper floors of the station house: stripes of yellow and brown brick over the shops, and white bays. Its foot and its roof over the shops are the map's house. */
export function stationhouse(to: Set, p: readonly Spot[], y0: number, y1: number): void {
  const floors = Math.max(1, Math.round((y1 - y0 - 0.6) / 3)), high = (y1 - y0 - 0.6) / floors, SAND = rgb('#c2a26c'), BROWN = rgb('#8a5b45'), WHITE = rgb('#dedcd4');
  for (const s of sides(p)) {
    for (let f = 0; f < floors; f++) { const y = y0 + f * high; flat(to.wall, s, 0, s.long, y, y + high, SAND); for (const q of [0.05, 0.62]) flat(to.wall, s, 0, s.long, y + q * high, y + q * high + 0.3, BROWN, 0.02); }
    flat(to.wall, s, 0, s.long, y1 - 0.6, y1, BROWN, 0.05); if (s.long < 4) continue;
    const n = Math.max(1, Math.round(s.long / 3.2)); for (let k = 0; k < n; k++) {
      const t = ((k + 0.5) * s.long) / n;
      if (k % 4 === 1) { bar(to.wall, s, t - 1, t + 1, y0 + 0.5, y1 - 1, 0.8, WHITE); for (let f = 0; f < floors; f++) { const y = y0 + f * high + 1; flat(to.glass, s, t - 0.88, t + 0.88, y, y + 1.5, PANES[dice(k, f) < 0.4 ? 2 : 0], 0.83); } continue; }
      for (let f = 0; f < floors; f++) { const y = y0 + f * high + 0.95; flat(to.wall, s, t - 0.68, t + 0.68, y - 0.06, y + 1.46, WHITE, 0.04); flat(to.glass, s, t - 0.6, t + 0.6, y, y + 1.4, PANES[dice(k + s.i, f) < 0.4 ? 2 : 0], 0.06); }
    }
  }
  lid(to.wall, p, y1, ROOF);
}

/** A round or many-sided shaft between two heights, which may taper; for minarets and domes. */
export function shaft(to: Mesher, x: number, z: number, y0: number, y1: number, r0: number, r1: number, n: number, c: RGB | ((k: number) => RGB), turn = 0): void {
  for (let k = 0; k < n; k++) {
    const a = turn + (k * 2 * Math.PI) / n, b = turn + ((k + 1) * 2 * Math.PI) / n, at = (q: number, r: number, y: number): Vec => [x + r * Math.cos(q), y, z + r * Math.sin(q)];
    to.quad(at(b, r0, y0), at(a, r0, y0), at(a, r1, y1), at(b, r1, y1), typeof c === 'function' ? c(k) : c);
  }
}
/** Half a ball, or one drawn up to a point by `up`. */
export function dome(to: Mesher, x: number, z: number, y: number, r: number, up: number, n: number, c: RGB | ((k: number) => RGB)): void {
  const m = 5; for (let i = 0; i < m; i++) { const a = (i * Math.PI) / 2 / m, b = ((i + 1) * Math.PI) / 2 / m; shaft(to, x, z, y + up * Math.sin(a), y + up * Math.sin(b), r * Math.cos(a), r * Math.cos(b), n, c); }
}
