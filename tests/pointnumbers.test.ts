import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { Network } from '../src/sim/network';
import { REAL_POINTS, realPoints } from '../src/world/pointnumbers';

const data: NetworkData = JSON.parse(readFileSync(new URL('../public/map/network.json', import.meta.url), 'utf8'));
const network = new Network(data);

const ends = data.nodes.map(() => 0);
for (const e of data.edges) { ends[e.a]++; ends[e.b]++; }
/** Places where a tram can go two ways. */
const facing = data.edges.flatMap((_, edge) => ([1, -1] as const).flatMap((dir) => (network.exits({ edge, dir }).length > 1 ? [{ link: { edge, dir }, ...network.exit({ edge, dir }) }] : [])));
const nearest = (p: { x: number; z: number }, list: { x: number; z: number }[]) => Math.min(...list.map((q) => Math.hypot(q.x - p.x, q.z - p.z)));

describe('numbers of real points', () => {
  it('lie at junctions on the map', () => {
    const junctions = data.nodes.filter((_, i) => ends[i] > 2);
    expect(REAL_POINTS.filter((p) => nearest(p, junctions) > 12).map((p) => p.n)).toEqual([]);
  });

  it('are unique, and each is found at its own place', () => {
    expect(new Set(REAL_POINTS.map((p) => p.n)).size).toBe(REAL_POINTS.length);
    for (const p of REAL_POINTS) expect(realPoints(p.x, p.z)).toBe(p);
  });

  it('never name two junctions alike', () => {
    const at = new Map(facing.map((f) => [`${f.x.toFixed(1)},${f.z.toFixed(1)}`, f]));
    const names = [...at.values()].flatMap((f) => realPoints(f.x, f.z)?.n ?? []);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('face some tram where they are set from the cab', () => {
    expect(REAL_POINTS.filter((p) => p.control === 'radio' && nearest(p, facing) > 2).map((p) => p.n)).toEqual([]);
  });

  it('go back to the way the route descriptions say', () => {
    const line = (n: string) => {
      const p = REAL_POINTS.find((q) => q.n === n)!, f = facing.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 2)!;
      const on = network.exits(f.link).at(p.returns === 'left' ? 0 : -1)!;
      return { lines: network.edge(on).lines, with: network.edge(on).way === on.dir };
    };
    expect(line('6').lines).toContain('17'); // Trondheimsveien
    expect(line('177').with).toBe(true); // the platform towards the city
    for (const n of ['232', '234', '236']) expect(line(n).lines).toContain('13'); // the main track
  });
});
