import { Site } from '../../cuts/site';
import { CUTS } from './cuts';
import { SURVEY } from './survey';

/** The land at Sinsenkrysset, finer than the map's 10 m grid and with cuttings in it. No graphics: the worker that makes the ground uses it too. */
export const SITE = new Site(2990, -2430, 61, SURVEY, CUTS);
export const BOX = SITE.box;
export const inBox = (x: number, z: number): boolean => SITE.has(x, z);
export const surface = (x: number, z: number, coarse: number): number => SITE.surface(x, z, coarse);
export const floor = (x: number, z: number, covered = false): ReturnType<Site['floor']> => SITE.floor(x, z, covered);
