/**
 * Kampen kirke, Vålerenga kirke, Fagerborg kirke, Frogner kirke and Ris kirke. Outlines are OpenStreetMap's (ways 132155227, 111641730, 108567343, 557799194 and 123460929), heights Kartverket's laser survey,
 * and what they look like is from photographs on Wikimedia Commons.
 *
 * Each stands in a frame of its own: u runs east along the church from its west front, v north, both in metres, with v = 0 under the ridge.
 */
export interface Site { id: string; /** Where u = 0, v = 0 is on the map. */ x: number; z: number; /** East along the church, on the map. */ ux: number; uz: number; /** The ground at the doors, above the sea. */ ground: number; /** A spot inside the outline: the map's plain house there is left out. */ in: readonly [number, number] }
export const KAMPEN: Site = { id: 'kampen-kirke', x: 2996.52, z: 735.87, ux: 0.9834, uz: -0.1815, ground: 55.8, in: [3015, 732] };
export const VALERENGA: Site = { id: 'valerenga-kirke', x: 3334.19, z: 1309.05, ux: 0.9764, uz: -0.2158, ground: 54.6, in: [3355, 1306] };
/** Its front looks south-west, so u runs north-east here. */
export const FAGERBORG: Site = { id: 'fagerborg-kirke', x: 84.42, z: -964.79, ux: 0.654, uz: -0.7565, ground: 53.5, in: [97, -980] };
/** The front with its porch is on Bygdøy allé, and u runs from there south-westwards. */
export const FROGNER: Site = { id: 'frogner-kirke', x: -1185.5, z: 92, ux: -0.5013, uz: 0.8653, ground: 34.6, in: [-1193, 105] };
/** The front looks north-north-east, with the tower to the left of it. */
export const RIS: Site = { id: 'ris-kirke', x: -1488.35, z: -3256.15, ux: -0.5027, uz: 0.8645, ground: 120.8, in: [-1498, -3239] };
export const SITES: readonly Site[] = [KAMPEN, VALERENGA, FAGERBORG, FROGNER, RIS];
export const OWN = SITES.map((s) => s.in);
/** The turn about the upright that lays u along the church. */
export const turnOf = (s: Site): number => Math.atan2(-s.uz, s.ux);
/** A spot of the frame on the map. */
export const onMap = (s: Site, u: number, v: number): [x: number, z: number] => [s.x + s.ux * u + s.uz * v, s.z + s.uz * u - s.ux * v];
