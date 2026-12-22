/** What the ground's picture leaves to the models: no track bed on the bridges over the metro's cuttings, and no water of the map on Akerselva's banks. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { BENDS, beside } from '../src/world/areas/akerselva/plan';
import { RIVERSIDE, split } from '../src/world/ground';
import { Tracks } from '../src/world/tracks';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize;

describe('the ground', () => {
  it('has no track bed painted in the cuttings, where the bridges keep their land', () => {
    const tracks = new Tracks(net), inside: string[] = [];
    let cut = 0;
    for (const key of net.chunks) for (const r of tracks.touching.get(key) ?? []) {
      const e = net.edges[r.edge];
      if (!e.cut?.length) continue;
      cut++;
      for (const b of split(r, tracks, () => false)) for (let i = 0; i + 3 < b.p.length; i += 2) {
        // The middle of each piece of bed, as it is stroked from one sample to the next.
        const x = (b.p[i] + b.p[i + 2]) / 2, z = (b.p[i + 1] + b.p[i + 3]) / 2;
        if (tracks.cutting.within(x, z, -0.5) && tracks.cutting.bridged(x, z)) inside.push(`${b.kind} at ${x.toFixed(1)},${z.toFixed(1)}`);
      }
    }
    expect(cut).toBeGreaterThan(5);
    expect(inside.slice(0, 20)).toEqual([]);
  });

  it('leaves out the map\'s water along the modelled river, as wide as the map has it', () => {
    const keys = new Set<string>(), wide: string[] = [];
    for (const b of BENDS) keys.add(`${Math.floor(b.x / size)}_${Math.floor(b.z / size)}`);
    let near = 0;
    for (const k of keys) {
      if (!net.chunks.includes(k)) continue;
      for (const a of (read(`chunks/${k}`) as ChunkData).areas) if (a.t === 'w') for (let i = 0; i < a.p.length; i += 2) {
        const x = a.p[i], z = a.p[i + 1], b = beside(x, z);
        // Where the map cuts its outline at the edge of a chunk it runs along that edge, which is no bank.
        if (!b || Math.abs(b.side) > 40 || [x, z].some((v) => Math.abs(v - Math.round(v / size) * size) < 0.6)) continue;
        near++;
        if (b.out > RIVERSIDE - 1) wide.push(`${x.toFixed(0)},${z.toFixed(0)}: ${b.out.toFixed(1)} m past the edge`);
      }
    }
    expect(near).toBeGreaterThan(300);
    expect(wide).toEqual([]);
  });
});
