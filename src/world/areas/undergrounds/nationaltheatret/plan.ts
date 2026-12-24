/**
 * Nationaltheatret, the metro's part: a curved hall that falls to the south-east with a platform on either side, a passage behind each, and a
 * bridge over the tracks between them. Three ways up: two on Johanne Dybwads plass, north and south, and Vika. Places are OpenStreetMap's
 * (railway=subway_entrance and the footways with layer -1 and -2), but for the southern passage, which lies up to 3 m further out so that the
 * platform's stairs have room beside it. Heights: the rails and the ground are the map's; the passages lie where its steps (15, 19 and 22) take them.
 * The railway's station next door is not here.
 */
import type { StationPlan } from '../laid';
import type { Shell } from '../shells';

export const SHELL: Shell = { station: 'Nationaltheatret', ceiling: 6.3, roof: false, walls: false, lights: false, furniture: false };
/** The bridge over the tracks and its slab, and the street at the northern and southern way in and at Vika. */
export const BRIDGE = 4.25, SLAB = 0.3, SQUARE = 10.88, VIKA = 16.15;
const LOW = 0.55;

export const PLAN: StationPlan = { station: 'Nationaltheatret', strips: [
  { id: 'north hall', wide: 6.6, high: 2.8, shut: 'both', path: [[246.6, 327, 1.02], [257.4, 339.8, 0.75], [273, 357.5, 0.5]] },
  { id: 'main passage', wide: 4, high: 2.7, shut: 'end', path: [[185.4, 367.2, LOW], [189.7, 365, LOW], [208.7, 357.8, LOW], [231.5, 363.2, LOW], [240.4, 373, LOW], [250.2, 383.2, LOW], [251.5, 384.5, LOW]] },
  { id: 'vika hall', wide: 8, high: 3.2, shut: 'start', path: [[155.6, 395.2, VIKA], [151.5, 399.1, VIKA], [148.6, 404, VIKA], [148, 409.2, VIKA]], mouth: { kind: 'roofed', name: 'Vika', sky: 17, lip: 16.8, street: VIKA } },

  { id: 'north door', wide: 3.6, high: 2.6, path: [[224.2, 317.2, 1.6], [229.5, 313.5, 1.6], [234.1, 313.6, 1.45], [247.4, 328, 1.02]] },
  { id: 'north stairs', wide: 3, high: 2.6, path: [[262.2, 364.5, -2.05], [264.3, 362.3, -2.05], [267.4, 359, 0.5, 'stairs'], [270, 356.2, 0.5]] },
  { id: 'bridge', wide: 3.2, high: 2.6, path: [[247.2, 329.8, 1], [245.1, 331.3, 1], [240.6, 334.7, BRIDGE, 'stairs'], [224.3, 346.9, BRIDGE], [219, 350.8, LOW, 'stairs'], [209.6, 357.6, LOW]] },
  { id: 'south door', wide: 3.4, high: 2.6, path: [[209.3, 322.4, 1.8], [204.9, 325.4, 1.8], [206.3, 335, 1.5], [214, 354.1, LOW]] },
  { id: 'south stairs', wide: 2.8, high: 2.6, path: [[248.2, 370.9, -1.73], [245.97, 373.07, -1.73], [247.07, 374.2, -1.73], [249.97, 377.27, LOW, 'stairs'], [251.07, 378.4, LOW], [248.5, 380.8, LOW]] },

  { id: 'north escalators', wide: 5.4, high: 3, path: [[272.4, 356.9, 0.5], [275.9, 359.6, 0.5], [290.1, 370.7, SQUARE, 'escalator'], [293.3, 373.2, SQUARE]], mouth: { kind: 'roofed', name: 'Johanne Dybwads plass nord', sky: 9.1, lip: 11.5, street: SQUARE } },
  { id: 'south escalators', wide: 5.4, high: 3, path: [[250.8, 383.7, LOW], [257, 387.45, LOW], [272.2, 396.9, SQUARE, 'escalator'], [275.6, 399, SQUARE]], mouth: { kind: 'roofed', name: 'Johanne Dybwads plass sør', sky: 9, lip: 11.45, street: SQUARE } },
  { id: 'vika passage', wide: 4.6, high: 1.7, path: [[186, 366.9, LOW], [174.7, 377.3, LOW], [174, 378, LOW]] },
  { id: 'vika escalators', wide: 5.4, high: 3, dug: 7.6, path: [[175.3, 376.8, LOW], [174.7, 377.3, LOW], [155, 395.8, VIKA, 'escalator'], [154.4, 396.4, VIKA]] },
] };
