/**
 * What grows beside the metro's open lines, as Kartverket's laser saw it: `canopy` in the map's chunks (src/map.ts, made by tools/greenery.mjs).
 * No graphics: the worker plants the trees (trees.ts) and paints the ground under them (ground.ts), and nothing is made up where they are known.
 */
import type { ChunkData } from '../map';

/** The squares a chunk's trees are known in are so many metres wide. */
const CELL = 25;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', VALUE = new Uint8Array(128);
for (let i = 0; i < 64; i++) VALUE[LETTERS.charCodeAt(i)] = i;
const hash = (a: number, b: number): number => { const v = Math.sin(a * 91.3 + b * 47.9) * 43758.5453; return v - Math.floor(v); };

export interface Canopy {
  /** Four numbers for each tree or bush: the place, how high it is, and 1 for a conifer. */
  trees: number[];
  /** Whether the trees are known at a place in the chunk. */
  known(x: number, z: number): boolean;
}
const read = new WeakMap<ChunkData, Canopy>();
const NONE: Canopy = { trees: [], known: () => false };

/** The trees of a chunk whose corner is x0, z0. */
export function canopyOf(data: ChunkData | undefined, x0: number, z0: number, size: number): Canopy {
  if (!data?.canopy) return NONE;
  let out = read.get(data);
  if (out) return out;
  const s = data.canopy, n = size / CELL, head = Math.ceil((n * n) / 6), at = (k: number): number => VALUE[s.charCodeAt(k)], trees: number[] = [], step = size / 256;
  for (let k = head; k + 3 < s.length; k += 4) {
    const v = (at(k) << 18) | (at(k + 1) << 12) | (at(k + 2) << 6) | at(k + 3), a = (v >> 8) & 255, b = v >> 16;
    trees.push(x0 + (a + 0.15 + 0.7 * hash(a, b)) * step, z0 + (b + 0.15 + 0.7 * hash(b, a)) * step, (v & 127) / 2, (v >> 7) & 1); // somewhere in its square of 2 m, or they would stand in rows
  }
  out = { trees, known: (x, z) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); if (i < 0 || j < 0 || i >= n || j >= n) return false; const q = j * n + i; return !!((at(Math.floor(q / 6)) >> (q % 6)) & 1); } };
  read.set(data, out);
  return out;
}
