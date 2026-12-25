/** Dronning Eufemias gate: rails in grass between the halves of the street, hedges and tall trees beside them, and the houses on its south side. */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { Eufemia } from '../src/world/areas/eufemia';
import { hedges } from '../src/world/gardens';
import { inside } from '../src/world/index2d';
import { COLUMNS, RESERVE, reserved, verges } from '../src/world/street/eufemia';
import { lawn } from '../src/world/street/lawns';

const map = new URL('../public/map/', import.meta.url), net = JSON.parse(readFileSync(new URL('network.json', map), 'utf8')) as NetworkData;
const chunks = ['2_1', '2_2', '3_2'].map((k) => JSON.parse(readFileSync(new URL(`chunks/${k}.json`, map), 'utf8')) as ChunkData);
const within = (p: readonly number[]): boolean => p.some((v, i) => i % 2 === 0 && v > 1200 && v < 1950 && p[i + 1] > 950 && p[i + 1] < 1350);
const roads = chunks.flatMap((c) => c.roads).filter((r) => within(r.p)), houses = chunks.flatMap((c) => c.buildings).filter((b) => within(b.p));
/** Metres from a place to a line. */
const off = (x: number, z: number, p: readonly number[], step = 2): number => {
  let best = Infinity;
  for (let i = step; i < p.length; i += step) { const ax = p[i - step], az = p[i - step + 1], dx = p[i] - ax, dz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z)); }
  return best;
};
/** The tracks here, cut to the street, and those of them along it, without the crossovers between them. */
const cut = (e: NetworkData['edges'][number]): number[] => e.p.flatMap((v, i, p) => (i % 2 === 0 && within([v, p[i + 1]]) ? [v, p[i + 1]] : []));
const near = net.edges.filter((e) => !e.tunnel && within(e.p)).map((e) => ({ p: cut(e), length: e.length })), main = near.filter((e) => e.length > 60);
const rails = (x: number, z: number, among = near): number => Math.min(...among.map((e) => off(x, z, e.p)));
const street = (x: number, z: number, by = 0): boolean => roads.some((r) => r.t === 'r' && off(x, z, r.p) < r.w / 2 + by);
const house = (x: number, z: number): boolean => houses.some((b) => inside(x, z, b.p));

describe('Dronning Eufemias gate', () => {
  it('lays the rails in grass from kerb to kerb, which ends before every crossing', () => {
    for (const l of RESERVE) for (let i = 0; i < l.length; i += 3) {
      expect(rails(l[i], l[i + 1], main), `${l[i]},${l[i + 1]}`).toBeGreaterThan(1.4); expect(rails(l[i], l[i + 1], main)).toBeLessThan(2);
      expect(l[i + 2]).toBeGreaterThan(4.8); expect(l[i + 2]).toBeLessThan(6.2); expect(lawn(l[i], l[i + 1])).toBe(true); expect(reserved(l[i], l[i + 1])).toBe(true);
    }
    // Neither a street, nor a zebra, nor a path across is in grass, all the way to their edges.
    const wet: string[] = [];
    for (const r of roads) for (let i = 2; i < r.p.length; i += 2) {
      const dx = r.p[i] - r.p[i - 2], dz = r.p[i + 1] - r.p[i - 1], l = Math.hypot(dx, dz), side = r.t === 'r' ? r.w / 2 - 0.25 : r.w / 2;
      for (let s = 0; s <= l; s += 0.5) for (const o of [-side, 0, side]) {
        const x = r.p[i - 2] + (dx * s) / l - (dz / l) * o, z = r.p[i - 1] + (dz * s) / l + (dx / l) * o;
        if (reserved(x, z)) wet.push(`${r.t} at ${x.toFixed(1)},${z.toFixed(1)}`);
      }
    }
    expect(wet).toEqual([]);
  });

  it('has a low hedge on each side of the tracks, clear of the rails, the streets and the houses', () => {
    const list = verges(-1e4, -1e4, 2e4); expect(list).toHaveLength(RESERVE.length * 2); expect(verges(0, 0, 500)).toEqual([]);
    for (const h of list) { expect(h.h).toBeGreaterThan(0.8); expect(h.h).toBeLessThan(1.4); }
    const part = hedges(list, -1e4, -1e4, 2e4, { height: () => 0, street: (x, z) => street(x, z, 0.4), house, rails, platform: () => 99 })!;
    let along = 0; const seen = new Set<string>();
    for (let i = 0; i < part.pos.length; i += 3) {
      const x = part.pos[i] - 1e4, z = part.pos[i + 2] - 1e4, at = `${x.toFixed(1)},${z.toFixed(1)}`;
      if (part.pos[i + 1] > 0.5) along++;
      if (seen.has(at)) continue; seen.add(at);
      expect(rails(x, z), at).toBeGreaterThan(1.8); expect(street(x, z), at).toBe(false); expect(house(x, z), at).toBe(false); expect(reserved(x, z) || rails(x, z) < 6, at).toBe(true);
    }
    // Most of the length of both sides: a hedge is a wall of leaves cut every 2.5 m, with four corners at the top of each cut.
    const length = RESERVE.reduce((s, l) => { for (let i = 3; i < l.length; i += 3) s += Math.hypot(l[i] - l[i - 3], l[i + 1] - l[i - 2]); return s; }, 0);
    expect(along / 2).toBeGreaterThan(((length * 2) / 2.5) * 0.85 * 2);
  });

  it('draws the trees of the map that stand in the hedges as tall narrow ones, once each, and leaves the rest to the chunks', () => {
    const at = Array.from({ length: COLUMNS.length / 2 }, (_, i) => [COLUMNS[i * 2], COLUMNS[i * 2 + 1]] as const);
    expect(at.length).toBeGreaterThan(80);
    for (const [x, z] of at) { expect(reserved(x, z), `${x},${z}`).toBe(true); expect(rails(x, z)).toBeGreaterThan(2.6); expect(rails(x, z)).toBeLessThan(3.6); expect(street(x, z, 0.3)).toBe(false); }
    for (const [i, [x, z]] of at.entries()) for (const [u, v] of at.slice(i + 1)) expect(Math.hypot(u - x, v - z)).toBeGreaterThan(4);
    // The chunks leave out every tree of the map in these lawns, and these are all of them.
    const mapped = chunks.flatMap((c) => Array.from({ length: c.trees.length / 2 }, (_, i) => [c.trees[i * 2], c.trees[i * 2 + 1]] as const)).filter(([x, z]) => reserved(x, z));
    expect(mapped.length).toBe(at.length);
    for (const [x, z] of mapped) expect(at.some(([u, v]) => Math.hypot(u - x, v - z) < 0.2)).toBe(true);
    const area = new Eufemia(net); area.update(new THREE.Vector3(5000, 0, 5000)); expect(area.group.visible).toBe(false);
    area.update(new THREE.Vector3(1700, 4, 1200));
    const meshes = area.group.children as THREE.InstancedMesh[]; expect(meshes.reduce((s, m) => s + m.count, 0)).toBe(at.length);
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (const mesh of meshes) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); m.decompose(p, q, s); expect(s.y).toBeGreaterThan(10); expect(s.y).toBeLessThan(15); expect(s.x).toBeLessThan(2.4); }
  });

  it('has the two towers by Middelalderparken as high as measured, the first over a low base that touches it but never crosses it', () => {
    const [high, second, ...more] = houses.filter((b) => b.h > 42 && b.p.every((v, i) => (i % 2 ? v > 1150 && v < 1260 : v > 1840 && v < 1900))).sort((a, b) => b.h - a.h); expect(more).toEqual([]); expect(high.h).toBeCloseTo(62.5, 1); expect(second.h).toBeCloseTo(45, 1);
    const [base] = houses.filter((b) => inside(1868, 1200, b.p)); expect(base.h).toBeLessThan(12); expect(base.c).toBe(high.c);
    for (let x = 1840; x < 1900; x++) for (let z = 1150; z < 1255; z++) expect([high, second, base].filter((b) => inside(x + 0.5, z + 0.5, b.p)).length, `${x} ${z}`).toBeLessThan(2);
    for (const b of [high, second, base]) for (let i = 0; i < b.p.length; i += 2) expect(rails(b.p[i], b.p[i + 1])).toBeGreaterThan(5);
  });

  it('gives the houses on the south side the walls and ground floors of the photographs', () => {
    const middle = (b: (typeof houses)[number]): number[] => [0, 1].map((o) => b.p.filter((_, i) => i % 2 === o).reduce((s, v) => s + v, 0) / (b.p.length / 2));
    const at = (x: number, z: number) => houses.find((b) => { const [u, v] = middle(b); return Math.hypot(u - x, v - z) < 2; })!;
    const clarion = at(1624, 1203), grey = at(1601, 1220), brick = [at(1703, 1247), at(1769, 1284)], office = [at(1447, 1123), at(1498, 1157)];
    for (const b of [clarion, grey, ...brick, ...office]) { expect(b.f).toBe(6); expect(b.c).toBeDefined(); for (let i = 0; i < b.p.length; i += 2) expect(rails(b.p[i], b.p[i + 1])).toBeGreaterThan(8); }
    expect(clarion.g).toBe(2); expect(grey.b?.[1]).toBeDefined(); for (const b of brick) { const [r, g] = [1, 3].map((k) => parseInt(b.c!.slice(k, k + 2), 16)); expect(r).toBeGreaterThan(g + 30); expect(b.b?.[2]).toBe(25); }
    for (const b of office) { expect(b.g).toBe(2); expect(parseInt(b.c!.slice(1, 3), 16)).toBeGreaterThan(200); }
  });
});
