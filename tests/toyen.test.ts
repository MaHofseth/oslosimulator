/** Tøyen: benches on Tøyen torg, and the fence round Botanisk hage, open where streets and paths go in. */
import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { near } from '../src/world/areas/gronland/street';
import { BOX, FENCE, HIGH, fence, rounds, square } from '../src/world/areas/toyen/plan';
import { inside } from '../src/world/index2d';
import { Mesher } from '../src/world/mesh';
import { bilinear } from '../src/world/terrain';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}`, 'utf8')) as T, net = read<NetworkData>('network.json'), SIZE = net.chunkSize, chunks = new Map<string, ChunkData>();
const chunk = (k: string): ChunkData | undefined => { if (!chunks.has(k) && existsSync(`public/map/chunks/${k}.json`)) chunks.set(k, read<ChunkData>(`chunks/${k}.json`)); return chunks.get(k); };
const g = (x: number, z: number): number => { const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), t = chunk(`${i}_${j}`)!.terrain; return bilinear(Float32Array.from(t.h, (v) => v / 100), t.n, SIZE, x - i * SIZE, z - j * SIZE); };
const all: ChunkData[] = []; for (let i = Math.floor(BOX[0] / SIZE); i <= Math.floor(BOX[2] / SIZE); i++) for (let j = Math.floor(BOX[1] / SIZE); j <= Math.floor(BOX[3] / SIZE); j++) { const c = chunk(`${i}_${j}`); if (c) all.push(c); }
const roads = all.flatMap((c) => c.roads), streets = roads.filter((r) => r.t === 'r');
const pairs = (p: number[]): [number, number][] => Array.from({ length: p.length / 2 }, (_, i): [number, number] => [p[2 * i], p[2 * i + 1]]);
const off = (x: number, z: number): number => Math.min(...streets.map((r) => near(pairs(r.p), x, z).d - r.w / 2));
const verts = (m: Mesher): [number, number, number][] => Array.from({ length: m.count }, (_, i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]);
const houses = all.flatMap((c) => c.buildings).filter((b) => b.k !== 2);

describe('Tøyen torg', () => {
  const to = new Mesher(0, 0), n = square(to, g), v = verts(to);
  it('has benches and planters on the square, on its ground, out of the streets and the houses', () => {
    expect(n).toBeGreaterThan(8);
    const torg = chunk('5_0')!.areas.find((a) => a.t === 'p' && inside(2660, 466, a.p))!.p;
    for (const [x, y, z] of v) { expect(inside(x, z, torg), `${x}, ${z}`).toBe(true); expect(off(x, z)).toBeGreaterThan(0.5); expect(y - g(x, z)).toBeGreaterThan(-0.35); expect(y - g(x, z)).toBeLessThan(1.2); } // feet and planters stand a little into the sloping ground
    for (const [x, , z] of v) expect(houses.some((b) => inside(x, z, b.p)), `${x}, ${z}`).toBe(false);
    expect(to.idx.length / 3).toBeLessThan(3000);
  });
  it('lets people walk its footways, out of the streets and clear of the benches', () => {
    for (const l of rounds()) for (const [x, z] of l) { expect(off(x, z), `${x}, ${z}`).toBeGreaterThan(0.4); expect(Math.min(...v.map((q) => Math.hypot(q[0] - x, q[2] - z)))).toBeGreaterThan(0.4); }
  });
});

describe('the fence round Botanisk hage', () => {
  const to = new Mesher(0, 0, true), run = fence(to, roads, g); let r = run.next(); while (!r.done) r = run.next(); const n = r.value, v = verts(to);
  it('goes round the garden on its ground, as high as a man', () => {
    expect(n).toBeGreaterThan(400);
    for (let i = 0; i < v.length; i += 4) { const [x, y, z] = v[i]; expect(Math.abs(y - g(x, z) + 0.05)).toBeLessThan(0.01); expect(v[i + 3][1] - y).toBeCloseTo(HIGH, 3); }
    expect(to.idx.length / 3).toBeLessThan(2 * 800);
  });
  it('is open where streets and paths go through it, and closed elsewhere', () => {
    const pieces = Array.from({ length: n }, (_, i) => [v[i * 4], v[i * 4 + 1]]);
    for (const r of roads) for (const [a, b] of pairs(r.p).map((q, i, l) => [l[i - 1], q]).slice(1)) for (const [p, q] of pieces) {
      const side = (o: number[], s: number[], t: number[]): number => (s[0] - o[0]) * (t[1] - o[1]) - (s[1] - o[1]) * (t[0] - o[0]), P = [p[0], p[2]], Q = [q[0], q[2]];
      expect(side(P, Q, a) * side(P, Q, b) < 0 && side(a, b, P) * side(a, b, Q) < 0, `fence across the street at ${a}`).toBe(false);
    }
    let length = 0; for (let i = 1; i < FENCE.length; i++) length += Math.hypot(FENCE[i][0] - FENCE[i - 1][0], FENCE[i][1] - FENCE[i - 1][1]);
    expect(pieces.reduce((s, [p, q]) => s + Math.hypot(q[0] - p[0], q[2] - p[2]), 0)).toBeGreaterThan(length * 0.85);
  });
});
