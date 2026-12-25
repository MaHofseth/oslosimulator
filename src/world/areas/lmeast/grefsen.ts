import type { Point } from '../../landmarks/builder';
import { face, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { GREFSEN } from './plan';
import { hip } from './roof';
import { PANE } from './textures';

const CHALK = '#fbf8f0', SLATE = '#8b8478', EDGE = '#3b342e', FOOT = '#a39a90', DARK = '#2b2d2f', WOOD = '#5d4030', IRON = '#3f4a46', WHITE = '#ffffff', PLAIN = [0.3, 0.4, 0.3, 0.4] as const;
type F = ReturnType<typeof face>;

/**
 * Grefsen kirke (Georg Greve, 1940), white on its hill: a long church under a roof of slate with tall narrow windows, a broad tower at the western end,
 * and a lower house to each side of the choir. The north side is taken to be like the south.
 */
export function grefsen(): Church {
  const m = new Church(true), G = GREFSEN.ground, H = (h: number): number => G + h, DEEP = G - 5;
  const wall = (f: F, y: number): void => { m.panel('stone', f, 0, f.len, H(0.15), H(y), 0, CHALK, 1, PLAIN); m.panel('yellow', f, 0, f.len, DEEP, H(0.15), 0.06, FOOT); };
  /** A dark opening set back in the wall, with a sill. */
  const window = (f: F, x: number, w: number, y0: number, y1: number, cell = PANE.one): void => { m.panel('stone', f, x - w / 2 - 0.07, x + w / 2 + 0.07, H(y0 - 0.07), H(y1 + 0.07), 0.02, DARK); m.panel('glass', f, x - w / 2, x + w / 2, H(y0), H(y1), 0.04, WHITE, 0.9, cell); m.slab('stone', f, x - w / 2 - 0.12, x + w / 2 + 0.12, H(y0 - 0.16), H(y0 - 0.06), 0, 0.1, '#d9d5cc'); };
  const round = (f: F, x: number, y: number, r: number): void => { const ring = (q: number): [number, number][] => Array.from({ length: 16 }, (_, i) => [x + Math.cos((i / 16) * Math.PI * 2) * q, H(y) + Math.sin((i / 16) * Math.PI * 2) * q]); m.shape('stone', f, ring(r + 0.16), 0.02, '#dedad1'); m.shape('stone', f, ring(r), 0.04, DARK); m.panel('glass', f, x - r * 0.7, x + r * 0.7, H(y - r * 0.7), H(y + r * 0.7), 0.06, WHITE, 0.8, PANE.rose); };

  // The church: eaves ten metres up, and the choir narrower under the same ridge.
  const N: Plan = [[-21.8, -8.6], [10.3, -8.6], [10.3, 9.3], [-21.8, 9.3]], C: Plan = [[10, -5.15], [20.9, -5.15], [20.9, 5.5], [10, 5.5]], RIDGE = 15.3, EAVE = 10.35, slope = (RIDGE - EAVE) / 8.95, high = RIDGE - slope * 5.4;
  const [south, step, north, west] = walls(N); for (const f of [south, step, north, west]) wall(f, EAVE);
  for (const [f, x] of [[step, 0], [west, 0]] as const) m.shape('stone', f, [[x, H(EAVE)], [x + f.len, H(EAVE)], [x + f.len / 2, H(RIDGE)]], 0, CHALK);
  hip(m, { box: [-21.8, -8.6, 10.3, 9.3], along: 'u', ridge: [-22, 11], y0: H(EAVE), y1: H(RIDGE), css: SLATE, edge: EDGE });
  const [cs, end, cn] = walls(C); for (const f of [cs, end, cn]) wall(f, high); m.shape('stone', end, [[0, H(high)], [end.len, H(high)], [end.len / 2, H(RIDGE)]], 0, CHALK);
  hip(m, { box: [10.3, -5.05, 20.9, 5.75], along: 'u', ridge: [10, 21], y0: H(high), y1: H(RIDGE), css: SLATE, edge: EDGE, out: 0.35 });
  for (const f of [south, north]) { const x = (u: number): number => (f === south ? u + 21.8 : 10.3 - u); for (let k = 0; k < 5; k++) window(f, x(-12.6 + k * 4.5), 0.85, 3.4, 8.9); round(f, x(-18.4), 6.9, 0.85); m.slab('stone', f, x(9.6) - 0.05, x(9.6) + 0.05, DEEP, H(EAVE - 0.3), 0, 0.12, EDGE, 1, false); }
  // The choir's own end: eight strips of glass between white posts, a round window over them and three square ones below.
  const c = end.len / 2; m.panel('stone', end, c - 2.45, c + 2.45, H(3.3), H(10), 0.02, '#dedad1'); for (let k = 0; k < 7; k++) m.panel('glass', end, c - 2.3 + k * 0.67, c - 1.77 + k * 0.67, H(3.45), H(9.85), 0.05, WHITE, 0.85, PANE.one); round(end, c, 12, 0.8); for (const x of [-3, 0, 3]) window(end, c + x, 1.25, -0.2, 1.7, PANE.nine);

  // The houses beside the choir, each under one slope that leans on it.
  for (const s of [-1, 1]) {
    const v0 = s < 0 ? -5.15 : 5.5, v1 = s < 0 ? -10.6 : 11.2, hi = 7.9, lo = 4.9, p: Plan = s < 0 ? [[10.3, v1], [19.1, v1], [19.1, v0], [10.3, v0]] : [[10.3, v0], [19.1, v0], [19.1, v1], [10.3, v1]], fs = walls(p), side = fs[s < 0 ? 0 : 2], ends = [fs[1], fs[3]], o = 0.45, d = ((hi - lo) / Math.abs(v1 - v0)) * o;
    wall(side, lo); for (const f of ends) { wall(f, lo); const inner = (f === ends[0]) === (s < 0) ? f.len : 0; m.shape('stone', f, inner ? [[0, H(lo)], [f.len, H(lo)], [f.len, H(hi)]] : [[0, H(lo)], [f.len, H(lo)], [0, H(hi)]], 0, CHALK); }
    const a = (u: number, y: number, v: number): Point => [u, H(y), v]; if (s < 0) m.slope(a(9.95, lo - d, v1 - o), a(19.45, lo - d, v1 - o), a(19.45, hi, v0), a(9.95, hi, v0), SLATE); else m.slope(a(19.45, lo - d, v1 + o), a(9.95, lo - d, v1 + o), a(9.95, hi, v0), a(19.45, hi, v0), SLATE, 0.96);
    const eave = s < 0 ? face([9.95, v1 - o], [19.45, v1 - o]) : face([19.45, v1 + o], [9.95, v1 + o]); m.slab('stone', eave, 0, eave.len, H(lo - d - 0.2), H(lo - d + 0.04), -o, 0.05, EDGE);
    for (const u of [19.45, 9.95]) { const f = u > 15 ? face([u, Math.min(v0, v1 + s * o)], [u, Math.max(v0, v1 + s * o)]) : face([u, Math.max(v0, v1 + s * o)], [u, Math.min(v0, v1 + s * o)]), up = (u > 15) === (s < 0); m.rake('stone', f, [0, H(up ? lo - d : hi)], [f.len, H(up ? hi : lo - d)], 0.2, -0.2, 0.04, EDGE); }
    for (const x of [1.8, 4.4, 7]) window(side, x, 1.05, 3, 4.2, PANE.nine); for (const x of [1.7, 7.1]) window(side, x, 0.6, 0.5, 1.4, PANE.nine); m.panel('stone', side, 3.7, 5.1, DEEP, H(1.75), 0.05, WOOD); m.panel('glass', side, 3.95, 4.85, H(0.1), H(1.5), 0.08, WHITE, 0.8, PANE.brown); m.slab('stone', side, 3.3, 5.5, H(2), H(2.15), 0, 1, EDGE);
    for (const x of [1.6, 3.9]) { window(ends[0], x, 1.05, 3.1, 4.25, PANE.nine); window(ends[0], x, 0.6, 0.5, 1.4, PANE.nine); }
  }

  // The tower: two tall openings with louvres to each side, small square ones under them, and a low roof with a vane.
  const T: Plan = [[-25.4, -5.3], [-14.4, -5.3], [-14.4, 6.2], [-25.4, 6.2]], TOP = 22.5, PEAK = 28.4, tu = -19.9, tv = 0.45;
  for (const [i, f] of walls(T).entries()) {
    wall(f, TOP); const q = f.len / 2;
    for (const x of [q - 1.45, q + 1.45]) { m.panel('stone', f, x - 0.5, x + 0.5, H(16.2), H(21.5), 0.02, '#dedad1'); m.panel('stone', f, x - 0.42, x + 0.42, H(16.3), H(21.4), 0.04, '#4b5553'); for (let y = 16.4; y < 21.3; y += 0.32) m.slab('stone', f, x - 0.42, x + 0.42, H(y), H(y + 0.06), 0.03, 0.12, '#7b8582', 1, false); m.panel('stone', f, x - 0.27, x + 0.27, H(14.6), H(15.15), 0.03, DARK); }
    if (i === 3) { window(f, q + 1.4, 1.15, 3.6, 7.6); m.panel('stone', f, q - 2.3, q - 0.5, DEEP, H(2.6), 0.05, WOOD); m.panel('stone', f, q - 1.44, q - 1.36, DEEP, H(2.55), 0.07, DARK); m.slab('stone', f, q - 2.6, q - 0.2, H(2.6), H(2.8), 0, 0.5, FOOT); }
  }
  const e = 0.7, y = H(TOP - 0.3), P: Point[] = [[-25.4 - e, y, -5.3 - e], [-14.4 + e, y, -5.3 - e], [-14.4 + e, y, 6.2 + e], [-25.4 - e, y, 6.2 + e]], tip: Point = [tu, H(PEAK), tv]; P.forEach((a, i) => m.slope(a, P[(i + 1) % 4], tip, tip, SLATE, 0.95 + (i % 2) * 0.05)); for (const f of walls(P.map((a): [number, number] => [a[0], a[2]]))) m.slab('stone', f, 0, f.len, y - 0.25, y + 0.05, -e, 0.06, EDGE);
  m.post(tu, tv, H(PEAK - 0.4), H(33), 0.06, IRON, 6); m.lathe('stone', [tu, tv], [[0.3, H(PEAK - 0.25)], [0.12, H(PEAK + 0.5)], [0.1, H(PEAK + 1.6)], [0.3, H(PEAK + 1.85)], [0.3, H(PEAK + 2)], [0.05, H(PEAK + 2.3)]], IRON, 8); { const f = face([tu - 0.1, tv], [tu + 1.3, tv]); m.slab('stone', f, 0, 1.4, H(32), H(32.45), -0.02, 0.02, IRON); m.slab('stone', f, -0.7, 0, H(32.17), H(32.25), -0.02, 0.02, IRON); }
  m.block([-21.8, -8.6, 10.3, 9.3], DEEP, H(EAVE)); m.block([10.3, -5.15, 20.9, 5.5], DEEP, H(high)); m.block([10.3, -10.6, 19.1, 11.2], DEEP, H(5)); m.block([-25.4, -5.3, -14.4, 6.2], DEEP, H(TOP)); m.block([-21.8, -4, 20.9, 4.7], H(EAVE), H(13));
  return m;
}
