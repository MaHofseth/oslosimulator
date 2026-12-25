import type { Face, Point } from '../../landmarks/builder';
import { drum } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ahead } from '../stortorvet/kit';
import { SINSEN } from './plan';
import { PANE } from './textures';

const WALL = '#c6c5bf', PALE = '#d8d8d2', CONCRETE = '#a6a39a', GREEN = '#66836b', COPPER = '#74c3aa', METAL = '#8b9093', DARK = '#4a4f52', ROOF = '#75797a';
const P0 = [0.3, 0.4, 0.3, 0.4] as const;

/**
 * The grain silo at Sinsen, flats since 2003: the granary with its bent gable and a hoisting tower of green copper on the roof, two stairs in towers of glass and concrete
 * before the long side, a blank grey shaft with rows of tiny windows, and behind it the silos themselves in between two fronts of glass, thirteen storeys high.
 * The side to the south-east has a photograph; the one away from it is made in the same way, without the stairs.
 */
export function sinsen(): Church {
  const m = new Church(true), G = SINSEN.ground, H = (h: number): number => G + h, DEEP = G - 4, p = (u: number, y: number, v: number): Point => [u, H(y), v];
  const plain = (f: Face, x0: number, x1: number, y0: number, y1: number, css = WALL, k = 1): void => m.panel('stone', f, x0, x1, y0, y1, 0, css, k, P0);
  const pane = (f: Face, x: number, y: number, w = 0.95, h = 1.2): void => { m.panel('glass', f, x - w / 2, x + w / 2, H(y), H(y + h), 0.03, '#ffffff', 0.95, PANE.room); m.slab('stone', f, x - w / 2 - 0.05, x + w / 2 + 0.05, H(y - 0.08), H(y), 0, 0.1, PALE, 1, false); };

  // The granary.
  const U0 = 11, U1 = 61.4, V0 = -9.9, V1 = 6.7, R = -1.6, EAVE = 22.4, TOP = 30.3;
  const long = [face([U0, V0], [U1, V0]), face([U1, V1], [U0, V1])];
  for (const f of long) {
    plain(f, 0, f.len, DEEP, H(EAVE)); m.slab('stone', f, 0, f.len, H(EAVE - 0.25), H(EAVE), 0, 0.5, GREEN); m.slab('stone', f, 0, f.len, H(3.6), H(3.75), 0, 0.12, PALE);
    const n = 8, w = f.len / n; for (let i = 0; i < n; i++) { for (let k = 0; k < 7; k++) for (const s of [-0.75, 0.75]) pane(f, (i + 0.5) * w + s, 1.1 + k * 3 + (k ? 0.6 : 0)); m.slab('stone', f, i * w, i * w + 0.9, H(3.75), H(18.9), 0, 0.14, WALL, 1.02, false); }
  }
  for (const s of [-1, 1]) { const v = s < 0 ? V0 - 0.4 : V1 + 0.4, at = (t: number): [number, number] => [EAVE + (TOP - EAVE) * t, v + (R - v) * t], quad = (u0: number, u1: number, a: [number, number], b: [number, number]): void => { if (s < 0) m.slope(p(u0, a[0], a[1]), p(u1, a[0], a[1]), p(u1, b[0], b[1]), p(u0, b[0], b[1]), GREEN); else m.slope(p(u1, a[0], a[1]), p(u0, a[0], a[1]), p(u0, b[0], b[1]), p(u1, b[0], b[1]), GREEN, 0.95); };
    quad(U0, U1, at(0), at(1)); for (let i = 0; i < 12; i++) { const u = U0 + 3 + i * 3.3; if (u > 47) continue; // a band of low windows in the roof
      const [y, z] = at(0.45), f = s < 0 ? face([u - 1.1, z], [u + 1.1, z]) : face([u + 1.1, z], [u - 1.1, z]); m.crate('stone', f, 0, 2.2, H(y - 0.4), H(y + 1.5), -2, 0.2, PALE); m.panel('glass', f, 0.2, 2, H(y + 0.1), H(y + 1.25), 0.23, '#ffffff', 0.95, PANE.room); } }
  { // the gable, bent like a bell, with a cap of lead: two flat recesses with pairs of windows, and a row of small ones over them
    const f = face([U1, V0], [U1, V1]), c = R - V0, L = f.len, arc = [[0, EAVE], [0.6, EAVE + 1], [2, EAVE + 2.6], [4.4, EAVE + 4.9], [6.3, EAVE + 6.6], [7.2, EAVE + 8.2]]; plain(f, 0, L, DEEP, H(EAVE));
    for (let i = 0; i + 1 < arc.length; i++) { const [a, b] = [arc[i], arc[i + 1]], q = [L - a[0], L - b[0]]; m.shape('stone', f, [[a[0], H(a[1])], [q[0], H(a[1])], [q[1], H(b[1])], [b[0], H(b[1])]], 0, WALL); m.shape('stone', ahead(face([f.u, V1], [f.u, V0]), -0.6), [[a[0], H(a[1])], [q[0], H(a[1])], [q[1], H(b[1])], [b[0], H(b[1])]], 0, WALL); m.rake('stone', f, [a[0], H(a[1])], [b[0], H(b[1])], 0.14, -0.6, 0.12, METAL); m.rake('stone', f, [q[1], H(b[1])], [q[0], H(a[1])], 0.14, -0.6, 0.12, METAL); }
    m.crate('stone', f, c - 1.3, c + 1.3, H(EAVE + 7.6), H(EAVE + 8.7), -0.9, 0.2, DARK); m.slab('stone', f, 0, L, H(3.7), H(3.9), 0, 0.12, PALE);
    for (const x of [0, 6.6, 9.6, L - 0.6]) m.slab('stone', f, Math.max(0, x - 0.6), Math.min(L, x + 1), H(3.9), H(18.8), 0, 0.16, WALL, 1.02, false); m.slab('stone', f, 0, L, H(18.6), H(19), 0, 0.16, WALL, 1.02);
    for (const x of [c - 4.1, c + 4.1]) { for (let k = 0; k < 6; k++) for (const s of [-0.8, 0.8]) pane(f, x + s, k ? 4.6 + (k - 1) * 3 + 0.4 : 1.1, 1); for (const s of [-1.5, 0, 1.5]) m.panel('glass', f, x + s - 0.27, x + s + 0.27, H(20), H(21.5), 0.03, '#ffffff', 0.95, PANE.slit); } for (const s of [-0.7, 0.7]) m.panel('glass', f, c + s - 0.25, c + s + 0.25, H(20.8), H(21.4), 0.03, '#ffffff', 0.9, PANE.dark); for (const s of [-0.5, 0, 0.5]) m.panel('stone', f, c + s - 0.06, c + s + 0.06, H(23.6), H(s ? 24.4 : 25), 0.02, DARK, 1, P0);
  }
  { // the hoisting tower in copper
    const T: Plan = [[49.2, -5.9], [56.4, -5.9], [56.4, 2.4], [49.2, 2.4]]; for (const [i, f] of walls(T).entries()) { m.panel('stone', f, 0, f.len, H(24), H(31.6), 0, COPPER, 1, P0); for (let x = 0.6; x < f.len; x += 0.6) m.slab('stone', f, x - 0.02, x + 0.02, H(24), H(31.6), 0, 0.05, COPPER, 0.85, false); if (i === 2 || i === 0) { for (const s of [-0.75, 0, 0.75]) m.panel('glass', f, f.len / 2 + s - 0.33, f.len / 2 + s + 0.33, H(27.6), H(29.6), 0.06, '#ffffff', 0.95, PANE.room); for (const s of [-0.75, 0, 0.75]) m.panel('glass', f, f.len / 2 + s - 0.33, f.len / 2 + s + 0.33, H(26.3), H(26.9), 0.06, '#ffffff', 0.95, PANE.dark); } }
    m.belt(T, H(31.5), H(31.75), 0.4, GREEN); m.spire(grow(T, 0.5), H(31.75), H(36.4), GREEN); m.post(52.8, -1.75, H(36.2), H(39), 0.05, DARK);
  }

  /** A front of glass: a storey in each row, with a line of metal at every floor and posts between the panes. */
  const glazed = (f: Face, y1: number, floors: number, wide = 1.5): void => { const h = y1 / floors, n = Math.max(1, Math.round(f.len / wide)); for (let k = 0; k < floors; k++) m.bays(f, 0, f.len, H(k * h), H((k + 1) * h), f.len / n, PANE.curtain, 0, 1); for (let k = 0; k <= floors; k++) m.slab('stone', f, 0, f.len, H(k * h) - 0.1, H(k * h) + 0.08, 0, 0.09, PALE, 1, false); for (let i = 0; i <= n; i++) { const x = Math.min(f.len - 0.05, (i / n) * f.len); m.slab('stone', f, x, x + 0.05, H(0), H(y1), 0, 0.07, METAL, 1, false); } plain(f, 0, f.len, DEEP, H(0), CONCRETE); };
  // The stairs before the long side: a wall of concrete towards the gable, glass on the other sides.
  for (const [a, b] of [[32.4, 37], [49.05, 53.55]]) { const S: Plan = [[a, V1], [b, V1], [b, 12.1], [a, 12.1]]; for (const [i, f] of walls(S).entries()) { if (i === 0) continue; if (i === 1) { plain(f, 0, f.len, DEEP, H(24.4), CONCRETE); for (const y of [6, 12, 18]) m.slab('stone', f, 0, f.len, H(y), H(y + 0.06), 0, 0.02, DARK, 0.9, false); } else glazed(f, 24, 8); } m.cap(S, H(24.4), ROOF); m.belt(S, H(24.1), H(24.45), 0.1, METAL); m.block([a, V1, b, 12.1], DEEP, H(24)); }

  // The shaft with the lifts, its broad side blank but for three rows of windows no larger than a tile.
  const S: Plan = [[5.2, -9.9], [U0 + 0.6, -9.9], [U0 + 0.6, 6], [5.2, 6]], HIGH = 48;
  for (const [i, f] of walls(S).entries()) { plain(f, 0, f.len, DEEP, H(HIGH), WALL, i === 1 ? 1 : 0.97); if (i === 1) { for (const x of [9.6, 11.2, 12.8]) for (let k = 0; k < 8; k++) { m.slab('stone', f, x - 0.36, x + 0.36, H(24.6 + k * 2.75), H(25.3 + k * 2.75), 0, 0.04, PALE, 1.04, false); } m.slab('stone', f, 0, f.len, H(30.4), H(30.5), 0, 0.03, METAL, 1, false); } }
  m.belt(S, H(HIGH - 0.1), H(HIGH + 0.15), 0.12, METAL); m.cap(S, H(HIGH + 0.15), ROOF); for (const v of [-9, -5, 4.2]) m.crate('stone', face([6, v], [8.6, v]), 0, 2.6, H(HIGH), H(HIGH + 0.9), -1.2, 0, DARK);

  // The silos, three round ones to be seen at the far end, and the glass fronts on both sides of them.
  const B0 = -15.4; for (const f of [face([B0, 5.1], [B0, -9.8])]) for (let i = 0; i < 3; i++) { const w = f.len / 3, sag = 1.45, r = ((w / 2) ** 2 + sag * sag) / (2 * sag), half = Math.asin(w / 2 / r), c = m.at(f, (i + 0.5) * w, 0, sag - r), a = Math.atan2(-f.du, f.dv), d = drum(c[0], c[2], r, a - half, a + half); for (let k = 0; k < 9; k++) m.panel('stone', d, (k / 9) * d.len, ((k + 1) / 9) * d.len, DEEP, H(44), 0, WALL, 1, P0); m.cap(Array.from({ length: 10 }, (_, k): [number, number] => { const q = m.at(d, (k / 9) * d.len, 0, 0.05); return [q[0], q[2]]; }), H(44), ROOF); for (let k = 0; k < 13; k++) m.panel('glass', d, d.len / 2 - 0.8, d.len / 2 + 0.8, H(2 + k * 3.15), H(3.7 + k * 3.15), 0.08, '#ffffff', 0.95, PANE.room); }
  const K: Plan = [[B0 - 0.6, -9.8], [5.2, -9.8], [5.2, 5.1], [B0 - 0.6, 5.1]]; for (const f of [walls(K)[0], walls(K)[2]]) plain(f, 0, f.len, H(38), H(44)); m.cap([[B0, -9.8], [5.2, -9.8], [5.2, 5.1], [B0, 5.1]], H(44), ROOF); for (let i = 0; i < 3; i++) for (const v of [-7.3, -2.4, 2.6]) m.lathe('stone', [-12.6 + i * 5.2, v], [[2.3, H(43.9)], [2.3, H(44.7)], [2.1, H(44.7)]], WALL, 14);
  for (const Q of [[[-17, 5.1], [5.2, 5.1], [5.2, 10.1], [-17, 10.1]], [[-17.1, -15.1], [5, -15.1], [5, -9.8], [-17.1, -9.8]]] as Plan[]) { for (const f of walls(Q)) if (!(f.du > 0 && f.v > 0) && !(f.du < 0 && f.v < 0)) glazed(f, 40, 13, 1.7); else plain(f, 0, f.len, DEEP, H(41), CONCRETE); m.cap(Q, H(41), ROOF); for (const f of walls(Q)) m.panel('glass', f, 0, f.len, H(40), H(41.1), 0.02, '#ffffff', 1, PANE.curtain); m.prism(Q, DEEP, H(41)); }
  m.block([U0, V0, U1, V1], DEEP, H(26)); m.block([-17, -9.9, U0 + 0.6, 6], DEEP, H(44));
  return m;
}
