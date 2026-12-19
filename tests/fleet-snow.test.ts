import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { clash, Fleet, shapeOf, type Timetable } from '../src/sim/fleet';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';

describe.skipIf(!existsSync('public/map/timetable.json'))('other trams in snow', () => {
  const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), table: Timetable = JSON.parse(readFileSync('public/map/timetable.json', 'utf8'));
  const network = new Network(net), seeded = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const at = (hours: number, day = 0) => ({ day, seconds: hours * 3600 });

  it('take turns in snow where the tracks by Kontraskjæret leave room for one', () => {
    const fleet = new Fleet(network, table, seeded(), 700), me = new Service(network, { kind: 'free', depot: 'holtet' });
    fleet.weather = 'snow';
    fleet.begin(at(8));
    let through = 0, stuck = 0; const seen = new Set<string>();
    for (let i = 0; i < 40 * 60 * 10; i++) {
      fleet.step(0.1, me, { x: 675, z: 730 });
      for (const r of fleet.runners) { stuck = Math.max(stuck, r.stuck); if (r.trip.line === '12') seen.add(r.trip.key); }
      const [a, b] = fleet.runners.filter((r) => { const p = r.service.path.pose(r.service.tram.s - 17); return Math.hypot(p.x - 675, p.z - 730) < 30; });
      if (a) through++;
      if (a && b && clash(shapeOf(a.service), shapeOf(b.service), 1.2)) throw new Error(`${a.trip.key} and ${b.trip.key} meet`);
    }
    expect(seen.size).toBeGreaterThan(5);
    expect(through).toBeGreaterThan(0);
    expect(stuck).toBeLessThan(60);
  }, 60000);
});
