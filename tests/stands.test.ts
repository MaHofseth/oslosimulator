import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { CLEAR, LONG, stands, type Rack, type Stand } from '../src/ride/stands';
import { Index2d, inside } from '../src/world/index2d';
import { layout } from '../src/world/stops/layout';
import { platformPoints, Tracks } from '../src/world/tracks';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), size = net.chunkSize;
const data = new Map<string, ChunkData>(net.chunks.map((k) => [k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8')) as ChunkData]));
const index = new Map([...data].map(([k, d]) => [k, new Index2d(d)])), tracks = new Tracks(net, [], platformPoints(layout(net)));
const halls = [...net.depots.flatMap((d) => d.buildings.map((b) => b.p)), ...(net.landmarks ?? []).map((l) => l.p)].map((p) => ({ p, x0: Math.min(...p.filter((_, i) => !(i % 2))), x1: Math.max(...p.filter((_, i) => !(i % 2))), z0: Math.min(...p.filter((_, i) => i % 2)), z1: Math.max(...p.filter((_, i) => i % 2)) }));
const local = (x: number, z: number) => index.get(`${Math.floor(x / size)}_${Math.floor(z / size)}`);
const house = (x: number, z: number) => !!local(x, z)?.building(x, z) || halls.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1 && inside(x, z, h.p));
const town = { road: (x: number, z: number, m: number) => !!local(x, z)?.road(x, z, m), house, rails: (x: number, z: number) => tracks.distance(x, z), platform: (x: number, z: number) => tracks.platform(x, z) };
const stops = net.stops.map((site) => { const p = tracks.pose(site.edge, site.s); return { x: p.x, z: p.z, site }; });
const racks: Rack[] = [], bikes: Stand[] = [];
/** The trams' town: the chunks their track runs through and those next to them. The metro's lines out in the open have towns of their own. */
const trams = new Set(net.edges.filter((e) => !e.third).flatMap((e) => e.p.flatMap((x, i) => (i % 2 ? [] : [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => `${Math.floor(x / size) + a}_${Math.floor(e.p[i + 1] / size) + b}`))))));
beforeAll(() => { for (const [k, d] of data) { const [i, j] = k.split('_').map(Number), s = stands(d, stops, { x: i * size, z: j * size, size }, town); racks.push(...s.racks); bikes.push(...s.bikes); } });

describe('bicycles about town', () => {
  it('stand in many places, and most of them are not city bikes in a rack', () => {
    expect(racks.length).toBeGreaterThan(60); expect(bikes.filter((b) => !b.city).length).toBeGreaterThan(600); expect(bikes.filter((b) => trams.has(`${Math.floor(b.x / size)}_${Math.floor(b.z / size)}`)).length).toBeLessThan(8500); // 8000 until Kolsåsbanen came (WEST)
    expect(Math.max(...stops.map((s) => bikes.filter((b) => Math.hypot(b.x - s.x, b.z - s.z) < 170).length))).toBeLessThan(70); // of those drawn at a time
  });
  it('are clear of rails, platforms, streets and houses', () => {
    for (const b of bikes) for (const f of [-LONG / 2 + 0.05, 0, LONG / 2 - 0.05]) {
      const x = b.x - Math.sin(b.yaw) * f, z = b.z - Math.cos(b.yaw) * f;
      expect(tracks.distance(x, z)).toBeGreaterThan(CLEAR - 0.4); expect(tracks.platform(x, z)).toBeGreaterThan(1.5); expect(town.road(x, z, 0.2)).toBe(false); expect(house(x, z)).toBe(false);
    }
    for (const r of racks) for (const t of [-2, 0, 2]) { expect(town.road(r.x + r.dx * t, r.z + r.dz * t, 0.3)).toBe(false); expect(house(r.x + r.dx * t, r.z + r.dz * t)).toBe(false); }
  });
  it('are never inside each other', () => {
    const by = new Map<string, Stand[]>();
    for (const b of bikes) for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const o of by.get(`${Math.floor(b.x / 4) + a}_${Math.floor(b.z / 4) + c}`) ?? []) expect(Math.hypot(o.x - b.x, o.z - b.z)).toBeGreaterThan(0.5);
    for (const b of bikes) { const k = `${Math.floor(b.x / 4)}_${Math.floor(b.z / 4)}`; by.set(k, [...(by.get(k) ?? []), b]); }
  });
  it('are within a minute’s walk of nearly any stop and any street with houses', () => {
    const away = (x: number, z: number) => bikes.reduce((d, b) => Math.min(d, Math.hypot(b.x - x, b.z - z)), Infinity);
    const at = stops.map((s) => away(s.x, s.z)); console.log('stops further than 120 m', [...new Set(stops.filter((_, i) => at[i] > 120).map((s) => `${s.site.name} ${Math.round(away(s.x, s.z))}`))].join(', '));
    expect(at.filter((d) => d < 120).length / at.length).toBeGreaterThan(0.95);
    let all = 0, good = 0;
    for (const d of data.values()) for (const r of d.roads) if (r.t === 'r' && r.p.length >= 4 && all < 4000) { const [x, z] = r.p; if (![0, 1, 2, 3].some((k) => house(x + [12, -12, 0, 0][k], z + [0, 0, 12, -12][k]))) continue; all++; if (away(x, z) < 120) good++; }
    expect(good / all).toBeGreaterThan(0.95);
  });
});
