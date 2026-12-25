import { describe, expect, it } from 'vitest';
import type { Link } from '../src/map';
import { autopilot, buildTimetable } from '../src/sim/autopilot';
import { Network, flip, same } from '../src/sim/network';
import { RailPath } from '../src/sim/railpath';
import { Service } from '../src/sim/service';
import { TRAM } from '../src/sim/tram';
import { drive, hasMap, jumps, loadMap } from './sim-shared';

describe.skipIf(!hasMap)('the real network', () => {
  const network = hasMap ? loadMap() : undefined!, { data } = network ?? { data: { edges: [], lines: [], stops: [], depots: [] } };
  const links: Link[] = data.edges.flatMap((_, edge) => [{ edge, dir: 1 as const }, { edge, dir: -1 as const }]);
  const name = (l: Link) => `${l.edge}${l.dir === 1 ? '+' : '-'}`;
  const routes = data.lines.flatMap((l) => ([0, 1] as const).map((dir) => ({ line: l.id, dir })));
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  it('has links that work both ways', () => {
    const odd: string[] = [];
    for (const l of links) for (const n of network.exits(l)) if (!network.exits(flip(n)).some((b) => same(b, flip(l)))) odd.push(`${name(l)} -> ${name(n)}`);
    expect(odd).toEqual([]);
  });
  it('has stops numbered by their place in the list', () => {
    expect(data.stops.filter((s, i) => s.id !== i)).toEqual([]);
  });
  it('joins up the path of every line', () => {
    const gaps: string[] = [];
    for (const l of data.lines) for (const d of l.dirs) d.path.forEach((link, i) => {
      if (i && !network.exits(d.path[i - 1]).some((n) => same(n, link))) gaps.push(`${l.id} to ${d.to}: ${name(d.path[i - 1])} -> ${name(link)}`);
    });
    expect(gaps).toEqual([]);
  });
  it('orders the ways on from left to right', () => {
    const wrong: string[] = [];
    for (const l of links) {
      const veers = network.exits(l).map((n) => network.veer(l, n)), tips = network.exits(l).map((n) => (n.dir === 1 ? network.edge(n).b : network.edge(n).a));
      if (new Set(tips).size < tips.length) continue; // they meet again at once, so left and right mean nothing
      if (veers.some((v, i) => i && v < veers[i - 1] - 0.02)) wrong.push(`${name(l)}: ${network.exits(l).map((n, i) => `${name(n)} ${(veers[i] * 180 / Math.PI).toFixed(0)} deg`).join(', ')}`);
    }
    expect(wrong).toEqual([]);
  });
  it.each(routes)('runs smoothly along line $line, direction $dir', ({ line, dir }) => {
    const { path, route } = new Service(network, { kind: 'line', line, dir }, 'clear', () => 0.5);
    expect(jumps(path, route[0].s - TRAM.length, path.end)).toEqual([]);
  });
  it('builds each timetable in well under half a second', () => {
    const slow = routes.map(({ line, dir }) => {
      const t = performance.now();
      buildTimetable(network, { kind: 'line', line, dir }, 'snow');
      return { line, dir, ms: Math.round(performance.now() - t) };
    }).filter((r) => r.ms > 450);
    expect(slow).toEqual([]);
  });
  it('takes each way on at every set of points, smoothly', () => {
    const wrong: string[] = [], rough: string[] = [];
    for (const l of links) {
      const exits = network.exits(l);
      if (exits.length < 2) continue;
      exits.forEach((to, option) => {
        const { length } = network.edge(l), path = new RailPath(network, l, length - 0.1);
        path.choose(path.facing.find((f) => Math.abs(f.s - length) < 1e-6)!, option, length - 0.1);
        for (const j of jumps(path, length - 5, Math.min(path.end, length + 30))) rough.push(`${name(l)} -> ${name(to)}: ${j}`);
        if (!same(path.locate(length + Math.min(1, network.edge(to).length / 2)), to)) wrong.push(`${name(l)} -> ${name(to)}`);
      });
    }
    expect(rough).toEqual([]);
    expect(wrong).toEqual([]);
  });
  it.each(data.depots.map((d) => d.id))('drives from %s depot out onto a line', (depot) => {
    const service = new Service(network, { kind: 'free', depot }, 'clear', () => 0.5), { path, tram } = service;
    expect(network.edge(path.locate(tram.s)).depot).toBe(depot);
    const out = () => { const at = path.locate(tram.s - TRAM.length); return !network.edge(at).depot && network.linesOn(at).length > 0; };
    expect(drive(service, out, { max: 900 })).toEqual([]);
    expect(out(), `stuck at ${JSON.stringify(path.locate(tram.s))}`).toBe(true);
    if (process.env.SIM_REPORT) console.log(`${depot}: on a line after ${service.time.toFixed(0)} s and ${tram.s.toFixed(0)} m`);
  });
  it('lets the driver choose at points that follow each other closely, as in the depots', () => {
    const wrong: string[] = [];
    let tried = 0;
    for (const l of links) for (const a of network.exits(l)) for (const b of network.exits(a)) {
      if (network.exits(l).length < 2 || network.exits(a).length < 2 || network.edge(a).length > 30) continue;
      // Start 14 m before the first points met, so on an edge at least that long.
      const want = [l, a, b];
      while (network.edge(want[0]).length < 14) { const back = network.exits(flip(want[0]))[0]; if (!back) break; want.unshift(flip(back)); }
      const { length } = network.edge(want[0]), start = { ...want[0], s: want[0].dir === 1 ? length - 14 : 14 };
      if (length < 14) continue;
      const service = new Service(new Network({ ...data, depots: [{ ...data.depots[0], start }] }), { kind: 'free', depot: data.depots[0].id });
      const { tram, path } = service;
      tram.setNotch(1, true);
      for (let t = 0; t < 60 && !same(path.locate(tram.s), b); t += 1 / 30) {
        const { points } = service, k = points ? want.findIndex((w) => points.options.some((o) => same(o, w))) : -1;
        if (points && k >= 0 && !points.locked) service.setPoints(points.options.findIndex((o) => same(o, want[k])));
        tram.setNotch(tram.kmh > 10 ? 0 : 1, true); // in neutral it would stop for good on a slope
        service.step(1 / 30);
      }
      tried++;
      if (!same(path.locate(tram.s), b)) wrong.push(`${name(l)} -> ${name(a)} -> ${name(b)}: on ${name(path.locate(tram.s))}`);
    }
    expect(wrong).toEqual([]);
    expect(tried).toBeGreaterThan(20);
  });
  it('comes back to the same place after changing ends twice, anywhere', () => {
    const away: string[] = [];
    for (const l of links.filter((_, i) => i % 5 === 0)) {
      const path = new RailPath(network, l, 0), run = 120, L = TRAM.length;
      if (path.end < run) continue;
      const home = path.pose(0);
      path.advance(run); path.reverse(run, L); // the old rear leads: drive it back to where the old front was, and turn again
      const there = path.pose(2 * run - L), seen = path.pose(run);
      path.advance(2 * run); path.reverse(2 * run, L);
      const back = path.pose(3 * run - L), off = Math.max(Math.hypot(there.x - home.x, there.z - home.z), Math.hypot(back.x - seen.x, back.z - seen.z));
      if (off > 0.01) away.push(`${name(l)}: ${off.toFixed(2)} m`);
    }
    expect(away).toEqual([]);
  });
  it('stays continuous and lawful over a long random roam', () => {
    const service = new Service(network, { kind: 'free', depot: 'grefsen' }, 'clear', () => 0.5), { path, tram } = service;
    const slips: string[] = [], broken = new Set<string>(), seen = new Set<string>();
    service.onNotice = (n) => { if (n.tone === 'bad') { const at = path.locate(tram.s); slips.push(`${n.text} (edge ${name(at)} s ${at.s.toFixed(0)})`); } };
    let set = -1, checked = tram.s;
    for (let i = 0; i < 4 * 3600 * 20; i++) {
      const { points } = service;
      if (points && !points.locked && points.s !== set) { service.setPoints(Math.floor(random() * points.options.length)); set = points.s; }
      const before = path.pose(tram.s - TRAM.length), was = tram.s;
      autopilot(service);
      if (path.pose(tram.s - TRAM.length).dx * before.dx < -0.9 && tram.s === was) set = -1; // changed ends
      service.step(1 / 20);
      if (tram.s > checked + 20) { for (const j of jumps(path, tram.s - 20, tram.s)) broken.add(j); checked = tram.s; }
      seen.add(name(path.locate(tram.s)));
    }
    if (process.env.SIM_REPORT) console.log(`roam: ${(tram.s / 1000).toFixed(0)} km, ${seen.size} of ${links.length} links, ${service.results.length} stops served`);
    expect([...broken]).toEqual([]);
    expect(slips).toEqual([]);
    expect(tram.s).toBeGreaterThan(30_000);
  });
});
