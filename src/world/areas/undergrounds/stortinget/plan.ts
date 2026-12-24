/**
 * Stortinget: one wide hall with a platform on either side, and a hall for tickets that crosses over the tracks. South of it escalators go
 * up under Karl Johans gate, to the stairs on Egertorget and the slope to Øvre Slottsgate; north of it others go up under Grensen, to
 * two doorways in the house between Akersgata and Grensen and to Lille Grensen. Places are OpenStreetMap's (railway=subway_entrance and the
 * footways with layer -1 and -2). Heights: the rails and the ground are the map's. As its rails lie higher than the real ones, the southern
 * escalators are shorter than they are; the northern ones have about their length.
 */
import type { StationPlan } from '../laid';
import type { Shell } from '../shells';

export const SHELL: Shell = { station: 'Stortinget', ceiling: 6.3, roof: false, walls: false, lights: false, furniture: false };
/** The floor of the ticket hall, and of the hall over the southern escalators. */
export const HALL = 2.98, UPPER = 7.88, NORTH = 12.95;
/** The slab under the ticket hall where it crosses the tracks: its underside is a little more than 4.4 m over them. */
export const SLAB = 0.3;
const WEST = -1.11, MID = -0.81;

export const PLAN: StationPlan = { station: 'Stortinget', strips: [
  { id: 'concourse', wide: 10, high: 3.1, shut: 'both', path: [[822.8, 521, HALL], [824.4, 541, HALL], [819.3, 575, HALL], [815.7, 586.1, HALL], [812.5, 592.4, HALL]] },
  { id: 'lower', wide: 7, high: 2.9, shut: 'end', path: [[813, 591.4, HALL], [807.2, 603.1, HALL], [797.4, 623.1, HALL]] },
  { id: 'hub', wide: 8.4, high: 3, shut: 'both', path: [[793.9, 630.3, UPPER], [788.1, 641.7, UPPER], [786.2, 645.6, UPPER]] },
  { id: 'south escalators', wide: 5.4, high: 3.2, path: [[798.1, 621.6, HALL], [797.75, 622.35, HALL], [794, 630.1, UPPER, 'escalator'], [793.7, 630.8, UPPER]] },
  { id: 'north hall', wide: 7, high: 2.6, shut: 'both', path: [[814.9, 505.6, NORTH], [811.5, 498.7, NORTH]] },
  { id: 'north escalators', wide: 5.4, high: 3, path: [[823.1, 521.5, HALL], [822.7, 520.6, HALL], [814.96, 504.9, NORTH, 'escalator'], [814.6, 504.2, NORTH]] },

  // From the platforms: the middle stairs, and those at the western ends.
  { id: 'north corridor', wide: 4, high: 2.6, shut: 'start', path: [[853, 544.3, HALL], [848.3, 543.6, HALL], [828, 541, HALL]] },
  { id: 'north stairs', wide: 3.6, high: 2.6, path: [[846.6, 554.9, MID], [846.85, 553.3, MID], [847.8, 546.8, HALL, 'stairs'], [848, 545.3, HALL]] },
  { id: 'north-west stairs', wide: 3.4, high: 2.6, path: [[800.9, 548.3, WEST], [801.3, 539.9, WEST], [808, 540, WEST], [815.2, 540.1, HALL, 'stairs'], [820, 540.2, HALL]] },
  { id: 'south corridor', wide: 4, high: 2.6, shut: 'start', path: [[849, 585.1, HALL], [843, 584.2, HALL], [822, 580.8, HALL]] },
  { id: 'south stairs', wide: 3.6, high: 2.6, path: [[844.95, 570.1, MID], [844.7, 571.8, MID], [843.7, 578.4, HALL, 'stairs'], [843.4, 582.6, HALL]] },
  { id: 'south-west stairs', wide: 3.4, high: 2.6, path: [[798.4, 563.3, WEST], [797.4, 577, WEST], [802, 577.6, WEST], [809.2, 578.65, HALL, 'stairs'], [814.2, 579.35, HALL]] },

  // To the street.
  { id: 'egertorget', wide: 4, high: 2.6, path: [[786.6, 641.1, UPPER], [780.2, 637.9, UPPER], [771.6, 633.6, 13.82, 'stairs']], mouth: { kind: 'open', name: 'Egertorget', sky: 7.6, lip: 13.74, street: 13.82 } },
  { id: 'øvre slottsgate', wide: 3.6, high: 2.6, path: [[787, 644, UPPER], [786.1, 647.4, UPPER], [775.9, 669.9, 10.1], [765, 692.3, 12.68]], mouth: { kind: 'open', name: 'Øvre Slottsgate', sky: 24.6, lip: 13.15, street: 12.68 } },
  { id: 'lille grensen', wide: 3.4, high: 2.6, path: [[813, 503.4, NORTH], [809.5, 505.6, NORTH], [794.3, 515.5, 12.85], [785.9, 518.5, 12.8], [766.4, 525.2, 14.79]], mouth: { kind: 'open', name: 'Lille Grensen', sky: 20.6, lip: 15.8, street: 14.79 } },
  { id: 'grensen landing', wide: 4.4, high: 2.6, shut: 'both', path: [[801.6, 464.5, 12.65], [799, 468.2, 12.65]] },
  { id: 'grensen passage', wide: 3, high: 2.6, path: [[812.2, 500.2, NORTH], [808.8, 487, 12.85], [801.6, 467.6, 12.65]] },
  { id: 'grensen', wide: 2.8, high: 2.6, path: [[799.4, 467.5, 12.65], [798.86, 468.23, 12.65], [795.68, 472.73, 15.8, 'stairs'], [795.42, 473.1, 15.8]], mouth: { kind: 'house', name: 'Grensen', sky: 5.4, lip: 15.8, street: 15.8 } },
  { id: 'akersgata landing', wide: 4.4, high: 2.6, shut: 'both', path: [[814.5, 467.55, 13.15], [818.2, 469.85, 13.15]] },
  { id: 'akersgata passage', wide: 3, high: 2.6, path: [[813.4, 500.6, NORTH], [816.2, 480, 13.1], [815.9, 469.9, 13.15]] },
  { id: 'akersgata', wide: 2.8, high: 2.6, path: [[817.8, 469.6, 13.15], [818.92, 470.27, 13.15], [823.92, 473.32, 16.33, 'stairs'], [824.3, 473.55, 16.33]], mouth: { kind: 'house', name: 'Akersgata', sky: 5.9, lip: 16.33, street: 16.33 } },
] };
