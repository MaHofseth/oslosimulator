/** The upper level outside Byporten and Oslo S, and the steps up to it, in map metres: drawn in square.ts, stood on through world/steps.ts. */
import type { Flight, Landing, Spot2 } from '../steps';

/** The height of the upper level. */
export const DECK = 6.05;
const mix = (a: Spot2, b: Spot2, t: number): Spot2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Steps, from OpenStreetMap: 27 up from the lower square, and a smaller flight at the corner by Byporten. */
export const FOOT: [Spot2, Spot2] = [[1247.3, 800], [1269.4, 810.4]], HEAD: [Spot2, Spot2] = [[1252.3, 788.7], [1274.7, 799.5]];
export const LOW: [Spot2, Spot2] = [[1272.6, 741.6], [1265.2, 756.9]], HIGH: [Spot2, Spot2] = [[1275.9, 742.4], [1268.9, 757.6]];
/** A wall stands between the clock tower and the big flight, so its steps begin this far along. */
export const ASIDE = 0.14;
export const STEPS = { y0: 2.75, n: 27 }, SMALL = { y0: 3.75, n: 15 };
/** The stepped water garden along the east side of the big flight: from its foot to its head, eight terraces. */
export const W0: Spot2 = [1272.8, 812], W1: Spot2 = [1278.5, 801];
export const GARDEN = { y0: 2.84, rise: 0.36, n: 8 };
/** Where the edge of the upper level turns, from the head of the big flight round to the clock tower, whose corner ends it. */
export const EDGE: readonly Spot2[] = [HEAD[0], HEAD[1], [1278.5, 801], [1286.2, 803], [1293.9, 803.6], [1298.5, 794.5], [1313.5, 763.7], [1316.2, 752.2], [1310, 749.2], [1307.8, 753.1], [1303.8, 751.2], [1284.1, 741.8], HIGH[0], HIGH[1], [1265.2, 756.9], [1260.1, 775.2]];
export const TOWER: Spot2 = [1251, 781];

const a0 = mix(FOOT[0], FOOT[1], ASIDE), b0 = mix(HEAD[0], HEAD[1], ASIDE);
export const FLIGHTS: readonly Flight[] = [
  { foot: [a0, FOOT[1]], head: [b0, HEAD[1]], y0: STEPS.y0, y1: DECK, n: STEPS.n },
  { foot: [LOW[1], LOW[0]], head: [HIGH[1], HIGH[0]], y0: SMALL.y0, y1: DECK, n: SMALL.n },
  { foot: [FOOT[1], W0], head: [HEAD[1], W1], y0: GARDEN.y0, y1: GARDEN.y0 + GARDEN.rise * GARDEN.n, n: GARDEN.n },
];
export const LANDINGS: readonly Landing[] = [{ p: [...EDGE, TOWER].flat(), y: DECK }];
