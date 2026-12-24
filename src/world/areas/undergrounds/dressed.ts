/** The stations that draw their own halls (shells.ts), each in a file of its own: they put everything into the kit in one go, with parts.ts. */
import type { NetworkData } from '../../../map';
import type { Rooms } from './parts';
import { STATION as CARL_BERNERS } from './carlberners/look';
import { STATION as GRONLAND } from './gronland/look';
import { STATION as JERNBANETORGET } from './jernbanetorget/look';
import { STATION as TOYEN } from './toyen/look';
import { STATION as NATIONALTHEATRET } from './nationaltheatret/look';
import { STATION as STORTINGET } from './stortinget/look';
import { STATION as STOVNER } from './stovner/look';

export interface Dressed { /** The name, as in SHELLS. */ station: string; draw(net: NetworkData, r: Rooms): void }
export const DRESSED: readonly Dressed[] = [CARL_BERNERS, GRONLAND, JERNBANETORGET, NATIONALTHEATRET, STORTINGET, STOVNER, TOYEN];
