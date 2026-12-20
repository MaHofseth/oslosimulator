/** The ring at Skøyen: E18 below it in its cutting, the streets on two bridges, the cycle path in its tunnel, and no jump from one level to the other. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import { Loose } from '../src/car/loose';
import { Car, IDLE } from '../src/car/physics';
import { Walker } from '../src/car/walker';
import type { ChunkData, NetworkData } from '../src/map';
import { build } from '../src/world/areas/skoyen';
import { CYCLES, E18, SITE } from '../src/world/areas/skoyen/land';
import { EAST_BRIDGE, SKOYEN, TUNNEL, WEST_BRIDGE } from '../src/world/areas/skoyen/plan';
import { DECKS, deckHeight, grounded, streetHeight } from '../src/world/decks';
import { Works } from '../src/world/decks/model';
import { bottom, land, roof, support, surface } from '../src/world/land';
import { Mesher } from '../src/world/mesh';
import { mouthsOf } from '../src/world/mouths';
import { driven } from '../src/world/street/roads';
import { bilinear } from '../src/world/terrain';
import { Drivers } from '../src/world/traffic/drivers';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, chunks = new Map<string, ChunkData>(), maps = new Map<ChunkData, Float32Array>(), BOX = SITE.box;
const chunk = (x: number, z: number): ChunkData => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; let c = chunks.get(k); if (!c) chunks.set(k, c = read(`chunks/${k}`) as ChunkData); return c; };
const map = (x: number, z: number): number => { const c = chunk(x, z); let h = maps.get(c); if (!h) maps.set(c, h = Float32Array.from(c.terrain.h, (v) => v / 100)); return bilinear(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
const height = (x: number, z: number): number => land(x, z, map(x, z)), inside = (x: number, z: number): boolean => x > BOX[0] + 5 && x < BOX[2] - 5 && z > BOX[1] + 5 && z < BOX[3] - 5;
const deck = (p: typeof WEST_BRIDGE) => DECKS.find((d) => d.plan === p)!, west = deck(WEST_BRIDGE), east = deck(EAST_BRIDGE);
type Line = readonly (readonly [number, number])[];
/** Lines of OpenStreetMap: both carriageways of E18, the ring over both bridges, and the way out into Bygdøy allé. */
const TO_WEST: Line = [[-2169.1, 27.2], [-2181.2, 26.8], [-2192.6, 27.5], [-2204.4, 29.8], [-2216.5, 32.9], [-2243.2, 40.5], [-2257.5, 44.1], [-2280.2, 48.1], [-2292.4, 49.6], [-2309.9, 51.7], [-2322.9, 52.4], [-2343.4, 52], [-2368.4, 50.5], [-2380.6, 49.2], [-2395, 46.7]];
const TO_EAST: Line = [[-2395, 55.6], [-2382.1, 57.5], [-2362.4, 59.5], [-2342.7, 60.2], [-2322.2, 60.2], [-2308.4, 59.8], [-2292.3, 58.2], [-2279.2, 56], [-2263.5, 53.4], [-2240.3, 48.3], [-2214.4, 40.6], [-2201.2, 37.5], [-2191.4, 35.9], [-2181.5, 35.4], [-2171.1, 36.4]];
const RING_WEST: Line = [[-2297.7, 30.5], [-2298.6, 33.4], [-2299, 36.3], [-2299.3, 41.5], [-2299, 57.7], [-2298.6, 63.1], [-2297.6, 67.7], [-2295.9, 72]];
const RING_EAST: Line = [[-2280.6, 73.9], [-2277.5, 71.2], [-2275.1, 67.1], [-2274.3, 63.3], [-2273.4, 57], [-2273.1, 51.8], [-2273.2, 46.7], [-2273.6, 41.4], [-2274.6, 35.9], [-2277.2, 28.9]];
const OUT: Line = [[-2275.1, 67.1], [-2274.3, 63.3], [-2273.4, 57], [-2273.1, 51.8], [-2267.5, 44.2], [-2264.5, 40.4], [-2258.7, 34.8], [-2244.5, 26.2], [-2220, 19.6]];
const PATH: Line = [[-2264.8, 59.2], [-2266.9, 59.5], [-2267.4, 59.2], [-2268.1, 58.5], [-2268.4, 57.2], [-2267.6, 54.1], [-2266.1, 49.9], [-2264.3, 46.1], [-2261.7, 43.1], [-2259.6, 40.8], [-2256.4, 38.6], [-2248.9, 35.4], [-2230, 30.3]];
const BIKES: Line = [[-2315.8, 77.9], [-2296.8, 83.6], [-2281.7, 89.7], [-2262, 98.4]];
const along = (p: Line) => { const d = [0]; p.forEach(([x, z], i) => { if (i) d.push(d[i - 1] + Math.hypot(x - p[i - 1][0], z - p[i - 1][1])); }); return { length: d.at(-1)!, at: (k: number) => { let i = 1; while (i < p.length - 1 && d[i] < k) i++; const t = (k - d[i - 1]) / (d[i] - d[i - 1]), l = d[i] - d[i - 1]; return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, z: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, dx: (p[i][0] - p[i - 1][0]) / l, dz: (p[i][1] - p[i - 1][1]) / l }; } }; };
const ROADS = [['E18 to the west', TO_WEST, true], ['E18 to the east', TO_EAST, true], ['the ring in the west', RING_WEST, false], ['the ring in the east', RING_EAST, false], ['out into Bygdøy allé', OUT, false]] as const;
const onDeck = (x: number, z: number): boolean => !!west.find(x, z) || !!east.find(x, z);

describe('the heights', () => {
  it('are those of the survey: E18 just below the sea, the bridges nearly 5 m over it', () => {
    expect(bottom(-2281, 52)).toBeCloseTo(-0.75, 1); expect(bottom(-2340, 56)!).toBeCloseTo(1.2, 1); expect(west.at(10).y).toBeCloseTo(5, 1); expect(east.at(15).y).toBeCloseTo(4.85, 1);
  });
  it('let E18 run without a step or a hump, with room for a lorry', () => {
    for (const p of [TO_WEST, TO_EAST]) for (const o of [-3, 0, 3]) {
      const l = along(p); let was: number | undefined;
      for (let k = 0; k <= l.length; k++) { const q = l.at(k), x = q.x - q.dz * o, z = q.z + q.dx * o, y = height(x, z); if (was !== undefined) expect(Math.abs(y - was), `step at ${x}, ${z}`).toBeLessThan(0.14); was = y; const c = roof(x, z, y + 1); if (c !== undefined) expect(c - y).toBeGreaterThan(4.4); if (onDeck(x, z)) expect(c).toBeDefined(); }
    }
  });
  it('bring the streets onto the bridges without a step', () => {
    for (const p of [RING_WEST, RING_EAST, OUT]) { const l = along(p); let was: number | undefined; for (let k = 0; k <= l.length; k += 0.5) { const q = l.at(k), h = height(q.x, q.z), y = streetHeight(q.x, q.z, q.dx, q.dz) ?? h; expect(y, `in the cutting at ${q.x}, ${q.z}`).toBeGreaterThan(3.9); if (was !== undefined) expect(Math.abs(y - was), `step at ${q.x}, ${q.z}`).toBeLessThan(0.12); was = y; } }
  });
  it('leave the land as high as the map at the edges of the place', () => { for (let x = BOX[0]; x <= BOX[2]; x += 7) for (const z of [BOX[1], BOX[3]]) expect(SITE.surface(x, z, map(x, z))).toBeCloseTo(map(x, z), 5); });
});

describe('the map', () => {
  it('has the pieces below the bridges for the traffic, and no portals there', () => {
    const low = chunk(-2270, 50).low ?? []; expect(low.length).toBe(2); for (const r of low) expect(r.w).toBe(7.2);
    expect(mouthsOf(net.mouths).filter((m) => Math.hypot(m.x + 2280, m.z - 52) < 60)).toEqual([]);
  });
  it('paints no street of the bridges on the floor below them', () => {
    for (const r of chunk(-2270, 50).roads.filter((r) => r.t !== 'x')) for (const p of grounded(r.p, r.t === 'f')) { const l = along(Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]] as const)); for (let k = 0; k < l.length; k++) { const q = l.at(k), f = E18.deck.find(q.x, q.z, -1.3); if (f && onDeck(q.x, q.z)) expect(Math.abs(q.dx), `${r.t} at ${q.x}, ${q.z}`).toBeGreaterThan(0.9); } }
  });
});

describe('whoever is on the move there', () => {
  const all = new CityGround(net, [], height); for (const d of DECKS) if (SKOYEN.includes(d.plan)) d.walls(all.walls, 'deck', height); for (const c of SITE.cuts) c.walls(all.walls, 'cut', (x, z, y) => surface(x, z, y));
  it('drives the van over both bridges and through under them without a bump', () => {
    for (const [name, p, under] of ROADS) {
      const l = along(p), car = new Car(all), a = l.at(0); let bump = 0, k = 4, met = 0; car.onBump = (b) => { bump = Math.max(bump, b); }; car.place(a.x, height(a.x, a.z), a.z, Math.atan2(-a.dx, -a.dz));
      for (let t = 0; t < 90 && k < l.length; t += 1 / 60) {
        while (k < l.length && Math.hypot(l.at(k).x - car.x, l.at(k).z - car.z) < 4) k += 0.5;
        const to = l.at(k), want = Math.atan2(-(to.x - car.x), -(to.z - car.z)), off = Math.atan2(Math.sin(want - car.yaw), Math.cos(want - car.yaw));
        car.step(1 / 60, { gas: car.speed < 6 ? 0.8 : 0, turn: Math.max(-1, Math.min(1, -off * 3)), handbrake: false, boost: false });
        if (onDeck(car.x, car.z)) { met++; if (under) expect(car.y, name).toBeLessThan(1); else expect(car.y, name).toBeGreaterThan(4.3); }
      }
      expect(k, `${name} does not arrive`).toBeGreaterThanOrEqual(l.length); expect(bump, `${name} bumps`).toBeLessThan(0.5); expect(met).toBeGreaterThan(50);
    }
  });
  it('lets somebody on foot cross the bridge and walk through the tunnel, and not fall into the cutting', () => {
    const go = (l: Line, y = height(...l[0])): { w: Walker; low: number } => { const w = new Walker(all); w.place(l[0][0], y, l[0][1], 0); let low = y; for (let t = 0, i = 1; t < 90 && i < l.length; t += 1 / 60) { if (Math.hypot(l[i][0] - w.x, l[i][1] - w.z) < 0.5) { i++; continue; } w.yaw = Math.atan2(-(l[i][0] - w.x), -(l[i][1] - w.z)); w.step(1 / 60, { ahead: 1, side: 0, run: false }); low = Math.min(low, w.y); } return { w, low }; };
    for (const [l, least] of [[PATH, 3.8], [[...PATH].reverse(), 3.8], [BIKES, 1.2], [[...BIKES].reverse(), 1.2]] as const) { const { w, low } = go(l), to = l.at(-1)!; expect(Math.hypot(w.x - to[0], w.z - to[1]), 'does not arrive').toBeLessThan(0.6); expect(low).toBeGreaterThan(least); }
    { const l = along(TUNNEL.map(([x, z]) => [x, z] as const)), w = go(BIKES.slice(0, 2)).w; expect(w.y).toBeLessThan(2.2); const q = l.at(9); expect(height(q.x, q.z)).toBeGreaterThan(4.5); expect(bottom(q.x, q.z)!).toBeLessThan(1.8); }
    for (const [from, to] of [[[-2320, 72], [-2320, 56]], [[-2240, 28], [-2240, 44]], [[-2299, 54], [-2288, 54]], [[-2272, 50], [-2255, 50]], [[-2272, 50], [-2295, 48]]] as const) expect(go([from, to], deckHeight(from[0], from[1], 5) ?? height(from[0], from[1])).w.y, `falls in from ${from}`).toBeGreaterThan(3);
  });
  it('lets a derailed tram over the bridges, and through under them', () => {
    for (const [name, p, under] of ROADS) {
      const l = along(p), at = (k: number) => { const a = l.at(Math.max(0, Math.min(l.length, k))); if (k >= 0 && k <= l.length) return a; const o = k < 0 ? k : k - l.length; return { ...a, x: a.x + a.dx * o, z: a.z + a.dz * o }; };
      let last = height(at(0).x, at(0).z), met = 0; const from = 16, loose = new Loose(all, (b) => { const a = at(from - b); last = all.height(a.x, a.z, last) ?? last; return { ...a, y: last }; }, 1);
      let k = from, pose = loose.pose(0), before = pose.y;
      for (let t = 0; t < 90 && k < l.length; t += 1 / 60) {
        while (k < l.length && Math.hypot(at(k).x - pose.x, at(k).z - pose.z) < 7) k += 0.5;
        const g = at(k), want = Math.atan2(-(g.x - pose.x), -(g.z - pose.z)), yaw = Math.atan2(-pose.dx, -pose.dz), off = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
        loose.step(1 / 60, { ...IDLE, gas: loose.v < 6 ? 0.8 : 0, turn: Math.max(-1, Math.min(1, -off * 3)) }); pose = loose.pose(0); expect(Math.abs(pose.y - before), `${name} at ${k} m`).toBeLessThan(0.3); before = pose.y;
        if (onDeck(pose.x, pose.z)) { met++; if (under) expect(pose.y, name).toBeLessThan(1.5); else expect(pose.y, name).toBeGreaterThan(4); }
      }
      expect(k, `${name} gets stuck`).toBeGreaterThanOrEqual(l.length); expect(met).toBeGreaterThan(30);
    }
  });
  it('has the traffic of the town on both levels, and nobody changes between them', () => {
    let seed = 5; const random = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, streets = (x: number, z: number) => !net.chunks.includes(`${Math.floor(x / size)}_${Math.floor(z / size)}`) ? [] : [...chunk(x, z).roads.filter(driven), ...(chunk(x, z).low ?? []).map((r) => ({ ...r, low: 1 as const }))];
    const d = new Drivers({ streets, height: (x, z, y) => { const h = height(x, z); return y === undefined ? h : support(x, y, z, h); }, bridge: (x, z, dx, dz, low) => (low ? bottom(x, z) : streetHeight(x, z, dx, dz)), blocked: () => false, tracks: [] }, random);
    const tram = { body: [{ x: 0, y: 0, z: 0 }], ahead: [], dx: 1, dz: 0, v: 0 }, last = new Map<unknown, number>(); let over = 0, under = 0;
    for (let i = 0; i < 6000; i++) { d.step(0.05, { x: -2285, z: 52 }, tram); for (const m of d.movers) { if (!inside(m.x, m.z)) { last.delete(m); continue; } const was = last.get(m); if (was !== undefined) expect(Math.abs(m.y - was), `jump of a ${m.kind} at ${m.x}, ${m.z}`).toBeLessThan(0.6); last.set(m, m.y); if (onDeck(m.x, m.z)) { if (m.y > 2.5) over++; else under++; } } }
    expect(over).toBeGreaterThan(100); expect(under).toBeGreaterThan(100);
  });
});

it('is light, and whole', () => {
  const works = new Works(-2285, 55), inner = new Mesher(-2285, 55); for (const _ of build(works, inner)); let n = 0; for (const m of [works.road, works.stone, works.steel, works.paint, works.lamp, inner]) { const p = m.part(); if (!p) continue; n += p.idx!.length / 3; for (const v of p.pos) expect(Number.isFinite(v)).toBe(true); }
  expect(n).toBeGreaterThan(1500); expect(n).toBeLessThan(16000); expect(CYCLES.parts.some((p) => !p.open)).toBe(true);
});
