import { Cut } from '../../cuts/cut';
import { Site } from '../../cuts/site';
import { FLOOR, HALF, INNER } from './plan';
import { CORNER, SURVEY, WIDE } from './survey';

/** From west to east, so the side to the left is the north. */
export const FRAMNES = new Cut({ name: 'Framnestunnelen', kind: 'road', line: FLOOR, half: [HALF, HALF], inner: INNER, clear: 4.7, covered: [[120.245, 240.49]], lanes: [5.75, 5, 3], wall: 0.3 });
export const SITE = new Site(...CORNER, WIDE, SURVEY, [FRAMNES], [{ color: 'road', p: [-1224, 852.4, -1204, 858.3, -1204, 870, -1224, 861.9] }]);
