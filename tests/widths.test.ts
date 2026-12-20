import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { Network } from '../src/sim/network';
import { RailPath } from '../src/sim/railpath';
import { SL18, frames, lay } from '../src/vehicle/plan';
import { SL79 } from '../src/vehicle/sl79/plan';
import { SL95 } from '../src/vehicle/sl95/plan';
import { STRIDE } from '../src/world/sidewalks/walks';
import { kerbed } from '../src/world/street/roads';
import { laid, terrain } from './sidewalks.town';
// @ts-expect-error the tools are plain JavaScript
import { across, middles, section } from '../tools/widths.mjs';

interface Lane { w: number; use: string; dir: number; from: number; to: number }
interface Roadway { w: number; lanes: Lane[]; known: string; one: boolean; shift: number }
const of = (tags: Record<string, string>): Roadway => section({ highway: 'primary', ...tags }) as Roadway;
const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData;
const chunks = net.chunks.map((k) => JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8')) as ChunkData);

/** Widths of the streets within `r` metres of a place, narrowest first. */
function near(x: number, z: number, r = 6): number[] {
  const out = new Set<number>(), size = net.chunkSize, c = chunks[net.chunks.indexOf(`${Math.floor(x / size)}_${Math.floor(z / size)}`)];
  for (const { p, w, t } of c.roads) if (t === 'r') for (let i = 3; i < p.length; i += 2) { const ux = p[i - 1] - p[i - 3], uz = p[i] - p[i - 2], q = Math.max(0, Math.min(1, ((x - p[i - 3]) * ux + (z - p[i - 2]) * uz) / (ux * ux + uz * uz || 1))); if (Math.hypot(p[i - 3] + ux * q - x, p[i - 2] + uz * q - z) < r) out.add(w); }
  return [...out].sort((a, b) => a - b);
}

describe('widths of streets', () => {
  it('come from a measured width first, then the lanes, then the kind of street', () => {
    expect(of({ width: '9', lanes: '2' })).toMatchObject({ w: 9, known: 'width' });
    expect(of({ lanes: '2' }).w).toBe(7); expect(of({ lanes: '4' }).w).toBe(13.5);
    expect(of({ lanes: '1', oneway: 'yes' }).w).toBe(4); expect(of({ lanes: '2', oneway: 'yes' }).w).toBe(7);
    expect(of({ 'width:lanes': '3|3.5', lanes: '2', oneway: 'yes' })).toMatchObject({ w: 7, known: 'widths' });
    expect(of({})).toMatchObject({ w: 10, known: 'kind' }); expect(of({ highway: 'residential' }).w).toBe(7);
  });

  it('have bike lanes and rows of parked cars on top, on their own side', () => {
    const r = of({ lanes: '2', 'cycleway:right': 'lane', 'parking:left': 'lane', 'parking:left:orientation': 'parallel' });
    expect(r.lanes.map((l) => l.use)).toEqual(['park', 'car', 'car', 'bike']); expect(r.w).toBeCloseTo(0.5 + 2 + 6.5 + 1.8, 5);
    expect(of({ lanes: '2', 'cycleway:right': 'track', 'parking:left': 'street_side' }).w).toBe(7); // behind the kerb
  });

  it('hold all their lanes, and every car has the middle of one', () => {
    for (const tags of [{ lanes: '4' } as Record<string, string>, { lanes: '3', 'lanes:forward': '2', 'lanes:backward': '1' }, { lanes: '3', oneway: 'yes', 'cycleway:right': 'lane' }]) {
      const r = of(tags), lanes = across(r) as Lane[]; expect(lanes[0].from).toBeGreaterThanOrEqual(-r.w / 2); expect(lanes.at(-1)!.to).toBeLessThanOrEqual(r.w / 2);
      lanes.slice(1).forEach((l, i) => expect(l.from).toBeCloseTo(lanes[i].to, 6));
      const mine = (middles(r) as number[][] | undefined)!; expect(mine.flat()).toHaveLength(lanes.filter((l) => l.use === 'car').length); for (const v of mine.flat()) expect(Math.abs(v)).toBeLessThan(r.w / 2 - 1);
    }
    expect(middles(of({ lanes: '1', oneway: 'yes' }))).toBeUndefined();
  });

  it('are about right beside the tracks', () => {
    const is = (name: string, x: number, z: number, from: number, to: number): void => { const w = near(x, z); expect(w.some((v) => v >= from && v <= to), `${name}: ${w.join()}`).toBe(true); };
    is('Trondheimsveien, a lane each way on its own half', 2798, -1129, 4, 6); is('Ekebergveien, two lanes and two for bikes', 3636, 5669, 9, 10); is('Drammensveien, four lanes', -1969, -140, 13, 17);
    expect(near(2798, -1129).at(-1)).toBeLessThan(7.5);
  });

  it('leave kerbs on narrow streets, and let no tree stand in a roadway', () => {
    expect(chunks.flatMap((c) => c.roads).filter((r) => r.k && kerbed(r)).length).toBeGreaterThan(500);
    const bad: string[] = [];
    for (const { trees, roads } of chunks) for (let i = 0; i < trees.length; i += 2) for (const { p, w, t } of roads) if (t === 'r') for (let k = 3; k < p.length; k += 2) {
      const ux = p[k - 1] - p[k - 3], uz = p[k] - p[k - 2], q = Math.max(0, Math.min(1, ((trees[i] - p[k - 3]) * ux + (trees[i + 1] - p[k - 2]) * uz) / (ux * ux + uz * uz || 1)));
      if (Math.hypot(p[k - 3] + ux * q - trees[i], p[k - 2] + uz * q - trees[i + 1]) < w / 2) bad.push(`${trees[i]}, ${trees[i + 1]}`);
    }
    expect(bad).toEqual([]);
  });

  it('go on where the tracks are far away, so that E18 does not end at Langkaia, and not through houses', () => {
    expect(near(1012, 1312).at(-1)).toBeGreaterThan(9); expect(near(943, 1376, 10).length).toBeGreaterThan(0);
    const inside = (x: number, z: number, p: number[]): boolean => { let hit = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit; return hit; };
    const house = net.landmarks!.find((l) => (l.id as string) === 'mollergata-3')!.p;
    for (const { p, w, t } of chunks.flatMap((c) => c.roads)) if (t === 'r' && w > 5) for (let i = 0; i < p.length; i += 2) expect(inside(p[i], p[i + 1], house)).toBe(false);
  });

  it('have stop lines that lie in a street, and setts where they are mapped', () => {
    const bad: string[] = []; let n = 0;
    for (const { marks, roads } of chunks) for (let i = 0, l = marks?.stops ?? []; i < l.length; i += 4) {
      const x = (l[i] + l[i + 2]) / 2, z = (l[i + 1] + l[i + 3]) / 2; n++;
      if (!roads.some(({ p, w, t }) => t === 'r' && p.some((_, k) => { if (k < 3 || !(k % 2)) return false; const ux = p[k - 1] - p[k - 3], uz = p[k] - p[k - 2], q = Math.max(0, Math.min(1, ((x - p[k - 3]) * ux + (z - p[k - 2]) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(p[k - 3] + ux * q - x, p[k - 2] + uz * q - z) < w / 2; }))) bad.push(`${x}, ${z}`);
    }
    expect(bad).toEqual([]); expect(n).toBeGreaterThan(400);
    expect(chunks.flatMap((c) => c.roads).filter((r) => r.q).length).toBeGreaterThan(60);
  });

  it('leave room for all three kinds of tram, on every line and in every curve', async () => {
    const kerbs = new Map<string, [number, number][]>(), key = (x: number, z: number): string => `${Math.floor(x / 4)}_${Math.floor(z / 4)}`;
    const put = (x: number, z: number): void => { const k = key(x, z), l = kerbs.get(k); if (l) l.push([x, z]); else kerbs.set(k, [[x, z]]); };
    for (const k of net.chunks) for (const { p } of (await laid(k)).strips) for (let i = 0; i < p.length; i += STRIDE) {
      put(p[i], p[i + 1]); const j = i + STRIDE; if (j >= p.length) continue;
      const n = Math.ceil(Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]) / 0.5); for (let m = 1; m < n; m++) put(p[i] + ((p[j] - p[i]) * m) / n, p[i + 1] + ((p[j + 1] - p[i + 1]) * m) / n);
    }
    const network = new Network(net), worst = new Map<string, [number, string]>(), seen = new Set<string>();
    for (const { path: links } of net.lines.flatMap((l) => l.dirs)) for (const [name, plan] of [['SL18', SL18], ['SL95', SL95], ['SL79', SL79]] as const) {
      const path = new RailPath(network, links[0], 0, links), to = frames(plan), length = links.reduce((a, l) => a + network.edge(l).length, 0);
      for (let s = plan.length + 1; s < length; s += 1.5) {
        path.advance(s); lay((back) => path.pose(s - back), to, plan);
        const first = path.pose(s - 5), at = `${name} ${first.x.toFixed(0)} ${first.z.toFixed(0)} ${first.dx.toFixed(1)}`; if (seen.has(at)) continue; seen.add(at);
        plan.sections.forEach(({ from, to: end, centre }, i) => {
          const f = to[i], ux = Math.sin(f.yaw), uz = Math.cos(f.yaw);
          for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const [x, z] of kerbs.get(`${Math.floor(f.x / 4) + a}_${Math.floor(f.z / 4) + b}`) ?? []) {
            const u = (x - f.x) * ux + (z - f.z) * uz; if (u < from - centre || u > end - centre || Math.abs((terrain.drawn(x, z) ?? 0) - f.y) > 1.5) continue;
            const room = Math.abs((x - f.x) * uz - (z - f.z) * ux) - plan.half, w = worst.get(name); if (!w || room < w[0]) worst.set(name, [room, `${x.toFixed(1)}, ${z.toFixed(1)}`]);
          }
        });
      }
    }
    for (const [name, [room, where]] of worst) expect(room, `${name} at ${where}`).toBeGreaterThan(0.2);
    expect(worst.size).toBe(3);
  }, 120_000);
});
