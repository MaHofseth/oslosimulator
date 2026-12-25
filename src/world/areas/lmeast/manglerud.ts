import type { Point } from '../../landmarks/builder';
import { face, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ahead } from '../stortorvet/kit';
import { MANGLERUD } from './plan';
import { PANE } from './textures';

const FRAME = '#aca69a', BOARD = '#bab5aa', JOINT = '#827b6e', SLATE = '#8d948a', COPPER = '#5fa08e', DARK = '#3a3c3b', ROOF = '#7c7c77';
/** The ridge runs along v: where it is across the church, how high, and how steeply the roof falls to each side. */
const RIDGE = 13.95, TOP = 20.4, SLOPE = 1.64, EAVE = 4.6, SOUTH = -20.7, NORTH = 7.4;

/**
 * Manglerud kirke (Carl Corwin, 1963), on the rock over the metro: one steep roof of slate down to the ground on frames of concrete, gables of ribbed
 * concrete with three strips of coloured glass, a bell tower of two slabs beside the front, and a low wing with bands of windows towards the valley.
 */
export function manglerud(): Church {
  const m = new Church(true), G = MANGLERUD.ground, H = (h: number): number => G + h, DEEP = G - 6, FOOT = TOP / SLOPE, half = (y: number): number => (TOP - y) / SLOPE;
  const p = (u: number, y: number, v: number): Point => [u, H(y), v];

  // The two slopes, thick at the edge, with copper along it, and a wall of dark boards set back under them.
  for (const s of [-1, 1]) {
    const e = half(EAVE), a = RIDGE + s * e, v0 = SOUTH - 0.5, v1 = NORTH + 0.5, q = (v: number, y: number, o = 0): Point => [RIDGE + s * (half(y) + o), H(y), v];
    if (s < 0) m.slope(q(v1, EAVE), q(v0, EAVE), p(RIDGE, TOP, v0), p(RIDGE, TOP, v1), SLATE); else m.slope(q(v0, EAVE), q(v1, EAVE), p(RIDGE, TOP, v1), p(RIDGE, TOP, v0), SLATE, 0.96);
    const eave = s < 0 ? face([a, v1], [a, v0]) : face([a, v0], [a, v1]); m.slab('stone', eave, 0, eave.len, H(EAVE - 0.32), H(EAVE), -0.3, 0.12, COPPER);
    const back = ahead(eave, -1.7); m.panel('stone', back, 0.5, eave.len - 0.5, DEEP, H(EAVE + 1.5), 0, DARK); m.bays(back, 1, eave.len - 1, H(1.5), H(3.4), 2.4, PANE.slit, 0.04);
    m.quad('stone', m.at(eave, 0, H(EAVE - 0.3), 0), m.at(eave, eave.len, H(EAVE - 0.3), 0), m.at(back, eave.len, H(EAVE + 1.9), 0), m.at(back, 0, H(EAVE + 1.9), 0), JOINT, [0.3, 0.4, 0.3, 0.4], 0.6);
    // The frames go on to the ground outside the wall, as fins.
    for (let i = 1; i < 6; i++) { const v = SOUTH + (i / 6) * (NORTH - SOUTH); if (s < 0 && v > -3) continue; const u = (y: number, o: number): number => RIDGE + s * (half(y) + o), fin = (d: number): Point[] => [[u(EAVE, -1.9), H(EAVE), v + d], [u(EAVE, 0), H(EAVE), v + d], [u(-1.4, 0), H(-1.4), v + d], [u(-1.4, -1.9), H(-1.4), v + d]]; const [A, B] = [fin(-0.2), fin(0.2)]; m.quad('stone', A[0], A[3], A[2], A[1], FRAME, [0.3, 0.4, 0.3, 0.4]); m.quad('stone', B[1], B[2], B[3], B[0], FRAME, [0.3, 0.4, 0.3, 0.4], 0.95); m.quad('stone', A[1], A[2], B[2], B[1], FRAME, [0.3, 0.4, 0.3, 0.4], 1.03); m.quad('stone', B[0], B[3], A[3], A[0], FRAME, [0.3, 0.4, 0.3, 0.4], 0.8); }
  }
  m.slab('stone', face([RIDGE, SOUTH - 0.5], [RIDGE, NORTH + 0.5]), 0, NORTH - SOUTH + 1, H(TOP - 0.12), H(TOP + 0.12), -0.16, 0.16, COPPER);

  for (const f of [face([RIDGE - FOOT, SOUTH], [RIDGE + FOOT, SOUTH]), face([RIDGE + FOOT, NORTH], [RIDGE - FOOT, NORTH])]) {
    const c = FOOT, front = f.du > 0, wide = 1.25 / Math.sin(Math.atan(SLOPE)); // the frame, across the slope
    m.shape('stone', ahead(f, -0.4), [[0, H(0)], [2 * FOOT, H(0)], [c, H(TOP)]], 0, BOARD); m.panel('stone', ahead(f, -0.4), wide, 2 * FOOT - wide, DEEP, H(0), 0, BOARD, 0.95);
    // The ribs of the boards, course by course, and the joints between the courses.
    for (let i = 0; i < 74; i++) { const x = ((i + 0.5) / 74) * 2 * FOOT, y = (FOOT - Math.abs(x - c)) * SLOPE - 1.8; if (y > 0.4 && Math.abs(x - c) > 1.25) m.slab('stone', ahead(f, -0.4), x - 0.075, x + 0.075, DEEP, H(y), 0, 0.07, BOARD, 0.88 + (i % 3) * 0.06, false); }
    for (const y of [3.6, 7.2, 10.8, 14.4]) m.slab('stone', ahead(f, -0.4), c - half(y), c + half(y), H(y), H(y + 0.09), 0, 0.075, JOINT, 0.8, false);
    for (const s of [-1, 1]) { // the frame, down to its foot in the ground
      const at = (y: number, o: number, d: number): Point => m.at(f, c + s * (half(y) - o), H(y), d), lo = -3; const A = [at(lo, 0, 0.12), at(lo, wide, 0.12), at(TOP - wide * SLOPE, wide, 0.12), at(TOP, 0, 0.12)], B = [at(lo, 0, -0.6), at(lo, wide, -0.6), at(TOP - wide * SLOPE, wide, -0.6), at(TOP, 0, -0.6)], uv = [0.3, 0.4, 0.3, 0.4] as const;
      if (s < 0) { m.quad('stone', A[0], A[1], A[2], A[3], FRAME, uv); m.quad('stone', A[1], B[1], B[2], A[2], FRAME, uv, 0.75); m.quad('stone', B[0], A[0], A[3], B[3], FRAME, uv, 0.95); } else { m.quad('stone', A[1], A[0], A[3], A[2], FRAME, uv); m.quad('stone', B[1], A[1], A[2], B[2], FRAME, uv, 0.75); m.quad('stone', A[0], B[0], B[3], A[3], FRAME, uv, 0.95); }
      m.rake('stone', f, s < 0 ? [c - half(EAVE), H(EAVE)] : [c, H(TOP)], s < 0 ? [c, H(TOP)] : [c + half(EAVE), H(EAVE)], 0.2, -0.2, 0.55, COPPER);
    }
    // Three strips of glass from the canopy to the top, between posts.
    const low = front ? 5.7 : 0.6; for (const d of [-0.75, 0, 0.75]) { const n = 5, hi = TOP - 2.6 - Math.abs(d) * SLOPE; for (let i = 0; i < n; i++) m.panel('glass', f, c + d - 0.24, c + d + 0.24, H(low + ((hi - low) * i) / n), H(low + ((hi - low) * (i + 1)) / n), -0.3, '#ffffff', 0.85, PANE.one); }
    for (const d of [-1.13, -0.375, 0.375, 1.13]) m.slab('stone', f, c + d - 0.13, c + d + 0.13, H(low), H(TOP - 2.2 - Math.abs(d) * SLOPE), -0.4, 0.02, FRAME, 1, false);
    if (!front) continue;
    m.slab('stone', f, c - 3.1, c + 3.1, H(5.05), H(5.7), -0.4, 3.2, FRAME); for (const s of [-1, 1]) m.slab('stone', f, c + s * 2.2 - 0.06, c + s * 2.2 + 0.06, H(1.9), H(5.05), 2.6, 2.72, DARK); m.panel('stone', f, c - 1.6, c + 1.6, H(1.9), H(4.8), -0.25, DARK); m.panel('glass', f, c - 1.3, c + 1.3, H(1.95), H(4.5), -0.22, '#ffffff', 0.9, PANE.front);
    for (let k = 0; k < 3; k++) m.bar(f, c - 5 - k * 0.3, c + 5 + k * 0.3, DEEP, H(1.92 - k * 0.15), 0.1, 3.6 + k * 0.36, '#a9a297');
  }

  // The bell tower: two slabs with a slit between them that is barred with beams, and a small cross cut out at the top of each side.
  const T: Plan = [[-14.9, -20.9], [-12, -20.9], [-12, -18], [-14.9, -18]], HIGH = 27;
  for (const [i, f] of walls(T).entries()) {
    const slit = i === 1 || i === 3, L = f.len; if (!slit) m.panel('stone', f, 0, L, DEEP, H(HIGH), 0, BOARD); else { m.panel('stone', f, 0, L / 2 - 0.4, DEEP, H(HIGH), 0, BOARD); m.panel('stone', f, L / 2 + 0.4, L, DEEP, H(HIGH), 0, BOARD); m.panel('stone', f, L / 2 - 0.4, L / 2 + 0.4, DEEP, H(HIGH - 0.8), -0.5, DARK); for (let y = -1; y < HIGH - 1; y += 2) m.slab('stone', f, L / 2 - 0.4, L / 2 + 0.4, H(y), H(y + 0.25), -0.5, -0.08, BOARD); }
    for (let k = 0; k < 9; k++) { const x = 0.18 + k * 0.32; if (!slit || Math.abs(x - L / 2) > 0.45) m.slab('stone', f, x - 0.05, x + 0.05, DEEP, H(HIGH), 0, 0.05, BOARD, 0.88, false); } for (const y of [2, 7, 12, 17, 22]) m.slab('stone', f, 0, L, H(y), H(y + 0.08), 0, 0.055, JOINT, 0.8, false);
    if (!slit) { m.panel('stone', f, L / 2 - 0.12, L / 2 + 0.12, H(24.4), H(25.9), 0.07, DARK); m.panel('stone', f, L / 2 - 0.42, L / 2 + 0.42, H(25.1), H(25.35), 0.07, DARK); }
  }
  m.cap(T, H(HIGH), ROOF);

  // The low wing: two floors with bands of windows under broad edges of concrete, the lower one reaching further out.
  const wing = (P: Plan, y0: number, y1: number): void => { for (const f of walls(P)) { m.panel('stone', f, 0, f.len, DEEP, H(y0 + 0.8), 0, BOARD, 0.92); m.panel('stone', f, 0, f.len, H(y0 + 0.8), H(y1 - 0.8), -0.12, DARK); if (f.len > 2) m.bays(f, 0.3, f.len - 0.3, H(y0 + 0.85), H(y1 - 0.8), 1.5, PANE.room, -0.08); m.slab('stone', f, -0.25, f.len + 0.25, H(y1 - 0.8), H(y1), -0.3, 0.3, FRAME); for (let i = 0; i <= Math.floor(f.len / 3); i++) { const x = Math.min(f.len - 0.12, 0.12 + i * 3); m.slab('stone', f, x - 0.12, x + 0.12, H(y0 + 0.8), H(y1 - 0.8), -0.12, 0.04, FRAME, 1, false); } } m.cap(P, H(y1), ROOF); };
  wing([[-20.3, -2], [4.7, -2], [4.7, 7.3], [9.1, 7.3], [9.1, 10.9], [-20.3, 10.9]], -0.4, 3); wing([[-12.6, -2], [5.5, -2], [5.5, 6], [-12.6, 6]], 3, 6.2);
  m.prism([[RIDGE - 11, SOUTH], [RIDGE + 11, SOUTH], [RIDGE + 11, NORTH], [RIDGE - 11, NORTH]], DEEP, H(3)); m.prism([[RIDGE - 7, SOUTH], [RIDGE + 7, SOUTH], [RIDGE + 7, NORTH], [RIDGE - 7, NORTH]], H(3), H(10)); m.prism([[RIDGE - 3, SOUTH], [RIDGE + 3, SOUTH], [RIDGE + 3, NORTH], [RIDGE - 3, NORTH]], H(10), H(17));
  m.prism(T, DEEP, H(HIGH)); m.block([-20.3, -2, 9.1, 10.9], DEEP, H(3)); m.block([-12.6, -2, 5.5, 6], DEEP, H(6.2));
  return m;
}
