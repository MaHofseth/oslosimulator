import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { afloat, BERTHS, marina, outline, SIZE, touch, WAY } from '../src/world/areas/vestbanen/berths';
import { ferryAt, TIMES, wayAt } from '../src/world/areas/vestbanen/boats';
import { alta, cruiser, cutter, fullRigger, island, ketch, nesodden, skiff, snekke, trader, veteran, yacht } from '../src/world/areas/vestbanen/fleet';
import { area, BASIN, dry, FINGERS, fingerY, harbour, inside, LAND, onPaving, paved, PIERS, QUAY, settle, stranden, STEPS, type Spot } from '../src/world/areas/vestbanen/plan';
import { edges, pave, RAIL, type Sheets } from '../src/world/areas/vestbanen/quay';
import { furnish, HOUSES, Yard } from '../src/world/areas/vestbanen/quayside';
import { PATTERNS, table } from '../src/world/areas/vestbanen/stone';
import { survey } from '../src/world/areas/vestbanen/basin';
import { carve, height as fortress } from '../src/world/areas/akershus/ground';
import { Terrain } from '../src/world/terrain';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}.json`, 'utf8')) as T, net = read<NetworkData>('network');
/** The real ground, read from the files the game loads. */
const terrain = new Terrain(net, '/');
for (const key of ['-1_1', '0_1', '0_2', '-1_2']) {
  const data = read<ChunkData>(`chunks/${key}`), [i, j] = key.split('_').map(Number), h = Float32Array.from(data.terrain.h, (v) => v / 100);
  settle(h, data.terrain.n, i * 500, j * 500, 500); carve(i, j, data.terrain.n, 500, h, true); (terrain.cells as Map<string, unknown>).set(key, { key, i, j, n: data.terrain.n, h, data });
}
const run = <T>(g: Generator<void, T>): T => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
/** As in world.ts. */
const ground = (x: number, z: number): number => { const fort = fortress(x, z), y = harbour(x, z, (onPaving(x, z) ? terrain.drawn(x, z) : terrain.height(x, z)) ?? QUAY); return fort === undefined ? y : onPaving(x, z) ? Math.max(fort, y) : fort; };
const room = survey(terrain, net);
const floors: Sheets = {}; run(pave(terrain, net, floors)); const onLand = Object.fromEntries(Object.entries(floors).map(([k, s]) => [k, s.pos.length])); run(edges(floors));
const yard = new Yard(); run(furnish(yard, net, room, []));
/** Middles of all triangles of the paving on land. */
const middles = Object.entries(floors).flatMap(([k, s]) => Array.from({ length: onLand[k] / 9 || 0 }, (_, i) => [0, 1, 2].map((c) => (s.pos[i * 9 + c] + s.pos[i * 9 + 3 + c] + s.pos[i * 9 + 6 + c]) / 3)));

describe('the ground of Aker brygge', () => {
  it('has patterns that fill their square without a gap or an overlap', () => {
    for (const [k, p] of Object.entries(PATTERNS)) {
      const seen = new Uint8Array(p.w * p.h); for (const [x, y, w, h] of p.stones) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) seen[((y + j) % p.h) * p.w + ((x + i) % p.w)]++;
      expect([...seen].every((n) => n === 1), k).toBe(true); expect(table(p).length).toBe(p.w * p.h * 4);
    }
  });
  it('lies on the ground that feet and wheels are on', () => {
    expect(middles.length).toBeGreaterThan(20000);
    for (const [x, y, z] of middles) if (dry(x, z)) {
      const on = ground(x, z); expect(y - on, `${x} ${z}`).toBeLessThan(0.04);
      if (on - y > 0.04) expect(on, `${x} ${z}`).toBe(fortress(x, z)); // out of sight under the ground of the fortress
    }
    for (let x = -310; x < 460; x += 3.1) for (let z = 700; z < 1390; z += 3.3) expect(onPaving(x, z), `${x} ${z}`).toBe(paved(x, z));
  });
  it('leaves room for the rails and stays out of the streets', () => {
    // Nothing but slivers where the pieces of a bent rail meet.
    expect(middles.filter(([x, , z]) => Math.abs(room.rail(x, z) - RAIL.at) < RAIL.half * 0.5).length).toBeLessThan(middles.length * 0.002);
    const roads = [...terrain.cells.values()].flatMap((c) => c.data!.roads).filter((r) => r.t === 'r');
    for (const [x, , z] of middles) for (const r of roads) for (let i = 2; i < r.p.length; i += 2) {
      const [ax, az, bx, bz] = r.p.slice(i - 2, i + 2); if (Math.min(ax, bx) - 9 > x || Math.max(ax, bx) + 9 < x || Math.min(az, bz) - 9 > z || Math.max(az, bz) + 9 < z) continue;
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < r.w / 2 + 0.2) throw new Error(`paving in a street at ${x} ${z}`);
    }
  });
  it('is never below the quay, so that nothing sinks towards the water', () => { for (const [, y] of middles) expect(y).toBeGreaterThan(QUAY - 0.01); });
  it('stays away from the streets and tracks of the rest of the town', () => { for (const [x, , z] of middles) expect(inside(LAND, x, z) || !dry(x, z) || Math.min(...LAND.map((q) => Math.hypot(q[0] - x, q[1] - z))) < 30).toBe(true); });
});

describe('the quays and jetties', () => {
  it('are walked on at their own height, with water beside them', () => {
    for (const d of PIERS) if (!d.slope) { const tri = THREE.ShapeUtils.triangulateShape(d.p.map(([x, z]) => new THREE.Vector2(x, z)), []).map((t) => t.map((i) => d.p[i])).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0], x = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, z = (tri[0][1] + tri[1][1] + tri[2][1]) / 3; expect(harbour(x, z, -3)).toBeGreaterThanOrEqual(d.y); }
    for (const f of FINGERS) expect(harbour((f[0] + f[2] * 2) / 3, (f[1] + f[3] * 2) / 3, -3)).toBeCloseTo(fingerY(f), 5);
    for (const [x, z] of [[80, 950], [200, 1000], [-60, 1100], [300, 1050], [-170, 1200]]) { expect(harbour(x, z, 1)).toBeLessThan(-2.9); expect(inside(BASIN, x, z)).toBe(true); }
  });
  it('go down to the water at Stranden in steps one can walk', () => {
    const at = (d: number): number => harbour(...stranden(62, d), -3);
    expect(at(1)).toBe(QUAY); let last = QUAY; for (let d = 0.2; d < 6.7; d += 0.1) { expect(last - at(d)).toBeLessThan(0.6); last = at(d); }
    expect(last).toBeCloseTo(QUAY - STEPS.count * STEPS.rise, 5); expect(at(7.2)).toBeLessThan(-2.9);
  });
  it('let one go aboard every floating jetty without climbing more than a step', () => {
    // Flood from the promenade over everything dry, in steps of half a metre.
    const key = (i: number, j: number): number => i * 10000 + j, seen = new Set<number>(), todo: [number, number][] = [[0, 1880]]; // x 0, z 940
    while (todo.length) { const [i, j] = todo.pop()!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = key(u + 1000, v); if (seen.has(k) || u < -590 || u > 780 || v < 1420 || v > 2750) continue; const h = ground(u / 2, v / 2); if (h < 0.25 || h - ground(i / 2, j / 2) > 0.6) continue; seen.add(k); todo.push([u, v]); } }
    const been = (x: number, z: number): boolean => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (seen.has(key(Math.round(x * 2) + a + 1000, Math.round(z * 2) + b))) return true; return false; };
    const lost = PIERS.filter((d) => d.make === 'float' && !d.p.some(([x, z]) => been(x, z))).map((d) => d.p[0]);
    expect(lost).toEqual([]);
  });
});

describe('the boats', () => {
  const small = marina(), all = [...BERTHS, ...small];
  it('lie in the water, clear of quays, jetties and each other', () => {
    expect(BERTHS.length).toBeGreaterThan(10); expect(small.length).toBeGreaterThan(100);
    for (const b of all) expect(afloat(b), `${b.kind} ${b.x} ${b.z}`).toBe(true);
    const out = all.map((b) => outline(b)); for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) < 70) expect(touch(out[i], out[j]), `${all[i].kind} ${all[j].kind} ${all[i].x}`).toBe(false);
  });
  it('are as big as their berths say, with the waterline at the water', () => {
    const made = { nesodden, island, trader, fullRigger, alta, veteran, white: () => ketch('#fff', '#000', '#fff'), shrimp: () => cutter('#fff', '#000'), yacht, cruiser, snekke, skiff };
    for (const [k, f] of Object.entries(made)) {
      const m = f(), g = m.shape.geometry(); g.computeBoundingBox(); const b = g.boundingBox!, [len, beam] = SIZE[k as keyof typeof SIZE], hull = new THREE.Box3(), p = g.getAttribute('position'), v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); expect(Number.isFinite(v.x + v.y + v.z)).toBe(true); if (v.y < 1.5) hull.expandByPoint(v); } // yards and bowsprits reach out over the quay
      expect(b.min.y, k).toBeGreaterThan(-0.6); expect(b.min.y, k).toBeLessThan(-0.3); expect(hull.max.x - hull.min.x, k).toBeLessThan(beam + 0.35); expect(hull.max.z - hull.min.z, k).toBeLessThan(len + 1); expect(m.shape.triangles).toBeLessThan(6000);
    }
  });
  it('leave the ferry a free way out of the bay and back', () => {
    const round = TIMES.in + TIMES.out * 2 + TIMES.wait, others = all.slice(1).map((b) => outline(b)); let last = 0, t0 = 0;
    for (let t = 0; t < round; t += 0.5) {
      const d = ferryAt(t), w = wayAt(d), b = { ...BERTHS[0], ...w }; expect(Math.abs(d - last)).toBeLessThan(6); last = d; t0 = t;
      if (w.z < 1380) { expect(afloat(b), `at ${t} s, ${w.x} ${w.z}`).toBe(true); const o = outline(b); for (const q of others) if (touch(o, q)) throw new Error(`the ferry hits a boat at ${t} s`); }
    }
    expect(t0).toBeGreaterThan(300); expect(wayAt(0)).toMatchObject({ x: WAY[0][0], z: WAY[0][1] });
  });
});

describe('what stands on the quays', () => {
  const rows = readFileSync('tools/build-map.mjs', 'utf8'), ids = [...rows.matchAll(/id: 'ab-([\w-]+)'/g)].map((m) => m[1]);
  it('has a drawing for every row of the map, and a row for every drawing', () => { expect([...ids].sort()).toEqual(Object.keys(HOUSES).sort()); for (const id of ids) expect(net.landmarks!.some((l) => l.id === `ab-${id}`), id).toBe(true); });
  it('is clear of rails, streets and platforms', () => {
    expect(yard.blocks.length).toBeGreaterThan(200);
    const corner = yard.blocks.flatMap((b) => b.p.map((q): [Spot, typeof b] => [q, b]));
    for (const [[x, z]] of corner) { expect(room.rail(x, z), `${x} ${z}`).toBeGreaterThan(2.4); expect(room.house(x, z), `${x} ${z}`).toBe(false); }
    for (const s of net.stops) { const e = net.edges[s.edge], n = e.y.length - 1; for (let at = s.from; at <= s.to; at += 1) { const i = Math.min(n, Math.round((at / e.length) * n)) * 2; for (const [[x, z]] of corner) if (Math.hypot(e.p[i] - x, e.p[i + 1] - z) < 4.6) throw new Error(`${s.name}: something on the platform at ${x} ${z}`); } }
  });
  it('stands on the ground, and keeps within its share of triangles', () => {
    for (const b of yard.blocks) { const [x, z] = b.p.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]); if (b.y0 > 0.1) expect(Math.abs(b.y0 - ground(x, z)), `${x} ${z}`).toBeLessThan(0.7); } // sheds go down into sloping ground
    expect(yard.parts.reduce((n, p) => n + p.shape.triangles, 0)).toBeLessThan(80000);
    expect(Object.values(floors).reduce((n, s) => n + s.pos.length / 9, 0)).toBeLessThan(70000);
    for (const k of Object.keys(floors)) expect(k in PATTERNS, k).toBe(true);
  });
});
