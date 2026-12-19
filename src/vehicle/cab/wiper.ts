/**
 * The wiper of an SL18: two parallel arms hinged in the middle below the windscreen carry an upright blade from one side to the other.
 * Positions are metres round the cab from the middle of the nose (positive to the driver's right) and height, as in `skin`.
 */
export const HINGE = 1.2, ARM = 1.42;
/** How far the blade reaches above and below the end of the arms. */
export const UP = 0.335, DOWN = 1.08;
/** Half the swing: the blade stops just inside the edges of the glass. Seen from outside, it rests a little further in on the driver's left, clear of the black pillar. */
export const SWING = Math.asin(0.965 / ARM), REST = -0.87 * SWING;
/** Half the distance between the two arms. */
export const GAP = 0.034;

/** The end of the arms when they lean `angle` to the right of upright. */
export const tip = (angle: number): [s: number, y: number] => [ARM * Math.sin(angle), HINGE + ARM * Math.cos(angle)];

/** The angle at which the blade passes over a place on the glass, or null where it never comes. */
export function passes(s: number, y: number): number | null {
  const a = Math.asin(Math.max(-1, Math.min(1, s / ARM))), off = y - tip(a)[1];
  return Math.abs(a) > SWING + 0.02 || off > UP || off < -DOWN ? null : a;
}
