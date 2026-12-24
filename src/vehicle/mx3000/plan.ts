/**
 * The floor plan of one MX3000 unit (Oslo's metro train, Siemens 2005-14) in plain numbers: three cars, a cab at each end.
 *
 * Published: 54.34 m over the couplers, the end cars 18.21 and the middle one 17.92, 3.16 wide, 3.8 high, floor 1.12 m, wheelbase
 * 2.1, 138 seats. Three double doors a side on each car, the same on both sides. Where the bogies, doors and seats stand is judged
 * from photographs. Siemens' data sheet has 124 of the seats fixed and 14 that fold, and the fixed ones come out exactly as the
 * photographs show them: between two doors four rows, two and two but for the two in the middle, back to back, which are three
 * and two, the three on the other side from one such place to the next; and two and two by each gangway, looking to it. Where
 * the folding ones are no photograph shows, so they are left out.
 *
 * The floor is as high as the metro's platforms. To get on and off at the low ones of the trams it has steps down inside every
 * doorway, which the real one has not: a liberty, as is running on tram track at all.
 */
import { rowsOf } from '../old/layout';
import type { Block, DoorPlan, Plan, Seat, Stand } from '../plan';
import { COUPLING } from '../../sim/drives';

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

/** Seats by the aisle and the window, 45 cm apart, and the third one of the wider rows. */
const PAIR = [0.79, 1.24], THIRD = 0.34;
/** The rows between two doors, the wider ones on side `s`. */
const bay = (section: number, a: number, s: 1 | -1): Seat[] => [1, -1].flatMap((side) => { const two = PAIR.map((x) => x * side); return [...rowsOf(SECTIONS, section, two, [[a + 0.3, 1], [a + 3.5, -1]]), ...rowsOf(SECTIONS, section, side === s ? [THIRD * side, ...two] : two, [[a + 1.5, -1], [a + 2.3, 1]])]; });
/** Where the seats between two doors begin, behind the first of them. */
export const AFTER = LEAF + 0.2;
/** The places between two doors: car, where they begin, and the side with the wider rows. */
const BAYS: readonly (readonly [section: number, a: number, s: 1 | -1])[] = [
  [0, DOOR_AT[0] + AFTER, 1], [0, DOOR_AT[1] + AFTER, -1], [1, LENGTH / 2 + MIDDLE[0] + AFTER, 1], [1, LENGTH / 2 + MIDDLE[1] + AFTER, -1], [2, LENGTH - DOOR_AT[2] + AFTER, 1], [2, LENGTH - DOOR_AT[1] + AFTER, -1],
];
const turned = ({ section, x, z, facing }: Seat): Seat => ({ section: 2 - section, x: -x, z: -z, facing: -facing as 1 | -1 });
/** By the gangways, with their backs to the last door. */
const last = (section: number, d: number): Seat[] => rowsOf(SECTIONS, section, [...PAIR, ...PAIR.map((x) => -x)], [[d + AFTER + 0.3, 1]]);
const ends = [...last(0, DOOR_AT[2]), ...last(1, LENGTH / 2 + MIDDLE[2])];
const SEATS: readonly Seat[] = [...BAYS.flatMap(([i, a, s]) => bay(i, a, s)), ...ends, ...ends.map(turned)];
/** Beside a wider row one walks nearer the other side. */
const aisle = (back: number): number => { const b = BAYS.find(([, a]) => back > a + 0.9 && back < a + 2.9); return b ? -0.22 * b[2] : 0; };

/** The litter bins on the last glass screens before the ways to the next car: how far from the middle, and from which door on which side of it. */
export const BIN = 1.25, BINS = DOORS.flatMap(({ section, d }) => ([-1, 1] as const).filter((e) => (e > 0 ? section < 2 && SECTIONS[section].to : section > 0 && SECTIONS[section].from) && Math.abs((e > 0 ? SECTIONS[section].to : SECTIONS[section].from) - d) < 4).map((e) => ({ section, d, e })));
/** By every door, against the backs of the seats beside it: one each side of the opening, on both sides of the car, and beside the bin where there is one. */
const STANDS: readonly Stand[] = DOORS.flatMap(({ d }) => [-1, 1].flatMap((e) => [1, -1].map((s) => ({ x: s * (BINS.some((b) => b.d === d && b.e === e) ? 0.92 : 1.18), d: d + e * 0.7, yaw: s * (Math.PI / 2), hold: 0 }))));
/** The glass screens beside the doors: on both sides of the car, at both ends of each door but not towards a cab, whose wall is there. */
export const SCREENS = DOORS.flatMap(({ section, d }) => ([-1, 1] as const).filter((e) => d + e * 2 > CAB && d + e * 2 < LENGTH - CAB).map((e) => ({ section, d: d + e * (AFTER - 0.01), e })));
/** Yellow poles: at the aisle end of every glass screen (these lean out to the ceiling higher up), and in the middle by every door. */
export const LEANING = 0.53;
const POLES = [...SCREENS.flatMap(({ section, d }) => [1, -1].map((s) => ({ section, x: s * LEANING, d }))), ...DOORS.map(({ section, d }) => ({ section, x: 0, d }))];
/** The cabs, wall to wall. */
const CABS: Block[] = [{ x: 0, d: CAB / 2, wide: HALF * 2, long: CAB }, { x: 0, d: LENGTH - CAB / 2, wide: HALF * 2, long: CAB }];
/** Either side of the way to the next car: a cupboard, and a ladder in its niche. How deep they are, and from where to where across. */
export const WAY = { half: 0.88, high: 2.98, deep: 0.45 };
const NICHES: Block[] = SECTIONS.flatMap(({ from, to }, i) => [...(i > 0 ? [from + WAY.deep / 2] : []), ...(i < 2 ? [to - WAY.deep / 2] : [])].flatMap((d) => [1, -1].map((s) => ({ x: (s * (WAY.half + HALF)) / 2, d, wide: HALF - WAY.half, long: WAY.deep }))));
const HANGING: Block[] = BINS.flatMap(({ d, e }) => [1, -1].map((s) => ({ x: s * BIN, d: d + e * (AFTER - 0.065), wide: 0.25, long: 0.11 })));

/** In the doorways the floor goes down in steps, from this far out to the threshold, as low as a tram's platform is high. */
export const WELL = 1.1, LOW = 0.34;
export const inDoor = (back: number): boolean => DOORS.some((d) => Math.abs(back - d.d) < d.leaf + 0.05);

export const MX3000: Plan = {
  length: LENGTH, half: HALF, pivots: PIVOTS, axles: [[0, BOGIES[0]], [1, SECTIONS[1].centre], [2, BOGIES[5]]],
  // Every car rests on its own two bogies.
  sections: SECTIONS.map((s, i) => ({ ...s, rests: [BOGIES[i * 2], BOGIES[i * 2 + 1]] as const, hangs: [false, false] as const })),
  doors: DOORS, seats: SEATS, stands: STANDS, poles: POLES, blocks: [...CABS, ...NICHES, ...HANGING],
  first: CAB + 0.3, last: LENGTH - CAB - 0.3, up: [0, CAB + 0.45], cab: CAB, eye: [0, 1.45], inside: 1.2, oneWay: false, aisle,
  floor(x, back) {
    const a = Math.abs(x);
    if (a <= WELL || !inDoor(back)) return FLOOR;
    return FLOOR + (LOW - FLOOR) * Math.min(1, (a - WELL) / (HALF - WELL));
  },
};

/**
 * Two units coupled, as most lines run them: six cars, the second unit the first one again behind it, cab to cab in the middle with
 * their couplers' heads together. There is no way through from one unit to the other, on the real train as here.
 */
export const OFF = LENGTH + COUPLING, LENGTH6 = LENGTH + OFF;
const later = <T extends { section: number }>(o: T): T => ({ ...o, section: o.section + 3 });
export const MX6: Plan = {
  ...MX3000, length: LENGTH6, couplings: [LENGTH + COUPLING / 2],
  pivots: [...PIVOTS, LENGTH + COUPLING / 2, ...PIVOTS.map((p) => p + OFF)],
  axles: [...MX3000.axles, ...MX3000.axles.map(([i, d]) => [i + 3, d + OFF] as const)],
  sections: [...MX3000.sections, ...MX3000.sections.map((s) => ({ ...s, from: s.from + OFF, to: s.to + OFF, centre: s.centre + OFF, rests: [s.rests[0] + OFF, s.rests[1] + OFF] as const }))],
  doors: [...DOORS, ...DOORS.map((d) => ({ ...later(d), d: d.d + OFF }))],
  seats: [...SEATS, ...SEATS.map(later)],
  stands: [...STANDS, ...STANDS.map((s) => ({ ...s, d: s.d + OFF }))],
  poles: [...POLES, ...POLES.map((p) => ({ ...later(p), d: p.d + OFF }))],
  // The two cabs in the middle are one wall to wall: nobody walks from one unit into the other. One keeps as far from their walls as from those at the ends.
  blocks: [CABS[0], { x: 0, d: LENGTH + COUPLING / 2, wide: HALF * 2, long: 2 * CAB + COUPLING + 0.2 }, { ...CABS[1], d: LENGTH6 - CAB / 2 }, ...NICHES, ...HANGING, ...[...NICHES, ...HANGING].map((b) => ({ ...b, d: b.d + OFF }))],
  last: LENGTH6 - CAB - 0.3,
  aisle: (back) => aisle(back > OFF - COUPLING / 2 ? back - OFF : back),
  floor: (x, back) => MX3000.floor(x, back > OFF - COUPLING / 2 ? back - OFF : back),
};
