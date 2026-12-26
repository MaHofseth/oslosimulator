import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { beside, boxOf, covered, crowd, keyStations, pads, settled, tight, within, type Box } from '../src/menumap';
import { withMetro } from '../src/sim/metrolines';
import { bases } from '../src/car/bases';
import type { NetworkData } from '../src/map';
import { anyOf, along, board, drive, HOME, metroOf, bothOf, metroLineOf, metroLines, modeOf, nearest, onMetro, pickAny, pickStop, railOf, restore, roam, siteOf, startIndex, startsOf, step, take, tramLines, turn, type Start } from '../src/pick';
import { festive, nameOf, typeOf, vehicleOf, VEHICLES } from '../src/livery';
import { farther } from '../src/camera/outside';
import { Menu } from '../src/menu';
import { frame } from '../src/showroom';
import { MX3000, MX6, SL79, SL95 } from '../src/sim/drives';
import { TRAM } from '../src/sim/tram';
import { Network } from '../src/sim/network';
import { drawnAs, KINDS } from '../src/vehicle/kinds';
import { places } from '../src/sim/travel';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), from = bases(net);
const metro = (id: number | undefined) => onMetro(net, siteOf(net, id)!);
/** The tram stops and the metro stations by name: some names are both. */
const names = [...new Set(net.stops.filter((s) => !onMetro(net, s)).map((s) => s.name))], stations = [...new Set(net.stops.filter((s) => onMetro(net, s)).map((s) => s.name))];
const fresh = restore(net, from, {});
/** Every line each way, free roam and the van. */
const all: Start[] = [...net.lines.flatMap((l) => l.dirs.map((_, dir) => ({ ...fresh, what: l.id, dir: dir as 0 | 1 }))), { ...fresh, what: 'free' }, { ...fresh, what: 'car' }];
/** Roaming the metro, after a line or free roam in the street: those wait for the way back. */
const deep: Start[] = [{ ...fresh, what: 'free', metro: true }, { ...fresh, what: '13', dir: 1, metro: true }, { ...fresh, what: '17', metro: true, site: on('17', 0, 'Storo').site }];
/** Where a choice starts, by name. Fails if it is not a drive the game can begin. */
function begins(c: Start, data = net): string {
  const mode = modeOf(data, from, c);
  if (mode.kind === 'line') {
    const { stops } = data.lines.find((l) => l.id === mode.line)!.dirs[mode.dir], at = mode.from ?? 0;
    expect(at >= 0 && at < stops.length - 1).toBe(true);
    return data.stops[stops[at]].name;
  }
  if (mode.site !== undefined) return siteOf(data, mode.site)!.name;
  return mode.kind === 'car' ? from.find((b) => b.id === mode.from)!.name : data.depots.find((d) => d.id === mode.depot)!.name;
}
const calls = (line: string, name: string, dir?: number) => net.lines.find((l) => l.id === line)!.dirs.some((d, i) => (dir ?? i) === i && d.stops.slice(0, -1).some((s) => net.stops[s].name === name));
const network = new Network(net), trams = places(network, (s) => !onMetro(net, s)).filter((p) => !p.depot), halls = places(network, (s) => onMetro(net, s)).filter((p) => !p.depot);
/** Points along the metro's own track. */
const track = net.edges.filter((e) => e.third).flatMap((e) => e.p.flatMap((x, i): [number, number][] => (i % 2 ? [] : [[x, e.p[i + 1]]])));
function on(what: string, dir: 0 | 1, name: string) { return pickStop(net, { ...fresh, what, dir }, name); }

describe('picking a stop in the start menu', () => {
  it('starts at every stop, whatever is being driven', () => {
    for (const c of all) for (const name of names) {
      const to = pickStop(net, c, name), first = net.lines.find((l) => l.id !== '11' && calls(l.id, name))?.id ?? (calls('11', name) ? '11' : 'free');
      expect(begins(to), `${c.what} ${c.dir} ${name}`).toBe(name);
      expect(to.what).toBe(c.what === 'free' || c.what === 'car' || calls(c.what, name) ? c.what : first);
    }
  });
  it('keeps the direction unless the line ends there or calls only the other way', () => {
    expect(on('13', 0, 'Solli')).toMatchObject({ what: '13', dir: 0 });
    expect(on('13', 1, 'Solli')).toMatchObject({ what: '13', dir: 1 });
    expect(on('13', 0, 'Ljabru')).toMatchObject({ what: '13', dir: 1 });
    expect(on('13', 0, 'Jomfrubråten')).toMatchObject({ what: '13', dir: 1 });
    expect(modeOf(net, from, on('13', 0, 'Bekkestua'))).toEqual({ kind: 'line', line: '13', dir: 0 });
  });
  it('lets a tram with doors on its right only begin where the platform is on that side: from Bekkestua at Jar', () => {
    const l13 = net.lines.find((l) => l.id === '13')!, out = l13.dirs.findIndex((d) => d.from === 'Bekkestua') as 0 | 1, at = (dir: 0 | 1, name: string, right: boolean) => { const m = modeOf(net, from, on('13', dir, name), right); return m.kind === 'line' && net.stops[l13.dirs[m.dir].stops[m.from ?? 0]].name; };
    expect(at(out, 'Bekkestua', false)).toBe('Bekkestua'); expect(at(out, 'Bekkestua', true)).toBe('Jar');
    for (const l of tramLines(net)) l.dirs.forEach((d, i) => d.stops.slice(0, -1).forEach((s) => { if (net.stops[s].side === 1) expect(modeOf(net, from, on(l.id, i as 0 | 1, net.stops[s].name), true)).toEqual(modeOf(net, from, on(l.id, i as 0 | 1, net.stops[s].name))); }));
  });
  it('roams from a stop no line calls at', () => {
    const closed = { ...net, lines: net.lines.filter((l) => l.id !== '11') }; // as on the real streets
    for (const c of all.filter((c) => c.what !== '11')) {
      const to = pickStop(closed, c, 'Briskeby');
      expect(to.what).toBe(c.what === 'car' ? 'car' : 'free');
      expect(begins(to, closed)).toBe('Briskeby');
    }
  });
  it('roams from a platform that trams go on from, and keeps the one chosen', () => {
    for (const name of names) {
      const { site } = on('free', 0, name), ways = net.lines.flatMap((l) => l.dirs).filter((d) => d.stops.some((i) => net.stops[i].id === site));
      if (ways.length) expect(ways.some((d) => net.stops[d.stops.at(-1)!].id !== site), name).toBe(true);
    }
    const other = net.stops.filter((s) => s.name === 'Solli')[1].id;
    expect(pickStop(net, { ...fresh, what: 'free', site: other }, 'Solli').site).toBe(other);
  });
  it('lets the van start from its base at Jernbanetorget as always', () => {
    expect(modeOf(net, from, on('car', 0, 'Jernbanetorget'))).toEqual({ kind: 'car', from: 'jernbanetorget' });
  });
  it('starts in the street in tram mode, and on the metro in metro mode', () => {
    for (const c of all) for (const name of names) { const to = pickStop(net, c, name), mode = modeOf(net, from, to); if (mode.kind !== 'line' && mode.site !== undefined) expect(metro(mode.site), `${c.what} ${name}`).toBe(false); }
    for (const c of deep) {
      expect(metroOf(net, c)).toBe(true);
      const home = modeOf(net, from, c); // with none picked, at Majorstuen's metro platform
      expect(home.kind === 'free' && siteOf(net, home.site)!.name === HOME && metro(home.site)).toBe(true);
      for (const name of stations) {
        const to = pickStop(net, c, name), mode = modeOf(net, from, to);
        expect(begins(to), `${c.what} ${name}`).toBe(name);
        expect(mode.kind === 'free' && metro(mode.site)).toBe(true);
        expect({ ...to, station: undefined }).toEqual({ ...c, station: undefined }); // the tram's choice waits
        expect(modeOf(net, from, { ...to, metro: false })).toEqual(modeOf(net, from, c.metro ? { ...c, metro: false } : c));
      }
    }
  });
});

describe('changing the rest of the choice', () => {
  it('keeps the stop on another line or the other way, if it can be started from', () => {
    for (const c of all) for (const name of names) {
      const at = pickStop(net, c, name);
      for (const { what, dir } of all) {
        const to = drive(net, at, what), line = net.lines.find((l) => l.id === what);
        expect(begins(to), `${name} on ${what}`).toBe(!line || calls(what, name) ? name : net.stops[line.dirs[0].stops[0]].name);
        if (!line) continue;
        const turned = turn(net, to, dir);
        expect(turned.dir).toBe(dir);
        expect(begins(turned)).toBe(calls(what, name, dir) ? name : net.stops[line.dirs[dir].stops[0]].name);
      }
    }
  });
  it('goes the same way on a line that shares the track', () => {
    const solli = on('13', 0, 'Solli'), to = drive(net, solli, '12');
    expect(to.site).toBe(solli.site);
    expect(net.lines.find((l) => l.id === '12')!.dirs[to.dir].to).toBe('Kjelsås');
  });
  it('comes back to the stop after a line that does not call there', () => {
    expect(begins(drive(net, drive(net, on('13', 0, 'Solli'), '17'), '13'))).toBe('Solli');
  });
});

describe('trams and metro together', () => {
  const net = withMetro(JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData); // with the metro's lines, as in the game
  const both: Start = { ...fresh, both: true };
  it('starts at every stop and every station, on the network it belongs to', () => {
    expect(metroLines(net).length).toBe(5);
    for (const c of [both, { ...both, metro: true }, { ...both, what: '13' }, { ...both, metro: true, tbane: '3' }]) for (const [list, deep] of [[names, false], [stations, true]] as const) for (const name of list) {
      const to = pickAny(net, c, name, deep), mode = modeOf(net, from, to), roaming = modeOf(net, from, c).kind === 'free';
      expect(begins(to), name).toBe(name);
      expect(metroOf(net, to), name).toBe(deep); expect(to.both).toBe(true);
      if (roaming) expect(mode.kind, name).toBe('free'); // a roam stays one
      const id = mode.kind === 'line' ? net.lines.find((l) => l.id === mode.line)!.dirs[mode.dir].stops[mode.from ?? 0] : -1;
      expect(metro(mode.kind === 'line' ? net.stops[id].id : mode.site), name).toBe(deep);
    }
  });
  it('takes any line of either, and roams where the choice is', () => {
    for (const l of net.lines) for (const c of [both, { ...both, metro: true }]) {
      const to = take(net, c, l.id), mode = modeOf(net, from, to);
      expect(mode).toMatchObject({ kind: 'line', line: l.id });
      expect(modeOf(net, from, roam(net, to)).kind).toBe('free'); expect(roam(net, to).metro).toBe(to.metro);
      expect(take(net, to, 'free')).toEqual(roam(net, to));
    }
    expect(metroLineOf(net, take(net, both, metroLines(net)[0].id))).toBe(metroLines(net)[0]);
  });
  it('lets the van drop in at every tram stop and every metro station', () => {
    const van: Start = { ...fresh, what: 'car' };
    expect(anyOf(net, van)).toBe(true); expect(anyOf(net, fresh)).toBe(false); expect(anyOf(net, both)).toBe(true);
    for (const [list, deeper] of [[names, false], [stations, true]] as const) for (const name of list) {
      const to = pickAny(net, van, name, deeper), mode = modeOf(net, from, to);
      expect(to.what).toBe('car'); expect(mode.kind).toBe('car'); expect(begins(to), name).toBe(name);
      if (mode.kind === 'car' && mode.site !== undefined) expect(metro(mode.site), name).toBe(deeper); else expect(deeper, name).toBe(false);
      expect(pickAny(net, to, name, deeper)).toBe(to); // picked again it stays
      const saved = restore(net, from, JSON.parse(JSON.stringify({ ...to, stop: siteOf(net, to.site)?.name, hall: siteOf(net, to.station)?.name })));
      expect(saved.site, name).toBe(to.site);
      // Out of the van a tram never stands on the metro, nor the metro in the street.
      for (const last of ['free', '12']) {
        const tram = board(net, to, false, last), rode = modeOf(net, from, { ...tram, metro: true, tbane: 'free' });
        const at = modeOf(net, from, tram); if (at.kind === 'free' && at.site !== undefined) expect(metro(at.site), name).toBe(false);
        expect(rode.kind === 'free' && metro(rode.site), name).toBe(true);
        if (deeper) expect(rode.kind === 'free' && siteOf(net, rode.site)!.name).toBe(name);
      }
    }
  });
  it('is not for the van, and is remembered', () => {
    expect(bothOf(net, both)).toBe(true); expect(bothOf(net, { ...both, what: 'car' })).toBe(false);
    expect(restore(net, from, JSON.parse(JSON.stringify(both)))).toEqual(both);
  });
});

describe('what is remembered', () => {
  it('begins with free roam, on the trams and on the metro', () => {
    expect(fresh).toMatchObject({ what: 'free', tbane: 'free', metro: false, both: false });
    expect(restore(net, from, { what: '99', tbane: '99' })).toMatchObject({ what: 'free', tbane: 'free' });
  });
  it('survives old and damaged data', () => {
    for (const saved of [{}, { what: 13 }, { what: '99', dir: 7, site: -1, stop: 'Solli' }, { what: 'free', depot: 'x', site: '3' }, { what: '13', dir: 1, site: 1e9 }, { what: 'car', base: null, stop: {} },
      { metro: 'yes', station: 'x', hall: 3 }, { what: 'free', metro: true, station: -4, hall: 'Solli' }, { what: 'free', stop: 'Grønland', site: net.stops.find((s) => s.name === 'Grønland')!.id }]) {
      const c = restore(net, from, saved);
      begins(c);
      if (c.site !== undefined) expect(metro(c.site)).toBe(false); // a tram stop
      if (c.station !== undefined) expect(metro(c.station)).toBe(true); // and a metro station
    }
    expect(restore(net, from, { what: '13', dir: 1 })).toMatchObject({ what: '13', dir: 1, site: undefined, metro: false });
    expect(restore(net, from, { what: 'free', metro: 'true' }).metro).toBe(false);
    expect(restore({ ...net, stops: net.stops.filter((s) => !onMetro(net, s)) }, from, { metro: true }).metro).toBe(false); // where there is no metro
  });
  it('brings back every choice, also when the stops have new numbers', () => {
    for (const c of all) for (const name of names) {
      const at = pickStop(net, c, name), saved = JSON.parse(JSON.stringify({ ...at, stop: name }));
      expect(restore(net, from, saved)).toEqual(at);
      expect(begins(restore(net, from, { ...saved, site: 9999 }))).toBe(name);
    }
    for (const c of deep) for (const name of stations) { // the mode too, and the station with the tram stop that waits
      const at = pickStop(net, c, name), saved = JSON.parse(JSON.stringify({ ...at, stop: siteOf(net, at.site)?.name, hall: name }));
      expect(restore(net, from, saved)).toEqual(at);
      expect(begins(restore(net, from, { ...saved, station: 9999 }))).toBe(name);
      expect(restore(net, from, { ...saved, metro: false })).toEqual({ ...at, metro: false });
    }
  });
  it('drops a stop that no longer exists', () => {
    expect(restore(net, from, { what: '13', site: 3, stop: 'Gamle Homansbyen' }).site).toBeUndefined();
  });
});

describe('the map', () => {
  it('measures a trip from stop to stop', () => {
    for (const l of net.lines) for (const d of l.dirs) {
      const at = along(net, d);
      expect(at.length).toBe(d.stops.length);
      for (let i = 1; i < at.length; i++) expect(at[i]).toBeGreaterThan(at[i - 1]);
      expect(at.at(-1)).toBeLessThanOrEqual(d.length + 1);
      expect(startIndex(net, d, net.stops[d.stops.at(-1)!].id)).toBe(0);
    }
  });
  it('finds the stop pointed at', () => {
    const points = [{ x: 0, y: 0 }, { x: 8, y: 0 }];
    expect(nearest(points, 5, 3, 18)).toBe(1);
    expect(nearest(points, 3, 3, 18)).toBe(0);
    expect(nearest(points, 40, 0, 18)).toBe(-1);
  });
  it('reaches every stop with the arrow keys', () => {
    const stops = trams, points = stops.map((p) => ({ x: p.x, y: p.z }));
    const routes = [[], ...net.lines.flatMap((l) => l.dirs).map((d) => d.stops.map((i) => stops.findIndex((p) => p.name === net.stops[i].name)))];
    for (const route of routes) {
      const seen = new Set([route[0] ?? 0]);
      for (const at of seen) for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) seen.add(step(points, at, key, route));
      expect(stops.filter((_, i) => !seen.has(i)).map((p) => p.name)).toEqual([]);
    }
    const seen = new Set([0]), points2 = halls.map((p) => ({ x: p.x, y: p.z })); // and every station of the metro
    for (const at of seen) for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) seen.add(step(points2, at, key));
    expect(halls.filter((_, i) => !seen.has(i)).map((p) => p.name)).toEqual([]);
  });
  it('has a dot for every tram stop on the tram map, and for every metro station on the metro map', () => {
    expect(trams.map((p) => p.name)).toEqual([...names].sort((a, b) => a.localeCompare(b, 'nb')));
    expect(halls.map((p) => p.name)).toEqual([...stations].sort((a, b) => a.localeCompare(b, 'nb')));
    for (const p of trams) for (const f of p.platforms) expect(onMetro(net, f.site), p.name).toBe(false);
    for (const p of halls) {
      expect(p.platforms.length).toBeGreaterThan(0);
      for (const f of p.platforms) { expect(onMetro(net, f.site), p.name).toBe(true); expect(f.towards.length + f.lines.length).toBeGreaterThanOrEqual(0); }
      expect(Math.min(...track.map(([x, z]) => Math.hypot(x - p.x, z - p.z))), p.name).toBeLessThan(5); // on the metro's track
    }
    // Where there is a tram stop above, it stays where it was before the metro.
    const before = places(new Network({ ...net, stops: net.stops.filter((s) => !onMetro(net, s)) })).filter((p) => !p.depot);
    expect(trams.map(({ name, x, z }) => ({ name, x, z }))).toEqual(before.map(({ name, x, z }) => ({ name, x, z })));
  });
  it('fits the metro map to the whole T-bane, and every station has its name beside it', () => {
    const fit = boxOf(net, true), town = boxOf(net, false);
    for (const p of halls) expect(p.x >= fit.x0 && p.x <= fit.x1 && p.z >= fit.z0 && p.z <= fit.z1, p.name).toBe(true);
    const span = (i: 0 | 1) => track.reduce(([a, b], p) => [Math.min(a, p[i]), Math.max(b, p[i])], [Infinity, -Infinity]);
    const [[x0, x1], [z0, z1]] = [span(0), span(1)];
    expect([fit.x0 - x0, x1 - fit.x1, fit.z0 - z0, z1 - fit.z1].every((d) => d < 8), JSON.stringify([fit, x0, x1, z0, z1])).toBe(true); // the metro's track, as drawn (to 8 m: it is simplified)
    // and the whole T-bane, the part still to come grey: as public/map/backdrop.json has it, to the metre, and nothing more
    const whole = JSON.parse(readFileSync(new URL('../public/map/backdrop.json', import.meta.url), 'utf8')).subway as string, far = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [, sx, sz, rest] of whole.matchAll(/M(-?\d+) (-?\d+)l([^M]*)/g)) {
      let [px, pz] = [Number(sx), Number(sz)]; const steps = (rest.match(/-?\d+/g) ?? []).map(Number);
      for (let i = -2; i < steps.length; i += 2) { if (i >= 0) { px += steps[i]; pz += steps[i + 1]; } far[0] = Math.min(far[0], px); far[1] = Math.min(far[1], pz); far[2] = Math.max(far[2], px); far[3] = Math.max(far[3], pz); }
    }
    [fit.x0 - Math.min(far[0], x0), fit.z0 - Math.min(far[1], z0), fit.x1 - Math.max(far[2], x1), fit.z1 - Math.max(far[3], z1)].forEach((d) => expect(Math.abs(d)).toBeLessThan(8));
    // (It used to be less than half the trams' area too; with line 5 out to Vestli and Sognsvann it reaches further than they do.)
    expect(fit.x1 - fit.x0).toBeGreaterThan(town.x1 - town.x0); // the whole metro, not a part of it
    // As NetworkMap draws them (src/menumap.ts), on desktop windows (the user does not mind phones): the names, a bit wider than Avenir
    // draws them. With the whole T-bane in view the middle of town is crowded, and names are left out where they would cover another or
    // run off the edge; zoomed in, there is room for them. So at every zoom step (the buttons zoom by 1.8, to 8) and wherever the map is
    // moved: no name over another, over the scale or off the map; the ends of the lines and the stations where they part always named;
    // and every station named at some zoom. Whole, with each station chosen in turn; zoomed in, the view moved over the whole T-bane.
    const keys = keyStations(withMetro(JSON.parse(readFileSync('public/map/network.json', 'utf8')))), key = (i: number) => keys.has(halls[i].name);
    expect([...keys].filter((n) => !halls.some((p) => p.name === n))).toEqual([]);
    expect(keys.size).toBeGreaterThan(12);
    const named = new Set<string>(), wrong: string[] = [];
    const layout = (w: number, h: number, zoom: number, mid: [number, number], chosen: number) => {
      const [padX, padY] = pads(w, h), k = zoom * Math.min((w - 2 * padX) / (fit.x1 - fit.x0), (h - 2 * padY) / (fit.z1 - fit.z0)), fine = w < 400 || h < 400 || tight(w, h, true);
      const points = halls.map((p): [number, number] => [w / 2 + (p.x - mid[0]) * k, h / 2 + (p.z - mid[1]) * k]);
      const scale: Box[] = [[8, h - 34, 140 + 70, h], [0, h - 84, 108, h - 34]], taken: Box[] = [...scale], placed: Box[] = [], seen = (i: number) => points[i][0] > -10 && points[i][0] < w + 10 && points[i][1] > -10 && points[i][1] < h + 10;
      const where = `${w}x${h} at zoom ${zoom.toFixed(2)} round ${mid.map(Math.round)}${chosen >= 0 ? ` with ${halls[chosen].name}` : ''}`;
      const rest = [...halls.keys()].filter((i) => i !== chosen).sort((a, b) => Number(key(b)) - Number(key(a)) || crowd(points, b) - crowd(points, a));
      for (const i of chosen >= 0 ? [chosen, ...rest] : rest) {
        if (!seen(i)) continue;
        const size = i === chosen ? (fine ? 14 : 16) : fine ? 12 : 14, [x, y] = points[i];
        const best = beside(x, y, halls[i].name.length * size * (i === chosen ? 0.64 : 0.58), size * 0.62, i === chosen ? 13 : 10, w, h, taken, (b) => covered(b, points, x, y, 12), true);
        // Well inside the view, away from the scale, the ends and the partings must find room; the rest are left out as NetworkMap does.
        const must = i === chosen || (key(i) && x > 24 && x < w - 24 && y > 24 && y < h - 24 && !scale.some((t) => x > t[0] - 24 && x < t[2] + 24 && y > t[1] - 24 && y < t[3] + 24));
        if (!best || best.cost > 49) { if (must) wrong.push(`${halls[i].name} left out in ${where}`); continue; }
        const [bx0, by0, bx1, by1] = best.box;
        if (bx0 < 0 || by0 < 0 || bx1 > w || by1 > h || [...placed, ...scale].some((t) => bx0 < t[2] && bx1 > t[0] && by0 < t[3] && by1 > t[1])) wrong.push(`${halls[i].name} over another name or off the map in ${where}`);
        taken.push(best.box); placed.push(best.box); named.add(halls[i].name);
      }
    };
    const centre: [number, number] = [(fit.x0 + fit.x1) / 2, (fit.z0 + fit.z1) / 2];
    for (const [w, h] of [[908, 686], [1100, 860], [1500, 1000]]) {
      for (const chosen of halls.keys()) layout(w, h, 1, centre, chosen);
      for (const zoom of [1.8, 1.8 ** 2, 1.8 ** 3, 8]) {
        const k = zoom * Math.min((w - 2 * pads(w, h)[0]) / (fit.x1 - fit.x0), (h - 2 * pads(w, h)[1]) / (fit.z1 - fit.z0)), sx = w / k / 2, sz = h / k / 2; // half a view
        for (let x = fit.x0; x <= fit.x1 + sx / 2; x += sx) for (let z = fit.z0; z <= fit.z1 + sz / 2; z += sz) layout(w, h, zoom, [within(x, fit.x0, fit.x1), within(z, fit.z0, fit.z1)], -1);
      }
    }
    expect(wrong.slice(0, 20)).toEqual([]);
    expect(halls.map((p) => p.name).filter((n) => !named.has(n))).toEqual([]); // every station named once zoomed in far enough
  });
});

describe('The start map', () => {
  it('can be moved at any zoom, but the network never leaves the middle', () => {
    expect(within(300, -5000, 5000)).toBe(300);
    expect(within(9000, -5000, 5000)).toBe(5000);
  });
  it('shows the whole network again when zoomed all the way out', () => {
    expect(settled(4000, -5000, 5000, 1000, 50, 0.09)).toBe(0); // 10 km in 900 px: all of it fits
    expect(settled(4900, -5000, 5000, 1000, 50, 0.9)).toBeCloseTo(4500, 6); // zoomed in: no further than the edge
    expect(settled(1200, -5000, 5000, 1000, 50, 0.9)).toBe(1200);
  });
});

describe('the vehicle chosen first', () => {
  it('takes the stop along into the van, and the tram back to its line', () => {
    const tram = on('13', 1, 'Skøyen'), van = board(net, tram, true, '13');
    expect(begins(van)).toBe('Skøyen');
    expect(board(net, van, false, '13')).toEqual(tram);
    expect(board(net, tram, false, '13')).toBe(tram); // another tram changes nothing
    expect(board(net, { ...van, site: undefined }, false, 'free').what).toBe('free');
  });
  it('comes in paints of its own, each drawn as the right type of tram', () => {
    expect(VEHICLES.map((v) => [v.name, v.skins.length])).toEqual([['SL18', 2], ['SL95', 1], ['SL79', 3], ['MX3000', 1], ['Fagleder', 1]]);
    const all = VEHICLES.flatMap((v) => v.skins.map((s) => s.id));
    expect(new Set(all).size).toBe(all.length);
    for (const v of VEHICLES) for (const { id } of v.skins) {
      expect(vehicleOf(id)).toBe(v); expect(nameOf(id).startsWith(v.name)).toBe(true);
      if (id === 'car') continue;
      expect(typeOf(id)).toBe(v.id); expect(drawnAs(id).kind).toBe(v.id); expect(!!drawnAs(id).christmas || !festive(id)).toBe(true);
    }
    expect(nameOf('sl79')).toBe('SL79'); expect(nameOf('original79')).toBe('SL79 Original 1982');
  });
  it('offers every place to start in a list', () => {
    for (const c of [...all, ...deep, { ...fresh, what: 'car', metro: true }]) {
      const list = startsOf(net, c), deeper = metroOf(net, c);
      expect(new Set(list).size).toBe(list.length);
      for (const name of list) {
        const mode = modeOf(net, from, pickStop(net, c, name));
        expect(begins(pickStop(net, c, name))).toBe(name);
        // In tram mode never from the metro, and in metro mode only from it.
        expect(mode.kind !== 'line' && mode.site !== undefined && metro(mode.site), `${c.what} ${name}`).toBe(deeper);
      }
      // Roaming: every tram stop, or every metro station, each once under its own name. The van stays in the street.
      if (deeper) expect(list).toEqual([...stations].sort((a, b) => a.localeCompare(b, 'nb')));
      else if (c.what === 'free' || c.what === 'car') expect(list).toEqual([...names].sort((a, b) => a.localeCompare(b, 'nb')));
      else expect(list[0]).toBe(begins({ ...c, site: undefined }));
    }
    expect(stations).toEqual(expect.arrayContaining(['Majorstuen', 'Grønland', 'Storo', 'Nationaltheatret'])); expect(names).not.toContain('Grønland');
  });
  it('opens on the rails of the vehicle chosen, and lets the player change them', () => {
    expect(railOf('mx3000', false)).toBe(true);
    for (const v of ['sl18', 'sl95', 'sl79']) expect(railOf(v, true)).toBe(false);
    for (const was of [true, false]) expect(railOf('car', was)).toBe(was); // the van keeps them for the way back
    // As the menu takes a vehicle: the MX3000 on Majorstuen's metro platform, after the SL18 on line 12; back on line 12 with the SL18.
    const tram = on('12', 0, 'Storo'), mx = { ...board(net, tram, false, '12'), metro: railOf('mx3000', tram.metro) };
    expect(metroOf(net, mx)).toBe(true);
    const at = modeOf(net, from, mx);
    expect(at.kind === 'free' && metro(at.site) && siteOf(net, at.site)!.name === HOME).toBe(true);
    const back = { ...mx, metro: railOf('sl18', mx.metro) };
    expect(modeOf(net, from, back)).toEqual(modeOf(net, from, tram));
    expect(metroOf(net, { ...mx, what: 'car' })).toBe(false); // the van has no metro
    expect(modeOf(net, from, { ...mx, what: 'car' }).kind).toBe('car');
  });
});

describe('the showroom', () => {
  it('fills the stage with every vehicle from all sides, and cuts nothing off', () => {
    const focus = 900 / 2 / Math.tan((26 * Math.PI) / 360);
    for (const size of [{ long: 34.2, wide: 2.65, high: 4 }, { long: 22.2, wide: 2.65, high: 4 }, { long: 4.95, wide: 2.1, high: 2.05 }, { long: MX6.length, wide: 2.65, high: 4 }]) for (const [w, h] of [[1200, 450], [340, 300], [800, 170]]) for (let yaw = -3; yaw < 3; yaw += 0.37) {
      const { off, x, y } = frame(size, yaw, 0.17, focus, w, h), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 1000), at = new THREE.Vector3();
      camera.position.set(Math.sin(yaw) * Math.cos(0.17) * off, size.high / 2 + Math.sin(0.17) * off, -Math.cos(yaw) * Math.cos(0.17) * off);
      camera.lookAt(0, size.high / 2, 0); camera.updateMatrixWorld();
      let wide = 0, high = 0;
      for (const a of [-0.5, 0.5]) for (const b of [0, 1]) for (const c of [-0.5, 0.5]) {
        at.set(a * size.wide, b * size.high, c * size.long).project(camera);
        wide = Math.max(wide, Math.abs(at.x * 450 - x) * 2); high = Math.max(high, Math.abs(-at.y * 450 - y) * 2);
      }
      expect(Math.max(wide / w, high / h), `${size.long} m at ${yaw.toFixed(1)} in ${w} by ${h}`).toBeLessThan(1.02);
      expect(Math.max(wide / w, high / h)).toBeGreaterThan(0.95);
    }
  });
});

describe('the outside camera', () => {
  it('starts clear of a train of six cars, and as near a tram or one unit as before', () => {
    for (const d of [TRAM, SL95, SL79, MX3000]) expect(farther(d.length)).toBe(1);
    // As in main.ts: round the middle, 38 m off to begin with, 0.3 to the side and up, 62 degrees. Both ends are in the picture, and would not be from 38 m.
    const seen = (dist: number, aspect: number) => [-MX6.length / 2, MX6.length / 2].every((z) => {
      const c = new THREE.PerspectiveCamera(62, aspect, 0.1, 4000), r = Math.cos(0.3) * dist;
      c.position.set(Math.sin(0.3) * r, 1.8 + Math.sin(0.3) * dist, Math.cos(0.3) * r); c.lookAt(0, 1.8, 0); c.updateMatrixWorld();
      const p = new THREE.Vector3(0, 0, z), ahead = p.clone().applyMatrix4(c.matrixWorldInverse).z < 0;
      p.project(c); return ahead && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95;
    });
    for (const aspect of [16 / 9, 4 / 3, 4 / 5]) { expect(seen(38 * farther(MX6.length), aspect), `${aspect}`).toBe(true); expect(seen(38, aspect)).toBe(false); }
  });
});

describe('the Christmas lights', () => {
  it.each(Object.values(KINDS).filter((k) => k.christmas).map((k) => [k.kind, k] as const))('hang on the %s, not off it, and never in front of a sign', (_, k) => {
    const { strands, stickers } = k.christmas!(), { sections, half } = k.plan, p = new THREE.Vector3(), signs: { section: number; box: THREE.Box3 }[] = [];
    k.model().parts.forEach((part, section) => {
      const a = part.signs?.attributes.position, turn = part.turned ? -1 : 1;
      for (let j = 0; a && j < a.count; j += 3) signs.push({ section, box: new THREE.Box3().setFromPoints([0, 1, 2].map((i) => new THREE.Vector3(a.getX(j + i) * turn, a.getY(j + i), a.getZ(j + i) * turn))).expandByScalar(0.025) });
    });
    expect(signs.length).toBeGreaterThan(5);
    expect(strands.length).toBeGreaterThan(8); expect(stickers.length).toBeGreaterThan(20);
    for (const { section, from, to, low, high, place } of strands) {
      expect(to).toBeGreaterThan(from); expect(sections[section]).toBeDefined();
      const { from: a, to: b, centre } = sections[section];
      for (let d = from; d <= to; d += 0.1) for (const y of [low, high]) {
        p.copy(place(d, y, 0.02));
        for (const q of signs) if (q.section === section) expect(q.box.containsPoint(p), `a sign of section ${section} at ${d.toFixed(1)}, ${y}`).toBe(false);
        expect(Math.abs(p.x)).toBeLessThan(half + 0.06); expect(p.y).toBeGreaterThan(2.9); expect(p.y).toBeLessThan(3.5);
        expect(p.z + centre, `section ${section} at ${d.toFixed(1)}`).toBeGreaterThan(a - 0.4); expect(p.z + centre).toBeLessThan(b + 0.4);
      }
    }
    for (const s of stickers) { p.copy(s.at(0, 0)); expect(Math.abs(p.x)).toBeLessThan(half + 0.06); expect(p.y).toBeGreaterThan(0.35); expect(p.y).toBeLessThan(1.65); expect(Number.isFinite(p.z)).toBe(true); }
  });
});

describe('while a drive loads', () => {
  /** Only what is needed of the page: a whole menu cannot be made without one. */
  const closed: string[] = [], dialog = (name: string) => ({ close: () => { closed.push(name); } });
  const parts = { root: { hidden: false }, form: { inert: false }, list: dialog('controls'), prefs: dialog('settings'), label: () => {} };
  const menu = Object.assign(Object.create(Menu.prototype), parts) as Menu;
  it('lets nobody change the settings or go back until it is done', () => {
    menu.busy('Loading the streets…'); expect(parts.form.inert).toBe(true);
    menu.busy(); expect(parts.form.inert).toBe(false);
  });
  it('closes an open dialog before the menu goes, or the page behind could not be clicked', () => {
    menu.hide();
    expect(parts.root.hidden).toBe(true); expect(closed.sort()).toEqual(['controls', 'settings']);
  });
  it('is locked as a whole: the settings, the controls and the way back are all in the form', () => {
    const markup = readFileSync('src/menu.ts', 'utf8'), form = markup.slice(markup.indexOf('<form class="trip"'), markup.indexOf('<dialog class="sheet prefs"'));
    expect(form).toContain('class="back quiet"'); expect(form).toContain('${tools}');
  });
});
