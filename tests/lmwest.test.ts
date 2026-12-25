import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { colosseum } from '../src/world/areas/lmwest/colosseum';
import { hotel } from '../src/world/areas/lmwest/hotel';
import type { Landmark } from '../src/world/areas/lmwest/kit';
import { kollen } from '../src/world/areas/lmwest/kollen';
import { bowlOut, hillside } from '../src/world/areas/lmwest/land';
import { neuf } from '../src/world/areas/lmwest/neuf';
import { nrk } from '../src/world/areas/lmwest/nrk';
import { skoyentower } from '../src/world/areas/lmwest/skoyentower';
import { COLOSSEUM, HOTEL, KOLLEN, NEUF, NRK, TOWER, SITES, ULLEVAAL, onMap, turnOf, type Site } from '../src/world/areas/lmwest/plan';
import { HALF, LAND, REACH, STAND, bowl } from '../src/world/areas/lmwest/shape';
import { OUT, ullevaal } from '../src/world/areas/lmwest/ullevaal';
import { owned } from '../src/world/areas/own';
import { LAYERS, merged } from '../src/world/areas/stortorvet/kit';
import { inside } from '../src/world/index2d';
import { plainOf } from '../src/world/plain';
import { bilinear } from '../src/world/terrain';

const parts = (m: Landmark): THREE.BufferGeometry[] => LAYERS.flatMap((skin) => merged([{ model: m, x: 0, z: 0, turn: 0 }], skin) ?? []);
const box = (m: Landmark): THREE.Box3 => parts(m).reduce((b, g) => { g.computeBoundingBox(); return b.union(g.boundingBox!); }, new THREE.Box3());
/** The highest that the survey saw of each, the masts and flags aside, and how long they are. */
const ALL = [
  { site: KOLLEN, make: kollen, top: 434, long: [370, 380], many: 24_000 },
  { site: COLOSSEUM, make: colosseum, top: COLOSSEUM.ground + 37.4, long: [52, 58], many: 16_000 },
  { site: ULLEVAAL, make: ullevaal, top: 120.5, long: [205, 218], many: 24_000 },
  { site: NEUF, make: neuf, top: 84.4, long: [38, 45], many: 12_000 },
  { site: HOTEL, make: hotel, top: 367.3, long: [178, 188], many: 40_000 },
  { site: NRK, make: nrk, top: 92.5, long: [90, 94], many: 16_000 },
  { site: TOWER, make: skoyentower, top: 70.5, long: [71, 73], many: 16_000 },
] as const;

describe.each(ALL)('$site.id', ({ site, make, top, long, many }) => {
  const m = make(), b = box(m);
  it('is as high and as long as it was measured', () => { expect(Math.abs(b.max.y - top)).toBeLessThan(0.6); expect(b.max.x - b.min.x).toBeGreaterThan(long[0]); expect(b.max.x - b.min.x).toBeLessThan(long[1]); expect(b.min.y).toBeLessThan(site.ground); });
  it('has sound corners, and not too many', () => {
    let n = 0; for (const g of parts(m)) { n += g.index!.count / 3; for (const key of ['position', 'normal', 'uv']) expect([...g.attributes[key].array].every(Number.isFinite), key).toBe(true); }
    expect(n).toBeGreaterThan(1500); expect(n).toBeLessThan(many);
  });
  it('stops whoever drives into it', () => { const s = m.collider().attributes.position; expect(s.count).toBeGreaterThan(30); expect([...s.array].every(Number.isFinite)).toBe(true); });
});

it('lies along its building on the map', () => {
  for (const s of SITES) { const v = new THREE.Vector3(10, 0, -4).applyMatrix4(new THREE.Matrix4().makeRotationY(turnOf(s)).setPosition(s.x, 0, s.z)), [x, z] = onMap(s, 10, 4); expect(Math.hypot(v.x - x, v.z - z)).toBeLessThan(0.01); expect(Math.hypot(s.ux, s.uz)).toBeCloseTo(1, 3); }
});

it('the ski jump has a slope that drops eighty metres to the outrun and climbs again', () => {
  let low = Infinity, at = 0; for (let u = 108; u < 374; u++) if (LAND(u) < low) { low = LAND(u); at = u; }
  expect(at).toBeGreaterThan(260); expect(at).toBeLessThan(290); expect(LAND(107.5) - low).toBeGreaterThan(70); expect(LAND(374) - low).toBeGreaterThan(25);
});

/** The corners of each triangle of a layer in the frame of its place, [u, y, v], with how much its front looks up, -1 to 1. */
const faces = (m: Landmark, skin: (typeof LAYERS)[number]): { p: [number, number, number][]; up: number; red: boolean }[] => {
  const g = merged([{ model: m, x: 0, z: 0, turn: 0 }], skin)!, q = g.attributes.position, c = g.attributes.color, i = g.index!;
  return Array.from({ length: i.count / 3 }, (_, k) => {
    const n = [0, 1, 2].map((e) => i.getX(k * 3 + e)), [a, b, d] = n.map((e) => new THREE.Vector3().fromBufferAttribute(q, e));
    return { p: n.map((e): [number, number, number] => [q.getX(e), q.getY(e), -q.getZ(e)]), up: b.sub(a).cross(d.sub(a)).normalize().y, red: c.getX(n[0]) > c.getY(n[0]) * 3 };
  });
};
it('has the rows of both stands at the ski jump the right way up, so that they do not shade themselves', () => {
  const rows = faces(kollen(), 'top').filter(({ p }) => p.every(([u, y, v]) => u > 162 && u < 345 && Math.abs(v) > HALF(u) + 0.3 && y < 350)); expect(rows.length).toBeGreaterThan(800);
  for (const { p, up } of rows) expect(up, `at ${p[0].map(Math.round).join()}`).toBeGreaterThan(-0.01);
});
it('keeps the seats of Ullevaal within its walls', () => {
  const seats = faces(ullevaal(), 'stone').filter((f) => f.red), wall = OUT.flat(); expect(seats.length).toBeGreaterThan(250);
  for (const { p } of seats) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) for (let t = 0; t < 1; t += 0.1) { const u = p[a][0] + (p[b][0] - p[a][0]) * t, v = p[a][2] + (p[b][2] - p[a][2]) * t; expect(inside(u, v, wall), `${u.toFixed(1)} ${v.toFixed(1)}`).toBe(true); }
});

describe.skipIf(!existsSync('public/map/network.json'))('on the map', () => {
  const size = (JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData).chunkSize;
  const chunk = (i: number, j: number): ChunkData => JSON.parse(readFileSync(`public/map/chunks/${i}_${j}.json`, 'utf8')) as ChunkData;
  const near = (s: Site): ChunkData['buildings'] => { const out: ChunkData['buildings'] = [], [x, z] = onMap(s, ...s.middle), a = Math.floor(x / size), b = Math.floor(z / size); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) if (existsSync(`public/map/chunks/${i}_${j}.json`)) { const c = chunk(i, j); out.push(...c.buildings, ...plainOf(c, i * size, j * size).buildings); } return out; };
  it.each(SITES.map((s) => [s.id, s] as const))('%s takes the place of the plain houses there', (_, s) => {
    const houses = near(s); for (const spot of s.in) { const at = houses.filter((h) => inside(...spot, h.p)); expect(at.length, spot.join()).toBeGreaterThan(0); for (const h of at) expect(owned(h.p)).toBe(true); }
  });
  it('nothing that is left stands in the middle of one', () => {
    for (const s of SITES) for (const h of near(s)) if (!owned(h.p)) for (const [u, v] of s === KOLLEN ? [[20, 0], [130, 0], [200, 0], [200, 25], [200, -25], [262, 35], [320, 30], [320, -30]] : s === NEUF ? [[19, 19]] : s === HOTEL ? [[10, 6], [10, 25], [40, 10], [10, 55], [-41, 107], [-54, 142], [-12, 122], [50, 48], [92, 56], [80, 20]] : s === NRK ? [[7, 50], [45, 60], [84, 50], [45, 28], [45, 95]] : s === TOWER ? [[14, -20], [-20, -28], [-38, -28]] : [[0, 0], [15, 0], [-15, 0]]) expect(inside(...onMap(s, u, v), h.p), `${s.id} ${u} ${v}`).toBe(false);
  });
  it('the land lies under the slope and the stands of the ski jump, and is the map’s further off', () => {
    const cells = new Map<string, { h: Float32Array; was: Float32Array; n: number }>();
    const cell = (i: number, j: number) => { const k = `${i}_${j}`; let c = cells.get(k); if (!c) { const t = chunk(i, j).terrain, was = Float32Array.from(t.h, (v) => v / 100), h = was.slice(); bowlOut(h, t.n, i * size, j * size, size); cells.set(k, c = { h, was, n: t.n }); } return c; };
    const land = (u: number, v: number, key: 'h' | 'was' = 'h'): number => { const [x, z] = onMap(KOLLEN, u, v), i = Math.floor(x / size), j = Math.floor(z / size), c = cell(i, j); return bilinear(c[key], c.n, size, x - i * size, z - j * size); };
    for (let u = 160; u < 372; u += 3) for (const v of [-1, -0.5, 0, 0.5, 1]) expect(land(u, v * HALF(u)), `slope ${u} ${v}`).toBeLessThan(LAND(u) + 0.25);
    for (let u = 165; u < 238; u += 3) for (const v of [16, 22, 30]) for (const t of [-1, 1]) if (v < REACH(u) - 1) expect(land(u, v * t), `stand ${u} ${v * t}`).toBeLessThan(STAND(u, v) + 0.45);
    for (let u = 230; u < 350; u += 4) for (let v = -56; v < 57; v += 4) { const y = bowl(u, v); if (y !== undefined) expect(land(u, v), `bowl ${u} ${v}`).toBeLessThan(y + 0.6); }
    for (const [u, v] of [[20, 0], [200, 90], [200, -90], [400, 0]]) { expect(hillside(...onMap(KOLLEN, u, v))).toBeUndefined(); expect(land(u, v)).toBeCloseTo(land(u, v, 'was'), 3); }
  });
});
