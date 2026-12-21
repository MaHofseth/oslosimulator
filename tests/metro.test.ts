import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Link, NetworkData, StopSite } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { MX3000 } from '../src/sim/drives';
import { Network, key } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { placePointSignals } from '../src/world/pointsignals';
import { layout, METRO } from '../src/world/stops/layout';
import { Tracks } from '../src/world/tracks';
import { toStation } from '../src/world/areas/majorstuen/plan';
import { Kind, LAMP } from '../src/shade/lamps';
import { Terrain } from '../src/world/terrain';
import { Cutting } from '../src/world/metro/cutting';

// The metro's own track (docs/metro-plan.md, step 3; tools/metro.mjs).
const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const network = new Network(net), third = (l: { edge: number }) => !!net.edges[l.edge].third;
const stations = net.stops.filter(third), COMMON = ['Majorstuen', 'Nationaltheatret', 'Stortinget', 'Jernbanetorget', 'Grønland', 'Tøyen'];

/** Drives the MX3000 on the autopilot in free roam from a stop, with the points as they lie, and lists the stops it serves. */
function drive(from: number, seconds: number): string[] {
  const service = new Service(network, { kind: 'free', depot: 'holtet', site: from }, 'clear', () => 0.5, MX3000), served: string[] = [];
  service.onStop = (event, _, stop) => { if (event === 'arrived' && served.at(-1) !== stop.site.name) served.push(stop.site.name); };
  for (let t = 0; t < seconds; t += 1 / 20) { autopilot(service); service.step(1 / 20); if (!third(service.path.locate(service.tram.s))) break; }
  return served;
}

/** The links of the shortest way from a stop through stations named in turn, a set for each leg, or undefined if there is none. */
function plan(from: StopSite, names: string[]): Set<number>[] | undefined {
  const legs: Set<number>[] = [], into = (q: StopSite) => (q.dir === 1 ? q.s : net.edges[q.edge].length - q.s); // metres from where the link starts
  let at: StopSite = from;
  for (const name of names) {
    const goal = stations.filter((q) => q.name === name), on = (l: Link) => goal.filter((q) => q.edge === l.edge && q.dir === l.dir);
    // Further on along the same edge, else breadth first, remembering where each link was reached from.
    let hit = on(at).filter((q) => into(q) > into(at)).sort((a, b) => into(a) - into(b))[0];
    const prev = new Map<number, Link | null>([[key(at), null]]), queue: Link[] = [at];
    while (queue.length && !hit) { const l = queue.shift()!; for (const n of network.exits(l)) if (!prev.has(key(n))) { prev.set(key(n), l); hit = on(n).sort((a, b) => into(a) - into(b))[0]; if (hit) break; queue.push(n); } }
    if (!hit) return undefined;
    const out = new Set<number>();
    for (let l: Link | null | undefined = hit; l; l = prev.get(key(l))) out.add(key(l));
    legs.push(out);
    at = hit;
  }
  return legs;
}

/** The stop of the first station from which the way through the rest is shortest: the one on the track that leads there. */
const from = (names: string[]): number => stations.filter((s) => s.name === names[0]).map((s) => ({ s, n: plan(s, names.slice(1))?.reduce((n, l) => n + l.size, 0) ?? Infinity })).sort((a, b) => a.n - b.n)[0].s.id;

/** As drive, but setting the points for the way through the stations named in turn: those of the leg it is on, as a line may pass a junction twice. */
function driveVia(from: number, names: string[], seconds: number): string[] {
  const way = plan(net.stops[from], names);
  if (!way) return [];
  const service = new Service(network, { kind: 'free', depot: 'holtet', site: from }, 'clear', () => 0.5, MX3000), served: string[] = [];
  service.onStop = (event, _, stop) => { if (event === 'arrived' && served.at(-1) !== stop.site.name) served.push(stop.site.name); };
  for (let t = 0; t < seconds && served.length <= names.length; t += 1 / 20) {
    const p = service.points;
    const leg = way[Math.min(way.length - 1, Math.max(0, served.length - 1))];
    if (p && !p.locked) { const i = p.options.findIndex((o) => leg.has(key(o))); if (i >= 0 && i !== p.chosen) service.setPoints(i); }
    autopilot(service); service.step(1 / 20);
    if (!third(service.path.locate(service.tram.s))) break;
  }
  return served;
}

describe('the metro', () => {
  it('has the stations of the shared tunnel, one stop on each track, on metro track of its own', () => {
    for (const name of COMMON) expect(stations.filter((s) => s.name === name).length, name).toBeGreaterThanOrEqual(2);
    for (const s of stations) expect(s.lines).toEqual([]); // no timetable yet
    // It hangs together with no tram track: trams never get onto it, nor it onto theirs.
    for (const e of net.edges) for (const l of [...e.next.a, ...e.next.b]) expect(!!e.third, `${l.edge}`).toBe(third(l));
  });

  it('is driven through the shared tunnel from Majorstuen to Tøyen, and back', () => {
    const into = stations.filter((s) => s.name === 'Majorstuen').find((s) => { const p = network.pose(s.edge, s.s, s.dir); return toStation(p.x + p.dx, p.z + p.dz)[0] < toStation(p.x, p.z)[0]; })!;
    expect(drive(into.id, 900).slice(0, 6)).toEqual(COMMON);
    const back = stations.filter((s) => s.name === 'Tøyen').map((s) => drive(s.id, 900)).find((d) => d.includes('Grønland'))!;
    expect(back.slice(back.indexOf('Grønland'), back.indexOf('Grønland') + 5)).toEqual([...COMMON].reverse().slice(1));
  });

  // Line 5 runs round it: Majorstuen – Forskningsparken – Nydalen – Storo – Sinsen – Tøyen – the shared tunnel – Majorstuen (no.wikipedia, 2026).
  const RING = ['Blindern', 'Forskningsparken', 'Ullevål stadion', 'Nydalen', 'Storo', 'Sinsen', 'Carl Berners plass', ...[...COMMON].reverse()];
  it('runs round the Ring, now closed, both ways', () => {
    const round = (list: string[]) => driveVia(from(list), list.slice(1), 3600);
    expect(round(['Majorstuen', ...RING])).toEqual(['Majorstuen', ...RING]);
    const back = ['Majorstuen', ...[...RING].reverse().slice(1), 'Majorstuen'];
    expect(round(back)).toEqual(back);
  });

  // And out to its ends: Vestli on Grorudbanen, by Hasle to Carl Berners plass, and Sognsvann on Sognsvannsbanen (Ruter; no.wikipedia, 2026).
  const GRORUD = ['Vestli', 'Stovner', 'Rommen', 'Romsås', 'Grorud', 'Ammerud', 'Kalbakken', 'Rødtvet', 'Veitvet', 'Linderud', 'Vollebekk', 'Risløkka', 'Økern', 'Hasle'];
  const SOGNSVANN = ['Berg', 'Tåsen', 'Østhorn', 'Holstein', 'Kringsjå', 'Sognsvann'];
  const FIVE = [...GRORUD, 'Carl Berners plass', ...[...COMMON].reverse(), ...RING, 'Blindern', 'Forskningsparken', 'Ullevål stadion', ...SOGNSVANN];
  it('is line 5 from Vestli round the Ring to Sognsvann, driven end to end both ways', () => {
    expect(FIVE.filter((n) => n === 'Majorstuen')).toHaveLength(2);
    for (const list of [FIVE, [...FIVE].reverse()]) expect(driveVia(from(list), list.slice(1), 7200)).toEqual(list);
  });

  // Line 2 west on Røabanen as far as Ekraveien, and through the shared tunnel to Tøyen (OSM's route relations; no.wikipedia, "Røabanen").
  const ROA = ['Borgen', 'Smestad', 'Makrellbekken', 'Holmen', 'Hovseter', 'Røa', 'Ekraveien'];
  const TWO = [...[...ROA].reverse(), ...COMMON];
  it('is line 2 from Ekraveien by Røa and Smestad through the shared tunnel to Tøyen, driven both ways', () => {
    for (const name of ROA) expect(stations.filter((s) => s.name === name).length, name).toBe(2);
    for (const list of [TWO, [...TWO].reverse()]) expect(driveVia(from(list), list.slice(1), 3600)).toEqual(list);
  });

  it('ends a little past Ekraveien, where a train can change ends', () => {
    // From the stop on the way out, the track goes on a little past the platform and ends; Kolsåsbanen is not laid yet, so there are no
    // points on the way (the flat crossing at Smestad is plain track).
    const left = (s: StopSite) => {
      let l: Link = { edge: s.edge, dir: s.dir }, m = s.dir === 1 ? net.edges[s.edge].length - s.to : s.from, points = 0;
      for (let n = network.exits(l); n.length; n = network.exits(l)) { points += n.length > 1 ? 1 : 0; l = n[0]; m += net.edges[l.edge].length; if (m > 2000) break; }
      return { m, points };
    };
    const out = stations.filter((s) => s.name === 'Ekraveien').map(left).filter((q) => q.m < 2000);
    expect(out).toHaveLength(1);
    expect(out[0].m).toBeGreaterThan(20);
    expect(out[0].m).toBeLessThan(300);
    expect(out[0].points).toBe(0);
    expect(stations.filter((s) => s.name === 'Smestad').map((s) => network.exits({ edge: s.edge, dir: s.dir }).length)).toEqual([1, 1]);
  });

  // The turning loop at Stortinget goes down on a slope and passes under the main tracks towards Nationaltheatret (per the user, December 2026).
  it('takes the loop at Stortinget down under the main tracks, on gentle gradients', () => {
    const stortinget = stations.find((s) => s.name === 'Stortinget')!, at = network.pose(stortinget.edge, stortinget.s);
    const pts = (i: number) => net.edges[i].y.map((y, k) => [net.edges[i].p[2 * k], net.edges[i].p[2 * k + 1], y]);
    const near = net.edges.flatMap((e, i) => (e.third && e.tunnel && pts(i).some(([x, z]) => Math.hypot(x - at.x, z - at.z) < 600) ? [i] : []));
    const crossings: { lower: number; gap: number }[] = [];
    for (const i of near) for (const j of near) {
      if (j <= i) continue;
      const P = pts(i), Q = pts(j), ends = [P[0], P.at(-1)!, Q[0], Q.at(-1)!];
      for (let a = 1; a < P.length; a++) for (let b = 1; b < Q.length; b++) {
        const [p, q, r, s] = [P[a - 1], P[a], Q[b - 1], Q[b]], ux = q[0] - p[0], uz = q[1] - p[1], vx = s[0] - r[0], vz = s[1] - r[1], den = ux * vz - uz * vx;
        if (!den) continue;
        const t = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / den, u = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / den, x = p[0] + t * ux, z = p[1] + t * uz;
        if (t < 0 || t > 1 || u < 0 || u > 1 || ends.some(([ex, ez]) => Math.hypot(ex - x, ez - z) < 15)) continue;
        const yi = p[2] + t * (q[2] - p[2]), yj = r[2] + u * (s[2] - r[2]);
        crossings.push({ lower: yi < yj ? i : j, gap: Math.abs(yi - yj) });
      }
    }
    // Both tracks of the loop under both main tracks; the floor of the upper tube (1.5 m under its rails) clears the lid of the lower (7.7 m over).
    expect(crossings.length).toBeGreaterThanOrEqual(4);
    for (const c of crossings) expect(c.gap).toBeGreaterThan(9.2);
    for (const i of new Set(crossings.map((c) => c.lower))) {
      const e = net.edges[i], h = e.length / (e.y.length - 1);
      for (let k = 1; k < e.y.length; k++) expect(Math.abs(e.y[k] - e.y[k - 1]) / h).toBeLessThan(0.05);
    }
  });

  it('leaves the trams on their lines as they were', () => {
    for (const l of net.lines) for (const d of l.dirs) expect(d.path.some(third), `${l.id} ${d.to}`).toBe(false);
    // The trams' track comes first in network.json, so nothing of theirs got a new number.
    const first = net.edges.findIndex((e) => e.third);
    expect(first).toBeGreaterThan(0);
    expect(net.edges.slice(first).every((e) => e.third)).toBe(true);
    expect(net.stops.slice(0, net.stops.findIndex(third)).some(third)).toBe(false);
    expect(net.signals.some(third)).toBe(false); // no traffic lights down there
  });

  it('has points where the lines part, each with a point signal', () => {
    const links = net.edges.flatMap((e, edge) => (e.third ? [{ edge, dir: 1 }, { edge, dir: -1 }] as Link[] : []));
    const facing = links.filter((l) => network.exits(l).length > 1), signals = placePointSignals(network);
    expect(facing.length).toBeGreaterThanOrEqual(6);
    for (const l of facing) expect(signals.filter((s) => s.approach.edge === l.edge && s.approach.dir === l.dir).length, `${l.edge}`).toBe(1);
  });

  it('has platforms as high as the train floor, or those of the scenery at Majorstuen, Storo and Forskningsparken', () => {
    const platforms = layout(net);
    for (const s of stations) {
      expect(s.to - s.from, s.name).toBeGreaterThan(50);
      if (s.own) { expect(['Majorstuen', 'Storo', 'Forskningsparken']).toContain(s.name); continue; }
      const p = platforms.find((q) => q.site === s)!;
      expect(p, s.name).toBeDefined();
      expect(p.length).toBeGreaterThan(50);
      for (const run of p.runs) for (const q of run) { expect(q.h).toBe(METRO.rise); expect(q.e).toBeGreaterThanOrEqual(METRO.edge); }
      if (net.edges[s.edge].tunnel) expect(s.shelter, s.name).toBeUndefined();
    }
  });

  it('has a lit hall at each station underground', () => {
    const tracks = new Tracks(net), size = net.chunkSize, near = { road: () => false, building: () => false, height: () => -100 };
    const built = new Map<string, number[]>();
    for (const s of stations.filter((q) => net.edges[q.edge].tunnel)) {
      const m = network.pose(s.edge, (s.from + s.to) / 2), lit: number[] = [];
      // A hall may reach over into the next chunk.
      for (const key of new Set([-40, 40].flatMap((a) => [-40, 40].map((b) => `${Math.floor((m.x + a) / size)}_${Math.floor((m.z + b) / size)}`)))) {
        const [i, j] = key.split('_').map(Number);
        if (!built.has(key)) built.set(key, tracks.build(key, i * size, j * size, near).lamps);
        const lamps = built.get(key)!;
        for (let k = 0; k < lamps.length; k += LAMP) if (lamps[k + 5] === Kind.tunnel && Math.hypot(lamps[k] - m.x, lamps[k + 2] - m.z) < 40) lit.push(k);
      }
      expect(lit.length, s.name).toBeGreaterThanOrEqual(4);
    }
  });

  it('has its tunnels under the ground, but by their portals, by the trams and under houses of their own', async () => {
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
    const terrain = new Terrain(net, '');
    try { for (const k of net.chunks) await terrain.load(k); } finally { globalThis.fetch = real; }
    // Track in the open, and the trams' track: the ground there is theirs (COVER in tools/world.mjs).
    const grid = new Map<string, [number, number, boolean][]>(), cell = (x: number, z: number) => `${Math.floor(x / 30)},${Math.floor(z / 30)}`;
    for (const e of net.edges) if (!e.tunnel || !e.third) for (let k = 0; k < e.y.length; k++) { const c = cell(e.p[2 * k], e.p[2 * k + 1]); if (!grid.has(c)) grid.set(c, []); grid.get(c)!.push([e.p[2 * k], e.p[2 * k + 1], !!e.third]); }
    // And the houses of their own, which stand on the ground they were made for.
    const houses = (net.landmarks ?? []).map(({ p }) => { const xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2); return [Math.min(...xs) - 35, Math.min(...zs) - 35, Math.max(...xs) + 35, Math.max(...zs) + 35]; });
    const away = (x: number, z: number) => !houses.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1) && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => (grid.get(cell(x + a * 30, z + b * 30)) ?? []).every(([px, pz, metro]) => Math.hypot(px - x, pz - z) > (metro ? 25 : 30))));
    const bare: string[] = [];
    let seen = 0;
    net.edges.forEach((e, i) => {
      if (!e.third || !e.tunnel) return;
      for (let k = 0; k < e.y.length; k += 3) {
        const x = e.p[2 * k], z = e.p[2 * k + 1], g = terrain.drawn(x, z);
        if (g === undefined || !away(x, z)) continue;
        seen++;
        if (g - e.y[k] < 6.9) bare.push(`${i} ${x.toFixed(0)},${z.toFixed(0)}: ${(g - e.y[k]).toFixed(1)} m`); // the lid of the tube, LID in src/world/tracks.ts
      }
    });
    expect(seen).toBeGreaterThan(4000);
    expect(bare).toEqual([]);
  });

  it('goes into its tunnels through portals, at Majorstuen where the station has its own', () => {
    const portals = net.edges.flatMap((e, i) => (e.third && e.tunnel ? (['a', 'b'] as const).filter((end) => e.next[end].some((l) => !net.edges[l.edge].tunnel)).map((end) => ({ i, end })) : []));
    expect(portals.length).toBeGreaterThanOrEqual(6);
    const at = portals.map(({ i, end }) => { const e = net.edges[i], k = end === 'a' ? 0 : e.y.length - 1; return toStation(e.p[k * 2], e.p[k * 2 + 1]); });
    expect(at.filter(([s, d]) => Math.abs(s) < 15 && Math.abs(d) < 8)).toHaveLength(2);
    // The track there is the scenery's, and its rails lie as high as the station's.
    for (const s of stations.filter((q) => q.name === 'Majorstuen')) { const e = net.edges[s.edge]; expect(e.own?.length).toBeGreaterThan(0); }
  });
});

describe('Røabanen in its cutting', () => {
  // From the portal at Volvat out past Smestad the track lies some metres under the land beside it, between walls, with no road over it
  // but on a bridge (CUTTING in tools/metro.mjs, src/world/metro/cutting.ts).
  const cutting = new Cutting(net), sections = [...cutting.sections.values()].flat();
  const portal = net.edges.flatMap((e) => (e.third && e.tunnel ? (['a', 'b'] as const).filter((end) => e.next[end].some((l) => net.edges[l.edge].cut)).map((end) => net.nodes[e[end]]) : []));
  const smestad = net.stops.filter((s) => s.name === 'Smestad' && s.outline).flatMap((s) => s.outline!.filter((_, i) => i % 2 === 0).map((x, i) => [x, s.outline![i * 2 + 1]]));
  const far = smestad.sort((a, b) => a[0] - b[0])[0];
  /** How far a place is on the way from the portal at Volvat to the far end of the platforms at Smestad, 0 to 1. */
  const along = (x: number, z: number) => { const p = { x: (portal[0].x + portal[1].x) / 2, z: (portal[0].z + portal[1].z) / 2 }, ux = far[0] - p.x, uz = far[1] - p.z; return ((x - p.x) * ux + (z - p.z) * uz) / (ux * ux + uz * uz); };
  const stretch = sections.filter((q) => along(q.x, q.z) >= 0 && along(q.x, q.z) <= 1);
  const chunks = new Map<string, { roads: { t: string; w: number; p: number[] }[] }>();
  for (const k of net.chunks) { const [i, j] = k.split('_').map(Number); if (i >= -7 && i <= -2 && j >= -6 && j <= -3) chunks.set(k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8'))); }

  it('runs from the portal at Volvat to past Smestad, with Borgen and Smestad in it', () => {
    expect(portal).toHaveLength(2); // one for each track
    expect(stretch.length).toBeGreaterThan(1000); // both tracks, two metres apart
    for (const name of ['Borgen', 'Smestad']) {
      const stops = net.stops.filter((s) => s.name === name && net.edges[s.edge].third);
      expect(stops.length).toBeGreaterThanOrEqual(2);
      for (const s of stops) {
        const e = net.edges[s.edge], step = e.length / (e.y.length - 1), cut = e.cut ?? [];
        for (let at = s.from; at <= s.to; at += step) { const k = Math.round(at / step); expect(cut.some((_, i) => i % 2 === 0 && k >= cut[i] && k <= cut[i + 1]), `${name} at ${at.toFixed(0)} m`).toBe(true); }
      }
    }
  });

  it('has a wall on both sides all along', () => {
    const open: string[] = [];
    for (const q of stretch) for (const side of [-1, 1] as const) {
      if (side < 0 ? q.wl : q.wr) continue;
      // The other track of the two shares the cutting on this side: the wall is on its far side.
      const reach = side < 0 ? q.l : q.r, [x, z] = [q.x - q.dz * side * reach * 2, q.z + q.dx * side * reach * 2], other = sections.find((o) => o.edge !== q.edge && Math.hypot(o.x - x, o.z - z) < 1.6);
      if (!other || !(side * (other.dz * q.dz + other.dx * q.dx) > 0 ? other.wr : other.wl)) open.push(`${q.x.toFixed(0)},${q.z.toFixed(0)} ${side < 0 ? 'left' : 'right'}`);
    }
    expect(open).toEqual([]);
  });

  it('lies at least 3.5 m under the land just outside its walls', async () => {
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
    const terrain = new Terrain(net, '');
    try { for (const k of chunks.keys()) await terrain.load(k); } finally { globalThis.fetch = real; }
    const shallow: string[] = [];
    let walls = 0;
    for (const q of stretch) for (const side of [-1, 1] as const) {
      if (!(side < 0 ? q.wl : q.wr) || cutting.bridged(q.x, q.z, -2)) continue;
      const o = side * ((side < 0 ? q.l : q.r) + 1), g = terrain.drawn(q.x - q.dz * o, q.z + q.dx * o);
      if (g === undefined) continue;
      walls++;
      if (g - q.y < 3.5) shallow.push(`${q.x.toFixed(0)},${q.z.toFixed(0)}: ${(g - q.y).toFixed(1)} m`);
    }
    expect(walls).toBeGreaterThan(1000);
    expect(shallow).toEqual([]);
    // And the roads over it are high enough for the trains to pass under their bridges.
    const low = cutting.bridges.flatMap((b) => {
      const q = sections.filter((o) => Math.hypot(o.x - b.x, o.z - b.z) < b.w / 2 + 3), g = terrain.drawn(b.x, b.z)!;
      return q.length && g - Math.max(...q.map((o) => o.y)) < 4.4 ? [`${b.x},${b.z}: ${(g - Math.max(...q.map((o) => o.y))).toFixed(1)} m`] : [];
    });
    expect(low).toEqual([]);
  });

  it('has no street in it, and no path across it, but on a bridge', () => {
    // Paths along the platforms are the platforms', drawn by stops/; a path that crosses a track, or any street at all, is on a bridge.
    const tracks = sections.map((q) => q.edge).filter((e, i, all) => all.indexOf(e) === i).map((e) => net.edges[e].p);
    const across = (ax: number, az: number, bx: number, bz: number) => tracks.some((p) => {
      for (let i = 2; i < p.length; i += 2) {
        const cx = p[i - 2], cz = p[i - 1], ux = bx - ax, uz = bz - az, vx = p[i] - cx, vz = p[i + 1] - cz, d = ux * vz - uz * vx;
        if (Math.abs(d) < 1e-9) continue;
        const t = ((cx - ax) * vz - (cz - az) * vx) / d, u = ((cx - ax) * uz - (cz - az) * ux) / d;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
      }
      return false;
    });
    const level: string[] = [];
    let bridged = 0;
    for (const c of chunks.values()) for (const r of c.roads) for (let i = 2; i < r.p.length; i += 2) {
      const ax = r.p[i - 2], az = r.p[i - 1], n = Math.ceil(Math.hypot(r.p[i] - ax, r.p[i + 1] - az));
      for (let k = 1; k <= n; k++) {
        const x0 = ax + ((r.p[i] - ax) * (k - 1)) / n, z0 = az + ((r.p[i + 1] - az) * (k - 1)) / n, x = ax + ((r.p[i] - ax) * k) / n, z = az + ((r.p[i + 1] - az) * k) / n;
        if (!cutting.within(x, z) || !(r.t === 'r' || across(x0, z0, x, z))) continue;
        if (cutting.bridged(x, z)) bridged++; else level.push(`${r.t} ${x.toFixed(0)},${z.toFixed(0)}`);
      }
    }
    expect(bridged).toBeGreaterThan(10);
    expect(level).toEqual([]);
    // Each bridge spans a track in the cutting, with room under it.
    for (const b of cutting.bridges) {
      const q = cutting.within(b.x, b.z) ?? sections.find((o) => Math.hypot(o.x - b.x, o.z - b.z) < b.w / 2 + 3);
      expect(q, `${b.x},${b.z}`).toBeDefined();
    }
  });
});
