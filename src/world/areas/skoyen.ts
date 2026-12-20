import type { Area } from '../areas';
import { cutting, lampsIn } from '../cuts/model';
import { DECKS, out, type Station } from '../decks';
import { drawDeck, type Works } from '../decks/model';
import { rgb, type Mesher, type RGB } from '../mesh';
import { CYCLES, E18, SITE } from './skoyen/land';
import { EAST_BRIDGE, SKOYEN } from './skoyen/plan';
import { Underpass } from './underpass';

const SLABS = rgb('#a8a297'), KERB = rgb('#8d8a84'), LIFT = 0.05;
/** Pavement on a bridge between two lines, metres to the right of its middle, with a row of stones along both. So low that nobody's feet are seen to sink in. */
function paving(to: Works, l: readonly Station[], at: (q: Station) => [number, number]): void {
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], [a0, a1] = at(a), [b0, b1] = at(b), strip = (p: number, q: number, r: number, s: number, c: RGB): void => to.stone.quad(out(a, p, LIFT), out(a, q, LIFT), out(b, s, LIFT), out(b, r, LIFT), c);
    strip(a0, a0 + 0.2, b0, b0 + 0.2, KERB); strip(a0 + 0.2, a1 - 0.2, b0 + 0.2, b1 - 0.2, SLABS); strip(a1 - 0.2, a1, b1 - 0.2, b1, KERB);
  }
}

/** The walls of the cutting, both bridges of the ring over it, and the tunnel for bicycles beside them. */
export function* build(works: Works, inner: Mesher): Generator<void> {
  const land = (x: number, z: number): number => SITE.floor(x, z)?.y ?? SITE.surface(x, z, 4.5);
  for (const cut of [E18, CYCLES]) { yield* cutting(works, inner, cut); lampsIn(works, cut); yield; }
  for (const d of DECKS) if (SKOYEN.includes(d.plan)) { drawDeck(works, d, land); yield; }
  const east = DECKS.find((d) => d.plan === EAST_BRIDGE)!, l = east.stations;
  paving(works, l, (q) => [-q.l, -q.l + (q.s < 4 ? 4 : q.s < 9 ? 2 : 2.4)]); paving(works, l.filter((q) => q.s > 7), (q) => [3.4, q.r]);
}

/** The ring at Skøyen, where E18 goes under two bridges. */
export const skoyen = (): Area => new Underpass([-2285, 55], build);
