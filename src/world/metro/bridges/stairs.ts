/**
 * The stairs at Bekkestua: from the middle of the platforms up to the footbridge beside Bekkestua bru, on over the track to the bus terminal, and
 * down again to the street on the near side of it. Lines are the map's (OpenStreetMap ways 212414092, 212414097, 212414101, 212414106, 212414095
 * and 212414105), the bridge as high as Bekkestua bru (survey.ts), the feet on the platform and the land. No graphics.
 */
import { FLIGHTS } from '../../areas/steast/plan';
import type { DeckPlan } from '../../decks';

const STAIR = { foot: true, stepped: true, thick: 0.32, beam: 0.12, half: [1.1, 1.1], rails: ['bars', 'bars'], abut: [false, false] } as const;
export const STAIRS: readonly DeckPlan[] = [
  { ...STAIR, name: 'Stairs from the platforms at Bekkestua', line: [[-7696.8, 119.6, 63.08], [-7703.3, 123.8, 66.3], [-7704.9, 124.85, 66.3], [-7709.4, 127.7, 68.69], [-7711.12, 128.73, 68.69]], piers: [{ s: 8.7, at: [-0.7, 0.7], size: 0.11 }] },
  {
    ...STAIR, stepped: undefined, name: 'The footbridge beside Bekkestua bru', thick: 0.5, half: [1.4, 1.4], abut: [false, true], shut: [true, false],
    line: [[-7711.3, 130.4, 68.7], [-7718.8, 121.4, 68.72], [-7725.6, 113.3, 69.05], [-7735.4, 101.5, 69.62], [-7737.4, 99, 69.64]],
    openings: [[1, 0.1, 2.5], [1, 21, 23.6]], piers: [{ s: 0.8, at: [-0.8, 0.8], size: 0.14 }, { s: 20.2, at: [-0.8, 0.8], size: 0.14 }],
  },
  { ...STAIR, name: 'Stairs from the street to the footbridge at Bekkestua', line: [[-7716.3, 116.7, 63.95], [-7720.9, 111.95, 69], [-7721.6, 111.3, 69]] },
  { ...STAIR, stepped: undefined, name: 'The landing at the head of the stairs from the street at Bekkestua', half: [1.2, 1.2], shut: [true, false], openings: [[0, 0.15, 2.55]], line: [[-7721.4, 109.6, 69], [-7722.4, 110.5, 69], [-7724.55, 112.4, 69.02]], piers: [{ s: 1.4, at: [-0.7, 0.7], size: 0.11 }] },
  ...FLIGHTS, // last, as those of Bekkestua are known by their places in the list
];
