import { nearest } from '../karljohansgate/line';

type Line = readonly (readonly [x: number, z: number])[];
/** The streets whose houses are modelled, from OpenStreetMap, in map metres. The first two are the trams' own: Thorvald Meyers gate with Schleppegrells gate and Toftes gate, and Vogts gate. */
export const STREETS: readonly Line[] = [
  [[1756, 24], [1755, -17], [1752, -178], [1751, -287], [1749, -428], [1746, -546], [1744, -674], [1740, -960], [1739, -1030]],
  [[2010, -1722], [2065, -1840], [2117, -1946], [2149, -2013]],
  [[1634, -969], [1740, -971], [1850, -974]], [[1850, -974], [1852, -1114]], [[1856, -671], [1850, -974]], // round Birkelunden
  [[1766, 56], [1806, 33]], [[1641, -73], [1754, -71]], [[1639, -15], [1755, -17]], // by the river
  [[1643, -180], [1752, -178], [1808, -179]], [[1644, -288], [1751, -287], [1856, -285]], [[1642, -429], [1749, -428], [1820, -427]], [[1638, -549], [1746, -546], [1846, -546]],
  [[1643, -335], [1641, -424], [1640, -541], [1637, -558]], // Markveien along Olaf Ryes plass
  [[1640, -676], [1744, -674], [1856, -671]], [[1637, -781], [1742, -782], [1854, -785]], [[1634, -848], [1727, -849]], [[1634, -902], [1725, -903]],
  [[1929, -1898], [2043, -1850], [2125, -1813]], [[2059, -1967], [2117, -1946], [2177, -1933]], [[1900, -1748], [1995, -1715], [2058, -1694]], [[2021, -1744], [2003, -1761], [1929, -1898]],
];
/** Furthest from the middle of a street that a house can stand and still belong to it. */
const REACH = 19;

/** Which street a wall looks out on, by its middle (x, z) and the way it faces; -1 for yards. */
export function street(x: number, z: number, nx: number, nz: number): number {
  let best = -1, least = REACH;
  STREETS.forEach((line, i) => {
    const here = Math.abs(nearest(line, x, z).d);
    if (here >= least) return;
    if (here - Math.abs(nearest(line, x + nx * 2, z + nz * 2).d) > 1.2) { best = i; least = here; } // two steps out must bring us towards it
  });
  return best;
}

/** The place `s` metres along a street and `d` metres to the right of its middle. */
export function along(line: Line, s: number, d = 0): { x: number; z: number; dx: number; dz: number } {
  for (let i = 1; ; i++) {
    const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s > l && i < line.length - 1) { s -= l; continue; }
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    return { x: a[0] + dx * s - dz * d, z: a[1] + dz * s + dx * d, dx, dz };
  }
}
