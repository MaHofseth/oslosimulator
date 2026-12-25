import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { DECKS, grounded, out } from '../src/world/decks';
import { land, placeAt } from '../src/world/land';
import { plainOf } from '../src/world/plain';
import { pave } from '../src/world/street/bed';
import { driven } from '../src/world/street/roads';
import { TOWN } from '../src/world/structures/town/plan';
import { Terrain } from '../src/world/terrain';

// The bridges of the streets that nobody made by hand, which tools/bridges.mjs lays: on the ground at their ends, over it between them. The ground is the game's, with its streets in it.
describe.skipIf(!existsSync('public/map/network.json'))('bridges of the streets', async () => {
  const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), size = net.chunkSize, decks = DECKS.filter((d) => TOWN.includes(d.plan)), terrain = new Terrain(net, ''), real = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
  try { for (const k of net.chunks) await terrain.load(k); } finally { globalThis.fetch = real; }
  const chunk = (x: number, z: number): ChunkData | undefined => terrain.cells.get(`${Math.floor(x / size)}_${Math.floor(z / size)}`)?.data; pave(net, (k) => terrain.cells.get(k)?.data?.roads);
  const ground = (x: number, z: number): number => { const h = terrain.drawn(x, z); return h === undefined ? NaN : land(x, z, h); }; // some bridges end at the edge of the map

  it('come down to the ground where the street goes on', () => {
    let ends = 0; const wrong: string[] = [];
    for (const d of decks) for (const [k, free] of [[0, d.plan.span![0] > 0], [1, d.plan.span![1] < d.length - 1]] as const) if (free) {
      ends++; const q = d.at(k ? d.length : 0); expect(terrain.drawn(q.x, q.z), d.plan.name).toBeDefined(); const past = k ? 0.5 : -0.5;
      for (const side of [0, -q.l, q.r]) {
        const [x, , z] = out(q, side), off = Math.abs(q.y - ground(x + q.dx * past, z + q.dz * past)), bare = Math.abs(q.y - (placeAt(x, z)?.surface(x, z, terrain.drawn(x, z)!) ?? terrain.drawn(x, z)!));
        // Its sides may stand on the bare land instead: there is a wall of its own where a street beside it lies lower.
        if ((side ? Math.min(off, bare) : off) > (side ? 0.62 : 0.1)) wrong.push(`${d.plan.name}, end ${k}, ${side} m: ${off.toFixed(2)}`);
      }
    }
    expect(ends).toBeGreaterThan(20); expect(wrong).toEqual([]);
  });
  it('have no ground coming up through them, and climb no steeper than a street may', () => {
    const wrong: string[] = [];
    for (const d of decks) for (let s = 1.5; s < d.length - 1.5; s++) {
      const q = d.at(s), p = d.at(s - 1); if (Math.abs(q.y - p.y) > 0.24) wrong.push(`${d.plan.name}: climbs at ${s}`);
      for (const f of [-0.95, -0.5, 0, 0.5, 0.95]) { const [x, , z] = out(q, f < 0 ? -f * -q.l : f * q.r); if (ground(x, z) > q.y + (Math.min(s, d.length - s) < 4 ? 0.15 : 0.04)) wrong.push(`${d.plan.name}: ${(ground(x, z) - q.y).toFixed(2)} m of ground on it at ${s}`); }
    }
    expect(wrong).toEqual([]);
  });
  it('leave room for the streets under them', () => {
    let under = 0; const wrong: string[] = [];
    for (const d of decks) {
      const [x0, z0, x1, z1] = d.box, seen = new Set<string>();
      for (const [cx, cz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
        const i = Math.floor(cx / size), j = Math.floor(cz / size), k = `${i}_${j}`, c = chunk(cx, cz); if (seen.has(k) || !c) continue; seen.add(k);
        for (const r of [...plainOf(c, i * size, j * size).roads, ...c.roads.filter(driven)]) if (r.t === 'r') for (const p of grounded(r.p)) for (let n = 2; n < p.length; n += 2) {
          const l = Math.hypot(p[n] - p[n - 2], p[n + 1] - p[n - 1]), ux = (p[n] - p[n - 2]) / l, uz = (p[n + 1] - p[n - 1]) / l;
          for (let s = 0; s < l; s += 2) { const x = p[n - 2] + ux * s, z = p[n - 1] + uz * s, f = d.find(x, z); if (!f || f.s < d.plan.span![0] + 2 || f.s > d.plan.span![1] - 2 || Math.abs(f.dx * ux + f.dz * uz) > 0.7) continue; under++; const room = f.y - d.thick - ground(x, z);
            // One that comes onto its last metres at its own height joins it there.
            if ((f.s < d.plan.span![0] + 6 || f.s > d.plan.span![1] - 6) && Math.abs(f.y - ground(x, z)) < 0.4) continue;
            if (room < 2) wrong.push(`${d.plan.name}: ${room.toFixed(1)} m at ${x.toFixed(0)}, ${z.toFixed(0)}`); }
        }
      }
    }
    expect(under).toBeGreaterThan(20); expect(wrong).toEqual([]);
  });
  it('leave trams and trains room to pass under them', () => {
    const low: string[] = [];
    for (const e of net.edges) if (!e.tunnel) for (let i = 0; i < e.y.length; i++) for (const d of decks) {
      const x = e.p[i * 2], z = e.p[i * 2 + 1]; if (x < d.box[0] || x > d.box[2] || z < d.box[1] || z > d.box[3]) continue;
      const f = d.find(x, z, 1); if (f && f.y - d.thick - e.y[i] < 4 && f.y > e.y[i] - 4) low.push(`${d.plan.name}: ${(f.y - d.thick - e.y[i]).toFixed(1)} m at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
    expect(low).toEqual([]);
  });
});
