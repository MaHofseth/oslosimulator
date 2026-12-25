import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData, StopSite } from '../src/map';
import { carsOn, holdsSix, metroDrive } from '../src/sim/cars';
import { Fleet, shapeOf, clash } from '../src/sim/fleet';
import { alongTrain, metroBlocks } from '../src/sim/metroblocks';
import { isMetroLine, metroIds, metroTimetable, withMetro } from '../src/sim/metrolines';
import { metroEnds } from '../src/sim/metroplan';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { TRAM } from '../src/sim/tram';
import { voiceFile } from '../src/voicefile';
import { layout } from '../src/world/stops/layout';

const REAL = 'public/map/network.json';

// Where the metro's lines end: other trains come in, turn and leave again there, and nobody is in anybody's way.
describe.skipIf(!existsSync(REAL))('the ends of the metro\'s lines', () => {
  const net: NetworkData = withMetro(JSON.parse(readFileSync(REAL, 'utf8'))), network = new Network(net), blocks = metroBlocks(network), days = metroTimetable(network);
  const metro = net.lines.filter((l) => isMetroLine(net, l)), last = (id: string, dir: 0 | 1): StopSite => net.stops[metro.find((l) => l.id === id)!.dirs[dir].stops.at(-1)!], first = (id: string, dir: 0 | 1): StopSite => net.stops[metro.find((l) => l.id === id)!.dirs[dir].stops[0]];

  /** Somebody stands at a station for 45 minutes and sees every train come and go. */
  const watch = (name: string) => {
    const site = net.stops.find((s) => s.name === name && net.edges[s.edge].third)!, eye = { ...network.pose(site.edge, site.s, 1), sees: () => true };
    const fleet = new Fleet(network, { days }, () => 0.5), me = new Service(network, { kind: 'free', depot: 'holtet' }, 'clear', () => 0.5, TRAM);
    fleet.drive = (trip) => (metroIds.has(trip.line) ? metroDrive(net, trip.line) : TRAM);
    fleet.begin({ day: 0, seconds: 10 * 3600 });
    const out = { came: new Set<string>(), left: new Set<string>(), reds: 0, clashes: [] as string[], stood: 0, late: 0 }, still = new Map<string, number>();
    for (let n = 0; n < 45 * 600; n++) {
      blocks.occupy([me, ...fleet.runners.map((r) => r.service)].flatMap((s) => alongTrain(s.tram.type.length).map((k) => { const { edge, dir, s: at } = s.path.locate(s.tram.s - k * s.tram.type.length); return { link: { edge, dir }, s: at }; })));
      fleet.step(0.1, me, eye);
      for (const r of fleet.runners) {
        const { tram } = r.service, { key, line, dir, at, from } = r.trip;
        if (!metroIds.has(line)) continue;
        out.reds += r.service.redsPassed;
        if (r.over && last(line, dir).name === name) { if (!out.came.has(key)) out.late = Math.max(out.late, fleet.clock - at.at(-1)!); out.came.add(key); }
        if (!r.over && !from && at[0] > 10 * 3600 && first(line, dir).name === name && tram.v > 5) { if (!out.left.has(key)) out.late = Math.max(out.late, fleet.clock - at[0]); out.left.add(key); }
        still.set(key, tram.v === 0 && !tram.doorsOpen && !r.over ? (still.get(key) ?? 0) + 0.1 : 0);
        out.stood = Math.max(out.stood, still.get(key)!);
      }
      if (n % 20 === 0) { const all = fleet.runners.map((r) => shapeOf(r.service)); all.forEach((a, i) => all.slice(i + 1).forEach((b) => { if (Math.hypot(a.x - b.x, a.z - b.z) < 200 && clash(a, b, 1.9)) out.clashes.push(`${n / 600} min`); })); }
    }
    return out;
  };

  it('have trains that come in, turn and go out again on time, without waiting for each other', () => {
    for (const name of metroEnds()) {
      const w = watch(name), lines = metro.filter((l) => l.dirs.some((d) => d.to === name)).length;
      expect(w.came.size, name).toBeGreaterThanOrEqual(2 * lines); expect(w.left.size, name).toBeGreaterThanOrEqual(2 * lines);
      expect(w.reds, name).toBe(0); expect(w.clashes, name).toEqual([]);
      expect(w.stood, `${name} stood`).toBeLessThan(120); expect(w.late, `${name} late`).toBeLessThan(120);
    }
  }, 180_000);

  it('at Sognsvann is platform 1 for six cars both ways, in over the crossover and out along the same track, as OSM\'s route relations have line 5', () => {
    const [to, out] = [last('5', 0), first('5', 1)], pair = layout(net).filter((p) => p.site === to || p.site === out);
    expect([to.name, out.name]).toEqual(['Sognsvann', 'Sognsvann']);
    expect(to.edge).toBe(out.edge); expect(to.dir).toBe(-out.dir); expect(net.edges[to.edge].way).toBe(0);
    for (const s of [to, out]) { expect(holdsSix(net, s)).toBe(true); expect(s.to - s.from).toBeGreaterThan(109); }
    expect(carsOn(net, '5')).toEqual({ cars: 6 });
    // One platform, built once, with a marker for each way.
    expect(pair.map((p) => !!p.twin).sort()).toEqual([false, true]);
    for (const p of pair) expect(p.items.filter((i) => i.kind === 'marker').length).toBe(1);
    expect(pair.find((p) => p.twin)!.items.length).toBe(1);
  });

  it('at Frognerseteren is a track beyond the station, where trains change ends and come back to the other platform for the next departure', () => {
    const [came, out] = [last('1', 1), first('1', 0)], [tail, ...more] = network.exits(came), e = net.edges[tail.edge];
    expect([came.name, out.name, more.length]).toEqual(['Frognerseteren', 'Frognerseteren', 0]);
    expect(came.edge).not.toBe(out.edge);
    expect(e.length).toBeGreaterThan(130); expect(e.length).toBeLessThan(145); expect(e.way).toBe(0); // OSM's way 218301427
    expect(network.exits(tail)).toEqual([]);
    const back = network.exits({ edge: tail.edge, dir: -tail.dir as 1 | -1 });
    expect(network.prefer({ edge: tail.edge, dir: -tail.dir as 1 | -1 })).toBe(back.findIndex((l) => l.edge === out.edge && l.dir === out.dir));
    // Somebody looks on for three quarters of an hour.
    const fleet = new Fleet(network, { days }, () => 0.5), me = new Service(network, { kind: 'free', depot: 'holtet' }, 'clear', () => 0.5, TRAM);
    fleet.drive = (trip) => (metroIds.has(trip.line) ? metroDrive(net, trip.line) : TRAM);
    fleet.begin({ day: 0, seconds: 12 * 3600 });
    const eye = { ...network.pose(out.edge, out.s, 1), sees: () => true }, inside = new Set<Service>(), from = fleet.clock;
    let round: { x: number; z: number } | undefined, turned = 0;
    while (fleet.clock < from + 45 * 60) {
      const on = (service: Service) => { const { tram, path } = service; return path.locate(tram.s).edge === out.edge && tram.v === 0 ? path.pose(tram.s) : undefined; };
      const before = new Set(fleet.runners.map((r) => r.service)); round = fleet.runners.filter((r) => r.leaving && inside.has(r.service)).map((r) => on(r.service)).find((p) => p);
      fleet.step(1 / 20, me, eye);
      for (const { trip, service } of fleet.runners) {
        if (service.path.locate(service.tram.s).edge === tail.edge) inside.add(service);
        // The next departure stands where the one that has been round stood a moment ago: it is the same train.
        const p = trip.line === '1' && trip.dir === 0 && !before.has(service) && on(service);
        if (p && round && Math.hypot(p.x - round.x, p.z - round.z) < 3) turned++;
      }
    }
    expect(inside.size).toBeGreaterThanOrEqual(2);
    expect(turned).toBeGreaterThanOrEqual(2);
    // None of them went on down the line empty instead.
    expect(fleet.runners.filter((r) => r.leaving && r.trip.line === '1' && r.over > 600)).toEqual([]);
  }, 120_000);

  it('and all the stations are on the menu\'s map of the real T-bane, with none left to come', () => {
    const { halls } = JSON.parse(readFileSync('public/map/backdrop.json', 'utf8')) as { halls: [number, number, string][] }, laid = new Set(net.stops.filter((s) => net.edges[s.edge].third).map((s) => s.name));
    expect(halls.length).toBeGreaterThan(100);
    expect(halls.filter(([, , name]) => !laid.has(name))).toEqual([]);
    expect(metro.map((l) => l.id)).toEqual(['1', '2', '3', '4', '5']);
  });

  it('and every station on the way have their announcements', () => {
    const missing = metro.flatMap((l) => l.dirs.flatMap((d) => d.stops.map((i) => voiceFile(net.stops[i].name)))).filter((f) => !existsSync(`public/voice/${f}`));
    expect([...new Set(missing)]).toEqual([]);
  });
});
