/** The heights of streets at bridges (tools/roadbed.mjs), where Kartverket's survey is not that of the road: under a bridge, and on one. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error the tools are plain JavaScript
import { profiles } from '../tools/roadbed.mjs';

type Spot = { x: number; z: number; y: number };
/** A street along x, and one that crosses it at x = 100 on a bridge from z = -15 to 15. */
const way = (id: number, pts: number[][], nodes: number[], bridge?: true) => ({ id, nodes, marks: nodes.map((n, k) => [n, ...pts[k]]), pts, w: 7, ...(bridge && { bridge }) });
const over = [way(2, [[100, -60], [100, -15]], [3, 4]), way(3, [[100, -15], [100, 15]], [4, 5], true), way(4, [[100, 15], [100, 60]], [5, 6])], under = way(1, [[0, 0], [200, 0]], [1, 2]);
const laid = (roads: unknown[], land: (x: number, z: number) => number): Spot[] => profiles(roads, land, () => ({ d: Infinity, y: 0 }), undefined, () => true).flat();

describe('streets at bridges', () => {
  it('run straight on under one, whatever the survey saw there', () => {
    // It has the bridge itself, and some way on either side of it.
    const l = laid([under, ...over], (x, z) => (Math.abs(z) > 10 || Math.abs(x - 100) < 15 ? 56 : 50)).filter((q) => q.z === 0 && q.x !== 100);
    expect(l.length).toBeGreaterThan(90); for (const q of l) expect(q.y, `at ${q.x}`).toBeCloseTo(50, 1);
  });
  it('are not drawn down at its ends to the ground under it', () => {
    const l = laid([under, ...over], (_, z) => (Math.abs(z) > 14 ? 56 : 50)).filter((q) => q.x === 100 && Math.abs(q.z) > 15);
    expect(l.length).toBeGreaterThan(40); for (const q of l) expect(Math.abs(q.y - 56), `at ${q.z}`).toBeLessThan(0.3);
  });
  it('nor where that hole reaches well out before the bridge, as the E 6 at Alnabru', () => {
    const land = (_: number, z: number): number => { const o = Math.abs(z); return o > 31 ? 56 : o > 23 ? 54.3 + ((o - 23) * 1.7) / 8 : o > 15 ? 53 + ((o - 15) * 1.3) / 8 : 50; };
    const l = laid([under, ...over], land).filter((q) => q.x === 100 && Math.abs(q.z) > 15);
    expect(l.length).toBeGreaterThan(40); for (const q of l) expect(Math.abs(q.y - 56), `at ${q.z}`).toBeLessThan(0.4);
  });
  it('lie as level as its ends on one over a brook in a pipe', () => {
    for (const q of laid(over, (_, z) => (Math.abs(z) > 8 ? 56 : 55))) expect(q.y, `at ${q.z}`).toBeCloseTo(56, 2);
  });
});
