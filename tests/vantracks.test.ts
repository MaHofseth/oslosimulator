/** The van gets along every track in the open: under each bridge over it, and over each path under it. */
import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import type { NetworkData } from '../src/map';
import { digging, land } from '../src/world/land';
import { Cutting } from '../src/world/metro/cutting';
import { pave } from '../src/world/street/bed';
import { Terrain } from '../src/world/terrain';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
let ground: CityGround;
beforeAll(async () => {
  const real = globalThis.fetch; globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
  const terrain = new Terrain(net, ''); for (const k of net.chunks) await terrain.load(k); globalThis.fetch = real;
  pave(net, (k) => terrain.cells.get(k)?.data?.roads);
  const cutting = new Cutting(net); digging((x, z) => cutting.floor(x, z), (x, z) => cutting.under(x, z));
  ground = new CityGround(net, [], (x, z) => { const h = terrain.drawn(x, z); return h === undefined ? undefined : land(x, z, h); });
}, 120000);

it('has a way on at every metre of every track in the open, both ways', () => {
  const shut: string[] = []; let far = 0;
  net.edges.forEach((e, k) => {
    if (e.tunnel) return;
    for (const way of [1, -1]) {
      const n = e.y.length, order = Array.from({ length: n }, (_, i) => (way > 0 ? i : n - 1 - i)); let y = e.y[order[0]];
      for (let q = 1; q < n; q++) {
        const [j, i] = [order[q - 1], order[q]], ax = e.p[j * 2], az = e.p[j * 2 + 1], dx = e.p[i * 2] - ax, dz = e.p[i * 2 + 1] - az, m = Math.max(1, Math.ceil(Math.hypot(dx, dz)));
        for (let t = 1; t <= m; t++) {
          const x = ax + (dx * t) / m, z = az + (dz * t) / m, rail = e.y[j] + ((e.y[i] - e.y[j]) * t) / m, h = ground.height(x, z, y); far++;
          if (h === undefined) shut.push(`${e.third ? 'metro' : 'tram'} edge ${k} at ${x.toFixed(0)},${z.toFixed(0)}`);
          y = h === undefined || Math.abs(h - rail) > 1.5 ? rail : h; // up on the track again after a slip down beside it
        }
      }
    }
  });
  expect(far).toBeGreaterThan(400000); expect(shut).toEqual([]);
}, 120000);

it('goes under the wide bridge by the station at Hovseter, on the floor of the cutting', () => {
  const stops = net.stops.filter((s) => s.name === 'Hovseter'), cutting = new Cutting(net); let under = 0;
  expect(stops.length).toBeGreaterThan(0);
  const near = stops.map((q) => { const e = net.edges[q.edge]; let i = 1, left = q.s; for (; i < e.y.length - 1; i++) { const l = Math.hypot(e.p[i * 2] - e.p[i * 2 - 2], e.p[i * 2 + 1] - e.p[i * 2 - 1]); if (left < l) break; left -= l; } return { x: e.p[i * 2], z: e.p[i * 2 + 1] }; });
  for (const e of net.edges) if (e.third && !e.tunnel) e.y.forEach((y, i) => {
    const x = e.p[i * 2], z = e.p[i * 2 + 1]; if (!near.some((n) => Math.hypot(n.x - x, n.z - z) < 250)) return;
    const u = cutting.under(x, z), h = ground.height(x, z, y); if (u) { under++; expect(h, `${x},${z}`).toBeDefined(); expect(Math.abs(h! - y)).toBeLessThan(0.7); expect(u.high - u.y).toBeGreaterThan(3.5); }
  });
  expect(under).toBeGreaterThan(0);
});
