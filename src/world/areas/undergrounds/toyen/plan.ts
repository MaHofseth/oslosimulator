/**
 * Tøyen: two halls in the rock, one for the trunk line with a platform on either side, and a single track to the north-west of it that
 * curves off towards Carl Berners plass; a passage joins them. Stairs and escalators go up along the outside of the trunk's hall to a
 * passage that crosses over it, with one way out to the square by Tøyen senter and one towards Kampen. Places are OpenStreetMap's
 * (railway=subway_entrance and the footways with layer -1 to -3); the rails and the ground are the map's.
 */
import type { StationPlan } from '../laid';
import type { Shell } from '../shells';

export const SHELL: Shell = { station: 'Tøyen', ceiling: 6.4, roof: false, walls: false, lights: false, furniture: false };
/** The floor of the passage over the tracks. */
export const HALL = 29.4;

export const PLAN: StationPlan = { station: 'Tøyen', strips: [
  { id: 'passage', wide: 6, high: 2.9, shut: 'both', path: [[2674.2, 342.8, HALL], [2665.4, 353.9, HALL], [2660.5, 358.6, HALL], [2645, 361, HALL]] },
  { id: 'link', wide: 2.6, high: 2.6, path: [[2665.7, 306.6, 19.4], [2668, 308, 19.4], [2661.9, 321.9, 19.86], [2664.5, 324, 19.86]] },
  { id: 'escalators', wide: 3.6, high: 2.9, path: [[2681.8, 326.9, 20.47], [2683.9, 328.6, 20.47], [2682.2, 330.7, 20.47], [2672.6, 342.8, HALL, 'escalator'], [2671.9, 343.7, HALL]] },
  { id: 'stairs', wide: 2.4, high: 2.6, path: [[2662.6, 322.5, 19.85], [2661, 324.7, 19.85], [2655.2, 332, 24.86, 'stairs'], [2654.4, 333, 24.86], [2649.2, 339.5, HALL, 'stairs'], [2645.2, 346, HALL], [2646.2, 358.7, HALL]] },

  { id: 'tøyen senter', wide: 3.4, high: 2.6, path: [[2646.8, 361, HALL], [2645.4, 361.6, HALL], [2639.8, 363.8, 32.74, 'stairs'], [2638.6, 364.3, 32.74]], mouth: { kind: 'housed', name: 'Tøyen senter', sky: 6.4, lip: 33, street: 32.74 } },
  { id: 'kampen', wide: 3.2, high: 2.45, path: [[2650, 360.4, HALL], [2647.2, 366.4, HALL], [2634.9, 376.9, HALL], [2631.7, 379.7, 31.79, 'stairs']], mouth: { kind: 'open', name: 'Tøyen torg  Kampen', sky: 5.6, lip: 32, street: 31.79 } },
] };
