import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { clash, Fleet, inOslo, shapeOf, type Timetable } from '../src/sim/fleet';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { toStop } from '../src/sim/travel';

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
  it('never hold the player up for long, whether they are early, waiting to leave or at the end of their trip', () => {
    // Where the player once stood for a minute: behind trams with time to spare, and behind one that had arrived at the terminus.
    const held: string[] = [];
    for (const [line, dir, stop] of [['11', 1, 17], ['17', 1, 6], ['13', 0, 15], ['19', 1, 8], ['12', 0, 6], ['15', 1, 27], ['17', 1, 24], ['11', 0, 25]] as const) for (const hour of [8, 16]) {
      const fleet = new Fleet(network, table, seeded()), me = new Service(network, { kind: 'line', line, dir }, 'clear', seeded());
      me.toggleDoors();
      fleet.begin(at(hour), { line, dir }, me.timetable);
      let still = 0, most = 0;
      for (let t = 0; t < 260 && !me.finished; t += 0.1) {
        if (Math.abs(t - 20) < 0.05) { toStop(me, stop); fleet.makeRoom(me); }
        autopilot(me, fleet.ahead(me)); me.step(0.1); fleet.step(0.1, me, me.path.pose(me.tram.s));
        const signal = me.nextSignal, red = signal && signal.aspect !== 'go' && signal.s - me.tram.s < 6;
        still = me.tram.v === 0 && !me.tram.doorsOpen && !red ? still + 0.1 : 0; most = Math.max(most, still);
      }
      if (most > 30) held.push(`${line}/${dir} from stop ${stop} at ${hour}: ${most.toFixed(0)} s`);
    }
    expect(held).toEqual([]);
  }, 60000);
  it('are met on the right track by one that roams, also after it has turned round at the buffers', () => {
    const used = new Set(net.lines.flatMap((l) => l.dirs.flatMap((d) => d.path.map((p) => `${p.edge}/${p.dir}`)))), turned: string[] = [];
    for (const name of ['Forskningsparken', 'Skøyen']) for (const site of net.stops.filter((q) => q.name === name)) {
      const me = new Service(network, { kind: 'free', depot: 'holtet', site: site.id }, 'clear', seeded()); let wrong = 0, ends = 0;
      const round = me.changeEnds.bind(me); me.changeEnds = () => { const ok = round(); ends += +ok; return ok; };
      while (me.time < 2400) { autopilot(me); me.step(0.1); const { edge, dir } = me.path.locate(me.tram.s); if (!used.has(`${edge}/${dir}`) && used.has(`${edge}/${-dir}`)) wrong += me.tram.v * 0.1; }
      if (ends) turned.push(name); expect(wrong, `${name}, metres against the traffic`).toBeLessThan(60);
    }
    expect(new Set(turned).size).toBe(2);
  }, 60000);
  it('do not stand nose to nose with the player for ever', () => {
    const fleet = new Fleet(network, table, seeded()), me = new Service(network, { kind: 'line', line: '12', dir: 0 }), eye = () => me.path.pose(me.tram.s);
    fleet.begin(at(15));
    for (let i = 0; i < 50; i++) fleet.step(0.1, me, eye());
    // On the track of an oncoming tram, 80 m before it.
    const other = fleet.runners.find((r) => !r.over && r.service.tram.s > 300)!, { path, tram } = other.service, l = path.locate(tram.s + 80);
    me.leaveLine(); me.relocate({ edge: l.edge, dir: -l.dir as 1 | -1 }, l.dir === 1 ? network.edge(l).length - l.s : l.s);
    fleet.makeRoom(me);
    const { key } = other.trip; let still = 0;
    for (let i = 0; i < 3000; i++) { autopilot(me, fleet.ahead(me)); me.step(0.1); fleet.step(0.1, me, eye()); if (me.tram.v === 0 && !me.tram.doorsOpen) still += 0.1; else still = 0; expect(still, key).toBeLessThan(60); }
  });
  it('open their doors all the way at the end of their trip, and shut them before they drive off', () => {
    const fleet = new Fleet(network, table, seeded()), me = new Service(network, { kind: 'free', depot: 'holtet' }, 'clear', seeded());
    fleet.begin(at(15));
    // Wherever trams end their trips: at the last stops of all lines in turn.
    const ends = net.lines.flatMap((l) => l.dirs.map((d) => { const s = net.stops[d.stops.at(-1)!]; return network.pose(s.edge, s.s, s.dir); })); let stood = 0, left = 0;
    for (const eye of ends) for (let i = 0; i < 1800; i++) {
      const before = new Map(fleet.runners.map((r) => [r, r.service.tram.doors]));
      fleet.step(0.1, me, eye);
      for (const r of fleet.runners) {
        const { doors, v, type } = r.service.tram;
        if (!r.leaving && r.over > type.doorTime + 0.2) { stood++; expect(doors, r.trip.key).toBe(1); }
        if (r.leaving && before.get(r)! > 0.5) { left++; expect(v).toBe(0); expect(doors, r.trip.key).toBeGreaterThan(0.5 - 0.1 / type.doorTime); }
      }
    }
    expect(stood).toBeGreaterThan(100); expect(left).toBeGreaterThan(0);
  }, 60000);
  it('get a narrow place back that the player held before travelling away', () => {
    const fleet = new Fleet(network, table, seeded()), me = new Service(network, { kind: 'line', line: '12', dir: 0 }, 'clear', seeded()), eye = () => me.path.pose(me.tram.s);
    const { narrows } = fleet as unknown as { narrows: { holder?: Service }[] }, held = () => narrows.some((n) => n.holder === me);
    let last = 0; // the stop before the first narrow place on the way
    for (let t = 0; t < 3000 && !held() && !me.finished; t += 0.1) { autopilot(me); me.step(0.1); fleet.step(0.1, me, eye()); last = me.next; }
    expect(held()).toBe(true);
    toStop(me, Math.max(0, last - 3)); fleet.makeRoom(me);
    expect(held()).toBe(false);
  }, 60000);
  it('knows the day and the hour in Oslo, summer and winter', () => {
    expect(inOslo(new Date('2027-01-12T11:00:00Z'))).toEqual({ day: 0, seconds: 12 * 3600 });
    expect(inOslo(new Date('2027-07-17T11:00:00Z'))).toEqual({ day: 1, seconds: 13 * 3600 });
    expect(inOslo(new Date('2027-01-18T00:30:00Z'))).toEqual({ day: 2, seconds: 25.5 * 3600 }); // Monday 1:30 is still Sunday's service
  });
});
