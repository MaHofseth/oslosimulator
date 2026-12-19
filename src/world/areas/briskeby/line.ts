import type { Face } from '../../landmarks/builder';
import type { Works } from '../karljohan/kit';
import { nearest } from '../karljohansgate/line';

type Line = readonly (readonly [x: number, z: number])[];
/** Line 11 on its way to town, from Majorstukrysset over Bogstadveien, Holtegata, Briskebyveien and Riddervolds gate to the far end of Inkognitogata: the middle of its track, from OpenStreetMap, in map metres. */
export const ROUTE: Line = [
  [-762, -1086], [-720, -1139], [-709, -1145], [-698, -1146], [-686, -1141], [-502, -1031], [-488, -1017], [-279, -754], [-257, -728], [-220, -692], [-214, -682], [-214, -672], [-247, -613], [-262, -592], [-352, -484], [-393, -440], [-549, -261],
  [-577, -232], [-584, -218], [-583, -210], [-579, -201], [-541, -142], [-502, -72], [-492, -60], [-475, -53], [-384, -46], [-366, -42], [-303, -7], [-292, 4], [-291, 14], [-295, 23], [-355, 101], [-362, 115], [-372, 200], [-388, 337],
];
/** Where line 19 goes on towards Hegdehaugsveien, and the turning loop at Majorstuen. */
const BRANCHES: readonly Line[] = [[[-222, -706], [-140, -615]], [[-590, -1150], [-502, -1035]]];

/** Metres along the line for a place on the map, and how far it is from the rails. */
export const along = (x: number, z: number): { s: number; d: number } => { const { s, d } = nearest(ROUTE, x, z); return { s, d: Math.abs(d) }; };
const away = (x: number, z: number): number => Math.min(Math.abs(nearest(ROUTE, x, z).d), ...BRANCHES.map((l) => Math.abs(nearest(l, x, z).d)));

/** The place `s` metres along the line and `d` metres to the right of it, with the way the tram goes there. */
export function beside(s: number, d: number): { x: number; z: number; dx: number; dz: number } {
  let i = 1, left = s;
  for (; i < ROUTE.length - 1; i++) { const l = Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1]); if (left <= l) break; left -= l; }
  const [a, b] = [ROUTE[i - 1], ROUTE[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
  return { x: a[0] + dx * left - dz * d, z: a[1] + dz * left + dx * d, dx, dz };
}

/** Walls that are seen from the tram: those that face it, and those round the corner of a side street. Backs and yards are not. */
export function street(b: Works, f: Face): boolean {
  const p = b.at(f, f.len / 2, 0), q = b.at(f, f.len / 2, 0, 2), here = away(p[0], -p[2]), closer = here - away(q[0], -q[2]);
  return (closer > 0.9 && here < 36) || (closer > -0.9 && here < 25);
}
