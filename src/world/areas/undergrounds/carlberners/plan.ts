/**
 * Carl Berners plass: a hall in the rock with a platform on either side of the two tracks, and lower down, nearer the street, the hall for
 * tickets, from which a passage goes on under the tracks. From Grenseveien one walks down into it by a slope at the corner of the brick
 * houses to the north, or by stairs beside those to the south. Places are OpenStreetMap's (railway=subway_entrance and the footways with
 * layer -1 and -2). The rails and the ground are the map's; there the western platform lies higher over the hall for tickets than it does.
 */
import type { StationPlan } from '../laid';
import type { Shell } from '../shells';

export const SHELL: Shell = { station: 'Carl Berners plass', ceiling: 7.4, roof: false, walls: false, lights: false, furniture: false };
/** The floor of the hall for tickets and the passage under the tracks. */
export const HALL = 51.2;

export const PLAN: StationPlan = { station: 'Carl Berners plass', strips: [
  { id: 'hall', wide: 9, high: 3, shut: 'both', path: [[2821.5, -833.6, HALL], [2845, -834, HALL]] },
  { id: 'under the tracks', wide: 5, high: 2.6, shut: 'end', path: [[2844.4, -833.6, HALL], [2867, -833, HALL], [2902, -826.6, HALL]] },
  { id: 'to track 2', wide: 3.4, high: 2.7, path: [[2860.5, -834.5, HALL], [2860.6, -838.7, HALL], [2865.55, -838.55, HALL], [2875.5, -838, 56.95, 'escalator'], [2883.9, -837.5, 56.98]] },
  { id: 'to track 1', wide: 3.4, high: 2.7, path: [[2900.1, -828, HALL], [2899.3, -823.5, HALL], [2897.65, -814.4, 56.54, 'escalator'], [2897.25, -812.2, 56.54], [2894.7, -811.7, 56.54]] },

  { id: 'grenseveien north', wide: 3.2, high: 2.45, path: [[2822.6, -834.6, HALL], [2796.5, -836.6, 53.85]], mouth: { kind: 'open', name: 'Grenseveien nord', sky: 13, lip: 55.4, street: 53.85 } },
  { id: 'grenseveien south', wide: 3, high: 2.6, path: [[2822.2, -831.2, HALL], [2803, -830.1, HALL], [2793.4, -825, 50.6], [2789.9, -818.2, 50.6], [2787.3, -813.1, 53.75, 'stairs']], mouth: { kind: 'open', name: 'Grenseveien sør', sky: 6.2, lip: 53.6, street: 53.75 } },
] };
