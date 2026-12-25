import type { Cell, Face, Point } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { ahead, disc, type P2 } from '../stortorvet/kit';
import { WINDOW } from '../stortorvet/textures';
import { Church } from './kit';
import { FROGNER } from './plan';

const ROCK = '#b3a596', TRIM = '#c9b1a1', FOOT = '#a8988a', SLATE = '#b4b9b2', COPPER = '#86cbb2', BRONZE = '#5f9c8c', WOOD = '#a9753f', IRON = '#2a2826', CAP = '#8d8a80';

/**
 * Frogner kirke (Ivar Næss, 1907): rough granite with dressed stone round every opening, the gable towards Bygdøy allé with three tall windows
 * over a low porch, the tower to the left of it under a plain pointed roof of copper. All openings are round-headed. The front is from
 * photographs, the right side from one of 1908; the left side, the choir and the hall behind it have the survey's walls and roofs, and windows
 * taken to be like the others.
 */
export function frogner(): Church {
  const m = new Church(), G = FROGNER.ground, DEEP = G - 3.5, H = (h: number): number => G + h, up = (u: number, y: number, v: number): Point => [u, y, v];
  const FRONT = 3.3, END = 31.5, L = 7.6, R = -8, EAVES = H(12.2), RIDGE = H(21.6), AISLE = 14.5, LOW = H(10.7);
  const wall = (f: Face, y0: number, y1: number, k = 1): void => m.panel('yellow', f, 0, f.len, y0, y1, 0, ROCK, k);
  const foot = (f: Face, x0 = 0, x1 = f.len): void => m.slab('stone', f, x0, x1, DEEP, H(0.9), 0, 0.14, FOOT);
  const eaves = (f: Face, y: number): void => { m.slab('stone', f, 0, f.len, y - 0.35, y, 0, 0.3, TRIM, 1, false); for (let x = 0.5; x < f.len - 0.2; x += 1.1) m.slab('stone', f, x - 0.13, x + 0.13, y - 0.65, y - 0.35, 0, 0.22, TRIM, 0.92, false); };
  /** A round-headed window in dressed stone, with bars of iron. */
  const light = (f: Face, x: number, w: number, y0: number, y1: number, rim = 0.3, cell: Cell = WINDOW.lead): void => {
    m.blind('stone', f, x, w, y0, y1, cell, TRIM, rim); for (let y = y0 + 0.9; y < y1 - w / 2; y += 0.9) m.slab('stone', f, x - w / 2, x + w / 2, y - 0.03, y + 0.03, 0, 0.06, IRON, 1, false);
  };
  /** Small square ones, three in a row, in one frame. */
  const three = (f: Face, x: number, y0: number, y1: number, w = 0.52): void => { m.slab('stone', f, x - w * 2.6, x + w * 2.6, y0 - 0.22, y1 + 0.26, 0, 0.05, TRIM, 1, false); for (const s of [-1, 0, 1]) m.panel('glass', f, x + s * w * 1.65 - w / 2, x + s * w * 1.65 + w / 2, y0, y1, 0.07, '#ffffff', 0.8, WINDOW.lead); };
  /** Doors under a round arch in steps, with a plain field over them. */
  const portal = (f: Face, x: number, w: number, y0: number, spring: number, rings: number, door: Cell, css = '#ffffff'): void => {
    const r = w / 2; m.panel('glass', f, x - r, x + r, y0, spring, 0.04, css, 1, door); m.slab('stone', f, x - 0.03, x + 0.03, y0, spring, 0, 0.08, IRON, 1, false);
    m.shape('stone', f, Array.from({ length: 11 }, (_, i): P2 => [x + Math.cos((i / 10) * Math.PI) * r, spring + Math.sin((i / 10) * Math.PI) * r]), 0.05, TRIM, 1.04); m.slab('stone', f, x - r, x + r, spring - 0.05, spring + 0.25, 0, 0.12, TRIM);
    for (let k = 0; k < rings; k++) { const q = r + k * 0.36; m.archivolt('stone', f, x, spring, q, 0.36, 0.14 + k * 0.1, k % 2 ? FOOT : TRIM); for (const s of [-1, 1]) { const e = x + s * (q + 0.18); m.slab('stone', f, e - 0.18, e + 0.18, y0 - 0.4, spring, 0, 0.14 + k * 0.1, k % 2 ? FOOT : TRIM); } }
  };
  const quoins = (f: Face, y0: number, y1: number): void => { for (let y = y0, k = 0; y < y1 - 0.2; y += 0.7, k++) for (const e of [0, 1]) { const w = k % 2 ? 0.5 : 0.78; m.slab('stone', f, e ? f.len - w : 0, e ? f.len : w, y, Math.min(y1, y + 0.7), 0, 0.05, TRIM, 0.94 + 0.06 * (k % 2), false); } };
  /** Lamps of iron and glass beside the doors. */
  const lamp = (f: Face, x: number): void => { m.crate('stone', f, x - 0.05, x + 0.05, H(3.55), H(3.62), 0, 0.5, IRON); m.crate('stone', f, x - 0.17, x + 0.17, H(2.95), H(3.5), 0.28, 0.62, '#e2dba8'); m.crate('stone', f, x - 0.26, x + 0.26, H(3.5), H(3.62), 0.19, 0.71, BRONZE); };
  const steps = (f: Face, x: number, half: number, top: number, n: number, out = 0.05): void => { for (let k = 0; k < n; k++) m.bar(f, x - half - k * 0.12, x + half + k * 0.12, DEEP, H(top - k * 0.16), out, 0.85 + k * 0.34, FOOT, 1.02 - k * 0.02); };

  // The nave under its steep roof, and the aisle to the left under a flat one.
  const right = face([FRONT, R], [END, R]), left = face([END, AISLE], [7.3, AISLE]);
  wall(right, DEEP, EAVES); foot(right); eaves(right, EAVES);
  // On the right five bays between buttresses, each with a round window over three narrow ones; the first piece of the wall is blank.
  for (let i = 0; i <= 5; i++) m.buttress('yellow', right, 5 + i * 4.55, 0.85, DEEP, H(6.6), H(10.6), 0.95, 0.55, ROCK, CAP);
  for (let i = 0; i < 5; i++) {
    const x = 7.28 + i * 4.55, y = H(8.5), ring = (q: number) => disc(x, y, q, 18); m.shape('stone', right, ring(1.2), 0.05, TRIM); m.shape('glass', right, ring(0.9), 0.08, '#6f7f8a'); m.archivolt('stone', right, x, y, 1.2, 0.3, 0.14, TRIM); for (const s of [-1, 1]) m.slab('stone', right, x + s * 1.35 - 0.15, x + s * 1.35 + 0.15, H(3.7), y, 0, 0.14, TRIM);
    for (const a of [0, 60, 120]) { const e = (a * Math.PI) / 180, o = (q: number): Point => m.at(right, x + Math.cos(e) * q, y + Math.sin(e) * q, 0.1); m.rod(o(-0.88), o(0.88), 0.045, TRIM); }
    for (const s of [-0.78, 0, 0.78]) light(right, x + s, 0.52, H(4), H(s ? 6.5 : 6.8), 0.12); m.slab('stone', right, x - 1.5, x + 1.5, H(3.45), H(3.7), 0, 0.2, TRIM);
  }
  wall(left, DEEP, LOW); foot(left); eaves(left, LOW); for (let i = 0; i < 5; i++) for (const s of [-1.05, 1.05]) light(left, 2.6 + i * 4.75 + s, 1.25, H(3.4), H(8.8)); for (let i = 1; i < 5; i++) m.buttress('yellow', left, 0.2 + i * 4.75, 0.8, DEEP, H(4), H(8.6), 0.8, 0.4, ROCK, CAP);
  m.slope(up(FRONT, EAVES - 0.3, R - 0.35), up(END + 0.2, EAVES - 0.3, R - 0.35), up(END + 0.2, RIDGE, -0.2), up(FRONT, RIDGE, -0.2), SLATE); m.slope(up(END + 0.2, EAVES + 0.4, L), up(FRONT, EAVES + 0.4, L), up(FRONT, RIDGE, -0.2), up(END + 0.2, RIDGE, -0.2), SLATE, 0.96);
  m.slope(up(END + 0.2, LOW, AISLE + 0.35), up(7.3, LOW, AISLE + 0.35), up(7.3, H(13.2), L), up(END + 0.2, H(13.2), L), SLATE, 0.97);
  const west = face([FRONT, L], [FRONT, R]), east = face([END, R], [END, AISLE]), mid = L + 0.2, wide = west.len;
  // The gable of the front, whose edges sweep up to the cross.
  const TIP = H(23.4), edge: P2[] = [[wide, EAVES], [mid + 4.6, H(16.6)], [mid + 2.1, H(19.9)], [mid + 0.95, H(21.9)], [mid + 0.55, TIP]], sweep: P2[] = [...edge, ...edge.slice().reverse().map(([x, y]): P2 => [x === wide ? 0 : 2 * mid - x, y])];
  wall(west, DEEP, EAVES); foot(west);
  for (const [f, k] of [[west, 1], [ahead(face([FRONT, R], [FRONT, L]), 0.6), 0.9]] as const) for (let i = 0; i + 1 < edge.length; i++) { const [a, b] = [edge[i], edge[i + 1]], flip = (x: number): number => (k < 1 ? wide - x : x), other = (x: number): number => (x === wide ? 0 : 2 * mid - x); const q = [flip(other(a[0])), flip(a[0]), flip(b[0]), flip(other(b[0]))]; m.shape('yellow', f, k < 1 ? [[q[1], a[1]], [q[0], a[1]], [q[3], b[1]], [q[2], b[1]]] : [[q[0], a[1]], [q[1], a[1]], [q[2], b[1]], [q[3], b[1]]], 0, ROCK, k); }
  for (let i = 0; i + 1 < sweep.length; i++) { const a = sweep[i], b = sweep[i + 1]; if (Math.abs(a[0] - b[0]) < 1.2 && a[1] === b[1]) continue; const p = i < edge.length - 1, lo = p ? b : a, hi = p ? a : b; m.rake('stone', west, [lo[0], lo[1] - 0.12], [hi[0], hi[1] - 0.12], 0.3, -0.75, 0.16, TRIM); }
  const cross = (f: Face, x: number, y: number, s: number, a = -0.35, b = 0.05): void => { m.crate('stone', f, x - 0.5 * s, x + 0.5 * s, y, y + 0.35 * s, a - 0.1, b + 0.1, TRIM); m.crate('stone', f, x - 0.16 * s, x + 0.16 * s, y + 0.35 * s, y + 2 * s, a, b, TRIM); m.crate('stone', f, x - 0.62 * s, x + 0.62 * s, y + 1.2 * s, y + 1.5 * s, a, b, TRIM); m.archivolt('stone', f, x, y + 1.35 * s, 0.32 * s, 0.13 * s, b + 0.03, TRIM); };
  cross(west, mid, TIP, 1.05); m.slab('stone', west, mid - 0.16, mid + 0.16, H(20.6), TIP, 0, 0.16, TRIM, 1, false);
  // Three tall windows between columns, and over them a figure in a niche.
  for (const [i, x] of [mid - 2.25, mid, mid + 2.25].entries()) {
    const top = H(i === 1 ? 13.3 : 13); light(west, x, 1.45, H(6.9), top, 0.26); m.archivolt('stone', west, x, top - 0.725, 0.98, 0.3, 0.24, TRIM, 0.95); for (const s of [-0.45, 0, 0.45]) m.slab('stone', west, x + s - 0.025, x + s + 0.025, H(6.9), top - 0.5, 0, 0.055, IRON, 1, false);
  }
  for (const s of [-3.45, -1.12, 1.12, 3.45]) for (const o of Math.abs(s) > 2 ? [0] : [-0.13, 0.13]) { const p = m.at(west, mid + s + o, 0, 0.2); m.tube([{ p: [p[0], H(6.9), p[2]], r: 0.15 }, { p: [p[0], H(12.05), p[2]], r: 0.14 }], TRIM, 8); m.crate('stone', west, mid + s + o - 0.22, mid + s + o + 0.22, H(12.05), H(12.4), 0, 0.42, TRIM); }
  m.slab('stone', west, mid - 3.9, mid + 3.9, H(6.45), H(6.9), 0, 0.42, TRIM);
  { const y = H(15.6), p = m.at(west, mid, 0, 0.32); m.blind('stone', west, mid, 1.15, y, H(18.7), [0.31, 0.39, 0.32, 0.4], TRIM, 0.3); m.crate('stone', west, mid - 0.45, mid + 0.45, y - 0.3, y, 0, 0.6, TRIM); m.crate('stone', west, mid - 0.22, mid + 0.22, y - 0.9, y - 0.3, 0, 0.36, TRIM); m.tube([{ p: [p[0], y, p[2]], r: 0.36 }, { p: [p[0], y + 0.9, p[2]], r: 0.27 }, { p: [p[0], y + 1.75, p[2]], r: 0.31 }, { p: [p[0], y + 2.02, p[2]], r: 0.1 }], BRONZE, 8); m.egg([p[0], y + 2.22, p[2]], [0.16, 0.22, 0.16], BRONZE); }
  // A small stone turret on the right-hand corner.
  { const p = m.at(west, wide - 0.35, 0, 0.1); m.tube([{ p: [p[0], H(9.6), p[2]], r: 0.1 }, { p: [p[0], H(10.4), p[2]], r: 0.62 }, { p: [p[0], H(14.4), p[2]], r: 0.62 }], TRIM, 8); m.tube([{ p: [p[0], H(14.4), p[2]], r: 0.8 }, { p: [p[0], H(14.65), p[2]], r: 0.8 }, { p: [p[0], H(14.65), p[2]], r: 0.7 }, { p: [p[0], H(17), p[2]], r: 0.1 }], TRIM, 8); m.egg([p[0], H(17.15), p[2]], [0.2, 0.24, 0.2], TRIM); }

  // The porch across the foot of it: a lean-to of copper, and in the middle the portal under a gable of its own that sweeps up like the great one.
  const P0 = 0.2, porch = face([P0, 7.5], [P0, -7.6]), PE = H(4), PT = H(5.3); wall(porch, DEEP, PE); foot(porch); eaves(porch, PE);
  m.slope(up(P0 - 0.3, PE, 7.5), up(P0 - 0.3, PE, -7.9), up(FRONT, PT, -7.9), up(FRONT, PT, 7.5), COPPER); { const f = face([P0, -7.6], [FRONT, -7.6]); wall(f, DEEP, PE); foot(f); m.shape('yellow', f, [[0, PE], [f.len, PE], [f.len, PT]], 0, ROCK); three(f, f.len / 2, H(2), H(3.1), 0.3); }
  for (const x of [3.3, 11.1]) for (const s of [-0.42, 0.42]) { m.slab('stone', porch, x + s - 0.36, x + s + 0.36, H(1.6), H(3.25), 0, 0.05, TRIM, 1, false); m.panel('glass', porch, x + s - 0.25, x + s + 0.25, H(1.75), H(3.1), 0.08, '#ffffff', 0.8, WINDOW.lead); }
  m.panel('glass', porch, 12.9, 13.9, H(0.7), H(2.9), 0.05, '#d9a465', 1, WINDOW.oak); m.slab('stone', porch, 12.6, 14.2, H(2.9), H(3.2), 0, 0.12, TRIM); steps(porch, 13.4, 0.75, 0.7, 4);
  { const A0 = -0.45, f = face([A0, 2.95], [A0, -2.95]), x = f.len / 2, top = H(7.5), side: P2[] = [[f.len, H(4.5)], [x + 1.35, H(6)], [x + 0.55, H(6.95)], [x + 0.28, top]];
    wall(f, DEEP, H(4.5)); for (const g of [face([A0, -2.95], [FRONT, -2.95]), face([FRONT, 2.95], [A0, 2.95])]) wall(g, DEEP, H(4.5));
    for (let i = 0; i + 1 < side.length; i++) { const [a, b] = [side[i], side[i + 1]]; m.shape('yellow', f, [[f.len - a[0], a[1]], a, b, [f.len - b[0], b[1]]], 0, ROCK); m.rake('stone', f, [f.len - a[0], a[1] - 0.06], [f.len - b[0], b[1] - 0.06], 0.2, -0.4, 0.14, TRIM); m.rake('stone', f, [b[0], b[1] - 0.06], [a[0], a[1] - 0.06], 0.2, -0.4, 0.14, TRIM);
      const k = (q: P2, d: number): Point => m.at(f, q[0], q[1] + 0.16, d), n = (q: P2, d: number): Point => m.at(f, f.len - q[0], q[1] + 0.16, d), back = -3.75; m.slope(k(a, 0.1), k(a, back), k(b, back), k(b, 0.1), COPPER); m.slope(n(a, back), n(a, 0.1), n(b, 0.1), n(b, back), COPPER, 0.95); }
    portal(f, x, 2.3, H(0.85), H(3.05), 3, WINDOW.black, '#cfc6b4'); cross(f, x, top, 0.62); for (const s of [-2.45, 2.45]) lamp(f, x + s); steps(f, x, 1.9, 0.85, 5); for (const s of [-1, 1]) m.bar(f, x + s * 2.55 - 0.28, x + s * 2.55 + 0.28, DEEP, H(1.05), 0, 1.9, FOOT); }

  // The tower.
  const T: Plan = [[0.35, 7.55], [7.35, 7.55], [7.35, 14.55], [0.35, 14.55]], TOP = H(21.1), at: P2 = [3.85, 11.05];
  walls(T).forEach((f, i) => {
    const x = f.len / 2; wall(f, DEEP, TOP); if (i !== 0) foot(f); quoins(f, H(0.9), H(20)); m.slab('stone', f, 0, f.len, H(14.55), H(14.9), 0, 0.12, TRIM, 1, false); eaves(f, TOP);
    // The bells hang behind two tall openings a side, with columns between them.
    for (const s of [-1.05, 1.05]) { m.blind('stone', f, x + s, 1.4, H(15.2), H(19.4), WINDOW.black, TRIM, 0.3); m.archivolt('stone', f, x + s, H(18.7), 1, 0.24, 0.2, TRIM, 0.95); m.panel('stone', f, x + s - 0.45, x + s + 0.45, H(15.6), H(18.6), 0.05, WOOD, 0.62); for (const e of [-0.86, 0.86]) { const p = m.at(f, x + s + e, 0, 0.16); m.tube([{ p: [p[0], H(15.3), p[2]], r: 0.13 }, { p: [p[0], H(18.4), p[2]], r: 0.12 }], TRIM, 6); m.crate('stone', f, x + s + e - 0.19, x + s + e + 0.19, H(18.4), H(18.7), 0, 0.34, TRIM); } }
    if (i === 1) return;
    if (i !== 0) three(f, x, H(6.7), H(7.8)); three(f, x, H(12.9), H(13.9)); light(f, x, 0.62, H(9.7), H(11.8), 0.24);
    if (i === 3) { portal(f, x, 1.95, H(0.75), H(3.3), 3, WINDOW.oak, '#d9a465'); for (const s of [-2.2, 2.2]) lamp(f, x + s); steps(f, x, 1.5, 0.75, 4); }
  });
  const hip = grow(T, 0.45), flare = grow(T, -0.55); m.loft(hip, TOP - 0.05, flare, H(23), COPPER); m.spire(flare, H(23), H(30.4), COPPER, at); m.cap(hip, TOP - 0.06, TRIM, 0.7);
  m.egg([at[0], H(30.4), at[1]], [0.32, 0.4, 0.32], COPPER); cross(face([at[0], at[1] + 1], [at[0], at[1] - 1]), 1, H(30.6), 0.6, -0.1, 0.1); m.post(at[0], at[1], H(31.6), H(33.2), 0.03, IRON, 4);

  // The wall behind the nave, the choir, and across its end the hall of the parish.
  wall(east, DEEP, LOW); { const a = -R; m.shape('yellow', east, [[0, LOW], [a + L, LOW], [a + L, H(13)], [a - 0.2, RIDGE], [0, EAVES]], 0, ROCK); m.rake('stone', east, [-0.1, EAVES - 0.1], [a - 0.2, RIDGE + 0.1], 0.36, -0.5, 0.12, TRIM); m.rake('stone', east, [a - 0.2, RIDGE + 0.1], [a + L, EAVES + 0.7], 0.36, -0.5, 0.12, TRIM); m.crate('stone', east, a - 0.9, a + 0.5, RIDGE - 0.2, RIDGE + 1.2, -0.5, 0.15, TRIM); m.shape('yellow', east, [[a + L, LOW], [east.len, LOW], [a + L, H(13.2)]], 0, ROCK); }
  const C = 5.7, CE = H(9.4), CR = H(15.6), CEND = 40.2;
  for (const f of [face([END, -C], [CEND, -C]), face([CEND, -C], [CEND, C]), face([CEND, C], [END, C])]) { wall(f, DEEP, CE); eaves(f, CE); } for (const [f, s] of [[face([END, -C], [CEND, -C]), 1], [face([CEND, C], [END, C]), -1]] as const) light(f, f.len / 2 - s * 2.2, 1.3, H(3.6), H(8.4));
  m.slope(up(END, CE, -C - 0.3), up(CEND + 0.3, CE, -C - 0.3), up(CEND - 1.4, CR, 0), up(END, CR, 0), SLATE); m.slope(up(CEND + 0.3, CE, C + 0.3), up(END, CE, C + 0.3), up(END, CR, 0), up(CEND - 1.4, CR, 0), SLATE, 0.96); m.slope(up(CEND + 0.3, CE, -C - 0.3), up(CEND + 0.3, CE, C + 0.3), up(CEND - 1.4, CR, 0), up(CEND - 1.4, CR, 0), SLATE, 0.92);
  const hall: Plan = [[35.2, -15], [43.5, -15], [43.5, 21.2], [35.2, 21.2]], HE = H(7.6), HR = H(9.8), k = 39.35, d = 2.6; walls(hall).forEach((f) => { wall(f, DEEP, HE); foot(f); eaves(f, HE); const n = Math.floor(f.len / 3); for (let j = 0; j < n; j++) light(f, ((j + 0.5) / n) * f.len, 1.05, H(3), H(6.1), 0.22); });
  m.slope(up(43.9, HE, -15.4), up(43.9, HE, 21.6), up(k, HR, 21.2 - d), up(k, HR, -15 + d), SLATE); m.slope(up(34.8, HE, 21.6), up(34.8, HE, -15.4), up(k, HR, -15 + d), up(k, HR, 21.2 - d), SLATE, 0.96); m.slope(up(34.8, HE, -15.4), up(43.9, HE, -15.4), up(k, HR, -15 + d), up(k, HR, -15 + d), SLATE, 0.93); m.slope(up(43.9, HE, 21.6), up(34.8, HE, 21.6), up(k, HR, 21.2 - d), up(k, HR, 21.2 - d), SLATE, 0.93);
  { const f = face([44.4, -5.1], [44.4, 5.5]); wall(f, DEEP, HE - 0.7); foot(f); for (const g of [face([43.5, -5.1], [44.4, -5.1]), face([44.4, 5.5], [43.5, 5.5])]) { wall(g, DEEP, HE - 0.7); foot(g); } m.cap([[43.5, -5.1], [44.5, -5.1], [44.5, 5.5], [43.5, 5.5]], HE - 0.7, SLATE); for (const x of [1.7, 5.3, 8.9]) light(f, x, 1.05, H(3), H(6.1), 0.22); }
  const room: Plan = [[23.3, AISLE], [31.3, AISLE], [31.3, 17.3], [23.3, 17.3]]; walls(room).forEach((f, i) => { if (i === 0) return; wall(f, DEEP, H(8.2)); foot(f); eaves(f, H(8.2)); if (i === 2) for (const x of [2, 4, 6]) light(f, x, 0.9, H(3), H(6), 0.22); }); m.slope(up(31.6, H(8.2), 17.6), up(23, H(8.2), 17.6), up(23, H(9.5), AISLE), up(31.6, H(9.5), AISLE), SLATE);

  m.prism(T, DEEP, H(26)); m.block([FRONT, R, END, L], DEEP, H(15)); m.block([7.3, L, END, AISLE], DEEP, LOW); m.block([P0, -7.6, FRONT, 7.5], DEEP, PE); m.block([-0.45, -2.95, P0, 2.95], DEEP, H(5)); m.block([END, -C, CEND, C], DEEP, H(12)); m.prism(hall, DEEP, HE); m.prism(room, DEEP, H(8.2));
  return m;
}
