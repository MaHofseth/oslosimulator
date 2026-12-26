/** Small things put right in what was built: no tree on drawn steps, no street railing on the metro's platforms, and no hole round the squares of finer ground. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { fenced } from '../src/world/stops/build';
import { layout } from '../src/world/stops/layout';
import { FLIGHTS, across } from '../src/world/steps';
import { patch } from '../src/world/ground';
import { FINE } from '../src/world/land';
import { Terrain } from '../src/world/terrain';
import { trees } from '../src/world/trees';
import { Tracks } from '../src/world/tracks';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));

describe('what was built', () => {
  it('has no tree standing on a flight of steps, as on the big one up from Jernbanetorget', () => {
    const tracks = new Tracks(net), at: number[] = [];
    // Trees every 2 m over the square round the steps, and the 27 steps themselves.
    for (let x = 1236; x < 1290; x += 2) for (let z = 776; z < 822; z += 2) at.push(x + 0.3, z + 0.7);
    const on = (x: number, z: number) => FLIGHTS.some((f) => across(f, x, z) !== undefined);
    expect(at.filter((_, i) => i % 2 === 0 && on(at[i], at[i + 1])).length).toBeGreaterThan(50);
    const grown = trees([{ at, spruce: 0 }], 1000, 500, 500, () => 3, tracks, () => false).flatMap((f) => Array.from({ length: f.matrix.length / 16 }, (_, i) => [f.matrix[i * 16 + 12], f.matrix[i * 16 + 14]]));
    expect(grown.length).toBeGreaterThan(50);
    expect(grown.filter(([x, z]) => on(x, z))).toEqual([]);
  });

  it('leaves no hole in the ground round a square of finer ground, as there was south and east of the mouth of Akerselva', async () => {
    globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
    const terrain = new Terrain(net, ''), size = net.chunkSize, holes: string[] = [];
    // Those at Bjørvika and by Øraker, whose far edges do not lie on the map's 10 m grid.
    for (const key of ['3_2', '-13_-2']) {
      await terrain.load(key);
      const cell = terrain.cells.get(key)!, [i, j] = key.split('_').map(Number), x0 = i * size, z0 = j * size, part = patch(terrain, cell, x0, z0, size), p = part.pos, idx = part.idx!;
      const under = (x: number, z: number): boolean => {
        for (let t = 0; t < idx.length; t += 3) {
          const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]].map((k) => [p[k * 3] + x0, p[k * 3 + 2] + z0]);
          const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]), u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (z - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (z - c[1])) / d;
          if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return true;
        }
        return false;
      };
      for (const box of FINE) {
        if (box[2] < x0 || box[0] > x0 + size || box[3] < z0 || box[1] > z0 + size) continue;
        const ring: [number, number][] = [];
        for (let x = box[0] - 4; x <= box[2] + 4; x += 2) ring.push([x, box[1] - 2], [x, box[3] + 2]);
        for (let z = box[1]; z <= box[3]; z += 2) ring.push([box[0] - 2, z], [box[2] + 2, z]);
        for (const [x, z] of ring) if (x > x0 + 0.5 && z > z0 + 0.5 && x < x0 + size - 0.5 && z < z0 + size - 0.5 && !under(x, z)) holes.push(`${key}: ${x.toFixed(0)},${z.toFixed(0)} beside ${box.join(' ')}`);
      }
    }
    expect(holes).toEqual([]);
  }, 120_000);

  it('puts the railing of a tram stop along its street on no platform of the metro with the same name', () => {
    const platforms = layout(net), named = (n: string) => platforms.filter((p) => p.site.name === n);
    for (const n of ['Jernbanetorget', 'Nationaltheatret', 'Storo', 'Carl Berners plass']) {
      expect(named(n).filter((p) => p.metro).map((p) => fenced(p)), n).toEqual(named(n).filter((p) => p.metro).map(() => undefined));
      expect(named(n).some((p) => p.metro) && named(n).filter((p) => !p.metro).some((p) => fenced(p)), n).toBe(true);
    }
    expect(platforms.filter((p) => p.metro && fenced(p)).map((p) => p.site.name)).toEqual([]);
  });
  it('leaves no gap between the blade of a set of points and the rail it leads to', () => {
    const tracks = new Tracks(net) as unknown as { bladed: Map<number, unknown>; step: number[]; rail(out: unknown, r: { edge: number; from: number; to: number }): void; ribbon(out: unknown, poses: { x: number; z: number }[]): void; pose(edge: number, s: number, dir: 1 | -1): { x: number; z: number } };
    const gaps: string[] = []; let ends = 0, drawn: { x: number; z: number }[][] = [];
    tracks.ribbon = (_, poses) => { drawn.push(poses); };
    for (const [edge, cut] of tracks.bladed as Map<number, { a: boolean[]; b: boolean[] }>) {
      const e = net.edges[edge], n = e.y.length - 1; drawn = []; tracks.rail(undefined, { edge, from: 0, to: n });
      for (const [k, dir] of [['a', 1], ['b', -1]] as const) if (cut[k].some(Boolean)) {
        ends++;
        const start = tracks.pose(edge, dir === 1 ? 0 : e.length, dir), first = Math.max(...drawn.map((d) => { const p = dir === 1 ? d[0] : d[d.length - 1]; return Math.hypot(p.x - start.x, p.z - start.z); }));
        if (drawn.length === 2 && first > 7.01) gaps.push(`edge ${edge} ${k}: ${first.toFixed(2)}`);
      }
    }
    expect(gaps).toEqual([]); expect(ends).toBeGreaterThan(300);
  });
});
