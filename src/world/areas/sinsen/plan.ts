import type { DeckPlan, Pier } from '../../decks';

/**
 * Sinsenkrysset. Trondheimsveien goes over everything on two bridges, the roundabout lies under them on the level of the old ground, Ring 3
 * passes under the roundabout in a cutting and goes on as a wide viaduct over Hans Nielsen Hauges gate. The tram runs beside it all, through
 * one tunnel under the slip road from the roundabout towards town and one under Ring 3. The lines are the map's, the heights those of
 * Kartverket's surface and terrain models. Numbers, columns, railings and lamps are guesses.
 */
const ROAD: DeckPlan['marks'] = [{ at: -3.6, w: 0.15 }, { at: 0, dash: [3, 6] }, { at: 3.6, w: 0.15 }];
const lamps = (from: number, to: number, step: number, side: number): [number, number][] => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => [from + i * step, side]);
const pairs = (...s: number[]): Pier[] => s.map((at) => ({ s: at, at: [-2.6, 2.6], size: 0.55, head: 0.9 }));

// Trondheimsveien is a little narrower towards the tram, so that this has its free space between the two bridges.
const town: DeckPlan = {
  name: 'Trondheimsveien towards town', half: [4.35, 5], rails: ['guard', 'guard'], marks: ROAD,
  line: [[3268.2, -2208.6, 117.35], [3245.6, -2189.3, 117.85], [3223.1, -2169.6, 118.8], [3193, -2144, 119.5], [3170, -2124.4, 119.4], [3145.5, -2103.4, 118.9], [3121.4, -2083.1, 117.9], [3098.4, -2063.4, 116.5], [3076, -2043.5, 114.85], [3057.3, -2026.7, 113.3]],
  span: [36, 252], solid: [[0, 36], [252, 279]], piers: [...pairs(62, 88, 112, 138, 152, 178), ...[213, 234].map((s) => ({ s, at: [-0.4, 3], size: 0.55, head: 0.9 }))], lamps: lamps(12, 270, 36, 5.2),
};
const townRail: DeckPlan = { name: 'Trondheimsveien towards town over the railway', half: [4.35, 5], thick: 0.9, marks: ROAD, line: [[3057.3, -2026.7, 113.3], [3046, -2016.5, 112.35], [3037.2, -2008.6, 111.75]] };
const away: DeckPlan = {
  name: 'Trondheimsveien from town', half: [4.35, 5], rails: ['guard', 'guard'], marks: ROAD,
  line: [[3061.7, -2007.8, 112.8], [3087.4, -2030.9, 114.75], [3107, -2048.6, 116.3], [3121.1, -2061.2, 117.3], [3140, -2079.2, 118.35], [3157, -2096, 119], [3174, -2112.3, 119.5], [3189.9, -2128.1, 119.5], [3206.5, -2143, 119.3], [3229.2, -2163.2, 118.75], [3252.2, -2183.4, 117.85], [3274.1, -2201.2, 117.4]],
  span: [35, 248], solid: [[0, 35], [248, 288]], piers: pairs(68, 94, 120, 143, 184, 210, 236), lamps: lamps(20, 270, 36, 5.2),
};
const awayRail: DeckPlan = { name: 'Trondheimsveien from town over the railway', half: [4.35, 5], thick: 0.9, marks: ROAD, line: [[3041.7, -1989.8, 111.2], [3052, -1999.1, 112], [3061.7, -2007.8, 112.8]] };
/** The roundabout where Ring 3 passes under it. */
const round = (name: string, line: [number, number][]): DeckPlan => ({ name, half: [5, 5], rails: ['bars', 'bars'], thick: 1, marks: [{ at: 0, dash: [1, 3] }], line: line.map(([x, z]) => [x, z, 113.32]) });
const north = round('Roundabout over Ring 3, north', [[3172.5, -2153.9], [3167.1, -2152.7], [3161.9, -2150.8], [3157.1, -2148], [3152.8, -2144.4], [3149.2, -2140.2], [3146.8, -2136]]);
const south = round('Roundabout over Ring 3, south', [[3184.5, -2089.7], [3190, -2091.2], [3196, -2094.9], [3201.2, -2100], [3205.2, -2106.3], [3208.2, -2112.6], [3209, -2117.5]]);

/** Ring 3 with its slip roads, all on one slab. */
const viaduct: DeckPlan = {
  name: 'Ring 3 over Hans Nielsen Hauges gate', rails: ['guard', 'guard'], thick: 1.3,
  line: [[3102.1, -2227.1, 110], [3091.7, -2244, 110.3], [3082.1, -2260.3, 110.65], [3072, -2279.2, 111], [3064.6, -2296.8, 111.25], [3057.1, -2314.5, 111.55], [3049.2, -2333.6, 111.65], [3041.4, -2352.8, 111.75], [3031.3, -2384.4, 112.05], [3022.4, -2413.9, 112.2]],
  half: [[0, 22.8, 14.1], [20, 21.8, 12.8], [40, 20.6, 12.2], [60, 19.4, 11.2], [80, 18.1, 8.2], [98.5, 17, 5.3], [130, 16.3, 5.3], [204, 16.7, 5.3]],
  marks: [{ at: -3.6, w: 0.15 }, { at: 0, dash: [3, 6] }, { at: 3.6, w: 0.15 }, { at: -6.6, w: 0.15 }, { at: -10.4, dash: [3, 6], from: 30 }, { at: -14.6, w: 0.15, from: 60 }, { at: -13.6, w: 0.15, to: 60 }],
  piers: [
    { s: 19, at: [-4.2, 3.1], size: 0.5 }, { s: 34, at: [-18, -11, -4, 2.9, 9.9], size: 0.5 }, { s: 49, at: [-17.1, -10.5, -3.9, 2.7, 9.2], size: 0.5 }, { s: 67, at: [-15.9, -8.1, -0.2, 7.6], size: 0.5 }, { s: 81, at: [-15, -8.2, -1.3], size: 0.5 },
    ...[104, 118, 135, 152, 169, 185].map((s) => ({ s, at: [-13.5, -5.4, 2.8], size: 0.5 })),
  ], lamps: [...lamps(15, 195, 36, -5.1)],
};

const rail: Partial<DeckPlan> = { thick: 0.9, abut: [true, true] };
const slip: DeckPlan = { ...rail, name: 'Slip road over the railway', half: [5, 5], rails: ['guard', 'guard'], line: [[3059.5, -2042.8, 112.3], [3046, -2031, 112.15], [3033.5, -2019.6, 111.8]] };
const merge: DeckPlan = { ...rail, name: 'Slip road from town over the railway', half: [5, 4.5], rails: ['guard', 'bars'], line: [[3041.5, -1976.8, 110.6], [3054, -1987.4, 111.85], [3067, -1998, 112.1]] };
const cycle: DeckPlan = { ...rail, name: 'Cycleway over the railway', foot: true, thick: 0.6, half: [1.7, 1.7], rails: ['bars', 'bars'], line: [[3056, -2047.6, 112.4], [3043, -2037.5, 112.4], [3027.3, -2024.3, 112]] };
const walk: DeckPlan = { ...rail, name: 'Pavement over the railway', foot: true, thick: 0.6, half: [1.6, 1.6], rails: ['bars', 'bars'], line: [[3067.5, -1992.3, 112], [3056, -1982.4, 111.7], [3044.5, -1972.8, 110.4]] };
/** Over the tram, from the middle of the roundabout to the cycleway along Trondheimsveien. */
const tram: DeckPlan = { name: 'Footbridge over the tram', foot: true, thick: 0.45, beam: 0.25, half: [1.9, 1.9], rails: ['bars', 'bars'], line: [[3128.2, -2127.2, 110.5], [3121.4, -2125.8, 112.05], [3116.9, -2124, 112.4], [3113.3, -2122.2, 112.3], [3100.4, -2114.3, 110.85]] };
const ring: DeckPlan = { name: 'Footbridge over Ring 3', foot: true, thick: 0.55, beam: 0.25, half: [1.9, 1.9], rails: ['bars', 'bars'], line: [[3166.8, -2112.9, 111.7], [3169.8, -2115.4, 112], [3178.4, -2123.3, 112.55], [3187, -2131.3, 112.3], [3192, -2135.8, 111.2]] };

export const SINSEN: readonly DeckPlan[] = [town, away, townRail, awayRail, north, south, viaduct, slip, merge, cycle, walk, tram, ring];
