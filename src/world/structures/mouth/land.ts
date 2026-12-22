/**
 * The channel as a cutting (cuts/cut.ts) of the kind `plain` whose floor is the river's bed, covered where the bridge is, and the land round it
 * in squares of finer ground (cuts/site.ts): the map's, but for the bank east of the boardwalk, which slopes down to it. No graphics: the
 * worker that makes the ground uses it too.
 */
import { Cut } from '../../cuts/cut';
import { FINE_STEP, Site } from '../../cuts/site';
import { Deck } from '../../decks';
import { BED, BOARDS, COURSE, FACES, SLOPE, SOFFIT } from './plan';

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

/** Wide enough under the bridge for the water and the boardwalk on either side of the middle. */
const INNER = 10.2;
export const CHANNEL = new Cut({
  name: 'Akerselva at Bjørvika', kind: 'plain', line, half, covered: [UNDER], inner: INNER, clear: SOFFIT - BED, rail: 'bars',
  // The boardwalk lies along the east side, and the bank behind it comes down to it: no wall to bump into there.
  none: [[-1, -1, 999]],
});

/** The bank east of the boardwalk: how far along and how far out from the edge of the channel a place is, if it is there. */
const BANK = new Deck({ name: 'East bank at Bjørvika', line, half: half.map(([s, l, r]) => [s, l + Math.max(SLOPE.north, SLOPE.south) + 2, r] as const), beam: 0 });
const ramp = (a: number, b: number, s: number): number => Math.max(0, Math.min(1, (s - a) / (b - a)));
/** How much of the slope there is at a place along the course: none under the bridge and past the ends, all of it between. */
function share(s: number): number {
  const [a, b] = UNDER, end = CHANNEL.deck.length;
  return s < a ? Math.min(ramp(1, 7, s), ramp(a, a - 7, s)) : s > b ? Math.min(ramp(b, b + 8, s), ramp(end, end - 12, s)) : 0;
}
/** The land beside the channel: the map's (`coarse`), lowered east of the boardwalk into a slope that meets the street. */
export function bank(x: number, z: number, coarse: number): number {
  const f = BANK.find(x, z); if (!f || f.side >= 0) return coarse;
  const q = CHANNEL.deck.at(f.s), out = -f.side - q.l, wide = f.s < UNDER[0] ? SLOPE.north : SLOPE.south, k = share(f.s);
  if (out < -0.01 || out > wide || k <= 0) return coarse;
  const low = BOARDS + 0.15, t = out / wide, h = low + (coarse - low) * t * t * (3 - 2 * t);
  return Math.min(coarse, coarse + (h - coarse) * k);
}

/** The square of finer land round it. */
class Mouth extends Site {
  constructor(box: readonly [number, number, number, number], cuts: readonly Cut[]) {
    const nx = (box[2] - box[0]) / FINE_STEP + 1, nz = (box[3] - box[1]) / FINE_STEP + 1;
    super(box[0], box[1], nx, Array(nx * nz).fill('0').join(' '), cuts);
  }
  override surface(x: number, z: number, coarse: number): number { return bank(x, z, coarse); }
}
export const SITE: Site = new Mouth([1510, 1060, 1625, 1245], [CHANNEL]);
