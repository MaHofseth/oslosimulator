import type { ChunkData } from '../../../map';
import { inside } from '../../index2d';
import { HOUSES_OF, LAWNS_OF } from './quarter';

type House = ChunkData['buildings'][number];
/** What is known of a house besides the map: how high it is, its roof, its front and what it has at street level. */
export type Look = Partial<Pick<House, 'h' | 'y' | 'r' | 'f' | 'c' | 'g' | 'gc' | 's' | 'w'>>;

let looks: Map<string, [x: number, z: number, look: Look][]> | undefined, lawns: Map<string, number[][]> | undefined;
export const rowsOf = <T>(text: string): T[] => text.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as T);

/**
 * Lays over a chunk of the map what tools/lokka.mjs found out about Grünerløkka: the houses get their heights, fronts and shops, the yards
 * their lawns. It runs in the chunk worker as the chunk is loaded, so nothing of it is known before one comes near, and nothing changes later.
 */
export function dress(key: string, data: ChunkData): void {
  if (!looks) { looks = new Map(); for (const [k, x, z, look] of rowsOf<[string, number, number, Look]>(HOUSES_OF)) { let l = looks.get(k); if (!l) looks.set(k, l = []); l.push([x, z, look]); } lawns = new Map(rowsOf<[string, number[][]]>(LAWNS_OF)); }
  for (const [x, z, look] of looks.get(key) ?? []) { const b = data.buildings.find((h) => inside(x, z, h.p)); if (b && !b.f) Object.assign(b, look); } // those that the map itself knows more about are left as they are
  for (const p of lawns!.get(key) ?? []) data.areas.push({ t: 'g', p, o: [] });
}
