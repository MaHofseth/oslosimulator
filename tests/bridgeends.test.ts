import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { NetworkData } from '../src/map';
import { streetHeight } from '../src/world/decks';
import { bottom, digging, land, placeAt } from '../src/world/land';
import { Cutting } from '../src/world/metro/cutting';
import { bedAt, pave } from '../src/world/street/bed';
import { driven } from '../src/world/street/roads';
import { Terrain } from '../src/world/terrain';

// Where roads run onto bridges and past cuttings: the ground there must be whole, without spikes or holes down to what lies below.
const map = (f: string): any => JSON.parse(readFileSync(new URL(`../public/map/${f}`, import.meta.url), 'utf8'));
const net: NetworkData = map('network.json'), size = net.chunkSize, terrain = new Terrain(net, '');
interface Spot { x: number; z: number; nx: number; nz: number; high: number | undefined }
/** Every car road with a height of its own, a spot for each metre, and the chunk it is in. */
const roads: { w: number; cx: number; cz: number; l: Spot[] }[] = [];
let cutting: Cutting;
const height = (x: number, z: number): number => land(x, z, terrain.drawn(x, z) ?? 0);
const dug = (x: number, z: number): boolean => bottom(x, z) !== undefined || cutting.floor(x, z) !== undefined;

beforeAll(async () => {
  vi.stubGlobal('fetch', async (u: string) => ({ ok: true, json: async () => map(u.slice(u.indexOf('chunks/'))) }));
  for (const k of net.chunks) await terrain.load(k);
  vi.unstubAllGlobals();
  cutting = new Cutting(net); digging((x, z) => cutting.floor(x, z));
  const of = (k: string): any[] | undefined => (terrain as any).cells.get(k)?.data?.roads;
  pave(net, of as Parameters<typeof pave>[1]);
  for (const k of net.chunks) for (const r of of(k) ?? []) {
    if (!r.h || (r.t && !driven(r))) continue;
    const [cx, cz] = k.split('_').map(Number), l: Spot[] = [];
    for (let i = 2; i < r.p.length; i += 2) {
      const dx = r.p[i] - r.p[i - 2], dz = r.p[i + 1] - r.p[i - 1], d = Math.hypot(dx, dz) || 1;
      for (let u = 0; u < d; u++) { const x = r.p[i - 2] + (dx * u) / d, z = r.p[i - 1] + (dz * u) / d; l.push({ x, z, nx: -dz / d, nz: dx / d, high: streetHeight(x, z, dx, dz) }); }
    }
    roads.push({ w: r.w, cx, cz, l });
  }
}, 120_000);

describe('roads at bridges and cuttings', () => {
  it('meet the ends of their bridges, and run on from them without a step', () => {
    const torn: string[] = []; let ends = 0;
    for (const { w, cx, cz, l } of roads) for (let i = 1; i < l.length; i++) {
      const on = l[i].high !== undefined; if (on === (l[i - 1].high !== undefined)) continue;
      const out = on ? -1 : 1, from = on ? i - 1 : i, deck = l[from - out], low = height(l[from].x, l[from].z) - deck.high!;
      const first = l[from]; if (dug(first.x, first.z)) continue;
      // A street under a viaduct that runs the same way is not on it.
      if (low < -4) { const n = l[Math.min(l.length - 1, Math.max(0, from + out * 10))]; if (height(n.x, n.z) - deck.high! < -4 && !placeAt(deck.x, deck.z)?.floor(deck.x, deck.z)) continue; }
      ends++;
      if (Math.abs(low) > 0.4) torn.push(`${deck.x.toFixed(0)}, ${deck.z.toFixed(0)}: ${low.toFixed(2)} m from the deck to the ground`);
      for (const side of [0, -0.45, 0.45]) {
        let last: number | undefined;
        for (let k = from, n = 0; k >= 0 && k < l.length && n < 25 && l[k].high === undefined; k += out, n++) {
          const x = l[k].x + l[k].nx * w * side, z = l[k].z + l[k].nz * w * side;
          if (Math.floor(x / size) !== cx || Math.floor(z / size) !== cz || dug(x, z)) { last = undefined; continue; }
          const h = height(x, z); if (last !== undefined && Math.abs(h - last) > 0.8) torn.push(`${x.toFixed(0)}, ${z.toFixed(0)}: a step of ${(h - last).toFixed(2)} m`); // the steepest that is no fault is 0.75, beside a road up Holmenkollen
          last = h;
        }
      }
    }
    expect(ends).toBeGreaterThan(80);
    expect(torn).toEqual([]);
  });

  it('do not pull down the land above a cutting that they run in', () => {
    const wrong: string[] = [], down = (q: Spot | undefined): boolean => !!q && !!placeAt(q.x, q.z)?.floor(q.x, q.z); let seen = 0;
    for (const { l } of roads) for (let k = 0; k < l.length; k += 2) {
      const p = l[k], floor = placeAt(p.x, p.z)?.floor(p.x, p.z); if (!floor || p.high !== undefined) continue;
      if (!down(l[k - 16]) || !down(l[k + 16])) continue; // near the open end of a cutting the road beyond it digs into the bank, as it should
      for (const side of [-1, 1]) for (let o = 2; o < 16; o += 0.5) {
        const x = p.x + p.nx * o * side, z = p.z + p.nz * o * side; if (dug(x, z)) continue;
        const top = placeAt(x, z)?.surface(x, z, terrain.drawn(x, z) ?? 0); if (top === undefined || top < floor.y + 2) break;
        seen++;
        // No road that lies about as low as that floor has any say here.
        const low = bedAt(x, z)?.near(x, z).filter((r) => r.own > 0.01 && r.d < o + 1 && Math.abs(r.y - floor.y) < 0.3) ?? [];
        if (low.length) wrong.push(`${x.toFixed(0)}, ${z.toFixed(0)}: ${floor.cut.plan.name}`);
        break;
      }
    }
    expect(seen).toBeGreaterThan(300);
    expect([...new Set(wrong)]).toEqual([]);
  });
});
