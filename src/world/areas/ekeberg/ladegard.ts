import { faces, type Face, type Point, type Rect } from '../../landmarks/builder';
import { PLAIN, type Hole } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import type { Height, Site } from './kit';
import { SIGN } from './textures';

const WHITE = '#efebe0', TILE = '#474b50', STONE = '#b7a78e', IRON = '#2a2d2f';

/** A gabled dormer over the middle of a front, with two windows and one above. */
function gablet(b: Site, f: Face, x: number, y: number, back: number): void {
  const w = 2.35, top = y + 2.6, peak = top + 2.1, p = (a: number, h: number, o: number): Point => b.at(f, a, h, o);
  b.wall('yellow', f, x - w, x + w, y - 0.3, top, WHITE, [-0.95, 0.95].map((d) => ({ x: x + d, w: 0.95, y0: y + 0.7, y1: y + 2.2, depth: 0.15, fill: GLASS.white })));
  b.shape('yellow', f, [[x - w, top], [x + w, top], [x, peak]], 0, WHITE); b.panel('glass', f, x - 0.3, x + 0.3, top + 0.3, top + 1, 0.03, '#ffffff', 1, GLASS.white);
  for (const s of [-1, 1]) {
    const e = x + s * w, o = x + s * (w + 0.3), low = top - 0.27;
    if (s < 0) b.quad('yellow', p(e, y - 0.3, -back), p(e, y - 0.3, 0), p(e, top, 0), p(e, top, -back), WHITE, [0, 0, 0.8, 0.6], 0.9); else b.quad('yellow', p(e, y - 0.3, 0), p(e, y - 0.3, -back), p(e, top, -back), p(e, top, 0), WHITE, [0, 0, 0.8, 0.6], 0.9);
    const q = [p(o, low, 0.3), p(x, peak + 0.06, 0.3), p(x, peak + 0.06, -back - 1.8), p(o, low, -back - 0.4)] as const; if (s < 0) b.slope(q[0], q[1], q[2], q[3], TILE); else b.slope(q[1], q[0], q[3], q[2], TILE, 0.95);
    b.rake('stone', f, s < 0 ? [o, low - 0.2] : [x, peak - 0.14], s < 0 ? [x, peak - 0.14] : [o, low - 0.2], 0.2, 0, 0.32, WHITE);
  }
}

/**
 * Oslo ladegård, built in 1725 on the cellars of the bishop's palace: white rendered walls on rubble, small-paned windows and a
 * tall hipped roof of black pantiles, with a lower wing to the north. The garden front looks west (u from north to south), the
 * other at Oslo gate. `y` is the ground at a spot of this frame.
 */
export function ladegard(b: Site, y: (u: number, v: number) => number): void {
  const G = 13, floor = G + 1.5, eaves = floor + 3.7;
  const side = (f: Face, xs: number[], top: number, door = NaN, pane = GLASS.white): void => {
    const foot = Math.min(...[0, f.len].map((x) => { const q = b.at(f, x, 0, 0.4); return y(q[0], q[2]); })) - 0.8, holes: Hole[] = xs.map((x) => (x === door ? { x, w: 1.4, y0: floor, y1: floor + 2.7, depth: 0.25, fill: GLASS.oak } : { x, w: 1.1, y0: floor + 0.85, y1: floor + 2.75, depth: 0.16, fill: pane }));
    b.panel('brick', f, 0, f.len, foot, floor - 0.2, 0.1, STONE); b.quad('top', b.at(f, 0, floor - 0.2, 0.1), b.at(f, f.len, floor - 0.2, 0.1), b.at(f, f.len, floor - 0.2, 0), b.at(f, 0, floor - 0.2, 0), STONE, PLAIN);
    b.wall('yellow', f, 0, f.len, floor - 0.2, top, WHITE, holes);
    for (const o of holes) b.trim(f, o, 0.11, '#c9cdcd');
    b.bar(f, -0.2, f.len + 0.2, top - 0.3, top, 0, 0.22, WHITE, 0.97);
  };
  const main: Rect = [26.6, 0.4, 56.2, 15.3], wing: Rect = [0.1, 5.4, 26.6, 15.2];
  const [W, S, E] = faces(main), mid = 14.8, row = [1.7, 4.5, 7.3, 10.2, 12.8, 16.8, 19.4, 22.3, 25.1, 27.9];
  side(W, [...row.slice(0, 5), mid, ...row.slice(5)], eaves, mid); side(S, [2, 4.8, 7.5, 10.2, 12.9], eaves); side(E, row, eaves); b.panel('yellow', faces(main)[3], 0, 14.9, G, eaves, 0, WHITE);
  side(faces(wing)[0], [2, 5.2, 8.4, 11.6, 14.8, 18, 21.2, 24.4], eaves - 0.5, NaN, GLASS.cross); side(faces(wing)[2], [1.8, 4.8, 7.8, 10.8, 13.8, 16.8, 19.8, 22.8, 25.2], eaves - 0.5); side(faces(wing)[3], [2.4, 5, 7.6], eaves - 0.5);
  b.hipped(main, eaves, eaves + 7.2, TILE, 0.45); b.hipped([wing[0], wing[1], wing[2] + 4, wing[3]], eaves - 0.5, eaves + 4, TILE, 0.4, 'E');
  gablet(b, W, mid, eaves, 2.6); gablet(b, E, mid, eaves, 2.6); gablet(b, faces(wing)[2], 13.4, eaves - 0.5, 2);
  for (const [u, v, t] of [[34.5, 7.8, 8], [48.5, 7.8, 8], [14, 10.3, 4.9], [4, 10.3, 4]]) b.chimney(u, v, eaves + t - 4, eaves + t + 0.9, 0.45, '#8a7f74');
  // Stairs up to the garden door from both sides, with a dark balustrade.
  const out = 2.1; b.bar(W, mid - 1.6, mid + 1.6, G - 1.5, floor - 0.02, 0, out, STONE, 1);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = mid + s * (1.6 + i * 0.34), c = a + s * 0.34; b.bar(W, Math.min(a, c), Math.max(a, c), G - 1.5, floor - 0.2 - i * 0.2, 0.2, out, STONE, 0.95 + (i % 2) * 0.06); }
  // To stand on: the landing, and each flight from its foot at the far end.
  b.flights.push({ foot: [b.at(W, mid - 1.6, floor - 0.02, out), b.at(W, mid + 1.6, floor - 0.02, out)], head: [b.at(W, mid - 1.6, floor - 0.02, 0), b.at(W, mid + 1.6, floor - 0.02, 0)], n: 1 });
  for (const s of [-1, 1]) { const end = mid + s * (1.6 + 7 * 0.34), top = mid + s * 1.6; b.flights.push({ foot: [b.at(W, end, floor - 1.6, 0.2), b.at(W, end, floor - 1.6, out)], head: [b.at(W, top, floor - 0.2, 0.2), b.at(W, top, floor - 0.2, out)], n: 7 }); }
  const line = (x0: number, t0: number, x1: number, t1: number, o: number, n: number): void => { const p = (k: number, h: number): Point => b.at(W, x0 + (x1 - x0) * k, t0 + (t1 - t0) * k + h, o); b.rod(p(0, 0.95), p(1, 0.95), 0.045, IRON); for (let i = 0; i <= n; i++) b.rod(p(i / n, 0), p(i / n, 0.95), 0.025, IRON); };
  line(mid - 1.6, floor, mid + 1.6, floor, out - 0.1, 11); for (const s of [-1, 1]) line(mid + s * 1.6, floor, mid + s * 3.9, floor - 1.35, out - 0.1, 8);
  b.panel('decal', S, 0.9, 2.1, floor + 1, floor + 1.45, 0.06, '#ffffff', 1, SIGN.ladegard);
  b.block(main, G - 2, eaves + 3); b.block(wing, G - 2, eaves + 1.5);
}

/** The small house of rubble with a pyramid of tiles to the north, over the cellar of a medieval chapel, and the low office wing beside it. */
export function chapel(b: Site, y: (u: number, v: number) => number): void {
  const g = y(6, 7), eaves = g + 5.2;
  for (const f of faces([0.1, 0.1, 12, 14.9])) { const q = b.at(f, f.len / 2, 0, 0.3); b.pierce('brick', f, 0, f.len, Math.min(y(q[0], q[2]), g) - 2, eaves, '#c9bda8', [0.3, 0.7].map((k) => ({ x: f.len * k, w: 0.9, y0: g + 2, y1: g + 3.6, rise: 0.45, depth: 0.5, fill: GLASS.dark }))); }
  b.hipped([0.1, 0.1, 12, 14.9], eaves, eaves + 5, TILE, 0.4); b.block([0, 0, 12, 15], g - 2, eaves + 2);
}

/**
 * The garden in front, laid out again in 1999 after a drawing of 1779: beds edged with box, gravel, urns on white pedestals. The
 * paths are those of the map. `A` runs along the middle walk from the round place at its west end towards the house.
 */
const O = { x: 2162.5, z: 1375.2 }, A = { x: 0.981, z: 0.195 };
export const bed = (a: number, c: number): [x: number, z: number] => [O.x + A.x * a - A.z * c, O.z + A.z * a + A.x * c]; // c: to the right, towards Bispegata
/** Corners of the box hedges, and where the pedestals stand, for the tests as well. */
export const BOX = [[4.8, 1.3, 10.6, 8.6], [13, 1.3, 26, 8.6]].flatMap(([a0, c0, a1, c1]) => [1, -1].map((s) => [a0, s * c0, a1, s * c1] as const));
export const URNS = [[11.2, 1.9], [11.2, -1.9], [27.2, 1.9], [27.2, -1.9]] as const;

export function garden(b: Site, y: Height): void {
  const at = (a: number, c: number, h = 0): Point => { const [x, z] = bed(a, c); return [x, y(x, z) + h, -z]; };
  for (const [a0, c0, a1, c1] of BOX) {
    const m = (a0 + a1) / 2, e = (c0 + c1) / 2, along = (p: [number, number][]): Point[] => p.flatMap(([a, c], i) => { if (!i) return [at(a, c)]; const [q, r] = p[i - 1], n = Math.max(1, Math.round(Math.hypot(a - q, c - r) / 1.5)); return Array.from({ length: n }, (_, k) => at(q + ((a - q) * (k + 1)) / n, r + ((c - r) * (k + 1)) / n)); });
    b.hedge(along([[a0, c0], [a1, c0], [a1, c1], [a0, c1], [a0, c0]]), 0.5, 0.45, '#53702f');
    if (a1 - a0 > 8) { const r = 1.5; b.hedge(along(Array.from({ length: 9 }, (_, i): [number, number] => [m + Math.cos((i / 8) * Math.PI * 2) * r * 1.6, e + Math.sin((i / 8) * Math.PI * 2) * r])), 0.45, 0.35, '#5d7a35'); }
    b.bush(at(m, e, -0.1), a1 - a0 > 8 ? 1.1 : 0.9, 1.1, a1 - a0 > 8 ? '#8a3f3c' : '#4f6b2c', 8);
    const n = 4; for (let i = 0; i < n; i++) { const p0 = a0 + 0.5 + ((a1 - a0 - 1) * i) / n, p1 = a0 + 0.5 + ((a1 - a0 - 1) * (i + 1)) / n, lo = Math.min(c0, c1) + 0.5, hi = Math.max(c0, c1) - 0.5; b.quad('decal', at(p0, hi, 0.06), at(p1, hi, 0.06), at(p1, lo, 0.06), at(p0, lo, 0.06), i % 3 ? '#8fa05f' : '#ffffff', SIGN.flowers); }
  }
  for (const [a, c] of URNS) { const [u, h, v] = at(a, c); b.box('stone', [u - 0.36, v - 0.36, u + 0.36, v + 0.36], h - 0.2, h + 0.15, '#e9e6de'); b.box('stone', [u - 0.27, v - 0.27, u + 0.27, v + 0.27], h + 0.15, h + 1, '#e9e6de'); b.box('stone', [u - 0.34, v - 0.34, u + 0.34, v + 0.34], h + 1, h + 1.12, '#e9e6de'); b.lathe('stone', [u, v], [[0.1, h + 1.12], [0.12, h + 1.28], [0.36, h + 1.55], [0.4, h + 1.68], [0.3, h + 1.68]], '#dfdbd0', 8); b.bush([u, h + 1.6, v], 0.34, 0.4, '#b0505a', 6); }
  // Tall clipped hedge along the north side and at the west end, and the red gravel of the walks.
  const long = (c: number, a0: number, a1: number): Point[] => Array.from({ length: Math.round((a1 - a0) / 2) + 1 }, (_, i, l = Math.round((a1 - a0) / 2)) => at(a0 + ((a1 - a0) * i) / l, c));
  b.hedge(long(-12.4, -2, 27), 1.9, 1, '#4c6a2c'); b.hedge(long(12.9, -6, 25), 1, 0.8, '#557233');
  for (const [a0, c0, a1, c1] of [[4, -1, 28, 1], [11, -10.4, 12.6, -1], [11, 1, 12.6, 10.4], [4, 8.9, 28, 10.4], [4, -10.4, 28, -8.9], [26.4, -8.9, 28, -1], [26.4, 1, 28, 8.9]]) { const n = Math.ceil(Math.max(a1 - a0, c1 - c0) / 3), la = a1 - a0 > c1 - c0; for (let i = 0; i < n; i++) { const k0 = i / n, k1 = (i + 1) / n, [p, q, r, s] = la ? [a0 + (a1 - a0) * k0, a0 + (a1 - a0) * k1, c0, c1] : [a0, a1, c0 + (c1 - c0) * k0, c0 + (c1 - c0) * k1]; b.quad('decal', at(p, s, 0.07), at(q, s, 0.07), at(q, r, 0.07), at(p, r, 0.07), '#ffffff', SIGN.gravel); } }
}
