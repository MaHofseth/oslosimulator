import type { Face, Point, Spot } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { ahead, disc } from '../stortorvet/kit';
import { WINDOW } from '../stortorvet/textures';
import { Church } from './kit';
import { RIS } from './plan';

const WHITE = '#f0eee8', SHADE = '#dcd8cf', TRIM = '#a98877', DARKER = '#8f7164', SHINGLE = '#b49c89', COPPER = '#8fcdb6', IRON = '#2a2826', DOOR = '#9c4f36';

/**
 * Ris kirke (Carl Berner, 1932): whitewashed walls with sills and cornices of brownish-red stone, a steep roof, and a square tower beside the
 * front with a passage right through its foot and a copper figure with a cross on top. Front and tower are from photographs; the long sides, the
 * choir and its two wings have the survey's walls and roofs, and windows like those of the front.
 */
export function ris(): Church {
  const m = new Church(true), G = RIS.ground, DEEP = G - 3.5, H = (h: number): number => G + h, up = (u: number, y: number, v: number): Point => [u, y, v];
  const W = 8.9, END = 36.2, EAVES = H(9.5), RIDGE = H(20.3);
  const wall = (f: Face, y0: number, y1: number, k = 1): void => m.panel('stone', f, 0, f.len, y0, y1, 0, WHITE, k), foot = (f: Face, x0 = 0, x1 = f.len, top = 0.45): void => m.slab('stone', f, x0, x1, DEEP, H(top), 0, 0.1, TRIM, 0.95), LOW = -0.95; // the ground behind lies lower
  const sill = (f: Face, x0: number, x1: number, y: number, h = 0.28, out = 0.16): void => m.slab('stone', f, x0, x1, y - h, y, 0, out, TRIM);
  /** A round-headed window with bars, in a wall of plaster. */
  const light = (f: Face, x: number, w: number, y0: number, y1: number, own = true): void => {
    m.blind('stone', f, x, w, y0, y1, WINDOW.lead, SHADE, 0.13); for (let y = y0 + 0.7; y < y1 - w / 2; y += 0.7) m.slab('stone', f, x - w / 2, x + w / 2, y - 0.025, y + 0.025, 0, 0.05, IRON, 1, false); if (own) sill(f, x - w / 2 - 0.28, x + w / 2 + 0.28, y0);
  };
  /** The same shape without glass: a niche in the wall. */
  const niche = (f: Face, x: number, w: number, y0: number, y1: number): void => { const r = w / 2; m.shape('stone', f, [[x - r, y0], [x + r, y0], ...Array.from({ length: 9 }, (_, i): Spot => [x + Math.cos((i / 8) * Math.PI) * r, y1 - r + Math.sin((i / 8) * Math.PI) * r])], 0.02, '#c9c5bb'); };
  const gutter = (f: Face, y: number, x0 = 0, x1 = f.len): void => m.slab('stone', f, x0, x1, y - 0.3, y, 0, 0.28, DARKER, 1, false);

  // The nave under its steep roof, and the gable of the front.
  const right = face([0, -W], [END, -W]), left = face([END, W], [10.3, W]), front = face([0, W], [0, -W]), back = face([END, -W], [END, W]);
  for (const f of [right, left]) { wall(f, DEEP, EAVES); gutter(f, EAVES); for (let k = 0; k < 4; k++) { const [a, b] = [(k * f.len) / 4, ((k + 1) * f.len) / 4], u = (f === right ? a : 36.2 - b) / 36.2; foot(f, a, b, 0.45 - 0.75 * u); } }
  for (let i = 0; i < 7; i++) light(right, 3.2 + i * 4.95, 1.35, H(2.8), H(7.4)); for (let i = 0; i < 5; i++) light(left, 2.8 + i * 4.95, 1.35, H(2.8), H(7.4));
  m.slope(up(-0.25, EAVES - 0.35, -W - 0.3), up(END + 0.2, EAVES - 0.35, -W - 0.3), up(END + 0.2, RIDGE, 0), up(-0.25, RIDGE, 0), SHINGLE); m.slope(up(END + 0.2, EAVES - 0.35, W + 0.3), up(-0.25, EAVES - 0.35, W + 0.3), up(-0.25, RIDGE, 0), up(END + 0.2, RIDGE, 0), SHINGLE, 0.95);
  for (const f of [front, back]) {
    wall(f, DEEP, EAVES); m.shape('stone', f, [[0, EAVES], [f.len, EAVES], [W, RIDGE]], 0, WHITE);
    m.rake('stone', f, [-0.2, EAVES - 0.45], [W, RIDGE - 0.12], 0.4, -0.3, 0.32, TRIM); m.rake('stone', f, [W, RIDGE - 0.12], [f.len + 0.2, EAVES - 0.45], 0.4, -0.3, 0.32, TRIM);
  }
  foot(front);
  { // The round window, under it three small arches on either side, of which the middle one is blind, and tall windows by the ground.
    const y = H(12.6), ring = (q: number): Spot[] => disc(W, y, q, 28); m.shape('stone', front, ring(1.95), 0.05, TRIM); m.shape('glass', front, ring(1.5), 0.08, '#5f6c76'); m.archivolt('stone', front, W, y, 1.5, 0.45, 0.16, TRIM); m.archivolt('stone', front, W, y, 1.95, 0.08, 0.1, DARKER);
    for (let i = 1; i < 14; i++) if (i % 7) { const a = (i / 14) * Math.PI * 2, r = 1.5; m.rod(m.at(front, W + Math.cos(a) * r, y + Math.sin(a) * r, 0.1), m.at(front, W + Math.cos(a) * r, y - Math.sin(a) * r, 0.1), 0.02, IRON); m.rod(m.at(front, W + Math.sin(a) * r, y + Math.cos(a) * r, 0.1), m.at(front, W - Math.sin(a) * r, y + Math.cos(a) * r, 0.1), 0.02, IRON); }
    // The lower half of the ring, which an archivolt leaves open.
    for (let i = 0; i < 14; i++) { const a = Math.PI + (i / 14) * Math.PI, b = Math.PI + ((i + 1) / 14) * Math.PI, p = (r: number, t: number, o: number): Point => m.at(front, W + Math.cos(t) * r, y + Math.sin(t) * r, o); m.quad('stone', p(1.95, a, 0.16), p(1.95, b, 0.16), p(1.5, b, 0.16), p(1.5, a, 0.16), TRIM, [0, 0, 1, 1]); m.quad('stone', p(1.95, a, 0), p(1.95, b, 0), p(1.95, b, 0.16), p(1.95, a, 0.16), TRIM, [0, 0, 1, 1], 0.7); }
  }
  for (const s of [-1, 1]) { const x = W + s * 5.2; for (const o of [-1.55, 1.55]) light(front, x + o, 0.72, H(6.7), H(8.5), false); niche(front, x, 0.8, H(6.7), H(8.6)); sill(front, x - 2.35, x + 2.35, H(6.7)); light(front, W + s * 6.3, 1.2, H(1), H(3.9)); }
  light(front, W, 1.75, H(0.95), H(4.3));

  // The tower. Corners that stand out a little up to under the bells, and the passage through its foot.
  const T: Plan = [[-0.7, 9.4], [10.3, 9.4], [10.3, 20.4], [-0.7, 20.4]], TOP = H(37), mid: Spot = [4.8, 14.9], R = 2.05, SPRING = H(3.2);
  const arc = Array.from({ length: 13 }, (_, i): Spot => [Math.cos((i / 12) * Math.PI) * R, SPRING + Math.sin((i / 12) * Math.PI) * R]);
  walls(T).forEach((f, i) => {
    const x = f.len / 2, open = i === 1 || i === 3, head = SPRING + R + 0.1;
    if (open) { m.panel('stone', f, 0, x - R, DEEP, head, 0, WHITE); m.panel('stone', f, x + R, f.len, DEEP, head, 0, WHITE); for (let j = 0; j < 12; j++) { const [b, a] = [arc[j], arc[j + 1]]; m.shape('stone', f, [[x + a[0], a[1]], [x + b[0], b[1]], [x + b[0], head], [x + a[0], head]], 0, WHITE); } m.panel('stone', f, 0, f.len, head, TOP, 0, WHITE); for (const [a, b] of [[0, x - R], [x + R, f.len]]) foot(f, a, b); }
    else { wall(f, DEEP, TOP); foot(f); }
    // Two steps of masonry at each corner, under caps of stone.
    for (const e of [0, 1]) for (const [w, y, o] of [[2.35, 29.7, 0.3], [2.1, 30.9, 0.16]]) { const a = e ? f.len - w : -o, b = e ? f.len + o : w; m.slab('stone', f, a, b, DEEP, H(y), 0, o, WHITE, 1, false); m.slab('stone', f, a - (e ? 0.1 : 0.12), b + (e ? 0.12 : 0.1), H(y), H(y + 0.42), 0, o + 0.14, TRIM); }
    for (const y of [12.9, 17, 21.2]) if (i !== 0 || y > 13) m.panel('stone', f, x - 0.13, x + 0.13, H(y - 0.5), H(y + 0.5), 0.03, '#33353a');
    light(f, x, 1.05, H(24.7), H(27.8));
    if (open) { for (const s of [-0.55, 0.55]) light(f, x + s, 0.72, H(8.1), H(10), false); sill(f, x - 1.45, x + 1.45, H(8.1)); const p = m.at(f, x, 0, 0.12); m.tube([{ p: [p[0], H(8.1), p[2]], r: 0.13 }, { p: [p[0], H(9.45), p[2]], r: 0.12 }], TRIM, 8); m.slab('stone', f, x - 0.24, x + 0.24, H(9.4), H(9.62), 0, 0.26, TRIM); }
    for (const s of [-2.15, 0, 2.15]) { m.blind('stone', f, x + s, 0.98, H(31.5), H(33.9), WINDOW.black, SHADE, 0.13); for (let k = 0; k < 6; k++) m.slab('stone', f, x + s - 0.45, x + s + 0.45, H(31.65 + k * 0.32), H(31.74 + k * 0.32), 0, 0.09, '#6c675f', 0.8); sill(f, x + s - 0.72, x + s + 0.72, H(31.5)); }
    for (const s of [-3.55, 3.55]) { niche(f, x + s, 0.72, H(34.7), H(36.5)); sill(f, x + s - 0.52, x + s + 0.52, H(34.7), 0.26, 0.36); sill(f, x + s - 0.34, x + s + 0.34, H(34.44), 0.24, 0.24); }
  });
  { // Inside the passage: two walls and a barrel vault.
    const [a, b] = [-0.7, 10.3]; for (const f of [face([b, mid[1] - R], [a, mid[1] - R]), face([a, mid[1] + R], [b, mid[1] + R])]) { wall(f, DEEP, SPRING, 0.9); foot(f); }
    for (let i = 0; i < 12; i++) { const [p, q] = [arc[i], arc[i + 1]]; m.quad('stone', up(a, p[1], mid[1] + p[0]), up(b, p[1], mid[1] + p[0]), up(b, q[1], mid[1] + q[0]), up(a, q[1], mid[1] + q[0]), WHITE, [0, 0, 1, 1], 1.1); }
    const lamp = up(mid[0], SPRING + R - 0.9, mid[1]); m.rod(up(mid[0], SPRING + R, mid[1]), lamp, 0.02, IRON); m.egg(lamp, [0.17, 0.2, 0.17], '#f6ecd0');
  }
  m.belt(T, TOP, H(37.45), 0.35, TRIM); m.belt(T, H(37.45), H(38.05), 0.72, DARKER);
  const hip = grow(T, 0.8), TIP = H(44.1);
  hip.forEach((p, i) => { const q = hip[(i + 1) % 4], y = H(38.05); m.quad('top', up(p[0], y, p[1]), up(q[0], y, q[1]), up(mid[0], TIP, mid[1]), up(mid[0], TIP, mid[1]), COPPER, [0.3, 0.4, 0.3, 0.4], 0.94 + 0.04 * (i % 2)); // copper in standing seams
    for (let k = 0; k < 14; k++) { const t = (k + 0.5) / 14, s = 1 - Math.abs(2 * t - 1), a = up(p[0] + (q[0] - p[0]) * t, y, p[1] + (q[1] - p[1]) * t), n: Spot = [mid[0] - (p[0] + q[0]) / 2, mid[1] - (p[1] + q[1]) / 2]; m.rod(a, up(a[0] + n[0] * s, y + (TIP - y) * s, a[2] + n[1] * s), 0.035, '#79b7a1'); } });
  { // The figure stands on a ball, and the cross rises behind it. Only the shape of it is suggested.
    const [u, v] = mid, c = '#6fb39c'; m.tube([{ p: [u, TIP - 0.3, v], r: 0.42 }, { p: [u, TIP + 0.35, v], r: 0.16 }, { p: [u, TIP + 0.75, v], r: 0.3 }], c, 8); m.egg([u, TIP + 1.25, v], [0.58, 0.58, 0.58], c, 0, 12);
    m.egg([u, TIP + 1.95, v + 0.1], [0.4, 0.3, 0.62], c, 0.4); m.tube([{ p: [u, TIP + 1.8, v], r: 0.3 }, { p: [u, TIP + 2.7, v], r: 0.24 }, { p: [u, TIP + 3.5, v], r: 0.34 }, { p: [u, TIP + 3.85, v], r: 0.1 }], c, 8); m.egg([u, TIP + 4.05, v], [0.17, 0.22, 0.17], c); m.rod(up(u, TIP + 3.5, v - 0.3), up(u - 0.35, TIP + 2.9, v - 0.75), 0.08, c); m.rod(up(u, TIP + 3.5, v + 0.3), up(u + 0.1, TIP + 3.9, v + 0.1), 0.08, c);
    m.crate('stone', face([u + 0.18, v + 1], [u + 0.18, v - 1]), 0.92, 1.08, TIP + 2.4, TIP + 6.9, -0.08, 0.08, c); m.crate('stone', face([u + 0.18, v + 1], [u + 0.18, v - 1]), 0.24, 1.76, TIP + 5.95, TIP + 6.12, -0.08, 0.08, c);
  }
  // The piece between the tower and the nave, under a roof whose ridge runs across.
  { const f = face([0, 9.5], [0, W]), r = 5.4, y = H(13.7); wall(f, DEEP, EAVES); for (const [y0, y1] of [[1, 3.6], [6.7, 8.4]]) light(ahead(front, 0.02), 0.45, 0.42, H(y0), H(y1)); m.slope(up(-0.3, EAVES - 0.35, 9.5), up(-0.3, EAVES - 0.35, 8.1), up(r, y, 5.6), up(r, y, 9.5), SHINGLE, 0.98); m.slope(up(10.6, EAVES - 0.2, 5.6), up(10.6, EAVES - 0.2, 9.5), up(r, y, 9.5), up(r, y, 5.6), SHINGLE, 0.94); gutter(front, EAVES, -0.6, 0.8); }

  // The choir with a round end, and a low wing on either side of it under a gable.
  const C = 5.4, Q = 45.6, CE = H(9.2), CR = H(15.6), n = 10; for (const f of [face([END, -C], [Q, -C]), face([Q, C], [END, C])]) { wall(f, DEEP, CE); gutter(f, CE); light(f, 7.9, 1.1, H(5.6), H(8.4)); }
  m.slope(up(END, CE - 0.3, -C - 0.3), up(Q, CE - 0.3, -C - 0.3), up(Q, CR, 0), up(END, CR, 0), SHINGLE); m.slope(up(Q, CE - 0.3, C + 0.3), up(END, CE - 0.3, C + 0.3), up(END, CR, 0), up(Q, CR, 0), SHINGLE, 0.95);
  const end = (r: number, i: number): [number, number] => { const a = -Math.PI / 2 + (i / n) * Math.PI; return [Q + Math.cos(a) * r, Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) { const f = face(end(C, i), end(C, i + 1)), a = end(C + 0.3, i), b = end(C + 0.3, i + 1); wall(f, DEEP, CE); foot(f, 0, f.len, LOW); gutter(f, CE); m.slope(up(a[0], CE - 0.3, a[1]), up(b[0], CE - 0.3, b[1]), up(Q, CR, 0), up(Q, CR, 0), SHINGLE, 0.94 + 0.03 * (i % 2)); if (i % 3 === 1) light(f, f.len / 2, 0.85, H(5.2), H(8.2)); }
  for (const s of [-1, 1]) {
    const o = s * 11.4, far = s > 0 ? 47.1 : 45.8, r = 41, top = H(8.1), low = H(4.4), back1 = top - (top - low) * ((far - r) / (r - END)), g = s > 0 ? face([far, o], [END, o]) : face([END, o], [far, o]), x = s > 0 ? far - r : r - END;
    const inner = s * W, a = s > 0 ? face([END, o], [END, inner]) : face([END, inner], [END, o]), e = s > 0 ? face([far, s * 3.5], [far, o]) : face([far, o], [far, s * 3.5]);
    for (const [w, y] of [[a, low], [e, back1], [g, Math.min(low, back1)]] as const) { wall(w, DEEP, y); foot(w, 0, w.len, LOW); } const y0 = Math.min(low, back1); m.shape('stone', g, s > 0 ? [[0, y0], [g.len, y0], [g.len, low], [x, top], [0, back1]] : [[0, y0], [g.len, y0], [g.len, back1], [x, top], [0, low]], 0, WHITE);
    const q = (u: number, y: number, v: number): Point => up(u, y, v), O = o + s * 0.35, I = s * 3.6; if (s > 0) { m.slope(q(END - 0.3, low - 0.22, O), q(END - 0.3, low - 0.22, W), q(r, top, W), q(r, top, O), SHINGLE); m.slope(q(far + 0.3, back1 - 0.22, I), q(far + 0.3, back1 - 0.22, O), q(r, top, O), q(r, top, I), SHINGLE, 0.95); }
    else { m.slope(q(END - 0.3, low - 0.22, -W), q(END - 0.3, low - 0.22, O), q(r, top, O), q(r, top, -W), SHINGLE); m.slope(q(far + 0.3, back1 - 0.22, O), q(far + 0.3, back1 - 0.22, I), q(r, top, I), q(r, top, O), SHINGLE, 0.95); }
    if (s > 0) m.slope(q(END - 0.3, low - 0.22, W), q(END - 0.3, low - 0.22, C), q(r, top, C), q(r, top, W), SHINGLE); else m.slope(q(END - 0.3, low - 0.22, -C), q(END - 0.3, low - 0.22, -W), q(r, top, -W), q(r, top, -C), SHINGLE);
    for (const k of [-2.4, 0, 2.4]) light(g, x + k, 0.8, H(1.2), H(3.2)); for (const k of [2, 4.6]) light(e, s > 0 ? k + 1.9 : e.len - k - 1.9, 0.8, H(0.9), H(2.7));
    m.block([END, Math.min(s * C, o), far, Math.max(s * C, o)], DEEP, low);
    if (s < 0) { m.blind('stone', a, 1.25, 1.05, H(0.9), H(3.2), WINDOW.oak, TRIM, 0.2); m.panel('stone', a, 0.8, 1.7, H(0.9), H(2.6), 0.07, DOOR); for (let k = 0; k < 5; k++) m.bar(a, 0.4 - k * 0.06, 2.1 + k * 0.06, DEEP, H(0.9 - k * 0.17), 0.05, 0.9 + k * 0.3, TRIM, 1.02 - k * 0.02); }
  }
  // A copper pipe down each corner of the nave.
  for (const [u, v] of [[0.35, -W - 0.12], [END - 0.4, -W - 0.12], [END - 0.4, W + 0.12]]) m.post(u, v, DEEP, EAVES - 0.3, 0.06, '#7d6a5c', 6);

  m.block([0, -W, END, W], DEEP, H(14)); m.block([END, -C, 50.4, C], DEEP, CE); for (const [a, b] of [[9.4, mid[1] - R], [mid[1] + R, 20.4]]) m.block([-0.7, a, 10.3, b], DEEP, TOP); m.block([-0.7, mid[1] - R, 10.3, mid[1] + R], SPRING + R, TOP);
  return m;
}
