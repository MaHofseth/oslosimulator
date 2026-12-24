import { beforeAll, describe, expect, it } from 'vitest';
import { axis } from '../src/world/areas/frognerparken/axis';
import { FIGURES } from '../src/world/areas/frognerparken/figures';
import { Works } from '../src/world/areas/frognerparken/kit';
import { DECKS, FARM, HOUSES, MASTS, PLANKS, WINGS } from '../src/world/areas/frognerparken/places';
import { BRIDGE, FLOORS, floorAt, LEVEL, local, MONOLITH, OWN, onBridge, park, paved, STAIRS, WATER, within, type Spot } from '../src/world/areas/frognerparken/plan';
import { benches, clearOf, posts, sides } from '../src/world/areas/frognerparken/sides';
import { BANDS, BRIDGE_BRONZES, LAND, LOWER, STONE_GROUPS, TREE_GROUPS, UPPER } from '../src/world/areas/frognerparken/survey';
import { rounds, standing } from '../src/world/areas/frognerparken/walks';
import type { Set as Houses } from '../src/world/areas/gronland/kit';
import { inside } from '../src/world/index2d';
import { built, SITES } from '../src/world/land';
import { Mesher } from '../src/world/mesh';
import { lay, stepped } from '../src/world/steps';
import { net, place, drain, route, walk } from './grounds';

const BOX = [-1850, -1230, -940, -500] as const;
let m: Awaited<ReturnType<typeof place>>, w: Works, beside: Works;
const spots = (p: readonly number[]): Spot[] => Array.from({ length: p.length / 2 }, (_, i): Spot => [p[2 * i], p[2 * i + 1]]);
beforeAll(async () => {
  m = await place(BOX); w = new Works([-1450, -880]); beside = new Works([-1450, -880]); const houses: Houses = { wall: new Mesher(-1450, -880), glass: new Mesher(-1450, -880) };
  drain(axis(w, m.g)); drain(sides(beside, houses, m.g, m.roads)); lay([...w.flights, ...beside.flights], [...w.landings, ...beside.landings]);
});
/** The walls one bumps into as pieces on the ground: ends, and from where to where they reach up. */
const pieces = (hard: readonly number[]): { a: Spot; b: Spot; y0: number; y1: number }[] => { const l = []; for (let i = 0; i < hard.length; i += 18) { const q = hard.slice(i, i + 18); l.push({ a: [q[0], q[2]] as Spot, b: [q[3], q[5]] as Spot, y0: q[1], y1: Math.max(q[7], q[16]) }); } return l; };
const gap = ([x, z]: Spot, a: Spot, b: Spot): number => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };

describe('the land of the park', () => {
  it('is packed as it was measured: whole pairs of digits, and no cliff that is none', () => {
    for (const r of LAND.rows) { const t = r.split(':')[1]; expect(t.length % 2).toBe(0); expect(t).toMatch(/^[0-9a-z]*$/); expect(Number(r.split(':')[0]) + t.length / 2).toBeLessThanOrEqual(LAND.nx); }
    for (const [x0, z0, x1, z1] of BANDS) for (let x = x0 + 10; x < x1 - 10; x += 5) for (let z = z0 + 10; z < z1 - 10; z += 5) { const h = m.g(x, z); expect(h, `${x}, ${z}`).toBeGreaterThan(24); expect(h, `${x}, ${z}`).toBeLessThan(62); expect(Math.abs(h - m.g(x + 5, z)), `${x}, ${z}`).toBeLessThan(7.5); }
    expect(BANDS.length).toBe(SITES.filter((s) => BANDS.some((b) => b.every((v, i) => v === s.box[i]))).length);
  });
  it('lies under the ponds, the floors and the bridge', () => {
    for (const [ring, y] of [[LOWER, WATER.lower], [UPPER, WATER.upper]] as const) { let n = 0; const p = spots(ring), x0 = Math.min(...p.map((q) => q[0])), x1 = Math.max(...p.map((q) => q[0])), z0 = Math.min(...p.map((q) => q[1])), z1 = Math.max(...p.map((q) => q[1])); for (let x = x0; x < x1; x += 4) for (let z = z0; z < z1; z += 4) if (within(ring, x, z) && p.every((q, i) => gap([x, z], q, p[(i + 1) % p.length]) > 7.1)) { n++; expect(m.g(x, z), `${x}, ${z}`).toBeLessThan(y); } expect(n).toBeGreaterThan(50); }
    for (let u = -64; u < 60; u += 2.3) for (let v = 400; v < 631; v += 2.3) { const y = floorAt(u, v); if (y !== undefined) expect(m.g(...park(u, v)), `${u}, ${v}`).toBeLessThan(y + 0.01); }
    for (let v = BRIDGE.v0; v < BRIDGE.v1; v += 2) for (const u of [BRIDGE.left + 0.5, -2, BRIDGE.right - 0.5]) expect(m.g(...park(u, v)), `${u}, ${v}`).toBeLessThan(BRIDGE.y);
    for (const d of DECKS) for (let x = -1212; x < -1156; x += 3) for (let z = -984; z < -893; z += 3) if (within(d.p.flat(), x, z)) expect(m.g(x, z), `${x}, ${z}`).toBeLessThan(d.y + 0.01);
  });
});

describe('what stands in the park', () => {
  it('takes the place of houses of the map, each of one', () => {
    let found = 0; for (const [x, z] of OWN) { const n = m.buildings.filter((b) => inside(x, z, b.p)).length; expect(n, `${x}, ${z}`).toBeLessThanOrEqual(1); found += n; } expect(found).toBeGreaterThanOrEqual(HOUSES.length - 1);
  });
  it('has every group of figures of the survey, each one of ours', () => {
    expect(BRIDGE_BRONZES.length / 2).toBe(58); expect(TREE_GROUPS.length / 2).toBe(20); expect(STONE_GROUPS.length / 2).toBe(36); expect(w.put.length).toBeGreaterThanOrEqual(58 + 20 + 36);
    for (const p of w.put) expect(Object.keys(FIGURES)).toContain(p.kind);
  });
  it('is as high as the laser says', () => { expect(LEVEL.column).toBeCloseTo(53, 1); expect(FARM.main.ridge).toBeGreaterThan(50); expect(FARM.main.ridge).toBeLessThan(52.5); for (const q of WINGS) { expect(q.ridge).toBeGreaterThan(q.eaves + 2); expect(q.ridge).toBeLessThan(48); } });
  it('has stairs from each floor to the next', () => { for (const s of STAIRS) expect(Math.abs(s.y1 - s.y0) / s.n).toBeLessThan(0.21); for (let i = 1; i < FLOORS.length; i++) expect(FLOORS[i].v0).toBe(FLOORS[i - 1].v1); });
  it('keeps off the rails, the stops and the streets', () => {
    const cars = m.roads.filter((r) => r.t === 'r' && r.w >= 5), clear = clearOf(cars);
    for (const { a, b } of [...pieces(w.hard), ...pieces(beside.hard)]) {
      const mid: Spot = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const p of [a, mid, b]) expect(clear(...p), `at ${p.map(Math.round)}`).toBeGreaterThan(0);
      for (const r of m.rails) if (Math.abs(r[0] - mid[0]) < 60 && Math.abs(r[1] - mid[1]) < 60) expect(gap(r, a, b), `at ${mid.map(Math.round)}`).toBeGreaterThan(3);
      for (const q of m.stops) expect(gap(q.at, a, b), `${q.name}, at ${mid.map(Math.round)}`).toBeGreaterThan(6);
    }
    for (const p of MASTS) expect(clear(...p)).toBeGreaterThan(0.5);
  });
  it('leaves the paths free: benches and lamps beside them, and no tree on the paving', () => {
    const clear = clearOf(m.roads), l = benches(m.roads); expect(l.length).toBeGreaterThan(200); for (const b of l) expect(clear(b.x, b.z)).toBeGreaterThan(0.39); for (const p of posts(m.roads)) expect(clear(...p)).toBeGreaterThan(0.2);
    for (const [u, v] of [[-3, 250], [0, 430], [-3, 500], [20, 583], [-50, 583]]) { expect(paved(...park(u, v)), `${u}, ${v}`).toBe(true); expect(built(...park(u, v)), `${u}, ${v}`).toBe(true); }
    expect(paved(...park(60, 430))).toBe(false); expect(paved(...park(-60, 100))).toBe(false);
  });
});

describe('on foot in the park', () => {
  const walls = (): number[][] => [w.hard, beside.hard], trees = (): Spot[] => m.trees.filter(([x, z]) => !built(x, z));
  const free = (p: Spot, y: number, r = 0.35): boolean => ![...pieces(w.hard), ...pieces(beside.hard)].some((q) => q.y1 > y + 0.5 && q.y0 < y + 1.6 && gap(p, q.a, q.b) < r);
  it('one gets from Kirkeveien over the bridge, past the fountain and up to the Monolith', () => {
    const up = (STAIRS[1].u0 + STAIRS[1].u1) / 2, way = [[-3, 12], [-3, 100], [-3, 190], [-2, 250], [-3, 312], [-3, 396], [-18, 405], [up, 455], [up, 475], [up, 500], [up, 530], [-3, 540], [-3, 556], [-3, 563.5]].map(([u, v]) => park(u, v)), y = standing(m.g);
    const r = walk(way, y, walls(), trees()); expect(r.done, `stopped at ${local(...r.at).map((v) => v.toFixed(1))}`).toBe(true); expect(r.ys[r.ys.length - 1]).toBeGreaterThan(48.8);
    for (let i = 1; i < r.ys.length; i++) expect(Math.abs(r.ys[i] - r.ys[i - 1])).toBeLessThan(0.7);
    expect(stepped(...park(MONOLITH.u + 6.5, MONOLITH.v))).toBeCloseTo(LEVEL.column, 1);
  });
  it('one gets along the paths to the farm and over the wooden bridge', () => {
    const lines = m.roads.filter((r) => r.t !== 'r').map((r) => spots(r.p)), way = route(lines, park(-3, 30), [-1410, -690]); expect(way.length).toBeGreaterThan(4);
    const r = walk(way, m.g, walls(), trees()); expect(r.done, `stopped at ${r.at.map(Math.round)}`).toBe(true);
    const { a, b } = PLANKS, over = walk([[a[0] - (b[0] - a[0]) * 0.05, a[1] - (b[1] - a[1]) * 0.05], a, b], (x, z) => stepped(x, z) ?? m.g(x, z), walls(), []); expect(over.done).toBe(true); expect(Math.min(...over.ys)).toBeGreaterThan(WATER.lower);
  });
  it('those who walk there go round no wall, and stand on the floors', () => {
    const y = standing(m.g), bad: string[] = [];
    for (const r of rounds()) r.forEach((a, i) => { const b = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k < n; k++) { const p: Spot = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]; if (!free(p, y(...p), 0.25)) bad.push(local(...p).map((v) => v.toFixed(0)).join('/')); } });
    expect(bad).toEqual([]); expect(standing(m.g)(...park(-2, 250))).toBe(BRIDGE.y); expect(onBridge(-2, 250)).toBe(true); expect(net.chunkSize).toBe(500);
  });
});
