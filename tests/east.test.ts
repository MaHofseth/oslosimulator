import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { MX3000 } from '../src/sim/drives';
import { withMetro } from '../src/sim/metrolines';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { metroBlocks } from '../src/sim/metroblocks';
import { UNDERS } from '../src/world/metro/bridges/survey';
import { LIDS } from '../src/world/metro/lids';
// @ts-expect-error: a tool of the map's, in plain JavaScript
import { EASTBOX } from '../tools/eastmetro.mjs';
// @ts-expect-error: as above
import { ground } from '../tools/kept.mjs';
// @ts-expect-error: as above
import { GRADES } from '../tools/metro.mjs';

// Lines 2 and 3 east of Tøyen (tools/eastmetro.mjs): the common track to Brynseng and Hellerud, Furusetbanen to Ellingsrudåsen and
// Østensjøbanen to Mortensrud, on Kartverket's ground in the open and in their tunnels where the real lines go under.
const net = withMetro(JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData), network = new Network(net);
const raw = ground('eastmetro-dtm1.json') as { tracks: { id: number; line: [number, number, number, number][] }[]; land: [number, number, number][] };
const third = (l: { edge: number }) => !!net.edges[l.edge].third;
// Lambertseterbanen past Brynseng is lines 1 and 4's (tests/lines14.test.ts).
const mine = (x: number, z: number) => EASTBOX(x, z) && !(x < 5300 && z > 1215);
const EAST = net.edges.flatMap((e, i) => (e.third && e.y.every((_, k) => mine(e.p[2 * k], e.p[2 * k + 1])) ? [i] : []));
const step = (i: number) => net.edges[i].length / (net.edges[i].y.length - 1);

const COMMON = ['Ensjø', 'Helsfyr', 'Brynseng', 'Hellerud'];
const FURUSET = [...COMMON, 'Tveita', 'Haugerud', 'Trosterud', 'Lindeberg', 'Furuset', 'Ellingsrudåsen'];
const OSTENSJO = [...COMMON, 'Godlia', 'Skøyenåsen', 'Oppsal', 'Ulsrud', 'Bøler', 'Bogerud', 'Skullerud', 'Mortensrud'];
/** Where the real lines run under the ground, or under a lid with a road or a house on it (Olaf Helsets vei, Trosterud senter). */
const COVERED = new Set([1062074332, 1062074333, 145715078, 196113218]);

/** Kartverket's floor along the tracks in the open, by 5 m cells, with the humps and dips narrower than 24 m taken out. */
const floor = new Map<string, [number, number, number][]>(), cell = (x: number, z: number) => `${Math.floor(x / 5)},${Math.floor(z / 5)}`;
const bridgeEnds = net.edges.flatMap((e) => (e.bridge ? [[e.p[0], e.p[1]], [e.p.at(-2)!, e.p.at(-1)!]] : []));
for (const t of raw.tracks) {
  if (COVERED.has(t.id)) continue;
  const y = t.line.map((p) => p[3]), n = y.length, run = (f: 'min' | 'max', v: number[]) => v.map((_, k) => Math[f](...v.slice(Math.max(0, k - 6), Math.min(n, k + 7))));
  const even = run('min', run('max', run('max', run('min', y))));
  // Where it falls to a bridge's end more steeply than any metro climbs it is the bank under the deck, which OSM has begin some metres too late
  // (at 7500,-910 it drops 5.7 m in 20): there the rails have to keep the height at the top of the bank.
  for (const [end, on] of [[0, 1], [n - 1, -1]] as const) {
    if (!bridgeEnds.some(([x, z]) => Math.hypot(x - t.line[end][0], z - t.line[end][1]) < 2)) continue;
    let top = end; for (let k = end; k >= 0 && k < n && Math.abs(t.line[k][2] - t.line[end][2]) <= 44; k += on) if (even[k] > even[top] + 0.02) top = k;
    if (even[top] - even[end] > 0.07 * Math.abs(t.line[top][2] - t.line[end][2]) + 1) for (let k = end; k !== top; k += on) even[k] = even[top];
  }
  t.line.forEach(([x, z], k) => { const c = cell(x, z); if (!floor.has(c)) floor.set(c, []); floor.get(c)!.push([x, z, even[k]]); });
}
const real = (x: number, z: number): number | undefined => {
  let best: { d: number; h: number } | undefined;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [px, pz, h] of floor.get(cell(x + a * 5, z + b * 5)) ?? []) { const d = Math.hypot(px - x, pz - z); if (d < (best?.d ?? 1.5)) best = { d, h }; }
  return best?.h;
};
/** The map's own land, as drawn. */
const chunks = new Map<string, { h: number[]; n: number }>();
const land = (x: number, z: number): number => {
  const ci = Math.floor(x / net.chunkSize), cj = Math.floor(z / net.chunkSize), id = `${ci}_${cj}`;
  if (!chunks.has(id)) { const t = JSON.parse(readFileSync(`public/map/chunks/${id}.json`, 'utf8')).terrain; chunks.set(id, { h: t.h, n: Math.round(Math.sqrt(t.h.length)) }); }
  const { h, n } = chunks.get(id)!, u = (x - ci * net.chunkSize) / 10, v = (z - cj * net.chunkSize) / 10, a = Math.min(n - 2, Math.floor(u)), b = Math.min(n - 2, Math.floor(v)), q = b * n + a, fu = u - a, fv = v - b;
  return (fu + fv < 1 ? h[q] + fu * (h[q + 1] - h[q]) + fv * (h[q + n] - h[q]) : h[q + n + 1] + (1 - fu) * (h[q + n] - h[q + n + 1]) + (1 - fv) * (h[q + 1] - h[q + n + 1])) / 100;
};

describe('lines 2 and 3 east of Tøyen', () => {
  it('have every station of OSM\'s routes, a stop on each track, and four at Brynseng where Lambertseterbanen runs beside', () => {
    const stations = net.stops.filter(third);
    for (const name of [...new Set([...FURUSET, ...OSTENSJO])]) expect(stations.filter((s) => s.name === name).length, name).toBe(name === 'Brynseng' ? 4 : 2);
    const km = EAST.reduce((n, i) => n + net.edges[i].length, 0) / 1000;
    // Tøyen – Ellingsrudåsen about 10 km and Brynseng – Mortensrud about 8 (en.wikipedia), each on two tracks, with the crossovers.
    expect(km).toBeGreaterThan(36);
    expect(km).toBeLessThan(46);
  });

  it('are driven from Tøyen to Ellingsrudåsen and to Mortensrud and back, calling at every station on the way', () => {
    for (const [id, east] of [['2', FURUSET], ['3', OSTENSJO]] as const) for (const dir of [0, 1] as const) {
      const line = net.lines.find((l) => l.id === id && l.dirs[0].stops.every((s) => third(net.stops[s])))!, d = line.dirs[dir], names = d.stops.map((s) => net.stops[s].name);
      const from = names.indexOf(dir === 0 ? 'Tøyen' : east.at(-1)!), served: string[] = [];
      const service = new Service(network, { kind: 'line', line: id, dir, from }, 'clear', () => 0.5, MX3000);
      service.onStop = (event, _, stop) => { if (event === 'arrived') served.push(stop.site.name); };
      service.toggleDoors();
      for (let t = 0; t < 3600 && served.length < east.length + 1; t += 0.1) { autopilot(service); service.step(0.1); }
      expect(served.slice(0, east.length + 1), `${id} ${dir}`).toEqual(dir === 0 ? ['Tøyen', ...east] : [...east].reverse().concat('Tøyen'));
      expect(service.redsPassed).toBe(0);
    }
  }, 120_000);

  it('part at Brynseng: from Helsfyr on to Hellerud, and on to Lambertseterbanen beside it', () => {
    const at = (x: number, z: number) => net.edges.flatMap((e, i) => (e.third && e.y.some((_, k) => Math.hypot(e.p[2 * k] - x, e.p[2 * k + 1] - z) < 4) ? [i] : []));
    // The points by 4320,883 eastbound, and the tracks that leave them: the Østensjø line's and Lambertseterbanen's.
    const near = at(4320, 883).flatMap((i) => [net.edges[i].a, net.edges[i].b]);
    const out = new Set(net.edges.flatMap((e, i) => (e.third && (near.includes(e.a) || near.includes(e.b)) ? [i] : [])));
    expect(out.size).toBeGreaterThanOrEqual(3);
  });

  // Ruter's lines climb at up to some 6 %; the approaches to the flying junctions at Brynseng and Hellerud a little more, to clear the tunnels under.
  it('lie on Kartverket\'s floor in the open, at Ruter\'s gradients, level through the stations', () => {
    let on = 0, all = 0;
    const off: string[] = [], steep: string[] = [];
    for (const i of EAST) {
      const e = net.edges[i];
      for (let k = 1; k < e.y.length; k++) {
        const g = Math.abs(e.y[k] - e.y[k - 1]) / step(i), x = e.p[2 * k], z = e.p[2 * k + 1];
        if (step(i) > 1.2 && g > 0.07) steep.push(`${i} ${x.toFixed(0)},${z.toFixed(0)} ${(g * 100).toFixed(1)} %`);
      }
      if (e.tunnel || e.bridge) continue;
      e.y.forEach((y, k) => {
        const h = real(e.p[2 * k], e.p[2 * k + 1]);
        if (h === undefined) return;
        all++;
        if (Math.abs(y - h) < 1) on++;
        else if (Math.abs(y - h) > 2.5) off.push(`${i} ${e.p[2 * k].toFixed(0)},${e.p[2 * k + 1].toFixed(0)}: ${(y - h).toFixed(2)} m`);
      });
    }
    expect(all).toBeGreaterThan(8000);
    expect(on / all).toBeGreaterThan(0.96);
    expect(off).toEqual([]);
    expect(steep).toEqual([]);
    // Each platform level along, as on the real line.
    for (const s of net.stops.filter((q) => third(q) && [...FURUSET, ...OSTENSJO].includes(q.name))) {
      const e = net.edges[s.edge], k = Math.round(s.s / step(s.edge)), r = Math.round(40 / step(s.edge));
      const ys = e.y.slice(Math.max(0, k - r), k + r + 1);
      // Under 2.5 %: Ensjø's platforms reach out of the tunnel onto the real floor, which falls 2 %.
      expect((Math.max(...ys) - Math.min(...ys)) / (ys.length * step(s.edge)), `${s.name} #${s.id}`).toBeLessThan(0.025);
    }
  });

  it('run under the ground where the real lines do, with land over the tunnels', () => {
    const tunnel = EAST.filter((i) => net.edges[i].tunnel), km = tunnel.reduce((n, i) => n + net.edges[i].length, 0) / 1000;
    // Helsfyr, under Hellerud, Tveita, Trosterud, Lindeberg to Ellingsrudåsen, Oppsal, Bogerud to Mortensrud: some 15 km of tunnel track.
    expect(km).toBeGreaterThan(10);
    const thin: string[] = [];
    let samples = 0;
    for (const i of tunnel) {
      const e = net.edges[i];
      e.y.forEach((y, k) => {
        const x = e.p[2 * k], z = e.p[2 * k + 1];
        // Away from the mouths, where the land comes down to the track.
        const mouth = EAST.some((j) => !net.edges[j].tunnel && net.edges[j].y.some((_, m) => Math.hypot(net.edges[j].p[2 * m] - x, net.edges[j].p[2 * m + 1] - z) < 60));
        if (mouth) return;
        samples++;
        if (land(x, z) - y < 7.7) thin.push(`${i} ${x.toFixed(0)},${z.toFixed(0)}: ${(land(x, z) - y).toFixed(1)} m`);
      });
    }
    expect(samples).toBeGreaterThan(2000);
    expect(thin.length / samples).toBeLessThan(0.02);
  });

  it('have no level crossing: every road and path crosses the open track on a bridge, or under it', () => {
    const tracks = EAST.filter((i) => !net.edges[i].tunnel && !net.edges[i].bridge).map((i) => net.edges[i].p);
    /** Where a piece of road crosses the open track, if it does. */
    const across = (ax: number, az: number, bx: number, bz: number): [number, number] | undefined => {
      for (const p of tracks) for (let i = 2; i < p.length; i += 2) {
        const cx = p[i - 2], cz = p[i - 1], ux = bx - ax, uz = bz - az, vx = p[i] - cx, vz = p[i + 1] - cz, d = ux * vz - uz * vx;
        if (Math.abs(d) < 1e-9) continue;
        const t = ((cx - ax) * vz - (cz - az) * vx) / d, u = ((cx - ax) * uz - (cz - az) * ux) / d;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [ax + t * ux, az + t * uz];
      }
      return undefined;
    };
    // On a bridge of its own (GRADES.roads in tools/metro.mjs, drawn by src/world/metro/bridges/), or in a tunnel under (UNDERS).
    const over = (GRADES.roads as { at: [number, number] }[]).map((r) => r.at).filter(([x, z]) => mine(x, z));
    expect(over.length).toBeGreaterThanOrEqual(20);
    const level: string[] = [], seen = new Set<string>();
    for (let ci = 6; ci <= 18; ci++) for (let cj = -6; cj <= 16; cj++) {
      let c: { roads: { t: string; p: number[] }[] };
      try { c = JSON.parse(readFileSync(`public/map/chunks/${ci}_${cj}.json`, 'utf8')); } catch { continue; }
      for (const r of c.roads) for (let i = 2; i < r.p.length; i += 2) {
        if (!mine(r.p[i], r.p[i + 1])) continue;
        const k = `${r.p[i - 2]},${r.p[i - 1]},${r.p[i]},${r.p[i + 1]}`;
        const c = seen.has(k) ? undefined : across(r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]);
        seen.add(k);
        if (!c || [...over, ...UNDERS.map((u) => u.at)].some((a) => Math.hypot(a[0] - c[0], a[1] - c[1]) < 12)) continue;
        level.push(`${r.t} ${c[0].toFixed(0)},${c[1].toFixed(0)}`);
      }
    }
    expect(level).toEqual([]);
  });

  it('run under their lids: Mortensrudveien, Olaf Helsets vei with the kiosk at Skullerud, and Trosterud senter', () => {
    // The track there is a tunnel however shallow (lidded in tools/eastmetro.mjs), the street on the land over it, and the houses on the lid.
    const under = (x: number, z: number) => net.edges.filter((e) => e.third && e.y.some((_, k) => Math.hypot(e.p[2 * k] - x, e.p[2 * k + 1] - z) < 3));
    for (const [x, z] of [[5658, 7645], [5661, 7652], [6265, 5845], [6264, 5825], [7679, -966], [7650, -960]]) {
      expect(under(x, z).length, `${x},${z}`).toBeGreaterThan(0);
      expect(under(x, z).every((e) => e.tunnel), `${x},${z}`).toBe(true);
    }
    for (const name of [/kiosk over the track at Skullerud/, /Trosterud senter/]) expect(LIDS.filter((l) => name.test(l.name))).toHaveLength(1);
    // Out in the open again past them: Mortensrud's platforms, Skullerud's, and the track west of Trosterud.
    for (const [x, z] of [[5690, 7712], [6268, 5800], [7600, -950]]) expect(under(x, z).some((e) => !e.tunnel), `${x},${z}`).toBe(true);
  });

  it('have signals past every platform, both ways, and speed limits all along', () => {
    const sigs = metroBlocks(network).signals.map((g) => ({ edge: g.link.edge, dir: g.link.dir, s: g.s })).filter((g) => EAST.includes(g.edge));
    expect(sigs.length).toBeGreaterThan(50);
    for (const s of net.stops.filter((q) => third(q) && [...FURUSET, ...OSTENSJO].includes(q.name))) {
      // On the stop's own edge ahead of it, or near by on the next (tests/metrosignals.test.ts follows each way on).
      const where = (g: { edge: number; s: number }) => { const e = net.edges[g.edge], k = Math.round(g.s / step(g.edge)); return [e.p[2 * k], e.p[2 * k + 1]]; };
      const [x, z] = where(s), ahead = sigs.some((g) => (g.edge === s.edge ? g.dir === s.dir && (s.dir === 1 ? g.s > s.s : g.s < s.s) : true) && Math.hypot(where(g)[0] - x, where(g)[1] - z) < 200);
      expect(ahead, `${s.name} #${s.id}`).toBe(true);
    }
    for (const i of EAST) for (const l of net.edges[i].limits) { expect(l.v).toBeGreaterThanOrEqual(10); expect(l.v).toBeLessThanOrEqual(70); }
  });
});
