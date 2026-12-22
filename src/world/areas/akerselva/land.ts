/**
 * The river's bed as a row of cuttings (cuts/cut.ts) of the kind `plain`, and the land beside it in squares of finer ground (cuts/site.ts)
 * whose heights come from plan.ts. No graphics: the worker that makes the ground uses it too.
 */
import { Cut } from '../../cuts/cut';
import { FINE_STEP, Site } from '../../cuts/site';
import { Deck } from '../../decks';
import { BENDS, DEEP, PLANS, bank, type Bend } from './plan';
import { BANDS } from './survey';

/** Bends in each cutting, and how many it shares with the next, so that each square finds the bed that runs through it. */
const PIECE = 48, SHARE = 4;
const decks = PLANS.map((p) => new Deck(p));

/** Stretches of a side, in metres along the course, where a bridge stands on the wall: nothing stands up there, see Cut.flush. */
function flush(l: readonly Bend[], side: -1 | 1): [-1 | 1, number, number][] {
  const out: [-1 | 1, number, number][] = [];
  let from: number | undefined;
  for (let k = 1; k < l.length; k++) for (let t = 0; t < 1; t += 0.1) {
    const a = l[k - 1], b = l[k], m = (p: number, q: number): number => p + (q - p) * t, w = side * (side < 0 ? m(a.l, b.l) : m(a.r, b.r)), dx = m(a.dx, b.dx), dz = m(a.dz, b.dz);
    const x = m(a.x, b.x) - dz * w, z = m(a.z, b.z) + dx * w, s = m(a.s, b.s) - l[0].s, under = decks.some((d) => d.find(x, z, d.beam));
    if (under && from === undefined) from = Math.max(0, s - 0.6);
    else if (!under && from !== undefined) { out.push([side, from, s + 0.1]); from = undefined; }
  }
  if (from !== undefined) out.push([side, from, l[l.length - 1].s - l[0].s]);
  return out;
}

export const CUTS: readonly Cut[] = (() => {
  const all: Cut[] = [];
  for (let a = 0; a < BENDS.length - 1; a += PIECE) {
    const l = BENDS.slice(a, Math.min(BENDS.length, a + PIECE + SHARE + 1));
    all.push(new Cut({
      name: `Akerselva ${a}`, kind: 'plain', line: l.map((b) => [b.x, b.z, b.water - DEEP] as const), half: l.map((b) => [b.s - l[0].s, b.l, b.r] as const),
      covered: [], inner: 0, clear: 0, flush: [...flush(l, -1), ...flush(l, 1)], rail: 'none',
    }));
  }
  return all;
})();

/** Under a bridge the land keeps so far below its road, to its very ends: where a street beyond rises, a corner of it would stand up through the road. */
const UNDER = 0.05;

/** A square of the land along the river: its heights are those of plan.ts, and the map's where those end. */
class Riverside extends Site {
  /** The bridges that reach into it. */
  private readonly over: readonly Deck[];
  constructor(box: readonly [number, number, number, number], cuts: readonly Cut[]) {
    const nx = (box[2] - box[0]) / FINE_STEP + 1, nz = (box[3] - box[1]) / FINE_STEP + 1;
    super(box[0], box[1], nx, Array(nx * nz).fill('0').join(' '), cuts);
    this.over = decks.filter((d) => d.box[0] < box[2] && d.box[2] > box[0] && d.box[1] < box[3] && d.box[3] > box[1]);
  }
  override surface(x: number, z: number, coarse: number): number {
    let y = bank(x, z, coarse);
    for (const d of this.over) { const f = d.find(x, z, 0.1); if (f && f.y - UNDER < y) y = f.y - UNDER; }
    return y;
  }
}

const reach = (c: Cut): number[] => { const q = c.deck.stations, w = Math.max(...q.map((p) => Math.max(p.l, p.r))) + 2; return [Math.min(...q.map((p) => p.x)) - w, Math.min(...q.map((p) => p.z)) - w, Math.max(...q.map((p) => p.x)) + w, Math.max(...q.map((p) => p.z)) + w]; };
const boxes = CUTS.map(reach);
/** The squares, each with the cuttings that reach into it. */
export const SITES: readonly Site[] = BANDS.map((b) => new Riverside(b, CUTS.filter((_, k) => { const r = boxes[k]; return r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]; })));

/** The bed under the water at a place, if it is over it. */
export function bed(x: number, z: number): number | undefined {
  for (const s of SITES) if (s.has(x, z)) return s.floor(x, z)?.y;
  return undefined;
}
