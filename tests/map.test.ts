import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, EdgeData, Link, NetworkData } from '../src/map';
import { UNRECORDED, voiceFile } from '../src/voicefile';
import { suburban } from '../src/sim/rules';
import { placeAt } from '../src/world/land';
import { drawn, lay } from './drawn';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const { edges, nodes, stops, lines } = net;
const chunks = new Map<string, ChunkData>(net.chunks.map((k) => [k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8'))]));

const ahead = (l: Link) => edges[l.edge].next[l.dir === 1 ? 'b' : 'a'];
const has = (list: Link[], l: Link) => list.some((n) => n.edge === l.edge && n.dir === l.dir);
const back = (l: Link): Link => ({ edge: l.edge, dir: l.dir === 1 ? -1 : 1 });
const at = (e: EdgeData, k: number) => [e.p[2 * k], e.p[2 * k + 1]] as const;
const step = (e: EdgeData) => e.length / (e.y.length - 1);
const heading = (p: readonly number[], q: readonly number[]) => Math.atan2(q[1] - p[1], q[0] - p[0]);
const degrees = (a: number) => Math.abs((Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI);
/** First samples of an edge when driving it in `dir`. */
const entry = (l: Link, k: number) => { const e = edges[l.edge], n = e.y.length - 1; return at(e, l.dir === 1 ? k : n - k); };
const exit = (l: Link, k: number) => entry(back(l), k);
const point = (edge: number, s: number) => { const e = edges[edge], k = Math.round(s / step(e)); return at(e, k); };
const inside = ([x, z]: readonly number[], ring: number[]) => {
  let hit = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2)
    if (ring[i + 1] > z !== ring[j + 1] > z && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) hit = !hit;
  return hit;
};
const centre = (p: number[]) => [0, 1].map((c) => p.filter((_, i) => i % 2 === c).reduce((a, v) => a + v, 0) / (p.length / 2));
/** The points in the squares of side `size` round x, z: all those nearer than `size`, and some more. */
const within = <T extends readonly number[]>(points: T[], size: number) => {
  const squares = new Map<string, T[]>(), key = (i: number, j: number) => `${i}_${j}`;
  for (const q of points) { const k = key(Math.floor(q[0] / size), Math.floor(q[1] / size)); let l = squares.get(k); if (!l) squares.set(k, l = []); l.push(q); }
  return (x: number, z: number): T[] => { const i = Math.floor(x / size), j = Math.floor(z / size), found: T[] = []; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) found.push(...(squares.get(key(a, b)) ?? [])); return found; };
};
const bad: string[] = [];
/** Where the trams' own track lies on a bank: tracks 3 and 4 at Bekkestua and the points before them. Edges, with pairs of first and last sample. */
const BANKS: [number, number[]][] = [[461, [0, 57]], [462, [0, 7]], [463, [0, 38]]];
/** Where the land lies a little further under the metro's rails than it may elsewhere, how far at most in metres, and why: round `at`, `r` metres. It never lies higher than elsewhere. */
const LOW: { at: [number, number]; r: number; to: number; why: string }[] = [
  { at: [522, -3453], r: 14, to: 0.4, why: 'by Berg the two tracks to the tunnel go down between the others, 4.5 to 6 m from them and up to 0.5 m lower: a step too small for walls and too steep for the 10 m grid' },
  { at: [-1098, -1896], r: 2, to: 0.25, why: 'by Frøen the track climbs at 6 % on the edge of its bank, beside one that lies 0.4 m higher' },
  { at: [1079, -4421], r: 2, to: 0.21, why: 'north of Berg the bank falls away beside the track by the bridge, on a climb of 5 %' },
  { at: [1189.5, -4329], r: 2, to: 0.22, why: 'north of Berg the track climbs at 5 % from one point of the 10 m grid to the next' },
  { at: [-3412, -4481], r: 2, to: 0.21, why: 'by Holmenkollen the hillside falls away from the ends of the sleepers, on a climb of 5 %' },
  { at: [-5572, -880], r: 2, to: 0.21, why: 'by Bjørnsletta the land falls away beside the points under the road over the track' },
  { at: [5079.3, 1310.9], r: 1, to: 1.6, why: 'at Bryn the track comes off its bridge, and the land falls away in front of the abutment it lies on; structures.ts fills the bed there' },
];
const none = (label: string) => { const found = bad.splice(0); expect(found.slice(0, 8), `${found.length} ${label}`).toEqual([]); };

describe('track', () => {
  it('has evenly spaced samples that start and end exactly at the nodes', () => {
    edges.forEach((e, i) => {
      const n = e.y.length - 1;
      if (e.p.length !== 2 * (n + 1)) bad.push(`${i} sample counts`);
      for (const [k, v] of [[0, e.a], [n, e.b]]) if (at(e, k)[0] !== nodes[v].x || at(e, k)[1] !== nodes[v].z || e.y[k] !== nodes[v].y) bad.push(`${i} misses node ${v}`);
      for (let k = 1; k <= n; k++) { const d = Math.hypot(at(e, k)[0] - at(e, k - 1)[0], at(e, k)[1] - at(e, k - 1)[1]); if (Math.abs(d - step(e)) > 0.06) bad.push(`${i} spacing ${d.toFixed(2)}`); }
      if (e.length > 4 && (step(e) < 1.6 || step(e) > 2.6)) bad.push(`${i} step ${step(e)}`);
    });
    none('uneven edges');
  });
  it('has symmetric continuations that never double back', () => {
    edges.forEach((_, edge) => { for (const dir of [1, -1] as const) for (const n of ahead({ edge, dir })) {
      if (!has(ahead(back(n)), back({ edge, dir }))) bad.push(`${edge}/${dir} > ${n.edge}/${n.dir} one way only`);
      if (exit({ edge, dir }, 0).join() !== entry(n, 0).join()) bad.push(`${edge} and ${n.edge} do not touch`);
    } });
    none('broken links');
  });
  it('orders points from left to right', () => {
    const far = (l: Link, metres: number): readonly number[] => { // a place `metres` further on, over short edges too
      const n = edges[l.edge].y.length - 1, k = Math.round(metres / step(edges[l.edge]));
      return k <= n || !ahead(l).length ? entry(l, Math.min(k, n)) : far(ahead(l)[0], metres - edges[l.edge].length);
    };
    edges.forEach((_, edge) => { for (const dir of [1, -1] as const) {
      const list = ahead({ edge, dir }), p = exit({ edge, dir }, 1), o = exit({ edge, dir }, 0), h = heading(p, o);
      const turn = list.map((n) => { const a = heading(o, far(n, 12)) - h; return Math.atan2(Math.sin(a), Math.cos(a)); });
      for (let i = 1; i < turn.length; i++) if (turn[i] < turn[i - 1] - 0.01) bad.push(`${edge}/${dir}: ${turn.map((t) => t.toFixed(3))}`);
    } });
    none('switches out of order');
  });
  it('bends smoothly, also from edge to edge', () => {
    // Street corners in Oslo go down to about 15 m radius, which is 8 degrees per 2 m.
    edges.forEach((e, edge) => {
      const limit = e.lines.length ? 8.5 : 14;
      for (let k = 1; k < e.y.length - 1; k++) { const t = degrees(heading(at(e, k), at(e, k + 1)) - heading(at(e, k - 1), at(e, k))); if (t > limit) bad.push(`${edge} at ${k}: ${t.toFixed(1)}`); }
      for (const dir of [1, -1] as const) for (const n of ahead({ edge, dir })) {
        const t = degrees(heading(entry(n, 0), entry(n, 1)) - heading(exit({ edge, dir }, 1), exit({ edge, dir }, 0)));
        if (t > (e.lines.length && edges[n.edge].lines.length ? 8.5 : 14)) bad.push(`${edge} > ${n.edge}: ${t.toFixed(1)}`);
      }
    });
    none('kinks');
  });
  it('has no corners where edges meet', () => {
    // A joint may turn more than 4 degrees only as part of a curve that is nearly as tight on one side of it.
    const bend = (l: Link, k: number) => (edges[l.edge].y.length > k + 1 ? degrees(heading(entry(l, k), entry(l, k + 1)) - heading(entry(l, k - 1), entry(l, k))) : 0);
    edges.forEach((_, edge) => { for (const dir of [1, -1] as const) for (const n of ahead({ edge, dir })) {
      const t = degrees(heading(entry(n, 0), entry(n, 1)) - heading(exit({ edge, dir }, 1), exit({ edge, dir }, 0)));
      const slack = edges[edge].depot ? 6 : 3; // the points in the depot halls are sharper
      if (t > 4 && t > Math.max(bend(n, 1), bend(back({ edge, dir }), 1)) + slack) bad.push(`${edge} > ${n.edge}: ${t.toFixed(1)}`);
    } });
    none('corners');
  });
  it('has no track twice between the same points', () => {
    edges.forEach((e, i) => edges.forEach((f, j) => {
      if (j <= i || !((e.a === f.a && e.b === f.b) || (e.a === f.b && e.b === f.a))) return;
      const m = Math.round((e.y.length - 1) / 2), q = at(e, m);
      if (Math.min(...f.y.map((_, k) => Math.hypot(at(f, k)[0] - q[0], at(f, k)[1] - q[1]))) < 1) bad.push(`${i} and ${j}`);
    }));
    none('twins');
  });
  it('has drivable gradients that change gently', () => {
    edges.forEach((e, edge) => {
      for (let k = 1; k < e.y.length; k++) { const g = Math.abs(e.y[k] - e.y[k - 1]) / step(e); if (step(e) > 1.2 && g > 0.085) bad.push(`${edge} at ${k}: ${(g * 100).toFixed(1)} %`); }
      for (let k = 1; k < e.y.length - 1; k++) if (step(e) > 1.2 && Math.abs(e.y[k + 1] - 2 * e.y[k] + e.y[k - 1]) / step(e) > 0.025) bad.push(`${edge} at ${k}: gradient jumps`);
    });
    none('steep places');
  });
  it('has sane speed limits and signals', () => {
    edges.forEach((e, i) => {
      if (e.limits[0].s !== 0) bad.push(`${i} no limit at 0`);
      e.limits.forEach((l, k) => { if (l.v < 10 || l.v > 70 || (k && l.s <= e.limits[k - 1].s) || l.s >= e.length) bad.push(`${i} ${JSON.stringify(e.limits)}`); });
    });
    for (const s of net.signals) if (s.s < 0 || s.s > edges[s.edge].length || (edges[s.edge].way !== 0 && edges[s.edge].way !== s.dir)) bad.push(`signal ${JSON.stringify(s)}`);
    none('bad limits');
    expect(net.signals.length).toBeGreaterThan(50);
  });
});

describe('lines', () => {
  const count: Record<string, number[]> = { 11: [27, 27], 12: [31, 31], 13: [29, 30], 15: [29, 29], 17: [24, 26], 18: [25, 27], 19: [19, 22] };
  it('has all seven lines in both directions with every stop of the route', () => {
    expect(lines.map((l) => l.id)).toEqual(Object.keys(count));
    for (const l of lines) { expect(l.dirs).toHaveLength(2); expect(l.dirs.map((d) => d.stops.length).sort()).toEqual(count[l.id]); }
  });
  it('only makes moves the points allow', () => {
    for (const l of lines) for (const d of l.dirs) d.path.forEach((p, i) => { if (i && !has(ahead(d.path[i - 1]), p)) bad.push(`${l.id} to ${d.to}: ${d.path[i - 1].edge} > ${p.edge}`); });
    none('impossible moves');
  });
  it('passes its stops in order, with room for the tram at the first', () => {
    const buffers: string[] = [];
    for (const l of lines) for (const d of l.dirs) {
      let last = -1;
      const start = [0];
      d.path.forEach((p) => start.push(start.at(-1)! + edges[p.edge].length));
      expect(Math.abs(d.length - start.at(-1)!)).toBeLessThan(0.2);
      d.stops.forEach((id, n) => {
        const s = stops[id], where = d.path.flatMap((p, i) => (p.edge === s.edge && p.dir === s.dir ? [start[i] + (p.dir === 1 ? s.s : edges[s.edge].length - s.s)] : [])).find((v) => v > last);
        if (where === undefined || !s.lines.includes(l.id) || (n === 0 && where < 36)) bad.push(`${l.id} to ${d.to}: ${s.name} at ${where}`);
        else last = where;
      });
      // By buffers a tram stops short of them, as the driver sees them: only where the track ends, with no other there, and the map has buffers. What
      // is asked for in place of the 10 m is in tests/bekkestua.test.ts: room for every tram, and nobody runs off the end.
      const end = d.path.at(-1)!, node = end.dir === 1 ? edges[end.edge].b : edges[end.edge].a, blunt = !ahead(end).length && !!net.nodes[node].buffers && edges.filter((e) => e.a === node || e.b === node).length === 1;
      if (blunt) buffers.push(`${l.id} to ${d.to}`);
      if (start.at(-1)! - last < (blunt ? 2 : 10)) bad.push(`${l.id} to ${d.to}: no track after the last stop`);
    }
    none('stops out of order');
    expect(buffers).toEqual(['13 to Bekkestua']);
  });
  it('starts and ends where the line says', () => {
    for (const l of lines) for (const d of l.dirs) expect([stops[d.stops[0]].name, stops[d.stops.at(-1)!].name], l.id).toEqual([d.from, d.to]);
    const ends = (id: string) => lines.find((l) => l.id === id)!.dirs.flatMap((d) => [d.from, d.to]);
    expect(ends('13')).toContain('Bekkestua'); expect(ends('17')).toContain('Gaustadalléen'); expect(ends('18')).toContain('Gaustadalléen');
  });
  it('takes line 11 by Briskeby, both ways', () => {
    for (const d of lines.find((l) => l.id === '11')!.dirs) {
      const names = d.stops.map((s) => stops[s].name), way = ['Rosenborg', 'Briskeby', 'Riddervolds plass', 'Inkognitogata', 'Nationaltheatret'], i = names.indexOf(d.from === 'Majorstuen' ? 'Rosenborg' : 'Nationaltheatret');
      expect(names.slice(i, i + 5)).toEqual(d.from === 'Majorstuen' ? way : way.reverse());
    }
  });
  it('calls at Jomfrubråten towards the city only', () => {
    for (const id of ['13', '19']) for (const d of lines.find((l) => l.id === id)!.dirs) {
      const names = d.stops.map((s) => stops[s].name), i = names.indexOf('Jomfrubråten');
      if (d.from === 'Ljabru') expect(names.slice(i - 1, i + 2)).toEqual(['Sportsplassen', 'Jomfrubråten', 'Ekebergparken']);
      else expect(i).toBe(-1);
    }
    expect(stops.filter((s) => s.name === 'Jomfrubråten').map((s) => s.lines)).toEqual([['13', '19']]);
  });
  it.each([['13', 'Øraker'], ['17', 'Gaustadalléen'], ['18', 'Gaustadalléen']])('lets line %s turn round at %s by changing ends', (id, west) => { // 13 turned there until it went on to Bekkestua, and a tram still can
    // Drive on past the last stop to the end of an edge, change ends there, and look for a way to the departure platform.
    const TRAM = 34.2, dirs = lines.find((l) => l.id === id)!.dirs, at = (d: (typeof dirs)[number]) => stops[d.stops.find((i) => stops[i].name === west)!];
    const arrival = at(dirs.find((d) => d.from === 'Ljabru' || d.to === west)!), departure = at(dirs.find((d) => d.to === 'Ljabru' || d.from === west)!);
    const reaches = (l: Link, left: number): boolean => (l.edge === departure.edge && l.dir === departure.dir) || (left > 0 && ahead(l).some((n) => reaches(n, left - edges[n.edge].length)));
    const turn = (route: Link[], length: number): boolean => {
      let rear = TRAM, i = route.length - 1; // the new front is a tram length back along the route
      while (i > 0 && rear >= edges[route[i].edge].length) rear -= edges[route[i--].edge].length;
      if (i > 0 && reaches(back(route[i]), 300)) return true;
      return length < 300 && ahead(route.at(-1)!).some((n) => turn([...route, n], length + edges[n.edge].length));
    };
    expect(turn([{ edge: arrival.edge, dir: arrival.dir }], 0)).toBe(true);
  });
  it('lets line 13 set out from the buffers at Bekkestua where it came in, from the other end', () => {
    const dirs = lines.find((l) => l.id === '13')!.dirs, arrival = stops[dirs.find((d) => d.to === 'Bekkestua')!.stops.at(-1)!], departure = stops[dirs.find((d) => d.from === 'Bekkestua')!.stops[0]];
    expect([departure.edge, departure.dir]).toEqual([arrival.edge, -arrival.dir]);
  });
  it('has well formed stop sites', () => {
    stops.forEach((s, i) => {
      if (s.id !== i || !s.name.trim() || s.from >= s.to || s.from < 0 || s.to > edges[s.edge].length + 0.05 || s.s < s.from || s.s > s.to) bad.push(JSON.stringify({ ...s, outline: undefined }));
      const twin = stops.find((q) => q !== s && q.edge === s.edge && q.dir === s.dir && Math.abs(q.s - s.s) < 20);
      if (twin) bad.push(`${s.name} ${i} repeats ${twin.id}`);
    });
    none('bad stops');
    const single = [...new Set(stops.filter((s) => s.lines.length).map((s) => s.name))].filter((n) => stops.filter((s) => s.name === n).length < 2);
    expect(single.sort()).toEqual(['Frydenlund', 'Jomfrubråten', 'Welhavens gate']); // served in one direction only
  });
});

describe('depots', () => {
  it.each(['grefsen', 'holtet'] as const)('%s has a start from which a tram can drive out to the lines', (id) => {
    const depot = net.depots.find((d) => d.id === id)!, { start } = depot, e = edges[start.edge];
    expect(depot.tracks.length).toBeGreaterThan(10);
    for (const t of depot.tracks) expect(edges[t].depot).toBe(id);
    expect(depot.buildings.some((b) => b.hall)).toBe(true);
    const halls = depot.buildings.filter((b) => b.hall);
    expect(halls.some((h) => inside(point(start.edge, start.s), h.p))).toBe(false);
    for (const h of halls) expect(depot.tracks.some((t) => edges[t].y.some((_, k) => inside(at(edges[t], k), h.p)))).toBe(true);
    const behind = (l: Link, hops: number): number => Math.max(0, ...(hops ? ahead(l).map((n) => edges[n.edge].length + behind(n, hops - 1)) : []));
    expect((start.dir === 1 ? start.s : e.length - start.s) + behind(back(start), 8)).toBeGreaterThan(36);
    const seen = new Set<string>(), open: Link[] = [start];
    let out = false;
    while (open.length && !out) {
      const l = open.shift()!, k = `${l.edge}/${l.dir}`;
      if (seen.has(k)) continue;
      seen.add(k); out = edges[l.edge].lines.length > 0 && edges[l.edge].way !== -l.dir; open.push(...ahead(l));
    }
    expect(out).toBe(true);
  });
});

describe('world', () => {
  const n = net.chunkSize / 10 + 1;
  it('has a file for every listed chunk and no others', () => {
    expect(readdirSync('public/map/chunks').filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort()).toEqual([...net.chunks].sort());
    edges.forEach((e, i) => e.y.forEach((_, k) => { const [x, z] = at(e, k); for (const [a, b] of [[-100, 0], [100, 0], [0, -100], [0, 100]]) { const c = `${Math.floor((x + a) / net.chunkSize)}_${Math.floor((z + b) / net.chunkSize)}`; if (!chunks.has(c)) bad.push(`${c} near edge ${i}`); } }));
    none('missing chunks');
  });
  it('has terrain that agrees along shared borders', () => {
    for (const [key, c] of chunks) {
      expect(c.terrain.n).toBe(n - 1); expect(c.terrain.h).toHaveLength(n * n);
      if (!c.terrain.h.every(Number.isInteger)) bad.push(`${key} not whole cm`);
      const [i, j] = key.split('_').map(Number), right = chunks.get(`${i + 1}_${j}`), below = chunks.get(`${i}_${j + 1}`);
      for (let k = 0; k < n; k++) {
        if (right && right.terrain.h[k * n] !== c.terrain.h[k * n + n - 1]) bad.push(`${key} east ${k}`);
        if (below && below.terrain.h[k] !== c.terrain.h[(n - 1) * n + k]) bad.push(`${key} south ${k}`);
      }
    }
    none('border differences');
  });
  it('has ground at rail level within 2 m of surface tracks, and below it in depot sites', async () => {
    await lay();
    // Samples in 25 m squares, so that a look round one place reads only the squares about it, not the whole network.
    const metro = within(edges.flatMap((f, i) => (f.third && !f.tunnel ? f.y.map((y, k) => [f.p[2 * k], f.p[2 * k + 1], y, i]) : [])), 25);
    // The heights of the other tracks abreast of a place on one that runs towards `along`. Its own further on, and what goes on from it, may differ by as much as it climbs.
    const abreast = (x: number, z: number, along: number, edge: number) => metro(x, z).filter((q) => q[3] !== edge && Math.hypot(q[0] - x, q[1] - z) < 25 && Math.abs((q[0] - x) * Math.cos(along) + (q[1] - z) * Math.sin(along)) < 2).map((q) => q[2]);
    let looked = 0, parting = 0;
    const street = within(edges.flatMap((e) => (e.depot ? [] : e.y.map((_, k) => at(e, k)))), 20);
    const banked = new Map<number, number[]>();
    edges.forEach((e, i) => {
      if (e.tunnel || e.bridge) return;
      const area = net.depots.find((d) => d.id === e.depot)?.area;
      e.y.forEach((y, k) => {
        // The scenery's metro, on the scenery's ground, which the map's meets 20 m on (tools/world.mjs).
        if (e.own?.some((_, j) => j % 2 === 0 && k >= e.own![j] - 10 && k <= e.own![j + 1] + 10)) return;
        // Nor in Røabanen's cutting, where the ground stays at its own height behind the walls (tests/metro.test.ts checks the cut).
        if (e.cut?.some((_, j) => j % 2 === 0 && k >= e.cut![j] && k <= e.cut![j + 1])) return;
        // Nor the trams' own track on its bank over the metro's at Bekkestua, listed below: tests/bekkestua.test.ts holds the top of the bank to the same limits.
        if (e.bank?.some((_, j) => j % 2 === 0 && k >= e.bank![j] && k <= e.bank![j + 1])) { banked.set(i, e.bank); return; }
        const p = at(e, k);
        // Where two metro lines part, one climbing away from the other, the 10 m grid cannot draw the bank between them (north of Majorstuen).
        const along = heading(at(e, Math.max(0, k - 1)), at(e, Math.min(e.y.length - 1, k + 1)));
        if (e.third) { looked++; if (abreast(p[0], p[1], along, i).some((q) => Math.abs(q - y) > 0.5)) { parting++; return; } }
        const low = e.third ? LOW.find((l) => Math.hypot(l.at[0] - p[0], l.at[1] - p[1]) < l.r)?.to : undefined;
        const yard = !!area && inside(p, area), clear = yard && !street(p[0], p[1]).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 20); // beside running tracks the two levels blend
        for (const side of [-2, 0, 2]) {
          const x = p[0] - Math.sin(along) * side, z = p[1] + Math.cos(along) * side, ci = Math.floor(x / net.chunkSize), cj = Math.floor(z / net.chunkSize), h = chunks.get(`${ci}_${cj}`)!.terrain.h;
          const u = (x - ci * net.chunkSize) / 10, v = (z - cj * net.chunkSize) / 10, a = Math.min(n - 2, Math.floor(u)), b = Math.min(n - 2, Math.floor(v)), q = b * n + a, fu = u - a, fv = v - b;
          // On the triangles that get drawn. The rails stand up 5 cm, so ground above them hides them, and ground below does little harm.
          const d = (fu + fv < 1 ? h[q] + fu * (h[q + 1] - h[q]) + fv * (h[q + n] - h[q]) : h[q + n + 1] + (1 - fu) * (h[q + n] - h[q + n + 1]) + (1 - fv) * (h[q + 1] - h[q + n + 1])) / 100 - y;
          const off = (d: number): boolean => (yard ? d > (clear ? -0.1 : 0.1) || d < -0.8 : d > (side ? 0.12 : 0.08) || !(d > -(low ?? 0.2)));
          if (!off(d)) continue;
          // In a place with finer land of its own (land.ts) that is what the game draws, not this grid: there it has to keep to the same limits.
          const own = placeAt(x, z) ? (drawn(x, z) ?? NaN) - y : NaN;
          if (own !== own || off(own)) bad.push(`edge ${i}${yard ? ' in the yard' : ''} at ${x.toFixed(0)},${z.toFixed(0)}: ${d.toFixed(2)} m${placeAt(x, z) ? `, ${own.toFixed(2)} m as drawn` : ''}`);
        }
      });
    });
    expect([...banked]).toEqual(BANKS);
    // Tracks part in few places: of the metro's in the open nearly all is looked at.
    expect(parting / looked).toBeLessThan(0.04);
    none('places where the ground is at the wrong height');
  }, 600_000);
  it('puts the fjord under water and the city above it', () => {
    let wet = 0;
    for (const [key, c] of chunks) {
      const [i, j] = key.split('_').map(Number);
      c.terrain.h.forEach((h, k) => { if (h < 0) { wet++; const p = [i * net.chunkSize + (k % n) * 10, j * net.chunkSize + Math.floor(k / n) * 10]; if (k % n && k % n < n - 1 && k > n && k < n * (n - 1) && ![-0.5, 0, 0.5].some((o) => c.sea.some((r) => inside([p[0] + o, p[1] + o], r) || inside([p[0] + o, p[1] - o], r)))) bad.push(`${key} ${p}`); } });
    }
    none('wet places outside the sea');
    expect(wet).toBeGreaterThan(5000);
    const sea = (x: number, z: number) => chunks.get(`${Math.floor(x / 500)}_${Math.floor(z / 500)}`)!.sea.some((r) => inside([x, z], r));
    expect(sea(150, 1200)).toBe(true); // Pipervika, off Aker brygge
    expect(sea(1750, 750)).toBe(false); // Grønland
    expect(sea(850, 560)).toBe(false); // Stortinget
  });
  it('starts every building in its own chunk', () => {
    for (const [key, c] of chunks) for (const b of c.buildings) if (`${Math.floor(b.p[0] / 500)}_${Math.floor(b.p[1] / 500)}` !== key || b.h <= 0 || b.p.length < 6) bad.push(`${key} ${b.p.slice(0, 2)}`);
    none('misplaced buildings');
    expect([...chunks.values()].reduce((a, c) => a + c.buildings.length, 0)).toBeGreaterThan(8000);
  });
  it('leaves out the buildings that have their own models', () => {
    const own = [...net.depots.flatMap((d) => d.buildings), ...(net.landmarks ?? [])].map((b) => b.p);
    expect(own.length).toBeGreaterThanOrEqual(8);
    const outline = (p: number[]) => new Set(Array.from({ length: p.length / 2 }, (_, i) => `${p[2 * i]},${p[2 * i + 1]}`));
    for (const p of own) {
      const mine = outline(p), c = centre(p);
      for (const chunk of chunks.values()) for (const b of chunk.buildings) {
        if (Math.hypot(b.p[0] - c[0], b.p[1] - c[1]) > 200) continue;
        const shared = [...outline(b.p)].filter((q) => mine.has(q)).length; // neighbours may share a wall, never the whole outline
        if (shared > mine.size / 2 || inside(centre(b.p), p)) bad.push(`${b.p.slice(0, 2)} repeats the one at ${c}`);
      }
    }
    none('repeated buildings');
  });
  it('lists Oslo rådhus as a landmark', () => {
    const hall = net.landmarks?.find((l) => l.id === 'radhuset');
    expect(hall).toBeDefined();
    expect(hall!.h).toBe(66);
    expect(hall!.y).toBeGreaterThan(0.5); expect(hall!.y).toBeLessThan(15);
    const c = centre(hall!.p);
    expect(Math.hypot(c[0] - 310, c[1] - 720)).toBeLessThan(60);
  });
  it('stays small', () => {
    expect(existsSync('public/map/network.json')).toBe(true);
    expect(readFileSync('public/map/network.json').length).toBeLessThan(4e6); // 3 MB until lines 1 to 5 came whole (tests/north.test.ts)
    for (const k of net.chunks) expect(readFileSync(`public/map/chunks/${k}.json`).length, k).toBeLessThan(250e3);
  });
});

describe('rules of the line', () => {
  it('has the suburban lines where the route descriptions put them', () => {
    const kinds = (name: string) => [...new Set(stops.filter((s) => s.name === name).map((s) => { const [x, z] = point(s.edge, s.s); return suburban(x, z); }))];
    for (const name of ['Øraker', 'Furulund', 'Skøyen', 'Sinsenkrysset', 'Ekebergparken', 'Holtet', 'Ljabru']) expect(kinds(name), name).toEqual([true]);
    for (const name of ['Thune', 'Majorstuen', 'Torshov', 'Storo', 'Grefsen stasjon', 'Kjelsås', 'Gaustadalléen', 'Jernbanetorget', 'Oslo Hospital']) expect(kinds(name), name).toEqual([false]);
  });
});

describe('announcements', () => {
  it('has a recording for every stop and every terminus', () => {
    for (const { name } of stops) if (!UNRECORDED.includes(voiceFile(name))) expect(existsSync(`public/voice/${voiceFile(name)}`), name).toBe(true);
    for (const d of lines.flatMap((l) => l.dirs)) { const { name } = stops[d.stops.at(-1)!]; expect(existsSync(`public/voice/${voiceFile(name)}`), name).toBe(true); }
  });
});
