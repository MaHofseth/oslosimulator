import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Link, NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { MX3000 } from '../src/sim/drives';
import { governed, MetroBlocks, metroBlocks } from '../src/sim/metroblocks';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { Index2d } from '../src/world/index2d';
import { placeLineSignals } from '../src/world/linesignals';
import { metroPost, placeMetroSignals } from '../src/world/metro/signals';
import { onPlatform, placePointSignals, toTrack } from '../src/world/pointsignals';
import { layout } from '../src/world/stops/layout';
import { beside, platformPoints, Tracks } from '../src/world/tracks';

const REAL = 'public/map/network.json', hasMap = existsSync(REAL);

describe.skipIf(!hasMap)('the metro\'s signals', () => {
  const network = hasMap ? new Network(JSON.parse(readFileSync(REAL, 'utf8')) as NetworkData) : undefined!;
  const blocks = hasMap ? metroBlocks(network) : undefined!, { edges, stops } = hasMap ? network.data : ({} as NetworkData);
  const at = (i: number) => { const g = blocks.signals[i]; return network.pose(g.link.edge, g.s, g.link.dir); };
  /** Metres from a place on to a signal that governs the way it faces; else why there is none within `most` metres: the way splits, the track ends, or it is too far. */
  const toSignal = (start: Link, s: number, most: number): number | 'split' | 'end' | 'far' => {
    let link = start, from = s, gone = 0;
    for (let k = 0; k < 200; k++) {
      const g = blocks.signalsOn(link).find((x) => (x.s - from) * link.dir >= 0);
      if (g) return gone + Math.abs(g.s - from);
      gone += link.dir === 1 ? network.edge(link).length - from : from;
      if (gone > most) return 'far';
      const on = network.exits(link).filter((l) => network.edge(l).third), ours = on.filter((l) => governed(network, l));
      const next = ours.length === 1 ? ours[0] : on.length === 1 ? on[0] : undefined;
      if (!next) return on.length ? 'split' : 'end';
      link = next; from = link.dir === 1 ? 0 : network.edge(link).length;
    }
    return 'far';
  };

  it('stand past every platform, before points and on long stretches, on the metro\'s own track only', () => {
    const kinds = { exit: 0, points: 0, block: 0 };
    for (const g of blocks.signals) { kinds[g.kind]++; expect(governed(network, g.link)).toBe(true); }
    expect(kinds.exit).toBeGreaterThan(75); expect(kinds.points).toBeGreaterThan(30);
    const missing: string[] = [];
    for (const st of stops) {
      if (!edges[st.edge].third) continue;
      const end = network.exits(st).length === 0 && (st.dir === 1 ? edges[st.edge].length - st.s : st.s) < 60; // at the buffers there is nowhere to go
      const d = toSignal({ edge: st.edge, dir: st.dir }, st.s, 70);
      if (!end && (typeof d !== 'number' || d < 5 || d > 70)) missing.push(`${st.name} (${st.id}) ${d}`);
    }
    expect(missing).toEqual([]);
    // Points where the track splits have a signal before them.
    const bare: string[] = [];
    edges.forEach((_, edge) => {
      for (const dir of [1, -1] as const) {
        const l = { edge, dir };
        if (!governed(network, l) || network.exits(l).filter((n) => governed(network, n)).length < 2) continue;
        let found = false;
        for (const g of blocks.signals) {
          const p = network.exit(l), q = at(blocks.signals.indexOf(g)), d = Math.hypot(p.x - q.x, p.z - q.z);
          if (d >= 5 && d <= 320 && (p.x - q.x) * q.dx + (p.z - q.z) * q.dz > 0 && Math.abs(p.y - q.y) < 4) { found = true; break; }
        }
        if (!found) bare.push(`${network.exit(l).x.toFixed(0)}, ${network.exit(l).z.toFixed(0)}`);
      }
    });
    expect(bare).toEqual([]);
    // Nowhere does a train run more than 1.7 km to the next signal.
    const far = blocks.signals.filter((g) => toSignal(g.link, g.s + 0.6 * g.link.dir, 1700) === 'far').map((g) => `${g.kind} ${g.name}`);
    expect(far).toEqual([]);
    // No two are on top of each other, and no block is so short that a train could lie across it unseen.
    for (const g of blocks.signals) expect(g.spans.reduce((a, p) => a + p.to - p.from, 0), g.name).toBeGreaterThan(60);
  });

  it('stand plainly before the points that come soon after a platform, wherever the platform leaves 10 m for it', () => {
    /** Metres from a place on to where the track next splits or joins, as far as 40 m. */
    const toPoints = (start: Link, s: number) => {
      let link = start, on = (link.dir === 1 ? network.edge(link).length - s : s);
      for (let k = 0; k < 10 && on < 40; k++) {
        const next = network.exits(link).filter((n) => governed(network, n));
        if (next.length !== 1 || network.exits({ edge: next[0].edge, dir: -next[0].dir as 1 | -1 }).filter((n) => governed(network, { edge: n.edge, dir: -n.dir as 1 | -1 })).length !== 1) return on;
        link = next[0]; on += network.edge(link).length;
      }
      return Infinity;
    };
    const tight: string[] = [];
    for (const st of stops) {
      if (!governed(network, st)) continue;
      const room = toPoints({ edge: st.edge, dir: st.dir }, st.s), g = blocks.signals.find((x) => x.kind === 'exit' && x.link.edge === st.edge && x.link.dir === st.dir && (x.s - st.s) * st.dir > 0 && (x.s - st.s) * st.dir < 25);
      if (room >= 40 || !g || network.exits(st).length === 0) continue;
      const before = toPoints(g.link, g.s);
      if (room >= 10) { expect(before, st.name).toBeGreaterThanOrEqual(5); expect(Math.abs(g.s - st.s), st.name).toBeGreaterThanOrEqual(5); } else tight.push(`${st.name} ${room.toFixed(1)}`);
    }
    // Where there is less, the signal stands just before the points: Jernbanetorget westbound, 9.96 m from the marker to them.
    expect(tight.length).toBeLessThanOrEqual(1);
  });

  it('show stop while a train is in the block ahead, and clear when it has gone', () => {
    const b = new MetroBlocks(network), i = b.signals.findIndex((g) => g.kind === 'exit' && g.name === 'Nydalen'), g = b.signals[i];
    expect(b.aspect(i)).toBe('clear');
    const inside = g.spans[0], s = (inside.from + inside.to) / 2;
    b.occupy([{ link: { edge: inside.edge, dir: 1 }, s }]);
    expect(b.aspect(i)).toBe('stop');
    expect(b.signals.filter((_, k) => b.aspect(k) === 'stop').length).toBeLessThanOrEqual(3); // where blocks meet at points, a few at most
    // A train just short of the signal holds the block behind it, not the one ahead.
    b.occupy([{ link: g.link, s: g.s - 3 * g.link.dir }]);
    expect(b.aspect(i)).toBe('clear');
    b.occupy([]);
    expect(b.aspect(i)).toBe('clear');
  });

  it('stop an MX3000 that the autopilot drives, and let it go when the block is clear', () => {
    const site = stops.find((s) => s.name === 'Nydalen' && edges[s.edge].third)!;
    const service = new Service(network, { kind: 'free', depot: 'grefsen', site: site.id }, 'clear', () => 0.5, MX3000), { tram, path } = service;
    const first = path.metro.find((m) => m.s > tram.s)!, g = blocks.signals[first.index];
    expect(first.s - tram.s).toBeGreaterThan(5); expect(first.s - tram.s).toBeLessThan(40);
    blocks.occupy([{ link: { edge: g.spans[0].edge, dir: 1 }, s: (g.spans[0].from + g.spans[0].to) / 2 }]);
    expect(service.nextSignal).toMatchObject({ aspect: 'stop', index: -1 - first.index });
    for (let t = 0; t < 120; t += 1 / 20) { autopilot(service); service.step(1 / 20); }
    expect(tram.v).toBe(0);
    expect(tram.s).toBeLessThan(first.s);
    expect(first.s - tram.s).toBeLessThan(6);
    blocks.occupy([]);
    for (let t = 0; t < 60 && tram.s < first.s + 100; t += 1 / 20) { autopilot(service); service.step(1 / 20); }
    expect(tram.s).toBeGreaterThan(first.s + 100);
    expect(service.redsPassed).toBe(0);
    expect(tram.emergency).toBe(false);
  });

  it('stop a train that is driven past one at stop, and cost points', () => {
    const site = stops.find((s) => s.name === 'Ullevål stadion' && edges[s.edge].third)!;
    const service = new Service(network, { kind: 'free', depot: 'grefsen', site: site.id }, 'clear', () => 0.5, MX3000), { tram, path } = service;
    const first = path.metro.find((m) => m.s > tram.s)!, g = blocks.signals[first.index];
    blocks.occupy([{ link: { edge: g.spans[0].edge, dir: 1 }, s: (g.spans[0].from + g.spans[0].to) / 2 }]);
    const score = service.score;
    tram.setNotch(5);
    for (let t = 0; t < 60 && tram.s < first.s + 1; t += 1 / 20) service.step(1 / 20);
    expect(service.redsPassed).toBe(1);
    expect(service.score).toBe(score - 50);
    expect(tram.emergency).toBe(true);
    blocks.occupy([]);
  });

  it('stand clear of the trains, off the platforms, apart from the other signals and the speed boards, and are light', () => {
    const posts = placeMetroSignals(network), gap = toTrack(network), platform = onPlatform(network);
    expect(posts.length).toBeGreaterThan(blocks.signals.length - 3); // all but where there is no room at all
    expect(posts.filter((p) => gap(p.x, p.z, p.y) < 1.7).length).toBe(0);
    expect(posts.filter((p) => platform(p.x, p.z, p.y)).length).toBeLessThan(4);
    const others = [...placePointSignals(network), ...placeLineSignals(network)];
    for (const p of posts) for (const o of others) expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeGreaterThan(0.79);
    // The speed boards, where tracks.ts puts them in the chunks the signals stand in.
    const size = network.data.chunkSize, keys = new Set(posts.map((p) => `${Math.floor(p.x / size)}_${Math.floor(p.z / size)}`));
    const platforms = layout(network.data), tracks = new Tracks(network.data, others.flatMap((s) => [s.x, s.z]), platformPoints(platforms)), found: [number, number][] = [];
    type Spot = { p: Parameters<typeof beside>[0]; side: number } | undefined;
    const open = tracks as unknown as { spot(...a: unknown[]): Spot }, spot = open.spot.bind(tracks);
    open.spot = (...a) => { const s = spot(...a); if (s) { const [x, , z] = beside(s.p, s.side); found.push([x, z]); } return s; };
    for (const key of keys) {
      if (!network.data.chunks.includes(key)) continue;
      const [i, j] = key.split('_').map(Number), index = new Index2d(JSON.parse(readFileSync(`public/map/chunks/${key}.json`, 'utf8')));
      tracks.build(key, i * size, j * size, { road: (x, z) => index.road(x, z), building: (x, z, least) => index.building(x, z, least), height: () => 0 });
    }
    expect(found.length).toBeGreaterThan(50);
    const crowded = posts.filter((p) => found.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 0.6));
    expect(crowded.map((p) => `${p.x.toFixed(0)}, ${p.z.toFixed(0)}`)).toEqual([]);
    const g = metroPost(), triangles = g.attributes.position.count / 3;
    expect(triangles).toBeLessThan(260);
  });
});
