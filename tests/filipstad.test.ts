/** Framnestunnelen at Filipstad: E18 down one ramp, below the roundabout and up the other, and everybody else on top of it. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import { Loose } from '../src/car/loose';
import { Car, IDLE } from '../src/car/physics';
import type { ChunkData, NetworkData } from '../src/map';
import { build } from '../src/world/areas/filipstad';
import { FRAMNES, SITE } from '../src/world/areas/filipstad/land';
import { streetHeight } from '../src/world/decks';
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
type Line = readonly (readonly [number, number])[];
/** Lines of OpenStreetMap: both carriageways, and from one slip road through the roundabout to the other. */
const TO_WEST: Line = [[-893.6, 939.3], [-975.4, 919.4], [-1092.9, 888.8], [-1137.9, 877.7], [-1171.9, 867.9], [-1218.1, 854.1]];
const TO_EAST: Line = [[-1219.7, 863.6], [-1196, 873.2], [-1174.7, 879.6], [-1139.7, 889.5], [-1097.3, 900.3], [-977.9, 929.6], [-904.7, 948.1], [-880, 954.5]];
const ON_TOP: Line = [[-1109.8, 908.6], [-1092.6, 910], [-1076.5, 908.6], [-1065.3, 909.7], [-1056.4, 913.9], [-1050.9, 917.9], [-1048.2, 923], [-1043.1, 926.6], [-1036.8, 927.7], [-1030.7, 925.7], [-1026.1, 921.2], [-1012.4, 921.4], [-1004.6, 924], [-995.3, 930.3], [-983.7, 937.1]];
const along = (p: Line) => { const d = [0]; p.forEach(([x, z], i) => { if (i) d.push(d[i - 1] + Math.hypot(x - p[i - 1][0], z - p[i - 1][1])); }); return { length: d.at(-1)!, at: (k: number) => { let i = 1; while (i < p.length - 1 && d[i] < k) i++; const t = (k - d[i - 1]) / (d[i] - d[i - 1]), l = d[i] - d[i - 1]; return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, z: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, dx: (p[i][0] - p[i - 1][0]) / l, dz: (p[i][1] - p[i - 1][1]) / l }; } }; };
const ROADS = [['E18 to the west', TO_WEST, true], ['E18 to the east', TO_EAST, true], ['the roundabout', ON_TOP, false]] as const;
/** Where the tunnel lies below. */
const inner = (x: number, z: number): boolean => { const f = FRAMNES.deck.find(x, z); return !!f && FRAMNES.covers(f.s) && Math.abs(f.side) < FRAMNES.plan.inner; };

describe('the heights', () => {
  it('are those of the survey, without a step from the one end to the other, and with room for a lorry', () => {
    expect(bottom(-1124, 887.5)!).toBeCloseTo(-0.8, 1); expect(height(-1066, 902)).toBeCloseTo(3.6, 0); expect(bottom(-1066, 902)!).toBeLessThan(-2.2);
    for (const p of [TO_WEST, TO_EAST]) for (const o of [-4, 0, 4]) { const l = along(p); let was: number | undefined, seen = 0; for (let k = 0; k <= l.length; k++) { const q = l.at(k), x = q.x - q.dz * o, z = q.z + q.dx * o, y = bottom(x, z) ?? height(x, z), c = roof(x, z, y + 1); if (was !== undefined) expect(Math.abs(y - was), `step at ${x}, ${z}`).toBeLessThan(0.17); was = y; if (inner(x, z)) { seen++; expect(c! - y).toBeGreaterThan(4.6); expect(height(x, z) - y, `no land over the tunnel at ${x}, ${z}`).toBeGreaterThan(4.9); } } expect(seen).toBeGreaterThan(110); }
  });
  it('leave the land as high as the map at the edges of the place', () => { for (let x = BOX[0]; x <= BOX[2]; x += 7) for (const z of [BOX[1], BOX[3]]) expect(SITE.surface(x, z, map(x, z))).toBeCloseTo(map(x, z), 5); });
});

it('has the tunnel on the map for the traffic, and no portals of another kind', () => {
  expect([...chunk(-1050, 900).low ?? [], ...chunk(-950, 930).low ?? []].map((r) => r.w)).toEqual([10, 10, 10, 10]);
  expect(mouthsOf(net.mouths).filter((m) => Math.hypot(m.x + 1035, m.z - 909) < 100)).toEqual([]);
});
it('is light, and whole', () => {
  const works = new Works(-1050, 905), inside = new Mesher(-1050, 905); for (const _ of build(works, inside)); let n = 0; for (const m of [works.road, works.stone, works.steel, works.paint, works.lamp, inside]) { const p = m.part(); if (!p) continue; n += p.idx!.length / 3; for (const v of p.pos) expect(Number.isFinite(v)).toBe(true); }
  expect(n).toBeGreaterThan(1500); expect(n).toBeLessThan(16000);
});

describe('whoever is on the move there', () => {
  const all = new CityGround(net, [], height); FRAMNES.walls(all.walls, 'cut', (x, z, y) => surface(x, z, y));
  it('drives the van through the tunnel and over it without a bump', () => {
    for (const [name, p, under] of ROADS) {
      const l = along(p), car = new Car(all), a = l.at(0); let bump = 0, k = 4, met = 0; car.onBump = (b) => { bump = Math.max(bump, b); }; car.place(a.x, height(a.x, a.z), a.z, Math.atan2(-a.dx, -a.dz));
      for (let t = 0; t < 90 && k < l.length; t += 1 / 60) {
        while (k < l.length && Math.hypot(l.at(k).x - car.x, l.at(k).z - car.z) < 4) k += 0.5;
        const to = l.at(k), want = Math.atan2(-(to.x - car.x), -(to.z - car.z)), off = Math.atan2(Math.sin(want - car.yaw), Math.cos(want - car.yaw));
        car.step(1 / 60, { gas: car.speed < 6 ? 0.8 : 0, turn: Math.max(-1, Math.min(1, -off * 3)), handbrake: false, boost: false });
        if (inner(car.x, car.z)) { met++; if (under) expect(car.y, name).toBeLessThan(-1.5); else expect(car.y, name).toBeGreaterThan(2.5); }
      }
      expect(k, `${name} does not arrive`).toBeGreaterThanOrEqual(l.length); expect(bump, `${name} bumps`).toBeLessThan(0.5); expect(met).toBeGreaterThan(50);
    }
  });
  it('lets a derailed tram through, and over', () => {
    for (const [name, p, under] of ROADS) {
      const l = along(p), at = (k: number) => { const a = l.at(Math.max(0, Math.min(l.length, k))); if (k >= 0 && k <= l.length) return a; const o = k < 0 ? k : k - l.length; return { ...a, x: a.x + a.dx * o, z: a.z + a.dz * o }; };
      let last = height(at(0).x, at(0).z), met = 0; const from = 16, loose = new Loose(all, (b) => { const a = at(from - b); last = all.height(a.x, a.z, last) ?? last; return { ...a, y: last }; }, 1);
      let k = from, pose = loose.pose(0), before = pose.y;
      for (let t = 0; t < 90 && k < l.length; t += 1 / 60) {
        while (k < l.length && Math.hypot(at(k).x - pose.x, at(k).z - pose.z) < 7) k += 0.5;
        const g = at(k), want = Math.atan2(-(g.x - pose.x), -(g.z - pose.z)), yaw = Math.atan2(-pose.dx, -pose.dz), off = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
        loose.step(1 / 60, { ...IDLE, gas: loose.v < 6 ? 0.8 : 0, turn: Math.max(-1, Math.min(1, -off * 3)) }); pose = loose.pose(0); expect(Math.abs(pose.y - before), `${name} at ${k} m`).toBeLessThan(0.3); before = pose.y;
        if (inner(pose.x, pose.z)) { met++; if (under) expect(pose.y, name).toBeLessThan(-1); else expect(pose.y, name).toBeGreaterThan(2.5); }
      }
      expect(k, `${name} gets stuck`).toBeGreaterThanOrEqual(l.length); expect(met).toBeGreaterThan(30);
    }
  });
  it('has the traffic of the town on both levels, and nobody changes between them', () => {
    let seed = 5; const random = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, streets = (x: number, z: number) => !net.chunks.includes(`${Math.floor(x / size)}_${Math.floor(z / size)}`) ? [] : [...chunk(x, z).roads.filter(driven), ...(chunk(x, z).low ?? []).map((r) => ({ ...r, low: 1 as const }))];
    const d = new Drivers({ streets, height: (x, z, y) => { const h = height(x, z); return y === undefined ? h : support(x, y, z, h); }, bridge: (x, z, dx, dz, low) => (low ? bottom(x, z) : streetHeight(x, z, dx, dz)), blocked: () => false, tracks: [] }, random);
    const tram = { body: [{ x: 0, y: 0, z: 0 }], ahead: [], dx: 1, dz: 0, v: 0 }, last = new Map<unknown, number>(); let over = 0, under = 0;
    for (let i = 0; i < 6000; i++) { d.step(0.05, { x: -1035, z: 909 }, tram); for (const m of d.movers) { if (!inside(m.x, m.z)) { last.delete(m); continue; } const was = last.get(m); if (was !== undefined) expect(Math.abs(m.y - was), `jump of a ${m.kind} at ${m.x}, ${m.z}`).toBeLessThan(0.6); last.set(m, m.y); if (inner(m.x, m.z)) { if (m.y > 1) over++; else under++; } } }
    expect(over).toBeGreaterThan(100); expect(under).toBeGreaterThan(100);
  });
});
