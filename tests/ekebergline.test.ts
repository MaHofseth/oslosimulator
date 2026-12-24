/** Lines 13 and 19 from Oslo Hospital to Ljabru: the houses are as low as they are, the hillside is land and woods as measured, nothing is in the way of the trams, and the view over the fjord is there. */
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { known, plots } from '../src/world/areas/ekeberg/gardens';
import { Course, Ground } from '../src/world/areas/ekeberg/line';
import { buildings } from '../src/world/buildings';
import { EKEBERGLINE } from '../src/world/ekebergline/models';
import { TOWERS, Vista, far } from '../src/world/ekebergline/vista';
import { Mesher } from '../src/world/mesh';
import { bilinear } from '../src/world/terrain';
import { Brush } from '../src/world/west/brush';
import { standing } from '../src/world/west/models';

const dir = new URL('../public/map/', import.meta.url), read = (name: string): unknown => JSON.parse(readFileSync(new URL(`${name}.json`, dir), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, maps = new Map<string, Float32Array>(), line = new Course(net);
const chunks = new Map(net.chunks.filter((k) => { const [i, j] = k.split('_').map(Number); return i >= 2 && i <= 9 && j >= 2 && j <= 15; }).map((k) => [k, read(`chunks/${k}`) as ChunkData])), all = [...chunks.values()];
const y = (x: number, z: number): number => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`, c = chunks.get(k)!; let h = maps.get(k); if (!h) maps.set(k, h = Float32Array.from(c.terrain.h, (v) => v / 100)); return bilinear(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
// The tram's own track: Lambertseterbanen (third rail) runs through the same box from Ryen to Karlsrud, and has tests of its own (tests/lines14.test.ts).
const track = net.edges.filter((e) => (e.depot === undefined || e.depot === null || !e.depot) && !e.third).flatMap((e) => Array.from({ length: e.p.length / 2 }, (_, i) => [e.p[i * 2], e.p[i * 2 + 1], e.y[i]] as const)).filter(([x, z]) => x > 1650 && x < 4300 && z > 1690);
const rails = (x: number, z: number): number => track.reduce((d, [a, b]) => Math.min(d, Math.hypot(a - x, b - z)), Infinity);

describe('the line over Holtet to Ljabru', () => {
  it('has villas as low as they are, under roofs', () => {
    const near = all.flatMap((c) => c.buildings).filter((b) => b.p[1] > 3300 && b.p[0] > 2300 && rails(b.p[0], b.p[1]) < 60), low = near.filter((b) => b.h < 9);
    expect(near.length).toBeGreaterThan(300); expect(low.length / near.length).toBeGreaterThan(0.85); expect(near.filter((b) => b.r).length / near.length).toBeGreaterThan(0.6);
  });
  it('has its trees and hedges clear of the rails, and the measured woods instead of made-up ones', () => {
    let n = 0; const woods = all.filter((c) => c.groves); expect(woods.length).toBeGreaterThan(20);
    for (const c of woods) { const g = c.garden!; for (let i = 0; i < g.length; i += 3) if (g[i] > 1650 && g[i + 1] > 1690) { n++; expect(rails(g[i], g[i + 1]), `tree at ${g[i]}, ${g[i + 1]}`).toBeGreaterThan(2.4); expect(Math.abs(g[i + 2])).toBeLessThan(35); } }
    expect(n).toBeGreaterThan(3500);
    const hedges = new Set(all.flatMap((c) => (c.hedges ?? []).filter((h) => h.p[1] > 3000).map((h) => JSON.stringify(h)))); expect(hedges.size).toBeGreaterThan(100);
    for (const t of hedges) { const { h, p } = JSON.parse(t) as { h: number; p: number[] }; expect(h).toBeGreaterThan(0.6); expect(h).toBeLessThan(3); for (let i = 0; i < p.length; i += 2) expect(rails(p[i], p[i + 1]), `hedge at ${p[i]}, ${p[i + 1]}`).toBeGreaterThan(2); }
  });
  it('makes up no hedge where one is measured', () => {
    const ground = new Ground(net, all), list = plots(line, ground), left = list.filter((p) => !known(line, ground, p)); expect(left.length).toBeLessThan(list.length); expect(left.length).toBeGreaterThan(5);
  });
  it('lies on land that the rails follow, with the hill on one side and the slope to the fjord on the other', () => {
    for (let i = 0; i < track.length; i += 3) { const [x, z, h] = track[i], d = y(x, z) - h; expect(d, `ground at ${x}, ${z}`).toBeLessThan(0.3); expect(d, `ground at ${x}, ${z}`).toBeGreaterThan(-0.6); }
    for (const s of [450, 600, 1300, 1600]) { const at = line.at(s); expect(y(...line.left(s, 40)) - y(at.x, at.z), `above at ${s}`).toBeGreaterThan(5); expect(y(...line.right(s, 45)) - y(at.x, at.z), `below at ${s}`).toBeLessThan(-5); }
  });
  it('has its models where the map has them, clear of the trams', () => {
    const list = standing(net, EKEBERGLINE, 'el'); expect(list.length).toBe(EKEBERGLINE.length + 1);
    for (const s of list) {
      const out = new Mesher(0, 0, true), houses: ChunkData['buildings'] = []; s.model.make(new Brush(out, y), s.p, houses); const { pos, idx } = out.part()!; expect(idx!.length / 3).toBeLessThan(1500);
      for (let i = 0; i < pos.length; i += 3) { expect(Math.hypot(pos[i] - s.x, pos[i + 2] - s.z)).toBeLessThan(40); if (pos[i + 1] > y(pos[i], pos[i + 2]) + 0.4) expect(rails(pos[i], pos[i + 2])).toBeGreaterThan(2.2); }
    }
  });
  it('puts chimneys only where there is a ridge to carry them', () => {
    let n = 0; const loose: string[] = [];
    for (const b of all.flatMap((c) => c.buildings)) for (const [kind, x, z, wide, high, , , from = 0] of b.t ?? []) {
      if (kind !== 3 || wide !== 0.7 || high !== 1.5) continue;
      let up = -Infinity; n++;
      for (const { pos, idx } of buildings([{ ...b, t: undefined }], 0, 0, 1e5, () => 0, () => false)) for (let i = 0; i < idx!.length; i += 3) {
        const [p, q, r] = [0, 1, 2].map((k) => Array.from(pos.subarray(idx![i + k] * 3, idx![i + k] * 3 + 3))), w = (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]); if (Math.abs(w) < 1e-4) continue;
        const s = ((x - p[0]) * (r[2] - p[2]) - (z - p[2]) * (r[0] - p[0])) / w, t = ((q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0])) / w; if (s > -0.001 && t > -0.001 && s + t < 1.001) up = Math.max(up, p[1] + s * (q[1] - p[1]) + t * (r[1] - p[1]));
      }
      if (b.h + from > up || b.h + from + high < up + 0.4) loose.push(`${x}, ${z}: foot ${(b.h + from).toFixed(1)}, roof ${up.toFixed(1)}`);
    }
    expect(loose).toEqual([]); expect(n).toBeGreaterThan(100);
  });
  it('looks out over the islands and to the towers of the town', () => {
    const g = far(), p = g.attributes.position; expect(g.index!.count / 3).toBeLessThan(6000); expect(TOWERS.length).toBeGreaterThan(15);
    const high = (x: number, z: number, r: number): number => { let m = 0; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - x, p.getZ(i) - z) < r) m = Math.max(m, p.getY(i)); return m; };
    expect(high(85, 2560, 300)).toBeGreaterThan(20); expect(high(85, 2560, 300)).toBeLessThan(80); // Hovedøya
    expect(high(-3500, -6500, 1200)).toBeGreaterThan(250); // Holmenkollen
  });
  it('shows that view from the hillside in clear weather only', () => {
    const v = new Vista(), hill = new Vector3(1900, 40, 2700), seen = (): boolean => v.group.children.some((c) => c.visible);
    v.update(new Vector3(-2000, 40, -500)); expect(v.group.children.length, 'made before anybody is near').toBe(0);
    v.update(hill); expect(seen()).toBe(true);
    for (const w of ['rain', 'snow'] as const) { v.setWeather(w); v.update(hill); expect(seen(), w).toBe(false); }
    v.setWeather('clear'); v.update(hill); expect(seen()).toBe(true); v.update(new Vector3(1900, 40, -2700)); expect(seen()).toBe(false);
  });
});
