import type { DeckPlan, Spot3 } from '../../decks';

/**
 * Sæter. The trams go over Nordstrandveien and Fjellklangveien on a viaduct, with the stop on the embankment north of it and stairs up to both platforms
 * from the pavement. The line, the edges and the stairs are OpenStreetMap's; the height of the deck, the streets under it and where the banks end are
 * from Kartverket's laser survey. How thick it is, its columns and its railings are guesses. The rails get their heights in tools/saeter.mjs.
 */
/** Between the two tracks, southwards, at the height of the rails. */
const AXIS: readonly Spot3[] = [[3956.82, 6380.6, 117.31], [3959.42, 6392, 117.43], [3960.82, 6398.05, 117.48], [3962.87, 6407, 117.5], [3964.91, 6416, 117.45], [3967.58, 6428, 117.25], [3970.25, 6440, 116.95], [3972.95, 6452, 116.55], [3974.95, 6460.9, 116.2]];
export const BRIDGE: DeckPlan = {
  name: 'Trams over Nordstrandveien', foot: true, line: AXIS, half: [4.75, 5.3], beam: 0.25, thick: 0.95, rails: ['bars', 'bars'],
  piers: [18.9, 35.7, 49.7, 64.7].map((s) => ({ s, at: [-2.9, 2.6], size: [0.75, 0.75] as const, head: 0.35 })),
};

/** Three flights and two landings on each side of the line, from the pavement up to the end of the platform: [x, z, height]. */
export const STAIRS: readonly (readonly Spot3[])[] = [
  [[3953.6, 6397, 111.5], [3952.7, 6392.7, 113.4], [3952.4, 6391.3, 113.4], [3951.4, 6387.2, 115.25], [3951.1, 6385.9, 115.25], [3950, 6381.2, 117.35], [3949.8, 6380.3, 117.36]],
  [[3966.7, 6396.3, 112.7], [3965.9, 6392.5, 114.25], [3965.6, 6391.2, 114.25], [3964.8, 6387.7, 115.65], [3964.5, 6386.7, 115.65], [3963.6, 6382.5, 117.3], [3962.8, 6379, 117.32]],
];
export const HALF = 1;
const WALKS: readonly DeckPlan[] = STAIRS.map((line, i) => ({ name: `Stairs at Sæter ${i + 1}`, foot: true, line, half: [HALF, HALF], beam: 0.12, span: null, rails: ['bars', 'bars'] }));
export const SAETER: readonly DeckPlan[] = [BRIDGE, ...WALKS];

/** Whether a place on the tracks is up on the viaduct, so that no bed of stones is painted on the ground for it. */
export const aloft = (x: number, z: number): boolean => z > 6384 && z < 6458 && x > 3950 && x < 3985;
/** Whether a place is under the viaduct or within a metre of it: no street lamp, taller than the deck, has room there. */
export const beneath = (x: number, z: number): boolean => { const s = (x - 3960.8) * 0.2217 + (z - 6398) * 0.9751, o = (x - 3960.8) * 0.9751 - (z - 6398) * 0.2217; return s > -19 && s < 66 && o > -6.3 && o < 5.75; };
