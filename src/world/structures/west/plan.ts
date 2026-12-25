/**
 * The small bridges and underpasses of the tram lines in the west and north that had no model: Hoffselva under Lilleakerbanen at Hoff,
 * the lane under the line at Furulund, Ullernveien over it in its cutting, and the cycle path under Trondheimsveien and the tram at
 * Sinsenterrassen. Lines and widths from OpenStreetMap (ODbL), heights from Kartverket's dtm1 and dom1 (CC BY 4.0). No graphics.
 * The tram's own decks over them are drawn with the track (tracks.ts); the land and the cuttings are in land.ts.
 */
import type { DeckPlan, Spot3 } from '../../decks';

type Line = readonly Spot3[];

// ---------- Hoff ----------
/** Hoffselva from above the footbridge at Hoff down past the tram, as OpenStreetMap has it: x, z and the height of the water. It runs south. */
export const STREAM: Line = [
  [-2833.5, -806.7, 2.72], [-2831.1, -795.1, 2.55], [-2821.1, -752.8, 2.05], [-2814.5, -742.5, 1.9], [-2809, -735.6, 1.8], [-2805.4, -730.3, 1.68], [-2804, -728.1, 1.66],
  [-2799.5, -714.2, 1.62], [-2797.7, -707.8, 1.6], [-2796, -697.7, 1.56], [-2797, -686.7, 1.52], [-2805.2, -659.8, 1.4], [-2807.6, -647.8, 1.34], [-2806.7, -639.5, 1.31],
  [-2802.3, -631.3, 1.28], [-2795.4, -624.4, 1.25],
];
/** Half the width of its bed between the walls, and how deep the water is. */
export const BED = 2.8, DEEP = 0.45;

/** The cycle path beside the tram over the stream, and the two footbridges further up. They begin and end on the banks. */
export const HOFF_CYCLES: DeckPlan = {
  name: 'Cycle path over Hoffselva at Hoff', foot: true, walk: true, line: [[-2806.5, -678.2, 5.13], [-2799.4, -679, 5.08], [-2789, -680, 4.93]], half: [1.4, 1.4],
  span: [3.4, 10.9], thick: 0.7, beam: 0.25, rails: ['bars', 'bars'],
};
export const HOFF_FOOT: DeckPlan = {
  name: 'Footbridge over Hoffselva at Hoff', foot: true, line: [[-2811.2, -719.6, 4.77], [-2802, -723.1, 4.7], [-2795.9, -725.3, 4.66]], half: [1.2, 1.2], span: [6, 13.6], thick: 0.6, beam: 0.2, rails: ['bars', 'bars'],
};
export const HOFF_PATH: DeckPlan = {
  name: 'Footbridge over Hoffselva below the factory', foot: true, line: [[-2829.6, -759.7, 5.25], [-2822, -756.6, 5.15], [-2815.5, -753.8, 5.3]], half: [1.2, 1.2], span: [4.4, 12.2], thick: 0.6, beam: 0.2, rails: ['bars', 'bars'],
};

// ---------- Furulund ----------
/** The lane under Lilleakerbanen between Ullern and Furulund, from the south-west down to Bestumveien, with the height of its surface. */
export const LANE: Line = [
  [-4039.1, -403.6, 42.82], [-4035.9, -401.3, 42.61], [-4032.7, -398.9, 42.31], [-4029.4, -396.6, 41.99], [-4026.2, -394.3, 41.4], [-4023, -391.9, 40.97], [-4018.3, -389.4, 40.36],
  [-4015.7, -386.7, 40.05], [-4013.2, -384, 39.5], [-4009.3, -380, 38.85], [-4006.1, -376, 38.38], [-4002.9, -372, 38.2],
];
/** The lane that turns off it under the bridge and climbs north. It begins in the middle of the other, so that both meet open. */
export const BRANCH: Line = [[-4018.3, -389, 40.32], [-4018.4, -392.6, 40.55], [-4018.5, -397.5, 40.95], [-4018.4, -402.7, 41.38], [-4018.3, -406.6, 41.7]];

// ---------- Ullernveien ----------
/** The middle between the two tracks under Ullernveien, with their height. */
export const ULLERN_TRACKS: Line = [
  [-3937.25, -591.37, 38.47], [-3935.03, -596.95, 38.36], [-3932.51, -602.39, 38.26], [-3929.69, -607.69, 38.19], [-3926.56, -612.81, 38.11], [-3922.5, -618.51, 38.05],
  [-3918.7, -623.15, 38], [-3914.65, -627.57, 37.96], [-3910.36, -631.76, 37.93],
];
/** Half the width of the cutting at the foot of its walls. */
export const CUTTING = 5.4;
/** Ullernveien over the tram, and the cycle path beside it on a bridge of its own. Both lie on the land at their ends; over the tracks they are some 0.3 m higher than Kartverket has them, to leave 5 m for the wire. */
export const ULLERNVEIEN: DeckPlan = {
  name: 'Ullernveien over Lilleakerbanen', line: [[-3919.4, -603, 43.3], [-3921.6, -608.5, 43.75], [-3925.1, -615.4, 44.1], [-3928.5, -622.3, 44.3], [-3931.2, -627.5, 44.4]],
  half: [3.6, 3.6], span: [6.2, 20.4], thick: 0.65, beam: 0.35, rails: ['bars', 'bars'], marks: [{ at: 0, dash: [3, 3] }],
};
export const ULLERN_CYCLES: DeckPlan = {
  name: 'Cycle path over Lilleakerbanen at Ullern', foot: true, line: [[-3921.8, -597, 43], [-3922.5, -598.8, 43.1], [-3928.3, -609.9, 44], [-3933.1, -619.1, 44.1], [-3933.8, -620.8, 44.15], [-3935.3, -624.5, 44.3]],
  half: [1.4, 1.4], span: [7.5, 21.7], thick: 0.5, beam: 0.25, rails: ['bars', 'bars'],
};

// ---------- Sinsenterrassen ----------
/** The cycle path from the west, under the cycleway, both carriageways of Trondheimsveien and the tram, and up a ramp to the north-east. */
export const SINSEN_PATH: Line = [
  [2844.6, -1815.3, 93.44], [2849.6, -1813.2, 93.62], [2855.2, -1811.2, 93.72], [2860.8, -1809.1, 93.78], [2867.3, -1806.1, 93.8], [2875.5, -1802.4, 93.74], [2881.3, -1798.6, 93.68],
  [2885.6, -1795.7, 93.6], [2892.2, -1791.3, 93.52], [2900.4, -1785.9, 93.45], [2904.2, -1782.5, 93.67], [2909.6, -1776.9, 94.19], [2915, -1771.3, 94.71], [2920.4, -1765.6, 95.24],
  [2925.8, -1760, 95.73], [2929.9, -1755.8, 95.88],
];
/** Where it is a tunnel, metres along. */
export const SINSEN_COVERED: readonly [number, number] = [17.7, 63];

// ---------- all of them ----------
/** The bridges and lids added here, for decks.ts. */
// ---------- Jar ----------
/**
 * At Jar the track to Jar runs out from under the square in front of the shops and at once under Vollsveien on Jar bru. The line is the middle
 * of the two tracks, at their height, from where the cutting up from Lysakerelva comes into this place (its banks east of here: tools/jar.mjs)
 * to just past the end of the tunnel. The rails lie on Kartverket's floor of the cutting either side, and straight between under the square,
 * which is at 76.4 m, some 10 m over them, as Kartverket has it; there is a garage between.
 */
export const JAR_TRACKS: Line = [
  [-5910.64, -915.2, 63.67], [-5915.71, -916.02, 63.87], [-5921.76, -916.81, 64.09], [-5927.79, -917.44, 64.33], [-5933.84, -917.92, 64.56], [-5939.92, -918.21, 64.8],
  [-5946, -918.3, 65.02], [-5952.07, -918.19, 65.25], [-5958.14, -917.89, 65.48], [-5964.19, -917.43, 65.7], [-5970.24, -916.78, 65.91], [-5976.29, -915.96, 66.13],
  [-5982.38, -914.96, 66.35], [-5988.45, -913.78, 66.56], [-5994.54, -912.37, 66.77], [-6000.6, -910.72, 66.97], [-6006.64, -908.9, 67.17], [-6012.71, -906.89, 67.35],
  [-6016.75, -905.43, 67.46],
];
/** Where the square lies over them: from the bridge to the end of the tunnel in the map, a little inside the ends of both its tracks. */
export const JAR_COVERED = [38.5, 96.8] as const;
/** Jar bru: Vollsveien over the tracks, as Kartverket's model of the surface (dom1) has its deck, from the square's corner on the north to where it goes on over Bærumsveien. */
export const JAR_BRU: DeckPlan = {
  name: 'Jar bru, Vollsveien over the tracks', line: [[-5941.8, -903, 77.25], [-5941.8, -908.5, 77.34], [-5941.8, -918, 77.48], [-5941.7, -929.5, 77.6], [-5941.7, -933, 77.62]],
  half: [5.4, 5.4], span: [9.8, 21.3], thick: 0.6, beam: 0.35, rails: ['bars', 'bars'], marks: [{ at: 0, dash: [3, 3] }],
};

/** The same bridge on over Bærumsveien, which lies 6 m lower; between the two it stands on a bank. */
export const JAR_ROAD: DeckPlan = {
  name: 'Jar bru, Vollsveien over Bærumsveien', line: [[-5941.7, -933, 77.62], [-5941.7, -937.2, 77.64], [-5941.65, -947.5, 77.73], [-5941.6, -958.3, 77.8], [-5941.6, -962.5, 77.8]],
  half: [5.4, 5.4], span: [5.4, 24.4], thick: 0.6, beam: 0.35, rails: ['bars', 'bars'], marks: [{ at: 0, dash: [3, 3] }],
};

export const STRUCTURES: readonly DeckPlan[] = [HOFF_CYCLES, HOFF_FOOT, HOFF_PATH, ULLERNVEIEN, ULLERN_CYCLES, JAR_BRU, JAR_ROAD];

/**
 * Every bridge and short tunnel on the tram lines west of x = 400 and north of z = -300, as the map and OpenStreetMap have them, and where
 * each is modelled. `deck` names the deck of decks.ts that carries a street or a path, `track` an edge of the map the tram's own deck is
 * drawn for (tracks.ts), `cut` the cutting or tunnel of land.ts under it.
 */
export interface Structure { name: string; x: number; z: number; kind: 'bridge' | 'tunnel' | 'over'; by: string; deck?: string; cut?: string }
export const LIST: readonly Structure[] = [
  { name: 'Lilleakerbanen over Hoffselva at Hoff', x: -2803, z: -671, kind: 'bridge', by: 'here', cut: 'Hoffselva at Hoff' },
  { name: 'The turning track at Hoff over Hoffselva', x: -2801, z: -718, kind: 'bridge', by: 'here', cut: 'Hoffselva at Hoff' },
  { name: 'Cycle path over Hoffselva at Hoff', x: -2799, z: -679, kind: 'bridge', by: 'here', deck: HOFF_CYCLES.name },
  { name: 'Footbridge over Hoffselva at Hoff', x: -2802, z: -723, kind: 'bridge', by: 'here', deck: HOFF_FOOT.name },
  { name: 'Footbridge over Hoffselva below the factory', x: -2822, z: -757, kind: 'bridge', by: 'here', deck: HOFF_PATH.name },
  { name: 'Lilleakerbanen over the lane at Furulund', x: -4016, z: -388, kind: 'bridge', by: 'here', cut: 'The lane under Lilleakerbanen' },
  { name: 'Ullernveien over Lilleakerbanen', x: -3925, z: -615, kind: 'over', by: 'here', deck: ULLERNVEIEN.name, cut: 'Lilleakerbanen under Ullernveien' },
  { name: 'Cycle path over Lilleakerbanen at Ullern', x: -3928, z: -610, kind: 'over', by: 'here', deck: ULLERN_CYCLES.name },
  { name: 'Sinsenlinja over the cycle path at Sinsenterrassen', x: 2880, z: -1795, kind: 'bridge', by: 'here', cut: 'Cycle path under Trondheimsveien' },
  { name: 'The track to Jar under the square at Jar', x: -5978, z: -915, kind: 'tunnel', by: 'here', cut: 'The track to Jar under the square' },
  { name: 'Jar bru, Vollsveien over the tracks', x: -5942, z: -918, kind: 'over', by: 'here', deck: JAR_BRU.name },
  { name: 'Jar bru, Vollsveien over Bærumsveien', x: -5942, z: -948, kind: 'over', by: 'here', deck: JAR_ROAD.name },
  { name: 'The Øraker tunnel', x: -5562, z: -884, kind: 'tunnel', by: 'tracks.ts' },
  { name: 'Storo bru', x: 2822, z: -2980, kind: 'bridge', by: 'areas/storo', deck: 'Storo bru' },
  { name: 'Trondheimsveien with the tram over the railway at Sinsen', x: 3048, z: -2007, kind: 'bridge', by: 'areas/sinsen', deck: 'Trondheimsveien towards town over the railway' },
  { name: 'The tram under Trondheimsveien at Sinsenkrysset', x: 3121, z: -2091, kind: 'tunnel', by: 'areas/sinsen' },
  { name: 'The tram under Ring 3 at Sinsenkrysset', x: 3106, z: -2214, kind: 'tunnel', by: 'areas/sinsen' },
  { name: 'Footbridge over the tram at Sinsenkrysset', x: 3114, z: -2121, kind: 'over', by: 'areas/sinsen', deck: 'Footbridge over the tram' },
  { name: 'The metro over the tram at Forskningsparken', x: -395, z: -2819, kind: 'over', by: 'areas/forskningsparken', deck: 'Forskningsparken, tracks' },
  { name: 'Ring 3 over Gaustadalléen', x: -580, z: -3045, kind: 'over', by: 'areas/gaustad', deck: 'Ring 3 westbound' },
  { name: 'Majorstuen footbridge', x: -819, z: -1388, kind: 'over', by: 'areas/majorstuen', deck: 'Majorstuen footbridge' },
];
