import type { Area } from '../areas';
import { cutting, lampsIn } from '../cuts/model';
import type { Works } from '../decks/model';
import type { Mesher } from '../mesh';
import { FRAMNES } from './filipstad/land';
import { Underpass } from './underpass';

export function* build(works: Works, inner: Mesher): Generator<void> { yield* cutting(works, inner, FRAMNES); lampsIn(works, FRAMNES); }
/** Filipstad, where E18 goes under the roundabout. */
export const filipstad = (): Area => new Underpass([-1050, 905], build);
