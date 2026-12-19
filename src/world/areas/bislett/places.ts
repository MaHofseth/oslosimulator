import { ADAMSTUEN } from './adamstuen';
import { BLINDERN, INFORMATICS } from './blindern';
import { COLLETTS } from './colletts';
import { HOLBERGS } from './holbergs';
import type { Place } from './kit';
import { BISLETT } from './stadion';
import { SYKEHUS } from './sykehus';
import { TINGHUSET } from './tinghuset';

/** From the centre outwards. */
export const PLACES: readonly Place[] = [TINGHUSET, HOLBERGS, BISLETT, ADAMSTUEN, SYKEHUS, COLLETTS, BLINDERN, INFORMATICS];
