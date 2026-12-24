import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { MX3000 } from '../src/sim/drives';
import { Fleet, type Timetable } from '../src/sim/fleet';
import { metroBlocks } from '../src/sim/metroblocks';
import { isMetroLine, metroIds, metroLines, metroNotes, metroTimetable, withMetro } from '../src/sim/metrolines';
import { METRO_PLAN, metroEnds } from '../src/sim/metroplan';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { TRAM } from '../src/sim/tram';
import { metroLineOf, metroOf, modeOf, pickStop, restore, ride, startsOf, tramLines, turn, type Start } from '../src/pick';
import { voiceFile } from '../src/voicefile';

const REAL = 'public/map/network.json', hasMap = existsSync(REAL);

// The metro's lines, laid onto its track when the map loads (src/sim/metrolines.ts; docs/metro-plan.md, step 5).
describe.skipIf(!hasMap)('the metro\'s lines', () => {
  const raw = (): NetworkData => JSON.parse(readFileSync(REAL, 'utf8'));
  const net = withMetro(raw()), network = new Network(net), names = (stops: number[]) => stops.map((i) => net.stops[i].name);
  const line = (id: string) => net.lines.find((l) => l.id === id && isMetroLine(net, l))!;

  it('are laid both ways through their stations in order, on the metro\'s own track, and kept out of network.json', () => {
    expect(metroNotes).toEqual([]);
    expect(metroLines(net).map((l) => l.id)).toEqual(METRO_PLAN.map((l) => l.id)); // 1 to 5 in turn
    for (const plan of METRO_PLAN) {
      const { dirs } = line(plan.id);
      expect(names(dirs[0].stops), plan.id).toEqual(plan.stations);
      expect(names(dirs[1].stops), plan.id).toEqual([...plan.stations].reverse());
      for (const d of dirs) {
        expect([d.from, d.to]).toEqual([net.stops[d.stops[0]].name, net.stops[d.stops.at(-1)!].name]);
        d.path.forEach((l, i) => { expect(net.edges[l.edge].third, `${plan.id} ${d.to} ${l.edge}`).toBe(true); if (i) expect(network.exits(d.path[i - 1])).toContainEqual(l); });
        for (const i of d.stops) expect(net.edges[net.stops[i].edge].third).toBe(true);
      }
    }
    // Line 2 Østerås – Ellingsrudåsen, both ways the same length to the kilometre.
    expect([...new Set(line('2').dirs.map((d) => Math.round(d.length / 1000)))]).toEqual([23]);
    // 37.4 km of track: the 38 it once was counted the price of two pieces of track mapped the wrong way, since turned round (tools/metro.mjs, metroDirections).
    expect(Math.round(line('5').dirs[0].length / 1000)).toBe(37);
    // Once only, and the trams' lines as they were.
    withMetro(net);
    expect(net.lines.filter((l) => metroIds.has(l.id)).length).toBe(METRO_PLAN.length);
    expect(tramLines(net).map((l) => l.id)).toEqual(raw().lines.map((l) => l.id));
  });

  it('can be driven end to end both ways, calling at every station, without passing a signal at stop', () => {
    for (const { id } of METRO_PLAN) for (const dir of [0, 1] as const) {
      const service = new Service(network, { kind: 'line', line: id, dir }, 'clear', () => 0.5, MX3000), served: string[] = [];
      service.onStop = (event, _, stop) => { if (event === 'arrived') served.push(stop.site.name); };
      service.toggleDoors();
      for (let t = 0; t < 2 * 3600 && !service.finished; t += 0.1) { autopilot(service); service.step(0.1); }
      expect(service.finished, `${id} ${dir}`).toBe(true);
      expect(served, `${id} ${dir}`).toEqual(names(line(id).dirs[dir].stops));
      expect(service.redsPassed).toBe(0);
    }
  }, 120_000);

  it('run to a timetable: every quarter of an hour through the day, every half hour early and late, at Ruter\'s pace where the track allows', () => {
    const days = metroTimetable(network);
    for (const plan of METRO_PLAN) for (const dir of [0, 1] as const) {
      const [weekday, saturday, sunday] = days.map((d) => d[plan.id][dir]), { t } = weekday.runs[0], starts = weekday.trips.map(([m]) => m);
      expect(t).toHaveLength(line(plan.id).dirs[dir].stops.length);
      t.forEach((m, i) => { if (i) expect(m).toBeGreaterThanOrEqual(t[i - 1]); });
      // Ruter's time end to end, or the game's own where that is slower: never faster than the autopilot can drive it.
      const own = new Service(network, { kind: 'line', line: plan.id, dir }, 'clear', () => 0.5, MX3000).timetable.at(-1)! / 60;
      expect(t.at(-1)!).toBeGreaterThanOrEqual(plan.minutes);
      expect(t.at(-1)!).toBeGreaterThanOrEqual(Math.floor(own / 1.04) - 1);
      expect(t.at(-1)!).toBeLessThan(Math.max(plan.minutes, own) + 3);
      const gaps = (from: number, to: number) => [...new Set(starts.filter((m) => m >= from * 60 && m < to * 60).map((m, i, a) => (i ? m - a[i - 1] : undefined)).filter((g) => g !== undefined))];
      expect(gaps(8, 20)).toEqual([15]);
      expect(gaps(5.5, 6.5)).toEqual([30]);
      expect(Math.min(...starts)).toBeLessThan(6 * 60); expect(Math.max(...starts)).toBeGreaterThan(24 * 60);
      expect(Math.min(...saturday.trips.map(([m]) => m))).toBeGreaterThanOrEqual(6 * 60);
      expect(Math.min(...sunday.trips.map(([m]) => m))).toBeGreaterThanOrEqual(7 * 60);
    }
  }, 60_000);

  it('take their running time from the same drive the player\'s MX3000 is timed by, so that a change to the track moves both', () => {
    const days = metroTimetable(network);
    for (const plan of METRO_PLAN) for (const dir of [0, 1] as const) {
      const { t } = days[0][plan.id][dir].runs[0], own = new Service(network, { kind: 'line', line: plan.id, dir }, 'clear', () => 0.5, MX3000).timetable;
      expect(t.at(-1), `${plan.id} ${dir}`).toBe(Math.round(Math.max(plan.minutes * 60, own.at(-1)!) / 60));
      t.forEach((m, i) => expect(m, `${plan.id} ${dir} ${i}`).toBeGreaterThanOrEqual(Math.round(own[i] / 60))); // never due before the player could be there
    }
  });

  it('have other MX3000s on them that keep to the signals, are held at red and go on again, and give the player a departure', () => {
    const table: Timetable = { days: metroTimetable(network) }, blocks = metroBlocks(network);
    const places = (s: Service) => [0, 0.5, 1].map((part) => { const { edge, dir, s: at } = s.path.locate(s.tram.s - part * s.tram.type.length); return { link: { edge, dir }, s: at }; });
    // The player drives line 5 east from Stortinget on the autopilot, and the trains on both tracks of the shared tunnel come and go.
    for (const hour of [8, 16]) {
      const fleet = new Fleet(network, table, () => 0.5);
      fleet.drive = (trip) => (metroIds.has(trip.line) ? MX3000 : TRAM);
      const me = new Service(network, { kind: 'line', line: '5', dir: 1, from: 11 }, 'clear', () => 0.5, MX3000);
      expect(me.route[0].site.name).toBe('Stortinget');
      me.toggleDoors();
      const leaves = fleet.begin({ day: 0, seconds: hour * 3600 }, { line: '5', dir: 1, from: 11 }, me.timetable)!;
      expect(Math.abs(leaves - hour * 3600)).toBeLessThan(8 * 60);
      const moved = new Map<string, number>(), red = new Map<string, number>();
      let held = 0, longest = 0, wentOn = 0;
      // A quarter of an hour at least, and up to half an hour until somebody has been held and gone on again: on the 68-minute
      // timetable for line 5 nobody need wait in the first quarter.
      for (let t = 0; t < 900 || (t < 1800 && !wentOn); t += 0.1) {
        blocks.occupy([me, ...fleet.runners.map((r) => r.service)].flatMap(places));
        fleet.step(0.1, me, me.path.pose(me.tram.s));
        if (fleet.clock >= leaves - 2 || !me.tram.doorsOpen) { autopilot(me, fleet.ahead(me)); me.step(0.1); }
        for (const r of fleet.runners) {
          if (!metroIds.has(r.trip.line)) continue;
          expect(r.service.tram.type).toBe(MX3000);
          const from = moved.get(`${r.trip.key}<`) ?? r.service.tram.s;
          moved.set(`${r.trip.key}<`, from); moved.set(r.trip.key, r.service.tram.s - from);
          const g = r.service.nextSignal, stands = !!g && g.aspect === 'stop' && g.s - r.service.tram.s < 6 && r.service.tram.v === 0;
          if (!stands && (red.get(r.trip.key) ?? 0) > 0) wentOn++;
          red.set(r.trip.key, stands ? (red.get(r.trip.key) ?? 0) + 0.1 : 0);
          if (stands && red.get(r.trip.key)! < 0.15) held++;
          longest = Math.max(longest, red.get(r.trip.key)!);
          expect(r.service.redsPassed, r.trip.key).toBe(0);
        }
      }
      const far = [...moved].filter(([k, d]) => !k.endsWith('<') && d > 500);
      expect(far.length, `${hour}`).toBeGreaterThan(1);
      expect(held, `${hour}`).toBeGreaterThan(0); // somebody had to wait at a signal
      expect(wentOn, `${hour}`).toBeGreaterThan(0); // and went on again
      expect(longest, `${hour}`).toBeLessThan(240); // and nobody for ever: no two blocks that hold each other
      expect(me.redsPassed).toBe(0);
    }
    expect(blocks.signals.length).toBeGreaterThan(100);
  }, 180_000);

  it('are chosen in the start menu like the trams\' lines, from any station they call at, either way', () => {
    const fresh = restore(net, [], {}), c: Start = { ...fresh, metro: true, tbane: '1' }; // from Frognerseteren towards the city
    expect(modeOf(net, [], { ...fresh, metro: true }).kind).toBe('free'); // roaming, until a line is chosen
    expect(modeOf(net, [], c)).toEqual({ kind: 'line', line: '1', dir: 0 });
    // From a station on the way, and the other way from there.
    const at = pickStop(net, { ...c, tbane: '5' }, 'Stortinget');
    expect(metroLineOf(net, at)?.id).toBe('5');
    const mode = modeOf(net, [], at);
    expect(mode.kind === 'line' && net.stops[line('5').dirs[mode.dir].stops[mode.from ?? 0]].name).toBe('Stortinget');
    const back = turn(net, at, (1 - at.tdir) as 0 | 1), other = modeOf(net, [], back);
    expect(other.kind === 'line' && other.dir !== (mode.kind === 'line' && mode.dir) && net.stops[line('5').dirs[other.dir].stops[other.from ?? 0]].name).toBe('Stortinget');
    expect(startsOf(net, at)).toContain('Hasle');
    // A station only line 5 calls at, picked on line 1, takes line 5; and roaming stays roaming.
    expect(metroLineOf(net, pickStop(net, c, 'Sognsvann'))?.id).toBe('5');
    const roam = ride(net, at, 'free');
    expect(metroOf(net, roam) && !metroLineOf(net, roam)).toBe(true);
    expect(modeOf(net, [], roam).kind).toBe('free');
    // The tram's choice is untouched by all of it.
    expect([roam.what, roam.dir, roam.site]).toEqual([fresh.what, fresh.dir, fresh.site]);
    expect(modeOf(net, [], { ...roam, metro: false })).toEqual(modeOf(net, [], fresh));
    // From before: the line and the way are remembered.
    expect([restore(net, [], { metro: true, tbane: '5', tdir: 1 }).tbane, restore(net, [], { tbane: '5', tdir: 1 }).tdir]).toEqual(['5', 1]);
    expect(restore(net, [], { tbane: 'free' }).tbane).toBe('free');
    expect(restore(raw(), [], { tbane: '5' }).tbane).toBe('free'); // a map without them
  });

  it('have their ends announced', () => {
    expect(metroEnds().sort()).toEqual(['Bergkrystallen', 'Ellingsrudåsen', 'Frognerseteren', 'Kolsås', 'Mortensrud', 'Sognsvann', 'Vestli', 'Østerås']);
    for (const l of metroLines(net)) for (const d of l.dirs) expect(existsSync(`public/voice/${voiceFile(d.to)}`), d.to).toBe(true);
  });

});
