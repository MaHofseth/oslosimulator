import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { walls } from '../src/world/jernbanetorget/kit';
import { church } from '../src/world/areas/briskeby/church';
import { CHURCH, HOMES, type Home } from '../src/world/areas/briskeby/houses';
import { ROUTE, along, beside, street } from '../src/world/areas/briskeby/line';
import { dress, site } from '../src/world/areas/briskeby/parts';
import { SPECIAL } from '../src/world/areas/briskeby/special';
import { GARDENS, STATUE, THINGS, furnish, garden, sets } from '../src/world/areas/briskeby/street';
import { NAMES, SIGN, type Name } from '../src/world/areas/briskeby/textures';
import { Leaves, Works, type Plan } from '../src/world/areas/karljohan/kit';
import { corners, eaves, house, inside } from '../src/world/areas/karljohansgate/houses';
import type { Layer } from '../src/world/landmarks/builder';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
/** Pieces of rail by squares of 15 m, as every corner of every house is measured. */
const pieces = new Map<string, [number, number, number, number][]>(), G = 15;
for (const e of net.edges) if (!e.tunnel) for (let i = 1; i < e.y.length; i++) {
  const [a, b, c, d] = e.p.slice(i * 2 - 2, i * 2 + 2), k = new Set([[a, b], [c, d]].flatMap(([x, z]) => [-1, 0, 1].flatMap((m) => [-1, 0, 1].map((n) => `${Math.floor(x / G) + m}_${Math.floor(z / G) + n}`))));
  for (const q of k) pieces.set(q, [...(pieces.get(q) ?? []), [a, b, c, d]]);
}
/** Distance to the nearest rails, or 15 m if there are none so near. */
const rails = (x: number, z: number): number => (pieces.get(`${Math.floor(x / G)}_${Math.floor(z / G)}`) ?? []).reduce((m, [a, b, c, d]) => { const l = Math.hypot(c - a, d - b) || 1, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l / l)); return Math.min(m, Math.hypot(x - a - t * (c - a), z - b - t * (d - b))); }, G);
const files = new Map<string, ChunkData>();
/** Height of the ground, as the game reads it from the map. */
const ground = (x: number, z: number): number => {
  const size = net.chunkSize, i = Math.floor(x / size), j = Math.floor(z / size), key = `${i}_${j}`; if (!files.has(key)) files.set(key, JSON.parse(readFileSync(`public/map/chunks/${key}.json`, 'utf8')));
  const { n, h } = files.get(key)!.terrain, fx = ((x - i * size) / size) * n, fz = ((z - j * size) / size) * n, a = Math.min(n - 1, Math.floor(fx)), b = Math.min(n - 1, Math.floor(fz)), u = fx - a, v = fz - b, q = b * (n + 1) + a;
  return ((h[q] * (1 - u) + h[q + 1] * u) * (1 - v) + (h[q + n + 1] * (1 - u) + h[q + n + 2] * u) * v) / 100;
};
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
const points = (b: Works, see: (x: number, y: number, z: number) => void): void => { for (const l of LAYERS) if (b.has(l)) { const p = b.geometry(l).attributes.position.array; for (let i = 0; i < p.length; i += 3) see(p[i], p[i + 1], p[i + 2]); } };

describe('line 11 past Bogstadveien and Briskeby', () => {
  const homes = HOMES.map((h) => ({ h, l: net.landmarks!.find((l) => l.id === `br-${h.id}`)! })), hill = net.landmarks!.find((l) => l.id === `br-${CHURCH}`)!;
  const build = (h: Home, p: number[], plain = false): { b: Works; at: { base: number; top: number } } => { const b = new Works(), at = house(b, h, p, ground, [], { street, plain }); dress(b, h, p, ground, at, plain); SPECIAL[h.id]?.(b, p, at); return { b, at }; };
  beforeAll(() => { for (const name of Object.keys(NAMES) as Name[]) SIGN[name] = { cell: [0, 0, 1, 1], wide: name.length * 0.6 }; }); // the atlas needs a browser

  it('has a model for every house the map leaves out, and the other way round', () => {
    expect(homes.filter((q) => !q.l).map((q) => q.h.id)).toEqual([]);
    expect(hill).toBeDefined();
    expect(net.landmarks!.filter((l) => l.id.startsWith('br-')).length).toBe(HOMES.length + 1);
    expect(new Set(HOMES.map((h) => h.id)).size).toBe(HOMES.length);
    for (const id of Object.keys(GARDENS)) expect(HOMES.some((h) => h.id === +id)).toBe(true);
  });

  it('follows the rails of line 11', () => {
    for (let s = 10; s < 2100; s += 25) { const { x, z } = beside(s, 0); expect(rails(x, z), `${s} m`).toBeLessThan(1.2); expect(along(x, z).d).toBeLessThan(0.1); }
    expect(ROUTE.length).toBeGreaterThan(20);
  });

  it('hangs signs, balconies and gables where the house is', () => {
    const far: string[] = [];
    for (const { h, l } of homes) {
      const b = new Works(), seen = walls(corners(l.p)).filter((f) => h.round || street(b, f));
      const off = (x: number, z: number): number => Math.min(...seen.map((f) => { const c = Math.max(0, Math.min(f.len, (x - f.u) * f.du + (-z - f.v) * f.dv)), q = b.at(f, c, 0); return Math.hypot(q[0] - x, q[2] + z); }));
      for (const [what, x, z] of [...(h.signs ?? []), ...[...(h.corners ?? []), ...(h.gables ?? []), ...(h.decks ?? []), ...(h.doors ?? []), ...(h.bows ?? [])].map((q) => ['part', q[0], q[1]] as const)]) if (off(x, z) > 4) far.push(`${h.id} ${what} ${x}, ${z}: ${off(x, z).toFixed(1)} m`);
    }
    expect(far).toEqual([]);
  });

  it('keeps the houses off the rails, on the ground and under their roofs', () => {
    const bad: string[] = [];
    for (const { h, l } of homes) {
      const { b, at } = build(h, l.p), s = site(l.p); let low = Infinity, high = -Infinity, gap = Infinity;
      points(b, (x, y, z) => { low = Math.min(low, y); high = Math.max(high, y); const r = rails(x, z); if (r < 4) gap = Math.min(gap, r + (y > ground(x, z) + 5 ? 0.9 : 0)); });
      const floor = Math.min(...Array.from({ length: l.p.length / 2 }, (_, i) => ground(l.p[i * 2], l.p[i * 2 + 1])));
      if (gap < 2.4) bad.push(`${h.id} is ${gap.toFixed(1)} m from the rails`); // balconies, above the tram, may come closer
      if (low > floor) bad.push(`${h.id} starts ${(low - floor).toFixed(1)} m over the ground`);
      if (low < floor - 4) bad.push(`${h.id} goes ${(floor - low).toFixed(1)} m down`);
      if (high - at.top > 16 || at.top - floor < (h.floors ? 3 : 2) || at.top - floor > eaves(h) + 4) bad.push(`${h.id} is ${(high - floor).toFixed(1)} m high, its eaves ${(at.top - floor).toFixed(1)} m`);
      if (s.width < 3.5 || s.depth < 3.5 || s.width > 90) bad.push(`${h.id} measures ${s.width.toFixed(0)} by ${s.depth.toFixed(0)} m`);
    }
    expect(bad).toEqual([]);
  }, 60_000);

  it('makes the far view of few triangles', () => {
    const count = (plain: boolean): number => homes.reduce((n, { h, l }) => { const { b } = build(h, l.p, plain); return n + LAYERS.reduce((m, k) => m + (b.has(k) ? b.geometry(k).index!.count / 3 : 0), 0); }, 0);
    expect(count(true)).toBeLessThan(count(false) / 3);
  }, 60_000);

  it('puts the church on its hill, its stairs clear of the road', () => {
    const b = new Works(); church(b, hill.p); let high = 0, near = Infinity;
    points(b, (x, y, z) => { high = Math.max(high, y); near = Math.min(near, rails(x, z)); });
    expect(high - ground(hill.p[0], hill.p[1])).toBeGreaterThan(50); expect(high - ground(hill.p[0], hill.p[1])).toBeLessThan(75);
    expect(near).toBeGreaterThan(11);
  });

  it('keeps gardens and furniture off the rails, the stops and the houses', () => {
    const plans: Plan[] = [...homes.map((q) => corners(q.l.p))], stops = net.stops.filter((s) => s.outline), bad: string[] = [];
    for (const { x, z, kind } of [...THINGS, { ...STATUE, kind: 'statue' }]) {
      if (rails(x, z) < 3.4) bad.push(`${kind} at ${x}, ${z} is ${rails(x, z).toFixed(1)} m from the rails`);
      if (plans.some((p) => inside(p, x, -z))) bad.push(`${kind} at ${x}, ${z} is in a house`);
      for (const s of stops) if (inside(Array.from({ length: s.outline!.length / 2 }, (_, i) => [s.outline![i * 2], s.outline![i * 2 + 1]]), x, z)) bad.push(`${kind} at ${x}, ${z} is on a platform`);
    }
    const o = sets(); furnish(o, ground, 0, 1e4);
    for (const { h, l } of homes) if (GARDENS[h.id]) garden(o, new Leaves(), h.id, l.p, h.doors ?? [], ground);
    for (const b of Object.values(o)) points(b, (x, y, z) => { const r = rails(x, z); if (r < 2.6) bad.push(`something ${r.toFixed(1)} m from the rails at ${x.toFixed(0)}, ${z.toFixed(0)}`); if (y < ground(x, z) - 1.2) bad.push(`something under the ground at ${x.toFixed(0)}, ${z.toFixed(0)}`); });
    expect([...new Set(bad)].slice(0, 12)).toEqual([]);
  });
});
