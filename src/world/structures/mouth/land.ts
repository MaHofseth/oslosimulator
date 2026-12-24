/**
 * The channel as a cutting (cuts/cut.ts) of the kind `plain` whose floor is the river's bed, covered where the bridge is, and the land round it
 * in squares of finer ground (cuts/site.ts): the map's, but for the bank east of the boardwalk, which slopes down to it. No graphics: the
 * worker that makes the ground uses it too.
 */
import { Cut } from '../../cuts/cut';
import { FINE_STEP, Site } from '../../cuts/site';
import { Deck, out } from '../../decks';
import type { Flight, Spot2 } from '../../steps';
import { BED, BOARDS, COURSE, FACES, OPERA_AT, OPERA_HALF, SLOPE, SOFFIT } from './plan';

const line = COURSE.map(([x, z]) => [x, z, BED] as const);
/** The course as a deck, to measure along: metres along, and to each side. */
export const COURSE_DECK = new Deck({ name: 'Akerselva at Bjørvika', line, half: [[0, COURSE[0][2], COURSE[0][3]]], beam: 0 });
const along = (x: number, z: number): number => COURSE_DECK.find(x, z, 30)!.s;
const ends = COURSE.map(([x, z]) => along(x, z));
const half = COURSE.map(([, , l, r], i) => [ends[i], l, r] as const);
/** Where the bridge begins and ends, in metres along the course: where the middle of each face crosses it. */
export const UNDER: readonly [number, number] = (() => {
  const at = ([[ax, az], [bx, bz]]: (typeof FACES)[number]): number => {
    // the point of the face nearest the middle of the channel
    let best = 0, near = Infinity;
    for (let t = 0; t <= 1; t += 0.01) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t, f = COURSE_DECK.find(x, z, 30); if (f && Math.abs(f.side) < near) { near = Math.abs(f.side); best = f.s; } }
    return best;
  };
  return [at(FACES[0]), at(FACES[1])];
})();

/** Where Operagata's deck crosses, in metres along the course: from its north edge to its south edge, where they cross the middle. */
export const OPERA: readonly [number, number] = (() => {
  const s = (o: number): number => COURSE_DECK.find(OPERA_AT[0] - 0.436 * o, OPERA_AT[1] + 0.901 * o, 30)!.s;
  return [s(-OPERA_HALF[0] - 0.3), s(OPERA_HALF[1] + 0.3)];
})();

/** Wide enough under the bridge for the water and the boardwalk on either side of the middle. */
const INNER = 10.2;
export const CHANNEL = new Cut({
  name: 'Akerselva at Bjørvika', kind: 'plain', line, half, covered: [UNDER], inner: INNER, clear: SOFFIT - BED, rail: 'bars',
  // The boardwalk lies along the east side, and the bank behind it comes down to it: no wall to bump into there.
  none: [[-1, -1, 999], [1, OPERA[0] - 3, OPERA[1] + 3]], // nor along the quay where Operagata goes over it, a little askew
});

/** The bank east of the boardwalk: how far along and how far out from the edge of the channel a place is, if it is there. */
const BANK = new Deck({ name: 'East bank at Bjørvika', line, half: half.map(([s, l, r]) => [s, l + Math.max(SLOPE.north, SLOPE.south) + 2, r] as const), beam: 0 });
const ramp = (a: number, b: number, s: number): number => Math.max(0, Math.min(1, (s - a) / (b - a)));
/** How much of the slope there is at a place along the course: none under the bridges and past the ends, all of it between. */
function share(s: number): number {
  const [a, b] = UNDER, end = CHANNEL.deck.length, [c, d] = OPERA;
  // Operagata keeps the height of the street over its deck, and the bank comes up to it over 8 m either side.
  const opera = s < c ? ramp(c, c - 8, s) : s > d ? ramp(d, d + 8, s) : 0;
  return Math.min(opera, s < a ? Math.min(ramp(1, 7, s), ramp(a, a - 7, s)) : s > b ? Math.min(ramp(b, b + 8, s), ramp(end, end - 12, s)) : 0);
}
/** The land beside the channel: the map's (`coarse`), lowered east of the boardwalk into a slope that meets the street. */
export function bank(x: number, z: number, coarse: number): number {
  const f = BANK.find(x, z); if (!f || f.side >= 0) return coarse;
  // CLEAN2: in the channel as at its edge, as the ground's triangles that reach in over the edge take their heights from there too: else
  // the land beside the low wall behind the boardwalk would rise to the street at the edge, over the top of the wall, with gaps under it.
  const q = CHANNEL.deck.at(f.s), out = Math.max(0, -f.side - q.l), wide = f.s < UNDER[0] ? SLOPE.north : SLOPE.south, k = share(f.s);
  if (out > wide || k <= 0) return coarse;
  const low = BOARDS + 0.15, t = out / wide, h = low + (coarse - low) * t * t * (3 - 2 * t);
  // CLEAN2: under a flight of steps up the bank, below the line of its steps, which rise evenly.
  const under = UP.find((u) => Math.abs(f.s - u.s) < u.wide / 2 + CHEEK + 0.3 && out < wide + 0.5);
  const even = under ? BOARDS + (coarse - BOARDS) * Math.min(1, out / wide) - 0.08 : Infinity;
  return Math.min(coarse, coarse + (h - coarse) * k, even);
}

/**
 * CLEAN2: flights of granite steps up the bank from the back of the boardwalk to the street, one north of the bridge and one south of it:
 * metres along the course and how wide. They go straight out from the edge of the channel, as far as the slope goes.
 */
export const UP: readonly { s: number; wide: number }[] = [{ s: 20, wide: 2.4 }, { s: 104, wide: 2.4 }];
/** How thick the low walls along the sides of a flight are. */
export const CHEEK = 0.25;
/** A place o metres out from the edge of the channel, to the east, at a flight, and `side` metres along the channel from its middle. */
function spot({ s }: (typeof UP)[number], o: number, side: number): Spot2 {
  const q = CHANNEL.deck.at(s), [x, , z] = out(q, -q.l - o);
  return [x + q.dx * side, z + q.dz * side];
}
const long = (s: number): number => (s < UNDER[0] ? SLOPE.north : SLOPE.south);
/** Those flights, to stand on, from the boardwalk up to the land at their heads as `land` has it. */
export function flights(land: (x: number, z: number) => number): Flight[] {
  return UP.map((u) => {
    const l = long(u.s), w = u.wide / 2, y1 = land(...spot(u, l + 0.4, 0));
    return { foot: [spot(u, 0, -w), spot(u, 0, w)], head: [spot(u, l, -w), spot(u, l, w)], y0: BOARDS, y1, n: Math.max(2, Math.round((y1 - BOARDS) / 0.16)) };
  });
}
/** The land cut away where they and their side walls are, as x, z pairs round each (ground.ts): the ground's triangles are too big to follow the steps. */
export const UP_HOLES: readonly number[][] = UP.map((u) => {
  const l = long(u.s) + 0.05, w = u.wide / 2 + CHEEK;
  return [spot(u, -0.3, -w), spot(u, l, -w), spot(u, l, w), spot(u, -0.3, w)].flat(); // from a little under the boardwalk
});

/** The square of finer land round it. */
class Mouth extends Site {
  constructor(box: readonly [number, number, number, number], cuts: readonly Cut[]) {
    const nx = (box[2] - box[0]) / FINE_STEP + 1, nz = (box[3] - box[1]) / FINE_STEP + 1;
    super(box[0], box[1], nx, Array(nx * nz).fill('0').join(' '), cuts);
  }
  override surface(x: number, z: number, coarse: number): number { return bank(x, z, coarse); }
}
export const SITE: Site = new Mouth([1510, 1060, 1625, 1245], [CHANNEL]);
