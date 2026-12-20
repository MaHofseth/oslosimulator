import { lamps } from '../../../shade/lamps';
import { figure, type Point } from '../../landmarks/builder';
import { PLAIN, face, type Plan, type Works } from '../karljohan/kit';
import type { Height } from './houses';
import { bench, disc, hut, type Sets } from './street';
import { DECAL, GLASS } from './textures';

/**
 * Studenterlunden, Spikersuppa and Eidsvolls plass. Statues, basins, benches and hedges stand where OpenStreetMap has them;
 * the statues are standing figures of about the right size and bearing, not portraits.
 */
const BRONZE = '#4c5a4e', GRANITE = '#a79f95', PALE = '#cfcabf', HEDGE = '#4d6b36', IRON = '#262a2b', SMOOTH = PLAIN;

/** The long basin of Spikersuppa, from its north-west corner along the street (s) and across (d). It lies in two steps, as the ground falls. */
const POOL = { x: 488.5, z: 493.6, dx: 0.867, dz: 0.498, long: 72, wide: 17.6 };
export const pool = (s: number, d: number): [x: number, z: number] => [POOL.x + POOL.dx * s - POOL.dz * d, POOL.z + POOL.dz * s + POOL.dx * d];
const STEPS = [[1.5, 37], [37.6, 71]] as const;
/** Level of the water in each half: just over the highest ground round it. */
export const levels = (y: Height): number[] => STEPS.map(([a, b]) => Math.max(...[a, b].flatMap((s) => [0, POOL.wide].map((d) => y(...pool(s, d))))) + 0.12);

const pedestal = (b: Works, x: number, z: number, y: number, r: number, h: number, css = GRANITE): number => {
  b.box('stone', [x - r * 1.4, -z - r * 1.4, x + r * 1.4, -z + r * 1.4], y - 0.6, y + 0.22, css); b.box('stone', [x - r, -z - r, x + r, -z + r], y + 0.22, y + h, css);
  b.block([x - r * 1.2, -z - r * 1.2, x + r * 1.2, -z + r * 1.2], y - 0.5, y + h + 1.5);
  return y + h;
};
/** x, z, height of the plinth, half its width, height of the figure, pose (see `figure`). */
const STATUES: readonly [x: number, z: number, plinth: number, half: number, tall: number, pose: number, css?: string][] = [
  [321.6, 389.4, 1.1, 0.5, 2.1, 2], [329.1, 411.4, 0.35, 0.6, 1.9, 1], [420.6, 464.4, 1.2, 0.5, 2.2, 1], [468.5, 492.1, 3, 1, 3.2, 0], [522.4, 505.9, 0.7, 0.4, 1.7, 0], [528, 507.5, 0.5, 0.4, 1.7, 2], [623.9, 557.8, 0.9, 0.5, 1.9, 0],
  [625.5, 588.8, 0.4, 0.4, 1.8, 2], [632.2, 577.9, 1.6, 0.6, 2.3, 0], [858.6, 648.9, 0.5, 0.35, 1.6, 0],
];

export function dressPark(o: Sets, y: Height): void {
  const b = o.always;
  for (const [x, z, plinth, half, tall, pose, css] of STATUES) figure(b, [x, pedestal(b, x, z, y(x, z), half, plinth), -z], tall, css ?? BRONZE, pose);
  holberg(b, y); sonsteby(b, 382.7, 408.3, y(382.7, 408.3)); krohg(b, 695.4, 554, y(695.4, 554)); deer(b, 537.7, 534.3, y(537.7, 534.3));
  for (const [x, z] of [[485.7, 506.2], [489.3, 499.9]]) { const g = pedestal(b, x, z, y(x, z), 0.5, 0.9); figure(b, [x - 0.2, g, -z], 1.1, BRONZE, 1); figure(b, [x + 0.22, g, -z + 0.1], 1, BRONZE, 0); }
  for (const [x, z, h] of [[638.3, 590.3, 1.7], [1003.8, 704.6, 1.9], [1012.9, 709, 1.9]]) { const g = pedestal(b, x, z, y(x, z), 0.38, h); b.egg([x, g + 0.15, -z], [0.34, 0.24, 0.22], BRONZE, 0, 6); b.egg([x, g + 0.5, -z], [0.16, 0.22, 0.18], BRONZE, 0, 8); }
  peacock(o, y(313.7, 402.6) - 0.02); pavilion(b, 426, 454.4, y(426, 454.4)); basin(o, y); gardens(o, y); market(o.winter, y);
}

/** Ludvig Holberg with Henrik and Pernille from his plays beside him. */
function holberg(b: Works, y: Height): void {
  const [x, z] = [356.9, 428.9], g = pedestal(b, x, z, y(x, z), 1.1, 1.9);
  figure(b, [x, g, -z], 2.6, BRONZE, 0); figure(b, [x - 1.9, pedestal(b, x - 1.9, z + 0.4, y(x, z), 0.5, 0.7), -z - 0.4], 1.9, BRONZE, 1); figure(b, [x + 1.9, pedestal(b, x + 1.9, z + 0.4, y(x, z), 0.5, 0.7), -z - 0.4], 1.85, BRONZE, 2);
}

/** Gunnar Sønsteby of the resistance beside his bicycle, standing on the paving like anybody else. */
function sonsteby(b: Works, x: number, z: number, g: number): void {
  figure(b, [x, g + 0.04, -z], 1.85, BRONZE, 0);
  const wheel = (u: number): void => { const n = 12, p = (i: number): Point => { const a = (i / n) * Math.PI * 2; return [u + Math.cos(a) * 0.34, g + 0.38 + Math.sin(a) * 0.34, -z - 0.5]; }; for (let i = 0; i < n; i++) b.rod(p(i), p(i + 1), 0.022, BRONZE); };
  wheel(x - 0.5); wheel(x + 0.55);
  const p = (u: number, h: number): Point => [x + u, g + h, -z - 0.5];
  for (const [a, c] of [[p(-0.5, 0.38), p(-0.2, 0.85)], [p(-0.2, 0.85), p(0.42, 0.88)], [p(-0.15, 0.4), p(0.42, 0.88)], [p(0.55, 0.38), p(0.38, 1.05)], [p(-0.5, 0.38), p(-0.15, 0.4)], [p(-0.15, 0.4), p(-0.26, 0.98)]]) b.rod(a, c, 0.025, BRONZE);
  b.rod([x + 0.38, g + 1.05, -z - 0.75], [x + 0.38, g + 1.05, -z - 0.25], 0.02, BRONZE); b.egg(p(-0.27, 1), [0.14, 0.04, 0.07], BRONZE, 0, 6);
}

/** Christian Krohg in his chair, as broad as he was. */
function krohg(b: Works, x: number, z: number, y0: number): void {
  const g = pedestal(b, x, z, y0, 1, 1.5), v = -z;
  b.box('stone', [x - 0.7, v - 0.5, x + 0.7, v + 0.7], g, g + 0.9, BRONZE); b.box('stone', [x - 0.7, v + 0.5, x + 0.7, v + 0.75], g, g + 1.9, BRONZE);
  b.egg([x, g + 1.5, v + 0.1], [0.62, 0.85, 0.55], BRONZE, 0, 10); b.egg([x, g + 2.45, v], [0.26, 0.32, 0.28], BRONZE, 0, 8); b.egg([x, g + 2.2, v - 0.18], [0.2, 0.3, 0.14], BRONZE, 0, 6);
  for (const s of [-1, 1]) b.tube([{ p: [x + s * 0.3, g + 1, v - 0.1], r: 0.25 }, { p: [x + s * 0.32, g + 0.95, v - 0.7], r: 0.2 }, { p: [x + s * 0.32, g + 0.05, v - 0.75], r: 0.15 }], BRONZE, 6);
}

/** Two deer on a low block. */
function deer(b: Works, x: number, z: number, y0: number): void {
  const g = pedestal(b, x, z, y0, 1.1, 0.8), v = -z;
  for (const [k, e] of [[0, 1], [0.75, 0.8]]) {
    const t = (a: number, h: number, w = 0): Point => [x - 0.4 + a * e, g + h * e, v - 0.35 + k + w];
    b.tube([{ p: t(-0.65, 1.1), r: 0.1 }, { p: t(-0.4, 1.15), r: 0.25 * e }, { p: t(0.4, 1.12), r: 0.24 * e }, { p: t(0.65, 1.25), r: 0.15 }, { p: t(0.95, 1.75), r: 0.1 }, { p: t(1.05, 1.85), r: 0.11 }, { p: t(1.3, 1.75), r: 0.05 }], BRONZE, 7);
    for (const a of [-0.5, 0.45]) for (const w of [-0.12, 0.12]) b.tube([{ p: t(a, 1.05, w), r: 0.09 }, { p: t(a + 0.05, 0.5, w), r: 0.045 }, { p: t(a, 0, w), r: 0.04 }], BRONZE, 4);
    for (const w of [-0.07, 0.07]) b.tube([{ p: t(1.02, 1.95, w), r: 0.025 }, { p: t(0.9, 2.25, w * 2.5), r: 0.02 }, { p: t(1, 2.5, w * 3), r: 0.012 }], BRONZE, 3);
  }
}

const ring = (o: Works, u: number, v: number, r: number, y0: number, y1: number, css: string): void => o.lathe('stone', [u, v], [[r + 0.4, y0], [r + 0.4, y1], [r, y1], [r, y1 - 0.45]], css, 20);

/** Påfuglen by the National Theatre: a half ball of fine jets over a round basin. */
function peacock(o: Sets, g: number): void {
  const b = o.always, [u, v] = [313.7, -402.6];
  ring(b, u, v, 4, g - 0.6, g + 0.45, GRANITE); b.block([u - 3.4, v - 3.4, u + 3.4, v + 3.4], g - 0.5, g + 0.5);
  disc(o.warm, 'glass', u, v, g + 0.3, 4.05, GLASS.water, '#ffffff', 20); disc(o.winter, 'glass', u, v, g + 0.3, 4.05, GLASS.ice, '#ffffff', 20);
  b.lathe('stone', [u, v], [[0.25, g], [0.16, g + 0.8], [0.35, g + 1.05], [0.02, g + 1.4]], '#6a6f6c', 8);
  for (let i = 0; i < 40; i++) { // jets in rings, the lower ones longer
    const row = i < 18 ? 0 : i < 31 ? 1 : 2, n = [18, 13, 9][row], a = (i / n) * Math.PI * 2 + row, up = [0.22, 0.62, 1.1][row], R = 2.5, e: Point = [u + Math.cos(a) * Math.cos(up) * R, g + 1.1 + Math.sin(up) * R, v + Math.sin(a) * Math.cos(up) * R], c: Point = [u, g + 1.1, v], w = 0.32, s = -Math.sin(a) * w, t = Math.cos(a) * w;
    o.warm.quad('decal', c, c, [e[0] + s, e[1], e[2] + t], [e[0] - s, e[1], e[2] - t], '#ffffff', DECAL.jet, 1.2);
  }
}

/** The music pavilion behind the theatre: eight slim posts and a green roof with a ball on top. */
function pavilion(b: Works, x: number, z: number, g: number): void {
  const n = 8, p = (i: number, r: number): [number, number] => { const a = ((i + 0.5) / n) * Math.PI * 2; return [x + Math.cos(a) * r, -z + Math.sin(a) * r]; }, deck: Plan = Array.from({ length: n }, (_, i) => p(i, 5)), v = -z;
  for (let i = 0; i < n; i++) { const f = face(deck[i], deck[(i + 1) % n]); b.panel('stone', f, 0, f.len, g - 0.6, g + 1.1, 0, PALE); b.post(...p(i, 4.7), g + 1.1, g + 5.4, 0.09, '#e8e6da', 6); b.bar(f, 0, f.len, g + 5, g + 5.5, -0.2, 0, '#e8e6da'); if (i !== 2) b.strip(f, 0.2, f.len - 0.2, g + 1.1, g + 2, -0.3, DECAL.rail, 1.8); }
  b.cap(deck, g + 1.1, '#a58a68'); b.block([x - 4.4, v - 4.4, x + 4.4, v + 4.4], g - 0.5, g + 2);
  b.lathe('stone', [x, v], [[5.7, g + 5.45], [5.6, g + 5.7], [3.6, g + 7], [1.5, g + 8.4], [1.2, g + 8.9], [0.6, g + 9.5], [0.05, g + 10]], '#6f9e8e', 8, Math.PI / 8 - Math.PI, Math.PI / 8 + Math.PI); b.egg([x, g + 10.1, v], [0.22, 0.22, 0.22], '#c9a24a', 0, 6);
}

/** Spikersuppa: water and fountains, or the skating rink inside its white boards. */
function basin(o: Sets, y: Height): void {
  const b = o.always, at = levels(y), q = ([s, d]: readonly [number, number], h: number): Point => { const [x, z] = pool(s, d); return [x, h, -z]; };
  STEPS.forEach(([a, c], k) => {
    const h = at[k], w = POOL.wide, n = 3, edge: (readonly [number, number])[] = [[a, w], [c, w], [c, 0], [a, 0]];
    for (let i = 0; i < n; i++) for (const [set, cell] of [[o.warm, GLASS.water], [o.winter, GLASS.ice]] as const) { const s0 = a + ((c - a) * i) / n, s1 = a + ((c - a) * (i + 1)) / n; set.quad('glass', q([s0, w], h - 0.05), q([s1, w], h - 0.05), q([s1, 0], h - 0.05), q([s0, 0], h - 0.05), '#ffffff', cell); }
    edge.forEach((e, i) => {
      const [x0, , v0] = q(e, 0), [x1, , v1] = q(edge[(i + 1) % 4], 0), f = face([x0, v0], [x1, v1]);
      b.bar(f, -0.3, f.len + 0.3, h - 1.9, h + 0.22, 0, 0.55, PALE);
      const boards = o.winter; boards.bar(f, 0, f.len, h + 0.2, h + 1.15, 0.1, 0.16, '#f4f5f4'); boards.bar(f, 0, f.len, h + 1.15, h + 1.2, 0.06, 0.2, '#2359a8');
    });
    // One low box as a wall for walkers and the van, turned with the basin.
    b.prism([[a - 0.3, w + 0.3], [c + 0.3, w + 0.3], [c + 0.3, -0.3], [a - 0.3, -0.3]].map(([s, d]): [number, number] => { const [x, z] = pool(s, d); return [x, -z]; }), h - 1.5, h + 0.4);
    const n2 = k ? 2 : 5; for (let i = 0; i < n2; i++) jet(o.warm, ...pool(a + 3.5 + i * 7, w / 2), h, k ? 2.4 : 3.2);
  });
  // The island with its trees at the far end.
  const isle = ([[55, 12], [70, 12], [70, 6.5], [55, 6.5]] as const).map((e): [number, number] => { const p = q(e, 0); return [p[0], p[2]]; }), top = at[1] + 0.5;
  for (let i = 0; i < 4; i++) { const f = face(isle[i], isle[(i + 1) % 4]); b.bar(f, -0.2, f.len + 0.2, top - 1, top, -0.3, 0.2, PALE); }
  o.warm.cap(isle, top - 0.08, HEDGE); o.winter.cap(isle, top - 0.08, '#eef2f6');
  // The bowl on its steel column.
  const [x, z] = [515.4, 519.3], h = at[0]; b.lathe('stone', [x, -z], [[0.3, h - 0.3], [0.24, h + 2.2], [1.5, h + 2.7], [1.6, h + 2.8], [1.4, h + 2.75]], '#8e9799', 12);
}
function jet(b: Works, x: number, z: number, g: number, high: number): void {
  for (const a of [0.3, 1.87]) { const c = Math.cos(a) * 0.55, s = Math.sin(a) * 0.55; b.quad('decal', [x - c, g, -z - s], [x + c, g, -z + s], [x + c, g + high, -z + s], [x - c, g + high, -z - s], '#ffffff', DECAL.jet, 1.2); }
}

const HEDGES: readonly (readonly (readonly [number, number])[])[] = [
  [[615.1, 564.2], [619.9, 565.9], [623, 568.8]], [[601.9, 575.8], [602.4, 572.2], [604.6, 568.3], [607.8, 565.7]], [[625.3, 575.9], [624.4, 580.3], [621.8, 584.1], [620, 585.5]], [[611.7, 587.3], [607.7, 585.8], [604.7, 583.2]],
  [[418.4, 446.2], [419.2, 448.8], [415.8, 450.4]], [[413.6, 453.9], [415.7, 457.9], [413.2, 461.7], [408.7, 461.9]], [[421.2, 440.8], [410.1, 434.5]],
];
const BEDS: readonly [x: number, z: number, r: number][] = [[294.9, 391.8, 4.4], [358.9, 416.1, 2], [359.6, 422.7, 2.4], [365.6, 419.9, 2], [384.4, 443.3, 2], [614.2, 575.8, 3.4]];
const BENCHES: readonly [x: number, z: number, turn: number][] = [[285.7, 392.2, 1.1], [293.7, 382, 0.2], [334.9, 404.7, 0.52], [343.6, 405.2, 0.52], [351.9, 407.1, 0.52], [375, 419.5, 0.52], [494.9, 495.9, 0.52], [500.6, 499.3, 0.52], [506.5, 502.8, 0.52], [562.6, 531.1, 0.52], [569.7, 535.3, 0.52],
  [604, 571, -0.9], [604.6, 580, 1], [621.4, 571.6, 1], [622.4, 579, -1]];

/** Hedges, round flower beds, benches and the lamps round Eidsvolls plass. */
function gardens(o: Sets, y: Height): void {
  const b = o.always;
  for (const line of HEDGES) for (let i = 1; i < line.length; i++) { const [p, q] = [line[i - 1], line[i]], f = face([p[0], -p[1]], [q[0], -q[1]]); b.rake('top', f, [-0.2, y(...p) - 0.2], [f.len + 0.2, y(...q) - 0.2], 1.05, -0.35, 0.35, HEDGE); } // `top` is white in snow, also on the sides
  for (const [x, z, r] of BEDS) { const g = y(x, z) + 0.16; b.lathe('stone', [x, -z], [[r + 0.18, g - 0.7], [r + 0.18, g + 0.06], [r, g + 0.06]], PALE, 16); disc(b, 'stone', x, -z, g + 0.01, r, SMOOTH, '#4a3b2c', 16); disc(o.warm, 'decal', x, -z, g + 0.08, r, DECAL.flowers, '#ffffff', 16); disc(o.winter, 'decal', x, -z, g + 0.08, r, DECAL.heather, '#ffffff', 16); }
  for (const [x, z, t] of BENCHES) bench(b, x, z, y(x, z), t, true);
  for (const [x, z] of [[600.5, 576.5], [603.5, 583.8], [606.8, 564.5], [611.4, 588.4], [615, 562.4], [619.8, 586.9], [624.3, 568.1], [626.2, 575.7]]) { // old lamps in a ring
    const g = y(x, z); b.lathe('stone', [x, -z], [[0.2, g - 0.3], [0.2, g + 0.3], [0.08, g + 0.6], [0.055, g + 3.2]], IRON, 7); b.lathe('stone', [x, -z], [[0.08, g + 3.2], [0.2, g + 3.65]], '#f4efdc', 6); b.lathe('stone', [x, -z], [[0.26, g + 3.65], [0.1, g + 3.85], [0.02, g + 4.05]], IRON, 6); lamps.add(x, g + 3.45, z, { power: 0.6, reach: 0.8 });
  }
  // Pomona by the cathedral: a bowl with a figure.
  const [x, z] = [1083.6, 710.2], g = y(x, z); ring(b, x, -z, 1.6, g - 0.5, g + 0.45, GRANITE); disc(b, 'glass', x, -z, g + 0.3, 1.65, GLASS.water, '#ffffff', 20); b.lathe('stone', [x, -z], [[0.5, g], [0.35, g + 1.1]], GRANITE, 8); figure(b, [x, g + 1.1, -z], 1.6, BRONZE, 1);
}

/** The winter fair beside the rink: red-roofed huts and a wheel. Where each stands is made up; it changes from year to year. */
function market(b: Works, y: Height): void {
  for (let i = 0; i < 9; i++) { const [x, z] = pool(4 + i * 6.6, 23.5); hut(b, x, z, y(x, z), 0.522 + Math.PI, i % 2 ? '#a8322c' : '#8d2723'); }
  const [cx, cz] = pool(82, 11), g = y(cx, cz), R = 8.5, h = g + R + 1.6, n = 16, at = (a: number, r: number, side: number): Point => [cx + POOL.dx * Math.cos(a) * r - POOL.dz * side, h + Math.sin(a) * r, -(cz + POOL.dz * Math.cos(a) * r + POOL.dx * side)];
  for (const s of [-0.9, 0.9]) {
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = ((i + 1) / n) * Math.PI * 2; b.rod(at(a, R, s), at(c, R, s), 0.07, '#f2f0ea'); if (i % 2 === 0) b.rod(at(0, 0, s), at(a, R, s), 0.04, '#f2f0ea'); }
    for (const a of [-2, -1.14]) b.rod(at(0, 0, s * 1.5), at(a, (R + 1.8) / Math.sin(-a), s * 2), 0.12, '#b3202b');
  }
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2, [u, t, v] = at(a, R, 0); b.lathe('stone', [u, v], [[0.1, t - 1.35], [0.6, t - 1.1], [0.62, t - 0.65], [0.6, t - 0.6]], ['#b3202b', '#f0ece0', '#2f6d4f', '#d9a23a'][i % 4], 6); b.lathe('stone', [u, v], [[0.7, t + 0.05], [0.02, t + 0.4]], '#b3202b', 6); b.post(u, v, t - 0.65, t + 0.1, 0.03, '#f2f0ea', 3); }
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = ((i + 1) / n) * Math.PI * 2, p = at(a, R + 0.12, -0.95), q = at(c, R + 0.12, -0.95), r = at(c, R - 0.3, -0.95), t = at(a, R - 0.3, -0.95); b.quad('decal', p, t, r, q, '#ffffff', DECAL.lights, 2.2); }
}
