import type { DeckPlan } from '../../decks';

/**
 * The bridge that carries Ring 3 over the tram and the street Gaustadalléen: one slab in three parts side by side. The lines are those of the
 * map, and the heights of the road are Kartverket's (surface model, beside parked and passing cars).
 * The spans reach a little way into the banks, as the street goes under at a slant; the walls at their ends follow the street.
 */
const THICK = 0.55;
const west: DeckPlan = {
  name: 'Ring 3 westbound',
  line: [[-537, -3068.4, 104.5], [-552.4, -3061.9, 105.1], [-568.4, -3055.7, 105.55], [-578.5, -3052.6, 105.98], [-597.7, -3047, 106.5], [-604.6, -3045.4, 106.7], [-616.3, -3043, 107.1], [-628, -3040.8, 107.3], [-639.9, -3039, 107.46]],
  half: [5.55, 8.55], span: [24, 80], thick: THICK, abut: [false, false], rails: ['guard', 'bars'],
  marks: [{ at: 0, dash: [3, 9] }, { at: 3.6, w: 0.2 }],
};
const east: DeckPlan = {
  name: 'Ring 3 eastbound',
  line: [[-640.5, -3026.7, 107.14], [-628.9, -3028.2, 106.9], [-616.9, -3030.4, 106.7], [-607.2, -3032.1, 106.42], [-596.9, -3034.7, 106.2], [-584.1, -3037.9, 105.87], [-571.9, -3041.8, 105.5], [-554.4, -3048, 104.88], [-537.7, -3054.4, 104.3]],
  half: [5.85, 8.85], span: [23, 80], thick: THICK, abut: [false, false], rails: ['guard', 'guard'],
  marks: [{ at: -1.65, dash: [3, 9] }, { at: 1.65, dash: [3, 9] }, { at: 4.95, dash: [3, 3] }, { at: 8.2, w: 0.2 }],
};
const cycle: DeckPlan = {
  name: 'Cycleway along Ring 3', foot: true,
  line: [[-641.9, -3007.4, 107], [-625.5, -3010.1, 106.75], [-618.4, -3011.7, 106.5], [-610.7, -3013.9, 106.35], [-597.4, -3018.4, 106.1], [-583.3, -3023.2, 105.72], [-576.1, -3025.8, 105.58], [-560.8, -3031, 105.2], [-543.8, -3037.6, 104.44]],
  half: [[0, 9.15, 2.6], [10, 8.85, 2.6], [18, 8.6, 2.6], [26, 8.25, 3.4], [32, 7.65, 4.6], [35, 7.15, 4.6], [40, 6.45, 4.6], [45, 5.95, 4.6], [50, 5.6, 4.6], [55, 5.15, 4.6], [60, 4.75, 4.6], [65, 4.35, 4.6], [70, 4.15, 4.6], [80, 4, 3.4], [90, 3.95, 2.6], [104, 3.65, 2.6]],
  span: [26, 74], thick: THICK, abut: [false, false], rails: ['none', 'bars'],
};
export const GAUSTAD: readonly DeckPlan[] = [west, east, cycle];

// ---------- the ground beside and under it ----------
/** Everything under the bridge goes by the street: `v` metres east of its middle, `u` metres north along it from where the cycleway's edge is. */
const STREET: readonly (readonly [number, number])[] = [[-604, -2979.7], [-597.3, -3007], [-591.8, -3026.8], [-586.8, -3044.6], [-582.6, -3059.5], [-577.7, -3076.9], [-572, -3097]];
const ALONG = STREET.reduce<number[]>((l, p, i) => [...l, i ? l[i - 1] + Math.hypot(p[0] - STREET[i - 1][0], p[1] - STREET[i - 1][1]) : 0], []);
export function toStreet(x: number, z: number): { u: number; v: number } {
  let i = 1; while (i < STREET.length - 1 && (x - STREET[i][0]) * (STREET[i][0] - STREET[i - 1][0]) + (z - STREET[i][1]) * (STREET[i][1] - STREET[i - 1][1]) > 0) i++;
  const [a, b] = [STREET[i - 1], STREET[i]], l = ALONG[i] - ALONG[i - 1], dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
  return { u: ALONG[i - 1] + (x - a[0]) * dx + (z - a[1]) * dz, v: (z - a[1]) * dx - (x - a[0]) * dz };
}
export function fromStreet(u: number, v: number): [x: number, z: number] {
  let i = 1; while (i < STREET.length - 1 && u > ALONG[i]) i++;
  const [a, b] = [STREET[i - 1], STREET[i]], l = ALONG[i] - ALONG[i - 1], dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, t = u - ALONG[i - 1];
  return [a[0] + dx * t - dz * v, a[1] + dz * t + dx * v];
}
/** West of the street a slope of cobbles goes up from TOE to BACK, where a low wall carries the slab. East of the platforms stands a straight WALL. */
export const TOE = -9, BACK = -17, WALL = 15.3;
const FOOT = 99.1, RISE = 0.63, VERGE = 1, BOX = [-660, -3082, -520, -2988] as const;

/** The nearest place on a road: how far outside its edges, and how high it lies there. Past its ends, where the streets on the map go on, it soon drops away. */
function beside(d: DeckPlan, x: number, z: number): { off: number; y: number } {
  let near = Infinity, y = 0, at = 0, side = 1, s = 0, past = 0; const last = d.line.length - 1;
  for (let i = 1; i < d.line.length; i++) {
    const [ax, az, ay] = d.line[i - 1], [bx, bz, by] = d.line[i], ux = bx - ax, uz = bz - az, l = Math.hypot(ux, uz), raw = ((x - ax) * ux + (z - az) * uz) / (l * l), t = Math.max(0, Math.min(1, raw)), far = Math.hypot(x - ax - ux * t, z - az - uz * t);
    if (far < near) { near = far; y = ay + (by - ay) * t; at = s + t * l; side = (z - az) * ux > (x - ax) * uz ? 2 : 1; past = (i === 1 && raw < 0) || (i === last && raw > 1) ? Math.abs(raw - t) * l : 0; }
    s += l;
  }
  const h = (typeof d.half[0] === 'number' ? [[0, ...d.half]] : d.half) as number[][]; let k = 0;
  while (k + 1 < h.length && h[k + 1][0] <= at) k++;
  const a = h[k], b = h[k + 1] ?? a;
  return { off: near - a[side] - (b[side] - a[side]) * ((at - a[0]) / (b[0] - a[0] || 1)) + past, y: y - past };
}
/**
 * Height of the banks that carry the road up to the bridge, and of the slope under its west end. They are too steep and too near the tracks for
 * the land on the map, and lie on top of it: the higher of the two counts. Nothing where there is no bank.
 */
export function bank(x: number, z: number): number | undefined {
  if (x < BOX[0] || z < BOX[1] || x > BOX[2] || z > BOX[3]) return undefined;
  const { v } = toStreet(x, z);
  if (v > TOE && v < WALL) return undefined;
  let y = -Infinity, road = Infinity;
  for (const d of GAUSTAD) { const b = beside(d, x, z); if (b.off < 0.45) road = Math.min(road, b.y - 0.1); y = Math.max(y, b.y - 0.1 - Math.max(0, b.off - VERGE) * RISE); }
  const on = road < Infinity;
  if (on) y = road;
  if (v <= TOE && !(on && v < BACK)) y = Math.min(y, FOOT + (TOE - v) * RISE);
  return y > 90 ? y : undefined;
}
