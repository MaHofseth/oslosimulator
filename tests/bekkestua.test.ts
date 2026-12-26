import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import type { ChunkData, NetworkData, StopSite } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { otherStarts } from '../src/sim/berths';
import { MX3000, MX6, SL79, SL95 } from '../src/sim/drives';
import { clash, Fleet, shapeOf, type Timetable } from '../src/sim/fleet';
import { metroBlocks } from '../src/sim/metroblocks';
import { metroIds, metroTimetable, withMetro } from '../src/sim/metrolines';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { TRAM, type Drive } from '../src/sim/tram';
import { Footing } from '../src/car/walker';
import { STAIR_DECKS, stairFloor } from '../src/world/decks';
import { digging, land } from '../src/world/land';
import { fences } from '../src/world/lineside';
import { Bank } from '../src/world/metro/bank';
import { Cutting } from '../src/world/metro/cutting';
import { placeMetroSignals } from '../src/world/metro/signals';
import { layout } from '../src/world/stops/layout';
import { Terrain } from '../src/world/terrain';
import { Tracks, platformPoints } from '../src/world/tracks';
import { trees } from '../src/world/trees';
import { verge } from '../src/world/verge';
import { SL18 as P18, type DoorPlan } from '../src/vehicle/plan';
import { SL79 as P79 } from '../src/vehicle/sl79/plan';
import { SL95 as P95 } from '../src/vehicle/sl95/plan';

// Line 13 on from Øraker by its own stops at Jar to the buffers at Bekkestua, as it ran until 2024 (tools/bekkestua.mjs), on track the metro has too.
const REAL = 'public/map/network.json', hasMap = existsSync(REAL);
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const DOORS = new Map<Drive, readonly DoorPlan[]>([[TRAM, P18.doors], [SL95, P95.doors], [SL79, P79.doors]]);
const TRAMS: [string, Drive][] = [['SL18', TRAM], ['SL95', SL95], ['SL79', SL79]];

describe.skipIf(!hasMap)('line 13 beyond Øraker', () => {
  const net: NetworkData = hasMap ? withMetro(read(REAL)) : undefined!, { edges, stops, lines } = net ?? {};
  let network = hasMap ? new Network(net) : undefined!;
  beforeEach(() => { network = new Network(net); }); // with signals nobody has asked for yet
  const line = lines?.find((l) => l.id === '13')!, out = line?.dirs.find((d) => d.to === 'Bekkestua')!, home = line?.dirs.find((d) => d.from === 'Bekkestua')!;
  const OUT = line?.dirs.indexOf(out) as 0 | 1, HOME = line?.dirs.indexOf(home) as 0 | 1;
  const own = (s: { edge: number }) => !!edges[s.edge].metro && !edges[s.edge].third, names = (d: typeof out) => d.stops.map((i) => stops[i].name);
  const jar = stops?.filter((s) => s.name === 'Jar' && own(s)), bekkestua = stops?.filter((s) => s.name === 'Bekkestua' && own(s));
  const metroStop = (name: string, dir: 'out' | 'in') => { const l3 = lines.find((l) => l.id === '3')!, d = l3.dirs.find((q) => (q.to === 'Kolsås') === (dir === 'out'))!; return { site: stops[d.stops.find((i) => stops[i].name === name)!], dir: l3.dirs.indexOf(d) as 0 | 1, at: d.stops.findIndex((i) => stops[i].name === name) }; };
  const free = (site: StopSite, type: Drive) => new Service(network, { kind: 'free', depot: 'holtet', site: site.id }, 'clear', () => 0.5, type);
  const lineUp = (dir: 0 | 1, from: string, type: Drive = TRAM) => new Service(network, { kind: 'line', line: '13', dir, from: names(line.dirs[dir]).indexOf(from) }, 'clear', () => 0.5, type);
  const train = (dir: 'out' | 'in', from: string, type: Drive = MX3000) => { const m = metroStop(from, dir); const s = new Service(network, { kind: 'line', line: '3', dir: m.dir, from: m.at }, 'clear', () => 0.5, type); s.timetable = []; return s; };
  /** Tells the signals where everybody is, as linesignals.ts and fleet.ts do. */
  const tell = (all: Service[]) => {
    const blocks = metroBlocks(network);
    blocks.occupy(all.flatMap((s) => [0, 0.5, 1].map((part) => { const { edge, dir, s: at } = s.path.locate(s.tram.s - part * s.tram.type.length); return { link: { edge, dir }, s: at }; })));
    blocks.watch(all);
  };
  /** Drives all of them on by the autopilot, a twentieth of a second at a time, and says if two ever touch or one runs past a signal at stop. */
  const run = (all: Service[], seconds: number, each: (t: number) => boolean | void = () => {}) => {
    const wrong: string[] = [];
    for (let t = 0; t < seconds; t += 1 / 20) {
      tell(all);
      for (const s of all) { if (!s.finished) autopilot(s); s.step(1 / 20); }
      if (Math.round(t * 20) % 5 === 0) for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) if (clash(shapeOf(all[i]), shapeOf(all[j]))) wrong.push(`${i} and ${j} touch at ${t.toFixed(0)} s`);
      if (wrong.length || each(t)) break;
    }
    all.forEach((s, i) => { if (s.redsPassed) wrong.push(`${i} passed ${s.redsPassed} at stop`); });
    return wrong;
  };
  const served = (s: Service) => { const list: StopSite[] = []; s.onStop = (e, _, stop) => { if (e === 'arrived') list.push(stop.site); }; return list; };

  it('calls at its own low platforms at Jar both ways, not at the metro\'s, and ends on the tracks between the metro\'s at Bekkestua', () => {
    expect(names(out).slice(-3)).toEqual(['Øraker', 'Jar', 'Bekkestua']);
    expect(names(home).slice(0, 3)).toEqual(['Bekkestua', 'Jar', 'Øraker']);
    for (const d of [out, home]) for (const i of d.stops) { expect(edges[stops[i].edge].third, stops[i].name).toBeFalsy(); }
    expect(jar).toHaveLength(2); expect(bekkestua).toHaveLength(4); // two tracks at the buffers, in and out
    for (const s of [...jar, ...bekkestua]) expect(Math.abs(s.to - s.from)).toBeGreaterThan(32);
    // The metro calls at Jar and Bekkestua at its own, on its own track.
    for (const l of lines) if (metroIds.has(l.id)) for (const d of l.dirs) { expect(d.path.every((p) => edges[p.edge].third), l.id).toBe(true); for (const i of d.stops) expect(own(stops[i])).toBe(false); }
  });

  it('is led into its own stop at Jar by the signals, and a metro train straight past, on a line and roaming', () => {
    for (const type of [TRAM, SL95, SL79]) for (const start of [stops.find((s) => s.id === out.stops[names(out).indexOf('Øraker')])!]) {
      const s = free(start, type), list = served(s);
      expect(run([s], 420, () => list.length > 2)).toEqual([]);
      expect(list.slice(0, 3).map((q) => q.name)).toEqual(['Øraker', 'Jar', 'Bekkestua']);
      expect(own(list[1]) && own(list[2])).toBe(true);
    }
    for (const type of [MX3000, MX6]) for (const [from, dir] of [['Bjørnsletta', 'out'], ['Ringstabekk', 'in']] as const) {
      const s = free(metroStop(from, dir).site, type), list = served(s);
      expect(run([s], 420, () => list.some((q) => q.name === 'Jar'))).toEqual([]);
      expect(own(list.find((q) => q.name === 'Jar')!)).toBe(false);
      let onto = false;
      run([s], 60, () => { onto ||= own(s.path.locate(s.tram.s)); });
      expect(onto).toBe(false);
    }
  });

  it('leaves the driver no points to set where the trams\' tracks and the metro\'s part, and has those at Øraker lie for Jar', () => {
    // The crossovers between the metro's two tracks are offered as on the rest of the metro, and lie straight on until moved.
    const s = free(stops[out.stops[names(out).indexOf('Øraker')]], TRAM), list = served(s), ways: string[] = [];
    run([s], 420, () => {
      const p = s.points;
      if (p) { ways.push(p.options.map((o) => o.towards).sort().join()); if (p.options.some((o) => own(o)) && ways.at(-1) !== 'Jar,Øraker') throw new Error(`asked for ${ways.at(-1)}`); }
      return list.length > 2;
    });
    expect(ways[0]).toBe('Jar,Øraker');
    expect(list.map((q) => q.name)).toEqual(['Øraker', 'Jar', 'Bekkestua']); // with none of them touched
  });

  it.each(TRAMS)('is driven from Øraker to Bekkestua and back with the %s, calling at every stop', (_, type) => {
    const there = lineUp(OUT, 'Øraker', type), a = served(there);
    expect(run([there], 600, () => there.finished)).toEqual([]);
    expect(a.map((s) => s.name)).toEqual(['Øraker', 'Jar', 'Bekkestua']);
    expect(there.finished).toBe(true);
    const back = lineUp(HOME, 'Bekkestua', type), b = served(back);
    expect(run([back], 600, () => b.length > 2)).toEqual([]);
    expect(b.slice(0, 3).map((s) => s.name)).toEqual(['Bekkestua', 'Jar', 'Øraker']);
    for (const s of [...a, ...b]) if (s.name === 'Jar') expect(own(s)).toBe(true);
  });

  // ---------- the buffers ----------

  it('has buffers where the tracks end at Bekkestua, and nowhere else does a line end closer than 10 m to the end of its track', () => {
    // map.test.ts lets a line end by the buffers on these terms; the tracks that may are named here, so that no gap in the map passes for one.
    const blunt = [out, ...otherStarts(network, home).map((w) => ({ stops: [stops.findIndex((s) => s.edge === w.path[0].edge && s.dir === -w.path[0].dir)] }))].map((d) => stops[d.stops.at(-1)!]);
    expect(blunt.map((s) => s.name)).toEqual(['Bekkestua', 'Bekkestua']);
    expect(new Set(blunt.map((s) => s.edge)).size).toBe(2);
    for (const s of blunt) {
      expect(network.exits(s)).toEqual([]);
      const e = edges[s.edge], end = net.nodes[s.dir === 1 ? e.b : e.a];
      expect(end.buffers).toBeTruthy();
      expect(edges.filter((q) => [q.a, q.b].includes(s.dir === 1 ? e.b : e.a))).toHaveLength(1); // no other track there
      const left = s.dir === 1 ? e.length - s.s : s.s;
      expect(left).toBeGreaterThanOrEqual(2); expect(left).toBeLessThan(3);
    }
    for (const l of lines) for (const d of l.dirs) {
      const last = stops[d.stops.at(-1)!], past = d.path.slice(d.path.map((p) => p.edge).lastIndexOf(last.edge) + 1).reduce((a, p) => a + edges[p.edge].length, 0) + (last.dir === 1 ? edges[last.edge].length - last.s : last.s);
      if (!metroIds.has(l.id) && past < 10) expect(blunt).toContain(last);
    }
  });

  /** A tram stopped by the autopilot at the end of the line, on track 4 or, with that one taken, on track 3. */
  const berthed = (type: Drive, spare: boolean) => {
    const first = stops[home.stops[0]], other = spare ? free(first, type) : undefined, s = lineUp(OUT, 'Jar', type);
    const wrong: string[] = [];
    for (let t = 0; t < 600 && !s.finished; t += 1 / 20) { tell(other ? [s, other] : [s]); autopilot(s); s.step(1 / 20); }
    if (!s.finished) wrong.push('never came');
    return { s, wrong, site: s.route.at(-1)!.site, edge: s.path.locate(s.tram.s).edge };
  };
  it.each(TRAMS.flatMap(([n, t]) => [[n, 4, t], [n, 3, t]] as [string, number, Drive][]))('gives the %s room on track %i: clear of the buffers, with every door at the platform, inside the signal and clear of the points', (_, track, type) => {
    const { s, wrong, site, edge } = berthed(type, track === 3), { tram, path } = s;
    expect(wrong).toEqual([]);
    expect(edge === stops[home.stops[0]].edge).toBe(track === 4);
    expect(site.edge).toBe(edge);
    const nose = path.end - tram.s, tail = nose + type.length, { length } = edges[edge];
    expect(nose).toBeGreaterThan(0.5); expect(nose).toBeLessThan(4);
    const reach = site.dir === 1 ? length - site.from : site.to;
    for (const d of DOORS.get(type)!) { expect(nose + d.d - d.leaf).toBeGreaterThan(site.dir === 1 ? length - site.to : site.from); expect(nose + d.d + d.leaf).toBeLessThan(reach); }
    const signal = metroBlocks(network).signalsOn({ edge, dir: -site.dir as 1 | -1 })[0], out4 = site.dir === 1 ? length - signal.s : signal.s;
    expect(tail).toBeLessThan(out4 - 2);
    expect(length - tail).toBeGreaterThan(30); // to the points, where the two tracks come too close to each other
  });

  it.each(TRAMS)('stops the %s at the buffers if its driver rolls on past the marker, from where it can change ends and drive out', (_, type) => {
    const s = free(stops[out.stops.at(-1)!], type), { tram, path } = s;
    // Backed off a little, then driven at the buffers with nobody braking.
    s.relocate({ edge: stops[out.stops.at(-1)!].edge, dir: stops[out.stops.at(-1)!].dir }, path.end - 25);
    for (let t = 0; t < 40; t += 1 / 60) { tram.setNotch(5); s.step(1 / 60); }
    expect(tram.v).toBe(0);
    expect(tram.s).toBeLessThanOrEqual(path.end);
    for (const back of [0, type.length]) { const p = path.pose(tram.s - back); for (const v of Object.values(p)) expect(Number.isFinite(v)).toBe(true); }
    expect(s.changeEnds()).toBe(true); s.ownTrack();
    const list = served(s);
    expect(run([s], 420, () => list.some((q) => q.name === 'Jar'))).toEqual([]);
    expect(own(list.find((q) => q.name === 'Jar')!)).toBe(true);
  });

  it('still lets a tram turn at Øraker, where the driver sets the points for it', () => {
    const s = free(stops[out.stops[names(out).indexOf('Øraker')]], TRAM), list = served(s);
    let turned = false, onto = false;
    expect(run([s], 420, () => {
      const p = s.points, k = p ? p.options.findIndex((o) => o.towards === 'Øraker') : -1;
      if (p && !p.locked && !turned && k >= 0 && k !== p.chosen) s.setPoints(k);
      onto ||= !!edges[s.path.locate(s.tram.s).edge].metro;
      // With the points to the other track behind it, it stops and changes ends.
      const at = s.path.locate(s.tram.s - s.tram.type.length - 3);
      if (!turned && list.length && at.edge !== list[0].edge && network.exits({ edge: at.edge, dir: -at.dir as 1 | -1 }).length > 1) { s.tram.setNotch(-5); while (s.tram.v > 0) s.step(1 / 20); turned = s.changeEnds(); s.ownTrack(); }
      return list.length > 1;
    })).toEqual([]);
    expect(turned).toBe(true); expect(onto).toBe(false);
    expect(list.map((q) => q.name)).toEqual(['Øraker', 'Øraker']);
    expect(list[1]).toBe(stops[home.stops[names(home).indexOf('Øraker')]]); // where line 13 stands on its way back to town
  });

  // ---------- trams and metro on the same track ----------

  /** When each of them calls where, seconds from now. */
  const calls = (all: Service[], seconds: number, done: (at: { who: number; site: StopSite; t: number }[]) => boolean) => {
    const at: { who: number; site: StopSite; t: number }[] = []; let now = 0;
    all.forEach((s, who) => { s.onStop = (e, _, stop) => { if (e === 'arrived') at.push({ who, site: stop.site, t: now }); }; });
    const wrong = run(all, seconds, (t) => { now = t; return done(at); });
    return { at, wrong };
  };

  it('lets metro trains run past a tram standing in its own stop at Jar, and does not hold them up for it', () => {
    for (const [dir, way, site] of [['out', OUT, 'Ringstabekk'], ['in', HOME, 'Jar']] as const) {
      const from = dir === 'out' ? 'Bjørnsletta' : 'Ringstabekk', to = dir === 'out' ? 'Ringstabekk' : 'Bjørnsletta';
      const alone = calls([train(dir, from)], 400, (a) => a.some((c) => c.site.name === to)); expect(alone.wrong).toEqual([]);
      network = new Network(net);
      const tram = lineUp(way, 'Jar'); // with its doors open all the while
      const all = [train(dir, from), tram], at: { t: number; name: string }[] = []; let now = 0;
      all[0].onStop = (e, _, s) => { if (e === 'arrived') at.push({ t: now, name: s.site.name }); };
      for (let t = 0; t < 400 && !at.some((c) => c.name === to); t += 1 / 20) { now = t; tell(all); autopilot(all[0]); all[0].step(1 / 20); expect(clash(shapeOf(all[0]), shapeOf(tram))).toBe(false); }
      expect(at.map((c) => c.name), site).toContain('Jar');
      expect(at.at(-1)!.t - alone.at.find((c) => c.site.name === to)!.t).toBeLessThan(2);
      expect(all[0].redsPassed).toBe(0);
      network = new Network(net);
    }
  });

  it('holds a tram in its stop at Jar until the main track is free of a metro train that comes past, and lets it out then', () => {
    for (const [dir, way, from, on] of [['out', OUT, 'Bjørnsletta', 'Bekkestua'], ['in', HOME, 'Ringstabekk', 'Øraker']] as const) {
      const metroTrain = train(dir, from), tram = lineUp(way, 'Jar'), { at, wrong } = calls([metroTrain, tram], 600, (a) => a.some((c) => c.who === 1 && c.site.name === on));
      expect(wrong, dir).toEqual([]);
      expect(at.some((c) => c.who === 1 && c.site.name === on), dir).toBe(true);
      network = new Network(net);
    }
  });

  it('gives the signal out of the metro\'s Jar to the train at it, not to a tram behind that, whoever came first', () => {
    for (const type of [MX3000, MX6]) for (const late of [false, true]) {
      network = new Network(net);
      const metroTrain = train('out', 'Jar', type), tram = lineUp(OUT, 'Øraker'), way = tram.path.laidOut, next = tram.route.findIndex((r) => r.site.name === 'Jar'), all = late ? [tram] : [metroTrain, tram];
      tram.next = next; tram.relocate(way[0], tram.route[next].s - 220, way);
      if (!metroTrain.tram.doorsOpen) metroTrain.toggleDoors();
      const from = metroTrain.tram.s, tail = metroTrain.path.pose(from - type.length);
      /** The tram keeps its distance to the train, as fleet.ts has it do. */
      const room = (): number => { const q = tram.path.pose(tram.tram.s), f = (tail.x - q.x) * q.dx + (tail.z - q.z) * q.dz; return all.includes(metroTrain) && metroTrain.tram.s < from + 45 && f > -5 ? Math.max(0, f - 6) : Infinity; };
      const go = (seconds: number, open: boolean) => { for (let t = 0; t < seconds; t += 1 / 20) { tell(all); autopilot(tram, { room: room(), wait: false }); tram.step(1 / 20); if (all.includes(metroTrain)) { if (!open) autopilot(metroTrain); metroTrain.step(1 / 20); } } };
      go(3, true); if (late) all.unshift(metroTrain); // put down in front of the tram that has the signal already
      go(40, true); if (metroTrain.tram.doorsOpen) metroTrain.toggleDoors();
      go(60, false);
      expect(metroTrain.tram.s - from, `${type.length} m, ${late}`).toBeGreaterThan(200); expect(metroTrain.redsPassed).toBe(0);
      go(120, false); expect(tram.redsPassed).toBe(0); expect(tram.tram.s).toBeGreaterThan(tram.route[next].s - 30); // and then the tram
    }
  });

  it('gives the first tram one of the two tracks at Bekkestua, the next the other, and holds a third at Jar until one of them has left', () => {
    const one = lineUp(OUT, 'Jar'), all = [one], where: number[] = []; let away = 0, third = 0;
    const wrong = run(all, 2000, (t) => {
      const last = all.at(-1)!;
      if (all.length < 3 && last.finished) { where.push(last.path.locate(last.tram.s).edge); all.push(lineUp(OUT, 'Jar')); }
      // Three minutes later the first goes back, as fleet.ts has it do.
      if (all.length === 3 && !away && !third && all[1].finished) {
        third ||= t;
        for (let k = 0; k < 20 * 120; k++) { tell(all); autopilot(all[2]); all[2].step(1 / 20); }
        expect(jar.some((s) => s.edge === all[2].path.locate(all[2].tram.s).edge)).toBe(true); // it waits in the trams' stop, clear of the metro's track
        const d = all[0].route.at(-1)!.site, berth = d.edge === stops[home.stops[0]].edge ? undefined : stops.findIndex((s) => s.edge === d.edge && s.dir === -d.dir);
        all[0] = new Service(network, { kind: 'line', line: '13', dir: HOME, from: 0, ...(berth !== undefined && { berth }) }, 'clear', () => 0.5); away = t;
      }
      return all.length === 3 && all[2].finished;
    });
    expect(wrong).toEqual([]);
    expect(new Set(where).size).toBe(2);
    expect(away).toBeGreaterThan(0);
    expect(all[2].finished).toBe(true);
    expect(all[2].path.locate(all[2].tram.s).edge).toBe(where[0]); // the one that came free
  });

  it('keeps trams and metro trains apart through an hour of the timetable, with a vehicle on every trip', async () => {
    const trams = read('public/map/timetable.json') as Timetable, metro = metroTimetable(network), table: Timetable = { days: trams.days.map((d, i) => ({ ...d, ...metro[i] })) }, fleet = new Fleet(network, table, () => 0.5, 1700), me = new Service(network, { kind: 'free', depot: 'holtet' }, 'clear', () => 0.5), eye = { x: -6900, z: -350 };
    fleet.drive = (trip) => (metroIds.has(trip.line) ? MX3000 : TRAMS[trip.key.length % 3][1]);
    fleet.begin({ day: 0, seconds: 7.5 * 3600 });
    const wrong = new Set<string>(), jarBy: Record<string, Set<boolean>> = {}, tracks = new Set<number>(), slow: string[] = []; let ours = 0, trains = 0; const stuck: Record<string, number> = {};
    const known = new Set<Service>();
    for (let i = 0; i < 36000; i++) {
      tell([me, ...fleet.runners.map((r) => r.service)]);
      fleet.step(0.1, me, eye);
      for (const r of fleet.runners) {
        const { service: s, trip } = r, line13 = trip.line === '13';
        if (!known.has(s)) { known.add(s); if (line13) ours++; else trains++; s.onStop = (e, _, stop) => { if (e !== 'arrived') return; if (stop.site.name === 'Jar') (jarBy[trip.line] ??= new Set()).add(own(stop.site)); if (stop.site.name === 'Bekkestua' && line13) tracks.add(stop.site.edge); }; }
        if (s.redsPassed) wrong.add(`${trip.key} passed a signal at stop`);
        stuck[trip.key] = Math.max(stuck[trip.key] ?? 0, Math.round(r.stuck));
        if (r.stuck > 240 || (s.tram.v === 0 && r.stuck > 240)) slow.push(trip.key);
      }
      if (i % 5 === 0) for (const a of fleet.runners) for (const b of fleet.runners) if (a !== b && clash(shapeOf(a.service), shapeOf(b.service))) { const p = a.service.path.pose(a.service.tram.s); wrong.add(`${a.trip.key} and ${b.trip.key} touch at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`); }
    }
    if (process.env.SAY) (await import('node:fs')).writeFileSync(process.env.SAY, JSON.stringify({ ours, trains, tracks: [...tracks], jar: Object.fromEntries(Object.entries(jarBy).map(([k, v]) => [k, [...v]])), stuck }));
    expect([...wrong]).toEqual([]);
    expect(ours).toBeGreaterThan(10); expect(trains).toBeGreaterThan(8);
    expect([...jarBy['13']]).toEqual([true]);
    for (const [id, own] of Object.entries(jarBy)) if (id !== '13') expect([...own], id).toEqual([false]);
    expect(tracks.size).toBeGreaterThan(0);
    expect(slow).toEqual([]);
  }, 120000);

  // ---------- the track ----------

  it('runs without a step in height or a bend sharper than its points, under a wire all the way', () => {
    for (const d of [out, home]) {
      const from = d === out ? names(d).indexOf('Øraker') : 0, first = stops[d.stops[from]], last = stops[d.stops[d === out ? d.stops.length - 1 : names(d).indexOf('Øraker')]];
      const a = d.path.findIndex((l) => l.edge === first.edge && l.dir === first.dir), b = d.path.findIndex((l) => l.edge === last.edge && l.dir === last.dir);
      let was: { x: number; y: number; z: number; h: number } | undefined, steepest = 0, sharpest = 0;
      d.path.slice(a, b + 1).forEach((l) => {
        const e = edges[l.edge], n = e.y.length - 1;
        expect(!e.third || e.wire, `edge ${l.edge}`).toBe(true);
        for (let k = 0; k <= n; k++) {
          const i = l.dir === 1 ? k : n - k, x = e.p[2 * i], z = e.p[2 * i + 1], y = e.y[i];
          if (was) {
            const run = Math.hypot(x - was.x, z - was.z);
            if (run < 0.05) { expect(Math.abs(y - was.y)).toBeLessThan(0.02); continue; } // the same place, where two edges meet
            const h = Math.atan2(z - was.z, x - was.x), bend = Math.abs(Math.atan2(Math.sin(h - was.h), Math.cos(h - was.h)));
            steepest = Math.max(steepest, Math.abs(y - was.y) / run); if (Number.isFinite(was.h)) sharpest = Math.max(sharpest, bend / run);
            was = { x, y, z, h };
          } else was = { x, y, z, h: NaN };
        }
      });
      expect(steepest).toBeLessThan(0.0705);
      expect(1 / sharpest, 'the tightest curve, m').toBeGreaterThan(25);
    }
  });

  it('keeps a tram in the trams\' stop at Jar, or at the buffers, clear of a metro train on the track beside it, and of the platforms', () => {
    const wide = (d: Drive) => (d === MX3000 || d === MX6 ? 1.6 : 1.33), room: string[] = [];
    const rails = edges.flatMap((e) => (e.third && !e.tunnel && e.p[0] < -6000 && e.p[0] > -8500 ? e.y.map((y, k) => ({ x: e.p[2 * k], y, z: e.p[2 * k + 1] })) : []));
    for (const site of [...jar, ...bekkestua]) for (const [name, type] of TRAMS) {
      const e = edges[site.edge], nose = (site.dir === 1 ? site.s : e.length - site.s), path = [site];
      for (let back = 0; back <= type.length; back += 1) {
        const at = nose - back; if (at < 0) continue;
        const p = network.pose(site.edge, site.dir === 1 ? at : e.length - at, site.dir);
        const d = Math.min(...rails.map((r) => { const along = (r.x - p.x) * p.dx + (r.z - p.z) * p.dz; return Math.abs(along) < 1.6 ? Math.hypot(r.x - p.x - along * p.dx, r.z - p.z - along * p.dz) : Infinity; }));
        if (d < wide(type) + wide(MX3000) + 0.35) room.push(`${name} ${back} m back on ${path[0].name} ${site.id}: ${d.toFixed(2)} m`);
      }
    }
    expect(room).toEqual([]);
  });

  it('has room for the trams\' wire, and for them, under Bekkestua bru and the footbridge, though their tracks end before them', () => {
    // The bridges cross the metro's tracks at -7716, 139 and -7772, 162; the buffers lie east of both.
    for (const n of net.nodes.filter((q) => q.buffers)) for (const [x, z] of [[-7716, 139], [-7772, 162]]) expect(Math.hypot(n.x - x, n.z - z)).toBeGreaterThan(30);
  });

  it('has a call at every stop in the timetable, on whole trips both ways, no two at one place at once', () => {
    const trams = read('public/map/timetable.json') as Timetable;
    for (const day of trams.days) {
      const dirs = day['13']; expect(dirs).toHaveLength(2);
      for (const dir of [OUT, HOME]) {
        const { runs, trips } = dirs[dir], all = names(line.dirs[dir]).length;
        for (const r of runs) { expect(r.from + r.t.length).toBeLessThanOrEqual(all); expect(r.t.every((t, i) => !i || t >= r.t[i - 1])).toBe(true); }
        // Whoever comes to Øraker goes on, and whoever leaves it comes from Bekkestua.
        const k = names(line.dirs[dir]).indexOf('Øraker');
        for (const r of runs) if (dir === OUT ? r.from + r.t.length > k : r.from <= k) { if (dir === OUT) expect(r.from + r.t.length).toBe(all); else expect(r.from).toBe(0); }
        const leaves = trips.map(([t, r]) => t + runs[r].t[dir === OUT ? runs[r].t.length - 1 : 0]).sort((a, b) => a - b);
        expect(leaves.length).toBeGreaterThan(50);
        leaves.forEach((t, i) => { if (i) expect(t - leaves[i - 1]).toBeGreaterThanOrEqual(2); });
      }
      // Never more there at once than the two tracks hold.
      const ends = dirs[OUT].trips.map(([t, r]) => t + dirs[OUT].runs[r].t.at(-1)!).sort((a, b) => a - b), goes = dirs[HOME].trips.filter(([, r]) => dirs[HOME].runs[r].from === 0).map(([t]) => t).sort((a, b) => a - b);
      for (const t of ends) expect(Math.abs(ends.filter((q) => q <= t).length - goes.filter((q) => q <= t).length)).toBeLessThanOrEqual(3);
    }
  });

  it('takes no longer from Øraker than the timetable gives it, for each tram', () => {
    for (const [name, type] of TRAMS) for (const [dir, from, last] of [[OUT, 'Øraker', 'Bekkestua'], [HOME, 'Bekkestua', 'Øraker']] as const) {
      const tram = lineUp(dir, from, type), list = served(tram); let took = 0;
      run([tram], 900, (t) => { took = t; return list.at(-1)?.name === last; });
      expect(list.at(-1)?.name, name).toBe(last); expect(took, `${name} to ${last}, s`).toBeLessThan(6 * 60 + 30); expect(took).toBeGreaterThan(3 * 60);
      network = new Network(net);
    }
  }, 60000);

  // ---------- on foot ----------

  it('lets one walk from the trams\' platforms over to the metro\'s, and up the stairs to the bridge and the bus terminal, without a step too high', () => {
    const platforms = layout(net), footing = new Footing({ height: () => undefined, walls: { touch: () => undefined } } as unknown as ConstructorParameters<typeof Footing>[0], platforms, [stairFloor]);
    const [up, over, down, landing] = STAIR_DECKS.map((d) => d.plan.line), foot = up[0], lost: string[] = [];
    /** Goes straight from place to place, and tells the height it came to. */
    const go = (who: string, y: number, ...way: (readonly number[])[]) => {
      for (let k = 1; k < way.length; k++) {
        const [a, b] = [way[k - 1], way[k]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1));
        for (let i = 0; i <= n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n, h = footing.height(x, z, y); if (h === undefined || Math.abs(h - y) > 0.36) { lost.push(`${who} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${y.toFixed(2)} to ${h?.toFixed(2)}`); return y; } y = h; }
      }
      return y;
    };
    const site = platforms.filter((p) => p.site.name === 'Bekkestua'); expect(site.length).toBeGreaterThan(2);
    for (const p of site) {
      const list = p.runs.flat(), c = list.reduce((a, b) => (Math.hypot(b.x - foot[0], b.z - foot[1]) < Math.hypot(a.x - foot[0], a.z - foot[1]) ? b : a)), r = (c.e + c.w) / 2, top = c.y + c.h;
      const y = go(`platform by ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`, top, [c.x + c.nx * r, c.z + c.nz * r], [foot[0], foot[1]], ...up.map(([x, z]) => [x, z]), ...over.slice(1).map(([x, z]) => [x, z]));
      if (y < 69) lost.push(`only up to ${y.toFixed(2)}`);
    }
    // And from the street up the other stairs.
    expect(go('street', down[0][2], ...down.map(([x, z]) => [x, z]), ...landing.map(([x, z]) => [x, z]), over.at(-1)!)).toBeGreaterThan(69);
    expect(lost).toEqual([]);
  });

  // ---------- the bank under tracks 3 and 4 ----------

  describe('the bank that tracks 3 and 4 lie on at Bekkestua, over the metro\'s', () => {
    const cutting = hasMap ? new Cutting(net) : undefined!, bank = hasMap ? new Bank(net) : undefined!, tracks = hasMap ? new Tracks(net, [], platformPoints(layout(net))) : undefined!, terrain = hasMap ? new Terrain(net, '') : undefined!;
    /** The game's own ground, as world.ts and the worker have it. */
    const ground = (x: number, z: number): number => land(x, z, terrain.drawn(x, z)!), chunk = (x: number, z: number) => `${Math.floor(x / net.chunkSize)}_${Math.floor(z / net.chunkSize)}`;
    const keys = [...new Set(bank?.runs.flatMap((r) => r.list.flatMap((q) => [chunk(q.x - 8, q.z - 8), chunk(q.x + 8, q.z + 8), chunk(q.x - 8, q.z + 8), chunk(q.x + 8, q.z - 8)])))];
    const side = (q: { x: number; z: number; dx: number; dz: number }, o: number): [number, number] => [q.x - q.dz * o, q.z + q.dx * o];
    beforeAll(async () => {
      const real = globalThis.fetch;
      globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => read(`public/${url}`) })) as unknown as typeof fetch;
      try { for (const k of keys) await terrain.load(k); } finally { globalThis.fetch = real; }
      digging((x, z) => cutting.floor(x, z) ?? bank.floor(x, z));
    });
    afterAll(() => digging(() => undefined));

    it('is the ground there, level with the rails, for all that asks for it', () => {
      const wrong: string[] = []; let looked = 0;
      for (const { edge } of bank.runs) edges[edge].y.forEach((y, k) => {
        const e = edges[edge], { x, z, dx, dz } = network.pose(edge, (k / (e.y.length - 1)) * e.length);
        for (const o of [-1.7, -0.72, 0, 0.72, 1.7]) { const [u, v] = side({ x, z, dx, dz }, o), d = ground(u, v) - y; looked++; if (d > 0.055 || d < -0.2) wrong.push(`edge ${edge} at ${u.toFixed(0)},${v.toFixed(0)}: ${d.toFixed(2)} m`); }
      });
      expect(looked).toBeGreaterThan(400); expect(wrong).toEqual([]);
      // And for whoever walks there, or drives off the rails.
      const city = new CityGround(net, layout(net), (x, z) => ground(x, z));
      for (const { edge, list } of bank.runs) for (const q of list) for (const o of [-1.2, 0, 1.2]) { const [x, z] = side(q, o), h = city.height(x, z, q.y); if (h === undefined || Math.abs(h - q.y) > 0.12) wrong.push(`edge ${edge} at ${x.toFixed(0)},${z.toFixed(0)}: ${h === undefined ? 'nothing' : (h - q.y).toFixed(2)}`); }
      expect(wrong).toEqual([]);
    });

    it('is as high over the metro\'s track as Kartverket has it, whose land stays where it was', () => {
      const rails = edges.flatMap((e) => (e.third && !e.tunnel && e.p[0] < -7400 && e.p[0] > -7900 ? e.y.map((y, k) => ({ x: e.p[2 * k], y, z: e.p[2 * k + 1] })) : [])), wrong: string[] = []; let most = 0;
      for (const { list } of bank.runs) for (const q of list) for (const r of rails) { const d = Math.hypot(r.x - q.x, r.z - q.z); if (d > 12) continue; most = Math.max(most, q.y - r.y); const g = ground(r.x, r.z) - r.y; if (g > 0.08 || g < -0.2) wrong.push(`${r.x.toFixed(0)},${r.z.toFixed(0)}: ${g.toFixed(2)} m`); }
      expect(most).toBeGreaterThan(0.6); expect(most).toBeLessThan(1); expect([...new Set(wrong)]).toEqual([]);
    });

    it('reaches down into the land on both sides, clear of the metro\'s third rail and trains, and begins and ends without a step', () => {
      const open: string[] = [], close: string[] = [], step: string[] = [], rails = edges.flatMap((e, i) => (e.third && !e.tunnel && e.p[0] < -7400 && e.p[0] > -7900 ? e.y.map((_, k) => ({ i, x: e.p[2 * k], z: e.p[2 * k + 1] })) : []));
      for (const { edge, list } of bank.runs) {
        for (const q of list) for (const s of [-1, 1] as const) {
          const f = bank.foot(q, s, ground), [x, z] = side(q, s * f.out), at = ground(...side(q, s * (f.out + 0.06)));
          if (f.y > at - 0.1) open.push(`edge ${edge} at ${x.toFixed(0)},${z.toFixed(0)}`);
          const d = Math.min(...rails.map((r) => Math.hypot(r.x - x, r.z - z))); if (d < 1.9 && f.out > 1.76) close.push(`edge ${edge} at ${x.toFixed(0)},${z.toFixed(0)}: ${d.toFixed(2)} m`);
        }
        // At an end that is not at the buffers the ordinary bed goes on, or another piece of the bank.
        const e = edges[edge];
        for (const [q, way] of [[list[0], -1], [list[list.length - 1], 1]] as const) {
          if (net.nodes.some((n) => n.buffers && Math.hypot(n.x - q.x, n.z - q.z) < 2)) continue;
          const on = ground(q.x + q.dx * way * 0.4, q.z + q.dz * way * 0.4); if (Math.abs(on - q.y) > 0.1) step.push(`edge ${edge} (${e.y.length}) at ${q.x.toFixed(0)},${q.z.toFixed(0)}: ${(on - q.y).toFixed(2)} m`);
        }
      }
      expect(open).toEqual([]); expect(close).toEqual([]); expect(step).toEqual([]);
    });

    it('closes against the foot of the low platforms: their front goes down past its top, and it goes in under them', () => {
      const own = layout(net).filter((p) => bekkestua.includes(p.site)); expect(own.length).toBeGreaterThan(1);
      const slit: string[] = [];
      for (const p of own) for (const q of p.runs.flat()) { if (q.bare) continue; const x = q.x + q.nx * (q.e + 0.05), z = q.z + q.nz * (q.e + 0.05), y = bank.floor(x, z); if (y === undefined || y < q.y - 0.3 + 0.05) slit.push(`${x.toFixed(1)},${z.toFixed(1)}: ${y === undefined ? 'no bank' : (q.y - y).toFixed(2)}`); }
      expect(slit).toEqual([]);
    });

    it('has nothing growing or standing in it, beside its platforms and what belongs to the track', () => {
      const wrong: string[] = [];
      for (const key of keys) {
        const data = read(`public/map/chunks/${key}.json`) as ChunkData, at = { height: ground, street: () => false, house: () => false };
        for (const h of [...(data.hedges ?? []), ...fences(tracks, key, data, at)]) for (let i = 0; i < h.p.length; i += 2) if (bank.within(h.p[i], h.p[i + 1], 0.9)) wrong.push(`hedge or fence at ${h.p[i].toFixed(0)},${h.p[i + 1].toFixed(0)}`);
        for (const r of verge(tracks, key, data, at)) if (r.to > 0 && bank.within(r.x + r.nx * r.to, r.z + r.nz * r.to, 0.9)) wrong.push(`grass at ${r.x.toFixed(0)},${r.z.toFixed(0)}`);
      }
      // Whatever tree the map or the laser might have there is not drawn.
      for (const { list } of bank.runs) for (const q of list) for (const o of [-2.8, -1.5, 0, 1.5, 2.8]) {
        const [x, z] = side(q, o), size = net.chunkSize, x0 = Math.floor(x / size) * size, z0 = Math.floor(z / size) * size;
        if (trees([{ at: [x, z], spruce: 0, mapped: 1 }], x0, z0, size, ground, tracks, () => false, [x, z, 5], [x, z, 7, 0, x, z, 2, 0]).length) wrong.push(`tree at ${x.toFixed(0)},${z.toFixed(0)}`);
      }
      for (const m of placeMetroSignals(network)) if (bank.within(m.x, m.z, -0.1)) wrong.push(`signal at ${m.x.toFixed(0)},${m.z.toFixed(0)}`);
      expect([...new Set(wrong)]).toEqual([]);
    });
  });
});
