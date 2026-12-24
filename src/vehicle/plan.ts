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
export interface Seat { section: number; x: number; z: number; facing: -1 | 1; /** One that tips up against the side of the car. Whoever sits there looks across it, whatever `facing` says. */ tip?: true }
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

// ---------- a plan for any tram ----------

/** A section: from where to where and its middle, metres back from the nose, and the two places that carry it: over the rails, or hung from the hinge to its neighbour. */
export interface Part { from: number; to: number; centre: number; rests: readonly [number, number]; hangs: readonly [boolean, boolean] }
export interface DoorPlan {
  section: number; d: number; /** Half the width of the opening. */ leaf: number;
  /** Only on this side: 1 right, -1 left. */ side?: 1 | -1;
  /** One leaf alone, that slides this way. */ single?: 1 | -1;
  /** Where the side leans in towards the nose: how far out the middle of the opening is, and how it is turned. */ skew?: { x: number; yaw: number };
  /** How one gets from the door to the aisle where that is not straight in, as [x, d]. */ via?: readonly (readonly [number, number])[];
}
/** Something on the floor that one walks round. */
export interface Block { x: number; d: number; wide: number; long: number }
/** A spot to stand on: `hold` is how high the hand reaches, as in riders/plan.ts. */
export interface Stand { x: number; d: number; yaw: number; hold: number }
/**
 * All that others need to know about the shape of a tram: where it bends, its doors, what stands in it, and where one can walk.
 * Each tram has one, so nothing outside asks which type it is. Distances are metres back from the nose, `x` to the right.
 */
export interface Plan {
  readonly length: number; /** Half its width. */ readonly half: number;
  readonly sections: readonly Part[]; readonly pivots: readonly number[];
  /** The places that roll when it is off the rails: [section, distance]. */
  readonly axles: readonly (readonly [number, number])[];
  readonly doors: readonly DoorPlan[]; readonly seats: readonly Seat[]; readonly stands: readonly Stand[];
  readonly poles: readonly { section: number; x: number; d: number }[]; readonly blocks: readonly Block[];
  /** Where one can walk from and to, where one stands after getting up from the driver's seat, and the back of the cab. */
  readonly first: number; readonly last: number; readonly up: readonly [x: number, d: number]; readonly cab: number;
  /** The driver: how far back, and to the right of the middle. */
  readonly eye: readonly [x: number, d: number];
  /** How far in those wait who are about to get off. */
  readonly inside: number;
  /** A cab at one end only: to go back, the whole tram is turned round. */
  readonly oneWay: boolean;
  /** Where one stands at the small desk at the other end of such a tram, to shunt it back from there: as `eye`, seen from the front. */
  readonly shunt?: readonly [x: number, d: number];
  /** Where units are coupled, cab to cab, with no way through: metres back from the nose. */
  readonly couplings?: readonly number[];
  /** Where the middle of the aisle is, if not always in the middle of the car: beside rows with more seats on one side. */
  aisle?(back: number): number;
  /** Height of the floor over the rails. */
  floor(x: number, back: number): number;
}
/** Can one get in and out there on this side? */
export const opens = (d: DoorPlan, side: number): boolean => !d.side || d.side * side > 0;
/** Which of its coupled units a place `back` from the nose is in: 0 but on a train of more than one. */
export const unitOf = (plan: Plan, back: number): number => plan.couplings?.filter((c) => c < back).length ?? 0;
/** Whether section i ends at a coupling, cab to cab with the next. */
export const coupledAfter = (plan: Plan, i: number): boolean => i < plan.sections.length - 1 && !!plan.couplings?.some((c) => c > plan.sections[i].to && c < plan.sections[i + 1].from);

const BULKHEAD = 0.38; // from the back of the cab to the nearest place to stand: on a hill the wall leans over
/** Standing: by the rails between the doors, at the ends of those sections, against the cab wall, and round the poles in the doorways. */
const stand = (x: number, d: number, yaw: number, hold: number): Stand[] => [false, true].flatMap((back) => [1, -1].map((s) => ({ x: s * x, d: back ? TOTAL - d : d, yaw: Math.abs(yaw) < 3 ? s * yaw : back ? 0 : Math.PI, hold })));
export const SL18: Plan = {
  length: TOTAL, half: HALF, pivots: PIVOTS, axles: [[0, 5.27], [2, 17.083], [4, 28.896]],
  sections: SECTIONS.map(({ from, to, centre, bogie }, i) => ({ from, to, centre, rests: bogie ? [centre - HALF_WHEELBASE, centre + HALF_WHEELBASE] : [PIVOTS[i - 1], PIVOTS[i]], hangs: [!bogie, !bogie] })),
  doors: DOORS, seats: SEATS, poles: POLES,
  stands: [...[10.28, 12.03, 10.78, 11.53].flatMap((d) => stand(0.42, d, -Math.PI / 2, 1)), ...[8.2, 14.1].flatMap((d) => stand(0.72, d, Math.PI / 2, 0)), ...stand(0.62, 2.62, Math.PI, 0), ...[9.245, 13.071].flatMap((d) => stand(0.38, d, Math.PI / 2, 0.35))],
  blocks: SECTIONS.filter((s) => s.bogie).flatMap((s) => [1, -1].map((side) => ({ x: side * WHEEL_BOX.x, d: s.centre, wide: WHEEL_BOX.wide, long: WHEEL_BOX.long }))),
  first: CAB_END + BULKHEAD, last: TOTAL - CAB_END - BULKHEAD, up: [0.1, CAB_END + BULKHEAD + 0.2], cab: CAB_END, eye: [0, EYE], inside: 1, oneWay: false,
  floor: () => FLOOR,
};

// ---------- how the sections lie ----------

/** A section in the world: its middle at rail height, its heading as everywhere here, and how much it climbs. Turned round x first, then y. */
export interface Frame { x: number; y: number; z: number; yaw: number; pitch: number }
export const frames = (plan: Plan = SL18): Frame[] => plan.sections.map(() => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }));

/** Lays the sections on the track, given by metres behind the nose: those that rest on their own wheels first, and then the others, between or against them. */
export function lay(pose: (back: number) => Pose, to: Frame[], { sections, pivots }: Plan = SL18): void {
  for (const hung of [false, true]) sections.forEach(({ rests: [a, b], hangs, centre }, i) => {
    if ((hangs[0] || hangs[1]) !== hung) return;
    const t = (centre - a) / (b - a);
    hold(pose, to, sections, pivots, a, hangs[0] ? i - 1 : -1, i - 1, A); hold(pose, to, sections, pivots, b, hangs[1] ? i + 1 : -1, i, B);
    span(to[i], A.x, A.y, A.z, B.x, B.y, B.z, t);
  });
}
interface Point { x: number; y: number; z: number }
const A: Point = { x: 0, y: 0, z: 0 }, B: Point = { x: 0, y: 0, z: 0 };
/** Where one end of a section is held: at a hinge on its neighbour, or over the rails. */
function hold(pose: (back: number) => Pose, to: Frame[], sections: readonly Part[], pivots: readonly number[], d: number, on: number, pivot: number, out: Point): void {
  if (on < 0) { const p = pose(d); out.x = p.x; out.y = p.y + RAIL; out.z = p.z; return; }
  const f = to[on], z = pivots[pivot] - sections[on].centre, flat = Math.cos(f.pitch) * z;
  out.x = f.x + Math.sin(f.yaw) * flat; out.y = f.y - Math.sin(f.pitch) * z; out.z = f.z + Math.cos(f.yaw) * flat;
}
/** A section along the line from a to b, its middle so much of the way. */
function span(f: Frame, ax: number, ay: number, az: number, bx: number, by: number, bz: number, t: number): void {
  const dx = ax - bx, dz = az - bz;
  f.x = ax - dx * t; f.y = ay + (by - ay) * t; f.z = az - dz * t;
  f.yaw = Math.atan2(-dx, -dz); f.pitch = Math.atan2(ay - by, Math.hypot(dx, dz));
}
