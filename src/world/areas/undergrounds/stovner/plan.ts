/**
 * Stovner on Grorudbanen (opened 1974, done up in 2013): two platforms under a low lid that carries Fossumveien with its roundabout, open
 * to the west where the line comes in through a trough. At the eastern end stairs go up from both platforms to a passage over the tracks,
 * and that comes out in a white front on the square, with a terrace on top. Land: Kartverket. Platforms, passages and entrance: OpenStreetMap.
 */
import type { StationPlan } from '../laid';
import type { Shell } from '../shells';

/** The hall goes on past the platforms as far as the passage lies over the tracks, so that its low ceiling is there too. */
export const SHELL: Shell = { station: 'Stovner', ceiling: 4.4, roof: false, walls: false, lights: false, furniture: false, past: 14 };

/** Height of the square and of the passage's floor, and of the terrace over it. */
export const SQUARE = 179.5, TERRACE = 184.45;
/** The front on the square from its northern to its southern end, and the middle of the way in, metres from the northern end. */
export const FRONT = { a: [10925.8, -4884.5], b: [10931.3, -4867.7], door: 12.04, wide: 5.4 } as const;
/** What stands behind it under the terrace, and the kiosk by its southern end. */
export const HOUSE: readonly number[] = [10925.8, -4884.5, 10931.3, -4867.7, 10929.8, -4865, 10933.8, -4860.9, 10941, -4861.5, 10942, -4880, 10936.8, -4888.1];
export const KIOSK: readonly number[] = [10933.8, -4860.9, 10929.8, -4865, 10928.4, -4865.8, 10922.8, -4855.8, 10929, -4852.2];
/** Houses of the map that are drawn here, by a spot in each (areas/own.ts). */
export const OWN: readonly (readonly [number, number])[] = [[10931.5, -4875], [10929, -4859.5]];

/** The paved square between the bus loop and the front. */
export const PAVED: readonly number[] = [10931.3, -4867.7, 10928.4, -4865.8, 10923.6, -4857.4, 10918.6, -4861, 10917, -4866, 10915.4, -4872, 10916.4, -4880, 10919.6, -4883.6, 10925.8, -4884.5];

const inside = (x: number, z: number, p: readonly number[]): boolean => {
  let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) r = !r;
  return r;
};
/** Under the houses the land is the square's: Kartverket's climbs through them to the terrace, as it has no walls. The square itself is level. */
export const ground = (x: number, z: number): number | undefined => (inside(x, z, HOUSE) && x < 10937 ? SQUARE - 0.06 : inside(x, z, KIOSK) || inside(x, z, PAVED) ? SQUARE - 0.06 : undefined);

export const PLAN: StationPlan = {
  station: 'Stovner', strips: [
    { id: 'passage', wide: FRONT.wide, high: 2.75, path: [[10954.4, -4880.4, SQUARE], [10929.55, -4873.06, SQUARE]], mouth: { kind: 'house', name: 'Stovner', sky: 14, lip: TERRACE, street: SQUARE } },
    { id: 'over the tracks', wide: 3.4, high: 2.75, path: [[10957, -4873.2, SQUARE], [10951.7, -4887.55, SQUARE]], shut: 'both' },
    { id: 'from track 1', wide: 2.4, high: 2.9, path: [[10944.92, -4870.74, 174.38], [10946.06, -4871.11, 174.38], [10954.9, -4873.99, SQUARE, 'stairs'], [10956.2, -4874.41, SQUARE]] },
    { id: 'from track 2', wide: 2.4, high: 2.9, path: [[10940.61, -4882.46, 174.33], [10941.75, -4882.83, 174.33], [10950.59, -4885.72, SQUARE, 'stairs'], [10951.9, -4886.15, SQUARE]] },
  ],
};
