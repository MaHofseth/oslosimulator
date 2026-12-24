import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { Walls } from '../src/car/walls';
import { BESIDE, HIGH, POST, posts, ROOM, RUNS, stopping } from '../src/world/areas/intown/midfence';
import { layout } from '../src/world/stops/layout';
import { POPLARS } from '../src/world/street/lawns';

const map = new URL('../public/map/', import.meta.url), net = JSON.parse(readFileSync(new URL('network.json', map), 'utf8')) as NetworkData, size = net.chunkSize, runs = posts(net);
const off = (x: number, z: number, p: readonly number[]): number => {
  let best = Infinity;
  for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z)); }
  return best;
};
/** Every post, and the places between them. */
const places = runs.flatMap((r) => Array.from({ length: r.length / 2 - 1 }, (_, i) => [0, 0.5, 1].map((t) => [r[i * 2] + (r[i * 2 + 2] - r[i * 2]) * t, r[i * 2 + 1] + (r[i * 2 + 3] - r[i * 2 + 1]) * t] as const)).flat());
const open = net.edges.filter((e) => !e.tunnel);

describe('the fence between the tracks in Kirkeveien', () => {
  it('stands in five whole runs from Frogner plass to Frogner stadion, as long as they are on the map', () => {
    expect(runs).toHaveLength(RUNS.length);
    for (const [i, r] of runs.entries()) {
      const [ax, az, bx, bz] = RUNS[i], long = Math.hypot(bx - ax, bz - az); let l = 0;
      for (let k = 2; k < r.length; k += 2) { const d = Math.hypot(r[k] - r[k - 2], r[k + 1] - r[k - 1]); expect(d).toBeLessThan(POST * 1.3); l += d; }
      expect(Math.abs(l - long), `run ${i}`).toBeLessThan(1.5);
    }
    expect(HIGH).toBeGreaterThan(0.9); expect(HIGH).toBeLessThan(1.3);
  });
  it('leaves room for the trams on both tracks', () => { for (const [x, z] of places) expect(Math.min(...open.map((e) => off(x, z, e.p))) - 1.325, `${x.toFixed(0)}, ${z.toFixed(0)}`).toBeGreaterThan(ROOM - 0.05); });
  it('stands beside the trees, not in their stems', () => {
    const trees = Array.from({ length: POPLARS.length / 3 }, (_, i) => [POPLARS[i * 3], POPLARS[i * 3 + 1]] as const); let beside = 0;
    for (const r of runs) for (const [x, z] of trees) { const d = off(x, z, r); expect(d, `tree at ${x}, ${z}`).toBeGreaterThan(0.17); if (d < 1) beside++; }
    expect(beside, 'the row in Kirkeveien').toBe(11); expect(BESIDE).toBeLessThan(0.5);
  });
  it('is open where people cross, and beside the platforms', () => {
    const cells = new Set(places.map(([x, z]) => `${Math.floor(x / size)}_${Math.floor(z / size)}`)), platforms = layout(net).filter((p) => ['Frogner plass', 'Vigelandsparken', 'Frogner stadion'].includes(p.site.name));
    expect(platforms.length).toBeGreaterThan(5);
    for (const key of cells) for (const { t, p } of (JSON.parse(readFileSync(new URL(`chunks/${key}.json`, map), 'utf8')) as ChunkData).roads) if (t === 'x') for (const [x, z] of places) expect(off(x, z, p), `crossing by ${x.toFixed(0)}, ${z.toFixed(0)}`).toBeGreaterThan(1);
    for (const s of net.stops) if (s.outline && ['Frogner plass', 'Vigelandsparken', 'Frogner stadion'].includes(s.name)) for (const [x, z] of places) expect(off(x, z, s.outline), s.name).toBeGreaterThan(3);
  });
  it('stops whoever drives or walks into it from either side, and lets them through at the openings', () => {
    const walls = new Walls(), still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (const r of runs) { const m = [...still]; m[12] = r[0]; m[14] = r[1]; walls.addShape(r, stopping(r, Array.from({ length: r.length / 2 }, () => 30), r[0], r[1]), undefined, m); }
    for (const r of runs) for (let i = 2; i < r.length; i += 2) {
      const x = (r[i] + r[i - 2]) / 2, z = (r[i + 1] + r[i - 1]) / 2, l = Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]), nx = -(r[i + 1] - r[i - 1]) / l, nz = (r[i] - r[i - 2]) / l;
      for (const s of [-1, 1]) expect(walls.clear(x + nx * s, z + nz * s, x - nx * s, z - nz * s, 30.5), `${x.toFixed(0)}, ${z.toFixed(0)}`).toBeLessThan(1);
    }
    for (let i = 1; i < runs.length; i++) { const a = runs[i - 1], b = runs[i], x = (a.at(-2)! + b[0]) / 2, z = (a.at(-1)! + b[1]) / 2; expect(walls.touch(x, z, 1, 30, 31), `opening ${i}`).toBeUndefined(); }
  });
});
