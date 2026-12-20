import { PLAIN, type Hole } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import { block, fence, ground, left, part, pierced, right, wall, type Build } from './kit';
import { SIGN } from './textures';

const WHITE = '#efede7', FOOT = '#9b8a88', EDGE = '#8d4638', GREY = '#8e9294';
/** The front of Trikkehallen, with the gate that the trams went in by, and its long wall along the street. */
export const GATE = wall(3172.1, -5103.1, 3181.5, -5099.4), HALL = 31.6;
/** The fence of grey boards behind the stop in the loop. */
export const BOARDS = [[3169.6, -5092.6], [3162.6, -5104], [3158.8, -5117.5]] as const;

/** Trikkehallen at Kjelsås: the old tram shed in the loop, white with a shallow curved roof and a painted shutter in its gate, now a house of culture for the young. */
export const trikkehallen: Build = function* ({ b, y }) {
  const g = y(3181, -5101), W = GATE.len, street = right(GATE, HALL), eaves = g + 5.5, top = g + 6.4, low = g + 4.1;
  // The front: two piers, a flat roof over the gate, and above it a band in rust and grey under the curve of the roof.
  for (const [x0, x1, out] of [[0, 1.2, 0.2], [W - 1.1, W, 1]]) b.slab('yellow', GATE, x0, x1, g - 1, low, -0.05, out, WHITE); // the trams pass close by the one to the left
  b.panel('yellow', GATE, 0, W, g - 1, eaves, 0, WHITE); b.bar(GATE, 2, W + 0.3, low, low + 0.28, 0, 1.5, '#c9c7c0');
  const a = 1.5, c = W - 1.5; b.panel('decal', GATE, a, c, g + 0.05, g + 3.9, 0.04, '#ffffff', 1, SIGN.mural.cell);
  const arc = (x: number): number => eaves + (top - eaves) * (1 - ((2 * x) / W - 1) ** 2), n = 8;
  for (let i = 0; i < n; i++) { const x0 = (i * W) / n, x1 = ((i + 1) * W) / n; b.shape('yellow', GATE, [[x0, eaves], [x1, eaves], [x1, arc(x1)], [x0, arc(x0)]], 0, '#d9d5cc'); b.rake('stone', GATE, [x0, arc(x0)], [x1, arc(x1)], 0.22, -0.2, 0.35, GREY); b.quad('top', b.at(GATE, x0, arc(x0) + 0.2, 0.3), b.at(GATE, x1, arc(x1) + 0.2, 0.3), b.at(GATE, x1, arc(x1) + 0.2, -HALL), b.at(GATE, x0, arc(x0) + 0.2, -HALL), '#70757a', PLAIN); }
  b.bar(GATE, 0.2, W - 0.2, eaves - 0.85, eaves - 0.55, 0, 0.08, EDGE); b.bar(GATE, 0.2, W - 0.2, eaves - 0.25, eaves + 0.1, 0, 0.08, EDGE);
  yield;
  // Along the street: the name, two long rows of dark windows, and the part with two floors that came later.
  const list: Hole[] = []; for (let i = 0; i < 4; i++) list.push({ x: 7 + i * 2.9, w: 2.5, y0: g + 1.9, y1: g + 3.8, depth: 0.2, fill: GLASS.ribbon });
  const two = 20; pierced(b, 'yellow', part(street, 0, two), g - 1, eaves, WHITE, list);
  const later = part(street, two, HALL); pierced(b, 'yellow', later, g - 1, eaves, '#e6e6e3', [0, 1].flatMap((k) => [1.6, 4.2].map((x): Hole => ({ x, w: 1.9, y0: g + 1 + k * 2.6, y1: g + 2.2 + k * 2.6, depth: 0.12, fill: GLASS.dark }))));
  for (let x = 0.2; x < later.len; x += 0.4) b.bar(later, x, x + 0.06, g + 0.9, eaves, 0, 0.04, '#dcdcd8'); // sheet metal with ribs
  const d = 8.6; b.panel('decal', later, d - 1.35, d + 1.35, g + 0.2, g + 4.9, 0.1, '#ffffff', 1, SIGN.door.cell); b.bar(later, d - 2.2, d + 2.2, g - 1, g + 0.2, 0, 1.7, '#a7a39b'); b.bar(later, d + 0.6, later.len + 0.1, g + 3.4, g + 3.75, 0, 1.9, '#2e3234');
  b.bar(street, 0, HALL, g - 1, g + 0.7, 0, 0.07, FOOT); b.bar(street, -0.1, HALL, eaves, eaves + 0.2, -0.3, 0.35, '#3a3d40');
  for (const [s, x, t, h] of [[SIGN.hall, 2.2, 4.35, 0.78], [SIGN.youth, 2.2, 3.88, 0.42]] as const) b.panel('decal', street, x, x + h * s.wide, g + t, g + t + h, 0.05, '#ffffff', 1, s.cell);
  b.panel('yellow', left(GATE, HALL), 0, HALL, g - 1, eaves, 0, WHITE); b.panel('yellow', block(GATE, HALL)[2], 0, W, g - 1, eaves + 0.6, 0, WHITE);
  yield;
  // The low parts at the far end and behind.
  for (const [f, deep, high] of [[wall(3174.8, -5139.3, 3196.9, -5130.4), 6.2, 4.3], [wall(3176.6, -5125.8, 3183.5, -5123.2), 14, 5.4], [part(street, HALL, HALL + 3.2, -1.6), 12, 4.3]] as const) { for (const s of block(f, deep)) { b.panel('yellow', s, 0, s.len, g - 1, g + high, 0, WHITE); b.bays(s, 1, s.len - 1, g + 1.6, g + 2.8, 4, GLASS.dark, 0.03); } b.belt(ground(f, deep), g + high, g + high + 0.2, 0.2, '#3a3d40'); b.cap(ground(f, deep), g + high + 0.2, '#6f7376'); }
  fence(b, y, BOARDS, 2, '#77736c', '#68645e', 0.5);
};
