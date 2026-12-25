/** Youngstorget and Torggata: Folkets Hus and Basarene, the square with its market, and the street with its beds. */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Walls } from '../src/car/walls';
import type { ChunkData, NetworkData } from '../src/map';
import { near } from '../src/world/areas/gronland/street';
import { prism, spots } from '../src/world/areas/gronland/kit';
import { owned } from '../src/world/areas/own';
import { patches } from '../src/world/areas/youngstorget';
import { basarOutline, basarTop, basarene, folketsHus, kongress, slabOf, type Sets } from '../src/world/areas/youngstorget/houses';
import type { Kit } from '../src/world/areas/youngstorget/kit';
import { ACROSS, BASAR, BLOCKS, BOX, FOLKETS_HUS, FOUNTAIN, KONGRESS, MOLLER, OWN, PLAZA, STREET, at, local } from '../src/world/areas/youngstorget/plan';
import { fountain, market, monuments, serving, squareRounds } from '../src/world/areas/youngstorget/square';
import { along, beds, place, plant, streetRounds } from '../src/world/areas/youngstorget/torggata';
import { drape } from '../src/world/areas/bislett/kit';
import { inside } from '../src/world/index2d';
import { Mesher } from '../src/world/mesh';
import { bilinear, faceted } from '../src/world/terrain';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}`, 'utf8')) as T, net = read<NetworkData>('network.json'), SIZE = net.chunkSize, chunks = new Map<string, ChunkData>();
const chunk = (k: string): ChunkData | undefined => { if (!chunks.has(k) && existsSync(`public/map/chunks/${k}.json`)) chunks.set(k, read<ChunkData>(`chunks/${k}.json`)); return chunks.get(k); };
const heights = (x: number, z: number): [Float32Array, number, number, number] => { const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), t = chunk(`${i}_${j}`)!.terrain; return [Float32Array.from(t.h, (v) => v / 100), t.n, x - i * SIZE, z - j * SIZE]; };
const g = (x: number, z: number): number => { const [h, n, a, b] = heights(x, z); return bilinear(h, n, SIZE, a, b); };
const drawn = (x: number, z: number): number => { const [h, n, a, b] = heights(x, z); return faceted(h, n, SIZE, a, b); };
const all: ChunkData[] = []; for (let i = Math.floor(BOX[0] / SIZE); i <= Math.floor(BOX[2] / SIZE); i++) for (let j = Math.floor(BOX[1] / SIZE); j <= Math.floor(BOX[3] / SIZE); j++) { const c = chunk(`${i}_${j}`); if (c) all.push(c); }
const houses = all.flatMap((c) => c.buildings), find = (x: number, z: number): ChunkData['buildings'][number] => houses.find((b) => inside(x, z, b.p))!;
const drain = <T>(gen: Generator<void, T>): T => { for (;;) { const r = gen.next(); if (r.done) return r.value; } };
const tris = (m: Mesher): number => m.idx.length / 3;
const verts = (m: Mesher): [number, number, number][] => Array.from({ length: m.count }, (_, i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]);
const roads = all.flatMap((c) => c.roads).filter((r) => r.t === 'r'), road = (x: number, z: number): number => Math.min(...roads.map((r) => near(spots(r.p), x, z).d - r.w / 2));
const rails = net.edges.filter((e) => !e.tunnel && !e.third).flatMap((e) => e.y.map((_, i): [number, number] => [e.p[i * 2], e.p[i * 2 + 1]])).filter(([x, z]) => x > BOX[0] - 50 && x < BOX[2] + 50 && z > BOX[1] - 50 && z < BOX[3] + 50);
const sets = (): Sets => ({ wall: new Mesher(0, 0), glass: new Mesher(0, 0), sign: new Mesher(0, 0, true) });

const hus = find(...FOLKETS_HUS), hall = find(...KONGRESS), built = { hus: sets(), hall: sets(), basar: sets() };
drain(folketsHus(built.hus, spots(hus.p), hus.h, g)); drain(kongress(built.hall, spots(hall.p), hall.h, g)); drain(basarene(built.basar, g));
const mean = (p: number[]): number => { const s = spots(p); return s.reduce((a, q) => a + g(...q), 0) / s.length; };

describe('the houses of Youngstorget', () => {
  it('take the place of Folkets Hus and its congress hall, and of no other house of the map', () => {
    for (const s of OWN) expect(houses.filter((b) => inside(s[0], s[1], b.p)).length, `${s}`).toBe(1);
    expect(houses.filter((b) => owned(b.p) && b.p.some((v, i) => i % 2 === 0 && v > BOX[0] && v < BOX[2] && b.p[i + 1] > BOX[1] && b.p[i + 1] < BOX[3])).length).toBe(OWN.length);
    expect(hus.h).toBeCloseTo(40.8, 1); expect(hall.h).toBeCloseTo(24.3, 1);
  });
  it('are as high as the map has them, and Basarene stand under Møllergata', () => {
    const top = (s: Sets): number => Math.max(...verts(s.wall).map((v) => v[1]));
    expect(top(built.hus) - mean(hus.p)).toBeGreaterThan(41); expect(top(built.hus) - mean(hus.p)).toBeLessThan(44.5); // the plant room on the roof
    expect(top(built.hall) - mean(hall.p)).toBeGreaterThan(24.3); expect(top(built.hall) - mean(hall.p)).toBeLessThan(25.5);
    for (const s of Object.values(built)) for (const v of [...verts(s.wall), ...verts(s.glass), ...verts(s.sign)]) expect(v.every(Number.isFinite)).toBe(true);
    // The parapet stands a little over Møllergata's pavement all along, and each arch is a door's height at least.
    for (let t = BASAR.t0 + 1; t < BASAR.t1; t += 2) {
      const back = g(...at(MOLLER, t, BASAR.back)), front = g(...at(MOLLER, t, BASAR.front)), y = basarTop(g, t);
      expect(y - back, `at ${t}`).toBeGreaterThan(1); expect(y - back).toBeLessThan(1.6);
      expect(y - front, `front at ${t}`).toBeGreaterThan(2.9);
    }
  });
  it('stand on the ground all the way round, and keep within their outlines', () => {
    for (const [b, s, out] of [[hus, built.hus, 2.45], [hall, built.hall, 0.1]] as const) {
      const p = spots(b.p), v = [...verts(s.wall), ...verts(s.glass)];
      for (const [x, z] of p) { const low = Math.min(...v.filter((q) => Math.hypot(q[0] - x, q[2] - z) < 1).map((q) => q[1])); expect(low, `${x}, ${z}`).toBeLessThan(g(x, z) - 0.1); }
      for (const [x, , z] of v) if (!inside(x, z, b.p)) { const d = Math.min(...p.map((a, i) => near([a, p[(i + 1) % p.length]], x, z).d)); expect(d, `${x}, ${z}`).toBeLessThan(out); }
    }
    const v = [...verts(built.basar.wall), ...verts(built.basar.glass)];
    for (const [x, y, z] of v) { const [t, d] = local(MOLLER, [x, z]); expect(t).toBeGreaterThan(BASAR.t0 - 0.3); expect(t).toBeLessThan(BASAR.t1 + 0.3); expect(d).toBeGreaterThan(BASAR.front - 0.4); expect(d).toBeLessThan(BASAR.back + 0.2); expect(y).toBeGreaterThan(Math.min(...basarOutline().map((q) => g(...q))) - 1.01); }
    for (const [x, z] of basarOutline()) expect(Math.min(...v.filter((q) => Math.hypot(q[0] - x, q[2] - z) < 1).map((q) => q[1]))).toBeLessThan(g(x, z) - 0.1);
    // Basarene take no house of the map's place, and keep off Møllergata.
    for (const [x, z] of basarOutline()) expect(houses.some((b) => inside(x, z, b.p))).toBe(false);
    for (const [x, , z] of v) expect(road(x, z), `${x}, ${z}`).toBeGreaterThan(0.5);
  });
  it('have the slab of Folkets Hus along Youngs gate, looking at the square', () => {
    const s = slabOf(spots(hus.p)), [t, d] = local(ACROSS, [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2]);
    expect(d).toBeLessThan(-35); expect(t).toBeGreaterThan(40); expect(t).toBeLessThan(110);
    for (const [x, z] of s) expect(inside(x, z, hus.p) || Math.min(...spots(hus.p).map((a, i, p) => near([a, p[(i + 1) % p.length]], x, z).d)) < 0.1).toBe(true);
    expect(tris(built.hus.sign)).toBe(2);
  });
  it('are solid to whoever walks or looks', () => {
    const walls = new Walls();
    for (const [b, p] of [[hus, spots(hus.p)], [hall, spots(hall.p)], [built.basar, basarOutline()]] as const) { const pos: number[] = []; prism(pos, p, 0, 60); walls.addShape(b, pos, undefined, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
    for (const [sx, sz] of [FOLKETS_HUS, KONGRESS, at(MOLLER, 30, (BASAR.back + BASAR.front) / 2)]) for (const [dx, dz] of [[60, 0], [-60, 0], [0, 60], [0, -60]]) expect(walls.clear(sx + dx, sz + dz, sx, sz, g(sx, sz) + 1)).toBeLessThan(1);
  });
  it('are cheap to draw', () => {
    const n = Object.values(built).reduce((a, s) => a + tris(s.wall) + tris(s.glass) + tris(s.sign), 0);
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(20000);
  });
});

describe('the square and the street', () => {
  const kit: Kit = { things: new Mesher(0, 0), glass: new Mesher(0, 0), crowns: new Mesher(0, 0), hard: [] }, mapped: [number, number][] = [];
  const here = chunk('2_0')!; for (let i = 0; i + 1 < here.trees.length; i += 2) mapped.push([here.trees[i], here.trees[i + 1]]);
  fountain(kit, g); monuments(kit, g); const square = kit.things.count, stalls = drain(market(kit, g)), stalled = kit.things.count, tables = drain(serving(kit, g)), served = kit.things.count, trees = drain(plant(kit, g, mapped));
  const v = verts(kit.things);
  it('has a market, tables outdoors, the fountain, and beds with trees along Torggata', () => {
    expect(stalls).toBeGreaterThan(14); expect(tables).toBeGreaterThan(20); expect(beds().length).toBeGreaterThan(20);
    expect(trees).toBeGreaterThan(15); expect(trees).toBeLessThan(beds().length); // some beds have the map's trees in them
    expect(kit.hard.length / 18).toBeGreaterThan(stalls * 4 + beds().length * 4);
  });
  it('keeps out of the streets with cars and away from the rails, and stands on the ground', () => {
    v.forEach(([x, y, z], i) => { if (i % 5) return; expect(road(x, z), `at ${x}, ${z}`).toBeGreaterThan(0.3); expect(y - g(x, z), `at ${x}, ${z}`).toBeGreaterThan(-0.75); expect(y - g(x, z), `at ${x}, ${z}`).toBeLessThan(7.5); });
    expect(Math.min(...v.map(([x, , z]) => Math.min(...rails.map(([a, b]) => Math.hypot(x - a, z - b)))))).toBeGreaterThan(3);
    // Stalls and tables on the square, not under the houses round it.
    for (const [x, , z] of v.slice(square, served)) { expect(inside(x, z, PLAZA.flat() as number[]), `${x}, ${z}`).toBe(true); expect(houses.some((b) => inside(x, z, b.p)), `${x}, ${z}`).toBe(false); }
    void stalled;
  });
  it('keeps the beds beside the lane of Torggata, and Torggata free of cars', () => {
    for (const [x, , z] of v.slice(served)) { const [, d] = place(x, z); expect(d, `${x}, ${z}`).toBeGreaterThan(STREET.beds[0] - 0.05); expect(d).toBeLessThan(STREET.lane[0] + 1.6); }
    for (const [s0, s1] of BLOCKS) for (let s = s0; s <= s1; s += 2) { const q = along(s); expect(road(q.x, q.z), `${s}`).toBeGreaterThan(1.5); }
  });

  it('finds its way back from a spot to where it is along Torggata', () => {
    for (let s = 1; s < 370; s += 7) for (const d of [STREET.sides[0], -0.5, STREET.sides[1]]) { const q = along(s, d), [s1, d1] = place(q.x, q.z); expect(Math.abs(s1 - s), `${s} ${d}`).toBeLessThan(0.6); expect(Math.abs(d1 - d), `${s} ${d}`).toBeLessThan(0.6); }
  });
  it('lets people walk without going through houses, stalls, tables or beds', () => {
    const low = v.filter(([x, y, z]) => y - g(x, z) < 1.2); // parasols and roofs are overhead
    for (const r of [...squareRounds(), ...streetRounds()]) for (let i = 0; i < r.length; i++) {
      const stands = low.filter(([x, , z]) => r.some(([a, b]) => Math.abs(a - x) < 12 && Math.abs(b - z) < 12));
      const [a, b] = [r[i], r[(i + 1) % r.length]];
      for (let k = 0; k < 4; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / 4, z = a[1] + ((b[1] - a[1]) * k) / 4;
        expect(houses.some((h) => inside(x, z, h.p) && !owned(h.p)), `${x}, ${z}`).toBe(false);
        expect(Math.min(...stands.map((q) => Math.hypot(q[0] - x, q[2] - z))), `${x}, ${z}`).toBeGreaterThan(0.35);
        expect(Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z)).toBeGreaterThan(FOUNTAIN.r + 0.5);
      }
    }
  });
  it('is paved right on the ground', () => {
    const { setts, slabs } = patches(), lay = (x: number, z: number): number => g(x, z) + 0.03;
    for (const list of [setts, slabs]) {
      const geo = drape(lay, list.map((p) => ({ p: p.map(([x, z]): [number, number] => [x, z]), css: '#ffffff' })), 3), p = geo.getAttribute('position');
      expect(p.count).toBeGreaterThan(100);
      for (let i = 0; i < p.count; i += 3) expect(Math.abs(p.getY(i) - drawn(p.getX(i), p.getZ(i)) - 0.03), `${p.getX(i)}, ${p.getZ(i)}`).toBeLessThan(0.01);
    }
  });
  it('is cheap to draw', () => {
    const n = tris(kit.things) + tris(kit.glass) + tris(kit.crowns);
    expect(n).toBeLessThan(45000);
  });
});
