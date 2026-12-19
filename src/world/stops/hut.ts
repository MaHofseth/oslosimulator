/** The wooden houses of the Ekeberg line, board by board. What stands where is in ekeberg.ts. */
import * as A from './atlas';
import { bench, Finish, type Site } from './build';
import { EAVES } from './ekeberg';

type V = [number, number, number];
const OCHRE = '#cf9338', FRAME = '#d6a850', TILE = '#3c4456', BLACK = '#1c1e20', STONE = '#9d9a93', DARK = '#8a5546', INSIDE = '#96443a';
/** Height of the walls at the eaves and of the lintel over the opening; rise of the roof per metre; thickness of the walls. */
const HIGH = 2.5, LINTEL = 2.02, RISE = 0.73, THICK = 0.12;
/** Distance between the boards that cover the joints, how broad they are and how far they stand out. */
const PITCH = 0.265, COVER = 0.15, OUT = 0.024, LYING = 0.155;

/** Glazed, but not in rows. */
const SMOOTH: [number, number][] = [[-99, 0], [-99, 1], [-99, 1], [-99, 0]];

interface Hole { x: number; u: number; w: number; h: number }
/** A wall seen from outside: where it starts, which way it runs and which way it faces, each as [outward, along]. */
interface Side { o: [number, number]; d: [number, number]; n: [number, number]; len: number }
type Quad = (x0: number, x1: number, u0: number, u1: number, e: number, color: string, uv?: [number, number][], kind?: Finish) => void;
const on = ({ s, i }: Site, w: Side) => {
  const at = (x: number, u: number, e: number): V => [w.o[0] + w.d[0] * x + w.n[0] * e, u, w.o[1] + w.d[1] * x + w.n[1] * e], n: V = [w.n[0], 0, w.n[1]];
  const quad: Quad = (x0, x1, u0, u1, e, color, uv = [[x0, u0], [x1, u0], [x1, u1], [x0, u1]], kind = Finish.timber) => s.flat(i, at(x0, u0, e), at(x1, u0, e), at(x1, u1, e), at(x0, u1, e), n, color, { kind }, uv);
  /** A strip on the wall with its edges; the lower and upper ones only if it lies. */
  const strip = (x0: number, x1: number, u0: number, u1: number, e: number, color: string, e0 = 0, lies = x1 - x0 > u1 - u0): void => {
    quad(x0, x1, u0, u1, e, color, lies ? [[u0, x0], [u0, x1], [u1, x1], [u1, x0]] : undefined);
    if (lies) for (const [u, y] of [[u0, -1], [u1, 1]]) s.flat(i, at(x0, u, e0), at(x1, u, e0), at(x1, u, e), at(x0, u, e), [0, y, 0], color, { top: y > 0 ? 0.6 : 0 });
    else for (const [x, t] of [[x0, -1], [x1, 1]]) s.flat(i, at(x, u0, e0), at(x, u0, e), at(x, u1, e), at(x, u1, e0), [w.d[0] * t, 0, w.d[1] * t], color);
  };
  return { at, n, quad, strip };
};

/** Upright boards with others over their joints, around a window if there is one. */
function upright(at: Site, w: Side, u0: number, u1: number, red: string, hole?: Hole): void {
  const { quad, strip } = on(at, w), h = hole && { a: hole.x - hole.w / 2, b: hole.x + hole.w / 2, low: hole.u - hole.h / 2, high: hole.u + hole.h / 2 };
  if (h) { quad(0, h.a, u0, u1, 0, red); quad(h.b, w.len, u0, u1, 0, red); for (const [a, b] of [[u0, h.low], [h.high, u1]]) quad(h.a - 0.01, h.b + 0.01, a, b, 0, red); /* overlapping, or light gets through the cracks */ } else quad(0, w.len, u0, u1, 0, red);
  const n = Math.max(1, Math.round(w.len / PITCH)), step = w.len / n;
  for (let k = 0; k < n; k++) {
    const a = (k + 0.5) * step - COVER / 2, b = a + COVER;
    if (h && b > h.a - 0.04 && a < h.b + 0.04) { strip(a, b, u0, h.low - 0.05, OUT, red); strip(a, b, h.high + 0.05, u1, OUT, red); } else strip(a, b, u0, u1, OUT, red);
  }
}
/** The gable above the eaves: lying boards, each over the edge of the one below. */
function lying(at: Site, w: Side, u0: number, half: number, red: string, rise: number): void {
  const { at: p, n } = on(at, w), { s, i } = at, mid = w.len / 2, top = u0 + half * rise;
  for (let u = u0; u < top - 0.02; u += LYING) {
    const v = Math.min(top, u + LYING), a = (top - u) / rise, b = (top - v) / rise;
    s.flat(i, p(mid - a, u, OUT), p(mid + a, u, OUT), p(mid + b, v, 0.004), p(mid - b, v, 0.004), n, red, { kind: Finish.timber }, [[u, mid - a], [u, mid + a], [v - 0.02, mid + b], [v - 0.02, mid - b]]);
    s.flat(i, p(mid - a, u, 0), p(mid + a, u, 0), p(mid + a, u, OUT), p(mid - a, u, OUT), [0, -1, 0], red);
  }
}
/** Ochre frame around a hole, with a post in the middle and small panes to see through. */
function window({ s, g, i }: Site, w: Side, h: Hole, cols: number, rows: number, red: string, glass = true): void {
  const { at, quad, strip } = on({ s, g, i } as Site, w), a = h.x - h.w / 2, b = h.x + h.w / 2, low = h.u - h.h / 2, high = h.u + h.h / 2;
  for (const side of [1, -1]) { // from outside and from inside
    const f = side > 0 ? { at, quad } : on({ s, g, i } as Site, { ...w, n: [-w.n[0], -w.n[1]], o: [w.o[0] - w.n[0] * THICK, w.o[1] - w.n[1] * THICK] }), e = side > 0 ? 0.012 : -0.03;
    for (const [x0, x1, u0, u1] of [[a - 0.03, b + 0.03, low - 0.03, low + 0.05], [a - 0.03, b + 0.03, high - 0.05, high + 0.03], [a - 0.03, a + 0.05, low, high], [b - 0.05, b + 0.03, low, high], [h.x - 0.045, h.x + 0.045, low, high]]) f.quad(x0, x1, u0, u1, e, FRAME);
    for (let c = 1; c < cols; c++) if (c * 2 !== cols) { const x = a + (h.w * c) / cols; f.quad(x - 0.014, x + 0.014, low, high, e - 0.006, FRAME); }
    for (let r = 1; r < rows; r++) { const u = low + (h.h * r) / rows; f.quad(a, b, u - 0.014, u + 0.014, e - 0.006, FRAME); }
  }
  const p = (x: number, u: number) => at(x, u, -0.02), n: V = [w.n[0], 0, w.n[1]];
  if (glass) g.flat(i, p(a, low), p(b, low), p(b, high), p(a, high), n, '#9fb4b8'); else s.flat(i, p(a, low), p(b, low), p(b, high), p(a, high), n, '#39464c', { kind: Finish.glazed }, SMOOTH);
  strip(a - 0.12, b + 0.12, high + 0.03, high + 0.11, 0.05, red); strip(a - 0.12, b + 0.12, low - 0.1, low - 0.03, 0.06, red);
}
function ball({ s, i }: Site, r: number, u: number, f: number, size: number, color: string): void {
  const p = (a: number, b: number): V => { const t = (a / 10) * 6.2832, v = (b / 6 - 0.5) * 3.1416; return [r + Math.cos(t) * Math.cos(v) * size, u + Math.sin(v) * size, f + Math.sin(t) * Math.cos(v) * size]; };
  for (let a = 0; a < 10; a++) for (let b = 0; b < 6; b++) { const t = ((a + 0.5) / 10) * 6.2832, v = ((b + 0.5) / 6 - 0.5) * 3.1416; s.flat(i, p(a, b), p(a + 1, b), p(a + 1, b + 1), p(a, b + 1), [Math.cos(t) * Math.cos(v), Math.sin(v), Math.sin(t) * Math.cos(v)], color); }
}

/** Open towards the track, with a bench along the back, and a closed room at the front end of the long ones. */
export function hut(at: Site): void {
  const { p, i, s, atlas } = at, h = i.house!, { face, wall, half, open: [o0, o1], bench: [b0, b1] } = i.plan!, mid = i.r, red = h.red, deep = wall - face, roof = half + EAVES;
  if (h.crew) return crew(at);
  const top = HIGH + (deep / 2) * RISE, out = deep / 2 + EAVES, eave = HIGH - EAVES * RISE;
  // Concrete under it all, level, so that it shows more where the ground falls.
  s.box(i, mid, -0.45, 0, deep - 0.04, 0.9, 2 * half - 0.04, STONE, 0);
  s.flat(i, [face + 0.02, 0.002, -half], [face + 0.02, 0.002, half], [wall, 0.002, half], [wall, 0.002, -half], [0, 1, 0], '#8b8983', { kind: Finish.asphalt });

  // Walls from outside: front at both ends of the opening, back, and gables.
  const low = 0.04, front = (a: number, b: number): Side => ({ o: [face, a], d: [0, 1], n: [-1, 0], len: b - a }), view = (o0 + o1) / 2;
  const rear: Side = { o: [face, -half], d: [1, 0], n: [0, -1], len: deep }, end: Side = { o: [face, half], d: [1, 0], n: [0, 1], len: deep }, back: Side = { o: [wall, -half], d: [0, 1], n: [1, 0], len: 2 * half };
  const gable: Hole = { x: deep * 0.5, u: 1.48, w: 1.12, h: 0.56 }, small: Hole = { x: view + half, u: 1.56, w: 0.96, h: 0.46 };
  for (const [a, b] of [[-half, o0], [o1, half]]) upright(at, front(a, b), low, HIGH - 0.02, red);
  upright(at, back, low, HIGH - 0.02, red, small); upright(at, rear, low, HIGH, red, gable); upright(at, end, low, HIGH, red);
  for (const w of [rear, end]) { lying(at, w, HIGH, deep / 2, red, RISE); on(at, w).strip(0, deep, HIGH - 0.05, HIGH + 0.02, 0.036, red); }
  window(at, rear, gable, 4, 2, red); window(at, back, small, 4, 2, red);
  for (const [r, f, dr, df] of [[face, -half, 1, 1], [face, half, 1, -1], [wall, -half, -1, 1], [wall, half, -1, -1]]) s.box(i, r + dr * 0.05, (low + HIGH) / 2, f + df * 0.05, 0.17, HIGH - low, 0.17, red);
  // The beam over the opening, with the name between two lamps.
  const beam = front(o0, o1); for (const [a, b] of [[LINTEL, LINTEL + 0.12], [LINTEL + 0.11, LINTEL + 0.24], [LINTEL + 0.23, LINTEL + 0.36], [LINTEL + 0.35, HIGH]]) on(at, beam).strip(0, beam.len, a, b, 0.012 + (Math.round((a - LINTEL) * 8) % 2) * 0.012, red);
  s.flat(i, [face, LINTEL, o0], [face, LINTEL, o1], [face + THICK, LINTEL, o1], [face + THICK, LINTEL, o0], [0, -1, 0], red);
  for (const [f, n] of [[o0, 1], [o1, -1]]) s.flat(i, [face, low, f], [face + THICK, low, f], [face + THICK, LINTEL, f], [face, LINTEL, f], [0, 0, n], red);
  const sign = Math.min(1.16, (o1 - o0) * 0.36), lamps = h.shut ? [o0 + 0.7, o1 + 0.75] : [view - sign / 2 - 0.22, view + sign / 2 + 0.22];
  s.box(i, face - 0.05, LINTEL + 0.08, view, 0.03, sign * 0.157 + 0.03, sign + 0.03, '#1b3f9e'); at.side(face - 0.07, LINTEL + 0.08, view, sign, sign * 0.157, A.plate(atlas, p.site.name), -1);
  for (const f of lamps) { s.box(i, face - 0.04, LINTEL + 0.09, f, 0.08, 0.09, 0.09, '#8d8b84'); ball(at, face - 0.12, LINTEL + 0.08, f, 0.085, '#f2efe6'); }

  // Inside: the same boards without the strips, up under the roof.
  const r0 = face + THICK, r1 = wall - THICK, f0 = -half + THICK, f1 = h.shut ? o1 : half - THICK, timber = { kind: Finish.boards }, bar = (a: number, b: number): [number, number][] => [[a, 0], [b, 0], [b, HIGH], [a, HIGH]];
  const inner: Side = { o: [r1, f1], d: [0, -1], n: [-1, 0], len: f1 - f0 }, wh: Hole = { ...small, x: f1 - view }, q = on(at, inner).quad, [wa, wb, wl, wt] = [wh.x - wh.w / 2, wh.x + wh.w / 2, wh.u - wh.h / 2, wh.u + wh.h / 2];
  for (const [a, b, u, v] of [[0, wa, 0, HIGH], [wb, inner.len, 0, HIGH], [wa, wb, 0, wl], [wa, wb, wt, HIGH]]) q(a, b, u, v, 0, INSIDE, undefined, Finish.boards);
  for (const [a, b] of [[f0, o0], [o1, f1]]) if (b > a) s.flat(i, [r0, 0, a], [r0, 0, b], [r0, HIGH, b], [r0, HIGH, a], [1, 0, 0], INSIDE, timber, bar(a, b));
  s.flat(i, [r0, LINTEL, o0], [r0, LINTEL, o1], [r0, HIGH, o1], [r0, HIGH, o0], [1, 0, 0], INSIDE, timber, [[0, o0], [0, o1], [0.2, o1], [0.2, o0]]);
  for (const [f, n] of [[f0, 1], [f1, -1]]) {
    const ga = f === f0 ? [r0, face + gable.x - gable.w / 2, face + gable.x + gable.w / 2, r1] : [r0, r1], gl = gable.u - gable.h / 2, gt = gable.u + gable.h / 2, put = (a: number, b: number, u: number, v: number) => s.flat(i, [a, u, f], [b, u, f], [b, v, f], [a, v, f], [0, 0, n], INSIDE, timber, [[a, u], [b, u], [b, v], [a, v]]);
    if (ga.length > 2) { put(ga[0], ga[1], 0, HIGH); put(ga[2], ga[3], 0, HIGH); put(ga[1], ga[2], 0, gl); put(ga[1], ga[2], gt, HIGH); } else put(r0, r1, 0, HIGH);
    s.flat(i, [r0, HIGH, f], [mid, top - 0.09, f], [r1, HIGH, f], [mid, HIGH, f], [0, 0, n], INSIDE, timber, [[HIGH, r0], [top, mid], [HIGH, r1], [HIGH, mid]]);
  }
  for (const f of [f0 + (f1 - f0) / 3, f0 + ((f1 - f0) * 2) / 3]) s.box(i, mid, HIGH - 0.05, f, deep - 2 * THICK, 0.13, 0.1, INSIDE);
  // A board to sit on, with another under its front edge.
  const bl = b1 - b0, bm = (b0 + b1) / 2; s.box(i, r1 - 0.22, 0.45, bm, 0.42, 0.05, bl, '#8c3d34'); s.box(i, r1 - 0.4, 0.36, bm, 0.03, 0.13, bl, '#8c3d34');
  for (const f of [b0 + 0.15, bm, b1 - 0.15]) s.box(i, r1 - 0.22, 0.21, f, 0.34, 0.42, 0.06, INSIDE);
  // Map and times in a blue frame, beside the window at the back.
  const room = Math.max(view + small.w / 2 + 0.75, (view + small.w / 2 + o1) / 2 + 0.08); s.box(i, r1 - 0.02, 1.42, room, 0.04, 0.84, 1.22, '#1f5f9c');
  at.side(r1 - 0.05, 1.42, room + 0.28, 0.54, 0.76, A.plan(atlas), -1); at.side(r1 - 0.05, 1.42, room - 0.3, 0.54, 0.72, A.timetable(atlas, p.calls), -1);
  // Bin and an ashtray by the rear corner of the opening.
  s.post(i, face + 0.34, o0 + 0.3, 0.82, 0.2, '#2d3b37', 0.03, 12); s.post(i, face + 0.34, o0 + 0.3, 0.07, 0.215, BLACK, 0.83, 12); s.box(i, face + 0.34, 1.3, f0 + 0.05, 0.12, 0.22, 0.09, '#b9bcbb');

  // The roof: tiles, boards under them, the ends of the rafters, and the ridge.
  for (const way of [-1, 1]) {
    const e = mid + way * out, l = Math.hypot(out, out * RISE), n: V = [way * RISE, 1, 0], under = (r: number) => top - Math.abs(r - mid) * RISE;
    s.flat(i, [mid, top + 0.1, -roof], [mid, top + 0.1, roof], [e, eave + 0.1, roof], [e, eave + 0.1, -roof], n, TILE, { kind: Finish.glazed, top: 1 }, [[0, 0], [2 * roof, 0], [2 * roof, l], [0, l]]);
    s.flat(i, [mid, top + 0.02, -roof], [mid, top + 0.02, roof], [e, eave + 0.02, roof], [e, eave + 0.02, -roof], [-n[0], -1, 0], DARK, { kind: Finish.boards }, [[-roof, 0], [roof, 0], [roof, l], [-roof, l]]);
    s.flat(i, [e, eave + 0.02, -roof], [e, eave + 0.02, roof], [e, eave + 0.1, roof], [e, eave + 0.1, -roof], [way, 0, 0], BLACK);
    const w = mid + way * (deep / 2), rafters = Math.round((2 * roof) / 0.62);
    for (let k = 0; k <= rafters; k++) s.beam(i, [w, under(w) + 0.01], [e - way * 0.05, under(e) + 0.05], -roof + 0.08 + ((2 * roof - 0.16) * k) / rafters, 0.07, [0.12, 0.07], red);
    // Gutter, and a pipe down the corner at the front end.
    s.box(i, e + way * 0.05, eave + 0.02, 0, 0.1, 0.07, 2 * roof - 0.1, BLACK, 0.8);
    const f = half - 0.09, x = w + way * 0.075; s.beam(i, [e + way * 0.04, eave], [x, eave - 0.2], f, 0.06, [0.06, 0.06], BLACK); s.post(i, x, f, eave - 0.2, 0.033, BLACK, 0, 6);
    // Bargeboards, one over the other, over the edge of the tiles.
    for (const z of [-1, 1]) {
      s.beam(i, [mid, top + 0.13], [e + way * 0.04, eave + 0.1], z * (roof + 0.015), 0.035, [0.4, 0.4], OCHRE);
      s.beam(i, [mid, top + 0.16], [e + way * 0.06, eave + 0.115], z * (roof + 0.035), 0.06, [0.2, 0.2], '#da9f43', 1);
    }
  }
  const caps = Math.round((2 * roof) / 0.36), cap = (2 * roof - 0.06) / caps;
  for (let k = 0; k < caps; k++) for (const way of [-1, 1]) {
    const a = -roof + 0.03 + k * cap, b = a + cap, u = top + 0.17;
    s.flat(i, [mid, u, a], [mid, u - 0.015, b], [mid + way * 0.15, u - 0.2, b], [mid + way * 0.15, u - 0.185, a], [way * 0.7, 0.7, 0], '#454d5e', { kind: Finish.glazed, top: 1 }, SMOOTH);
    s.flat(i, [mid, u, a], [mid + way * 0.15, u - 0.185, a], [mid + way * 0.13, u - 0.2, a], [mid, u - 0.14, a], [0, 0, -1], '#343a47', { top: 1 });
  }
}

/** The house for the crews at Ljabru, from the same years: closed, with a hipped roof of red tiles and ochre trimmings. */
function crew(at: Site): void {
  const { i, s } = at, { face, wall, half } = i.plan!, { red } = i.house!, mid = i.r, deep = wall - face, high = 2.85, over = EAVES + 0.06, top = high + (deep / 2 + over) * 0.62;
  s.box(i, mid, -0.3, 0, deep + 0.06, 0.9, 2 * half + 0.06, STONE);
  const sides: Side[] = [{ o: [face, -half], d: [0, 1], n: [-1, 0], len: 2 * half }, { o: [wall, -half], d: [0, 1], n: [1, 0], len: 2 * half }, { o: [face, -half], d: [1, 0], n: [0, -1], len: deep }, { o: [face, half], d: [1, 0], n: [0, 1], len: deep }];
  sides.forEach((w, k) => {
    const tall: Hole = { x: k < 2 ? w.len * 0.5 : w.len * 0.74, u: 1.55, w: k < 2 ? 1.1 : 0.62, h: 1.5 }, { strip, quad } = on(at, w);
    upright(at, w, 0.15, high - 0.3, red, tall); window(at, w, tall, 4, 3, red, false);
    strip(0, w.len, high - 0.32, high, 0.04, red);
    if (k === 0) for (const x of [w.len * 0.2, w.len * 0.8]) { strip(x - 0.35, x + 0.35, 0.8, 2.3, 0.04, FRAME, 0, false); quad(x - 0.28, x + 0.28, 0.87, 2.23, 0.045, '#39464c'); for (const u of [1.3, 1.78]) quad(x - 0.28, x + 0.28, u - 0.015, u + 0.015, 0.05, FRAME); quad(x - 0.02, x + 0.02, 0.87, 2.23, 0.05, FRAME); }
    if (k > 1) { strip(w.len * 0.32 - 0.48, w.len * 0.32 + 0.48, 0.15, 2.3, 0.035, red, 0, false); quad(w.len * 0.32 - 0.4, w.len * 0.32 + 0.4, 0.2, 2.22, 0.04, '#e3e0d6'); }
    for (const x of [0.13, w.len - 0.13]) {
      strip(x - 0.13, x + 0.13, 0.15, high - 0.3, 0.05, red); strip(x - 0.17, x + 0.17, 1.96, 2.1, 0.075, FRAME, 0.05, true);
      const { at: a, n } = on(at, w); s.flat(i, a(x, 2.2, 0.058), a(x + 0.13, 2.38, 0.058), a(x, 2.56, 0.058), a(x - 0.13, 2.38, 0.058), n, FRAME);
    }
  });
  const R = deep / 2 + over, F = half + over, ridge = F - R, l = Math.hypot(R, top - high), tiles = { kind: Finish.tiles, top: 1 };
  for (const way of [-1, 1]) {
    s.flat(i, [mid, top, -ridge], [mid, top, ridge], [mid + way * R, high, F], [mid + way * R, high, -F], [way * (top - high), R, 0], '#83402f', tiles, [[-ridge, 0], [ridge, 0], [F, l], [-F, l]]);
    s.flat(i, [mid, top, way * ridge], [mid, top, way * ridge], [mid + R, high, way * F], [mid - R, high, way * F], [0, R, way * (top - high)], '#83402f', tiles, [[0, 0], [0, 0], [R, l], [-R, l]]);
    s.box(i, mid + way * R, high - 0.06, 0, 0.05, 0.2, 2 * F, red, 1); s.box(i, mid, high - 0.06, way * F, 2 * R, 0.2, 0.05, red, 1); s.box(i, mid + way * (R + 0.05), high + 0.02, 0, 0.1, 0.08, 2 * F + 0.1, BLACK, 0.8);
  }
  s.flat(i, [mid - R, high - 0.15, -F], [mid + R, high - 0.15, -F], [mid + R, high - 0.15, F], [mid - R, high - 0.15, F], [0, -1, 0], red); s.box(i, mid, top, 0, 0.2, 0.12, 2 * ridge + 0.2, '#74392b', 1);
}

const BRICK = '#8f3a2c';
/** Ekebergparken: rough masonry painted red against the rock, a closed room with a blue door, and a roof of earth and grass on square posts. */
export function shed(at: Site): void {
  const { p, i, s, atlas } = at, half = i.along / 2 - 0.2, wall = i.wall!, post = wall - i.ends!, room = half - 1.25, out = i.r + i.across / 2, inn = i.r - i.across / 2, line = (r: number): number => 2.3 + (0.46 * (r - inn)) / i.across, rough = { kind: Finish.rough };
  s.box(i, (wall + post) / 2, -0.3, 0, i.ends! + 0.2, 0.62, 2 * half + 0.1, STONE, 0.4);
  const slab = (r0: number, r1: number, f: number, n: number) => s.flat(i, [r0, 0, f], [r1, 0, f], [r1, line(r1), f], [r0, line(r0), f], [0, 0, n], BRICK, rough, [[r0, 0], [r1, 0], [r1, line(r1)], [r0, line(r0)]]);
  const along = (r: number, a: number, b: number, n: number, color = BRICK) => s.flat(i, [r, 0, a], [r, 0, b], [r, line(r), b], [r, line(r), a], [n, 0, 0], color, rough, [[a, 0], [b, 0], [b, line(r)], [a, line(r)]]);
  const front = post + 0.45;
  slab(front, wall, half, 1); slab(front, wall, room, -1); along(front, room, half, -1); along(wall - 0.02, -half, room, -1, '#5d2a20'); along(wall, -half, half, 1);
  for (const f of [-half + 0.15, -0.35, half - 0.15]) { const h = line(post); for (const n of [-1, 1]) { s.flat(i, [post + n * 0.14, 0, f - 0.14], [post + n * 0.14, 0, f + 0.14], [post + n * 0.14, h, f + 0.14], [post + n * 0.14, h, f - 0.14], [n, 0, 0], BRICK, rough, [[f, 0], [f + 0.28, 0], [f + 0.28, h], [f, h]]); s.flat(i, [post - 0.14, 0, f + n * 0.14], [post + 0.14, 0, f + n * 0.14], [post + 0.14, h, f + n * 0.14], [post - 0.14, h, f + n * 0.14], [0, 0, n], BRICK, rough, [[0, 0], [0.28, 0], [0.28, h], [0, h]]); } }
  s.box(i, front - 0.02, 1.02, room + 0.66, 0.06, 2.0, 0.82, '#24488f'); s.box(i, front - 0.07, 1.0, room + 0.95, 0.04, 0.03, 0.12, '#c7c9c8');
  // An iron lozenge in the end wall, open behind.
  const c: V = [(front + wall) / 2, 1.55, half + 0.012]; for (const [k, color] of [[0.17, BRICK], [0.1, '#1a1312']] as const) s.flat(i, [c[0], c[1] - k * 1.3, c[2] + (k < 0.12 ? 0.01 : 0)], [c[0] + k, c[1], c[2] + (k < 0.12 ? 0.01 : 0)], [c[0], c[1] + k * 1.3, c[2] + (k < 0.12 ? 0.01 : 0)], [c[0] - k, c[1], c[2] + (k < 0.12 ? 0.01 : 0)], [0, 0, 1], color);
  // The roof: a thick slab with grass on it.
  const F = half + 0.2, thick = 0.26;
  s.flat(i, [out, line(out) + thick, -F], [out, line(out) + thick, F], [inn, line(inn) + thick, F], [inn, line(inn) + thick, -F], [0, 1, 0], '#5c6a38', { kind: Finish.asphalt, top: 1 });
  s.flat(i, [out, line(out), -F], [out, line(out), F], [inn, line(inn), F], [inn, line(inn), -F], [0, -1, 0], '#7a3a2d', rough);
  for (const f of [-F, F]) s.beam(i, [out, line(out) + thick + 0.02], [inn, line(inn) + thick + 0.02], f, 0.06, [thick + 0.02, thick + 0.02], '#9c4232', 0.8);
  for (const r of [out, inn]) s.box(i, r, line(r) + thick / 2 + 0.01, 0, 0.06, thick + 0.02, 2 * F + 0.06, '#9c4232', 0.8);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 260; k++) { const r = inn + 0.15 + rnd() * (i.across - 0.35), f = (rnd() - 0.5) * 2 * (F - 0.15), t = rnd() * 6.28, h = 0.05 + rnd() * rnd() * 0.26, w = 0.025 + rnd() * 0.04, u = line(r) + thick - 0.01, a: V = [r, u, f], d: V = [Math.cos(t) * w, 0, Math.sin(t) * w]; for (const n of [1, -1]) s.flat(i, [a[0] - d[0], a[1], a[2] - d[2]], [a[0] + d[0], a[1], a[2] + d[2]], [a[0] + d[0] * 0.5 + 0.03, u + h, a[2] + d[2] * 0.5], [a[0] + 0.03, u + h * 1.1, a[2]], [Math.sin(t) * n, 0.6, -Math.cos(t) * n], ['#6f7d3f', '#7f8a45', '#8d8a4c'][k % 3], { top: 0.9 }); }
  bench(s, i, wall - 0.5, (-half + room) / 2 + 0.2, room + half - 1, '#a33e30', true);
  s.box(i, inn - 0.045, line(inn) + 0.14, -0.4, 0.03, 0.24, 1.5, '#1b3f9e'); at.side(inn - 0.065, line(inn) + 0.14, -0.4, 1.46, 0.229, A.plate(atlas, p.site.name), -1);
}
