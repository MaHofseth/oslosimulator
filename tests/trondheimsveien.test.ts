import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import type { ChunkData, NetworkData } from '../src/map';
import { FRONTS, PICTURES } from '../src/world/houses/fronts';
import { balconies, cornice, grown, hipped, topped } from '../src/world/houses/shape';
import { ENTRANCES, LETTERS, shelters } from '../src/world/areas/trondheimsveien';
import { Mesher } from '../src/world/mesh';
import { buildings } from '../src/world/buildings';

const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData;
const chunks = new Map(readdirSync('public/map/chunks').map((f) => [f.slice(0, -5), JSON.parse(readFileSync(`public/map/chunks/${f}`, 'utf8')) as ChunkData]));
const line = net.edges[312].p.reduce<[number, number][]>((l, v, i, p) => { if (i % 2) l.push([p[i - 1], v]); return l; }, []); // from Sinsenterrassen to Nybrua
const inside = (x: number, z: number) => line.some(([a, b]) => Math.hypot(a - x, b - z) < 150);
const every = [...chunks.values()].flatMap((c) => c.buildings), houses = every.filter((b) => inside(b.p[0], b.p[1]));
const square = (x: number, z: number, r = 10) => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]].map(([a, b]) => new THREE.Vector2(a, b));
/** Every triangle as [its middle, its normal]. */
function faces(m: Mesher): [THREE.Vector3, THREE.Vector3][] {
  const p = m.part()!, v = (i: number) => new THREE.Vector3(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]), out: [THREE.Vector3, THREE.Vector3][] = [];
  for (let i = 0; i < p.idx!.length; i += 3) { const [a, b, c] = [v(p.idx![i]), v(p.idx![i + 1]), v(p.idx![i + 2])]; out.push([a.clone().add(b).add(c).divideScalar(3), b.clone().sub(a).cross(c.clone().sub(a)).normalize()]); }
  return out;
}
const out = (m: Mesher, mid: THREE.Vector3) => faces(m).filter(([p, n]) => p.clone().sub(mid).dot(n) < -0.01 && n.lengthSq() > 0.5).length;

describe('shapes of ordinary houses', () => {
  // The rings the houses have are turned like this by `orient` in buildings.ts.
  const ring = THREE.ShapeUtils.area(square(0, 0)) > 0 ? square(0, 0) : square(0, 0).reverse();
  it('grows and shrinks an outline', () => {
    expect(Math.abs(THREE.ShapeUtils.area(grown(ring, 1)!))).toBeCloseTo(22 * 22, 3);
    expect(Math.abs(THREE.ShapeUtils.area(grown(ring, -2)!))).toBeCloseTo(16 * 16, 3);
    expect(grown(ring, -11)).toBeUndefined();
  });
  it('turns every face of a roof, a tower and a gable outwards', () => {
    const roof = new Mesher(0, 0, true); expect(hipped(roof, ring, 10, 3, [0.5, 0.5, 0.5])).toBe(true); expect(out(roof, new THREE.Vector3(0, 8, 0))).toBe(0);
    for (const kind of [1, 2, 3, 4]) for (const deg of [0, 75, 200]) { const t = new Mesher(0, 0, true); topped(t, 10, [[kind, 0, 0, 3, 8, '#888888', deg]]); expect(out(t, new THREE.Vector3(0, 11, 0)), `${kind} ${deg}`).toBe(0); }
  });
  it('keeps balconies and mouldings on the outside of the wall', () => {
    const b = new Mesher(0, 0, true); balconies(b, ring, [2, '#ffffff', 90], 3, 4, 3, 2);
    const p = b.part()!.pos; for (let i = 0; i < p.length; i += 3) expect(p[i]).toBeGreaterThan(9.99); // east is +x
    const c = new Mesher(0, 0, true); cornice(c, ring, 10, 0.5, 0.45, [1, 1, 1]); const q = c.part()!.pos; for (let i = 0; i < q.length; i += 3) expect(Math.max(Math.abs(q[i]), Math.abs(q[i + 2]))).toBeGreaterThan(9.99);
  });
  it('has a picture for every kind of front', () => { for (const f of Object.values(FRONTS)) expect(f.layer - 5 < PICTURES.length && f.layer > 4).toBe(true); });
});

describe('Trondheimsveien', () => {
  it('knows the front, the colour and the roof of most houses near the line', () => {
    const big = houses.filter((b) => b.h > 9);
    expect(big.length).toBeGreaterThan(300); expect(big.filter((b) => b.f && b.c).length / big.length).toBeGreaterThan(0.75);
    for (const b of houses) if (b.f) expect(FRONTS[b.f], `${b.f}`).toBeDefined();
  });
  it('has the tower of Sofienberg kirke, the silo, and Lakkegata skole with its gables', () => {
    const at = (x: number, z: number) => every.filter((b) => Math.hypot(b.p[0] - x, b.p[1] - z) < 2);
    expect(at(2117, -420.6)[0]?.t?.[0][0]).toBe(2); expect(at(3035.7, -1833.5)[0]?.h).toBe(44); expect(at(2214.3, -156.8)[0]?.t?.filter((t) => t[0] === 4).length).toBe(5);
    expect(at(2247.8, -91)).toHaveLength(1); // the outline it was split from is gone
  });
  it('keeps trees and houses clear of the rails', () => {
    const rails = net.edges.flatMap((e) => { const r: [number, number][] = []; for (let i = 2; i < e.p.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(e.p[i] - e.p[i - 2], e.p[i + 1] - e.p[i - 1]) / 2)); for (let k = 0; k < n; k++) r.push([e.p[i - 2] + ((e.p[i] - e.p[i - 2]) * k) / n, e.p[i - 1] + ((e.p[i + 1] - e.p[i - 1]) * k) / n]); } return r; }).filter(([x, z]) => inside(x, z));
    for (const c of chunks.values()) { const g = c.garden ?? []; for (let i = 0; i < g.length; i += 3) if (inside(g[i], g[i + 1])) expect(Math.min(...rails.map(([x, z]) => Math.hypot(x - g[i], z - g[i + 1]))), `${g[i]},${g[i + 1]}`).toBeGreaterThan(2.8); }
    for (const b of houses) for (const t of b.t ?? []) expect(Math.min(...rails.map(([x, z]) => Math.hypot(x - t[1], z - t[2])))).toBeGreaterThan(4);
  });
  it('turns the shelters over the underground outwards, and keeps them out of the road', () => {
    const to = new Mesher(2800, -830); shelters(to, () => 40); expect(to.part()!.idx!.length / 3).toBeLessThan(400);
    for (const e of ENTRANCES) expect(houses.some((b) => b.p.some((_, i) => i % 2 === 0 && Math.hypot(b.p[i] - e.x, b.p[i + 1] - e.z) < 2))).toBe(false);
    for (const l of LETTERS) expect(Math.hypot(l.dx, l.dz)).toBeCloseTo(1, 2);
  });
  it('is drawn for few triangles', () => {
    const count = (list: ChunkData['buildings']) => buildings(list, 0, 0, 1e4, () => 0, () => true).reduce((n, p) => n + p.idx!.length / 3, 0);
    const now = count(houses), bare = count(houses.map(({ p, o, h, k, c }) => ({ p, o, h, k, c })));
    console.log(`houses ${houses.length}: ${now} triangles, ${bare} without fronts, roofs and balconies`);
    expect(now / houses.length).toBeLessThan(160);
  });
});
