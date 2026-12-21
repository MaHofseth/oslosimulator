import { inside } from '../index2d';
import { OWN as GRONLAND } from './gronland/plan';

/** Houses of the map that an area draws itself, each known by a spot inside its outline. The chunk worker leaves them out. */
const OWN: readonly (readonly [number, number])[] = [...GRONLAND];
export const owned = (p: number[]): boolean => OWN.some(([x, z]) => inside(x, z, p));
