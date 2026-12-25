import { noise } from '../../landmarks/builder';
import { face, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { OKERN } from './plan';
import { MARK, PANE } from './textures';

const BLACK = '#26221f', BAR = '#5d544c', BAND = '#352f2b', ROOF = '#5d6062', PALE = '#dfe1df', STEEL = '#b7bcbd', WHITE = '#ffffff', LIT = '#fff0d0', PLAIN = [0.3, 0.4, 0.3, 0.4] as const;
type F = ReturnType<typeof face>;

/**
 * Økernsenteret (Håkon Mjelva, 1969): a tower of seventeen floors in dark brown metal and glass, with low houses of the same grid round the foot of it and a pale
 * wall with the name at the eastern corner. The signs of the shops are left out, and so is the glass roof beside the tower, which the photographs hardly show.
 */
export function okern(): Church {
  const m = new Church(true), G = OKERN.ground, H = (h: number): number => G + h, DEEP = G - 4.5, LID = G + 1.2;
  /** The grid: glass from floor to floor with a band between, and posts before it. `x0` to `x1` along the wall, floors from `y0` and each `h` high. */
  const grid = (f: F, x0: number, x1: number, y0: number, h: number, floors: number, bay: number, post = 0.1): void => {
    const n = Math.max(1, Math.round((x1 - x0) / bay)), w = (x1 - x0) / n, top = y0 + h * floors; m.panel('stone', f, x0, x1, H(y0), H(top), 0, BLACK, 1, PLAIN);
    for (let j = 0; j < floors; j++) { const y = y0 + j * h; m.panel('stone', f, x0, x1, H(y), H(y + h * 0.3), 0.03, BAND, 1, PLAIN); for (let i = 0; i < n; i += 4) { const e = Math.min(n, i + 4), k = noise(i * 1.7 + j * 5.3 + f.len); m.panel('glass', f, x0 + i * w, x0 + e * w, H(y + h * 0.36), H(y + h * 0.95), 0.03, k > 0.93 ? LIT : WHITE, 0.7 + k * 0.3, PANE.sky); } }
    for (let i = 0; i <= n; i++) { const x = x0 + i * w; m.panel('stone', f, Math.max(x0, x - post / 2), Math.min(x1, x + post / 2), H(y0), H(top), 0.12, BAR, 1, PLAIN); }
    m.slab('stone', f, x0, x1, H(top - 0.1), H(top + 0.25), -0.2, 0.16, BAR);
  };
  /**
   * A low house: on the sides that show, a dark foot and one or two floors of the grid. The metro runs under the southern part, and there the walls end on the
   * lid of its tunnel (`foot`), where metro/lids.ts has the same outline two metres high; so the walls here stand a little outside that.
   */
  const low = (p: Plan, y: number, show: readonly number[], floors: number, foot: (i: number) => number = () => DEEP): void => { walls(p).forEach((f, i) => { m.panel('stone', f, 0, f.len, foot(i), H(y - 0.2), 0, BLACK, 1, PLAIN); if (show.includes(i)) grid(f, 0, f.len, 0.3, (y - 0.5) / floors, floors, 1.55); }); m.cap(p, H(y), ROOF); };

  low([[-92.25, -36.75], [-61.05, -36.75], [-61.05, -5.1], [-92.25, -5.1]], 7.3, [0, 1, 2, 3], 2); low([[-61.3, -30.35], [-50.3, -30.35], [-50.3, -5.1], [-61.3, -5.1]], 7.35, [0, 2], 2);
  low([[-50.55, -48.55], [22.95, -48.55], [22.95, -22.4], [-50.55, -22.4]], 7.5, [0, 1, 3], 2, (i) => (i === 2 ? LID : DEEP)); low([[-50.4, -22.5], [22.6, -22.5], [22.6, -9.5], [-50.4, -9.5]], 7.5, [1], 2, () => LID); low([[-50.35, -9.6], [-25.4, -9.6], [-25.4, -5.1], [-50.35, -5.1]], 7.45, [1, 2], 2);
  low([[-25.7, -9.6], [4.8, -9.6], [4.8, -5.4], [-25.7, -5.4]], 4.4, [], 1); low([[4.7, -9.6], [22.6, -9.6], [22.6, -1], [4.7, -1]], 7.9, [1], 2, () => LID); low([[4.7, -1.1], [22.6, -1.1], [22.6, 36.2], [4.7, 36.2]], 7.9, [1, 2], 2);
  low([[21.4, 11.4], [41.1, 11.4], [41.1, 61.1], [21.4, 61.1]], 7, [0, 1, 2, 3], 2); low([[5.4, 36.1], [22.3, 36.1], [22.3, 55.2], [16.1, 55.2], [16.1, 45.3]], 4.2, [2, 3, 4], 1);
  // The way in from the square, with a flat roof on posts.
  const P: Plan = [[-26.3, -5.4], [-14.2, -5.4], [-14.2, 6.7], [-26.3, 6.7]]; m.cap(P, H(3.4), ROOF); m.cap([...P].reverse(), H(3), BAND); for (const f of walls(P).slice(2)) { m.slab('stone', f, 0, f.len, H(3), H(3.5), -0.2, 0.06, STEEL); for (let k = 0; k < 7; k++) m.panel('glass', f, 0.2 + k * 1.6, 1.7 + k * 1.6, DEEP, H(2.95), -0.4, WHITE, 0.9, PANE.front); }
  { const f = face([-14.3, 36.6], [-14.3, 6]); m.slab('stone', f, 0, f.len, H(3.1), H(3.4), 0, 2.4, STEEL); for (let k = 0; k <= 7; k++) m.post(-16.5, 6.3 + k * 4.2, DEEP, H(3.1), 0.08, BAR, 8); }

  // The pale corner towards the station: a wall that swells a little, with the name of the place.
  const Q: Plan = [[22.4, -22.5], [42.85, -20.9], [40.35, -9], [36.9, 5.1], [26.8, 2.7], [26.8, 7.7], [22.4, 7.7]]; for (const [i, f] of walls(Q).entries()) { if (i === 6) continue; m.panel('stone', f, 0, f.len, LID, H(3.6), 0, PALE, 1, PLAIN); if (i < 6) { m.slab('stone', f, 0, f.len, H(3.4), H(3.8), -0.2, 0.08, STEEL); for (let x = 1.5; x < f.len; x += 1.5) m.panel('stone', f, x, x + 0.04, LID, H(3.4), 0.02, STEEL, 1, PLAIN); } } m.cap(Q, H(3.6), ROOF);
  m.panel('decal', walls(Q)[2], 7.2, 14.2, H(2.15), H(3.3), 0.04, WHITE, 1, MARK.okern);

  // The tower, its posts closer than below, and a house for the lifts with the same grid on the roof.
  const T: Plan = [[-14.3, -5.6], [4.7, -5.6], [4.7, 36.7], [-14.3, 36.7]], N = 16, FLOOR = 3.18, Y0 = 4.3, TOP = Y0 + N * FLOOR; for (const f of walls(T)) { m.panel('stone', f, 0, f.len, DEEP, H(Y0), 0, BLACK, 1, PLAIN); for (let k = 0; k < Math.floor(f.len / 3); k++) m.panel('glass', f, 0.3 + k * 3, 2.9 + k * 3, H(0.1), H(3.4), 0.04, WHITE, 0.85, PANE.front); grid(f, 0, f.len, Y0, FLOOR, N, 1.32, 0.13); }
  m.cap(T, H(TOP), ROOF); const L: Plan = [[-9, 6], [3, 6], [3, 26], [-9, 26]]; for (const f of walls(L)) grid(f, 0, f.len, TOP, 2.2, 2, 1.3, 0.1); m.cap(L, H(TOP + 4.4), ROOF);
  // A stair of steel up the southern end, masts, and fans on the low roofs.
  { const f = walls(T)[0]; for (const x of [14.6, 16.2]) m.slab('stone', f, x, x + 0.08, H(4), H(TOP + 1), 0.25, 0.9, BAR); for (let k = 0; k < N; k++) m.slab('stone', f, 14.6, 16.28, H(Y0 + k * FLOOR), H(Y0 + 0.08 + k * FLOOR), 0.2, 0.95, BAR, 1); }
  for (const [u, v, h] of [[-7, 8, 6], [1.5, 24, 5], [-6, 20, 4]] as const) m.post(u, v, H(TOP + 4), H(TOP + 4.4 + h), 0.05, STEEL, 5);
  for (const [u, v, y] of [[-86, -28, 7.3], [-40, -34, 7.5], [-22, -26, 7.5], [2, -34, 7.5], [14, 6, 7.9], [12, 26, 7.9], [31, 30, 7], [30, 48, 7]] as const) m.crate('stone', face([u, v], [u + 3.4, v]), 0, 3.4, H(y), H(y + 1.5), -2.2, 0, STEEL, 1);

  for (const [u0, v0, u1, v1, y] of [[-92.25, -36.75, -61.05, -5.1, 7.3], [-61.3, -30.35, -50.3, -5.1, 7.35], [-50.55, -48.55, 22.95, -9.5, 7.5], [-50.35, -9.6, 4.8, -5.1, 4.4], [4.7, -9.6, 22.6, -1.1, 7.9], [4.7, -1.1, 22.6, 36.2, 7.9], [21.4, 11.4, 41.1, 61.1, 7], [16.1, 36.1, 22.3, 55.2, 4.2], [-26.3, -5.4, -14.2, 6.7, 3.4], [22.4, -20.9, 37, 2.7, 3.6], [-14.3, -5.6, 4.7, 36.7, TOP]] as const) m.block([u0, v0, u1, v1], v0 < -6 && u1 > -50 ? LID : DEEP, H(y));
  return m;
}
