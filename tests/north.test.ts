/** North of Birkelunden: the houses made by hand stand where the map has them, nothing is in the way of the trams, and the land, trees and hedges are sound. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { buildings } from '../src/world/buildings';
import { PLACES, draft } from '../src/world/areas/north';
import { hill } from '../src/world/areas/north/hill';
import type { Layer } from '../src/world/landmarks/builder';
import { rounds } from '../src/world/areas/lokka/street';
import { layout, top } from '../src/world/stops/layout';
import { bilinear } from '../src/world/terrain';

const dir = new URL('../public/map/', import.meta.url), read = (name: string): unknown => JSON.parse(readFileSync(new URL(`${name}.json`, dir), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, chunks = new Map<string, ChunkData>(), maps = new Map<ChunkData, Float32Array>();
const chunk = (x: number, z: number): ChunkData => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; let c = chunks.get(k); if (!c) chunks.set(k, c = read(`chunks/${k}`) as ChunkData); return c; };
const y = (x: number, z: number): number => { const c = chunk(x, z); let h = maps.get(c); if (!h) maps.set(c, h = Float32Array.from(c.terrain.h, (v) => v / 100)); return bilinear(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
/** Every few metres of track north of Birkelunden. */
const track = net.edges.flatMap((e) => Array.from({ length: e.p.length / 2 }, (_, i) => [e.p[i * 2], e.p[i * 2 + 1]] as const)).filter(([x, z]) => x > 1700 && x < 3700 && z < -1250);
const rails = (x: number, z: number): number => track.reduce((d, [a, b]) => Math.min(d, Math.hypot(a - x, b - z)), Infinity);
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];

describe('the houses north of Birkelunden', () => {
  const built = PLACES.map((p) => ({ p, works: p.build.map((build) => { const { b, steps } = draft(net, y, build, p.walls); let most = 0; for (;;) { const t = performance.now(), { done } = steps.next(); most = Math.max(most, performance.now() - t); if (done) break; } return { b, most }; }) }));
  it('are where the map has them, whole and light enough', () => {
    for (const { p, works } of built) {
      let triangles = 0;
      for (const [id] of p.parts) expect(net.landmarks!.some((m) => m.id === `no-${id}`), `no-${id}`).toBe(true);
      for (const { b } of works) for (const layer of LAYERS) if (b.has(layer)) {
        const g = b.geometry(layer), q = g.attributes.position; triangles += g.index!.count / 3;
        for (let i = 0; i < q.count; i++) {
          const [x, h, z] = [q.getX(i), q.getY(i), q.getZ(i)], at = `${layer} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
          expect(Math.hypot(x - p.at[0], z - p.at[1]), at).toBeLessThan(p.at[2] + 40);
          if (!(h > y(x, z) - 14 && h < y(x, z) + 30)) expect(h - y(x, z), at).toBe('between -14 and 30');
        }
      }
      expect(triangles).toBeLessThan(20000);
    }
  });
  it('leave the trams their room', () => {
    for (const { works } of built) for (const { b } of works) for (const layer of LAYERS) if (b.has(layer)) { const q = b.geometry(layer).attributes.position, seen = new Set<string>(); for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), k = `${Math.round(x)}_${Math.round(z)}`; if (seen.has(k) || q.getY(i) > y(x, z) + 5.5) continue; seen.add(k); expect(rails(x, z), `${layer} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThan(2); } } // the old tram shed at Kjelsås is that near, in truth as well
  });
});

describe('the gardens from Disen to Kjelsås', () => {
  const upper = ['5_-7', '6_-7', '6_-8', '6_-9', '6_-10', '6_-11', '5_-9', '5_-10'].map((k) => read(`chunks/${k}`) as ChunkData);
  it('have trees and hedges clear of the rails', () => {
    const trees = upper.flatMap((c) => c.garden ?? []), hedges = upper.flatMap((c) => c.hedges ?? []);
    expect(trees.length / 3).toBeGreaterThan(700); expect(hedges.length).toBeGreaterThan(40);
    for (let i = 0; i < trees.length; i += 3) { expect(rails(trees[i], trees[i + 1]), `tree at ${trees[i]}, ${trees[i + 1]}`).toBeGreaterThan(2.4); expect(Math.abs(trees[i + 2])).toBeLessThan(35); }
    for (const { h } of hedges) { expect(h).toBeGreaterThan(0.6); expect(h).toBeLessThan(4.5); }
  });
  it('have houses as low as they are', () => { // two floors and a roof, where the map alone guessed four and five
    const near = upper.flatMap((c) => c.buildings).filter((b) => rails(b.p[0], b.p[1]) < 60), low = near.filter((b) => b.h < 9);
    expect(near.length).toBeGreaterThan(200); expect(low.length / near.length).toBeGreaterThan(0.85); expect(near.filter((b) => b.r).length / near.length).toBeGreaterThan(0.6);
  });
  it('lie on land that the rails follow', () => {
    for (const e of net.edges) for (let i = 0; i < e.y.length; i += 3) { const [x, z] = [e.p[i * 2], e.p[i * 2 + 1]]; if (x > 2950 && x < 3600 && z < -3050) { const d = y(x, z) - e.y[i]; expect(d, `ground at ${x}, ${z}`).toBeLessThan(0.15); expect(d, `ground at ${x}, ${z}`).toBeGreaterThan(-0.6); } }
  });
  it('have Grefsenkollen behind them', () => { expect(hill(4125, -4500)).toBeGreaterThan(330); expect(hill(3200, -5100)).toBeLessThan(180); expect(hill(3200, -5100)).toBeGreaterThan(140); });
});

it('lets people at Torshov walk on the platforms and not in them', () => {
  const stop = layout({ ...net, lines: [], stops: net.stops.filter((s) => s.name === 'Torshov') }); let on = 0;
  for (const r of rounds()) for (let i = 0; i < r.length; i++) for (let k = 0; k < 10; k++) {
    const [a, b] = [r[i], r[(i + 1) % r.length]], x = a[0] + ((b[0] - a[0]) * k) / 10, z = a[1] + ((b[1] - a[1]) * k) / 10, h = top(stop, x, z); if (h === undefined) continue;
    on++; expect(h - y(x, z), `platform at ${x}, ${z}`).toBeGreaterThan(-0.05); expect(h - y(x, z), `platform at ${x}, ${z}`).toBeLessThan(0.6);
  }
  expect(on).toBeGreaterThan(20);
});

/** How high the highest surface of a house is over a place, with the street at 0, as the game draws it. */
function roof(house: ChunkData['buildings'][number], x: number, z: number): number {
  let best = -Infinity;
  for (const { pos, idx } of buildings([house], 0, 0, 1e5, () => 0, () => false)) for (let i = 0; i < idx!.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => Array.from(pos.subarray(idx![i + k] * 3, idx![i + k] * 3 + 3))), w = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]); if (Math.abs(w) < 1e-4) continue;
    const s = ((x - a[0]) * (c[2] - a[2]) - (z - a[2]) * (c[0] - a[0])) / w, t = ((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])) / w;
    if (s > -0.001 && t > -0.001 && s + t < 1.001) best = Math.max(best, a[1] + s * (b[1] - a[1]) + t * (c[1] - a[1]));
  }
  return best;
}

it('puts chimneys only where there is a ridge to carry them', () => {
  let n = 0; const loose: string[] = [];
  for (const f of readdirSync(new URL('chunks/', dir))) for (const b of (read(`chunks/${f.slice(0, -5)}`) as ChunkData).buildings) for (const [kind, x, z, wide, high, , , from = 0] of b.t ?? []) {
    if (kind !== 3 || wide !== 0.7 || high !== 1.5 || z > -2900) continue; // those of tools/north.mjs, by their size
    n++; const up = roof({ ...b, t: undefined }, x, z); if (b.h + from > up || b.h + from + high < up + 0.4) loose.push(`${x}, ${z}: foot ${(b.h + from).toFixed(1)}, roof ${up.toFixed(1)}`);
  }
  expect(loose).toEqual([]); expect(n).toBeGreaterThan(40);
});

// The tiles load only near the player, so the whole map may grow with the metro and the city (the user raised it from 13 MB);
// network.json is fetched before the game starts, so it has a tighter limit of its own.
it('keeps the whole map under 48 MB', () => {
  const sum = (d: URL): number => readdirSync(d, { withFileTypes: true }).reduce((s, f) => s + (f.isDirectory() ? sum(new URL(`${f.name}/`, d)) : statSync(new URL(f.name, d)).size), 0); expect(sum(dir)).toBeLessThan(48e6);
});
// 2.5 MB until the T-bane's lines 1 to 5 came (3.26 MB with Holmenkollbanen, Lambertseterbanen and the east), with room for the west.
it('keeps network.json, loaded before the game starts, under 4 MB', () => {
  expect(statSync(new URL('network.json', dir)).size).toBeLessThan(4e6);
});
