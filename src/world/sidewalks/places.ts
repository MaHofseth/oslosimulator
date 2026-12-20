/** Where sidewalks.ts lays nothing, because the ground is paved by hand or should stay flat, and where doors need it low. */
import { NO_WALK as FILIPSTAD } from '../areas/filipstad/plan';
import { NO_WALK } from '../areas/forskningsparken/plan';
import { inside as fortress } from '../areas/akershus/ground';
import { ORIGIN, toPlace } from '../areas/bigdipper/place';
import { LENGTH, LINE, nearest } from '../areas/karljohansgate/line';
import { RINGS as majorstuen } from '../areas/majorstuen/plan';
import { yard } from '../areas/oslos/plan';
import { NO_WALK as SKOYEN } from '../areas/skoyen/plan';
import { NO_WALKS } from '../areas/storo/plan';
import { harbour, paved } from '../areas/vestbanen/plan';

/** Outlines in map metres inside which no sidewalk is laid. Whoever paves a place by hand, or builds roads at heights of their own there, adds a line here. */
type Ring = readonly (readonly [x: number, z: number])[];
export const BARE: Ring[] = [
  [[740, 604], [762, 600], [806, 634], [789, 670], [736, 646]], // Egertorget
  [[-62, 92], [100, 92], [100, 262], [-62, 262]], // the palace square
  [[343, 357], [366, 320], [452, 368], [424, 412], [340, 366]], // before the university
  [[734.5, 303.6], [744.2, 303.6], [752.2, 339], [741.5, 338.5]], // beside Tinghuset
  [[1724, 60], [1762, 60], [1762, 98], [1724, 98]], // Nybrua has pavements of its own
  [[2990, -2430], [3290, -2430], [3290, -2062], [3215, -2050], [3140, -2050], [3062, -1980], [2990, -1980]], // Sinsenkrysset
  ...majorstuen,
  [[-644, -3000], [-612, -3002], [-592, -3008], [-560, -3020], [-530, -3036], [-530, -3074], [-566, -3070], [-600, -3062], [-644, -3052]], // the bridge over Gaustadalléen
  NO_WALK, // along the wall at Forskningsparken
  SKOYEN, ...FILIPSTAD, // E18 in its cuttings, and the bridges over it
  ...NO_WALKS, // Storo: along Ring 3 and its ramps, and on Storo bru, which has pavements of its own
];
/** Rings where the streets are painted like all others, and only the sidewalks are laid by hand. What lies on a bridge or in a cutting there is left out elsewhere. */
const PAINTED = new Set<Ring>([NO_WALK, SKOYEN, ...NO_WALKS]);
const BOXES = BARE.map((p) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]);
const within = (x: number, z: number, p: Ring): boolean => { let hit = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit; return hit; };

export function bare(x: number, z: number, height: (x: number, z: number) => number, /** Asks for lines and arrows on the streets and not for sidewalks. */ lines = false): boolean {
  if (harbour(x, z, height(x, z)) < 0.75 || paved(x, z) || fortress(x, z) || yard(x, z) || BARE.some((p, i) => !(lines && PAINTED.has(p)) && x > BOXES[i][0] && x < BOXES[i][2] && z > BOXES[i][1] && z < BOXES[i][3] && within(x, z, p))) return true;
  if (x < 270 || x > 1220 || z < 320 || z > 830) return false;
  const { d, s } = nearest(LINE, x, z); return s > 5 && s < LENGTH - 5 && Math.abs(d) < 11; // Karl Johans gate
}

/** How high the back of a sidewalk may be at a place, if a door or what stands before it asks for less than usual. */
export function sill(x: number, z: number): number | undefined {
  if (Math.abs(x - ORIGIN.x) > 30 || Math.abs(z - ORIGIN.z) > 30) return undefined;
  const { u, v } = toPlace(x, z); return u > -1.5 && u < 11 && v > -2.5 && v < 2 ? 0.02 : undefined; // Big Dipper, with its bucket and board
}
