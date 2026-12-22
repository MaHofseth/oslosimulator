/** Trees: every shape has its crown painted in every weather, and no tree stands at a place that isn't a number, by the river or by the metro's cutting. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { BENDS } from '../src/world/areas/akerselva/plan';
import { paintTrees, treeShapes } from '../src/world/materials';
import { Cutting } from '../src/world/metro/cutting';
import { digging, land } from '../src/world/land';
import { bilinear } from '../src/world/terrain';
import { Tracks } from '../src/world/tracks';
import { trees } from '../src/world/trees';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, chunks = new Map<string, ChunkData | undefined>();
const chunk = (k: string): ChunkData | undefined => { if (!chunks.has(k)) chunks.set(k, net.chunks.includes(k) ? (read(`chunks/${k}`) as ChunkData) : undefined); return chunks.get(k); };
const map = (x: number, z: number): number => {
  const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`, c = chunk(k);
  return c ? bilinear(Float32Array.from(c.terrain.h, (v) => v / 100), c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size) : 0;
};
/** A colour no brighter than this reads as black (linear: the darkest crown, the spruce in rain, is 0.08). */
const DARK = 0.04;

describe('trees', () => {
  it('have every crown painted, near and far, in all weathers', () => {
    const shapes = treeShapes();
    for (const w of ['clear', 'rain', 'snow'] as const) {
      paintTrees(shapes, w);
      for (const [kind, g] of Object.entries(shapes)) {
        const c = g.attributes.color.array, black: number[] = []; // the crown's corners come after the trunk's
        for (let i = g.userData.trunk * 3; i < c.length; i += 3) if (Math.max(c[i], c[i + 1], c[i + 2]) < DARK) black.push(i / 3);
        expect(black, `${kind} in ${w}`).toEqual([]);
      }
    }
  });

  it('stand where they are and in their own colours by Akerselva and along Røabanen', () => {
    const cutting = new Cutting(net); digging((x, z) => cutting.floor(x, z));
    const tracks = new Tracks(net), keys = new Set<string>(), bad: string[] = [];
    for (const b of BENDS) keys.add(`${Math.floor(b.x / size)}_${Math.floor(b.z / size)}`);
    for (const k of ['-6_-5', '-6_-6', '-7_-5', '-7_-6', '-7_-7', '-8_-7', '-9_-7', '-10_-7']) keys.add(k);
    let n = 0;
    for (const key of keys) {
      const [i, j] = key.split('_').map(Number), x0 = i * size, z0 = j * size, every: number[] = [];
      for (let x = x0 + 1; x < x0 + size; x += 5) for (let z = z0 + 2; z < z0 + size; z += 5) every.push(x, z);
      const height = (x: number, z: number) => land(x, z, map(x, z));
      for (const f of trees([{ at: chunk(key)?.trees ?? [], spruce: 0, mapped: 1 }, { at: every, spruce: 0.5 }], x0, z0, size, height, tracks, () => false, chunk(key)?.garden)) {
        for (let k = 0; k < f.matrix.length; k += 16, n++) {
          const m = f.matrix.subarray(k, k + 16), c = f.color.subarray((k / 16) * 3, (k / 16) * 3 + 3), at = `${f.kind} at ${(m[12] + x0).toFixed(0)},${(m[14] + z0).toFixed(0)}`;
          if (!m.every(Number.isFinite)) bad.push(`${at}: matrix ${[...m].map((v) => v.toFixed(1)).join(' ')}`);
          else if (m[5] <= 0 || Math.hypot(m[0], m[2]) <= 0) bad.push(`${at}: scale ${m[0].toFixed(2)}, ${m[5].toFixed(2)}`);
          if (!c.every(Number.isFinite) || Math.max(...c) < DARK) bad.push(`${at}: colour ${[...c].join(' ')}`);
        }
        expect(f.sphere.every(Number.isFinite), `${key} ${f.kind} sphere`).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(1000);
    expect(bad.slice(0, 20)).toEqual([]);
  });
});
