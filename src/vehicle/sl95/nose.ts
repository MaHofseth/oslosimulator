/** The shape of the SL95's ends, and what goes by height along the whole tram: measured off the maker's general drawing, and corners and slopes judged from photographs. */
import { refine } from '../old/body';
import { makeNose, type Row } from '../old/nose';
import { HALF } from './plan';

/** Heights: the windows, the doors, the navy band round both, and the top of the skirt. */
export const PANE = [1.46, 2.56] as const, SILL = 0.34, HEAD = 2.56, NAVY = [1.3, 2.72] as const;
/** Windscreen, the black panel of lamps below it, and the bumper. */
export const SCREEN = { s: 0.82, y: [1.34, 3.0] as const }, PANEL = [1.0, 1.3] as const, BUMPER = [0.42, 0.9] as const;
const BODY: Row[] = [[0.24, 0.97, 0.12], [0.42, 1, 0.05], [0.9, 1, 0.05], [1.0, 1, 0.14], [1.34, 1, 0.2], [2.0, 1, 0.4], [2.72, 0.985, 0.64], [2.9, 0.97, 0.7], [3.04, 0.95, 0.75], [3.14, 0.92, 0.8], [3.24, 0.86, 0.88], [3.3, 0.78, 0.98], [3.34, 0.66, 1.1], [3.36, 0.45, 1.2], [3.37, 0, 1.25]];
export const ROWS = refine(BODY, 0.3, SILL, ...NAVY, ...PANE, 1.04, 2.96, 3.0);
/** From here back the sides are built as walls. */
export const CAB = 2.5;
export const NOSE = makeNose([[0, 0], [0.5, 0.02], [0.8, 0.06], [0.86, 0.085], [0.96, 0.26], [1.07, 0.5], [1.19, 0.85], [HALF, 1.28], [HALF, CAB]], ROWS);
/** The three-cornered window behind the pillar, and the driver's own further back, on the left. */
export const CORNER = { s: [0.97, NOSE.round(0.78)] as const, y: [1.2, 2.72] as const }, BESIDE = { s: [NOSE.round(1.3), NOSE.round(2.2)] as const, y: PANE };
/** The mirrors' glass, on dark arms from the top of the pillars. */
export const MIRROR = [{ x: -1.42, y: 2.3, d: 0.42, w: 0.24, h: 0.5 }, { x: 1.42, y: 2.3, d: 0.42, w: 0.24, h: 0.5 }] as const;
