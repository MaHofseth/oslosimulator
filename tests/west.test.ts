import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { ChunkData, NetworkData } from '../src/map';
import { buildings } from '../src/world/buildings';
import { hedges } from '../src/world/gardens';
import { Mesher } from '../src/world/mesh';
import { Brush, facing, ring, sides } from '../src/world/west/brush';
import { MODELS, standing, type House } from '../src/world/west/models';
import { layout } from '../src/world/stops/layout';

const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData, size = net.chunkSize;
const chunks = new Map(readdirSync('public/map/chunks').map((f) => [f.slice(0, -5), JSON.parse(readFileSync(`public/map/chunks/${f}`, 'utf8')) as ChunkData]));
/** Every metre of a track. */
const metres = (e: NetworkData['edges'][number]): [number, number][] => { const r: [number, number][] = []; for (let i = 2; i < e.p.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(e.p[i] - e.p[i - 2], e.p[i + 1] - e.p[i - 1]))); for (let k = 0; k < n; k++) r.push([e.p[i - 2] + ((e.p[i] - e.p[i - 2]) * k) / n, e.p[i - 1] + ((e.p[i + 1] - e.p[i - 1]) * k) / n]); } return r; };
const rails = net.edges.flatMap(metres).filter(([x]) => x < -900);
/** By squares of 20 m, looked through in rings outwards until nothing nearer can come. */
const squares = new Map<string, [number, number][]>(); for (const p of rails) { const k = `${Math.floor(p[0] / 20)}_${Math.floor(p[1] / 20)}`, l = squares.get(k); if (l) l.push(p); else squares.set(k, [p]); }
const gap = (x: number, z: number): number => {
  const i = Math.floor(x / 20), j = Math.floor(z / 20); let m = 1e9;
  for (let r = 0; r < 1500 && (r - 1) * 20 < Math.sqrt(m); r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b += Math.abs(a) === r ? 1 : 2 * r || 1) for (const [u, v] of squares.get(`${i + a}_${j + b}`) ?? []) m = Math.min(m, (u - x) ** 2 + (v - z) ** 2);
  return Math.sqrt(m);
};
/** The same, to the trams' track only: the metro's (third rail) runs past houses that are not line 13's, along Røabanen. */
const trams = net.edges.filter((e) => !e.third).flatMap(metres).filter(([x]) => x < -900);
const tramGap = (x: number, z: number): number => { let m = 1e9; for (const [a, b] of trams) m = Math.min(m, (a - x) ** 2 + (b - z) ** 2); return Math.sqrt(m); };
const Y = 10, all = standing(net), drawn = all.map((s) => { const out = new Mesher(s.x, s.z, true), houses: House[] = []; s.model.make(new Brush(out, () => Y), s.p, houses); return { ...s, out, houses }; });

describe('line 13 west of Solli', () => {
  it('finds every house it draws by hand in the map', () => {
    expect(all).toHaveLength(MODELS.reduce((n, m) => n + (m.ways?.length ?? 1), 0));
    expect((net.landmarks ?? []).filter((l) => l.id.startsWith('ws-'))).toHaveLength(MODELS.flatMap((m) => m.ways ?? []).length);
  });
  it('keeps its models off the tracks, and light to draw', () => {
    let triangles = 0;
    for (const { out, houses, x, z, model } of drawn) {
      const { pos, idx } = out; triangles += idx.length / 3;
      for (const b of houses) for (let i = 0; i < b.p.length; i += 2) expect(gap(b.p[i], b.p[i + 1]), `${model.ways}`).toBeGreaterThan(2);
      const seen = new Set<string>(); for (let i = 0; i < pos.length; i += 3) { if (pos[i + 1] > Y + 5) continue; const key = `${pos[i].toFixed(0)} ${pos[i + 2].toFixed(0)}`; if (seen.has(key)) continue; seen.add(key); expect(gap(pos[i] + x, pos[i + 2] + z), `${model.ways ?? model.at}`).toBeGreaterThan(2); }
      for (const v of pos) expect(Number.isFinite(v)).toBe(true);
    }
    expect(triangles).toBeGreaterThan(3000); expect(triangles).toBeLessThan(16000);
  });
  it('has the towers of Skøyen at their heights', () => {
    const top = (way: number): number => { const d = drawn.find((s) => s.model.ways?.includes(way) && s.p.length)!; let h = 0; for (let i = 1; i < d.out.pos.length; i += 3) h = Math.max(h, d.out.pos[i] - Y); return h; };
    expect(top(881429738)).toBeCloseTo(65, 0); expect(top(88600736)).toBeGreaterThan(45); expect(top(88600724)).toBeGreaterThan(23);
  });
  it('draws walls that look outwards', () => {
    const p = ring([[0, 0], [10, 0], [10, 6], [0, 6]]), b = new Mesher(0, 0, true); new Brush(b, () => 0).bare(p, 0, 3, '#ffffff');
    for (let i = 0; i < b.pos.length; i += 3) expect((b.pos[i] - 5) * b.nor[(i / 3) * 4] + (b.pos[i + 2] - 3) * b.nor[(i / 3) * 4 + 2]).toBeGreaterThan(0);
    expect(sides(p)).toHaveLength(4); expect(facing(p, 5, 20).nz).toBeCloseTo(1);
  });
  it('knows the height and the front of most houses along the line, and windows on them', () => {
    const near = [...chunks.values()].flatMap((c) => c.buildings).filter((b) => b.p[0] < -900 && b.p[0] > -5700 && tramGap(b.p[0], b.p[1]) < 60 && b.h > 4.4); expect(near.length).toBeGreaterThan(350); expect(near.filter((b) => b.f).length / near.length).toBeGreaterThan(0.6);
    const c = chunks.get('-8_-2')!, parts = buildings(c.buildings, -4000, -1000, size, () => Y, () => false); expect(parts.length).toBeGreaterThan(0);
  });
  it('has hedges and fences between the gardens and the rails, none of them on the rails', () => {
    const list = [...chunks.entries()].filter(([k]) => { const i = Number(k.split('_')[0]); return i < -2 && i > -13; }).flatMap(([, c]) => c.hedges ?? []); expect(list.length).toBeGreaterThan(90); expect(new Set(list.map((h) => h.k ?? 0)).size).toBeGreaterThan(2);
    for (const h of list) { const part = hedges([h], -1e4, -1e4, 2e4, { height: () => Y, street: () => false, house: () => false, rails: gap, platform: () => 99 }); for (let i = 0; i < (part?.pos.length ?? 0); i += 3) expect(gap(part!.pos[i] - 1e4, part!.pos[i + 2] - 1e4), `${h.p.slice(0, 2)}`).toBeGreaterThan(1.7); }
  });
});

describe('places a little off the lines', () => {
  const of = (way: number) => drawn.find((s) => s.model.ways?.includes(way))!, corners = (d: (typeof drawn)[number]): [number, number, number][] => Array.from({ length: d.out.pos.length / 3 }, (_, i) => [d.out.pos[i * 3] + d.x, d.out.pos[i * 3 + 1] - Y, d.out.pos[i * 3 + 2] + d.z]);
  it('has the tower of Ullern kirke in the middle of its cross, under a pyramid', () => {
    const c = corners(of(92720810)), high = Math.max(...c.map((p) => p[1])), roof = c.filter((p) => Math.abs(p[1] - 35.5) < 0.1); expect(high).toBeGreaterThan(37); expect(high).toBeLessThan(41);
    expect(roof.length).toBeGreaterThan(3); for (const [x, , z] of roof) expect(Math.hypot(x + 4099.8, z + 800.1)).toBeLessThan(0.5);
    for (const [x, , z] of c) { expect(x).toBeGreaterThan(-4123); expect(x).toBeLessThan(-4081); expect(z).toBeGreaterThan(-814.5); expect(z).toBeLessThan(-786); }
  });
  it('has the offices of CC Vest over its long low roof, and a red sign', () => {
    const d = of(1559924298), c = corners(d), top = Math.max(...c.map((p) => p[1])); expect(top).toBeGreaterThan(20); expect(top).toBeLessThan(24);
    for (const [x, y, z] of c) if (y > 8) { expect(x).toBeLessThan(-5181); expect(z).toBeLessThan(24); }
    let red = 0; for (let i = 0; i < d.out.col.length; i += 4) if (d.out.col[i] > 110 && d.out.col[i + 1] < 30) red++; expect(red).toBeGreaterThan(8);
  });
  it('holds the gardens of Trondheimsveien with granite, between the pavement and the houses', () => {
    const walls = drawn.filter((d) => d.x > 2000), tram = net.edges.flatMap((e) => { const r: [number, number][] = []; for (let i = 0; i < e.p.length; i += 2) if (Math.abs(e.p[i] - 2830) < 60 && Math.abs(e.p[i + 1] + 1400) < 250) r.push([e.p[i], e.p[i + 1]]); return r; }); expect(walls).toHaveLength(2); expect(tram.length).toBeGreaterThan(20);
    for (const w of walls) for (const [x, y, z] of corners(w)) { expect(y).toBeGreaterThan(-0.7); expect(y).toBeLessThan(3.6); const i = tram.reduce((a, p, k) => (Math.abs(p[1] - z) < Math.abs(tram[a][1] - z) ? k : a), 0); expect(x - tram[i][0]).toBeGreaterThan(4.5); }
  });
  it('lets snow lie on the sides of hedges, as on trees, but not on those of walls', () => {
    const open = { height: () => Y, street: () => false, house: () => false, rails: () => 99, platform: () => 99 }, sideways = (k?: 1): number[] => { const m = hedges([{ p: [0, 0, 20, 0], h: 1.5, k }], -50, -50, 100, open)!, out: number[] = []; for (let i = 0; i < m.pos.length / 3; i++) if (Math.abs(m.nor![i * 4 + 1]) < 60) out.push(m.col![i * 4 + 3]); return out; };
    const leaves = sideways(), wall = sideways(1); expect(leaves.length).toBeGreaterThan(20); expect(new Set(leaves)).toEqual(new Set([4])); expect(new Set(wall)).toEqual(new Set([3]));
  });
  it('has shelters on both sides at Disen', () => {
    const list = layout(net).filter((p) => p.site.name === 'Disen'); expect(list.filter((p) => p.items.some((i) => i.kind === 'shelter')).length).toBeGreaterThanOrEqual(2);
  });
  it('has the high block of Aker sykehus and the chimney behind it', () => {
    const c = chunks.get('7_-5')!.buildings, near = (x: number, z: number) => c.filter((b) => Math.hypot(b.p[0] - x, b.p[1] - z) < 8); expect(near(3672.8, -2323.5).some((b) => b.h === 31 && b.f === 2)).toBe(true);
    const [pipe] = near(3655.6, -2336.4).filter((b) => b.t); expect(pipe.h + (pipe.t![0][4] as number)).toBe(62);
  });
});
