import type { Face } from '../../landmarks/builder';
import { PLAIN, face, type Plan } from '../../jernbanetorget/kit';
import { Model } from '../stortorvet/kit';
import { RED, TILE, WHITE, chimney, cottage, light } from './cottage';
import { STEPS, WELL, YARD, edgeAt, floorAt, from, strips, tread, wellAt } from './plan';
import { DECAL, WINDOW } from './textures';

const WALL = '#aeaca5', CAST = '#b9b6ae', BOARDS = '#4b4a4d', PALE = '#8f8d89', METAL = '#9a9ea0', AWNING = '#8c2b31', ROOF = '#696b6d', STACK = '#a29f97', ASPHALT = '#77756f', LEAF = ['#3c5630', '#48632f', '#365034', '#57692f'];
/** The top of the planted ledge over the wall, which is the ground of the flats; and a storey. */
const LEDGE = 282.2, STOREY = 3;

/** One of the five parts: a tall frame of concrete, a stretch of balconies, and a box of dark boards, from `u0` to `u1`. The gap to its left is a deep recess. */
interface Part { u0: number; u1: number; /** Roof of the box and the balconies. */ low: number; /** Top of the frame. */ high: number }
export const PARTS: readonly Part[] = [
  { u0: 9.6, u1: 23.6, low: 290.6, high: 293.4 }, { u0: 27.8, u1: 41.2, low: 291.2, high: 295.4 }, { u0: 47.8, u1: 60.7, low: 291.2, high: 295.4 }, { u0: 66.1, u1: 79.1, low: 290.4, high: 293.6 }, { u0: 85.5, u1: 98.8, low: 290.4, high: 293.4 },
];

/** The terrace: way 163290178 for its outline. Which window is where in each part, and what is on the balconies, is a likeness from photographs. */
export function terrace(): Model {
  const m = new Model();
  body(m); for (const [i, p] of PARTS.entries()) part(m, p, i);
  foot(m); yard(m);
  return m;
}

/** What lies behind the parts, up into the hill. */
function body(m: Model): void {
  const mass = (p: Plan, y1: number, css: string): void => {
    p.forEach((a, i) => { const f = face(a, p[(i + 1) % p.length]); m.panel('yellow', f, 0, f.len, 279, y1, 0, css); m.slab('stone', f, -0.05, f.len + 0.05, y1 - 0.05, y1 + 0.3, -0.25, 0.06, METAL); });
    m.cap(p, y1 + 0.05, ROOF); m.prism(p, 276, y1);
  };
  mass([[62.6, 4], [99.3, 4], [99.3, 12.4], [95.4, 12.6], [89.4, 15.6], [80.4, 15.6], [75.6, 13.6], [62.6, 12.6]], 292.3, BOARDS);
  mass([[25.8, 4], [62.6, 4], [62.6, 12.9], [52.2, 14.9], [37.2, 16.4], [32.6, 13.6], [25.8, 13.2]], 294.9, BOARDS);
  mass([[9.6, 3], [25.8, 3.9], [25.8, 13.2], [18.4, 10.6], [9.9, 5.6]], 291, PALE);
  // The set-back upper floors: glass from floor to ceiling between the parts of the wall, and windows on the hillside.
  for (const [a, b, y] of [[28.6, 41, 291.5], [48.6, 60.4, 291.5], [70.8, 78.6, 290.6], [90.4, 98.4, 290.6]]) m.panel('glass', face([0, 4], [100, 4]), a, b, y - 0.2, y + 1.9, 0.04, '#ffffff', 1, WINDOW.band);
  for (const [u, v, y] of [[97, 12.5, 290], [92.5, 14, 290], [85, 15.6, 290], [58, 13.7, 291.6], [46, 15.5, 291.6], [40, 16.1, 291.6], [29, 13.4, 291.6]]) { const f = face([u + 1, v + 0.02], [u - 1, v + 0.02]); light(m, f, 1, y, 1.8, 1.2, WINDOW.ash, METAL, 0.06); }
}

function rail(m: Model, f: Face, x0: number, x1: number, y: number, out: number): void { m.panel('decal', f, x0, x1, y, y + 1, out, '#ffffff', 1, DECAL.rail); }

function part(m: Model, { u0, u1, low, high }: Part, i: number): void {
  const front = face([0, 0], [100, 0]), b = u0 + 4.4, c = u1 - 5.2, floors = Math.round((low - LEDGE) / STOREY), rise = (low - LEDGE) / floors, level = (k: number): number => LEDGE + k * rise;
  // The box of boards: a broad window to each floor, now to the left and now to the right, and blinds.
  const box: Plan = [[c, 0.4], [u1, 0.4], [u1, 4.2], [c, 4.2]];
  box.forEach((a, k) => { const f = face(a, box[(k + 1) % 4]); if (k === 2) return; m.panel('yellow', f, 0, f.len, LEDGE - 0.9, low + 0.35, 0, BOARDS, k ? 0.94 : 1); m.slab('stone', f, -0.03, f.len + 0.03, low + 0.35, low + 0.45, -0.2, 0.05, METAL); });
  m.cap(box, low + 0.1, ROOF);
  for (let k = 0; k < floors; k++) {
    const f = face(box[0], box[1]), left = (k + i) % 2 === 0, w = k === floors - 1 ? 2.1 : 2.7, x = left ? 0.35 + w / 2 : f.len - 0.35 - w / 2, y = level(k) + 0.85;
    light(m, f, x, y, w, 1.35, (k * 3 + i * 5) % 7 === 2 ? WINDOW.blind : WINDOW.ash, k % 2 ? METAL : '#c9a25c', 0.05);
    if ((k + i) % 3 === 0) m.panel('glass', f, left ? f.len - 1.1 : 0.4, left ? f.len - 0.4 : 1.1, y + 0.3, y + 1.35, 0.03, '#ffffff', 1, WINDOW.ash);
    if (k) m.slab('stone', f, 0, f.len, level(k) - 0.05, level(k) + 0.03, 0, 0.03, '#39383b', 1, false);
  }
  // The balconies between: glass set back, a slab to each floor with a rail of steel or a front of concrete, and here and there an awning.
  const back = face([0, 2.4], [100, 2.4]);
  m.panel('yellow', back, b, c, LEDGE - 0.9, low, 0, BOARDS); m.quad('top', [b, low, 0.8], [c, low, 0.8], [c, low, 4], [b, low, 4], ROOF, PLAIN);
  for (let k = 0; k < floors; k++) {
    m.panel('glass', back, b + 0.15, c - 0.15, level(k) + 0.1, level(k) + 2.4, 0.05, '#ffffff', 1, (k + i) % 3 ? WINDOW.tall : WINDOW.band);
    if (k) balcony(m, front, b - 0.1, c + 0.05, level(k), -2.4, k === 1 ? 0.7 : 0.1, k === 1);
    if ((k + i * 2) % 3 === 1) awning(m, back, b + 0.3, c - 0.2, level(k) + 2.45);
  }
  rail(m, front, b, u1 - 0.2, low + 0.1, -0.5);
  m.slab('stone', front, b, c, low - 0.12, low + 0.1, -4, -0.7, CAST);
  // The frame: a thin post, a broad pier, a beam over them and slats of wood across, with two balconies hung in it.
  const inner = face([0, 3], [100, 3]);
  m.panel('yellow', inner, u0, b - 0.7, LEDGE - 0.9, high - 1, 0, BOARDS); m.quad('top', [u0, high - 1, 3], [b, high - 1, 3], [b, high - 1, 6], [u0, high - 1, 6], ROOF, PLAIN);
  m.panel('yellow', face([u0, 7], [u0, 3]), 0, 4, 279, high - 1, 0, BOARDS, 0.94); m.panel('yellow', face([b, 3], [b, 7]), 0, 4, LEDGE, high - 1, 0, BOARDS, 0.94);
  for (const [x0, x1, out, deep] of [[u0, u0 + 0.42, 0.3, 0.55], [b - 1.05, b - 0.05, 0.3, 1.5]]) m.box('stone', [x0, -out, x1, deep - out], LEDGE - 0.9, high, CAST);
  m.box('stone', [u0 + 0.42, -0.3, b - 1.05, 0], high - 0.5, high, CAST); m.box('stone', [u0, 0.25, u0 + 0.3, 3.2], high - 0.42, high - 0.06, CAST); m.box('stone', [b - 0.45, 1.2, b - 0.05, 3.2], high - 0.42, high - 0.06, CAST);
  for (let n = 0; n < 9; n++) m.box('stone', [u0 + 0.05, 0.2 + n * 0.33, b - 0.5, 0.3 + n * 0.33], high - 0.02, high + 0.12, '#8b8377', 1);
  const steps = Math.floor((high - 1 - LEDGE) / STOREY);
  for (let k = 0; k <= steps; k++) {
    const y = LEDGE + k * STOREY; if (y + 2.4 > high - 0.9) break;
    m.panel('glass', inner, u0 + 0.3, b - 1, y + 0.1, y + 2.35, 0.05, '#ffffff', 1, k % 2 === i % 2 ? WINDOW.tall : WINDOW.band);
    if (k) balcony(m, front, u0 + 0.42, b - 1.05, y, -3, 0.95, true);
    if (k === 1 + (i % 2)) awning(m, inner, u0 + 0.4, b - 1.1, y + 2.4);
  }
  // Behind it a stack of grey stone.
  const s = b + 1.2; m.box('stone', [s, 5, s + 1.7, 6.3], low - 1, high + 1.1, STACK, 1, false); m.box('stone', [s - 0.1, 4.9, s + 1.8, 6.4], high + 1.1, high + 1.28, '#d5d6d4'); for (const d of [0.35, 1.15]) m.post(s + d, 5.65, high + 1.28, high + 1.65, 0.15, '#7d5a49', 8);
  m.block([u0, -0.2, u1, 4.5], 276, low);
}

/** A slab from `from` to `to` metres in front of a wall, with a front of concrete or a rail of steel. */
function balcony(m: Model, f: Face, x0: number, x1: number, y: number, from: number, to: number, solid: boolean): void {
  m.slab('stone', f, x0, x1, y - 0.2, y, from, to, CAST);
  if (solid) { m.slab('stone', f, x0, x1 - 0.9, y, y + 0.85, to - 0.12, to, CAST); m.panel('decal', f, x1 - 0.95, x1, y, y + 0.95, to - 0.03, '#ffffff', 1, [DECAL.rail[0], DECAL.rail[1], DECAL.rail[0] + 0.12, DECAL.rail[3]]); }
  else rail(m, f, x0, x1, y, to - 0.03);
}
function awning(m: Model, f: Face, x0: number, x1: number, y: number): void {
  const p = (x: number, h: number, out: number) => m.at(f, x, h, out);
  m.quad('stone', p(x0, y - 0.45, 1.5), p(x1, y - 0.45, 1.5), p(x1, y, 0.06), p(x0, y, 0.06), AWNING, PLAIN); m.quad('stone', p(x1, y - 0.46, 1.5), p(x0, y - 0.46, 1.5), p(x0, y - 0.01, 0.06), p(x1, y - 0.01, 0.06), AWNING, PLAIN, 0.6);
  m.slab('stone', f, x0, x1, y - 0.62, y - 0.44, 1.46, 1.5, AWNING, 0.92, false);
}

/** The wall along the platform: concrete in courses, a planted ledge hung out over it, doors, shutters and grilles. */
function foot(m: Model): void {
  const f = face([0, 0], [100, 0]);
  m.panel('stone', f, -0.3, 98.9, 275.5, LEDGE + 0.1, 0, WALL); m.panel('stone', face([98.9, 0], [98.9, 6]), 0, 6, 275.5, LEDGE + 0.1, 0, WALL, 0.94); m.panel('stone', face([-0.3, 4], [-0.3, 0]), 0, 4, 277, LEDGE + 0.1, 0, WALL, 0.94); m.panel('stone', face([9.8, 5.6], [-0.3, 4]), 0, 10.2, 279, LEDGE + 0.1, 0, WALL, 0.9);
  rail(m, f, -0.2, 9.3, LEDGE + 0.05, -0.1); rail(m, face([-0.2, 4], [-0.2, 0]), 0, 4, LEDGE + 0.05, 0);
  m.quad('top', [-0.3, LEDGE, 0], [98.9, LEDGE, 0], [98.9, LEDGE, 4.2], [-0.3, LEDGE, 4], '#8b887f', PLAIN);
  for (const [a, b] of [[14, 42], [45.5, 62], [64.5, 81.5], [84, 98.4]]) {
    const out = 1.25, p = (x: number, y: number, d: number) => m.at(f, x, y, d), y0 = LEDGE - 0.55, y1 = LEDGE + 0.42;
    m.panel('stone', f, a, b, y0, y1, out, CAST, 1, PLAIN);
    m.quad('stone', p(a, y0 - 0.55, 0), p(b, y0 - 0.55, 0), p(b, y0, out), p(a, y0, out), CAST, PLAIN, 0.68);
    for (const [x, turn] of [[a, 1], [b, -1]]) { const q = [p(x, y0 - 0.55, 0), p(x, y0, out), p(x, y1, out), p(x, y1, 0)] as const; if (turn > 0) m.quad('stone', q[0], q[1], q[2], q[3], CAST, PLAIN, 0.85); else m.quad('stone', q[1], q[0], q[3], q[2], CAST, PLAIN, 0.85); }
    m.quad('top', p(a, y1, out), p(b, y1, out), p(b, y1, out - 0.18), p(a, y1, out - 0.18), CAST, PLAIN); m.quad('stone', p(b, y1 - 0.16, out - 0.18), p(a, y1 - 0.16, out - 0.18), p(a, y1, out - 0.18), p(b, y1, out - 0.18), CAST, PLAIN, 0.7);
    m.quad('top', p(a, y1 - 0.14, out - 0.18), p(b, y1 - 0.14, out - 0.18), p(b, y1 - 0.14, 0), p(a, y1 - 0.14, 0), '#4d4335', PLAIN);
    // Clipped cones and low bushes, in clumps.
    for (let u = a + 0.7, n = Math.round(a); u < b - 0.5; n++) {
      const kind = (n * 7) % 5, h = kind < 2 ? 1.35 + ((n * 13) % 5) * 0.12 : 0.62 + ((n * 11) % 4) * 0.1, r = kind < 2 ? 0.42 : 0.5, v = -0.55, css = LEAF[(n * 3) % 4], y = y1 - 0.2;
      if (kind !== 4) m.tube(kind < 2 ? [{ p: [u, y, v], r: r * 0.8 }, { p: [u, y + h * 0.3, v], r }, { p: [u, y + h * 0.75, v], r: r * 0.55 }, { p: [u, y + h, v], r: 0.05 }] : [{ p: [u, y, v], r }, { p: [u, y + h * 0.6, v], r: r * 1.1 }, { p: [u, y + h, v], r: r * 0.45 }], css, 7, n);
      u += kind < 2 ? 0.95 : kind === 4 ? 1.5 : 1.02;
    }
  }
  // What is in the wall, each on the level of the yard before it.
  const at = (x: number): number => floorAt(x) + 0.12;
  for (const [x, w, h, cell] of [[33, 3.2, 2.1, WINDOW.shutter], [38.6, 1.05, 2.05, WINDOW.door], [50, 3.6, 2.3, WINDOW.shutter], [56.2, 1.4, 2.25, WINDOW.dark], [59.8, 1.6, 0.7, WINDOW.grille], [69, 3.6, 2.4, WINDOW.shutter], [74.4, 1.05, 2.1, WINDOW.door], [78.6, 2, 0.8, WINDOW.grille]] as const) {
    const y = at(x) + (cell === WINDOW.grille ? 1.5 : 0), top = Math.min(y + h, LEDGE - 1.15);
    m.panel('glass', f, x - w / 2, x + w / 2, y, top, 0.02, '#ffffff', 0.85, cell);
    for (const s of [-1, 1]) m.slab('stone', f, x + s * (w / 2 + 0.05) - 0.05, x + s * (w / 2 + 0.05) + 0.05, y, top, 0, 0.05, '#8f918f', 1, false); m.slab('stone', f, x - w / 2 - 0.1, x + w / 2 + 0.1, top, top + 0.1, 0, 0.07, '#8f918f');
  }
  // Steps up to the flats at the end towards the forest, and before a door.
  for (let k = 0; k < 8; k++) { const y = floorAt(10) - 0.1; m.box('stone', [9.2, -1.5 + k * 0.19, 12.6, 0], y + k * 0.17, y + (k + 1) * 0.17, CAST, 0.96); }
  for (let k = 0; k < 3; k++) m.box('stone', [72.9 + k * 0.32, -1.2 + k * 0.1, 76, 0], at(74) - 0.1 + k * 0.17, at(74) + 0.07 + k * 0.17, CAST);
}

/** The stairs from the footway under the line, wall to wall in its cutting, with a handrail on the terrace's side. */
function stairs(m: Model): void {
  const flat = (a: number, b: number, y: number, k: number): void => { const [p, q] = tread(a), [r, s] = tread(b); m.quad('top', [p[0], y, p[1]], [r[0], y, r[1]], [s[0], y, s[1]], [q[0], y, q[1]], CAST, PLAIN, k); };
  for (const [a, b, y0, y1, n] of STEPS) for (let i = 0; i < n; i++) {
    const w = (b - a) / n, up = (y1 - y0) / n, u = a + i * w, y = y0 + (i + 1) * up, [p, q] = tread(u), f = face(q, p);
    m.panel('stone', f, 0, f.len, y - up, y, 0, CAST, 0.8, PLAIN); flat(u, u + w, y, 0.98);
  }
  flat(STEPS[0][1], STEPS[1][0], STEPS[0][3], 0.94);
  // The walls of the opening up to the paving, the roof over the mouth, and a railing round it, on the platform's side along the platform's edge.
  const [o0, i0] = tread(WELL.from), [o1, i1] = tread(WELL.to), roof = tread(WELL.roof), low = STEPS[0][2] - 0.4, top = (u: number): number => floorAt(u) + 0.06;
  const wall = (a: [number, number], b: [number, number]): void => { const f = face(a, b), y = (x: number): number => top(a[0] + ((b[0] - a[0]) * x) / f.len); m.quad('stone', m.at(f, 0, low, 0.05), m.at(f, f.len, low, 0.05), m.at(f, f.len, y(f.len), 0.05), m.at(f, 0, y(0), 0.05), CAST, PLAIN, 0.86); };
  wall(i0, i1); wall(o1, o0);
  const lid = (y: number, k: number, up: boolean): void => { const c: [number, number, number][] = [o0, roof[0], roof[1], i0].map(([u, v]) => [u, y, v]); m.quad(up ? 'top' : 'stone', ...((up ? c : c.reverse()) as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]), CAST, PLAIN, k); };
  lid(top(WELL.from), 1, true); lid(top(WELL.from) - 0.75, 0.6, false); { const f = face(roof[0], roof[1]); m.panel('stone', f, 0, f.len, top(WELL.roof) - 0.75, top(WELL.from), 0, CAST, 0.95, PLAIN); }
  const STEEL = '#7f8488', edge = (a: [number, number], b: [number, number], n: number): void => {
    const spot = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], line = (h: number, r: number): void => m.tube([a, b].map(([u, v]) => ({ p: [u, top(u) + h, v] as [number, number, number], r })), STEEL, 5);
    line(1.05, 0.025); line(0.14, 0.015); for (let k = 0; k <= n * 8; k++) { const [u, v] = spot(k / (n * 8)), r = k % 8 ? 0.008 : 0.022; m.tube([{ p: [u, top(u) + (k % 8 ? 0.14 : -0.05), v], r }, { p: [u, top(u) + 1.05, v], r }], STEEL, k % 8 ? 3 : 5); }
    const w = 0.04, f = face(a, b), [p, q, r, s] = [m.at(f, 0, 0, -w), m.at(f, f.len, 0, -w), m.at(f, f.len, 0, w), m.at(f, 0, 0, w)]; m.prism([[p[0], p[2]], [q[0], q[2]], [r[0], r[2]], [s[0], s[2]]], top(b[0]) - 0.1, top(a[0]) + 1.05);
  };
  edge([i0[0], wellAt(i0[0]) + 0.08], [i1[0], wellAt(i1[0]) + 0.08], 8); const by = (u: number): [number, number] => [u, edgeAt(u) - 0.08]; edge(by(o0[0]), [i0[0], wellAt(i0[0]) + 0.08], 3); edge(by(o0[0]), by(o1[0]), 8);
  m.tube(STEPS.flatMap(([a, b, y0, y1]) => [[a, y0], [b, y1]] as const).map(([u, y]) => ({ p: [u, y + 0.92, wellAt(u) - 0.16] as [number, number, number], r: 0.025 })), STEEL, 5);
}

/** The paved yard between the platform and the wall, level with the platform along its edge, and the walls that hold the bank beyond it. */
function yard(m: Model): void {
  const y = (u: number, v: number): number => floorAt(u) + 0.02 + (1 - v / (edgeAt(u) - 0.16)) * Math.min(0.32, 0.03 * -edgeAt(u)), at = (u: number, v: number): [number, number, number] => [u, y(u, v), v];
  strips(3).forEach(([a, b], i) => { const v = from(a, b); for (let j = 0; j < 2; j++) { const lo = 1 - j / 2, hi = lo - 0.5; m.quad('top', at(a, v(a) * lo), at(b, v(b) * lo), at(b, v(b) * hi), at(a, v(a) * hi), ASPHALT, PLAIN, 0.97 + ((i + j) % 3) * 0.02); } });
  stairs(m);
  // A long planter of concrete where the bank comes in under the wall, with a bench of wood before it.
  const box = (a: number, b: number, deep: number, h: number): void => { const y0 = floorAt(b) - 0.6, y1 = floorAt(a) + h; m.box('stone', [a, -deep, b, 0], y0, y1, CAST); m.quad('top', [a + 0.15, y1 + 0.02, -deep + 0.15], [b - 0.15, y1 + 0.02, -deep + 0.15], [b - 0.15, y1 + 0.02, 0], [a + 0.15, y1 + 0.02, 0], '#52603a', PLAIN); for (let u = a + 0.8, k = 0; u < b - 0.6; u += 1.15, k++) m.tube([{ p: [u, y1, -deep / 2], r: 0.5 }, { p: [u, y1 + 0.4, -deep / 2], r: 0.56 }, { p: [u, y1 + 0.75, -deep / 2], r: 0.25 }], LEAF[k % 4], 7, k); };
  box(61.5, 66.4, 1.5, 0.9); box(79.8, YARD, 2.2, 1.25);
  m.box('stone', [80.4, -2.75, 86, -2.2], floorAt(83) + 0.42, floorAt(83) + 0.5, '#8a6a4b');
  // The bank behind the concrete, towards the city.
  const f: Face = face([YARD, edgeAt(YARD) + 0.1], [YARD, 0]); m.slab('stone', turnedTo(f), 0, f.len, floorAt(YARD) - 1.5, floorAt(YARD) + 2.2, -0.3, 0, CAST);
}
/** The same line seen from its other side. */
const turnedTo = (f: Face): Face => ({ ...f, u: f.u + f.du * f.len, v: f.v + f.dv * f.len, du: -f.du, dv: -f.dv });

/** The station house of the old line: red boards, white trim, a steep roof of orange tiles with its gable to the platform. */
export function stationHouse(): Model {
  const m = new Model(), { walls } = cottage(m, { rect: [0, 0, 10.25, 9.45], along: 'v', foot: 268.5, floor: 281.2, eaves: 285.7, ridge: 290.2, over: 0.55 });
  const [front, right, rear, left] = walls;
  for (const x of [2.1, 8.15]) light(m, front, x, 282.1, 1.05, 1.5);
  light(m, front, 5.1, 286.2, 1.05, 1.45); light(m, front, 3.1, 286.2, 0.75, 1.05); light(m, front, 7.1, 286.2, 0.75, 1.05);
  for (const f of [right, left]) for (const x of [2, 4.75, 7.5]) light(m, f, x, 282.1, 1.05, 1.5);
  for (const x of [2, 5.1, 8.2]) { light(m, rear, x, 282.1, 1.05, 1.5); light(m, rear, x, 278.2, 1.05, 1.2); } light(m, rear, 5.1, 286.2, 1.05, 1.45);
  for (const f of [right, left]) for (const x of [2.4, 7]) light(m, f, x, 278.4, 0.9, 1);
  // The porch towards the platform, with a small rounded roof of sheet metal.
  const p: Plan = [[3.9, -1.5], [6.3, -1.5], [6.3, 0], [3.9, 0]], y = 281.4;
  p.forEach((a, i) => { if (i !== 2) { const f = face(a, p[(i + 1) % 4]); m.panel('brick', f, 0, f.len, y - 0.6, y + 2.35, 0, RED); for (const x of [0, f.len]) m.slab('stone', f, x - (x ? 0.12 : 0), x + (x ? 0 : 0.12), y, y + 2.35, 0, 0.04, WHITE, 1, false); } });
  const door = face(p[0], p[1]); m.panel('glass', door, 0.7, 1.7, y + 0.02, y + 2.05, 0.03, '#ffffff', 1.1, WINDOW.door); for (const x of [0.62, 1.78]) m.slab('stone', door, x - 0.08, x + 0.08, y, y + 2.1, 0, 0.07, WHITE, 1, false); m.slab('stone', door, 0.5, 1.9, y + 2.08, y + 2.22, 0, 0.1, WHITE);
  const arc = Array.from({ length: 9 }, (_, i): [number, number] => { const a = (1 - i / 8) * Math.PI; return [5.1 + Math.cos(a) * 1.5, y + 2.35 + Math.sin(a) * 0.62]; });
  for (let i = 1; i < arc.length; i++) { const [a, b] = [arc[i - 1], arc[i]]; m.quad('top', [a[0], a[1], -1.85], [b[0], b[1], -1.85], [b[0], b[1], 0], [a[0], a[1], 0], '#c9cbca', PLAIN); m.quad('stone', [b[0], b[1] - 0.05, -1.85], [a[0], a[1] - 0.05, -1.85], [a[0], a[1] - 0.05, 0], [b[0], b[1] - 0.05, 0], WHITE, PLAIN, 0.7); }
  m.shape('brick', door, arc.map(([u, h]): [number, number] => [Math.min(2.4, Math.max(0, u - 3.9)), h]).reverse(), 0, RED);
  m.slab('stone', door, -0.2, 2.6, y - 0.9, y, 0, 0.7, '#8e8b85');
  chimney(m, 5.12, 2.6, 289, 291.7);
  // Ridge tiles.
  m.tube([{ p: [5.12, 290.42, -0.55], r: 0.13 }, { p: [5.12, 290.42, 10], r: 0.13 }], TILE, 6);
  m.block([0, 0, 10.25, 9.45], 268, 286);
  return m;
}
