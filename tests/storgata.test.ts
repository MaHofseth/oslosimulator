import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import type { Layer } from '../src/world/landmarks/builder';
import { nearest } from '../src/world/areas/karljohansgate/line';
import { BUILDINGS, draft } from '../src/world/areas/storgata';
import { SIGN, SKIN, part, type Skin } from '../src/world/areas/storgata/textures';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const size = net.chunkSize, chunks = new Map<string, { terrain: { n: number; h: number[] } }>();
const ground = (x: number, z: number): number => {
  const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; if (!chunks.has(k)) chunks.set(k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8')));
  const { n, h } = chunks.get(k)!.terrain, u = (x / size - Math.floor(x / size)) * n, v = (z / size - Math.floor(z / size)) * n; return h[Math.round(v) * (n + 1) + Math.round(u)] / 100;
};
const rails = net.edges.filter((e) => !e.tunnel).map((e) => e.y.map((_, i): [number, number] => [e.p[i * 2], e.p[i * 2 + 1]])).filter((t) => t.some(([x, z]) => x > 1100 && x < 1560 && z > 360 && z < 780));
const places = new Map(net.landmarks!.map((l) => [l.id, l])), LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
/** Metres from a place to an outline, 0 inside it. */
const off = (x: number, z: number, p: number[]): number => {
  let least = 1e9, hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [p[j], p[j + 1], p[i], p[i + 1]], l = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l));
    least = Math.min(least, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)); if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
  }
  return hit ? 0 : least;
};
const built = BUILDINGS.map(({ build, parts }) => {
  const { b, steps } = draft(net, ground, build); while (!steps.next().done);
  const spots: [number, number, number][] = []; let triangles = 0;
  for (const layer of LAYERS) if (b.has(layer)) {
    const g = b.geometry(layer), p = g.attributes.position, idx = g.index!; triangles += idx.count / 3;
    for (let i = 0; i < idx.count; i += 3) { const t = [0, 1, 2].map((k) => idx.getX(i + k)); for (let k = 0; k < 3; k++) for (const m of [0, 0.25, 0.5, 0.75]) { const [a, c] = [t[k], t[(k + 1) % 3]], at = (n: 'getX' | 'getY' | 'getZ'): number => p[n](a) * (1 - m) + p[n](c) * m; spots.push([at('getX'), at('getY'), at('getZ')]); } }
  }
  return { name: build.name, parts, spots, triangles, outlines: parts.map(([id]) => places.get(`sg-${id}`)!.p) };
});

describe('Gunerius, Oslo City, Folketeaterbygningen and The Hub', () => {
  it('knows the outline of every part, and nothing else is taken out of town for them', () => {
    const ids = BUILDINGS.flatMap((h) => h.parts.map(([id]) => `sg-${id}`)); expect(ids.filter((id) => !places.has(id))).toEqual([]);
    expect(net.landmarks!.filter((l) => l.id.startsWith('sg-')).map((l) => l.id).sort()).toEqual([...ids].sort());
  });

  it('gives them their heights', () => {
    const high = Object.fromEntries(built.map((h) => [h.name, Math.max(...h.spots.map((p) => p[1]))]));
    expect(high.gunerius).toBeGreaterThan(40); expect(high.gunerius).toBeLessThan(52); // with the flagpoles
    expect(high.osloCity).toBeGreaterThan(48); expect(high.osloCity).toBeLessThan(54);
    expect(high.folketeater).toBeGreaterThan(53); expect(high.folketeater).toBeLessThan(60); // Youngstorget lies 8 m up
    expect(high.hub).toBeGreaterThan(54); expect(high.hub).toBeLessThan(62);
    expect(built.every((h) => h.spots.every((p) => p.every(Number.isFinite)))).toBe(true);
    expect(built.reduce((a, h) => a + h.triangles, 0)).toBeLessThan(90_000);
  });

  it('stands on the ground all the way round', () => {
    const floating: string[] = [];
    for (const { name, spots, outlines } of built) for (const p of outlines) for (let i = 0; i < p.length; i += 2) {
      const [x, z] = [(p[i] + p[(i + 2) % p.length]) / 2, (p[i + 1] + p[(i + 3) % p.length]) / 2]; if (Math.hypot(p[i] - x, p[i + 1] - z) < 2) continue;
      const low = Math.min(...spots.filter((q) => Math.hypot(q[0] - x, q[2] - z) < 7).map((q) => q[1])); if (low > ground(x, z) - 0.1) floating.push(`${name} at ${x.toFixed(0)}, ${z.toFixed(0)}: ${(low - ground(x, z)).toFixed(1)}`);
    }
    expect(floating).toEqual([]);
  });

  it('keeps clear of trams and their wires, and of the streets', () => {
    const clash = new Map<string, string>(), seen = new Set<string>();
    for (const { name, spots, outlines } of built) for (const [x, h, z] of spots) {
      const spot = `${(x * 2).toFixed(0)} ${(h * 2).toFixed(0)} ${(z * 2).toFixed(0)}`; if (seen.has(spot)) continue; seen.add(spot);
      const d = Math.min(...rails.map((t) => Math.abs(nearest(t, x, z).d))), over = h - ground(x, z), near = `${name} ${(x / 5).toFixed(0)} ${(z / 5).toFixed(0)}`;
      if (d < (over < 7 ? 3.2 : 2)) clash.set(`r ${near}`, `${name} ${d.toFixed(1)} m from the rails at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      // Oslo City's small recesses are filled in, and its steel screen stands in its own forecourt.
      const own = Math.hypot(x - 1322, z - 670) < 12 ? 3.2 : name === 'osloCity' ? 1.8 : 0, out = Math.min(...outlines.map((p) => off(x, z, p))); if (out > (over < 3.6 ? 1.2 : 3.8) + own) clash.set(`s ${near}`, `${name} ${out.toFixed(1)} m into the street at ${x.toFixed(0)}, ${z.toFixed(0)}, ${over.toFixed(1)} m up`);
    }
    expect([...clash.values()]).toEqual([]);
  });

  it('takes whole bays from its pictures', () => {
    for (const s of Object.keys(SKIN) as Skin[]) { const c = part(s, 0, SKIN[s][2], 0, SKIN[s][3]); expect(c[2] - c[0]).toBeCloseTo(0.247, 2); expect(c[3] - c[1]).toBeCloseTo(0.247, 2); expect(Math.min(...c)).toBeGreaterThanOrEqual(0); }
    for (const { cell, wide } of Object.values(SIGN)) expect((cell[2] - cell[0]) / (cell[3] - cell[1])).toBeCloseTo(wide, 3);
  });
});
