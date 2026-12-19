/** The bridge of Ring 3 over Gaustadalléen: room for trams, people and cars under it, and a road that joins the one on the map. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import type { ChunkData, NetworkData } from '../src/map';
import { build, columns, covered, slab, wall, type Built } from '../src/world/areas/gaustad/model';
import { BACK, GAUSTAD, TOE, WALL, bank, fromStreet, toStreet } from '../src/world/areas/gaustad/plan';
import { Network } from '../src/sim/network';
import { besideStreet, nearestStreet, spotOf, type Spot } from '../src/sim/travel';
import { Deck, deckHeight, out, streetHeight } from '../src/world/decks';
import type { Mesher } from '../src/world/mesh';
import { bilinear } from '../src/world/terrain';
import { layout } from '../src/world/stops/layout';
import { Shelter } from '../src/world/shelter';
import { Drivers } from '../src/world/traffic/drivers';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}`, 'utf8')) as T, net = read<NetworkData>('network.json');
const cells = new Map(['-2_-7', '-2_-6'].map((k) => { const t = read<ChunkData>(`chunks/${k}.json`).terrain; return [k, { n: t.n, h: Float32Array.from(t.h, (v) => v / 100) }]; }));
const land = (x: number, z: number): number => { const c = cells.get(z < -3000 ? '-2_-7' : '-2_-6')!; return bilinear(c.h, c.n, net.chunkSize, x + 1000, z + (z < -3000 ? 3500 : 3000)); };
const ground = (x: number, z: number): number => Math.max(land(x, z), bank(x, z) ?? -Infinity), decks = GAUSTAD.map((p) => new Deck(p));
const rails = [14, 171].flatMap((id) => { const e = net.edges[id]; return e.y.map((y, i) => ({ id, x: e.p[2 * i], z: e.p[2 * i + 1], y })).filter((q) => q.z < -2990 && q.z > -3090); });

describe('the bridge over Gaustadalléen', () => {
  it('is high enough over the rails, the platforms and the street', () => {
    let under = 0;
    for (const q of rails) { const y = slab(q.x, q.z); if (y === undefined) continue; under++; expect(y - q.y).toBeGreaterThan(5); }
    expect(under).toBeGreaterThan(40);
    for (let u = 0; u < 100; u += 2) for (const v of [-3, 0, 3]) { const [x, z] = fromStreet(u, v), y = slab(x, z); if (y !== undefined) expect(y - ground(x, z)).toBeGreaterThan(5); }
  });
  it('has rails without the hump that the survey gave them', () => {
    for (const id of [14, 171]) { const l = rails.filter((q) => q.id === id).sort((a, b) => b.z - a.z); for (const q of l) if (q.z > -3050) expect(q.y).toBeLessThan(99.5); for (let i = 1; i < l.length; i++) expect(Math.abs(l[i].y - l[i - 1].y) / Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z)).toBeLessThan(0.071); }
  });
  it('keeps walls, banks and columns clear of the trams, and columns out of the shelter', () => {
    for (const q of rails) {
      expect(bank(q.x, q.z)).toBeUndefined();
      for (const [x, z] of columns()) expect(Math.hypot(x - q.x, z - q.z)).toBeGreaterThan(2.6);
      for (const c of wall()) expect(Math.hypot(c.x - q.x, c.z - q.z)).toBeGreaterThan(3.5);
    }
    expect(columns().length).toBeGreaterThan(4);
    for (const p of layout(net).filter((p) => [14, 171].includes(p.site.edge) && /^Gaustadall/.test(p.site.name))) {
      for (const r of p.runs) for (const s of r) for (const o of [s.e, s.w]) expect(bank(s.x + s.nx * o, s.z + s.nz * o)).toBeUndefined();
      for (const s of p.slots) for (const [x, z] of columns()) expect(Math.hypot(s.x - x, s.z - z)).toBeGreaterThan(0.55);
      for (const i of p.items) if (i.kind === 'shelter') for (const [x, z] of columns()) { const dx = x - i.x - i.nx * i.r, dz = z - i.z - i.nz * i.r; expect(Math.abs(dx * i.nz - dz * i.nx) > i.along / 2 + 0.3 || Math.abs(dx * i.nx + dz * i.nz) > i.across / 2 + 0.3).toBe(true); }
    }
  });
  it('joins the land at both ends without a step, and lies on its banks', () => {
    for (const d of decks) {
      for (const s of [0, d.length]) { const q = d.at(s); expect(Math.abs(q.y - ground(q.x, q.z))).toBeLessThan(0.2); }
      for (const q of d.stations) for (const o of [-q.l, 0, q.r]) { const [x, , z] = out(q, o), { v } = toStreet(x, z), g = ground(x, z); expect(g).toBeLessThan(q.y + 0.01); if (v < BACK - 0.5 || v > WALL + 0.5) expect(q.y - g).toBeLessThan(0.5); }
    }
    for (const a of decks[0].stations) { const [x, , z] = out(a, -a.l - 0.45), f = decks[1].find(x, z, 1); if (f) { expect(Math.abs(-decks[1].half(f.s)[0] - 0.45 - f.side)).toBeLessThan(0.45); expect(Math.abs(f.y - a.y)).toBeLessThan(0.5); } }
  });
  it('slopes down to the street without a jump', () => {
    for (let u = 0; u < 110; u += 3) for (let v = TOE - 0.1; v > -45; v -= 0.5) { const a = ground(...fromStreet(u, v)), b = ground(...fromStreet(u, v - 0.5)); if (Math.abs(v - BACK) > 1) expect(Math.abs(a - b)).toBeLessThan(1.1); }
    const [from, to] = covered(BACK); expect(to - from).toBeGreaterThan(35);
  });
  it('is drawn with its faces outwards and with few triangles', () => {
    const g = build(net, land); let r = g.next(); while (!r.done) r = g.next();
    const b: Built = r.value, up = (m: Mesher, least: number): void => { for (let i = 0; i < m.nor.length; i += 4) expect(m.nor[i + 1]).toBeGreaterThan(least); };
    up(b.grass, 0); up(b.cobbles, 60); up(b.works.paint, 100); up(b.works.road, 100);
    const { idx, pos } = b.cobbles, y = (k: number, l: number): number => (pos[idx[k + 1] * 3 + 2] - pos[idx[k] * 3 + 2]) * (pos[idx[l] * 3] - pos[idx[k] * 3]) - (pos[idx[k + 1] * 3] - pos[idx[k] * 3]) * (pos[idx[l] * 3 + 2] - pos[idx[k] * 3 + 2]);
    for (let i = 0; i < idx.length; i += 3) expect(y(i, i + 2)).toBeGreaterThan(0);
    const count = Object.values(b.works).concat(b.grass, b.cobbles, b.fence).reduce((n, m) => n + ((m as Mesher).idx?.length ?? 0) / 3, 0);
    expect(count).toBeLessThan(60000); console.log('triangles', count, Object.entries(b.works).map(([k, m]) => `${k} ${((m as Mesher).idx?.length ?? 0) / 3}`).join(' '), 'grass', b.grass.idx.length / 3);
  });
  it('keeps rain and snow off those who wait under it', () => {
    const s = new Shelter().around(-583, -3030);
    expect(s.covers(-583, 101, -3030)).toBe(true); expect(s.covers(-583, 108, -3030)).toBe(false);
    expect(new Shelter().around(-583, -3000).covers(-585, 101, -2995)).toBe(false); expect(new Shelter().around(500, 500).covers(500, 10, 500)).toBe(false);
  });
  it('carries whoever moves over it, and lets others pass below', () => {
    const g = new CityGround(net, [], ground);
    for (const d of decks) for (let s = 0.5; s < d.length; s += 1.5) for (const o of [-d.at(s).l + 1, 0, d.at(s).r - 1]) { const q = d.at(s), [x, y, z] = out(q, o); expect(Math.abs(g.height(x, z, y + 0.2)! - y)).toBeLessThan(0.25); }
    for (const u of [40, 50, 60, 70]) for (const v of [-3, 0, 2, 4.5, 7, 10.6, 13]) { const [x, z] = fromStreet(u, v); expect(g.height(x, z, 99.5)!).toBeLessThan(100.2); }
    for (const q of rails) expect(Math.abs(g.height(q.x, q.z, q.y)! - q.y)).toBeLessThan(0.4);
    // From the land on to the bridge and off again, along the middle of each road, step by step.
    for (const d of decks) { const a = d.at(0), b = d.at(d.length); let y = ground(a.x - a.dx * 12, a.z - a.dz * 12); for (let s = -12; s < d.length + 12; s += 0.5) { const q = s < 0 ? { ...a, x: a.x + a.dx * s, z: a.z + a.dz * s } : s > d.length ? { ...b, x: b.x + b.dx * (s - d.length), z: b.z + b.dz * (s - d.length) } : d.at(s), h = g.height(q.x, q.z, y)!; expect(Math.abs(h - y), `${d.plan.name} at ${s}`).toBeLessThan(0.3); y = h; } }
  });
  it('lets cars drive over it and along the street below', () => {
    const roads = ['-2_-7', '-2_-6'].flatMap((k) => read<ChunkData>(`chunks/${k}.json`).roads).filter((r) => r.t === 'r' && r.w >= 5.5 && r.p.length >= 4);
    let seed = 7; const random = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const d = new Drivers({ streets: () => roads, height: (x, z, y) => (y === undefined ? undefined : deckHeight(x, z, y)) ?? ground(x, z), bridge: streetHeight, blocked: () => false, tracks: [] }, random);
    const tram = { body: [{ x: 0, y: 0, z: 0 }], ahead: [], dx: 1, dz: 0, v: 0 }, last = new Map<unknown, number>(); let high = 0, low = 0;
    for (let i = 0; i < 900; i++) {
      d.step(0.05, { x: -585, z: -3038 }, tram);
      for (const m of d.movers) {
        if (m.kind === 'scooter' || slab(m.x, m.z) === undefined) { last.delete(m); continue; }
        const was = last.get(m); if (was !== undefined) expect(Math.abs(m.y - was), `jump at ${m.x}, ${m.z}`).toBeLessThan(0.6);
        last.set(m, m.y); if (m.y > 104) high++; else low++;
      }
    }
    expect(high).toBeGreaterThan(100); expect(low).toBeGreaterThan(20);
  });
  it('sends a van to the street below when it is to go to the stop, and leaves it above when it is there', () => {
    const roads = ['-2_-7', '-2_-6'].flatMap((k) => read<ChunkData>(`chunks/${k}.json`).roads).filter((r) => r.t === 'r' && r.w >= 5.5 && r.p.length >= 4);
    const level = ({ x, z, dx, dz }: Spot): number => streetHeight(x, z, dx, dz) ?? ground(x, z), network = new Network(net);
    for (const s of net.stops.filter((q) => /^Gaustadall/.test(q.name))) expect(level(besideStreet(() => roads, spotOf(network, s), () => false, level)!)).toBeLessThan(101);
    const q = decks[0].at(50); expect(level(nearestStreet(() => roads, q, level)!)).toBeGreaterThan(105); expect(level(nearestStreet(() => roads, { ...q, y: 99.3 }, level)!)).toBeLessThan(101);
  });
});
