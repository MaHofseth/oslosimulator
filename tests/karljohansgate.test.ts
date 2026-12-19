import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { ROUNDS, roundOf } from '../src/world/areas/karljohansgate/crowd';
import { HOUSES, corners, eaves } from '../src/world/areas/karljohansgate/houses';
import { LENGTH, LINE, TRAMS, along, nearest } from '../src/world/areas/karljohansgate/line';
import { STRETCHES, WALK } from '../src/world/areas/karljohansgate/paving';
import { furniture } from '../src/world/areas/karljohansgate/street';
import { NAMES } from '../src/world/areas/karljohansgate/textures';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const tracks = net.edges.filter((e) => !e.tunnel).map((e) => e.y.map((_, i): [number, number] => [e.p[i * 2], e.p[i * 2 + 1]]));
/** Distance to the nearest rails, of those that come anywhere near the street. */
const near = tracks.filter((t) => t.some(([x, z]) => x > 200 && x < 1260 && z > 280 && z < 880));
const rails = (x: number, z: number): number => Math.min(...near.map((t) => Math.abs(nearest(t, x, z).d)));
const inside = (p: [number, number][], u: number, v: number): boolean => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > v !== p[j][1] > v && u < ((p[j][0] - p[i][0]) * (v - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

describe('Karl Johans gate', () => {
  const homes = HOUSES.map((h) => ({ h, l: net.landmarks!.find((l) => l.id === `kj-${h.id}`) }));

  it('has a model for every house the map leaves out, and the other way round', () => {
    expect(homes.filter((q) => !q.l).map((q) => q.h.id)).toEqual([]);
    expect(net.landmarks!.filter((l) => l.id.startsWith('kj-')).length).toBe(HOUSES.length);
    for (const { h } of homes) { expect(eaves(h)).toBeGreaterThan(3); for (const [name] of h.names ?? []) expect(NAMES[name]).toBeDefined(); }
  });

  it('measures along the street and back', () => {
    expect(along(0)).toMatchObject({ x: LINE[0][0], z: LINE[0][1] });
    for (const s of [3, 200, 640, LENGTH - 2]) for (const d of [-6, 5]) { const { x, z } = along(s, d), back = nearest(LINE, x, z); expect(back.d).toBeCloseTo(d, 0); expect(Math.abs(back.s - s)).toBeLessThan(2); }
  });

  it('keeps lamps, benches and strollers off the rails, and the roadway clear for cars', () => {
    const things = furniture();
    expect(things.length).toBeGreaterThan(60);
    for (const t of things) { const { x, z } = along(t.s, t.d); expect(rails(x, z)).toBeGreaterThan(2.5); if (t.s < WALK - 8) expect(Math.abs(t.d)).toBeGreaterThan(4.4); }
    for (const r of ROUNDS) for (const [x, z] of roundOf(...r)) expect(rails(x, z)).toBeGreaterThan(2.8);
    for (const [a, b] of STRETCHES) for (const t of TRAMS) expect(a >= t + 5.9 || b <= t - 5.9).toBe(true);
  });

  it('lets nobody walk through a house', () => {
    const plans = homes.map((q) => corners(q.l!.p)), hit: string[] = [];
    for (const r of ROUNDS) for (const [x, z] of roundOf(...r)) plans.forEach((p, i) => { if (inside(p, x, -z)) hit.push(`${HOUSES[i].id} at ${x.toFixed(0)}, ${z.toFixed(0)}`); });
    expect([...new Set(hit)]).toEqual([]);
    for (const t of furniture()) { const { x, z } = along(t.s, t.d); expect(plans.some((p) => inside(p, x, -z))).toBe(false); }
  });
});
