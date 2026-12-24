import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { MX3000 } from '../src/sim/drives';
import { withMetro } from '../src/sim/metrolines';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
// @ts-expect-error the tools are plain JavaScript
import { CANT, DEFICIENCY } from '../tools/railway.mjs';

const REAL = 'public/map/network.json', hasMap = existsSync(REAL);

// The metro's speed limits come from its curves, banked, over a smoothed line (tools/railway.mjs, addLimits).
describe.skipIf(!hasMap)('the metro\'s speed limits', () => {
  const net: NetworkData = JSON.parse(readFileSync(REAL, 'utf8'));
  const line = (e: NetworkData['edges'][number]) => {
    const pts: { s: number; x: number; z: number }[] = [];
    for (let k = 0; k < e.p.length; k += 2) pts.push({ s: pts.length ? pts.at(-1)!.s + Math.hypot(e.p[k] - pts.at(-1)!.x, e.p[k + 1] - pts.at(-1)!.z) : 0, x: e.p[k], z: e.p[k + 1] });
    const scale = e.length / pts.at(-1)!.s;
    for (const p of pts) p.s *= scale;
    return pts;
  };
  const at = (pts: { s: number; x: number; z: number }[], s: number) => {
    let k = 1;
    while (k < pts.length - 1 && pts[k].s < s) k++;
    const p = pts[k - 1], q = pts[k], t = (s - p.s) / (q.s - p.s || 1);
    return [p.x + t * (q.x - p.x), p.z + t * (q.z - p.z)];
  };
  // The radius through the line 30 m either side: a chord of 60 m, over which one kink in OSM's line is spread out as on the ground.
  const radius = (pts: { s: number; x: number; z: number }[], s: number, half = 30) => {
    const [a, b, c] = [at(pts, s - half), at(pts, s), at(pts, s + half)], area2 = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    return area2 < 1e-9 ? Infinity : (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(a[0] - c[0], a[1] - c[1])) / (2 * area2);
  };
  const allows = (r: number) => Math.min(70, Math.floor(Math.sqrt((r * (CANT + DEFICIENCY)) / 11.8) / 5) * 5);
  // Where the line as drawn wobbles over 10 m, the game's passengers feel it (src/sim/service.ts): 2.3 m/s2 outwards at most.
  const footing = (r: number) => Math.max(10, Math.floor((Math.sqrt(2.3 * r) * 3.6) / 5) * 5);

  it('are nowhere lower for 100 m than the curves there allow, away from switches', () => {
    const low: string[] = [];
    let checked = 0;
    net.edges.forEach((e, i) => {
      if (!e.third || e.length < 180) return;
      const pts = line(e), step = 2;
      // What the curves allow every 2 m, kept 60 m from the ends of the edge, where switches are; each low value counts 16 m
      // either side of it, as a sign goes up before the curve and the train clears it.
      const ss: number[] = [], allowed: number[] = [];
      for (let s = 44; s <= e.length - 44; s += step) { ss.push(s); allowed.push(Math.min(allows(radius(pts, s)), footing(radius(pts, s, 5)))); }
      const spread = allowed.map((_, k) => Math.min(...allowed.slice(Math.max(0, k - 8), k + 9)));
      // A run of 100 m where the limit is 10 km/h or more under that should have had a sign of its own; a shorter one gains nothing, as a train hardly speeds up and slows again in it.
      let run = 0;
      ss.forEach((s, k) => {
        if (s < 60 || s > e.length - 60) return;
        checked++;
        const v = e.limits.filter((q) => q.s <= s).at(-1)!.v;
        run = spread[k] >= v + 10 ? run + step : 0;
        if (run === 100) low.push(`edge ${i} at ${Math.round(s - 100)} m, ${at(pts, s - 100).map(Math.round)}: ${v} km/h where the curves allow ${spread[k]}`);
      });
      run = 0;
    });
    expect(checked).toBeGreaterThan(10_000);
    expect(low).toEqual([]);
  });

  it('stay low where the curves are tight: the loop at Stortinget, the junctions at Carl Berners plass and Frøen, and Tøyen', () => {
    const lowest = (x: number, z: number) => {
      let v = Infinity;
      net.edges.forEach((e) => {
        if (!e.third) return;
        const pts = line(e);
        for (const p of pts) if (Math.hypot(p.x - x, p.z - z) < 20) v = Math.min(v, e.limits.filter((q) => q.s <= p.s).at(-1)!.v);
      });
      return v;
    };
    expect(lowest(632, 439)).toBeLessThanOrEqual(35); // the Stortinget loop, about 80 m round
    expect(lowest(694, 562)).toBeLessThanOrEqual(40);
    expect(lowest(2909, -915)).toBeLessThanOrEqual(30); // switches, which have no cant
    expect(lowest(-1037, -1647)).toBeLessThanOrEqual(35);
    expect(lowest(2594, 414)).toBeLessThanOrEqual(35);
  });

  // Line 2 Østerås – Ellingsrudåsen some 43 minutes, line 3 Kolsås – Mortensrud 57 (src/sim/metroplan.ts).
  it('let line 5 run end to end in about Ruter\'s 68 minutes, line 2 in about its 43 and line 3 in about its 57', () => {
    const network = new Network(withMetro(JSON.parse(readFileSync(REAL, 'utf8'))));
    for (const [id, most] of [['5', 72], ['2', 46], ['3', 60]] as const) for (const dir of [0, 1] as const) {
      const minutes = new Service(network, { kind: 'line', line: id, dir }, 'clear', () => 0.5, MX3000).timetable.at(-1)! / 60;
      expect(minutes, `${id} ${dir}`).toBeLessThanOrEqual(most);
    }
  });
});
