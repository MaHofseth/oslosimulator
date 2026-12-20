import { lamps } from '../../../shade/lamps';
import { Color } from 'three';
import type { NetworkData } from '../../../map';
import type { Bollard } from './boats';
import { BERTHS } from './berths';
import { GLASS, panes, railing, walls, type P3 } from './hull';
import { area, COAST, dry, FINGERS, harbour, inside, PIERS, QUAY, SEA, STRANDEN, stranden, type Spot } from './plan';
import { Shape, type Tint } from './shape';

/*
 * What stands on the quays. The sheds, pavilions and kiosks are where OSM has them (the `ab-` rows of LANDMARKS in tools/build-map.mjs),
 * with fronts after pictures; heights that OSM does not know are guesses. Benches, lamps, tables and ladders are put where there is room.
 */
export interface Block { p: Spot[]; y0: number; y1: number }
/** A line of lettering on a wall: its middle, the direction it reads in, and the height of the letters. */
export interface Sign { text: string; x: number; y: number; z: number; ux: number; uz: number; h: number; css: string }
const WOOD = '#8d6a45', DARK = '#26292b', WHITE = '#e9e7e0', STEEL = '#8e9598', ORANGE = '#e8590c';

/** The smallest box along the longest side of an outline: half length, half width, middle, direction. */
export function box(p: readonly Spot[]): { x: number; z: number; ux: number; uz: number; l: number; w: number } {
  let ux = 1, uz = 0, most = 0;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > most) { most = l; ux = (b[0] - a[0]) / l; uz = (b[1] - a[1]) / l; } });
  const a = p.map(([x, z]) => x * ux + z * uz), b = p.map(([x, z]) => -x * uz + z * ux), [a0, a1, b0, b1] = [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)], m = (a0 + a1) / 2, n = (b0 + b1) / 2;
  return { x: m * ux - n * uz, z: m * uz + n * ux, ux, uz, l: (a1 - a0) / 2, w: (b1 - b0) / 2 };
}

/** Puts things together into a few meshes, and remembers what one can bump into. */
export class Yard {
  /** From west to east, each up to some x, so that only what is near is drawn and shaded. */
  readonly parts = [-120, -20, 100, 245, Infinity].map((to) => ({ to, shape: new Shape() }));
  readonly blocks: Block[] = [];
  readonly signs: Sign[] = [];
  s = this.parts[0].shape;
  /** Draws at a place whose x axis runs along (ux, uz); z is then to the right of that. `size` is the half box to bump into. */
  at(x: number, z: number, ux: number, uz: number, draw: (s: Shape) => void, size?: readonly [number, number, number], y = harbour(x, z, QUAY)): void {
    this.s = this.parts.find((p) => x < p.to)!.shape;
    this.s.place(x, y, z, Math.atan2(-uz, ux), () => draw(this.s));
    if (size) { const [a, b, h] = size; this.blocks.push({ p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as const).map(([i, j]): Spot => [x + ux * i - uz * j, z + uz * i + ux * j]), y0: y, y1: y + h }); }
  }
  /** Lettering on the long side to the right (1) or left (−1) of a box, or on its end (2, −2). */
  sign(b: ReturnType<typeof box>, where: 1 | -1 | 2 | -2, text: string, y: number, h: number, css = '#f2f0ea', out = 0.06): void {
    const k = Math.sign(where), end = Math.abs(where) === 2, nx = end ? b.ux * k : -b.uz * k, nz = end ? b.uz * k : b.ux * k, d = (end ? b.l : b.w) + out;
    this.signs.push({ text, x: b.x + nx * d, y, z: b.z + nz * d, ux: nz, uz: -nx, h, css });
  }
}
const four = (l: number, w: number): [number, number][] => [[-l, -w], [l, -w], [l, w], [-l, w]];
/** A low roof with its ridge lengthwise. */
function gabled(s: Shape, l: number, w: number, y: number, up: number, css: Tint, wall: Tint, eaves = 0.35): void {
  const e = up * (eaves / w), a = l + eaves, b = w + eaves;
  s.quad([-a, y - e, b], [a, y - e, b], [a, y + up, 0], [-a, y + up, 0], css).quad([a, y - e, -b], [-a, y - e, -b], [-a, y + up, 0], [a, y + up, 0], css);
  s.quad([a, y - e - 0.02, b], [-a, y - e - 0.02, b], [-a, y + up - 0.12, 0], [a, y + up - 0.12, 0], DARK).quad([-a, y - e - 0.02, -b], [a, y - e - 0.02, -b], [a, y + up - 0.12, 0], [-a, y + up - 0.12, 0], DARK);
  s.tri([l, y, w], [l, y, -w], [l, y + up, 0], wall).tri([-l, y, -w], [-l, y, w], [-l, y + up, 0], wall);
  for (const k of [1, -1]) { const p: P3[] = [[k * a, y - e, b], [k * a, y + up, 0], [k * a, y - e, -b]]; for (let i = 0; i < 2; i++) s.bar(p[i], p[i + 1], 0.09, WHITE, 0.09, 4); }
}

type Draw = (y: Yard, b: ReturnType<typeof box>, h: number, text?: string) => void;
/** The long waiting shelters on Rådhusbryggene: a dark flat roof on white posts, glass rooms and open benches under it. */
const shelter: Draw = (y, b, h, text) => {
  const { l, w } = b;
  y.at(b.x, b.z, b.ux, b.uz, (s) => {
    s.prism(four(l, w), h - 0.42, h, DARK, '#4a4e50'); s.prism(four(l - 0.1, w - 0.1), h - 0.43, h - 0.42, WHITE, null); s.box(-l + 0.15, h - 0.45, -w + 0.15, l - 0.15, h - 0.43, w - 0.15, WHITE);
    const n = Math.max(2, Math.round((l * 2) / 5.2));
    for (let i = 0; i <= n; i++) for (const k of [-1, 1]) { const x = -l + 0.5 + (i * (2 * l - 1)) / n; s.bar([x, 0, k * (w - 0.45)], [x, h - 0.4, k * (w - 0.45)], 0.1, WHITE, 0.1, 8); }
    for (let i = 0; i < n; i++) {
      const x0 = -l + 0.5 + (i * (2 * l - 1)) / n + 0.4, x1 = -l + 0.5 + ((i + 1) * (2 * l - 1)) / n - 0.4, c = (x0 + x1) / 2;
      if (i % 3 === 1) { s.box(x0, 0, -0.35, x1, 0.45, 0.35, WOOD, '#a98355'); s.box(x0, 0.45, -0.04, x1, 0.95, 0.04, WOOD); }
      else { const p = four((x1 - x0) / 2 + 0.35, w - 0.95).map(([x, z]): [number, number] => [x + c, z]); s.prism(p, 0, 0.35, '#3a3f42', null); s.prism(p, 0.35, h - 0.42, GLASS, null); for (const q of walls(p)) for (let t = 0; t < q.l + 0.1; t += q.l / Math.round(q.l / 1.3)) s.bar([q.x + q.ux * t, 0, q.z + q.uz * t], [q.x + q.ux * t, h - 0.42, q.z + q.uz * t], 0.045, WHITE, 0.045, 4); }
    }
  }, [l - 0.4, w - 0.5, h]);
  if (text) { y.sign(b, 2, text, harbour(b.x, b.z, QUAY) + h - 0.21, 0.26); y.sign(b, -2, text, harbour(b.x, b.z, QUAY) + h - 0.21, 0.26); }
};
/** The sheds below the fortress: long low warehouses with a row of big doors. */
const shed = (css: Tint, trim: Tint, roof: Tint, door: Tint): Draw => (y, b, h, text) => {
  const { l, w } = b, up = Math.min(1.5, w * 0.22), e = h - up;
  y.at(b.x, b.z, b.ux, b.uz, (s) => {
    const p = four(l, w); s.prism(p, -0.6, 0.45, '#77736b', null); s.prism(p, 0.45, e, css, null); gabled(s, l, w, e, up, roof, css);
    for (const q of walls(p)) {
      const long = q.l > w * 2 + 0.5 || l < w * 1.2, n = Math.max(1, Math.floor(q.l / (long ? 5.4 : 4))), step = q.l / n, at = (t: number, v: number, o: number): P3 => [q.x + q.ux * t - q.uz * o, v, q.z + q.uz * t + q.ux * o];
      for (let i = 0; i < n; i++) {
        const c = (i + 0.5) * step, wide = Math.min(1.5, step * 0.34), top = Math.min(3.1, e - 0.7), big = long ? i % 3 !== 1 : i === Math.floor(n / 2);
        if (big) { s.quad(at(c - wide - 0.12, 0.02, 0.03), at(c + wide + 0.12, 0.02, 0.03), at(c + wide + 0.12, top + 0.12, 0.03), at(c - wide - 0.12, top + 0.12, 0.03), trim); for (const k of [-1, 1]) s.quad(at(k < 0 ? c - wide : c + 0.03, 0.04, 0.06), at(k < 0 ? c - 0.03 : c + wide, 0.04, 0.06), at(k < 0 ? c - 0.03 : c + wide, top, 0.06), at(k < 0 ? c - wide : c + 0.03, top, 0.06), door); s.quad(at(c - wide + 0.15, top - 0.75, 0.08), at(c + wide - 0.15, top - 0.75, 0.08), at(c + wide - 0.15, top - 0.15, 0.08), at(c - wide + 0.15, top - 0.15, 0.08), GLASS); }
        else panes(s, q, { y0: 1.25, y1: Math.min(2.65, e - 0.5), w: 1.15, gap: 0.3, frame: trim, from: c - 1.4, to: c + 1.4 });
      }
      for (const t of [0.06, q.l - 0.06]) s.quad(at(t - 0.1, 0, 0.025), at(t + 0.1, 0, 0.025), at(t + 0.1, e, 0.025), at(t - 0.1, e, 0.025), trim);
    }
  }, [l, w, h]);
  if (text) { const g = harbour(b.x, b.z, QUAY); y.sign(b, 2, text, g + e + up * 0.25, 0.5, '#2a2d2f'); y.sign(b, -2, text, g + e + up * 0.25, 0.5, '#2a2d2f'); }
};
/** Glass fronts between timber posts under a thick flat roof that sticks far out: the fish market and the Nesodden terminal. */
const hall = (post: Tint, fascia: Tint, eaves: number, sign?: string): Draw => (y, b, h) => {
  const { l, w } = b;
  y.at(b.x, b.z, b.ux, b.uz, (s) => {
    const p = four(l, w); s.prism(p, 0, 0.3, '#4d5052', null); s.prism(p, 0.3, h - 0.5, GLASS, null); s.prism(four(l + eaves, w + eaves), h - 0.5, h, fascia, '#70757a'); s.box(-l - eaves + 0.03, h - 0.53, -w - eaves + 0.03, l + eaves - 0.03, h - 0.5, w + eaves - 0.03, '#b98d58');
    for (const q of walls(p)) { const n = Math.round(q.l / 1.5); for (let i = 0; i <= n; i++) { const t = (i / n) * q.l, o = 0.06, x = q.x + q.ux * t - q.uz * o, z = q.z + q.uz * t + q.ux * o; s.bar([x, 0, z], [x, h - 0.5, z], i % 2 ? 0.06 : 0.1, post, i % 2 ? 0.06 : 0.1, 4); } for (let i = 1; i < n - 1; i += 4) { const c = [0, 1].map((k) => ((i + k) / n) * q.l), at = (t: number, v: number): P3 => [q.x + q.ux * t - q.uz * 0.05, v, q.z + q.uz * t + q.ux * 0.05]; s.quad(at(c[0], 0.3), at(c[1], 0.3), at(c[1], h - 0.5), at(c[0], h - 0.5), post); } }
    s.box(-l * 0.6, h, -w * 0.3, -l * 0.35, h + 0.9, w * 0.3, '#8f9496'); s.box(l * 0.2, h, -w * 0.25, l * 0.5, h + 0.7, w * 0.25, '#8f9496');
  }, [l, w, h]);
  if (sign) for (const k of [1, -1, 2, -2] as const) y.sign(b, k, sign, harbour(b.x, b.z, QUAY) + h - 0.25, 0.34, '#f4f2ec', eaves + 0.03);
};
/** A kiosk with an open hatch under a striped awning, towards those who walk by on land. */
const kiosk = (css: string, stripe: Tint, sign: string): Draw => (y, b, h) => {
  const { l, w } = b, side = -b.uz * STRANDEN.nx + b.ux * STRANDEN.nz > 0 ? -1 : 1, seam = new Color(css).multiplyScalar(0.6);
  y.at(b.x, b.z, b.ux, b.uz, (s) => {
    s.prism(four(l, w), 0, h - 0.3, css, null); s.prism(four(l + 0.2, w + 0.2), h - 0.3, h, DARK, '#5d6264');
    for (const q of walls(four(l, w))) for (let t = 0.3; t < q.l; t += 0.6) { const x = q.x + q.ux * t - q.uz * 0.012, z = q.z + q.uz * t + q.ux * 0.012; s.bar([x, 0.05, z], [x, h - 0.32, z], 0.015, seam, 0.015, 3); }
    const z = side * (w + 0.03), a = Math.min(l - 0.35, 1.7), pane = (x0: number, x1: number, y0: number, y1: number, o: number, c: Tint): void => { if (side > 0) s.quad([x0, y0, z + o], [x1, y0, z + o], [x1, y1, z + o], [x0, y1, z + o], c); else s.quad([x1, y0, z - o], [x0, y0, z - o], [x0, y1, z - o], [x1, y1, z - o], c); };
    pane(-a - 0.08, a + 0.08, 0.92, 2.2, 0.01, WHITE); pane(-a, a, 1, 2.12, 0.02, GLASS); s.box(-a - 0.1, 0.92, Math.min(z, z + side * 0.35), a + 0.1, 0.98, Math.max(z, z + side * 0.35), '#b9bcbd');
    for (let i = 0; i < 8; i++) { const x0 = -a - 0.2 + (i * (2 * a + 0.4)) / 8, x1 = x0 + (2 * a + 0.4) / 8, c = i % 2 ? WHITE : stripe; s.sheet([x0, 2.18, z + side * 1], [x1, 2.18, z + side * 1], [x1, 2.45, z], [x0, 2.45, z], c); }
  }, [l, w, h]);
  y.sign(b, side, sign, harbour(b.x, b.z, QUAY) + h - 0.15, 0.2, '#f4f2ec', 0.22);
};
/** A small pavilion with a roof like a tent, by Rådhusbrygge 1. */
const pyramid = (css: Tint, roof: Tint): Draw => (y, b, h) => {
  const { l, w } = b, e = h * 0.7;
  y.at(b.x, b.z, b.ux, b.uz, (s) => { const p = four(l, w); s.prism(p, 0, 0.5, '#6a6f70', null); s.prism(p, 0.5, e, css, null); for (const q of walls(p)) if (q.l > 1.6) panes(s, q, { y0: 0.75, y1: e - 0.35, w: 0.95, gap: 0.2, frame: WHITE }); const r = four(l + 0.3, w + 0.3); r.forEach(([x, z], i) => { const [u, v] = r[(i + 1) % 4]; s.tri([u, e, v], [x, e, z], [0, h, 0], roof); s.tri([x, e - 0.02, z], [u, e - 0.02, v], [0, e, 0], WHITE); }); s.bar([0, h - 0.05, 0], [0, h + 0.5, 0], 0.05, WHITE, 0.02, 5); }, [l, w, h]);
};
const hut: Draw = (y, b, h) => y.at(b.x, b.z, b.ux, b.uz, (s) => { s.prism(four(b.l, b.w), 0, h - 0.25, '#9aa0a1', null); s.prism(four(b.l + 0.15, b.w + 0.15), h - 0.25, h, DARK, '#5d6264'); s.box(-0.45, 0.05, b.w, 0.45, 2.1, b.w + 0.04, '#3d4446'); }, [b.l, b.w, h]);
/** One of the orange frames along the harbour promenade that tell about the place. */
const info: Draw = (y, b, h) => y.at(b.x, b.z, b.ux, b.uz, (s) => { const { l, w } = b; s.box(-l, 0, -w, l, 0.16, w, ORANGE); s.box(-l, h - 0.16, -w, l, h, w, ORANGE); s.box(-l, 0.16, -w, -l + 0.14, h - 0.16, w, ORANGE); s.box(l - 0.14, 0.16, -w, l, h - 0.16, w, ORANGE); s.box(-l + 0.14, 0.16, -0.06, l - 0.14, h - 0.16, 0.06, '#c94a08'); for (const k of [1, -1]) s.box(-l * 0.7, 0.7, k > 0 ? 0.06 : -0.09, l * 0.7, 2, k > 0 ? 0.09 : -0.06, '#efece4'); }, [b.l, b.w, h]);
/** The charging tower of the Nesodden ferries: a tall plain casing, with the arm that reaches out to the boat. */
const charger: Draw = (y, b, h) => y.at(b.x, b.z, b.ux, b.uz, (s) => { const { l, w } = b; s.prism(four(l, w), 0, h, '#59605f', '#3c4241'); for (const q of walls(four(l, w))) for (let t = 0.2; t < q.l; t += 0.34) { const x = q.x + q.ux * t - q.uz * 0.02, z = q.z + q.uz * t + q.ux * 0.02; s.bar([x, 0.1, z], [x, h, z], 0.04, '#747c7a', 0.04, 4); } }, [b.l, b.w, h]);
/** The clock on the pier: a dark slender tower with a white face to all sides, a pointed roof and a weather vane. */
const clock: Draw = (y, b, h) => y.at(b.x, b.z, STRANDEN.ux, STRANDEN.uz, (s) => {
  const oct = (r: number): [number, number][] => Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * 0.7854) * r, Math.sin((i + 0.5) * 0.7854) * r]), G = '#2c3433', t = h * 0.66;
  s.prism(oct(1.9), 0, 0.35, '#8f8d88'); s.prism(oct(1.35), 0.35, 2.6, G, G, 0.25); s.prism(four(0.62, 0.62), 2.6, t, G, G, 0.08); for (const a of [4.2, 5.8]) s.prism(four(0.72, 0.72), a, a + 0.12, '#46504e');
  s.prism(four(1.25, 1.25), t, t + 0.2, '#46504e'); s.prism(four(1.1, 1.1), t + 0.2, t + 2.5, G); s.prism(four(1.35, 1.35), t + 2.5, t + 2.72, '#46504e'); s.prism(four(1.3, 1.3), t + 2.72, h - 0.6, '#39534c', '#39534c', 1.6);
  for (const q of walls(four(1.1, 1.1))) {
    const c: [number, number] = [q.x + (q.ux * q.l) / 2, q.z + (q.uz * q.l) / 2], at = (u: number, v: number, o: number): P3 => [c[0] + q.ux * u - q.uz * o, t + 1.35 + v, c[1] + q.uz * u + q.ux * o], N = 16;
    for (let i = 0; i < N; i++) { const a0 = (i / N) * 6.2832, a1 = ((i + 1) / N) * 6.2832; s.tri(at(0, 0, 0.04), at(Math.cos(a0) * 0.95, Math.sin(a0) * 0.95, 0.04), at(Math.cos(a1) * 0.95, Math.sin(a1) * 0.95, 0.04), '#f4f2ea'); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; s.bar(at(Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0.06), at(Math.sin(a) * 0.87, Math.cos(a) * 0.87, 0.06), 0.025, '#111', 0.025, 3); }
    for (const [a, r, k] of [[5.27, 0.5, 0.045], [0.94, 0.74, 0.03]]) s.bar(at(0, 0, 0.07), at(Math.sin(a) * r, Math.cos(a) * r, 0.07), k, '#111', k, 4); // ten past ten, as clocks in pictures
  }
  s.bar([0, h - 0.7, 0], [0, h + 0.9, 0], 0.05, '#caa24a', 0.03, 5); s.sheet([0.1, h + 0.35, 0], [0.9, h + 0.35, 0], [0.75, h + 0.75, 0], [0.1, h + 0.6, 0], '#caa24a'); s.bar([-0.6, h + 0.45, 0], [0.1, h + 0.45, 0], 0.025, '#caa24a', 0.025, 4);
}, [1.5, 1.5, h]);
/** The little lighthouse on the boardwalk, with black and white bands. */
const lighthouse: Draw = (y, b, h) => { const [x, z] = stranden((b.x - STRANDEN.x) * STRANDEN.ux + (b.z - STRANDEN.z) * STRANDEN.uz, 1.75); y.at(x, z, STRANDEN.ux, STRANDEN.uz, (s) => {
  const t = h - 2.2, r = (v: number): number => 1.45 - (v / t) * 0.45, n = 5;
  for (let i = 0; i < n; i++) s.bar([0, (i * t) / n, 0], [0, ((i + 1) * t) / n, 0], r((i * t) / n), i % 2 ? '#1d1f20' : WHITE, r(((i + 1) * t) / n), 14);
  s.bar([0, t, 0], [0, t + 0.16, 0], 1.45, '#1d1f20', 1.45, 14, true); railing(s, Array.from({ length: 9 }, (_, i): P3 => [Math.cos(i * 0.7854) * 1.36, t + 0.16, Math.sin(i * 0.7854) * 1.36]), 0.7, '#1d1f20', 2);
  s.bar([0, t + 0.16, 0], [0, t + 1.35, 0], 0.72, '#f3ecc8', 0.72, 8); for (let i = 0; i < 8; i++) { const a = i * 0.7854; s.bar([Math.cos(a) * 0.74, t + 0.16, Math.sin(a) * 0.74], [Math.cos(a) * 0.74, t + 1.35, Math.sin(a) * 0.74], 0.04, '#1d1f20', 0.04, 4); } s.bar([0, t + 1.35, 0], [0, t + 2.05, 0], 0.95, '#a5281f', 0.08, 10); s.bar([0, t + 2, 0], [0, t + 2.35, 0], 0.09, '#1d1f20', 0.05, 5, true);
  s.box(-0.45, 0, -1.5, 0.45, 2, -1.2, '#7a2a22');
}, [1.3, 1.3, h]); };
/** Lekter'n: a barge with a bar in the middle and tables under big parasols all round. */
const barge: Draw = (y, _b, h) => {
  const deck = PIERS.find((p) => p.p.some(([x]) => x === -33.7))!, d = box(deck.p.slice(0, 4)), g = deck.y; // the rest of its outline is the way aboard
  y.at(d.x, d.z, d.ux, d.uz, (s) => {
    s.prism(four(10, 3.6), 0, h - 0.35, '#c8b491', null); for (const q of walls(four(10, 3.6))) panes(s, q, { y0: 0.95, y1: 2.4, w: 1.9, gap: 0.45, frame: DARK }); s.prism(four(11.2, 4.8), h - 0.35, h, DARK, '#5d6264');
    for (const k of [-1, 1]) for (const x of [-10.6, -5.3, 0, 5.3, 10.6]) s.bar([x, 0, k * 4.4], [x, h - 0.3, k * 4.4], 0.08, WOOD, 0.08, 5);
    const l = d.l - 0.3, w = d.w - 0.3, gate = 4; railing(s, [[-l + gate, 0, -w], [l, 0, -w], [l, 0, w], [-l, 0, w], [-l, 0, -w + gate]], 1.05, '#dfe2e2', 3);
  }, [10, 3.6, h], g);
  for (let i = -3; i <= 3; i++) for (const k of [-1, 1]) if (Math.abs(i * 3.4) < d.l - 2.4) { const a = i * 3.4, o = k * (d.w - 1.75); table(y, d.x + d.ux * a - d.uz * o, d.z + d.uz * a + d.ux * o, d.ux, d.uz, i % 2 ? '#efe9da' : '#b23a2c', g); }
  for (const a of [-1, 1]) for (const k of [-1, 0, 1]) { const u = a * (d.l - 3.6), o = k * 3.2; table(y, d.x + d.ux * u - d.uz * o, d.z + d.uz * u + d.ux * o, d.ux, d.uz, k ? '#efe9da' : '#b23a2c', g); }
  y.sign({ ...d, l: 10, w: 3.6 }, 1, 'LEKTER’N', g + h - 0.17, 0.26, '#f4f2ec', 1.24); y.sign({ ...d, l: 10, w: 3.6 }, -1, 'LEKTER’N', g + h - 0.17, 0.26, '#f4f2ec', 1.24);
};

/** Which is which: the rows `ab-…` of LANDMARKS. A row without a drawing is only taken out of the generated town, as the ship Alta lies there as a ship. */
export const HOUSES: Record<string, { draw?: Draw; text?: string }> = {
  'shelter-4': { draw: shelter, text: 'RÅDHUSBRYGGE 4' }, 'shelter-3': { draw: shelter, text: 'RÅDHUSBRYGGE 3' }, 'shelter-3b': { draw: shelter, text: 'RÅDHUSBRYGGE 3' }, 'shelter-2': { draw: shelter, text: 'RÅDHUSBRYGGE 2' },
  'hut-1': { draw: hut }, 'hut-2': { draw: hut }, terminal: { draw: hall('#8a6238', '#34393b', 1, 'NESODDEN') }, charger: { draw: charger }, fish: { draw: hall('#f0eee8', '#2f4a57', 0.9, 'FISKETORGET') },
  'kiosk-1': { draw: kiosk('#31576b', '#2f6fa8', 'BILLETTER') }, 'kiosk-2': { draw: kiosk('#b5382c', '#b5382c', 'PØLSER') }, 'kiosk-3': { draw: kiosk('#e3c25c', '#d98a2b', 'IS') }, 'kiosk-4': { draw: kiosk('#3f6b57', '#3f6b57', 'KAFFE') }, 'kiosk-5': { draw: kiosk('#eae5d8', '#c8472f', 'IS') }, 'kiosk-6': { draw: kiosk('#a9c3c9', '#2f6fa8', 'REKER') }, 'kiosk-7': { draw: kiosk('#eae5d8', '#3f6b57', 'VAFLER') }, 'kiosk-8': { draw: kiosk('#31576b', '#d98a2b', 'HAVNA') },
  clock: { draw: clock }, lighthouse: { draw: lighthouse }, barge: { draw: barge }, alta: {},
  'shed-28': { draw: shed('#b9462f', WHITE, '#54585a', '#3f5a52'), text: 'SKUR 28' }, 'shed-29': { draw: shed('#d9c08a', WHITE, '#54585a', '#6b4a35'), text: 'SKUR 29' }, 'shed-30': { draw: shed('#c9cdcb', '#5a6468', '#6a6f72', '#2f5d7c'), text: 'SKUR 30' },
  'shed-31': { draw: shed('#8f2f24', WHITE, '#54585a', '#e6e2d6'), text: 'SKUR 31' }, 'shed-32': { draw: shed('#8f2f24', WHITE, '#54585a', '#e6e2d6'), text: 'SKUR 32' }, 'shed-32b': { draw: shed('#8f2f24', WHITE, '#54585a', '#e6e2d6') }, 'shed-31b': { draw: shed('#8f2f24', WHITE, '#54585a', '#e6e2d6') }, 'shed-31c': { draw: hut }, 'shed-34': { draw: shed('#d8d4c8', '#4a5558', '#6a6f72', '#4a5558'), text: 'SKUR 34' }, 'shed-34b': { draw: hut },
  cruise: { draw: shed('#dfe1df', '#2f4a57', '#7a8083', '#2f4a57'), text: 'CRUISETERMINAL' },
  'pub-1': { draw: pyramid('#e8e4d6', '#39534c') }, 'pub-2': { draw: pyramid('#e8e4d6', '#39534c') }, 'pub-3': { draw: pyramid('#e8e4d6', '#39534c') }, 'pub-4': { draw: hut }, 'pub-5': { draw: hut }, 'pub-6': { draw: pyramid('#d9c9a4', '#39534c') },
  'info-1': { draw: info }, 'info-2': { draw: info },
};

/** A round table with four chairs, and a parasol if it has a colour for it. */
function table(y: Yard, x: number, z: number, ux: number, uz: number, css?: string, g = harbour(x, z, QUAY)): void {
  y.at(x, z, ux, uz, (s) => {
    s.bar([0, 0.02, 0], [0, 0.72, 0], 0.04, DARK, 0.04, 4); s.bar([0, 0.7, 0], [0, 0.74, 0], 0.42, '#c9b48a', 0.42, 8, true);
    for (const [a, b] of [[0.78, 0], [-0.78, 0], [0, 0.78], [0, -0.78]]) { const o = a ? 0.2 * Math.sign(a) : 0, q = b ? 0.2 * Math.sign(b) : 0; s.box(a - 0.2, 0.42, b - 0.2, a + 0.2, 0.46, b + 0.2, '#3a3f41'); s.box(a + o - (a ? 0.02 : 0.2), 0.46, b + q - (b ? 0.02 : 0.2), a + o + (a ? 0.02 : 0.2), 0.86, b + q + (b ? 0.02 : 0.2), '#3a3f41'); for (const [i, j] of [[-0.17, -0.17], [0.17, 0.17]]) s.bar([a + i, 0, b + j], [a + i, 0.42, b + j], 0.018, STEEL, 0.018, 3); }
    if (css) { s.bar([0.08, 0, 0.08], [0.08, 2.75, 0.08], 0.035, WOOD, 0.03, 5); const r = 1.65, c: P3 = [0.08, 2.72, 0.08]; for (let i = 0; i < 8; i++) { const p = (k: number, v: number): P3 => [0.08 + Math.cos(k * 0.7854) * r, v, 0.08 + Math.sin(k * 0.7854) * r]; s.tri(p(i + 1, 2.2), p(i, 2.2), c, css); s.tri(p(i, 2.19), p(i + 1, 2.19), [0.08, 2.7, 0.08], css); s.sheet(p(i, 2.2), p(i + 1, 2.2), p(i + 1, 2.02), p(i, 2.02), css); } }
  }, [0.5, 0.5, 0.9], g);
}
const lamp = (y: Yard, x: number, z: number, ux: number, uz: number, h = 4.6): void => y.at(x, z, ux, uz, (s) => { lamps.add(x, harbour(x, z, QUAY) + h - 0.3, z); s.bar([0, 0, 0], [0, 0.5, 0], 0.085, DARK, 0.085, 7); s.bar([0, 0.5, 0], [0, h, 0], 0.055, DARK, 0.04, 6); s.bar([0, h - 0.5, 0], [0, h - 0.12, 0], 0.1, '#fbf4de', 0.13, 8); s.bar([0, h - 0.12, 0], [0, h, 0], 0.3, DARK, 0.22, 10, true); }, [0.1, 0.1, 3]);
/** The long timber benches of Stranden, whose steel sides are the orange of warning signs. */
const bench = (y: Yard, x: number, z: number, ux: number, uz: number, l = 2.6): void => y.at(x, z, ux, uz, (s) => { for (let i = 0; i < 5; i++) s.box(-l / 2, 0.4, -0.3 + i * 0.125, l / 2, 0.46, -0.2 + i * 0.125, i % 2 ? '#a77d4f' : '#9a7147'); for (const k of [-1, 1]) { s.box((k * l) / 2 - 0.03, 0, -0.33, (k * l) / 2 + 0.03, 0.47, 0.33, ORANGE); s.box((k * l) / 2 - 0.03, 0.47, 0.25, (k * l) / 2 + 0.03, 0.86, 0.33, ORANGE); } for (let i = 0; i < 3; i++) s.box(-l / 2, 0.5 + i * 0.125, 0.28, l / 2, 0.6 + i * 0.125, 0.32, '#a77d4f'); }, [l / 2, 0.35, 0.85]);
const bin = (y: Yard, x: number, z: number): void => y.at(x, z, 1, 0, (s) => { s.box(-0.24, 0.05, -0.24, 0.24, 0.95, 0.24, '#2f3437', '#1c1f21'); s.box(-0.27, 0.95, -0.27, 0.27, 1.02, 0.27, DARK); s.box(-0.16, 0.7, -0.26, 0.16, 0.84, 0.26, '#0f1112'); }, [0.24, 0.24, 1]);
const hedge = (y: Yard, x: number, z: number, ux: number, uz: number, l: number): void => y.at(x, z, ux, uz, (s) => { s.box(-l / 2, 0, -0.22, l / 2, 0.45, 0.22, '#3c4144', '#3a2f24'); const n = Math.round(l / 0.4); for (let i = 0; i < n; i++) { const c = -l / 2 + ((i + 0.5) * l) / n, k = ((i * 7.13) % 1) * 0.12; s.prism([[c - 0.25, -0.24], [c + 0.25, -0.24], [c + 0.25, 0.24], [c - 0.25, 0.24]], 0.42, 0.92 + k, i % 2 ? '#4c6b38' : '#587a40', '#648748', 0.07); } }, [l / 2, 0.22, 0.95]);
const post = (y: Yard, x: number, z: number, g: number): void => y.at(x, z, 1, 0, (s) => { s.bar([0, 0, 0], [0, 0.34, 0], 0.14, '#23272a', 0.11, 8); s.bar([0, 0.34, 0], [0, 0.5, 0], 0.19, '#2c3134', 0.17, 8, true); }, [0.16, 0.16, 0.5], g);
/** A lifebuoy on its red and white board, beside a ladder down to the water. */
const rescue = (y: Yard, x: number, z: number, ux: number, uz: number): void => y.at(x, z, ux, uz, (s) => { s.bar([0, 0, 0], [0, 2.1, 0], 0.04, STEEL, 0.04, 5); s.box(-0.36, 1, -0.05, 0.36, 1.85, 0.03, '#c8352b'); s.hoop([0, 1.42, 0.09], 'z', 0.28, 0.065, ORANGE, WHITE, 12); }, [0.12, 0.12, 2]);
const ladder = (y: Yard, x: number, z: number, ux: number, uz: number, top: number): void => y.at(x, z, ux, uz, (s) => { for (const k of [-0.22, 0.22]) { s.bar([k, SEA - 1, 0.2], [k, top + 0.5, 0.2], 0.026, '#d9b23a', 0.026, 4); s.bar([k, top + 0.5, 0.2], [k, top + 0.02, -0.45], 0.026, '#d9b23a', 0.026, 4); } for (let v = SEA - 0.7; v < top; v += 0.3) s.bar([-0.22, v, 0.2], [0.22, v, 0.2], 0.02, STEEL, 0.02, 4); }, undefined, 0);

/** What may not be stood on: distances in metres to rails and platforms, and whether a street or a house is there. */
export interface Room { rail(x: number, z: number): number; street(x: number, z: number): boolean; house(x: number, z: number): boolean }

export function* furnish(y: Yard, net: Pick<NetworkData, 'landmarks'>, room: Room, bollards: readonly Bollard[]): Generator<void> {
  const taken: [number, number, number][] = [], outlines: Spot[][] = [];
  for (const l of net.landmarks ?? []) {
    const row = l.id.startsWith('ab-') ? HOUSES[l.id.slice(3)] : undefined; if (!row) continue;
    const p = Array.from({ length: l.p.length / 2 }, (_, i): Spot => [l.p[i * 2], l.p[i * 2 + 1]]), b = box(p);
    if (row.draw) { row.draw(y, b, l.h, row.text); outlines.push(p); yield; }
  }
  /** Is there room for something so wide here? If so it is taken. */
  const free = (x: number, z: number, r: number, hold = true): boolean => {
    if (room.rail(x, z) < r + 2.6 || !dry(x, z)) return false;
    for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (room.street(x + a, z + b) || room.house(x + a, z + b) || outlines.some((p) => inside(p, x + a, z + b))) return false;
    if (taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r)) return false;
    if (hold) taken.push([x, z, r]);
    return true;
  };
  const { ux, uz } = STRANDEN, on = stranden;
  taken.push([...on(74.5, 1.75), 2.2]);
  // Where gangways leave the quay it stays open.
  for (const d of PIERS) if (d.slope) taken.push([d.slope.a[0], d.slope.a[1], 2.2]);
  for (const b of bollards) { taken.push([b.x, b.z, 0.3]); if (room.rail(b.x, b.z) > 3) post(y, b.x, b.z, b.y); }
  yield;
  // Stranden: benches in pairs along the channel, lamps between them, bins by every other lamp.
  for (let s = 6, i = 0; s < 282; s += 6.4, i++) {
    const [x, z] = on(s, -1.75);
    if (i % 3 === 2) { const [a, b] = on(s, -1.5); if (free(a, b, 0.3)) lamp(y, a, b, ux, uz); if (i % 2) { const [c, d] = on(s + 1.2, -1.5); if (free(c, d, 0.35)) bin(y, c, d); } }
    else if (free(x, z, 1.4)) bench(y, x, z, ux, uz);
  }
  yield;
  // Restaurants along the fronts: an awning at the wall, tables before it, and a hedge in boxes towards those who walk by.
  const colours = ['#2b2f33', '#6f1f22', '#24463b', '#d8cdb4', '#1f3550'];
  for (let s = 8, i = 0; s < 280; s += 5.6, i++) {
    if (i % 4 === 3) yield;
    let front = 0;
    for (let d = -10; d > -34 && !front; d -= 0.25) if (room.house(...on(s, d))) front = d;
    if (!front || front > -13 || !room.house(...on(s - 2.2, front - 0.6)) || !room.house(...on(s + 2.2, front - 0.6)) || i % 9 === 4) continue;
    const css = colours[Math.floor(i / 3) % 5], [ax, az] = on(s, front + 0.02);
    if (room.house(...on(s - 2.2, front + 0.5)) || room.house(...on(s + 2.2, front + 0.5))) continue;
    y.at(ax, az, ux, uz, (q) => { q.sheet([-2.6, 2.75, -2.3], [2.6, 2.75, -2.3], [2.6, 3.35, 0], [-2.6, 3.35, 0], css); q.sheet([-2.6, 2.5, -2.3], [2.6, 2.5, -2.3], [2.6, 2.75, -2.3], [-2.6, 2.75, -2.3], css); for (const k of [-2.55, 2.55]) q.bar([k, 2.78, -2.28], [k, 2.9, 0], 0.025, STEEL, 0.025, 3); }, undefined, QUAY);
    for (const [a, d, p] of [[-1.35, 1.4, 0], [1.35, 1.4, 0], [-1.35, 4.1, 1], [1.35, 4.1, i % 2]]) { const [x, z] = on(s + a, front + d); if (free(x, z, 1.15)) table(y, x, z, ux, uz, p ? (css === '#d8cdb4' ? '#8e3a2c' : '#e6dcc4') : undefined); }
    const [hx, hz] = on(s, front + 6.1); if (free(hx, hz, 0.6)) hedge(y, hx, hz, ux, uz, i % 3 === 1 ? 3 : 5);
  }
  // Along the edges: bollards, ladders with a lifebuoy, lamps; timber to lean on down the walls of the piers.
  const coast = COAST.slice(COAST.findIndex(([x]) => x === 172.6), COAST.findIndex(([x]) => x === 359.3) + 1), along: { a: Spot; b: Spot; y: number; stone: boolean }[] = [];
  for (let i = 0; i + 1 < coast.length; i++) along.push({ a: coast[i], b: coast[i + 1], y: QUAY, stone: true });
  for (const d of PIERS) if (d.make !== 'float' && d.y === QUAY && Math.hypot(d.p[0][0] - 17, d.p[0][1] - 934) > 1) { const way = area(d.p) > 0; d.p.forEach((_, i) => { const n = d.p.length, a = d.p[way ? (n - i) % n : i], b = d.p[way ? n - i - 1 : (i + 1) % n]; along.push({ a, b, y: QUAY, stone: d.make === 'stone' }); }); }
  let count = 0;
  for (const { a, b, y: top, stone } of along) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; if (l < 7) continue; // the water is to the right
    const at = (t: number, o: number): Spot => [a[0] + dx * t - dz * o, a[1] + dz * t + dx * o], wet = (t: number, o: number): boolean => !dry(...at(t, o));
    if (!wet(l / 2, 0.4) && !wet(l * 0.2, 0.4) && !wet(l * 0.8, 0.4)) continue;
    const berth = (t: number): boolean => BERTHS.some((q) => { const [x, z] = at(t, 2); return Math.hypot(x - q.x, z - q.z) < 4; });
    for (let t = 1.5; stone && t < l - 1; t += 3) if (wet(t, 0.3)) { const [x, z] = at(t, 0); y.at(x, z, dx, dz, (s) => s.box(-0.14, SEA - 0.8, 0, 0.14, top - 0.28, 0.17, '#6d5233', '#7d6140'), undefined, 0); }
    for (let t = 5, n = 0; t < l - 2; t += 8.5, n++) {
      if (!wet(t, 0.4)) continue;
      const [x, z] = at(t, -0.62);
      if (n % 4 === 1) { const [u, v] = at(t, 0.06); if (free(x, z, 0.35)) { if (!berth(t)) ladder(y, u, v, dx, dz, top); const [p, q] = at(t + 1, -1.1); if (free(p, q, 0.3)) rescue(y, p, q, -dx, -dz); } }
      else if (n % 4 === 3) { const [u, v] = at(t, -1.35); if (free(u, v, 0.3)) lamp(y, u, v, dx, dz); }
      else if (free(x, z, 0.3)) post(y, x, z, harbour(x, z, QUAY));
    }
    if (++count % 2 === 0) yield;
  }
  // Seats on the piers and at Rådhusplassen's edge, with the back to the town.
  for (const [x0, z0, x1, z1] of [[196, 843, 236, 859], [284, 878, 332, 897.6]]) for (let t = 0.08; t < 1; t += 0.14) { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, l = Math.hypot(x1 - x0, z1 - z0); if (free(x, z, 1.5)) bench(y, x, z, -(x1 - x0) / l, -(z1 - z0) / l); }
  // Piles that hold the marina's jetties, and those under the boardwalk.
  FINGERS.forEach(([ax, az, bx, bz], i) => { if (i % 3) return; const l = Math.hypot(bx - ax, bz - az), x = bx + ((bx - ax) / l) * 0.25, z = bz + ((bz - az) / l) * 0.25; y.at(x, z, 1, 0, (s) => { s.bar([0, SEA - 1, 0], [0, 2.7, 0], 0.15, '#4c5053', 0.15, 7); s.bar([0, 2.7, 0], [0, 3, 0], 0.17, WHITE, 0.02, 7); }, undefined, 0); });
  for (let s = 42; s < 190; s += 4) { const [x, z] = on(s, 6.5); y.at(x, z, 1, 0, (q) => q.bar([0, SEA - 1, 0], [0, 1.3, 0], 0.16, '#4f3d29', 0.16, 6), undefined, 0); }
  yield;
  // Ways aboard the ferries, from the quay over the low side.
  for (const b of BERTHS.slice(0, 3)) {
    const rx = -b.dz * b.quay, rz = b.dx * b.quay, half = b.kind === 'nesodden' ? 6.1 : 4, rise = b.kind === 'nesodden' ? 2.7 : 2.1;
    for (const k of b.kind === 'nesodden' ? [-9, 9] : [0]) {
      const x = b.x + b.dx * k + rx * (half + 0.2), z = b.z + b.dz * k + rz * (half + 0.2), far = [0.6, 1, 1.5, 2, 2.6].find((d) => dry(x + rx * d, z + rz * d)); if (!far) continue;
      const e = far + 1.6; taken.push([x + rx * e, z + rz * e, 1.4]);
      y.at(x, z, rx, rz, (s) => { const g = harbour(x + rx * e, z + rz * e, QUAY); s.quad([0, rise, 0.75], [e, g + 0.04, 0.75], [e, g + 0.04, -0.75], [0, rise, -0.75], '#8b918f'); s.quad([0, rise - 0.12, -0.75], [e, g - 0.08, -0.75], [e, g - 0.08, 0.75], [0, rise - 0.12, 0.75], DARK); for (const o of [-0.75, 0.75]) { s.bar([0, rise + 0.95, o], [e, g + 1, o], 0.03, ORANGE, 0.03, 4); s.bar([0, rise - 0.06, o], [e, g, o], 0.07, STEEL, 0.07, 4); for (const t of [0, 0.5, 1]) s.bar([t * e, rise + (g - rise) * t, o], [t * e, rise + (g - rise) * t + 0.97, o], 0.025, STEEL, 0.025, 4); } }, undefined, 0);
    }
  }
}
