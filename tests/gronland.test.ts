/** Grønland: Politihuset, the church and the prison in place of the map's plain houses, and the stalls, the way down to the T-bane and the railing in the street. */
import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Walls } from '../src/car/walls';
import type { ChunkData, NetworkData } from '../src/map';
import { fengsel, footing, kirke, politihuset } from '../src/world/areas/gronland/buildings';
import { OWN as ENERHAUGEN } from '../src/world/areas/enerhaugen/plan';
import { OWN as LMEAST } from '../src/world/areas/lmeast/plan';
import { block, prism, spots, type Set } from '../src/world/areas/gronland/kit';
import { BOX, CHURCH, ENTRANCE, FENGSEL, KIRKE, OWN, POLITIHUSET } from '../src/world/areas/gronland/plan';
import { near, railing, rounds, shopfronts, stalls } from '../src/world/areas/gronland/street';
import { owned } from '../src/world/areas/own';
import { inside } from '../src/world/index2d';
import { Mesher } from '../src/world/mesh';
import { bilinear } from '../src/world/terrain';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}`, 'utf8')) as T, net = read<NetworkData>('network.json'), SIZE = net.chunkSize, chunks = new Map<string, ChunkData>();
const chunk = (k: string): ChunkData | undefined => { if (!chunks.has(k) && existsSync(`public/map/chunks/${k}.json`)) chunks.set(k, read<ChunkData>(`chunks/${k}.json`)); return chunks.get(k); };
const g = (x: number, z: number): number => { const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), t = chunk(`${i}_${j}`)!.terrain; return bilinear(Float32Array.from(t.h, (v) => v / 100), t.n, SIZE, x - i * SIZE, z - j * SIZE); };
const all: ChunkData[] = []; for (let i = Math.floor(BOX[0] / SIZE); i <= Math.floor(BOX[2] / SIZE); i++) for (let j = Math.floor(BOX[1] / SIZE); j <= Math.floor(BOX[3] / SIZE); j++) { const c = chunk(`${i}_${j}`); if (c) all.push(c); }
const find = (x: number, z: number): ChunkData['buildings'][number] => all.flatMap((c) => c.buildings).find((b) => inside(x, z, b.p))!;
const drain = (gen: Generator<void>): void => { while (!gen.next().done); };
const tris = (m: Mesher): number => m.idx.length / 3;
const verts = (m: Mesher, x0: number, z0: number): [number, number, number][] => Array.from({ length: m.count }, (_, i) => [m.pos[i * 3] + x0, m.pos[i * 3 + 1], m.pos[i * 3 + 2] + z0]);
const roads = all.flatMap((c) => c.roads).filter((r) => r.t === 'r'), road = (x: number, z: number): number => Math.min(...roads.map((r) => near(spots(r.p), x, z).d - r.w / 2));
const rails = net.edges.filter((e) => !e.tunnel && !e.third).flatMap((e) => e.y.map((_, i): [number, number] => [e.p[i * 2], e.p[i * 2 + 1]])).filter(([x, z]) => x > BOX[0] - 50 && x < BOX[2] + 50 && z > BOX[1] - 50 && z < BOX[3] + 50);

const houses = ([[POLITIHUSET, 'police'], [KIRKE, 'church'], [FENGSEL, 'prison']] as const).map(([spot, name]) => {
  const b = find(...spot), p = spots(b.p), set: Set = { wall: new Mesher(0, 0), glass: new Mesher(0, 0) };
  drain(name === 'police' ? politihuset(set, p, b.h, g) : name === 'church' ? kirke(set, p, g) : fengsel(set, p, b.h, g));
  return { name, b, p, set, ...footing(p, g), v: [...verts(set.wall, 0, 0), ...verts(set.glass, 0, 0)] };
});

describe('the houses of Grønland', () => {
  it('each take the place of one house of the map, and of no other', () => {
    for (const s of OWN) expect(all.flatMap((c) => c.buildings).filter((b) => inside(s[0], s[1], b.p)).length, `${s}`).toBe(1);
    const others = [...ENERHAUGEN, ...LMEAST].filter((s) => find(...s)).length; // those of areas/enerhaugen.ts and areas/lmeast.ts in the same chunks
    expect(all.flatMap((c) => c.buildings).filter((b) => owned(b.p)).length).toBe(OWN.length + others);
    expect(houses.find((h) => h.name === 'police')!.b.h).toBe(30);
  });
  it('are as high as they should be', () => {
    const top = (n: string): number => { const h = houses.find((q) => q.name === n)!; return Math.max(...h.v.map((q) => q[1])) - h.base; };
    expect(top('police')).toBeGreaterThan(29.5); expect(top('police')).toBeLessThan(31);
    expect(top('church')).toBeGreaterThan(55); expect(top('church')).toBeLessThan(60); // the spire
    expect(top('prison')).toBeGreaterThan(14); expect(top('prison')).toBeLessThan(16);
    for (const h of houses) for (const q of h.v) expect(q.every(Number.isFinite)).toBe(true);
  });
  it('stand on the ground all the way round, and keep within their outlines', () => {
    for (const h of houses) for (const [x, z] of h.p) {
      const low = Math.min(...h.v.filter((q) => Math.hypot(q[0] - x, q[2] - z) < 1).map((q) => q[1])); expect(low, `${h.name} at ${x}, ${z}`).toBeLessThan(g(x, z) - 0.1);
    }
    // Nothing more than the fins and the cornices stands out of an outline; the church tower is a little wider than the map has it.
    for (const h of houses) for (const [x, , z] of h.v) if (!inside(x, z, h.b.p)) { const d = Math.min(...h.p.map(([a, b], i) => { const [c, e] = h.p[(i + 1) % h.p.length]; return near([[a, b], [c, e]], x, z).d; })); expect(d, `${h.name} at ${x}, ${z}`).toBeLessThan(0.45); }
  });
  it('are solid to whoever walks or looks', () => {
    const walls = new Walls();
    for (const h of houses) { const pos: number[] = []; prism(pos, h.p, h.foot, h.base + 20); walls.addShape(h, pos, undefined, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
    const tower = new Mesher(0, 0), t = CHURCH.tower; block(tower, CHURCH.o, CHURCH.ux, CHURCH.uz, t[0], t[1], t[2], t[3], 0, 60, [0, 0, 0], false); expect(tris(tower)).toBe(8);
    for (const h of houses) {
      const [sx, sz] = OWN[houses.indexOf(h)], y = g(sx, sz) + 1;
      for (const [dx, dz] of [[60, 0], [-60, 0], [0, 60], [0, -60]]) expect(walls.clear(sx + dx, sz + dz, sx, sz, y), h.name).toBeLessThan(1);
    }
  });
  it('are cheap to draw', () => {
    const n = houses.reduce((a, h) => a + tris(h.set.wall) + tris(h.set.glass), 0);
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(16000);
    for (const h of houses) for (const [x, , z] of h.v) for (const [a, b] of rails) expect(Math.hypot(x - a, z - b)).toBeGreaterThan(3);
  });
});

describe('the street at Grønland', () => {
  const here = chunk('3_1')!, square = here.areas.find((a) => a.t === 'p' && inside(1900, 655, a.p))!.p, things = new Mesher(0, 0);
  const fronts = shopfronts(here.buildings, square), many = stalls(things, fronts, g), shops = things.count; const lengths = railing(things, here.areas.find((a) => a.t === 'w')?.p, here.roads, g);
  it('has greengrocers along Grønland and round the square, the way down to the T-bane, and a railing by the river', () => {
    expect(fronts.length).toBeGreaterThan(8); expect(many).toBeGreaterThan(20); expect(lengths).toBeGreaterThan(20);
    expect(square.length).toBeGreaterThan(20);
  });
  it('keeps out of the streets, and stands on the ground', () => {
    const v = verts(things, 0, 0);
    v.slice(0, shops).forEach(([x, y, z], i) => { if (i % 3) return; expect(road(x, z), `stall at ${x}, ${z}`).toBeGreaterThan(0.3); expect(y - g(x, z), `stall at ${x}, ${z}`).toBeGreaterThan(-0.3); expect(y - g(x, z)).toBeLessThan(3.8); });
    v.slice(shops).forEach(([x, , z], i) => { if (i % 3) return; expect(road(x, z), `at ${x}, ${z}`).toBeGreaterThan(0.5); });
    expect(tris(things)).toBeLessThan(24000);
    // The way down to the T-bane is kept free of stalls.
    const [ax, az] = ENTRANCE.corner, [bx, bz] = ENTRANCE.along, l = Math.hypot(bx - ax, bz - az), door = [ax + ((bx - ax) * ENTRANCE.at) / l, az + ((bz - az) * ENTRANCE.at) / l];
    expect(Math.min(...v.slice(0, shops).map(([x, , z]) => Math.hypot(x - door[0], z - door[1])))).toBeGreaterThan(ENTRANCE.wide / 2 + 0.5);
  });
  it('lets people walk the pavements without stepping into the street or through the stalls', () => {
    const r = rounds(); expect(r.length).toBe(3);
    const stands = verts(things, 0, 0).slice(0, shops).filter(([x, y, z]) => y - g(x, z) < 1.6); // the awnings are overhead
    for (const l of r) for (const [x, z] of l) expect(Math.min(...stands.map((q) => Math.hypot(q[0] - x, q[2] - z))), `${x}, ${z}`).toBeGreaterThan(0.3);
    for (const l of r) for (let i = 0; i < l.length; i++) { const [a, b] = [l[i], l[(i + 1) % l.length]]; for (let k = 0; k < 5; k++) { const x = a[0] + ((b[0] - a[0]) * k) / 5, z = a[1] + ((b[1] - a[1]) * k) / 5; expect(road(x, z), `${x}, ${z}`).toBeGreaterThan(0.4); } }
  });
});
