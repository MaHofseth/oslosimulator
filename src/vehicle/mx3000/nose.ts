/**
 * The shape of the MX3000's ends, and what goes by height along the whole train: judged from photographs against the published
 * width, height and floor. The sides bulge a little and draw in towards the roof; below the floor they step in to a skirt, narrow
 * enough to pass the trams' platforms. The front is nearly flat, with round corners, and leans back over its big black glass.
 */
import { refine } from '../old/body';
import { makeNose, type Row } from '../old/nose';
import { HALF } from './plan';

/** The side windows, the doors, the dark skirt, and where the roof begins. */
export const PANE = [1.86, 2.96] as const, SILL = 1.12, HEAD = 3.02, SKIRT = 1.0, ROOF = 3.38;
/** The black front: how far round from the middle, and from where to where; the windscreen in it, the centre pane and the display over them. */
export const BLACK = { s: 1.22, y: [1.27, 3.42] as const }, SCREEN = { s: [0.5, 1.1] as const, y: [1.76, 2.98] as const }, CENTRE = { s: 0.43, y: [1.66, 3.0] as const }, DISPLAY = { s: 0.62, y: [3.08, 3.32] as const };
/** The lower half of the centre panel, outlined in the white below the black. */
export const PANEL = { s: 0.45, y: [0.98, 1.27] as const };
/** The headlamps, swept in at the lower corners of the black; and the small round ones up by the display. */
export const LAMP = { s: [0.78, 1.18] as const, y: [1.3, 1.46] as const }, MARKER = { s: 0.88, y: 3.2 };
const BODY: Row[] = [
  [0.8, 0.8, 0.02], [0.96, 0.825, 0.02], [1.04, 0.965, 0.03], [1.25, 0.995, 0.05], [1.6, 1, 0.08], [2.2, 0.996, 0.15], [2.8, 0.978, 0.24], [3.15, 0.948, 0.34],
  [3.38, 0.9, 0.46], [3.5, 0.83, 0.56], [3.58, 0.7, 0.7], [3.62, 0.48, 0.86], [3.64, 0, 0.98],
];
export const ROWS = refine(BODY, SKIRT, ...PANE, HEAD, ...BLACK.y, ...SCREEN.y, ...CENTRE.y, ...DISPLAY.y, ...PANEL.y, ...LAMP.y, 3.25);
/** The sides need only the edges of their windows and doors: fewer rows, so 54 metres of them cost less to draw. Between rows the
 * outline is straight, so they meet the ends without a gap. */
export const SIDE = refine(BODY, SKIRT, PANE[0] - 0.04, ...PANE, PANE[1] + 0.04, HEAD);
/** From here back the sides are built as walls. */
export const CAB_WALL = 2.4;
export const NOSE = makeNose([[0, 0], [0.55, 0.015], [0.9, 0.05], [1.14, 0.12], [1.32, 0.24], [1.45, 0.42], [1.53, 0.66], [HALF, 1.0], [HALF, CAB_WALL]], ROWS);
/** The driver's side windows, between the front and the first door. */
export const BESIDE = { s: [NOSE.round(1.0), NOSE.round(2.15)] as const, y: PANE };
