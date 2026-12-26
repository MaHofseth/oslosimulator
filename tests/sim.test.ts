import { describe, expect, it } from 'vitest';
import { buildTimetable } from '../src/sim/autopilot';
import { pointsKey } from '../src/sim/network';
import { RailPath } from '../src/sim/railpath';
import { Service } from '../src/sim/service';
import { TRAM, Tram, type Weather } from '../src/sim/tram';
import { MX3000, MX6, SL79, SL95 } from '../src/sim/drives';
import type { Mode, RailView } from '../src/sim/types';
import { AHEAD, BRANCH, DEPOT, LOOP, STRAIGHT, drive, jumps, toyNetwork } from './sim-shared';

const toy = toyNetwork();
const LINE: Mode = { kind: 'line', line: '1', dir: 0 }, ROUND: Mode = { kind: 'line', line: '1', dir: 1 }, FREE: Mode = { kind: 'free', depot: 'holtet' };
const flat: RailView = {
  pose: (s) => ({ x: s, y: 0, z: 0, dx: 1, dz: 0 }), height: () => 0, grade: () => 0, curvature: () => 0,
  limit: () => 80, limitOver: () => 80, nextLimit: () => undefined, end: 5000,
};
const shift = (mode: Mode = FREE, weather: Weather = 'clear') => new Service(toy, mode, weather, () => 0.5);
function until(service: Service, done: () => boolean, max = 300): void {
  for (let t = 0; t < max && !done(); t += 1 / 60) service.step(1 / 60);
  expect(done()).toBe(true);
}

describe('tram', () => {
  /** Metres to stop from a speed, or seconds to reach 50 km/h; and whether the wheels ever slipped. */
  const stopping = (weather: Weather, kmh = 50, emergency = false) => {
    const tram = new Tram(flat, weather);
    let slipped = false;
    tram.passengers = 60; tram.v = kmh / 3.6; tram.notch = -5; tram.emergency = emergency;
    while (tram.v > 0) { tram.step(1 / 60); slipped ||= tram.slipping; }
    return { metres: tram.s, slipped };
  };
  const starting = (weather: Weather) => {
    const tram = new Tram(flat, weather);
    let t = 0, slipped = false;
    tram.passengers = 60; tram.notch = 5;
    for (; tram.kmh < 50; t += 1 / 60) { tram.step(1 / 60); slipped ||= tram.slipping; }
    return { seconds: t, slipped };
  };
  it('gets away and stops briskly', () => {
    expect(starting('clear').seconds).toBeGreaterThan(9); expect(starting('clear').seconds).toBeLessThan(11);
    expect(stopping('clear').metres).toBeGreaterThan(50); expect(stopping('clear').metres).toBeLessThan(62);
    expect(stopping('clear', 40).metres).toBeGreaterThan(32); expect(stopping('clear', 40).metres).toBeLessThan(45);
  });
  it('holds the rail in steady rain as well as in the dry, but not in snow', () => {
    const go = { dry: starting('clear'), rain: starting('rain'), snow: starting('snow') };
    const halt = { dry: stopping('clear'), rain: stopping('rain'), snow: stopping('snow') };
    expect(Math.abs(go.rain.seconds / go.dry.seconds - 1)).toBeLessThan(0.05);
    expect(Math.abs(halt.rain.metres / halt.dry.metres - 1)).toBeLessThan(0.05);
    expect([go.rain.slipped, halt.rain.slipped]).toEqual([false, false]);
    expect(go.snow.seconds).toBeGreaterThan(go.rain.seconds * 1.2);
    expect(halt.snow.metres).toBeGreaterThan(halt.rain.metres * 1.2);
  });
  it('stops shorter in an emergency, even on snow', () => {
    for (const w of ['clear', 'rain', 'snow'] as const) expect(stopping(w, 50, true).metres).toBeLessThan(stopping(w).metres);
  });
  it('cannot pull away with the doors open', () => {
    const tram = new Tram(flat);
    tram.doorsOpen = true; tram.notch = 5;
    for (let i = 0; i < 600; i++) tram.step(1 / 60);
    expect(tram.v).toBe(0);
  });
});

describe('controls of the SL18', () => {
  const hill = (grade: number): RailView => ({ ...flat, grade: () => grade, height: (s) => s * grade });
  const run = (tram: Tram, seconds: number) => { for (let i = 0; i < seconds * 60; i++) tram.step(1 / 60); return tram; };
  const at = (grade: number, notch: number, kmh: number, weather: Weather = 'clear', seconds = 2) => {
    const tram = new Tram(hill(grade), weather);
    tram.v = kmh / 3.6; tram.notch = notch; tram.passengers = 60;
    return run(tram, seconds);
  };
  it('accelerates and brakes alike uphill, downhill and on the flat', () => {
    for (const notch of [-5, -2, 1, 2, 3]) {
      const level = at(0, notch, 25).a;
      for (const grade of [-0.06, 0.06]) expect(at(grade, notch, 25).a).toBeCloseTo(level, 1);
    }
    expect(at(0.06, 5, 55).a).toBeLessThan(at(0, 5, 55).a - 0.4); // there the power runs out
  });
  it('rolls with the slope in neutral', () => {
    expect(at(-0.06, 0, 25).a).toBeGreaterThan(0.4);
    expect(at(0.06, 0, 25).a).toBeLessThan(-0.4);
  });
  it('holds itself at a standstill on any slope until there is power', () => {
    for (const grade of [-0.09, 0, 0.09]) {
      for (const notch of [1, 0, -1, -5]) expect(at(grade, notch, 0, 'snow', 10).s).toBe(0); // the first notch holds the speed, which is none
      expect(at(grade, 2, 0, 'clear', 3).v).toBeGreaterThan(0.2);
    }
  });
  describe('cruise control, the first notch of power', () => {
    const KINDS = Object.entries({ SL18: TRAM, SL95, SL79, MX3000, MX6 });
    it.each(KINDS)('keeps the speed of the %s, on the flat and on hills, whatever the weather', (_, type) => {
      for (const kmh of [8, 30, 60]) for (const weather of ['clear', 'rain', 'snow'] as const) for (const grade of [-0.04, 0, 0.02]) {
        const tram = new Tram(hill(grade), weather, type);
        tram.v = kmh / 3.6; tram.passengers = 60; tram.setNotch(1);
        run(tram, 5); const held = tram.kmh, name = `${kmh} km/h, ${weather}, ${grade}`;
        expect(Math.abs(held - kmh), name).toBeLessThan(4); // what a slope does before the motors have taken hold
        for (let i = 0; i < 40; i++) expect(Math.abs(run(tram, 1).kmh - held), name).toBeLessThan(0.3);
      }
    });
    it.each(KINDS)('takes over the %s from full power and from the brake without a jolt back', (_, type) => {
      for (const before of [5, -3]) {
        const tram = new Tram(flat, 'clear', type);
        tram.v = 35 / 3.6; tram.setNotch(before); run(tram, 2);
        const at = tram.kmh; tram.setNotch(1);
        let most = 0; for (let i = 0; i < 300; i++) { tram.step(1 / 60); if (before > 0) most = Math.max(most, tram.kmh); }
        expect(Math.abs(tram.kmh - at)).toBeLessThan(4);
        if (before > 0) expect(most - tram.kmh).toBeLessThan(0.1); // no more than it settles at
        expect(tram.cruise! * 3.6).toBeCloseTo(tram.kmh, 1);
      }
    });
    it('gets its speed back after a hill too steep for it', () => {
      const steep: RailView = { ...flat, grade: (s) => (s > 200 && s < 500 ? 0.08 : 0) }, tram = new Tram(steep);
      tram.v = 65 / 3.6; tram.passengers = 200; tram.setNotch(1);
      let least = 99; while (tram.s < 520) { tram.step(1 / 60); least = Math.min(least, tram.kmh); }
      expect(least).toBeLessThan(62); expect(run(tram, 30).kmh).toBeGreaterThan(64);
    });
    it('lets go for any other notch, the brakes and the doors, and holds the new speed after a boost', () => {
      const tram = new Tram(flat);
      tram.v = 10; tram.setNotch(1); run(tram, 1); expect(tram.cruise).toBeDefined();
      tram.setNotch(0); run(tram, 0.1); expect(tram.cruise).toBeUndefined();
      tram.setNotch(1); run(tram, 1); tram.boost = true; run(tram, 0.5); tram.boost = false; const fast = tram.kmh;
      expect(fast).toBeGreaterThan(50); expect(run(tram, 10).kmh).toBeCloseTo(fast, -1);
      tram.emergency = true; run(tram, 15); expect([tram.v, tram.cruise]).toEqual([0, undefined]);
      tram.emergency = false; run(tram, 5); expect(tram.v).toBe(0); // stays there
      tram.setNotch(2); expect(run(tram, 3).v).toBeGreaterThan(0.5);
    });
    it.each(KINDS)('holds the %s at speeds that only the super boost reaches, with no top of its own', (_, type) => {
      for (const kmh of [95, 140, 195]) for (const weather of ['clear', 'snow'] as const) for (const grade of [-0.04, 0, 0.04]) {
        const tram = new Tram(hill(grade), weather, type), name = `${kmh} km/h, ${weather}, ${grade}`;
        tram.v = kmh / 3.6; tram.passengers = 60; tram.setNotch(1);
        run(tram, 5); expect(Math.abs(tram.kmh - kmh), name).toBeLessThan(4);
        const held = tram.kmh; expect(Math.abs(run(tram, 30).kmh - held), name).toBeLessThan(0.5);
        tram.setNotch(0); expect(run(tram, 1).cruise, name).toBeUndefined();
      }
    });
    it('is not how the autopilot is driven, whose first notch still pulls', () => {
      const tram = new Tram(flat);
      tram.setNotch(1, true); expect(run(tram, 5).v).toBeGreaterThan(0.8); expect(tram.cruise).toBeUndefined();
    });
  });
  it('stops hardest at the far end of the controller, which can be let go of while moving', () => {
    const metres = (weather: Weather, how: 'service' | 'farebrems' | 'emergency') => {
      const tram = new Tram(flat, weather);
      tram.v = 50 / 3.6; tram.farebrems = how === 'farebrems'; tram.emergency = how === 'emergency';
      while (tram.v > 0) tram.step(1 / 60);
      return tram.s;
    };
    for (const w of ['clear', 'rain', 'snow'] as const) {
      expect(metres(w, 'farebrems')).toBeLessThan(metres(w, 'emergency'));
      expect(metres(w, 'emergency')).toBeLessThan(metres(w, 'service'));
    }
    const tram = new Tram(flat);
    tram.v = 14; tram.farebrems = true;
    run(tram, 0.1);
    expect(tram.sanding).toBe(true);
    tram.setNotch(-5); expect(tram.farebrems).toBe(true);
    tram.setNotch(-4); expect(tram.farebrems).toBe(false);
    expect(run(tram, 1).a).toBeCloseTo(-1.5, 1);
  });
  it('sands by itself when the wheels would slip, which helps most in snow', () => {
    expect(at(0, -5, 40, 'snow', 1).sanding).toBe(true);
    expect(at(0, -5, 40, 'rain', 1).sanding).toBe(false);
    expect(at(0, 3, 20, 'clear', 1).sanding).toBe(false);
    expect(at(0.07, 2, 0, 'snow', 20).kmh).toBeGreaterThan(8);
  });
  it('sands by button for 3 s at a time, with 20 s between at a standstill', () => {
    const tram = new Tram(flat);
    expect(tram.sand()).toBe(true);
    expect(run(tram, 2.5).sanding).toBe(true);
    expect(run(tram, 1).sanding).toBe(false);
    run(tram, 10); expect(tram.sand()).toBe(false);
    run(tram, 10); expect(tram.sand()).toBe(true);
    run(tram, 4); tram.v = 10;
    expect(tram.sand()).toBe(true); // moving, there is no wait
  });
  it('gets no power above 70 km/h, but a boost goes on as before and rolls out freely', () => {
    const tram = new Tram(flat);
    tram.notch = 5; run(tram, 90);
    expect(tram.kmh).toBeGreaterThan(69); expect(tram.kmh).toBeLessThan(71.5);
    tram.boost = true; run(tram, 5);
    expect(tram.kmh).toBeGreaterThan(190);
    tram.boost = false; tram.setNotch(0); run(tram, 5);
    expect(tram.kmh).toBeGreaterThan(150);
  });
  it('takes 3 s to open and to shut the doors, and has no power until they are shut', () => {
    const tram = new Tram(flat);
    tram.doorsOpen = true;
    expect(run(tram, 1.5).doors).toBeCloseTo(0.5, 1);
    run(tram, 2); tram.doorsOpen = false; tram.setNotch(3); run(tram, 2.5);
    expect([tram.doors > 0, tram.v]).toEqual([true, 0]);
    run(tram, 1.5);
    expect([tram.doors, tram.v > 0]).toEqual([0, true]);
  });
  it('lets somebody on board ask for the next stop, until the doors open there', () => {
    const service = shift(LINE), { tram } = service;
    service.next = 1;
    tram.s = service.route[1].s - 100; service.step(1 / 60);
    expect(service.stopRequested).toBe(false); // nobody on board
    tram.passengers = 30; service.step(1 / 60);
    expect(service.stopRequested).toBe(true);
    tram.s = service.route[1].s;
    service.toggleDoors();
    expect(service.stopRequested).toBe(false);
    for (let i = 0; i < 300; i++) service.step(1 / 60);
    service.toggleDoors(); service.step(1 / 60);
    expect(service.stopRequested).toBe(false); // the next stop is still far off
  });
});

describe('path', () => {
  it('follows the edges, with stops, limits and signals for the direction of travel', () => {
    const { path } = shift(ROUND);
    expect(path.end).toBeCloseTo(2000 + toy.edge({ edge: LOOP }).length, 3);
    expect(path.locate(1100)).toMatchObject({ edge: LOOP, dir: 1 });
    expect(path.locate(path.end - 10)).toMatchObject({ edge: STRAIGHT, dir: -1, s: expect.closeTo(10, 3) });
    expect(path.stops.map((s) => s.site.id)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(path.signals.map((s) => s.index)).toEqual([0, 1]);
    expect([path.limit(100), path.limit(300), path.limit(1050), path.limit(path.end - 300), path.limit(path.end - 100)]).toEqual([30, 50, 20, 50, 30]);
    expect(path.nextLimit(300)).toEqual({ s: 1000, v: 20 });
    expect(path.limitOver(990, 1010)).toBe(20);
  });
  it('is continuous over joints and round the loop, and straight beyond its ends', () => {
    const { path } = shift(ROUND);
    expect(jumps(path, -200, path.end + 50)).toEqual([]);
    const free = shift().path;
    expect(free.pose(-30)).toMatchObject({ x: -150, dx: 1 });
    expect(free.curvature(0)).toBeCloseTo(0, 6);
  });
  it('spreads a kink between edges over a few metres', () => {
    const bent = toyNetwork(), e = bent.edge({ edge: AHEAD });
    for (let i = 0; i < e.y.length; i++) e.p[i * 2 + 1] = i * 2 * Math.tan(8 * Math.PI / 180);
    const path = new RailPath(bent, { edge: STRAIGHT, dir: 1 }, 100);
    expect(jumps(path, 590, 610)).toEqual([]);
    expect(Math.atan2(path.pose(600).dz, path.pose(600).dx) * 180 / Math.PI).toBeCloseTo(4, 1);
  });
});

describe('free roam', () => {
  it('starts at the depot with the doors shut and no timetable', () => {
    const service = shift();
    expect(service.path.locate(service.tram.s)).toEqual({ edge: DEPOT, dir: 1, s: 100 });
    expect(service.tram.doorsOpen).toBe(false);
    expect([service.route.length, service.delay, service.timetable.length]).toEqual([0, 0, 0]);
    expect(service.current?.site.name).toBe('West');
  });
  it('offers points with names, defaults away from the dead end, and goes where they are set', () => {
    for (const [option, edge, stop] of [[0, AHEAD, 'East'], [1, BRANCH, 'South']] as const) {
      const service = shift();
      expect(service.points).toBeUndefined(); // still over 400 m off
      service.tram.s = 400;
      expect(service.points).toMatchObject({ s: 720, chosen: 0, locked: false, options: [
        { turn: 'straight', edge: AHEAD, towards: 'East', lines: ['1'] }, { turn: 'right', edge: BRANCH, towards: 'South', lines: [] }] });
      let moved = 0;
      service.onPoints = () => moved++;
      service.nudgePoints(1);
      expect(service.points?.chosen).toBe(1);
      service.nudgePoints(1); // nothing further right
      service.setPoints(option);
      expect(moved).toBe(option ? 1 : 2);
      expect(service.path.end < 1100).toBe(edge === BRANCH); // the branch is short
      service.tram.s = 709;
      expect(service.points?.locked).toBe(false); // a standing tram may still have them moved
      service.tram.v = 1;
      expect(service.points?.locked).toBe(true);
      service.setPoints(1 - option);
      expect(service.points?.chosen).toBe(option);
      service.tram.s = 760;
      expect(service.path.locate(760).edge).toBe(edge);
      expect(service.current?.site.name).toBe(stop);
    }
  });
  it('leaves points the way they were set', () => {
    const service = shift(), { tram, path } = service, approach = { edge: STRAIGHT, dir: 1 } as const;
    tram.s = 600; service.setPoints(1);
    tram.s = 760; path.advance(tram.s);
    expect(service.pointsState(approach)).toEqual({ right: true, locked: false });
    expect(path.lie(approach)).toBe(1);
  });
  it('changes ends on the same track, and comes back to the same place', () => {
    const service = shift(), { tram, path } = service;
    tram.s = 700; service.nudgePoints(1); tram.s = 800; // well round the branch
    const front = path.pose(800), rear = path.pose(800 - TRAM.length);
    tram.v = 2;
    expect(service.changeEnds()).toBe(false);
    tram.v = 0;
    expect(service.changeEnds()).toBe(true);
    expect(service.path).toBe(path); expect(service.tram).toBe(tram);
    const now = path.pose(tram.s), tail = path.pose(tram.s - TRAM.length);
    expect(Math.hypot(now.x - rear.x, now.z - rear.z)).toBeLessThan(1e-6);
    expect(Math.hypot(tail.x - front.x, tail.z - front.z)).toBeLessThan(1e-6);
    expect(now.dx).toBeCloseTo(-rear.dx); expect(now.dz).toBeCloseTo(-rear.dz);
    // Out over the points, turn round, and back in: the points still lie for the branch.
    tram.s += 150; path.advance(tram.s);
    expect(path.locate(tram.s)).toMatchObject({ edge: STRAIGHT, dir: -1 });
    service.changeEnds();
    expect(service.points).toMatchObject({ chosen: 1, locked: false });
    tram.s += 150;
    const back = path.pose(tram.s);
    expect(Math.hypot(back.x - front.x, back.z - front.z)).toBeLessThan(1e-6);
    expect(jumps(path, tram.s - 200, path.end)).toEqual([]);
  });
  it('sends points with a return drive back once the whole tram is past, and leaves others', () => {
    for (const returning of [true, false]) {
      const net = toyNetwork(), exits = net.exits({ edge: STRAIGHT, dir: 1 }), id = pointsKey(exits);
      if (returning) net.returns.set(id, 0);
      const service = new Service(net, FREE, 'clear', () => 0.5), { tram } = service, at = { edge: STRAIGHT, dir: 1 as const };
      until(service, () => { tram.setNotch(tram.kmh < 20 ? 2 : 0); return !!service.points && service.path.locate(service.points.s - 1).edge === STRAIGHT; });
      const { s } = service.points!;
      service.setPoints(1);
      until(service, () => { tram.setNotch(tram.kmh < 20 ? 2 : 0); return tram.s > s + TRAM.length - 2; });
      expect(service.path.lie(at)).toBe(1);
      until(service, () => tram.s > s + TRAM.length + 1);
      expect(service.path.lie(at)).toBe(returning ? 0 : 1);
      expect(service.path.locate(tram.s).edge).toBe(BRANCH);
    }
  });
  it('sends them back also when the tram changed ends on top of them and left the way it came', () => {
    const net = toyNetwork(), at = { edge: STRAIGHT, dir: 1 as const };
    net.returns.set(pointsKey(net.exits(at)), 0);
    const service = new Service(net, FREE, 'clear', () => 0.5), { tram, path } = service;
    until(service, () => { tram.setNotch(tram.kmh < 20 ? 2 : 0); return !!service.points && path.locate(service.points.s - 1).edge === STRAIGHT; });
    const { s } = service.points!;
    service.setPoints(1);
    until(service, () => { tram.setNotch(tram.kmh < 20 ? 2 : 0); return tram.s > s + 10; });
    tram.setNotch(-5); until(service, () => tram.v === 0);
    expect(path.lie(at)).toBe(1);
    service.changeEnds();
    tram.setNotch(2);
    const start = tram.s;
    until(service, () => { tram.setNotch(tram.kmh < 20 ? 2 : 0); return tram.s > start + TRAM.length + 2; });
    expect(path.locate(tram.s)).toMatchObject({ edge: STRAIGHT, dir: -1 });
    expect(path.lie(at)).toBe(0);
  });
  it('lets points just cleared be moved after changing ends', () => {
    const service = shift(), { tram } = service;
    tram.s = 720 + TRAM.length + 5;
    service.changeEnds();
    expect(service.points).toBeUndefined(); // trailing this way
    tram.s += 5 + TRAM.length + 3; // rear is now 3 m clear of the points, short of the 12 m lock
    service.changeEnds();
    expect(service.points).toMatchObject({ chosen: 0, locked: false });
    tram.setNotch(2);
    until(service, () => tram.v > 0);
    expect(service.points?.locked).toBe(true);
  });
  it('pays for precision only, and nothing for driving past', () => {
    const service = shift();
    service.tram.s = 180 + 3;
    service.toggleDoors();
    expect(service.score).toBeGreaterThan(30); expect(service.score).toBeLessThan(50);
    service.toggleDoors();
    expect(service.current?.site.name).toBe('Middle');
    const { score } = service;
    service.tram.s = 600; service.step(1 / 60);
    expect(service.score).toBe(score);
    expect(service.results).toHaveLength(1);
    expect(service.current?.site.name).toBe('East');
  });
  it('is driven by the autopilot to the buffers and back, for as long as it likes', () => {
    const service = shift(), { path, tram } = service;
    const seen = new Set<string>();
    const slips = drive(service, () => {
      if (service.points && !service.points.locked && service.points.options[1].edge === BRANCH) service.setPoints(1);
      const at = path.locate(tram.s);
      seen.add(`${at.edge}/${at.dir}`);
      return false;
    }, { max: 1500 });
    expect(slips).toEqual([]);
    expect(service.finished).toBe(false);
    expect([...seen]).toEqual(expect.arrayContaining([`${BRANCH}/1`, `${BRANCH}/-1`, `${STRAIGHT}/-1`, `${DEPOT}/-1`]));
    expect(service.score).toBeGreaterThan(200);
  });
});

describe('line', () => {
  it('builds a rising timetable', () => {
    const times = buildTimetable(toy, ROUND);
    expect(times).toHaveLength(6);
    times.slice(1).forEach((t, i) => expect(t).toBeGreaterThan(times[i]));
  });
  it.each(['clear', 'rain', 'snow'] as const)('can be driven cleanly end to end in %s weather', (weather) => {
    const service = shift(ROUND, weather);
    expect(drive(service, () => service.finished)).toEqual([]);
    expect(service.finished).toBe(true);
    expect(service.score).toBeGreaterThan(460); // 500 is perfect
  });
  it('lets points be moved and moved back, with the rest of the line as it was', () => {
    const service = shift(LINE), { path } = service, { end } = path, stops = path.stops.map((a) => a.s);
    service.next = 2; service.tram.s = 400;
    expect(service.points).toMatchObject({ locked: false, chosen: 0, plan: 0, options: [{ towards: 'East' }, { towards: 'South' }] });
    service.setPoints(1);
    expect(service.points).toMatchObject({ chosen: 1, plan: 0, options: [{ towards: 'East' }, { towards: 'South' }] });
    expect(service.current).toBeUndefined(); // the line's next stop is not this way
    service.setPoints(0);
    expect(service.points?.chosen).toBe(0);
    expect(path.end).toBe(end);
    expect(path.stops.map((a) => a.s)).toEqual(stops);
    expect(service.current).toBe(service.route[2]);
    expect(service.mode.kind).toBe('line');
    expect(service.changeEnds()).toBe(false);
  });
  it('goes on as free roam when the tram runs off the line', () => {
    const service = shift(LINE), { path, tram } = service;
    let left = 0;
    service.onLeftLine = () => left++;
    service.next = 2; tram.s = 560; tram.v = 5; tram.setNotch(1);
    service.setPoints(1);
    until(service, () => tram.s > 598);
    expect([left, service.mode.kind]).toEqual([0, 'line']);
    until(service, () => tram.s > 605);
    expect([left, service.mode.kind]).toEqual([1, 'free']);
    expect(path.locate(tram.s).edge).toBe(BRANCH);
    expect(service.current?.site.name).toBe('South');
    expect(service.finished).toBe(false);
  });
  it('shows on the signal how the points lie, and five lamps once they lock', () => {
    const service = shift(LINE), { tram } = service, approach = { edge: STRAIGHT, dir: 1 } as const;
    tram.s = 500;
    expect(service.pointsState(approach)).toEqual({ right: false, locked: false });
    service.setPoints(1);
    expect(service.pointsState(approach)).toEqual({ right: true, locked: false });
    tram.s = 580; tram.v = 8;
    expect(service.pointsState(approach)).toEqual({ right: true, locked: true });
    service.setPoints(0);
    expect(service.pointsState(approach).right).toBe(true);
  });
  it('opens the doors at any standstill, and pays for stops made off the platform', () => {
    const times = buildTimetable(toy, LINE);
    const at = (offset: number, v = 0) => {
      const service = shift(LINE);
      service.next = 1; service.time = times[1];
      service.tram.s = service.route[1].s + offset; service.tram.v = v;
      service.toggleDoors();
      return service;
    };
    const scores = [0, 6, 20, 38].map((d) => at(d).score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a)); // closer is better
    expect(scores[3]).toBeGreaterThan(50);
    expect(at(-38).score).toBe(scores[3]); // short counts the same as long

    const nowhere = at(-60);
    expect(nowhere.tram.doorsOpen).toBe(true);
    expect(nowhere.score).toBe(0);
    nowhere.toggleDoors();
    expect(nowhere.tram.doorsOpen).toBe(false);
    expect(nowhere.next).toBe(1);

    const early = at(0);
    early.toggleDoors(); // still boarding
    expect(early.tram.doorsOpen).toBe(false);
    expect(early.next).toBe(2);
  });
  it('carries on boarding when the doors are opened again', () => {
    const run = (s: Service, seconds: number) => { for (let i = 0; i < seconds * 60; i++) s.step(1 / 60); };
    const service = shift(LINE), { tram } = service, notices: string[] = [];
    service.next = 1; service.time = 100; tram.s = service.route[1].s;
    const { id } = service.route[1].site, crowd = service.waiting(id);
    service.onNotice = (n) => notices.push(n.text);
    service.toggleDoors();
    const full = tram.passengers, { score } = service;
    expect(full).toBe(crowd);
    run(service, 2);
    const left = service.boarding;
    service.toggleDoors(); // too early
    const aboard = tram.passengers;
    expect(aboard).toBeLessThan(full);
    expect(service.waiting(id)).toBe(full - aboard); // they go back to wait
    run(service, 1);
    service.toggleDoors();
    expect([service.next, tram.passengers, service.waiting(id)]).toEqual([1, full, 0]);
    expect(Math.abs(service.boarding - left)).toBeLessThanOrEqual(0.5); // whole passengers
    expect([service.score, service.results.length]).toEqual([score, 1]); // paid once
    until(service, () => service.boarding === 0);
    service.toggleDoors();
    expect([service.next, tram.passengers]).toEqual([2, full]);
    expect(notices.some((n) => n.includes('no stop here'))).toBe(false);

    run(service, 45); // latecomers
    service.toggleDoors();
    expect(tram.passengers).toBeGreaterThan(full);
    service.toggleDoors();
    tram.s += 60; // gone from the stop
    service.toggleDoors();
    expect([service.next, notices.at(-1)]).toEqual([2, 'Doors open, but there is no stop here']);
  });
  it('keeps the doors shut while moving', () => {
    const service = shift(LINE), notices: string[] = [];
    service.next = 1; service.tram.s = service.route[1].s - 10; service.tram.v = 3;
    service.onNotice = (n) => notices.push(n.text);
    service.toggleDoors();
    expect(service.tram.doorsOpen).toBe(false);
    expect(service.score).toBe(0);
    expect(notices).toEqual(['Stop before opening the doors']);
    until(service, () => service.tram.v === 0);
    expect(service.results).toHaveLength(0); // the refused press is not remembered
    service.toggleDoors();
    expect(service.tram.doorsOpen).toBe(true);
    expect(service.results).toHaveLength(1);
  });
  it('counts an emergency stop as rough, but not full service braking', () => {
    const brake = (emergency: boolean) => {
      const service = shift(LINE);
      service.next = 1; service.tram.s = 250; service.tram.v = 45 / 3.6;
      service.tram.setNotch(-5); service.tram.emergency = emergency;
      until(service, () => service.tram.v === 0);
      return service.rough;
    };
    expect(brake(false)).toBe(0);
    expect(brake(true)).toBe(1);
  });
  it('penalises missing a stop, overrunning the last one and passing a signal at stop', () => {
    const missed = shift(LINE);
    missed.next = 1; missed.tram.s = missed.route[1].s + 45; missed.step(1 / 60);
    expect(missed.results[0].error).toBeNull();
    expect(missed.score).toBe(-60);

    const over = shift(LINE);
    over.next = 2; over.tram.s = over.route[2].s + 45; over.step(1 / 60);
    expect(over.finished).toBe(true);

    const red = shift(LINE);
    red.next = 2; red.time = 30; red.tram.s = 499; red.tram.v = 10;
    expect(red.nextSignal).toMatchObject({ s: 500, aspect: 'stop' });
    for (let i = 0; i < 20; i++) red.step(1 / 60);
    expect(red.redsPassed).toBe(1);
    expect(red.nextSignal).toBeUndefined();
  });
  it('gives every signal an aspect, and a waiting tram its turn', () => {
    const service = shift(LINE);
    service.next = 2; service.time = 21; service.tram.s = 480;
    expect(service.signalAspect(0)).toBe('stop');
    expect(service.signalAspect(2)).toMatch(/stop|ready|go|ending/);
    until(service, () => service.signalAspect(0) === 'go', 8);
  });
});

describe('super boost', () => {
  it('is very fast in any weather, stops at its top speed, and does nothing with the doors open', () => {
    for (const weather of ['clear', 'rain', 'snow'] as const) {
      const tram = new Tram(flat, weather);
      tram.notch = 0; tram.boost = true;
      let t = 0;
      for (; tram.kmh < 100; t += 1 / 60) tram.step(1 / 60);
      expect(t).toBeLessThan(2.5);
      for (let i = 0; i < 600; i++) tram.step(1 / 60);
      expect(tram.kmh).toBeGreaterThan(190); expect(tram.kmh).toBeLessThan(202);
    }
    const parked = new Tram(flat);
    parked.notch = 0; parked.boost = parked.doorsOpen = true;
    for (let i = 0; i < 60; i++) parked.step(1 / 60);
    expect(parked.v).toBe(0);
  });
  it('costs no points for speed or comfort, until normal driving is back', () => {
    const service = shift(), { tram } = service;
    tram.setNotch(0); tram.boost = true;
    until(service, () => tram.kmh > 120);
    tram.boost = false; tram.setNotch(-5);
    until(service, () => tram.kmh < 20);
    expect([service.speeding, service.rough]).toEqual([0, 0]);
    tram.v = 30; tram.setNotch(0);
    for (let i = 0; i < 60; i++) service.step(1 / 60);
    expect(service.speeding).toBeGreaterThan(0.5);
  });
  it.each([1, 3])('counts speed again once the driver keeps it with notch %i', (notch) => {
    const service = shift(), { tram } = service;
    tram.setNotch(0); tram.boost = true;
    until(service, () => tram.kmh > 65);
    expect(service.speeding).toBe(0);
    tram.boost = false; tram.setNotch(notch);
    for (let i = 0; i < 240; i++) service.step(1 / 60);
    expect(tram.kmh).toBeGreaterThan(service.limit + 4);
    expect(service.speeding).toBeGreaterThan(3.5); expect(service.score).toBeLessThan(0);
  });
});
