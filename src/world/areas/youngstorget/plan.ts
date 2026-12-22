import type { Spot } from '../gronland/kit';

/**
 * Youngstorget and Torggata. Every place here is OpenStreetMap's, as data/raw/tiles and the map's chunks have it; heights of the houses
 * are the map's. The square slopes some six metres from Møllergata down to Folketeaterbygningen, and the map's ground does too.
 */
/** What it covers, x0, z0, x1, z1: from Møllergata to Hausmanns gate. */
export const BOX = [1080, 90, 1490, 480] as const;
export const MIDDLE = [1240, 330] as const;
/** The middle of the square, where the market is. */
export const SQUARE = [1170, 400] as const;

/** A line from a to b, and a point so far along it and so far to the side: towards (-uz, ux), which is to the right going along it. */
export interface Line { a: Spot; b: Spot }
export const unit = ({ a, b }: Line): Spot => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
export const at = (l: Line, t: number, d = 0): Spot => { const [ux, uz] = unit(l); return [l.a[0] + ux * t - uz * d, l.a[1] + uz * t + ux * d]; };
/** Metres along a line and to the side, for a point. */
export const local = (l: Line, [x, z]: Spot): [t: number, d: number] => { const [ux, uz] = unit(l), dx = x - l.a[0], dz = z - l.a[1]; return [dx * ux + dz * uz, -dx * uz + dz * ux]; };
/** Where two lines meet, each moved sideways first. */
export function meet(p: Line, dp: number, q: Line, dq: number): Spot {
  const a = at(p, 0, dp), [ux, uz] = unit(p), b = at(q, 0, dq), [vx, vz] = unit(q), den = ux * vz - uz * vx, t = ((b[0] - a[0]) * vz - (b[1] - a[1]) * vx) / den;
  return [a[0] + ux * t, a[1] + uz * t];
}

/** Middle lines of the streets round the square (ways 480699237 and 1504991172 of Youngs gate, 4855098, 4855096 and 281148301). */
export const YOUNGS: Line = { a: [1155, 329.3], b: [1214, 373.7] };
export const FRONT: Line = { a: [1240.6, 393.3], b: [1172.4, 468.5] }; // the lane in front of Folketeaterbygningen
export const EVA: Line = { a: [1103, 402.6], b: [1143, 441.3] }; // Eva Kolstads gate
export const MOLLER: Line = { a: [1141.9, 349.7], b: [1103, 402.6] }; // Møllergata, above the square

/**
 * Basarene (J. W. Nordan, 1876): a row of market halls under Møllergata, open to the square in round arches, with Møllergata's pavement
 * on their roof. Along MOLLER from `t0` to `t1`, from `back` to `front` metres to the side; the parapet stands `up` over the street.
 * The map's ground is a smooth slope here where the real one steps down, so the halls stand a little higher than Møllergata.
 */
export const BASAR = { t0: 2, t1: 56, back: -4, front: -19, bays: 14, up: 1.3 } as const;

/** The square, paved from the front of Basarene to the streets round it, corners in order round it. */
export const PLAZA: readonly Spot[] = [meet(MOLLER, BASAR.front, YOUNGS, 4.2), meet(YOUNGS, 4.2, FRONT, 2.6), meet(FRONT, 2.6, EVA, -2.8), meet(EVA, -2.8, MOLLER, BASAR.front)];
/** The paved way across the square from lower Torggata to upper Torggata, past the fountain (ways 123110535, 480699237). */
export const ACROSS: Line = { a: [1153.1, 451.2], b: [1220.2, 378.3] };
/** The fountain (way 548421360, a copy of the cast iron one of 1880) and the stone for peace near it. */
export const FOUNTAIN = { x: 1187.75, z: 413.8, r: 4.65 } as const;

/** Market stalls: rows of them along the way across, so far to its side (to the north-west, the way it is negative) and from where to where along it. */
export const STALLS: readonly { d: number; t0: number; t1: number }[] = [{ d: -12, t0: 14, t1: 40 }, { d: -12, t0: 62, t1: 84 }, { d: -21, t0: 20, t1: 44 }];
/** Tables outdoors in front of Basarene: bays of BASAR that serve, and how many rows of tables. */
export const SERVING = { bays: [2, 3, 4, 7, 8, 10, 11], rows: 2 } as const;

/** The map's houses drawn here instead, each by a spot inside its outline (chunk 2_0): Folkets Hus, and its congress hall towards Hammersborggata. */
export const FOLKETS_HUS: Spot = [1200, 340], KONGRESS: Spot = [1212, 310];
export const OWN: readonly Spot[] = [FOLKETS_HUS, KONGRESS];
/** Folkets Hus: the high slab stands along Youngs gate, this deep, over a lower house on the rest of the outline. */
export const SLAB = { deep: 15.5, low: 4 } as const;

/**
 * Torggata from Youngstorget to Hausmanns gate (ways 480987739, 1150436561, 41390229, 469717783, 39444223, 467290774), rebuilt for walking
 * and cycling in 2014: granite slabs from the houses to a lane of small setts, and on its north-west side a row of long planted beds with
 * trees and seats on their edges. `d` is metres to the side of the line, positive to the south-east.
 */
export const TORGGATA: readonly Spot[] = [[1220.2, 378.3], [1224.3, 375.5], [1227.2, 372.1], [1259.1, 337.1], [1263.2, 332.6], [1275.4, 319.8], [1302.2, 290.4], [1307.2, 285.1], [1326.9, 263.5], [1332.7, 257.2], [1338.2, 251.5], [1398.2, 185.9], [1403.6, 180.1], [1409.2, 174.1], [1469.4, 108.7], [1471.4, 106.6], [1476.1, 103.1]];
/** The house fronts are about 5 m to the south-east of the line and 7 m to the north-west. The beds take in the trees the map has (2 m to the north-west), the lane of setts lies beside them. */
export const STREET = { sides: [-7.2, 5.2] as const, lane: [-1.4, 2.6] as const, beds: [-3.4, -1.5] as const } as const;
/** Stretches between the streets that cross, metres along TORGGATA, at least 2.5 m from their kerbs: Youngs gate, Hammersborggata, Badstugata and the rest. */
export const BLOCKS: readonly [number, number][] = [[8, 57], [69, 121], [135, 158], [172, 263], [277, 366]];
/** Where the beds leave room for doors and deliveries, and how long a bed is. */
export const BED = { long: 8.5, gap: 4.5 } as const;
