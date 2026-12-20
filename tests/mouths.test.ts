import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { Mesher } from '../src/world/mesh';
import { mouthsOf, portal, room, type Mouth } from '../src/world/mouths';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), mouths = mouthsOf(net.mouths);
const nothing = { height: () => 2, taken: () => false, street: () => false }, m: Mouth = { x: 100, z: 100, dx: 0, dz: -1, w: 10, run: 400 };

describe('where streets go down into tunnels', () => {
  it('has a street on the map that ends at every mouth, and a way in of length 1', () => {
    expect(mouths.length).toBeGreaterThan(15);
    for (const q of mouths) {
      expect(Math.hypot(q.dx, q.dz)).toBeCloseTo(1, 2);
      const { roads }: ChunkData = JSON.parse(readFileSync(`public/map/chunks/${Math.floor(q.x / net.chunkSize)}_${Math.floor(q.z / net.chunkSize)}.json`, 'utf8'));
      expect(roads.some((r) => r.t === 'r' && [r.p.slice(0, 2), r.p.slice(-2)].some(([a, b]) => Math.hypot(a - q.x, b - q.z) < q.w / 2)), `${q.x},${q.z}`).toBe(true);
    }
  });

  it('draws a front as wide as the street, with the ground behind it', () => {
    const to = new Mesher(0, 0);
    expect(portal(to, m, nothing)).toBe(true);
    const xs = to.pos.filter((_, i) => i % 3 === 0), ys = to.pos.filter((_, i) => i % 3 === 1), zs = to.pos.filter((_, i) => i % 3 === 2);
    expect(Math.min(...xs)).toBeLessThan(95); expect(Math.max(...xs)).toBeGreaterThan(105);
    expect(Math.max(...ys)).toBeGreaterThan(7); expect(Math.max(...ys)).toBeLessThan(9);
    expect(Math.max(...zs)).toBeLessThan(100.5); expect(Math.min(...zs)).toBeCloseTo(76, 0); // it lies behind the mouth, not in the street before it
  });

  it('keeps away from houses, tracks and other streets', () => {
    expect(room(m, { ...nothing, taken: (_, z) => z < 85 })).toBe(15);
    expect(portal(new Mesher(0, 0), m, { ...nothing, taken: (_, z) => z < 95 })).toBe(false);
    expect(portal(new Mesher(0, 0), m, { ...nothing, street: (_, z) => z < 93.5 })).toBe(false);
    expect(room(m, { ...nothing, street: (_, z) => z > 95 })).toBe(24); // the round end of its own street
  });
});
