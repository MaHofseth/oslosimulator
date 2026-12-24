// The land as the game draws it: the triangles of the ground itself (patch in src/world/ground.ts), on the whole map, for the tests that ask how it lies at the rails.
import { readFileSync } from 'node:fs';
import type { NetworkData } from '../src/map';
import { patch } from '../src/world/ground';
import { digging } from '../src/world/land';
import { pave } from '../src/world/street/bed';
import { Terrain } from '../src/world/terrain';
import { Tracks } from '../src/world/tracks';

export const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), terrain = new Terrain(net, ''), tracks = new Tracks(net);

/** The ground's own triangles, as the game draws them (patch in src/world/ground.ts), by tiles of TILE metres and in each by squares of 5. */
const TILE = 50, STEP = 5, tiles = new Map<string, Map<number, number[]>>();
/** The height of the highest of them at a place. */
export const drawn = (x: number, z: number): number | undefined => {
  const i = Math.floor(x / TILE), j = Math.floor(z / TILE), at = (u: number, v: number): number => (Math.floor(u / STEP) + 1) * 20 + Math.floor(v / STEP) + 1, x0 = i * TILE, z0 = j * TILE;
  let t = tiles.get(`${i}_${j}`);
  if (!t) {
    tiles.set(`${i}_${j}`, (t = new Map()));
    const cell = terrain.cells.get(`${Math.floor(x / net.chunkSize)}_${Math.floor(z / net.chunkSize)}`); if (!cell) return undefined;
    const g = patch(terrain, cell, x0, z0, TILE), ox = cell.i * net.chunkSize - x0, oz = cell.j * net.chunkSize - z0, q = g.idx!;
    for (let k = 0; k < q.length; k += 3) {
      const f = [0, 1, 2].flatMap((c) => [g.pos[q[k + c] * 3] + ox, g.pos[q[k + c] * 3 + 1], g.pos[q[k + c] * 3 + 2] + oz]), us = [f[0], f[3], f[6]], vs = [f[2], f[5], f[8]];
      for (let u = Math.floor(Math.min(...us) / STEP); u <= Math.floor(Math.max(...us) / STEP); u++) for (let v = Math.floor(Math.min(...vs) / STEP); v <= Math.floor(Math.max(...vs) / STEP); v++) { const c = at(u * STEP, v * STEP), l = t.get(c); if (l) l.push(...f); else t.set(c, f.slice()); }
    }
  }
  const u = x - x0, v = z - z0, l = t.get(at(u, v)) ?? []; let top: number | undefined;
  for (let k = 0; k < l.length; k += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = l.slice(k, k + 9), n = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(n) < 1e-9) continue;
    const b = ((u - ax) * (cz - az) - (cx - ax) * (v - az)) / n, c = ((bx - ax) * (v - az) - (u - ax) * (bz - az)) / n; if (b < -1e-4 || c < -1e-4 || b + c > 1.0001) continue;
    const y = ay + (by - ay) * b + (cy - ay) * c; if (top === undefined || y > top) top = y;
  }
  return top;
};

/** Loads the whole map, digs the metro's cuttings and lays the roads, as the game does: before drawn() is asked. */
export async function lay(): Promise<void> {
  const real = globalThis.fetch; globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
  try { for (const k of net.chunks) await terrain.load(k); } finally { globalThis.fetch = real; }
  digging((x, z) => tracks.cutting.floor(x, z));
  pave(net, (k) => terrain.cells.get(k)?.data?.roads); // the car roads at their own heights
}
