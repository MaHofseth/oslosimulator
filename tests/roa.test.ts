import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { Walls } from '../src/car/walls';
import { ceiling, DECKS } from '../src/world/decks';
import { below, digging, land, support } from '../src/world/land';
import { Cutting } from '../src/world/metro/cutting';
import { LIDS } from '../src/world/metro/lids';
import { pave } from '../src/world/street/bed';
import { METRO } from '../src/world/stops/layout';
import { Terrain } from '../src/world/terrain';
import { owned } from '../src/world/areas/own';
import { SITE } from '../src/world/areas/roa/land';
import { station, make, stops, type Built } from '../src/world/areas/roa/model';
import { houses } from '../src/world/areas/roa/houses';
import { ASIDE, BACK, COURT, EDGE, FLOOR, HOUSES, LOW, OWN, PASSAGE, PLATFORM, RAILS, ROA, SHELTERS, SOUTH, SQUARE, UP, hold, place, ramp, spot } from '../src/world/areas/roa/plan';

const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData;
/** Vækerøveien over the tunnel, as the map has it, and Kartverket's height of the street there (dtm1), read off along it. */
const STREET: readonly (readonly [x: number, z: number, real: number])[] = [[-4783, -3095, 150.81], [-4781, -3103, 150.51], [-4780, -3108, 150.32], [-4779, -3114, 150.04], [-4778, -3121, 149.78], [-4777, -3124, 149.68], [-4775, -3133, 149.4], [-4773, -3141, 149.2], [-4770, -3150, 149.08], [-4768, -3158, 149.02], [-4766, -3167, 148.96], [-4766, -3170, 148.94], [-4765, -3174, 148.77], [-4764, -3176, 148.73], [-4763, -3180, 148.69], [-4762, -3186, 148.59], [-4761, -3192, 148.51], [-4759, -3198, 148.43], [-4758, -3204, 148.35]];
let terrain: Terrain;
const height = (x: number, z: number): number => land(x, z, terrain.drawn(x, z) ?? NaN);

beforeAll(async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url.replace(/^\//, '')}`, 'utf8')) })) as unknown as typeof fetch;
  try { terrain = new Terrain(net, '/'); await Promise.all(['-10_-7', '-10_-8', '-9_-7', '-10_-6', '-9_-6', '-9_-8'].filter((k) => net.chunks.includes(k)).map((k) => terrain.load(k))); } finally { globalThis.fetch = real; }
  pave(net, (k) => terrain.cells.get(k)?.data?.roads);
  const cutting = new Cutting(net); digging((x, z) => cutting.floor(x, z), (x, z) => cutting.under(x, z));
}, 60000);

describe('the street over the tunnel at Røa', () => {
  it('lies as high as Kartverket has it, and level across, without a step', () => {
    for (const [x, z, y] of STREET) expect(Math.abs(height(x, z) - y), `${x}, ${z}`).toBeLessThan(0.3);
    const steps: string[] = [];
    for (let i = 1; i < STREET.length; i++) {
      const [ax, az] = STREET[i - 1], [bx, bz] = STREET[i], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.5);
      for (const o of [-3, 0, 3]) for (let k = 1; k <= n; k++) { const at = (t: number): number => height(ax + (bx - ax) * t - ((bz - az) / l) * o, az + (bz - az) * t + ((bx - ax) / l) * o), d = Math.abs(at(k / n) - at((k - 1) / n)); if (d > 0.09) steps.push(`${o} m aside at ${ax}, ${az}: ${d.toFixed(2)}`); }
      const across = (o: number): number => height(ax - ((bz - az) / l) * o, az + ((bx - ax) / l) * o); expect(Math.abs(across(-3.2) - across(3.2)), `across at ${ax}, ${az}`).toBeLessThan(0.2);
    }
    expect(steps).toEqual([]);
  });
  it('has land enough over the tunnel for its lid, so that nothing is heaped on it or cut out of it', () => {
    const bad: string[] = [];
    for (const e of net.edges) if (e.third && e.tunnel) for (let k = 0; k < e.y.length; k++) { const x = e.p[2 * k], z = e.p[2 * k + 1]; if (x < -4772 || x > -4720 || z < -3190 || z > -3150 || place(x, z)[0] > -0.5) continue; const up = height(x, z) - e.y[k]; if (up < 4.92) bad.push(`${x}, ${z}: ${up.toFixed(2)}`); }
    expect(bad).toEqual([]);
  });
});

describe('Røa station', () => {
  it('has its measures along the line and back again', () => { for (const s of [-6, 0, 33, 80, 117]) for (const d of [-14, 0, 9]) { const [a, b] = place(...spot(s, d)); expect(a).toBeCloseTo(s, 1); expect(b).toBeCloseTo(d, 1); } });
  it('has its platforms where the trains stop, a step over the rails and clear of the train', () => {
    const here = net.stops.filter((s) => s.name === 'Røa'); expect(here.length).toBe(2);
    for (const stop of here) {
      const e = net.edges[stop.edge]; expect(stop.own).toBe(true);
      for (let k = 0; k < e.y.length; k++) { const along = (k * e.length) / (e.y.length - 1); if (along < stop.from || along > stop.to) continue; const [s, d] = place(e.p[2 * k], e.p[2 * k + 1]); expect(s, 'along').toBeGreaterThan(PLATFORM.from - 1); expect(s).toBeLessThan(PLATFORM.to + 1); expect(Math.abs(e.y[k] - RAILS)).toBeLessThan(0.035); expect(EDGE - Math.abs(d), `edge at ${s.toFixed(0)}`).toBeGreaterThanOrEqual(METRO.edge); expect(EDGE - Math.abs(d)).toBeLessThan(1.9); }
    }
    expect(FLOOR - RAILS).toBeCloseTo(METRO.rise, 6);
    for (const p of ROA) if (/platform/.test(p.name)) for (const [, , y] of p.line) expect(y, p.name).toBeCloseTo(RAILS + METRO.rise, 6);
  });
  /** Walks from place to place, [s, d] each, and gives the greatest step on the way and the height at its end. */
  const walk = (from: number, ...way: [number, number][]): { step: number; at: string; y: number } => {
    let y = from, step = 0, at = '';
    for (let i = 1; i < way.length; i++) { const [a, b] = [way[i - 1], way[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1); for (let k = 0; k <= n; k++) { const s = a[0] + ((b[0] - a[0]) * k) / n, d = a[1] + ((b[1] - a[1]) * k) / n, [x, z] = spot(s, d), h = support(x, y, z, height(x, z)); if (Math.abs(h - y) > step) { step = Math.abs(h - y); at = `${s.toFixed(1)}, ${d.toFixed(1)}: ${y.toFixed(2)} to ${h.toFixed(2)}`; } y = h; } }
    return { step, at, y };
  };
  it.each<[string, number, [number, number][], number]>([
    ['the north stairs', SQUARE, [[-3, -6.5], [7.6, -6.5], [30, -6]], FLOOR], ['the south stairs', SQUARE, [[-3, 6.5], [7.6, 6.5], [30, 6]], FLOOR],
    ['the north ramp', SQUARE, [[-3, -10], [48, -10], [60, -8]], FLOOR], ['the south ramp', SQUARE, [[-3, 9.6], [50, 9.6], [50, 7], [60, 6]], FLOOR],
    ['the steps to the path by the car park', FLOOR, [[51, 9.6], [57.4, 9.6], [59.5, 9.6]], 146.62], ['the north platform', FLOOR, [[8, -6], [46, -6], [50, -9.5], [103, -9.5], [106, -6], [116, -6]], FLOOR],
    ['the way under the path to the court', FLOOR, [[9.2, 7], [9.2, 18], [6, 20]], LOW], ['the stairs from the court to the square', LOW, [[9, 20], ...UP.map(([s, d]): [number, number] => [s, d]), [12.6, 38]], 149.95], ['the stairs from the court to the library', LOW, [[9, 18], ...ASIDE.map(([s, d]): [number, number] => [s, d]), [19.6, 15.8]], 147.4],
    ['off the end of the south platform to the path', FLOOR, [[110, 6.5], [116.5, 6.5], [124, 6.5]], 145],
  ])('can be walked by %s', (_, from, way, to) => { const w = walk(from, ...way); expect(w.step, w.at).toBeLessThan(0.36); expect(Math.abs(w.y - to), `ends at ${w.y}`).toBeLessThan(0.4); });
  it('has headroom in the way under the ramp, and room for the train under all of it', () => {
    const [x, z] = spot(PASSAGE.s, 9.6); expect(ceiling(x, z, FLOOR + 0.1)! - FLOOR).toBeGreaterThan(2.2); const [a, b] = spot(PASSAGE.s, 13.5); expect(below(a, b, LOW)).toBeDefined(); expect(height(a, b)).toBeGreaterThan(LOW + 2.3);
    for (const p of ROA) { const d = DECKS.find((q) => q.plan === p)!; for (const q of d.stations) { const [, side] = place(q.x, q.z), near = side < 0 ? -side - q.r : side - q.l; expect(near, p.name).toBeGreaterThan(EDGE - 0.1); } }
  });
  it('stops people at its walls, and nobody on its ways or in a train', () => {
    const w = new Walls(), pos: number[] = []; for (const [s, d, e, f, low, high] of stops()) { const [ax, az] = spot(s, d), [bx, bz] = spot(e, f); w.add('roa', ax, az, bx, bz, low, high); pos.push(ax); }
    expect(pos.length).toBeGreaterThan(100); const hit = (s: number, d: number, low: number, r = 0.25): boolean => { const [x, z] = spot(s, d); return !!w.touch(x, z, r, low + 0.4, low + 1.7); };
    for (let s = 9; s < 116; s += 1) for (const d of [-6.0, 5.6]) if (!SHELTERS.some((q) => s > (q.from + q.to) / 2 - 1 && s < q.to + 1)) expect(hit(s, d, FLOOR), `on the platform at ${s}, ${d}`).toBe(false);
    for (let s = -2; s < 46; s += 1) { expect(hit(s, -10.1, ramp('north', Math.max(0, s))), `north ramp ${s}`).toBe(false); expect(hit(s, 9.6, ramp('south', Math.max(0, s))), `south ramp ${s}`).toBe(false); }
    for (let d = 7; d < 20; d += 0.5) expect(hit(PASSAGE.s, d, FLOOR + 0.3), `under the path at ${d}`).toBe(false);
    for (let s = 1; s < 117; s += 1) for (const d of [-2.45, 2.45]) { const [x, z] = spot(s, d); expect(w.touch(x, z, 1.6, RAILS + 0.3, RAILS + 3.8), `in the train at ${s}, ${d}`).toBeUndefined(); }
    for (const s of [12, 30, 70, 100]) expect(hit(s, hold(s), FLOOR), `the high wall at ${s}`).toBe(true); expect(hit(30, BACK, FLOOR)).toBe(true); expect(hit(30, SOUTH, ramp('south', 30))).toBe(true); expect(hit(COURT.s0, 20, LOW), 'the court keeps its own walls (cuts)').toBe(false);
  });
  it('is drawn clear of the trains, inside its own land, and says no shop\'s name', () => {
    const b: Built = make(); for (const _ of station(b, height)); for (const _ of houses(b));
    const all = [b.works.road, b.works.stone, b.works.steel, b.works.paint, b.works.lamp, b.top, b.glass, b.clear, b.leaf, b.inner]; let corners = 0; const in_: string[] = [];
    for (const m of all) { corners += m.count; for (let i = 0; i < m.pos.length; i += 3) { const x = m.pos[i] + m.x0, y = m.pos[i + 1], z = m.pos[i + 2] + m.z0; expect(Number.isFinite(x + y + z)).toBe(true); if (y < RAILS + 0.3 || y > RAILS + 3.9) continue; const [s, d] = place(x, z); if (s > 0.5 && s < 117 && [-2.45, 2.45].some((t) => Math.abs(d - t) < 1.6)) in_.push(`${s.toFixed(1)}, ${d.toFixed(1)}, ${y.toFixed(1)}`); } }
    expect(in_).toEqual([]); expect(corners).toBeGreaterThan(20000); expect(corners).toBeLessThan(260000); expect(b.signs.length).toBeGreaterThan(5);
    expect([...readFileSync('src/world/areas/roa.ts', 'utf8').matchAll(/\['([^']+)', '#/g)].map((m) => m[1])).toEqual(['Røa', 'Velkommen til Røa', 'SAMFUNNSHUS VEST']);
  });
  it('takes the place of the map\'s houses there, and of the lids that stood over the mouth', () => {
    const found = OWN.filter(([x, z]) => { for (const c of terrain.cells.values()) for (const h of c.data?.buildings ?? []) if (owned(h.p) && Math.hypot(h.p[0] - x, h.p[1] - z) < 40) return true; return false; }); expect(found.length).toBe(OWN.length);
    expect(LIDS.filter((l) => /Røa/.test(l.name)).map((l) => l.name)).toEqual(['Offices over the west portal at Røa']);
    for (const h of [HOUSES.samfunnshus, HOUSES.red, HOUSES.blue]) for (const [x, z] of h.p) expect(SITE.has(x, z)).toBe(true);
  });
});
