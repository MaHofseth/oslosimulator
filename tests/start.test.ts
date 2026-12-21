import { driven } from '../src/world/street/roads';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Company } from '../src/car/company';
import { CityGround } from '../src/car/ground';
import { HULL } from '../src/car/physics';
import type { ChunkData } from '../src/map';
import { clash, Fleet, shapeOf, type Timetable } from '../src/sim/fleet';
import { Service, startOf, STOP_WINDOW } from '../src/sim/service';
import { TRAM } from '../src/sim/tram';
import { besideStreet, railsNear, spotOf } from '../src/sim/travel';
import { layout } from '../src/world/stops/layout';
import { drive, hasMap, jumps, loadMap, toyNetwork } from './sim-shared';

const seeded = (n = 7) => () => (n = (n * 16807) % 2147483647) / 2147483647;
/** Standing still with the doors shut, right at the marker of a platform and facing as its trams do. */
function standsAt(service: Service, site: Service['network']['data']['stops'][number]): void {
  const { tram, path } = service, there = spotOf(service.network, site), here = path.pose(tram.s);
  expect(tram).toMatchObject({ v: 0, doorsOpen: false });
  expect(service.current!.site.id).toBe(site.id);
  expect(service.atStop).toBe(true);
  expect(Math.abs(service.toStop)).toBeLessThan(0.01);
  expect(Math.hypot(there.x - here.x, there.z - here.z)).toBeLessThan(0.05);
  expect(there.dx * here.dx + there.dz * here.dz).toBeGreaterThan(0.95);
  expect(jumps(path, tram.s - TRAM.length, tram.s + 60)).toEqual([]);
}

describe('starting on a small network', () => {
  const start = (from?: number) => new Service(toyNetwork(), { kind: 'line', line: '1', dir: 1, from }, 'clear', () => 0.5);
  it('falls back to the first stop, and the depot, if there is no such place or nowhere to go from it', () => {
    for (const from of [undefined, 0, -1, 1.5, NaN, 5, 6, 99]) {
      expect(startOf({ from }, 6)).toBe(0);
      expect(start(from).route.map((r) => r.site.id)).toEqual([0, 1, 2, 3, 4, 5]);
      expect(start(from).tram.passengers).toBe(0);
    }
    const lost = new Service(toyNetwork(), { kind: 'free', depot: 'holtet', site: 99 });
    expect(lost.path.locate(lost.tram.s)).toMatchObject({ edge: 4, s: 100 });
  });
  it('leaves the stops before it out of the trip', () => {
    const service = start(2), whole = start().timetable;
    expect(service.route.map((r) => r.site.name)).toEqual(['East', 'East', 'Middle', 'West']);
    expect(service.timetable).toEqual(whole.slice(2).map((t) => t - whole[2]));
    expect(start().timetable).toEqual(whole);
    expect(service.tram.passengers).toBeGreaterThan(5);
    expect(drive(service, () => service.finished)).toEqual([]);
    // What the report lists: every stop after the one it starts at, each worth a hundred at best.
    expect(service.results.map((r) => r.name)).toEqual(['East', 'East', 'Middle', 'West']);
    expect(service.results.every((r) => r.error !== null && !r.skipped)).toBe(true);
    expect(service.results[0].points).toBe(0);
    expect(service.score).toBe(service.results.reduce((sum, r) => sum + r.points, 0));
    expect(service.score).toBeGreaterThan(270); expect(service.score).toBeLessThanOrEqual(300);
    expect(service.tram.passengers).toBe(0);
  });
});

describe.skipIf(!hasMap)('starting in Oslo', () => {
  const network = hasMap ? loadMap() : undefined!, net = network?.data;
  const table: Timetable = hasMap && existsSync('public/map/timetable.json') ? JSON.parse(readFileSync('public/map/timetable.json', 'utf8')) : { days: [{}, {}, {}] };
  const trips = hasMap ? net.lines.flatMap((l) => ([0, 1] as const).map((dir) => ({ line: l.id, dir, to: l.dirs[dir].to }))) : [];

  it.each(trips)('line $line to $to, from every stop but the last', ({ line, dir }) => {
    const { stops } = net.lines.find((l) => l.id === line)!.dirs[dir], whole = new Service(network, { kind: 'line', line, dir }).timetable;
    for (let from = 0; from < stops.length - 1; from++) {
      const service = new Service(network, { kind: 'line', line, dir, from }, 'clear', seeded(from + 3)), sites = stops.slice(from).map((i) => net.stops[i]), heard: string[] = [];
      service.onNotice = (n) => heard.push(n.text);
      expect(service.route.map((r) => r.site.id)).toEqual(sites.map((s) => s.id));
      standsAt(service, sites[0]);
      expect(service).toMatchObject({ next: 0, score: 0, time: 0, results: [], travelled: 0, finished: false });
      expect(service.delay).toBeCloseTo(0);
      service.timetable.forEach((t, i) => expect(t).toBe(whole[from + i] - whole[from]));
      const { passengers } = service.tram;
      if (from) { expect(passengers).toBeGreaterThanOrEqual(4); expect(passengers).toBeLessThan(150); } else expect(passengers).toBe(0);
      service.toggleDoors();
      expect(service.tram.doorsOpen).toBe(true);
      expect(service.boarding).toBeGreaterThan(5);
      expect(service.results).toMatchObject([{ name: sites[0].name, points: 0, late: 0 }]);
      expect(heard).toEqual([]);
      if (from % 6 !== 2) continue;
      const until = Math.min(3, sites.length);
      expect(drive(service, () => service.finished || service.results.length >= until), `from ${sites[0].name}`).toEqual([]);
      expect(service.results.map((r) => r.name)).toEqual(sites.slice(0, until).map((s) => s.name));
      for (const r of service.results) { expect(Math.abs(r.error!)).toBeLessThan(STOP_WINDOW); expect(r.late).toBeLessThan(20); }
      expect(service.redsPassed).toBe(0);
    }
  }, 60_000);

  it('roams from every platform', () => {
    for (const site of net.stops) {
      const service = new Service(network, { kind: 'free', depot: 'grefsen', site: site.id }, 'clear', seeded());
      standsAt(service, site);
      expect(service.tram.passengers).toBe(0);
      service.toggleDoors();
      expect(service.results).toHaveLength(1);
      if (site.id % 17 === 0) expect(drive(service, () => service.results.length > 2, { max: 900 }), site.name).toEqual([]);
    }
  }, 60_000);

  it.skipIf(!table.days[0]['13'])('takes the departure from that very stop, and no other tram comes near', () => {
    const fleet = new Fleet(network, table, seeded()), at = { day: 0, seconds: 15 * 3600 };
    for (const { line, dir } of trips) {
      const { stops } = net.lines.find((l) => l.id === line)!.dirs[dir], runs = fleet.runs(line);
      expect(runs).toBe(line !== '11');
      for (const from of [0, Math.floor(stops.length / 2), stops.length - 2]) {
        const me = new Service(network, { kind: 'line', line, dir, from }, 'clear', seeded()), p = me.path.pose(me.tram.s), leaves = fleet.begin(at, { line, dir, from });
        if (runs) { expect(Math.abs(leaves! - at.seconds)).toBeLessThan(11 * 60); expect(leaves! - fleet.clock).toBe(18); } else { expect(leaves).toBeUndefined(); expect(fleet.clock).toBe(at.seconds); }
        me.toggleDoors();
        for (let t = 0; t < 60; t += 0.1) {
          me.step(0.1); fleet.step(0.1, me, p);
          for (const r of fleet.runners) {
            expect(clash(shapeOf(me), shapeOf(r.service), 1.2), `${line}/${dir} from ${from}: line ${r.trip.line}`).toBe(false);
            expect(r.trip.line === line && r.trip.dir === dir && r.trip.at[from - r.trip.from] === leaves && runs, 'the same departure twice').toBe(false);
          }
        }
      }
    }
  }, 60_000);

  it('looks after a tram on a line that runs', () => {
    for (let k = 1; k < 30; k++) {
      const site = net.stops.find((s) => s.name === 'Briskeby')!, company = new Company(network, spotOf(network, site), 'clear', seeded(k * 99), (line) => line !== '11');
      expect(company.trip.line).not.toBe('11');
    }
  });

  it('puts the van by the street near any platform, clear of rails and kerbs', () => {
    const chunks = new Map<string, ChunkData['roads']>(), size = net.chunkSize, ground = new CityGround(net, layout(net), () => 0);
    const streets = (x: number, z: number) => {
      const key = `${Math.floor(x / size)}_${Math.floor(z / size)}`, file = `public/map/chunks/${key}.json`;
      if (!chunks.has(key)) chunks.set(key, existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as ChunkData).roads.filter(driven) : []); // as in chunk.worker.ts
      return chunks.get(key)!;
    };
    // Up in the street over the metro's underground platforms there is no telling from here how high the van stands: fagleder.ts looks.
    const away = net.stops.filter((site) => !(net.edges[site.edge].third && net.edges[site.edge].tunnel)).map((site) => {
      const to = spotOf(network, site), rails = railsNear(net.edges, to), y = network.height(site.edge, site.s), along = HULL.at;
      const taken = ({ x, z, dx, dz }: typeof to) => along.some((f) => rails.some((r) => Math.hypot(r.x - x - dx * f, r.z - z - dz * f) < 2.5) || !!ground.touch(x + dx * f, z + dz * f, HULL.r, y - 0.5, y + 2));
      const at = besideStreet(streets, to, taken);
      if (at) expect(taken(at)).toBe(false);
      return at ? Math.hypot(at.x - to.x, at.z - to.z) : Infinity;
    }).sort((a, b) => a - b);
    expect(away.filter((d) => d === Infinity).length).toBeLessThan(3); // Aker brygge has no street to speak of
    expect(away[Math.floor(away.length / 2)]).toBeLessThan(30);
  }, 60_000);
});
