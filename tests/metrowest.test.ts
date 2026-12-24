import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Link, NetworkData, StopSite } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { MX3000 } from '../src/sim/drives';
import { metroBlocks } from '../src/sim/metroblocks';
import { metroLines } from '../src/sim/metrolines';
import { Network, key } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { OVERS, UNDERS } from '../src/world/metro/bridges/survey';
// @ts-expect-error: a tool of the map's, in plain JavaScript
import { kolsasRails } from '../tools/kolsas.mjs';

// Line 2 on Røabanen out to Østerås, and line 3's Kolsåsbanen from Smestad to Kolsås, joined at Jar by the trams' link from Øraker
// (docs/metro-plan.md; tools/kolsas.mjs and the west block of tools/metro.mjs).
const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const network = new Network(net), third = (l: { edge: number }) => !!net.edges[l.edge].third;
const stations = net.stops.filter(third);
const COMMON = ['Majorstuen', 'Nationaltheatret', 'Stortinget', 'Jernbanetorget', 'Grønland', 'Tøyen'];
// OSM's route relations 2636244 (line 2, Østerås – Ellingsrudåsen) and 2635251 (line 3, Kolsås – Mortensrud), west of Majorstuen.
const TWO = ['Østerås', 'Lijordet', 'Eiksmarka', 'Ekraveien', 'Røa', 'Hovseter', 'Holmen', 'Makrellbekken', 'Smestad', 'Borgen', ...COMMON];
const THREE = ['Kolsås', 'Hauger', 'Gjettum', 'Avløs', 'Haslum', 'Gjønnes', 'Bekkestua', 'Ringstabekk', 'Jar', 'Bjørnsletta', 'Åsjordet', 'Ullernåsen', 'Montebello', 'Smestad', 'Borgen', ...COMMON];
const NEW = [...TWO.slice(0, 3), ...THREE.slice(0, 13)];

/** The links of the shortest way from a stop through stations named in turn, a set for each leg, or undefined if there is none. */
function plan(from: StopSite, names: string[]): Set<number>[] | undefined {
  const legs: Set<number>[] = [], into = (q: StopSite) => (q.dir === 1 ? q.s : net.edges[q.edge].length - q.s);
  let at: StopSite = from;
  for (const name of names) {
    const goal = stations.filter((q) => q.name === name), on = (l: Link) => goal.filter((q) => q.edge === l.edge && q.dir === l.dir);
    let hit = on(at).filter((q) => into(q) > into(at)).sort((a, b) => into(a) - into(b))[0];
    const prev = new Map<number, Link | null>([[key(at), null]]), queue: Link[] = [at];
    while (queue.length && !hit) { const l = queue.shift()!; for (const n of network.exits(l)) if (third(n) && !prev.has(key(n))) { prev.set(key(n), l); hit = on(n).sort((a, b) => into(a) - into(b))[0]; if (hit) break; queue.push(n); } }
    if (!hit) return undefined;
    const out = new Set<number>();
    for (let l: Link | null | undefined = hit; l; l = prev.get(key(l))) out.add(key(l));
    legs.push(out);
    at = hit;
  }
  return legs;
}
const from = (names: string[]): number => stations.filter((s) => s.name === names[0]).map((s) => ({ s, n: plan(s, names.slice(1))?.reduce((n, l) => n + l.size, 0) ?? Infinity })).sort((a, b) => a.n - b.n)[0].s.id;
/** Drives the MX3000 on the autopilot in free roam, setting the points for the way through the stations named in turn, and lists the stops it serves. */
function driveVia(start: number, names: string[], seconds: number): string[] {
  const way = plan(net.stops[start], names);
  if (!way) return [];
  const service = new Service(network, { kind: 'free', depot: 'holtet', site: start }, 'clear', () => 0.5, MX3000), served: string[] = [];
  service.onStop = (event, _, stop) => { if (event === 'arrived' && served.at(-1) !== stop.site.name) served.push(stop.site.name); };
  for (let t = 0; t < seconds && served.length <= names.length; t += 1 / 20) {
    const p = service.points, leg = way[Math.min(way.length - 1, Math.max(0, served.length - 1))];
    if (p && !p.locked) { const i = p.options.findIndex((o) => leg.has(key(o))); if (i >= 0 && i !== p.chosen) service.setPoints(i); }
    autopilot(service); service.step(1 / 20);
    if (!third(service.path.locate(service.tram.s))) break;
  }
  return served;
}

/** The new track: the metro's edges that lie mostly on the rails of tools/kolsas.mjs. */
const pins = kolsasRails(), cells = new Map<string, number[][]>(), cell = (x: number, z: number) => `${Math.floor(x / 5)},${Math.floor(z / 5)}`;
for (const p of pins) { const c = cell(p[0] as number, p[1] as number); if (!cells.has(c)) cells.set(c, []); cells.get(c)!.push(p as number[]); }
const pin = (x: number, z: number) => { let b: { d: number; y: number } | undefined; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const p of cells.get(cell(x + a * 5, z + c * 5)) ?? []) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < (b?.d ?? 1.3)) b = { d, y: p[2] }; } return b; };
const mine = net.edges.flatMap((e, i) => { if (!e.third) return []; let n = 0; for (let k = 0; k < e.y.length; k++) if (pin(e.p[2 * k], e.p[2 * k + 1])) n++; return n > e.y.length / 2 ? [i] : []; });

describe('line 2 to Østerås and line 3 to Kolsås', () => {
  it('has every station of OSM\'s route relations, a stop on each track, with its platform', () => {
    for (const name of NEW) {
      const own = stations.filter((s) => s.name === name);
      expect(own.length, name).toBe(2);
      expect(new Set(own.map((s) => s.edge * 2 + s.dir)).size, name).toBe(2);
      for (const s of own) expect(s.to - s.from, name).toBeGreaterThan(100);
    }
    expect(mine.reduce((m, i) => m + net.edges[i].length, 0)).toBeGreaterThan(29000); // both tracks, 30.4 km
  });

  it('is line 2 from Østerås through the shared tunnel to Tøyen, driven both ways', () => {
    for (const list of [TWO, [...TWO].reverse()]) expect(driveVia(from(list), list.slice(1), 3600)).toEqual(list);
  });

  it('is line 3 from Kolsås by the junction at Smestad through the shared tunnel to Tøyen, driven both ways', () => {
    for (const list of [THREE, [...THREE].reverse()]) expect(driveVia(from(list), list.slice(1), 3600)).toEqual(list);
  });

  it('runs lines 2 and 3 from their ends in the west, the way each piece of track is driven', () => {
    const lines = metroLines(net);
    for (const [id, first] of [['2', 'Østerås'], ['3', 'Kolsås']]) {
      const l = lines.find((q) => q.id === id)!;
      expect(l, id).toBeDefined();
      expect(net.stops[l.dirs[0].stops[0]].name).toBe(first);
      expect(net.stops[l.dirs[1].stops.at(-1)!].name).toBe(first);
      for (const d of l.dirs) for (const k of d.path) expect([0, k.dir], `line ${id}: edge ${k.edge}`).toContain(net.edges[k.edge].way);
    }
  });

  it('ends at the buffers just past the platforms at Østerås and Kolsås, with points before them to either track', () => {
    // Both are stub ends: each track stops a few metres past the platform (OSM's buffer stops), and a train goes back out the way it came.
    for (const name of ['Østerås', 'Kolsås']) {
      const own = stations.filter((s) => s.name === name), ends = own.filter((s) => network.exits(s).length === 0);
      expect(ends.length, name).toBe(1);
      for (const s of ends) { const left = s.dir === 1 ? net.edges[s.edge].length - s.s : s.s; expect(left, name).toBeGreaterThan(1); expect(left, name).toBeLessThan(40); }
      // From either platform, back out, a train can reach both tracks of the line towards town.
      for (const s of own) {
        const back: Link = network.exits(s).length ? { edge: s.edge, dir: s.dir } : { edge: s.edge, dir: -s.dir as 1 | -1 };
        let l = back, split = 0;
        for (let k = 0; k < 6 && !split; k++) { const n = network.exits(l).filter(third); if (n.length > 1) split++; else if (n.length) l = n[0]; else break; }
        expect(split, name).toBe(1);
      }
    }
  });

  it('parts from Røabanen at Smestad, over the flat crossing, towards Montebello', () => {
    // From Smestad on the way out the points go to Makrellbekken or to Montebello.
    const out = stations.filter((s) => s.name === 'Smestad').filter((s) => { const w = plan(s, ['Montebello']), r = plan(s, ['Makrellbekken']); return w && r; });
    expect(out.length).toBeGreaterThanOrEqual(1);
    for (const s of out) {
      let l: Link = { edge: s.edge, dir: s.dir }, split = 0;
      for (let k = 0; k < 6; k++) { const n = network.exits(l); if (n.length > 1) { split++; break; } if (!n.length) break; l = n[0]; }
      expect(split).toBe(1);
    }
  });

  it('meets the trams\' tracks east of Jar, round their stop there and by the buffers at Bekkestua, and nowhere else', () => {
    // Each on both of the metro's tracks (JAR in tools/railway.mjs), at OpenStreetMap's points.
    const real = [[-5729, -899], [-5729, -899], [-6187.6, -758.8], [-6184.4, -755.8], [-6276.5, -665.4], [-6273.6, -662.4], [-7498.7, -7], [-7534.5, 21.2]];
    const joins = new Set<number>();
    net.edges.forEach((e) => { if (!e.third) for (const end of ['a', 'b'] as const) if (e.next[end].some(third)) joins.add(e[end]); });
    expect(joins.size).toBe(real.length);
    for (const n of joins) { const p = net.nodes[n], k = real.findIndex(([x, z]) => Math.hypot(p.x - x, p.z - z) < 5); expect(k, `${p.x}, ${p.z}`).toBeGreaterThanOrEqual(0); real.splice(k, 1); }
    // Only track under the metro's signals does: it is marked as the metro's.
    net.edges.forEach((e) => { if (!e.third) for (const end of ['a', 'b'] as const) if (e.next[end].some(third)) expect(e.metro).toBe(true); });
  });

  it('lies on Kartverket\'s floor of the real line, no steeper than the T-bane climbs', () => {
    let near = 0, worst = 0, steepest = 0;
    for (const i of mine) {
      const e = net.edges[i], h = e.length / (e.y.length - 1), w = Math.max(1, Math.round(10 / h));
      for (let k = 0; k < e.y.length; k++) { const q = pin(e.p[2 * k], e.p[2 * k + 1]); if (q) { near++; worst = Math.max(worst, Math.abs(q.y - e.y[k])); } }
      for (let k = w; k < e.y.length; k++) steepest = Math.max(steepest, Math.abs(e.y[k] - e.y[k - w]) / (w * h));
    }
    expect(near).toBeGreaterThan(12000);
    expect(worst).toBeLessThan(1);
    expect(steepest).toBeLessThan(0.06);
  });

  it('has no level crossing: the roads and paths over it on bridges, those under it in short tunnels', () => {
    // Every way OSM has crossing the new track in the open is one of the bridges or underpasses of src/world/metro/bridges/, or Jar bru,
    // which the structures at Jar have (src/world/structures/west).
    const open = mine.filter((i) => !net.edges[i].tunnel && !net.edges[i].bridge);
    const chunks = new Set(open.flatMap((i) => { const e = net.edges[i], out: string[] = []; for (let k = 0; k < e.y.length; k += 5) out.push(`${Math.floor(e.p[2 * k] / net.chunkSize)}_${Math.floor(e.p[2 * k + 1] / net.chunkSize)}`); return out; }));
    const segs = open.flatMap((i) => { const p = net.edges[i].p, out: number[][] = []; for (let k = 2; k < p.length; k += 2) out.push([p[k - 2], p[k - 1], p[k], p[k + 1]]); return out; });
    const places = [...OVERS.map((o) => o.at), ...UNDERS.map((u) => u.at), [-5942, -918]];
    const level: string[] = [];
    for (const k of chunks) {
      if (!net.chunks.includes(k)) continue;
      const c: { roads: { t: string; p: number[] }[] } = JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8'));
      for (const r of c.roads) for (let i = 2; i < r.p.length; i += 2) for (const [cx, cz, dx, dz] of segs) {
        const [ax, az, bx, bz] = [r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]], ux = bx - ax, uz = bz - az, vx = dx - cx, vz = dz - cz, d = ux * vz - uz * vx;
        if (Math.abs(d) < 1e-9) continue;
        const t = ((cx - ax) * vz - (cz - az) * vx) / d, u = ((cx - ax) * uz - (cz - az) * ux) / d;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const x = ax + t * ux, z = az + t * uz;
        if (!places.some(([px, pz]) => Math.hypot(px - x, pz - z) < 25)) level.push(`${r.t} ${x.toFixed(0)},${z.toFixed(0)}`);
      }
    }
    expect([...new Set(level)]).toEqual([]);
    expect(OVERS.filter((o) => / at (Hauger|Gjettum|Avløs|Haslum|Gjønnes|Bekkestua|Ringstabekk|Jar|Bjørnsletta|Åsjordet|Montebello|Eiksmarka)$/.test(o.name)).length).toBeGreaterThanOrEqual(15);
  });

  it('has its main signals past every platform and before the points, on the new track too', () => {
    const blocks = metroBlocks(network), at = new Set(blocks.signals.map((g) => g.link.edge));
    for (const name of NEW) for (const s of stations.filter((q) => q.name === name)) {
      const end = network.exits(s).length === 0;
      expect(end || blocks.signals.some((g) => g.name === name && g.kind === 'exit'), name).toBe(true);
    }
    expect(mine.filter((i) => at.has(i)).length).toBeGreaterThan(30);
  });

  it('has speed limits of its own on all of it, no faster than the MX3000 runs', () => {
    for (const i of mine) {
      const l = net.edges[i].limits;
      expect(l?.length, `edge ${i}`).toBeGreaterThan(0);
      for (const q of l!) { expect(q.v).toBeGreaterThan(0); expect(q.v).toBeLessThanOrEqual(70); }
    }
  });
});
