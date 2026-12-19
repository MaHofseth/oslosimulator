import { grow, walls } from '../../jernbanetorget/kit';
import type { Face, Point } from '../../landmarks/builder';
import { PLAIN, type Plan, type Works } from '../karljohan/kit';
import { DECAL, GLASS, SIGN, type Name } from './textures';

type Levels = { base: number; top: number };
const COPPER = '#7fa894', GRANITE = '#e6e3dc', IRON = '#26292c';

/** A wall `len` metres wide with its middle at x, z; tx, tz points along it, left to right for somebody looking at it. */
const facing = (x: number, z: number, tx: number, tz: number, len: number): Face => { const l = Math.hypot(tx, tz), du = tx / l, dv = -tz / l; return { u: x - (du * len) / 2, v: -z - (dv * len) / 2, du, dv, len }; };
/** The four corners of a block standing behind a wall, from `out` metres in front of it to `deep` metres behind. */
const block = (b: Works, f: Face, out: number, deep: number): Plan => ([[0, out], [f.len, out], [f.len, -deep], [0, -deep]] as const).map(([x, o]) => { const q = b.at(f, x, 0, o); return [q[0], q[2]]; });
const middle = (p: Plan): [number, number] => [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2];

function letters(b: Works, f: Face, name: Name, y: number, high: number, css: string, out: number): void {
  const { cell, wide } = SIGN[name], half = (high * wide) / 2;
  b.panel('decal', f, f.len / 2 - half, f.len / 2 + half, y, y + high, out, css, 1, cell);
}

/** What makes single houses known: built on top of the plain ones, by number in OpenStreetMap. */
export const SPECIAL: Record<number, (b: Works, at: Levels) => void> = {
  /** Grand Hotel (Ole Sverre, 1913): the middle of the front stands out, with balconies, and over it a square clock tower under a copper dome. */
  13943073: (b, { base, top }) => {
    const f = facing(639.4, 530.8, 0.877, 0.48, 8.6), body = block(b, f, 0.7, 1);
    for (const [i, w] of walls(body).entries()) if (i !== 2) { b.panel('stone', w, 0, w.len, base - 0.1, top + 2.4, 0, GRANITE); if (!i) for (let k = 0; k < 5; k++) for (const x of [1.6, 4.3, 7]) b.panel('glass', w, x - 0.65, x + 0.65, base + 0.75 + k * 3.7, base + 3.2 + k * 3.7, 0.03, '#ffffff', 1, GLASS.cross); }
    b.belt(body, top + 2.1, top + 2.6, 0.35, GRANITE); b.cap(body, top + 2.5, '#8b8a86');
    for (const k of [0, 1, 2]) { // balconies behind iron railings
      const y = base + 0.2 + k * 3.7, o = k ? 1.7 : 2.1; b.bar(f, 0.5, 8.1, y - 0.25, y, 0.7, o, GRANITE);
      b.strip(f, 0.5, 8.1, y, y + 0.95, o, DECAL.rail, 3.8); for (const x of [0.5, 8.1]) { const a = b.at(f, x, y, 0.7), c = b.at(f, x, y, o); b.quad('decal', a, c, [c[0], y + 0.95, c[2]], [a[0], y + 0.95, a[2]], '#ffffff', DECAL.rail); }
    }
    letters(b, f, 'GRAND HOTEL', base - 0.98, 0.72, '#7d5a1e', 0.74);
    const way = facing(639.4, 530.8, 0.877, 0.48, 6), glass = block(b, way, 3.1, -0.7); // the glazed roof over the hotel door
    b.belt(glass, base - 1.5, base - 1.2, 0.05, '#2f3a35'); b.cap(glass, base - 1.2, '#97a6a4');
    b.panel('glass', f, 2.6, 6, base - 4.9, base - 1.6, 0.75, '#ffffff', 1.1, GLASS.door);
    const tower = grow(block(b, f, -0.6, 7.6), -0.8), [u, v] = middle(tower), y = top + 2, t = y + 8.6;
    for (const w of walls(tower)) {
      b.panel('stone', w, 0, w.len, y - 2, t, 0, GRANITE);
      for (const x of [0.35, w.len - 0.35]) b.bar(w, x - 0.35, x + 0.35, y, t - 0.2, 0, 0.16, GRANITE);
      const c = w.len / 2; for (const x of [c - 1.3, c, c + 1.3]) b.panel('glass', w, x - 0.42, x + 0.42, y + 1.2, y + 3.6, 0.03, '#ffffff', 1, GLASS.cross);
      b.panel('decal', w, c - 1.5, c + 1.5, t - 3.9, t - 0.9, 0.08, '#ffffff', 1, DECAL.clock);
    }
    b.cornice(tower, t - 0.2, [[0.3, 0.25], [0.3, 0.6]], GRANITE);
    const r = walls(tower)[0].len * 0.64; b.lathe('top', [u, v], [[r, t + 0.4], [r * 0.97, t + 1.2], [r * 0.82, t + 2.3], [r * 0.5, t + 3.2], [r * 0.24, t + 3.6]], COPPER, 16, -Math.PI, Math.PI, true);
    b.lathe('stone', [u, v], [[r * 0.22, t + 3.5], [r * 0.2, t + 5]], GRANITE, 8); b.lathe('top', [u, v], [[r * 0.3, t + 5], [r * 0.2, t + 5.6], [0.02, t + 6.6]], COPPER, 8);
    b.post(u, v, t + 6.4, t + 11, 0.05, '#e9e7e0', 5); b.flag(u, v, t + 9.2, 2.6, 1.8, DECAL.flag);
    for (const [x, z] of [[622.5, 522.3], [630, 526.4], [648.5, 536.5], [655.5, 540.4]]) { const [p, q] = [x + 0.6, -z + 1.2]; b.post(p, q, top + 4, top + 10, 0.06, '#e9e7e0', 5); b.flag(p, q, top + 8, 2.6, 1.8, DECAL.flag); }
  },
  /** Tostrupgården (1898): a gable with a lantern in the middle of the front, and stone points on the corners. */
  9313000: (b, { top }) => {
    const f = facing(727.6, 581, 0.867, 0.5, 5.4), body = block(b, f, 0.3, 4), css = '#e0d6bf', y = top + 0.2, [u, v] = middle(body);
    for (const w of walls(body)) b.panel('stone', w, 0, w.len, y - 1, y + 3.4, 0, css);
    for (const x of [1.5, 3.9]) b.panel('glass', f, x - 0.5, x + 0.5, y + 0.6, y + 2.8, 0.33, '#ffffff', 1, GLASS.tall);
    b.shape('stone', f, [[-0.2, y + 3.4], [5.6, y + 3.4], [4.4, y + 5], [2.7, y + 6.6], [1, y + 5]], 0.32, css);
    b.strip(f, 0.6, 4.8, y + 3.5, y + 4.3, 0.34, DECAL.frieze, 2.1); b.belt(body, y + 3.2, y + 3.5, 0.2, css); b.cap(body, y + 3.4, '#6c7073');
    b.lathe('stone', [u, v], [[1.15, y + 3.4], [1.15, y + 6.6]], css, 8); b.lathe('top', [u, v], [[1.5, y + 6.6], [1.1, y + 7.4], [0.35, y + 8.6], [0.1, y + 11], [0.01, y + 12.6]], '#5f6669', 8);
    for (const [x, z] of [[723.6, 578.9], [732.4, 583.6]]) { b.box('stone', [x - 0.45, -z - 0.1, x + 0.45, -z + 0.8], y - 0.2, y + 2, css); b.lathe('stone', [x, -z + 0.35], [[0.55, y + 2], [0.3, y + 2.8], [0.02, y + 4.4]], css, 6); }
  },
  /** The house on the corner of Egertorget that carries the Freia clock (the sign is from 1909 and lit at night). */
  7008092: (b, { top }) => {
    // It stands on the roof with its face towards Karl Johans gate as it comes up from the west.
    const f = facing(799.2, 643.2, -0.5, 0.866, 11), w: Face = { u: f.u, v: f.v, du: f.du, dv: f.dv, len: 11 }, y = top + 4, o = 0.02;
    const at = (x: number, h: number, out = o): Point => b.at(w, x, h, out);
    for (const x of [1, 3.6, 7.4, 10]) { b.rod(at(x, y - 3, -0.4), at(x, y + 4, -0.2), 0.07, IRON); b.rod(at(x, y + 4, -0.2), at(x, y - 1, -2.6), 0.05, IRON); }
    b.bar(w, 0, 11, y - 0.2, y, -0.4, 0.1, IRON);
    for (let i = 0; i < 17; i++) { // a fan of white slats over the clock
      const a = Math.PI * (0.06 + (0.88 * i) / 16), c = Math.cos(a), s = Math.sin(a), n = 0.16, p = (r: number, e: number): Point => at(5.5 - c * r * 1.05 + s * e, y + 1.1 + s * r * 0.92 + c * e, -0.05);
      b.quad('stone', p(2.1, -n), p(2.1, n), p(5.4, n * 1.9), p(5.4, -n * 1.9), '#f5f3ec', PLAIN); b.quad('stone', p(2.1, n), p(2.1, -n), p(5.4, -n * 1.9), p(5.4, n * 1.9), '#c9c6bd', PLAIN);
    }
    b.panel('decal', w, 3.7, 7.3, y + 0.1, y + 3.7, 0.3, '#ffffff', 1.5, DECAL.dial); b.rod(at(5.5, y + 1.9, 0.34), at(5.5, y + 3.3, 0.34), 0.07, '#f7f5ee'); b.rod(at(5.5, y + 1.9, 0.34), at(6.5, y + 1.5, 0.34), 0.09, '#f7f5ee');
    b.panel('decal', w, 0.4, 10.6, y + 3.4, y + 5.8, 0.34, '#ffffff', 1.5, DECAL.script);
  },
  /** The glazed gable and the white portal of Arkaden. */
  619758008: (b, { base }) => {
    const f = facing(1118.2, 766.5, 0.91, 0.414, 6);
    for (const x of [0.35, 5.65]) b.bar(f, x - 0.35, x + 0.35, base - 5.2, base + 0.7, 0, 0.45, '#f3f1ea');
    b.bar(f, 0, 6, base - 0.1, base + 0.9, 0, 0.5, '#f3f1ea'); letters(b, f, 'ARKADEN SHOPPING', base + 0.15, 0.5, '#22252a', 0.53);
    b.panel('decal', f, 0.7, 5.3, base - 1.5, base - 1.05, 0.15, '#ffffff', 1, DECAL.tile);
  },
  /** Red flags in a row along the front of Paleet. */
  111845772: (b, { base }) => {
    for (let i = 0; i < 9; i++) {
      const x = 504 + i * 3.6, z = 453.2 + i * 2.05, a: Point = [x - 0.2, base + 1.2, -z + 0.3], c: Point = [x - 0.9, base + 3.2, -z - 1.1]; // leaning out over the pavement
      b.rod(a, c, 0.035, '#e9e7e0');
      const t = (k: number): Point => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k], p = t(0.35), q = t(0.98);
      for (const k of [0, 1]) { const A = [p, [p[0], p[1] - 1, p[2]], [q[0], q[1] - 1.1, q[2]], q] as Point[]; if (k) A.reverse(); b.quad('stone', A[0], A[1], A[2], A[3], '#b3202b', PLAIN); }
    }
  },
  /** The neon name on the corner of David-Andersen's house. */
  9312397: (b, { base }) => { const f = facing(747, 617.7, 0.95, 0.2, 3); b.bar(f, 0.6, 1.5, base + 1, base + 6.4, 0.3, 0.55, '#b3202b'); },
};
