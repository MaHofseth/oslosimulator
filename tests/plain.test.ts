import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { Vector2 } from 'three';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { gates, orient } from '../src/world/buildings';
import { FRONTS } from '../src/world/houses/fronts';
import { Index2d } from '../src/world/index2d';
import { plainOf } from '../src/world/plain';
import { Scenery } from '../src/world/scenery';
import { Terrain } from '../src/world/terrain';
// @ts-expect-error tools are plain JavaScript
import { believable, cityChunks, fill, groundOf, looks, measure, paved } from '../tools/city.mjs';
// @ts-expect-error tools are plain JavaScript
import { unproject } from '../tools/geo.mjs';

const chunk = (more: Partial<ChunkData> = {}): ChunkData => ({ terrain: { n: 1, h: [0, 0, 0, 0] }, buildings: [], roads: [], areas: [], sea: [], trees: [], ...more });
const square = (x: number, z: number, w: number, d = w): [number, number][] => [[x, z], [x + w, z], [x + w, z + d], [x, z + d], [x, z]];
const area = (p: readonly number[]): number => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(a / 2); };

describe('the town away from the lines, packed and read again', () => {
  const house = { e: { id: 7, tags: { building: 'house' } }, outer: square(-480.3, 520.4, 9.5, 12), holes: [], size: 114, h: 6 };
  const block = { e: { id: 8, tags: { building: 'apartments' } }, outer: square(-300, 600, 60), holes: [square(-285, 615, 30)], size: 2700, h: 15 };
  const road = { e: { id: 9, tags: { highway: 'residential' } }, t: 'r', w: 6.5, p: [[-515, 700], [-300.2, 710.1], [-120, 640]] };
  const c = { ...chunk(), far: { houses: [house, block], roads: [road] } } as ChunkData & { far?: unknown };
  fill(new Map([['-1_1', c]]), 500);
  const { buildings, roads } = plainOf(c, -500, 500);

  it('puts houses where they stand, to the decimetre', () => {
    expect(c.far).toBeUndefined();
    expect(buildings[0].p).toEqual([-480.3, 520.4, -470.8, 520.4, -470.8, 532.4, -480.3, 532.4]);
    expect(buildings[1].o).toHaveLength(1); expect(area(buildings[1].o[0])).toBeCloseTo(900, 0);
    for (const b of buildings) { expect(b.c).toMatch(/^#[0-9a-f]{6}$/); expect(FRONTS[b.f!]).toBeDefined(); }
  });
  it('and streets', () => { expect(roads).toEqual([{ t: 'r', w: 6.5, p: [-515, 700, -300.2, 710.1, -120, 640] }]); });
  it('knows them when somebody asks what is there', () => {
    const at = new Index2d(c, plainOf(c, -500, 500));
    expect(at.building(-475, 525)).toBe(true); expect(at.building(-490, 525)).toBe(false); expect(at.road(-300, 712)).toBe(true); expect(at.road(-300, 730)).toBe(false);
  });
});

describe('a house nobody has looked at', () => {
  it('is dressed by what it is', () => {
    expect(looks(1, { building: 'garage' }, 30, 3)).toMatchObject({ small: true, use: 4 });
    expect(looks(1, { building: 'garages' }, 900, 2.6)).toMatchObject({ small: true, use: 4 }); // a row of doors
    expect(looks(1, { building: 'garages' }, 900, 7)).toMatchObject({ small: false, use: 5, front: 2 }); // a house of them
    expect(looks(1, { building: 'greenhouse' }, 900, 3)).toMatchObject({ use: 9, front: 15 });
    expect(looks(1, { building: 'church' }, 500, 9)).toMatchObject({ front: 8, use: 8 });
    expect(looks(1, { building: 'detached' }, 120, 6).use).toBe(1);
    expect(looks(1, { building: 'apartments', start_date: '2015' }, 600, 18)).toMatchObject({ front: 6, use: 3 });
    expect(looks(1, { building: 'yes' }, 20, 3).small).toBe(true);
    expect(looks(5, { building: 'yes' }, 600, 15)).toEqual(looks(5, { building: 'yes' }, 600, 15));
  });
  it('gets no spire for a roof where a tree hangs over it', () => {
    const shed = square(0, 0, 6, 3).slice(0, 4), villa = square(0, 0, 12, 9).slice(0, 4);
    expect(believable(10.6, 1, shed, true)).toBeCloseTo(0.675, 2); // a tree
    expect(believable(11, 2, villa, false)).toBeCloseTo(3.375, 2);
    expect(believable(4.4, 2, villa, false)).toBe(4.4); // steep, but a roof
    expect(believable(6.5, 4, villa, false)).toBe(6.5); // the ridge runs across the house: there is more to rise over
    expect(believable(0, 0, villa, false)).toBe(0);
  });
  it('is measured from the surface and the ground', () => {
    const p = square(0, 0, 20, 10).slice(0, 4), flat = (h: number) => () => h;
    expect(measure(p, flat(19), flat(10))).toEqual([90, 0, 0]);
    // A ridge along the house, 6 metres to the eaves, 3 up.
    const [eaves, rise, form] = measure(p, (_: number, z: number) => 16 + 3 * (1 - Math.abs(z - 5) / 5), flat(10));
    expect(form).toBe(2); expect(eaves / 10).toBeCloseTo(6, 0); expect(Math.abs(rise / 10 - 3)).toBeLessThan(0.7);
    expect(measure(p, (x: number) => 16 + 3 * (1 - Math.abs(x - 10) / 10), flat(10))[2]).toBe(4); // across it
  });
});

describe('garages', () => {
  // As buildings.ts turns every outline: the outside is to the side that the shoelace says.
  const ring = (w: number, d: number) => orient([[0, 0], [w, 0], [w, d], [0, d]].map(([x, z]) => new Vector2(x, z)), true), road = (at: number) => (_: number, z: number, by: number) => Math.abs(z - at) < 2 + by;
  const middle = (r: ReturnType<typeof ring>, i: number) => [(r[i].x + r[(i + 1) % r.length].x) / 2, (r[i].y + r[(i + 1) % r.length].y) / 2];
  it('are marked in the map, but for houses of several floors', () => { expect(looks(1, { building: 'garages' }, 200, 2.5).doors).toBe(true); expect(looks(1, { building: 'garage' }, 24, 2.5).doors).toBe(true); expect(looks(1, { building: 'garages' }, 900, 7).doors).toBe(false); expect(looks(1, { building: 'shed' }, 24, 2.5).doors).toBe(false); });
  it('have their doors towards the street', () => {
    const row = ring(30, 6); for (const [at, z] of [[-6, 0], [12, 6]]) expect([...gates(row, road(at))].map((i) => middle(row, i)[1])).toEqual([z]);
    const one = ring(4, 6); for (const [at, z] of [[-6, 0], [12, 6]]) expect([...gates(one, road(at))].map((i) => middle(one, i))).toEqual([[2, z]]);
  });
  it('have them on both sides if the row is deep, and somewhere if no street is near', () => { expect(gates(ring(30, 11), road(-6)).size).toBe(2); expect(gates(ring(30, 6)).size).toBe(1); const one = ring(4, 6), [i] = gates(one); expect(middle(one, i)[0]).toBe(2); });
});

describe('the ground between the halls', () => {
  it('is what the map says is there', () => {
    expect([{ landuse: 'industrial' }, { amenity: 'parking' }, { landuse: 'railway' }, { railway: 'rail' }].map(groundOf)).toEqual([0, 0, 1, 2]);
    expect([{ amenity: 'parking', parking: 'underground' }, { amenity: 'parking', surface: 'gravel' }, { railway: 'rail', tunnel: 'yes' }, { railway: 'rail', bridge: 'yes' }, { railway: 'subway' }, { landuse: 'grass' }].map(groundOf)).toEqual(Array(6).fill(undefined));
  });
  it('comes back where it was laid, in the chunks of the rows that ask for it alone', () => {
    // Alnabru, in the chunk from 7000, -2000.
    const node = (id: number, x: number, z: number) => { const [lat, lon] = unproject(x, z); return { type: 'node', id, lat, lon }; }, own = chunk(), town = chunk();
    const list = [node(1, 7100, -1900), node(2, 7200, -1900), node(3, 7200, -1800), node(4, 7100, -1800), { type: 'way', id: 9, nodes: [1, 2, 3, 4, 1], tags: { landuse: 'industrial' } }, { type: 'way', id: 10, nodes: [1, 3], tags: { railway: 'rail' } }];
    paved(new Map([['14_-4', own], ['0_0', town]]), 500, list); const p = plainOf(own, 7000, -2000);
    expect(p.asphalt).toHaveLength(1); expect(area(p.asphalt[0])).toBeCloseTo(10000, -2); expect(p.stones).toEqual([]); expect(p.tracks).toHaveLength(1);
    for (const [i, v] of [7100, -1900, 7200, -1800].entries()) expect(p.tracks[0][i]).toBeCloseTo(v, 0); expect(town.plain).toBeUndefined();
  });
});

const hasMap = existsSync('public/map/network.json');
describe.skipIf(!hasMap)('on the map', () => {
  const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), size = net.chunkSize, filled: string[] = [...cityChunks()].filter((k) => net.chunks.includes(k));
  const read = (k: string): ChunkData => JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8')), corner = (k: string): [number, number] => k.split('_').map((v) => +v * size) as [number, number];
  const all = filled.map((k) => { const data = read(k); return { k, data, ...plainOf(data, ...corner(k)) }; });

  it('is only where it is asked for', () => { const asked = new Set(filled); for (const f of readdirSync('public/map/chunks')) { const k = f.replace('.json', ''); if (net.chunks.includes(k) && !asked.has(k)) expect(read(k).plain, k).toBeUndefined(); } });
  it('has thousands of houses, whole and of a size a house may have', () => {
    let n = 0;
    for (const { k, buildings } of all) for (const b of buildings) {
      n++; expect(b.p.length, k).toBeGreaterThanOrEqual(6); expect(b.p.every(Number.isFinite), k).toBe(true); expect(area(b.p), `${k} ${b.p.slice(0, 2)}`).toBeGreaterThan(8);
      expect(b.h).toBeGreaterThanOrEqual(2); expect(b.h).toBeLessThan(121); expect(FRONTS[b.f!], k).toBeDefined(); expect(b.c, k).toMatch(/^#[0-9a-f]{6}$/);
      expect([Math.floor(b.p[0] / size), Math.floor(b.p[1] / size)].join('_')).toBe(k);
    }
    expect(n).toBeGreaterThan(9000);
  });
  it('has no house twice, there and along the lines', () => {
    for (const { k, data, buildings } of all) { const had = new Set(data.buildings.map((b) => `${b.p[0]},${b.p[1]},${b.h}`)); for (const b of buildings) expect(had.has(`${b.p[0]},${b.p[1]},${b.h}`), `${k} ${b.p.slice(0, 2)}`).toBe(false); }
  });
  it('stands off the tracks in the open', () => {
    const cells = new Map<string, [number, number, number][]>(); for (const e of net.edges) if (!e.tunnel) for (let i = 0; i < e.p.length; i += 2) { const c = `${Math.floor(e.p[i] / 50)}_${Math.floor(e.p[i + 1] / 50)}`; if (!cells.has(c)) cells.set(c, []); cells.get(c)!.push([e.p[i], e.p[i + 1], e.third ? 4 : 45]); }
    for (const { k, buildings } of all) for (const { p } of buildings) for (let i = 0; i < p.length; i += 2) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [x, z, off] of cells.get(`${Math.floor(p[i] / 50) + a}_${Math.floor(p[i + 1] / 50) + b}`) ?? []) expect(Math.hypot(x - p[i], z - p[i + 1]), `${k} ${p.slice(0, 2)}`).toBeGreaterThan(off);
  });
  it('changes nothing of the ground by the tracks, and has no made-up houses of its own', async () => {
    const real = globalThis.fetch, k = filled.map((q) => all.find((a) => a.k === q)!).sort((a, b) => b.buildings.length - a.buildings.length)[0].k;
    globalThis.fetch = (async (u: string) => { const f = `public/${u.replace(/^\//, '')}`; return existsSync(f) ? { ok: true, json: async () => JSON.parse(readFileSync(f, 'utf8')) } : { ok: false, status: 404 }; }) as never;
    try {
      const terrain = new Terrain(net, ''), scenery = new Scenery(net, terrain), cell = await terrain.around(k), { data } = cell;
      expect(scenery.extras(cell, new Index2d(data, plainOf(data, ...corner(k))), () => 10).buildings).toEqual([]);
      expect(Math.max(...scenery.density(cell))).toBeGreaterThan(0.5);
    } finally { globalThis.fetch = real; }
  });
});
