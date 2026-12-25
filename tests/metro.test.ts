import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Link, NetworkData, StopSite } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { MX3000 } from '../src/sim/drives';
import { Network, key } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { metroLines } from '../src/sim/metrolines';
import { placePointSignals } from '../src/world/pointsignals';
import { layout, METRO } from '../src/world/stops/layout';
import { Tracks } from '../src/world/tracks';
import { toStation } from '../src/world/areas/majorstuen/plan';
import { Kind, LAMP } from '../src/shade/lamps';
import { Terrain } from '../src/world/terrain';
import { Cutting } from '../src/world/metro/cutting';
import { trees } from '../src/world/trees';
import { UNDERS } from '../src/world/metro/bridges/survey';

// The metro's own track (docs/metro-plan.md, step 3; tools/metro.mjs).
const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const network = new Network(net), third = (l: { edge: number }) => !!net.edges[l.edge].third;
const stations = net.stops.filter(third), COMMON = ['Majorstuen', 'Nationaltheatret', 'Stortinget', 'Jernbanetorget', 'Grønland', 'Tøyen'];

/** The places along each sample of an edge: x, z and the height of its rails. */
const points = (i: number) => net.edges[i].y.map((y, k) => [net.edges[i].p[2 * k], net.edges[i].p[2 * k + 1], y]);
/** Where two of these edges cross in plan, away from the points where they part: the lower one, where, and how far apart their rails lie. */
function crossings(edges: number[]): { lower: number; x: number; z: number; gap: number }[] {
  const out: { lower: number; x: number; z: number; gap: number }[] = [];
  const box = new Map(edges.map((i) => { const P = points(i), xs = P.map((p) => p[0]), zs = P.map((p) => p[1]); return [i, [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]]; }));
  for (const i of edges) for (const j of edges) {
    const [A, B] = [box.get(i)!, box.get(j)!];
    if (j <= i || A[0] > B[2] || B[0] > A[2] || A[1] > B[3] || B[1] > A[3]) continue;
    const P = points(i), Q = points(j), ends = [P[0], P.at(-1)!, Q[0], Q.at(-1)!];
    for (let a = 1; a < P.length; a++) for (let b = 1; b < Q.length; b++) {
      const [p, q, r, s] = [P[a - 1], P[a], Q[b - 1], Q[b]], ux = q[0] - p[0], uz = q[1] - p[1], vx = s[0] - r[0], vz = s[1] - r[1], den = ux * vz - uz * vx;
      if (!den) continue;
      const t = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / den, u = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / den, x = p[0] + t * ux, z = p[1] + t * uz;
      if (t < 0 || t > 1 || u < 0 || u > 1 || ends.some(([ex, ez]) => Math.hypot(ex - x, ez - z) < 15)) continue;
      const yi = p[2] + t * (q[2] - p[2]), yj = r[2] + u * (s[2] - r[2]);
      out.push({ lower: yi < yj ? i : j, x, z, gap: Math.abs(yi - yj) });
    }
  }
  return out;
}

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

/** Where trams and trains come to points that the signals set: at Bekkestua, at both ends of the trams' stop at Jar, and where the link from Øraker comes in. */
const LED = [[-7534, 21], [-7499, -7], [-6277, -665], [-6274, -662], [-6188, -759], [-6184, -756], [-5729, -901], [-5729, -897]];

describe('the metro', () => {
  it('has the stations of the shared tunnel, one stop on each track, on metro track of its own', () => {
    for (const name of COMMON) expect(stations.filter((s) => s.name === name).length, name).toBeGreaterThanOrEqual(2);
    for (const s of stations) expect(s.lines).toEqual([]); // no timetable yet
    // It hangs together with no tram track: trams never get onto it, nor it onto theirs, but on Kolsåsbanen between Jar and
    // Bekkestua, where the trams have their link from Øraker, their stop and their last tracks (tests/metrowest.test.ts has every such place).
    for (const e of net.edges) for (const end of ['a', 'b'] as const) for (const l of e.next[end]) {
      const n = net.nodes[e[end]], jar = n.x < -5720 && n.x > -7540 && !!(e.third ? net.edges[l.edge] : e).metro;
      if (!jar) expect(!!e.third, `${l.edge}`).toBe(third(l));
    }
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

  it('goes on past Ekraveien to Østerås, and parts at Smestad for Kolsåsbanen', () => {
    // Line 2 to its end, and line 3's branch: tests/metrowest.test.ts has the rest.
    const west = ['Ekraveien', 'Eiksmarka', 'Lijordet', 'Østerås'];
    expect(driveVia(from(west), west.slice(1), 1800)).toEqual(west);
    const out = stations.filter((s) => s.name === 'Smestad').map((s) => { let l: Link = { edge: s.edge, dir: s.dir }, n = network.exits(l); for (let k = 0; k < 4 && n.length === 1; k++) { l = n[0]; n = network.exits(l); } return n.length; });
    expect(out).toContain(2);
  });

  // The turning loop at Stortinget goes down on a slope and passes under the main tracks towards Nationaltheatret (per the user, December 2026).
  it('takes the loop at Stortinget down under the main tracks, on gentle gradients', () => {
    const stortinget = stations.find((s) => s.name === 'Stortinget')!, at = network.pose(stortinget.edge, stortinget.s);
    const near = net.edges.flatMap((e, i) => (e.third && e.tunnel && points(i).some(([x, z]) => Math.hypot(x - at.x, z - at.z) < 600) ? [i] : []));
    const found = crossings(near);
    // Both tracks of the loop under both main tracks; the floor of the upper tube (1.5 m under its rails) clears the lid of the lower (7.7 m over).
    expect(found.length).toBeGreaterThanOrEqual(4);
    for (const c of found) expect(c.gap).toBeGreaterThan(9.2);
    for (const i of new Set(found.map((c) => c.lower))) {
      const e = net.edges[i], h = e.length / (e.y.length - 1);
      for (let k = 1; k < e.y.length; k++) expect(Math.abs(e.y[k] - e.y[k - 1]) / h).toBeLessThan(0.05);
    }
  });

  // OSM's layers: the Ring goes under Grorudbanen north of Carl Berners plass, and Lørenbanen under the Ring where it leaves it, both close
  // by their junctions, with Løren laid lower than the land over it would have it (LEVEL in tools/metro.mjs).
  it('has no tunnel through another anywhere: each crossing under clears the tube over it, on the metro\'s gradients', () => {
    const found = crossings(net.edges.flatMap((e, i) => (e.third && e.tunnel ? [i] : [])));
    for (const c of found) expect(c.gap, `${Math.round(c.x)}, ${Math.round(c.z)}`).toBeGreaterThan(9.2);
    const main = found.filter((c) => c.x > 2000);
    expect(main.length).toBeGreaterThanOrEqual(4);
    expect(main.some((c) => Math.hypot(c.x - 3100, c.z + 1075) < 50)).toBe(true);
    expect(main.some((c) => Math.hypot(c.x - 3250, c.z + 1435) < 50)).toBe(true);
    // No steeper than 7 % over 10 m, the gradient the heights are solved to, as far as the ways down to them and to Løren reach.
    const loren = stations.filter((s) => s.name === 'Løren'), spots = [...main, ...loren.map((s) => network.pose(s.edge, s.s))];
    let checked = 0;
    net.edges.forEach((e, i) => {
      if (!e.third || !e.tunnel) return;
      const h = e.length / (e.y.length - 1), w = Math.max(1, Math.round(10 / h));
      for (let k = w; k < e.y.length; k++) {
        if (!spots.some((c) => Math.hypot(e.p[2 * k] - c.x, e.p[2 * k + 1] - c.z) < 450)) continue;
        expect(Math.abs(e.y[k] - e.y[k - w]) / (w * h), `edge ${i}`).toBeLessThan(0.0705);
        checked++;
      }
    });
    expect(checked).toBeGreaterThan(2000);
    // Løren's platforms level, and both at one height.
    expect(loren).toHaveLength(2);
    const heights = loren.flatMap((s) => { const e = net.edges[s.edge], h = e.length / (e.y.length - 1); return e.y.filter((_, k) => k * h >= s.from && k * h <= s.to); });
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.5);
  });

  it('is run on lines 2 and 5 the way each piece of its track is driven, and the same way from one set of points to the next', () => {
    for (const l of metroLines(net)) for (const d of l.dirs) for (const k of d.path) {
      const way = net.edges[k.edge].way;
      expect(way === 0 || way === k.dir, `line ${l.id} to ${d.to}: edge ${k.edge}`).toBe(true);
    }
    // Where two pieces of the metro's track meet and nothing else, a train runs out of one into the other: not both towards it, nor both away.
    const at = new Map<number, number[]>();
    net.edges.forEach((e, i) => { if (e.third) for (const n of [e.a, e.b]) at.set(n, [...(at.get(n) ?? []), i]); });
    for (const [n, list] of at) {
      if (list.length !== 2 || list[0] === list[1]) continue;
      const out = list.map((i) => (n === net.edges[i].a ? 1 : -1) * net.edges[i].way);
      if (out[0] && out[1]) expect(out[0] + out[1], `node ${n}: edges ${list}`).toBe(0);
    }
  });

  it('leaves the trams on their lines as they were', () => {
    // Line 13 alone runs on the metro's track, beyond Øraker to Bekkestua, and only where it has the trams' wire over it (tests/bekkestua.test.ts).
    for (const l of net.lines) for (const d of l.dirs) { const on = d.path.filter(third); expect(on.length > 0, `${l.id} ${d.to}`).toBe(l.id === '13'); expect(on.every((q) => net.edges[q.edge].wire), `${l.id} ${d.to}`).toBe(true); }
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
    // But none where the signals lead trams off to their own stop at Jar and their own tracks at Bekkestua, and nobody sets the points.
    const led = facing.filter((l) => network.led(l, false) !== undefined || network.berths(l));
    expect(led.map((l) => { const e = net.edges[l.edge], k = l.dir === 1 ? e.y.length - 1 : 0; return [Math.round(e.p[2 * k]), Math.round(e.p[2 * k + 1])]; }).sort((a, b) => a[0] - b[0])).toEqual(LED);
    for (const l of facing) expect(signals.filter((s) => s.approach.edge === l.edge && s.approach.dir === l.dir).length, `${l.edge}`).toBe(led.includes(l) ? 0 : 1);
  });

  it('has platforms as high as the train floor, or those of the scenery at Majorstuen, Storo, Forskningsparken and Røa', () => {
    const platforms = layout(net);
    for (const s of stations) {
      expect(s.to - s.from, s.name).toBeGreaterThan(50);
      if (s.own) { expect(['Majorstuen', 'Storo', 'Forskningsparken', 'Røa']).toContain(s.name); continue; }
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

describe('Røabanen on Kartverket\'s ground', () => {
  // From the portal at Volvat out past Hovseter the rails lie on Kartverket's floor of the real line, the land beside is Kartverket's, walls
  // stand where the real cutting is deep, roads cross over on bridges and two footways under the track (tools/roabanen.mjs, CUTTING in
  // tools/metro.mjs, src/world/metro/cutting.ts). Only Røabanen's own track counts here: other lines may have cuttings of their own.
  // Kolsåsbanen, which leaves it at Smestad (-2884,-2348) to the south-west, has tests of its own (tests/metrowest.test.ts).
  const kolsas = (x: number, z: number) => x < -2889 && z > -2348 + 0.2 * (-2884 - x);
  // Holmenkollbanen north of Frøen, which has level crossings with barriers of its own (tests/lines14.test.ts): Røabanen comes no further east than its portal at Volvat (-1411,-1645).
  const holmenkoll = (x: number, z: number) => x > -1400 && z < -1900;
  const mine = new Set(net.edges.flatMap((e, i) => (e.third && e.p.some((v, k) => k % 2 === 0 && v < -1300 && v > -4450 && e.p[k + 1] < -1550 && e.p[k + 1] > -3250 && !kolsas(v, e.p[k + 1]) && !holmenkoll(v, e.p[k + 1])) ? [i] : [])));
  const cutting = new Cutting(net), sections = [...cutting.sections.entries()].filter(([e]) => mine.has(e)).flatMap(([, l]) => l);
  const portal = net.edges.flatMap((e, i) => (mine.has(i) && e.tunnel ? (['a', 'b'] as const).filter((end) => e.next[end].some((l) => net.edges[l.edge].cut)).map((end) => net.nodes[e[end]]) : []));
  const chunks = new Map<string, { roads: { t: string; w: number; p: number[] }[]; buildings: { p: number[] }[]; trees: number[] }>();
  for (const k of net.chunks) { const [i, j] = k.split('_').map(Number); if (i >= -9 && i <= -2 && j >= -7 && j <= -3) chunks.set(k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8'))); }
  /** The rail nearest a place on Røabanen's track in the open. */
  const rail = (x: number, z: number) => { let best = { d: Infinity, y: NaN }; for (const i of mine) { const e = net.edges[i]; if (e.tunnel) continue; e.y.forEach((y, k) => { const d = Math.hypot(e.p[2 * k] - x, e.p[2 * k + 1] - z); if (d < best.d) best = { d, y }; }); } return best; };
  const drawn = async () => {
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
    const terrain = new Terrain(net, '');
    try { for (const k of chunks.keys()) await terrain.load(k); } finally { globalThis.fetch = real; }
    return terrain;
  };

  it('lies on Kartverket\'s floor of the real line, from the portal at Volvat past Hovseter', () => {
    expect(portal).toHaveLength(2); // one for each track
    // Kartverket's dtm1 (December 2026) along the line every 100 m, away from the bridges, whose decks it leaves out.
    const FLOOR = [[-1436.8, -1661.5, 53.88], [-1528.1, -1701.7, 55.41], [-1620.5, -1739.5, 55.61], [-1715.1, -1774.5, 55.11], [-1811.2, -1798.6, 53.56], [-1999.2, -1864.9, 54.03], [-2089.8, -1909.1, 57.23], [-2179.6, -1952.6, 57.6], [-2270.2, -1996.8, 59.91], [-2358.9, -2042, 61.97], [-2448.5, -2086.2, 62.56], [-2614.4, -2190.5, 67.75], [-2757.6, -2322.9, 77.71], [-2855.8, -2340.3, 82.12], [-2945.2, -2381.4, 87.05], [-3001.1, -2464.5, 92.29], [-3041.5, -2658.9, 96.67], [-3077.9, -2753.3, 101.73], [-3134.1, -2835.7, 106.62], [-3205.3, -2904.3, 110.48], [-3279, -2971.8, 114.42], [-3353.3, -3039.1, 117.64], [-3433.9, -3097.9, 120.08], [-3523.9, -3139.3, 123.2], [-3622.8, -3162.1, 127.37], [-3721.2, -3164.4, 131.25], [-3820.5, -3150.5, 133.84], [-3919, -3134.7, 133.99], [-4215.9, -3087, 132.56]];
    for (const [x, z, y] of FLOOR) { const r = rail(x, z); expect(r.d, `${x}, ${z}`).toBeLessThan(6); expect(Math.abs(r.y - y), `${x}, ${z}: rails at ${r.y}`).toBeLessThan(1); }
    // Its five stations, on both tracks.
    for (const name of ['Borgen', 'Smestad', 'Makrellbekken', 'Holmen', 'Hovseter']) expect(net.stops.filter((s) => s.name === name && mine.has(s.edge)).length, name).toBeGreaterThanOrEqual(2);
  });

  it('has walls where the real cutting is deep, on both sides, and none where the line runs on the level', () => {
    // Where Kartverket has the land beside 3 m or more over the floor: by the portal, by Skøyenveien, west of Smestad, under Sørkedalsveien, at Hovseter.
    for (const [x, z] of [[-1411.7, -1645.5], [-1936.2, -1836.5], [-1973, -1852.5], [-2581.5, -2151.2], [-2614.4, -2190.5], [-2644.4, -2229.7], [-2668.5, -2260.9], [-3026.9, -2585.8], [-4038.1, -3115.7], [-4146.4, -3098.2]]) expect(cutting.within(x, z, 3), `a cutting at ${x}, ${z}`).toBeDefined();
    // Where the land beside lies about level with the rails, or lower: Volvat, Borgen, Ullern, Smestad to Makrellbekken, Holmen and on.
    for (const [x, z] of [[-1575, -1721], [-1818.8, -1800.6], [-2135.3, -1931.1], [-2903.2, -2355], [-3168.4, -2870.6], [-3360.4, -3045.4], [-3771.2, -3158.5]]) expect(cutting.within(x, z, 3), `no cutting at ${x}, ${z}`).toBeUndefined();
    expect(sections.length).toBeGreaterThan(800); // both tracks, two metres apart
    const open: string[] = [];
    for (const q of sections) for (const side of [-1, 1] as const) {
      if (side < 0 ? q.wl : q.wr) continue;
      // The other track of the two shares the cutting on this side: the wall is on its far side.
      const reach = side < 0 ? q.l : q.r, [x, z] = [q.x - q.dz * side * reach * 2, q.z + q.dx * side * reach * 2], other = sections.find((o) => o.edge !== q.edge && Math.hypot(o.x - x, o.z - z) < 1.6);
      if (!other || !(side * (other.dz * q.dz + other.dx * q.dx) > 0 ? other.wr : other.wl)) open.push(`${q.x.toFixed(0)},${q.z.toFixed(0)} ${side < 0 ? 'left' : 'right'}`);
    }
    expect(open).toEqual([]);
  });

  it('has Kartverket\'s land beside it, and roads high enough over it on their bridges', async () => {
    const terrain = await drawn();
    // Kartverket's dtm1 every 10 m, 20 to 150 m from the line (nearer, the 10 m grid of the map cannot follow the banks of the track).
    const LAND = [[-3910, -3260, 134.74], [-4200, -3230, 134.69], [-3910, -3210, 134.23], [-3690, -3190, 128.46], [-4060, -3160, 136.64], [-3380, -3130, 114.46], [-3370, -3100, 112.13], [-3960, -3070, 136.34], [-3880, -3050, 139.97], [-3840, -3030, 139.56], [-3850, -3010, 140], [-3190, -2990, 106.37], [-3460, -2950, 117.72], [-3170, -2900, 102.53], [-3220, -2840, 109.69], [-3040, -2780, 101.71], [-2980, -2710, 104.87], [-3060, -2630, 100.83], [-3060, -2550, 98.94], [-2790, -2480, 95.16], [-2700, -2430, 87.98], [-3020, -2380, 83.33], [-2560, -2340, 88.42], [-2660, -2290, 77.99], [-2540, -2250, 82.67], [-2460, -2210, 71.35], [-2730, -2160, 62.52], [-2370, -2120, 64.32], [-2170, -2080, 64.46], [-2260, -2040, 64.87], [-2560, -2000, 61.17], [-2090, -1970, 58.76], [-2450, -1930, 60.76], [-2330, -1900, 51.3], [-2300, -1870, 51.72], [-1500, -1850, 61.64], [-1440, -1820, 59.58], [-2090, -1780, 52.42], [-1840, -1750, 52.79], [-1950, -1710, 52.43], [-1590, -1670, 54.03], [-1560, -1600, 53.84]];
    const off: string[] = [];
    for (const [x, z, y] of LAND) { const g = terrain.drawn(x, z); expect(g, `${x}, ${z}`).toBeDefined(); if (Math.abs(g! - y) > 1.5) off.push(`${x},${z}: ${(g! - y).toFixed(1)} m`); }
    expect(off).toEqual([]);
    // Each road over it lies on its deck, its surface as high over the rails as Kartverket's dom1 has it, and enough for a train.
    const low = cutting.bridges.flatMap((b) => {
      const q = sections.filter((o) => Math.hypot(o.x - b.x, o.z - b.z) < b.w / 2 + 3), g = terrain.drawn(b.x, b.z)!;
      return q.length && g - Math.max(...q.map((o) => o.y)) < 4.4 ? [`${b.x},${b.z}: ${(g - Math.max(...q.map((o) => o.y))).toFixed(1)} m`] : [];
    });
    expect(low).toEqual([]);
  });

  it('has no level crossing: roads and paths go over it on bridges, or under it at Borgen and Holmen', () => {
    // Paths along the platforms are the platforms', drawn by stops/; a path that crosses a track, or any street at all, in a cutting is on a bridge.
    const tracks = [...mine].filter((i) => !net.edges[i].tunnel && !net.edges[i].bridge).map((i) => net.edges[i].p);
    const across = (ax: number, az: number, bx: number, bz: number) => tracks.some((p) => {
      for (let i = 2; i < p.length; i += 2) {
        const cx = p[i - 2], cz = p[i - 1], ux = bx - ax, uz = bz - az, vx = p[i] - cx, vz = p[i + 1] - cz, d = ux * vz - uz * vx;
        if (Math.abs(d) < 1e-9) continue;
        const t = ((cx - ax) * vz - (cz - az) * vx) / d, u = ((cx - ax) * uz - (cz - az) * ux) / d;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
      }
      return false;
    });
    // The footways under the track, each in its tunnel (src/world/metro/bridges/, checked in tests/metrostructures.test.ts).
    const under = UNDERS.filter((u) => u.id === 318995446 || u.id === 5209711);
    expect(under).toHaveLength(2);
    const level: string[] = [];
    let bridged = 0;
    for (const c of chunks.values()) for (const r of c.roads) for (let i = 2; i < r.p.length; i += 2) {
      const ax = r.p[i - 2], az = r.p[i - 1], n = Math.ceil(Math.hypot(r.p[i] - ax, r.p[i + 1] - az));
      for (let k = 1; k <= n; k++) {
        const x0 = ax + ((r.p[i] - ax) * (k - 1)) / n, z0 = az + ((r.p[i + 1] - az) * (k - 1)) / n, x = ax + ((r.p[i] - ax) * k) / n, z = az + ((r.p[i + 1] - az) * k) / n;
        if (cutting.within(x, z)) { if (!(r.t === 'r' || across(x0, z0, x, z))) continue; if (cutting.bridged(x, z)) bridged++; else level.push(`${r.t} ${x.toFixed(0)},${z.toFixed(0)} in the cutting`); continue; }
        if (across(x0, z0, x, z) && !cutting.bridged(x, z, -3) && !under.some((u) => Math.hypot(u.at[0] - x, u.at[1] - z) < 8)) level.push(`${r.t} ${x.toFixed(0)},${z.toFixed(0)} on the level`);
      }
    }
    expect(bridged).toBeGreaterThan(10);
    expect(level).toEqual([]);
    // Each bridge spans a track in a cutting.
    for (const b of cutting.bridges) {
      const q = cutting.within(b.x, b.z) ?? [...cutting.sections.values()].flat().find((o) => Math.hypot(o.x - b.x, o.z - b.z) < b.w / 2 + 3);
      expect(q, `${b.x},${b.z}`).toBeDefined();
    }
    // Skøyenveien, Sørkedalsveien over Makrellbekken, and Gamle Hovsetervei at Hovseter.
    for (const [x, z] of [[-1912, -1827], [-3027, -2590], [-4040, -3112]]) expect(cutting.bridged(x, z), `${x},${z}`).toBe(true);
  });

  it('has the station building at Hovseter on a bridge over the track', () => {
    const houses = cutting.bridges.filter((b) => b.p && b.h);
    expect(houses).toHaveLength(1);
    const [b] = houses, xs = b.p!.filter((_, i) => i % 2 === 0), zs = b.p!.filter((_, i) => i % 2 === 1);
    expect(Math.hypot(b.x + 4057, b.z + 3110)).toBeLessThan(10);
    // The whole of it stands on the bridge, and the world does not draw it again from the floor of the cutting.
    for (let i = 0; i < xs.length; i++) expect(cutting.bridged(xs[i], zs[i], -0.5) || !cutting.within(xs[i], zs[i]), `${xs[i]},${zs[i]}`).toBe(true);
    for (const c of chunks.values()) for (const h of c.buildings) expect(h.p.some((v, i) => i % 2 === 0 && Math.hypot(v - b.x, h.p[i + 1] - b.z) < 6), 'a building at Hovseter').toBe(false);
  });

  it('climbs no steeper than the real line, and is back on the track as it was before the bridges past Hovseter', () => {
    // Kartverket's floor climbs 5.6 % over 50 m west of Smestad, and up to 6.5 % over 10 m: the rails no more than 6 % over 10 m (as the
    // heights are given to the centimetre), and 5.7 % over 50 m.
    const steep: string[] = [];
    for (const i of mine) {
      const e = net.edges[i], step = e.length / (e.y.length - 1);
      if (e.tunnel) continue;
      for (const [over, most] of [[10, 0.06], [50, 0.057]]) {
        const n = Math.max(1, Math.round(over / step));
        for (let k = n; k < e.y.length; k++) { const g = Math.abs(e.y[k] - e.y[k - n]) / (n * step); if (g > most) steep.push(`${e.p[2 * k].toFixed(0)},${e.p[2 * k + 1].toFixed(0)}: ${(g * 100).toFixed(1)} % over ${over} m`); }
      }
    }
    expect(steep).toEqual([]);
    // Past Hovseter it comes up out of the cutting, and the bridges there are as they were.
    const out = sections.filter((q) => q.x < -4160);
    expect(out.every((q) => q.x > -4300), 'the cutting ends before the bridges').toBe(true);
    expect(net.edges.some((e) => e.third && e.bridge && e.p.some((v, i) => i % 2 === 0 && v < -4320 && v > -4420))).toBe(true);
  });

  it('has walls that step out to the platforms without kinks', () => {
    const sharp: string[] = [];
    for (const [edge, list] of cutting.sections) {
      if (!mine.has(edge)) continue;
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i], d = Math.hypot(b.x - a.x, b.z - a.z);
        if (b.k !== a.k + 1) continue;
        for (const [side, wall] of [['l', 'wl'], ['r', 'wr']] as const) if (a[wall] && b[wall] && Math.abs(b[side] - a[side]) > 0.6 * d + 0.05) sharp.push(`${b.x.toFixed(0)},${b.z.toFixed(0)} ${side}: ${a[side].toFixed(1)} to ${b[side].toFixed(1)} m in ${d.toFixed(1)} m`);
      }
    }
    expect(sharp).toEqual([]);
  });

  it('has no tree in the cutting, nor on its walls', () => {
    const tracks = new Tracks(net), size = net.chunkSize, inside: string[] = [];
    for (const key of ['-4_-4', '-5_-5', '-6_-5', '-7_-6', '-9_-7']) {
      const [i, j] = key.split('_').map(Number), x0 = i * size, z0 = j * size, c = chunks.get(key);
      // The map's own trees, and a tree every 2 m wherever the scenery might plant one.
      const every: number[] = [];
      for (let x = x0; x < x0 + size; x += 2) for (let z = z0; z < z0 + size; z += 2) if (cutting.within(x, z, 3)) every.push(x, z);
      for (const f of trees([{ at: c?.trees ?? [], spruce: 0, mapped: 1 }, { at: every, spruce: 0.5 }], x0, z0, size, () => 0, tracks, () => false)) {
        for (let k = 0; k < f.matrix.length; k += 16) { const x = f.matrix[k + 12] + x0, z = f.matrix[k + 14] + z0; if (cutting.within(x, z, 1)) inside.push(`${x.toFixed(0)},${z.toFixed(0)}`); }
      }
    }
    expect(inside).toEqual([]);
  });
});
