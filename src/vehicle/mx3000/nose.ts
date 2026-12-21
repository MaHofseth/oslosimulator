/**
 * The shape of the MX3000's ends, and what goes by height along the whole train: judged from photographs against the published
 * width, height and floor. A boxy body: flat upright sides from the skirt to a tight roof edge, and a nearly flat roof. Below
 * the floor the sides step in to a skirt, narrow enough to pass the trams' platforms. The front is flat across, with tight
 * corners, and upright but for a slight lean back at the glass, before the white cap turns sharply over into the roof.
 */
import { refine } from '../old/body';
import { makeNose, type Row } from '../old/nose';
import { HALF } from './plan';

/** The side windows and the darker band they sit in, the doors, the dark skirt, and where the roof begins. */
export const PANE = [1.9, 2.98] as const, BAND = [1.8, 3.08] as const, SILL = 1.12, HEAD = 3.02, SKIRT = 1.0, ROOF = 3.38;
/** Below this the skirt draws in near the ends for the trams' platforms; above it the front is white across its whole width. */
export const CHIN = 0.95;
/** The dark mask on the front, how far round from the middle and from where to where; across its top a band of dark glass
 * with the display in the middle and a small round lamp either side. */
export const MASK = { s: 1.33, y: [1.14, 3.42] as const }, STRIP = { s: 1.2, y: [2.97, 3.36] as const }, DISPLAY = { s: 0.62, y: [3.05, 3.29] as const }, MARKER = { s: 0.92, y: 3.165 };
/** The three windows: the middle one in the emergency door, whose outline goes on down to the foot of the white. */
export const CENTRE = { s: 0.46, y: [1.6, 2.84] as const }, SCREEN = { s: [0.62, 1.2] as const, y: [1.68, 2.84] as const }, DOOR = { s: [0.53, 0.555] as const, y: [CHIN + 0.01, STRIP.y[0]] as const };
/** The headlamps, in wedges at the lower corners of the mask: from its foot at `s` up to its edge at `y`, the lamp in the outer corner. */
export const WEDGE = { s: 0.78, y: 1.48 }, LAMP = { s: 1.13, y: 1.24, r: 0.058 };
/** The slanted top edge of a wedge, so high so far round. */
export const slant = (a: number): number => MASK.y[0] + ((a - WEDGE.s) / (MASK.s - WEDGE.s)) * (WEDGE.y - MASK.y[0]);

/** The roof edge is a quarter circle 0.25 m across, from the upright side into the roof. */
const R = 0.25, EDGE = [0, 15, 30, 45, 60, 75, 90].map((deg): Row => {
  const a = (deg * Math.PI) / 180;
  return [3.37 + R * Math.sin(a), (HALF - R + R * Math.cos(a)) / HALF, 0.16 + 0.18 * (deg / 90) ** 1.5];
});
/** Below the chin the skirt steps in, which the platforms need; above it the sides go straight up. */
const BODY: Row[] = [[0.8, 0.8, 0.02], [CHIN - 0.01, 0.8, 0.02], [CHIN + 0.01, 0.985, 0.02], [1.12, 0.995, 0.03], [1.6, 1, 0.04], [2.2, 1, 0.08], [2.8, 1, 0.12], ...EDGE, [3.64, 0, 0.42]];
export const ROWS = refine(BODY, SKIRT, ...MASK.y, ...STRIP.y, ...DISPLAY.y, ...CENTRE.y, ...SCREEN.y, WEDGE.y, LAMP.y - 0.1, 3.3, 3.39);
/** The sides need only the edges of their windows, band and doors: fewer rows, so 54 metres of them cost less to draw. Between
 * rows the outline is straight, so they meet the ends without a gap. */
export const SIDE = refine(BODY, SKIRT, ...BAND, ...PANE, HEAD);
/** From here back the sides are built as walls. */
export const CAB_WALL = 2.4;
/** Flat across, then a corner of 0.35 m round to the side. */
const CORNER = [22.5, 45, 67.5, 90].map((deg): [number, number] => { const a = (deg * Math.PI) / 180; return [HALF - 0.35 + 0.35 * Math.sin(a), 0.015 + 0.35 * (1 - Math.cos(a))]; });
export const NOSE = makeNose([[0, 0], [0.6, 0.004], [1.0, 0.009], [HALF - 0.35, 0.015], ...CORNER, [HALF, CAB_WALL]], ROWS);
/** The white cap wraps round the corners and ends a little way along the sides. */
export const CAP = NOSE.round(0.55);
/** The driver's side windows, between the front and the first door. */
export const BESIDE = { s: [NOSE.round(0.95), NOSE.round(2.15)] as const, y: PANE };
