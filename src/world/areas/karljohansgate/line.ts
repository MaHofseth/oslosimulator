/** The middle of Karl Johans gate from Frederiks gate to Jernbanetorget, from OpenStreetMap, in map metres. */
export const LINE: readonly (readonly [x: number, z: number])[] = [
  [285.4, 336.4], [460.5, 438.4], [605.2, 523], [745.7, 604.1], [792, 630], [841, 651.1], [895.2, 675.2], [977.8, 710.8], [1088.1, 760.9], [1141.9, 786.4], [1205.3, 814.8],
];
/** Metres along it: where Universitetsgata, Rosenkrantz' gate, Akersgata, Nedre Slottsgate, Kongens gate, Kirkegata, Dronningens gate and Skippergata cross. */
export const CROSS = { university: 203, rosenkrantz: 370, akersgata: 532, slottsgata: 639, kongens: 705, kirkegata: 792, dronningens: 912, skipper: 972 } as const;
/** Trams cross here: nothing stands within this many metres along the street, and the paving stops short of the rails. */
export const TRAMS = [CROSS.kongens, CROSS.kirkegata] as const, CLEAR = 6;

const LENGTHS = LINE.slice(1).map(([x, z], i) => Math.hypot(x - LINE[i][0], z - LINE[i][1]));
export const LENGTH = LENGTHS.reduce((a, b) => a + b, 0);

/** The place `s` metres along the street and `d` metres to the right of its middle for somebody walking towards the station; dx, dz point along it. */
export function along(s: number, d = 0): { x: number; z: number; dx: number; dz: number } {
  let i = 0;
  while (i < LENGTHS.length - 1 && s > LENGTHS[i]) s -= LENGTHS[i++];
  const [a, b] = [LINE[i], LINE[i + 1]], dx = (b[0] - a[0]) / LENGTHS[i], dz = (b[1] - a[1]) / LENGTHS[i];
  return { x: a[0] + dx * s - dz * d, z: a[1] + dz * s + dx * d, dx, dz };
}

/** How far a place is from a line of points, and how far along it the nearest spot lies. `d` is negative to its left. */
export function nearest(line: readonly (readonly [number, number])[], x: number, z: number): { d: number; s: number } {
  let best = { d: Infinity, s: 0 }, s = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, t = Math.max(0, Math.min(l, (x - a[0]) * dx + (z - a[1]) * dz));
    const d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
    if (d < Math.abs(best.d)) best = { d: (x - a[0]) * -dz + (z - a[1]) * dx < 0 ? -d : d, s: s + t };
    s += l;
  }
  return best;
}
