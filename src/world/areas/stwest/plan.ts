import type { Flight, Landing } from '../../steps';
import { onMap, type Site } from '../churches/plan';
export { onMap, turnOf, type Site } from '../churches/plan';

/**
 * Houses and roofs beside the metro's stations north and west of Majorstuen that a plain house of the map cannot stand for. Outlines are
 * OpenStreetMap's (its ways are named below), heights Kartverket's laser survey, and what they look like is from photographs on Wikimedia Commons.
 *
 * Each stands in a frame of its own: u runs to the right for someone looking at its front, v into it, both in metres.
 */

/** The terraced flats above the platform for the city's trains at Holmenkollen (way 163290178): 99 m, in five parts, over a wall of concrete. */
export const TERRACE: Site = { id: 'holmenkollen-terrasse', x: -3694.9, z: -4688.8, ux: 0.9436, uz: 0.3311, ground: 280, in: [-3650, -4683] };
/** The old station house across the line (way 149942123), its gable to the platform. */
export const STATION_HOUSE: Site = { id: 'holmenkollen-stasjon', x: -3701.4, z: -4676.9, ux: -0.8905, uz: -0.4549, ground: 281.2, in: [-3708, -4675] };
/** The old station house at Voksenkollen (way 102944141), beside the line west of where the platforms are now: it is on postcards from the 1930s. */
export const VOKSENKOLLEN: Site = { id: 'voksenkollen-hus', x: -3554.7, z: -6881.2, ux: 0.9107, uz: 0.413, ground: 459.6, in: [-3548, -6884] };
/** Frognerseteren: the roof on logs on the valley side (way 991702945), and the two on the other (ways 991703256 and 169883781). */
export const VALLEY: Site = { id: 'frognerseteren-dal', x: -2907.35, z: -6742.95, ux: -0.995, uz: -0.0999, ground: 468.68, in: [-2909.2, -6741.2] };
export const HILL: Site = { id: 'frognerseteren-vest', x: -2884.2, z: -6756.2, ux: 0.9902, uz: -0.14, ground: 468.68, in: [-2880.3, -6760.2] };
export const CROSSING: Site = { id: 'frognerseteren-øst', x: -2855.29, z: -6760.04, ux: 0.9582, uz: -0.286, ground: 468.68, in: [-2852.4, -6762.7] };

/** The yellow house at the crossing at Vinderen (way 116660997), told from the photograph by its outline and height: 15 m wide, with a bay of 4 m, and 11 m high. */
export const VINDEREN: Site = { id: 'vinderen-gård', x: -1285.5, z: -2638.8, ux: -0.4342, uz: 0.9008, ground: 86.9, in: [-1286, -2626] };

/** Vinderentorvet, the offices along the platform for the city's trains (way 116773361). */
export const TORVET: Site = { id: 'vinderentorvet', x: -1304.9, z: -2683.9, ux: 0.447, uz: -0.8945, ground: 88, in: [-1300, -2712] };

export const SITES: readonly Site[] = [VINDEREN, TORVET, TERRACE, STATION_HOUSE, VOKSENKOLLEN, VALLEY, HILL, CROSSING];
export const OWN = SITES.map((s) => s.in);
/** A spot of the map in a frame. */
export const inFrame = (s: Site, x: number, z: number): [u: number, v: number] => [(x - s.x) * s.ux + (z - s.z) * s.uz, (x - s.x) * s.uz - (z - s.z) * s.ux];

/** The back edge of the platform below the terrace, in its frame, and the height of its floor. The platform gets narrower towards the forest. */
export const edgeAt = (u: number): number => (u < 19 ? -0.2 - 0.0858 * (u - 4.2) : -1.47 - 0.1391 * (u - 19));
export const floorAt = (u: number): number => 281.07 - 0.04047 * (u - 4.2);
/** From here on, towards the city, a wall of concrete stands along the back of that platform instead of the paved yard. */
export const YARD = 87;

/**
 * The stairs up into that yard from the footway under the line (way 218301445), between the walls of its cutting: its middle in the frame of the
 * terrace, and two flights with a landing, as Kartverket's laser found them. The lowest steps go on down under the floor there, and a roof of concrete reaches `roof` metres along, over the mouth of the tunnel.
 */
export const WELL = { from: 38, roof: 39.4, to: 49.8, half: 1.8 };
const middle = (u: number): number => -2.9 - 0.0851 * (u - 40.4);
/** The edge of the opening towards the terrace; the other is at the back of the platform. */
export const wellAt = (u: number): number => middle(u) + WELL.half + 0.02;
/** Each flight: from where to where, from what height to what, and in how many steps. */
export const STEPS = [[41.1, 45.7, 275.01, 277.73, 17], [47, WELL.to, 277.73, floorAt(WELL.to) + 0.06, 10]] as const;
/** Across the stairs at a place: at the platform's side, and at the terrace's. */
export const tread = (u: number): [[number, number], [number, number]] => [[u, middle(u) - WELL.half], [u, middle(u) + WELL.half]];

/** The paved yards under the roofs at Frognerseteren, behind the platforms: corners in the frame of each roof, the edge along the platform first. */
export const YARDS: Record<'valley' | 'hill' | 'crossing', [u: number, v: number][]> = {
  valley: [[-6.2, -0.2], [3.7, -0.35], [14.2, 0.2], [14.2, 0.9], [11.5, 2.8], [8, 4.7], [4, 5.7], [0, 5.7], [-3.4, 4.6], [-5.6, 2.8], [-6.2, 1.2]],
  hill: [[-4.2, 0.75], [0, -0.1], [14.4, 0], [14, 8.2], [-3.8, 8.6]],
  crossing: [[-0.6, 2.35], [4, 1.95], [10.5, 2.6], [10, 6.4], [-0.2, 6]],
};
/** The one towards the hill rises with the land behind it. */
export const rising = (v: number): number => HILL.ground + 0.02 + Math.max(0, v) * 0.055;

/** The yard at Holmenkollen in strips across it, none longer than `long`, with an end wherever the stairs begin or end; and where a strip begins on the platform's side. */
export function strips(long: number): [a: number, b: number][] {
  const ends = [4, WELL.from, WELL.to, YARD];
  return ends.slice(1).flatMap((b, i) => { const a = ends[i], n = Math.ceil((b - a) / long), w = (b - a) / n; return Array.from({ length: n }, (_, k): [number, number] => [a + k * w, a + (k + 1) * w]); });
}
export const from = (a: number, b: number): ((u: number) => number) => ((a + b) / 2 > WELL.from && (a + b) / 2 < WELL.to ? wellAt : (u) => edgeAt(u) - 0.16);

/** What one stands on there and below the terrace at Holmenkollen, for steps.ts: the land under them lies up to a metre lower. */
export function floors(): { flights: Flight[]; landings: Landing[] } {
  const flat = (s: Site, p: readonly (readonly [number, number])[], y: number): Landing => ({ p: p.flatMap(([u, v]) => onMap(s, u, v)), y }), landings = [flat(VALLEY, YARDS.valley, VALLEY.ground + 0.01), flat(CROSSING, YARDS.crossing, CROSSING.ground)];
  for (const [a, b] of strips(2.5)) landings.push(flat(TERRACE, [[a, from(a, b)(a)], [b, from(a, b)(b)], [b, 0], [a, 0]], floorAt((a + b) / 2) + 0.06));
  const [low, high] = STEPS, map = (u: number): [[number, number], [number, number]] => { const [a, b] = tread(u); return [onMap(TERRACE, ...a), onMap(TERRACE, ...b)]; };
  landings.push(flat(TERRACE, [...tread(low[1]), ...[...tread(high[0])].reverse()], low[3]));
  const stairs = STEPS.map(([a, b, y0, y1, n]): Flight => ({ foot: map(a), head: map(b), y0, y1, n }));
  return { landings, flights: [...stairs, { foot: [onMap(HILL, -4, 0), onMap(HILL, 14.4, 0)], head: [onMap(HILL, -3.8, 8.4), onMap(HILL, 14, 8.2)], y0: rising(0), y1: rising(8.3), n: 6 }] };
}
