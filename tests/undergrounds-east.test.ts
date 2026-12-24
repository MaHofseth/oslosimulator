import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { inside } from '../src/world/index2d';
import { across, along, opens, type Laid, type Strip } from '../src/world/areas/undergrounds/laid';
import { DRESSED } from '../src/world/areas/undergrounds/dressed';
import { MATERIALS, rooms } from '../src/world/areas/undergrounds/parts';
import { laid } from '../src/world/areas/undergrounds/plans';

// Jernbanetorget, Grønland, Tøyen and Carl Berners plass (areas/undergrounds/): their entrances where they are in Oslo. What all stations are held to is in undergrounds-laid.test.ts.
const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}`, 'utf8')) as T, net = read<NetworkData>('network.json'), all = laid(net);
const of = (name: string): Laid => all.find((u) => u.station === name)!, strip = (u: Laid, id: string): Strip => u.strips.find((s) => s.id === id)!;
/** OpenStreetMap's entrances (railway=subway_entrance), read from data/raw: the station, the strip, and where. */
const ENTRANCES: readonly [station: string, id: string, x: number, z: number, within?: number][] = [
  ['Jernbanetorget', 'europarådets slope', 1243.9, 711.8], ['Jernbanetorget', 'europarådets stairs', 1242.3, 715.3], ['Jernbanetorget', 'byporten stairs', 1274.4, 738.9], ['Jernbanetorget', 'glass house', 1308, 665.7], ['Jernbanetorget', 'bussterminalen', 1463.3, 682.6],
  // Inside a house that the game has no rooms in: it comes up on the pavement before it.
  ['Jernbanetorget', 'nygata', 1271, 645.5, 6.5],
  ['Grønland', 'grønlands torg', 1864.7, 647.8], ['Grønland', 'olafiagangen', 1732.3, 649], ['Grønland', 'vaterland', 1712.3, 614.4], ['Grønland', 'vaterlands bru', 1704.5, 553.6],
  ['Tøyen', 'tøyen senter', 2639.8, 363.8], ['Tøyen', 'kampen', 2631.7, 379.7],
  ['Carl Berners plass', 'grenseveien north', 2805.5, -836], ['Carl Berners plass', 'grenseveien south', 2790.4, -818.5],
];
const NAMES = [...new Set(ENTRANCES.map((e) => e[0]))];

describe('the stations from Jernbanetorget to Carl Berners plass', () => {
  it('have the entrances that OpenStreetMap has, no more and no fewer', () => {
    for (const n of NAMES) expect(of(n).strips.filter((s) => s.mouth).map((s) => s.id).sort()).toEqual(ENTRANCES.filter((e) => e[0] === n).map((e) => e[1]).sort());
    for (const [n, id, x, z, most = 2.5] of ENTRANCES) {
      const s = strip(of(n), id), from = along(s, opens(s)), end = s.legs.length - 1; let near = Infinity;
      // Marked at the top of the way, or where it goes in under the street, or between the two.
      for (let i = from.leg; i <= end; i++) for (let t = i === from.leg ? from.t : 0; t <= 1; t += 0.02) { const p = across(s, i, t, 0); near = Math.min(near, Math.hypot(p.x - x, p.z - z)); }
      expect(near, `${n} ${id}`).toBeLessThan(most);
    }
  });

  it('have their doors into Oslo S and Byporten, shut and with a sign over them', () => {
    const u = of('Jernbanetorget'), r = rooms(0, 0); DRESSED.find((d) => d.station === u.station)!.draw(net, r);
    for (const [id, name, x, z] of [['oslo s', 'Oslo S', 1437, 735.5], ['byporten', 'Byporten', 1295.9, 720]] as const) {
      const s = strip(u, id), p = across(s, s.legs.length - 1, 1, 0); expect(s.shut).toBe('end'); expect(Math.hypot(p.x - x, p.z - z), id).toBeLessThan(2.5);
      expect(r.faces.placed.some((f) => f.face.kind === 'exit' && f.face.to === name && Math.hypot(f.x - p.x, f.z - p.z) < 0.5), id).toBe(true);
    }
  });

  it('come out in the open, or in the front of a house', () => {
    const size = net.chunkSize;
    for (const n of NAMES) for (const s of of(n).strips) if (s.mouth) {
      const p = across(s, s.legs.length - 1, 1, 0), i = Math.floor(p.x / size), j = Math.floor(p.z / size), houses = [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => read<ChunkData>(`chunks/${i + a}_${j + b}.json`).buildings)), at = (x: number, z: number): boolean => houses.some((h) => inside(x, z, h.p));
      expect(at(p.x, p.z), `${n} ${s.id}`).toBe(false);
      if (s.mouth.kind === 'house') { const q = across(s, s.legs.length - 2, 0.9, 0); expect(at(q.x, q.z), `${n} ${s.id}`).toBe(true); }
    }
  });

  it('leave the trains their room, between the corners of what is drawn as well', () => {
    const tracks = net.edges.filter((e) => e.third && e.tunnel);
    for (const n of NAMES) {
      const r = rooms(0, 0); DRESSED.find((d) => d.station === n)!.draw(net, r);
      // The rails near the halls, in squares of 4 m.
      const near = new Map<string, number[]>(), key = (x: number, z: number): string => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
      for (const e of tracks) for (let i = 1; i < e.y.length; i++) for (const t of [0, 0.5]) { const m = (a: number, b: number): number => a + (b - a) * t, x = m(e.p[i * 2 - 2], e.p[i * 2]), z = m(e.p[i * 2 - 1], e.p[i * 2 + 1]), k = key(x, z); if (!near.has(k)) near.set(k, []); near.get(k)!.push(x, m(e.y[i - 1], e.y[i]), z); }
      let worst = Infinity, where = '';
      for (const kind of MATERIALS) { const { pos, idx } = r[kind]; for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((j) => pos.slice(idx[i + j] * 3, idx[i + j] * 3 + 3)), long = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]), Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2])), parts = Math.max(1, Math.ceil(long / 0.6));
        for (let u = 0; u <= parts; u++) for (let v = 0; v <= parts - u; v++) {
          const [x, y, z] = [0, 1, 2].map((j) => a[j] + ((b[j] - a[j]) * u + (c[j] - a[j]) * v) / parts);
          for (const dx of [-4, 0, 4]) for (const dz of [-4, 0, 4]) { const l = near.get(key(x + dx, z + dz)); if (l) for (let q = 0; q < l.length; q += 3) { const up = y - l[q + 1], d = Math.hypot(l[q] - x, l[q + 2] - z); if (up > -0.3 && up < 4.1 && d < worst) { worst = d; where = `${kind} at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}, ${up.toFixed(1)} over the rails`; } } }
        }
      } }
      expect(worst, `${n}: ${where}`).toBeGreaterThan(1.5);
    }
  }, 120_000);
});
