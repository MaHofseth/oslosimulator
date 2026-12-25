import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { ChunkData, NetworkData } from '../src/map';
import { FRONTS, PICTURES } from '../src/world/houses/fronts';
import { ROOFING, ROOFS } from '../src/world/houses/roofing';
import { GARAGES, PIECE, SIGNS_OF, STREET, WARES, pictures, streetfront } from '../src/world/houses/streetfront';
import { buildings } from '../src/world/buildings';
import { inside } from '../src/world/index2d';
import { Mesher } from '../src/world/mesh';
import { Clutter, strolls, tablesOf, things } from '../src/world/areas/lokka/clutter';
import { dress, rowsOf, type Look } from '../src/world/areas/lokka/dress';
import { HOUSES_OF, LAWNS_OF } from '../src/world/areas/lokka/quarter';


const map = <T>(file: string): T => JSON.parse(readFileSync(`public/map/${file}`, 'utf8')) as T;
const net = map<NetworkData>('network.json'), rows = rowsOf<[string, number, number, Look]>(HOUSES_OF), keys = [2, 3, 4].flatMap((i) => [-3, -2, -1, 0].map((j) => `${i}_${j}`));
const chunks = new Map(keys.map((k) => { const c = map<ChunkData>(`chunks/${k}.json`); return [k, c] as const; })), before = new Map(keys.map((k) => [k, chunks.get(k)!.buildings.map((b) => ({ h: b.h, f: b.f }))]));
for (const [k, c] of chunks) dress(k, c);
const every = [...chunks.values()].flatMap((c) => c.buildings), seg = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => { const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1e-9))); return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z); };
const taken = [...every.map((b) => ({ p: b.p, o: b.o })), ...(net.landmarks ?? []).map((l) => ({ p: l.p, o: [] as number[][] }))], indoors = (x: number, z: number): boolean => taken.some((b) => inside(x, z, b.p) && !b.o.some((o) => inside(x, z, o)));
const wallsOf = (p: number[]): number[][] => p.flatMap((x, i) => (i % 2 ? [] : [[x, p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]]]));

describe('the houses of Grünerløkka beside the tram streets', () => {
  it('lays each row over one house of the map, and leaves alone what the map knows itself', () => {
    let found = 0, own = 0;
    for (const [k, x, z, look] of rows) {
      const c = chunks.get(k)!, i = c.buildings.findIndex((b) => inside(x, z, b.p)); if (i < 0) continue; found++;
      if (before.get(k)![i].f) { own++; expect(c.buildings[i].f).toBe(before.get(k)![i].f); continue; }
      if (look.h) expect(c.buildings[i].h).toBe(look.h);
    }
    expect(rows.length).toBeGreaterThan(600); expect(found / rows.length).toBeGreaterThan(0.98); expect(own).toBeLessThan(5);
  });
  it('has heights and fronts within reason', () => {
    for (const [, x, z, l] of rows) {
      if (l.h !== undefined) { expect(l.h, `${x} ${z}`).toBeGreaterThan(2); expect(l.h, `${x} ${z}`).toBeLessThan(45); }
      if (l.f) { expect(FRONTS[l.f], `${x} ${z}`).toBeDefined(); expect(l.c).toMatch(/^#[0-9a-f]{6}$/); }
    }
    const high = rows.filter((r) => r[3].f === 9 || r[3].f === 10).map((r) => r[3].h ?? 0).filter(Boolean).sort((a, b) => a - b), half = high[high.length >> 1]; // four and five floors
    expect(high.length).toBeGreaterThan(300); expect(half).toBeGreaterThan(13); expect(half).toBeLessThan(19);
    expect(new Set(rows.map((r) => r[3].c)).size).toBeGreaterThan(40);
  });
  it('puts shops, doors and gates on the walls, with the house behind and the street before them', () => {
    let n = 0, out = 0, off = 0; const kinds = new Map<number, number>();
    for (const b of every) for (const [kind, x0, z0, x1, z1, css, wares, sign] of b.s ?? []) {
      n++; kinds.set(kind, (kinds.get(kind) ?? 0) + 1); const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, l = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l;
      if (!wallsOf(b.p).some((w) => [[x0, z0], [x1, z1]].every(([x, z]) => seg(x, z, w[0], w[1], w[2], w[3]) < 0.12))) off++;
      if (inside(mx + nx * 0.4, mz + nz * 0.4, b.p) || !inside(mx - nx * 0.4, mz - nz * 0.4, b.p)) out++;
      expect(css).toMatch(/^#[0-9a-f]{6}$/); if (kind === PIECE.shop) { expect(WARES[wares!]).toBeDefined(); expect(sign === -1 || SIGNS_OF[sign!] !== undefined).toBe(true); }
    }
    expect(n).toBeGreaterThan(700); expect(off).toBe(0); expect(out).toBeLessThan(n * 0.01);
    expect(kinds.get(PIECE.shop)).toBeGreaterThan(120); expect(kinds.get(PIECE.door)).toBeGreaterThan(400); expect(kinds.get(PIECE.gate)).toBeGreaterThan(100);
  });
  it('turns every piece outwards and keeps it by the wall', () => {
    for (const kind of [1, 2, 3, 4]) for (const long of [2.6, 5.2, 7.8]) {
      const m = new Mesher(0, 0, true); streetfront(m, [kind, 0, 0, long, 0, '#884422', 3, 5, '#224466'], () => 0, [0.5, 0.5, 0.5]); const { pos, nor } = m.part()!; // out of the wall is -z
      for (let i = 0; i < pos.length; i += 3) { expect(pos[i]).toBeGreaterThan(-0.051); expect(pos[i]).toBeLessThan(long + 0.051); expect(pos[i + 2]).toBeLessThan(0.001); expect(pos[i + 2]).toBeGreaterThan(-1.3); expect(pos[i + 1]).toBeGreaterThan(-0.5); expect(pos[i + 1]).toBeLessThan(4); }
      if (nor) { let front = 0; for (let i = 2; i < nor.length; i += 3) if (nor[i] < -60) front++; expect(front, `${kind} ${long}`).toBeGreaterThan(3); }
    }
    expect(PICTURES.length + 5).toBe(ROOFING); expect(ROOFING + ROOFS.length).toBe(STREET); expect(pictures(() => {}).length).toBe(6); expect(GARAGES).toBe(STREET + 6); // the layers of the texture follow each other
  });
  it('says nothing about a house twice and costs few triangles', () => {
    let added = 0;
    for (const k of ['3_-1', '3_-2']) {
      const [i, j] = k.split('_').map(Number), old = map<ChunkData>(`chunks/${k}.json`), count = (l: ChunkData['buildings']): number => buildings(l, i * 500, j * 500, 500, () => 10, () => true).reduce((n, p) => n + p.idx!.length / 3, 0);
      added += count(chunks.get(k)!.buildings) - count(old.buildings);
    }
    expect(added).toBeLessThan(60_000);
  });
});

describe('the yards and pavements of Grünerløkka', () => {
  const lawns = rowsOf<[string, number[][]]>(LAWNS_OF).flatMap(([, l]) => l), list = things();
  it('has lawns in the yards that do not run through houses', () => {
    expect(lawns.length).toBeGreaterThan(80);
    let n = 0, bad = 0; for (const p of lawns) for (let i = 0; i < p.length; i += 2) { n++; if (indoors(p[i], p[i + 1])) bad++; }
    expect(bad / n).toBeLessThan(0.01);
  });
  it('stands nothing in a house or where cars drive', () => {
    const cars = [...chunks.values()].flatMap((c) => c.roads.filter((r) => r.t === 'r')); let house = 0, road = 0;
    for (const t of list) { if (indoors(t.x, t.z)) house++; if (cars.some((r) => { for (let i = 2; i < r.p.length; i += 2) if (seg(t.x, t.z, r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]) < r.w / 2 - 0.05) return true; return false; })) road++; }
    expect(list.length).toBeGreaterThan(1200); expect(house).toBeLessThan(list.length * 0.01); expect(road).toBeLessThan(list.length * 0.02);
  });
  it('leads strollers along the pavements and not through walls', () => {
    const rounds = strolls(); expect(rounds.length).toBeGreaterThan(40);
    let n = 0, bad = 0; for (const r of rounds) for (const [x, z] of r) { n++; if (indoors(x, z)) bad++; } expect(bad / n).toBeLessThan(0.01);
    expect(tablesOf(list).length).toBeGreaterThan(30);
  });
  it('draws only what is near, once the ground is known, and gives it walls', () => {
    const plain = new THREE.MeshBasicMaterial(), mat = { red: plain, buff: plain, plaster: plain, stone: plain, glass: plain, decal: plain, top: plain }; let known = false;
    const c = new Clutter(list, () => (known ? 12 : undefined)); for (const _ of c.make(mat)); const at = new THREE.Vector3(1640, 14, -420), shown = (): THREE.Mesh[] => c.group.children.filter((m) => m.visible) as THREE.Mesh[];
    c.update(at); expect(shown()).toHaveLength(0);
    known = true; c.again(); for (let i = 0; i < 20; i++) c.update(at); const near = shown(); expect(near.length).toBeGreaterThan(3); expect(near.length).toBeLessThan(14);
    let tris = 0; for (const m of near) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m instanceof THREE.InstancedMesh ? m.count : 1); expect(tris).toBeLessThan(40_000);
    c.update(at.clone().setY(300)); expect(shown()).toHaveLength(0);
    c.dress(false); c.update(at); expect(c.group.children.filter((m) => m.visible).length).toBeLessThanOrEqual(near.length);
    const w = Clutter.walls(list.slice(0, 50), () => 12).attributes.position; expect(w.count).toBeGreaterThan(100); w.array.forEach((v) => expect(Number.isFinite(v)).toBe(true));
  });
});
