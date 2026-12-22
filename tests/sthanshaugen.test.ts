/** St. Hanshaugen: Tårnhuset, the synagogue and two churches in place of the map's plain houses; the basins, steps, statues, benches and stage of the park; the fence and the graves of Vår Frelsers gravlund. */
import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { footing } from '../src/world/areas/gronland/buildings';
import { spots, type Set, type Spot } from '../src/world/areas/gronland/kit';
import { near } from '../src/world/areas/gronland/street';
import { owned } from '../src/world/areas/own';
import { draw, TALL, type House } from '../src/world/areas/sthanshaugen/buildings';
import { fence, graves } from '../src/world/areas/sthanshaugen/cemetery';
import { basin, inPoly } from '../src/world/areas/sthanshaugen/kit';
import { benches, fountain, stage, stairs, statues } from '../src/world/areas/sthanshaugen/park';
import { AKER, BASINS, BOX, CEMETERY, GRAVES, MARKUS, OWN, PARK, POOL, STAGE, STATUES, STEPS, SWANS, SYNAGOGE, TARNHUSET } from '../src/world/areas/sthanshaugen/plan';
import { inside } from '../src/world/index2d';
import { Mesher } from '../src/world/mesh';
import { bilinear } from '../src/world/terrain';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}`, 'utf8')) as T, net = read<NetworkData>('network.json'), SIZE = net.chunkSize, chunks = new Map<string, ChunkData>();
const chunk = (k: string): ChunkData | undefined => { if (!chunks.has(k) && existsSync(`public/map/chunks/${k}.json`)) chunks.set(k, read<ChunkData>(`chunks/${k}.json`)); return chunks.get(k); };
const g = (x: number, z: number): number => { const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), t = chunk(`${i}_${j}`)!.terrain; return bilinear(Float32Array.from(t.h, (v) => v / 100), t.n, SIZE, x - i * SIZE, z - j * SIZE); };
const all: ChunkData[] = []; for (let i = Math.floor(BOX[0] / SIZE); i <= Math.floor(BOX[2] / SIZE); i++) for (let j = Math.floor(BOX[1] / SIZE); j <= Math.floor(BOX[3] / SIZE); j++) { const c = chunk(`${i}_${j}`); if (c) all.push(c); }
const buildings = all.flatMap((c) => c.buildings), roads = all.flatMap((c) => c.roads), trees = all.flatMap((c) => Array.from({ length: c.trees.length / 2 }, (_, i): Spot => [c.trees[2 * i], c.trees[2 * i + 1]]));
const find = ([x, z]: Spot): ChunkData['buildings'][number] => buildings.find((b) => inside(x, z, b.p))!;
const drain = <T>(gen: Generator<void, T>): T => { let r = gen.next(); while (!r.done) r = gen.next(); return r.value; };
const tris = (m: Mesher): number => m.idx.length / 3;
const verts = (m: Mesher): [number, number, number][] => Array.from({ length: m.count }, (_, i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]);
const edge = (p: readonly Spot[], x: number, z: number): number => near([...p, p[0]], x, z).d;
const streets = roads.filter((r) => r.t === 'r').map((r) => ({ l: spots(r.p), w: r.w })), paths = roads.filter((r) => r.t === 'f').map((r) => ({ l: spots(r.p), w: r.w }));
const offStreet = (x: number, z: number): number => Math.min(...streets.map((r) => near(r.l, x, z).d - r.w / 2));
const rails = net.edges.filter((e) => !e.tunnel).flatMap((e) => e.y.map((_, i): Spot => [e.p[i * 2], e.p[i * 2 + 1]])).filter(([x, z]) => x > BOX[0] - 50 && x < BOX[2] + 50 && z > BOX[1] - 50 && z < BOX[3] + 50);

const HOUSES: readonly [Spot, House][] = [[TARNHUSET, 'tarnhuset'], [SYNAGOGE, 'synagoge'], [MARKUS, 'markus'], [AKER, 'aker']];
const houses = HOUSES.map(([at, kind]) => {
  const b = find(at), p = spots(b.p), set: Set = { wall: new Mesher(0, 0), glass: new Mesher(0, 0) }; drain(draw(kind)(set, p, g));
  return { kind, b, p, set, ...footing(p, g), v: [...verts(set.wall), ...verts(set.glass)] };
});

describe('the houses of St. Hanshaugen', () => {
  it('each take the place of one house of the map, and of no other', () => {
    for (const s of OWN) expect(buildings.filter((b) => inside(s[0], s[1], b.p)).length, `${s}`).toBe(1);
    for (const h of houses) expect(owned(h.b.p), h.kind).toBe(true);
    expect(buildings.filter((b) => owned(b.p) && OWN.some(([x, z]) => inside(x, z, b.p))).length).toBe(OWN.length);
  });
  it('are as high as they should be', () => {
    const top = (k: House): number => { const h = houses.find((q) => q.kind === k)!; return Math.max(...h.v.map((q) => q[1])) - h.base; };
    expect(top('tarnhuset')).toBeGreaterThan(22); expect(top('tarnhuset')).toBeLessThan(26); // the mast over the helm
    expect(top('synagoge')).toBeGreaterThan(14); expect(top('synagoge')).toBeLessThan(16);
    expect(top('markus')).toBeGreaterThan(36); expect(top('markus')).toBeLessThan(40);
    expect(top('aker')).toBeGreaterThan(30); expect(top('aker')).toBeLessThan(33);
    for (const h of houses) { for (const q of h.v) expect(q.every(Number.isFinite)).toBe(true); expect(TALL[h.kind]).toBeLessThan(top(h.kind)); }
  });
  it('stand on the ground all the way round, and keep within their outlines', () => {
    for (const h of houses) for (const [x, z] of h.p) { const low = Math.min(...h.v.filter((q) => Math.hypot(q[0] - x, q[2] - z) < 1).map((q) => q[1])); expect(low, `${h.kind} at ${x}, ${z}`).toBeLessThan(g(x, z) - 0.1); }
    // Only cornices, eaves, the balcony of Tårnhuset and the helms stand out of an outline, and none of them far.
    for (const h of houses) for (const [x, , z] of h.v) if (!inside(x, z, h.b.p)) expect(edge(h.p, x, z), `${h.kind} at ${x}, ${z}`).toBeLessThan(1.5); // the eaves over a rounded corner
  });
  it('are cheap to draw, and clear of the rails', () => {
    const n = houses.reduce((a, h) => a + tris(h.set.wall) + tris(h.set.glass), 0);
    expect(n).toBeGreaterThan(2500); expect(n).toBeLessThan(12000);
    for (const h of houses) for (const [x, , z] of h.v) for (const [a, b] of rails) expect(Math.hypot(x - a, z - b)).toBeGreaterThan(3);
  });
});

describe('the water', () => {
  const stone = new Mesher(0, 0), water = new Mesher(0, 0), pools = BASINS.map((b) => ({ b, ...basin(stone, water, b, g) }));
  it('lies flat over the ground in every step, so that the ground never shows through it', () => {
    for (const { b, parts, level } of pools) {
      expect(parts.length).toBe(b.steps);
      parts.forEach((p, k) => { const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.7) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.7) if (inPoly(x, z, p)) expect(level[k] - g(x, z), `${x}, ${z}`).toBeGreaterThan(0.02); });
      for (let k = 1; k < level.length; k++) expect(Math.abs(level[k] - level[k - 1])).toBeLessThan(1.6); // small falls down Alexander Kiellands plass
    }
  });
  it('has a rim of granite round it that goes into the ground', () => {
    const v = verts(stone);
    for (const { b } of pools) for (const [x, z] of b.edge) { const low = Math.min(...v.filter((q) => Math.hypot(q[0] - x, q[2] - z) < 0.8).map((q) => q[1])); expect(low, `${x}, ${z}`).toBeLessThan(g(x, z) - 0.15); }
    expect(tris(stone) + tris(water)).toBeLessThan(2000);
  });
  it('has the fountain of copper in the basin on the hill, standing in its water', () => {
    const to = new Mesher(0, 0), y = pools.find((p) => p.b === POOL)!.level[0]; fountain(to, y);
    for (const [x, h, z] of verts(to)) { expect(h).toBeGreaterThan(y - 0.31); expect(inPoly(x, z, POOL.edge), `${x}, ${z}`).toBe(true); }
  });
});

describe('the park', () => {
  const things = new Mesher(0, 0), small = new Mesher(0, 0), swan = basin(new Mesher(0, 0), new Mesher(0, 0), SWANS, g).level[0];
  const n = statues(things, g, swan), { deck } = stage(things, g), flights = new Mesher(0, 0), steps = stairs(flights, g), put = drain(benches(small, roads, trees, buildings.map((b) => b.p), g));
  it('has its statues, each on its plinth, on the ground and off the paths', () => {
    expect(n).toBe(5);
    for (const s of STATUES) {
      expect(inPoly(...s.at, PARK), s.kind).toBe(true);
      if (s.kind !== 'swan') for (const p of paths) expect(near(p.l, ...s.at).d - p.w / 2, s.kind).toBeGreaterThan(1);
      expect(buildings.some((b) => inside(...s.at, b.p)), s.kind).toBe(false);
    }
    const v = verts(things); for (const [x, y, z] of v) if (!inPoly(x, z, STAGE) && edge(STAGE, x, z) > 0.5) { expect(y - g(x, z), `${x}, ${z}`).toBeGreaterThan(-0.45); expect(y - g(x, z)).toBeLessThan(5.5); }
  });
  it('has the stage at Festplassen, a deck as high as a step or two', () => {
    const ground = STAGE.map((q) => g(...q)); expect(deck - Math.max(...ground)).toBeCloseTo(0.9, 3); expect(deck - Math.min(...ground)).toBeLessThan(2.5);
  });
  it('has its flights of steps, rising as the ground does', () => {
    expect(steps).toBe(STEPS.reduce((a, s) => a + s.n, 0));
    for (const s of STEPS) { const one = new Mesher(0, 0); stairs(one, g, [s]); const v = verts(one), hi = Math.max(g(...s.a), g(...s.b)), lo = Math.min(g(...s.a), g(...s.b)); const on = v.filter(([x, , z]) => near([s.a, s.b], x, z).d < s.wide / 2 + 0.01); expect(Math.max(...on.map((q) => q[1]))).toBeLessThan(hi + 0.01); expect(Math.min(...on.map((q) => q[1]))).toBeLessThan(lo); }
    for (const s of STEPS) for (const b of buildings) for (const q of [s.a, s.b]) expect(inside(...q, b.p), `${q}`).toBe(false);
  });
  it('has benches along its paths, and none in the way', () => {
    expect(put.length).toBeGreaterThan(15); expect(put.length).toBeLessThan(120);
    for (const [x, z] of put) {
      expect(inPoly(x, z, PARK)).toBe(true); expect(offStreet(x, z)).toBeGreaterThan(0.5);
      for (const p of paths) expect(near(p.l, x, z).d - p.w / 2, `${x}, ${z}`).toBeGreaterThan(0.5);
      expect(buildings.some((b) => inside(x, z, b.p))).toBe(false);
    }
  });
  it('is cheap to draw', () => { expect(tris(things)).toBeLessThan(3000); expect(tris(small) + tris(flights)).toBeLessThan(9000); });
});

describe('Vår Frelsers gravlund', () => {
  const bars = new Mesher(0, 0, true), foot = new Mesher(0, 0), stones = new Mesher(0, 0);
  const pieces = drain(fence(bars, foot, roads, g)), put = drain(graves(stones, roads, trees, buildings.map((b) => b.p), g));
  it('has its fence round it on a granite footing, open where the streets and paths go in', () => {
    const long = CEMETERY.reduce((a, p, i) => a + Math.hypot(CEMETERY[(i + 1) % CEMETERY.length][0] - p[0], CEMETERY[(i + 1) % CEMETERY.length][1] - p[1]), 0);
    expect(pieces).toBeGreaterThan(long / 3 * 0.75); expect(pieces).toBeLessThan(long / 3 + CEMETERY.length - 8); // the gates
    const v = verts(bars); for (let i = 0; i < v.length; i += 4) { const [x, y, z] = v[i]; expect(y - g(x, z)).toBeCloseTo(0.45, 2); }
    for (let i = 0; i < v.length; i += 4) for (const k of [0, 1]) { const [x, , z] = v[i + k]; expect(offStreet(x, z), `${x}, ${z}`).toBeGreaterThan(0.3); }
    expect(Math.min(...verts(foot).map(([x, y, z]) => y - g(x, z)))).toBeLessThan(-0.25);
  });
  it('has rows of gravestones inside it, off the paths, and not too many', () => {
    expect(put.length).toBeGreaterThan(500); expect(put.length).toBeLessThanOrEqual(GRAVES.most);
    for (const [x, z] of put) {
      expect(inPoly(x, z, CEMETERY)).toBe(true);
      for (const p of paths) expect(near(p.l, x, z).d - p.w / 2, `${x}, ${z}`).toBeGreaterThan(0.6);
      expect(buildings.some((b) => inside(x, z, b.p))).toBe(false);
    }
    expect(tris(stones)).toBeLessThan(14 * GRAVES.most); expect(tris(bars) + tris(foot)).toBeLessThan(3600);
  });
});

it('keeps all of it near the houses of the area', () => { for (const [x, z] of [AKER, MARKUS, SYNAGOGE, TARNHUSET]) expect(x > BOX[0] && x < BOX[2] && z > BOX[1] && z < BOX[3]).toBe(true); });
