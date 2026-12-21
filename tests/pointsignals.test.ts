import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { Network } from '../src/sim/network';
import { placePointSignals } from '../src/world/pointsignals';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const network = new Network(net), signals = placePointSignals(network);

describe('signals at points', () => {
  it('stand before every place where a tram can go two ways', () => {
    const choices = net.edges.reduce((n, e) => n + [e.next.a, e.next.b].filter((l) => l.length > 1).length, 0);
    expect(signals).toHaveLength(choices);
    expect(net.edges.every((e) => e.next.a.length < 3 && e.next.b.length < 3)).toBe(true); // a slant can only say left or right
  });
  it('stand clear of every track, close to the points and to their own rails', () => {
    const tight: string[] = [];
    for (const s of signals) {
      let gap = Infinity;
      // Track well above or below is out of the way: the metro under the streets.
      for (const e of net.edges) for (let k = 0; k < e.p.length; k += 2) if (Math.abs(e.p[k] - s.x) < 9 && Math.abs(e.y[k / 2] - s.y) < 3) gap = Math.min(gap, Math.hypot(e.p[k] - s.x, e.p[k + 1] - s.z));
      const end = network.exit(s.approach), away = Math.hypot(end.x - s.x, end.z - s.z);
      if (gap < 1.7 || away > 22) tight.push(`${s.approach.edge}/${s.approach.dir}${net.edges[s.approach.edge].depot ? ' depot' : ''}: gap ${gap.toFixed(2)}, ${away.toFixed(1)} m before`);
    }
    expect(tight).toEqual([]);
  });
});
