import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { Works } from '../src/world/areas/karljohan/kit';
import { corners, inside } from '../src/world/areas/karljohansgate/houses';
import { HOMES, Town, eaves, home } from '../src/world/areas/frogner/houses';
import { away, park, rails } from '../src/world/areas/frogner/line';
import { BRIDGE } from '../src/world/areas/frognerparken/plan';
import { SOLLI, SPECIAL, jets, mast } from '../src/world/areas/frogner/places';
import { NAMES, SIGN } from '../src/world/areas/frogner/textures';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), tracks = rails(net);
const homes = HOMES.map((h) => ({ h, l: net.landmarks!.find((l) => l.id === `fr-${h.id}`) }));

describe('Frogner', () => {
  it('has a model for every house the map leaves out, and the other way round', () => {
    expect(homes.filter((q) => !q.l).map((q) => q.h.id)).toEqual([]);
    expect(net.landmarks!.filter((l) => l.id.startsWith('fr-')).length).toBe(HOMES.length);
    for (const { h } of homes) { expect(eaves(h)).toBeGreaterThan(7); for (const name of h.signs ?? []) expect(NAMES).toContain(name); }
    for (const id of Object.keys(SPECIAL)) expect(HOMES.some((h) => h.id === Number(id))).toBe(true);
  });

  it('keeps houses, jets, mast and statues off the rails', () => {
    for (const { l } of homes) for (const [u, v] of corners(l!.p)) expect(away(tracks, u, -v)).toBeGreaterThan(2.7); // as close as the real ones
    expect(jets(tracks).length).toBeGreaterThan(8);
    for (const [x, z] of jets(tracks)) expect(away(tracks, x, z)).toBeGreaterThan(2);
    for (const [x, z] of [mast(tracks), SOLLI.churchill, SOLLI.key]) { expect(away(tracks, x, z)).toBeGreaterThan(2.2); expect(homes.some(({ l }) => inside(corners(l!.p), x, -z))).toBe(false); }
    for (const v of [BRIDGE.v0, BRIDGE.v1]) expect(away(tracks, ...park(0, v))).toBeGreaterThan(100);
  });

  it('builds every house from below the ground up to its eaves, with nothing reaching the trams', () => {
    for (const name of NAMES) SIGN[name] = { cell: [0, 0, 1, 1], wide: 5 }; // measured on a canvas in the game
    for (const { h, l } of homes) {
      const b = new Town(), d = new Works('plaster', true), g = home(b, d, h, l!.p, () => 0, [], () => true);
      let at = g.next(); while (!at.done) at = g.next();
      SPECIAL[h.id]?.(b, l!.p, at.value, () => 0);
      let low = Infinity, high = -Infinity, near = Infinity;
      for (const w of [b, d]) for (const layer of ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'] as const) if (w.has(layer)) {
        const p = w.geometry(layer).getAttribute('position');
        for (let i = 0; i < p.count; i += 3) { expect(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))).toBe(true); low = Math.min(low, p.getY(i)); high = Math.max(high, p.getY(i)); if (i % 12 === 0 && p.getY(i) < 6) near = Math.min(near, away(tracks, p.getX(i), p.getZ(i))); }
      }
      expect(low).toBeLessThan(-0.4); expect(high).toBeGreaterThanOrEqual(eaves(h)); expect(near, `${h.id}`).toBeGreaterThan(2);
    }
  }, 60_000);
});
