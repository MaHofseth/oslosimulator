import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ChunkData } from '../src/map';
import { Bogstad } from '../src/world/areas/bogstad';
import { OWN, at, manor } from '../src/world/areas/bogstad/house';
import { LAKES } from '../src/world/areas/bogstad/plan';
import { owned } from '../src/world/areas/own';
import { DECKS } from '../src/world/decks';
import { geometry } from '../src/world/decks/model';
import { inside } from '../src/world/index2d';
import { shore, shores, water } from '../src/world/lakes';
import { digging, land } from '../src/world/land';
import { Mesher } from '../src/world/mesh';
import { plainOf } from '../src/world/plain';
import { Cutting } from '../src/world/metro/cutting';
import { pave } from '../src/world/street/bed';
import { Terrain } from '../src/world/terrain';
import { net, place, walk } from './grounds';

type Road = ChunkData['roads'][number];
const SIZE = 500, chunks = new Map<string, ChunkData | undefined>();
const chunk = (i: number, j: number): ChunkData | undefined => { const k = `${i}_${j}`; if (!chunks.has(k)) { const f = `public/map/chunks/${k}.json`; chunks.set(k, existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as ChunkData) : undefined); } return chunks.get(k); };
const roadsAt = (x: number, z: number): Road[] => chunk(Math.floor(x / SIZE), Math.floor(z / SIZE))?.roads.filter((r) => r.t === 'r' && r.h) ?? [];
/** The road with a bed of its own nearest to a place: how far off, and how high there. */
function bed(x: number, z: number): { d: number; y: number } | undefined {
  let best: { d: number; y: number } | undefined;
  for (const r of roadsAt(x, z)) for (let i = 2, s = 0; i < r.p.length; i += 2) {
    const ux = r.p[i] - r.p[i - 2], uz = r.p[i + 1] - r.p[i - 1], l = Math.hypot(ux, uz), t = Math.max(0, Math.min(1, ((x - r.p[i - 2]) * ux + (z - r.p[i - 1]) * uz) / (l * l || 1))), d = Math.hypot(r.p[i - 2] + ux * t - x, r.p[i - 1] + uz * t - z);
    if (!best || d < best.d) { const h = r.h!, m = (s + l * t) * 10; let q = 0; while (q + 4 < h.length && h[q + 2] < m) q += 2; const a = h[q], b = h[q + 2] ?? a, f = b > a ? Math.max(0, Math.min(1, (m - a) / (b - a))) : 0; best = { d, y: (h[q + 1] + ((h[q + 3] ?? h[q + 1]) - h[q + 1]) * f) / 100 }; }
    s += l;
  }
  return best;
}
/** Whether an open line of the metro is within some metres: there are decks there, with levels of their own. */
const metro = (x: number, z: number): boolean => net.edges.some((e) => { if (!e.tunnel) for (let i = 0; i < e.p.length; i += 2) if (Math.hypot(e.p[i] - x, e.p[i + 1] - z) < 14) return true; return false; });
const truth = (JSON.parse(readFileSync('tests/ground/bogstad-dtm1.json', 'utf8')) as { road: number[] }).road, spots = Array.from({ length: truth.length / 3 }, (_, i) => truth.slice(3 * i, 3 * i + 3) as [number, number, number]);

describe('the road from Vækerø through Røa to Bogstad', () => {
  it('is a street with a bed of its own all the way, as high as Kartverket has it', () => {
    const off: number[] = [];
    for (const [x, z, y] of spots) { const b = bed(x, z); expect(b?.d ?? 99, `${x}, ${z}`).toBeLessThan(3); off.push(Math.abs(b!.y - y)); expect(off[off.length - 1], `${x}, ${z}`).toBeLessThan(0.5); }
    expect(spots.length).toBeGreaterThan(400); expect(off.sort((a, b) => a - b)[off.length >> 1]).toBeLessThan(0.1);
  });
  it('can be driven without a gap from Vækerø to the manor', () => {
    const cells = new Map<string, [number, number][]>(), key = (x: number, z: number): string => `${Math.floor(x / 6)},${Math.floor(z / 6)}`;
    for (let i = -13; i <= -9; i++) for (let j = -14; j <= 0; j++) for (const r of chunk(i, j)?.roads.filter((q) => q.t === 'r' && q.h) ?? []) for (let k = 2; k < r.p.length; k += 2) { const l = Math.hypot(r.p[k] - r.p[k - 2], r.p[k + 1] - r.p[k - 1]), n = Math.ceil(l / 3) || 1; for (let q = 0; q <= n; q++) { const p: [number, number] = [r.p[k - 2] + ((r.p[k] - r.p[k - 2]) * q) / n, r.p[k - 1] + ((r.p[k + 1] - r.p[k - 1]) * q) / n], c = key(...p); if (!cells.has(c)) cells.set(c, []); cells.get(c)!.push(p); } }
    const seen = new Set([key(-4069, 196)]), todo = [...seen]; expect(cells.has(todo[0])).toBe(true);
    while (todo.length) { const [a, b] = todo.pop()!.split(',').map(Number); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const c = `${a + u},${b + v}`; if (cells.has(c) && !seen.has(c)) { seen.add(c); todo.push(c); } } }
    expect(seen.has(key(-5791.1, -6449.2))).toBe(true);
  });
  it('lies in the game as it is on the map: no step, no fold and no dip along its middle', async () => {
    const before = globalThis.fetch; globalThis.fetch = (async (u: string) => { const f = `public/${u}`; return existsSync(f) ? { ok: true, json: async () => JSON.parse(readFileSync(f, 'utf8')) } : { ok: false, status: 404 }; }) as unknown as typeof fetch;
    const terrain = new Terrain(net, ''), had = new Set(net.chunks); for (let i = -14; i <= -8; i++) for (let j = -15; j <= 1; j++) if (had.has(`${i}_${j}`)) await terrain.load(`${i}_${j}`); globalThis.fetch = before;
    pave(net, (k) => terrain.cells.get(k)?.data?.roads); const cutting = new Cutting(net); digging((x, z) => cutting.floor(x, z), cutting.under?.bind(cutting));
    const level = (x: number, z: number): number => land(x, z, terrain.drawn(x, z) ?? NaN), off: number[] = [], bad: string[] = [], ramps: string[] = [];
    for (let i = 1; i < spots.length; i++) {
      const [ax, az, ay] = spots[i - 1], [bx, bz] = spots[i], l = Math.hypot(bx - ax, bz - az); if (l > 25 || az > 180 || bz > 180 || metro(ax, az)) continue; // the next piece of road, or where a line crosses it
      const d = level(ax, az) - ay; off.push(Math.abs(d)); if (!(Math.abs(d) <= 0.5)) bad.push(`${ax}, ${az}: ${d.toFixed(2)} off`);
      const n = Math.round(l), ys = Array.from({ length: n + 1 }, (_, k) => level(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n)); for (let k = 1; k < ys.length; k++) { const by = Math.abs(ys[k] - ys[k - 1]); if (by > 0.15) (by > 0.3 ? bad : ramps).push(`${Math.round(ax + ((bx - ax) * k) / n)}, ${Math.round(az + ((bz - az) * k) / n)}: ${(ys[k] - ys[k - 1]).toFixed(2)} in a metre`); }
      for (let k = 4; k + 4 < ys.length; k++) if (Math.abs(ys[k + 4] - 2 * ys[k] + ys[k - 4]) > 0.4) bad.push(`${Math.round(ax + ((bx - ax) * k) / n)}, ${Math.round(az + ((bz - az) * k) / n)}: fold`);
    }
    expect(off.length).toBeGreaterThan(400); expect(bad).toEqual([]); expect(ramps.length, ramps.join('; ')).toBeLessThan(6); // where a level street meets it on a slope
  }, 60_000);
  it('runs on over the motorway at Vækerø without a dip, on a deck as high as the laser saw it', () => {
    const d = DECKS.find((q) => /^Vækerøveien at -40\d\d, 2\d\d$/.test(q.plan.name))!, last = d.at(d.length), way = last.z < d.at(0).z ? 1 : -1, end = way > 0 ? last : d.at(0), road = bed(end.x, end.z)!;
    expect(end.y).toBeGreaterThan(21.85); expect(end.y).toBeLessThan(22.4); expect(road.d).toBeLessThan(1); expect(Math.abs(road.y - end.y)).toBeLessThan(0.15);
    let top = -Infinity, dip = 0; for (let s = 0; s <= d.length; s++) { const { y } = d.at(way > 0 ? s : d.length - s); top = Math.max(top, y); dip = Math.max(dip, top - y); } expect(dip).toBeLessThan(0.2);
  });
  it('has yellow lines as far as the manor', () => { for (const [i, j] of [[-10, -9], [-11, -11], [-11, -12], [-12, -13]]) expect(chunk(i, j)?.marks?.yellow?.length ?? 0, `${i}_${j}`).toBeGreaterThan(40); });
});

describe('Bogstadvannet and the smaller waters', () => {
  it('lie at the levels Kartverket measured', () => { expect(LAKES.map((l) => l.name)).toContain('Bogstadvannet'); expect(LAKES[0].y).toBeCloseTo(144.75, 1); expect(LAKES[1].y).toBeCloseTo(177, 1); });
  it('are covered with water from shore to shore, in few pieces and none twice', () => {
    for (const l of LAKES) {
      const xs = l.p.filter((_, i) => !(i % 2)), zs = l.p.filter((_, i) => i % 2), all: number[][] = []; for (let i = Math.floor(Math.min(...xs) / SIZE); i <= Math.floor(Math.max(...xs) / SIZE); i++) for (let j = Math.floor(Math.min(...zs) / SIZE); j <= Math.floor(Math.max(...zs) / SIZE); j++) { const w = water(i * SIZE, j * SIZE, SIZE); expect(w.length).toBeLessThan(160); all.push(...w.filter((q) => q[4] === l.y)); }
      const over = (x: number, z: number): number => all.filter((q) => x >= q[0] && x < q[2] && z >= q[1] && z < q[3]).length;
      for (let x = Math.min(...xs) + 1; x < Math.max(...xs); x += 17) for (let z = Math.min(...zs) + 1; z < Math.max(...zs); z += 17) if (inside(x, z, l.p as number[])) expect(over(x, z), `${l.name} ${x}, ${z}`).toBe(1);
      expect(shore(l.p)).toBe(true);
    }
    expect(water(0, 0, SIZE)).toEqual([]);
  });
  it('have a bed under them and a shore over them', async () => {
    const t = await place([-7300, -6950, -5000, -3800]); let low = 0, all = 0;
    for (const { p, y, name } of LAKES) for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, l = Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]); if (l < 8 || (name !== 'Bogstadvannet' && l < 15)) continue; const nx = (p[j + 1] - p[i + 1]) / l, nz = -(p[j] - p[i]) / l, mx = (p[i] + p[j]) / 2, mz = (p[i + 1] + p[j + 1]) / 2, s = inside(mx + nx * 2, mz + nz * 2, p as number[]) ? -1 : 1, out = [mx + nx * s * 13, mz + nz * s * 13] as const; if (inside(...out, p as number[])) continue; all++; if (t.plain(...out) < y) low++; }
    expect(all).toBeGreaterThan(100); expect(low / all).toBeLessThan(0.05); // but where a stream runs in or out
    for (const [x, z] of [[-6300, -5700], [-5900, -5500], [-6500, -6200]]) if (inside(x, z, LAKES[0].p as number[])) expect(t.plain(x, z)).toBeLessThan(LAKES[0].y - 1);
  });
  it('let nobody walk out on them', async () => {
    const t = await place([-5900, -6000, -5700, -5700]), walls = shores(); expect(walls.every((w) => w.length % 9 === 0 && w.length > 0)).toBe(true);
    const from = at(28, -40), end = walk([from, [-5850, -5600]], t.g, walls, []); expect(end.done).toBe(false); expect(inside(...(end.at as [number, number]), LAKES[0].p as number[])).toBe(false); expect(t.g(...(end.at as [number, number]))).toBeGreaterThan(LAKES[0].y - 0.6);
  }, 30_000);
});

describe('the manor of Bogstad', () => {
  const set = { wall: new Mesher(-5700, -5900), glass: new Mesher(-5700, -5900) }, walls: number[] = []; beforeAll(() => { for (const _ of manor(set, walls)); });
  it('is as high as the laser saw it, with sound corners', () => {
    const p = [...geometry(set.wall.part()!).attributes.position.array], ys = p.filter((_, i) => i % 3 === 1), top = ys.reduce((a, y) => Math.max(a, y), 0);
    expect(p.every(Number.isFinite)).toBe(true); expect(top).toBeGreaterThan(179); expect(top).toBeLessThan(183); expect(p.length / 3).toBeLessThan(40_000); expect(walls.length).toBeGreaterThan(300);
  });
  it('and its pavilions take the place of one house of the map each', () => {
    for (const spot of OWN) { const [i, j] = spot.map((v) => Math.floor(v / SIZE)), c = chunk(i, j)!, near = [...c.buildings, ...plainOf(c, i * SIZE, j * SIZE).buildings].filter((h) => inside(...spot, h.p)); expect(near, `${spot}`).toHaveLength(1); expect(owned(near[0].p)).toBe(true); }
  });
  it('is made in small pieces, and its shores are solid from the start', () => { const a = new Bogstad(); expect(a.solids.length).toBeGreaterThan(5); a.finish(); expect(a.group.children).toHaveLength(2); expect(a.took).toBeLessThan(200); });
  it('has its chunks on the map', () => { for (const k of ['-12_-12', '-12_-13', '-11_-11', '-13_-12', '-14_-13']) expect(net.chunks, k).toContain(k); });
});
