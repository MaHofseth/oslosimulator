/** Vestre gravlund: its chapels, fence, gates and hedges, the war graves, and the rows of stones between the paths. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ChunkData } from '../src/map';
import { prism, sides, spots, type Set, type Spot } from '../src/world/areas/gronland/kit';
import { near } from '../src/world/areas/gronland/street';
import { chapels } from '../src/world/areas/gravlund/chapels';
import { BOX, CHAPEL, from, GATES, HEDGES, LAWN, OUTLINE, OWN, PARTS, PLANS } from '../src/world/areas/gravlund/plan';
import { CLEAR, KINDS, layAt, rows, Stones, WIDE } from '../src/world/areas/gravlund/stones';
import { PATHS } from '../src/world/areas/gravlund/survey';
import { fenced, rounds, WIRE, yard } from '../src/world/areas/gravlund/yard';
import { owned } from '../src/world/areas/own';
import { fence } from '../src/world/areas/sthanshaugen/cemetery';
import { inPoly, Lines } from '../src/world/areas/sthanshaugen/kit';
import { inside } from '../src/world/index2d';
import { Mesher } from '../src/world/mesh';
import { drain, place, route, walk } from './grounds';

let m: Awaited<ReturnType<typeof place>>, set: Set, ivy: Mesher, wire: Mesher, list: Float32Array, done: { hedges: Lines; benches: Spot[]; headstones: number; pieces: number }, known: ChunkData['roads'];
const part = (): Mesher => new Mesher(0, 0), to = { stone: part(), bush: part(), small: part(), beds: part(), ground: part(), water: part() }, hard: number[] = [], houses: number[] = [];
const verts = (q: Mesher): [number, number, number][] => Array.from({ length: q.count }, (_, i) => [q.pos[i * 3], q.pos[i * 3 + 1], q.pos[i * 3 + 2]]);
const plans = PLANS.map((h) => ({ ...h, q: h.p.map(([u, v]) => from(h.at, u, v)) })), lines = PATHS.map(([w, ...p]) => ({ w, l: spots(p) })), stones = (): Spot[] => Array.from({ length: list.length / WIDE }, (_, i): Spot => [list[i * WIDE], list[i * WIDE + 2]]);
const clearOf = (l: readonly Spot[], pts: Spot[]): number => { let best = Infinity; for (const [x, z] of pts) for (const [a, b] of l) best = Math.min(best, Math.hypot(a - x, b - z)); return best; };

beforeAll(async () => {
  m = await place(BOX); known = m.has('-4_-3') ? m.roads : [...m.roads, ...PATHS.map(([w, ...p]) => ({ t: 'f' as const, w, p }))];
  const ways = new Lines(); for (const r of known) ways.add(spots(r.p), r.w); for (const { w, l } of lines) ways.add(l, w - 0.6);
  set = { wall: part(), glass: part() }; ivy = part(); drain(chapels(set, ivy, m.g));
  for (const h of plans) prism(houses, h.q, Math.min(...h.q.map((p) => m.g(...p))) - 1, Math.max(...h.q.map((p) => m.g(...p))) + h.high);
  done = drain(yard(to, hard, known, ways, m.trees, m.g)); wire = new Mesher(0, 0, true); drain(fence(wire, part(), known, m.g, fenced(), WIRE)); list = drain(rows(ways, done.hedges, m.trees, m.g));
}, 60000);

describe('the chapels', () => {
  it('take the place of the houses of the map, each of one and no other', () => {
    for (const s of OWN) { const b = m.buildings.filter((q) => inside(s[0], s[1], q.p)); expect(b.length, `${s}`).toBeLessThanOrEqual(1); if (m.has('-4_-3')) expect(b.length, `${s}`).toBe(1); for (const q of b) expect(owned(q.p)).toBe(true); }
    for (const h of plans) expect(inPoly(...h.at, h.q)).toBe(true);
  });
  it('are as high as the laser says, stand in the ground and keep to their outlines', () => {
    const all = [...verts(set.wall), ...verts(set.glass)], top = (at: Spot, r: number): number => Math.max(...all.filter(([x, , z]) => Math.hypot(x - at[0], z - at[1]) < r).map((v) => v[1])) - m.g(...at);
    expect(top(CHAPEL, 14)).toBeGreaterThan(14.5); expect(top(CHAPEL, 14)).toBeLessThan(17.5);
    for (const v of all) expect(v.every(Number.isFinite)).toBe(true);
    for (const h of plans) for (const [x, z] of h.q) { const by = all.filter((q) => Math.hypot(q[0] - x, q[2] - z) < 2.6); expect(by.length, `${h.at}`).toBeGreaterThan(0); expect(Math.min(...by.map((q) => q[1])), `${h.at} ${x} ${z}`).toBeLessThan(m.g(x, z) + 0.1); }
    for (const [x, , z] of all) expect(plans.some((h) => inPoly(x, z, h.q) || near([...h.q, h.q[0]], x, z).d < 1.6), `${x}, ${z}`).toBe(true);
    expect((set.wall.idx.length + set.glass.idx.length + ivy.idx.length) / 3).toBeLessThan(9000);
  });
});

describe('the fence, the gates and the hedges', () => {
  it('leave every path free that goes in', () => {
    const v = verts(wire); expect(v.length / 4).toBeGreaterThan(250);
    for (const { l } of lines) for (let i = 1; i < l.length; i++) { const n = Math.ceil(Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) / 0.5); for (let k = 0; k <= n; k++) {
      const x = l[i - 1][0] + ((l[i][0] - l[i - 1][0]) * k) / n, z = l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * k) / n;
      for (let q = 0; q < v.length; q += 4) if (Math.abs(v[q][0] - x) < 5 && Math.abs(v[q][2] - z) < 5) expect(near([[v[q][0], v[q][2]], [v[q + 1][0], v[q + 1][2]]], x, z).d, `${x}, ${z}`).toBeGreaterThan(0.3);
    } }
    for (const { at, way, wide } of GATES) expect(lines.some(({ l }) => near(l, ...at).d < wide / 2), `${at} ${way}`).toBe(true);
  });
  it('stand on the ground', () => {
    const v = verts(wire); for (let i = 0; i < v.length; i += 4) expect(v[i][1] - m.g(v[i][0], v[i][2])).toBeCloseTo(0, 2);
    for (const [x, y, z] of verts(to.bush)) { expect(y - m.g(x, z)).toBeGreaterThan(-0.4); expect(y - m.g(x, z)).toBeLessThan(1.6); }
    expect(done.pieces).toBeGreaterThan(HEDGES.length * 5);
  });
});

describe('the graves', () => {
  it('lie in thousands, all inside the cemetery, off its paths, houses, lawns and trees', () => {
    const at = stones(); expect(at.length).toBeGreaterThan(8000); expect(at.length).toBeLessThan(19000);
    const ways = new Lines(), walls = new Lines(); for (const { w, l } of lines) ways.add(l, w - 0.6); for (const r of m.roads) ways.add(spots(r.p), r.w); for (const h of plans) walls.add([...h.q, h.q[0]], 0);
    const cells = new Map<string, Spot[]>(); for (const t of m.trees) { const k = `${Math.floor(t[0] / 4)}_${Math.floor(t[1] / 4)}`; cells.set(k, [...(cells.get(k) ?? []), t]); }
    for (const [x, z] of at) {
      expect(inPoly(x, z, OUTLINE)).toBe(true); expect(layAt(x, z)).not.toBe('none');
      expect(ways.edge(x, z, 2), `${x}, ${z}`).toBeGreaterThanOrEqual(CLEAR.path - 0.01); expect(walls.edge(x, z, 2)).toBeGreaterThan(CLEAR.house - 0.01);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of cells.get(`${Math.floor(x / 4) + i}_${Math.floor(z / 4) + j}`) ?? []) expect(Math.hypot(a - x, b - z)).toBeGreaterThan(CLEAR.tree - 0.01);
    }
    for (const p of PARTS) if (p.lay !== 'none') expect(at.filter(([x, z]) => inPoly(x, z, p.p)).length, p.lay).toBeGreaterThan(40);
  });
  it('stand on the ground, and are the same every time', () => {
    for (let i = 0; i < list.length; i += WIDE) { expect(list[i + 1]).toBeCloseTo(m.g(list[i], list[i + 2]), 2); expect(list[i + 7]).toBeLessThan(KINDS.length); expect(list[i + 5]).toBeLessThan(2.8); }
  });
  it('are drawn by kind near by and as boxes further off, each once', () => {
    const s = new Stones(list.slice()); drain(s.make()); s.update(-1700, -1560);
    const of = s.group.children as unknown as { count: number }[], near2 = of.slice(0, KINDS.length).reduce((a, o) => a + o.count, 0), far = of[KINDS.length].count;
    expect(near2).toBeGreaterThan(300); expect(near2).toBeLessThan(4000); expect(far).toBeGreaterThan(2000); expect(near2 + far).toBeLessThanOrEqual(s.count);
    let n = 0; for (const w of s.walls()) n += w.pos.length / 18; expect(n).toBeGreaterThan(s.count * 0.85); expect(n).toBeLessThanOrEqual(s.count);
  });
  it('has the war graves in rows on their lawn', () => {
    expect(done.headstones).toBeGreaterThan(120); expect(done.headstones).toBeLessThan(220);
    expect(verts(to.beds).filter(([x, , z]) => inPoly(x, z, LAWN)).length).toBeGreaterThan(500);
  });
});

it('keeps everything off the rails, the platforms and the streets', () => {
  const pts = [...verts(set.wall), ...verts(wire), ...verts(to.stone), ...verts(to.bush), ...verts(to.small)].map(([x, , z]): Spot => [x, z]).filter((_, i) => i % 3 === 0);
  expect(clearOf(m.rails, pts)).toBeGreaterThan(4); expect(clearOf(m.rails, stones())).toBeGreaterThan(5);
  const streets = m.roads.filter((r) => r.t === 'r' && r.w > 5); for (const [x, z] of [...verts(to.stone), ...verts(wire)].map(([x, , z]): Spot => [x, z])) for (const r of streets) if (Math.abs(r.p[0] - x) < 400) expect(near(spots(r.p), x, z).d - r.w / 2, `${x}, ${z}`).toBeGreaterThan(0);
});

it('can be walked through: from Majorstuen to Borgen, and to the gate towards Frognerparken', () => {
  const s = new Stones(list.slice()); drain(s.make()); const net: number[] = verts(wire).flat(), quads: number[] = []; for (let i = 0; i < net.length; i += 12) quads.push(...[0, 1, 2, 0, 2, 3].flatMap((k) => net.slice(i + k * 3, i + k * 3 + 3)));
  const walls = [houses, hard, quads, ...[...s.walls()].map((w) => w.pos as unknown as number[])], ways = lines.map((q) => q.l);
  for (const [a, b] of [[[-1345, -1576], [-1902, -1764]], [[-1345, -1576], [-1497, -1413]], [[-1726, -1763], [-1531, -1376]]] as [Spot, Spot][]) {
    const way = route(ways, a, b); expect(way.length, `${a} to ${b}`).toBeGreaterThan(3);
    // On the map's own land: the ramp out of the cutting under the metro at Borgen, which is not the cemetery's, is too steep to be walked.
    const r = walk(way, m.plain, walls, m.trees); expect(r.done, `stuck at ${r.at.map((v) => v.toFixed(1))}`).toBe(true);
  }
});
it('has visitors on its paths, and benches beside them', () => {
  const r = rounds(PATHS); expect(r.length).toBeGreaterThan(5); for (const l of r) for (const [x, z] of l) expect(Math.min(...lines.map((q) => near(q.l, x, z).d))).toBeLessThan(0.8);
  expect(done.benches.length).toBeGreaterThan(40); for (const [x, z] of done.benches) { expect(inPoly(x, z, OUTLINE)).toBe(true); for (const { l } of lines) expect(near(l, x, z).d).toBeGreaterThan(1); }
});
it('has its fence along the sides that no other fence covers', () => { expect(fenced().length).toBeGreaterThan(12); expect(fenced().length).toBeLessThan(sides(OUTLINE).length); });
