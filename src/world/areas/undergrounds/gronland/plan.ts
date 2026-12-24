/**
 * Grønland: two platforms under the houses, and over them a hall for tickets and an arcade of small shops that runs along over the tracks.
 * Escalators go up behind the platforms. One comes out in the front of the station house on Grønlands torg, in Olafiagangen, on the corner
 * towards Vaterland, and in the round house by Vaterlands bru. Places are OpenStreetMap's (railway=subway_entrance and the footways with
 * layer -1). The rails are the map's, which lie deeper than the real ones: where the escalators are, there are only 27 steps in truth.
 */
import type { StationPlan } from '../laid';
import type { Shell } from '../shells';

export const SHELL: Shell = { station: 'Grønland', ceiling: 5.2, roof: false, walls: false, lights: false, furniture: false };
/** The floor of the hall for tickets and the arcade. */
export const HALL = 0;

export const PLAN: StationPlan = { station: 'Grønland', strips: [
  { id: 'hall', wide: 9, high: 3.1, shut: 'both', path: [[1759, 616.5, HALL], [1756.2, 649.5, HALL]] },
  { id: 'arcade', wide: 6, high: 2.9, shut: 'end', path: [[1760.6, 633.2, HALL], [1848.8, 640.4, HALL]] },
  { id: 'west', wide: 4, high: 2.7, shut: 'end', path: [[1755, 619.5, HALL], [1723, 597.6, HALL], [1718.6, 594.6, HALL]] },
  { id: 'north escalators', wide: 3.6, high: 2.9, path: [[1785.9, 629.4, -11.44], [1786.1, 626.8, -11.44], [1783.4, 626.6, -11.44], [1763.65, 625.2, HALL, 'escalator'], [1762.2, 625.1, HALL]] },
  { id: 'south escalators', wide: 3.6, high: 2.9, path: [[1786.1, 640.8, -11.45], [1785.9, 643.4, -11.45], [1783.2, 643.2, -11.45], [1763.4, 641.8, HALL, 'escalator'], [1760.8, 641.6, HALL]] },

  { id: 'grønlands torg', wide: 4.4, high: 2.6, path: [[1848, 640.4, HALL], [1851.5, 641.9, HALL], [1859.1, 645.3, HALL], [1864.7, 647.75, 3.33, 'stairs'], [1866.2, 648.25, 3.33]], mouth: { kind: 'house', name: 'Grønlands torg', sky: 6.6, lip: 3.36, street: 3.33 } },
  { id: 'olafiagangen', wide: 3.2, high: 2.6, path: [[1752.6, 646.6, HALL], [1743, 650.9, HALL], [1738.5, 651.2, HALL], [1732.3, 649, 3.61, 'stairs'], [1730.85, 648.52, 3.61]], mouth: { kind: 'house', name: 'Olafiagangen', sky: 7, lip: 3.65, street: 3.61 } },
  { id: 'vaterland', wide: 3.4, high: 2.6, path: [[1721.2, 595.6, HALL], [1715.6, 607.5, HALL], [1712.3, 614.5, 4, 'stairs']], mouth: { kind: 'housed', name: 'Grønland', sky: 6.6, lip: 4, street: 4 } },
  { id: 'vaterlands bru', wide: 3, high: 2.6, path: [[1720.9, 596.5, HALL], [1720.3, 552, HALL], [1717.5, 543.5, HALL], [1710.8, 543.2, HALL], [1707.4, 546.1, HALL], [1704.5, 553.6, 4.39, 'stairs'], [1704, 555, 4.39]], mouth: { kind: 'house', name: 'Vaterlands bru', sky: 7.4, lip: 4.38, street: 4.39 } },
] };
