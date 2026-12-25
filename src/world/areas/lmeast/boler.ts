import type { Point } from '../../landmarks/builder';
import { face, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { BOLERK } from './plan';
import { MARK, PANE } from './textures';

/** The bricks of the texture are red: this turns them into the dark grey ones of the church. */
const GREY = '#a6c3cb';
const RUST = '#85503a', PLATE = '#7a868d', SEAM = '#646f76', ROOF = '#4a5259', MOSS = '#7f8a50', EDGE = '#4a3a34', DARK = '#1d2123', CONCRETE = '#c6c4bd', OAK = '#c08a4c', WHITE = '#ffffff', PLAIN = [0.3, 0.4, 0.3, 0.4] as const;
type F = ReturnType<typeof face>;

/**
 * Bøler kirke (Hansen/Bjørndal, 2011): a long low bar of dark grey bricks with grass on its roof towards the road, and behind it, round a yard, the church under a
 * roof that rises away from the yard between strips of glass, the hall of the parish clad in rusty steel, and a slim tower. The sides to the wood are guesses.
 */
export function boler(): Church {
  const m = new Church(true), G = BOLERK.ground, H = (h: number): number => G + h, DEEP = G - 9;
  const brick = (f: F, y: number, y0 = -9): void => m.panel('brick', f, 0, f.len, H(y0), H(y), 0, GREY);
  const window = (f: F, x: number, w: number, y0: number, y1: number): void => { m.panel('stone', f, x - 0.08, x + w + 0.08, H(y0 - 0.08), H(y1 + 0.08), 0.02, DARK, 1, PLAIN); m.panel('glass', f, x, x + w, H(y0), H(y1), 0.05, WHITE, 0.85, w > 1.6 ? PANE.front : PANE.one); };
  const lid = (p: Plan, y: number, css: string): void => { m.cap(p, H(y - 0.15), css); m.belt(p, H(y - 0.3), H(y + 0.05), 0.06, EDGE); };
  /** A plane roof that falls along u, from `ya` to `yb`, with its edge. */
  const roof = ([u0, v0, u1, v1]: readonly [number, number, number, number], ya: number, yb: number, css: string): void => {
    const P = (u: number, v: number, o = 0): Point => [u, H(ya + ((yb - ya) * (u - u0)) / (u1 - u0)) + o, v]; m.quad('stone', P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), css, PLAIN);
    const n = Math.round((v1 - v0) / 1.1); for (let i = 1; i < n; i++) { const v = v0 + ((v1 - v0) * i) / n; m.quad('stone', P(u0, v - 0.03, 0.05), P(u1, v - 0.03, 0.05), P(u1, v + 0.03, 0.05), P(u0, v + 0.03, 0.05), SEAM, PLAIN); }
    for (const f of [face([u0, v0], [u1, v0]), face([u1, v1], [u0, v1])]) { const y = (x: number): number => P(m.at(f, x, 0)[0], 0)[1]; m.rake('stone', f, [0, y(0)], [f.len, y(f.len)], 0.4, -0.3, 0.05, EDGE); }
    for (const [f, y] of [[face([u1, v0], [u1, v1]), yb], [face([u0, v1], [u0, v0]), ya]] as const) m.slab('stone', f, 0, f.len, H(y - 0.4), H(y + 0.02), -0.3, 0.05, EDGE);
  };

  // The bar along the road, open to the yard through a tall gateway.
  const B: Plan = [[-44.6, -14.3], [45.4, -14.3], [45.4, -7.75], [-44.6, -7.75]], [front, end, back, west] = walls(B), gate = [31.4, 34.6];
  for (const f of [end, back, west]) brick(f, 7.1); m.panel('brick', front, 0, gate[0], DEEP, H(7.1), 0, GREY); m.panel('brick', front, gate[1], front.len, DEEP, H(7.1), 0, GREY); m.panel('brick', front, gate[0], gate[1], H(5.6), H(7.1), 0, GREY); m.panel('brick', front, gate[0], gate[1], DEEP, H(0), 0, GREY);
  { const u0 = gate[0] - 44.6, u1 = gate[1] - 44.6, r = 3; for (const f of [face([u0, -14.3], [u0, -14.3 + r]), face([u1, -14.3 + r], [u1, -14.3])]) m.panel('brick', f, 0, r, H(0), H(5.6), 0, GREY, 0.8); m.panel('stone', face([u0, -14.3 + r], [u1, -14.3 + r]), 0, u1 - u0, H(0), H(5.6), 0, DARK, 1, PLAIN); m.panel('glass', face([u0, -14.32 + r], [u1, -14.32 + r]), 0.2, u1 - u0 - 0.2, H(0.1), H(3), 0, WHITE, 0.8, PANE.front); const q: Plan = [[u0, -14.3], [u1, -14.3], [u1, -14.3 + r], [u0, -14.3 + r]]; m.cap(q, H(0), CONCRETE); m.cap([...q].reverse(), H(5.6), DARK); }
  lid(B, 7.25, MOSS);
  for (const [x, w] of [[1.6, 0.8], [5.2, 0.8], [9.4, 3.4], [15.4, 0.8], [19.8, 0.8], [24.8, 3.2], [36.6, 0.9], [39.2, 0.9], [42, 4], [48.4, 0.9]] as const) window(front, x, w, 3.7, 6.6);
  for (let k = 0; k < 7; k++) window(front, 71.4 + k * 2.6, k % 3 === 2 ? 1.5 : 1.1, 3.6, 6.7); window(front, 7.4, 4.8, 0.6, 1.8); window(front, 59.2, 3.6, 1, 2);
  for (const [x, w] of [[35.6, 3.6], [67.2, 2.4]] as const) { m.panel('stone', front, x, x + w, H(0), H(2.6), 0.05, RUST, 1, PLAIN); for (let k = 1; k < w / 0.6; k++) m.slab('stone', front, x + k * 0.6 - 0.02, x + k * 0.6 + 0.02, H(0), H(2.6), 0, 0.08, '#653c2b', 1, false); }
  m.panel('decal', front, 52, 59.2, H(4.05), H(5.25), 0.04, WHITE, 1, MARK.boler);
  for (const x of [32.4, 36.4, 41.2, 45]) window(back, x + 6, 2.6, 0.5, 2.9); for (const x of [38.6, 42.8, 47]) window(back, x, 1, 3.9, 6.5); window(west, 2.6, 1, 1, 6.4); window(end, 2.6, 1, 3.4, 6.4);

  // The church: brick below, glass between that and the roof, a wall of steel sheets at the high end, and a wall of glass to the yard.
  const C = [-47.5, -7.7, -13.5, 8.4] as const, high = 13.2, low = 8.1, wall = walls([[C[0], C[1]], [C[2], C[1]], [C[2], C[3]], [C[0], C[3]]]), roofY = (u: number): number => high + ((low - high) * (u - C[0])) / (C[2] - C[0]);
  for (const f of [wall[0], wall[2]]) {
    const y0 = f === wall[0] ? 7.2 : 4.6, n = 17; brick(f, y0); for (let i = 0; i < n; i++) { const x0 = (i / n) * f.len, x1 = ((i + 1) / n) * f.len, y = (x: number): number => H(roofY(m.at(f, x, 0)[0]) - 0.3), p = (x: number, y1: number, o: number): Point => m.at(f, x, y1, o); m.quad('glass', p(x0, H(y0), 0), p(x1, H(y0), 0), p(x1, y(x1), 0), p(x0, y(x0), 0), WHITE, PANE.one, 0.9); m.slab('stone', f, x0, x0 + 0.08, H(y0), y(x0), 0, 0.08, DARK, 1, false); }
    for (let y = y0 + 1.1; y < high - 0.6; y += 1.1) { const reach = Math.min(f.len, ((high - 0.35 - y) / (high - low)) * f.len); if (reach < 1) continue; if (f === wall[0]) m.slab('stone', f, 0, reach, H(y), H(y + 0.06), 0, 0.07, DARK, 1, false); else m.slab('stone', f, f.len - reach, f.len, H(y), H(y + 0.06), 0, 0.07, DARK, 1, false); }
  }
  brick(wall[3], 0.4); m.panel('stone', wall[3], 0, wall[3].len, H(0.4), H(high - 0.2), 0.05, PLATE, 1, PLAIN); for (let i = 1; i < 32; i++) m.slab('stone', wall[3], i * 0.5, i * 0.5 + 0.04, H(2), H(high - 0.3), 0, 0.09, SEAM, 1, false); for (let i = 0; i < 6; i++) window(wall[3], 1 + i * 2.5, 2, 0.8, 1.5);
  brick(wall[1], 0.05); for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) m.panel('glass', wall[1], 0.1 + i * 3.2, 3.2 + i * 3.2, H(0.1 + j * 1.27), H(1.3 + j * 1.27), 0, WHITE, 0.95, PANE.sky); for (let j = 1; j < 6; j++) m.slab('stone', wall[1], 0, 16.1, H(0.02 + j * 1.27), H(0.1 + j * 1.27), 0, 0.08, DARK, 1, false); for (let i = 0; i <= 5; i++) m.slab('stone', wall[1], i * 3.2, i * 3.2 + 0.08, H(0), H(low - 0.3), 0, 0.09, DARK, 1, false);
  m.crate('stone', wall[1], 5.4, 5.8, H(0), H(3.1), 0, 0.9, CONCRETE); m.crate('stone', wall[1], 10.2, 10.6, H(0), H(3.1), 0, 0.9, CONCRETE); m.crate('stone', wall[1], 5.4, 10.6, H(2.75), H(3.15), 0, 0.9, CONCRETE); m.panel('stone', wall[1], 5.8, 10.2, H(0), H(2.75), 0.12, OAK, 1, PLAIN); for (let k = 1; k < 9; k++) m.slab('stone', wall[1], 5.8 + k * 0.49, 5.82 + k * 0.49, H(0), H(2.75), 0.1, 0.15, '#8e6233', 1, false);
  roof([C[0] - 0.2, C[1] - 0.15, C[2] + 1.5, C[3] + 0.15], high, low - 0.22, ROOF); m.cap([[C[2], C[3]], [C[2] + 1.5, C[3]], [C[2] + 1.5, C[1]], [C[2], C[1]]], H(low - 0.5), EDGE, 0.7);
  // The low side of it, with grass on the roof and skylights in the grass.
  const S: Plan = [[-44.4, 8.3], [-10.9, 8.3], [-10.9, 15], [-44.4, 15]]; for (const f of walls(S).slice(1)) brick(f, 4.4); lid(S, 4.6, MOSS); for (let k = 0; k < 7; k++) window(walls(S)[2], 2.4 + k * 4.4, k % 2 ? 0.9 : 2.2, 1, 3.6); for (let k = 0; k < 8; k++) m.crate('glass', face([-41 + k * 3.4, 9.9], [-39.8 + k * 3.4, 9.9]), 0, 1.2, H(4.45), H(4.75), -0.8, 0, '#cfe0e4');

  // The tower: bricks on three sides, concrete to the yard, a tall slot with the bells behind lamellas, and a cross.
  const T: Plan = [[-10.8, 8.4], [-7.5, 8.4], [-7.5, 11.4], [-10.8, 11.4]], TOP = 23.3; for (const [i, f] of walls(T).entries()) { if (i === 1) m.panel('stone', f, 0, f.len, DEEP, H(TOP), 0, CONCRETE, 1, PLAIN); else brick(f, TOP); if (i === 0 || i === 1) { m.panel('stone', f, 0.7, f.len - 0.7, H(14.6), H(21.9), 0.03, DARK, 1, PLAIN); for (let k = 0; k < 6; k++) m.slab('stone', f, 0.8 + k * 0.27, 0.88 + k * 0.27, H(14.6), H(21.9), 0, 0.16, '#6b4636'); } }
  lid(T, TOP + 0.1, ROOF); m.post(-9.15, 9.9, H(TOP), H(25.6), 0.05, PLATE, 6); m.slab('stone', face([-9.65, 9.9], [-8.65, 9.9]), 0, 1, H(24.8), H(24.9), -0.05, 0.05, PLATE);

  // The hall of the parish in rusty steel towards the yard, and a flat house beyond a narrow court.
  const P = [7.5, -7.8, 25.3, 8.2] as const, hall = walls([[P[0], P[1]], [P[2], P[1]], [P[2], P[3]], [P[0], P[3]]]); for (const f of [hall[1], hall[2]]) brick(f, 7.9); m.panel('stone', hall[3], 0, hall[3].len, DEEP, H(3.2), 0, DARK, 1, PLAIN); m.panel('stone', hall[3], 0, hall[3].len, H(3.2), H(8), 0, RUST, 1, PLAIN); for (let y = 3.7; y < 8; y += 0.5) m.slab('stone', hall[3], 0, hall[3].len, H(y), H(y + 0.04), 0, 0.05, '#653c2b', 1, false);
  for (let k = 0; k < 5; k++) m.panel('glass', hall[3], 0.3 + k * 3.1, 3.2 + k * 3.1, H(0.1), H(2.9), 0.05, WHITE, 0.9, PANE.front); m.panel('stone', hall[3], 2.2, 12.6, H(5), H(5.9), 0.06, DARK, 1, PLAIN); m.panel('glass', hall[3], 2.3, 12.5, H(5.1), H(5.8), 0.08, WHITE, 0.8, PANE.ribbon); lid([[P[0], P[1]], [11, P[1]], [11, P[3]], [P[0], P[3]]], 8.1, ROOF);
  { const v0 = -7.6, v1 = 8; m.panel('glass', face([10.4, v1], [10.4, v0]), 0, v1 - v0, H(8), H(9.9), 0, WHITE, 0.9, PANE.ribbon); for (const [f, s] of [[face([10.4, v0], [P[2], v0]), true], [face([P[2], v1], [10.4, v1]), false]] as const) { m.shape('stone', f, s ? [[0, H(7.9)], [f.len, H(7.9)], [f.len, H(8)], [0, H(10.1)]] : [[0, H(7.9)], [f.len, H(7.9)], [f.len, H(10.1)], [0, H(8)]], 0, DARK); } roof([9.9, P[1], P[2], P[3]], 10.4, 8.1, ROOF); }
  const N: Plan = [[31.4, -7.8], [39.3, -7.8], [39.3, 8.1], [31.4, 8.1]]; for (const f of walls(N).slice(1)) brick(f, 7.8); lid(N, 8, ROOF); for (let k = 0; k < 4; k++) { window(walls(N)[1], 2 + k * 3.6, 1.4, 1, 3.4); window(walls(N)[3], 2 + k * 3.6, 1.4, 1, 3.4); window(hall[1], 2 + k * 3.6, 1.4, 1, 3.4); } window(hall[2], 3, 6, 0.8, 3.6); window(walls(N)[2], 1.6, 4.6, 0.8, 3.6);
  // The paved yard.
  m.prism([[C[2], -7.8], [P[0], -7.8], [P[0], 8.2], [C[2], 8.2]], DEEP, H(0.04)); const Y: Plan = [[C[2], -7.8], [P[0], -7.8], [P[0], 8.2], [C[2], 8.2]]; m.cap(Y, H(0.04), CONCRETE); m.panel('stone', walls(Y)[2], 0, 21, DEEP, H(0.04), 0, CONCRETE, 0.9, PLAIN);

  m.block([-44.6, -14.3, 45.4, -7.75], DEEP, H(7.1)); m.block([C[0], C[1], C[2], C[3]], DEEP, H(9)); m.block([-44.4, 8.3, -10.9, 15], DEEP, H(4.5)); m.block([-10.8, 8.4, -7.5, 11.4], DEEP, H(TOP)); m.block([P[0], P[1], P[2], P[3]], DEEP, H(8.5)); m.block([31.4, -7.8, 39.3, 8.1], DEEP, H(8));
  return m;
}
