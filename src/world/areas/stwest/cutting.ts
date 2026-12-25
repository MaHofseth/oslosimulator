import { inside } from '../../index2d';
import type { Flight, Landing } from '../../steps';
import { onMap, type Site } from '../churches/plan';

/**
 * Eiksmarka lies in a cutting between walls of concrete: behind each platform the land stands 3 to 5 m higher, and from the shelter a ramp climbs
 * behind a wall of its own to the road that crosses at the end. Heights are Kartverket's (dtm1), laid to meet the platforms and the bridge as
 * the game has them. No graphics.
 */
const frame = (id: string, x: number, z: number, ux: number, uz: number): Site => ({ id, x, z, ux, uz, ground: 135, in: [x, z] });
export const EIKSMARKA: readonly Site[] = [frame('eiksmarka-osteras', -5905.0, -3133.7, -0.6573, 0.7536), frame('eiksmarka-sentrum', -5819.0, -3213.2, 0.8219, -0.5696)];

/** Places along a platform: metres along it, a spot in the middle of the track, the way out from it, the floor, how far out its back edge is, the ramp, the land above, and that 14 m out as the map has it (which has a hollow behind the second one). */
type Row = readonly [q: number, u: number, v: number, nu: number, nv: number, floor: number, back: number, ramp: number, land: number, far: number];
const ROWS: readonly (readonly Row[])[] = [[
  [0, 57.97, 4.39, -0.14, 0.99, 136.79, 4.87, 136.82, 140.29, 140.49],
  [9, 49.05, 3.24, -0.12, 0.99, 136.56, 4.7, 136.59, 140.26, 140.26],
  [18, 40.1, 2.26, -0.1, 0.99, 136.32, 4.62, 136.35, 140.42, 139.95],
  [27, 31.14, 1.39, -0.09, 1, 136.09, 4.74, 136.12, 140.49, 139.59],
  [36, 22.17, 0.66, -0.07, 1, 135.85, 4.87, 135.88, 140.55, 140.39],
  [45, 13.18, 0.19, -0.03, 1, 135.61, 4.99, 135.64, 140.41, 140.58],
  [50.2, 7.99, 0.08, -0.02, 1, 135.47, 5.27, 135.5, 140.45, 140.4],
  [54.2, 3.98, 0.03, -0.01, 1, 135.36, 5.6, 135.39, 140.47, 140.27],
  [58, 0.18, 0, -0, 1, 135.26, 5.81, 135.52, 140.41, 139.7],
  [63, -4.81, 0.04, 0.01, 1, 135.13, 5.81, 135.89, 140.33, 139.65],
  [68, -9.81, 0.16, 0.03, 1, 135, 5.71, 136.26, 140.26, 140.23],
  [73, -14.81, 0.34, 0.04, 1, 134.89, 5.5, 136.63, 140.22, 140.26],
  [78, -19.81, 0.58, 0.05, 1, 134.77, 5.27, 137, 140.27, 140.28],
  [83, -24.8, 0.87, 0.06, 1, 134.67, 5.14, 137.37, 140.31, 140.3],
  [88, -29.79, 1.2, 0.07, 1, 134.57, 5.04, 137.74, 140.33, 140.28],
  [93, -34.77, 1.59, 0.09, 1, 134.49, 4.93, 138.11, 140.29, 140.28],
  [98, -39.74, 2.05, 0.1, 0.99, 134.43, 4.88, 138.47, 140.23, 140.16],
  [103, -44.72, 2.58, 0.11, 0.99, 134.38, 4.8, 138.84, 139.89, 140.04],
  [109.6, -51.27, 3.37, 0.13, 0.99, 134.33, 4.42, 139.33, 139.45, 139.67],
], [
  [57.6, 0.53, -0, 0, 1, 135.38, 5.32, 135.41, 138.08, 137.3],
  [61.2, -3.07, -0.01, -0, 1, 135.28, 5.36, 135.31, 138.11, 137.88],
  [63, -4.87, -0.01, -0, 1, 135.23, 5.39, 135.3, 138.13, 137.2],
  [68, -9.87, -0.03, -0.01, 1, 135.09, 5.45, 135.69, 138.16, 136.9],
  [73, -14.87, -0.06, -0.01, 1, 134.96, 5.47, 136.07, 138.18, 136.3],
  [78, -19.87, -0.11, -0.01, 1, 134.84, 5.49, 136.46, 138.19, 137.4],
  [83, -24.87, -0.18, -0.02, 1, 134.72, 5.5, 136.84, 138.29, 138.15],
  [88, -29.87, -0.3, -0.03, 1, 134.62, 5.5, 137.23, 138.47, 138.27],
  [93, -34.86, -0.49, -0.05, 1, 134.54, 5.48, 137.61, 138.57, 138.39],
  [98, -39.86, -0.75, -0.06, 1, 134.46, 5.51, 138, 138.66, 138.48],
  [103, -44.85, -1.07, -0.07, 1, 134.4, 5.6, 138.39, 138.77, 138.58],
  [111.6, -53.42, -1.69, -0.09, 1, 134.34, 5.71, 139.16, 139.12, 138.74],
]];
/** Where one goes from each platform to the foot of its ramp. */
export const GATES = [[50.2, 54.2], [57.6, 61.2]] as const;
/** How far out the wall behind the ramp stands, and where the land above goes over into the map's, ending so far under it. */
export const OUTER = 9.2, FAR = 14.2, SINK = 1.1;

/** `outer`: where the wall behind the ramp stands there, a little nearer at the foot of the second one. */
export interface Spot { q: number; outer: number; floor: number; back: number; ramp: number; land: number; far: number; at(d: number): [u: number, v: number] }
/** The spots along platform `k`, in its frame. */
export const spots = (k: number): Spot[] => ROWS[k].map(([q, u, v, nu, nv, floor, back, ramp, land, far]) => ({ q, outer: q === 57.6 ? 7.5 : OUTER, floor, back, ramp, land, far, at: (d) => [u + nu * d, v + nv * d] }));

/** The ramps as many low steps, and the land above, to walk on. */
export function cuttingFloors(): { flights: Flight[]; landings: Landing[] } {
  const flights: Flight[] = [], landings: Landing[] = [];
  for (const [k, s] of EIKSMARKA.entries()) {
    const l = spots(k), on = (p: Spot, d: number): [number, number] => onMap(s, ...p.at(d));
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], ramp = a.q >= GATES[k][0], inner = (p: Spot): number => (ramp ? p.outer + 0.25 : p.back + 0.3);
      if (ramp) flights.push({ foot: [on(a, a.back - 0.05), on(a, a.outer)], head: [on(b, b.back - 0.05), on(b, b.outer)], y0: a.ramp, y1: b.ramp, n: Math.max(1, Math.ceil(Math.abs(b.ramp - a.ramp) / 0.06)) });
      landings.push({ p: [...on(a, inner(a)), ...on(b, inner(b)), ...on(b, FAR), ...on(a, FAR)], y: (a.land + b.land + a.far + b.far) / 4 });
    }
  }
  return { flights, landings };
}

const ground = EIKSMARKA.map((s, k) => { const l = spots(k), p = [...l.map((a) => onMap(s, ...a.at(a.back + 0.1))), ...l.reverse().map((a) => onMap(s, ...a.at(FAR - 1)))], xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return { p: p.flat(), box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }; });
/** On the walls, the ramps and the land right behind them, where no trees may stand. */
export const walled = (x: number, z: number): boolean => ground.some(({ p, box: [l, t, r, b] }) => x > l && x < r && z > t && z < b && inside(x, z, p));
