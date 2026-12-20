import { Cut } from '../../cuts/cut';
import { Site } from '../../cuts/site';
import { HALF, SAETER, STAIRS } from './plan';
import { CORNER, SURVEY, WIDE } from './survey';

/** The stairs lie in the slope: the land keeps 0.3 m under them. */
const CUTS = STAIRS.map((line, i) => new Cut({ name: SAETER[i + 1].name, kind: 'plain', covered: [], inner: 1, clear: 4, half: [HALF, HALF], line: line.map(([x, z, y]) => [x, z, y - 0.3]), none: [[-1, -1, 99], [1, -1, 99]] }));
/** The land round the bridge, finer than the map's 10 m grid: streets below, and an embankment at both ends. */
export const SITE = new Site(...CORNER, WIDE, SURVEY, CUTS);
