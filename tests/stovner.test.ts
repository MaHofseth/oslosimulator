import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { barriers, floor, laid } from '../src/world/areas/undergrounds/plans';
import { rooms } from '../src/world/areas/undergrounds/parts';
import { sides } from '../src/world/areas/undergrounds/shells';
import { FRONT, PLAN, SHELL, SQUARE } from '../src/world/areas/undergrounds/stovner/plan';
import { STATION } from '../src/world/areas/undergrounds/stovner/look';
import { LEVEL_PLACES } from '../src/world/metro/bridges/levels';

const DIR = process.env.MAP_DIR || 'public/map', net = JSON.parse(readFileSync(`${DIR}/network.json`, 'utf8')) as NetworkData;
const halls = sides(net, 'Stovner'), site = LEVEL_PLACES.find((p) => p.level.name === 'Stovner')!.site;
const roads = ['20_-10', '21_-10'].flatMap((k) => (JSON.parse(readFileSync(`${DIR}/chunks/${k}.json`, 'utf8')) as { roads: { t: string; p: number[] }[] }).roads).filter((r) => r.t !== 'f');

describe('Stovner', () => {
  it('has the land over its hall, with room for the lid, all the way along the platforms', () => {
    expect(halls.length).toBe(2);
    for (const h of halls) h.track.forEach((q, k) => { if (h.on[k]) expect(site.surface(q.x, q.z, 178) - q.y - SHELL.ceiling, `${q.x.toFixed(0)},${q.z.toFixed(0)}`).toBeGreaterThan(0.6); });
  });
  it('has Fossumveien and the roundabout on the lid, none of it down in the hall', () => {
    let over = 0;
    for (const r of roads) for (let i = 0; i < r.p.length; i += 2) for (const h of halls) h.track.forEach((q, k) => {
      if (!h.on[k] || Math.hypot(q.x - r.p[i], q.z - r.p[i + 1]) > 5) return;
      over++; expect(site.surface(r.p[i], r.p[i + 1], 178) - q.y, `road at ${r.p[i]},${r.p[i + 1]}`).toBeGreaterThan(SHELL.ceiling + 0.6);
    });
    expect(over).toBeGreaterThan(3);
  });
  it('lets people walk from both platforms up the stairs and out on the square', () => {
    const all = laid(net), { walls } = barriers(all), f = { x: FRONT.b[0] - FRONT.a[0], z: FRONT.b[1] - FRONT.a[1] }, l = Math.hypot(f.x, f.z), door = [FRONT.a[0] + (f.x / l) * FRONT.door, FRONT.a[1] + (f.z / l) * FRONT.door];
    for (const id of ['from track 1', 'from track 2']) {
      const up = PLAN.strips.find((s) => s.id === id)!.path, way: number[][] = [...up.map((p) => [p[0], p[1]]), id === 'from track 1' ? [10955.6, -4877] : [10953.2, -4882.6], [10951, -4879.4], [door[0] + 1, door[1] + 0.3]];
      let y = up[0][2], [x, z] = way[0];
      for (const [tx, tz] of way.slice(1)) {
        const d = Math.hypot(tx - x, tz - z), n = Math.ceil(d / 0.2), [sx, sz] = [x, z];
        for (let i = 1; i <= n; i++) {
          const nx = sx + ((tx - sx) * i) / n, nz = sz + ((tz - sz) * i) / n, h = floor(all, nx, nz, y);
          expect(h, `${id}: floor at ${nx.toFixed(1)},${nz.toFixed(1)} by ${y.toFixed(1)}`).toBeDefined();
          for (const w of walls) if (y + 0.5 > w[4] && y + 0.5 < w[5]) expect(crosses(x, z, nx, nz, w), `${id}: wall at ${nx.toFixed(1)},${nz.toFixed(1)}`).toBe(false);
          y = h!; x = nx; z = nz;
        }
      }
      expect(Math.abs(y - SQUARE)).toBeLessThan(0.05);
    }
  });
  it('leaves the trains their room, and draws light enough', () => {
    const r = rooms(10900, -4860); STATION.draw(net, r); const bad = new Set<string>(); let n = 0;
    for (const k of ['wall', 'steel', 'stone', 'metal', 'lamp', 'lit'] as const) {
      const part = r[k].part(); if (!part?.idx) continue; n += part.idx.length / 3; const { pos, idx } = part;
      for (let i = 0; i < idx.length; i += 3) for (const [u, v] of [[0.34, 0.33], [1, 0], [0, 1], [0, 0], [0.5, 0.5], [0.5, 0], [0, 0.5]]) {
        const c = [0, 1, 2].map((a) => { const [p, q, s] = [0, 1, 2].map((m) => pos[idx[i + m] * 3 + a]); return p + (q - p) * u + (s - p) * v; }), x = c[0] + 10900, y = c[1], z = c[2] - 4860;
        for (const h of halls) for (let m = 1; m < h.track.length; m++) { const a = h.track[m - 1], [dx, dz] = h.dirs[m - 1], s = (x - a.x) * dx + (z - a.z) * dz; if (s < 0 || s > 2.6 || Math.abs((z - a.z) * dx - (x - a.x) * dz) > 1.68) continue; if (y > a.y + 0.15 && y < a.y + 4.0) bad.add(`${k} at ${x.toFixed(1)},${(y - a.y).toFixed(1)},${z.toFixed(1)}`); }
      }
    }
    expect([...bad]).toEqual([]);
    expect(n).toBeLessThan(16000);
  });
});
function crosses(ax: number, az: number, bx: number, bz: number, [cx, cz, dx, dz]: readonly number[]): boolean {
  const o = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number): number => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  return o(ax, az, bx, bz, cx, cz) * o(ax, az, bx, bz, dx, dz) < 0 && o(cx, cz, dx, dz, ax, az) * o(cx, cz, dx, dz, bx, bz) < 0;
}
