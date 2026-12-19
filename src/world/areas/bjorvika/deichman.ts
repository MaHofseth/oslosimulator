import { grow, type Kit, type Spot, type V3 } from './kit';
import { NAME } from './surfaces';

/**
 * Deichman Bjørvika (Lund Hagem and Atelier Oslo, 2020): four skins of frosted glass, each standing a little off the one
 * below, and a top that reaches twenty metres out over the square in the west. Plan OSM way 621094378.
 */
export function deichman(kit: Kit, p: readonly Spot[]): void {
  const [se, ne, , , , nw] = p, sw = p[12], west = p[6], inner = p[9], foot = p[14], hook = p[7];
  kit.from = [se[0], 2.6, se[1]];
  const lower: Spot[] = [se, ne, nw, west, hook, inner, foot], upper: Spot[] = [se, ne, nw, west, sw];
  // Roof folded along the building: high over the street corner in the east, sinking towards both ends.
  const crest = [32.4, 31, 30.2, 29.4, 28.2];
  const skins = [{ y0: 6.6, y1: 13.2, out: 0.2 }, { y0: 13.2, y1: 19.4, out: 0.75 }, { y0: 19.4, y1: 23.2, out: 0.35 }];
  skins.forEach(({ y0, y1, out }, i) => {
    const q = grow(lower, out - 0.6);
    kit.ring('frosted', q, y0, y1, '#ffffff', { shift: [i * 0.7, -(y0 - 2.6)] });
    kit.lid('plain', q, y0, '#8b9a98', { part: 'wall', k: 0.8 });
    kit.lid('plain', q, y1, '#cfd8d5', { part: 'wall' }); kit.lid('plain', q, y1, '#cfd8d5');
  });
  const q = grow(upper, 0.3), lid = grow(upper, 0.05), mid: V3 = [1378, 33, 1082];
  q.forEach((a, i) => {
    const j = (i + 1) % q.length, b = q[j], s: V3 = [-(b[1] - a[1]), 0, b[0] - a[0]], flip = s[0] * (a[0] - 1372) + s[2] * (a[1] - 1090) < 0;
    const from = (k: number) => (k === 4 ? 20.4 : k === 3 ? 20.6 : 23.2);
    kit.face('frosted', [[a[0], from(i), a[1]], [b[0], from(j), b[1]], [b[0], crest[j], b[1]], [a[0], crest[i], a[1]]], flip ? [-s[0], 0, -s[2]] : s, '#ffffff', { shift: [0.4, 0.2] });
    const c = lid[i], d = lid[j];
    kit.face('plain', [[c[0], crest[i], c[1]], [d[0], crest[j], d[1]], mid], [0, 1, 0], '#c3c8c6', { part: 'top' });
  });
  kit.lid('plain', grow(lower, 0.2), 23.2, '#8b9a98', { part: 'wall', k: 0.8 });
  // Underside of the overhang: folded ribs running out to the edge.
  const w = q[3], s = q[4], e = grow(lower, -0.4)[6], h = grow(lower, -0.4)[5], n = 9;
  const pt = (a: Spot, b: Spot, k: number, y: number): V3 => [a[0] + (b[0] - a[0]) * k, y, a[1] + (b[1] - a[1]) * k];
  const rim: Spot[] = [w, s, [s[0] + (q[0][0] - s[0]) * 0.46, s[1] + (q[0][1] - s[1]) * 0.46]], root: Spot[] = [grow(lower, -0.4)[4], h, e];
  for (const r of [0, 1]) for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, m = (a + b) / 2, ya = r ? 20.4 + a * 2.8 : 20.6 - a * 0.2, yb = r ? 20.4 + b * 2.8 : 20.6 - b * 0.2;
    const o0 = pt(rim[r], rim[r + 1], a, ya), o1 = pt(rim[r], rim[r + 1], b, yb), om = pt(rim[r], rim[r + 1], m, (ya + yb) / 2), i0 = pt(root[r], root[r + 1], a, 18.6), i1 = pt(root[r], root[r + 1], b, 18.6), im = pt(root[r], root[r + 1], m, 16.9);
    kit.face('plain', [o0, om, im], [0, -1, 0], '#e2e5e2', { k: 0.82 }); kit.face('plain', [o0, im, i0], [0, -1, 0], '#e2e5e2', { k: 0.82 });
    kit.face('plain', [om, o1, i1], [0, -1, 0], '#f1f3f0', { k: 0.95 }); kit.face('plain', [om, i1, im], [0, -1, 0], '#f1f3f0', { k: 0.95 });
  }

  // Ground floor: clear glass well back from the street, on slim columns.
  const ground = grow(lower, -2.4);
  kit.ring('shop', ground, 0, 6.6, '#dfe8ea', { shift: [0, -0.2] });
  kit.lid('plain', grow(lower, -0.4), 6.6, '#b9c2c0', { part: 'wall', k: 0.75 });
  for (let i = 0; i < 2; i++) { const a = grow(lower, -1.1)[i], b = grow(lower, -1.1)[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.floor(len / 6); for (let k = 0; k <= c; k++) { const v = pt(a, b, k / c, 1.5); kit.rod(v, [v[0], 6.6, v[2]], 0.2, '#9aa5a4', 8); } }
  // The low café wing under the overhang, with a terrace on top, between the square and the opera.
  const cafe: Spot[] = [[1341, 1103], p[15], [foot[0] + 1, foot[1] - 5], [1350.5, 1098]];
  kit.ring('shop', cafe, 0, 5.4, '#dfe8ea', { shift: [0, 0.4] }); kit.lid('plain', cafe, 5.4, '#a89a86');
  kit.ring('plain', cafe, 5.4, 6.4, '#b7ccd3', { part: 'clear' });
  for (let i = 0; i < 5; i++) { const v = pt(cafe[0], cafe[1], 0.2 + i * 0.16, 5.4); kit.rod([v[0] + 1, 5.4, v[2] - 3], [v[0] + 1, 7.9, v[2] - 3], 0.04, '#777', 4); kit.rod([v[0] + 1, 7.6, v[2] - 3], [v[0] + 1, 8.1, v[2] - 3], 1.4, '#3f5a52', 4, 0.1); }
  // Name by the doors in the south-eastern corner, for those who come from Barcode.
  const [a, b] = grow(lower, -0.8), d: Spot = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d);
  kit.sign(NAME.deichman, [a[0] + (d[0] / l) * 1.6, 5, a[1] + (d[1] / l) * 1.6], d, 6.4, 1.2);
  kit.bulk(lower, 0, 20); kit.bulk(upper, 20, 31);
}
