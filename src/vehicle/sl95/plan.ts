/**
 * The floor plan of the SL95 (Oslo's 141-172, AnsaldoBreda 1999-2004, in traffic until April 2025) in plain numbers.
 *
 * Published: length 33.12, width 2.60, height 3.55, 64.98 t, all eight axles driven. Bogies, joints, doors and windows are
 * measured off the maker's general drawing. Floor 0.40 m at the double doors and 0.63 m over the bogies. The tram is the
 * same when turned half round, so a door on the right near one end is on the left near the other. Seats stand two and two in
 * facing groups as on the drawing, though there is room here for 72 of the real 88.
 */
import { CAB_OF, rowsOf } from '../old/layout';
import type { Block, DoorPlan, Plan, Seat, Stand } from '../plan';

export const LENGTH = 33.12, HALF = 1.3, LOW = 0.4, HIGH = 0.63, CEILING = 2.62;
export const SECTIONS = [{ from: 0, to: 11.02, centre: 5.6 }, { from: 12.1, to: 21.02, centre: 16.56 }, { from: 22.1, to: LENGTH, centre: 27.52 }] as const;
export const PIVOTS = [11.56, 21.56], BOGIES = [4.12, 13.975, 19.145, 29];
const half: DoorPlan[] = [
  { section: 0, d: 1.75, leaf: 0.45, side: 1, single: 1, via: [[0.76, 2.2], [0.5, 2.62]] },
  { section: 0, d: 6.755, leaf: 0.625, side: -1 }, { section: 0, d: 8.26, leaf: 0.625, side: 1 },
];
const turned = (d: DoorPlan): DoorPlan => ({ ...d, section: 2 - d.section, d: LENGTH - d.d, side: d.side && (-d.side as 1 | -1), single: d.single && (-d.single as 1 | -1), via: d.via?.map(([x, v]) => [-x, LENGTH - v] as const) });
export const DOORS: readonly DoorPlan[] = [...half, { section: 1, d: 16.56, leaf: 0.625 }, ...half.map(turned).reverse()];

const X = [0.51, 0.97], right = X, left = X.map((x) => -x);
const ahead = [
  ...rowsOf(SECTIONS, 0, right, [[3.35, 1], [4.85, -1], [5.4, 1], [6.95, -1], [9.32, 1], [10.72, -1]]), ...rowsOf(SECTIONS, 0, left, [[2.95, 1], [4.45, -1], [5.35, -1], [7.8, 1], [9.3, -1], [10.15, -1]]),
  ...[right, left].flatMap((x) => rowsOf(SECTIONS, 1, x, [[12.85, 1], [14.33, -1], [15.2, -1]])),
];
const back = ({ section, x, z, facing }: Seat): Seat => ({ section: 2 - section, x: -x, z: -z, facing: -facing as 1 | -1 });
const stands: Stand[] = ([[-0.85, 6.5], [-0.85, 7.02], [0.7, PIVOTS[0]], [-0.7, PIVOTS[0]]] as const).map(([x, d]) => ({ x, d, yaw: Math.sign(x) * (Math.PI / 2), hold: 0 }));
const poles = ([[0, 1.04, 2.42], [0, 0.72, 7.5], [0, 0.72, 9.02], [0, -0.72, 6], [0, -0.72, 7.5], [1, 0.72, 15.8], [1, -0.72, 15.8]] as const).map(([section, x, d]) => ({ section, x, d }));
const cab: Block = { x: -0.42, d: 1.2, wide: 1.76, long: 2.5 };

/** The floor along the car: level pieces, with short slopes between. */
const PROFILE = ([[0, HIGH], [5.75, HIGH], [6.1, LOW], [12.2, LOW], [12.5, HIGH], [15.48, HIGH], [15.9, LOW]] as const).flatMap(([d, y]) => [[d, y], [LENGTH - d, y]]).sort((a, b) => a[0] - b[0]);
export const floorAt = (d: number): number => { let i = 1; while (i < PROFILE.length - 1 && PROFILE[i][0] < d) i++; const [a, ya] = PROFILE[i - 1], [b, yb] = PROFILE[i]; return ya + (yb - ya) * Math.max(0, Math.min(1, (d - a) / (b - a))); };
export { PROFILE };

export const SL95: Plan = {
  length: LENGTH, half: HALF, pivots: PIVOTS, axles: [[0, BOGIES[0]], [1, 16.56], [2, BOGIES[3]]],
  // The middle stands on its two bogies, and the ends on one each and against the middle.
  sections: [{ ...SECTIONS[0], rests: [BOGIES[0], PIVOTS[0]], hangs: [false, true] }, { ...SECTIONS[1], rests: [BOGIES[1], BOGIES[2]], hangs: [false, false] }, { ...SECTIONS[2], rests: [PIVOTS[1], BOGIES[3]], hangs: [true, false] }],
  doors: DOORS, seats: [...ahead, ...ahead.map(back)],
  stands: [...stands, ...stands.map(({ x, d, yaw, hold }) => ({ x: -x, d: LENGTH - d, yaw: -yaw, hold }))],
  poles: [...poles, ...poles.map((p) => ({ section: 2 - p.section, x: -p.x, d: LENGTH - p.d }))],
  blocks: [cab, { ...cab, x: -cab.x, d: LENGTH - cab.d }],
  first: 1.4, last: LENGTH - 1.4, up: [0, 2.7], cab: 2.45, eye: CAB_OF.sl95, inside: 0.95, oneWay: false,
  floor: (_, d) => floorAt(d),
};
