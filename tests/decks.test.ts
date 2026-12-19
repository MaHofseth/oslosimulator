/** The kit for road bridges: heights, questions, and models whose faces are turned the right way. */
import { describe, expect, it } from 'vitest';
import { Deck, out, type DeckPlan } from '../src/world/decks';
import { drawDeck, railing, Works } from '../src/world/decks/model';
import type { Mesher } from '../src/world/mesh';

const plan: DeckPlan = { name: 'test', line: [[0, 0, 10], [40, 0, 12], [80, 10, 12], [110, 40, 11]], half: [[0, 4, 5], [60, 6, 5]], span: [20, 90], thick: 1.2, rails: ['guard', 'screen'], marks: [{ at: 0, dash: [3, 6] }, { at: 3 }],
  piers: [{ s: 50, at: [-2, 2], size: 0.5, head: 0.8 }, { s: 70, at: [0], size: [4, 1] }], lamps: [[30, 5]] };
const deck = new Deck(plan), works = new Works(0, 0);
drawDeck(works, deck, () => 3);

interface Tri { mid: number[]; n: number[]; area: number; said: number[] }
function triangles(m: Mesher): Tri[] {
  const part = m.part()!, v = (k: number): number[] => [0, 1, 2].map((c) => part.pos[part.idx![k] * 3 + c]);
  return Array.from({ length: part.idx!.length / 3 }, (_, t) => {
    const [a, b, c] = [v(t * 3), v(t * 3 + 1), v(t * 3 + 2)], u = b.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, k = part.idx![t * 3] * 4;
    return { mid: a.map((q, i) => (q + b[i] + c[i]) / 3), n: n.map((q) => q / l), area: l / 2, said: [0, 1, 2].map((i) => part.nor![k + i] / 127) };
  });
}

describe('decks', () => {
  it('run through their points, at the right heights and widths', () => {
    for (const [x, z, y] of plan.line) { const f = deck.find(x, z)!; expect(Math.abs(f.side)).toBeLessThan(0.15); expect(f.y).toBeCloseTo(y, 1); }
    expect(deck.half(60)).toEqual([6, 5]); expect(deck.half(30)).toEqual([5, 5]);
    expect(deck.find(20, 4)?.side).toBeGreaterThan(3.5); // right of east is south
    expect(deck.find(20, 6)).toBeUndefined(); expect(deck.find(-3, 0)).toBeUndefined();
    expect(deck.open(19)).toBe(false); expect(deck.open(50)).toBe(true);
  });
  it('have their faces turned outwards', () => {
    for (const t of triangles(works.road)) expect(t.n[1]).toBeGreaterThan(0.9);
    for (const t of triangles(works.paint)) expect(t.n[1]).toBeGreaterThan(0.9);
    for (const skin of ['stone', 'steel', 'road', 'paint', 'lamp'] as const) for (const t of triangles(works[skin])) if (t.area > 1e-3) expect(t.n[0] * t.said[0] + t.n[1] * t.said[1] + t.n[2] * t.said[2]).toBeGreaterThan(0.2);
    let soffit = 0, outer = 0;
    for (const t of triangles(works.stone)) {
      const f = deck.find(t.mid[0], t.mid[2], 1); if (!f || t.area < 0.02) continue;
      const [l, r] = deck.half(f.s), edge = f.side < 0 ? -l : r, right = -f.dz * t.n[0] + f.dx * t.n[2], piers = (plan.piers ?? []).some((p) => Math.abs(p.s - f.s) < 2);
      if (piers || Math.abs(f.s - 20) < 1 || Math.abs(f.s - 90) < 1) continue;
      if (Math.abs(t.mid[1] - (f.y - 1.2)) < 0.02) { soffit++; expect(t.n[1]).toBeLessThan(-0.9); }
      if (t.area > 0.05 && Math.abs(f.side - edge) > 0.42 && Math.abs(f.side) > Math.abs(edge) && Math.abs(t.n[1]) < 0.3) { outer++; expect(right * Math.sign(f.side)).toBeGreaterThan(0.8); }
    }
    expect(soffit).toBeGreaterThan(20); expect(outer).toBeGreaterThan(40);
  });
  it('have railings that look solid from both sides', () => {
    const rail = new Works(0, 0), wall = new Deck({ ...plan, rails: ['wall', 'none'], piers: [], marks: [], lamps: [] }); railing(rail, wall, 'wall', () => 1);
    for (const t of triangles(rail.stone)) { const f = deck.find(t.mid[0], t.mid[2])!, right = -f.dz * t.n[0] + f.dx * t.n[2]; if (Math.abs(f.side - 1) > 0.12) expect(right * (f.side - 1)).toBeGreaterThan(0.1); else expect(t.n[1]).toBeGreaterThan(0.9); }
  });
  it('leave no slit between soffit and edge', () => {
    const q = deck.at(50), at = (side: number, y: number) => { const [x, , z] = out(q, side); return triangles(works.stone).some((t) => Math.hypot(t.mid[0] - x, t.mid[2] - z) < 2.2 && t.mid[1] < q.y - 0.4 && t.mid[1] > y - 1); };
    for (const side of [-5.5, -4, 0, 3, 4.5]) expect(at(side, q.y - 1.3)).toBe(true);
  });
});
