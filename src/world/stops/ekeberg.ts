import type { Look } from './special';

/**
 * The waiting houses of Ekebergbanen. Erik Glosimodt drew them for the opening in 1917; most were pulled down in the sixties
 * and built again in 1991 from his drawings, without the kiosk. All are the same house: red, with upright boards below and
 * lying ones in the gables, broad ochre bargeboards, glazed black tiles, small ochre windows and an open front. What differs
 * is the length, and how much of it is a closed room at the end where the front of the tram stands.
 */
export interface House {
  /** Metres from the stopping marker back to its middle (below 0: past the marker), and from the middle of the track to there. */
  back: number; out: number;
  /** Length and depth of the roof. The walls stand EAVES further in. */
  long: number; deep: number;
  /** Length of the closed room. */
  shut: number;
  red: string;
}
/** One platform. `known` is what photos, the map and pictures from the air show, `guess` what they do not. */
interface Spot {
  /** Nothing to wait in, if left out. */
  look?: Look;
  house?: House;
  /** Place and length of another shelter. */
  back?: number; along?: number; roof?: number;
  /** A house beside the platform that is not its shelter: an older one that was kept, or the one for the crews. */
  also?: House & { crew?: true };
  known: string; guess: string;
}
export const EAVES = 0.34;
/** Deep red; the one at Sæter was lighter when the photos were taken. */
const RED = '#8e3b33', SMALL = { long: 5.1, deep: 3.2, shut: 0, red: RED }, LARGE = { ...SMALL, long: 8.1, shut: 3 };
/** The same at each: the rear gable has a window in every photo, the gable at the front end never. */
const SAME = 'bench along the back wall, map and times on it';

/** By stop and direction: `in` is towards town, `out` towards Ljabru. Photos: Wikimedia Commons, 2007 to 2022. */
export const EKEBERG: Record<string, Spot> = {
  'Ekebergparken in': { look: 'shed', back: 8, known: 'photos 2012, 2014, 2019: no wood, but rough red masonry with grass on the roof, three square posts, a blue door and a slatted bench', guess: 'where along the platform' },
  'Ekebergparken out': { look: 'steel', back: 18.1, known: 'photo 2022: the usual one in town, grey portal and glass, by the road; its place from the air', guess: '' },
  'Jomfrubråten in': { house: { ...SMALL, back: 21.7, out: 4.76 }, known: 'photo 2012: small house, open front, sign between two lamps; place and size from the map. Trams out no longer stop', guess: `window at the back, ${SAME}` },
  'Sportsplassen in': { house: { ...SMALL, back: 18.7, out: 8.6 }, known: 'photos 2012, 2014, 2019: small house far back from the edge; its place from the air', guess: `window at the back, ${SAME}` },
  'Sportsplassen out': { house: { ...SMALL, back: 5.3, out: 5.9 }, known: 'photo 2019: the same house on this side, seen from far off; its place from the air', guess: `all but the outside, ${SAME}` },
  'Holtet in': { look: 'steel', back: 16.1, along: 6.2, roof: 1.8, known: 'a glass shelter since 2018, 6.2 m long on the map and from the air', guess: 'that it is the usual one' },
  'Holtet out': { look: 'steel', back: 16, along: 6.2, roof: 1.8, also: { long: 7.2, deep: 3.3, shut: 1.5, red: RED, back: -15.6, out: 5.33 }, known: 'glass shelter as across the track. The red house by the kiosk was kept when the stop was moved: photos 2012 and 2018, map, from the air', guess: `that the glass shelter is the usual one; ${SAME}` },
  'Sørli in': { house: { ...LARGE, back: -0.2, out: 5.7 }, known: 'photo 2012: long house, a good third of it closed, beside the front end of the platform; place and size from the map', guess: `window at the back, ${SAME}` },
  'Sørli out': { known: 'photo 2012 and from the air: nothing', guess: '' },
  'Kastellet in': { house: { ...SMALL, back: 2.2, out: 5.14 }, known: 'photo 2009: small house at the front end, windows in the rear gable and at the back; place and size from the map', guess: SAME },
  'Kastellet out': { known: 'map and from the air: no shelter', guess: '' },
  'Bråten in': { house: { ...LARGE, back: 9, out: 5 }, known: 'photos 2012, 2014, 2016: long house, bench along the back, window above it; its place from the air. The one from 1917, with the kiosk built in', guess: 'map and times' },
  'Bråten out': { known: 'photo 2014: nothing', guess: '' },
  'Sæter in': { house: { ...SMALL, red: '#9d4534', back: 5.2, out: 5.74 }, known: 'photos 2009, 2015: small house with a map in a blue frame, windows in the rear gable and at the back; place and size from the map', guess: 'bench' },
  'Sæter out': { known: 'photo 2009, map and from the air: nothing', guess: '' },
  'Ljabru in': { house: { ...SMALL, back: 17.9, out: 5.47 }, known: 'photos 2009, 2012, 2016: small house behind the platform, windows in the rear gable and at the back; place and size from the map', guess: SAME },
  'Ljabru out': { also: { long: 6.9, deep: 3.9, shut: 6.9, red: '#994034', back: 2.7, out: 7.21, crew: true }, known: 'photo 2026: no shelter where people get off, but the house for the crews: red boards, hipped roof with red tiles, tall ochre windows, lozenges at the corners', guess: 'the sides that the photo does not show' },
};
/** The row for a platform, if it is on this line above Oslo Hospital. Where nobody gets on, the trams have come from town. */
export const spot = (name: string, calls: readonly { to: string }[]): Spot | undefined => EKEBERG[`${name} ${calls.length && calls.every((c) => c.to !== 'Ljabru') ? 'in' : 'out'}`];

/** A line on the ground: from [metres from the track, metres along] to another. */
export type Wall = [r0: number, q0: number, r1: number, q1: number];
/** How far a place is from a wall. */
export function off([a, b, c, d]: Wall, r: number, q: number): number {
  const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((r - a) * u + (q - b) * v) / (u * u + v * v || 1)));
  return Math.hypot(a + u * t - r, b + v * t - q);
}
/** Where a house's walls stand, `q` counted from its middle: front and back, half its length, the opening, and the bench. */
export interface Plan { face: number; wall: number; half: number; open: [number, number]; bench: [number, number]; walls: Wall[] }
export function plan(h: House & { crew?: true }): Plan {
  const d = h.deep / 2 - EAVES, face = h.out - d, wall = h.out + d, half = h.long / 2 - EAVES, gables: Wall[] = [-half, half].map((q) => [face, q, wall, q]), back: Wall = [wall, -half, wall, half];
  if (h.crew) return { face, wall, half, open: [0, 0], bench: [0, 0], walls: [back, [face, -half, face, half], ...gables] };
  const open: [number, number] = [-half + 0.26, half - (h.shut || 0.26)], bench: [number, number] = [open[1] - Math.min(2.9, open[1] - open[0] - 0.5), open[1] - 0.02];
  return { face, wall, half, open, bench, walls: [back, ...gables, [face, -half, face, open[0]], [face, open[1], face, half], ...(h.shut ? [[face, open[1], wall, open[1]] as Wall] : []), [wall - 0.42, bench[0], wall - 0.42, bench[1]]] };
}

/**
 * Nobody walks through the walls: from a place [r, q] to another, the corner or the spot before the opening to go by first,
 * or nothing if the way is clear.
 */
export function around({ face, wall, half, open, walls }: Plan, a: [number, number], b: [number, number]): [number, number] | undefined {
  const front = face - 0.4, inside = ([r, q]: [number, number]): boolean => r > front + 0.1 && r < wall && Math.abs(q) < half; // or right before it
  const side = (p: number[], q: number[], s: number[]): number => Math.sign((q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]));
  const shoulders = (w: Wall): Wall => (w[0] === face && w[2] === face ? (w[1] === -half ? [face, -half - 0.3, face, w[3] + 0.4] : [face, w[1] - 0.4, face, half + 0.3]) : w);
  const before = (q: number): [number, number] => [front, Math.max(open[0] + 0.55, Math.min(open[1] - 0.55, q))], within = a[0] > face && inside(a);
  // In and out straight ahead, as a slanting way would graze the corners.
  if (within !== (b[0] > face && inside(b))) {
    const via = before(within ? a[1] : b[1]);
    return !within && Math.abs(via[1] - a[1]) < 0.2 && a[0] > front - 0.2 ? undefined : via;
  }
  if (!walls.slice(0, -1).map(shoulders).some((w) => side(a, b, [w[0], w[1]]) !== side(a, b, [w[2], w[3]]) && side([w[0], w[1]], [w[2], w[3]], a) !== side([w[0], w[1]], [w[2], w[3]], b))) return undefined;
  if (inside(a)) return [front, a[1]];
  const via: [number, number] = [front, a[0] > face ? a[1] : b[1]];
  return Math.hypot(via[0] - a[0], via[1] - a[1]) > 0.1 ? via : undefined;
}
