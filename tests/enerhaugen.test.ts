/** Enerhaugen and Grønlands torg: the five blocks, St. Hallvard kirke, the mosques and Olympen in place of the map's plain houses, the station house's upper floors, the steps up the hill, and what stands on the square. Also how the ordinary houses of Grønland are dressed. */
import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { HOUSES, upper } from '../src/world/areas/enerhaugen';
import { stationhouse } from '../src/world/areas/enerhaugen/blocks';
import { BLOCKS, BOX, CORNER, HEAD, OWN, SQUARE, STATION, STEPS, TILED } from '../src/world/areas/enerhaugen/plan';
import { flights, furniture, stairs } from '../src/world/areas/enerhaugen/street';
import { footing } from '../src/world/areas/gronland/buildings';
import { spots, type Set, type Spot } from '../src/world/areas/gronland/kit';
import { ENTRANCE } from '../src/world/areas/gronland/plan';
import { near, rounds } from '../src/world/areas/gronland/street';
import { inside } from '../src/world/index2d';
import { Mesher } from '../src/world/mesh';
import { bilinear } from '../src/world/terrain';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}`, 'utf8')) as T, net = read<NetworkData>('network.json'), SIZE = net.chunkSize, chunks = new Map<string, ChunkData>();
const chunk = (k: string): ChunkData | undefined => { if (!chunks.has(k) && existsSync(`public/map/chunks/${k}.json`)) chunks.set(k, read<ChunkData>(`chunks/${k}.json`)); return chunks.get(k); };
const g = (x: number, z: number): number => { const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), t = chunk(`${i}_${j}`)!.terrain; return bilinear(Float32Array.from(t.h, (v) => v / 100), t.n, SIZE, x - i * SIZE, z - j * SIZE); };
const all: ChunkData[] = []; for (let i = Math.floor(BOX[0] / SIZE); i <= Math.floor(BOX[2] / SIZE); i++) for (let j = Math.floor(BOX[1] / SIZE); j <= Math.floor(BOX[3] / SIZE); j++) { const c = chunk(`${i}_${j}`); if (c) all.push(c); }
const houses = all.flatMap((c) => c.buildings), find = ([x, z]: Spot): ChunkData['buildings'][number] => houses.find((b) => inside(x, z, b.p))!;
const tris = (m: Mesher): number => m.idx.length / 3, set = (): Set => ({ wall: new Mesher(0, 0), glass: new Mesher(0, 0) });
const verts = (m: Mesher): [number, number, number][] => Array.from({ length: m.count }, (_, i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]);
const roads = all.flatMap((c) => c.roads).filter((r) => r.t === 'r'), road = (x: number, z: number): number => Math.min(...roads.map((r) => near(spots(r.p), x, z).d - r.w / 2));
const outside = (p: readonly Spot[], x: number, z: number): number => Math.min(...p.map((a, i) => near([a, p[(i + 1) % p.length]], x, z).d));

const made = HOUSES.map(({ at, h, draw }) => { const b = find(at), p = spots(b.p), to = set(), gen = draw(to, p, g); while (!gen.next().done); return { at, h, b, p, to, ...footing(p, g), v: [...verts(to.wall), ...verts(to.glass)] }; });

describe('the houses of Enerhaugen', () => {
  it('each take the place of one house of the map', () => {
    expect(BLOCKS.length).toBe(5);
    for (const s of [...OWN, STATION.at]) expect(houses.filter((b) => inside(s[0], s[1], b.p)).length, `${s}`).toBe(1);
    expect(new Set(OWN.map(find)).size).toBe(OWN.length);
  });
  it('are as high as measured', () => {
    made.forEach((m, i) => {
      const top = Math.max(...m.v.map((q) => q[1])) - m.base; for (const q of m.v) expect(q.every(Number.isFinite)).toBe(true);
      if (i < 5) { expect(top).toBeCloseTo(BLOCKS[i].h + (BLOCKS[i].head ? HEAD : 0), 1); const storey = BLOCKS[i].h / BLOCKS[i].storeys; expect(storey).toBeGreaterThan(2.7); expect(storey).toBeLessThan(3.3); }
    });
    const top = (at: Spot): number => Math.max(...made.find((m) => m.at === at)!.v.map((q) => q[1]));
    expect(top(TILED.at) - Math.min(...TILED.front.map((q) => g(...q)))).toBeCloseTo(TILED.tall, 0); expect(top(CORNER.at) - g(...CORNER.minaret)).toBeCloseTo(CORNER.tall, 0);
  });
  it('stand on the ground all the way round, and keep to their outlines', () => {
    for (const m of made) for (const [x, z] of m.p) { const low = Math.min(...m.v.filter((q) => Math.hypot(q[0] - x, q[2] - z) < 2).map((q) => q[1])); expect(low, `at ${x}, ${z}`).toBeLessThan(g(x, z) - 0.1); }
    for (const m of made) for (const [x, , z] of m.v) if (!inside(x, z, m.b.p)) expect(outside(m.p, x, z), `at ${x}, ${z}`).toBeLessThan(2.6); // minarets, their galleries and a balcony
    for (const m of made) for (const [x, y, z] of m.v) if (y < g(x, z) + 3 && !inside(x, z, m.b.p) && outside(m.p, x, z) > 0.1 && road(x, z) < 0) throw new Error(`in the street at ${x}, ${z}`);
  });
  it('have the upper floors of the station house within the walls below, clear of the way down to the T-bane', () => {
    const b = find(STATION.at), p = spots(b.p), ring = upper(p), to = set(); expect(b.h).toBeCloseTo(STATION.low, 1);
    for (const [x, z] of ring) expect(inside(x, z, b.p), `${x}, ${z}`).toBe(true);
    stationhouse(to, ring, 10, 20); expect(tris(to.wall)).toBeGreaterThan(200); expect(Math.min(...verts(to.wall).map((q) => q[1]))).toBeCloseTo(10, 1); expect(STATION.low).toBeGreaterThan(6.6);
  });
  it('are cheap to draw', () => { const n = made.reduce((a, m) => a + tris(m.to.wall) + tris(m.to.glass), 0); expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(40000); });
});

describe('the steps up Enerhaugen', () => {
  const all = flights(g);
  it('follow the hill, with steps a person can take, and join on to each other', () => {
    expect(STEPS.length).toBe(9);
    for (const f of all) { expect(f.y1).toBeGreaterThanOrEqual(f.y0); expect((f.y1 - f.y0) / f.n).toBeLessThan(0.18); for (const [e, y] of [[f.foot, f.y0], [f.head, f.y1]] as const) for (const [x, z] of e) { expect(y - g(x, z), `${x}, ${z}`).toBeGreaterThan(0); expect(y - g(x, z), `${x}, ${z}`).toBeLessThan(1); } }
  });
  it('do not go through houses or streets', () => { for (const f of all) for (const [x, z] of [...f.foot, ...f.head]) { expect(houses.some((b) => inside(x, z, b.p)), `${x}, ${z}`).toBe(false); expect(road(x, z), `${x}, ${z}`).toBeGreaterThan(-0.5); } });
  it('are drawn', () => { const m = new Mesher(0, 0); stairs(m, all); expect(tris(m)).toBeGreaterThan(500); expect(tris(m)).toBeLessThan(12000); });
});

describe('Grønlands torg', () => {
  const m = new Mesher(0, 0), n = furniture(m, g), v = verts(m), square = chunk('3_1')!.areas.find((a) => a.t === 'p' && inside(1900, 655, a.p))!.p;
  it('has planters with benches on the square, and lamps', () => {
    expect(n).toBe(SQUARE.planters.length + SQUARE.lamps.length + 1); expect(tris(m)).toBeLessThan(4000);
    for (const [a, b] of SQUARE.planters) for (const q of [a, b]) expect(inside(q[0], q[1], square), `${q}`).toBe(true);
  });
  it('keeps the street, the way down to the T-bane and the people walking about free', () => {
    for (const [x, , z] of v) { expect(road(x, z), `${x}, ${z}`).toBeGreaterThan(0.3); expect(houses.some((b) => inside(x, z, b.p)), `${x}, ${z}`).toBe(false); }
    const [ax, az] = ENTRANCE.corner, [bx, bz] = ENTRANCE.along, l = Math.hypot(bx - ax, bz - az), door = [ax + ((bx - ax) * ENTRANCE.at) / l, az + ((bz - az) * ENTRANCE.at) / l]; expect(Math.min(...v.map(([x, , z]) => Math.hypot(x - door[0], z - door[1])))).toBeGreaterThan(6);
    const low = v.filter(([x, y, z]) => y - g(x, z) < 2); for (const r of rounds()) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; for (const [x, , z] of low) expect(near([a, b], x, z).d, `${x}, ${z}`).toBeGreaterThan(0.35); });
  });
});

describe('the ordinary houses of Grønland', () => {
  it('have fronts, measured heights and roofs, away from the tracks as well', () => {
    const here = houses.filter((b) => b.p[0] > 1850 && b.p[0] < 2450 && b.p[1] > 500 && b.p[1] < 900 && !OWN.some(([x, z]) => inside(x, z, b.p))), big = here.filter((b) => { let a = 0; for (let i = 0, n = b.p.length; i < n; i += 2) a += b.p[i] * b.p[(i + 3) % n] - b.p[(i + 2) % n] * b.p[i + 1]; return Math.abs(a) / 2 > 80; });
    expect(big.length).toBeGreaterThan(120); expect(big.filter((b) => b.f).length / big.length).toBeGreaterThan(0.85); expect(new Set(big.map((b) => b.h)).size).toBeGreaterThan(40);
  });
});
