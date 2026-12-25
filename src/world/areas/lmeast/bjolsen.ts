import { drum, noise } from '../../landmarks/builder';
import { face, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { BJOLSEN } from './plan';
import { MARK, PANE } from './textures';

const BLUE = '#a3b8dc', YELLOW = '#f0d694', WHITE = '#f3f5f4', LILAC = '#d9d2dc', SHEET = '#9a9f90', RIB = '#83887a', ROOF = '#6f7274', EDGE = '#4a4d4f', DARK = '#33363a', PALE = '#c9cac5', RAIL = '#aab0b3', RED = '#d98a86';
const PLAIN = [0.3, 0.4, 0.3, 0.4] as const, TAU = Math.PI * 2;

/**
 * The silos of Bjølsen Valsemølle: eight wide blue ones by the river with a house of ribbed sheets over them, beside them three rows of narrower ones,
 * yellow with white tops and ears of wheat in white on those towards the street, and a flat lilac block with the lifts. The advertisement on that is left
 * out, and the sides that no photograph shows are guesses.
 */
export function bjolsen(): Church {
  const m = new Church(true), G = BJOLSEN.ground, H = (h: number): number => G + h, DEEP = G - 16;
  /** One round silo: the part of it where `seen` holds, in the lower colour up to `turn` and the upper one from there. */
  const round = (u: number, v: number, r: number, n: number, top: number, turn: number, low: string, high: string, seen: (u: number, v: number) => boolean): void => {
    const d = drum(u, v, r, 0, TAU);
    for (let i = 0; i < n; i++) {
      const x0 = (i / n) * d.len, x1 = ((i + 1) / n) * d.len, q = m.at(d, (x0 + x1) / 2, 0); if (!seen(q[0], q[2])) continue;
      const k = 0.96 + noise(u * 3.1 + v + i) * 0.06; m.panel('stone', d, x0, x1, DEEP, H(turn), 0, low, k, PLAIN); if (top > turn) m.panel('stone', d, x0, x1, H(turn), H(top), 0, high, k, PLAIN);
      m.slab('stone', d, x0, x1, H(top - 0.25), H(top + 0.12), -0.25, 0.1, RAIL);
    }
    m.cap(Array.from({ length: n }, (_, i): [number, number] => { const q = m.at(d, (i / n) * d.len, 0); return [q[0], q[2]]; }), H(top), ROOF);
  };
  /** Walls of ribbed sheets under a flat roof. */
  const sheets = (p: Plan, y0: number, y1: number): void => { for (const f of walls(p)) { m.panel('stone', f, 0, f.len, H(y0), H(y1), 0, SHEET, 1, PLAIN); const n = Math.round(f.len / 0.8); for (let i = 0; i <= n; i++) m.panel('stone', f, Math.max(0, (i / n) * f.len - 0.12), Math.min(f.len, (i / n) * f.len + 0.12), H(y0), H(y1), 0.04, RIB, 1, PLAIN); } m.belt(p, H(y1 - 0.1), H(y1 + 0.15), 0.12, EDGE); m.cap(p, H(y1 + 0.1), ROOF); };
  const flat = (p: Plan, y: number, css: (i: number) => string): void => { walls(p).forEach((f, i) => m.panel('stone', f, 0, f.len, DEEP, H(y), 0, css(i), 1, PLAIN)); m.belt(p, H(y - 0.35), H(y + 0.1), 0.1, EDGE); m.cap(p, H(y), ROOF); };

  // The blue ones, four to each side, with a stair in a bay at either end.
  const A: Plan = [[-6.6, -22.1], [6.4, -22.1], [6.4, 18.4], [-6.6, 18.4]]; for (const f of walls(A)) m.panel('stone', f, 0, f.len, DEEP, H(32.3), 0, BLUE, 0.97, PLAIN);
  for (const s of [-1, 1]) for (const v of [-15.75, -5.95, 4.1, 13.65]) round(s * 5.75, v, 4.87, 20, 32.3, 32.3, BLUE, BLUE, (u) => Math.abs(u) > 6.2);
  sheets(A, 32.3, 36.1); sheets([[-2.6, -20], [3, -20], [3, -14.6], [-2.6, -14.6]], 36.1, 39.2);
  const bay: Plan = [[-4.8, -22.1], [-3.5, -25.2], [3.4, -25.2], [4.7, -22.1]]; for (const f of walls(bay).slice(0, 3)) { m.panel('stone', f, 0, f.len, DEEP, H(36), 0, PALE, 1, PLAIN); m.slab('stone', f, 0, f.len, H(35.8), H(36.2), -0.2, 0.08, EDGE); } m.cap(bay, H(36), ROOF);
  { const f = walls(bay)[1]; for (let k = 0; k < 8; k++) m.panel('glass', f, f.len / 2 - 0.5, f.len / 2 + 0.5, H(11.2 + k * 3), H(12.6 + k * 3), 0.04, '#ffffff', 0.9, PANE.nine); }
  round(0, 18.35, 3, 14, 33.2, 33.2, PALE, PALE, (_, v) => v > 18.4);
  // The low house for loading in front of them.
  const L: Plan = [[-8, -31.2], [8, -31.2], [8, -22.1], [-8, -22.1]]; flat(L, 9.2, () => PALE); { const f = walls(L)[0]; for (const x of [1, 6, 11]) { m.panel('stone', f, x, x + 4, DEEP, H(6.4), 0.03, '#8b9094', 1, PLAIN); for (let y = 2.4; y < 6.4; y += 0.5) m.slab('stone', f, x, x + 4, H(y), H(y + 0.05), 0, 0.06, '#6d7276', 1, false); } m.slab('stone', f, 0.5, f.len - 0.5, H(6.8), H(7), 0, 1.6, EDGE); }

  // The yellow ones. Those at the street are the highest, with a narrow opening at the top of each.
  const U0 = 12.6, U1 = 26.1, V0 = -18.4, V1 = 15.1, out = (u: number, v: number): boolean => u < U0 || u > U1 || v < V0 || v > V1, B: Plan = [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], rows = [-18, -12.4, -6.9, -1.25, 4.2, 9.45, 14.85];
  for (const f of walls(B)) { m.panel('stone', f, 0, f.len, DEEP, H(27.5), 0, YELLOW, 0.86, PLAIN); m.panel('stone', f, 0, f.len, H(27.5), H(36.2), 0, WHITE, 0.86, PLAIN); } m.cap(B, H(36.2), ROOF);
  for (const v of rows) for (const u of v < -17 || v > 14 ? [13.65, 19.05, 24.5] : [13.65, 24.5]) round(u, v, 2.77, 16, v < -17 ? 38.1 : 36.3, v < -17 ? 29.2 : 27.5, YELLOW, WHITE, out);
  m.cap([[13.6, -20], [24.5, -20], [24.5, -15.3], [13.6, -15.3]], H(38), ROOF); { const f = face([24.5, -15.3], [13.6, -15.3]); m.panel('stone', f, 0, f.len, H(36), H(38), 0, WHITE, 0.95, PLAIN); }
  [13.65, 19.05, 24.5].forEach((u, i) => {
    const h = 1.32, d = drum(u, -18, 2.77, -Math.PI / 2 - h, -Math.PI / 2 + h), n = 8, foot = [21.7, 23.5, 25.3][i], low = (foot - 21.7) / 11, [a, b, c, e] = MARK.ear;
    for (let k = 0; k < n; k++) m.panel('decal', d, (k / n) * d.len, ((k + 1) / n) * d.len, H(foot), H(32.7), 0.03, '#ffffff', 1, [a + (k / n) * (c - a), b + low * (e - b), a + ((k + 1) / n) * (c - a), e]);
    m.panel('stone', d, d.len / 2 - 0.62, d.len / 2 - 0.3, H(33.4), H(37.3), 0.03, DARK, 1, PLAIN); m.panel('stone', d, d.len / 2 - 0.3, d.len / 2 - 0.2, H(33.4), H(37.3), 0.05, RAIL, 1, PLAIN);
  });
  sheets([[25.7, -16.6], [28.2, -16.6], [28.2, 10.2], [25.7, 10.2]], 28, 38.2);

  // The flat block: lilac towards the street, yellow on the other sides, with a dashed line in red up the front.
  const C: Plan = [[27.7, -19.7], [39.9, -19.7], [39.8, -6.65], [34.25, -6.7], [34.1, 9.9], [27.7, 9.9]]; flat(C, 28, (i) => (i === 0 ? LILAC : YELLOW));
  const f = walls(C)[0]; for (let k = 0; k < 6; k++) m.panel('stone', f, 8.35, 8.75, H(3 + k * 4.2), H(5.9 + k * 4.2), 0.03, RED, 1, PLAIN);
  for (const [x, y, w] of [[1.6, 7, 1.3], [1.5, 17.6, 1.9], [4.3, 19.6, 1.3], [9.6, 25.6, 1]] as const) { m.panel('stone', f, x - 0.1, x + w + 0.1, H(y - 0.1), H(y + 0.9), 0.02, PALE, 1, PLAIN); m.panel('glass', f, x, x + w, H(y), H(y + 0.8), 0.04, '#ffffff', 0.9, PANE.ribbon); }
  m.panel('stone', f, 4.2, 7.6, DEEP, H(5.4), 0.03, '#8b9094', 1, PLAIN); for (let y = 1.6; y < 5.4; y += 0.5) m.slab('stone', f, 4.2, 7.6, H(y), H(y + 0.05), 0, 0.06, '#6d7276', 1, false);
  { const g = walls(C)[1]; for (let k = 0; k < 6; k++) m.panel('glass', g, g.len / 2 - 0.6, g.len / 2 + 0.6, H(4 + k * 4), H(5.2 + k * 4), 0.04, '#ffffff', 0.9, PANE.nine); }
  // Landings with railings between the silos and the block, and a rail round its roof.
  for (const y of [25.6, 29.5, 33.4]) { const g = face([26, -20.9], [28.6, -20.9]); m.slab('stone', g, 0, g.len, H(y - 0.15), H(y), -2, 0.3, EDGE); for (const k of [0.55, 1.1]) m.slab('stone', g, 0, g.len, H(y + k), H(y + k + 0.05), 0.22, 0.27, RAIL, 1, false); for (const x of [0, 1.27, 2.55]) m.slab('stone', g, x, x + 0.05, H(y), H(y + 1.15), 0.22, 0.27, RAIL, 1, false); }
  for (const g of walls(C)) { for (const y of [0.6, 1.1]) m.slab('stone', g, 0, g.len, H(28 + y), H(28.05 + y), -0.3, -0.25, RAIL, 1, false); const n = Math.round(g.len / 2.2); for (let i = 0; i < n; i++) m.slab('stone', g, (i / n) * g.len, (i / n) * g.len + 0.05, H(28), H(29.15), -0.3, -0.25, RAIL, 1, false); }
  m.block([-10.4, -20.4, 10.4, 18.4], DEEP, H(33)); m.block([-3.4, -25.2, 3.4, 21], DEEP, H(33)); m.block([-8, -31.2, 8, -22], DEEP, H(9.2)); m.block([11, -20.6, 27.2, 17.4], DEEP, H(36)); m.block([27.2, -19.7, 34.2, 9.9], DEEP, H(28)); m.block([34, -19.7, 39.9, -6.7], DEEP, H(28));
  return m;
}
