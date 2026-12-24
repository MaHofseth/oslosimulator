import { airAt } from './shade/air';
import type { Weather } from './sim/tram';

/**
 * How far the world is drawn, as chosen on the start menu. Medium is how far it always was; the others draw the town, its
 * landmarks and the fog that hides where it ends that many times as far. Rain and snow stay as much foggier as they were.
 */
export type Reach = 'near' | 'medium' | 'far' | 'farthest';
export const REACHES: [Reach, string][] = [['near', 'Near'], ['medium', 'Medium'], ['far', 'Far'], ['farthest', 'Very far']];
/** How many times as far as at Medium. */
export const SCALE: Record<Reach, number> = { near: 2 / 3, medium: 1, far: 5 / 3, farthest: 8 / 3 };

/** Where the fog ends in clear weather at Medium, in metres. */
const FOG = airAt('clear', 0).fog[1];

/** What a reach comes to in a weather, in metres from the camera. */
export interface Distances {
  scale: number;
  /** Where the fog ends. */
  fog: number;
  /** Chunks are loaded within this, and let go of beyond `drop`; the worker forgets the land beyond `forget`. */
  load: number; drop: number; forget: number;
  /** The sky round the camera, and the camera's far plane, which must lie beyond it. */
  dome: number; far: number;
}
/**
 * The town is loaded 200 m past where the fog ends, so in rain and snow, which are foggier, less of it. The sky lies beyond what is kept, and never
 * nearer than 2000 m at Medium in clear weather, or as much nearer as the fog of the weather is.
 */
export function distances(r: Reach, w: Weather = 'clear'): Distances {
  const scale = SCALE[r], fog = airAt(w, 0).fog[1] * scale, load = fog + 200, dome = Math.max((2000 * airAt(w, 0).fog[1]) / FOG, load + 900);
  return { scale, fog, load, drop: load + 300, forget: load + 1800, dome, far: dome + 500 };
}

/** Where the fog begins and ends, in any weather at any time, as `airAt` but at this reach. */
export function fogOf(r: Reach, w: Weather, dark: number): [number, number] {
  const k = SCALE[r], [from, to] = airAt(w, dark).fog;
  return [from * k, to * k];
}

/** The reach from what the menu saved, or Medium. */
export function reachOf(saved: unknown): Reach { return REACHES.find(([r]) => r === saved)?.[0] ?? 'medium'; }

const now = { reach: 'medium' as Reach, scale: 1 };
/** For shaders that put far things just inside the fog (areas/north/hill.ts, ekebergline/vista.ts): the scale now. */
export const REACH_UNIFORM = { value: 1 };
/** Sets the reach for everything that asks with `afar`. The world, the sky and the camera are told by main.ts. */
export function setReach(r: Reach): void { now.reach = r; now.scale = REACH_UNIFORM.value = SCALE[r]; }
export const reachNow = (): Reach => now.reach;
/** A distance tied to the fog at Medium, such as where a part of town is lost in it, at the reach chosen now. */
export const afar = (m: number): number => m * now.scale;
