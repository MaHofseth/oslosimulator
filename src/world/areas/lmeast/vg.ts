import type { Point } from '../../landmarks/builder';
import { noise } from '../../landmarks/builder';
import { face, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { VG } from './plan';
import { PANE } from './textures';

const FRAME = '#a79d92', POST = '#9a9087', CLAD = '#7d7a7c', LINE = '#646164', PINK = '#a58478', DARK = '#26292b', ROOF = '#74777a', STEEL = '#c3c8ca', WHITE = '#ffffff', LIT = '#ffeccb', PLAIN = [0.3, 0.4, 0.3, 0.4] as const;
type F = ReturnType<typeof face>;

/**
 * VG-huset in Akersgata (Lund og Slaatto, 1994), built for the newspaper: boxes of glass in frames of pale metal along the side street, over posts, and at the corner
 * a tall case of glass on slender columns above the way in. It has no name on it, and the sides towards the neighbours and to the west are guesses.
 */
export function vg(): Church {
  const m = new Church(true), G = VG.ground, H = (h: number): number => G + h, DEEP = G - 5, S = 2.2, BASE = 9.5, FLOOR = 3.58, EAVE = BASE + 5 * FLOOR;
  const plain = (p: Plan, y0: number, y1: number, css: string): void => { for (const f of walls(p)) { m.panel('stone', f, 0, f.len, H(y0), H(y1), 0, css, 1, PLAIN); m.slab('stone', f, 0, f.len, H(y1 - 0.3), H(y1 + 0.15), -0.2, 0.08, FRAME); } m.cap(p, H(y1), ROOF); };
  /** Glass in a grid of metal, `n` bays of `k` panes, floors from `y0`. */
  const glass = (f: F, x0: number, x1: number, y0: number, floors: number, n: number, k: number, out: number): void => {
    const w = (x1 - x0) / n; for (let j = 0; j < floors; j++) for (let i = 0; i < n; i++) for (let q = 0; q < k; q++) m.panel('glass', f, x0 + (i + q / k) * w + 0.06, x0 + (i + (q + 1) / k) * w - 0.06, H(y0 + j * FLOOR + 0.12), H(y0 + (j + 1) * FLOOR - 0.12), out, noise(i * 3.7 + j * 9.1 + q) > 0.93 ? LIT : WHITE, 1, PANE.sky);
    for (let j = 0; j <= floors; j++) m.slab('stone', f, x0, x1, H(y0 + j * FLOOR - 0.13), H(y0 + j * FLOOR + 0.13), out - 0.05, out + 0.1, FRAME); for (let i = 0; i <= n; i++) m.slab('stone', f, x0 + i * w - 0.12, x0 + i * w + 0.12, H(y0), H(y0 + floors * FLOOR), out - 0.05, out + 0.18, FRAME);
  };

  // The higher parts behind, which step up from the side street.
  plain([[-19.6, -26.8], [-11.5, -26.8], [-11.5, 46], [-19.6, 46]], 20, 34.4, CLAD); plain([[-11.6, -22], [1, -22], [1, 40], [-11.6, 40]], 20, 37.6, CLAD); plain([[0.9, -22], [10.7, -22], [10.7, 36], [0.9, 36]], 20, 40.8, CLAD); plain([[10.6, -25.8], [16.6, -25.8], [15.2, 4.6], [10.6, 4.6]], -5, 34.4, CLAD);
  for (const [f, y] of [[face([-19.6, 46], [-19.6, -26.8]), 34.4], [face([-11.6, 40], [-11.6, -22]), 37.6]] as const) { const n = Math.round(f.len / 3.7); for (let i = 0; i < n; i++) m.panel('glass', f, ((i + 0.1) / n) * f.len, ((i + 0.9) / n) * f.len, H(y - 2.7), H(y - 0.6), 0.04, WHITE, 0.9, PANE.sky); }

  // The side street: a wall set back behind posts, and five floors of glass boxes that stand out over them.
  const W: Plan = [[-28.5, -26.9], [-19.5, -26.9], [-19.5, 48.2], [-28.5, 48.2]], side = face([-28.5, 48.2], [-28.5, -26.9]), back = face([-26.3, 48.2], [-26.3, -26.9]);
  m.panel('stone', side, 0, side.len, H(BASE), H(EAVE + 0.2), 0, DARK, 1, PLAIN); m.panel('stone', back, 0, back.len, DEEP, H(BASE), 0, DARK, 1, PLAIN); m.cap([[-28.5, 48.2], [-26.3, 48.2], [-26.3, -26.9], [-28.5, -26.9]].reverse() as Plan, H(BASE), LINE, 0.8, 'stone');
  for (let i = 0; i < 20; i++) { const x = i * 3.755; m.slab('stone', side, x - 0.02, x + 0.55, DEEP, H(BASE), -0.6, 0.02, POST); m.panel('glass', back, x + 0.3, x + 3.6, H(S - 2.6), H(S + 2.6), 0.05, i % 3 ? WHITE : LIT, 0.95, PANE.front); m.panel('glass', back, x + 0.3, x + 3.6, H(S + 3.4), H(BASE - 0.5), 0.05, LIT, 0.8, PANE.front); }
  for (const [a, b] of [[0, 5], [5.4, 12.4], [12.8, 19.6]] as const) glass(side, a * 3.755 + 0.3, b * 3.755 + 0.3, BASE, 5, Math.round(b - a), 2, 0.55); m.slab('stone', side, 0, side.len, H(EAVE), H(EAVE + 0.35), -0.4, 0.6, FRAME);
  for (let i = 1; i < 19; i++) { const x = i * 3.755 + 0.3; m.slab('stone', side, x - 0.07, x + 0.07, H(EAVE + 0.3), H(EAVE + 1.7), 0.35, 0.5, STEEL); m.slab('stone', side, x - 0.07, x + 0.07, H(EAVE + 1.55), H(EAVE + 1.7), -1.1, 0.5, STEEL); }
  m.cap(W, H(EAVE + 0.2), ROOF); { const f = face([-19.5, 48.2], [-28.5, 48.2]); m.panel('stone', f, 0, f.len, DEEP, H(EAVE + 0.2), 0, CLAD, 1, PLAIN); }
  { const p: Plan = [[-27, -14], [-19.5, -14], [-19.5, 30], [-27, 30]]; plain(p, EAVE, 30.2, CLAD); }

  // The western end, stepped, of slabs with bands of windows.
  const Z: Plan = [[-19.6, 45.9], [10.7, 45.9], [10.7, 48.2], [-19.6, 48.2]]; plain(Z, -5, 26.4, CLAD); plain([[0.9, 35.9], [10.7, 35.9], [10.7, 46], [0.9, 46]], -5, 32, CLAD); plain([[-11.6, 39.9], [1, 39.9], [1, 46], [-11.6, 46]], -5, 31, CLAD); plain([[10.4, 4.5], [10.72, 4.5], [10.72, 46], [10.4, 46]], -5, 32, CLAD);
  { const f = walls(Z)[2]; for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) { m.panel('stone', f, 0.6 + i * 3.7, 3.7 + i * 3.7, H(2.6 + j * 3.9), H(5 + j * 3.9), 0.03, FRAME, 1, PLAIN); m.panel('glass', f, 0.75 + i * 3.7, 3.55 + i * 3.7, H(2.75 + j * 3.9), H(4.85 + j * 3.9), 0.05, WHITE, 0.95, PANE.ribbon); } }

  // The corner: a wall of grey slabs, and beside it the case of glass, two floors higher up than the way in.
  const slabs = face([-28.5, -26.9], [-23.9, -26.9]); m.panel('stone', slabs, 0, 4.6, H(BASE), H(EAVE + 0.6), 0, CLAD, 1, PLAIN); for (let y = BASE; y < EAVE; y += 0.6) m.panel('stone', slabs, 0.5, 4.6, H(y), H(y + 0.04), 0.01, LINE, 1, PLAIN); for (let j = 0; j <= 5; j++) m.slab('stone', slabs, 0, 4.6, H(BASE + j * FLOOR - 0.2), H(BASE + j * FLOOR + 0.2), 0, 0.08, FRAME); m.slab('stone', slabs, 0, 0.55, DEEP, H(EAVE + 0.7), -0.5, 0.1, POST);
  const long = face([-23.9, -31.8], [-1.9, -31.8]), short = face([-23.9, -26.9], [-23.9, -31.8]), up = BASE + FLOOR, IN = 14.6;
  for (const [f, a, b, n] of [[long, 0, IN, 2], [short, 0, short.len, 1]] as const) { m.panel('stone', f, a, b, H(up), H(EAVE), 0, DARK, 1, PLAIN); glass(f, a, b, up, 4, n, n === 1 ? 2 : 4, 0.04); }
  m.panel('stone', long, IN, 22, DEEP, H(EAVE), 0, DARK, 1, PLAIN); glass(long, IN, 22, BASE, 5, 1, 4, 0.04); glass(long, IN, 22, BASE - 2 * FLOOR, 2, 1, 4, 0.04);
  { // Under the case: a balcony, the ceiling, and the way in behind it.
    const p: Plan = [[-23.9, -31.8], [-9.3, -31.8], [-9.3, -26.9], [-23.9, -26.9]]; m.cap([...p].reverse(), H(up - 0.15), LINE, 0.8, 'stone'); m.cap([...p].reverse(), H(BASE - 0.45), LINE, 0.8, 'stone'); m.cap(p, H(BASE), ROOF);
    const inner = face([-28.5, -26.9], [-9.3, -26.9]); m.panel('stone', inner, 4.6, inner.len, DEEP, H(up), 0, DARK, 1, PLAIN); m.panel('stone', inner, 2.2, 4.6, DEEP, H(BASE), 0, DARK, 1, PLAIN); for (let i = 0; i < 4; i++) for (const [a, b] of [[S - 0.2, S + 3], [S + 3.6, BASE - 0.7], [BASE + 0.2, up - 0.4]]) m.panel('glass', inner, 4.8 + i * 3.6, 8.2 + i * 3.6, H(a), H(b), 0.05, LIT, 0.95, PANE.front); m.panel('stone', face([-9.3, -26.9], [-9.3, -31.8]), 0, 4.9, DEEP, H(up), 0, DARK, 1, PLAIN);
    for (const f of [face([-23.9, -31.8], [-9.3, -31.8]), short]) { m.slab('stone', f, 0, f.len, H(BASE - 0.45), H(BASE), -0.2, 0.05, FRAME); for (const y of [0.4, 0.75, 1.1]) m.slab('stone', f, 0, f.len, H(BASE + y), H(BASE + y + 0.04), -0.05, 0, STEEL, 1, false); } }
  for (const u of [-23.9, -16.6, -9.3, -1.9]) for (const o of [-0.22, 0.22]) m.slab('stone', face([u - 0.5, -31.8], [u + 0.5, -31.8]), 0.4 + o, 0.6 + o, DEEP, H(EAVE + 0.6), -0.1, 0.4, STEEL);
  // The slope of glass on top of it, and slabs of reddish stone and a strip of windows beyond.
  { const y0 = H(EAVE), y1 = H(EAVE + 2.1), v0 = -31.8, v1 = -28.6, q = (u: number, y: number, v: number): Point => [u, y, v]; for (let i = 0; i < 6; i++) { const a = -23.9 + (i * 22) / 6, b = a + 22 / 6; m.quad('glass', q(a, y0, v0), q(b, y0, v0), q(b, y1, v1), q(a, y1, v1), WHITE, PANE.sky); } for (let i = 0; i <= 6; i++) { const a = -23.9 + (i * 22) / 6; m.quad('stone', q(a - 0.07, y0 + 0.06, v0), q(a + 0.07, y0 + 0.06, v0), q(a + 0.07, y1 + 0.06, v1), q(a - 0.07, y1 + 0.06, v1), STEEL, PLAIN); }
    m.quad('glass', q(-23.9, y0, v1), q(-23.9, y0, v0), q(-23.9, y1, v1), q(-23.9, y1, v1), WHITE, PANE.sky); m.cap([[-23.9, v1], [-1.9, v1], [-1.9, -26.8], [-23.9, -26.8]], y1, ROOF); m.panel('stone', short, 0, short.len - 3.2, y0, y1, 0, CLAD, 1, PLAIN); m.slab('stone', long, 0, 22, H(EAVE - 0.2), H(EAVE + 0.15), -0.1, 0.25, FRAME); m.panel('stone', face([-1.9, -26.8], [-28.5, -26.8]), 0, 26.6, y0, y1, 0, CLAD, 1, PLAIN); }
  const R: Plan = [[-1.9, -31.8], [17.3, -31.8], [16.6, -25.7], [-1.9, -25.7]], rw = walls(R); for (const f of [rw[0], rw[1], rw[3]]) { m.panel('stone', f, 0, f.len, DEEP, H(EAVE + 0.5), 0, PINK, 1, PLAIN); m.slab('stone', f, 0, f.len, H(EAVE + 0.3), H(EAVE + 0.6), -0.2, 0.08, FRAME); } m.cap(R, H(EAVE + 0.5), ROOF); for (let y = 1; y < EAVE + 1; y += 0.7) m.panel('stone', rw[0], 0, 6.2, H(y), H(y + 0.04), 0.01, '#8c6d63', 1, PLAIN);
  glass(rw[0], 6.4, 8.2, BASE - 2 * FLOOR, 7, 1, 1, 0.03); for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { m.panel('stone', rw[0], 9.3 + i * 2.4, 10.8 + i * 2.4, H(4.2 + j * 4), H(6.6 + j * 4), 0.03, FRAME, 1, PLAIN); m.panel('glass', rw[0], 9.4 + i * 2.4, 10.7 + i * 2.4, H(4.3 + j * 4), H(6.5 + j * 4), 0.05, WHITE, 0.95, PANE.sky); }
  plain([[-19.5, -26.8], [16, -26.8], [16, -21.9], [-19.5, -21.9]], 20, 29.8, CLAD);
  for (const [u, v, y] of [[-6, -12, 37.6], [4, 4, 40.8], [-7, 20, 37.6]] as const) m.crate('stone', face([u, v], [u + 5, v]), 0, 5, H(y), H(y + 1.8), -4, 0, STEEL);

  m.block([-26.3, -26.9, -19.5, 48.2], DEEP, H(BASE)); m.block([-28.9, -26.9, -19.5, 48.2], H(BASE), H(EAVE)); m.block([-19.6, -26.9, 10.7, 48.2], DEEP, H(32)); m.block([-23.9, -31.8, -9.3, -26.9], H(BASE - 0.4), H(EAVE + 1)); m.block([-9.3, -31.8, 16.6, -25.7], DEEP, H(EAVE + 1)); m.block([10.6, -25.8, 15.4, 4.6], DEEP, H(34)); m.block([-19.6, -22, 10.7, 36], H(32), H(37));
  return m;
}
