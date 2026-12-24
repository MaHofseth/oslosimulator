/** The sidewalks of the real map, made as in chunk.worker.ts but without a browser. */
import { readFileSync } from 'node:fs';
import type { NetworkData } from '../src/map';
import { digging, land } from '../src/world/land';
import { Scenery } from '../src/world/scenery';
import { plots, sidewalks, type Laid, type Town } from '../src/world/sidewalks';
import { layout, Tracks as Rails } from '../src/world/stops/layout';
import { Terrain } from '../src/world/terrain';
import { Tracks, platformPoints } from '../src/world/tracks';

export const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
export const terrain = new Terrain(net, ''), platforms = layout(net), rails = new Rails(net.edges), tracks = new Tracks(net, [], platformPoints(platforms)), scenery = new Scenery(net, terrain);
const fixed = plots(net, platforms);
digging((x, z) => tracks.cutting.floor(x, z));
/** The ground as the game draws it (`drawn` in chunk.worker.ts), with the finer land under bridges and in cuttings. */
export const drawn = (x: number, z: number): number => land(x, z, terrain.drawn(x, z) ?? 0);
export async function town(key: string): Promise<Town> {
  const cell = await terrain.around(key);
  return { ...fixed, size: net.chunkSize, cells: terrain.cells, tracks, rails, density: scenery.mass50(cell), height: drawn };
}
const made = new Map<string, Laid>();
export async function laid(key: string): Promise<Laid> { let l = made.get(key); if (!l) made.set(key, l = sidewalks(key, await town(key))); return l; }
