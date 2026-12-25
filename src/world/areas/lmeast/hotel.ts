import type { Cell, Face, Point } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ahead, type P2 } from '../stortorvet/kit';
import { HOTEL } from './plan';
import { PANE } from './textures';

const SAND = '#e2c692', LIGHT = '#ead8b0', JOINT = '#b99c6e', CREAM = '#e6dbbf', PANEL = '#a5a7a4', METAL = '#7d8387', DARK = '#2e3234', EDGE = '#44494b', ROOF = '#767a7c';
const P0: Cell = [0.3, 0.4, 0.3, 0.4];
/** The ends of the two wings along u, and the storeys: the lowest of six over the glazed base, and how high each is. */
const S = -63.1, N = 10, FIRST = 7.9, STOREY = 3.3, TOP = 27.7, CORNICE = 29;

/**
 * The hotel by the opera and the central station: two long wings of yellow sandstone on a base of glass and pillars, balconies on both sides of a round tower at each
 * end towards the water, a taller shaft with three dark strips between the wings, and west of them a lower house with a rounded end. The fronts to the
 * south, east and west have photographs; the end to the north and the yard between the wings are guesses from the laser's heights. It has no name on it.
 */
export function hotel(): Church {
  const m = new Church(), G = HOTEL.ground, H = (h: number): number => G + h, DEEP = G - 6, at = (u: number, y: number, v: number): Point => [u, H(y), v];
  const plain = (f: Face, x0: number, x1: number, y0: number, y1: number, css: string, out = 0, k = 1): void => m.panel('stone', f, x0, x1, y0, y1, out, css, k, P0);
  /** Dark glass in storeys, set back under what stands over it. */
  const glazed = (f: Face, x0: number, x1: number, y0: number, y1: number, wide = 1.9): void => { m.bays(f, x0, x1, H(y0), H(y1), wide, PANE.curtain, 0, 0.5); m.slab('stone', f, x0, x1, H(y0) - 0.06, H(y0) + 0.06, 0, 0.06, EDGE, 1, false); };
  const pillar = (f: Face, x: number, y1: number, out: number, r = 0.34): void => { const p = m.at(f, x, 0, out); m.tube([{ p: [p[0], DEEP, p[2]], r }, { p: [p[0], H(y1), p[2]], r }], CREAM, 10); };
  /** A tower with round corners that stands out from an end of a wing, and a strip of glass up its front. `s` is the way it faces along u. */
  const tower = (mid: number, half: number, s: -1 | 1, from: number, out: number, y1: number): void => {
    const r = 1.9, arc = (c: P2, a0: number): P2[] => Array.from({ length: 6 }, (_, i): P2 => { const a = a0 + (i / 5) * (Math.PI / 2); return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });
    const line: P2[] = s < 0 ? [[from, mid + half], ...arc([out + r, mid + half - r], Math.PI / 2), ...arc([out + r, mid - half + r], Math.PI), [from, mid - half]] : [[from, mid - half], ...arc([out - r, mid - half + r], -Math.PI / 2), ...arc([out - r, mid + half - r], 0), [from, mid + half]];
    for (let i = 0; i + 1 < line.length; i++) { const f = face(line[i], line[i + 1]); if (f.len > 0.01) plain(f, 0, f.len, DEEP, H(y1), CREAM); }
    const f = face(line[6], line[7]), c = f.len / 2, n = 17; for (let i = 0; i < n; i++) m.panel('glass', f, c - 0.62, c + 0.62, H(1 + ((y1 - 1.2) * i) / n), H(1 + ((y1 - 1.2) * (i + 1)) / n), 0.03, '#ffffff', 0.9, PANE.sky);
    for (const e of [c - 0.7, c + 0.62]) m.slab('stone', f, e, e + 0.08, H(1), H(y1 - 0.2), 0, 0.07, METAL, 1, false); m.cap(line, H(y1), ROOF); m.prism(line, DEEP, H(y1));
  };
  /** A long side: two parts with a dark slot between them, windows two by two above one another with a grey panel between, and one wide window in the middle of each storey. */
  const side = (f: Face, base: boolean): void => {
    const L = f.len, x = (s: number): number => (f.du > 0 ? s : L - s), MID = 36;
    for (const [a, b] of [[0, MID - 0.8], [MID + 0.8, L]]) for (let k = 0; k < 3; k++) {
      const y = FIRST + k * 2 * STOREY, holes = [2.9, 6.1, 9.6, 12.8, 25.4, 28.6, 32.1].map((s) => ({ x: x(a + s), w: 1.9, y0: H(y + 0.9), y1: H(y + 6), depth: 0.2, fill: PANE.pair }));
      m.wall('stone', f, Math.min(x(a), x(b)), Math.max(x(a), x(b)), H(k ? y : y - 0.3), H(k < 2 ? y + 2 * STOREY : TOP), SAND, [...holes, ...[0, 1].map((j) => ({ x: x(a + 19.1), w: 7.2, y0: H(y + 0.95 + j * STOREY), y1: H(y + 2.65 + j * STOREY), depth: 0.2, fill: PANE.ribbon }))]);
      if (k) m.slab('stone', f, Math.min(x(a), x(b)), Math.max(x(a), x(b)), H(y - 0.06), H(y + 0.06), 0, 0.07, JOINT, 1, false);
    }
    plain(f, x(MID) - 0.8, x(MID) + 0.8, H(FIRST - 0.3), H(TOP), DARK, -0.5); for (const s of [-0.8, 0.8]) { const p = x(MID) + s; m.slab('stone', f, p - 0.02, p + 0.02, H(FIRST - 0.3), H(TOP), -0.5, 0, DARK, 0.8, false); }
    m.slab('stone', f, -0.3, L + 0.3, H(TOP), H(CORNICE), 0, 0.35, LIGHT); m.slab('stone', f, -0.3, L + 0.3, H(TOP - 0.12), H(TOP), 0, 0.5, METAL, 1, false);
    if (!base) return;
    const back = ahead(f, -1.5); glazed(back, 0, L, 4, FIRST - 0.3); m.slab('stone', back, 0, L, H(3.2), H(4), 0, 1.5, CREAM, 0.95); glazed(back, 0, L, -0.4, 3.2); plain(back, 0, L, DEEP, H(-0.4), DARK);
    m.quad('stone', m.at(back, 0, H(FIRST - 0.3), 0), m.at(back, L, H(FIRST - 0.3), 0), m.at(f, L, H(FIRST - 0.3), 0), m.at(f, 0, H(FIRST - 0.3), 0), METAL, P0, 0.7); for (let i = 0; i <= 12; i++) pillar(f, 0.4 + (i / 12) * (L - 0.8), FIRST - 0.3, -0.36);
  };

  for (const [v0, v1] of [[8, 24.4], [-22.2, -5.2]]) {
    const west = v0 > 0, out = west ? face([N, v1], [S, v1]) : face([S, v0], [N, v0]), inner = west ? face([S, v0], [N, v0]) : face([N, v1], [S, v1]), mid = west ? 16.4 : -14; side(out, true); side(inner, false);
    // The end towards the opera: balconies in front of glass, between a pillar at the corner and the tower.
    const f = face([S, v1], [S, v0]), L = f.len, c = v1 - mid, back = ahead(f, -2.2), HALF = 4;
    for (let k = 0; k < 6; k++) { const y = FIRST + k * STOREY; m.bays(back, 0, L, H(y), H(y + STOREY), 1.7, PANE.curtain, 0, 0.62); }
    m.bays(back, 0, L, H(4), H(FIRST), 1.7, PANE.curtain, 0, 0.6); glazed(back, 0, L, -1.8, 3.2, 1.7); plain(back, 0, L, DEEP, H(-1.8), DARK); m.crate('stone', f, 0, L, H(3.2), H(4), -2.2, 0, CREAM);
    for (const [a, b] of [[0.6, c - HALF + 0.05], [c + HALF - 0.05, L - 0.6]]) for (let k = 0; k < 6; k++) {
      const y = FIRST + 0.15 + k * STOREY; m.crate('stone', f, a, b, H(y - 0.2), H(y), -2.2, -0.02, EDGE); m.slab('stone', f, a + 0.05, b - 0.05, H(y + 0.02), H(y + 0.12), -0.1, 0.02, EDGE, 1, false); m.slab('stone', f, a + 0.12, b - 0.12, H(y + 0.16), H(y + 1.02), -0.08, 0, LIGHT, 1.03, false); m.slab('stone', f, a + 0.05, b - 0.05, H(y + 1.06), H(y + 1.13), -0.1, 0.02, EDGE, 1, false);
    }
    for (const x of [0, L - 0.6]) m.crate('stone', f, x, x + 0.6, DEEP, H(TOP), -0.6, 0, CREAM);
    m.crate('stone', f, -0.3, L + 0.3, H(TOP), H(CORNICE), -2.6, 0.3, LIGHT); m.quad('stone', m.at(back, 0, H(TOP), 0), m.at(back, L, H(TOP), 0), m.at(f, L, H(TOP), 0.3), m.at(f, 0, H(TOP), 0.3), METAL, P0, 0.6);
    tower(mid, HALF, -1, S + 3, S - 0.05, TOP + 0.02);
    // The end towards the station, with a tower that stands further out.
    const g = face([N, v0], [N, v1]), M = mid - v0; m.wall('stone', g, 0, M - 3, H(0), H(TOP), SAND, [0, 1, 2].map((k) => ({ x: (M - 3.9) / 2, w: 1.9, y0: H(FIRST + 0.9 + k * 6.6), y1: H(FIRST + 6 + k * 6.6), depth: 0.2, fill: PANE.pair }))); m.wall('stone', g, M + 3, g.len, H(0), H(TOP), SAND, [0, 1, 2].map((k) => ({ x: (M + 3.9 + g.len) / 2, w: 1.9, y0: H(FIRST + 0.9 + k * 6.6), y1: H(FIRST + 6 + k * 6.6), depth: 0.2, fill: PANE.pair })));
    plain(g, 0, g.len, DEEP, H(0), DARK); m.slab('stone', g, 0, g.len, H(TOP), H(CORNICE), 0, 0.35, LIGHT); tower(mid, 3.95, 1, N - 0.4, 12.9, 31.4);
    // The roof: a low storey of grey metal set back from the edge, with a glazed room under a wide roof at the end towards the water.
    m.cap([[S, v0], [N, v0], [N, v1], [S, v1]], H(CORNICE - 0.15), ROOF); const a = v0 + 3.1, b = v1 - 3.1, Q: Plan = [[-50, a], [2, a], [2, b], [-50, b]], K: Plan = [[-57.5, a], [-50, a], [-50, b], [-57.5, b]];
    for (const w of walls(Q)) { plain(w, 0, w.len, H(CORNICE - 0.2), H(33), METAL); for (let x = 1.5; x < w.len; x += 1.5) m.slab('stone', w, x - 0.03, x + 0.03, H(CORNICE), H(33), 0, 0.05, METAL, 0.8, false); if (w.len > 20) for (const x of [6, 14, 30]) m.bays(w, w.du > 0 ? x : w.len - x - 6, w.du > 0 ? x + 6 : w.len - x, H(29.9), H(31.9), 1.5, PANE.curtain, 0.06, 0.7); }
    m.cap(Q, H(33), ROOF); m.belt(Q, H(32.85), H(33.1), 0.12, EDGE); for (const w of walls(K)) { m.bays(w, 0, w.len, H(CORNICE - 0.2), H(32.7), 1.5, PANE.curtain, 0, 0.75); } const lid = grow(K, 1.1); m.belt(lid, H(32.9), H(33.25), 0.01, DARK); m.cap(lid, H(33.25), EDGE); m.cap(lid, H(32.9), METAL, 0.6);
    for (const w of [ahead(f, -0.2), ...[out, inner].map((o) => ahead(o, 0.1))]) { const len = w === out ? 0 : w.len > 20 ? 14 : w.len, x0 = w.len > 20 && w.du < 0 ? w.len - len : 0; for (const y of [29.5, 29.9]) m.slab('stone', w, x0, x0 + len, H(y), H(y + 0.05), -0.03, 0.02, METAL, 1, false); for (let i = 0; i <= len / 2; i++) m.slab('stone', w, x0 + i * 2 - 0.03, x0 + i * 2 + 0.03, H(CORNICE), H(29.95), -0.03, 0.02, METAL, 1, false); }
    m.block([2, a, N, b], H(28), H(30.2)); m.cap([[2, a], [N, a], [N, b], [2, b]], H(30.2), ROOF); for (const w of walls([[2, a], [N, a], [N, b], [2, b]])) plain(w, 0, w.len, H(28), H(30.2), METAL); m.block([S, v0, N, v1], DEEP, H(31));
  }

  // The shaft between the wings, and glass on both sides of it.
  const C: Plan = [[-39, -3.2], [-27.5, -3.2], [-27.5, 6.5], [-39, 6.5]]; walls(C).forEach((f, i) => { plain(f, 0, f.len, H(0), H(36.6), CREAM, 0, i % 2 ? 1 : 0.97); if (i % 2) for (const d of [-2.5, 0, 2.5]) { const c = f.len / 2 + d; for (let k = 0; k < 13; k++) m.panel('glass', f, c - 0.5, c + 0.5, H(9.4 + k * 1.75), H(11.15 + k * 1.75), 0.03, '#ffffff', 0.6, PANE.sky); for (const e of [c - 0.6, c + 0.5]) m.slab('stone', f, e, e + 0.1, H(9.4), H(32.2), 0, 0.08, CREAM, 0.8, false); } });
  m.belt(C, H(36.2), H(37), 0.35, CREAM); m.cap(grow(C, 0.35), H(37), ROOF); m.prism(C, DEEP, H(37));
  for (const [a, b] of [[6.5, 8], [-5.2, -3.2]]) { for (const f of [face([-37, b], [-37, a]), face([-30, a], [-30, b])]) for (let k = 0; k < 7; k++) m.bays(f, 0, f.len, H(8 + k * 3.3), H(11.3 + k * 3.3), 1, PANE.curtain, 0, 0.8); m.cap([[-37, a], [-30, a], [-30, b], [-37, b]], H(31), ROOF); }
  { // the way in, under a beam from wing to wing
    const f = face([S, 8], [S, -5.2]), L = f.len, back = ahead(f, -1.6), deep = ahead(f, -7); m.crate('stone', f, 0, L, H(7.1), H(8.8), -1.6, 0.05, CREAM); m.crate('stone', f, 0, L, H(3.2), H(4), -7, 0.02, CREAM); m.bays(back, 0, L, H(4), H(7.1), 1.65, PANE.curtain, 0, 0.75); m.slab('stone', f, 0.3, L - 0.3, H(5), H(5.06), -0.1, -0.04, METAL, 1, false); for (let i = 0; i < 9; i++) m.slab('stone', f, 0.4 + (i * (L - 0.8)) / 8, 0.45 + (i * (L - 0.8)) / 8, H(4), H(5.05), -0.1, -0.04, METAL, 1, false);
    m.quad('stone', m.at(deep, 0, H(3.2), 0), m.at(deep, L, H(3.2), 0), m.at(f, L, H(3.2), 0), m.at(f, 0, H(3.2), 0), PANEL, P0, 0.7); glazed(deep, 0, L, -1.9, 3.2, 1.65); plain(deep, 0, L, DEEP, H(-1.9), DARK); m.panel('glass', deep, L / 2 - 1.6, L / 2 + 1.6, H(-2.1), H(1.2), 0.1, '#ffffff', 1, PANE.front); for (const x of [0.35, 4.5, L - 4.5, L - 0.35]) pillar(f, x, 7.1, -0.36);
    m.cap([[S, -5.2], [-39, -5.2], [-39, 8], [S, 8]], H(8.8), ROOF); m.block([S + 7, -5.2, -39, 8], DEEP, H(8.8)); for (const x of [0.4, L / 3, (L * 2) / 3, L - 2.4]) m.crate('stone', ahead(f, -0.8), x, x + 2, H(8.8), H(9.4), -0.7, 0, '#5d7a45');
  }
  // The yard towards the station, under a roof of glass.
  for (const s of [-1, 1]) { const e = s < 0 ? -5.2 : 8, q = (u: number, y: number, v: number): Point => at(u, y, v); for (let i = 0; i < 11; i++) { const a = -27.5 + i * 3.1, b = a + 3.1, A = [q(a, 13, e), q(b, 13, e), q(b, 15, 1.4), q(a, 15, 1.4)]; m.quad('glass', ...((s < 0 ? A : [A[1], A[0], A[3], A[2]]) as [Point, Point, Point, Point]), '#ffffff', PANE.curtain, 0.9); m.rod(A[0], A[3], 0.07, METAL); } }
  { const g = face([6.6, -5.2], [6.6, 8]); for (let k = 0; k < 4; k++) m.bays(g, 0, g.len, H(k * 3.25), H((k + 1) * 3.25), 1.65, PANE.curtain, 0, 0.8); m.shape('stone', g, [[0, H(13)], [g.len, H(13)], [6.6, H(15)]], 0, METAL); m.crate('stone', g, 0, g.len, H(4.2), H(5), 0, 3.4, CREAM); m.block([-27.5, -5.2, 6.6, 8], DEEP, H(13)); }

  // The lower house to the west, its end rounded: sandstone over a base of glass, and a storey set back under a wide roof.
  const W: Plan = [[-25.8, 55.1], [-54, 51.1], [-55.8, 50.4], [-56.9, 49.3], [-57.3, 48], [-57.2, 38.6], [-56.7, 37.3], [-55.6, 36.3], [-54, 35.8], [-25.8, 31.9]], under = grow(W, -1.2), FLOOR = 4.2, CUT = 9.5;
  walls(W).forEach((f, i) => {
    const L = f.len, long = i === 0 || i === 8, x0 = i === 8 ? 0.8 : CUT, x1 = i === 8 ? L - CUT : L - 0.8, n = 4, w = (x1 - x0) / n;
    if (long) { m.wall('stone', f, 0, L, H(FLOOR), H(12.5), SAND, [0, 1].flatMap((k) => Array.from({ length: n }, (_, j) => ({ x: x0 + (j + 0.5) * w, w: w - 0.12, y0: H(5.6 + k * 3.7), y1: H(7.5 + k * 3.7), depth: 0.25, fill: PANE.ribbon })))); const a = i === 8 ? L - CUT + 1 : 0, b = i === 8 ? L : CUT - 1; m.wall('stone', f, a, b, DEEP, H(FLOOR), SAND); for (const e of [a, b]) m.slab('stone', f, e - 0.02, e + 0.02, DEEP, H(FLOOR), -1.3, 0, SAND, 0.9, false); }
    else if (i === 4) { m.wall('stone', f, 0, L, H(FLOOR), H(12.5), SAND, [{ x: L / 2, w: 6.6, y0: H(5.2), y1: H(11.6), depth: 0.3, fill: PANE.dark }]); for (const k of [0, 1]) { m.bays(ahead(f, -0.24), L / 2 - 3.2, L / 2 + 3.2, H(5.3 + k * 3.3), H(8.1 + k * 3.3), 1.6, PANE.room, 0, 0.95); m.slab('stone', f, L / 2 - 3.2, L / 2 + 3.2, H(5.25 + k * 3.3), H(5.35 + k * 3.3), -0.24, -0.05, EDGE, 1, false); } }
    else m.wall('stone', f, 0, L, H(i === 9 ? -1 : FLOOR), H(12.5), SAND); if (i === 9) m.wall('stone', f, 0, L, DEEP, H(-1), SAND);
    m.slab('stone', f, 0, L, H(12.35), H(12.55), 0, 0.12, LIGHT, 1, false); m.slab('stone', f, 0, L, H(13.2), H(13.26), -0.1, -0.04, EDGE, 1, false); for (let j = 0; j < L / 2; j++) m.slab('stone', f, j * 2, j * 2 + 0.05, H(12.5), H(13.2), -0.1, -0.04, EDGE, 1, false);
    if (long) for (let j = 0; j < 4; j++) pillar(f, i === 8 ? 2 + j * 5.4 : L - 2 - j * 5.4, FLOOR, -0.45); if (i === 2 || i === 6) pillar(f, L / 2, FLOOR, -0.45);
  });
  walls(under).forEach((f, i) => { if (i === 9) { plain(f, 0, f.len, H(12), H(15), METAL); return; } const wide = Math.min(1.7, f.len); m.bays(f, 0, f.len, H(0.9), H(FLOOR), wide, PANE.curtain, 0, 0.6); m.bays(f, 0, f.len, H(-2.4), H(0.9), wide, PANE.curtain, 0, 0.6); plain(f, 0, f.len, DEEP, H(-2.4), DARK); m.bays(f, 0, f.len, H(12.5), H(15), wide, PANE.curtain, 0, 0.8); });
  m.cap(W, H(FLOOR), '#7a6a55', 0.7); m.cap(W, H(12.5), ROOF); const lid = grow(W, 0.45); m.belt(lid, H(14.95), H(15.4), 0.01, EDGE); m.cap(lid, H(14.95), '#7b5a41', 0.8); m.cap(lid, H(15.4), ROOF);
  { const Q: Plan = [[-48, 40.6], [-32, 40.6], [-32, 47], [-48, 47]]; for (const w of walls(Q)) plain(w, 0, w.len, H(15.3), H(17.9), METAL); m.cap(Q, H(17.9), ROOF); }
  m.prism(under, DEEP, H(FLOOR)); m.prism(W, H(FLOOR), H(15.4));
  return m;
}
