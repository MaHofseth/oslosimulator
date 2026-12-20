import { Cut } from '../../cuts/cut';
import { Site } from '../../cuts/site';
import { Deck, out } from '../../decks';
import { FLOOR, SIDES, SKOYEN, TUNNEL } from './plan';
import { CORNER, SURVEY, WIDE } from './survey';

const decks = SKOYEN.map((p) => new Deck(p)), line = new Deck({ name: '', line: FLOOR, half: SIDES });
/** Where the bridges begin on top of the walls, so that nothing stands up there: found by walking along each wall. */
const flush = ([-1, 1] as const).flatMap((side) => {
  const runs: [typeof side, number, number][] = []; let from: number | undefined;
  for (let s = 0; s <= line.length; s += 0.25) {
    const q = line.at(s), [x, , z] = out(q, side < 0 ? -q.l - 0.2 : q.r + 0.2), on = decks.some((d) => d.find(x, z, d.beam));
    if (on) from ??= s; else if (from !== undefined) { runs.push([side, from, s]); from = undefined; }
  }
  return runs;
});
/** E18 with both its carriageways, in the open all the way. */
export const E18 = new Cut({ name: 'E18 at Skøyen', kind: 'road', line: FLOOR, half: SIDES, inner: 7.4, clear: 4.6, covered: [], lanes: [4.05, 3.35], flush });
/** The short tunnel of the cycle path under Dronning Blancas vei. The map has a gap there. */
export const CYCLES = new Cut({ name: 'Cycle path at Skøyen', kind: 'path', line: TUNNEL, half: [2.2, 2.2], inner: 1.9, clear: 2.6, covered: [[2, 17.6]] });
/** The land round the ring, finer than the map's 10 m grid. */
export const SITE = new Site(...CORNER, WIDE, SURVEY, [E18, CYCLES]);
