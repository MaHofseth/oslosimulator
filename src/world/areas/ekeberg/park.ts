import { lamps as light } from '../../../shade/lamps';
import type { Height, Site } from './kit';
import type { Ground } from './line';

/**
 * What is left of Clemenskirken in Middelalderparken, seen from the bridge over the railway: low walls of rubble round a nave with three
 * piers down the middle, a choir to the east and a stair at the north-west corner. The place and the plan are known
 * (lokalhistoriewiki.no); the size, 23 by 13 m, is a guess from churches of its time.
 */
export const CLEMENS = { x: 2109, z: 1588, turn: 0.12 };
/** Corners in metres east and north of the middle of the nave. */
export const WALLS: readonly (readonly [number, number, number, number])[] = [
  [-11.5, -6.5, 11.5, -6.5], [11.5, 6.5, 2, 6.5], [-0.5, 6.5, -11.5, 6.5], [-11.5, 6.5, -11.5, 1.2], [-11.5, -1.2, -11.5, -6.5], [11.5, -6.5, 11.5, -2], [11.5, 2, 11.5, 6.5],
  [11.5, -4.6, 18, -4.6], [18, 4.6, 11.5, 4.6], [18, -4.6, 18, 4.6], [-14, 3.4, -14, 6.5], [-14, 6.5, -11.5, 6.5],
];
export const clemens = (a: number, c: number): [x: number, z: number] => [CLEMENS.x + a * Math.cos(CLEMENS.turn) + c * Math.sin(CLEMENS.turn), CLEMENS.z + a * Math.sin(CLEMENS.turn) - c * Math.cos(CLEMENS.turn)];

export function ruin(b: Site, y: Height): void {
  const at = (a: number, c: number): [number, number] => { const [x, z] = clemens(a, c); return [x, -z]; }, g = (u: number, v: number): number => y(u, -v);
  WALLS.forEach(([a, c, d, e], i) => b.ruin(at(a, c), at(d, e), i > 9 ? 0.6 : 1.05, i === 9 || i < 1 ? 0.95 : 0.6, g, i));
  for (const a of [-6, 0, 6]) { const [u, v] = at(a, 0); b.lathe('brick', [u, v], [[0.85, g(u, v) - 0.4], [0.8, g(u, v) + 0.45], [0.02, g(u, v) + 0.5]], '#b9b2a4', 8); }
  // The floor of the church is gravel, a little lower than the lawn around it.
  for (const [a0, c0, a1, c1] of [[-11, -6, 11, 6], [11.6, -4, 17.6, 4]]) for (let i = 0; i < 6; i++) { const p = a0 + ((a1 - a0) * i) / 6, q = a0 + ((a1 - a0) * (i + 1)) / 6, w = [[p, c0], [q, c0], [q, c1], [p, c1]].map(([a, c]) => { const [u, v] = at(a, c); return [u, g(u, v) + 0.07, v] as const; }); b.quad('top', w[0], w[1], w[2], w[3], '#a79d8b', [0.3, 0.4, 0.3, 0.4]); }
  // A board about the ruin, by the path.
  { const [u, v] = at(-3, -9); b.box('stone', [u - 0.06, v - 0.45, u + 0.06, v + 0.45], g(u, v), g(u, v) + 1.9, '#3c4446'); }
}

/** Park lamps with a flat round head, along the paths of the park that can be seen from the trams. Spots on the map a metre from the paths. */
export const LAMPS: readonly (readonly [number, number])[] = [[2081, 1571], [2080, 1592], [2085, 1612], [2103, 1556], [2139, 1603], [2119, 1624], [2104, 1501], [2113, 1480], [2123, 1462], [2134, 1427]];
export function lamps(b: Site, ground: Ground, y: Height): void {
  for (const [x, z] of LAMPS) {
    if (ground.road(x, z) < 0.25 || ground.rail(x, z) < 4 || ground.house(x, z) < 0.6) continue;
    const g = y(x, z); b.post(x, -z, g - 0.3, g + 4.1, 0.055, '#2b2f31', 6); b.lathe('stone', [x, -z], [[0.09, g + 3.9], [0.1, g + 4.12], [0.42, g + 4.2], [0.42, g + 4.28], [0.06, g + 4.42], [0.01, g + 4.44]], '#2b2f31', 10); b.lathe('stone', [x, -z], [[0.02, g + 4.1], [0.34, g + 4.17]], '#f3ecd2', 10); light.add(x, g + 4.05, z);
  }
}
