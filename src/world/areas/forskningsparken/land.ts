import { Site } from '../../cuts/site';
import { CUTS, TYRIHANSVEIEN } from './cuts';
import { STATION, TYRIHANS } from './survey';

/** The land round the station and round the small bridge, finer than the map's 10 m grid, with the streets and the tracks between their walls. */
export const PLACE = new Site(-460, -2880, 29, STATION, CUTS);
export const SMALL_PLACE = new Site(-140, -2950, 13, TYRIHANS, [TYRIHANSVEIEN]);
