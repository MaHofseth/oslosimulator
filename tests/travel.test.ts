import { describe, expect, it } from 'vitest';
import { pointsKey } from '../src/sim/network';
import { MX3000 } from '../src/sim/drives';
import { STOP_WINDOW, Service } from '../src/sim/service';
import { TRAM } from '../src/sim/tram';
import { extent, fold, nearestStreet, places, search, spotOf, toPlace, toStop, toTrack } from '../src/sim/travel';
import { drive, hasMap, jumps, loadMap, toyNetwork } from './sim-shared';

/** Standing still, in order, with the doors beside the platform. */
function standsAt(service: Service, name: string): void {
  const { tram, path } = service;
  expect(tram).toMatchObject({ v: 0, a: 0, effort: 0, emergency: false, boost: false, doorsOpen: false, notch: -5 });
  expect(service.current?.site.name).toBe(name);
  expect(service.atStop).toBe(true);
  expect(Math.abs(service.toStop)).toBeLessThan(0.01);
  const { site } = service.current!, there = spotOf(service.network, site), here = path.pose(tram.s);
  expect(Math.hypot(there.x - here.x, there.z - here.z)).toBeLessThan(0.05);
  expect(there.dx * here.dx + there.dz * here.dz).toBeGreaterThan(0.95);
  expect(jumps(path, tram.s - TRAM.length, tram.s + 60)).toEqual([]);
}

describe('searching for a place', () => {
  const names = ['Olaf Ryes plass', 'Øraker', 'Øvre Slottsgate', 'Sæter', 'Ullevål sykehus', 'Østbanehallen', 'Gaustadalléen', 'Bråten'].map((name) => ({ name }));
  const find = (q: string) => search(names, q).map((n) => n.name);
  it('needs no Norwegian letters', () => {
    expect(find('ostbane')).toEqual(['Østbanehallen']);
    expect(find('saeter')).toEqual(['Sæter']);
    expect(find('ulleval')).toEqual(['Ullevål sykehus']);
    expect(find('gaustadalleen')).toEqual(['Gaustadalléen']);
    expect(find('braaten')).toEqual(['Bråten']);
    expect(fold('Øvre  Slottsgate')).toBe('ovre slottsgate');
  });
  it('takes them too, and puts names that begin with it first', () => {
    expect(find('ØR')).toEqual(['Øraker']);
    expect(find('pl')).toEqual(['Olaf Ryes plass']);
    expect(find('s')[0]).toBe('Sæter');
    expect(find('slotts ov')).toEqual(['Øvre Slottsgate']);
    expect(find('xyz')).toEqual([]);
    expect(search([{ name: 'Kjelsåsalleen' }, { name: 'Kjelsås' }], 'kjelsas')[0].name).toBe('Kjelsås');
    expect(find(' ')).toHaveLength(names.length);
  });
});

describe('a street for the car', () => {
  const street = (p: number[], o?: 1) => ({ w: 8, p, ...(o && { o }) });
  it('stands on the right, facing the same way', () => {
    const at = nearestStreet(() => [street([0, 100, 300, 100]), street([0, 10, 300, 10])], { x: 50, z: 0, dx: -1, dz: 0 })!;
    expect(at).toMatchObject({ x: 50, z: 8, dx: -1 });
  });
  it('goes the right way down a one-way street', () => expect(nearestStreet(() => [street([0, 10, 300, 10], 1)], { x: 50, z: 0, dx: -1, dz: 0 })).toMatchObject({ x: 50, z: 10, dx: 1 }));
  it('finds one in the next tile', () => expect(nearestStreet((x) => (x > 100 ? [street([120, 0, 120, 90])] : []), { x: 0, z: 40, dx: 0, dz: 1 })).toMatchObject({ x: 118, z: 40, dz: 1 }));
  it('says so when there is none', () => expect(nearestStreet(() => [], { x: 0, z: 0, dx: 1, dz: 0 })).toBeUndefined());
});

describe('on a small network', () => {
  const start = () => new Service(toyNetwork(), { kind: 'line', line: '1', dir: 1 }, 'clear', () => 0.5);

  it('counts skipped stops neither way and keeps the score', () => {
    const service = start();
    service.score = 37;
    toStop(service, 3);
    standsAt(service, 'East');
    expect(service.results.map((r) => r.skipped)).toEqual([true, true, true]);
    expect(service).toMatchObject({ next: 3, score: 37, travelled: 1 });
    expect(service.delay).toBeCloseTo(0);
    expect(drive(service, () => service.finished)).toEqual([]);
    expect(service.results).toHaveLength(6);
  });

  it('moves the timetable of this trip only', () => {
    const service = start(), before = [...service.timetable];
    service.step(0.1);
    toStop(service, 4);
    expect(start().timetable).toEqual(before);
  });

  it('leaves at once from a stop that is being served, and keeps what it gave', () => {
    const service = start(), doors: boolean[] = [];
    drive(service, () => service.results.length === 2);
    const { score } = service;
    expect(service.tram.doorsOpen).toBe(true);
    service.onDoors = (open) => doors.push(open);
    toStop(service, 4);
    expect(doors).toEqual([false]);
    expect(service.boarding).toBe(0);
    expect(service.score).toBe(score);
    expect(service.results.map((r) => !!r.skipped)).toEqual([false, false, true, true]);
    standsAt(service, 'Middle');
  });

  it('going back undoes what was earned from there', () => {
    const service = start();
    drive(service, () => service.next === 3);
    const first = service.results[1].points;
    toStop(service, 2);
    standsAt(service, 'East');
    expect(service.score).toBe(first);
    toStop(service, 0);
    standsAt(service, 'West');
    expect(service).toMatchObject({ score: 0, next: 0, results: [] });
    expect(drive(service, () => service.finished)).toEqual([]);
    expect(service.results.map((r) => r.name)).toEqual(['West', 'Middle', 'East', 'East', 'Middle', 'West']);
  });

  it('gets the line back after points ahead were set another way', () => {
    const service = start();
    drive(service, () => !!service.points && service.next === 1);
    service.setPoints(1 - service.points!.chosen);
    expect(service.path.detour).toBeDefined();
    toStop(service, 2);
    expect(service.path.detour).toBeUndefined();
    expect(service.mode.kind).toBe('line');
    standsAt(service, 'East');
    expect(drive(service, () => service.finished)).toEqual([]);
  });

  it('stops dead from full speed, also in a boost', () => {
    const service = new Service(toyNetwork(), { kind: 'free', depot: 'holtet' });
    service.tram.setNotch(5); service.tram.boost = true;
    for (let i = 0; i < 60; i++) service.step(0.05);
    expect(service.tram.kmh).toBeGreaterThan(100);
    toPlace(service, service.network.data.stops[6]);
    standsAt(service, 'South');
    const { s } = service.tram;
    for (let i = 0; i < 20; i++) service.step(0.05);
    expect(service.tram.s).toBe(s);
    toPlace(service, service.network.data.depots[0]);
    expect(service.path.locate(service.tram.s)).toMatchObject({ edge: 4, s: 100 });
    expect(service.travelled).toBe(2);
  });

  it('keeps roaming points as set, except those that go back by themselves', () => {
    const network = toyNetwork(), service = new Service(network, { kind: 'free', depot: 'holtet' }), approach = { edge: 0, dir: 1 as const };
    const before = service.path.lie(approach), f = service.path.facing[0];
    service.path.choose(f, 1 - before, service.tram.s);
    toPlace(service, network.data.stops[0]);
    expect(service.path.lie(approach)).toBe(1 - before);
    network.returns.set(pointsKey(network.exits(approach)), before);
    toPlace(service, network.data.stops[0]);
    expect(service.path.lie(approach)).toBe(before);
  });

  it('does not take a tram off its line', () => expect(() => toPlace(start(), toyNetwork().data.stops[6])).toThrow());
});

describe.skipIf(!hasMap)('in Oslo', () => {
  const network = hasMap ? loadMap() : undefined!;
  const trips = hasMap ? network.data.lines.flatMap((l) => ([0, 1] as const).map((dir) => ({ line: l.id, dir, to: l.dirs[dir].to, stops: l.dirs[dir].stops.length }))) : [];

  it('knows every platform, and where its trams go', () => {
    const all = places(network);
    expect(all.flatMap((p) => p.platforms)).toHaveLength(network.data.stops.length);
    expect(all.filter((p) => p.depot)).toHaveLength(2);
    for (const { name, platforms: every } of all) {
      // The metro has no lines: two of its tracks the same way, as at Tøyen, lead to the same place.
      const platforms = every.filter((p) => !network.data.edges[p.site.edge].third), said = platforms.map((p) => p.towards.join() + p.next + p.lines.join());
      expect(new Set(said).size, `${name}: ${said.join(' | ')}`).toBe(platforms.length);
    }
  });

  it.each(trips)('line $line to $to, from every stop to the next two', ({ line, dir, stops }) => {
    for (let i = 0; i < stops; i++) {
      const service = new Service(network, { kind: 'line', line, dir }, 'clear', () => 0.5);
      toStop(service, i);
      standsAt(service, service.route[i].site.name);
      expect(Math.abs(service.delay)).toBeLessThan(0.01);
      const until = Math.min(i + 2, stops - 1);
      expect(drive(service, () => service.finished || service.results.length > until), `from stop ${i}`).toEqual([]);
      expect(service.redsPassed).toBe(0);
      for (const r of service.results.slice(i)) {
        expect(Math.abs(r.error!), r.name).toBeLessThan(STOP_WINDOW);
        expect(r.late, r.name).toBeLessThan(20);
      }
    }
  }, 60_000);

  it.each(trips)('line $line to $to, with jumps on the way and to the end', ({ line, dir, stops }) => {
    const service = new Service(network, { kind: 'line', line, dir }, 'clear', () => 0.5), third = Math.floor(stops / 3);
    drive(service, () => service.tram.v > 5);
    toStop(service, third);
    drive(service, () => service.results.length > third + 1 && service.tram.doorsOpen);
    toStop(service, third * 2); toStop(service, third * 2 + 1); // twice in a row
    expect(drive(service, () => service.finished)).toEqual([]);
    expect(service.finished).toBe(true);
    expect(service.results).toHaveLength(stops);
    expect(service.results.filter((r) => r.error === null && !r.skipped)).toEqual([]);
    expect(service.redsPassed).toBe(0);
    expect(Math.max(...service.results.map((r) => r.late))).toBeLessThan(20);
  }, 60_000);

  it('roams from every platform to the next stop', () => {
    const service = new Service(network, { kind: 'free', depot: 'grefsen' }, 'clear', () => 0.5);
    network.data.stops.forEach((site, i) => {
      toPlace(service, site);
      standsAt(service, site.name);
      expect(service.current!.site.id).toBe(site.id);
      if (i % 5) return;
      const before = service.results.length;
      expect(drive(service, () => service.results.length > before + 1 && !service.tram.doorsOpen, { max: 900 }), site.name).toEqual([]);
      expect(service.redsPassed).toBe(0);
    });
    for (const depot of network.data.depots) {
      toPlace(service, depot);
      const at = service.path.pose(service.tram.s), start = spotOf(network, depot.start), from = service.tram.s;
      expect(Math.hypot(at.x - start.x, at.z - start.z)).toBeLessThan(0.05);
      expect(drive(service, () => service.tram.s > from + 300, { max: 400 })).toEqual([]);
      expect(service.tram.s).toBeGreaterThan(from + 300);
    }
  }, 60_000);
  it('gives a long train room before the buffers behind it at Bekkestua, on its line and roaming', () => {
    const length = MX3000.length, tail = (s: Service) => s.tram.s - length - s.path.begin, line = () => new Service(network, { kind: 'line', line: '13', dir: network.data.lines.find((l) => l.id === '13')!.dirs.findIndex((d) => d.from === 'Bekkestua') as 0 | 1 }, 'clear', () => 0.5, MX3000);
    const service = line(), start = service.tram.s;
    expect(service.path.blunt).toBe(true); expect(service.route[0].s).toBeLessThan(length); expect(tail(service)).toBeGreaterThan(1);
    toStop(service, 5); toStop(service, 0);
    expect(service.tram.s).toBeCloseTo(start); expect(service.atStop).toBe(true); expect(service.current).toBe(service.route[0]);
    // Off the rails and put back where it stood, with its tail over the buffers.
    const put = line(), at = (back: number) => put.path.pose(put.route[0].s - back);
    toTrack(put, at); expect(put.mode.kind).toBe('line'); expect(tail(put)).toBeGreaterThan(1);
    const short = network.data.stops.filter((q) => q.name === 'Bekkestua' && !new Service(network, { kind: 'free', depot: 'holtet', site: q.id }).path.deadEnd).filter((q) => { const s = new Service(network, { kind: 'free', depot: 'holtet', site: q.id }); return s.path.blunt && s.tram.s - s.path.begin < length; });
    expect(short.length).toBeGreaterThan(0);
    for (const site of short) {
      const roams = new Service(network, { kind: 'free', depot: 'holtet', site: site.id }, 'clear', () => 0.5, MX3000);
      expect(tail(roams), `begins at ${site.id}`).toBeGreaterThan(1);
      expect(roams.current?.site.id).toBe(site.id); expect(roams.atStop).toBe(true); // past the marker, but near enough to serve it
      toPlace(roams, network.data.depots[0]); toPlace(roams, site); expect(roams.atStop).toBe(true);
      expect(tail(roams), `put at ${site.id}`).toBeGreaterThan(1); expect(roams.path.locate(roams.tram.s - length).edge).toBe(site.edge);
    }
  });
  it('has a map that can be moved to every stop there is', () => {
    const [x0, z0, x1, z1] = extent(network.data);
    expect(network.data.stops.filter((s) => { const { x, z } = spotOf(network, s); return x < x0 || x > x1 || z < z0 || z > z1; }).map((s) => s.name)).toEqual([]);
  });
});
