import type { Face, Point } from '../../landmarks/builder';
import { area, face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ahead, disc, ngon, type P2 } from '../stortorvet/kit';
import { TREFOLDIGHET } from './plan';
import { MARK, PANE } from './textures';

const BRICK = '#ece4e1', DARK = '#b3a39e', STONE = '#786f66', CAP = '#a59b90', SLATE = '#69757a', LEAD = '#504944', COPPER = '#7fb59e', IRON = '#2a2826', PALE = '#d8cfc2';
/** The middle of the dome. */
const C: P2 = [-1.7, 0], up = (p: readonly [number, number], y: number): Point => [p[0], y, p[1]];
/** How the ground falls round the church, from the north-east corner down to the south-west: spots, and the ground there over the foot of the model. */
const LAND = [[-2, 21, 1], [-13, 12, 0.5], [-18.8, 9, 0.4], [-22, 7, 0], [-28, 0, -1.6], [-23, -8, -2.8], [-19, -10, -3.6], [-13, -12, -3.4], [-9, -18, -2.6], [-2, -21, 0.2], [6, -18, 0.8], [9, -11, 0.5], [21, -6, -0.6], [24, 0, -0.7], [21, 6, -0.3], [9, 11, 0.8]];

/**
 * Trefoldighetskirken (Alexis de Chateauneuf and Wilhelm von Hanno, 1858): an octagon of dull red brick with an arm on each of four sides,
 * gables with one great window each, two slim eight-sided towers beside the arm to the west, and over the middle a drum with
 * a gable on each side, a dome in eight ridged fields and a lantern of green copper.
 */
export function trefoldighet(): Church {
  const m = new Church(), G = TREFOLDIGHET.ground, H = (h: number): number => G + h, DEEP = G - 7;
  const EAVE = H(20.6), RIDGE = H(25.7), BELT = H(7.1);
  const land = (f: Face): number => { const [u, , v] = m.at(f, f.len / 2, 0, 0); return LAND.reduce((a, b) => (Math.hypot(a[0] - u, a[1] - v) < Math.hypot(b[0] - u, b[1] - v) ? a : b))[2]; };
  const foot = (f: Face): void => { m.slab('stone', f, -0.1, f.len + 0.1, DEEP, H(land(f) + 0.9), 0, 0.22, STONE); m.slab('stone', f, 0, f.len, BELT, BELT + 0.22, 0, 0.14, DARK); };
  const eave = (f: Face, y: number): void => { const n = Math.max(1, Math.round(f.len / 5)); for (let i = 0; i < n; i++) m.panel('decal', f, (i / n) * f.len, ((i + 1) / n) * f.len, y - 0.95, y - 0.35, 0.03, '#ffffff', 1, MARK.frieze); m.slab('brick', f, 0, f.len, y - 0.35, y, 0, 0.26, DARK, 1, false); };
  const wall = (f: Face, y: number): void => { m.panel('brick', f, 0, f.len, DEEP, y, 0, BRICK); foot(f); eave(f, y); };
  /** Small pointed windows in a row under the belt. */
  const low = (f: Face, xs: number[]): void => { for (const x of xs) m.window(f, x, 0.8, H(2.6), H(5.5), PANE.one, DARK, CAP, 0.2, 0.08); };

  // The octagon: a wall in each corner between two arms, with a tall window of two lights.
  const N = 14.5, S = -14.7, corners: [P2, P2][] = [[[12.5, 7.3], [5, N]], [[-9.4, N], [-16.6, 7.2]], [[-16.6, -7.4], [-9, S]], [[5.5, S], [12.5, -7.4]]];
  corners.forEach(([a, b], i) => { const f = face(a, b), x = f.len / 2; wall(f, EAVE); m.window(f, x, 2.1, H(8.6), H(17.6), PANE.two, DARK, CAP, 0.3, 0.14); if (i === 1 || i === 2) low(f, [x - 2.7, x, x + 2.7]); });
  // The arms: `a` and `b` are the corners of the gable, from left to right, and `ca`, `cb` where its sides meet the octagon.
  const arm = (a: P2, b: P2, ca: P2, cb: P2, west = false): void => {
    const f = face(a, b), x = f.len / 2, L = f.len;
    m.panel('brick', f, 0, L, DEEP, EAVE, 0, BRICK); m.shape('brick', f, [[0, EAVE], [L, EAVE], [x, RIDGE + 0.4]], 0, BRICK); foot(f);
    m.rake('stone', f, [-0.1, EAVE - 0.1], [x, RIDGE + 0.45], 0.3, -0.5, 0.18, CAP); m.rake('stone', f, [x, RIDGE + 0.45], [L + 0.1, EAVE - 0.1], 0.3, -0.5, 0.18, CAP);
    const back = face(b, a); m.shape('brick', ahead(back, -0.5), [[0, EAVE], [L, EAVE], [x, RIDGE + 0.4]], 0, BRICK);
    // The finial: a stem and a flower of stone.
    const t = m.at(f, x, 0, -0.15); m.post(t[0], t[2], RIDGE + 0.6, RIDGE + 1.7, 0.13, CAP); m.egg([t[0], RIDGE + 1.5, t[2]], [0.42, 0.22, 0.42], CAP); m.egg([t[0], RIDGE + 1.9, t[2]], [0.2, 0.26, 0.2], CAP);
    m.window(f, x, 4.3, H(west ? 9.4 : 8.3), H(19.4), PANE.three, DARK, CAP, 0.45, 0.2); m.shape('brick', f, disc(x, H(22.4), 0.85, 16), 0.09, DARK); m.shape('stone', f, disc(x, H(22.4), 0.55, 14), 0.12, IRON);
    if (west) { // the main door, under a gable of its own
      const y = H(-1); m.lancet(f, x, 2.7, y, H(4.6), PANE.oak, 0.03, 0.85); for (let k = 0; k < 4; k++) m.hood('brick', f, x, 2.7 + k * 0.6, y - 2.5, H(4.6 + k * 0.52), 0.31, 0.2 + k * 0.2, k % 2 ? BRICK : DARK);
      for (let k = 0; k < 6; k++) m.bar(f, x - 2.7 - k * 0.2, x + 2.7 + k * 0.2, DEEP, y - k * 0.17, 0.1, 1.3 + k * 0.36, '#a39a90', 1 - k * 0.015);
      for (const s of [-1, 1]) m.window(f, x + s * 4.6, 0.8, H(2.2), H(5.5), PANE.one, DARK, CAP, 0.2, 0.08);
    } else low(f, [x - 3.1, x, x + 3.1]);
    for (const e of [0.62, L - 0.62]) m.buttress('brick', f, e, 1.24, DEEP, H(8), H(15.6), 1.15, 0.65, BRICK, CAP);
    for (const [s, k] of [[face(ca, a), 0], [face(b, cb), 1]] as const) {
      wall(s, EAVE); const near = k ? 0.6 : s.len - 0.6; m.buttress('brick', s, near, 1.2, DEEP, H(8), H(15.6), 1, 0.55, BRICK, CAP); const c = k ? s.len / 2 + 0.7 : s.len / 2 - 0.7;
      m.window(s, c, 1.25, H(8.8), H(17.4), PANE.one, DARK, CAP, 0.26, 0.12);
      if (west) { const d = land(s) + 0.4; m.lancet(s, c, 2, H(d), H(1.7), PANE.oak, 0.03, 0.85); m.shape('stone', s, disc(c, H(2.9), 0.8, 18), 0.05, IRON); m.panel('glass', s, c - 0.7, c + 0.7, H(2.2), H(3.6), 0.07, '#ffffff', 1, PANE.rose); for (let j = 0; j < 3; j++) m.hood('brick', s, c, 2.5 + j * 0.56, H(d - 1), H(4.6 + j * 0.45), 0.29, 0.14 + j * 0.14, j % 2 ? BRICK : DARK); m.bar(s, c - 1.9, c + 1.9, DEEP, H(d), 0, 1.4, '#a39a90'); }
    }
    // Its roof runs in under the drum.
    const mid: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = (p: P2): P2 => { const g = m.at(f, 0, 0, -16); const d: P2 = [g[0] - a[0], g[2] - a[1]]; return [p[0] + d[0], p[1] + d[1]]; }, o = (p: P2, s: number): P2 => [p[0] + f.du * 0.4 * s, p[1] + f.dv * 0.4 * s];
    m.slope(up(o(q(a), -1), EAVE), up(o(a, -1), EAVE), up(mid, RIDGE), up(q(mid), RIDGE), SLATE); m.slope(up(o(b, 1), EAVE), up(o(q(b), 1), EAVE), up(q(mid), RIDGE), up(mid, RIDGE), SLATE, 0.95);
  };
  arm([5, 20.5], [-9.4, 20.5], [5, N], [-9.4, N]); arm([-9, -20.7], [5.5, -20.7], [-9, S], [5.5, S]); arm([-27.6, 7], [-27.6, -7.5], [-16.6, 7], [-16.6, -7.5], true);
  // To the east the arm ends in three sides, under a hipped roof, with a chimney.
  const E: Plan = [[12.5, -7.3], [18.9, -7.3], [23.6, -3.5], [23.6, 3.5], [18.9, 7.3], [12.5, 7.3]], top: P2 = [17.4, 0], over = grow(E, 0.35);
  walls(E).slice(0, 5).forEach((f, i) => { wall(f, EAVE); const x = f.len / 2 + (i === 0 ? 1 : i === 4 ? -1 : 0); m.window(f, x, 1.45, H(8.8), H(18), PANE.one, DARK, CAP, 0.26, 0.12); if (i > 0 && i < 4) low(f, [x]); if (i > 0) m.buttress('brick', f, 0.4, 0.8, DEEP, H(8), H(15.6), 1.4, 0.7, BRICK, CAP); });
  over.slice(0, 5).forEach((a, i) => { const b = over[i + 1], c: P2 = i === 0 || i === 4 ? [4, 0] : top; if (i === 0) m.slope(up([4, a[1]], EAVE), up(b, EAVE), up(top, RIDGE), up(c, RIDGE), SLATE); else if (i === 4) m.slope(up(a, EAVE), up([4, b[1]], EAVE), up(c, RIDGE), up(top, RIDGE), SLATE); else m.slope(up(a, EAVE), up(b, EAVE), up(c, RIDGE), up(c, RIDGE), SLATE, 0.92 + i * 0.03); });
  m.post(top[0], top[1], RIDGE - 0.1, RIDGE + 2.6, 0.05, IRON); m.egg([top[0], RIDGE + 1.6, top[1]], [0.5, 0.12, 0.5], IRON); m.crate('brick', face([19.6, 6], [21, 6]), 0, 1.4, EAVE - 0.4, H(25.6), -1.3, 0, BRICK); m.crate('stone', face([19.5, 5.9], [21.1, 5.9]), 0, 1.6, H(25.6), H(25.85), -1.5, 0, CAP);
  // Low vestries in the corners beside it.
  for (const p of [[[12.5, 7.3], [18.9, 7.3], [20.2, 10.4], [18.9, 13.8], [12.6, 13.8], [9.4, 10.5]], [[10.5, -9.5], [12.6, -11.4], [19.3, -11.4], [20.1, -8.2], [18.9, -7.3], [12.5, -7.4]]] as Plan[]) {
    if (area(p) < 0) p.reverse(); const y = H(6.7), c: P2 = [p.reduce((s, q) => s + q[0], 0) / 6, p.reduce((s, q) => s + q[1], 0) / 6];
    for (const f of walls(p)) { m.panel('brick', f, 0, f.len, DEEP, y, 0, BRICK); m.slab('stone', f, 0, f.len, DEEP, H(1.3), 0, 0.18, STONE); eave(f, y); const n = Math.floor(f.len / 2.1); for (let i = 0; i < n; i++) m.window(f, ((i + 0.5) / n) * f.len, 0.75, H(2.4), H(5), PANE.one, DARK, CAP, 0.18, 0.08); }
    m.spire(grow(p, 0.3), y, H(8.8), SLATE, c);
  }

  // The roof between the arms up to the drum, and the drum with a gable on each side.
  const R = 10.6, oct = (r: number, c = C): Plan => ngon(c[0], c[1], r / Math.cos(Math.PI / 8), 8, Math.PI / 8), D = oct(R), LIP = H(27.4), PEAK = H(33);
  m.loft([[12.9, -7.4], [12.9, 7.4], [5, N + 0.4], [-9.4, N + 0.4], [-17, 7.2], [-17, -7.4], [-9, S - 0.4], [5.5, S - 0.4]], EAVE, oct(R + 0.1), H(23.8), SLATE);
  walls(D).forEach((f, i) => {
    const x = f.len / 2, L = f.len; m.panel('brick', f, 0, L, EAVE, LIP, 0, BRICK); m.slab('stone', f, 0, L, H(26.7), H(26.95), 0, 0.16, DARK); m.shape('brick', f, [[0, LIP], [L, LIP], [x, PEAK]], 0, BRICK);
    for (const s of [-1, 1]) m.window(f, x + s * 0.95, 0.95, H(27.5), H(30.2), PANE.one, DARK, CAP, 0.18, 0.09); m.shape('stone', f, disc(x, H(31.15), 0.5, 16), 0.06, PALE); m.archivolt('brick', f, x, H(31.15), 0.5, 0.14, 0.09, DARK);
    m.rake('stone', f, [0, LIP], [x, PEAK], 0.26, -0.3, 0.2, CAP); m.rake('stone', f, [x, PEAK], [L, LIP], 0.26, -0.3, 0.2, CAP); const t = m.at(f, x, 0, -0.05); m.egg([t[0], PEAK + 0.55, t[2]], [0.24, 0.4, 0.24], CAP);
    // The gable's own little roof, back to the dome, and a pier with a cap on the corner.
    const p = (a: number, y: number, o: number): Point => m.at(f, a, y, o); m.quad('top', p(0, LIP, 0), p(x, PEAK, 0), p(x, PEAK, -1.6), p(0, LIP, -1.6), LEAD, [0, 0, 1, 1], 0.9); m.quad('top', p(x, PEAK, 0), p(L, LIP, 0), p(L, LIP, -1.6), p(x, PEAK, -1.6), LEAD, [0, 0, 1, 1]);
    const [u, v] = D[i], g = ngon(u, v, 0.62, 4, (i * Math.PI) / 4 + Math.PI / 8 + Math.PI / 4); for (const w of walls(g)) m.panel('brick', w, 0, w.len, H(22), H(29.4), 0, BRICK, 0.95); m.belt(g, H(29.3), H(29.55), 0.12, CAP); m.spire(grow(g, 0.05), H(29.55), H(30.7), CAP);
  });
  const rings = Array.from({ length: 9 }, (_, i): [r: number, y: number] => { const a = (i / 8) * 1.42; return [10.3 * Math.cos(a), H(28.4) + 13.1 * Math.sin(a)]; }), metal = (p: Plan, y0: number, q: Plan, y1: number, css: string): void => p.forEach((a, i) => { const j = (i + 1) % p.length; m.quad('top', up(a, y0), up(p[j], y0), up(q[j], y1), up(q[i], y1), css, [0, 0, 1, 1], 0.94 + (i % 2) * 0.06); });
  metal(D, LIP, oct(10.3), H(28.4), LEAD); for (let i = 0; i < 8; i++) metal(oct(rings[i][0]), rings[i][1], oct(rings[i + 1][0]), rings[i + 1][1], LEAD);
  for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + (k * Math.PI) / 4, w = 1 / Math.cos(Math.PI / 8); m.tube(rings.map(([r, y]) => ({ p: [C[0] + Math.cos(a) * r * w, y, C[1] + Math.sin(a) * r * w] as Point, r: 0.13 })), LEAD, 4, 0, 0.8); } // the ridges
  // The lantern: eight posts under a ring of small gables, and a tall point.
  const Y = H(41), eight = (r: number): Plan => oct(r); metal(eight(1.85), Y - 0.6, eight(1.6), Y + 0.7, COPPER); m.cap(eight(1.6), Y + 0.7, COPPER, 0.8);
  for (const [u, v] of eight(1.2)) m.post(u, v, Y + 0.7, Y + 3.9, 0.16, COPPER); m.loft(eight(0.55), Y + 0.7, eight(0.55), Y + 3.9, '#3c4a45', false); m.belt(eight(1.2), Y + 3.7, Y + 4, 0.2, COPPER);
  for (const f of walls(eight(1.35))) { m.shape('stone', f, [[0, Y + 4], [f.len, Y + 4], [f.len / 2, Y + 5.1]], 0, COPPER, 0.9); m.rod(m.at(f, 0, Y + 4, 0), m.at(f, 0, Y + 3.7, 0.75), 0.07, COPPER); }
  metal(eight(1.15), Y + 4, eight(0.1), Y + 10.4, COPPER); m.post(C[0], C[1], Y + 10.2, Y + 12.2, 0.05, IRON); m.egg([C[0], Y + 10.7, C[1]], [0.28, 0.28, 0.28], '#b08c3c'); m.crate('stone', face([C[0] - 0.5, 0], [C[0] + 0.5, 0]), 0, 1, Y + 11.6, Y + 11.8, -0.03, 0.03, IRON);

  // The two towers beside the front: plain shafts with slits for the stair, an open storey for the bells, eight gables and a point.
  for (const c of [[-18.8, 9.1], [-19, -9.7]] as P2[]) {
    const at = (r: number): Plan => oct(r, c), T = H(25.2), B = H(30.4); // the storey of the bells is between these
    for (const [i, f] of walls(at(2.75)).entries()) { m.panel('brick', f, 0, f.len, DEEP, BELT, 0, BRICK); m.slab('stone', f, 0, f.len, DEEP, H(land(f) + 0.9), 0, 0.2, STONE); if (i % 2) for (const y of [1.5, 9, 14, 19.5]) m.lancet(ahead(walls(at(y > 7 ? 2.55 : 2.75))[i], 0), f.len / 2, 0.42, H(y), H(y + 1.7), PANE.dark, 0.03); }
    m.loft(at(2.75), BELT, at(2.55), BELT + 0.5, CAP, false); for (const f of walls(at(2.55))) m.panel('brick', f, 0, f.len, BELT, T, 0, BRICK); m.belt(at(2.55), H(23.6), H(23.9), 0.16, DARK); m.loft(at(2.55), T - 0.5, at(2.8), T, CAP, false);
    for (const f of walls(at(2.75))) {
      const x = f.len / 2; m.panel('brick', f, 0, f.len, T, B, 0, BRICK); m.lancet(f, x, 1.15, T + 0.7, B - 0.7, PANE.dark, 0.03); m.hood('brick', f, x, 1.15, T + 0.7, B - 0.7, 0.2, 0.12, DARK); m.slab('stone', f, x - 0.75, x + 0.75, T + 0.5, T + 0.7, 0, 0.16, CAP); m.shape('stone', f, disc(x, B - 0.55, 0.3, 12), 0.13, PALE);
      m.shape('brick', f, [[0, B], [f.len, B], [x, B + 1.9]], 0.02, BRICK); m.rake('stone', f, [-0.05, B], [x, B + 1.9], 0.2, -0.15, 0.22, CAP); m.rake('stone', f, [x, B + 1.9], [f.len + 0.05, B], 0.2, -0.15, 0.22, CAP); m.rod(m.at(f, 0, B + 0.1, 0), m.at(f, 0, B - 0.1, 0.8), 0.09, LEAD);
    }
    metal(at(2.7), B, at(0.08), H(39), LEAD); m.post(c[0], c[1], H(38.8), H(40.8), 0.05, IRON); m.egg([c[0], H(39.3), c[1]], [0.2, 0.2, 0.2], IRON); m.crate('stone', face([c[0] - 0.45, c[1]], [c[0] + 0.45, c[1]]), 0, 0.9, H(40.1), H(40.25), -0.03, 0.03, IRON);
    m.prism(at(2.75), DEEP, H(31));
  }
  m.prism([[12.5, -7.3], [12.5, 7.3], [5, N], [-9.4, N], [-16.6, 7.2], [-16.6, -7.4], [-9, S], [5.5, S]], DEEP, H(22)); m.block([-9.4, S, 5.5, N], DEEP, H(22)); m.prism(D, H(20), H(33));
  m.block([-9.4, 14, 5, 20.5], DEEP, H(23)); m.block([-9, -20.7, 5.5, -14], DEEP, H(23)); m.block([-27.6, -7.5, -16, 7], DEEP, H(23)); m.prism(E, DEEP, H(23)); m.block([10, -11.4, 19.5, 13.8], DEEP, H(7));
  return m;
}
