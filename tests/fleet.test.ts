import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { clash, Fleet, inOslo, shapeOf, type Timetable } from '../src/sim/fleet';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';

describe.skipIf(!existsSync('public/map/timetable.json'))('other trams', () => {
  const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), table: Timetable = JSON.parse(readFileSync('public/map/timetable.json', 'utf8'));
  const network = new Network(net), seeded = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const at = (hours: number, day = 0) => ({ day, seconds: hours * 3600 });

  it('are found by whoever runs into them, on the rails and off, and gone once blown up', () => {
    const fleet = new Fleet(network, table, seeded()), me = new Service(network, { kind: 'line', line: '12', dir: 0 }), p = me.path.pose(me.tram.s);
    fleet.begin(at(15));
    for (let i = 0; i < 50; i++) fleet.step(0.1, me, p);
    expect(fleet.hit(me)).toBeUndefined();
    const other = fleet.runners[0], { tram, path } = other.service, side = path.pose(tram.s - 15);
    // Off the rails and across its middle, with neither end near it.
    me.derail({ pose: (back) => ({ x: side.x - side.dz * (17 - back), y: side.y, z: side.z + side.dx * (17 - back), dx: -side.dz, dz: side.dx }) });
    expect(fleet.hit(me)).toBeDefined();
    const met = fleet.hit(me)!, n = fleet.runners.length;
    fleet.remove(met);
    expect(fleet.runners.length).toBe(n - 1);
    for (let i = 0; i < 100; i++) fleet.step(0.1, me, p);
    expect(fleet.runners.some((r) => r.trip.key === met.trip.key)).toBe(false);
  });
  it('leave the departure to whoever drives it, and noon to whoever comes at night', () => {
    const fleet = new Fleet(network, table, seeded());
    const start = fleet.begin(at(15.02), { line: '12', dir: 0 })!;
    expect(Math.abs(start - 15.02 * 3600)).toBeLessThan(6 * 60);
    const me = new Service(network, { kind: 'line', line: '12', dir: 0 }), p = me.path.pose(me.tram.s);
    for (let i = 0; i < 1200; i++) { fleet.step(0.1, me, p); for (const r of fleet.runners) expect(clash(shapeOf(me), shapeOf(r.service), 1.2)).toBe(false); }
    expect(fleet.runners.some((r) => r.trip.line === '12' && r.trip.dir === 0 && r.trip.at[0] === start)).toBe(false);
    expect(fleet.runners.length).toBeGreaterThan(0);
    fleet.begin(at(27));
    expect(fleet.clock).toBe(12 * 3600);
  });
  it('finds line 11, which has no timetable, a place between the others, and times it can keep', () => {
    for (const dir of [0, 1] as const) {
      const fleet = new Fleet(network, table, seeded()), me = new Service(network, { kind: 'line', line: '11', dir, from: 14 }, 'clear', seeded()), { timetable } = me;
      me.toggleDoors();
      expect(fleet.begin(at(8), { line: '11', dir, from: 14 }, timetable)).toBeUndefined();
      expect(fleet.clock).toBeGreaterThanOrEqual(8 * 3600); expect(fleet.clock).toBeLessThan(8.25 * 3600);
      const plan = fleet.planned!; expect(plan).toHaveLength(timetable.length);
      plan.forEach((t, i) => { expect(t).toBeGreaterThanOrEqual(timetable[i]); if (i) expect(t).toBeGreaterThan(plan[i - 1]); });
      me.timetable = plan; let late = 0;
      for (let t = 0; t < 2400 && !me.finished; t += 0.1) { fleet.step(0.1, me, me.path.pose(me.tram.s)); autopilot(me, fleet.ahead(me)); me.step(0.1); late = Math.max(late, me.delay); }
      expect(me.finished).toBe(true); expect(late).toBeLessThan(60); expect(me.score).toBeGreaterThan((me.route.length - 1) * 85);
    }
    const fleet = new Fleet(network, table, seeded()); fleet.begin(at(8), { line: '12', dir: 0 }, [0, 60]); expect(fleet.planned).toBeUndefined();
  }, 60000);
  it('knows the day and the hour in Oslo, summer and winter', () => {
    expect(inOslo(new Date('2027-01-12T11:00:00Z'))).toEqual({ day: 0, seconds: 12 * 3600 });
    expect(inOslo(new Date('2027-07-17T11:00:00Z'))).toEqual({ day: 1, seconds: 13 * 3600 });
    expect(inOslo(new Date('2027-01-18T00:30:00Z'))).toEqual({ day: 2, seconds: 25.5 * 3600 }); // Monday 1:30 is still Sunday's service
  });
});
