import { Site } from '../../cuts/site';
import { inside } from '../../index2d';
import { CUTS } from './cuts';
import { CLEAR, ISLAND, YARD } from './plan';
import { SURVEY } from './survey';

/** The land at Storo, finer than the map's 10 m grid and with cuttings in it. No graphics: the worker that makes the ground uses it too. */
export const SITE = new Site(2740, -3290, 45, SURVEY, CUTS, [{ color: 'ballast', p: YARD.flat() }, { color: 'road', p: ISLAND.flat() }]);
const RING = CLEAR.flat();
/** Where no trees and no made-up houses stand: along the railway. */
export const clear = (x: number, z: number): boolean => x > 2778 && x < 2952 && z > -3162 && z < -2498 && inside(x, z, RING);
