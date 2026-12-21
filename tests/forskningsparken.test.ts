/** The underground at Forskningsparken: room for the trams under its bridge, stairs and platforms to walk on, and land that nowhere covers the tracks. */
import { driven } from '../src/world/street/roads';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import type { ChunkData, NetworkData } from '../src/map';
import { PROBLEMVEIEN, TYRIHANSVEIEN } from '../src/world/areas/forskningsparken/cuts';
import { PLACE } from '../src/world/areas/forskningsparken/land';
import { HALT, brow, build, inward, outward, soffit } from '../src/world/areas/forskningsparken/model';
import { EDGE, FENCES, HIGH, INWARD, LANDINGS, LEFT, MIDDLE, ONWARD, OUTWARD, PLATFORMS, RIGHT, SMALL, STAIRS, STREET, WIDE, along, shelve, swept } from '../src/world/areas/forskningsparken/plan';
import { DECKS, Deck, deckHeight, out, streetHeight, type Station } from '../src/world/decks';
import { SITES, built, land, surface } from '../src/world/land';
import type { Mesher } from '../src/world/mesh';
import { CAR, GAP, HALF, long, stance } from '../src/world/metro/train';
import { Shelter } from '../src/world/shelter';
import { layout } from '../src/world/stops/layout';
import { bilinear } from '../src/world/terrain';
import { wireOver } from '../src/world/tracks';
import { Drivers } from '../src/world/traffic/drivers';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}`, 'utf8')) as T, net = read<NetworkData>('network.json'), SIZE = net.chunkSize;
const cells = new Map<string, { n: number; raw: Float32Array; h: Float32Array }>();
const cell = (i: number, j: number): { n: number; raw: Float32Array; h: Float32Array } => { const k = `${i}_${j}`; let c = cells.get(k); if (!c) { const t = read<ChunkData>(`chunks/${k}.json`).terrain, raw = Float32Array.from(t.h, (v) => v / 100), h = raw.slice(); shelve(h, t.n, i * SIZE, j * SIZE, SIZE); cells.set(k, c = { n: t.n, raw, h }); } return c; };
const ground = (x: number, z: number): number => { const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), c = cell(i, j); return land(x, z, bilinear(c.h, c.n, SIZE, x - i * SIZE, z - j * SIZE)); };
const platforms = PLATFORMS.map((p) => new Deck(p)), stairs = STAIRS.map((p) => new Deck(p)), landings = LANDINGS.map((p) => new Deck(p)), street = PROBLEMVEIEN.deck, small = new Deck(SMALL);
const rails = [14, 171].flatMap((id) => { const e = net.edges[id]; return e.y.map((y, i) => ({ id, x: e.p[2 * i], z: e.p[2 * i + 1], y })).filter((q) => { const { s, d } = along(STREET, q.x, q.z); return d < 5 && s > 1 && s < 142; }); });
const every = (d: Deck, step: number): Station[] => Array.from({ length: Math.floor(d.length / step) + 1 }, (_, i) => d.at(i * step));
const crowd = (): (() => number) => { let seed = 7; return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; };

describe('the underground at Forskningsparken', () => {
  it('is high enough over the trams, their wire, the road and the path', () => {
    let under = 0;
    for (const q of rails) { const y = soffit(q.x, q.z); if (y === undefined) continue; under++; expect(y - q.y).toBeGreaterThan(5); const { dx, dz } = along(STREET, q.x, q.z), wire = wireOver({ ...q, dx, dz }); expect(wire).toBeGreaterThan(4.9); expect(wire).toBeLessThan(y - q.y); }
    expect(under).toBeGreaterThan(12);
    for (let s = 70; s < 95; s++) for (const o of [-8, -5, 0, 5, 9, 12]) { const [x, , z] = out(street.at(s), o), y = soffit(x, z); if (y !== undefined) expect(y - ground(x, z)).toBeGreaterThan(4.3); }
    for (const q of TYRIHANSVEIEN.deck.stations) { const f = small.find(q.x, q.z); if (f) expect(f.y - small.thick - q.y).toBeGreaterThan(3.9); }
  });
  it('keeps its walls clear of the trams and of those who wait for them', () => {
    expect(rails.length).toBeGreaterThan(50);
    for (const q of rails) { const { side } = along(STREET, q.x, q.z); expect(side - LEFT).toBeGreaterThan(5); expect(RIGHT - side).toBeGreaterThan(10); expect(Math.abs(ground(q.x, q.z) - q.y)).toBeLessThan(0.05); }
    for (const p of layout(net).filter((p) => [14, 171].includes(p.site.edge) && p.site.name === 'Forskningsparken')) for (const r of p.runs) for (const s of r) for (const o of [s.e, s.w]) { const { side } = along(STREET, s.x + s.nx * o, s.z + s.nz * o); expect(side).toBeGreaterThan(LEFT + 1.5); expect(side).toBeLessThan(RIGHT - 1.5); }
  });
  it('lets the trams in and out at both ends without earth on the rails or a step in the ground', () => {
    let seen = 0;
    for (const id of [14, 171]) { const e = net.edges[id]; for (let i = 0; i < e.y.length; i++) { const x = e.p[2 * i], z = e.p[2 * i + 1]; if (Math.hypot(x - STREET[0][0], z - STREET[0][1]) > 30 && Math.hypot(x - ONWARD[0][0], z - ONWARD[0][1]) > 40) continue; seen++; expect(Math.abs(ground(x, z) - e.y[i]), `${x}, ${z}`).toBeLessThan(0.1); } }
    expect(seen).toBeGreaterThan(40);
    for (const [s, way] of [[0, -1], [street.length, 1]]) { const q = street.at(s); for (let o = -6; o <= 11; o++) { const [x, y, z] = out(q, o); expect(Math.abs(ground(x + q.dx * way * 0.1, z + q.dz * way * 0.1) - y), `${s}: ${o}`).toBeLessThan(0.2); } }
  });
  it('has platforms as close to the trains and as high as they should be', () => {
    for (const [d, track] of [[platforms[0], INWARD], [platforms[1], OUTWARD]] as const) {
      expect(d.length).toBeGreaterThan(105);
      for (const q of every(d, 2)) { const f = along(track, q.x, q.z); expect(f.d - WIDE / 2).toBeGreaterThan(EDGE - 0.1); expect(f.d - WIDE / 2).toBeLessThan(EDGE + 0.15); expect(Math.abs(q.y - f.y - HIGH)).toBeLessThan(0.06); }
    }
    for (const [t, d, halt] of [[inward, platforms[0], HALT.inward], [outward, platforms[1], HALT.outward]] as const) {
      const at = halt - long() / 2; let beside = 0;
      for (let i = 0; i < 3; i++) for (const f of [-CAR / 2, 0, CAR / 2]) {
        const s = stance(t, at, i), x = s.x + s.dx * f, z = s.z + s.dz * f, g = d.find(x, z, 3); expect(g).toBeDefined(); beside++;
        const free = Math.abs(g!.side) - WIDE / 2 - HALF; expect(free).toBeGreaterThan(0.02); expect(free).toBeLessThan(0.35);
      }
      expect(beside).toBe(9); expect(GAP).toBeGreaterThan(0);
    }
  });
  it('lets no land cover tracks, platforms or stairs', () => {
    for (const l of [INWARD, OUTWARD]) for (const q of every(new Deck({ name: '', line: l, half: [1, 1], beam: 0 }), 3)) for (const o of [-1.4, 0, 1.4]) { const [x, y, z] = out(q, o); expect(ground(x, z), `${x}, ${z}`).toBeLessThan(y - 0.2); }
    for (const d of [...platforms, ...stairs, ...landings]) for (const q of every(d, 1)) for (const o of [-q.l + 0.1, 0, q.r - 0.1]) { const [x, y, z] = out(q, o); expect(ground(x, z), `${d.plan.name} ${q.s}`).toBeLessThan(y + 0.02); }
    for (const q of MIDDLE) expect(built(q[0], q[1])).toBe(true);
    expect(swept(-400, -2840)).toBe(false);
  });
  it('leaves the land by the trams alone', () => {
    for (const e of net.edges) if (!e.third) for (let i = 0; i < e.p.length; i += 2) { // the metro's own track runs in the cuttings
      const [x, z] = [e.p[i], e.p[i + 1]]; if (x < -700 || x > 240 || z < -3160 || z > -2380) continue;
      const a = Math.floor(x / SIZE), b = Math.floor(z / SIZE), c = cell(a, b); expect(bilinear(c.h, c.n, SIZE, x - a * SIZE, z - b * SIZE)).toBe(bilinear(c.raw, c.n, SIZE, x - a * SIZE, z - b * SIZE));
    }
  });
  it('can be walked up to from the street on both sides, step by step', () => {
    const g = new CityGround(net, [], ground);
    for (const d of DECKS) d.walls(g.walls, net, () => 80);
    for (const { cuts } of SITES) for (const c of cuts) c.walls(g.walls, net, (x, z, y) => surface(x, z, y));
    for (const [first, second, landing, platform] of [[0, 1, 0, 0], [2, 3, 1, 1]] as const) {
      const a = stairs[first].at(0), spots: [number, number][] = [[a.x - a.dx * 4, a.z - a.dz * 4]];
      for (const d of [stairs[first], stairs[second]]) for (const q of every(d, 0.4)) spots.push([q.x, q.z]);
      const m = landings[landing].at(landings[landing].length / 2), p = platforms[platform].find(m.x, m.z, 5)!, e = platforms[platform].at(p.s); spots.push([m.x, m.z], [e.x, e.z]);
      let y = ground(...spots[0]), [x, z] = spots[0]; expect(y).toBeLessThan(89.9);
      for (const [tx, tz] of spots) { const n = Math.max(1, Math.ceil(Math.hypot(tx - x, tz - z) / 0.3)); for (let k = 1; k <= n; k++) { const h = g.height(x + ((tx - x) * k) / n, z + ((tz - z) * k) / n, y)!; expect(Math.abs(h - y), `${platform}: ${x}, ${z}`).toBeLessThan(0.4); expect(g.walls.touch(x + ((tx - x) * k) / n, z + ((tz - z) * k) / n, 0.3, h + 0.5, h + 1.7), `wall ${platform}: ${x}, ${z}, ${h}`).toBeUndefined(); y = h; } x = tx; z = tz; }
      expect(Math.abs(y - e.y)).toBeLessThan(0.05);
    }
    for (const q of rails) expect(Math.abs(g.height(q.x, q.z, q.y)! - q.y)).toBeLessThan(0.3); // and below one stays below
    for (const d of platforms) for (const q of every(d, 2)) expect(Math.abs(g.height(q.x, q.z, q.y + 0.1)! - q.y)).toBeLessThan(0.1);
  });
  it('has a fence at the back of the platforms, with a gap only where the stairs come up', () => {
    const l = FENCES.map((p) => new Deck(p));
    platforms.forEach((d, n) => { let open = 0; for (const q of every(d, 0.5)) { const [x, , z] = out(q, (n ? -1 : 1) * (WIDE / 2 - 0.12)); if (!l.some((f) => f.find(x, z, 0.3))) open += 0.5; } expect(open).toBeGreaterThan(2); expect(open).toBeLessThan(5); });
  });
  it('keeps rain and snow off those who wait, below and above', () => {
    const s = new Shelter().around(-390, -2812), [x, , z] = out(street.at(81), -7), r = platforms[0].at(60);
    expect(s.covers(x, 90, z)).toBe(true); expect(s.covers(x, 99, z)).toBe(false); expect(s.covers(r.x, r.y + 1.5, r.z)).toBe(true);
    const [a, , b] = out(street.at(40), -5); expect(new Shelter().around(a, b).covers(a, 91, b)).toBe(false); const q = platforms[0].at(20); expect(new Shelter().around(q.x, q.z).covers(q.x, q.y + 1.5, q.z)).toBe(false);
  });
  it('lets cars drive under both bridges without a jump', () => {
    const roads = ['-1_-6', '-1_-7', '-2_-6'].flatMap((k) => read<ChunkData>(`chunks/${k}.json`).roads).filter(driven), tram = { body: [{ x: 0, y: 0, z: 0 }], ahead: [], dx: 1, dz: 0, v: 0 };
    for (const [x, z, most] of [[-390, -2812, 90.5], [-111, -2911, 95.8]] as const) {
      const d = new Drivers({ streets: () => roads, height: (x, z, y) => (y === undefined ? undefined : deckHeight(x, z, y)) ?? ground(x, z), bridge: streetHeight, blocked: () => false, tracks: [] }, crowd()), last = new Map<unknown, number>(); let seen = 0;
      for (let i = 0; i < 900; i++) { d.step(0.05, { x, z }, tram); for (const m of d.movers) { if (Math.hypot(m.x - x, m.z - z) > 25) { last.delete(m); continue; } const was = last.get(m); if (was !== undefined) expect(Math.abs(m.y - was), `${m.x}, ${m.z}`).toBeLessThan(0.6); last.set(m, m.y); expect(m.y).toBeLessThan(most); seen++; } }
      expect(seen).toBeGreaterThan(50);
    }
  });
  it('is drawn with its faces upwards and outwards, with few triangles', () => {
    const g = build(net, ground); let r = g.next(); while (!r.done) r = g.next();
    const { works, stones, brick, grass, glass } = r.value, count = [...Object.values(works), stones, brick, grass, glass].reduce((n, m) => n + ((m as Mesher).idx?.length ?? 0) / 3, 0);
    expect(count).toBeLessThan(70000);
    for (const m of [grass, works.paint, works.road]) for (let i = 0; i < m.nor.length; i += 4) expect(m.nor[i + 1]).toBeGreaterThanOrEqual(m === grass ? 0 : 100);
    for (const m of [works.stone, works.steel, brick, stones]) for (const v of m.pos) expect(Number.isFinite(v)).toBe(true);
    for (let s = 2; s < 140; s += 3) { const b = brow(RIGHT, s), [x, , z] = out(street.at(s), RIGHT + 0.5); if (!b.under && b.top - b.foot > 1) expect(b.top).toBeGreaterThan(PLACE.surface(x, z, 90) - 0.35); }
  });
});
