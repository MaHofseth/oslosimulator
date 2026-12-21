/** Sinsenkrysset: levels that fit together, room for the tram, and cars, van and walker on the right one. */
import { driven } from '../src/world/street/roads';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import { Walls } from '../src/car/walls';
import type { ChunkData, NetworkData } from '../src/map';
import { CUTS, RING3, TRAM } from '../src/world/areas/sinsen/cuts';
import { fine } from '../src/world/areas/sinsen/fine';
import { BOX, surface } from '../src/world/areas/sinsen/land';
import { SINSEN } from '../src/world/areas/sinsen/plan';
import { DECKS, deckHeight, grounded, out, streetHeight } from '../src/world/decks';
import { below, land, roof } from '../src/world/land';
import { bilinear } from '../src/world/terrain';
import { Drivers, type Street } from '../src/world/traffic/drivers';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, chunks = new Map<string, ChunkData>();
const chunk = (x: number, z: number): ChunkData => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; let c = chunks.get(k); if (!c) chunks.set(k, c = read(`chunks/${k}`) as ChunkData); return c; };
const maps = new Map<ChunkData, Float32Array>();
const map = (x: number, z: number): number => { const c = chunk(x, z); let h = maps.get(c); if (!h) maps.set(c, h = Float32Array.from(c.terrain.h, (v) => v / 100)); return bilinear(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
const height = (x: number, z: number): number => land(x, z, map(x, z));
const inside = (x: number, z: number): boolean => x > BOX[0] + 5 && x < BOX[2] - 5 && z > BOX[1] + 5 && z < BOX[3] - 5;
/** Places along every track here. */
const spots = net.edges.flatMap((e, edge) => e.y.flatMap((y, i) => {
  const x = e.p[i * 2], z = e.p[i * 2 + 1], a = Math.max(0, i - 1) * 2, b = Math.min(e.y.length - 1, i + 1) * 2, dx = e.p[b] - e.p[a], dz = e.p[b + 1] - e.p[a + 1], l = Math.hypot(dx, dz);
  return inside(x, z) && !e.third ? [{ edge, i, x, y, z, dx: dx / l, dz: dz / l, e }] : []; // the metro is the scenery's here, or deep down
}));
const decks = DECKS.filter((d) => SINSEN.includes(d.plan)), walls = new Walls();
for (const d of decks) d.walls(walls, 'deck', () => Math.min(...d.stations.map((q) => q.y)) - 14);
for (const c of CUTS) c.walls(walls, 'cut', (x, z, y) => surface(x, z, y));

describe('the tram at Sinsenkrysset', () => {
  it('has room on every track', () => {
    expect(spots.length).toBeGreaterThan(400);
    for (const p of spots) {
      expect(walls.touch(p.x, p.z, 1.65, p.y + 0.6, p.y + 3.8), `wall at ${p.x}, ${p.z}`).toBeUndefined();
      for (const o of [-1.4, 0, 1.4]) {
        const x = p.x - p.dz * o, z = p.z + p.dx * o, under = below(x, z, p.y) ?? height(x, z);
        if (!p.e.bridge) { expect(under - p.y, `ground at ${x}, ${z}`).toBeLessThan(0.13); expect(under - p.y, `ground at ${x}, ${z}`).toBeGreaterThan(-0.35); }
        const top = roof(x, z, p.y + 1); if (top !== undefined) expect(top - p.y, `roof at ${x}, ${z}`).toBeGreaterThan(5.4);
      }
      if (p.e.tunnel) expect(roof(p.x, p.z, p.y + 1) ?? p.y + 5.55).toBeLessThan(p.y + 6);
    }
  });
  it('has rails without steps, no steeper than elsewhere', () => {
    for (const p of spots) if (p.i) expect(Math.abs(p.y - p.e.y[p.i - 1]) / (p.e.length / (p.e.y.length - 1))).toBeLessThan(0.0705);
    for (const { e } of spots) for (const [node, y] of [[e.a, e.y[0]], [e.b, e.y[e.y.length - 1]]]) expect(Math.abs(net.nodes[node].y - y)).toBeLessThan(0.011);
  });
  it('goes through two tunnels of about 25 and 48 m', () => {
    expect(TRAM.plan.covered.map(([a, b]) => Math.round(b - a))).toEqual([25, 48]);
    for (const c of CUTS) for (const [a, b] of c.plan.covered) for (let s = a; s <= b; s += 2) for (const o of [-1, 0, 1]) {
      const q = c.deck.at(s), [x, , z] = out(q, o * c.plan.inner); expect(surface(x, z, 0) - q.y, `${c.plan.name} ${s}`).toBeGreaterThan(c.plan.clear + 0.08);
    }
  });
});

describe('the ground there', () => {
  it('is whole, faces up, and meets the map at its edges', () => {
    let area = 0;
    fine(3000, -2500, 500, map, (p) => {
      for (let i = 2; i < p.length; i++) { const [a, b, c] = [p[0], p[i - 1], p[i]], up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]); expect(up).toBeGreaterThan(-1e-6); area += up / 2; }
    });
    const all = (BOX[2] - 3000) * (-2000 - BOX[1]); expect(Math.abs(area - all)).toBeLessThan(all * 2e-4);
    for (let x = BOX[0]; x <= BOX[2]; x += 7) for (const z of [BOX[1], BOX[3]]) expect(height(x, z)).toBeCloseTo(map(x, z), 3);
    for (let z = BOX[1]; z <= BOX[3]; z += 7) for (const x of [BOX[0], BOX[2]]) expect(height(x, z)).toBeCloseTo(map(x, z), 3);
  });
  it('meets every road where its bridge ends', () => {
    for (const d of decks) for (const [s, way] of [[0, -1], [d.length, 1]]) {
      const q = d.at(s), x = q.x + q.dx * way * 1.2, z = q.z + q.dz * way * 1.2, next = deckHeight(x, z, q.y) ?? height(x, z);
      expect(Math.abs(next - q.y), `${d.plan.name} at ${s}`).toBeLessThan(0.45);
    }
  });
  it('has no mound of land where Ring 3 comes off its viaduct', () => {
    const d = decks.find((d) => d.plan.name.startsWith('Ring 3 over'))!, q = d.at(0);
    for (let side = -q.l + 1; side < q.r - 1; side++) for (const on of [-6, -3, -1, 0.5, 2, 5]) {
      const x = q.x - q.dx * on - q.dz * side, z = q.z - q.dz * on + q.dx * side;
      expect(height(x, z) - (on < 0 ? deckHeight(x, z, 110.2) ?? 110 : q.y), `${on}, ${side}`).toBeLessThan(on < 0 ? 0 : 0.27);
    }
  });
  it('lets the bridges clear the roads under them', () => {
    for (const p of RING3.deck.stations) for (const o of [-8, -5, 5, 8]) { const [x, , z] = out(p, o), top = roof(x, z, p.y + 1); if (top !== undefined) expect(top - p.y).toBeGreaterThan(4.5); }
    for (const d of decks) for (const q of d.stations) if (q.s > 3 && q.s < d.length - 3) expect(q.y - height(q.x, q.z), `${d.plan.name} at ${q.s}`).toBeGreaterThan(0.05);
  });
});

describe('whoever moves about there', () => {
  it('goes over and under', () => {
    const g = new CityGround(net, [], height);
    expect(g.height(3170, -2124.4, 119.3)).toBeCloseTo(119.4, 1); // Trondheimsveien
    expect(g.height(3159, -2149.3, 113.3)).toBeCloseTo(113.32, 1); // the roundabout
    expect(g.height(3159, -2149.3, 107.5)).toBeLessThan(108); // Ring 3 under it
    const q = TRAM.deck.at(80); expect(g.height(q.x, q.z, q.y + 0.1)).toBeCloseTo(q.y, 1); expect(g.height(q.x, q.z, q.y + 6)! - q.y).toBeGreaterThan(5.6);
    const u = CUTS[2].deck.at(30); expect(g.height(u.x, u.z, u.y)).toBeCloseTo(u.y, 1);
    for (const d of decks) for (let s = 1; s < d.length - 1; s += 2) { const p = d.at(s); expect(g.height(p.x, p.z, p.y + 0.3)).toBeCloseTo(p.y, 0); }
  });
  it('drives cars, bicycles and scooters along the bridges at their height, and on Ring 3 below', () => {
    const streets = (x: number, z: number): Street[] => chunk(x, z).roads.filter(driven);
    let seed = 1; const random = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const d = new Drivers({ streets, height: (x, z, y) => (y === undefined ? undefined : deckHeight(x, z, y)) ?? height(x, z), bridge: streetHeight, blocked: () => false, tracks: [] }, random);
    const tram = { body: [{ x: 0, y: 0, z: 0 }], ahead: [], dx: 1, dz: 0, v: 0 }, last = new Map<unknown, number>(); let high = 0, low = 0; const kinds = new Set<string>();
    for (let i = 0; i < 4000; i++) {
      d.step(0.05, { x: 3160, z: -2130 }, tram);
      for (const m of d.movers) {
        if (!inside(m.x, m.z)) continue;
        kinds.add(m.kind);
        const was = last.get(m); if (was !== undefined) expect(Math.abs(m.y - was), `jump of a ${m.kind} at ${m.x}, ${m.z}`).toBeLessThan(0.6);
        last.set(m, m.y);
        if (m.y > 117) high++; else if (RING3.deck.find(m.x, m.z) && m.y < 111) low++;
      }
    }
    expect(high).toBeGreaterThan(50); expect(low).toBeGreaterThan(50); expect(kinds.size).toBe(4);
  });
  it('lets a bicycle all the way round the roundabout, with no railing of the cutting across it', () => {
    for (const d of decks.filter((d) => d.plan.name.startsWith('Roundabout'))) for (let s = -6; s <= d.length + 6; s += 0.5) for (const side of [-3, 0, 3]) {
      const q = d.at(Math.max(0, Math.min(d.length, s))), on = s - q.s, x = q.x + q.dx * on - q.dz * side, z = q.z + q.dz * on + q.dx * side;
      expect(walls.touch(x, z, 0.4, q.y + 0.4, q.y + 1.8), `${d.plan.name} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeUndefined();
    }
  });
  it('finds no street painted on the ground under a bridge', () => {
    const bridge = [3268.2, -2208.6, 3184.6, -2136.8, 3109.4, -2073, 3057.3, -2026.7]; expect(grounded(bridge).flat().length).toBeLessThan(12);
    expect(grounded([3317.4, -2018.8, 3231, -2084, 3181.2, -2129.2, 3131.8, -2185.7])).toHaveLength(1);
  });
});
