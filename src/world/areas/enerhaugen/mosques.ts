import { rgb, type RGB, type Vec } from '../../mesh';
import { footing } from '../gronland/buildings';
import { PANES, bar, dice, flat, lid, on, panes, sides, type Set, type Side, type Spot } from '../gronland/kit';
import { dome, shaft } from './blocks';
import { CORNER, OLYMPEN, PALE, TILED } from './plan';

type Ground = (x: number, z: number) => number;
const TILES = ['#7fa9b8', '#8fb5c0', '#739fb3', '#9abcc2', '#86aeb0'].map((c) => rgb(c)), DEEP = rgb('#3d4a86'), CREAM = rgb('#d6dad2'), GREEN = rgb('#3f7f80'), SIDE = rgb('#8db0bf'), GOLD = rgb('#b58d4a'), BLACK = rgb('#33363a'), ROOF = rgb('#66696b');
const tile = (a: number, b: number): RGB => TILES[Math.floor(dice(a, b) * TILES.length)];
/** A side made from two spots, a on the left as seen from the street. */
const between = (a: Spot, b: Spot, i = 0): Side => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, long, i, nx: -(b[1] - a[1]) / long, nz: (b[0] - a[0]) / long }; };
/** The half of an arch that comes to a point: how wide it is from its foot, 0, to its top, 1. */
const ogive = (v: number): number => Math.sqrt(Math.max(0, 1 - v ** 1.7));
/** A pointed arch laid on a side: straight up to `y1`, then to a point at `y2`. */
function arch(to: Set, s: Side, c: number, half: number, y0: number, y1: number, y2: number, col: RGB, out: number, glass = false): void {
  const m = glass ? to.glass : to.wall; flat(m, s, c - half, c + half, y0, y1, col, out);
  const n = 5; for (let i = 0; i < n; i++) { const a = half * ogive(i / n), b = half * ogive((i + 1) / n), ya = y1 + ((y2 - y1) * i) / n, yb = y1 + ((y2 - y1) * (i + 1)) / n; m.quad(on(s, c - a, ya, out), on(s, c + a, ya, out), on(s, c + b, yb, out), on(s, c - b, yb, out), col); }
}

/** The mosque in Åkebergveien: tiles in many blues, a tall frame with a pointed arch in it, and a minaret with two galleries at each end. The writing on it is left out. From photographs. */
export function* tiled(to: Set, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), top = base + TILED.h;
  // Drawn from the street: with the front's outward side to the south-west.
  const [l, r] = TILED.front, front = between(l, r), low = Math.min(g(...l), g(...r));
  for (const s of sides(p)) { flat(to.wall, s, 0, s.long, foot, top, SIDE); if (s.long > 4 && !(s.nx * front.nx + s.nz * front.nz > 0.6)) for (let f = 0; f < 3; f++) panes(to, s, s.long * 0.2, s.long * 0.8, base + 2 + f * 3.9, base + 3.6 + f * 3.9, 1.6); }
  lid(to.wall, p, top, ROOF); yield;
  // The wall towards the street, tile by tile, and the great frame before it.
  const s = front, step = 1.09, high = top + 2.6, m0 = 5.3, m1 = 15.9, c = (m0 + m1) / 2, O = 1.78; // the frame stands out as far as the map's outline does
  for (let t = 0; t < s.long - 0.01; t += step) for (let y = low + 1.3; y < top; y += step) if (t < m0 || t + step > m1) flat(to.wall, s, t, Math.min(s.long, t + step), y, Math.min(top, y + step), tile(t, y), 0.05);
  flat(to.wall, s, 0, s.long, foot, low + 1.3, BLACK, 0.06); bar(to.wall, s, m0, m1, foot, high, O, SIDE); yield;
  const edge = 1.1; for (let y = low + 1.3; y < high - 0.02; y += step) for (const [a, b] of [[m0, m0 + edge], [m1 - edge, m1]]) flat(to.wall, s, a, b, y, Math.min(high, y + step), Math.round(y * 7) % 2 ? DEEP : rgb('#6f78a6'), O + 0.02);
  for (let t = m0 + edge; t < m1 - edge - 0.01; t += step) flat(to.wall, s, t, Math.min(m1 - edge, t + step), high - edge, high, Math.round(t * 7) % 2 ? DEEP : rgb('#6f78a6'), O + 0.02);
  for (let t = m0 + edge; t < m1 - edge - 0.01; t += step) for (let y = low + 1.3; y < high - edge - 0.01; y += step) flat(to.wall, s, t, Math.min(m1 - edge, t + step), y, Math.min(high - edge, y + step), tile(t + 5, y), O + 0.02);
  arch(to, s, c, 2, low, high - 5, high - 1.7, CREAM, O + 0.05); arch(to, s, c, 1.65, low, high - 5, high - 2.2, GREEN, O + 0.08); arch(to, s, c, 1.4, high - 6.4, high - 4.8, high - 2.6, DEEP, O + 0.1);
  flat(to.glass, s, c - 1.4, c + 1.4, high - 9.2, high - 7.2, PANES[2], O + 0.1); flat(to.glass, s, c - 1.4, c + 1.4, low + 3.4, low + 6, PANES[0], O + 0.1); flat(to.glass, s, c - 0.9, c + 0.9, low + 0.2, low + 2.7, PANES[1], O + 0.1);
  for (const q of [-1, 1]) for (let k = 0; k < 3; k++) { const t = c + q * (2.35 + k * 0.42); flat(to.wall, s, t - 0.13, t + 0.13, high - 9, high - 5.8, BLACK, O + 0.05); }
  // The round balcony before the arch.
  { const [bx, , bz] = on(s, c, 0, O), y = high - 10.4; for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 8, b = ((k + 1) * Math.PI) / 8, q = (w: number, h: number): Vec => [bx + ((s.b[0] - s.a[0]) / s.long) * -1.6 * Math.cos(w) + s.nx * 1.3 * Math.sin(w), h, bz + ((s.b[1] - s.a[1]) / s.long) * -1.6 * Math.cos(w) + s.nz * 1.3 * Math.sin(w)]; to.wall.quad(q(a, y), q(b, y), q(b, y + 1.2), q(a, y + 1.2), tile(k, 3)); to.wall.quad(q(b, y), q(a, y), [bx, y, bz], [bx, y, bz], CREAM); } }
  yield;
  for (const [x, z] of TILED.minarets) {
    const y0 = low - 1, tip = low + TILED.tall, turn = Math.PI / 8, k0 = Math.round(x), skin = (n: number) => (k: number): RGB => TILES[(k * 2 + n + k0) % TILES.length], H = TILED.tall;
    for (let i = 0; i < 6; i++) shaft(to.wall, x, z, i ? low + (H * 0.58 * i) / 6 : y0, low + (H * 0.58 * (i + 1)) / 6, 1.75 - i * 0.07, 1.68 - i * 0.07, 8, skin(i), turn);
    let y = low + H * 0.58; const gallery = (r: number): void => { shaft(to.wall, x, z, y, y + 0.7, r, r + 0.55, 8, GOLD, turn); shaft(to.wall, x, z, y + 0.7, y + 1.6, r + 0.55, r + 0.55, 8, GOLD, turn); shaft(to.wall, x, z, y + 1.6, y + 1.6, r + 0.55, 0.2, 8, BLACK, turn); y += 0.7; };
    gallery(1.3); shaft(to.wall, x, z, y, low + H * 0.78, 1.15, 1.05, 8, skin(2), turn); y = low + H * 0.78; gallery(1.05);
    shaft(to.wall, x, z, y, tip - 3, 0.85, 0.85, 8, (k) => (k % 2 ? BLACK : TILES[1]), turn); shaft(to.wall, x, z, tip - 3, tip - 2.6, 1.05, 1.05, 8, GOLD, turn); dome(to.wall, x, z, tip - 2.6, 1, 2.1, 8, SIDE); shaft(to.wall, x, z, tip - 0.6, tip, 0.06, 0.02, 4, GOLD);
    yield;
  }
  { const { at: [x, z], r: R, top: h } = TILED.dome; shaft(to.wall, x, z, top, top + 1.4, R, R, 16, SIDE); dome(to.wall, x, z, top + 1.4, R, base + h - top - 1.4, 16, (k) => TILES[k % 2]); }
}

const OCHRE = rgb('#bfa671'), PALEST = rgb('#d3cfbf'), LATTICE = rgb('#a5a395'), BROWNROOF = rgb('#4b4644'), LIME = rgb('#cfcfc6'), LANTERN = rgb('#6fae9a');
/** The mosque at Tøyenbekken: shop windows with round heads in an ochre foot, fields of lattice in the pale wall over it, a hipped roof, and the round minaret on the corner. */
export function* corner(to: Set, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), eaves = base + CORNER.h, mid = base + 4.7;
  for (const s of sides(p)) {
    flat(to.wall, s, 0, s.long, foot, base + 0.5, LATTICE); flat(to.wall, s, 0, s.long, base + 0.5, mid, OCHRE); flat(to.wall, s, 0, s.long, mid, eaves, PALEST); if (s.long < 3) continue;
    flat(to.wall, s, 0, s.long, mid - 0.15, mid + 0.1, LATTICE, 0.06); bar(to.wall, s, 0, s.long, eaves - 0.3, eaves, 0.35, BROWNROOF);
    const n = Math.max(1, Math.round(s.long / 3.3)); for (let k = 0; k < n; k++) {
      const t = ((k + 0.5) * s.long) / n; arch(to, s, t, 1.05, base + 0.8, base + 2.6, base + 3.7, LATTICE, 0.03); arch(to, s, t, 0.85, base + 0.9, base + 2.6, base + 3.5, PANES[k % 2 ? 2 : 0], 0.05, true);
      flat(to.wall, s, t - 1.1, t + 1.1, mid + 0.9, eaves - 1.1, LATTICE, 0.03); for (let i = 0; i < 3; i++) flat(to.glass, s, t - 0.95 + i * 0.66, t - 0.95 + i * 0.66 + 0.58, mid + 1.5, eaves - 1.7, PANES[(k + i) % 2 ? 0 : 2], 0.05);
    }
  }
  yield; hipped(to, p, eaves, base + CORNER.ridge, BROWNROOF);
  const [x, z] = CORNER.minaret, tip = g(x, z) + CORNER.tall, y0 = g(x, z) - 1;
  shaft(to.wall, x, z, y0, tip - 5.2, 1.45, 1.35, 12, LIME); shaft(to.wall, x, z, tip - 5.2, tip - 4.3, 1.35, 2, 12, LIME); shaft(to.wall, x, z, tip - 4.3, tip - 3.3, 2, 2, 12, LIME); shaft(to.wall, x, z, tip - 3.3, tip - 3.3, 2, 0.2, 12, LATTICE);
  shaft(to.wall, x, z, base + 6, base + 7, 1.9, 1.9, 12, LIME); shaft(to.wall, x, z, base + 6, base + 6, 1.4, 1.9, 12, LATTICE); shaft(to.glass, x, z, tip - 3.3, tip - 1.5, 1.15, 1.15, 12, LANTERN); shaft(to.wall, x, z, tip - 1.5, tip - 1.3, 1.35, 1.35, 12, BROWNROOF); dome(to.wall, x, z, tip - 1.4, 1.3, 1.3, 12, BROWNROOF);
}
/** A roof that rises from every side towards the middle and is cut off flat, for an outline that may bend. */
function hipped(to: Set, p: readonly Spot[], y0: number, y1: number, c: RGB): void {
  // Corners that are rounded off are left to the wall: the roof is laid over the long walls, each out to where it meets the next.
  const l = sides(p).filter((s) => s.long > 2.5), n = l.length, meet = (s: Side, u: Side, by: number): Spot => {
    const k = s.nx * u.nz - s.nz * u.nx, a = s.a[0] * s.nx + s.a[1] * s.nz + by, b = u.a[0] * u.nx + u.a[1] * u.nz + by; return Math.abs(k) < 0.15 ? [(s.b[0] + u.a[0]) / 2 + s.nx * by, (s.b[1] + u.a[1]) / 2 + s.nz * by] : [(a * u.nz - b * s.nz) / k, (b * s.nx - a * u.nx) / k];
  };
  const low = l.map((s, i) => meet(l[(i + n - 1) % n], s, 0.3)), top = l.map((s, i) => meet(l[(i + n - 1) % n], s, -4.2));
  l.forEach((_, i) => { const j = (i + 1) % n; to.wall.quad([low[i][0], y0, low[i][1]], [low[j][0], y0, low[j][1]], [top[j][0], y1, top[j][1]], [top[i][0], y1, top[i][1]], c); }); lid(to.wall, top, y1, c);
}

const PALEWALL = rgb('#d3c49b'), GRANITE = rgb('#7a6869'), GRILLE = rgb('#5f7a70'), STONE = rgb('#b9ae95');
/** The mosque in Motzfeldts gate: a closed pale wall over granite, small windows in rows, and high fields of steel lattice. The round tower is judged from the outline and its measured height. */
export function* pale(to: Set, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), top = base + PALE.h, mid = base + 4.4;
  for (const s of sides(p)) {
    flat(to.wall, s, 0, s.long, foot, mid, GRANITE); flat(to.wall, s, 0, s.long, mid, top, PALEWALL); if (s.long < 5) continue;
    flat(to.wall, s, 0, s.long, top - 0.4, top, STONE, 0.08);
    const high = s.long > 12 ? s.long * 0.78 : -9; // where the lattice goes up
    if (high > 0) { flat(to.glass, s, high - 1.6, high + 1.6, base + 0.6, top - 1, PANES[2], 0.04); for (let k = 0; k <= 4; k++) flat(to.wall, s, high - 1.6 + k * 0.8 - 0.05, high - 1.6 + k * 0.8 + 0.05, base + 0.6, top - 1, GRILLE, 0.08); for (let y = base + 0.6; y <= top - 1; y += 1.2) flat(to.wall, s, high - 1.6, high + 1.6, y - 0.05, y + 0.05, GRILLE, 0.08); }
    const n = Math.floor(s.long / 2.4); for (let k = 0; k < n; k++) { const t = ((k + 0.5) * s.long) / n; if (Math.abs(t - high) < 2.6 || k % 5 === 4) continue; for (const y of [mid + 1.3, mid + 4.4]) flat(to.glass, s, t - 0.4, t + 0.4, y, y + 1.8, PANES[dice(k, y) < 0.4 ? 2 : 0], 0.03); if (k % 2) flat(to.glass, s, t - 0.9, t + 0.9, base + 1, base + 3.2, PANES[1], 0.03); }
    yield;
  }
  lid(to.wall, p, top, ROOF); const [x, z] = PALE.tower, y0 = g(x, z), tip = y0 + PALE.tall; shaft(to.wall, x, z, y0 - 1, tip - 1.6, 1.7, 1.6, 12, PALEWALL); shaft(to.wall, x, z, tip - 2.4, tip - 1.9, 1.8, 1.8, 12, STONE); dome(to.wall, x, z, tip - 1.6, 1.6, 1.6, 12, GRILLE);
}

const BRICK = rgb('#94402f'), WHITE = rgb('#d9d3c4'), ZINC = rgb('#8b9296'), SHOP = rgb('#e0dacb');
/** Olympen (1892): red brick in a frame of white stone, a pointed gable over the three windows to the left, and a roof of zinc. No sign: no names here. */
export function* olympen(to: Set, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), eaves = base + OLYMPEN.h, ridge = eaves + 4.2, [a, b] = OLYMPEN.front;
  const s = sides(p).find((q) => q.long > 8 && Math.min(Math.hypot(q.a[0] - a[0], q.a[1] - a[1]), Math.hypot(q.b[0] - a[0], q.b[1] - a[1])) < 1 && Math.min(Math.hypot(q.a[0] - b[0], q.a[1] - b[1]), Math.hypot(q.b[0] - b[0], q.b[1] - b[1])) < 1)!;
  for (const q of sides(p)) if (q.i !== s.i) { flat(to.wall, q, 0, q.long, foot, eaves, SHOP); if (q.long > 5) for (const y of [base + 1.6, base + 5]) panes(to, q, q.long * 0.25, q.long * 0.75, y, y + 1.6, 1.3); }
  lid(to.wall, p, eaves, ZINC); yield;
  // The roof slopes up from the street and down again behind.
  const L = s.long, back = 11, R = (t: number, y: number, o: number): Vec => on(s, t, y, o); to.wall.quad(R(0, eaves, 0.3), R(L, eaves, 0.3), R(L, ridge, -back / 2), R(0, ridge, -back / 2), ZINC); to.wall.quad(R(L, eaves, -back), R(0, eaves, -back), R(0, ridge, -back / 2), R(L, ridge, -back / 2), ZINC);
  to.wall.quad(R(0, eaves, -back), R(0, eaves, 0), R(0, ridge, -back / 2), R(0, ridge, -back / 2), BRICK); to.wall.quad(R(L, eaves, 0), R(L, eaves, -back), R(L, ridge, -back / 2), R(L, ridge, -back / 2), BRICK);
  // The front: seen from the street the gable stands to the left.
  const first = base + 4.6; flat(to.wall, s, 0, L, foot, first, SHOP); flat(to.wall, s, 0, L, first, eaves, BRICK);
  for (const y of [first, first + 1.5, first + 3, first + 4.4]) flat(to.wall, s, 0, L, y, y + 0.28, WHITE, 0.03); for (const y of [first - 0.15, eaves - 0.35]) bar(to.wall, s, 0, L, y, y + 0.35, 0.22, WHITE); for (const t of [0.25, L * 0.66, L - 0.25]) flat(to.wall, s, t - 0.25, t + 0.25, first, eaves, WHITE, 0.05);
  for (const t of [L * 0.13, L * 0.33, L * 0.53]) { flat(to.wall, s, t - 0.85, t + 0.85, first + 0.7, first + 4, WHITE, 0.05); flat(to.glass, s, t - 0.65, t + 0.65, first + 0.9, first + 3.6, PANES[2], 0.07); }
  for (const t of [L * 0.76, L * 0.88]) { flat(to.wall, s, t - 0.6, t + 0.6, first + 0.9, first + 3.6, WHITE, 0.05); flat(to.glass, s, t - 0.42, t + 0.42, first + 1.1, first + 3.3, PANES[0], 0.07); }
  flat(to.glass, s, L * 0.06, L * 0.6, base + 0.5, first - 1.2, PANES[2], 0.04); for (let k = 1; k < 4; k++) flat(to.wall, s, L * (0.06 + 0.135 * k) - 0.12, L * (0.06 + 0.135 * k) + 0.12, base + 0.5, first - 1.2, SHOP, 0.07); flat(to.glass, s, L * 0.7, L * 0.93, base + 0.3, first - 1.4, PANES[0], 0.04);
  // The gable, in three steps of white stone and red brick up to a point.
  const c = L * 0.33, half = L * 0.26, t1 = eaves + 2.3, tip = eaves + 6.4, G = 0.12; flat(to.wall, s, c - half, c + half, eaves, t1, BRICK, G); for (const y of [eaves + 0.7, eaves + 1.6]) flat(to.wall, s, c - half, c + half, y, y + 0.25, WHITE, G + 0.02);
  to.wall.quad(R(c - half - 0.25, t1, G), R(c + half + 0.25, t1, G), R(c, tip, G), R(c, tip, G), WHITE); to.wall.quad(R(c - half + 0.5, t1 + 0.35, G + 0.03), R(c + half - 0.5, t1 + 0.35, G + 0.03), R(c, tip - 1.1, G + 0.03), R(c, tip - 1.1, G + 0.03), BRICK);
  flat(to.wall, s, c - 1.3, c + 1.3, eaves + 0.2, t1 + 0.1, WHITE, G + 0.04); for (const t of [-0.82, 0, 0.82]) flat(to.glass, s, c + t - 0.32, c + t + 0.32, eaves + 0.4, t1 - 0.15, PANES[t ? 2 : 0], G + 0.06); flat(to.wall, s, c - 0.45, c + 0.45, t1 + 1, t1 + 1.8, WHITE, G + 0.05); flat(to.wall, s, c - 0.28, c + 0.28, t1 + 1.15, t1 + 1.65, BLACK, G + 0.07);
  // Its back, so that it is not seen through from the roofs, and the little roof behind it.
  to.wall.quad(R(c + half + 0.25, t1, G - 0.02), R(c - half - 0.25, t1, G - 0.02), R(c, tip, G - 0.02), R(c, tip, G - 0.02), BRICK); to.wall.quad(R(c - half, t1, G), R(c, tip - 0.5, G), R(c, tip - 0.5, -back * 0.6), R(c - half, t1, -3), ZINC); to.wall.quad(R(c, tip - 0.5, G), R(c + half, t1, G), R(c + half, t1, -3), R(c, tip - 0.5, -back * 0.6), ZINC);
  for (const q of [-1, 1]) { const t = c + q * half, A = R(t, eaves, G), B = R(t, t1, G), C = R(t, t1, -3), D = R(t, eaves, -3); if (q < 0) to.wall.quad(D, A, B, C, BRICK); else to.wall.quad(A, D, C, B, BRICK); }
}
