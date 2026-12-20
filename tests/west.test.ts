import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { ChunkData, NetworkData } from '../src/map';
import { buildings } from '../src/world/buildings';
import { hedges } from '../src/world/gardens';
import { Mesher } from '../src/world/mesh';
import { Brush, facing, ring, sides } from '../src/world/west/brush';
import { Drivers } from '../src/world/traffic/drivers';
import { closed, Crossings, CROSSINGS, gates, shut } from '../src/world/west/crossings';
import { MODELS, standing, type House } from '../src/world/west/models';
import * as THREE from 'three';

const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData, size = net.chunkSize;
const chunks = new Map(readdirSync('public/map/chunks').map((f) => [f.slice(0, -5), JSON.parse(readFileSync(`public/map/chunks/${f}`, 'utf8')) as ChunkData]));
const rails = net.edges.flatMap((e) => { const r: [number, number][] = []; for (let i = 2; i < e.p.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(e.p[i] - e.p[i - 2], e.p[i + 1] - e.p[i - 1]))); for (let k = 0; k < n; k++) r.push([e.p[i - 2] + ((e.p[i] - e.p[i - 2]) * k) / n, e.p[i - 1] + ((e.p[i + 1] - e.p[i - 1]) * k) / n]); } return r; }).filter(([x]) => x < -900);
const gap = (x: number, z: number): number => { let m = 1e9; for (const [a, b] of rails) m = Math.min(m, (a - x) ** 2 + (b - z) ** 2); return Math.sqrt(m); };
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
    const near = [...chunks.values()].flatMap((c) => c.buildings).filter((b) => b.p[0] < -900 && b.p[0] > -5700 && gap(b.p[0], b.p[1]) < 60 && b.h > 4.4); expect(near.length).toBeGreaterThan(350); expect(near.filter((b) => b.f).length / near.length).toBeGreaterThan(0.6);
    const c = chunks.get('-8_-2')!, parts = buildings(c.buildings, -4000, -1000, size, () => Y, () => false); expect(parts.length).toBeGreaterThan(0);
  });
  it('has hedges and fences between the gardens and the rails, none of them on the rails', () => {
    const list = [...chunks.entries()].filter(([k]) => { const i = Number(k.split('_')[0]); return i < -2 && i > -13; }).flatMap(([, c]) => c.hedges ?? []); expect(list.length).toBeGreaterThan(90); expect(new Set(list.map((h) => h.k ?? 0)).size).toBeGreaterThan(2);
    for (const h of list) { const part = hedges([h], -1e4, -1e4, 2e4, { height: () => Y, street: () => false, house: () => false, rails: gap, platform: () => 99 }); for (let i = 0; i < (part?.pos.length ?? 0); i += 3) expect(gap(part!.pos[i] - 1e4, part!.pos[i + 2] - 1e4), `${h.p.slice(0, 2)}`).toBeGreaterThan(1.7); }
  });
});

describe('level crossings', () => {
  it('holds back careless drivers too, and the queue behind them', () => {
    const c = new Crossings(net), g = c.gates[8], eye = new THREE.Vector3(g.x, 5, g.z), name = CROSSINGS[g.crossing].of[0], mid = { x: g.x + (g.dz * g.arm) / 2, z: g.z - (g.dx * g.arm) / 2 };
    const at = (m: number) => [mid.x + g.dx * m, mid.z + g.dz * m], street = { w: 7, p: [...at(-60), ...at(400)] }, yaw = Math.atan2(-g.dx, -g.dz);
    const run = (down: boolean, starts: number[]) => {
      closed.set(name, down); c.update(eye, 1 / 60);
      const drivers = new Drivers({ streets: () => [street], height: () => 0, blocked: () => false, barriers: shut, tracks: [] } as never, () => 0.5), tram = { body: [{ x: 9999, y: 0, z: 9999 }], ahead: [], dx: 1, dz: 0, v: 0 };
      (drivers as unknown as { populate(): void }).populate = () => {};
      for (const s of starts) { const [x, z] = at(s); drivers.movers.push({ kind: 'car', color: 0.5, x, y: 0, z, yaw, pitch: 0, roll: 0, street, seg: 0, t: s + 60, dir: 1, side: 0, ex: 0, ez: 0, rx: x, rz: z, hx: g.dx, hz: g.dz, v: 8, cruise: 9, careful: false, stuck: 0, rolled: 0 } as never); }
      for (let i = 0; i < 400; i++) drivers.step(0.05, eye, tram as never);
      return drivers.movers.map((m) => (m.x - mid.x) * g.dx + (m.z - mid.z) * g.dz);
    };
    const [first, second] = run(true, [-25, -38]);
    expect(shut.length).toBe(2); expect(first).toBeLessThan(-2.5); expect(first).toBeGreaterThan(-8); expect(second).toBeLessThan(first - 5);
    expect(run(false, [-25])[0]).toBeGreaterThan(5); expect(shut.length).toBe(0); // it drives on
  });
  const all = gates(net);
  it('puts two gates at each, clear of the tracks also when they are down', () => {
    expect(all).toHaveLength(CROSSINGS.length * 2);
    for (const g of all) for (const t of [0, 0.5, 1]) expect(gap(g.x + g.dz * g.arm * t, g.z - g.dx * g.arm * t), `${CROSSINGS[g.crossing].of[0]}`).toBeGreaterThan(1.9);
  });
  it('closes for the tram and opens behind it', () => {
    const c = new Crossings(net), at = new THREE.Vector3(CROSSINGS[4].x, 5, CROSSINGS[4].z), run = (): void => { for (let i = 0; i < 400; i++) c.update(at, 1 / 60); };
    run(); expect(c.down[4]).toBe(0); closed.set(CROSSINGS[4].of[0], true); run(); expect(c.down[4]).toBe(1); expect(c.down[0]).toBe(0);
    closed.set(CROSSINGS[4].of[0], false); run(); expect(c.down[4]).toBe(0); c.update(new THREE.Vector3(0, 0, 0)); expect(c.group.visible).toBe(false);
  });
});
