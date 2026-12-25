import type { Face, Point } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ahead, disc, ngon, type P2 } from '../stortorvet/kit';
import { SOFIENBERG } from './plan';
import { MARK, PANE } from './textures';

const BRICK = '#f6bd9d', DARK = '#bd8a72', STONE = '#7d776d', CAP = '#b3a797', SLATE = '#7d8278', COPPER = '#6fa893', LEAD = '#6b7268', IRON = '#2a2826';
/** The middle of the church, across it, and how steeply its roofs rise. */
const C = 2.2, RISE = 0.86;
const up = (u: number, y: number, v: number): Point => [u, y, v];

/**
 * Sofienberg kirke (Jacob Wilhelm Nordan, 1877) in its park: round-arched windows in yellow-red brick, a tower that stands in the middle of a lower front, clocks
 * under round hoods, and a tall spire of dark copper. The west side and the front have photographs; the east side is made like the west.
 */
export function sofienberg(): Church {
  const m = new Church(), G = SOFIENBERG.ground, H = (h: number): number => G + h, DEEP = G - 3;
  const N0 = -6.7, N1 = 11.1, W = -16.6, E = 12.9, EAVE = H(9.4), RIDGE = EAVE + (N1 - C) * RISE;
  /** A course of stone at the foot of a wall, which climbs with the ground from the front to the choir. */
  const foot = (f: Face): void => { const n = Math.max(1, Math.round(f.len / 5)); for (let i = 0; i < n; i++) m.slab('stone', f, (i / n) * f.len, ((i + 1) / n) * f.len, DEEP, H((f.u + f.du * ((i + 0.5) / n) * f.len + 24) * 0.06 - 0.8), 0, 0.14, STONE); };
  /** Small arches of brick under an edge at `y`. */
  const arcade = (f: Face, y: number, x0 = 0, x1 = f.len): void => { const n = Math.max(1, Math.round((x1 - x0) / 4.6)), w = (x1 - x0) / n; for (let i = 0; i < n; i++) m.panel('decal', f, x0 + i * w, x0 + (i + 1) * w, y - 0.6, y, 0.03, '#ffffff', 1, MARK.frieze); };
  const eave = (f: Face, y: number): void => { arcade(f, y - 0.35); m.slab('brick', f, 0, f.len, y - 0.35, y, 0, 0.26, DARK, 1, false); };
  const arch = (x: number, w: number, y0: number, y1: number, fill = PANE.one) => ({ x, w, y0: H(y0), y1: H(y1), depth: 0.32, arch: true, fill });
  type Arch = ReturnType<typeof arch>;
  /** A wall with round-headed windows, each with a ring of brick and a sill. */
  const pierced = (f: Face, y0: number, y1: number, holes: Arch[], rim = 0.24): void => { m.wall('brick', f, 0, f.len, y0, y1, BRICK, holes); for (const o of holes) { m.archivolt('brick', f, o.x, o.y1 - o.w / 2, o.w / 2, rim, 0.07, DARK); if (o.fill !== PANE.oak) m.slab('stone', f, o.x - o.w / 2 - 0.12, o.x + o.w / 2 + 0.12, o.y0 - 0.18, o.y0, 0, 0.16, CAP); } };
  const metal = (p: Plan, y0: number, q: Plan, y1: number, css: string): void => p.forEach((a, i) => { const j = (i + 1) % p.length, b = p[j]; m.quad('top', up(a[0], y0, a[1]), up(b[0], y0, b[1]), up(q[j][0], y1, q[j][1]), up(q[i][0], y1, q[i][1]), css, [0, 0, 1, 1], 0.92 + (i % 2) * 0.08); });
  /** A roof plane of copper sheets, with its seams. */
  const sheet = (a: Point, b: Point, c: Point, d: Point, k = 1): void => { m.quad('top', a, b, c, d, COPPER, [0, 0, 1, 1], k); };

  // The nave: six windows on each side between buttresses.
  for (const f of [face([W, N0], [E, N0]), face([E, N1], [W, N1])]) {
    const at = (i: number): number => (f.du > 0 ? 2.6 + i * 4.4 : 0.5 + i * 4.4); pierced(f, DEEP, EAVE, Array.from({ length: 6 }, (_, i) => arch(at(i + 0.5), 1.6, 3.3, 7.4, PANE.two)), 0.3); foot(f); eave(f, EAVE);
    for (let i = 0; i <= 6; i++) m.buttress('brick', f, Math.min(f.len - 0.55, Math.max(0.55, at(i))), 1.05, DEEP, H(4.4), H(7.9), 0.95, 0.5, BRICK, CAP);
  }
  m.slope(up(W, EAVE, N0 - 0.35), up(E, EAVE, N0 - 0.35), up(E, RIDGE, C), up(W, RIDGE, C), SLATE); m.slope(up(E, EAVE, N1 + 0.35), up(W, EAVE, N1 + 0.35), up(W, RIDGE, C), up(E, RIDGE, C), SLATE, 0.95);
  for (const f of [face([W, N1], [W, N0]), face([E, N0], [E, N1])]) { // the gables, a little higher than the roof, with an edge of copper; the one to the east ends in a chimney
    const x = f.len / 2, L = f.len, top = RIDGE + 0.4; m.panel('brick', f, 0, L, DEEP, EAVE, 0, BRICK); foot(f); m.shape('brick', f, [[0, EAVE], [L, EAVE], [x, top]], 0, BRICK); m.shape('brick', ahead(face([f.u, f.v + f.dv * L], [f.u, f.v]), -0.5), [[0, EAVE], [L, EAVE], [x, top]], 0, BRICK);
    m.rake('stone', f, [-0.25, EAVE], [x, top + 0.05], 0.24, -0.55, 0.18, COPPER); m.rake('stone', f, [x, top + 0.05], [L + 0.25, EAVE], 0.24, -0.55, 0.18, COPPER);
    for (const e of [0.7, L - 0.7]) { m.buttress('brick', f, e, 1.2, DEEP, H(4.4), H(7.9), 0.9, 0.45, BRICK, CAP); m.crate('brick', f, e - 0.7, e + 0.7, EAVE - 0.5, EAVE + 0.75, -1.2, 0.12, BRICK); m.crate('stone', f, e - 0.8, e + 0.8, EAVE + 0.75, EAVE + 0.95, -1.3, 0.22, COPPER); }
    if (f.dv > 0) { m.crate('brick', f, x - 0.6, x + 0.6, RIDGE - 0.6, RIDGE + 2.3, -0.95, 0.08, BRICK); m.crate('stone', f, x - 0.72, x + 0.72, RIDGE + 1.9, RIDGE + 2.1, -1.05, 0.2, DARK); }
  }

  // The front: a lower block with shoulders on both sides of the tower.
  const F = -23.4, B0 = -4.3, B1 = 8.7, LOW = H(9.2), HALF = 3.52, IN = LOW + (C - B0 - HALF) * RISE;
  {
    const f = face([F, B1], [F, B0]), c = f.len / 2, holes = [c - 4.95, c + 4.95].flatMap((x) => [arch(x, 0.82, 2.4, 4.7), arch(x, 0.82, 6.6, 8.8)]); foot(f);
    for (const [a, b] of [[0, c - HALF], [c + HALF, f.len]]) { const part = holes.filter((o) => o.x > a && o.x < b); m.wall('brick', f, a, b, DEEP, H(5.6), BRICK, part.slice(0, 1)); m.wall('brick', f, a, b, H(5.6), LOW, BRICK, part.slice(1)); for (const o of part) { m.archivolt('brick', f, o.x, o.y1 - 0.41, 0.41, 0.22, 0.07, DARK); m.slab('stone', f, o.x - 0.55, o.x + 0.55, o.y0 - 0.18, o.y0, 0, 0.16, CAP); } }
    m.shape('brick', f, [[0, LOW], [c - HALF, LOW], [c - HALF, IN]], 0, BRICK); m.shape('brick', f, [[c + HALF, LOW], [f.len, LOW], [c + HALF, IN]], 0, BRICK); m.rake('stone', f, [-0.2, LOW], [c - HALF, IN], 0.24, -0.4, 0.2, COPPER); m.rake('stone', f, [c + HALF, IN], [f.len + 0.2, LOW], 0.24, -0.4, 0.2, COPPER);
    for (const e of [0.55, f.len - 0.55]) m.buttress('brick', f, e, 1.1, DEEP, H(4), H(7.7), 1.1, 0.6, BRICK, CAP);
    for (const s of [face([F, B0], [W, B0]), face([W, B1], [F, B1])]) { const x = s.len / 2; m.wall('brick', s, 0, s.len, DEEP, H(5.6), BRICK, [arch(x, 1.5, 0.5, 3.4, PANE.oak)]); m.wall('brick', s, 0, s.len, H(5.6), LOW, BRICK, [arch(x, 0.82, 6.4, 8.4)]); for (let k = 0; k < 2; k++) m.archivolt('brick', s, x, H(2.65), 0.75 + k * 0.26, 0.27, 0.08 + k * 0.07, k ? BRICK : DARK); m.archivolt('brick', s, x, H(7.99), 0.41, 0.22, 0.07, DARK); foot(s); eave(s, LOW); for (let k = 0; k < 9; k++) m.bar(s, x - 1.1 - k * 0.1, x + 1.1 + k * 0.1, DEEP, H(0.5 - k * 0.17), 0, 1.1 + k * 0.32, '#a39a90', 1 - (k % 2) * 0.05); m.buttress('brick', s, s.du > 0 ? 0.55 : s.len - 0.55, 1.1, DEEP, H(4), H(7.7), 1.1, 0.6, BRICK, CAP); }
    m.slope(up(F, LOW, B0 - 0.3), up(W, LOW, B0 - 0.3), up(W, IN, C - HALF), up(F, IN, C - HALF), SLATE); m.slope(up(W, LOW, B1 + 0.3), up(F, LOW, B1 + 0.3), up(F, IN, C + HALF), up(W, IN, C + HALF), SLATE, 0.95);
  }

  // The tower: the door under three rings of brick, a round window, a slit, two arches for the bells, and a clock in a round hood on every side.
  const T0 = -23.8, T1 = T0 + 2 * HALF, P: Plan = [[T0, C - HALF], [T1, C - HALF], [T1, C + HALF], [T0, C + HALF]], mid: P2 = [T0 + HALF, C], TOP = H(28.3);
  walls(P).forEach((f, i) => {
    const x = f.len / 2, L = f.len, front = i === 3, low = front ? DEEP : i === 1 ? RIDGE - 3 : LOW;
    m.wall('brick', f, 0, L, low, H(12.6), BRICK, front ? [arch(x, 2.2, 0.7, 4.5, PANE.oak)] : []); m.wall('brick', f, 0, L, H(12.6), H(20.6), BRICK, i === 1 ? [] : [arch(x, 0.85, 14.6, 17.8)]); m.wall('brick', f, 0, L, H(20.6), TOP, BRICK, [arch(x - 0.72, 1.1, 21.5, 24.3, PANE.dark), arch(x + 0.72, 1.1, 21.5, 24.3, PANE.dark)]);
    if (i !== 1) { m.archivolt('brick', f, x, H(17.375), 0.425, 0.22, 0.07, DARK); m.slab('stone', f, x - 0.6, x + 0.6, H(14.42), H(14.6), 0, 0.16, CAP); }
    for (const e of [0.32, L - 0.32]) { m.slab('brick', f, e - 0.32, e + 0.32, front ? DEEP : LOW, H(20), 0, 0.14, BRICK, 1, false); m.slab('brick', f, e - 0.32, e + 0.32, H(20.6), H(27.4), 0, 0.14, BRICK, 1, false); }
    arcade(f, H(20.3), 0.64, L - 0.64); m.slab('brick', f, -0.1, L + 0.1, H(20.3), H(20.6), 0, 0.2, DARK); m.slab('stone', f, 0, L, H(20.6), H(20.72), 0, 0.24, CAP); arcade(f, H(27.4), 0.64, L - 0.64);
    for (const s of [-1, 1]) { m.archivolt('brick', f, x + s * 0.72, H(23.75), 0.55, 0.2, 0.08, DARK); for (let k = 0; k < 4; k++) m.slab('stone', f, x + s * 0.72 - 0.5, x + s * 0.72 + 0.5, H(21.7 + k * 0.5), H(21.78 + k * 0.5), -0.3, -0.15, '#5a4a42', 0.8, false); }
    const q = m.at(f, x, 0, -0.05); m.tube([{ p: [q[0], H(21.5), q[2]], r: 0.13 }, { p: [q[0], H(23.6), q[2]], r: 0.13 }], CAP, 8); m.archivolt('brick', f, x, H(23.7), 1.75, 0.34, 0.16, BRICK); m.archivolt('brick', f, x, H(23.7), 1.45, 0.3, 0.08, DARK); m.slab('stone', f, x - 1.6, x + 1.6, H(21.3), H(21.5), 0, 0.2, CAP); m.shape('brick', f, disc(x, H(24.75), 0.24, 10), 0.05, DARK);
    m.slab('brick', f, -0.2, L + 0.2, H(27.4), H(27.9), 0, 0.26, DARK); m.slab('stone', f, -0.45, L + 0.45, H(27.9), H(28.4), 0, 0.5, COPPER);
    const t = ahead(f, 0.3), r = 1.55, half = Array.from({ length: 13 }, (_, k): [number, number] => [x + Math.cos((k / 12) * Math.PI) * r, H(28.5) + Math.sin((k / 12) * Math.PI) * r]); // the hood over the clock
    m.shape('brick', t, [[x - r, H(26.9)], [x + r, H(26.9)], ...half], 0.05, BRICK); for (const e of [x - r, x + r - 0.02]) m.slab('brick', t, e, e + 0.02, H(26.9), H(28.5), -0.3, 0.05, BRICK, 0.9, false); m.archivolt('stone', t, x, H(28.5), r, 0.2, 0.22, COPPER); m.shape('stone', t, disc(x, H(28.35), 1.16, 24), 0.08, DARK); m.panel('decal', t, x - 1.04, x + 1.04, H(27.31), H(29.39), 0.11, '#ffffff', 1, MARK.clockRed);
    for (let k = 0; k < 8; k++) { const a = half[k + 2], b = half[k + 3], hi = (p: [number, number], o: number): Point => m.at(t, p[0], p[1] + 0.18, o); m.quad('top', hi(a, 0.2), hi(a, -1.9), hi(b, -1.9), hi(b, 0.2), COPPER, [0, 0, 1, 1], 0.95); }
    if (!front) return;
    foot(f); for (let k = 0; k < 3; k++) { m.archivolt('brick', f, x, H(3.4), 1.1 + k * 0.42, 0.43, 0.08 + k * 0.1, k % 2 ? BRICK : DARK); for (const s of [-1, 1]) m.slab('brick', f, x + s * (1.31 + k * 0.42) - 0.215, x + s * (1.31 + k * 0.42) + 0.215, DEEP, H(3.4), 0, 0.08 + k * 0.1, k % 2 ? BRICK : DARK, 1, false); }
    m.shape('brick', f, disc(x, H(10.2), 1.45, 24), 0.06, DARK); m.shape('stone', f, disc(x, H(10.2), 1.16, 24), 0.1, IRON); m.panel('glass', f, x - 0.95, x + 0.95, H(9.25), H(11.15), 0.12, '#ffffff', 1, PANE.rose); m.slab('stone', f, 0, L, H(6.3), H(6.5), 0, 0.16, CAP); m.slab('stone', f, 0, L, H(12.4), H(12.6), 0, 0.18, CAP);
    for (let k = 0; k < 12; k++) m.bar(f, x - 2 - k * 0.12, x + 2 + k * 0.12, DEEP, H(0.68 - k * 0.17), 0, 1.3 + k * 0.34, '#a39a90', 1 - (k % 2) * 0.05);
  });
  const o8 = (r: number): Plan => ngon(mid[0], mid[1], r / Math.cos(Math.PI / 8), 8, Math.PI / 8);
  metal(grow(P, 0.5), H(28.4), grow(P, -1.15), H(30.3), COPPER); metal(o8(2.75), H(29.9), o8(2.3), H(31.3), LEAD); metal(o8(2.3), H(31.3), o8(0.14), H(46), LEAD);
  for (const [i, a] of o8(2.32).entries()) { const b = o8(0.15)[i]; m.rod(up(a[0], H(31.3), a[1]), up(b[0], H(46), b[1]), 0.05, '#565d54'); }
  m.egg([mid[0], H(46.2), mid[1]], [0.32, 0.32, 0.32], COPPER); m.post(mid[0], mid[1], H(46.3), H(47.6), 0.04, IRON); m.egg([mid[0], H(47.6), mid[1]], [0.14, 0.14, 0.14], '#b08c3c');

  // The choir, lower and narrower, with three sides at its end, under copper.
  const Q: Plan = [[E, -2.5], [19.4, -2.5], [22.5, 0.2], [22.5, 4.2], [19.4, 6.9], [E, 6.9]], CE = H(9.3), CR = H(13.2), tip: P2 = [18.4, C];
  walls(Q).slice(0, 5).forEach((f, i) => { const side = i === 0 || i === 4, n = side ? [f.len / 2] : [f.len / 2 - 0.62, f.len / 2 + 0.62]; pierced(f, DEEP, CE, n.map((x) => arch(x, side ? 1 : 0.85, side ? 7.2 : 5, side ? 8.7 : 7.7)), 0.2); foot(f); eave(f, CE); if (i > 0) m.buttress('brick', f, 0.35, 0.7, DEEP, H(3.4), H(6.6), 0.7, 0.4, BRICK, CAP); });
  const o = grow(Q, 0.35), at = (p: P2, y: number): Point => up(p[0], y, p[1]);
  sheet(at([E, o[0][1]], CE), at(o[1], CE), at(tip, CR), at([E, C], CR)); for (const i of [1, 2, 3]) sheet(at(o[i], CE), at(o[i + 1], CE), at(tip, CR), at(tip, CR), 0.9 + i * 0.03); sheet(at(o[4], CE), at([E, o[5][1]], CE), at([E, C], CR), at(tip, CR));
  // A low room on each side of it, with a door to the park at the end.
  for (const s of [-1, 1] as const) {
    const a = s < 0 ? -9.2 : N1, b = s < 0 ? -2.5 : 6.9, y = H(4.7), hi = H(7), R = 18.8, long = s < 0 ? face([E, a], [R, a]) : face([R, a], [E, a]), end = s < 0 ? face([R, a], [R, b]) : face([R, b], [R, a]);
    pierced(long, DEEP, y, [arch(long.len * 0.3, 1, 1.7, 3.6), arch(long.len * 0.7, 1.3, 0.4, 3.3, PANE.oak)], 0.2); foot(long); eave(long, y); pierced(end, DEEP, y, [arch(end.len / 2, 1, 1.7, 3.6)], 0.2); foot(end); m.shape('brick', end, s < 0 ? [[0, y], [end.len, y], [end.len, hi]] : [[0, y], [end.len, y], [0, hi]], 0, BRICK);
    if (s < 0) { const w = face([E, N0], [E, a]); m.panel('brick', w, 0, w.len, DEEP, y, 0, BRICK); m.shape('brick', w, [[0, y], [w.len, y], [0, y + (hi - y) * 0.37]], 0, BRICK); }
    if (s < 0) sheet(up(E - 0.05, y, a - 0.3), up(R + 0.3, y, a - 0.3), up(R + 0.3, hi, b), up(E - 0.05, hi, b)); else sheet(up(R + 0.3, y, a + 0.3), up(E, y, a + 0.3), up(E, hi, b), up(R + 0.3, hi, b));
    m.block([E, Math.min(a, b), R, Math.max(a, b)], DEEP, H(5.5));
  }
  m.block([T0, C - HALF, T1, C + HALF], DEEP, H(34)); m.block([F, B0, W, B1], DEEP, LOW); m.block([W, N0, E, N1], DEEP, H(12)); m.block([E, -2.5, 21, 6.9], DEEP, H(10));
  return m;
}
