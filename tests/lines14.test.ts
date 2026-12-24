import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Link, NetworkData, StopSite } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { MX3000 } from '../src/sim/drives';
import { Network, key } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { closed, CROSSINGS, gates } from '../src/world/crossings';
import { closeMetroCrossings, METRO_CROSSINGS } from '../src/world/metro/levelcrossings';
import { OVERS, UNDERS } from '../src/world/metro/bridges/survey';
// @ts-expect-error: a tool of the map's, in plain JavaScript
import { raw14 } from '../tools/lines14.mjs';
// @ts-expect-error: as above
import { GRADES } from '../tools/metro.mjs';

// Lines 1 and 4 (docs/metro-plan.md): Holmenkollbanen from Frøen up to Frognerseteren on Kartverket's ground (tools/lines14.mjs), with its
// level crossings (src/world/metro/levelcrossings.ts).
const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const network = new Network(net), third = (l: { edge: number }) => !!net.edges[l.edge].third, stations = net.stops.filter(third);
const raw = raw14() as { tracks: { id: number; line: [number, number, number, number][] }[] };

/** Every sample of Kartverket's floor along the open tracks of lines 1 and 4, by 5 m cells. */
const floor = new Map<string, [number, number, number, number][]>(), cell = (x: number, z: number) => `${Math.floor(x / 5)},${Math.floor(z / 5)}`;
// With it each sample as Kartverket has it, and with the humps and dips narrower than 24 m taken out (a road over the track, a brook under a bridge's end).
for (const t of raw.tracks) {
  const y = t.line.map((p) => p[3]), n = y.length, run = (f: 'min' | 'max', v: number[]) => v.map((_, k) => Math[f](...v.slice(Math.max(0, k - 6), Math.min(n, k + 7))));
  const even = run('min', run('max', run('max', run('min', y))));
  t.line.forEach(([x, z], k) => { const c = cell(x, z); if (!floor.has(c)) floor.set(c, []); floor.get(c)!.push([x, z, y[k], even[k]]); });
}
const real = (x: number, z: number, evened = false): number | undefined => {
  let best: { d: number; h: number } | undefined;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [px, pz, h, e] of floor.get(cell(x + a * 5, z + b * 5)) ?? []) { const d = Math.hypot(px - x, pz - z); if (d < (best?.d ?? 1.5)) best = { d, h: evened ? e : h }; }
  return best?.h;
};
/** The metro's edges on the lines fetched, most of their samples on them: Holmenkollbanen past Frøen, and Lambertseterbanen past Brynseng. */
const of = (west: boolean) => net.edges.flatMap((e, i) => {
  if (!e.third) return [];
  let on = 0; for (let k = 0; k < e.y.length; k++) if (e.p[2 * k] < -900 === west && real(e.p[2 * k], e.p[2 * k + 1]) !== undefined) on++;
  return on > e.y.length / 2 ? [i] : [];
});
const HOLMENKOLL = of(true), EASTWARD = of(false), LAMBERTSETER = EASTWARD.filter((i) => net.edges[i].p[1] > 1000);
/** Line 5's in the open, on the same floor: Sognsvannsbanen, the Ring's ways beside it down to its tunnel by Berg, and Grorudbanen. */
const FIVE = EASTWARD.filter((i) => net.edges[i].p[1] <= 1000), BOTH = [...HOLMENKOLL, ...LAMBERTSETER, ...FIVE];

/** The links of the shortest way from a stop to a stop of a station that `ok` lets the way go on from, and that stop. */
function leg(at: StopSite, name: string, ok: (q: StopSite) => boolean): { out: Set<number>; hit: StopSite } | undefined {
  const into = (q: StopSite) => (q.dir === 1 ? q.s : net.edges[q.edge].length - q.s);
  const goal = stations.filter((q) => q.name === name && ok(q)), on = (l: Link) => goal.filter((q) => q.edge === l.edge && q.dir === l.dir);
  let hit = on(at).filter((q) => into(q) > into(at)).sort((a, b) => into(a) - into(b))[0];
  const prev = new Map<number, Link | null>([[key(at), null]]), queue: Link[] = [at];
  while (queue.length && !hit) { const l = queue.shift()!; for (const n of network.exits(l)) if (!prev.has(key(n))) { prev.set(key(n), l); hit = on(n).sort((a, b) => into(a) - into(b))[0]; if (hit) break; queue.push(n); } }
  if (!hit) return undefined;
  const out = new Set<number>();
  for (let l: Link | null | undefined = hit; l; l = prev.get(key(l))) out.add(key(l));
  return { out, hit };
}
/**
 * The links of the shortest way from a stop through stations named in turn, a set for each leg. Each station's stop is one the next
 * station can be reached from: at Brynseng the nearest is Østensjøbanen's, and Lambertseterbanen goes on from its own.
 */
function plan(from: StopSite, names: string[]): Set<number>[] | undefined {
  const legs: Set<number>[] = [];
  let at: StopSite = from;
  for (const [i, name] of names.entries()) {
    const then = names[i + 1], step = leg(at, name, (q) => then === undefined || !!leg(q, then, () => true));
    if (!step) return undefined;
    legs.push(step.out); at = step.hit;
  }
  return legs;
}
const from = (names: string[]): number => stations.filter((s) => s.name === names[0]).map((s) => ({ s, n: plan(s, names.slice(1))?.reduce((n, l) => n + l.size, 0) ?? Infinity })).sort((a, b) => a.n - b.n)[0].s.id;
/** Drives the MX3000 on the autopilot in free roam through the stations named in turn, setting the points for each leg; lists the stations served. */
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

const UP = ['Frøen', 'Steinerud', 'Vinderen', 'Gaustad', 'Ris', 'Slemdal', 'Gråkammen', 'Gulleråsen', 'Vettakollen', 'Skådalen', 'Midtstuen', 'Besserud', 'Holmenkollen', 'Voksenlia', 'Skogen', 'Lillevann', 'Voksenkollen', 'Frognerseteren'];
const TUNNEL = ['Majorstuen', 'Nationaltheatret', 'Stortinget', 'Jernbanetorget', 'Grønland', 'Tøyen'];
const SOUTH = ['Ensjø', 'Helsfyr', 'Brynseng', 'Høyenhall', 'Manglerud', 'Ryen', 'Brattlikollen', 'Karlsrud', 'Lambertseter', 'Munkelia', 'Bergkrystallen'];

describe('lines 1 and 4 on Holmenkollbanen and Lambertseterbanen', () => {
  it('has every station from Frøen to Frognerseteren and from Brynseng to Bergkrystallen, a stop on each track', () => {
    for (const name of [...UP, ...SOUTH.slice(3)]) expect(stations.filter((s) => s.name === name).length, name).toBe(2);
    // Lambertseterbanen is 5.9 km from Brynseng (en.wikipedia, "List of Oslo Metro lines"), some 5.4 of it past the bridges east of it.
    const lam = LAMBERTSETER.reduce((n, i) => n + net.edges[i].length, 0) / 1000;
    expect(lam).toBeGreaterThan(9.5); expect(lam).toBeLessThan(12);
    // About 11.6 km from Majorstuen (no.wikipedia, "Holmenkollbanen"): each track some 10.5 km past where the fetched floor begins.
    const km = HOLMENKOLL.reduce((n, i) => n + net.edges[i].length, 0) / 1000;
    expect(km).toBeGreaterThan(20); expect(km).toBeLessThan(23);
    // Sognsvannsbanen past Ullevål stadion is some 3 km, and Grorudbanen in the open from Økern to Rommen some 7 (OSM), with two tracks each.
    const five = FIVE.reduce((n, i) => n + net.edges[i].length, 0) / 1000;
    expect(five).toBeGreaterThan(14); expect(five).toBeLessThan(26);
  });

  it('is driven from Frognerseteren down by Majorstuen and the shared tunnel to Bergkrystallen, and back up', () => {
    const down = [...[...UP].reverse(), ...TUNNEL, ...SOUTH];
    for (const list of [down, [...down].reverse()]) expect(driveVia(from(list), list.slice(1), 5400)).toEqual(list);
  }, 120_000);

  it('lies on Kartverket\'s floor of the real line in the open, but under the roads over it and by its bridges', () => {
    // Under a road over the track Kartverket's floor is the road (at Manglerud 6 m over the rails); by a bridge's end or a tunnel's mouth
    // it falls away or climbs. Elsewhere the rails lie within a metre of the floor with its narrow humps taken out, and nearly all within
    // half a metre of the floor as it is.
    const bridges = net.edges.flatMap((e) => (e.third && (e.bridge || e.tunnel) ? [[e.p[0], e.p[1]], [e.p.at(-2)!, e.p.at(-1)!]] : []));
    const roads = (GRADES.roads as { at: [number, number] }[]).map((r) => r.at);
    const off: number[] = [], five: number[] = [], far: string[] = [];
    for (const i of BOTH) {
      const e = net.edges[i];
      if (e.bridge || e.tunnel) continue;
      for (let k = 0; k < e.y.length; k++) {
        const x = e.p[2 * k], z = e.p[2 * k + 1], h = real(x, z), even = real(x, z, true);
        if (h === undefined || even === undefined) continue;
        if (bridges.some(([a, b]) => Math.hypot(a - x, b - z) < 15) || roads.some(([a, b]) => Math.hypot(a - x, b - z) < 25)) continue;
        // On line 5 the bare ground also falls away along the bank before the footway below Holstein (checked below) and up to 45 m from a
        // bridge's end: there the rails go on over it, but never lie in it.
        if (FIVE.includes(i)) {
          if (Math.hypot(x - 831, z + 4561) < 29) continue;
          if (Math.hypot(x - 6223, z + 2534) < 30) continue; // Linderudveien, checked below
          if (e.y[k] > even && bridges.some(([a, b]) => Math.hypot(a - x, b - z) < 45)) continue;
        }
        (FIVE.includes(i) ? five : off).push(Math.abs(e.y[k] - h)); // each group by itself, so that neither hides the other's
        const d = e.y[k] - even;
        if (Math.abs(d) > 1) far.push(`${i} ${x.toFixed(0)},${z.toFixed(0)}: ${d.toFixed(2)} m`);
      }
    }
    off.sort((a, b) => a - b);
    expect(off.length).toBeGreaterThan(12000);
    expect(off[Math.floor(off.length * 0.99)]).toBeLessThan(0.5);
    five.sort((a, b) => a - b);
    expect(five.length).toBeGreaterThan(5000);
    expect(five[Math.floor(five.length * 0.99)]).toBeLessThan(0.5);
    expect(far).toEqual([]);
    // Over that footway the rails run straight on from the bank on one side to that on the other, which the model does have.
    let over = 0;
    for (const i of FIVE) {
      const e = net.edges[i], on = e.y.map((_, k) => k).filter((k) => Math.hypot(e.p[2 * k] - 831, e.p[2 * k + 1] + 4561) < 40); if (e.tunnel || on.length < 30) continue;
      const a = on[0], b = on.at(-1)!; over++;
      for (const k of [a, b]) expect(Math.abs(e.y[k] - real(e.p[2 * k], e.p[2 * k + 1])!), `edge ${i} at sample ${k}`).toBeLessThan(0.6);
      for (const k of on) expect(Math.abs(e.y[k] - e.y[a] - ((e.y[b] - e.y[a]) * (k - a)) / (b - a)), `edge ${i} at sample ${k}`).toBeLessThan(0.6);
    }
    expect(over).toBe(2);
    // Linderudveien passes over Grorudbanen at such a slant that its deck and banks lie over 35 m of the floor: the rails under it lie as low
    // as the floor to either side of it, which climbs from 141.8 to 142.4 m, and have no hump.
    let under = 0;
    for (const i of FIVE) { const e = net.edges[i]; if (!e.tunnel) e.y.forEach((y, k) => { if (Math.hypot(e.p[2 * k] - 6223, e.p[2 * k + 1] + 2534) < 30) { under++; expect(y, `edge ${i} at sample ${k}`).toBeGreaterThan(141.6); expect(y, `edge ${i} at sample ${k}`).toBeLessThan(142.5); } }); }
    expect(under).toBeGreaterThan(50);
  });

  it('climbs no steeper than the real line, some 6 %, and lies level at the stations where the real ground does', () => {
    const steep: string[] = [];
    for (const i of BOTH) {
      const e = net.edges[i], step = e.length / (e.y.length - 1), w = Math.max(1, Math.round(10 / step));
      for (let k = w; k < e.y.length; k++) { const g = Math.abs(e.y[k] - e.y[k - w]) / (w * step); if (g > 0.065) steep.push(`${i} ${e.p[2 * k].toFixed(0)},${e.p[2 * k + 1].toFixed(0)}: ${(g * 100).toFixed(1)} %`); }
    }
    expect(steep).toEqual([]);
    // From Frøen at some 60 m up to Frognerseteren at some 470 m (Kartverket).
    const at = (name: string) => stations.filter((s) => s.name === name).map((s) => network.pose(s.edge, s.s).y);
    for (const y of at('Frognerseteren')) { expect(y).toBeGreaterThan(450); expect(y).toBeLessThan(480); }
    for (const y of at('Holmenkollen')) { expect(y).toBeGreaterThan(260); expect(y).toBeLessThan(300); }
    for (const y of at('Bergkrystallen')) { expect(y).toBeGreaterThan(140); expect(y).toBeLessThan(175); }
  });

  it('runs under Rabben from Munkelia to Bergkrystallen in a tunnel, with land over it', () => {
    const chunks = new Map<string, { h: number[]; n: number }>();
    const land = (x: number, z: number): number => { // the map's own land, as drawn
      const ci = Math.floor(x / net.chunkSize), cj = Math.floor(z / net.chunkSize), id = `${ci}_${cj}`;
      if (!chunks.has(id)) { const t = JSON.parse(readFileSync(`public/map/chunks/${id}.json`, 'utf8')).terrain; chunks.set(id, { h: t.h, n: Math.round(Math.sqrt(t.h.length)) }); }
      const { h, n } = chunks.get(id)!, u = (x - ci * net.chunkSize) / 10, v = (z - cj * net.chunkSize) / 10, a = Math.min(n - 2, Math.floor(u)), b = Math.min(n - 2, Math.floor(v)), q = b * n + a, fu = u - a, fv = v - b;
      return (fu + fv < 1 ? h[q] + fu * (h[q + 1] - h[q]) + fv * (h[q + n] - h[q]) : h[q + n + 1] + (1 - fu) * (h[q + n] - h[q + n + 1]) + (1 - fv) * (h[q + 1] - h[q + n + 1])) / 100;
    };
    const rabben = (x: number, z: number) => x > 4700 && x < 5060 && z > 5550 && z < 5720;
    const tunnel = net.edges.flatMap((e, i) => (e.third && e.tunnel && rabben(e.p[0], e.p[1]) ? [i] : []));
    const km = tunnel.reduce((n, i) => n + net.edges[i].length, 0) / 1000;
    expect(km).toBeGreaterThan(0.5); expect(km).toBeLessThan(0.8); // some 300 m each track (OSM)
    const open = net.edges.filter((e) => e.third && !e.tunnel && rabben(e.p[0], e.p[1]));
    const thin: string[] = [];
    let samples = 0;
    for (const i of tunnel) {
      const e = net.edges[i];
      e.y.forEach((y, k) => {
        const x = e.p[2 * k], z = e.p[2 * k + 1];
        if (open.some((o) => o.y.some((_, m) => Math.hypot(o.p[2 * m] - x, o.p[2 * m + 1] - z) < 25))) return; // the mouths, where the land comes down
        samples++;
        if (land(x, z) - y < 6) thin.push(`${i} ${x.toFixed(0)},${z.toFixed(0)}: ${(land(x, z) - y).toFixed(1)} m`);
      });
    }
    expect(samples).toBeGreaterThan(150);
    expect(thin).toEqual([]);
  });

  it('has the roads over it and the paths under it surveyed on the rails as they are now (tools/metrobridges.mjs, run after each build)', () => {
    // The land by a road's deck is laid down to the surveyed rails (src/world/metro/bridges/crossings.ts): stale ones leave a bank over the track.
    const rails = net.edges.filter((e) => e.third), mine = (x: number, z: number) => (x < -900 && z < -1985) || (x > 3800 && z > 1250 && x < 5400 && z < 6000);
    const off: string[] = [];
    for (const site of [...OVERS, ...UNDERS].filter((o) => mine(...o.at))) for (const t of site.tracks) for (let i = 0; i + 2 < t.length; i += 15) {
      let best: { d: number; y: number } | undefined;
      for (const e of rails) for (let k = 0; k < e.y.length; k++) { const d = Math.hypot(e.p[2 * k] - t[i], e.p[2 * k + 1] - t[i + 1]); if (d < (best?.d ?? 1.5)) best = { d, y: e.y[k] }; }
      if (best && Math.abs(best.y - t[i + 2]) > 0.15) off.push(`${site.name} ${t[i].toFixed(0)},${t[i + 1].toFixed(0)}: ${(t[i + 2] - best.y).toFixed(2)} m`);
    }
    expect(off).toEqual([]);
  });

  it('has barriers at its level crossings, which close as a train comes and open once it has passed', () => {
    const all = gates(net), first = CROSSINGS.indexOf(METRO_CROSSINGS[0]);
    expect(first).toBeGreaterThan(0);
    // Every crossing on the line gets its posts and arms, near its tracks.
    METRO_CROSSINGS.forEach((c, i) => expect(all.filter((g) => g.crossing === first + i).length, c.of[0]).toBeGreaterThanOrEqual(2));
    // The six roads that cross it on the level (no.wikipedia, "Holmenkollbanen"), and the paths.
    expect(new Set(METRO_CROSSINGS.filter((c) => !c.by && c.w > 3).map((c) => c.of[0])).size).toBe(6);
    // A train up the line at Vinderen: closed as it comes, open again when it is well past.
    const vinderen = METRO_CROSSINGS.find((c) => c.of[0] === 'M Vinderen')!, stop = stations.filter((q) => q.name === 'Steinerud').find((q) => { const p = network.pose(q.edge, q.s, q.dir); return (vinderen.x - p.x) * p.dx + (vinderen.z - p.z) * p.dz > 0; })!;
    let link: Link = { edge: stop.edge, dir: stop.dir }, s = stop.s, shut = false, open = false;
    for (let m = 0; m < 1500; m += 2) {
      const e = net.edges[link.edge];
      s += 2 * link.dir;
      if (s < 0 || s > e.length) { const next = network.exits(link); if (!next.length) break; link = next.find((l) => third(l)) ?? next[0]; s = link.dir === 1 ? 0 : net.edges[link.edge].length; }
      closeMetroCrossings(network, [{ link, s }], closed);
      const p = network.pose(link.edge, s, link.dir), d = Math.hypot(p.x - vinderen.x, p.z - vinderen.z);
      if (d < 60) shut ||= closed.get('M Vinderen')!;
      if (shut && d > 200) { open = !closed.get('M Vinderen'); break; }
    }
    expect(shut).toBe(true); expect(open).toBe(true);
  });
});
