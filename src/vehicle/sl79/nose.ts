/** The shape of the SL79's ends, and what goes by height along the whole tram. Judged from photographs. */
import { refine } from '../old/body';
import { makeNose, type Row } from '../old/nose';
import { HALF, TAPER } from './plan';

/** Heights: the windows, the top panes that open, the doors, and the bands of colour. */
export const PANE = [1.74, 2.84] as const, HOPPER = 2.56, SILL = 0.28, HEAD = 2.82, BAND = 2.9, RAIL = [0.74, 0.86] as const, NAVY = [1.02, 1.66] as const;
const BODY: Row[] = [[0.24, 0.94, 0.26], [0.4, 0.97, 0.14], [0.7, 0.995, 0.07], [0.88, 1, 0.07], [1.0, 1, 0.075], [1.3, 1, 0.09], [1.5, 1, 0.11], [2.2, 1, 0.18], [2.86, 0.995, 0.25], [3.0, 0.985, 0.26], [3.14, 0.965, 0.27], [3.22, 0.93, 0.31], [3.28, 0.86, 0.4], [3.33, 0.72, 0.55], [3.36, 0.5, 0.75], [3.375, 0.25, 0.95], [3.38, 0, 1.1]];
/** From here back the sides are built as walls. */
export const CAB = 2.2;
export const ROWS = refine(BODY, SILL, 0.34, ...RAIL, ...NAVY, 1.56, 1.7, ...PANE, HOPPER - 0.02, HOPPER + 0.02, HEAD, BAND, 2.95);
export const NOSE = makeNose([[0, 0], [0.45, 0.012], [0.8, 0.045], [0.93, 0.09], [0.99, 0.14], [TAPER.half, TAPER.to], [HALF, TAPER.from], [HALF, CAB]], ROWS);
/** The big windscreen, as far round and as high as it goes, and the window beside the driver. */
export const SCREEN = { s: 0.9, y: [1.56, 2.84] as const }, BESIDE = { s: [NOSE.round(0.42), NOSE.round(1.62)] as const, y: PANE };
/** Where the glass of the two mirrors hangs, in metres back from the nose; they look back along the sides. */
export const MIRROR = [{ x: -1.34, y: 2.22, d: 0.26, w: 0.26, h: 0.42 }, { x: 1.2, y: 2.2, d: 0.02, w: 0.26, h: 0.42 }] as const;
