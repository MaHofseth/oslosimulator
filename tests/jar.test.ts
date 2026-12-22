import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Link, NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { Network, same } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { placePointSignals } from '../src/world/pointsignals';

// From the end of line 13 at Øraker through the Øraker tunnel to Kolsåsbanen and Jar (docs/metro-plan.md, step 1).
const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const network = new Network(net), metro = (l: { edge: number }) => !!net.edges[l.edge].metro;
const links = net.edges.flatMap((_, edge) => [{ edge, dir: 1 }, { edge, dir: -1 }] as Link[]);
/** The points at Øraker: the only place where a tram off the metro can go two ways, one of them onto it. */
const points = links.filter((l) => !metro(l) && network.exits(l).length > 1 && network.exits(l).some(metro));
const jar = net.stops.filter((s) => s.name === 'Jar'), line13 = net.lines.find((l) => l.id === '13')!;
const arrival = net.stops[line13.dirs.find((d) => d.to === 'Øraker')!.stops.at(-1)!], departure = net.stops[line13.dirs.find((d) => d.from === 'Øraker')!.stops[0]];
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
  it('runs from the end of line 13 to Jar, and back on the other track to where line 13 sets out', () => {
    expect(jar).toHaveLength(2);
    expect(jar.some((s) => reaches(arrival, s))).toBe(true);
    expect(jar.some((s) => reaches(s, departure))).toBe(true);
  });

  it('has points at Øraker that go to Jar or to the end of line 13, with a signal before them', () => {
    expect(points).toHaveLength(1);
    const [at] = points, options = network.options(at, (l) => network.prefer(l)), ways = options.map((o) => o.towards);
    expect([...ways].sort()).toEqual(['Jar', 'Øraker']);
    expect(ways[network.prefer(at)]).toBe('Øraker'); // they lie for line 13 until moved
    expect(placePointSignals(network).filter((s) => same(s.approach, at))).toHaveLength(1);
    expect(reaches(arrival, at)).toBe(true); // a tram standing at Øraker comes to them
  });

  it('leaves line 13 as it was', () => {
    expect(net.lines.every((l) => l.dirs.every((d) => !d.path.some(metro)))).toBe(true);
    expect(line13.dirs.map((d) => [d.from, d.to, d.length, d.stops.length])).toEqual([['Øraker', 'Ljabru', 17320.3, 27], ['Ljabru', 'Øraker', 16482.8, 28]]);
    expect([arrival.name, departure.name, arrival.lines, departure.lines]).toEqual(['Øraker', 'Øraker', ['13'], ['13']]);
  });

  it('goes through a tunnel with a portal at each end', () => {
    const tunnels = net.edges.filter((e) => e.metro && !e.third && e.tunnel); // the Øraker tunnel; the metro's own are in tests/metro.test.ts
    expect(tunnels.length).toBeGreaterThanOrEqual(1);
    // src/world/tracks.ts puts a portal where a tunnel meets track in the open.
    for (const e of tunnels) for (const end of ['a', 'b'] as const) expect(e.next[end].length && e.next[end].every((l) => !net.edges[l.edge].tunnel)).toBe(true);
    const way = network.exits(points[0]).find(metro)!; // the Øraker tunnel starts just after the points
    expect(network.exits(way).some((l) => net.edges[l.edge].tunnel)).toBe(true);
  });

  it('has a platform at Jar each way, and the end of the track just beyond, to change ends', () => {
    for (const s of jar) {
      expect(metro(s) && s.outline!.length > 6 && s.shelter).toBe(true);
      expect(s.to - s.from).toBeGreaterThan(34.2 + 10); // an SL18, and then some
      const end = (['a', 'b'] as const).find((n) => !net.edges[s.edge].next[n].length)!, beyond = end === 'b' ? net.edges[s.edge].length - s.s : s.s;
      expect(end).toBeDefined();
      expect(beyond).toBeGreaterThan(2);
      expect(beyond).toBeLessThan(150);
    }
    expect(new Set(jar.map((s) => s.side * s.dir)).size).toBe(2); // one on each side, for each track
  });

  it('is driven to Jar and back by setting the points at Øraker', () => {
    const service = new Service(network, { kind: 'free', depot: 'holtet', site: arrival.id }, 'clear', () => 0.5), { tram, path } = service;
    const served: string[] = [];
    service.onStop = (event, _, stop) => { if (event === 'arrived') served.push(stop.site.name); };
    let back = false, turned = false;
    for (let t = 0; t < 900 && !back; t += 1 / 20) {
      const p = service.points;
      if (p && !p.locked && !turned) { const k = p.options.findIndex((o) => o.towards === 'Jar'); if (k >= 0 && k !== p.chosen) service.setPoints(k); }
      const before = path.pose(tram.s);
      autopilot(service);
      service.step(1 / 20);
      const now = path.pose(tram.s);
      if (served.includes('Jar') && now.dx * before.dx + now.dz * before.dz < -0.5) turned = true; // changed ends at the end of the track
      back = turned && !metro(path.locate(tram.s));
    }
    expect(served).toContain('Jar');
    expect(turned).toBe(true);
    expect(back).toBe(true);
  });
});

describe('the heights on to Jar', () => {
  const jarTrack = net.edges.flatMap((e, i) => (e.metro && !e.third ? [i] : []));
  /** The rail nearest a place, and its height. */
  const rail = (x: number, z: number) => { let best = { d: Infinity, y: NaN }; for (const i of jarTrack) { const e = net.edges[i]; e.y.forEach((y, k) => { const d = Math.hypot(e.p[2 * k] - x, e.p[2 * k + 1] - z); if (d < best.d) best = { d, y }; }); } return best; };
  it('lies on Kartverket\'s floor of the cutting, not on the coarse land', () => {
    // Kartverket's dtm1 (tools/jar.mjs): out of the Øraker tunnel, along the cutting, and at the platforms at Jar.
    for (const [x, z, y] of [[-5644.8, -912.4, 53.5], [-5774.3, -891.2, 58.2], [-5913, -913.5, 63.7], [-6067.4, -874.9, 68.1], [-6136.6, -806, 68.6]]) {
      const r = rail(x, z); expect(r.d, `${x}, ${z}`).toBeLessThan(2); expect(Math.abs(r.y - y), `${x}, ${z}: ${r.y}`).toBeLessThan(0.5);
    }
  });
  it('climbs no steeper than a tram may', () => {
    for (const i of jarTrack) { const e = net.edges[i], h = e.length / (e.y.length - 1); for (let k = 1; k < e.y.length; k++) expect(Math.abs(e.y[k] - e.y[k - 1]) / h, `edge ${i}`).toBeLessThan(0.0705); }
  });
});
