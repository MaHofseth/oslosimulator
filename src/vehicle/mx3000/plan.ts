/**
 * The floor plan of one MX3000 unit (Oslo's metro train, Siemens 2005-14) in plain numbers: three cars, a cab at each end.
 *
 * Published: 54.34 m over the couplers, the end cars 18.21 and the middle one 17.92, 3.16 wide, 3.8 high, floor 1.12 m, wheelbase
 * 2.1, 138 seats. Three double doors a side on each car, the same on both sides. Where the bogies, doors and seats stand is judged
 * from photographs. Here there is room for 128 seats, two and two facing each other between the doors.
 *
 * The floor is as high as the metro's platforms. To get on and off at the low ones of the trams it has steps down inside every
 * doorway, which the real one has not: a liberty, as is running on tram track at all.
 */
import { rowsOf } from '../old/layout';
import type { Block, DoorPlan, Plan, Seat, Stand } from '../plan';

export const LENGTH = 54.34, HALF = 1.58, FLOOR = 1.12, CEILING = 3.22;
/** The ends of the bodies, with the gangway between; the end cars are 18.21 over their couplers, the middle one 17.92. The gap is
 * a little wider than the real one's, so that the bellows, not the floor, take up the stretch of a tram's tightest bends. */
const END = 18.21 - 0.4, MID = 18.21 + 0.4;
export const SECTIONS = [
  { from: 0, to: END, centre: END / 2 }, { from: MID, to: LENGTH - MID, centre: LENGTH / 2 }, { from: LENGTH - END, to: LENGTH, centre: LENGTH - END / 2 },
] as const;
/** The couplings, in the middle of each gangway. */
export const PIVOTS = [18.21, LENGTH - 18.21];
/** Bogie centres 12.6 m apart under every car (a guess: not published), and half the wheelbase. */
export const SPAN = 6.3, AXLE = 1.05;
export const BOGIES = SECTIONS.flatMap((s) => [s.centre - SPAN, s.centre + SPAN]);
/** The back of the cab, and where the doors stand in an end car from its nose, and in the middle car from its middle. */
export const CAB = 2.3, DOOR_AT = [3.3, 8.8, 14.3], LEAF = 0.65;
const MIDDLE = [-5.5, 0, 5.5];
export const DOORS: readonly DoorPlan[] = [
  ...DOOR_AT.map((d) => ({ section: 0, d, leaf: LEAF })), ...MIDDLE.map((k) => ({ section: 1, d: LENGTH / 2 + k, leaf: LEAF })), ...[...DOOR_AT].reverse().map((d) => ({ section: 2, d: LENGTH - d, leaf: LEAF })),
];

/** Seats two and two, by the window and the aisle. Between two doors two groups of four that face each other, back to back in the middle. */
const X = [0.62, 1.1];
const bay = (section: number, a: number): Seat[] => [X, X.map((x) => -x)].flatMap((xs) => rowsOf(SECTIONS, section, xs, [[a + 0.3, 1], [a + 1.5, -1], [a + 2.3, 1], [a + 3.5, -1]]));
const group = (section: number, a: number): Seat[] => [X, X.map((x) => -x)].flatMap((xs) => rowsOf(SECTIONS, section, xs, [[a + 0.3, 1], [a + 1.5, -1]]));
/** Where the seats between two doors begin, behind the first of them. */
const AFTER = LEAF + 0.2;
const front: Seat[] = [...bay(0, DOOR_AT[0] + AFTER), ...bay(0, DOOR_AT[1] + AFTER), ...group(0, DOOR_AT[2] + AFTER)];
const turned = ({ section, x, z, facing }: Seat): Seat => ({ section: 2 - section, x: -x, z: -z, facing: -facing as 1 | -1 });
const ahead = group(1, SECTIONS[1].from + 0.39), middle: Seat[] = [...ahead, ...MIDDLE.slice(0, 2).flatMap((k) => bay(1, LENGTH / 2 + k + AFTER)), ...ahead.map(turned)];
const SEATS: readonly Seat[] = [...front, ...middle, ...front.map(turned)];

/** By every door, against the backs of the seats beside it: one each side of the opening, on both sides of the car. */
const STANDS: readonly Stand[] = DOORS.flatMap(({ d }) => [-1, 1].flatMap((e) => [1, -1].map((s) => ({ x: s * 1.25, d: d + e * 0.7, yaw: s * (Math.PI / 2), hold: 0 }))));
/** Yellow poles from floor to ceiling where the seats begin, by the aisle. */
const POLES = DOORS.flatMap(({ section, d }) => [-1, 1].flatMap((e) => [1, -1].map((s) => ({ section, x: s * 0.42, d: d + e * (AFTER + 0.02) }))));
/** The cabs, wall to wall. */
const CABS: Block[] = [{ x: 0, d: CAB / 2, wide: HALF * 2, long: CAB }, { x: 0, d: LENGTH - CAB / 2, wide: HALF * 2, long: CAB }];

/** In the doorways the floor goes down in steps, from this far out to the threshold, as low as a tram's platform is high. */
export const WELL = 1.1, LOW = 0.34;
export const inDoor = (back: number): boolean => DOORS.some((d) => Math.abs(back - d.d) < d.leaf + 0.05);

export const MX3000: Plan = {
  length: LENGTH, half: HALF, pivots: PIVOTS, axles: [[0, BOGIES[0]], [1, SECTIONS[1].centre], [2, BOGIES[5]]],
  // Every car rests on its own two bogies.
  sections: SECTIONS.map((s, i) => ({ ...s, rests: [BOGIES[i * 2], BOGIES[i * 2 + 1]] as const, hangs: [false, false] as const })),
  doors: DOORS, seats: SEATS, stands: STANDS, poles: POLES, blocks: CABS,
  first: CAB + 0.3, last: LENGTH - CAB - 0.3, up: [0, CAB + 0.45], cab: CAB, eye: [0, 1.45], inside: 1.2, oneWay: false,
  floor(x, back) {
    const a = Math.abs(x);
    if (a <= WELL || !inDoor(back)) return FLOOR;
    return FLOOR + (LOW - FLOOR) * Math.min(1, (a - WELL) / (HALF - WELL));
  },
};
