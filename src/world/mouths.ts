/** Portals where the wide streets go down into tunnels that are not modelled: a dark opening in a concrete front, with the ground sloping down behind it. */
import { Mesher, rgb, type Vec } from './mesh';

const CLEAR = 4.7, TOP = 5.8, PIER = 0.7, LONG = 24, DEEP = 1.2, ROUND = 6, LEAST = 8; // the opening, the front and its sides, how far back the slope goes, and how far in the dark begins
const CONCRETE = rgb('#a9a69d'), EDGE = rgb('#c3c0b6'), DARK = rgb('#0b0c0e'), SHADE = rgb('#4b4a47'), GRASS = rgb('#6f9350'), PAVING = rgb('#a39d92');

export interface Mouth { x: number; z: number; dx: number; dz: number; w: number; /** How long the tunnel is. */ run: number }
export interface Place { height(x: number, z: number): number; /** A house, a track or anything else that must stay free. */ taken(x: number, z: number): boolean; street(x: number, z: number): boolean; /** In the middle of town, and no park: what lies over the tunnel is paved. */ town?(x: number, z: number): boolean }

export const mouthsOf = (rows: readonly number[] = []): Mouth[] =>
  Array.from({ length: rows.length / 6 }, (_, i) => { const [x, z, dx, dz, w, run] = rows.slice(i * 6, i * 6 + 6); return { x, z, dx, dz, w, run }; });

/** How far back from the mouth there is room, in metres: 0 where something else stands there. */
export function room(m: Mouth, { taken, street }: Pick<Place, 'taken' | 'street'>): number {
  const half = m.w / 2 + PIER, most = Math.min(LONG, m.run / 2);
  for (let a = 1; a <= most; a++) for (let b = -half; b <= half + 0.01; b += half / 6) {
    const x = m.x + m.dx * a - m.dz * b, z = m.z + m.dz * a + m.dx * b;
    if (taken(x, z) || (a > ROUND && street(x, z))) return a - 1; // the street that goes in has a round end, which lies under the portal
  }
  return most;
}

/** Draws one portal; false where there is no room for it. */
export function portal(to: Mesher, m: Mouth, place: Place): boolean {
  const long = room(m, place);
  if (long < LEAST) return false;
  const half = m.w / 2, out = half + PIER, g = Math.max(...[-half, 0, half].map((b) => place.height(m.x - m.dz * b, m.z + m.dx * b)));
  const at = (a: number, b: number, y: number): Vec => [m.x + m.dx * a - m.dz * b, y, m.z + m.dz * a + m.dx * b];
  const low = (a: number, b: number) => { const p = at(a, b, 0); return place.height(p[0], p[2]) - 0.4; };
  const sloping = long > 12, end = sloping ? Math.max(low(long, -out), low(long, out)) + 0.3 : g + TOP;
  // The front: two piers and the beam over them, each with the sides that show in the opening.
  for (const s of [-1, 1]) to.box(...at(DEEP / 2, s * (half + PIER / 2), g - 0.5), m.dx, m.dz, PIER, TOP + 0.5, DEEP, CONCRETE);
  to.box(...at(DEEP / 2, 0, g + CLEAR), m.dx, m.dz, m.w, TOP - CLEAR, DEEP, CONCRETE);
  to.box(...at(DEEP / 2 - 0.1, 0, g + TOP), m.dx, m.dz, m.w + PIER * 2 + 0.3, 0.35, DEEP + 0.3, EDGE);
  to.quad(at(DEEP, -half, g - 0.4), at(DEEP, half, g - 0.4), at(DEEP, half, g + CLEAR), at(DEEP, -half, g + CLEAR), DARK);
  // The ground over it, and walls down to the ground on both sides.
  to.quad(at(DEEP, -out, g + TOP), at(DEEP, out, g + TOP), at(long, out, end), at(long, -out, end), place.town?.(m.x + m.dx * LEAST, m.z + m.dz * LEAST) ? PAVING : GRASS);
  to.quad(at(long, -out, low(long, -out)), at(DEEP, -out, low(DEEP, -out)), at(DEEP, -out, g + TOP), at(long, -out, end), SHADE);
  to.quad(at(DEEP, out, low(DEEP, out)), at(long, out, low(long, out)), at(long, out, end), at(DEEP, out, g + TOP), SHADE);
  if (!sloping) to.quad(at(long, out, low(long, out)), at(long, -out, low(long, -out)), at(long, -out, end), at(long, out, end), CONCRETE);
  return true;
}
