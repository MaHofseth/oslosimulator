/**
 * Akerselva's last stretch at Bjørvika, from where it comes out from under the town to the fjord, and the bridge that carries Dronning
 * Eufemias gate and the trams over it. The river runs in a channel between a quay wall on the west and a boardwalk of wood on the east,
 * behind which the bank rises in a slope to the street; it passes under the bridge for some 44 m. Outlines are OpenStreetMap's (the water,
 * the pier and the bridge); the heights of the water, the boardwalk and the banks are from Kartverket's 1 m survey (data/raw/bjorvika-mouth-1m.json).
 * How thick the bridge is and how the walls look are guesses. No graphics, and nothing from decks.ts but its types, as decks.ts takes the
 * boardwalk from here.
 */
import type { DeckPlan, Spot3 } from '../../decks';

/** The water stands as high as the fjord (the sea in chunk.worker.ts). */
export const WATER = 0.3;
/** The bed under it. */
export const BED = -0.9;
/** The top of the boardwalk. */
export const BOARDS = 1.05;
/** The underside of the bridge. */
export const SOFFIT = 3.25;

/**
 * Down the middle of the channel, from the north end to past the mouth: x, z, and metres left (east) to the outer edge of the boardwalk or,
 * where there is none, to the water, right (west) to the quay wall, and left to the edge of the water.
 */
export const COURSE: readonly (readonly [x: number, z: number, left: number, right: number, water: number])[] = [
  [1585.6, 1077, 8, 6, 2.5], [1585.1, 1084.3, 8.5, 6.2, 2.5], [1583.6, 1092, 8.3, 7.5, 4.5], [1581.1, 1100, 7.4, 8, 4.2], [1578.6, 1108, 7.1, 7.3, 3.8],
  [1576.1, 1116, 6.9, 6.6, 3.5], [1573, 1124, 7.4, 6.9, 3.7], [1569.7, 1132, 8.2, 7.6, 4.2], [1566.4, 1140, 8.9, 8.4, 4.7], [1563.2, 1148, 9.6, 9.2, 5.1],
  [1560.2, 1156, 9.9, 10.1, 5.2], [1557.6, 1164, 9, 10.1, 5], [1554.7, 1172, 8.8, 8.8, 5.4], [1551.5, 1180, 9.6, 8.5, 6.3], [1548.3, 1188, 10.3, 11.2, 7],
  [1545.7, 1196, 11.2, 10.4, 7.3], [1543.3, 1204, 9.4, 10.6, 9.4], [1540.8, 1212.5, 9.4, 12.2, 9.4], [1537.9, 1222, 9.5, 12.8, 9.5], [1535, 1232, 9.3, 13.4, 9.3],
];
/** The two faces of the bridge over it, north and south, from west to east. */
export const FACES: readonly (readonly [readonly [number, number], readonly [number, number]])[] = [[[1568.9, 1111.7], [1587.5, 1120.9]], [[1551.1, 1151.6], [1570.1, 1160.8]]];
/** Where the fjord begins: the water of the map's sea lies beyond this line (west to east), and the river's own stops at it. */
export const SEA: readonly [readonly [number, number], readonly [number, number]] = [[1526, 1217.7], [1546.3, 1227.4]];
/** The bank east of the boardwalk climbs to the street over so many metres, north of the bridge and south of it. */
export const SLOPE = { north: 11, south: 14 };

/** Metres along the course of each point, as the polyline has them; decks round the corners, which changes little. */
export const ALONG: readonly number[] = COURSE.reduce<number[]>((s, p, i) => [...s, i ? s[i - 1] + Math.hypot(p[0] - COURSE[i - 1][0], p[1] - COURSE[i - 1][1]) : 0], []);

/** The middle of the boardwalk on its posts, and how wide it is, as far as it goes: a path on the water for the walker and the van. */
export const BOARDWALK: DeckPlan = (() => {
  const line: Spot3[] = [], half: [number, number, number][] = [];
  COURSE.forEach(([x, z, left, , water], i) => {
    if (left - water < 0.5) return;
    const a = COURSE[Math.max(0, i - 1)], b = COURSE[Math.min(COURSE.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, o = -(left + water) / 2;
    line.push([x - dz * o, z + dx * o, BOARDS]); half.push([ALONG[i] - ALONG[0], (left - water) / 2, (left - water) / 2]);
  });
  // The deck's own metres along begin at its first point.
  let s = 0; const along = line.map((p, i) => (s += i ? Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0));
  return { name: 'Boardwalk by Akerselva at Bjørvika', foot: true, walk: true, line, half: half.map(([, l, r], i): [number, number, number] => [along[i], l, r]), thick: 0.3, beam: 0.08, rails: ['none', 'none'] };
})();
/**
 * Operagata over the channel near its mouth (OpenStreetMap: the street, 11.8 m wide with its cycle lanes, and a pavement on each side): a
 * deck at the height of the street on both banks (Kartverket's ground), with railings of bars as on Dronning Eufemias gate. Its middle
 * crosses the course at OPERA_AT; it runs along the street, east-northeast, from 14 m west of there to 13 m east.
 */
export const OPERA_AT = [1541.3, 1210.9] as const, OPERA_HALF = [9.3, 9.75] as const;
const ALONG_OPERA = [0.901, 0.436] as const, opera = (a: number, y: number): Spot3 => [OPERA_AT[0] + ALONG_OPERA[0] * a, OPERA_AT[1] + ALONG_OPERA[1] * a, y];
export const OPERAGATA: DeckPlan = {
  name: 'Operagata over Akerselva', line: [opera(-14, 2.74), opera(0, 2.6), opera(13, 2.46)], half: OPERA_HALF, thick: 0.9, beam: 0.3, walk: true,
  rails: ['bars', 'bars'], abut: [true, true], // walls under its ends close what lies between it and the land, which falls towards the fjord on the south
  // A dashed line down the middle, and the edges of the cycle lanes 1.6 m in from the kerbs.
  marks: [{ at: 0, dash: [3, 3] }, { at: -4.3 }, { at: 4.3 }],
};
export const MOUTH: readonly DeckPlan[] = [BOARDWALK, OPERAGATA];

/** The outline of the bridge (OpenStreetMap), x, z pairs round it. */
export const BRIDGE: readonly number[] = [1549.8, 1151, 1568.9, 1111.7, 1587.5, 1120.9, 1570.1, 1160.8];
/** Whether a place is on the bridge or within `more` metres of it: the trams' track over it is drawn as that of the street, not as a bridge of its own (tracks.ts). */
export function onBridge(x: number, z: number, more = 2): boolean {
  const p = BRIDGE;
  for (let i = 0; i < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[(i + 2) % p.length], bz = p[(i + 3) % p.length], ux = bx - ax, uz = bz - az, l = Math.hypot(ux, uz);
    if (((x - ax) * uz - (z - az) * ux) / l > more) return false; // outside this side (the ring runs clockwise as seen from above, x east and z south)
  }
  return true;
}
