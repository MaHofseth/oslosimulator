import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { placePointSignals } from '../src/world/pointsignals';
import { toyNetwork } from './sim-shared';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const network = new Network(net), signals = placePointSignals(network);
/** The points the metro's signals set, where the tracks part or meet: at Bekkestua, Jar and the link from Øraker. */
const LED = [[-7584, 49], [-7569, 39], [-7534, 21], [-7499, -7], [-6277, -665], [-6274, -662], [-6188, -759], [-6184, -756], [-5729, -901], [-5729, -897]];

describe('signals at points', () => {
  it('stand before every place where a tram can go two ways', () => {
    const choices = net.edges.reduce((n, e) => n + [e.next.a, e.next.b].filter((l) => l.length > 1).length, 0);
    // But for those between the metro's track and the trams' own at Jar and Bekkestua, which the metro's signals set by themselves for whatever comes.
    const led = net.edges.flatMap((_, edge) => ([1, -1] as const).flatMap((dir) => (network.exits({ edge, dir }).length > 1 && network.signalled({ edge, dir }, false) ? [network.exit({ edge, dir })] : [])));
    expect(led.map((p) => [Math.round(p.x), Math.round(p.z)]).sort((a, b) => a[0] - b[0] || a[1] - b[1])).toEqual(LED);
    expect(signals).toHaveLength(choices - led.length);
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
  it('show how the points lie for whoever is about to pass, the player before the others', () => {
    const toy = toyNetwork(), make = () => new Service(toy, { kind: 'free', depot: 'holtet' }), me = make(), other = make(), approach = { edge: 0, dir: 1 as const };
    const f = other.path.facing[0], own = me.pointsState(approach).right, shown = () => me.pointsShown([other])(approach);
    other.path.choose(f, 1 - other.path.chosen(f), other.tram.s);
    const put = (s: Service, before: number, v: number) => { s.tram.s = f.s - before; s.tram.v = v; };
    put(me, 300, 8); put(other, 60, 8); expect(shown()).toEqual({ right: own, locked: false }); // still too far off
    put(other, 40, 8); expect(shown()).toEqual({ right: !own, locked: false });
    put(other, 10, 8); expect(shown()).toEqual({ right: !own, locked: true });
    put(other, -20, 8); expect(shown()).toEqual({ right: !own, locked: true }); // its tail is still on them
    put(other, 40, 0); expect(shown().right).toBe(own); // it stands
    put(other, 20, 8); put(me, 44, 8); expect(shown().right).toBe(own);
  });
});
