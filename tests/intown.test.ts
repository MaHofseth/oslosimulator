import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { CROWN_RING, girth, LETTERS, LIGHTS, lights, railHeights, ROWS } from '../src/world/areas/intown';
import { Mesher } from '../src/world/mesh';
import { lawn, LAWNS, lawns, POPLARS } from '../src/world/street/lawns';

const map = new URL('../public/map/', import.meta.url), net = JSON.parse(readFileSync(new URL('network.json', map), 'utf8')) as NetworkData, size = net.chunkSize;
const chunk = (x: number, z: number): ChunkData => JSON.parse(readFileSync(new URL(`chunks/${Math.floor(x / size)}_${Math.floor(z / size)}.json`, map), 'utf8')) as ChunkData;
/** Metres from a place to a line. */
const off = (x: number, z: number, p: readonly number[], step = 2): number => {
  let best = Infinity;
  for (let i = step; i < p.length; i += step) { const ax = p[i - step], az = p[i - step + 1], dx = p[i] - ax, dz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z)); }
  return best;
};
const rails = (x: number, z: number): number => Math.min(...net.edges.filter((e) => !e.tunnel).map((e) => off(x, z, e.p)));
const trees = Array.from({ length: POPLARS.length / 3 }, (_, i) => [POPLARS[i * 3], POPLARS[i * 3 + 1], POPLARS[i * 3 + 2]] as const);
/** The house of a colour nearest to a place. */
const house = (x: number, z: number) => chunk(x, z).buildings.reduce((a, b) => { const d = (q: typeof a): number => { let s = 0, t = 0; for (let i = 0; i < q.p.length; i += 2) { s += q.p[i]; t += q.p[i + 1]; } const n = q.p.length / 2; return Math.hypot(s / n - x, t / n - z); }; return d(b) < d(a) ? b : a; });

describe('the rails in grass in Kirkeveien and Sognsveien', () => {
  it('lie in the lawns, which end where streets cross', () => {
    for (const l of LAWNS) for (let i = 0; i < l.length; i += 3) { expect(l[i + 2]).toBeGreaterThan(2); expect(l[i + 2]).toBeLessThan(4); expect(rails(l[i], l[i + 1])).toBeLessThan(3.2); }
    const crossings = LAWNS.flatMap((l) => [[l[0], l[1]], [l.at(-3)!, l.at(-2)!]]); expect(crossings).toHaveLength(22);
    for (const l of LAWNS) { const cs = chunk(l[0], l[1]); for (const r of cs.roads) if (r.t === 'x') for (let i = 0; i < r.p.length; i += 2) if (off(r.p[i], r.p[i + 1], l, 3) < 1) expect(lawn(r.p[i], r.p[i + 1]), `zebra at ${r.p[i]},${r.p[i + 1]}`).toBe(false); }
  });
  it('have outlines in every square they touch, and nowhere else', () => {
    expect(lawns(-1500, -1000, 500).length).toBeGreaterThan(1); expect(lawns(0, -2500, 500).length).toBeGreaterThan(1); expect(lawns(2000, 0, 500)).toEqual([]);
    for (const p of lawns(-1500, -1000, 500)) expect(p.length % 2).toBe(0);
  });
  it('have their narrow trees clear of the trams', () => {
    expect(trees.length).toBe(60); expect(ROWS[0][0]).toBe(0); expect(ROWS.at(-1)![1]).toBe(60); ROWS.forEach((r, i) => i && expect(r[0]).toBe(ROWS[i - 1][1]));
    for (const [i, [x, z, h]] of trees.entries()) {
      const free = rails(x, z) - 1.325; expect(lawn(x, z), `tree ${i}`).toBe(true); expect(free, `tree ${i}`).toBeGreaterThan(0.6);
      for (let y = 0.5; y < 3.7; y += 0.2) { // as wide as it can be anywhere beside a tram
        const t = (y + 0.15) / (h + 1), k = CROWN_RING.findIndex((r) => r[1] >= t), [r0, y0] = CROWN_RING[Math.max(0, k - 1)], [r1, y1] = CROWN_RING[Math.max(k, 0)], r = k < 1 ? 0.16 : r0 + ((r1 - r0) * (t - y0)) / (y1 - y0);
        expect(r * girth(h, 1) * 1.16, `tree ${i} at ${y.toFixed(1)} m`).toBeLessThan(free);
      }
    }
    for (const [a, b] of ROWS) { const at = trees.slice(a, b).map(([x, z]) => [x, z] as const), ys = railHeights(net, at); for (const y of ys) { expect(y).toBeGreaterThan(20); expect(y).toBeLessThan(110); } }
  });
});

describe('the houses in town and round Ullevål', () => {
  it('have their colours, roofs and fronts', () => {
    const red = house(337, -196), blue = house(320, -209), school = house(-186, 627), law = house(512, 147), home = house(315, -1909);
    const part = (css: string | undefined, i: number): number => parseInt(css!.slice(1 + i * 2, 3 + i * 2), 16);
    expect(part(red.c, 0)).toBeGreaterThan(part(red.c, 2) + 50); expect(part(blue.c, 2)).toBeGreaterThan(part(blue.c, 0) + 20); expect(red.f).toBe(4);
    expect(school.f).toBe(7); expect(school.g).toBe(1); expect(law.h).toBeGreaterThan(28); expect(home.r).toBeGreaterThan(2); expect(home.rc).toBeDefined();
  });
  it('keep Frydenlund bryggeri as an old front with the offices behind it, and its name above the windows', () => {
    const near = chunk(LETTERS.x, LETTERS.z).buildings.filter((b) => b.p.some((_, i) => i % 2 === 0 && Math.hypot(b.p[i] - 300, b.p[i + 1] + 285) < 34) && b.c && b.f && (b.f === 3 || b.f === 2));
    const front = near.find((b) => b.h === 9.2)!; expect(front.f).toBe(3); expect(off(LETTERS.x, LETTERS.z, front.p)).toBeLessThan(0.4); expect(near.filter((b) => b.h > 17).length).toBeGreaterThanOrEqual(3);
    for (const b of near) for (const t of b.t ?? []) { // nothing hangs in the air beside its roof
      let inside = false; for (let i = 0, j = b.p.length - 2; i < b.p.length; j = i, i += 2) if (b.p[i + 1] > t[2] !== b.p[j + 1] > t[2] && t[1] < ((b.p[j] - b.p[i]) * (t[2] - b.p[i + 1])) / (b.p[j + 1] - b.p[i + 1]) + b.p[i]) inside = !inside;
      expect(inside).toBe(true);
    }
  });
  it('leave the tracks free of new trees and hedges', () => {
    for (const k of ['-3_-1', '-3_-2', '-2_-2', '0_-4', '0_-5', '-1_-6']) {
      const c = JSON.parse(readFileSync(new URL(`chunks/${k}.json`, map), 'utf8')) as ChunkData, g = c.garden ?? []; expect(g.length, k).toBeGreaterThan(0);
      for (let i = 0; i < g.length; i += 3) expect(rails(g[i], g[i + 1]), `tree ${g[i]},${g[i + 1]}`).toBeGreaterThan(2.8);
      for (const h of c.hedges ?? []) for (let i = 0; i < h.p.length; i += 2) expect(rails(h.p[i], h.p[i + 1]), `hedge ${h.p[i]},${h.p[i + 1]}`).toBeGreaterThan(2.5);
    }
  });
  it('have lights over the stadium that stand on their ground, far from the rails', () => {
    const to = new Mesher(LIGHTS[0][0], LIGHTS[0][1]); lights(to); expect(to.part()!.idx!.length).toBeLessThan(2000); for (const [x, z] of LIGHTS) expect(rails(x, z)).toBeGreaterThan(30);
  });
  it('fit into the size the map may have', () => {
    const sum = statSync(new URL('network.json', map)).size + readdirSync(new URL('chunks/', map)).reduce((s, f) => s + statSync(new URL(`chunks/${f}`, map)).size, 0); expect(sum).toBeLessThan(13e6);
  });
});
