/**
 * The floor plan of the SL18 in plain numbers, for whoever draws it, walks in it or sits in it. No graphics here.
 *
 * Two ways to say where: `d` is metres back from the nose on the drawing, times K in the game. A place in a section is
 * x to the right and z to the rear of that section's centre, in metres of the game, with y up from the rail head.
 */
import { TRAM } from '../sim/tram';
import type { Pose } from '../sim/types';

const REAL_LENGTH = 34.166;
export const TOTAL = REAL_LENGTH;
/** Stretches the drawing to the simulated length. */
export const K = TRAM.length / REAL_LENGTH;
export const HALF = 2.65 / 2;
export const FLOOR = 0.356, CEILING = 2.55;
/** Height of the rail head above the track position. */
export const RAIL = 0.07;

/** Sections front to back. The second and fourth have no wheels: they hang between their neighbours. */
export const SECTIONS = [
  { from: 0, to: 7.23, centre: 5.27, bogie: true },
  { from: 7.96, to: 14.356, centre: 11.158, bogie: false },
  { from: 15.085, to: 19.081, centre: 17.083, bogie: true },
  { from: 19.81, to: 26.206, centre: 23.008, bogie: false },
  { from: 26.936, to: REAL_LENGTH, centre: 28.896, bogie: true },
];
/** Articulation points, in the middle of each pair of bellows. */
export const PIVOTS = [7.595, 14.72, 19.446, 26.571];
export const HALF_WHEELBASE = 0.92;
/** The driver's eye. */
export const EYE = 1.6;
export const CAB_END = 2.34;

/** Doors by centre, with the width of one leaf. The same on both sides, as the tram has no fixed front. */
export const DOORS = [
  { section: 0, d: 3.11, leaf: 0.65 }, { section: 1, d: 9.245, leaf: 0.8 }, { section: 1, d: 13.071, leaf: 0.8 },
  { section: 3, d: 21.095, leaf: 0.8 }, { section: 3, d: 24.921, leaf: 0.8 }, { section: 4, d: 31.056, leaf: 0.65 },
];

/** The middle of a seat. `facing` is -1 for looking towards the front of the tram, 1 towards the rear. */
export interface Seat { section: number; x: number; z: number; facing: -1 | 1 }
/** The cushion's top above the floor, and half its width. */
export const CUSHION = 0.485, SEAT_HALF = 0.225;
const seat = (section: number, x: number, z: number, facing: number): Seat => ({ section, x, z, facing: facing as -1 | 1 });
/** Four seats each way round both wheels, as the drawing shows: aisle seats back to back, window seats at the ends. */
const bogieSeats = (section: number) => [1, -1].flatMap((s) => [[-1.31, -1], [-0.5, 1], [0.5, -1], [1.31, 1]].flatMap(([a, f]) => (Math.abs(a) > 1 ? [0.52, 1.0] : [0.52]).map((x) => seat(section, s * x, a * K, f))));
const hungSeats = (section: number) => [1, -1].flatMap((s) => [[10.45, 1], [11.86, -1]].map(([d, f]) => seat(section, s * 1.0, (d - SECTIONS[1].centre) * K, f)));
/** Every seat. The back half of the tram is the front half turned round. */
export const SEATS: readonly Seat[] = [bogieSeats(0), hungSeats(1), bogieSeats(2), hungSeats(3), bogieSeats(4)].flat()
  .map((s) => (s.section > 2 ? seat(s.section, -s.x, -s.z, -s.facing) : s));

// ---------- what else stands in the saloon ----------

/** How deep a cushion is, front to back, and how far behind its middle the backrest ends. */
export const SEAT_DEPTH = 0.42, SEAT_BACK = 0.27;
/** The boxes over the wheels, one on each side of every bogie: where the middle is, and their size. */
export const WHEEL_BOX = { x: 1.02, wide: 0.48, high: 0.5, long: 1.95 };
const sideways = (section: number, d: number, ...xs: number[]) => xs.flatMap((x) => (x ? [x, -x] : [0]).map((v) => ({ section, x: v, d })));
/** Poles from floor to ceiling, by distance back from the nose. The back half of the tram is the front half turned round. */
export const POLES: readonly { section: number; x: number; d: number }[] = [
  ...sideways(0, 2.5, 0.95), ...sideways(0, 3.72, 0.95), ...[0, 2].flatMap((s) => [-0.92, 0.92].flatMap((a) => sideways(s, SECTIONS[s].centre + a, 0.3))),
  ...[8.4, 10.12, 12.2, 13.92].flatMap((d) => sideways(1, d, 0.98)), ...sideways(1, 9.245, 0), ...sideways(1, 13.071, 0),
].flatMap((p) => (p.section < 2 ? [p, { section: 4 - p.section, x: -p.x, d: REAL_LENGTH - p.d }] : [p]));

// ---------- how the sections lie ----------

/** A section in the world: its middle at rail height, its heading as everywhere here, and how much it climbs. Turned round x first, then y. */
export interface Frame { x: number; y: number; z: number; yaw: number; pitch: number }
export const frames = (): Frame[] => SECTIONS.map(() => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }));

/** Lays the sections on the track, given by metres behind the nose: those with wheels stand on their bogies, and the others hang between them. */
export function lay(pose: (back: number) => Pose, to: Frame[]): void {
  SECTIONS.forEach(({ bogie, centre }, i) => {
    if (!bogie) return;
    const a = pose((centre - HALF_WHEELBASE) * K), b = pose((centre + HALF_WHEELBASE) * K);
    span(to[i], a.x, a.y + RAIL, a.z, b.x, b.y + RAIL, b.z);
  });
  for (const i of [1, 3]) {
    const a = joint(to[i - 1], PIVOTS[i - 1] - SECTIONS[i - 1].centre), b = joint(to[i + 1], PIVOTS[i] - SECTIONS[i + 1].centre);
    span(to[i], a.x, a.y, a.z, b.x, b.y, b.z);
  }
}
function span(f: Frame, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
  const dx = ax - bx, dz = az - bz;
  f.x = (ax + bx) / 2; f.y = (ay + by) / 2; f.z = (az + bz) / 2;
  f.yaw = Math.atan2(-dx, -dz); f.pitch = Math.atan2(ay - by, Math.hypot(dx, dz));
}
/** A place on the middle line of a section, so far behind its centre on the drawing. */
function joint(f: Frame, d: number): { x: number; y: number; z: number } {
  const z = d * K, flat = Math.cos(f.pitch) * z;
  return { x: f.x + Math.sin(f.yaw) * flat, y: f.y - Math.sin(f.pitch) * z, z: f.z + Math.cos(f.yaw) * flat };
}
