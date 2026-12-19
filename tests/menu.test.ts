import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { settled, within } from '../src/menumap';
import { bases } from '../src/car/bases';
import type { NetworkData } from '../src/map';
import { along, drive, modeOf, nearest, pickStop, restore, siteOf, startIndex, step, turn, type Start } from '../src/pick';
import { Network } from '../src/sim/network';
import { places } from '../src/sim/travel';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), from = bases(net);
const names = [...new Set(net.stops.map((s) => s.name))];
const fresh = restore(net, from, {});
/** Every line each way, free roam and the van. */
const all: Start[] = [...net.lines.flatMap((l) => l.dirs.map((_, dir) => ({ ...fresh, what: l.id, dir: dir as 0 | 1 }))), { ...fresh, what: 'free' }, { ...fresh, what: 'car' }];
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
const on = (what: string, dir: 0 | 1, name: string) => pickStop(net, { ...fresh, what, dir }, name);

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
    expect(modeOf(net, from, on('13', 0, 'Øraker'))).toEqual({ kind: 'line', line: '13', dir: 0 });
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

describe('what is remembered', () => {
  it('survives old and damaged data', () => {
    for (const saved of [{}, { what: 13 }, { what: '99', dir: 7, site: -1, stop: 'Solli' }, { what: 'free', depot: 'x', site: '3' }, { what: '13', dir: 1, site: 1e9 }, { what: 'car', base: null, stop: {} }]) begins(restore(net, from, saved));
    expect(restore(net, from, { what: '13', dir: 1 })).toMatchObject({ what: '13', dir: 1, site: undefined });
  });
  it('brings back every choice, also when the stops have new numbers', () => {
    for (const c of all) for (const name of names) {
      const at = pickStop(net, c, name), saved = JSON.parse(JSON.stringify({ ...at, stop: name }));
      expect(restore(net, from, saved)).toEqual(at);
      expect(begins(restore(net, from, { ...saved, site: 9999 }))).toBe(name);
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
    const stops = places(new Network(net)).filter((p) => !p.depot), points = stops.map((p) => ({ x: p.x, y: p.z }));
    const routes = [[], ...net.lines.flatMap((l) => l.dirs).map((d) => d.stops.map((i) => stops.findIndex((p) => p.name === net.stops[i].name)))];
    for (const route of routes) {
      const seen = new Set([route[0] ?? 0]);
      for (const at of seen) for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) seen.add(step(points, at, key, route));
      expect(stops.filter((_, i) => !seen.has(i)).map((p) => p.name)).toEqual([]);
    }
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
