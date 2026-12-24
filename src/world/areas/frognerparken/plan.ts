import { inside } from '../../index2d';
import { CASTLE_AT, COURTS, DECKS, HOUSES, TURF } from './places';

/*
 * Where things are in Frognerparken. u runs to the right of the park's axis and v up along it from the main gate on Kirkeveien, both in metres.
 * Heights are Kartverket's laser survey (DTM and DOM 1 m), places OpenStreetMap's and the aerial photograph's. No graphics.
 */
export type Spot = readonly [number, number];
const GATE = { x: -1142, z: -700.4 };
/** To the right of the axis, and up along it, in x and z. */
export const U: Spot = [0.5561, -0.8311], V: Spot = [-0.8311, -0.5561];
export const park = (u: number, v: number): [x: number, z: number] => [GATE.x + u * U[0] + v * V[0], GATE.z + u * U[1] + v * V[1]];
export const local = (x: number, z: number): [u: number, v: number] => { const a = x - GATE.x, b = z - GATE.z; return [a * U[0] + b * U[1], a * V[0] + b * V[1]]; };
/** The middle of the bridge, the fountain, the terraces and the Monolith. */
export const MID = -2.6;

/** The bridge over the ponds: a level roadway on walls of granite, with an arch for the water between the ponds. */
export const BRIDGE = { v0: 203.5, v1: 302.5, left: -9.6, right: 5.8, y: 36.3, /** The way for the water. */ arch: [266, 275] as Spot, out: 1.7 };
/** The forecourts at its ends, wider than the bridge. */
export const ENDS = [{ v0: 195.5, v1: 203.5 }, { v0: 302.5, v1: 310.5 }].map((e) => ({ ...e, left: -17.6, right: 14 }));
export const LANTERNS = [203.5, 218.5, 233.5, 248.5, 264, 277, 287.7, 302.5];
/** Granite columns, each with a figure and a lizard on top. */
export const COLUMNS: readonly Spot[] = [[-24.4, 195.8], [20.9, 195.8], [-24.8, 310.4], [20.5, 310.5]];

export const WATER = { lower: 28.62, upper: 33.02 };
/** The children's place below the bridge. */
export const NURSERY = { at: [-27.2, 253] as Spot, r: 7.8, y: 31.02 };

// ---------- the terraces ----------
export const LEVEL = { roses: 36.35, plaza: 37.1, one: 40.1, two: 43.1, three: 46, top: 49, back: 48.15, low: 47.2, end: 46.3, platform: 49.85, column: 53 };
/** `from`: where it begins in the middle, behind the slope and the stairs that lead up to it. */
export interface Flat { u0: number; u1: number; v0: number; v1: number; y: number; from?: number }
/** The level floors one after the other up the axis. The slopes and stairs between them lie on the lower one. */
export const FLOORS: readonly Flat[] = [
  { u0: -36.5, u1: 31.5, v0: 399, v1: 462, y: LEVEL.plaza },
  { u0: -31, u1: 28.6, v0: 462, v1: 488, y: LEVEL.one, from: 469.6 },
  { u0: -31, u1: 28.6, v0: 488, v1: 514, y: LEVEL.two, from: 495.6 },
  { u0: -34, u1: 30, v0: 514, v1: 553, y: LEVEL.three, from: 522.2 },
  { u0: -36.2, u1: 30.8, v0: 553, v1: 612.5, y: LEVEL.top },
  { u0: -34, u1: 28.6, v0: 612.5, v1: 622.5, y: LEVEL.back },
  { u0: -34, u1: 28.6, v0: 622.5, v1: 631.5, y: LEVEL.low },
];
/** The half circles at the ends of the plateau. */
export const ENDS_OF_TOP = { v: 582.75, r: 29.75, left: -36.2, right: 30.8 };
export const SUN = { u: MID, v: 635.5 }, WHEEL = { u: -3.1, v: 752.4 }, MONOLITH = { u: -2.7, v: 582.5 };
/** The square the Monolith's round stairs stand on. */
export const PLATFORM = { u: MONOLITH.u, v: MONOLITH.v, half: 19.6 };
export const ROUND = { r0: 16.4, r1: 9, n: 18 };

/** The planted slope in the middle of each of the three rises, and the stairs on either side of it. */
export const SLOPES = [{ v0: 460.6, v1: 471, from: LEVEL.plaza, to: LEVEL.one }, { v0: 487.4, v1: 497, from: LEVEL.one, to: LEVEL.two }, { v0: 513.4, v1: 523.6, from: LEVEL.two, to: LEVEL.three }];
export const MIDDLE = { u0: -16.2, u1: 10.8, /** The stairs' outer edges. */ s0: -19.4, s1: 14 };
/** Flights of steps along v: from the lower floor up (or down, for those behind the plateau). */
export interface Steps { u0: number; u1: number; v0: number; v1: number; y0: number; y1: number; n: number }
export const STAIRS: readonly Steps[] = [
  { u0: -33.5, u1: 28.5, v0: 397, v1: 399, y0: LEVEL.roses, y1: LEVEL.plaza, n: 5 },
  ...SLOPES.flatMap((s) => [[MIDDLE.s0, MIDDLE.u0], [MIDDLE.u1, MIDDLE.s1]].map(([u0, u1]) => ({ u0, u1, v0: s.v0 + 1.4, v1: s.v1 - 1.4, y0: s.from, y1: s.to, n: 19 }))),
  { u0: MID - 3.2, u1: MID + 3.2, v0: 545, v1: 553, y0: LEVEL.three, y1: LEVEL.top, n: 18 },
  ...[[-38.4, -34.2], [28.6, 32.8]].map(([u0, u1]) => ({ u0, u1, v0: 545, v1: 553, y0: LEVEL.three, y1: LEVEL.top, n: 18 })),
  { u0: MID - 3.2, u1: MID + 3.2, v0: 615.1, v1: 612.5, y0: LEVEL.back, y1: LEVEL.top, n: 5 },
  { u0: MID - 3.2, u1: MID + 3.2, v0: 625.1, v1: 622.5, y0: LEVEL.low, y1: LEVEL.back, n: 6 },
  { u0: MID - 3.2, u1: MID + 3.2, v0: 634.1, v1: 631.5, y0: LEVEL.end, y1: LEVEL.low, n: 5 },
];
/** The long steps up to the wheel: five flights with floors between them. */
export const HILL = { u0: MID - 2.4, u1: MID + 1.4, v0: 689, v1: 738, y0: 47, y1: 53.25, flights: 7, n: 5 };

const plateau = (u: number, v: number): boolean => {
  const e = ENDS_OF_TOP; if (v < 553 || v > 612.5) return false;
  return (u >= e.left && u <= e.right) || Math.hypot(u - e.left, v - e.v) < e.r || Math.hypot(u - e.right, v - e.v) < e.r;
};
/** How high the paving of the terraces is at a place, if it is on them. */
export function floorAt(u: number, v: number): number | undefined {
  if (v < 399 || v > 631.5) return undefined;
  if (plateau(u, v)) return LEVEL.top;
  for (const [i, f] of FLOORS.entries()) if (v >= f.v0 && v < f.v1 && u >= f.u0 && u <= f.u1) return f.from !== undefined && v < f.from && u > MIDDLE.s0 && u < MIDDLE.s1 ? FLOORS[i - 1].y : f.y;
  for (const s of STAIRS) if (v >= Math.min(s.v0, s.v1) && v <= Math.max(s.v0, s.v1) && u >= s.u0 && u <= s.u1) return Math.min(s.y0, s.y1);
  return undefined;
}
/** Whether a place is on the bridge or a forecourt of it. */
export const onBridge = (u: number, v: number, more = 0): boolean => (v > BRIDGE.v0 - more && v < BRIDGE.v1 + more && u > BRIDGE.left - 0.9 - more && u < BRIDGE.right + 0.9 + more) || ENDS.some((e) => v > e.v0 - more && v < e.v1 + more && u > e.left - more && u < e.right + more);

export const pairs = (p: readonly number[]): [number, number][] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
export const within = (p: readonly number[], x: number, z: number): boolean => inside(x, z, p as number[]);

/** Houses of the map that are drawn here instead, each by a spot inside its outline: the fountain, which the map takes for one, and those of places.ts. */
export const OWN: readonly Spot[] = [[-1499, -936], ...HOUSES];
/** The floors of the baths, the turf of the stadium and the tennis courts, where nothing grows, like the ground of the castle. */
const COURTS_AND_ALL = [...DECKS.map((d) => d.p), TURF, ...COURTS.map((q) => q.p)].map((p) => p.flat());
const played = (x: number, z: number): boolean => x > -1215 && x < -944 && z > -1035 && z < -735 && COURTS_AND_ALL.some((p) => within(p, x, z));
const [N, NR] = [NURSERY.at, NURSERY.r];
/** Whether there is paving at a place that no tree or tuft of grass grows through. */
export const paved = (x: number, z: number): boolean => {
  if (played(x, z) || Math.hypot(x - CASTLE_AT.at[0], z - CASTLE_AT.at[1]) < CASTLE_AT.r) return true;
  const [u, v] = local(x, z); if (v < 180 || v > 760 || Math.abs(u) > 70) return false;
  return floorAt(u, v) !== undefined || onBridge(u, v, 0.6) || Math.hypot(u - N[0], v - N[1]) < NR || (v > HILL.v0 && v < HILL.v1 && u > HILL.u0 - 0.5 && u < HILL.u1 + 0.5) || Math.hypot(u - WHEEL.u, v - WHEEL.v) < 5 || Math.hypot(u - SUN.u, v - SUN.v) < 4;
};
