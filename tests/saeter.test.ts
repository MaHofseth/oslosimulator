/** The viaduct at Sæter: the trams above, Nordstrandveien and Fjellklangveien below, the stairs between them, and no jump from one level to the other. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import { Loose } from '../src/car/loose';
import { Car, IDLE } from '../src/car/physics';
import { Walker } from '../src/car/walker';
import { Walls } from '../src/car/walls';
import type { ChunkData, NetworkData } from '../src/map';
import { build } from '../src/world/areas/saeter';
import { SITE } from '../src/world/areas/saeter/land';
import { BRIDGE, SAETER, STAIRS, beneath } from '../src/world/areas/saeter/plan';
import { DECKS, deckHeight, grounded, out, streetHeight } from '../src/world/decks';
import { cover, land, roof, support } from '../src/world/land';
import { driven } from '../src/world/street/roads';
import { layout, RISE } from '../src/world/stops/layout';
import { bilinear } from '../src/world/terrain';
import { wireOver, WIRE } from '../src/world/tracks';
import { Drivers } from '../src/world/traffic/drivers';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, chunks = new Map<string, ChunkData>(), maps = new Map<ChunkData, Float32Array>(), BOX = SITE.box;
const chunk = (x: number, z: number): ChunkData => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; let c = chunks.get(k); if (!c) chunks.set(k, c = read(`chunks/${k}`) as ChunkData); return c; };
const map = (x: number, z: number): number => { const c = chunk(x, z); let h = maps.get(c); if (!h) maps.set(c, h = Float32Array.from(c.terrain.h, (v) => v / 100)); return bilinear(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
const height = (x: number, z: number): number => land(x, z, map(x, z)), inside = (x: number, z: number): boolean => x > BOX[0] + 5 && x < BOX[2] - 5 && z > BOX[1] + 5 && z < BOX[3] - 5;
const decks = DECKS.filter((d) => SAETER.includes(d.plan)), bridge = decks.find((d) => d.plan === BRIDGE)!, walls = new Walls(); for (const d of decks) d.walls(walls, 'deck', height);
const EDGES = [66, 67, 80, 119, 120, 121], spots = EDGES.flatMap((edge) => { const e = net.edges[edge]; return e.y.flatMap((y, i) => {
  const x = e.p[i * 2], z = e.p[i * 2 + 1], a = Math.max(0, i - 1) * 2, b = Math.min(e.y.length - 1, i + 1) * 2, dx = e.p[b] - e.p[a], dz = e.p[b + 1] - e.p[a + 1], l = Math.hypot(dx, dz); return z > 6300 && z < 6540 ? [{ edge, i, x, y, z, dx: dx / l, dz: dz / l, e }] : [];
}); });
/** The middle of the streets below, as [x, z], from west to east and from the crossing southwards. */
const STREET: [number, number][] = [[3913.4, 6405], [3924.5, 6405.1], [3935.4, 6405.2], [3946.9, 6405.5], [3955.7, 6406.1], [3972.1, 6407.7], [3981.2, 6408.9], [3991.8, 6410.5], [4000.5, 6412.1], [4008, 6413.4]];
const LANE: [number, number][] = [[3955.6, 6407.8], [3956.2, 6411.1], [3958.7, 6419.7], [3960.8, 6431], [3960.3, 6435.2], [3958.8, 6443.5], [3954, 6465.1], [3953.8, 6470.8]];
const shift = (l: [number, number][], o: number): [number, number][] => l.map(([x, z], i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - ((b[1] - a[1]) / d) * o, z + ((b[0] - a[0]) / d) * o]; });

describe('the rails', () => {
  it('lie at the true height on the bridge, and join at every end', () => {
    for (const p of spots) if (p.edge === 67 || p.edge === 120) { expect(p.y).toBeGreaterThan(117.4); expect(p.y).toBeLessThan(117.6); }
    for (const id of EDGES) { const e = net.edges[id]; expect(net.nodes[e.a].y).toBe(e.y[0]); expect(net.nodes[e.b].y).toBe(e.y.at(-1)); }
  });
  it('climb gently, without a bend', () => {
    expect(spots.length).toBeGreaterThan(200);
    for (const { e, i, y, z } of spots) { const st = e.length / (e.y.length - 1); if (i) expect(Math.abs(y - e.y[i - 1]) / st, `slope at ${z}`).toBeLessThan(0.0451); if (i > 3 && i < e.y.length - 4) expect(Math.abs(e.y[i + 4] - 2 * y + e.y[i - 4]) / (4 * st) ** 2, `bend at ${z}`).toBeLessThan(1 / 500); }
  });
  it('lie on the deck or on the bank, with nothing in the way of the trams and the wire at its height', () => {
    for (const p of spots) if (inside(p.x, p.z)) {
      for (const o of [-1.4, 0, 1.4]) { const x = p.x - p.dz * o, z = p.z + p.dx * o, d = (deckHeight(x, z, p.y) ?? height(x, z)) - p.y; expect(d, `under the rails at ${x}, ${z}`).toBeLessThan(0.08); expect(d, `under the rails at ${x}, ${z}`).toBeGreaterThan(-0.2); }
      expect(walls.touch(p.x, p.z, 1.9, p.y + 0.3, p.y + 3.8), `wall at ${p.x}, ${p.z}`).toBeUndefined(); expect(roof(p.x, p.z, p.y + 1)).toBeUndefined(); expect(wireOver(p)).toBe(WIRE);
    }
  });
});

describe('what is under and beside them', () => {
  it('has room for a lorry over both streets and for people on the pavements, and no column in the way', () => {
    for (const [l, half, high] of [[STREET, 4.5, 4.5], [STREET, 6.9, 3], [LANE, 2, 3.5]] as const) for (const o of [-half, 0, half]) for (const [x, z] of shift(l, o)) {
      const y = height(x, z), c = roof(x, z, y + 1); if (c !== undefined) expect(c - y, `at ${x}, ${z}`).toBeGreaterThan(high);
      expect(walls.touch(x, z, 0.3, y + 0.2, y + 3), `column at ${x}, ${z}`).toBeUndefined();
    }
    const under = roof(3963, 6407, 113)!; expect(under - height(3963, 6407)).toBeGreaterThan(4.6);
  });
  it('is dry under the deck, and wet beside it', () => { for (const s of [12, 24, 40, 55]) { const q = bridge.at(s); expect(cover(q.x, q.z), `at ${s}`).toBeCloseTo(q.y - 0.95, 1); } expect(cover(3945, 6405)).toBeUndefined(); expect(cover(3985, 6409)).toBeUndefined(); });
  it('has both streets as the map has them, and only the stairs not painted on the ground', () => { const whole = grounded(STREET.flat()); expect(whole.length).toBe(1); expect([...whole[0].slice(0, 2), ...whole[0].slice(-2)]).toEqual([...STREET[0], ...STREET.at(-1)!]); expect(grounded([3953.6, 6397, 3952.7, 6392.7], true).flat().length).toBeLessThan(5); });
  it('has the land under its ends, and slopes there', () => { for (const s of [2, bridge.length - 2]) { const q = bridge.at(s); expect(q.y - height(q.x, q.z)).toBeLessThan(1.8); } for (const s of [22, 40]) { const q = bridge.at(s); expect(q.y - height(q.x, q.z)).toBeGreaterThan(5); } });
  it('has platforms at the height of the rails, where the stairs end', () => {
    const at = layout({ ...net, lines: [], stops: net.stops.filter((s) => s.name === 'Sæter') }); expect(at.length).toBe(2);
    for (const p of at) for (const r of p.runs) for (const q of r) { expect(q.y).toBeGreaterThan(116.6); const x = q.x + q.nx * (q.e + 0.5), z = q.z + q.nz * (q.e + 0.5); if (inside(x, z)) expect(q.y + RISE - height(x, z), `under the platform at ${x}, ${z}`).toBeGreaterThan(-0.02); }
    for (const l of STAIRS) { const [x, z, y] = l.at(-1)!; expect(Math.min(...at.flatMap((p) => p.runs.flat()).map((q) => Math.hypot(q.x + q.nx * 3 - x, q.z + q.nz * 3 - z)))).toBeLessThan(3); expect(Math.abs(height(x, z) - y)).toBeLessThan(0.6); }
  });
  it('keeps street lamps clear of the deck', () => { for (const q of bridge.stations) for (const o of [-q.l - 0.5, 0, q.r + 0.5]) { const [x, , z] = out(q, o); expect(beneath(x, z), `at ${x}, ${z}`).toBe(true); } for (const [x, z] of [[3945, 6402], [3970, 6402.3]]) expect(beneath(x, z)).toBe(false); });
  it('is light, and whole', () => {
    const { works, bed, wood } = build(); let n = 0; for (const m of [works.road, works.stone, works.steel, works.paint, works.lamp, bed, wood]) { const p = m.part(); if (!p) continue; n += p.idx!.length / 3; for (const v of p.pos) expect(Number.isFinite(v)).toBe(true); }
    expect(n).toBeGreaterThan(1500); expect(n).toBeLessThan(12000);
  });
});

describe('whoever is on the move there', () => {
  const all = new CityGround(net, [], height); for (const d of DECKS) d.walls(all.walls, 'deck', height);
  it('drives the van under the bridge both ways and down the lane without a bump', () => {
    for (const [name, l] of [['east', shift(STREET, 2.2)], ['west', shift(STREET, -2.2).reverse()], ['south', LANE]] as const) {
      const car = new Car(all), [a, b] = l; let bump = 0, i = 1, top = 0; car.onBump = (k) => { bump = Math.max(bump, k); }; car.place(a[0], height(...a), a[1], Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])));
      for (let t = 0; t < 60 && i < l.length; t += 1 / 60) {
        while (i < l.length && Math.hypot(l[i][0] - car.x, l[i][1] - car.z) < 5) i++;
        const to = l[Math.min(i, l.length - 1)], want = Math.atan2(-(to[0] - car.x), -(to[1] - car.z)), off = Math.atan2(Math.sin(want - car.yaw), Math.cos(want - car.yaw));
        car.step(1 / 60, { gas: car.speed < 7 ? 0.8 : 0, turn: Math.max(-1, Math.min(1, -off * 3)), handbrake: false, boost: false }); top = Math.max(top, car.y - height(car.x, car.z));
      }
      const to = l.at(-1)!; expect(Math.hypot(to[0] - car.x, to[1] - car.z), `${name} does not arrive`).toBeLessThan(6); expect(bump, `${name} bumps`).toBeLessThan(0.5); expect(top, `${name} is lifted`).toBeLessThan(0.4);
    }
  });
  it('lets somebody on foot climb both stairs to the stop and come down again, and not fall off the bridge', () => {
    const go = (l: (readonly [number, number])[], y: number): Walker => { const w = new Walker(all); w.place(l[0][0], y, l[0][1], 0); for (let t = 0, i = 1; t < 90 && i < l.length; t += 1 / 60) { if (Math.hypot(l[i][0] - w.x, l[i][1] - w.z) < 0.35) { i++; continue; } w.yaw = Math.atan2(-(l[i][0] - w.x), -(l[i][1] - w.z)); w.step(1 / 60, { ahead: 1, side: 0, run: false }); } return w; };
    for (const l of STAIRS) {
      const way = l.map(([x, z]) => [x, z] as const), foot = [way[0][0] + 0.3, way[0][1] + 2.5] as const, end = way.at(-1)!;
      const up = go([foot, ...way], height(...foot)); expect(Math.hypot(up.x - end[0], up.z - end[1]), 'does not get up').toBeLessThan(0.5); expect(up.y).toBeGreaterThan(117);
      const down = go([...way].reverse().concat([foot]), up.y); expect(Math.hypot(down.x - foot[0], down.z - foot[1]), 'does not get down').toBeLessThan(0.5); expect(down.y).toBeLessThan(113);
    }
    for (const o of [-12, 12]) { const q = bridge.at(26), [x, , z] = out(q, o); expect(go([[q.x, q.z], [x, z]], q.y).y, 'fell off').toBeGreaterThan(116.5); }
  });
  it('carries a derailed tram over the bridge both ways, and lets one through under it both ways', () => {
    const over = (o: number, back: boolean) => ({ at: (k: number) => { const q = bridge.at(back ? bridge.length - k : k), [x, , z] = out(q, o); return { x, z }; }, from: 35, to: bridge.length - 2, y: 117.2 });
    const lane = (p: readonly (readonly [number, number])[]) => { const d = [0]; p.forEach(([x, z], i) => { if (i) d.push(d[i - 1] + Math.hypot(x - p[i - 1][0], z - p[i - 1][1])); }); const at = (k: number) => { let i = 1; while (i < p.length - 1 && d[i] < k) i++; const t = (k - d[i - 1]) / (d[i] - d[i - 1]); return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, z: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t }; }; return { at, from: 35, to: d.at(-1)! - 2, y: height(at(35).x, at(35).z) }; };
    for (const [name, { at, from, to, y }] of [['out', over(2, false)], ['in', over(-2, true)], ['east', lane(shift(STREET, 2.2))], ['west', lane(shift(STREET, -2.2).reverse())]] as const) {
      const below = name === 'east' || name === 'west'; let met = false;
      let last = y; const l = new Loose(all, (b) => { const a = at(from - b), c = at(from - b + 1), d = Math.hypot(c.x - a.x, c.z - a.z) || 1; last = all.height(a.x, a.z, last) ?? last; return { ...a, y: last, dx: (c.x - a.x) / d, dz: (c.z - a.z) / d }; }, 3);
      let k: number = from, p = l.pose(0), before = p.y;
      for (let t = 0; t < 60 && k < to; t += 1 / 60) {
        while (k < to && Math.hypot(at(k).x - p.x, at(k).z - p.z) < 9) k++;
        const g = at(k), want = Math.atan2(-(g.x - p.x), -(g.z - p.z)), yaw = Math.atan2(-p.dx, -p.dz), off = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
        l.step(1 / 60, { ...IDLE, gas: l.v < 8 ? 0.8 : 0, turn: Math.max(-1, Math.min(1, -off * 3)) }); p = l.pose(0); expect(Math.abs(p.y - before), `${name} at ${k} m`).toBeLessThan(0.3); before = p.y; if (below && bridge.find(p.x, p.z)) { met = true; expect(p.y, `${name} is up on the deck`).toBeLessThan(114); }
      }
      expect(k, `${name} gets stuck`).toBeGreaterThanOrEqual(to); if (below) expect(met, `${name} never came under it`).toBe(true); else expect(p.y).toBeGreaterThan(115.8);
    }
  });
  it('has the cars and bicycles of the town pass below, never up on the deck', () => {
    let seed = 1; const random = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const d = new Drivers({ streets: (x, z) => chunk(x, z).roads.filter(driven), height: (x, z, y) => { const h = height(x, z); return y === undefined ? h : support(x, y, z, h); }, bridge: (x, z, dx, dz) => streetHeight(x, z, dx, dz), blocked: () => false, tracks: [] }, random);
    const tram = { body: [{ x: 0, y: 0, z: 0 }], ahead: [], dx: 1, dz: 0, v: 0 }, last = new Map<unknown, number>(); let under = 0;
    for (let i = 0; i < 4000; i++) { d.step(0.05, { x: 3963, z: 6407 }, tram); for (const m of d.movers) { if (!inside(m.x, m.z)) { last.delete(m); continue; } const was = last.get(m); if (was !== undefined) expect(Math.abs(m.y - was), `jump of a ${m.kind} at ${m.x}, ${m.z}`).toBeLessThan(0.6); last.set(m, m.y); if (bridge.find(m.x, m.z)) { under++; expect(m.y).toBeLessThan(114); } } }
    expect(under).toBeGreaterThan(20);
  });
});
