import type { Point } from '../../landmarks/builder';
import { face, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ahead } from '../stortorvet/kit';
import { TORSHOV } from './plan';
import { PANE } from './textures';

const MARBLE = '#d6d3cb', JOINT = '#b9b6ae', COPPER = '#86b9a5', OLD = '#9fb48e', LEAD = '#565b66', WOOD = '#6d5646', DARK = '#2f3234', SHINGLE = '#8d5f48', BRONZE = '#33403c', WHITE = '#ffffff';
/** The ridge runs along v: where it is across the church, the outer edges of the roof, the heights of the ridge and the eaves, and the ends. */
const RIDGE = -14.9, HALF = 7.2, TOP = 17, EAVE = 5.6, FRONT = -15.5, BACK = 16.8, SLOPE = (TOP - EAVE) / HALF, FLOOR = 2.5;

/**
 * Torshov kirke (Unnestad, Nyquist and Sunde, 1958), on its mound in the park: a steep roof of green copper, a front of marble with a triangle of coloured glass
 * under the ridge and a cross of wood before it, and a lower wing with the rooms of the parish.
 */
export function torshov(): Church {
  const m = new Church(true), G = TORSHOV.ground, H = (h: number): number => G + h, DEEP = G - 6, half = (y: number): number => (TOP - y) / SLOPE;
  const at = (s: number, y: number, v: number, o = 0): Point => [RIDGE + s * (half(y) + o * 0.845), H(y) + o * 0.534, v];

  // The slopes: copper, the last third in dark sheets, with a seam at each metre and an edge that reaches out over the walls.
  const LOW = EAVE - 0.55, V0 = FRONT - 0.7, V1 = BACK + 0.35, CHANGE = 6.2;
  for (const s of [-1, 1]) {
    for (const [a, b, css] of [[V0, CHANGE, COPPER], [CHANGE, V1, LEAD]] as const) { const q = s < 0 ? [at(s, LOW, b), at(s, LOW, a), at(s, TOP, a), at(s, TOP, b)] : [at(s, LOW, a), at(s, LOW, b), at(s, TOP, b), at(s, TOP, a)]; m.quad('stone', q[0], q[1], q[2], q[3], css, [0.3, 0.4, 0.3, 0.4], s < 0 ? 1 : 0.97); }
    for (let i = 0; i <= 36; i++) { const v = V0 + 0.05 + (i / 36) * (V1 - V0 - 0.1), a = v - 0.04, b = v + 0.04, q = s < 0 ? [at(s, LOW, b, 0.05), at(s, LOW, a, 0.05), at(s, TOP, a, 0.05), at(s, TOP, b, 0.05)] : [at(s, LOW, a, 0.05), at(s, LOW, b, 0.05), at(s, TOP, b, 0.05), at(s, TOP, a, 0.05)]; m.quad('stone', q[0], q[1], q[2], q[3], v < CHANGE ? '#6b9d8a' : '#3f434d', [0.3, 0.4, 0.3, 0.4]); }
    const e = face([RIDGE + s * half(LOW), s < 0 ? V1 : V0], [RIDGE + s * half(LOW), s < 0 ? V0 : V1]); m.slab('stone', e, 0, e.len, H(LOW - 0.22), H(LOW + 0.03), -0.3, 0.06, DARK); m.slab('stone', e, 0.8, e.len - 0.8, H(LOW + 5.6), H(LOW + 5.72), -half(LOW) + half(LOW + 5.6) - 0.1, -half(LOW) + half(LOW + 5.6) + 0.12, DARK, 1, false);
  }
  m.slab('stone', face([RIDGE, V0], [RIDGE, V1]), 0, V1 - V0, H(TOP - 0.15), H(TOP + 0.13), -0.17, 0.17, '#5d8475');
  // A small pointed window in the roof towards the park.
  { const y = 7.1, v = -11.6, u = RIDGE + half(y) + 0.5, f = face([u, v - 0.6], [u, v + 0.6]); m.shape('stone', f, [[0, H(y - 0.4)], [1.2, H(y - 0.4)], [0.6, H(y + 1.3)]], 0, DARK); const tip: Point = [u + 0.05, H(y + 1.4), v], back: Point = [RIDGE + half(y + 1.4) - 0.2, H(y + 1.4), v]; m.quad('stone', [u + 0.05, H(y - 0.4), v - 0.7], tip, back, [RIDGE + half(y) - 0.2, H(y), v - 0.7], COPPER, [0.3, 0.4, 0.3, 0.4]); m.quad('stone', tip, [u + 0.05, H(y - 0.4), v + 0.7], [RIDGE + half(y) - 0.2, H(y), v + 0.7], back, COPPER, [0.3, 0.4, 0.3, 0.4]); }

  // The two gables, of marble. The front has the way in under it, between posts, and the glass over it.
  const c = HALF, trapezoid = (y0: number, y1: number, o = 0): [number, number][] => [[c - half(y0) + o, H(y0)], [c + half(y0) - o, H(y0)], [c + half(y1) - o, H(y1)], [c - half(y1) + o, H(y1)]];
  const front = face([RIDGE - HALF, FRONT], [RIDGE + HALF, FRONT]), rear = face([RIDGE + HALF, BACK], [RIDGE - HALF, BACK]), GLASS = 9.95;
  m.panel('stone', rear, 0, rear.len, DEEP, H(EAVE), 0, MARBLE); m.shape('stone', rear, [[0, H(EAVE)], [2 * c, H(EAVE)], [c, H(TOP)]], 0, MARBLE);
  m.shape('stone', front, trapezoid(EAVE, GLASS), 0, MARBLE); m.slab('stone', front, 0.1, 2 * c - 0.1, H(EAVE - 0.25), H(EAVE), -0.5, 0.05, JOINT);
  for (const s of [-1, 1]) { // the broad frame along the slopes, and the edge of the roof on it
    const p = (y: number, o: number, d: number): Point => m.at(front, c + s * (half(y) - o), H(y), d), w = 1.15, hi = TOP - w * SLOPE, A = [p(GLASS, 0, 0.03), p(GLASS, w, 0.03), p(hi, w, 0.03), p(TOP, 0, 0.03)]; if (s < 0) m.quad('stone', A[0], A[1], A[2], A[3], MARBLE, [0.3, 0.4, 0.3, 0.4], 1.03); else m.quad('stone', A[1], A[0], A[3], A[2], MARBLE, [0.3, 0.4, 0.3, 0.4], 1.03);
    m.rake('stone', front, s < 0 ? [c - half(LOW), H(LOW)] : [c, H(TOP)], s < 0 ? [c, H(TOP)] : [c + half(LOW), H(LOW)], 0.2, 0.05, 0.7, DARK); m.rake('stone', rear, s < 0 ? [c - half(LOW), H(LOW)] : [c, H(TOP)], s < 0 ? [c, H(TOP)] : [c + half(LOW), H(LOW)], 0.2, 0, 0.35, DARK);
  }
  /** A thin line on the front, from one spot to another; x is from the middle. */
  const line = (x0: number, y0: number, x1: number, y1: number, o: number, w: number, css: string): void => { const l = Math.hypot(x1 - x0, y1 - y0), dx = (-(y1 - y0) / l) * w, dy = ((x1 - x0) / l) * w, q = (x: number, y: number): Point => m.at(front, c + x, H(y), o); m.quad('stone', q(x0 - dx, y0 - dy), q(x1 - dx, y1 - dy), q(x1 + dx, y1 + dy), q(x0 + dx, y0 + dy), css, [0.3, 0.4, 0.3, 0.4]); };
  // The glass: strips that follow the slope, and thin lines of gold across them at all angles.
  const r = half(GLASS) - 1.15, n = 10, hi = (x: number): number => H(GLASS + Math.max(0.02, (r - Math.abs(x)) * SLOPE)); for (let i = 0; i < n; i++) { const x0 = -r + (2 * r * i) / n, x1 = -r + (2 * r * (i + 1)) / n, q = (x: number, y: number): Point => m.at(front, c + x, y, -0.12); m.quad('glass', q(x0, H(GLASS)), q(x1, H(GLASS)), q(x1, hi(x1)), q(x0, hi(x0)), WHITE, PANE.one, 0.85); }
  for (const [x0, y0, x1, y1] of [[-3.1, 0, 0.7, 4], [-2.2, 1.2, 2.6, 0.6], [-1, 0, -0.5, 4.2], [0.9, 0, 0, 4.6], [2.7, 0, -1.2, 3.1], [-1.6, 2.2, 1.6, 2.4], [1.7, 0, 1.3, 2.4], [-2.4, 0, -1.9, 1.6]]) line(x0, GLASS + y0, x1, GLASS + y1, -0.08, 0.035, '#d8c48a');
  // The slabs of the front are laid in triangles.
  const T = 1.45, W3 = 1.7, edge = (y: number): number => half(y) - 0.05;
  for (let k = 1; k < 3; k++) line(-edge(EAVE + k * T), EAVE + k * T, edge(EAVE + k * T), EAVE + k * T, 0.02, 0.02, JOINT);
  for (let k = 0; k < 3; k++) for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) { const x = (i + (k % 2) / 2) * W3, y = EAVE + k * T; if (Math.abs(x) < edge(y) && Math.abs(x + (s * W3) / 2) < edge(y + T)) line(x, y, x + (s * W3) / 2, y + T, 0.02, 0.02, JOINT); }
  m.slab('stone', front, c - half(GLASS) + 0.9, c + half(GLASS) - 0.9, H(GLASS - 0.12), H(GLASS + 0.1), 0, 0.14, JOINT);
  // Under it: the porch at the left with two posts and the doors, and marble to the right.
  const back = ahead(front, -2.4); m.panel('stone', back, 0, 8.9, DEEP, H(EAVE), 0, MARBLE, 0.8); m.panel('stone', back, 5.6, 8.7, H(FLOOR), H(FLOOR + 2.6), 0.04, DARK); m.panel('glass', back, 5.75, 8.55, H(FLOOR + 0.05), H(FLOOR + 2.45), 0.08, WHITE, 0.9, PANE.front); m.panel('stone', front, 8.9, 2 * c, DEEP, H(EAVE), 0, MARBLE); m.panel('stone', front, 0, 8.9, DEEP, H(FLOOR), 0, JOINT);
  m.panel('stone', face([RIDGE - HALF + 8.9, FRONT + 2.4], [RIDGE - HALF + 8.9, FRONT]), 0, 2.4, DEEP, H(EAVE), 0, MARBLE, 0.85); { const f: Plan = [[RIDGE - HALF, FRONT], [RIDGE - HALF + 8.9, FRONT], [RIDGE - HALF + 8.9, FRONT + 2.4], [RIDGE - HALF, FRONT + 2.4]]; m.cap(f, H(FLOOR), JOINT); m.cap([...f].reverse(), H(EAVE - 0.05), MARBLE, 0.7); }
  for (const x of [0.35, 4.6]) m.post(RIDGE - HALF + x, FRONT + 0.3, H(FLOOR), H(EAVE - 0.2), 0.24, MARBLE, 12);
  // The terrace of rough granite on the mound, which the map's ground is without, with broad steps down to the path.
  const Q: Plan = [[-23.4, FRONT - 4.6], [-6.4, FRONT - 4.6], [-6.4, FRONT + 0.2], [-23.4, FRONT + 0.2]]; for (const f of walls(Q)) { m.panel('yellow', f, 0, f.len, DEEP, H(FLOOR - 0.1), 0, '#b9b3aa'); m.slab('stone', f, 0, f.len, H(FLOOR - 0.12), H(FLOOR), -0.4, 0.08, JOINT); } m.cap(Q, H(FLOOR - 0.01), '#bcb9b1');
  { const f = walls(Q)[0]; for (let k = 0; k < 17; k++) m.bar(f, 1.6, 7.6, DEEP, H(FLOOR - 0.15 * (k + 1)), 0.32 * k, 0.32 * (k + 1), '#a89a90', 0.94 + (k % 2) * 0.08); }
  // A bird over a bowed figure, in bronze.
  const X = 11.15, Y = 7.1; m.shape('stone', front, [[X - 0.45, H(Y - 0.9)], [X + 0.5, H(Y - 0.9)], [X + 0.42, H(Y)], [X + 0.05, H(Y + 0.35)], [X - 0.3, H(Y + 0.05)]], 0.1, BRONZE); for (const s of [-1, 1]) m.shape('stone', front, s < 0 ? [[X - 0.85, H(Y + 0.35)], [X - 0.05, H(Y + 0.95)], [X, H(Y + 1.35)], [X - 0.6, H(Y + 1.2)]] : [[X + 0.05, H(Y + 0.95)], [X + 0.95, H(Y + 0.3)], [X + 0.75, H(Y + 1.2)], [X, H(Y + 1.35)]], 0.12, BRONZE);
  // The cross before the ridge.
  m.bar(front, c - 0.17, c + 0.17, H(TOP - 2.2), H(20.9), 0.45, 0.8, WOOD); m.bar(front, c - 1.05, c + 1.05, H(19.62), H(19.92), 0.5, 0.75, WOOD);

  // The long walls, low under the eaves, with a strip of windows and doors below it towards the park.
  const window = (f: ReturnType<typeof face>, x: number, w: number, y: number, h: number): void => { m.slab('stone', f, x - 0.09, x + w + 0.09, H(y - 0.09), H(y + h + 0.09), 0, 0.05, WOOD); m.panel('glass', f, x, x + w, H(y), H(y + h), 0.07, WHITE, 0.9, PANE.brown); };
  const east = face([RIDGE + HALF, FRONT], [RIDGE + HALF, 2.6]), west = face([RIDGE - HALF, BACK], [RIDGE - HALF, FRONT]);
  for (const f of [east, west]) { m.panel('stone', f, 0, f.len, DEEP, H(EAVE), 0, MARBLE); for (let k = 0; k < 7; k++) window(f, (f === east ? 6 : 4) + k * 1.45, 1.3, 3.55, 1.15); } window(east, 1.6, 1.2, 3.3, 1.4);
  for (let k = 0; k < 5; k++) window(east, 9.4 + k * 1.6, 1.35, -0.4, 2.3);

  // The wing: a hipped roof of older copper over two floors, with a box of brown shingles that stands out on the side to the park.
  const W: Plan = [[-8, 2.5], [14.7, 2.7], [14.7, 16.8], [-8, 16.8]], low = 6.15, e = 0.4, mid = 9.65, top = 9.9, tip = 8.6, x0 = -11, y0 = H(low), y1 = H(top), roof = (a: Point, b: Point, c: Point, d: Point, k = 1): void => m.quad('stone', a, b, c, d, OLD, [0.3, 0.4, 0.3, 0.4], k);
  for (const [i, f] of walls(W).entries()) { if (i === 3) continue; m.panel('stone', f, 0, f.len, DEEP, H(low + 0.2), 0, MARBLE); m.slab('stone', f, 0, f.len, H(2.55), H(2.63), 0, 0.03, JOINT, 0.9, false); }
  roof([x0, y0, 2.6 - e], [14.7 + e, y0, 2.6 - e], [tip, y1, mid], [x0, y1, mid]); roof([14.7 + e, y0, 16.8 + e], [x0, y0, 16.8 + e], [x0, y1, mid], [tip, y1, mid], 0.94); roof([14.7 + e, y0, 2.6 - e], [14.7 + e, y0, 16.8 + e], [tip, y1, mid], [tip, y1, mid], 0.98);
  for (let i = 0; i < 27; i++) { const u = -7.4 + i * 0.85, k = Math.min(1, (14.7 + e - u) / (14.7 + e - tip)); for (const [a, s] of [[2.6 - e, 1], [16.8 + e, -1]]) { const v = a + (mid - a) * k, y = y0 + (y1 - y0) * k, p: Point = [u - 0.035, y0 + 0.05, a], q: Point = [u + 0.035, y0 + 0.05, a], g: Point = [u + 0.035, y + 0.05, v], h: Point = [u - 0.035, y + 0.05, v]; if (s > 0) m.quad('stone', p, q, g, h, '#83986f', [0.3, 0.4, 0.3, 0.4]); else m.quad('stone', q, p, h, g, '#83986f', [0.3, 0.4, 0.3, 0.4]); } }
  for (const f of walls([[-8, 2.6 - e], [14.7 + e, 2.6 - e], [14.7 + e, 16.8 + e], [-8, 16.8 + e]]).slice(0, 3)) m.slab('stone', f, 0, f.len, H(low - 0.24), H(low + 0.04), -0.6, 0.05, WOOD);
  m.crate('stone', face([3.4, 8.9], [4.7, 8.9]), 0, 1.3, H(9), H(10.8), -1.3, 0, '#8b8f8c'); m.crate('stone', face([3.3, 8.8], [4.8, 8.8]), 0, 1.5, H(10.8), H(10.95), -1.5, 0, DARK);
  const [south, end, north] = walls(W);
  for (let k = 0; k < 6; k++) window(south, 1.3 + k * 2.15, 1.25, 3.7, 1.75); for (let k = 0; k < 4; k++) window(south, 2.2 + k * 3, 1.6, 0.2, 1.4); for (let k = 0; k < 9; k++) for (const y of [0.4, 3.7]) window(north, 1.4 + k * 2.35, 1.3, y, 1.6);
  const O: Plan = [[7.4, 1.2], [11.5, 1.2], [11.5, 2.7], [7.4, 2.7]]; for (const f of walls(O)) { m.panel('brick', f, 0, f.len, H(1.9), H(low), 0, SHINGLE); m.slab('stone', f, -0.03, f.len + 0.03, H(1.8), H(1.95), -0.3, 0.05, WOOD); } m.shape('brick', walls(O)[0], [[0, H(low)], [4.1, H(low)], [2.05, H(low + 0.75)]], 0, SHINGLE); roof([7.3, y0, 1.1], [9.45, H(low + 0.82), 1.1], [9.45, H(low + 0.82), 4.2], [7.3, y0, 3]); roof([9.45, H(low + 0.82), 1.1], [11.6, y0, 1.1], [11.6, y0, 3], [9.45, H(low + 0.82), 4.2], 0.95); m.cap([...O].reverse(), H(1.85), WOOD, 0.7);
  window(end, 1.4, 1.5, 3.6, 1.6); window(end, 11, 1.5, 3.6, 1.6); m.slab('stone', end, 5, 9.6, H(3), H(3.2), 0, 1.5, JOINT); for (const x of [5.1, 6.65, 8.2]) window(end, x, 1.3, 3.3, 2.3); for (const y of [3.75, 4.2]) m.slab('stone', end, 5, 9.6, H(y), H(y + 0.05), 1.4, 1.45, DARK, 1, false); for (let k = 0; k <= 6; k++) m.slab('stone', end, 5 + k * 0.76, 5.04 + k * 0.76, H(3.2), H(4.2), 1.4, 1.45, DARK, 1, false); for (const x of [1.4, 5.4, 7.6, 11]) window(end, x, 1.6, 0.3, 1.5);

  m.block([RIDGE - HALF, FRONT + 2.4, RIDGE + HALF, BACK], DEEP, H(EAVE)); m.block([RIDGE - HALF + 8.9, FRONT, RIDGE + HALF, FRONT + 2.4], DEEP, H(EAVE)); m.block([RIDGE - HALF, FRONT, RIDGE - HALF + 8.9, FRONT + 2.4], DEEP, H(FLOOR)); m.block([RIDGE - 4, FRONT, RIDGE + 4, BACK], H(EAVE), H(11)); m.block([-23.4, FRONT - 4.6, -6.4, FRONT], DEEP, H(FLOOR)); m.block([-8, 2.5, 14.7, 16.8], DEEP, H(low + 1)); m.block([7.4, 1.2, 11.5, 2.7], H(1.9), H(low));
  return m;
}
