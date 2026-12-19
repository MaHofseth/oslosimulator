import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { Works, type Plan } from '../src/world/areas/karljohan/kit';
import { inside } from '../src/world/areas/karljohansgate/houses';
import { nearest } from '../src/world/areas/karljohansgate/line';
import { HOUSES, eaves, outline, survey } from '../src/world/areas/lokka/houses';
import { STREETS, along } from '../src/world/areas/lokka/line';
import { SPECIALS } from '../src/world/areas/lokka/special';
import { BEDS, BENCHES, LAMPS, NYBRUA, OLAF, RACKS, parasols, rounds, seats, tables } from '../src/world/areas/lokka/street';
import { NAMES } from '../src/world/areas/lokka/textures';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const near = net.edges.filter((e) => !e.tunnel).map((e) => e.y.map((_, i): [number, number] => [e.p[i * 2], e.p[i * 2 + 1]])).filter((t) => t.some(([x, z]) => x > 1500 && x < 2250 && z > -2100 && z < 200));
/** Distance to the middle of the nearest track. */
const rails = (x: number, z: number): number => Math.min(...near.map((t) => Math.abs(nearest(t, x, z).d)));
const size = net.chunkSize, chunks = new Map<string, { terrain: { n: number; h: number[] }; trees: number[] }>();
const chunk = (x: number, z: number) => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; if (!chunks.has(k)) chunks.set(k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8'))); return chunks.get(k)!; };
const ground = (x: number, z: number): number => { const { n, h } = chunk(x, z).terrain, u = (x / size - Math.floor(x / size)) * n, v = (z / size - Math.floor(z / size)) * n; return h[Math.round(v) * (n + 1) + Math.round(u)] / 100; };

const places = new Map(net.landmarks!.map((l) => [l.id, l])), homes = HOUSES.map((h) => ({ h, l: places.get(`gl-${h.id}`)! }));
const plans: Plan[] = [...HOUSES, ...SPECIALS].flatMap((h) => { const l = places.get(`gl-${h.id}`); return l ? [outline(l.p)] : []; });
const built = homes.map(({ h, l }) => ({ h, at: survey(new Works(), h, l.p, ground, plans.filter((p) => JSON.stringify(p) !== JSON.stringify(outline(l.p)))) }));
const all = [...parasols(), ...built.flatMap(({ h, at }) => tables(h, at))];

describe('Grünerløkka and Torshov', () => {
  it('has a model for every house the map leaves out, and the other way round', () => {
    expect([...HOUSES, ...SPECIALS].filter((h) => !places.has(`gl-${h.id}`)).map((h) => h.id)).toEqual([]);
    expect(net.landmarks!.filter((l) => l.id.startsWith('gl-')).length).toBe(new Set([...HOUSES, ...SPECIALS].map((h) => h.id)).size);
    for (const { h } of homes) { expect(eaves(h)).toBeGreaterThan(4); for (const [name, t] of h.names ?? []) { expect(NAMES[name]).toBeDefined(); expect(t >= 0 && (t <= 1 || t === 2)).toBe(true); } }
  });

  it('turns the front of every house to a street, and stands them on the ground', () => {
    for (const { h, at } of built) {
      expect(at.walls.some((w) => w.kind === 'front'), h.at).toBe(true);
      const gate = /^\d+[A-D]?\??$/.test(h.at) ? 0 : h.at.startsWith('V') ? 1 : -1; if (gate >= 0) expect(at.walls.some((w) => w.kind === 'front' && w.street === gate), h.at).toBe(true);
      for (const w of at.walls) if (w.kind === 'front') expect(at.base - Math.min(w.y0, w.y1), h.at).toBeLessThan(9); // no tall blank wall under the shops
    }
  });

  it('finds the cut-off corner wherever something stands on it', () => {
    expect(built.filter(({ h, at }) => !at.corner && (h.tower || h.names?.some(([, t]) => t > 1))).map(({ h }) => h.at)).toEqual([]);
  });

  it('keeps everything on the pavement off the rails and out of the houses', () => {
    const clash: string[] = [], check = (what: string, x: number, z: number, room: number): void => { if (rails(x, z) < room) clash.push(`${what} near rails at ${x.toFixed(1)}, ${z.toFixed(1)}: ${rails(x, z).toFixed(2)}`); if (plans.some((p) => inside(p, x, -z))) clash.push(`${what} in a house at ${x.toFixed(1)}, ${z.toFixed(1)}`); };
    for (const t of all) { check('table', t.x, t.z, 3); for (const s of seats(t)) check('seat', s.x, s.z, 2.9); }
    for (const [x, z] of BENCHES) check('bench', x, z, 4); for (const [x, z] of LAMPS) check('lamp', x, z, 3);
    for (const [x, z, dx, dz, n] of RACKS) for (let i = 0; i < n; i++) check('bicycle', x + dx * i, z + dz * i, 3.2);
    for (const [x0, z0, x1, z1] of BEDS) for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) check('bed', x, z, 6);
    for (const r of rounds()) for (const [x, z] of r) check('stroller', x, z, 2.8);
    for (const [p, q] of NYBRUA) for (let i = 0; i <= 10; i++) check('railing', p[0] + ((q[0] - p[0]) * i) / 10, p[1] + ((q[1] - p[1]) * i) / 10, 2.4);
    expect(clash).toEqual([]);
    expect(all.length).toBeGreaterThan(50);
  });

  it('puts no bench or basin on top of a tree', () => {
    const trees: [number, number][] = []; for (const x of [1600, 1800]) for (const z of [-100, -600, -900]) { const t = chunk(x, z).trees, wide = t.length % 4 ? 3 : 4; for (let i = 0; i + 1 < t.length; i += wide) trees.push([t[i], t[i + 1]]); }
    expect(trees.length).toBeGreaterThan(50);
    for (const [x, z] of trees) expect(Math.hypot(x - OLAF.x, z - OLAF.z)).toBeGreaterThan(OLAF.r);
  });

  it('measures along a street and back', () => { for (const s of [3, 400, 900]) { const { x, z } = along(STREETS[0], s, 5), q = nearest(STREETS[0], x, z); expect(Math.abs(q.s - s)).toBeLessThan(1.5); expect(q.d).toBeCloseTo(5, 0); } });
});
