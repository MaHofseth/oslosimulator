import type { Face, Point } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ahead, disc, ngon, type P2 } from '../stortorvet/kit';
import { JAKOB } from './plan';
import { MARK, PANE } from './textures';

const BRICK = '#ffbea8', DARK = '#c28775', STONE = '#7b746a', CAP = '#b7aa9a', SLATE = '#79827b', COPPER = '#7fb59e', LEAD = '#595048', IRON = '#2a2826';
/** The middle of the church, across it. */
const C = 0.45;
const up = (u: number, y: number, v: number): Point => [u, y, v];

/** Jakob kirke (Georg Andreas Bull, 1880), a house of culture today: neo-Gothic in red brick, with a tower before the west front that goes from four sides to eight. */
export function jakob(): Church {
  const m = new Church(), G = JAKOB.ground, H = (h: number): number => G + h, DEEP = G - 2.5;
  const W0 = -9.8, W1 = 10.7, FRONT = -8.4, END = 20.5, EAVE = H(14.4), RIDGE = H(20.4);
  const foot = (f: Face): void => m.slab('stone', f, 0, f.len, DEEP, H(0.8), 0, 0.16, STONE);
  const eave = (f: Face, y: number): void => { const n = Math.max(1, Math.round(f.len / 5)); for (let i = 0; i < n; i++) m.panel('decal', f, (i / n) * f.len, ((i + 1) / n) * f.len, y - 1, y - 0.4, 0.03, '#ffffff', 1, MARK.frieze); m.slab('brick', f, 0, f.len, y - 0.4, y, 0, 0.28, DARK, 1, false); };
  /** Two pointed windows under a round one. */
  const pair = (f: Face, x: number, y0: number, y1: number, w = 1): void => { for (const s of [-1, 1]) m.window(f, x + s * (w / 2 + 0.17), w, y0, y1, PANE.one, DARK, CAP, 0.18, 0.1); m.shape('brick', f, disc(x, y1 + 0.75, 0.62, 16), 0.08, DARK); m.panel('glass', f, x - 0.42, x + 0.42, y1 + 0.33, y1 + 1.17, 0.1, '#ffffff', 0.95, PANE.rose); };

  // The nave: five bays between flat piers, with a course of stone under the windows.
  for (const f of [face([FRONT, W0], [END, W0]), face([END, W1], [FRONT, W1])]) {
    const n = 5, bay = (f.len - 1.6) / n; m.panel('brick', f, 0, f.len, DEEP, EAVE, 0, BRICK); foot(f); eave(f, EAVE);
    m.slab('stone', f, 0, f.len, H(5), H(5.3), 0, 0.2, CAP);
    for (let i = 0; i < n; i++) pair(f, 0.8 + (i + 0.5) * bay, H(5.7), H(10.9), 1.08);
    for (let i = 0; i <= n; i++) { const x = Math.min(f.len - 0.5, Math.max(0.5, 0.8 + i * bay)); m.slab('brick', f, x - 0.5, x + 0.5, DEEP, H(5), 0, 0.42, BRICK, 1, false); m.slab('brick', f, x - 0.42, x + 0.42, H(5.2), EAVE - 0.4, 0, 0.26, BRICK, 1, false); m.slab('stone', f, x - 0.56, x + 0.56, H(5), H(5.35), 0, 0.5, CAP); }
  }
  m.slope(up(FRONT, EAVE, W0 - 0.35), up(END, EAVE, W0 - 0.35), up(END, RIDGE, C), up(FRONT, RIDGE, C), SLATE); m.slope(up(END, EAVE, W1 + 0.35), up(FRONT, EAVE, W1 + 0.35), up(FRONT, RIDGE, C), up(END, RIDGE, C), SLATE, 0.95);
  // The gables, a little higher than the roof; the one to the east ends in a chimney.
  for (const f of [face([FRONT, W1], [FRONT, W0]), face([END, W0], [END, W1])]) {
    const x = Math.abs(C - f.v), L = f.len, east = f.dv > 0; m.panel('brick', f, 0, L, DEEP, EAVE, 0, BRICK); foot(f); m.shape('brick', f, [[0, EAVE], [L, EAVE], [x, RIDGE + 0.5]], 0, BRICK); m.shape('brick', ahead(face([f.u, f.v + f.dv * L], [f.u, f.v]), -0.5), [[0, EAVE], [L, EAVE], [L - x, RIDGE + 0.5]], 0, BRICK);
    m.rake('stone', f, [-0.2, EAVE], [x, RIDGE + 0.55], 0.28, -0.5, 0.16, COPPER); m.rake('stone', f, [x, RIDGE + 0.55], [L + 0.2, EAVE], 0.28, -0.5, 0.16, COPPER);
    for (const e of [0.6, L - 0.6]) { m.buttress('brick', f, e, 1.1, DEEP, H(5.2), H(11.4), 0.7, 0.4, BRICK, CAP); m.crate('brick', f, e - 0.6, e + 0.6, EAVE - 0.6, H(16.2), -1, 0.1, BRICK); m.crate('stone', f, e - 0.7, e + 0.7, H(16.2), H(16.45), -1.1, 0.2, CAP); }
    if (east) { m.crate('brick', f, x - 0.6, x + 0.6, RIDGE - 0.4, H(23.6), -0.9, 0.05, BRICK); m.crate('stone', f, x - 0.75, x + 0.75, H(23.1), H(23.35), -1.05, 0.2, DARK); continue; }
    for (const s of [-1, 1]) { m.window(f, x + s * 6.9, 1, H(5.7), H(10.4), PANE.one, DARK, CAP, 0.2, 0.1); m.slab('stone', f, x + s * 7 - 2.9, x + s * 7 + 2.9, H(5), H(5.3), 0, 0.14, CAP); }
  }
  // The choir, lower and narrower, with an aisle on each side.
  const Q = 29.4, V0 = -4.3, V1 = 5.4, CE = H(13), CR = H(18);
  for (const [f, s] of [[face([END, V0], [Q, V0]), -1], [face([Q, V1], [END, V1]), 1]] as const) { m.panel('brick', f, 0, f.len, DEEP, CE, 0, BRICK); eave(f, CE); for (const x of [f.len * 0.28, f.len * 0.72]) pair(f, x, H(7.6), H(10.4), 0.85);
    const out = s < 0 ? W0 : W1, y = H(6), hi = H(7.3), p: Plan = s < 0 ? [[END, W0], [Q - 0.3, W0], [Q - 0.3, V0], [END, V0]] : [[END, V1], [Q - 0.3, V1], [Q - 0.3, W1], [END, W1]];
    for (const w of walls(p)) { const along = Math.abs(w.dv) < 0.5; if (along && Math.abs(w.v - out) > 0.1 || !along && w.u < END + 0.1) continue; m.panel('brick', w, 0, w.len, DEEP, y, 0, BRICK); foot(w); m.slab('brick', w, 0, w.len, y - 0.3, y, 0, 0.2, DARK, 1, false);
      if (along) for (const k of [0.2, 0.5, 0.8]) m.window(w, k * w.len, 1, H(2.2), H(4.7), PANE.one, DARK, CAP, 0.2, 0.1); else { m.shape('brick', w, s < 0 ? [[0, y], [w.len, y], [w.len, hi]] : [[0, y], [w.len, y], [0, hi]], 0, BRICK); m.lancet(w, w.len / 2, 1.3, H(0.3), H(3), PANE.oak, 0.03, 0.9); m.hood('brick', w, w.len / 2, 1.3, H(0.3), H(3), 0.3, 0.16, DARK); } }
    if (s < 0) m.slope(up(END, y, W0 - 0.25), up(Q, y, W0 - 0.25), up(Q, hi, V0), up(END, hi, V0), SLATE); else m.slope(up(Q, y, W1 + 0.25), up(END, y, W1 + 0.25), up(END, hi, V1), up(Q, hi, V1), SLATE);
  }
  const g = face([Q, V0], [Q, V1]), gx = C - V0; m.panel('brick', g, 0, g.len, DEEP, CE, 0, BRICK); foot(g); m.shape('brick', g, [[0, CE], [g.len, CE], [gx, CR + 0.4]], 0, BRICK); m.window(g, gx, 3.2, H(6.2), H(13.6), PANE.three, DARK, CAP, 0.4, 0.18);
  m.rake('stone', g, [-0.2, CE], [gx, CR + 0.45], 0.26, -0.45, 0.16, COPPER); m.rake('stone', g, [gx, CR + 0.45], [g.len + 0.2, CE], 0.26, -0.45, 0.16, COPPER); for (const e of [0.5, g.len - 0.5]) { m.buttress('brick', g, e, 1, DEEP, H(5.4), H(10.4), 0.8, 0.45, BRICK, CAP); m.crate('brick', g, e - 0.5, e + 0.5, CE - 0.5, H(14.8), -0.9, 0.1, BRICK); m.spire(ngon(Q - 0.4, g.v + e, 0.72, 4, Math.PI / 4), H(14.8), H(16), COPPER); }
  m.post(Q - 0.2, C, CR + 0.4, CR + 2.2, 0.06, IRON); m.crate('stone', face([Q - 0.2, C - 0.45], [Q - 0.2, C + 0.45]), 0, 0.9, CR + 1.5, CR + 1.65, -0.04, 0.04, IRON);
  m.slope(up(END, CE, V0 - 0.3), up(Q, CE, V0 - 0.3), up(Q, CR, C), up(END, CR, C), SLATE); m.slope(up(Q, CE, V1 + 0.3), up(END, CE, V1 + 0.3), up(END, CR, C), up(Q, CR, C), SLATE, 0.95);

  // The tower, four-sided up to the clocks.
  const T0 = -14, T1 = -6.4, h = 3.75, P: Plan = [[T0, C - h], [T1, C - h], [T1, C + h], [T0, C + h]], c: P2 = [(T0 + T1) / 2, C], SKIRT = H(23.2);
  walls(P).forEach((f, i) => {
    const x = f.len / 2; m.panel('brick', f, 0, f.len, i === 1 ? EAVE : DEEP, SKIRT, 0, BRICK); m.slab('brick', f, -0.15, f.len + 0.15, SKIRT - 0.5, SKIRT, 0, 0.3, DARK); for (let k = 0; k < 2; k++) m.panel('decal', f, (k * f.len) / 2, ((k + 1) * f.len) / 2, SKIRT - 1.2, SKIRT - 0.5, 0.03, '#ffffff', 1, MARK.frieze);
    if (i !== 1) { foot(f); m.window(f, x, 0.85, H(15.6), H(19.4), PANE.one, DARK, CAP, 0.24, 0.12); m.slab('stone', f, 0, f.len, H(13.4), H(13.65), 0, 0.14, CAP); for (const e of [0.55, f.len - 0.55]) m.buttress('brick', f, e, 1.1, DEEP, H(5.4), H(12.4), 0.95, 0.5, BRICK, CAP); }
    if (i !== 3) return;
    // The door under a steep gable with a copper edge.
    m.lancet(f, x, 2.1, H(0.5), H(4.7), PANE.oak, 0.03, 0.85); for (let k = 0; k < 3; k++) m.hood('brick', f, x, 2.1 + k * 0.6, H(0.4), H(4.7 + k * 0.5), 0.31, 0.3 + k * 0.22, k % 2 ? BRICK : DARK);
    const y = H(6), a = x - 2.3, b = x + 2.3; m.shape('brick', f, [[a, y], [b, y], [x, H(11)]], 0.72, BRICK); m.rake('stone', f, [a - 0.15, y - 0.2], [x, H(11.1)], 0.3, 0, 0.95, COPPER); m.rake('stone', f, [x, H(11.1)], [b + 0.15, y - 0.2], 0.3, 0, 0.95, COPPER); m.shape('stone', f, disc(x, H(7.7), 0.55, 16), 0.75, DARK); m.egg(m.at(f, x, H(11.8), 0.5), [0.22, 0.45, 0.22], COPPER);
    for (let k = 0; k < 3; k++) m.bar(f, x - 1.9 - k * 0.2, x + 1.9 + k * 0.2, DEEP, H(0.5 - k * 0.17), 0.1, 1.2 + k * 0.36, '#a39a90');
  });
  // Under the clocks the corners fall back in copper, from four sides to eight.
  const K = 3.05, o8 = (r: number): Plan => ngon(c[0], c[1], r / Math.cos(Math.PI / 8), 8, Math.PI / 8), MID = H(27), BELLS = H(36.4), q4 = grow(P, 0.25);
  const metal = (p: Plan, y0: number, q: Plan, y1: number, css: string): void => p.forEach((a, i) => { const j = (i + 1) % p.length, b = p[j]; m.quad('top', up(a[0], y0, a[1]), up(b[0], y0, b[1]), up(q[j][0], y1, q[j][1]), up(q[i][0], y1, q[i][1]), css, [0, 0, 1, 1], 0.94 + (i % 2) * 0.06); });
  metal(q4, SKIRT, grow(P, -0.6), SKIRT + 0.7, COPPER); const eight = o8(K);
  for (const [i, f] of walls(eight).entries()) m.panel('brick', f, 0, f.len, SKIRT, MID, 0, i % 2 ? DARK : BRICK);
  for (const [i, f] of walls(P).entries()) {
    const x = f.len / 2, t = ahead(f, -0.25); m.crate('brick', t, x - 1.6, x + 1.6, SKIRT, H(26.2), -1, 0, BRICK); m.shape('brick', t, [[x - 1.6, H(26.2)], [x + 1.6, H(26.2)], [x, H(27.9)]], 0, BRICK); m.rake('stone', t, [x - 1.75, H(26.1)], [x, H(28)], 0.2, -0.9, 0.2, COPPER); m.rake('stone', t, [x, H(28)], [x + 1.75, H(26.1)], 0.2, -0.9, 0.2, COPPER);
    m.shape('stone', t, disc(x, H(25.2), 1.12, 22), 0.05, DARK); m.panel('decal', t, x - 1, x + 1, H(24.2), H(26.2), 0.08, '#ffffff', 1, MARK.clockRed);
    // A pyramid on the corner to the left of this side.
    const [a, b] = P[i], s: P2 = [Math.sign(a - c[0]), Math.sign(b - c[1])], e = 0.25, base: Plan = [[a + s[0] * e, b + s[1] * e], [a - s[0] * 1.9, b + s[1] * e], [a - s[0] * 1.9, b - s[1] * 1.9], [a + s[0] * e, b - s[1] * 1.9]]; if (s[0] * s[1] < 0) base.reverse(); const tip: P2 = [a - s[0] * 1.55, b - s[1] * 1.55]; base.forEach((p, k) => { const n = base[(k + 1) % 4]; m.quad('top', up(p[0], SKIRT, p[1]), up(n[0], SKIRT, n[1]), up(tip[0], H(27.2), tip[1]), up(tip[0], H(27.2), tip[1]), COPPER, [0, 0, 1, 1], 0.92 + (k % 2) * 0.08); });
  }
  // The storey of the bells: tall openings between piers on the eight corners, a gable over each, and the spire.
  m.belt(eight, MID + 0.9, MID + 1.25, 0.2, CAP);
  walls(eight).forEach((f, i) => {
    const x = f.len / 2, L = f.len; m.panel('brick', f, 0, L, MID, BELLS, 0, BRICK); m.lancet(f, x, 1.15, H(28.8), H(35), PANE.dark, 0.03); for (let k = 0; k < 7; k++) m.slab('stone', f, x - 0.55, x + 0.55, H(29.2 + k * 0.72), H(29.3 + k * 0.72), 0, 0.12, '#5a4a42', 0.8, false); m.hood('brick', f, x, 1.15, H(28.6), H(35), 0.2, 0.16, DARK);
    const [u, v] = eight[i], g8 = ngon(u, v, 0.42, 6, i); for (const w of walls(g8)) m.panel('brick', w, 0, w.len, MID, H(37.2), 0, BRICK); m.spire(ngon(u, v, 0.5, 6, i), H(37.2), i % 2 ? H(40.4) : H(39.2), COPPER);
    m.shape('brick', f, [[0, BELLS], [L, BELLS], [x, H(38.9)]], 0, BRICK); m.rake('stone', f, [0, BELLS], [x, H(38.9)], 0.18, -0.2, 0.18, COPPER); m.rake('stone', f, [x, H(38.9)], [L, BELLS], 0.18, -0.2, 0.18, COPPER);
  });
  metal(o8(K), BELLS, o8(2.35), H(38.6), LEAD); metal(o8(2.35), H(38.6), o8(0.82), H(48.4), LEAD); m.belt(o8(0.82), H(48.3), H(48.6), 0.18, LEAD);
  for (const f of walls(o8(0.95))) { m.shape('stone', f, [[0, H(48.6)], [f.len, H(48.6)], [f.len / 2, H(49.7)]], 0, LEAD); } metal(o8(0.75), H(48.6), o8(0.05), H(54), LEAD);
  m.post(c[0], c[1], H(53.8), H(56.2), 0.05, IRON); m.egg([c[0], H(54.4), c[1]], [0.24, 0.24, 0.24], '#b08c3c'); m.crate('stone', face([c[0] - 0.4, c[1]], [c[0] + 0.55, c[1]]), 0, 0.95, H(55.5), H(55.9), -0.02, 0.02, IRON);
  m.block([T0, C - h, T1, C + h], DEEP, H(40)); m.block([FRONT, W0, END, W1], DEEP, H(17)); m.block([END, W0, Q, W1], DEEP, H(6.5)); m.block([END, V0, Q, V1], DEEP, H(15));
  return m;
}
