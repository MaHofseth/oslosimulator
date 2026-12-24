/**
 * Bridges and tunnels of the tram lines east of x = 400 and south of z = -300: each bridge of the map there has a deck under its rails, no
 * house stands over open track but the halls of the depot, and Dronning Eufemias gate goes over Akerselva at Bjørvika on a bridge of its own.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Walls } from '../src/car/walls';
import type { ChunkData, NetworkData } from '../src/map';
import { DECKS, deckHeight, grounded, out } from '../src/world/decks';
import { cover, land, roof } from '../src/world/land';
import { CHANNEL, OPERA, SITE, UNDER, bank, flights } from '../src/world/structures/mouth/land';
import { build } from '../src/world/structures/mouth/model';
import { BED, BOARDS, BOARDWALK, OPERAGATA, SOFFIT, WATER, onBridge } from '../src/world/structures/mouth/plan';
import { lay, stepped } from '../src/world/steps';
import { bilinear } from '../src/world/terrain';
import { wireOver, WIRE } from '../src/world/tracks';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, chunks = new Map<string, ChunkData>(), maps = new Map<ChunkData, Float32Array>();
const chunk = (x: number, z: number): ChunkData => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; let c = chunks.get(k); if (!c) chunks.set(k, c = read(`chunks/${k}`) as ChunkData); return c; };
const map = (x: number, z: number): number => { const c = chunk(x, z); let h = maps.get(c); if (!h) maps.set(c, h = Float32Array.from(c.terrain.h, (v) => v / 100)); return bilinear(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
const height = (x: number, z: number): number => land(x, z, map(x, z));
const mine = (x: number, z: number): boolean => x > 400 && z > -300;

/** Every sample of the trams' own track (not the metro's) in this part of town. */
const track = net.edges.flatMap((e, edge) => (e.third ? [] : e.y.flatMap((y, i) => {
  const x = e.p[i * 2], z = e.p[i * 2 + 1], a = Math.max(0, i - 1) * 2, b = Math.min(e.y.length - 1, i + 1) * 2, dx = e.p[b] - e.p[a], dz = e.p[b + 1] - e.p[a + 1], l = Math.hypot(dx, dz) || 1;
  return mine(x, z) ? [{ edge, e, i, x, y, z, dx: dx / l, dz: dz / l }] : [];
})));

/**
 * The bridges of the tram lines here, as the map has them (`bridge` edges, OSM bridge=yes) and where each is drawn. There are no tunnels or
 * lids under houses on these lines: the depot at Holtet has its tracks in halls (depots.ts).
 */
const BRIDGES = [
  { name: 'Nybrua over Akerselva (areas/akerselva, areas/lokka)', box: [1720, 55, 1765, 100], deck: 'Nybrua' },
  { name: 'Geitabru over the railway (areas/oslos)', box: [2155, 1580, 2205, 1645], deck: 'Geitabru' },
  { name: 'Sæter, over Nordstrandveien (areas/saeter)', box: [3950, 6390, 3975, 6420], deck: 'Trams over Nordstrandveien' },
  { name: 'Dronning Eufemias gate over Akerselva at Bjørvika (structures/mouth)', box: [1550, 1125, 1585, 1150], deck: undefined },
] as const;
const inBox = (b: readonly number[], x: number, z: number): boolean => x > b[0] && z > b[1] && x < b[2] && z < b[3];

describe('the bridges of the tram lines east and south', () => {
  it('are all known, each in one place', () => {
    const bridged = track.filter((p) => p.e.bridge);
    expect(bridged.length).toBeGreaterThan(50);
    for (const p of bridged) expect(BRIDGES.filter((b) => inBox(b.box, p.x, p.z)).length, `bridge at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`).toBe(1);
    for (const b of BRIDGES) expect(bridged.some((p) => inBox(b.box, p.x, p.z)), b.name).toBe(true);
    expect(track.some((p) => p.e.tunnel), 'a tunnel').toBe(false);
  });
  it('each have a deck under the rails', () => {
    for (const p of track) if (p.e.bridge) {
      const b = BRIDGES.find((k) => inBox(k.box, p.x, p.z))!;
      if (b.deck) {
        const d = DECKS.find((k) => k.plan.name === b.deck)!, f = d.find(p.x, p.z, 0.5);
        expect(f, `${b.deck} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`).toBeDefined();
        expect(Math.abs(f!.y - p.y), `${b.deck} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`).toBeLessThan(0.5);
      } else {
        // The street on the bridge is the land, with the river under it but at its ends, which stand on the quay and on the bank behind the boardwalk.
        expect(onBridge(p.x, p.z)).toBe(true);
        const under = SITE.floor(p.x, p.z, true), f = CHANNEL.deck.find(p.x, p.z, 6);
        expect(under !== undefined || f !== undefined, `under the rails at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
        if (under) expect(p.y - under.y).toBeGreaterThan(4.5);
        expect(Math.abs(height(p.x, p.z) - p.y), `rails at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeLessThan(0.12);
      }
    }
  });
});

describe('houses over the tracks', () => {
  it('stand over none of them, but for the halls of the depot', () => {
    const ring = (o: number[]): [number, number][] => Array.from({ length: o.length / 2 }, (_, i) => [o[i * 2], o[i * 2 + 1]]);
    const within = (r: [number, number][], x: number, z: number): boolean => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit; };
    const houses = [...new Set(track.map((p) => `${Math.floor(p.x / size)}_${Math.floor(p.z / size)}`))].flatMap((k) => (net.chunks.includes(k) ? (read(`chunks/${k}`) as ChunkData).buildings : [])).map((b) => ring(b.p));
    houses.push(...(net.landmarks ?? []).map((l) => ring(l.p)));
    const halls = net.depots.flatMap((d) => d.buildings.filter((b) => b.hall).map((b) => ring(b.p)));
    let n = 0;
    for (const p of track) if (!p.e.tunnel) { n++; const over = houses.find((r) => within(r, p.x, p.z)); if (over) expect(halls.some((h) => within(h, p.x, p.z)), `house over the track at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`).toBe(true); }
    expect(n).toBeGreaterThan(5000);
  });
});

describe('Akerselva at Bjørvika', () => {
  const over = track.filter((p) => onBridge(p.x, p.z, 0) && p.e.bridge), d = CHANNEL.deck;
  it('runs under the bridge, between its faces', () => {
    expect(over.length).toBeGreaterThan(15);
    expect(UNDER[1] - UNDER[0]).toBeGreaterThan(40); expect(UNDER[1] - UNDER[0]).toBeLessThan(48);
    // The trams cross it on the middle of the bridge, and most of their way over it lies over the water or the boardwalk.
    const wet = over.filter((p) => d.find(p.x, p.z));
    expect(wet.length / over.length).toBeGreaterThan(0.7);
    for (const p of wet) { const f = d.find(p.x, p.z)!; expect(f.s).toBeGreaterThan(UNDER[0] + 10); expect(f.s).toBeLessThan(UNDER[1] - 10); }
  });
  it('has water a metre over its bed, well under the street', () => {
    for (let s = 1; s < d.length; s += 4) { const q = d.at(s); for (const o of [-q.l + 0.5, 0, q.r - 0.5]) { const [x, , z] = out(q, o), f = SITE.floor(x, z, s > UNDER[0] && s < UNDER[1]); expect(f?.y, `bed at ${s}`).toBeCloseTo(BED, 3); } }
    expect(WATER - BED).toBeGreaterThan(0.9);
    for (const s of [10, 30, 95, 120]) { const q = d.at(s), [x, , z] = out(q, q.r + 1); expect(height(x, z) - WATER, `quay at ${s}`).toBeGreaterThan(2.8); }
  });
  it('leaves the trams, the wire and the street over it as they were', () => {
    for (const p of over) {
      for (const o of [-1.4, 0, 1.4]) { const x = p.x - p.dz * o, z = p.z + p.dx * o; expect(Math.abs(height(x, z) - p.y), `under the rails at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.15); }
      expect(roof(p.x, p.z, p.y + 1)).toBeUndefined(); expect(wireOver(p)).toBe(WIRE);
      if (d.find(p.x, p.z)) expect(cover(p.x, p.z)).toBeCloseTo(SOFFIT, 3);
    }
    // Dronning Eufemias gate is painted over it as before.
    expect(grounded([1555, 1141.6, 1572, 1150]).length).toBe(1);
  });
  it('is dry under the bridge, and has room on the boardwalk there', () => {
    const q = d.at((UNDER[0] + UNDER[1]) / 2), [x, , z] = out(q, 0);
    expect(cover(x, z)).toBeCloseTo(SOFFIT, 3);
    const walk = DECKS.find((k) => k.plan === BOARDWALK)!;
    for (let s = 0; s < walk.length; s += 2) { const w = walk.at(s), y = deckHeight(w.x, w.z, BOARDS); expect(y, `boardwalk at ${s}`).toBeCloseTo(BOARDS, 2); const r = roof(w.x, w.z, BOARDS + 0.5); if (r !== undefined) expect(r - BOARDS, `headroom at ${s}`).toBeGreaterThan(2.1); }
  });
  it('has a bank that slopes to the boardwalk, with no step in the land', () => {
    let n = 0;
    for (let s = 2; s < d.length - 2; s += 2) {
      const q = d.at(s); let last: number | undefined;
      for (let o = q.l + 0.3; o < q.l + 18; o += 1) { const [x, , z] = out(q, -o), h = height(x, z); if (last !== undefined) expect(Math.abs(h - last), `bank at ${s}, ${o}`).toBeLessThan(0.75); last = h; n++; }
      const [x, , z] = out(q, -q.l - 0.3); if (s > 8 && s < UNDER[0] - 8) expect(height(x, z) - BOARDS, `foot of the bank at ${s}`).toBeLessThan(0.4);
    }
    expect(n).toBeGreaterThan(500);
    // The map's land is left alone away from it.
    for (const [x, z] of [[1600, 1150], [1540, 1100], [1620, 1200]]) expect(bank(x, z, 4)).toBe(4);
  });
  it('has flights of steps up the bank from the boardwalk to the street, over the land under them (CLEAN2)', () => {
    const list = flights(height); lay(list);
    expect(list.length).toBe(2);
    for (const f of list) {
      const at = (t: number, k: number): [number, number] => [f.foot[0][0] + (f.foot[1][0] - f.foot[0][0]) * k + (f.head[0][0] - f.foot[0][0]) * t, f.foot[0][1] + (f.foot[1][1] - f.foot[0][1]) * k + (f.head[0][1] - f.foot[0][1]) * t];
      const [hx, hz] = at(1.03, 0.5), rise = (f.y1 - f.y0) / f.n, where = `steps from ${at(0, 0.5).map((v) => v.toFixed(0))}`;
      expect(f.y0, where).toBe(BOARDS); expect(Math.abs(f.y1 - height(hx, hz)), where).toBeLessThan(0.1);
      expect(rise, where).toBeGreaterThan(0.12); expect(rise, where).toBeLessThan(0.2);
      for (let t = 0.01; t < 1; t += 0.05) for (const k of [0.05, 0.5, 0.95]) {
        const [x, z] = at(t, k), y = stepped(x, z);
        expect(y, `${where}, at ${t.toFixed(2)}`).toBeCloseTo(f.y0 + rise * (Math.floor(t * f.n) + 1), 3);
        expect(height(x, z), `land through the ${where}, at ${t.toFixed(2)}`).toBeLessThan(y! - 0.02);
      }
    }
  });
  it('has walls for the van and the walker along the quay, but none across the street', () => {
    const walls = new Walls(); CHANNEL.walls(walls, 'mouth', (x, z, y) => SITE.surface(x, z, map(x, z) ?? y));
    for (const p of over) expect(walls.touch(p.x, p.z, 1.6, p.y + 0.2, p.y + 3.5), `wall at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeUndefined();
    const q = d.at(20), [x, , z] = out(q, q.r); expect(walls.touch(x, z, 0.5, height(x, z) + 0.2, height(x, z) + 1)).toBeDefined();
  });
  it('carries Operagata over it on a deck with railings, level with the street on both banks, with nothing across it for the van', () => {
    const deck = DECKS.find((k) => k.plan === OPERAGATA)!, walls = new Walls(); CHANNEL.walls(walls, 'mouth', (x, z, y) => SITE.surface(x, z, map(x, z) ?? y));
    expect(OPERA[1] - OPERA[0]).toBeGreaterThan(15); expect(OPERA[0]).toBeGreaterThan(UNDER[1] + 30);
    for (let s = 0; s <= deck.length; s += 1) for (const o of [-8.5, -4, 0, 4, 9]) { const q = deck.at(s), [x, , z] = out(q, o); expect(deckHeight(x, z, q.y), `deck at ${s}, ${o}`).toBeCloseTo(q.y, 1); }
    for (const s of [0, deck.length]) { const q = deck.at(s); expect(Math.abs(height(q.x, q.z) - q.y), `step where it lands, at ${s}`).toBeLessThan(0.15); }
    for (let s = 1; s < deck.length; s += 1) for (const o of [-6, 0, 6]) { const q = deck.at(s), [x, , z] = out(q, o); expect(walls.touch(x, z, 1, q.y + 0.2, q.y + 3), `wall across Operagata at ${s}, ${o}`).toBeUndefined(); }
    expect(OPERAGATA.rails).toEqual(['bars', 'bars']);
  });
  it('has a deck or a bridge wherever a street or a path of the map crosses its water', () => {
    const roads = ['3_2', '3_1'].flatMap((k) => (read(`chunks/${k}`) as ChunkData).roads), wet: string[] = [], over: string[] = [];
    // Which bank a place is beyond, 1 west and -1 east, or 0 if it is over the channel or past its ends.
    const bankOf = (x: number, z: number): number => { const f = CHANNEL.deck.find(x, z, 40); if (!f || f.s < 0.5 || f.s > CHANNEL.deck.length - 0.5) return 0; const q = CHANNEL.deck.at(f.s); return f.side > q.r + 0.5 ? 1 : f.side < -q.l - 0.5 ? -1 : 0; };
    for (const r of roads) {
      const sides = new Set(Array.from({ length: r.p.length / 2 }, (_, i) => bankOf(r.p[2 * i], r.p[2 * i + 1])));
      if (!sides.has(1) || !sides.has(-1)) continue; // it does not go from one bank to the other
      over.push(`${r.t} from ${r.p[0].toFixed(0)},${r.p[1].toFixed(0)}`);
      for (let i = 2; i < r.p.length; i += 2) {
        const [ax, az, bx, bz] = [r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
        for (let k = 0; k <= n; k++) {
          const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
          if (SITE.floor(x, z)?.y !== BED) continue; // not over its open water
          if (deckHeight(x, z, 3) === undefined && deckHeight(x, z, BOARDS) === undefined && !onBridge(x, z, 0)) wet.push(`${r.t} ${r.w} m wide from ${ax.toFixed(0)},${az.toFixed(0)} to ${bx.toFixed(0)},${bz.toFixed(0)}`);
        }
      }
    }
    // Operagata, its two pavements, and the streets and paths of Dronning Eufemias gate.
    expect(over.length, over.join('; ')).toBeGreaterThanOrEqual(3);
    expect([...new Set(wet)]).toEqual([]);
  });
  it('is light, and whole', () => {
    const { works, water, wood } = build(height); let n = 0;
    for (const m of [works.road, works.stone, works.steel, works.paint, works.lamp, water, wood]) { const p = m.part(); if (!p) continue; n += p.idx!.length / 3; for (const v of p.pos) expect(Number.isFinite(v)).toBe(true); }
    expect(n).toBeGreaterThan(1500); expect(n).toBeLessThan(14000);
  });
});
