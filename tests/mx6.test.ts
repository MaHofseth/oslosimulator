import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { NetworkData, StopSite } from '../src/map';
import { savedCars } from '../src/menu';
import { autopilot } from '../src/sim/autopilot';
import { carsFor, carsOn, holdsSix, markerShift, metroDrive, platformOf, SIX } from '../src/sim/cars';
import { carsOf, COUPLING, isMX, MX3000, MX6 } from '../src/sim/drives';
import { alongTrain, MetroBlocks, type Place } from '../src/sim/metroblocks';
import { isMetroLine, withMetro } from '../src/sim/metrolines';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { Tram, TRAM } from '../src/sim/tram';
import type { RailView } from '../src/sim/types';
import { Vehicle } from '../src/vehicle';
import { drawnAs, kindOf, KINDS, MX6_KIND } from '../src/vehicle/kinds';
import { AXLES, AXLES6 } from '../src/vehicle/mx3000/sound';
import { coupledAfter, opens, unitOf } from '../src/vehicle/plan';
import { Cabin, waysOf } from '../src/vehicle/riders/plan';
import { voiceOf } from '../src/vehicle/voice';
import { layout, surface, type Platform } from '../src/world/stops/layout';

const REAL = 'public/map/network.json', hasMap = existsSync(REAL);
const flat: RailView = { pose: (s) => ({ x: 0, y: 0, z: -s, dx: 0, dz: -1 }), height: () => 0, grade: () => 0, curvature: () => 0, limit: () => 99, limitOver: () => 99, nextLimit: () => undefined, end: 1e9 };
const run = (t: Tram, until: () => boolean, max = 300) => { let s = 0; for (; !until() && s < max; s += 1 / 60) t.step(1 / 60); return s; };
const six = MX6_KIND, plan = six.plan;

describe('the MX3000 of six cars', () => {
  beforeAll(() => {
    const pen: object = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => pen), set: () => true });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen, width: 1, height: 1 }) });
  });
  afterAll(() => vi.unstubAllGlobals());

  it('is chosen in the menu as 3 or 6 cars, saved with the rest of the choice, six unless three was picked', () => {
    expect(savedCars({})).toBe(6); expect(savedCars({ cars: 6 })).toBe(6); expect(savedCars({ cars: '3' })).toBe(6); expect(savedCars({ cars: 3 })).toBe(3);
    // What the menu writes to localStorage is the whole choice, cars and all, and it reads back the same.
    expect(savedCars(JSON.parse(JSON.stringify({ tram: 'mx3000', cars: 3 })))).toBe(3);
    expect(drawnAs('mx3000', 6)).toBe(six); expect(drawnAs('mx3000', 3)).toBe(KINDS.mx3000); expect(drawnAs('mx3000')).toBe(KINDS.mx3000);
    expect(drawnAs('standard', 6)).toBe(KINDS.sl18); // only the MX3000 comes in two lengths
    expect(kindOf(MX6)).toBe(six); expect(kindOf(MX3000)).toBe(KINDS.mx3000);
  });

  it('is two units coupled cab to cab: 109 m, twice the mass, room and power, so it pulls and brakes as one unit', () => {
    expect(MX6.length).toBeCloseTo(2 * 54.34 + COUPLING, 6); expect(plan.length).toBeCloseTo(MX6.length, 6);
    expect([MX6.emptyMass, MX6.capacity, MX6.maxPower]).toEqual([2 * MX3000.emptyMass, 2 * MX3000.capacity, 2 * MX3000.maxPower]);
    expect([MX6.maxAccel, MX6.maxBrake, MX6.emergencyWheel, MX6.topSpeed]).toEqual([MX3000.maxAccel, MX3000.maxBrake, MX3000.emergencyWheel, MX3000.topSpeed]);
    expect(isMX(MX6) && isMX(MX3000) && !isMX(TRAM)).toBe(true); expect([carsOf(MX6), carsOf(MX3000)]).toEqual([6, 3]);
    const one = new Tram(flat, 'clear', MX3000), two = new Tram(flat, 'clear', MX6);
    one.passengers = 150; two.passengers = 300; one.setNotch(5); two.setNotch(5);
    const a = run(one, () => one.kmh >= 50), b = run(two, () => two.kmh >= 50);
    expect(Math.abs(a - b)).toBeLessThan(0.05 * a);
    for (const t of [one, two]) t.setNotch(-5);
    const from = [one.s, two.s]; run(one, () => one.v === 0); run(two, () => two.v === 0);
    expect(Math.abs(two.s - from[1] - (one.s - from[0]))).toBeLessThan(3);
    // Its own sounds, voice and horn, and the second unit's wheels heard too, fainter.
    expect(voiceOf(MX6)).toBe(voiceOf(MX3000)); expect(AXLES6.length).toBe(2 * AXLES.length); expect(Math.max(...AXLES6.map(([o]) => o))).toBeLessThan(MX6.length);
  });

  it('has doors on all six cars, the same each side, and the two cabs in the middle with no way through', () => {
    expect(plan.sections).toHaveLength(6); expect(plan.couplings).toEqual([54.34 + COUPLING / 2]);
    expect(plan.doors).toHaveLength(18);
    for (let i = 0; i < 6; i++) {
      const doors = plan.doors.filter((d) => d.section === i), { from, to } = plan.sections[i];
      expect(doors).toHaveLength(3);
      for (const d of doors) { expect(d.d - d.leaf).toBeGreaterThan(from); expect(d.d + d.leaf).toBeLessThan(to); expect(opens(d, 1) && opens(d, -1)).toBe(true); }
    }
    expect(plan.sections.map((_, i) => coupledAfter(plan, i))).toEqual([false, false, true, false, false, false]);
    expect(plan.seats.length).toBe(2 * KINDS.mx3000.plan.seats.length);
    // The second unit is the first one again, as far back as one unit and the coupling.
    plan.doors.slice(9).forEach((d, k) => expect(d.d - plan.doors[k].d).toBeCloseTo(54.34 + COUPLING, 6));
    // A wall to wall block over both cabs in the middle and the coupling between them.
    const middle = plan.blocks.find((b) => Math.abs(b.d - plan.couplings![0]) < 0.01)!;
    expect(middle.long).toBeGreaterThan(2 * plan.cab); expect(middle.wide).toBeCloseTo(2 * plan.half, 6);
    expect(plan.floor(0, 30)).toBeCloseTo(plan.floor(0, 30 + 54.64), 6); expect(plan.floor(1.5, plan.doors[10].d)).toBeCloseTo(plan.floor(1.5, plan.doors[1].d), 6);
    // Its model: the unit twice, gangways only within each unit, cab shells in the middle, and the brake lamps on the last car.
    const m = six.model();
    expect(m.parts).toHaveLength(6); expect(m.parts.map((p) => !!p.turned)).toEqual([false, false, true, false, false, true]);
    const joints = m.bellows.getAttribute('skinIndex'), pairs = new Set<string>();
    for (let i = 0; i < joints.count; i++) pairs.add(`${joints.getX(i)}-${joints.getY(i)}`);
    expect([...pairs].sort()).toEqual(['0-1', '1-2', '3-4', '4-5']);
    expect(six.lamps.brake.map(([s]) => s)).toEqual([5]);
    const v = new Vehicle({ pose: (b) => ({ x: 0, y: 0, z: -b, dx: 0, dz: -1 }) }, six), t = new Tram(flat, 'clear', MX6); t.s = 200;
    v.update(t, 70, false, 0.02);
    expect(v.lie).toHaveLength(6);
    expect(v.lie[5].z - v.lie[0].z).toBeCloseTo(plan.sections[5].centre - plan.sections[0].centre, 3);
  });

  it('takes its passengers through every door, each into the unit the door is in, and sits them in all six cars', () => {
    const ways = waysOf(plan), cabin = new Cabin(() => 0.37, ways);
    cabin.side = 1;
    const unitOfDoor = plan.doors.map((d) => unitOf(plan, d.d));
    expect(unitOfDoor).toEqual([...Array(9).fill(0), ...Array(9).fill(1)]);
    for (let round = 0; round < 12; round++) plan.doors.forEach((_, door) => {
      const p = ways.doorstep(door, 1, 1), r = cabin.enter(door, 1, p.x, p.z, 0);
      expect(r, `door ${door}`).toBeDefined();
      expect(unitOf(plan, ways.places[r!.place].z), `door ${door}`).toBe(unitOfDoor[door]);
      // The way in leads along the unit's own aisle only.
      for (const n of r!.path) expect(unitOf(plan, ways.nodes[n].z)).toBe(unitOfDoor[door]);
    });
    const cars = new Set(cabin.riders.map((r) => plan.sections.findIndex((s) => ways.places[r.place].z >= s.from - 0.5 && ways.places[r.place].z <= s.to + 0.5)));
    expect([...cars].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    // Twice the doors: a stop takes half as long a person.
    expect(MX6.boardTime).toBeCloseTo(TRAM.boardTime / 2, 9);
  });
});

describe.skipIf(!hasMap)('six cars on the metro', () => {
  const net: NetworkData = withMetro(JSON.parse(readFileSync(REAL, 'utf8'))), network = new Network(net), platforms = layout(net);
  const metro = net.lines.filter((l) => isMetroLine(net, l)), sixes = metro.filter((l) => carsOn(net, l.id).cars === 6);
  const platformAt = (site: StopSite): Platform => platforms.find((p) => p.site === site)!;
  /** Where along the platform, from its rear end, the front of six cars stands at their marker, `short` metres before it. */
  const front = (site: StopSite, short = 0) => platformAt(site).marker + markerShift(net, site, MX6) - short;

  it('run on Ruter\'s lines of six: every line but line 1', () => {
    expect(sixes.map((l) => l.id)).toEqual(['2', '3', '4', '5']);
    for (const l of metro) expect(metroDrive(net, l.id), l.id).toBe(carsOn(net, l.id).cars === 6 ? MX6 : MX3000);
    expect(carsOn(net, '1').cars).toBe(3);
    if (metro.some((l) => l.id === '1')) expect(metroDrive(net, '1')).toBe(MX3000);
    for (const l of metro.filter((q) => !sixes.includes(q) && q.id !== '1')) expect(carsOn(net, l.id).short, l.id).toBeDefined();
  });

  it('stop inside every platform of the lines that run them, front and tail, with every door alongside it', () => {
    let lengthened = 0;
    for (const l of sixes) for (const d of l.dirs) for (const i of d.stops) {
      const site = net.stops[i], p = platformAt(site), q = front(site), name = `${l.id} ${site.name} ${site.id}`;
      expect(holdsSix(net, site), name).toBe(true);
      expect(q, name).toBeLessThanOrEqual(p.length + 1e-6);
      expect(q - MX6.length, name).toBeGreaterThanOrEqual(-1e-6);
      for (const door of plan.doors) if (opens(door, site.side)) expect(surface(p, q - door.d).w, `${name} door at ${door.d.toFixed(1)}`).toBeGreaterThan(0);
      if (platformOf(net, site).behind > (site.dir === 1 ? site.s - site.from : site.to - site.s) + 0.01) lengthened++;
      // A platform for six has room for them behind its marker, with a little to spare.
      expect(platformOf(net, site).behind + platformOf(net, site).shift, name).toBeGreaterThanOrEqual(SIX - 1e-6);
    }
    expect(lengthened).toBeGreaterThan(0);
  });

  it('fall back to three cars where six do not fit, with a word why, and on tram tracks', () => {
    for (const l of sixes) expect(carsFor(net, { kind: 'line', line: l.id, dir: 0 }, 6)).toEqual({ cars: 6 });
    expect(carsFor(net, { kind: 'line', line: sixes[0].id, dir: 0 }, 3)).toEqual({ cars: 3 });
    const tram = net.lines.find((l) => !isMetroLine(net, l))!;
    expect(carsFor(net, { kind: 'line', line: tram.id, dir: 0 }, 6)).toMatchObject({ cars: 3, note: expect.stringMatching(/tram/) });
    const station = net.stops.find((s) => s.name === 'Majorstuen' && net.edges[s.edge].third)!, stop = net.stops.find((s) => !net.edges[s.edge].third)!;
    expect(carsFor(net, { kind: 'free', depot: 'holtet', site: station.id }, 6)).toEqual({ cars: 6 });
    expect(carsFor(net, { kind: 'free', depot: 'holtet', site: stop.id }, 6).cars).toBe(3);
    expect(carsFor(net, { kind: 'free', depot: 'holtet' }, 6).cars).toBe(3);
    // A line with one platform too short, with points right behind it: three it is, and the platform is named.
    const copy: NetworkData = JSON.parse(JSON.stringify(net)), line = copy.lines.find((l) => l.id === sixes[0].id && isMetroLine(copy, l))!, site = copy.stops[line.dirs[0].stops[3]];
    const e = copy.edges[site.edge], end = site.dir === 1 ? 'a' : 'b';
    e.next[end] = [...e.next[end], ...e.next[end]]; // as if a second track joined there
    // The platform reaches 40 m behind the marker to the end of its edge, and 2 m ahead of it.
    if (site.dir === 1) { const cut = Math.max(0, site.s - 40); site.s -= cut; e.length -= cut; site.from = 0; site.to = site.s + 2; } else { e.length = Math.min(e.length, site.s + 40); site.to = e.length; site.from = Math.max(0, site.s - 2); }
    expect(carsFor(copy, { kind: 'line', line: line.id, dir: 0 }, 6)).toEqual({ cars: 3, note: expect.stringContaining(site.name) });
    expect(metroDrive(copy, line.id)).toBe(MX3000);
  });

  // One line of six driven end to end by the autopilot, watching the signals, the points and where it stops.
  const drive = (id: string, dir: 0 | 1) => {
    const service = new Service(network, { kind: 'line', line: id, dir }, 'clear', () => 0.5, MX6), { tram, path } = service, blocks = new MetroBlocks(network);
    const out = { stops: [] as { site: StopSite; short: number }[], held: 0, freed: 0, wrong: [] as string[], locked: 0, unlocked: [] as string[] };
    service.onStop = (event, _, stop) => { if (event === 'arrived') out.stops.push({ site: stop.site, short: service.toStop }); };
    service.toggleDoors();
    for (let t = 0; t < 2 * 3600 && !service.finished; t += 0.1) {
      autopilot(service); service.step(0.1);
      const places: Place[] = alongTrain(tram.type.length).map((k) => { const { edge, dir, s } = path.locate(tram.s - k * tram.type.length); return { link: { edge, dir }, s }; });
      blocks.occupy(places);
      // The last two signals passed: the block of the one before stays at stop until the tail is past the next.
      const passed = path.metro.filter((m) => m.s < tram.s - 1);
      if (passed.length >= 2) {
        const [g, h] = passed.slice(-2), tail = tram.s - tram.type.length;
        if (tail < h.s - 1) { out.held++; if (blocks.aspect(g.index) !== 'stop') out.wrong.push(`held ${g.index} tail ${(h.s - tail).toFixed(1)} m short`); }
        if (tail > h.s + 1 && passed.length >= 2) { out.freed++; if (blocks.aspect(g.index) !== 'clear' && !path.metro.some((m) => m.index === g.index && m.s > tram.s)) out.wrong.push(`free ${g.index}`); }
      }
      // Points under the train stay locked until its tail has gone over them.
      for (const f of path.facing) if (f.s < tram.s - 60 && f.s > tram.s - tram.type.length + 1) { out.locked++; if (!service.pointsState(path.arriving(f)).locked) out.unlocked.push(`${f.s.toFixed(0)}`); }
    }
    expect(service.finished, `${id} ${dir}`).toBe(true); expect(service.redsPassed, `${id} ${dir}`).toBe(0);
    return out;
  };
  const runs = new Map<string, ReturnType<typeof drive>>(), driven = (id: string, dir: 0 | 1) => runs.get(`${id}${dir}`) ?? runs.set(`${id}${dir}`, drive(id, dir)).get(`${id}${dir}`)!;
  const ways = () => sixes.flatMap((l) => ([0, 1] as const).map((dir) => ({ l, dir })));

  it('are held by the signals behind them until their tail has passed, and the points under them locked', () => {
    let locked = 0;
    for (const { l, dir } of ways()) {
      const r = driven(l.id, dir);
      expect(r.wrong, `${l.id} ${dir}`).toEqual([]); expect(r.held).toBeGreaterThan(100); expect(r.freed).toBeGreaterThan(100);
      expect(r.unlocked, `${l.id} ${dir}`).toEqual([]); locked += r.locked;
    }
    expect(locked).toBeGreaterThan(0);
    expect(alongTrain(TRAM.length)).toEqual([0, 0.5, 1]); // a tram tells them as it always has
    for (const k of [MX3000, MX6]) { const a = alongTrain(k.length); expect(Math.max(...a.slice(1).map((x, i) => (x - a[i]) * k.length))).toBeLessThanOrEqual(25); }
  }, 180_000);

  it('stop with the whole train alongside the platform when driven, at every station', () => {
    for (const { l, dir } of ways()) {
      const r = driven(l.id, dir), { stops } = l.dirs[dir];
      expect(r.stops.map((s) => s.site.id)).toEqual(stops.map((i) => net.stops[i].id));
      for (const { site, short } of r.stops) {
        const p = platformAt(site), q = front(site, short), name = `${l.id} ${dir} ${site.name}`;
        expect(q, name).toBeLessThanOrEqual(p.length + 0.01); expect(q - MX6.length, name).toBeGreaterThanOrEqual(-0.01);
      }
    }
  }, 180_000);
});
