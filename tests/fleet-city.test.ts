import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { clash, Fleet, shapeOf, type Timetable } from '../src/sim/fleet';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';

describe.skipIf(!existsSync('public/map/timetable.json'))('other trams', () => {
  const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), table: Timetable = JSON.parse(readFileSync('public/map/timetable.json', 'utf8'));
  const network = new Network(net), seeded = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const at = (hours: number, day = 0) => ({ day, seconds: hours * 3600 });

  it('run all over town at noon without touching each other, and about on time', () => {
    const fleet = new Fleet(network, table, seeded(), 1e6), me = new Service(network, { kind: 'free', depot: 'holtet' }), p = me.path.pose(me.tram.s);
    fleet.begin(at(12));
    let most = 0, stuck = 0, jammed = 0; const late: number[] = [], touching = new Set<string>();
    for (let i = 0; i < 25 * 60 * 10; i++) {
      fleet.step(0.1, me, p);
      most = Math.max(most, fleet.runners.length);
      for (const r of fleet.runners) { stuck = Math.max(stuck, r.stuck); if (r.stuck > 59.95 && r.stuck < 60.05) jammed++; }
      if (i % 20) continue;
      const shapes = fleet.runners.map((r) => ({ r, ...shapeOf(r.service) }));
      shapes.forEach((a, n) => { for (const b of shapes.slice(n + 1)) if (Math.hypot(a.x - b.x, a.z - b.z) < 40 && clash(a, b, 1.2)) touching.add(`${a.r.trip.key} ${b.r.trip.key} at ${a.r.service.current?.site.name}`); });
      if (i > 9000) for (const r of fleet.runners) { const { service: s, trip } = r; if (!r.over && s.tram.doorsOpen) late.push(fleet.clock - trip.at[s.next - trip.from]); }
    }
    late.sort((a, b) => a - b);
    if (process.env.SIM_REPORT) console.log({ most, stuck, jammed, touching: [...touching], late: [0.05, 0.25, 0.5, 0.75, 0.95, 1].map((q) => Math.round(late[Math.min(late.length - 1, Math.floor(late.length * q))])) });
    expect(most).toBeGreaterThan(45);
    expect([...touching]).toEqual([]);
    expect(jammed).toBe(0);
    expect(late[Math.floor(late.length / 2)]).toBeLessThan(120);
  }, 60000);
});
