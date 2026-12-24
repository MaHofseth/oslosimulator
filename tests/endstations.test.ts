import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { withMetro } from '../src/sim/metrolines';
import { ahead, pickStop, restore, siteOf } from '../src/pick';

const REAL = 'public/map/network.json';

// Dropped at an end station to roam, the train faces the city: towards the track that goes on, not the buffers.
describe.skipIf(!existsSync(REAL))('starting to roam at an end station', () => {
  const net: NetworkData = withMetro(JSON.parse(readFileSync(REAL, 'utf8')));
  const ends = new Set<string>();
  for (const l of net.lines) for (const d of l.dirs) for (const i of [d.stops[0], d.stops.at(-1)!]) ends.add(net.stops[i].name);

  it('faces where the track goes on, on the metro and on the trams', () => {
    const facing: string[] = [];
    for (const name of ends) for (const metro of [true, false]) {
      if (!net.stops.some((s) => s.name === name && !!net.edges[s.edge].third === metro)) continue;
      const base = restore(net, [], {}), c = metro ? { ...base, metro: true, tbane: 'free' } : { ...base, metro: false, what: 'free' };
      const picked = pickStop(net, c, name), site = siteOf(net, metro ? picked.station : picked.site)!;
      const best = Math.max(...net.stops.filter((s) => s.name === name && !!net.edges[s.edge].third === metro).map((s) => ahead(net, s)));
      if (ahead(net, site) < best) facing.push(`${name} (${metro ? 'metro' : 'tram'}): ${Math.round(ahead(net, site))} m ahead, ${Math.round(best)} m possible`);
    }
    expect(facing).toEqual([]);
  });

  it('measures a platform facing the buffers as short, and one facing the line as long', () => {
    const vestli = net.stops.filter((s) => s.name === 'Vestli').map((s) => ahead(net, s));
    expect(Math.min(...vestli)).toBeLessThan(500);
    expect(Math.max(...vestli)).toBe(1500);
  });
});
