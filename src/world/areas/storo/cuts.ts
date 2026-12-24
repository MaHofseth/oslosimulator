import { Cut, type CutPlan } from '../../cuts/cut';

/**
 * What lies below the streets at Storo: Ring 3, in a cutting that becomes a tunnel under Grefsenveien and the trams, and west of it the railway
 * with the underground, which go under Storo bru. Lines are the map's, heights those of Kartverket's terrain model; in the tunnel they are
 * drawn straight from portal to portal, and the clear heights are guesses.
 */
const RING = 9.6, MID = 0.35;
export const CUTS: readonly Cut[] = ([
  // Both carriageways, from north to south: the side to the left is the east.
  {
    name: 'Ring 3 at Storo', kind: 'road', half: [RING, RING], inner: RING - 0.1, clear: 4.9, covered: [[209.3, 343.1]], lanes: [4.45, 3.6], wall: MID, rail: 'wall',
    line: [[2820.3, -3268, 121.65], [2825.7, -3240, 120.7], [2830.7, -3212, 119.62], [2835.4, -3180, 118.12], [2839.9, -3150, 116.6], [2844.3, -3120, 114.95], [2848.3, -3095, 113.65], [2851.4, -3075, 112.92], [2853.4, -3063, 112.55], [2858.4, -3040, 112.22], [2865, -3010, 111.82], [2871.6, -2980, 111.4], [2878.2, -2950, 110.98], [2882.8, -2929, 110.72], [2888.8, -2905, 110.85], [2894.9, -2880, 111.38], [2901.5, -2855, 111.8], [2906.1, -2838, 112.02]],
  },
  // The underground, going north: it comes in under the bridge, whose west end stands on the wall, and disappears under Storogården, where
  // the tubes of tracks.ts go on from it: it ends just past where both of them begin.
  {
    name: 'Underground at Storo', kind: 'rail', half: [9.5, 8.2], inner: 8.1, clear: 4.8, covered: [[49.5, 999]], wall: 0.9, flush: [[-1, 0, 40]], none: [[1, 0, 49.5]], on: [[-8.1, -3.5], [2, 7.4]],
    line: [[2814.6, -2955, 110.72], [2809.2, -2976, 110.72], [2803.7, -2997, 110.72], [2800.2, -3010, 110.68], [2797.5, -3020, 110.5], [2794.83, -3029, 110.15], [2794.73, -3031.7, 110.07]],
  },
  // The siding has a short tunnel of its own beside the main line, through the corner of the plateau that Storogården stands on.
  {
    name: 'Siding at Storo', kind: 'rail', half: [[0, 2.8, 2.8], [8, 3.3, 2.8], [80, 3.3, 2.8]], inner: 2.6, clear: 4.7, covered: [[19.5, 999]], none: [[-1, 0, 19.5], [1, 0, 19.5]],
    line: [[2820.8, -2984, 112.6], [2816.8, -3001, 113], [2812.6, -3018, 113.4], [2808, -3038, 113.87], [2803.9, -3055, 114.28], [2803.8, -3055.6, 114.29]],
  },
  // Gjøvikbanen in its trench: a wall to the west, where the houses are, and a bank of grass to the east.
  {
    name: 'Gjøvikbanen at Storo', kind: 'rail', half: [[0, 2.8, 6.5], [16, 2.8, 6.5], [19, 3.6, 6.5], [60, 5.1, 6], [71.5, 5.1, 6], [74.5, 10.2, 6], [125, 10.2, 5]], inner: 3, clear: 5.5, covered: [], none: [[-1, 0, 18.5], [-1, 71, 75], [1, 0, 130]],
    line: [[2826.6, -2985, 112.75], [2823, -3001, 112.98], [2821, -3010, 113.12], [2817, -3029, 113.6], [2810, -3059, 114.35], [2802.5, -3092, 115.1], [2798.5, -3110, 115.62]],
  },
] satisfies CutPlan[]).map((p) => new Cut(p));
export const [RING3, METRO, SIDING, MAIN] = CUTS;
