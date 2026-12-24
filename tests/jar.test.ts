import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Link, NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { Network, same } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { placePointSignals } from '../src/world/pointsignals';

// From Øraker through the Øraker tunnel to Kolsåsbanen and Jar (docs/metro-plan.md, step 1).
const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const network = new Network(net), metro = (l: { edge: number }) => !!net.edges[l.edge].metro;
const links = net.edges.flatMap((_, edge) => [{ edge, dir: 1 }, { edge, dir: -1 }] as Link[]);
/** The points at Øraker: the only place where a tram off the metro can go two ways, one of them onto it. */
const points = links.filter((l) => !metro(l) && network.exits(l).length > 1 && network.exits(l).some(metro));
const jar = net.stops.filter((s) => s.name === 'Jar' && !net.edges[s.edge].third), station = net.stops.filter((s) => s.name === 'Jar' && net.edges[s.edge].third), line13 = net.lines.find((l) => l.id === '13')!;
const at = (d: (typeof line13.dirs)[number], name: string) => net.stops[d.stops.find((i) => net.stops[i].name === name)!];
const out = line13.dirs.find((d) => d.from === 'Ljabru')!, home = line13.dirs.find((d) => d.to === 'Ljabru')!, arrival = at(out, 'Øraker'), departure = at(home, 'Øraker');
/** Metres from the first stop to the last while line 13 ended at Øraker. */
const OLD = { home: 16372.1, out: 16167.4 };
/** Whether `to` can be reached from `from` by driving on, without changing ends. */
function reaches(from: Link, to: Link): boolean {
  const seen = new Set<string>(), queue = [from];
  while (queue.length) {
    const l = queue.shift()!;
    if (same(l, to)) return true;
    for (const n of network.exits(l)) if (!seen.has(`${n.edge}/${n.dir}`)) { seen.add(`${n.edge}/${n.dir}`); queue.push(n); }
  }
  return false;
}

describe('Øraker to Jar', () => {
  it('runs from Øraker to the trams\' stop at Jar, and back on the other track', () => {
    expect(jar).toHaveLength(2);
    expect(jar.some((s) => reaches(arrival, s))).toBe(true);
    expect(jar.some((s) => reaches(s, departure))).toBe(true);
  });

  it('has points at Øraker that go to Jar or to the track to turn on, with a signal before them', () => {
    expect(points).toHaveLength(1);
    const [at] = points, options = network.options(at, (l) => network.prefer(l)), ways = options.map((o) => o.towards);
    expect([...ways].sort()).toEqual(['Jar', 'Øraker']);
    expect(ways[network.prefer(at)]).toBe('Jar'); // they lie for line 13 until moved
    expect(placePointSignals(network).filter((s) => same(s.approach, at))).toHaveLength(1);
    expect(reaches(arrival, at)).toBe(true); // a tram standing at Øraker comes to them
  });

  it('has line 13 on it and no other, which is as it was between Øraker and Ljabru', () => {
    expect(net.lines.filter((l) => l.dirs.some((d) => d.path.some(metro))).map((l) => l.id)).toEqual(['13']);
    // From stop to stop: 27 calls one way and 28 the other, and the metres between the first and the last of them.
    const between = (d: typeof out, a: string, b: string) => { let s = 0, from = 0, to = 0; for (const l of d.path) { const e = net.edges[l.edge], on = (p: { s: number }) => s + (l.dir === 1 ? p.s : e.length - p.s); for (const [n, set] of [[a, (v: number) => (from = v)], [b, (v: number) => (to = v)]] as const) { const p = at(d, n); if (p.edge === l.edge && p.dir === l.dir) set(on(p)); } s += e.length; } return to - from; };
    for (const [d, a, b, calls, metres] of [[home, 'Øraker', 'Ljabru', 27, OLD.home], [out, 'Ljabru', 'Øraker', 28, OLD.out]] as const) {
      const names = d.stops.map((i) => net.stops[i].name);
      expect(names.indexOf(b) - names.indexOf(a) + 1).toBe(calls);
      expect(between(d, a, b)).toBeCloseTo(metres, 0);
    }
    expect([arrival.lines, departure.lines]).toEqual([['13'], ['13']]);
  });

  it('goes through a tunnel with a portal at each end', () => {
    const tunnels = net.edges.filter((e) => e.metro && !e.third && e.tunnel); // the Øraker tunnel; the metro's own are in tests/metro.test.ts
    expect(tunnels.length).toBeGreaterThanOrEqual(1);
    // src/world/tracks.ts puts a portal where a tunnel meets track in the open.
    for (const e of tunnels) for (const end of ['a', 'b'] as const) expect(e.next[end].length && e.next[end].every((l) => !net.edges[l.edge].tunnel)).toBe(true);
    const way = network.exits(points[0]).find(metro)!; // the Øraker tunnel starts just after the points
    expect(network.exits(way).some((l) => net.edges[l.edge].tunnel)).toBe(true);
  });

  it('has a platform at Jar each way, on Kolsåsbanen, which goes on both ways', () => {
    // Since line 3 is laid to Kolsås (tests/metrowest.test.ts) Jar is the metro's station too, and the trams have a stop of their own just west of it (tests/bekkestua.test.ts).
    for (const s of station) {
      expect(metro(s) && s.outline!.length > 6).toBe(true);
      expect(s.to - s.from).toBeGreaterThan(34.2 + 10); // an SL18, and then some
      expect(network.exits(s).length).toBeGreaterThan(0);
      expect(network.exits({ edge: s.edge, dir: -s.dir as 1 | -1 }).length).toBeGreaterThan(0);
    }
    expect(station).toHaveLength(2);
    expect(new Set(station.map((s) => s.edge)).size).toBe(2); // one on each track, each way
    const [a, b] = station.map((s) => network.pose(s.edge, s.s, s.dir));
    expect(a.dx * b.dx + a.dz * b.dz).toBeLessThan(-0.9);
  });

  it('is driven to Jar and back by setting the points at Øraker, and changing ends at Jar', () => {
    const service = new Service(network, { kind: 'free', depot: 'holtet', site: arrival.id }, 'clear', () => 0.5), { tram, path } = service;
    const served: string[] = [];
    service.onStop = (event, _, stop) => { if (event === 'arrived') served.push(stop.site.name); };
    let back = false, turned = false;
    for (let t = 0; t < 1200 && !back; t += 1 / 20) {
      const p = service.points, towards = turned ? 'Øraker' : 'Jar';
      if (p && !p.locked) { const k = p.options.findIndex((o) => o.towards === towards); if (k >= 0 && k !== p.chosen) service.setPoints(k); }
      if (!turned && served.includes('Jar') && tram.v === 0 && !tram.doorsOpen) { turned = service.changeEnds(); service.ownTrack(); }
      autopilot(service);
      service.step(1 / 20);
      back = turned && !metro(path.locate(tram.s));
    }
    expect(served).toContain('Jar');
    expect(turned).toBe(true);
    expect(back).toBe(true);
  });
});

describe('the heights on to Jar', () => {
  const jarTrack = net.edges.flatMap((e, i) => (e.metro && !e.third ? [i] : []));
  /** And Kolsåsbanen's by Jar, which the link joins. */
  const nearJar = net.edges.flatMap((e, i) => (e.metro && e.p.some((v, k) => k % 2 === 0 && Math.hypot(v + 5900, e.p[k + 1] + 880) < 400) ? [i] : []));
  /** The rail nearest a place, and its height. */
  const rail = (x: number, z: number) => { let best = { d: Infinity, y: NaN }; for (const i of nearJar) { const e = net.edges[i]; e.y.forEach((y, k) => { const d = Math.hypot(e.p[2 * k] - x, e.p[2 * k + 1] - z); if (d < best.d) best = { d, y }; }); } return best; };
  it('lies on Kartverket\'s floor of the cutting, not on the coarse land', () => {
    // Kartverket's dtm1 (tools/jar.mjs): out of the Øraker tunnel, along the cutting, and at the platforms at Jar.
    for (const [x, z, y] of [[-5644.8, -912.4, 53.5], [-5774.3, -891.2, 58.2], [-5913, -913.5, 63.7], [-6067.4, -874.9, 68.1], [-6136.6, -806, 68.6]]) {
      const r = rail(x, z); expect(r.d, `${x}, ${z}`).toBeLessThan(2); expect(Math.abs(r.y - y), `${x}, ${z}: ${r.y}`).toBeLessThan(0.5);
    }
  });
  it('goes under Kolsåsbanen with room for its tube, and lies between walls where the tracks beside it lie higher', () => {
    const tunnel = net.edges.filter((e) => e.metro && !e.third && e.tunnel);
    let least = Infinity, crossed = 0;
    for (const e of tunnel) e.y.forEach((y, k) => {
      for (const f of net.edges) if (f.third && !f.tunnel) f.y.forEach((up, m) => { if (Math.hypot(f.p[2 * m] - e.p[2 * k], f.p[2 * m + 1] - e.p[2 * k + 1]) < 1.5) { crossed++; least = Math.min(least, up - y); } });
    });
    expect(crossed).toBeGreaterThan(0);
    expect(least).toBeGreaterThan(5.55); // the lowest roof, its lid, and the metro's ballast on that (roofs in src/world/tracks.ts)
    expect(net.edges.filter((e) => e.metro && !e.third && e.cut).length).toBe(2);
  });
  it('climbs no steeper than a tram may', () => {
    for (const i of jarTrack) { const e = net.edges[i], h = e.length / (e.y.length - 1); for (let k = 1; k < e.y.length; k++) expect(Math.abs(e.y[k] - e.y[k - 1]) / h, `edge ${i}`).toBeLessThan(0.0705); }
  });
});
