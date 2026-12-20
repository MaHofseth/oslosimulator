/** Small helpers for laying out the floor of the two older trams, and where their drivers sit. Plain numbers, no graphics. */
import type { Seat } from '../plan';

/** The driver's eye in each: how far to the right of the middle, and back from the nose. */
export const CAB_OF = { sl79: [-0.45, 1.35], sl95: [-0.35, 1.6] } as const satisfies Record<string, readonly [number, number]>;

/** Rows of seats across one side of a section: each a distance back from the nose, and -1 for facing forward or 1 for facing back. */
export const rowsOf = (sections: readonly { centre: number }[], section: number, xs: readonly number[], rows: readonly (readonly [d: number, facing: -1 | 1])[]): Seat[] =>
  rows.flatMap(([d, facing]) => xs.map((x) => ({ section, x, z: d - sections[section].centre, facing })));
