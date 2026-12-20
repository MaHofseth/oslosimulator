import { PLAIN, type Hole } from '../karljohan/kit';
import type { Face, Point } from '../../landmarks/builder';
import { GLASS } from '../karljohansgate/textures';
import { back, block, left, part, pierced, right, stepped, wall, type Build } from './kit';
import { SIGN } from './textures';

const BRICK = '#dcb5a3', TRIM = '#9a4a3c', SLATE = '#6d716b', RED = '#a52b27';
/** The edge of the street over the railway, with a concrete parapet along it. */
const EDGE = [[2943, -2672], [2950.5, -2650], [2957.8, -2620], [2962.6, -2596], [2965.2, -2574], [2967.2, -2560]] as const;

/** A window with a round head and a moulding over it; the red ones are doors. */
const arch = (x: number, y0: number, w: number, high: number): Hole => ({ x, w, y0, y1: y0 + high, depth: 0.25, rise: w / 2, fill: GLASS.white });

/** Grefsen stasjon of 1900 by the line to Gjøvik: red brick, two floors with arched windows, a balcony, and at its southern end a house of its own under a tall stepped gable. */
export const station: Build = function* ({ b, y }) {
  const line = wall(2935.6, -2589.2, 2939.9, -2568.6), deep = 12, g = y(2934, -2580), L = line.len, A = 3.8, B = L - 7.2;
  const main = part(line, A, B), eaves = g + 9, ridge = g + 13.2, street = back(main, deep);
  for (const s of [main, street]) {
    const list: Hole[] = []; for (let i = 0; i < 3; i++) { const x = (i + 0.5) * (main.len / 3); list.push(arch(x, g + (i === 2 && s === main ? 0.1 : 0.9), 1.5, i === 2 && s === main ? 3.5 : 2.7), { x, w: i === 1 ? 0.95 : 1.4, y0: g + 5.4, y1: g + 7.6, depth: 0.25, rise: 0.25, fill: GLASS.white }); }
    pierced(b, 'brick', s, g - 1, eaves, BRICK, list); for (const o of list) b.hood('brick', s, { x: o.x, w: o.w + 0.1, y1: o.y1 + 0.05, rise: o.rise }, 0.3, 0.1, '#c99a88');
    b.bar(s, 0, s.len, g + 4.6, g + 4.85, 0, 0.12, TRIM); b.bar(s, 0, s.len, eaves - 0.4, eaves, 0, 0.3, TRIM); b.bar(s, 0, s.len, g - 1, g + 0.6, 0, 0.08, '#8b8680');
  }
  // The balcony on its brackets.
  const m = main.len / 2; b.bar(main, m - 1.9, m + 1.9, g + 4.7, g + 4.95, 0, 1.2, TRIM); for (const [x0, x1, a, c] of [[m - 1.9, m + 1.9, 1.08, 1.2], [m - 1.9, m - 1.78, 0, 1.2], [m + 1.78, m + 1.9, 0, 1.2]]) b.bar(main, x0, x1, g + 4.95, g + 5.8, a, c, TRIM);
  for (const s of [-1.4, 1.4]) b.bar(main, m + s - 0.15, m + s + 0.15, g + 3.9, g + 4.7, 0, 0.8, TRIM);
  const d = part(main, main.len * 5 / 6 - 0.75, main.len * 5 / 6 + 0.75, -0.2); b.panel('stone', d, 0, d.len, g, g + 2.6, 0, RED, 1, PLAIN); b.panel('glass', d, 0.25, d.len - 0.25, g + 1, g + 2.3, 0.03, '#ffffff', 1, GLASS.dark);
  yield;
  const q = (f: Face, x: number, t: number, e: number): Point => b.at(f, x, t, -e), mid = deep / 2;
  b.quad('top', q(main, 0, eaves - 0.2, -0.35), q(main, main.len, eaves - 0.2, -0.35), q(main, main.len, ridge, mid), q(main, 0, ridge, mid), SLATE, [0, 0, 1, 1]); b.quad('top', q(main, main.len, eaves - 0.2, deep + 0.35), q(main, 0, eaves - 0.2, deep + 0.35), q(main, 0, ridge, mid), q(main, main.len, ridge, mid), SLATE, [0, 0, 1, 1]);
  const north = left(main, deep); b.panel('brick', north, 0, deep, g, eaves, 0, BRICK); stepped(b, north, 0, deep, eaves, ridge + 0.9, 5, BRICK, TRIM);
  for (const [x, e] of [[2.2, 4.5], [5.4, 6], [8.6, 7.5]]) { const p = part(main, x - 0.5, x + 0.5, -e + 0.35); for (const s of block(p, 0.7)) b.panel('brick', s, 0, s.len, ridge - 1.4, ridge + 1.5, 0, '#c99a88'); b.belt(block(p, 0.7).map((s): [number, number] => [s.u, s.v]), ridge + 1.3, ridge + 1.6, 0.1, TRIM); b.cap(block(p, 0.7).map((s): [number, number] => [s.u, s.v]), ridge + 1.6, '#403a38'); }
  yield;
  // The low wing to the north leans against the house.
  const wing = part(line, 0, A), end = left(wing, deep);
  pierced(b, 'brick', wing, g - 1, g + 4.9, BRICK, [arch(A / 2 + 0.1, g + 0.9, 1.5, 2.7)]); pierced(b, 'brick', back(wing, deep), g - 1, g + 4.9, BRICK, [arch(A / 2, g + 0.9, 1.5, 2.7)]);
  pierced(b, 'brick', end, g - 1, g + 4.9, BRICK, [3, 6, 9].map((x) => arch(x, g + 0.9, 1.4, 2.7)));
  b.quad('top', q(wing, 0, g + 5, -0.1), q(wing, A, g + 8, -0.1), q(wing, A, g + 8, deep + 0.1), q(wing, 0, g + 5, deep + 0.1), SLATE, [0, 0, 1, 1]);
  for (const s of [wing, back(wing, deep)]) { const up = s === wing; b.shape('brick', s, up ? [[0, g + 4.9], [A, g + 4.9], [A, g + 8.2], [0, g + 5.2]] : [[0, g + 4.9], [A, g + 4.9], [A, g + 5.2], [0, g + 8.2]], 0, BRICK); b.rake('stone', s, up ? [0, g + 5.2] : [0, g + 8.2], up ? [A, g + 8.2] : [A, g + 5.2], 0.25, -0.35, 0.1, TRIM); }
  yield;
  // The house with the gable goes right through, and stands out towards the street.
  const front = part(line, B, L, 0.5), far = deep + 5.2, top = g + 10.2, tip = g + 14, W = front.len;
  for (const s of [front, back(front, far)]) {
    const list: Hole[] = [arch(W * 0.3, g + 0.9, 1.5, 2.7), arch(W * 0.7, g + 0.1, 1.5, 3.5), { x: W / 2, w: 1.15, y0: g + 5.7, y1: g + 8.2, depth: 0.25, rise: 0.3, fill: GLASS.white }, ...[-1.35, 1.35].map((e): Hole => ({ x: W / 2 + e, w: 0.75, y0: g + 5.7, y1: g + 7.8, depth: 0.25, rise: 0.25, fill: GLASS.white }))];
    pierced(b, 'brick', s, g - 1, top, BRICK, list); b.hood('brick', s, { x: W / 2, w: W - 1.4, y1: g + 9.5, rise: 1 }, 0.32, 0.14, '#c99a88', g + 5.4); for (const o of list.slice(0, 2)) b.hood('brick', s, { x: o.x, w: 1.6, y1: o.y1 + 0.05, rise: 0.8 }, 0.35, 0.1, '#c99a88');
    stepped(b, s, 0, W, top, g + 16.2, 6, BRICK, TRIM);
    b.hood('brick', s, { x: W / 2, w: 3.1, y1: g + 14.3, rise: 2 }, 0.28, 0.14, '#c99a88', top + 0.3); const o = part(s, W / 2 - 0.55, W / 2 + 0.55, 0.06); b.shape('stone', o, Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [0.55 + Math.cos(a) * 0.55, g + 12.8 + Math.sin(a) * 0.55] as const; }), 0, '#e7e1d3'); b.shape('stone', o, Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [0.55 + Math.cos(a) * 0.4, g + 12.8 + Math.sin(a) * 0.4] as const; }), 0.02, '#4a5660');
    for (const e of [-0.6, 0.6]) b.panel('glass', s, W / 2 + e - 0.35, W / 2 + e + 0.35, top + 0.5, top + 1.7, 0.04, '#ffffff', 1, GLASS.white);
    b.panel('stone', s, W * 0.7 - 0.75, W * 0.7 + 0.75, g, g + 2.6, -0.2, RED, 1, PLAIN); b.panel('glass', s, W * 0.7 - 0.5, W * 0.7 + 0.5, g + 1, g + 2.3, -0.16, '#ffffff', 1, GLASS.dark);
    const h = 0.75; if (s === front) b.panel('decal', s, W / 2 - (h * SIGN.grefsen.wide) / 2, W / 2 + (h * SIGN.grefsen.wide) / 2, g + 4.5, g + 4.5 + h, 0.16, '#ffffff', 1, SIGN.grefsen.cell);
    b.bar(s, 0, W, g - 1, g + 0.6, 0, 0.08, '#8b8680');
  }
  for (const s of [left(front, far), right(front, far)]) { const list: Hole[] = []; if (s.du * front.du + s.dv * front.dv < 0.1) for (const x of [4, 8.6, 13]) if (s.u === right(front, far).u) list.push(arch(x, g + 0.9, 1.4, 2.7), { x, w: 1.2, y0: g + 5.6, y1: g + 7.7, depth: 0.25, rise: 0.25, fill: GLASS.white }); pierced(b, 'brick', s, g - 1, top, BRICK, list); b.bar(s, 0, s.len, top - 0.35, top, 0, 0.25, TRIM); }
  b.quad('top', q(front, -0.3, top - 0.1, 0.4), q(front, W / 2, tip, 0.4), q(front, W / 2, tip, far - 0.4), q(front, -0.3, top - 0.1, far - 0.4), SLATE, [0, 0, 1, 1]); b.quad('top', q(front, W / 2, tip, 0.4), q(front, W + 0.3, top - 0.1, 0.4), q(front, W + 0.3, top - 0.1, far - 0.4), q(front, W / 2, tip, far - 0.4), SLATE, [0, 0, 1, 1]);
  yield;
  for (let i = 1; i < EDGE.length; i++) { const f = wall(EDGE[i - 1][0], EDGE[i - 1][1], EDGE[i][0], EDGE[i][1]), n = Math.ceil(f.len / 5); for (let k = 0; k < n; k++) { const s = part(f, (k * f.len) / n, ((k + 1) * f.len) / n), p = b.at(s, 0, 0, -1), r = b.at(s, s.len, 0, -1), t = Math.max(y(p[0], -p[2]), y(r[0], -r[2])); b.bar(s, 0, s.len, g - 1, t + 0.55, -0.15, 0.15, '#b3afa6', 1, undefined); b.bar(s, 0, s.len, t + 1, t + 1.06, -0.03, 0.03, '#70777b'); b.bar(s, 0.1, 0.16, t + 0.5, t + 1, -0.03, 0.03, '#70777b'); } }
};
