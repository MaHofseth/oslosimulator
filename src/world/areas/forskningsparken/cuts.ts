import type { DeckPlan } from '../../decks';
import { Cut, type CutPlan } from '../../cuts/cut';
import { BED, COURT, HIGH, LANDINGS, LEFT, MIDDLE, ONWARD, PLATFORMS, RIGHT, STAIRS, STREET, WALLED, beside } from './plan';

const PLAIN = { kind: 'plain', covered: [], inner: 1, clear: 4 } as const, SIDE = -LEFT, EDGE = 6.5, TO = WALLED[1];
const NONE = [[-1, -1, 999], [1, -1, 999]] as const;
/** Room for something that stands lower than the land beside it: `deep` metres under its surface. */
const under = (p: DeckPlan, deep: number, more: Partial<CutPlan> = {}): CutPlan => ({ ...PLAIN, name: p.name, line: p.line.map(([x, z, y]) => [x, z, y - deep]), half: p.half, none: NONE, ...more });
/** Stretches of the stairs without a wall: where the flights meet, and where they reach the landings. The side by the street has the street's own wall. */
const [LOW1, UP1, LOW2, UP2] = STAIRS, flight = (p: DeckPlan, none: CutPlan['none'], half: CutPlan['half'] = [1.15, 1.15]): CutPlan => under(p, 0.2, { none, half, rail: 'bars' });
/**
 * What lies between walls, or lower than the land on the map's scale: the street under the bridge, the bed of the underground, and the room that its
 * platforms and stairs take. The street comes first, as it cuts through all the others.
 */
export const CUTS: readonly Cut[] = ([
  { ...PLAIN, name: 'Problemveien', meets: true, inner: 10, clear: 4.5, line: STREET, half: [[0, EDGE, RIGHT], [53.4, EDGE, RIGHT], [56.4, SIDE, RIGHT], [TO, SIDE, RIGHT], [TO + 3, EDGE, RIGHT], [143, EDGE, RIGHT]], flush: [[-1, 73, 91], [1, 69, 88]] },
  { ...PLAIN, name: 'Underground', kind: 'rail', inner: 3.7, half: [3.7, 3.7], none: NONE, line: beside(MIDDLE, 0, -BED - 0.04, [-322, -2852], [-458, -2762]) },
  flight(LOW1, [[-1, -1, 999], [1, 12, 999]], [1.28, 1.15]), flight(UP1, [[-1, -1, 1.8], [1, -1, 1.8], [-1, 9.6, 999]]), flight(LOW2, [[1, -1, 999], [-1, 12.6, 999]], [1.15, 1.28]), flight(UP2, [[-1, -1, 1.5], [1, -1, 1.5], [1, 5.6, 999]]),
  { ...PLAIN, name: 'Before the southern stairs', line: COURT, half: [2.65, 2.65], none: NONE },
  ...PLATFORMS.map((p) => under(p, HIGH + BED + 0.04)), ...LANDINGS.map((p) => under(p, 0.15)),
  { ...PLAIN, name: 'Problemveien, onward', meets: true, line: ONWARD, half: [[0, EDGE, RIGHT], [24, 5, 15.5]], none: NONE, rail: 'none' },
] satisfies CutPlan[]).map((p) => new Cut(p));
export const PROBLEMVEIEN = CUTS[0], UNDERGROUND = CUTS[1], FLIGHTS = CUTS.slice(2, 6), FORECOURT = CUTS[6], BEYOND = CUTS[CUTS.length - 1];
/** Tyrihansveien under the small bridge. */
export const TYRIHANSVEIEN = new Cut({ ...PLAIN, name: 'Tyrihansveien', meets: true, inner: 4.6, half: [4.6, 4.6], rail: 'none', line: [[-100.4, -2889, 95.23], [-102.7, -2894, 94.75], [-105, -2899, 94.25], [-108, -2905, 93.82], [-111.4, -2912.3, 93.4], [-114.6, -2919.2, 93.14], [-117.8, -2926, 93.22], [-118.9, -2931, 93.1]] });
