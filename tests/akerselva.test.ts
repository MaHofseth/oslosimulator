/** Akerselva from Sannerbrua to Vaterland: water below its banks and running only down, the bridges carrying trams, vans and people with no step, and walls that keep them out of it. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import { Car } from '../src/car/physics';
import { Walker } from '../src/car/walker';
import type { ChunkData, NetworkData } from '../src/map';
import { banks, bridges, ends, falls, waterOf } from '../src/world/areas/akerselva/model';
import { CUTS, SITES as RIVER } from '../src/world/areas/akerselva/land';
import { BENDS, DEEP, PLANS, aside, beside, measured } from '../src/world/areas/akerselva/plan';
import { BANDS, BRIDGES } from '../src/world/areas/akerselva/survey';
import { DECKS, deckHeight, out, streetHeight } from '../src/world/decks';
import { Works } from '../src/world/decks/model';
import { land, support, surface } from '../src/world/land';
import { Mesher } from '../src/world/mesh';
import { bilinear } from '../src/world/terrain';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, chunks = new Map<string, ChunkData>(), maps = new Map<ChunkData, Float32Array>();
const chunk = (x: number, z: number): ChunkData => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; let c = chunks.get(k); if (!c) chunks.set(k, c = read(`chunks/${k}`) as ChunkData); return c; };
const map = (x: number, z: number): number => { const c = chunk(x, z); let h = maps.get(c); if (!h) maps.set(c, h = Float32Array.from(c.terrain.h, (v) => v / 100)); return bilinear(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
const height = (x: number, z: number): number => land(x, z, map(x, z));
const deckOf = (name: string) => DECKS.find((d) => d.plan.name === name)!;
const nybrua = deckOf('Nybrua');

describe('the river', () => {
  it('runs only downhill, from 22 m under Sannerbrua to the fjord at Vaterland, with its falls', () => {
    for (let i = 1; i < BENDS.length; i++) expect(BENDS[i].water).toBeLessThanOrEqual(BENDS[i - 1].water + 1e-9);
    expect(BENDS[0].water).toBeGreaterThan(21); expect(BENDS.at(-1)!.water).toBeLessThan(0.5);
    const drop = (x: number, z: number): number => { const i = BENDS.findIndex((b) => Math.hypot(b.x - x, b.z - z) < 30); return BENDS[Math.max(0, i - 6)].water - BENDS[Math.min(BENDS.length - 1, i + 10)].water; };
    expect(drop(1405, -835)).toBeGreaterThan(6); // the falls below Åmodt bru
    expect(drop(1416, -503)).toBeGreaterThan(3); // Nedre Foss
  });
  it('lies in a bed below its banks, which are above the water at its edges', () => {
    for (const b of BENDS) {
      const bed = height(b.x, b.z); expect(bed, `bed at ${b.x}, ${b.z}`).toBeLessThan(b.water - DEEP * 0.7); expect(bed).toBeGreaterThan(b.water - DEEP * 1.3);
      for (const side of [-1, 1]) { const w = side < 0 ? b.l : b.r, [x, z] = aside(b, side * (w + 0.6)); expect(height(x, z) - b.water, `bank at ${x}, ${z}`).toBeGreaterThan(0.2); }
    }
  });
  it('has its finer land in squares that hold all of it and meet the map at their edges', () => {
    for (const b of BENDS) for (const o of [-20, -8, 0, 8, 20]) { const [x, z] = aside(b, o); if (Math.abs(o) < 12) expect(RIVER.some((s) => s.has(x, z)), `${x}, ${z}`).toBe(true); }
    for (const [x0, z0, x1, z1] of BANDS) for (let x = x0; x <= x1; x += 2.5) for (const z of [z0, z1]) {
      const shared = BANDS.some((b) => b !== undefined && b[0] <= x && b[2] >= x && (b[1] === z || b[3] === z) && !(b[0] === x0 && b[1] === z0));
      if (!shared) expect(Math.abs(surface(x, z, map(x, z)) - map(x, z)), `edge at ${x}, ${z}`).toBeLessThan(0.06);
    }
    for (const [x0, z0, x1, z1] of BANDS) for (let z = z0; z <= z1; z += 2.5) for (const x of [x0, x1]) if (!measured(x, z)) expect(surface(x, z, map(x, z))).toBeCloseTo(map(x, z), 5);
  });
});

describe('Nybrua', () => {
  it('carries the trams at their own height: no step and no bump', () => {
    let n = 0;
    net.edges.forEach((e) => e.y.forEach((y, k) => {
      const x = e.p[2 * k], z = e.p[2 * k + 1]; if (Math.hypot(x - 1743, z - 79) > 22) return;
      const h = deckHeight(x, z, y) ?? height(x, z);
      if (nybrua.find(x, z)) { expect(Math.abs(h - y), `deck under the rails at ${x}, ${z}`).toBeLessThan(0.03); n++; }
      else expect(h - y, `ground at the rails at ${x}, ${z}`).toBeLessThan(0.08);
      if (k) expect(Math.abs(y - e.y[k - 1])).toBeLessThan(0.03);
    }));
    expect(n).toBeGreaterThan(20);
  });
  it('stands over the river with room under its arch', () => {
    const b = beside(1743, 79)!; expect(b.out).toBeLessThan(0); expect(nybrua.at(nybrua.length / 2).y - b.water).toBeGreaterThan(7);
  });
});

describe('the bridges', () => {
  it('are those over the river in the map, Nybrua, Ankerbrua (Eventyrbrua), Vaterlands bru, Hausmanns bru and Grünerbrua among them', () => {
    for (const name of ['Nybrua', 'Ankerbrua', 'Vaterlands bru', 'Hausmanns bru', 'Grünerbrua', 'Sannerbrua']) expect(BRIDGES.some((b) => b.name === name), name).toBe(true);
    expect(BRIDGES.length).toBeGreaterThanOrEqual(12);
    for (const b of BRIDGES) expect(b.clear, b.name).toBeGreaterThan(1);
  });
  it('keep the land below their roads to their very ends, so that it does not show through', () => {
    for (const p of PLANS) {
      const d = DECKS.find((q) => q.plan === p)!;
      for (let s = 0; s <= d.length + 1e-9; s += 0.25) for (let o = -1; o <= 1 + 1e-9; o += 0.05) { const q = d.at(s), [x, , z] = out(q, o * (o < 0 ? q.l : q.r)); expect(height(x, z) - q.y, `${p.name} at ${s}, ${o.toFixed(1)}`).toBeLessThan(0.02); }
    }
  });
  it('begin where the land is as high as their road', () => {
    for (const p of PLANS) {
      const d = DECKS.find((q) => q.plan === p)!;
      for (const [s, way] of [[0, -1], [d.length, 1]] as const) { const q = d.at(s), x = q.x + q.dx * way * 0.8, z = q.z + q.dz * way * 0.8; expect(Math.abs(height(x, z) - q.y), `${p.name} at ${s}`).toBeLessThan(0.3); }
    }
  });
});

describe('whoever moves about', () => {
  const all = new CityGround(net, [], height); for (const d of DECKS) d.walls(all.walls, 'deck', height); for (const c of CUTS) c.walls(all.walls, 'cut', (x, z, y) => surface(x, z, y));
  const wet = (x: number, z: number): boolean => { const b = beside(x, z); return !!b && b.out < -0.3; };
  it('stops the van at the bank wherever it drives at the river', () => {
    let tried = 0;
    for (let i = 4; i < BENDS.length - 4; i += 9) for (const side of [-1, 1]) {
      const b = BENDS[i], w = side < 0 ? b.l : b.r, [x, z] = aside(b, side * (w + 9)), car = new Car(all), y = height(x, z);
      if (DECKS.some((d) => d.find(x, z, 6)) || !measured(x, z)) continue;
      const yaw = Math.atan2(b.dz * side * -1, -b.dx * side * -1 * -1); // facing the water: towards the middle
      car.place(x, deckHeight(x, z, y) ?? y, z, Math.atan2(-(b.x - x), -(b.z - z))); void yaw;
      for (let t = 0; t < 8; t += 1 / 60) { car.step(1 / 60, { gas: 0.7, turn: 0, handbrake: false, boost: false }); expect(wet(car.x, car.z), `van in the river at ${car.x.toFixed(1)}, ${car.z.toFixed(1)} from bend ${i}`).toBe(false); }
      tried++;
    }
    expect(tried).toBeGreaterThan(40);
  });
  it('drives the van over Ankerbrua, Grünerbrua and Vaterlands bru without a bump, and keeps it out of the water', () => {
    for (const name of ['Ankerbrua', 'Grünerbrua', 'Vaterlands bru', 'Hausmanns bru', 'Sannerbrua']) for (const way of [1, -1]) {
      const d = deckOf(name), from = d.at(way > 0 ? 0 : d.length), car = new Car(all); let bump = 0; car.onBump = (b) => { bump = Math.max(bump, b); };
      car.place(from.x - from.dx * way * 6, height(from.x - from.dx * way * 6, from.z - from.dz * way * 6), from.z - from.dz * way * 6, Math.atan2(-from.dx * way, -from.dz * way));
      // Aim along the bridge's line, carried on past its far end, and stop 8 m beyond it.
      const ahead = (s: number): { x: number; z: number } => { const c = Math.max(0, Math.min(d.length, s)), q = d.at(c); return { x: q.x + q.dx * (s - c), z: q.z + q.dz * (s - c) }; };
      let met = 0, s = way > 0 ? -6 : d.length + 6;
      for (let t = 0; t < 30 && (way > 0 ? s < d.length + 8 : s > -8); t += 1 / 60) {
        const f = d.find(car.x, car.z), q = d.at(Math.max(0, Math.min(d.length, s))); s = f ? f.s : s + way * car.speed / 60;
        void q;
        const to = ahead(s + way * 6), aim = Math.atan2(-(to.x - car.x), -(to.z - car.z)), off = Math.atan2(Math.sin(aim - car.yaw), Math.cos(aim - car.yaw));
        car.step(1 / 60, { gas: car.speed < 5 ? 0.6 : 0, turn: Math.max(-1, Math.min(1, -off * 3)), handbrake: false, boost: false });
        if (f) { met++; expect(Math.abs(car.y - f.y), `${name} at ${f.s.toFixed(1)}`).toBeLessThan(0.4); }
      }
      expect(met, name).toBeGreaterThan(20); expect(bump, name).toBeLessThan(0.5);
    }
  });
  it('lets somebody on foot cross the footbridges and not fall into the river from the banks', () => {
    const go = (x0: number, z0: number, x1: number, z1: number, y = height(x0, z0)): Walker => { const w = new Walker(all); w.place(x0, y, z0, Math.atan2(-(x1 - x0), -(z1 - z0))); for (let t = 0; t < 40 && Math.hypot(w.x - x1, w.z - z1) > 0.6; t += 1 / 60) { w.yaw = Math.atan2(-(x1 - w.x), -(z1 - w.z)); w.step(1 / 60, { ahead: 1, side: 0, run: false }); } return w; };
    for (const name of ['Elvebakken bru', 'Anne Holsens bru', 'KHiO-brua', 'Kuba bru']) {
      const d = deckOf(name), a = d.at(0), b = d.at(d.length), w = go(a.x - a.dx * 3, a.z - a.dz * 3, b.x + b.dx * 3, b.z + b.dz * 3);
      expect(Math.hypot(w.x - b.x - b.dx * 3, w.z - b.z - b.dz * 3), `${name}: does not arrive`).toBeLessThan(0.8); expect(wet(w.x, w.z)).toBe(false);
    }
    for (let i = 6; i < BENDS.length - 6; i += 23) for (const side of [-1, 1]) {
      const b = BENDS[i], w = side < 0 ? b.l : b.r, [x, z] = aside(b, side * (w + 5)); if (DECKS.some((d) => d.find(x, z, 6))) continue;
      const walker = go(x, z, b.x, b.z, support(x, height(x, z) + 0.5, z, height(x, z))); expect(wet(walker.x, walker.z), `walked into the river at bend ${i}`).toBe(false);
    }
  });
  it('lets cars on the streets over the road bridges at the road\'s height', () => {
    for (const name of ['Ankerbrua', 'Grünerbrua', 'Hausmanns bru', 'Nybrua']) { const d = deckOf(name), q = d.at(d.length / 2); expect(streetHeight(q.x, q.z, q.dx, q.dz), name).toBeCloseTo(q.y, 2); }
  });
});

it('is light, and whole', () => {
  const decks = PLANS.map((p) => DECKS.find((d) => d.plan === p)!), works = new Works(1600, -200), wet = new Mesher(1600, -200, true);
  waterOf(wet, 0, BENDS.length - 1); banks(works, 0, BENDS.length - 1, decks); falls(works, 0, BENDS.length - 1); bridges(works, decks, PLANS); ends(works);
  let n = 0;
  for (const m of [works.road, works.stone, works.steel, works.paint, works.lamp, wet]) { const p = m.part(); if (!p) continue; n += p.idx!.length / 3; const bad = [...p.pos].findIndex((v) => !Number.isFinite(v)); expect(bad, `vertex ${bad} of ${p.pos.length}`).toBe(-1); }
  expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(40000);
});

it('shows edge stones as high as a kerb along the low banks, where the van is stopped', () => {
  const decks = PLANS.map((p) => DECKS.find((d) => d.plan === p)!), works = new Works(1600, -200);
  banks(works, 0, BENDS.length - 1, decks);
  const p = works.stone.part()!, cell = (x: number, z: number): string => `${Math.floor(x)},${Math.floor(z)}`, tops = new Map<string, number>();
  for (let k = 0; k < p.pos.length; k += 3) { const c = cell(p.pos[k] + 1600, p.pos[k + 2] - 200); tops.set(c, Math.max(tops.get(c) ?? -Infinity, p.pos[k + 1])); }
  let low = 0;
  const bare: string[] = [];
  for (let i = 1; i < BENDS.length; i++) for (const side of [-1, 1]) {
    const b = BENDS[i], [x, z] = aside(b, side * ((side < 0 ? b.l : b.r) + 0.15)), y = height(x, z);
    if (y - b.water > 1.3) continue; // a quay, with its coping
    low++;
    let up = -Infinity; for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) up = Math.max(up, tops.get(cell(x + a, z + c)) ?? -Infinity);
    if (up - y < 0.15) bare.push(`bend ${i} ${side < 0 ? 'left' : 'right'}: ${(up - y).toFixed(2)} m`);
  }
  expect(low).toBeGreaterThan(50);
  expect(bare).toEqual([]);
});
