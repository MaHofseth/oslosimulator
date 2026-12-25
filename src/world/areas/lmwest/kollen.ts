import type { Cell, Point } from '../../landmarks/builder';
import { PLAIN } from '../../jernbanetorget/kit';
import { Landmark, SIGN } from './kit';
import { BOWL, HALF, LAND, PRESS, REACH, STAND, along, bowlAt, inBowl } from './shape';

/**
 * Holmenkollbakken: a tower that leans out over nothing, whose steel sides run on down past the track, spread like wings around the knoll and end
 * in the judges' boxes; and below it the landing slope between its stands. Heights and widths are the survey's; how high the sides reach down, the
 * frame that shows underneath and the columns are from photographs.
 */
const RIGHT = along([[0, 5.3], [46.7, 5.8], [50.9, 6.4], [62, 7], [70, 7.9], [78.3, 9.1], [86.5, 10.4], [95, 12], [108.4, 15.3], [127.6, 21.3], [169.6, 36.7]]);
const LEFT = along([[0, 5.3], [46.8, 5.3], [62.4, 6.3], [70.3, 7.1], [78.5, 8.1], [86.9, 9.2], [95, 10.9], [107.8, 13.8], [127.8, 21.2], [169.6, 38.1]]);
/** The track down the tower to where the jumpers leave it. */
const RUN = along([[18, 422], [20, 421], [24, 417.5], [28, 414.6], [32, 411.2], [36, 408.2], [40, 405.3], [44, 402.2], [48, 399.2], [52, 396.2], [56, 393.5], [60, 391], [64, 388.6], [68, 386.2], [72, 384.1], [76, 382.3], [80, 380.7], [84, 379.2], [88, 377.9], [92, 376.8], [96, 375.8], [100, 374.9], [107.5, 373.4]]);
/** The upper edge of the sides, and the lower. */
const TOP = along([[0, 424.5], [16, 424.5], [20, 422.6], [24, 419.8], [28, 416.6], [32, 413.5], [36, 410.5], [40, 407.6], [44, 404.7], [48, 401.8], [52, 398.8], [56, 395.8], [60, 393], [64, 390.4], [68, 388.2], [72, 386.4], [76, 385], [80, 383.9], [84, 382.7], [88, 381.5], [92, 380.5], [96, 379.9], [100, 379.5], [104, 379.2], [108, 378.6], [112, 377.9], [116, 377.2], [120, 376.4], [124, 375.4], [128, 374.2], [132, 373], [136, 371.6], [140, 370.1], [144, 368.4], [148, 366.4], [152, 364], [156, 361.3], [160, 358.9], [165, 356.7], [169.6, 355.2]]);
const LOW = along([[0, 422.2], [12, 408], [24, 393.4], [34, 381.2], [38, 377], [42, 373.8], [46, 372], [52, 371], [60, 370.8], [80, 371.2], [100, 370.4], [112, 368.2], [120, 366], [130, 362.4], [140, 358], [150, 352.6], [160, 347.4], [169.6, 344]]);
const STEEL = '#dde1e4', INSIDE = '#e4e7e9', EDGE = '#eef0f0', DARK = '#858d92', TRACK = '#eef1f1', BESIDE = '#a9b2b7', KNOLL = '#cfc5b2', SLOPE = '#7f8386', CONCRETE = '#c9c6bd', RISER = '#d6d3ca', BOARD = '#b9c2c9', MAST = '#a8aeb2';
/** A pane without its frame. */
const PANE: Cell = [0.65, 0.775, 0.73, 0.9];
const THICK = 0.7;

export function kollen(): Landmark {
  const m = new Landmark(), s = [0, 6, 12, 16]; for (let q = 20; q < 169; q += 4) s.push(q); s.push(169.6);
  for (const [side, edge] of [[-1, RIGHT], [1, LEFT]] as const) wing(m, side, edge, s);
  tower(m); under(m); slope(m); stands(m); curved(m); masts(m); cafe(m);
  return m;
}

/** One of the two sides with its judges' box. `side` is 1 for v > 0. */
function wing(m: Landmark, side: 1 | -1, edge: (s: number) => number, s: number[]): void {
  const p = (q: number, y: number, off = 0): Point => [q, y, side * (edge(q) - off)], floor = (q: number): number => (q <= 107.5 ? (q < 18 ? 423.5 : RUN(q)) : LAND(q));
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1], b = s[i], k = 0.985 + 0.03 * (i % 2);
    m.sheet('yellow', p(a, LOW(a)), p(b, LOW(b)), p(b, TOP(b)), p(a, TOP(a)), STEEL, k, 12, a, side);
    if (b <= 156) m.sheet('yellow', p(b, floor(b) - 0.3, THICK), p(a, floor(a) - 0.3, THICK), p(a, TOP(a), THICK), p(b, TOP(b), THICK), INSIDE, k, 12, a, side);
    m.pair(side, 'stone', p(a, TOP(a) + 0.12, -0.06), p(b, TOP(b) + 0.12, -0.06), p(b, TOP(b) + 0.12, THICK + 0.06), p(a, TOP(a) + 0.12, THICK + 0.06), EDGE, PLAIN);
    for (const [off, o] of [[-0.06, 0.12], [THICK + 0.06, 0.12]]) m.pair(side, 'stone', p(a, TOP(a) - 0.16, off), p(b, TOP(b) - 0.16, off), p(b, TOP(b) + o, off), p(a, TOP(a) + o, off), EDGE, PLAIN, 0.94);
    m.pair(side, 'stone', p(a, LOW(a), 0), p(b, LOW(b), 0), p(b, LOW(b), THICK), p(a, LOW(a), THICK), STEEL, PLAIN, 0.6);
    if (a >= 40) m.pair(side, 'yellow', p(b, LOW(b), THICK), p(a, LOW(a), THICK), p(a, floor(a) - 1, THICK), p(b, floor(b) - 1, THICK), DARK, [0, 0, 0.3, 0.3]); // its back, seen from the square under the knoll
    if (a >= 36) m.stop(p(a, LOW(a)), p(b, LOW(b)), p(b, TOP(b)), p(a, TOP(a)));
  }
  // The judges' box: the side grows as thick as a house, with three slanting rows of windows towards the slope.
  const line: [number, number][] = [[149, edge(149) - 0.7], [154.8, 27.2], [165.9, 30.7], [169.6, edge(169.6)]], at = ([q, t]: readonly [number, number], y: number): Point => [q, y, side * t];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i]; m.sheet('yellow', at(b, 342), at(a, 342), at(a, TOP(a[0])), at(b, TOP(b[0])), INSIDE, 0.96, 12, a[0], side);
    m.pair(side, 'top', at(a, TOP(a[0])), at(b, TOP(b[0])), p(b[0], TOP(b[0])), p(a[0], TOP(a[0])), '#b9bfc2', PLAIN); m.stop(at(a, 342), at(b, 342), at(b, TOP(b[0])), at(a, TOP(a[0])));
  }
  const [a, b] = [line[1], line[2]], on = (x: number, y: number, out: number): Point => { const q = a[0] + (b[0] - a[0]) * x, t = a[1] + (b[1] - a[1]) * x - out; return [q, y, side * t]; };
  for (let row = 0; row < 3; row++) for (let j = 0; j < 3; j++) {
    const x0 = 0.05 + j * 0.31 + row * 0.035, x1 = x0 + 0.2, y = (x: number): number => TOP(a[0] + (b[0] - a[0]) * x) - 1.9 - row * 2.7;
    if (y(x1) < 346.5) continue;
    m.pair(side, 'stone', on(x0 - 0.02, y(x0) - 1.25, 0.05), on(x1 + 0.02, y(x1) - 1.25, 0.05), on(x1 + 0.02, y(x1) + 0.15, 0.05), on(x0 - 0.02, y(x0) + 0.15, 0.05), '#3a4046', PLAIN);
    m.pair(side, 'glass', on(x0, y(x0) - 1.12, 0.09), on(x1, y(x1) - 1.12, 0.09), on(x1, y(x1), 0.09), on(x0, y(x0), 0.09), '#ffffff', PANE, 0.95);
  }
  // Where the knoll ends between the box and the slope: a dark front over the way through under it.
  m.sheet('stone', [155, 345, side * 27.2], [155, 345, side * 12.5], [155, LAND(155) + 0.1, side * 12.5], [155, LAND(155) + 0.1, side * 27.2], '#6d6a64', 1, 12, 0, side);
  for (let i = 0; i < 4; i++) m.pair(side, 'glass', [155.05, 349.2, side * (15.4 + i * 2.8)], [155.05, 349.2, side * (17.8 + i * 2.8)], [155.05, 351, side * (17.8 + i * 2.8)], [155.05, 351, side * (15.4 + i * 2.8)], '#ffffff', PANE, 0.8);
  // Slanting columns in pairs under the arch.
  for (const q of [68, 86, 104, 122]) for (const d of [-2.6, 2.6]) m.tube([{ p: [q, 352, side * (edge(q) - 3)], r: 0.42 }, { p: [q + d, LOW(q + d) + 0.4, side * (edge(q + d) - 0.8)], r: 0.42 }], '#d5d6d2', 9);
}

/** The top with its viewing deck, the room under it and the track from there to the edge. */
function tower(m: Landmark): void {
  const c = PLAIN, wide = 4.55;
  m.quad('top', [0.7, 423.5, -wide], [18, 423.5, -wide], [18, 423.5, wide], [0.7, 423.5, wide], '#9aa1a5', c);
  for (const u of [0, 17.4]) m.box('stone', [u, -5.2, u + 0.6, 5.2], u ? 423 : 422, u ? 424 : 424.62, EDGE);
  for (const s of [-1, 1]) m.quad('stone', [0.5, 423.4, s * 4.5], [18, 423.4, s * 4.5], [18, 424.5, s * 4.5], [0.5, 424.5, s * 4.5], EDGE, c, 0.95);
  m.box('stone', [3, -1.4, 6.4, 1.4], 423.5, 425.9, '#7a8287'); m.quad('glass', [6.45, 423.6, -1.2], [6.45, 423.6, 1.2], [6.45, 425.7, 1.2], [6.45, 425.7, -1.2], '#ffffff', PANE);
  m.quad('glass', [18.05, 421.6, -4.5], [18.05, 421.6, 4.5], [18.05, 423.2, 4.5], [18.05, 423.2, -4.5], '#ffffff', PANE, 0.9);
  const s = [18]; for (let q = 22; q < 107; q += 5) s.push(q); s.push(107.5);
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1], b = s[i], y = (q: number, d = 0): number => RUN(q) + d, k = 0.98 + 0.04 * (i % 2);
    for (const [t, e] of [[-1, RIGHT], [1, LEFT]] as const) {
      const in0 = 1.7, o = (q: number): number => t * (e(q) - 0.6);
      m.pair(-t, 'top', [a, y(a), t * in0], [b, y(b), t * in0], [b, y(b), o(b)], [a, y(a), o(a)], BESIDE, c, k);
      m.pair(-t, 'stone', [a, y(a, 0.05), t * 3.1], [b, y(b, 0.05), t * 3.1], [b, y(b, 0.05), t * 3.3], [a, y(a, 0.05), t * 3.3], '#6f787e', c); // the edge of the stairs
      m.pair(-t, 'stone', [a, y(a), t * in0], [b, y(b), t * in0], [b, y(b, 0.4), t * in0], [a, y(a, 0.4), t * in0], '#8b9499', c);
      m.pair(-t, 'stone', [a, y(a, 0.3), t * 0.18], [b, y(b, 0.3), t * 0.18], [b, y(b, 0.3), t * 0.36], [a, y(a, 0.3), t * 0.36], '#7c878e', c); // one ski's groove
    }
    m.quad('top', [a, y(a, 0.28), -1.7], [b, y(b, 0.28), -1.7], [b, y(b, 0.28), 1.7], [a, y(a, 0.28), 1.7], TRACK, c, k);
  }
  for (const q of [25, 29, 33]) m.box('stone', [q, -4, q + 1, 4], RUN(q) - 0.6, RUN(q) + 0.32, '#59636a'); // where the jumpers sit and wait
  m.sheet('stone', [107.5, 370, 4.6], [107.5, 370, -4.6], [107.5, 373.7, -4.6], [107.5, 373.7, 4.6], '#6b7378');
  for (const [t, e] of [[-1, RIGHT], [1, LEFT]] as const) m.sheet('stone', [107.5, 370, t * 4.6], [107.5, 370, t * e(107.5)], [107.5, 373.5, t * e(107.5)], [107.5, 373.5, t * 4.6], '#8a9196');
  // The flag, and the lamps that warn aircraft.
  m.tube([{ p: [9, 423.5, -5], r: 0.09 }, { p: [9, 434, -5], r: 0.05 }], '#f2f2ee', 7);
  m.quad('decal', [9.1, 431.2, -5], [12.6, 431, -5.5], [12.6, 433.5, -5.5], [9.1, 433.75, -5], '#ffffff', SIGN.flag);
  for (const [u, v] of [[0.3, -5], [0.3, 5]]) { m.post(u, v, 424.6, 425.6, 0.05, MAST); m.egg([u, 425.75, v], [0.2, 0.2, 0.2], '#ff2a1c', 0, 6); }
}

/** The leaning underside of the tower: a dark skin with the steel frame in front of it, and the foot that all of it stands on. */
function under(m: Landmark): void {
  const at = (s: number, v: number, up = 0): Point => [s, LOW(s) + up, v], step = 3.8, n = 11, frame = '#d3d8da', w = 4.6;
  for (let i = 0; i < n; i++) {
    const a = i * step, b = a + step;
    m.sheet('yellow', at(a, w, 0.75), at(b, w, 0.75), at(b, -w, 0.75), at(a, -w, 0.75), '#a3abb0', 1, 6, a);
    m.rod(at(a, -w - 0.4, 0.1), at(a, w + 0.4, 0.1), 0.22, frame);
    for (const s of [-1, 1]) { m.rod(at(a, s * w), at(b, 0), 0.16, frame); m.rod(at(a, 0), at(b, s * w), 0.16, frame); }
  }
  // Under the rest of the track, a plain soffit.
  for (let q = n * step; q < 107; q += 5) { const b = Math.min(107.5, q + 5), y = (s: number): number => Math.max(LOW(s) + 0.6, Math.min(RUN(s) - 2, LOW(s) + 3)); m.quad('stone', [q, y(q), LEFT(q) - 0.6], [b, y(b), LEFT(b) - 0.6], [b, y(b), -RIGHT(b) + 0.6], [q, y(q), -RIGHT(q) + 0.6], '#b9cbd9', PLAIN); }
  const foot = (u0: number, u1: number, v: number, y: number): [Point, Point, Point, Point] => [[u0, y, -v], [u1, y, -v], [u1, y, v], [u0, y, v]], lo = foot(42.5, 54, 4, 358), hi = foot(39.5, 56.5, 5.1, 375);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.sheet('yellow', lo[i], lo[j], hi[j], hi[i], '#a7aeb2', 1, 9); m.stop(lo[i], lo[j], hi[j], hi[i]); }
}

/** The knoll, the slope with its boards, and the outrun. */
function slope(m: Landmark): void {
  const c = PLAIN, s = [107.5]; for (let q = 112; q < 374; q += 4) s.push(q); s.push(374);
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1], b = s[i], y = (q: number, d = 0): number => LAND(q) + 0.28 + d, h = HALF, k = 0.985 + 0.03 * (i % 2), css = b <= 160 ? KNOLL : b <= 236 ? SLOPE : '#a5a49c';
    m.quad('top', [a, y(a), -h(a)], [b, y(b), -h(b)], [b, y(b), h(b)], [a, y(a), h(a)], css, c, k);
    for (const t of [-1, 1]) {
      const e = t < 0 ? RIGHT : LEFT, wall = (o: number, y0: number, y1: number, paint: string): void => m.pair(-t, 'stone', [a, y(a, y0), t * (h(a) + o)], [b, y(b, y0), t * (h(b) + o)], [b, y(b, y1), t * (h(b) + o)], [a, y(a, y1), t * (h(a) + o)], paint, c, k);
      wall(0, 0, 0.95, BOARD); wall(0.5, -0.6, 0.95, BOARD); m.pair(-t, 'stone', [a, y(a, 0.95), t * h(a)], [b, y(b, 0.95), t * h(b)], [b, y(b, 0.95), t * (h(b) + 0.5)], [a, y(a, 0.95), t * (h(a) + 0.5)], '#dfe3e6', c);
      if (b <= 156) m.pair(-t, 'top', [a, y(a), t * (h(a) + 0.5)], [b, y(b), t * (h(b) + 0.5)], [b, y(b), t * (e(b) - 0.6)], [a, y(a), t * (e(a) - 0.6)], KNOLL, c, k * 0.97);
      if (b <= 160) m.pair(-t, 'stone', [a, y(a, -2.2), t * h(a)], [b, y(b, -2.2), t * h(b)], [b, y(b, -2.2), t * (e(b) - 0.6)], [a, y(a, -2.2), t * (e(a) - 0.6)], '#77746d', c);
    }
  }
}

/** The stands on both sides of the slope, in long steps down the hill, a little higher the further out. */
function stands(m: Landmark): void {
  const c = PLAIN, step = 1.8;
  for (const t of [-1, 1]) for (let q = 161; q < 240; q += step) {
    const inner = HALF(q) + 0.6, out = REACH(q + step / 2), y = (v: number): number => STAND(q, v) + 0.45, next = (v: number): number => STAND(q + step, v) + 0.45;
    if (out < inner + 1) continue;
    m.pair(-t, 'top', [q, y(inner), t * inner], [q + step, y(inner), t * inner], [q + step, y(out), t * out], [q, y(out), t * out], CONCRETE, c);
    m.pair(-t, 'stone', [q + step, next(inner) - 0.05, t * inner], [q + step, next(out) - 0.05, t * out], [q + step, y(out), t * out], [q + step, y(inner), t * inner], RISER, c);
    m.pair(-t, 'stone', [q, y(out) - 3.5, t * out], [q + step, y(out) - 3.5, t * out], [q + step, y(out), t * out], [q, y(out), t * out], CONCRETE, c, 0.8);
    const on = Math.max(inner, REACH(q + step * 1.5)); // where the next row is shorter, the end of this one goes down to the ground
    if (on < out) m.pair(-t, 'stone', [q + step, y(on) - 3.5, t * on], [q + step, y(out) - 3.5, t * out], [q + step, y(out), t * out], [q + step, y(on), t * on], CONCRETE, c, 0.85);
    for (const v of [24, 34]) if (out > v + 1.4) m.pair(-t, 'stone', [q, y(v) + 0.04, t * v], [q + step, y(v) + 0.04, t * v], [q + step, y(v + 1.2) + 0.04, t * (v + 1.2)], [q, y(v + 1.2) + 0.04, t * (v + 1.2)], '#a5a29a', c);
  }
}

/** The bowl round the outrun: rings about a point on the other side of it. On the south side the press has a long bent house below the rows. */
function curved(m: Landmark): void {
  const c = PLAIN, n = 18;
  /** From where the rows begin on the uphill side to where they meet the boards, as angles about the middle. */
  const span = (r: number): [number, number] => {
    let a = Math.PI / 2, b = Math.PI / 2; const ok = (q: number): boolean => inBowl(BOWL.u + Math.cos(q) * r, Math.sin(q) * r - BOWL.off);
    while (b > 0.2 && ok(b - 0.01)) b -= 0.01; while (a < 2.6 && ok(a + 0.01)) a += 0.01; return [a, b];
  };
  const ring = (t: number, r0: number, r1: number, draw: (p: (r: number, y: number) => Point, q: (r: number, y: number) => Point, i: number) => void): void => {
    const [a0, b0] = span(r0), [a1, b1] = span(r1), at = (i: number) => (r: number, y: number): Point => { const f = i / n, a = r <= r0 ? a0 + (b0 - a0) * f : a1 + (b1 - a1) * f; return [BOWL.u + Math.cos(a) * r, y, t * (Math.sin(a) * r - BOWL.off)]; };
    for (let i = 0; i < n; i++) if (t > 0) draw(at(i), at(i + 1), i); else draw(at(i + 1), at(i), i); // the fronts face in on both sides
  };
  const row = 1.6;
  for (const t of [-1, 1]) for (let r: number = t > 0 ? BOWL.from : PRESS.to; r < BOWL.to - 0.5; r += row) ring(t, r, r + row, (p, q, i) => {
    const y = bowlAt(r) + 0.5; m.quad('top', p(r, y), q(r, y), q(r + row, y), p(r + row, y), i % 5 === 2 ? '#aeaba3' : CONCRETE, c);
    m.quad('stone', p(r + row, y), q(r + row, y), q(r + row, y + row * 0.49), p(r + row, y + row * 0.49), RISER, c);
  });
  ring(-1, PRESS.from, PRESS.to, (p, q, i) => {
    if (i < 2) return; const y = PRESS.roof, g = PRESS.floor - 2;
    m.quad('stone', p(73, g), q(73, g), q(73, y - 3.1), p(73, y - 3.1), '#d8d5cc', c); m.quad('glass', p(73, y - 3.1), q(73, y - 3.1), q(73, y - 0.7), p(73, y - 0.7), '#ffffff', PANE, 0.9);
    m.quad('stone', p(72.6, y - 0.7), q(72.6, y - 0.7), q(72.6, y + 0.9), p(72.6, y + 0.9), '#e4e1d8', c); m.quad('top', p(72.6, y), q(72.6, y), q(80, y), p(80, y), '#d3d0c6', c);
  });
}

/** Six tall masts with floodlights. */
function masts(m: Landmark): void {
  for (const [u, v, foot, top] of [[150, 50.5, 340, 387], [150, -50.5, 340, 387], [216, 60, 316, 361], [216, -60, 316, 361], [328, 68, 318, 364], [328, -68, 318, 364]]) {
    m.tube([{ p: [u, foot, v], r: 0.62 }, { p: [u, top, v], r: 0.26 }], MAST, 9);
    const turn = Math.sign(v); // they look in over the slope
    for (let j = 0; j < 3; j++) { const y = top - 0.6 - j * 1.15; m.box('stone', [u - 2.4, v - 0.12, u + 2.4, v + 0.12], y - 0.1, y + 0.1, '#7d868c'); for (let i = 0; i < 5; i++) m.box('brick', [u - 2.2 + i * 0.95, v - turn * 0.5 - 0.22, u - 1.6 + i * 0.95, v - turn * 0.5 + 0.22], y - 0.35, y + 0.35, '#eceee6'); }
  }
}

/** The café at the foot of the tower, round, under a pointed roof. */
function cafe(m: Landmark): void {
  m.lathe('stone', [101, 18.5], [[5.4, 354], [5.4, 359.6]], '#6a5a48', 16); m.lathe('glass', [101, 18.5], [[5.45, 359.6], [5.45, 361.6]], '#9fb0ba', 16); m.lathe('top', [101, 18.5], [[7.6, 361.4], [7.6, 361.7], [0.2, 365]], '#454c51', 16);
  m.block([97, 14.5, 105, 22.5], 354, 362);
}
