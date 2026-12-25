/**
 * Ryen under the two bridges of Europaveien: columns that open like mushrooms along both platforms, the wall of pale panels and slats of
 * wood behind the platform into town, and the tubes of light between the columns. The bridges are metro/bridges/roads.ts's.
 */
import { face } from '../../jernbanetorget/kit';
import { Station } from './kit';
import { RYEN } from './plan';

/** The underside of the bridges; the rows of columns as [v, first u, last u]; and the wall. */
export const SOFFIT = 129.85, ROWS = [[5.35, -9.6, 12.6], [-5.65, -13.6, 8.6]] as const, WALL = { v: -7.95, u0: -15.4, u1: 8.6 } as const;
const PALE = '#dcd8cb', WOOD = ['#b27a43', '#a56d39', '#bd8850', '#9c6634'];

export function ryen(): Station {
  const m = new Station(), G = RYEN.ground, n = 6;
  for (const [v, a, b] of ROWS) for (let i = 0; i < n; i++) {
    const u = a + ((b - a) * i) / (n - 1);
    m.lathe('stone', [u, v], [[0.27, G - 0.4], [0.27, G + 0.28]], '#8f8c84', 16); m.lathe('stone', [u, v], [[0.25, G + 0.28], [0.25, SOFFIT - 1.25], [0.33, SOFFIT - 1], [0.8, SOFFIT - 0.16], [0.8, SOFFIT + 0.02]], PALE, 16, -Math.PI, Math.PI, true);
    m.block([u - 0.25, v - 0.25, u + 0.25, v + 0.25], G - 0.4, SOFFIT);
    // A tube between each two, along the inner side of the row.
    if (i < n - 1) { const w = u + (b - a) / (n - 1) / 2, o = v + (v > 0 ? -0.5 : 0.5); m.box('stone', [w - 0.8, o - 0.09, w + 0.8, o + 0.09], SOFFIT - 0.16, SOFFIT - 0.1, '#8f9596'); m.box('stone', [w - 0.75, o - 0.06, w + 0.75, o + 0.06], SOFFIT - 0.2, SOFFIT - 0.15, '#fff6df'); m.lamps.push([w, SOFFIT - 0.3, o]); }
  }
  // The wall faces north, to the track: panels to the height of a man, a shelf, and the slats, which swell and sink along it.
  const f = face([WALL.u1, WALL.v], [WALL.u0, WALL.v]), l = f.len, low = G + 1.78, high = SOFFIT - 0.28;
  m.panel('stone', f, 0, l, G - 0.5, low, 0, '#d9d6cb'); for (let x = 1.2; x < l; x += 1.2) m.bar(f, x - 0.012, x + 0.012, G, low, 0, 0.012, '#a9a69b');
  m.panel('stone', f, 0, l, low, SOFFIT, -0.02, '#4b3626'); m.bar(f, 0, l, low - 0.05, low + 0.03, 0, 0.42, '#8d7a62'); m.bar(f, 0, l, G - 0.1, G + 0.14, 0, 0.05, '#77746c');
  for (let i = 0, k = Math.floor(l / 0.17); i < k; i++) { const x = (i + 0.5) * 0.17, d = 0.2 + 0.13 * Math.sin(x * 1.42) , y = high - 0.22 * (1 + Math.cos(x * 1.42 + 0.6)); m.bar(f, x - 0.028, x + 0.028, low + 0.05, y, d - 0.06, d, WOOD[(i * 7) % 4], 0.94 + 0.1 * ((i * 5) % 3) / 2); }
  for (let x = 2.4; x < l; x += 4.8) { m.bar(f, x - 0.6, x + 0.6, low + 0.1, low + 0.16, 0.02, 0.1, '#ffe2ae'); m.lamps.push(m.at(f, x, low + 0.5, 0.8)); }
  for (const e of [face([WALL.u0, WALL.v], [WALL.u0, WALL.v - 0.5]), face([WALL.u1, WALL.v - 0.5], [WALL.u1, WALL.v])]) m.panel('yellow', e, 0, 0.5, G - 0.5, SOFFIT, 0, PALE);
  m.block([WALL.u0, WALL.v - 0.4, WALL.u1, WALL.v + 0.05], G - 0.5, SOFFIT);
  return m;
}
