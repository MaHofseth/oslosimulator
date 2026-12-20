import { noise } from '../../landmarks/builder';
import { PLAIN, face, type Works } from '../karljohan/kit';
import { nearest } from '../karljohansgate/line';
import { bench } from '../karljohansgate/street';
import { along } from '../lokka/line';
import type { Built, Height } from '../lokka/houses';
import type { Table } from '../lokka/street';
import { STREETS } from './line';
import { FENCE } from './textures';
import type { Villa } from './villas';

const JOSEFINE = STREETS[0], IRON = '#262a2b', GRANITE = '#a9a59d', HEDGE = '#4a6a35', LAWN = '#7d9850', PATH = '#b8b3a8', BLOOM = ['#d9a0b4', '#e6bfcb', '#c8506a', '#b79ccf'];

/** Front gardens along Josefines gate: the side of the street (1 is the south-east), from and to in metres along it, how deep, and what stands along the pavement. They end where drives and side streets cross. */
export interface Run { side: 1 | -1; from: number; to: number; deep: number; edge: 'spears' | 'hedge' | 'picket' | 'wall'; css?: string }
export const RUNS: readonly Run[] = [
  // Beyond the crossing, where no trams go
  { side: -1, from: 84, to: 121, deep: 22, edge: 'picket', css: '#e9e4d6' }, { side: -1, from: 152, to: 164, deep: 20, edge: 'hedge' }, { side: -1, from: 174, to: 200, deep: 24, edge: 'hedge' }, { side: -1, from: 201, to: 218, deep: 24, edge: 'spears' },
  { side: -1, from: 224, to: 243, deep: 26, edge: 'spears' }, { side: -1, from: 244, to: 266, deep: 30, edge: 'hedge' }, { side: -1, from: 267, to: 286, deep: 28, edge: 'picket', css: '#8d6a4c' }, { side: -1, from: 287, to: 305.5, deep: 28, edge: 'picket', css: '#5f8560' },
  { side: -1, from: 312, to: 336, deep: 28, edge: 'hedge' }, { side: -1, from: 337, to: 357.5, deep: 26, edge: 'hedge' }, { side: 1, from: 195, to: 221, deep: 8, edge: 'hedge' },
  // The villas along the trams
  { side: -1, from: 453, to: 480, deep: 46, edge: 'hedge' }, { side: -1, from: 481, to: 507, deep: 44, edge: 'spears' }, { side: -1, from: 508, to: 528, deep: 40, edge: 'hedge' }, { side: -1, from: 529, to: 554, deep: 36, edge: 'spears' }, { side: -1, from: 555, to: 578, deep: 33, edge: 'hedge' }, { side: -1, from: 579, to: 596.5, deep: 31, edge: 'spears' },
  { side: -1, from: 606.5, to: 623.5, deep: 30, edge: 'spears' }, { side: -1, from: 628.5, to: 645, deep: 30, edge: 'spears' }, { side: -1, from: 646, to: 663.5, deep: 28, edge: 'hedge' }, { side: -1, from: 672.5, to: 688.5, deep: 25, edge: 'spears' }, { side: -1, from: 693.5, to: 709, deep: 25, edge: 'hedge' },
  { side: 1, from: 415, to: 436, deep: 26, edge: 'spears' }, { side: 1, from: 442, to: 458, deep: 22, edge: 'hedge' }, { side: 1, from: 459, to: 486, deep: 26, edge: 'spears' }, { side: 1, from: 497, to: 518, deep: 24, edge: 'hedge' }, { side: 1, from: 538, to: 560, deep: 28, edge: 'wall' }, { side: 1, from: 562, to: 582, deep: 26, edge: 'spears' },
  { side: 1, from: 640, to: 671, deep: 6, edge: 'hedge' },
];
/** How far the fence is from the middle of the street: behind the sidewalk, which is nearer on one side below the crossing. */
export const fence = ({ side, from }: Run): number => side * (side > 0 ? (from < TURNED ? 6.9 : 7.4) : from < 140 ? 6.5 : 7.7);
const TURNED = 400, GATE = 1.15;
/** Flagpoles in the gardens, in metres along the street and to its side. */
export const FLAGS: readonly [s: number, d: number][] = [[513, -24], [499, 9.6], [455, 10], [204, -11]];

/** Tables under parasols before the café at Bislett: the first one, the step to the next, how many and the colour. */
export const PARASOLS: readonly Table[] = [0, 3.2, 6.4, 9.6].flatMap((k) => [10, 13.2].map((d): Table => { const q = along(JOSEFINE, 715 + k, -d); return { x: q.x, z: q.z, dx: q.dx, dz: q.dz, css: d > 11 ? '#e9e2cf' : '#3f5a4c' }; }));

export interface Gate { s: number; side: 1 | -1; /** How far from the street the door is. */ door: number }
/** Where the way to the front door of a villa leaves the street. */
export function gate(h: Villa, { main: { f } }: Built): Gate | undefined {
  const w = h.wings?.find((q) => q.door), t = h.door?.[0] ?? w?.t ?? h.porches?.[0]?.t ?? (h.cellar ? 0.5 : undefined); if (t === undefined) return undefined;
  const { s, d } = nearest(JOSEFINE, f.u + f.du * f.len * t, -(f.v + f.dv * f.len * t)); return Math.abs(d) < 64 ? { s, side: d > 0 ? 1 : -1, door: Math.abs(d) - 1.6 } : undefined;
}

/** A round bush, made as a roof, so that snow lies on it. */
function bush(b: Works, x: number, z: number, g: number, r: number, css: string): void {
  b.lathe('top', [x, -z], [[r, g - 0.1], [r, g + r * 0.5], [r * 0.94, g + r * 0.8]], css, 7, -Math.PI, Math.PI, true, 0.85); b.lathe('top', [x, -z], [[r * 0.94, g + r * 0.8], [r * 0.6, g + r * 1.2], [0.02, g + r * 1.35]], css, 7, -Math.PI, Math.PI, true);
}

/** A piece of hedge. All of it is `top`, which is white in snow, as trees are, and it has no underside. */
function hedge(b: Works, f: ReturnType<typeof face>, x0: number, x1: number, low: number, high: number, from: number, to: number, css: string, k: number): void {
  const p = (x: number, y: number, o: number) => b.at(f, x, y, o), up = (x: number, o: number, X: number, O: number): void => b.quad('top', p(x, low, o), p(X, low, O), p(X, high, O), p(x, high, o), css, PLAIN, k);
  up(x0, to, x1, to); up(x1, to, x1, from); up(x1, from, x0, from); up(x0, from, x0, to); b.quad('top', p(x0, high, to), p(x1, high, to), p(x1, high, from), p(x0, high, from), css, PLAIN, k);
}

/** Lawn, fence or hedge, gates, paths and bushes of one garden, and what stops those who walk into them. */
export function garden(b: Works, run: Run, gates: readonly Gate[], y: Height): void {
  const { side, from, to, deep, edge, css } = run, d0 = fence(run), here = gates.filter((g) => g.side === side && g.s > from && g.s < to), n = Math.max(1, Math.round((to - from) / 3)), P = (s: number, d: number, up: number): readonly [number, number, number] => { const q = along(JOSEFINE, s, d); return [q.x, y(q.x, q.z) + up, -q.z]; };
  // Seen from above the corners must go round the same way on both sides of the street.
  const flat = (s0: number, s1: number, a: number, c: number, up: number, tone: string, k = 1): void => { const p = [P(s0, a, up), P(s1, a, up), P(s1, c, up), P(s0, c, up)]; if (c < a) b.quad('top', p[0], p[1], p[2], p[3], tone, PLAIN, k); else b.quad('top', p[3], p[2], p[1], p[0], tone, PLAIN, k); };
  const rows = Math.max(1, Math.round((deep - Math.abs(d0)) / 3.2));
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const s = (k: number): number => from + (k * (to - from)) / n, d = (k: number): number => d0 + side * (k * (deep - Math.abs(d0))) / rows; flat(s(i), s(i + 1), d(j), d(j + 1), 0.06, LAWN, 0.97 + ((i * 7 + j * 3) % 5) * 0.01); }
  for (const g of here) { const m = Math.max(1, Math.round((g.door - Math.abs(d0)) / 3)); for (let j = 0; j < m; j++) { const d = (k: number): number => d0 - side * 0.3 + side * (k * (g.door - Math.abs(d0) + 0.3)) / m; flat(g.s - 0.85, g.s + 0.85, d(j), d(j + 1), 0.11, PATH, 0.97 + (j % 2) * 0.05); } }
  const ends = [from, ...here.map((g) => g.s).sort((p, q) => p - q).flatMap((s) => [s - GATE, s + GATE]), to];
  for (let i = 0; i < ends.length; i += 2) {
    const [a, c] = [ends[i], ends[i + 1]]; if (c - a < 0.4) continue;
    const m = Math.max(1, Math.round((c - a) / (edge === 'hedge' ? 3 : 1.75)));
    for (let k = 0; k < m; k++) {
      const p = P(a + ((c - a) * k) / m, d0, 0), q = P(a + ((c - a) * (k + 1)) / m, d0, 0), [l, r] = side > 0 ? [q, p] : [p, q], f = face([l[0], l[2]], [r[0], r[2]]), low = Math.min(l[1], r[1]) - 0.3, g = Math.max(l[1], r[1]), tone = css ?? HEDGE;
      if (edge === 'hedge') { const h = 1.3 + noise(a + k) * 0.08; hedge(b, f, 0, f.len, low, g + h, -0.8, 0, tone, 0.94 + ((k * 3) % 4) * 0.04); }
      else if (edge === 'wall') { b.bar(f, 0, f.len, low, g + 0.6, -0.35, 0, '#9b9a94'); hedge(b, f, 0.02, f.len - 0.02, g + 0.5, g + 1.35, -1.2, -0.45, HEDGE, 0.95 + ((k * 3) % 4) * 0.04); }
      else if (edge === 'spears') { b.bar(f, 0, f.len, low, g + 0.35, -0.28, 0, GRANITE); b.panel('decal', f, 0, f.len, g + 0.35, g + 1.35, -0.14, '#ffffff', 1, FENCE.spears); if (k % 5 === 0) b.bar(f, -0.05, 0.05, g + 0.3, g + 1.42, -0.19, -0.09, IRON); }
      else { b.panel('decal', f, 0, f.len, g + 0.02, g + 1.08, 0, css ?? '#ffffff', 1, FENCE.picket); b.bar(f, -0.06, 0.06, low, g + 1.1, -0.12, 0, css ?? '#e9e6dc'); }
    }
    const A = P(a, d0, 0), C = P(c, d0, 0), A2 = P(a, d0 + side * 0.8, 0), C2 = P(c, d0 + side * 0.8, 0), corners = [A, C, C2, A2].map(([u, , v]): [number, number] => [u, v]);
    b.prism(side < 0 ? corners : corners.reverse(), Math.min(A[1], C[1]) - 1, Math.max(A[1], C[1]) + 1.3);
    // Granite posts at the ends and on both sides of a gate.
    for (const s of [a, c]) { const [u, g, v] = P(s, d0 + side * 0.15, 0); b.bar(face([u - 0.2, v], [u + 0.2, v]), 0, 0.4, g - 0.3, g + 1.45, -0.2, 0.2, edge === 'picket' ? css ?? '#e9e6dc' : GRANITE); b.bar(face([u - 0.25, v], [u + 0.25, v]), 0, 0.5, g + 1.45, g + 1.55, -0.25, 0.25, edge === 'picket' ? css ?? '#e9e6dc' : GRANITE); }
  }
  if (deep < 10) return;
  for (let s = from + 2; s < to - 1.5; s += 3.6) {
    if (here.some((g) => Math.abs(g.s - s) < 2)) continue;
    const i = Math.round(s), r = 0.55 + noise(i) * 0.45, d = d0 + side * (2 + noise(i + 0.5) * 1.6), [x, g, v] = P(s, d, 0); bush(b, x, -v, g, r, i % 4 === 1 ? BLOOM[i % BLOOM.length] : ['#4f7038', '#5c7d3e', '#3f5f35'][i % 3]);
  }
}
export function flags(b: Works, list: readonly (readonly [s: number, d: number])[], y: Height): void {
  for (const [s, d] of list) { const { x, z } = along(JOSEFINE, s, d), g = y(x, z); b.post(x, -z, g - 0.2, g + 8.4, 0.06, '#f0efea', 6); b.egg([x, g + 8.5, -z], [0.12, 0.12, 0.12], '#d8b24a', 0, 6); b.lathe('stone', [x, -z], [[0.28, g - 0.2], [0.28, g + 0.25], [0.1, g + 0.3]], GRANITE, 8); b.block([x - 0.15, -z - 0.15, x + 0.15, -z + 0.15], g - 0.5, g + 4); }
}

/** On the little square by Stensgata and here and there along Thereses gate: steel planters gone rusty, and benches; `look` as in lokka/street.ts. */
export const PLANTERS: readonly (readonly [x: number, z: number])[] = [[262, -1226], [259.5, -1238], [259.8, -1247]];
export const BENCHES: readonly (readonly [x: number, z: number, look: number])[] = [[263.5, -1232, 0.2], [261, -1243, 0.2]];
/** A telephone box of the old red kind from 1933, now full of books. */
export const PHONE = { x: 176.3, z: -806.5 };

export function furnish(b: Works, y: Height): void {
  for (const [x, z] of PLANTERS) {
    const g = y(x, z), v = -z, w = 1.5, rust = '#8a4b2c'; b.box('stone', [x - w / 2, v - w / 2, x + w / 2, v + w / 2], g - 0.2, g + 0.62, rust); b.block([x - w / 2, v - w / 2, x + w / 2, v + w / 2], g - 0.5, g + 0.8);
    b.quad('top', [x - w / 2 + 0.05, g + 0.64, v - w / 2 + 0.05], [x + w / 2 - 0.05, g + 0.64, v - w / 2 + 0.05], [x + w / 2 - 0.05, g + 0.64, v + w / 2 - 0.05], [x - w / 2 + 0.05, g + 0.64, v + w / 2 - 0.05], '#4b3a2c', PLAIN);
    for (let i = 0; i < 5; i++) { const a = i * 2.5, r = i ? 0.42 : 0; bush(b, x + Math.cos(a) * r, z + Math.sin(a) * r, g + 0.55, 0.3, i % 2 ? '#5f7d42' : BLOOM[i % 4]); }
  }
  for (const [x, z, look] of BENCHES) { const g = y(x, z); bench(b, x, z, g, look - Math.PI / 2, true); b.block([x - 0.5, -z - 0.9, x + 0.5, -z + 0.9], g - 0.4, g + 0.9); }
}
export function phone(b: Works, y: Height): void {
  const { x, z } = PHONE, g = y(x, z), q = along(STREETS[1], nearest(STREETS[1], x, z).s), c = q.dx, s = -q.dz, r = 0.47, red = '#b3261f', p = (a: number, e: number): [number, number] => [x + c * a - s * e, -z + s * a + c * e], round = [p(-r, -r), p(r, -r), p(r, r), p(-r, r)];
  round.forEach((a, i) => {
    const f = face(a, round[(i + 1) % 4]), t = f.len; b.bar(f, 0, t, g - 0.2, g + 0.3, -0.05, 0, red); b.bar(f, 0, t, g + 2.05, g + 2.42, -0.05, 0.02, red); b.panel('stone', f, 0.1, t - 0.1, g + 2.14, g + 2.32, 0.03, '#f2efe4', 1, PLAIN);
    for (const u of [0, t - 0.09]) b.bar(f, u, u + 0.09, g + 0.3, g + 2.05, -0.09, 0, red); for (let k = 1; k < 5; k++) b.bar(f, 0.09, t - 0.09, g + 0.3 + k * 0.35 - 0.02, g + 0.3 + k * 0.35 + 0.02, -0.04, -0.01, red); b.bar(f, t / 2 - 0.02, t / 2 + 0.02, g + 0.3, g + 2.05, -0.04, -0.01, red);
    b.panel('stone', f, 0.09, t - 0.09, g + 0.3, g + 2.05, -0.06, ['#8d7a5c', '#9fb0b8', '#7d8f98', '#9fb0b8'][i], 1, PLAIN); // books seen through the panes
  });
  b.cap(round, g + 2.42, red); b.block([x - 0.5, -z - 0.5, x + 0.5, -z + 0.5], g - 0.5, g + 2.4);
}
