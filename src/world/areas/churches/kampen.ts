import type { Face, Point } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { ahead, disc, ngon, type P2 } from '../stortorvet/kit';
import { DECAL, WINDOW } from '../stortorvet/textures';
import { Church } from './kit';
import { KAMPEN } from './plan';

const BRICK = '#ffeadf', DARK = '#e3c3b6', STONE = '#8d857c', CAP = '#cfcbc2', SLATE = '#767d70', COVER = '#7c574a', WOOD = '#54342b', COPPER = '#8fc0aa', ZINC = '#c3cace', IRON = '#2a2826';

/** Kampen kirke (Jacob Wilhelm Nordan, 1882): neo-Gothic in red brick, with the tower in the middle of the west front and a copper spire. */
export function kampen(): Church {
  const m = new Church(), G = KAMPEN.ground, DEEP = G - 3, H = (h: number): number => G + h;
  const EAVES = H(10.3), RIDGE = H(17.2), W = 9.4, FRONT = 6.8, END = 37.1;
  const foot = (f: Face, x0 = 0, x1 = f.len): void => m.slab('stone', f, x0, x1, DEEP, H(0.9), 0, 0.14, STONE);
  const frieze = (f: Face, y: number): void => { const n = Math.max(1, Math.round(f.len / 5.2)); for (let i = 0; i < n; i++) m.panel('decal', f, (i / n) * f.len, ((i + 1) / n) * f.len, y - 1, y - 0.35, 0.03, '#ffffff', 1, DECAL.frieze); };
  const eaves = (f: Face, y: number): void => { frieze(f, y); m.slab('brick', f, 0, f.len, y - 0.35, y, 0, 0.28, DARK, 1, false); };
  const up = (u: number, y: number, v: number): Point => [u, y, v];
  /** A little square turret on a corner, under a roof with two gables. */
  const turret = (u: number, v: number, y: number, r = 0.5, high = 1.7): void => {
    const p: Plan = [[u - r, v - r], [u + r, v - r], [u + r, v + r], [u - r, v + r]];
    for (const f of walls(p)) m.panel('brick', f, 0, f.len, y, y + high, 0, BRICK);
    m.belt(p, y + high - 0.12, y + high, 0.1, '#7d4a3a'); m.spire(grow(p, 0.12), y + high, y + high + 0.95, SLATE); m.post(u, v, y + high + 0.8, y + high + 1.6, 0.03, IRON, 4);
  };

  // The nave: seven tall windows on each side, with buttresses between them.
  for (const f of [face([FRONT, -W], [END, -W]), face([END, W], [FRONT, W])]) {
    const bay = f.len / 7; m.wall('brick', f, 0, f.len, DEEP, EAVES, BRICK); foot(f); eaves(f, EAVES); m.slab('brick', f, 0, f.len, H(3), H(3.2), 0, 0.1, DARK);
    for (let i = 0; i < 7; i++) m.window(f, (i + 0.5) * bay, 1.55, H(3.6), H(8.7), WINDOW.lead, DARK, CAP);
    for (let i = 1; i < 7; i++) m.buttress('brick', f, i * bay, 0.85, DEEP, H(4.7), H(7.3), 1, 0.6, BRICK, CAP);
  }
  m.slope(up(FRONT, EAVES, -W - 0.35), up(END, EAVES, -W - 0.35), up(END, RIDGE, 0), up(FRONT, RIDGE, 0), SLATE); m.slope(up(END, EAVES, W + 0.35), up(FRONT, EAVES, W + 0.35), up(FRONT, RIDGE, 0), up(END, RIDGE, 0), SLATE, 0.95);
  // Its gables stand up over the roof; the coping is of zinc in the east and copper in the west.
  for (const [f, css] of [[face([END, -W], [END, W]), ZINC], [face([FRONT, W], [FRONT, -W]), COPPER]] as const) {
    m.panel('brick', f, 0, f.len, DEEP, EAVES, 0, BRICK); m.shape('brick', f, [[0, EAVES], [f.len, EAVES], [W, RIDGE + 0.5]], 0, BRICK); foot(f);
    m.rake('stone', f, [0, EAVES + 0.1], [W, RIDGE + 0.55], 0.25, -0.45, 0.15, css); m.rake('stone', f, [W, RIDGE + 0.55], [f.len, EAVES + 0.1], 0.25, -0.45, 0.15, css);
  }
  const back = ahead(face([END, W], [END, -W]), 0.45); m.shape('brick', back, [[0, EAVES], [back.len, EAVES], [W, RIDGE + 0.5]], 0, BRICK); // their other sides, over the roof
  for (const v of [-W, W]) {
    turret(END - 0.4, v * 0.985, H(10), 0.6, 2.4); m.buttress('brick', face([END - 0.9, v < 0 ? -W : W], [END + (v < 0 ? 0.1 : -1.9), v < 0 ? -W : W]), 0.5, 1, DEEP, H(5), H(8.5), 1, 0.6, BRICK, CAP);
    // Chimneys in the shape of piers on the west corners.
    const p: Plan = [[FRONT - 0.15, v - 0.65], [FRONT + 1.15, v - 0.65], [FRONT + 1.15, v + 0.65], [FRONT - 0.15, v + 0.65]];
    for (const f of walls(p)) m.panel('brick', f, 0, f.len, DEEP, H(14.4), 0, BRICK); m.belt(p, H(12.2), H(12.7), 0.16, '#8a5443'); m.belt(p, H(14.1), H(14.5), 0.14, '#5d4a42'); m.cap(p, H(14.5), IRON);
  }
  m.crate('brick', face([END - 0.9, -0.55], [END + 0.1, -0.55]), 0, 1, RIDGE - 0.6, RIDGE + 2.3, -1.1, 0, BRICK); m.crate('brick', face([END - 1, -0.65], [END + 0.2, -0.65]), 0, 1.2, RIDGE + 1.5, RIDGE + 1.8, -1.3, 0, DARK);

  // The front: two wings beside the tower, a little back from it, with their roofs falling away from it.
  const T = 3.7, S = 6.7, U = 0.45, LOW = H(10.6), TOP = H(13.6);
  for (const s of [-1, 1]) {
    const f = s < 0 ? face([U, -T], [U, -S]) : face([U, S], [U, T]), n = f.len, tall = (x: number): number => (s < 0 ? x : n - x); // from the tower outwards
    m.panel('brick', f, 0, n, DEEP, LOW, 0, BRICK); foot(f); m.shape('brick', f, s < 0 ? [[0, LOW], [n, LOW], [0, TOP]] : [[0, LOW], [n, LOW], [n, TOP]], 0, BRICK);
    if (s < 0) m.rake('stone', f, [0, TOP], [n, LOW], 0.22, -0.4, 0.15, COPPER); else m.rake('stone', f, [0, LOW], [n, TOP], 0.22, -0.4, 0.15, COPPER);
    for (const [y0, y1] of [[3.1, 5.2], [8, 10.1]]) m.window(f, tall(1.55), 0.62, H(y0), H(y1), WINDOW.lead, DARK, CAP, 0.18, 0.1);
    const side = s < 0 ? face([U, -S], [FRONT, -S]) : face([FRONT, S], [U, S]), c = side.len / 2;
    m.panel('brick', side, 0, side.len, DEEP, LOW, 0, BRICK); foot(side); eaves(side, LOW);
    for (const x of [-0.85, 0, 0.85]) m.window(side, c + x, 0.55, H(6.5), H(8.4), WINDOW.lead, DARK, CAP, 0.14, 0.08);
    m.lancet(side, c, 1.7, H(0.7), H(4.4), WINDOW.oak, 0.03, 0.85); m.hood('brick', side, c, 1.7, H(0.7), H(4.4), 0.4, 0.25, DARK, 0.9);
    for (let k = 0; k < 3; k++) m.bar(side, c - 1.4 - k * 0.1, c + 1.4 + k * 0.1, DEEP, H(0.65 - k * 0.22), 0.1, 0.8 + k * 0.35, '#a29a90');
    if (s < 0) m.slope(up(U, LOW, -S - 0.3), up(FRONT, LOW, -S - 0.3), up(FRONT, TOP, -T), up(U, TOP, -T), SLATE); else m.slope(up(FRONT, LOW, S + 0.3), up(U, LOW, S + 0.3), up(U, TOP, T), up(FRONT, TOP, T), SLATE);
    turret(U + 0.35, s * (S - 0.1), H(10.2), 0.5, 1.9); m.buttress('brick', side, s < 0 ? 0.55 : side.len - 0.55, 0.9, DEEP, H(3.4), H(6.6), 0.8, 0.45, BRICK, COVER);
  }

  // The tower.
  const E = 7.6, P: Plan = [[0, -T], [E, -T], [E, T], [0, T]], EAVE = H(26);
  walls(P).forEach((f, i) => {
    const x = f.len / 2, west = i === 3, low = i === 1 ? EAVES : DEEP;
    m.panel('brick', f, 0, f.len, low, EAVE, 0, BRICK); m.slab('brick', f, -0.1, f.len + 0.1, H(19.6), H(19.9), 0, 0.14, CAP, 0.8);
    for (const s of [-1.35, 0, 1.35]) { m.shutter(f, x + s, 0.92, H(20), H(23.4), WOOD); m.hood('brick', f, x + s, 0.92, H(20), H(23.4), 0.2, 0.16, DARK); }
    frieze(f, EAVE); m.slab('brick', f, 0, f.len, EAVE - 0.35, EAVE, 0, 0.2, '#6d5046');
    if (i === 0 || i === 2) { m.shutter(f, x, 0.75, H(15), H(17.6), WOOD); m.hood('brick', f, x, 0.75, H(15), H(17.6), 0.18, 0.1, DARK); }
    if (!west) return;
    foot(f); for (const e of [0.42, f.len - 0.42]) m.buttress('brick', f, e, 0.84, DEEP, H(8.2), H(13.4), 0.75, 0.4, BRICK, COVER);
    // The clock in a tall panel under a gable, a window below it, the year, and the door with its arches.
    m.slab('brick', f, x - 1.75, x + 1.75, H(11.2), H(16.2), 0, 0.28, BRICK, 1, false); m.shape('brick', f, [[x - 1.75, H(16.2)], [x + 1.75, H(16.2)], [x, H(19.1)]], 0.28, BRICK);
    m.rake('stone', f, [x - 1.95, H(16)], [x, H(19.2)], 0.24, 0, 0.42, COPPER); m.rake('stone', f, [x, H(19.2)], [x + 1.95, H(16)], 0.24, 0, 0.42, COPPER);
    m.shape('brick', f, disc(x, H(15.4), 1.15, 20), 0.31, DARK, 0.85); m.panel('decal', f, x - 0.92, x + 0.92, H(14.48), H(16.32), 0.36, '#ffffff', 1, DECAL.dial);
    const g = ahead(f, 0.28); m.slab('brick', f, x - 1.75, x + 1.75, H(8.6), H(11.2), 0, 0.28, BRICK, 1, false); m.window(g, x, 1.05, H(9.3), H(13.2), WINDOW.lead, DARK, CAP, 0.26, 0.12);
    const ON: Record<string, number[]> = { 1: [2, 5], 8: [0, 1, 2, 3, 4, 5, 6], 2: [0, 2, 3, 4, 6] }; // the year in iron, as strokes: top, sides, middle, sides, bottom
    [...'1882'].forEach((d, k) => { const a = x - 0.84 + k * 0.44, y = H(7.35); for (const s of ON[d]) { const flat = s % 3 === 0, yy = y + (s === 0 ? 0.6 : s === 3 ? 0.3 : s === 6 ? 0 : s < 3 ? 0.3 : 0), xx = s === 2 || s === 5 ? a + 0.26 : a; m.slab('stone', f, xx, xx + (flat ? 0.32 : 0.06), yy, yy + (flat ? 0.06 : 0.36), 0, 0.05, IRON, 1, false); } });
    m.lancet(f, x, 2.5, H(1), H(5), WINDOW.oak, 0.03, 0.8); m.slab('stone', f, x - 1.25, x + 1.25, H(3.5), H(3.62), 0, 0.06, '#5a3a24');
    for (let k = 0; k < 4; k++) m.hood('brick', f, x, 2.5 + k * 0.56, H(0.9), H(5 + k * 0.48), 0.29, 0.16 + k * 0.16, k % 2 ? BRICK : DARK);
    for (let k = 0; k < 5; k++) m.bar(f, x - 2.4 - k * 0.12, x + 2.4 + k * 0.12, DEEP, H(0.95 - k * 0.19), 0.1, 1.2 + k * 0.34, '#a88f80');
    for (const s of [-1, 1]) { m.rod(m.at(f, x + s * 2.3, H(1.9), 0.7), m.at(f, x + s * 2.3, H(1.1), 2.6), 0.03, IRON); m.rod(m.at(f, x + s * 2.3, H(1.1), 2.6), m.at(f, x + s * 2.3, H(0.1), 2.6), 0.03, IRON); }
  });
  // The spire: a low skirt over the walls, then eight sides up to the ball and the vane.
  const c: P2 = [E / 2, 0], skirt = grow(P, 0.45), oct = (r: number): Plan => ngon(c[0], c[1], r / Math.cos(Math.PI / 8), 8, Math.PI / 8);
  m.belt(skirt, EAVE - 0.05, EAVE + 0.1, 0.02, IRON); m.spire(skirt, EAVE + 0.1, EAVE + 5.2, COPPER, c); m.loft(oct(2.75), EAVE + 1.3, oct(0.16), H(43.6), COPPER);
  m.post(c[0], c[1], H(43.4), H(46.2), 0.05, IRON, 6); m.egg([c[0], H(44.6), c[1]], [0.36, 0.36, 0.36], COPPER); m.crate('stone', face([c[0] - 0.4, 0], [c[0] + 0.9, 0]), 0, 1.3, H(45.3), H(45.65), -0.02, 0.02, COPPER);

  // The choir, lower than the nave, with an end of three sides, and a vestry on each side of it.
  const C = 4.7, CE = H(9), CR = H(13.2), Q = 44.2, A: Plan = [[Q, -C], [47.5, -1.9], [47.5, 1.9], [Q, C]];
  for (const f of [face([END, -C], [Q, -C]), face([Q, C], [END, C])]) { m.panel('brick', f, 0, f.len, DEEP, CE, 0, BRICK); eaves(f, CE); for (const x of [-0.75, 0.75]) m.window(f, f.len / 2 + x, 0.8, H(5.9), H(7.9), WINDOW.lead, DARK, CAP, 0.18, 0.1); }
  for (const f of walls(A).slice(0, 3)) { m.panel('brick', f, 0, f.len, DEEP, CE, 0, BRICK); foot(f); eaves(f, CE); m.window(f, f.len / 2, 1.3, H(3.4), H(7.9), WINDOW.lead, DARK, CAP); }
  for (const [u, v] of [A[1], A[2]]) { const p = ngon(u + 0.15, v * 1.08, 0.55, 4, Math.PI / 4); for (const f of walls(p)) m.panel('brick', f, 0, f.len, DEEP, H(7), 0, BRICK); m.spire(p, H(7), H(7.7), CAP); }
  m.slope(up(END, CE, -C - 0.3), up(Q, CE, -C - 0.3), up(Q, CR, 0), up(END, CR, 0), SLATE); m.slope(up(Q, CE, C + 0.3), up(END, CE, C + 0.3), up(END, CR, 0), up(Q, CR, 0), SLATE, 0.95);
  const over = grow(A, 0.3); over.slice(0, 3).forEach((a, i) => { const b = over[i + 1]; m.slope(up(a[0], CE, a[1]), up(b[0], CE, b[1]), up(Q, CR, 0), up(Q, CR, 0), SLATE, 0.92 + i * 0.05); });
  for (const [v0, v1] of [[-W, -C], [C, 11.3]] as const) {
    const y = H(3.9), high = H(5.5), p: Plan = [[END, v0], [Q, v0], [Q, v1], [END, v1]], out = v0 < 0 ? v0 : v1, s = Math.sign(out);
    for (const f of walls(p)) { if (Math.abs(f.dv) < 0.5 && Math.sign(f.v) === s && Math.abs(f.v - out) > 0.1) continue; m.panel('brick', f, 0, f.len, DEEP, y, 0, BRICK); foot(f); m.slab('brick', f, 0, f.len, y - 0.3, y, 0, 0.2, DARK);
      if (Math.abs(f.dv) < 0.5) { m.lancet(f, f.len / 2, 1.3, H(0.3), H(2.9), WINDOW.oak, 0.03, 0.9); m.hood('brick', f, f.len / 2, 1.3, H(0.3), H(2.9), 0.3, 0.16, DARK); for (const x of [-2.2, 2.2]) m.window(f, f.len / 2 + x, 0.8, H(1), H(2.8), WINDOW.lead, DARK, CAP, 0.18, 0.1); }
      else { const l = f.len, inner = (f.dv > 0) === (s < 0); m.shape('brick', f, inner ? [[0, y], [l, y], [l, high]] : [[0, y], [l, y], [0, high]], 0, BRICK); } }
    if (s < 0) m.slope(up(END, y, out - 0.25), up(Q + 0.2, y, out - 0.25), up(Q + 0.2, high, -C), up(END, high, -C), SLATE); else m.slope(up(Q + 0.2, y, out + 0.25), up(END, y, out + 0.25), up(END, high, C), up(Q + 0.2, high, C), SLATE);
  }
  m.block([0, -T, E, T], DEEP, H(33)); m.block([U, -S, FRONT, S], DEEP, H(12)); m.block([FRONT, -W, END, W], DEEP, H(13)); m.block([END, -W, Q, 11.3], DEEP, H(5)); m.block([END, -C, 47.4, C], DEEP, H(10));
  return m;
}
