import type { Face, Point, Spot } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ahead, ngon, type P2 } from '../stortorvet/kit';
import { HAVNELAGERET } from './plan';
import { PANE } from './textures';

const PINK = '#f2dccf', PALE = '#f5eadf', TRIM = '#6b6d68', SLATE = '#676f74', DOME = '#7a7d70', COPPER = '#8cc3ab', IRON = '#2f3230', ROOF = '#8b8984';
const [U0, U1, V0, V1] = [-70.3, 71.8, 8.4, 32.5], MID = (V0 + V1) / 2;
/** The towers: how long along the building, and how wide across it. */
const LONG = 9.6, WIDE = 8.6;
/** Heights over the quay: the first floor, a storey, and the edge of the roof. */
const FIRST = 4.4, STOREY = 3.33, FLOORS = 6, EAVE = FIRST + FLOORS * STOREY;
const up = (u: number, y: number, v: number): Point => [u, y, v];

/**
 * Havnelageret (Bredo Henrik Berntsen, 1921), the harbour's warehouse and the largest building in the country when it was new: pale pink concrete in
 * eight storeys of small windows under a steep roof of slate, tall gabled bays towards the water, a tower with a steep roof like a helmet at each of the four
 * corners, and a low glazed building in front. How many windows there are in a row is counted off photographs for the harbour side and the ends.
 */
export function havnelageret(): Church {
  const m = new Church(true), G = HAVNELAGERET.ground, H = (h: number): number => G + h, DEEP = G - 3;
  const level = (k: number): number => H(FIRST + k * STOREY); // the floor of a storey
  const panes = (f: Face, x: number, y: number, w = 1.3, h = 1.8, out = 0.03): void => m.panel('glass', f, x - w / 2, x + w / 2, y, y + h, out, '#ffffff', 0.94 + 0.1 * (((x * 7 + y * 3) % 5) / 5), PANE.nine);
  const column = (f: Face, x: number, from: number, to: number): void => { for (let k = from; k < to; k++) for (const s of [-1, 1]) panes(f, x + s * 0.88, level(k) + 0.85); };
  const plain = (f: Face, x0: number, x1: number, y0: number, y1: number, out = 0, k = 1): void => m.panel('stone', f, x0, x1, y0, y1, out, PINK, k);

  // The long sides between the towers, with the edge of the roof and the dormers.
  const A = U0 + LONG, B = U1 - LONG, water = face([A, V0], [B, V0]), land = face([B, V1], [A, V1]);
  const BAYS = [-50, -16.5, 16.5, 50], TOWERS = [-14, 18];
  for (const f of [water, land]) {
    const sea = f === water, along = (u: number): number => (sea ? u - A : B - u), gaps = sea ? BAYS.map((u) => [u, 3.3]) : [[-50, 3.6], [-14, 2.6], [18, 2.6], [50, 3.6]];
    plain(f, 0, f.len, DEEP, H(EAVE)); m.slab('stone', f, 0, f.len, H(EAVE - 0.1), H(EAVE + 0.2), 0, 0.55, TRIM); if (!sea) m.slab('stone', f, 0, f.len, level(0) - 0.25, level(0), 0, 0.16, PALE);
    const stops = [A, ...gaps.flatMap(([u, w]) => [u - w, u + w]), B];
    for (let i = 0; i < stops.length; i += 2) {
      const a = stops[i], b = stops[i + 1], n = Math.max(1, Math.round((b - a) / 4.5)), w = (b - a) / n;
      for (let j = 0; j < n; j++) {
        const u = a + (j + 0.5) * w, x = along(u), middle = sea && i === 4 && (j === 2 || j === 3); column(f, x, sea ? 1 : 0, FLOORS);
        if (!sea) { m.panel('glass', f, x - 1.5, x + 1.5, H(0.5), H(3.6), 0.03, '#ffffff', 0.95, PANE.front); m.slab('stone', f, x - 1.7, x + 1.7, H(3.6), H(3.8), 0, 0.12, PALE); }
        if (middle) continue;
        // A dormer with a pair of windows, in the steep foot of the roof.
        const t = ahead(f, -0.3); m.crate('stone', t, x - 1.65, x + 1.65, H(EAVE + 0.2), H(EAVE + 2.95), -1.6, 0, PALE); m.slab('stone', t, x - 1.8, x + 1.8, H(EAVE + 2.8), H(EAVE + 3), 0, 0.2, TRIM); for (const s of [-1, 1]) panes(t, x + s * 0.78, H(EAVE + 0.8), 1.35, 1.85);
      }
    }
  }
  const side = (s: -1 | 1): void => { // the slopes: a steep foot, and the long slope up to the ridge with its skylights
    const v = s < 0 ? V0 : V1, o = (q: number): number => v - s * q, put = (a: number, b: number, v0: number, y0: number, v1: number, y1: number, css: string, k: number): void => { if (s < 0) m.slope(up(a, y0, v0), up(b, y0, v0), up(b, y1, v1), up(a, y1, v1), css, k); else m.slope(up(b, y0, v0), up(a, y0, v0), up(a, y1, v1), up(b, y1, v1), css, k); };
    const y1 = H(EAVE + 3.2), y2 = H(34.2); put(A, B, o(0.1), H(EAVE + 0.2), o(1.5), y1, SLATE, 0.95); put(A, B, o(1.5), y1, MID, y2, SLATE, s < 0 ? 1 : 0.94);
    for (let i = 0; i < 26; i++) for (const t of [0.24, 0.56]) { // glass in the roof
      const u = A + 3 + ((i + 0.5) / 26) * (B - A - 6), at = (q: number): [y: number, v: number] => [y1 + (y2 - y1) * q + 0.08, o(1.5) + (MID - o(1.5)) * q], [ya, va] = at(t), [yb, vb] = at(t + 0.16), a = s < 0 ? u - 0.7 : u + 0.7, b = s < 0 ? u + 0.7 : u - 0.7;
      if ([...BAYS, ...(s > 0 ? TOWERS : [0])].some((q) => Math.abs(q - u) < 4.4)) continue; m.quad('glass', up(a, ya, va), up(b, ya, va), up(b, yb, vb), up(a, yb, vb), '#ffffff', PANE.sky, 0.95);
    }
  };
  side(-1); side(1); m.slab('stone', face([A, MID], [B, MID]), 0, B - A, H(34.1), H(34.4), -0.25, 0.25, TRIM);
  for (const u of [A, B]) { const f = u === B ? face([u, V0], [u, V1]) : face([u, V1], [u, V0]), w = V1 - V0; m.shape('stone', f, [[0, H(EAVE)], [w, H(EAVE)], [w - 1.5, H(EAVE + 3.2)], [w / 2, H(34.2)], [1.5, H(EAVE + 3.2)]], 0, PINK); }

  /** A gable with bent sides over a wall `w` wide, and the roof behind it: from the wall `d` metres back. */
  const bent = (f: Face, w: number, y: number, rise: number, d: number): void => {
    const p: Spot[] = [[0, y], [w, y], [w - 0.75, y + rise * 0.44], [w / 2 + 0.85, y + rise], [w / 2 - 0.85, y + rise], [0.75, y + rise * 0.44]]; m.shape('stone', f, p, 0, PINK);
    for (let i = 1; i < 6; i++) { const a = p[i], b = p[(i + 1) % 6]; m.slope(m.at(f, a[0], a[1], 0.12), m.at(f, a[0], a[1], -d), m.at(f, b[0], b[1], -d), m.at(f, b[0], b[1], 0.12), SLATE, 0.92 + i * 0.02); m.rake('stone', f, [a[0], a[1] - 0.08], [b[0], b[1] - 0.08], 0.16, 0, 0.16, PALE); }
  };
  // Towards the water: four bays that stand out over the low building, each with a strip of glass over all floors, and wider at the top.
  for (const u of BAYS) {
    const d = 5.8, w = 6.4, v = V0 - d, sides = walls([[u - w / 2, v], [u + w / 2, v], [u + w / 2, V0], [u - w / 2, V0]]), f = sides[0], TOP = H(30);
    for (const s of [sides[0], sides[1], sides[3]]) { plain(s, 0, s.len, H(5), H(EAVE)); }
    m.panel('glass', f, w / 2 - 1.35, w / 2 + 1.35, level(1) + 0.4, H(EAVE - 0.9), 0.03, '#ffffff', 1, PANE.strip); for (const s of [-1, 1]) m.slab('stone', f, w / 2 + s * 1.45 - 0.12, w / 2 + s * 1.45 + 0.12, level(1), H(EAVE - 0.7), 0, 0.2, PALE, 1, false); for (const s of [-0.45, 0.45]) m.slab('stone', f, w / 2 + s - 0.07, w / 2 + s + 0.07, level(1) + 0.4, H(EAVE - 0.9), 0, 0.12, PINK, 1, false);
    for (let k = 1; k < FLOORS; k++) { panes(sides[1], 2.6, level(k) + 0.85); panes(sides[3], 3.2, level(k) + 0.85); }
    const e = 0.45, wide = w + 2 * e, head = walls([[u - wide / 2, v - e], [u + wide / 2, v - e], [u + wide / 2, V0 + 5], [u - wide / 2, V0 + 5]]);
    m.loft([[u - w / 2, v], [u + w / 2, v], [u + w / 2, V0], [u - w / 2, V0]], H(EAVE - 0.8), [[u - wide / 2, v - e], [u + wide / 2, v - e], [u + wide / 2, V0], [u - wide / 2, V0]], H(EAVE), PALE, false, 0.85);
    for (const s of [head[0], head[1], head[3]]) { plain(s, 0, s.len, H(EAVE), TOP); m.slab('stone', s, 0, s.len, TOP - 0.15, TOP + 0.05, 0, 0.14, PALE); }
    for (const s of [-1, 1]) { panes(head[0], wide / 2 + s * 0.85, H(25.6), 1.3, 2.2); panes(head[0], wide / 2 + s * 0.85, H(28.6), 1.1, 1.1); } for (const s of [head[1], head[3]]) for (const x of [2.2, 4.8]) panes(s, s === head[1] ? x : s.len - x, H(25.8));
    bent(head[0], wide, TOP, 4.4, 17);
  }
  // In the middle of that side a smaller gable, flush with the wall.
  { const f = face([-3.6, V0 - 0.25], [3.6, V0 - 0.25]); plain(f, 0, 7.2, level(1), H(27.6)); for (const s of [face([3.6, V0 - 0.25], [3.6, V0 + 4]), face([-3.6, V0 + 4], [-3.6, V0 - 0.25])]) plain(s, 0, s.len, level(1), H(27.6)); for (let k = 1; k < FLOORS + 1; k++) for (const x of [1.5, 5.7]) panes(f, x, level(k) + 0.85); for (let k = 1; k < FLOORS; k++) m.panel('glass', f, 3.1, 4.1, level(k) + 0.7, level(k) + 2.8, 0.03, '#ffffff', 0.95, PANE.slit); panes(f, 3.6, H(29.2), 1.5, 1.9); bent(f, 7.2, H(27.6), 4.3, 12); }
  // Towards the town: two gables of the same kind at the ends, and two stairs with roofs like pyramids.
  for (const u of [-50, 50]) { const w = 7.2, f = face([u + w / 2, V1 + 0.35], [u - w / 2, V1 + 0.35]); plain(f, 0, w, DEEP, H(29.4)); for (const s of [face([u - w / 2, V1 + 0.35], [u - w / 2, V1 - 4]), face([u + w / 2, V1 - 4], [u + w / 2, V1 + 0.35])]) plain(s, 0, s.len, DEEP, H(29.4)); for (const x of [1.9, 5.3]) for (let k = 0; k < FLOORS + 1; k++) for (const s of [-0.68, 0.68]) panes(f, x + s, level(k) + 0.85, 1.15); m.slab('stone', f, 0, w, H(EAVE - 0.1), H(EAVE + 0.2), 0, 0.2, TRIM); panes(f, w / 2, H(30.3), 1.4, 1.7); bent(f, w, H(29.4), 4.4, 14); m.panel('glass', f, 1.2, 6, H(0.4), H(3.6), 0.03, '#ffffff', 0.95, PANE.front); }
  for (const u of TOWERS) { const p: Plan = [[u - 2.6, V1 - 4.8], [u + 2.6, V1 - 4.8], [u + 2.6, V1 + 0.35], [u - 2.6, V1 + 0.35]]; for (const f of walls(p)) { plain(f, 0, f.len, f.v > V1 ? DEEP : H(24), H(31.6)); if (f.v > V1 && f.du < 0) for (let k = 0; k < FLOORS + 2; k++) for (const s of [-1, 1]) panes(f, 2.6 + s * 0.8, level(k) + 1.6, 0.95, 1.3); } m.belt(p, H(31.5), H(31.8), 0.4, TRIM); m.spire(grow(p, 0.45), H(31.8), H(35.6), DOME); m.post(u, V1 - 2.2, H(35.4), H(36.4), 0.07, COPPER); m.panel('glass', face([u + 2.6, V1 + 0.35], [u - 2.6, V1 + 0.35]), 1.6, 3.6, H(0.2), H(3), 0.03, '#ffffff', 0.9, PANE.oak); }

  // The four towers.
  for (const e of [-1, 1] as const) {
    for (const s of [-1, 1] as const) {
      const a = e < 0 ? U0 : U1 - LONG, b = s < 0 ? V0 : V1 - WIDE, P: Plan = [[a, b], [a + LONG, b], [a + LONG, b + WIDE], [a, b + WIDE]], c: P2 = [a + LONG / 2, b + WIDE / 2], TOP = H(31.2), outer = e < 0 ? 3 : 1, long = s < 0 ? 0 : 2;
      for (const [i, f] of walls(P).entries()) {
        const seen = i === outer || i === long, x = f.len / 2; plain(f, 0, f.len, seen ? DEEP : H(EAVE - 1), TOP); m.slab('stone', f, 0, f.len, H(EAVE - 0.1), H(EAVE + 0.2), 0, 0.2, TRIM); m.slab('stone', f, -0.3, f.len + 0.3, TOP - 0.2, TOP + 0.1, 0, 0.4, TRIM);
        for (let k = seen ? 0 : FLOORS; k < FLOORS + 2; k++) for (const q of i === long ? [-2.9, 0, 2.9] : [0]) for (const w of [-0.8, 0.8]) { if (i === outer && k > 0 && k < 5) continue; panes(f, x + q + w, level(k) + 0.85 + (k >= FLOORS ? 0.25 : 0), 1.2); }
        if (!seen) continue; m.slab('stone', f, 0, f.len, level(0) - 0.3, level(0), 0, 0.14, PALE); for (const w of i === long ? [-2.9, 0, 2.9] : [-0.8, 0.8]) panes(f, x + w, H(1), 1.3, 2.3);
        if (i !== outer) continue;
        // A bay of three sides over four storeys, with a green cap.
        const q = 1.95, r: Plan = [m.at(f, x - q, 0, 0), m.at(f, x - 1.05, 0, 0.85), m.at(f, x + 1.05, 0, 0.85), m.at(f, x + q, 0, 0)].map((z): P2 => [z[0], z[2]]), y0 = level(1), y1 = level(5);
        for (let j = 0; j < 3; j++) { const g = face(r[j], r[j + 1]); plain(g, 0, g.len, y0, y1); m.slab('stone', g, 0, g.len, y1 - 0.2, y1, 0, 0.14, PALE); for (let k = 1; k < 5; k++) if (j === 1) for (const w of [-0.5, 0.5]) panes(g, g.len / 2 + w, level(k) + 0.85, 0.92); else panes(g, g.len / 2, level(k) + 0.85, 0.75); const t = m.at(f, x, 0, 0); m.quad('top', up(r[j][0], y1, r[j][1]), up(r[j + 1][0], y1, r[j + 1][1]), up(t[0], y1 + 1.2, t[2]), up(t[0], y1 + 1.2, t[2]), COPPER, [0, 0, 1, 1], 0.92 + j * 0.05); m.quad('stone', up(r[j + 1][0], y0, r[j + 1][1]), up(r[j][0], y0, r[j][1]), up(t[0], y0 - 1.1, t[2]), up(t[0], y0 - 1.1, t[2]), PALE, [0.3, 0.4, 0.3, 0.4], 0.8); }
        for (const w of [-3.1, 3.1]) for (let k = 1; k < 5; k++) panes(f, x + w, level(k) + 0.85, 0.9);
      }
      m.cap(P, TOP + 0.1, ROOF);
      // The storey under the dome, with a round turret on each corner, and the roof: steep and nearly straight, then flatter to the point, on a square with its corners cut.
      const cut = (r: number, k = 0.42): Plan => { const h = r, q = r * (1 - k); return [[c[0] - q, c[1] - h], [c[0] + q, c[1] - h], [c[0] + h, c[1] - q], [c[0] + h, c[1] + q], [c[0] + q, c[1] + h], [c[0] - q, c[1] + h], [c[0] - h, c[1] + q], [c[0] - h, c[1] - q]]; };
      const D = cut(3.35), Y = H(35); for (const [i, f] of walls(D).entries()) { plain(f, 0, f.len, TOP, Y); if (i % 2 === 0) for (const w of [-0.75, 0.75]) panes(f, f.len / 2 + w, H(32.6), 1.1, 1.5); }
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = c[0] + x * 3.55, v = c[1] + z * 3.2; m.lathe('stone', [u, v], [[0.95, TOP - 0.4], [0.95, H(33.2)], [1.1, H(33.3)], [1.1, H(33.5)]], PINK, 10); m.lathe('top', [u, v], [[1.12, H(33.5)], [0.98, H(34)], [0.6, H(34.5)], [0.05, H(34.8)]], COPPER, 10, -Math.PI, Math.PI, true); }
      m.belt(D, Y - 0.25, Y, 0.35, TRIM); const bell: [number, number][] = [[3.95, 35], [3.72, 35.4], [3.14, 37.4], [2.45, 39.4], [1.2, 40.6], [0.1, 41.6]]; for (let i = 0; i + 1 < bell.length; i++) m.loft(cut(bell[i][0]), H(bell[i][1]), cut(bell[i + 1][0]), H(bell[i + 1][1]), DOME);
      m.post(c[0], c[1], H(41.2), H(42.8), 0.09, COPPER); m.egg([c[0], H(41.7), c[1]], [0.25, 0.25, 0.25], COPPER);
      // Beside it, on the corner to the long side, a slender round turret that hangs on the wall.
      const h: P2 = [e < 0 ? a + LONG : a, s < 0 ? V0 : V1]; m.lathe('stone', h, [[0.1, H(16.6)], [0.95, H(18.4)], [1.05, H(18.5)], [1.05, H(25.4)], [1.2, H(25.5)], [1.2, H(25.7)]], PINK, 12); m.lathe('top', h, [[1.22, H(25.7)], [1.05, H(26.4)], [0.55, H(27.1)], [0.05, H(27.6)]], COPPER, 12, -Math.PI, Math.PI, true);
      m.block([a, b, a + LONG, b + WIDE], DEEP, H(36));
    }
    // Between the two towers the end is a little back, and has two storeys of windows in the roof.
    const u = e < 0 ? U0 + 0.9 : U1 - 0.9, f = e < 0 ? face([u, V1 - WIDE], [u, V0 + WIDE]) : face([u, V0 + WIDE], [u, V1 - WIDE]), x = f.len / 2; plain(f, 0, f.len, DEEP, H(EAVE)); m.slab('stone', f, 0, f.len, H(EAVE - 0.1), H(EAVE + 0.2), 0, 0.5, TRIM); m.slab('stone', f, 0, f.len, level(0) - 0.3, level(0), 0, 0.14, PALE);
    for (let k = 0; k < FLOORS; k++) for (const w of [-1.7, 1.7]) panes(f, x + w, level(k) + 0.85, 1.7); m.panel('glass', f, x - 1.3, x + 1.3, H(0.1), H(3.3), 0.03, '#ffffff', 0.9, PANE.oak); m.slab('stone', f, x - 1.8, x + 1.8, H(3.3), H(3.6), 0, 0.6, PALE);
    const t = ahead(f, -0.5); m.panel('stone', t, 0, f.len, H(EAVE), H(30.6), 0, SLATE, 0.9); m.slab('stone', t, 0, f.len, H(27.5), H(27.8), 0, 0.35, TRIM); m.slab('stone', t, 0, f.len, H(30.5), H(30.8), 0, 0.35, TRIM); for (const y of [25.1, 28.3]) for (let i = 0; i < 4; i++) panes(t, x + (i - 1.5) * 1.6, H(y), 1.35, 1.9);
    const q = (d: number): P2[] => [m.at(t, 0, 0, d), m.at(t, f.len, 0, d)].map((z): P2 => [z[0], z[2]]), [g, h] = q(0.3), [i, j] = q(-9.2); m.slope(up(g[0], H(30.8), g[1]), up(h[0], H(30.8), h[1]), up(j[0], H(33.8), j[1]), up(i[0], H(33.8), i[1]), SLATE);
  }

  // The low building along the quay: glass behind a row of posts, under a wide flat roof with a terrace on it, and at both ends a room with round corners.
  const LOW = H(6.6), L: Plan = [[-44.9, -4.7], [45.4, -4.7], [45.4, V0], [-44.9, V0]], lf = walls(L)[0];
  m.panel('stone', ahead(lf, -1.4), 0, lf.len, DEEP, H(0.4), 0, TRIM); m.bays(ahead(lf, -1.4), 0, lf.len, H(0.4), LOW - 0.6, 4.3, PANE.front); for (let i = 0; i <= 21; i++) m.crate('stone', lf, (i / 21) * (lf.len - 0.5), (i / 21) * (lf.len - 0.5) + 0.5, DEEP, LOW - 0.6, -0.5, 0, PALE);
  m.quad('stone', m.at(lf, 0, LOW - 0.6, -1.5), m.at(lf, lf.len, LOW - 0.6, -1.5), m.at(lf, lf.len, LOW - 0.6, 1), m.at(lf, 0, LOW - 0.6, 1), PALE, [0.3, 0.4, 0.3, 0.4], 0.7); m.slab('stone', lf, 0, lf.len, LOW - 0.6, LOW + 0.2, -0.5, 1, PALE); m.cap(L, LOW + 0.18, ROOF);
  for (const [a, b] of [[-60.7, -44.9], [45.4, 61.7]]) {
    const R: Plan = [[a, -5.6], [a + 0.5, -6.9], [a + 2, -7.7], [b - 2, -7.7], [b - 0.5, -6.9], [b, -5.6], [b, 5.4], [b - 0.6, 6.8], [b - 2, 7.6], [b - 2, V0], [a + 2, V0], [a + 2, 7.6], [a + 0.6, 6.8], [a, 5.4]], y = H(7.2);
    for (const f of walls(R)) { if (f.v > V0 - 0.1 && f.du < 0) continue; m.panel('stone', f, 0, f.len, DEEP, H(0.5), 0, PALE); if (f.len > 2) m.bays(f, 0, f.len, H(0.5), y - 0.9, 3.8, PANE.front); else m.panel('glass', f, 0, f.len, H(0.5), y - 0.9, 0, '#ffffff', 0.9, PANE.slit); m.panel('stone', f, 0, f.len, y - 0.9, y, 0, PINK); m.slab('stone', f, 0, 0.28, DEEP, y - 0.9, 0, 0.16, PALE, 1, false); }
    m.belt(R, y - 0.15, y + 0.2, 0.8, PALE); m.cap(R, y + 0.2, ROOF); const c = (a + b) / 2, K = ngon(c, 0.2, 4.6, 12, Math.PI / 12); for (const f of walls(K)) { m.panel('stone', f, 0, f.len, y, H(8.4), 0, PINK); m.panel('glass', f, 0.12, f.len - 0.12, H(8.4), H(9.9), 0, '#ffffff', 0.9, PANE.slit); m.panel('stone', f, 0, f.len, H(9.9), H(10.4), 0, PINK); m.panel('stone', f, 0, 0.12, H(8.4), H(9.9), 0, PINK); m.panel('stone', f, f.len - 0.12, f.len, H(8.4), H(9.9), 0, PINK); } m.belt(K, H(10.4), H(10.7), 0.6, PALE); m.cap(K, H(10.7), ROOF);
    m.prism(R, DEEP, y);
  }
  const edge = ahead(lf, 0.8); for (const y of [0.55, 1]) m.slab('stone', edge, 0, lf.len, LOW + 0.2 + y, LOW + 0.24 + y, -0.02, 0.02, IRON, 1, false); for (let i = 0; i <= 45; i++) { const x = (i / 45) * (lf.len - 0.05); m.slab('stone', edge, x, x + 0.05, LOW + 0.15, LOW + 1.24, -0.025, 0.025, IRON, 1, false); }
  m.block([-44.9, -4.7, 45.4, V0], DEEP, LOW); m.block([U0, V0, U1, V1], DEEP, H(31)); for (const u of BAYS) m.block([u - 3.4, V0 - 6, u + 3.4, V0], H(5), H(32));
  return m;
}
