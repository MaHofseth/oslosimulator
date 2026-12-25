import type { Face, Point, Spot } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { ahead, disc, ngon } from '../stortorvet/kit';
import { DECAL, WINDOW } from '../stortorvet/textures';
import { Church } from './kit';
import { VALERENGA } from './plan';

const ROCK = '#bdb6a6', TRIM = '#a3a49c', DARK = '#77756f', SLATE = '#8d9489', SPIRE = '#a9a798', COPPER = '#7fb39d', IRON = '#2a2826', OAK = '#9a6b4c', WOOD = '#7a5238';

/**
 * Vålerenga kirke (Heinrich Jürgensen and Holger Sinding-Larsen, 1902; built up again in 1984 after the fire of 1979): grey-brown granite, the tower to one
 * side by the porch, a stone spire that grows out of the tower's walls, and a lower part at each end of the nave.
 */
export function valerenga(): Church {
  const m = new Church(), G = VALERENGA.ground, DEEP = G - 4, H = (h: number): number => G + h, up = (u: number, y: number, v: number): Point => [u, y, v];
  const W = 8, AISLE = 9.7, EAVES = H(12), RIDGE = H(22.3), WEST = 8.8, END = 37, LOW = 6.2, LE = H(10.6), LR = H(18.9), SHED = H(3.9), EAST = 44.6;
  const foot = (f: Face, x0 = 0, x1 = f.len): void => { m.slab('stone', f, x0, x1, DEEP, H(1.1), 0, 0.16, DARK); };
  const cornice = (f: Face, y: number, x0 = 0, x1 = f.len): void => { m.slab('stone', f, x0, x1, y - 0.3, y, 0, 0.3, TRIM, 1, false); const n = Math.round((x1 - x0) / 0.7); for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) / n) * (x1 - x0); m.slab('stone', f, x - 0.16, x + 0.16, y - 0.55, y - 0.3, 0, 0.2, TRIM, 0.9, false); } };
  const tall = (f: Face, xs: number[], w: number, y0: number, y1: number, css = TRIM): void => { for (const x of xs) { m.archivolt('stone', f, x, y1 - w / 2, w / 2 + 0.02, 0.3, 0.07, css); for (const s of [-1, 1]) { const e = x + s * (w / 2 + 0.17); m.slab('stone', f, e - 0.15, e + 0.15, y0, y1 - w / 2, 0, 0.07, css, 1, false); } m.slab('stone', f, x - w / 2 - 0.35, x + w / 2 + 0.35, y0 - 0.25, y0, 0, 0.16, css); } };
  /** Small square windows side by side in a frame of stone. */
  const small = (f: Face, x: number, n: number, y0: number, y1: number): void => { m.slab('stone', f, x - n * 0.36 - 0.12, x + n * 0.36 + 0.12, y0 - 0.2, y1 + 0.2, 0, 0.07, TRIM, 1, false); for (let i = 0; i < n; i++) { const a = x + (i - (n - 1) / 2) * 0.72; m.panel('glass', f, a - 0.24, a + 0.24, y0, y1, 0.09, '#ffffff', 0.9, WINDOW.lead); } };
  /** Copper along the edges of a gable, with a pillar of stone at each foot. */
  const coping = (f: Face, a: number, b: number, y: number, top: number): void => { const c = (a + b) / 2; m.rake('stone', f, [a - 0.15, y], [c, top], 0.4, -0.6, 0.25, COPPER); m.rake('stone', f, [c, top], [b + 0.15, y], 0.4, -0.6, 0.25, COPPER); for (const s of [a, b]) m.slab('stone', f, s - 0.4, s + 0.4, y - 1, y + 0.15, 0, 0.35, TRIM); };
  /** The cross in a ring that stands on the gables. */
  const cross = (u: number, y: number): void => {
    const f = face([u, 0.75], [u, -0.75]), o: Spot = [0.75, y + 1.15];
    m.crate('stone', f, 0.5, 1, y, y + 0.55, -0.25, 0.25, DARK);
    for (const g of [f, face([u, -0.75], [u, 0.75])]) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2, p = (t: number, r: number): Point => m.at(g, o[0] + Math.cos(t) * r, o[1] + Math.sin(t) * r, 0.12); m.quad('stone', p(a, 0.42), p(a, 0.68), p(b, 0.68), p(b, 0.42), DARK, [0, 0, 0.05, 0.05]); }
    m.crate('stone', f, 0.65, 0.85, y + 0.5, y + 1.8, -0.1, 0.1, DARK); m.crate('stone', f, 0.1, 1.4, y + 1.05, y + 1.25, -0.1, 0.1, DARK);
  };
  const lantern = (f: Face, x: number, y: number): void => { m.crate('stone', f, x - 0.04, x + 0.04, y - 0.1, y, 0, 0.6, IRON); m.crate('stone', f, x - 0.2, x + 0.2, y, y + 0.65, 0.35, 0.75, '#d8cfae'); m.crate('stone', f, x - 0.26, x + 0.26, y + 0.65, y + 0.78, 0.29, 0.81, IRON); };
  const steps = (f: Face, x: number, wide: number, top: number, n = 4): void => { for (let k = 0; k < n; k++) m.bar(f, x - wide / 2 - k * 0.3, x + wide / 2 + k * 0.3, DEEP, H(top * (1 - k / n)), 0.1, 1 + k * 0.36, '#b79f93'); };

  // The nave with three tall windows on each side; low rooms run along it under roofs of their own.
  for (const s of [-1, 1]) {
    const side = (a: number, b: number, v: number): Face => (s < 0 ? face([a, -v], [b, -v]) : face([b, v], [a, v])), xs = (f: Face, a: number, l: number[]): number[] => l.map((u) => (s < 0 ? u - a : f.len - (u - a)));
    const f = side(WEST, END, W), at = [21, 26.7, 32.4]; if (s > 0) at.unshift(15.3);
    m.wall('yellow', f, 0, f.len, DEEP, EAVES, ROCK, m.row(xs(f, WEST, at), 1.35, H(7.1), H(11), WINDOW.lead, true, 0.3)); tall(f, xs(f, WEST, at), 1.35, H(7.1), H(11)); cornice(f, EAVES);
    for (const [a, b] of [[0.35, WEST], [END, EAST]] as const) { const g = side(a, b, LOW); m.panel('yellow', g, 0, g.len, DEEP, LE, 0, ROCK); cornice(g, LE); }
    // The low rooms: along the nave, then beside the choir. The tower and the porch stand in place of them in the south-west.
    for (const [a, b, v, inner, y] of [...(s < 0 ? [[17.8, END, AISLE, W, H(5.7)]] : [[0.35, WEST, AISLE, LOW, H(6.4)], [WEST, END, AISLE, W, H(5.7)]]), [END, EAST, 8.5, LOW, H(5.9)]]) {
      const g = side(a, b, v); m.panel('yellow', g, 0, g.len, DEEP, SHED, 0, ROCK); foot(g); cornice(g, SHED);
      if (v === AISLE && a > 1) for (const u of at) if (u > a + 1) small(g, xs(g, a, [u])[0], 2, H(1.9), H(2.8));
      if (s < 0) m.slope(up(a, SHED, -v - 0.3), up(b, SHED, -v - 0.3), up(b, y, -inner), up(a, y, -inner), SLATE); else m.slope(up(b, SHED, v + 0.3), up(a, SHED, v + 0.3), up(a, y, inner), up(b, y, inner), SLATE);
    }
  }
  for (const [a, b, w, y, top] of [[WEST, END, W, EAVES, RIDGE], [0.35, WEST, LOW, LE, LR], [END, EAST, LOW, LE, LR]]) { m.slope(up(a, y, -w - 0.4), up(b, y, -w - 0.4), up(b, top, 0), up(a, top, 0), SLATE); m.slope(up(b, y, w + 0.4), up(a, y, w + 0.4), up(a, top, 0), up(b, top, 0), SLATE, 0.95); }
  // Four gables: at the ends of the nave over the lower roofs, and at the ends of those.
  const flank = (f: Face, w: number, y: number, top: number, full: readonly [left: number, right: number], shed: number, /** Half the width of a door in the middle. */ gap = 0): void => {
    const c = f.len / 2; m.shape('yellow', f, [[c - w, DEEP], [c + w, DEEP], [c + w, y], [c, top], [c - w, y]], 0, ROCK);
    m.shape('yellow', f, [[c - full[0], DEEP], [c - w, DEEP], [c - w, shed], [c - full[0], SHED]], 0, ROCK); m.shape('yellow', f, [[c + w, DEEP], [c + full[1], DEEP], [c + full[1], SHED], [c + w, shed]], 0, ROCK);
    for (const [a, b] of gap ? [[c - full[0], c - gap], [c + gap, c + full[1]]] : [[c - full[0], c + full[1]]]) foot(f, a, b); coping(f, c - w, c + w, y, top);
  };
  const westward = (u: number): Face => face([u, 10], [u, -10]), eastward = (u: number): Face => face([u, -10], [u, 10]);
  flank(westward(0.35), LOW, LE, LR + 0.6, [AISLE, LOW], H(6.4)); flank(westward(WEST), W, EAVES, RIDGE + 0.6, [W, W], EAVES); flank(eastward(END), W, EAVES, RIDGE + 0.6, [AISLE, AISLE], H(5.7)); flank(eastward(EAST), LOW, LE, LR + 0.6, [8.5, 8.5], H(5.9), 1.6);
  // The backs of those that stand up over the roof behind them.
  for (const [f, w, y, top] of [[ahead(eastward(WEST), 0.6), W, EAVES, RIDGE], [ahead(westward(END), 0.6), W, EAVES, RIDGE], [ahead(eastward(0.35), 0.6), LOW, LE, LR], [ahead(westward(EAST), 0.6), LOW, LE, LR]] as const) m.shape('yellow', f, [[10 - w, y], [10 + w, y], [10, top + 0.6]], 0, ROCK);
  cross(0.35, LR + 0.7); cross(WEST, RIDGE + 0.7); cross(EAST, LR + 0.7);
  m.crate('yellow', face([END - 1, -0.6], [END + 0.1, -0.6]), 0, 1.1, RIDGE - 0.5, RIDGE + 2.6, -1.2, 0, ROCK); m.crate('stone', face([END - 1.15, -0.75], [END + 0.25, -0.75]), 0, 1.4, RIDGE + 2.2, RIDGE + 2.6, -1.5, 0, TRIM);

  // The east front: a round arch over the doors, and three windows above it.
  const east = eastward(EAST), door = (f: Face, x: number, w: number, y0: number, top: number, rings: number): void => {
    const r = w / 2; m.blind('stone', f, x, w, y0, top, WINDOW.oak, TRIM, 0.3); m.panel('stone', f, x - r, x + r, y0, top - r, 0.05, OAK, 0.9); m.slab('stone', f, x - 0.02, x + 0.02, y0, top - r, 0, 0.07, IRON); m.slab('stone', f, x - r, x + r, top - r - 0.06, top - r + 0.08, 0, 0.1, TRIM);
    for (const s of [-1, 1]) for (const y of [0.4, 1.6]) m.slab('stone', f, x + s * r * 0.55 - r * 0.38, x + s * r * 0.55 + r * 0.38, y0 + y, y0 + y + 0.08, 0, 0.08, IRON);
    for (let k = 0; k < rings; k++) { const q = r + 0.3 + k * 0.42; m.archivolt('stone', f, x, top - r, q, 0.42, 0.16 + k * 0.17, TRIM, 1 - 0.06 * (k % 2)); for (const s of [-1, 1]) { const e = x + s * (q + 0.21); m.slab('stone', f, e - 0.21, e + 0.21, DEEP, top - r, 0, 0.16 + k * 0.17, TRIM, 1 - 0.06 * (k % 2), false); } }
  };
  door(east, 10, 2.4, H(0.6), H(4.5), 3); steps(east, 10, 4.6, 0.6); for (const x of [7.1, 12.9]) lantern(east, x, H(3.7));
  for (const [x, y] of [[8.5, 13], [10, 14.3], [11.5, 13]]) { m.blind('stone', east, x, 0.95, H(8.6), H(y), WINDOW.lead, TRIM, 0.22); } for (const x of [4.6, 15.4]) small(east, x, 2, H(1.9), H(2.8)); m.blind('stone', east, 10, 0.4, H(16), H(17.3), WINDOW.dark, TRIM, 0.12);
  // A small door in the south, by the choir, under a gable of its own.
  { const f = face([END, -8.5], [EAST, -8.5]), x = 4.6, p = ahead(f, 0.5); m.crate('yellow', f, x - 1.5, x + 1.5, DEEP, SHED, 0, 0.5, ROCK); m.gable('yellow', p, x - 1.5, x + 1.5, SHED, 1.5, ROCK, TRIM, false); door(p, x, 1.5, H(0.8), H(3.6), 0); steps(p, x, 2.2, 0.8); small(f, 1.4, 3, H(1.9), H(2.8));
    m.slope(m.at(f, x - 1.7, SHED, 0), m.at(f, x - 1.7, SHED, 0.6), m.at(f, x, SHED + 1.55, 0.6), m.at(f, x, SHED + 1.55, -0.9), SLATE); m.slope(m.at(f, x + 1.7, SHED, 0.6), m.at(f, x + 1.7, SHED, 0), m.at(f, x, SHED + 1.55, -0.9), m.at(f, x, SHED + 1.55, 0.6), SLATE); }

  // The round room at the west end, under a cone.
  const R = ngon(0.2, 0.3, 4.2, 20), rim = H(8.2);
  for (const [i, f] of walls(R).entries()) { const [cu] = R[i]; if (cu > 1.8) continue; m.panel('yellow', f, 0, f.len, DEEP, rim, 0, ROCK); foot(f); m.slab('stone', f, 0, f.len, H(4.4), H(4.75), 0, 0.06, TRIM, 1, false); cornice(f, rim); if (i % 3 === 1) { m.blind('stone', f, f.len / 2, 0.6, H(5.4), H(7.1), WINDOW.lead, TRIM, 0.16); } }
  m.spire(grow(R, 0.35), rim, H(14.4), SLATE, [0.2, 0.3]); m.post(0.2, 0.3, H(14.2), H(14.9), 0.1, COPPER);

  // The porch between the tower and the nave: a big arch, five small ones over it, and a round stair at its corner.
  const PV = -12.9, PE = H(9), porch = face([9.4, PV], [15.8, PV]), stair = ngon(15.8, -10.3, 2.6, 16);
  m.panel('yellow', porch, 0, porch.len, DEEP, PE, 0, ROCK); foot(porch, 0, 1.9); foot(porch, 4.7); cornice(porch, PE); m.slab('stone', porch, 0, porch.len, H(3.3), H(3.6), 0, 0.06, TRIM, 1, false);
  door(porch, 3.3, 2.05, H(0.6), H(4.2), 2); steps(porch, 3.3, 3.6, 0.6); for (const x of [0.7, 5.9]) lantern(porch, x, H(3.2));
  for (let i = 0; i < 5; i++) { const x = 3.3 + (i - 2) * 0.92; m.archivolt('stone', porch, x, H(7), 0.31, 0.16, 0.16, TRIM); if (i % 2 === 0) m.panel('glass', porch, x - 0.3, x + 0.3, H(5.9), H(7.05), 0.05, '#ffffff', 0.9, WINDOW.lead); m.post(...((q) => [q[0], q[2]] as const)(m.at(porch, x + 0.46, 0, 0.12)), H(5.9), H(7), 0.09, TRIM, 6); if (!i) m.post(...((q) => [q[0], q[2]] as const)(m.at(porch, x - 0.46, 0, 0.12)), H(5.9), H(7), 0.09, TRIM, 6); }
  m.slab('stone', porch, 0.9, 5.7, H(5.65), H(5.9), 0, 0.22, TRIM);
  for (const [i, f] of walls(stair).entries()) { const [u, v] = stair[i]; if (u < 15.5 || v > -7.6) continue; m.panel('yellow', f, 0, f.len, DEEP, PE, 0, ROCK); foot(f); cornice(f, PE); m.slab('stone', f, 0, f.len, H(3.3), H(3.6), 0, 0.06, TRIM, 1, false); if (i === 13 || i === 15) m.panel('glass', f, f.len / 2 - 0.08, f.len / 2 + 0.08, H(5.4), H(6.6), 0.03, '#ffffff', 0.7, WINDOW.dark); }
  m.slope(up(9.4, PE, PV - 0.35), up(15.8, PE, PV - 0.35), up(15.8, EAVES, -W), up(9.4, EAVES, -W), SLATE); m.spire(grow(stair, 0.35), PE, H(11.6), SLATE); m.crate('stone', face([15.5, -10.6], [16.1, -10.6]), 0, 0.6, H(11.2), H(12), -0.6, 0, COPPER);
  { const f = face([15.8, -W - 0.05], [18.4, -W - 0.05]); m.panel('yellow', f, 0, f.len, PE - 1, EAVES, 0.02, ROCK); }

  // The tower. From the bells up each wall leans in and ends in a point, and between the walls the spire comes down to the corners.
  const T: Plan = [[1.3, -12.6], [9.4, -12.6], [9.4, -4.5], [1.3, -4.5]], TOP = H(26.6), c: [number, number] = [5.35, -8.55], Y = H(37.4), oct = (r: number): Plan => ngon(c[0], c[1], r / Math.cos(Math.PI / 8), 8, Math.PI / 8), O = oct(2.42);
  walls(T).forEach((f, i) => {
    const x = f.len / 2, out = i === 0 || i === 3; // the south and the west go down to the ground
    m.wall('yellow', f, 0, f.len, i === 2 ? H(9) : DEEP, TOP, ROCK, m.row([x - 0.72, x + 0.72], 0.95, H(23), H(26.1), WINDOW.louvre, true, 0.45));
    for (const s of [-0.72, 0.72]) { m.panel('stone', f, x + s - 0.48, x + s + 0.48, H(23), H(26.1), -0.42, WOOD); for (let k = 1; k < 7; k++) m.slab('stone', f, x + s - 0.48, x + s + 0.48, H(23 + k * 0.42), H(23.05 + k * 0.42), -0.42, -0.36, WOOD, 0.6, false); }
    for (const s of [-0.72, 0.72]) m.archivolt('stone', f, x + s, H(25.62), 0.5, 0.24, 0.08, TRIM); m.crate('stone', f, x - 0.16, x + 0.16, H(23), H(25.6), -0.1, 0.12, TRIM); m.slab('stone', f, x - 1.45, x + 1.45, H(22.7), H(23), 0, 0.22, TRIM);
    m.shape('stone', f, disc(x, H(21.2), 1.05, 20), 0.05, TRIM); m.panel('decal', f, x - 0.92, x + 0.92, H(20.28), H(22.12), 0.09, '#ffffff', 1, DECAL.dial);
    for (let k = 0; k < 19; k++) for (const e of [0, 1]) { const w = k % 2 ? 0.45 : 0.75, y = H(k * 1.4); m.slab('stone', f, e ? f.len - w : 0, e ? f.len : w, y, y + 1.4, 0, 0.05, TRIM, 0.94 + 0.08 * (k % 2), false); }
    for (const [dx, y] of [[-1.6, 8], [1.5, 12.5], [-1.4, 16.8]]) m.panel('glass', f, x + dx - 0.07, x + dx + 0.07, H(y), H(y + 1.4), 0.03, '#ffffff', 0.7, WINDOW.dark);
    if (out) { foot(f); m.slab('stone', f, 0, f.len, H(3.3), H(3.6), 0, 0.06, TRIM, 1, false); small(f, x, 3, H(2.2), H(3.1)); }
    // Which two corners of the eight-sided spire this wall ends at, and the three-cornered side to its right.
    const [a, b] = [T[i], T[(i + 1) % 4]], near = (p: readonly number[], q: readonly number[]): Plan[number] => [...O].sort((g, h) => Math.hypot(g[0] - p[0] * 0.98 - q[0] * 0.02, g[1] - p[1] * 0.98 - q[1] * 0.02) - Math.hypot(h[0] - p[0] * 0.98 - q[0] * 0.02, h[1] - p[1] * 0.98 - q[1] * 0.02))[0];
    const A = near(a, b), B = near(b, a), next = near(b, T[(i + 2) % 4]), mid: Plan[number] = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], at = (p: readonly number[], y: number): Point => [p[0], y, p[1]];
    m.facet('yellow', at(a, TOP), at(b, TOP), at(mid, Y), at(mid, Y), ROCK); m.facet('stone', at(b, TOP), at(B, Y), at(mid, Y), at(mid, Y), SPIRE); m.facet('stone', at(a, TOP), at(mid, Y), at(A, Y), at(A, Y), SPIRE);
    m.facet('stone', at(b, TOP), at(next, Y), at(B, Y), at(B, Y), SPIRE, 0.94);
    const d = Math.hypot(b[0] - c[0], b[1] - c[1]), g: Point = [b[0], TOP - 0.1, b[1]]; m.rod(g, [b[0] + ((b[0] - c[0]) / d) * 1.2, TOP, b[1] + ((b[1] - c[1]) / d) * 1.2], 0.11, DARK);
  });
  oct(2.42).forEach((a, i, l) => { const b = l[(i + 1) % 8], s = oct(0.14), p = s[i], q = s[(i + 1) % 8]; m.facet('stone', up(a[0], Y, a[1]), up(b[0], Y, b[1]), up(q[0], H(52.4), q[1]), up(p[0], H(52.4), p[1]), SPIRE, 0.95 + 0.06 * (i % 2)); });
  m.egg([c[0], H(52.6), c[1]], [0.24, 0.35, 0.24], SPIRE); m.post(c[0], c[1], H(52.6), H(54), 0.03, IRON, 4);

  m.block([1.3, -12.6, 9.4, -4.5], DEEP, H(40)); m.block([9.4, PV, 18.3, -W], DEEP, H(10)); m.block([WEST, -W, END, W], DEEP, H(16)); m.block([0.35, -LOW, EAST, LOW], DEEP, H(14)); m.block([0.35, 0, END, AISLE], DEEP, H(5)); m.block([17.8, -AISLE, END, 0], DEEP, H(5)); m.block([END, -8.5, EAST, 8.5], DEEP, H(5)); m.prism(R, DEEP, H(10));
  return m;
}
