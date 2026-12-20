import type { DeckPlan, Pier, Spot3 } from '../../decks';

/**
 * Storo. Grefsenveien and the trams go over the railway and the underground on Storo bru, and at once over Ring 3, which runs in a tunnel under
 * the crossroads (cuts.ts). The tram stop is on the bridge; stairs lead from it to a hall half-way down, and from there to the platform of the
 * underground. Lines are the map's. The road lies level with the rails of the map, which are up to 0.35 m under the true height (tools/storo.mjs). Heights of the hall and the passage follow
 * from the number of steps on the map. Thickness, columns, parapets and lamps are guesses.
 */
const AXIS: readonly Spot3[] = [[2799.4, -2974.7, 117.8], [2803.5, -2975.8, 118.02], [2807.5, -2976.8, 118.26], [2812, -2977.9, 118.52], [2817, -2979, 118.77], [2824, -2980.6, 118.9], [2831, -2982.3, 118.75], [2837, -2983.7, 118.56], [2842, -2984.8, 118.45], [2847, -2986, 118.42]];
/** The same line so many metres to the right, as a pavement. */
const beside = (o: number, from: number, to: number): Spot3[] => AXIS.slice(from, to).map(([x, z, y], i) => { const a = AXIS[Math.max(0, from + i - 1)], b = AXIS[Math.min(AXIS.length - 1, from + i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - ((b[1] - a[1]) / l) * o, z + ((b[0] - a[0]) / l) * o, y + 0.12]; });
/** Between the tracks below: the two of the underground, the siding and the main line. */
const PIERS: readonly Pier[] = [{ s: 17.2, at: [-13, -8, -3, 2, 7, 12], size: 0.4, head: 0.3 }, { s: 34.5, at: [-13, -8, -3, 2, 7, 12], size: 0.4, head: 0.3 }];
const WHITE = 0.13;
export const BRIDGE: DeckPlan = {
  name: 'Storo bru', line: AXIS, half: [14.6, 16], rails: ['none', 'none'], beam: 0.12, thick: 0.75, walk: true, piers: PIERS, abut: [false, true],
  marks: [{ at: -9.7, dash: [1, 3], from: 9.8, w: WHITE }, { at: -5.1, w: WHITE, from: 4 }, { at: 5.1, w: WHITE, from: 4 }, { at: 8.6, dash: [3, 1], from: 8.4, w: WHITE }, { at: 12.2, dash: [3, 1], from: 8.4, w: WHITE }],
};
const PAVE = { thick: 0.8, beam: 0.3, foot: true, abut: [false, true] } as const;
const north: DeckPlan = { ...PAVE, name: 'Storo bru, north pavement', line: beside(-17.3, 0, 10), half: [2.7, 2.7], rails: ['bars', 'none'], piers: [{ s: 17.2, at: [0], size: 0.4, head: 0.3 }, { s: 34.5, at: [0], size: 0.4, head: 0.3 }] };
/** The pavement begins on firm ground, as the way down to the station cuts in close by. */
const BEFORE: Spot3 = [2799.3, -2956.1, 117.75];
// The south pavement has a gap in its parapet where the stairs come up.
const south = (name: string, from: number, to: number, right: 'wall' | 'none', abut: readonly [boolean, boolean]): DeckPlan => ({ ...PAVE, name: `Storo bru, south pavement ${name}`, line: from ? beside(17.9, from, to) : [BEFORE, ...beside(17.9, from, to)], span: from ? undefined : [5, 100], half: [1.9, 1.9], rails: ['none', right], abut });
const SOUTH = [south('west', 0, 5, 'wall', [false, false]), south('by the stairs', 4, 6, 'none', [false, false]), south('east', 5, 10, 'wall', [false, true])];

// ---------- the station ----------
/** The platform lies between the two tracks, 1.05 m over their rails, and has one long roof. */
export const RAIL = 110.95, TOP = 112, HALL = 115.3, ROOF = 116;
export const PLATFORM: DeckPlan = { name: 'Platform of the underground at Storo', foot: true, line: [[2816.7, -2946.3, TOP], [2823, -2920, TOP], [2832, -2883, TOP], [2842.3, -2840.9, TOP]], half: [3.3, 3.3], span: null, rails: ['none', 'none'] };
export const COVER: DeckPlan = { name: 'Roof over the platform at Storo', foot: true, line: [[2816.9, -2945.4, ROOF], [2825.6, -2909, ROOF], [2842.3, -2840.9, ROOF]], half: [4.1, 4.1], thick: 0.45, beam: 0, rails: ['none', 'none'], abut: [false, false] };
const way = (name: string, line: readonly Spot3[], half: number, rails: DeckPlan['rails'] = ['bars', 'bars'], more: Partial<DeckPlan> = {}): DeckPlan => ({ name: `Storo station, ${name}`, foot: true, line, half: [half, half], thick: 0.35, beam: 0.08, rails, abut: [false, false], ...more });
/** Level floors. */
export const FLOORS: readonly DeckPlan[] = [
  way('way in from the west', [[2797.6, -2940.6, 116.25], [2801.6, -2943, 116], [2802.2, -2949.5, HALL], [2804.6, -2953.4, HALL]], 1.5, ['bars', 'bars'], { span: [3, 100] }),
  way('hall', [[2803.4, -2953.2, HALL], [2811.4, -2955.3, HALL], [2819.4, -2957.2, HALL]], 2.1, ['none', 'none']),
  way('passage under the bridge', [[2813.4, -2957.2, HALL], [2809, -2976, HALL], [2804.2, -2996.4, HALL], [2803.9, -2998, HALL]], 1.4, ['bars', 'bars']),
  way('landing', [[2802.5, -2998.2, HALL], [2806.2, -2999.1, HALL]], 1.3, ['none', 'none']),
  way('landing by the bridge', [[2826.7, -2956.8, 119.02], [2825.8, -2961, 119.02]], 1.35, ['none', 'bars'], { half: [1.35, 1.8] }),
  way('end of that landing', [[2825.4, -2956.4, 119.02], [2828.1, -2957, 119.02]], 0.12, ['none', 'bars']),
  way('way out by Storogården', [[2811.5, -3000, 118.9], [2811.2, -3004, 119], [2810.4, -3007.5, 118.98]], 1.3, ['none', 'none'], { span: [0, 4] }),
];
/** Flights of steps, for walking on as ramps. The steps themselves are drawn in station.ts. */
export const STAIRS: readonly DeckPlan[] = [
  way('east stairs to the platform', [[2817, -2955.1, HALL], [2819, -2946.8, TOP]], 1),
  way('west stairs to the platform', [[2813, -2954.2, HALL], [2815, -2945.9, TOP]], 1),
  way('stairs to the tram', [[2818.9, -2957.1, HALL], [2825, -2958.55, 119]], 1.2, ['bars', 'bars'], { half: [1.9, 1.2] }),
  way('stairs to Storogården', [[2806, -2999, HALL], [2811.8, -3000.4, 118.92]], 1.2),
];
/** The two roofs of lattice over the ways in, by their outlines on the map. They keep the rain out. */
export const ENTRANCES: readonly { top: number; p: readonly (readonly [number, number])[]; /** Columns: x, height of the foot, z. */ posts: readonly Spot3[] }[] = [
  { top: 121.6, p: [[2800.5, -2943], [2803.1, -2943.3], [2803.9, -2951.8], [2811.4, -2953.5], [2813.5, -2945.5], [2820.2, -2947.1], [2818.4, -2955.1], [2827.4, -2957.1], [2826.6, -2961.1], [2803.6, -2955.8], [2801.1, -2954.9], [2798.5, -2952.8]], posts: [[2800.2, 115.2, -2944.4], [2799.4, 116, -2952.2], [2803.2, 115.2, -2955.3], [2811.6, 110.6, -2953.9], [2818.3, 110.6, -2958.8], [2827.7, 119, -2957.6]] },
  { top: 122, p: [[2771.7, -2994.8], [2815.9, -3005], [2817.2, -2999.6], [2780.7, -2991.9], [2776.7, -2989.5], [2774.1, -2992.2]], posts: [[2775, 117, -2992.6], [2785, 117.6, -2997.3], [2795.5, 117.8, -2999.7], [2793, 117.5, -2995.2], [2801.2, 118.2, -3001], [2812.4, 118.9, -3003.9], [2813, 110.6, -3000.8]] },
];
const DRY: readonly DeckPlan[] = [
  way('roof over the hall', [[2800, -2953.4, 121.6], [2814, -2955.9, 121.6], [2827, -2959, 121.6]], 2, ['none', 'none']),
  way('roof by Storogården', [[2774, -2992.4, 122], [2795, -2997.6, 122], [2816.4, -3002.3, 122]], 2.8, ['none', 'none']),
];

/** Everything that is a deck for whoever moves about, and what keeps the rain off them. */
export const STORO: readonly DeckPlan[] = [BRIDGE, north, ...SOUTH, PLATFORM, COVER, ...FLOORS, ...STAIRS, ...DRY];
/** Those drawn like every other bridge. */
export const DRAWN: readonly DeckPlan[] = [BRIDGE, north, ...SOUTH, ...FLOORS];

/** No trees and no made-up houses here: the railway with its banks, and the ground right by the walls of Ring 3. */
export const CLEAR: readonly (readonly [number, number])[] = [[2797, -2958], [2806, -2938], [2822, -2880], [2834, -2825], [2842, -2770], [2867, -2700], [2876, -2650], [2902, -2550], [2914, -2500], [2951, -2500], [2944, -2550], [2915, -2650], [2901, -2700], [2887, -2760], [2868, -2815], [2852, -2880], [2842, -2925], [2841, -2990], [2828, -3005], [2824, -3040], [2818, -3070], [2806, -3110], [2797, -3160], [2780, -3160], [2785, -3110], [2797, -3070], [2800, -3010]];
/** The stones that all tracks lie on, from the bridge to where they go out of sight. */
export const YARD: readonly (readonly [number, number])[] = [[2802, -2994], [2807, -2972], [2808, -2955], [2817, -2908], [2832, -2842], [2846, -2797], [2869, -2697], [2888, -2597], [2916, -2498], [2947, -2498], [2926, -2597], [2898, -2697], [2873, -2797], [2862, -2842], [2847, -2908], [2838, -2945], [2833, -2972], [2830, -3003], [2813, -3003]];
/** East of the bridge there is asphalt between the carriageways too, and no grass. */
export const ISLAND: readonly (readonly [number, number])[] = [[2845, -2979], [2868, -2984.4], [2888, -2988.5], [2886, -2998], [2863, -2996.5], [2842.6, -2991.5]];
/** Where sidewalks.ts lays nothing: along Ring 3 and its ramps, over the railway, and on the bridge, which has pavements of its own. */
export const NO_WALKS: readonly (readonly (readonly [number, number])[])[] = [
  [[2796, -2994], [2841, -3005], [2850, -2966], [2803, -2955]],
  [[2862, -2962], [2900, -2962], [2905, -2940], [2935, -2800], [2945, -2740], [2912, -2740], [2898, -2800], [2880, -2870], [2866, -2930]],
  [[2792, -3275], [2837, -3275], [2846, -3200], [2858, -3110], [2872, -3020], [2856, -3014], [2845, -3040], [2826, -3110], [2810, -3200]],
];
