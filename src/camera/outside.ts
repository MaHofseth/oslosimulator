/**
 * How far off the outside camera goes round a tram, as a share of the distance set with the mouse wheel. It goes round the middle, so a
 * train of six cars (109 m) needs well over twice the distance of one unit of three to have both its ends in the picture.
 */
export const farther = (length: number): number => 1 + Math.max(0, length - 55) / 40;
