/** What counts as a street among the roads of the map. Narrow ones say so (`k`), as a drive or a lane through a park may be as wide. */
import type { ChunkData } from '../../map';

type Road = Pick<ChunkData['roads'][number], 't' | 'w' | 'p' | 'o' | 'k'>;
/** Has kerbs, sidewalks and the wear of traffic. */
export const kerbed = (r: Pick<Road, 't' | 'w' | 'k'>): boolean => r.t === 'r' && (r.w >= 5 || !!r.k);
/** Cars drive there: two that meet must have room, or it is one way. */
export const driven = (r: Road): boolean => r.t === 'r' && r.p.length >= 4 && (r.w >= 5.5 || (!!r.k && (!!r.o || r.w >= 5)));
