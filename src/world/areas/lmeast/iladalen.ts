import type { Point } from '../../landmarks/builder';
import { face, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ILADALEN } from './plan';
import { hip } from './roof';
import { PANE } from './textures';

const OCHRE = '#ec9d45', TILE = '#8a6a5e', EDGE = '#453733', FOOT = '#bdbab2', STONE = '#d3d0c6', DARK = '#26282b', COPPER = '#8fb3a5', FRAME = '#e8e6df', WOOD = '#7a4a34', WHITE = '#ffffff', PLAIN = [0.3, 0.4, 0.3, 0.4] as const;
type F = ReturnType<typeof face>;

/**
 * Iladalen kirke (Ragnar Nilsen, 1941): ochre plaster under low hipped roofs, a slim tower with a ball and a cross at the south-western corner, an arch of
 * granite round the doors, and two wings of two floors to the north with a low house between them. That one, and the northern ends, are guesses.
 */
export function iladalen(): Church {
  const m = new Church(true), G = ILADALEN.ground, H = (h: number): number => G + h, DEEP = G - 6;
  const wall = (f: F, y: number, foot = -0.7): void => { m.panel('stone', f, 0, f.len, H(foot), H(y), 0, OCHRE, 1, PLAIN); m.panel('stone', f, 0, f.len, DEEP, H(foot), 0.05, FOOT, 1, PLAIN); };
  /** A window in a white frame, `n` lights wide and `rows` high. */
  const window = (f: F, x: number, w: number, y0: number, h: number, n = 2, rows = 1): void => { m.panel('stone', f, x - w / 2 - 0.08, x + w / 2 + 0.08, H(y0 - 0.08), H(y0 + h + 0.08), 0.02, FRAME, 1, PLAIN); for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) m.panel('glass', f, x - w / 2 + (i * w) / n + 0.03, x - w / 2 + ((i + 1) * w) / n - 0.03, H(y0 + (j * h) / rows + 0.03), H(y0 + ((j + 1) * h) / rows - 0.03), 0.05, WHITE, 0.9, PANE.sky); };

  // The church, and the choir a little lower and narrower at the east end.
  const N: Plan = [[-16.2, -11.7], [8.2, -11.7], [8.2, 2.5], [-16.2, 2.5]], C: Plan = [[8, -10.1], [15.4, -10.1], [15.4, 0.8], [8, 0.8]], [south, , , west] = walls(N);
  for (const f of walls(N)) wall(f, 9.1); for (const f of walls(C)) wall(f, 9.1); hip(m, { box: [-16.2, -11.7, 8.2, 2.5], along: 'u', ridge: [-10.2, 3], y0: H(9.1), y1: H(12.2), css: TILE, edge: EDGE, out: 0.6 }); hip(m, { box: [2, -10.1, 15.4, 0.8], along: 'u', ridge: [3, 10.6], y0: H(9.1), y1: H(11.35), css: TILE, edge: EDGE, out: 0.6 });
  for (let k = 0; k < 5; k++) window(south, 7.2 + k * 3.7, 0.95, 2.8, 4, 3, 8); window(walls(C)[0], 4.4, 0.95, 2.8, 4, 3, 8);
  // A small porch in the corner by the choir, and a cross in a ring on the choir's own wall.
  { const p: Plan = [[8.2, -11.7], [10, -11.7], [10, -10.1], [8.2, -10.1]], f = walls(p); for (const q of f) wall(q, 2.6); m.slope([8.1, H(2.5), -12], [10.3, H(2.5), -12], [10.3, H(3.8), -10.1], [8.1, H(3.8), -10.1], TILE); window(f[0], 0.9, 0.5, 0.8, 0.9, 1); }
  { const f = walls(C)[1], x = f.len / 2 + 0.6, y = 5.6, n = 20, css = '#c67f33'; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, q = (t: number, r: number): Point => m.at(f, x + Math.cos(t) * r, H(y) + Math.sin(t) * r, 0.03); m.quad('stone', q(a, 0.8), q(a, 0.92), q(b, 0.92), q(b, 0.8), css, PLAIN); } m.slab('stone', f, x - 0.06, x + 0.06, H(y - 1.35), H(y + 1.35), 0, 0.03, css); m.slab('stone', f, x - 1.35, x + 1.35, H(y - 0.06), H(y + 0.06), 0, 0.03, css); }

  // The front: a deep arch of granite with a door of glass and iron, steps, and two small windows.
  const X = 9.2, R = 1.62, r = 1.02, Y = 2.35, FLOOR = 0.75, arc = (q: number, foot: number): [number, number][] => [[X - q, H(foot)], [X + q, H(foot)], ...Array.from({ length: 13 }, (_, i): [number, number] => [X + Math.cos((i / 12) * Math.PI) * q, H(Y) + Math.sin((i / 12) * Math.PI) * q])];
  m.shape('stone', west, arc(R + 0.22, FLOOR), 0.07, STONE); m.shape('stone', west, arc(R, FLOOR), 0.09, '#b7b4aa'); m.shape('stone', west, arc(r, FLOOR), 0.11, DARK); m.panel('glass', west, X - r + 0.06, X + r - 0.06, H(FLOOR + 0.35), H(Y + 0.1), 0.13, WHITE, 0.75, PANE.front);
  for (let i = 0; i < 5; i++) m.slab('stone', west, X - r + 0.1 + i * 0.46, X - r + 0.13 + i * 0.46, H(FLOOR), H(Y + 0.35), 0.12, 0.17, DARK, 1, false); for (const y of [1.5, 2, 2.4]) m.slab('stone', west, X - r, X + r, H(y), H(y + 0.04), 0.12, 0.17, DARK, 1, false); for (const x of [-0.7, -0.24, 0.24, 0.7]) for (const y of [1.25, 1.75, 2.2]) { m.slab('stone', west, X + x - 0.13, X + x + 0.13, H(y - 0.02), H(y + 0.02), 0.13, 0.18, '#a7aca9', 1, false); m.slab('stone', west, X + x - 0.02, X + x + 0.02, H(y - 0.13), H(y + 0.13), 0.13, 0.18, '#a7aca9', 1, false); }
  for (let k = 0; k < 5; k++) m.bar(west, X - 2.3 - k * 0.12, X + 2.3 + k * 0.12, DEEP, H(FLOOR - k * 0.15), 0, 1.4 + k * 0.34, '#b9b7ae', 1); for (const s of [-1, 1]) m.bar(west, X + s * 3 - 0.35, X + s * 3 + 0.35, DEEP, H(FLOOR + 0.25), 0, 1.6, FOOT);
  window(west, X, 1.15, 5.9, 1.2, 1); window(west, 3.2, 0.55, 4.6, 0.6, 2, 2);

  // The tower: openings with louvres at the top, a flat hat of copper, a ball, and a cross in a ring.
  const T: Plan = [[-16.25, -13.3], [-11.7, -13.3], [-11.7, -8.75], [-16.25, -8.75]], TOP = 21.7, tu = -13.98, tv = -11.02;
  for (const f of walls(T)) { wall(f, TOP); const c = f.len / 2; m.panel('stone', f, c - 0.75, c + 0.75, H(17.2), H(20.6), 0.02, DARK, 1, PLAIN); for (let y = 17.35; y < 20.5; y += 0.42) m.slab('stone', f, c - 0.75, c + 0.75, H(y), H(y + 0.07), 0, 0.14, '#6d5a4a', 1, false); m.slab('stone', f, c - 0.9, c + 0.9, H(17.05), H(17.2), 0, 0.12, WOOD); }
  window(walls(T)[0], 1.2, 0.5, 4.2, 0.55, 2, 2); const e = 0.65, y = H(TOP), P: Point[] = [[-16.25 - e, y, -13.3 - e], [-11.7 + e, y, -13.3 - e], [-11.7 + e, y, -8.75 + e], [-16.25 - e, y, -8.75 + e]], tip: Point = [tu, H(22.9), tv];
  P.forEach((a, i) => m.quad('stone', a, P[(i + 1) % 4], tip, tip, COPPER, PLAIN, 0.95 + (i % 2) * 0.05)); for (const f of walls(P.map((a): [number, number] => [a[0], a[2]]))) m.slab('stone', f, 0, f.len, y - 0.2, y + 0.04, -e, 0.05, COPPER, 0.85);
  m.lathe('stone', [tu, tv], [[0.12, H(22.7)], [0.1, H(23.1)], [0.32, H(23.3)], [0.42, H(23.6)], [0.32, H(23.9)], [0.06, H(24.05)], [0.05, H(27.2)]], COPPER, 10, undefined, undefined, true);
  { const f = face([tu, tv + 1.1], [tu, tv - 1.1]), q = 1.1, z = 25.95, n = 16; m.slab('stone', f, 0, 2.2, H(z - 0.05), H(z + 0.05), -0.04, 0.04, COPPER); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, p = (t: number, s: number): Point => m.at(f, q + Math.cos(t) * s, H(z) + Math.sin(t) * s, 0); m.quad('stone', p(a, 0.42), p(a, 0.52), p(b, 0.52), p(b, 0.42), COPPER, PLAIN); } }

  // The wings, and the low house between them.
  const A: Plan = [[-14.75, 2.5], [-6.9, 2.5], [-6.9, 12.8], [-14.75, 12.8]], B: Plan = [[7, 0.8], [14.9, 0.8], [14.9, 12.7], [7, 12.7]], L: Plan = [[-6.9, 2.5], [7, 2.5], [7, 12.05], [-6.9, 12.05]];
  for (const p of [A, B]) for (const f of walls(p)) wall(f, 7, -0.2); wall(walls(L)[2], 5.2, -0.2); m.slope([7, H(5.1), 12.4], [-6.9, H(5.1), 12.4], [-6.9, H(6.5), 2.5], [7, H(6.5), 2.5], TILE);
  hip(m, { box: [-14.75, 0, -6.9, 12.8], along: 'v', ridge: [-1, 9], y0: H(7), y1: H(9.4), css: TILE, edge: EDGE }); hip(m, { box: [7, -1, 14.9, 12.7], along: 'v', ridge: [-2, 8.8], y0: H(7), y1: H(9.4), css: TILE, edge: EDGE });
  const aw = walls(A)[3], be = walls(B)[1]; for (const x of [1.9, 5.1, 8.3]) for (const y of [0.9, 4.3]) window(aw, x, 1.35, y, 1.45);
  for (const [x, w] of [[2.2, 1.6], [5.9, 1.5], [9.6, 1.2]] as const) window(be, x, w, 4.4, 1.35); window(be, 2.6, 2.4, 0.9, 1.5, 3); window(be, 7.8, 0.8, 1.1, 0.9, 1); window(be, 10, 1.1, 0.9, 1.35);
  { const x = 5.9, w = 0.6; m.shape('stone', be, [[x - w, H(-0.1)], [x + w, H(-0.1)], ...Array.from({ length: 9 }, (_, i): [number, number] => [x + Math.cos((i / 8) * Math.PI) * w, H(1.7) + Math.sin((i / 8) * Math.PI) * w])], 0.04, WOOD); for (let k = 0; k < 4; k++) m.bar(be, x - 1 - k * 0.1, x + 1 + k * 0.1, DEEP, H(-0.1 - k * 0.16), 0, 1 + k * 0.32, FOOT); }
  for (const p of [A, B]) { const f = walls(p)[2]; for (const x of [2, 5.8]) for (const y of [0.9, 4.3]) window(f, x, 1.35, y, 1.45); } for (let k = 0; k < 5; k++) window(walls(L)[2], 1.8 + k * 2.6, 1.5, 1.6, 1.7);
  m.crate('stone', face([9.2, 6.2], [10.2, 6.2]), 0, 1, H(8.4), H(10.4), -0.8, 0, '#c9b9a4');
  m.block([-16.2, -11.7, 8.2, 2.5], DEEP, H(10)); m.block([8, -10.1, 15.4, 0.8], DEEP, H(10)); m.block([-16.25, -13.3, -11.7, -8.75], DEEP, H(TOP)); m.block([-14.75, 2.5, -6.9, 12.8], DEEP, H(8)); m.block([7, 0.8, 14.9, 12.7], DEEP, H(8)); m.block([-6.9, 2.5, 7, 12.05], DEEP, H(5.6));
  return m;
}
