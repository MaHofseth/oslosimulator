/** The town away from the lines (`plain` in src/map.ts): houses and streets that are placed where they are, without anything of their own. */
import type { ChunkData } from '../map';

export interface Plain { buildings: ChunkData['buildings']; roads: ChunkData['roads']; /** Outlines of asphalt and of a railway's stones, and railway tracks: all of it only painted. */ asphalt: number[][]; stones: number[][]; tracks: number[][] }
const NONE: Plain = { buildings: [], roads: [], asphalt: [], stones: [], tracks: [] };
const read = new WeakMap<ChunkData, Plain>();

/** Points from `from` on: decimetres, each from the one before, the first from the chunk's corner. */
function points(v: readonly number[], from: number, x0: number, z0: number): number[] {
  const out: number[] = []; let x = Math.round(x0 * 10), z = Math.round(z0 * 10);
  for (let i = from; i < v.length; i += 2) out.push((x += v[i]) / 10, (z += v[i + 1]) / 10);
  return out;
}

/** Houses and streets of a chunk as the rest of the map has them; the corner is where the chunk begins, in metres. */
export function plainOf(data: ChunkData | undefined, x0: number, z0: number): Plain {
  if (!data?.plain) return NONE;
  let p = read.get(data);
  if (!p) {
    const { c, h, o, r, y = [] } = data.plain, painted = (kind: number) => y.filter((v) => v[0] === kind).map((v) => points(v, 1, x0, z0));
    const buildings = h.map((v): ChunkData['buildings'][number] => {
      const y = v[4] % 100, use = y % 10, rise = Math.abs(v[3]) / 10, ridge = Math.floor(y / 10) === 2;
      return { p: points(v, 5, x0, z0), o: [], h: v[2] / 10, k: use === 4 ? 2 : use >= 5 ? 1 : 0, f: v[0] || undefined, c: c[v[1]], g: 1, y, ...(v[4] >= 100 && { d: 1 as const }), ...(rise && { r: rise }), ...(rise && ridge && { rs: v[3] < 0 ? 2 : 1 }) };
    });
    for (const v of o ?? []) buildings[v[0]].o.push(points(v, 1, x0, z0));
    read.set(data, p = { buildings, roads: r.map((v) => ({ t: v[0] ? 'f' : 'r', w: v[1] / 10, p: points(v, 2, x0, z0) })), asphalt: painted(0), stones: painted(1), tracks: painted(2) });
  }
  return p;
}
