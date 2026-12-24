import * as THREE from 'three';
import { noise, type Cell, type Face, type Point } from '../../landmarks/builder';
import type { Terrain } from '../../terrain';
import { DECAL, canvas } from './textures';
import { Works, face, lantern } from './kit';

/**
 * What stands outdoors, in map directions: u = x and v = -z, so the group it goes into is neither moved nor turned.
 * Statues, lamps, steps and fences stand where OpenStreetMap has them.
 */
type Height = (x: number, z: number) => number;
type Path = readonly (readonly [x: number, z: number])[];

const PATINA = '#6f9e8e', GRANITE = '#a8917f', IRON = '#2e3231', PALE = '#cfcabd', DARK = '#4f5b52', HEDGE = '#4d6b36';

/** Slottsplassen: gravel from the palace to the half circle round the king, where the hill drops towards the city. */
const GRAVEL: Path = [[11.5, 112], [18, 113], [30, 113], [42, 118], [52, 128], [60, 142], [71, 163], [79, 183], [82.6, 189.5], [84.7, 194], [85.6, 198.7], [85, 204.1], [83, 209], [78.5, 217.5], [73.9, 224.9], [69.2, 229.8], [63.3, 232.6], [56.8, 233.2], [49.9, 231.4], [42, 236], [28, 242], [8, 238], [-10, 230], [-25, 219], [-37, 208], [-39, 205.5]];
const CITY_EDGE: Path[] = [
  [[48.2, 230.1], [52, 231.9], [56.8, 232.9], [60.9, 232.7], [65.4, 231.5], [69, 229.4], [71.7, 227.1], [74.6, 223]],
  [[82.4, 209.3], [84.1, 205.7], [84.9, 202.3], [85.1, 198.7], [84.7, 195.8], [83.8, 192.6], [82.3, 189.8], [80, 186.8], [75.2, 183.2]],
];
/** Iron railings round the university garden. */
const RAILINGS: Path[] = [[[397.3, 243.5], [427, 260.9], [462.5, 281.5]], [[466.5, 284], [495.6, 300.6]], [[479.7, 392.7], [508.8, 340.6]], [[328, 303.5], [332, 296.2]], [[333.6, 293.5], [359.2, 249.8]]];
const UNIVERSITY: Path = [[345.5, 360.1], [351.6, 349.4], [353.6, 350.5], [360.9, 337.9], [359.1, 336.9], [365.1, 326.5], [373.6, 331.8], [393.3, 343.9], [391.4, 347.3], [409.8, 357.9], [411.7, 354.7], [431.8, 366.4], [440.4, 370.5], [434.4, 381], [432.8, 380], [425.6, 392.5], [427.3, 393.5], [420.9, 404.6]];

/** Round the palace, and round the university and Tullinløkka. */
export const outdoors = (y: Height): [Works, Works] => [hill(y), town(y)];

function hill(y: Height): Works {
  const b = new Works('plaster', true);
  king(b, 54.7, 202.2, y(54.7, 202.2));
  for (const p of CITY_EDGE) parapet(b, p, y);
  steps(b, y);
  // The great lamps near the palace have five arms, the others along the edge of the square one lantern.
  for (const [x, z] of [[-28, 211.6], [-16.5, 191.8], [-5.3, 172.4], [-0.9, 164.8], [10.5, 145.3], [21.9, 125.7], [74.2, 223], [82.4, 208.4]]) lantern(b, x, -z, y(x, z), 4.2, 5, '#66786f');
  for (const [x, z] of [[-39.6, 225.1], [-26.8, 233.4], [25.4, 245.2], [-20.9, 249.9], [46.9, 118.8], [78.6, 154.1], [114.9, 197.5]]) lantern(b, x, -z, y(x, z), 3.4, 0);
  for (const p of [[[-37.4, 206.6], [-28.2, 211.8], [-8.1, 177.1]], [[1.9, 160.6], [22, 126], [12.2, 120.5]]] as Path[]) chain(b, p, y);
  queen(b, -37.8, 254.8, y(-37.8, 254.8));
  return b;
}

function town(y: Height): Works {
  const b = new Works('plaster', true);
  scholar(b, 376.5, 344.9, y(376.5, 344.9), '#4b5d52'); scholar(b, 419.3, 370.2, y(419.3, 370.2), '#4b5d52');
  furniture(b, y);
  for (const p of RAILINGS) railing(b, p, y);
  seal(b, 502.7, 287.6, y(502.7, 287.6));
  return b;
}

/** Karl Johan on horseback (Brynjulf Bergslien, 1875), hat in hand, his back to the palace. The plinth is as tall as the horse. */
function king(b: Works, x: number, z: number, g: number): void {
  // He looks down Karl Johans gate. a is along the horse, s to its right; both in the frame of the square.
  const dx = 0.866, dz = 0.5, at = (a: number, s: number, h: number): Point => [x + dx * a - dz * s, h, -(z + dz * a + dx * s)];
  const block = (a: number, s: number, y0: number, y1: number, css: string): void => {
    const c: [number, number][] = [[-a, s], [a, s], [a, -s], [-a, -s]].map(([p, q]) => { const r = at(p, q, 0); return [r[0], r[2]]; });
    for (let i = 0; i < 4; i++) { const f = face(c[i], c[(i + 1) % 4]); b.panel('stone', f, 0, f.len, y0, y1, 0, css); }
    b.cap(c, y1, css);
  };
  for (const [a, s, y0, y1, css] of [[4.5, 3.6, -1.5, 0.32, GRANITE], [3.9, 3, 0.32, 0.64, GRANITE], [2.65, 1.85, 0.64, 1.5, GRANITE], [2.5, 1.7, 1.5, 1.75, '#b9a290'], [2.2, 1.4, 1.75, 4.5, GRANITE], [2.35, 1.55, 4.5, 4.72, '#b9a290'], [2.6, 1.8, 4.72, 5, GRANITE], [2.35, 1.5, 5, 5.15, PATINA]] as const) block(a, s, g + y0, g + y1, css);
  const t = g + 5.15, tube = (rings: [number, number, number, number, number?][], sides = 8): void => b.tube(rings.map(([a, s, h, r, r2]) => ({ p: at(a, s, t + h), r, r2 })), PATINA, sides, 0.52);
  // Body, neck and head; the neck is arched and the head held in.
  tube([[-1.42, 0, 1.75, 0.2], [-1.2, 0, 1.8, 0.5, 0.48], [-0.6, 0, 1.75, 0.56, 0.5], [0.1, 0, 1.72, 0.55, 0.48], [0.65, 0, 1.85, 0.52, 0.45], [0.95, 0, 2, 0.25]], 10);
  tube([[0.6, 0, 1.95, 0.46, 0.3], [1, 0, 2.45, 0.36, 0.22], [1.22, 0, 2.85, 0.29, 0.17], [1.36, 0, 3.02, 0.2, 0.14]]);
  tube([[1.25, 0, 3, 0.2, 0.15], [1.55, 0, 2.82, 0.18, 0.13], [1.82, 0, 2.45, 0.12, 0.1], [1.88, 0, 2.36, 0.07]]);
  for (const s of [-0.1, 0.1]) tube([[1.28, s, 3.1, 0.05], [1.33, s, 3.3, 0.02]], 4);
  tube([[0.75, 0, 2.5, 0.16, 0.07], [1.02, 0, 3, 0.14, 0.07], [1.2, 0, 3.14, 0.08]], 5);
  for (const [a0, s, pts] of [[-1.1, -0.28, [[-1.2, 1.25, 0.24], [-1.5, 0.85, 0.13], [-1.38, 0.1, 0.09], [-1.28, 0, 0.12]]], [-1.1, 0.28, [[-0.95, 1.2, 0.24], [-1.12, 0.85, 0.13], [-0.85, 0.1, 0.09], [-0.75, 0, 0.12]]], [0.72, 0.26, [[0.72, 1.3, 0.19], [0.76, 0.85, 0.11], [0.7, 0.1, 0.08], [0.78, 0, 0.12]]], [0.72, -0.26, [[1.05, 1.35, 0.18], [1.5, 1.25, 0.11], [1.52, 0.75, 0.08], [1.42, 0.6, 0.11]]]] as const) tube([[a0, s, 1.65, 0.3], ...pts.map(([a, h, r]): [number, number, number, number] => [a, s, h, r])], 6);
  tube([[-1.5, 0, 1.95, 0.1], [-1.78, 0, 1.75, 0.15], [-1.85, 0, 1.1, 0.16], [-1.78, 0, 0.6, 0.04]], 6);
  // The king: coat, sash, epaulettes, boots in the stirrups, his right hand holding the hat down at his side.
  tube([[-0.35, 0, 2.2, 0.44, 0.34], [-0.3, 0, 2.55, 0.28, 0.24], [-0.24, 0, 3, 0.34, 0.24], [-0.24, 0, 3.2, 0.3, 0.2], [-0.22, 0, 3.32, 0.1]]);
  b.egg(at(-0.18, 0, t + 3.56), [0.17, 0.22, 0.18], PATINA, 0, 8); b.egg(at(-0.22, 0, t + 3.66), [0.2, 0.16, 0.2], PATINA, 0, 6);
  for (const s of [-1, 1]) {
    tube([[-0.25, s * 0.3, 2.2, 0.2], [0.18, s * 0.6, 1.85, 0.16], [0.12, s * 0.66, 1.25, 0.11], [0.12, s * 0.66, 1.02, 0.1], [0.42, s * 0.68, 0.98, 0.07]], 6);
    b.egg(at(-0.24, s * 0.38, t + 3.2), [0.16, 0.08, 0.16], PATINA, 0, 6);
  }
  tube([[-0.24, 0.4, 3.15, 0.11], [-0.4, 0.62, 2.75, 0.1], [-0.35, 0.82, 2.35, 0.07]], 6); b.egg(at(-0.35, 0.9, t + 2.2), [0.3, 0.14, 0.2], PATINA, 0.5, 6);
  tube([[-0.24, -0.4, 3.15, 0.11], [-0.15, -0.55, 2.75, 0.1], [0.25, -0.2, 2.6, 0.07]], 6);
  tube([[-0.75, 0.05, 2.28, 0.3, 0.06], [0.1, 0.05, 2.25, 0.3, 0.06]], 6);
}

/** Low stone parapet with posts along a line, following the ground. */
function parapet(b: Works, p: Path, y: Height): void {
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, c] = [p[i], p[i + 1]], f = face([a[0], -a[1]], [c[0], -c[1]]), [ya, yc] = [y(...a), y(...c)];
    b.rake('stone', f, [0, ya - 0.4], [f.len, yc - 0.4], 0.6, -0.15, 0.15, PALE);
    b.rake('stone', f, [0, ya + 0.78], [f.len, yc + 0.78], 0.2, -0.17, 0.17, PALE);
    const n = Math.round(f.len / 0.42);
    for (let k = 1; k < n; k++) { const t = k / n, q = b.at(f, f.len * t, ya + (yc - ya) * t); b.tube([{ p: [q[0], q[1] + 0.2, q[2]], r: 0.1 }, { p: [q[0], q[1] + 0.78, q[2]], r: 0.08 }], PALE, 4, 0.8); }
  }
  for (const [x, z] of p) b.box('stone', [x - 0.24, -z - 0.24, x + 0.24, -z + 0.24], y(x, z) - 0.5, y(x, z) + 1.12, PALE);
}

/** The flight of stairs from the half circle down towards Karl Johans gate. */
function steps(b: Works, y: Height): void {
  const a = [78.7, 216.7], c = [83.2, 219.3], len = Math.hypot(c[0] - a[0], c[1] - a[1]), dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len, hi = y(a[0], a[1]), lo = y(c[0], c[1]) + 0.05, n = 12;
  for (let i = 0; i < n; i++) {
    const t0 = (i / n) * len, f: Face = { u: a[0] + dx * (t0 + len / n) - dz * -6, v: -(a[1] + dz * (t0 + len / n) + dx * -6), du: -dz, dv: -dx, len: 12 }, h = hi - ((hi - lo) * (i + 1)) / n;
    b.slab('stone', f, 0, 12, h - 1, h + 0.06, -len / n, 0, PALE);
  }
  // CLEAN2: to stand on, step by step, from the foot by the street up to the half circle.
  const rise = (hi - lo) / n, edge = (p: number[], y: number): [Point, Point] => [[p[0] + dz * 6, y, -(p[1] - dx * 6)], [p[0] - dz * 6, y, -(p[1] + dx * 6)]];
  b.flights.push({ foot: edge(c, lo + 0.06 - rise), head: edge(a, hi + 0.06 - rise), n });
}

/** Stone bollards with iron chain hanging between them. */
function chain(b: Works, p: Path, y: Height): void {
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, c] = [p[i], p[i + 1]], n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 3.6));
    const at = (k: number): [number, number, number] => { const x = a[0] + ((c[0] - a[0]) * k) / n, z = a[1] + ((c[1] - a[1]) * k) / n; return [x, y(x, z), z]; };
    for (let k = 0; k < n; k++) {
      const [x, g, z] = at(k), [x1, g1, z1] = at(k + 1);
      b.lathe('stone', [x, -z], [[0.2, g - 0.4], [0.17, g + 0.6], [0.1, g + 0.74]], PALE, 7); b.lathe('top', [x, -z], [[0.1, g + 0.74], [0.001, g + 0.78]], PALE, 7);
      b.tube([{ p: [x, g + 0.6, -z], r: 0.025 }, { p: [(x + x1) / 2, (g + g1) / 2 + 0.36, -(z + z1) / 2], r: 0.025 }, { p: [x1, g1 + 0.6, -z1], r: 0.025 }], IRON, 3);
    }
  }
}

/** Standing figure in a long coat, hand on a book: Schweigaard and Munch on the square both look like this from a tram. */
function scholar(b: Works, x: number, z: number, g: number, css: string): void {
  const v = -z, t = g + 2.55;
  b.box('stone', [x - 1, v - 1, x + 1, v + 1], g - 0.8, g + 0.25, GRANITE); b.box('stone', [x - 0.75, v - 0.75, x + 0.75, v + 0.75], g + 0.25, g + 2.4, GRANITE); b.box('stone', [x - 0.85, v - 0.85, x + 0.85, v + 0.85], g + 2.4, t, '#8f7b6c');
  for (const s of [-0.16, 0.16]) b.tube([{ p: [x + s, t, v + s * 0.4], r: 0.11 }, { p: [x + s * 0.8, t + 1.1, v], r: 0.15 }], css, 6);
  b.tube([{ p: [x, t + 0.75, v + 0.04], r: 0.34, r2: 0.28 }, { p: [x, t + 1.35, v], r: 0.26, r2: 0.21 }, { p: [x, t + 1.9, v], r: 0.33, r2: 0.2 }, { p: [x, t + 2.1, v], r: 0.1 }], css, 8);
  b.egg([x, t + 2.3, v], [0.15, 0.2, 0.17], css, 0, 8);
  b.tube([{ p: [x + 0.32, t + 1.88, v], r: 0.1 }, { p: [x + 0.46, t + 1.45, v - 0.05], r: 0.09 }, { p: [x + 0.44, t + 1.08, v - 0.2], r: 0.07 }], css, 6);
  b.tube([{ p: [x - 0.32, t + 1.88, v], r: 0.1 }, { p: [x - 0.42, t + 1.45, v - 0.05], r: 0.09 }, { p: [x - 0.08, t + 1.5, v - 0.28], r: 0.07 }], css, 6);
}

/** Queen Maud (Ada Madsen, 1959) among the flower beds by the palace: bronze on a block of granite. */
function queen(b: Works, x: number, z: number, g: number): void {
  const v = -z, t = g + 1.5;
  b.box('stone', [x - 0.7, v - 0.7, x + 0.7, v + 0.7], g - 1, t, '#8e8a84'); b.box('stone', [x - 1.1, v - 1.1, x + 1.1, v + 1.1], g - 1, g + 0.3, '#8e8a84');
  b.tube([{ p: [x, t, v], r: 0.36 }, { p: [x, t + 0.9, v], r: 0.24 }, { p: [x, t + 1.3, v], r: 0.17, r2: 0.15 }, { p: [x, t + 1.65, v], r: 0.24, r2: 0.16 }, { p: [x, t + 1.78, v], r: 0.07 }], DARK, 8);
  b.egg([x, t + 1.95, v], [0.12, 0.16, 0.14], DARK, 0, 6);
  for (const s of [-1, 1]) b.tube([{ p: [x + s * 0.24, t + 1.6, v], r: 0.07 }, { p: [x + s * 0.3, t + 1.25, v - 0.03], r: 0.06 }, { p: [x + s * 0.08, t + 1.05, v - 0.22], r: 0.05 }], DARK, 5);
}

/** A polished stone seal and her pup on the lawn of Tullinløkka (Skule Waksvik, 1958). */
function seal(b: Works, x: number, z: number, g: number): void {
  const css = '#6f6d6b', v = -z;
  b.box('stone', [x - 1.2, v - 0.8, x + 1.2, v + 0.8], g - 0.6, g + 0.35, '#a7a39b');
  b.tube([{ p: [x + 0.95, g + 0.5, v], r: 0.1 }, { p: [x + 0.4, g + 0.65, v], r: 0.32 }, { p: [x - 0.3, g + 0.8, v], r: 0.4 }, { p: [x - 0.65, g + 1.25, v], r: 0.25 }, { p: [x - 0.85, g + 1.45, v], r: 0.1 }], css, 8);
  b.tube([{ p: [x + 0.6, g + 0.45, v - 0.5], r: 0.07 }, { p: [x + 0.1, g + 0.52, v - 0.5], r: 0.18 }, { p: [x - 0.25, g + 0.7, v - 0.5], r: 0.1 }], css, 6);
}

/** Universitetsplassen along Karl Johans gate: s metres from its western corner, d metres in from the street. */
const dx = 0.861, dz = 0.508, BOWLS = [21, 43.8, 66.6];
const square = (s: number, d: number): [number, number] => [345.5 + dx * s + dz * d, 360.1 + dz * s - dx * d];

/** Benches, flower bowls and bollards. */
function furniture(b: Works, y: Height): void {
  for (let i = 0; i < 15; i++) { const [x, z] = square(8 + i * 5.1, 1.2), g = y(x, z); b.lathe('stone', [x, -z], [[0.27, g - 0.3], [0.27, g + 0.62], [0.22, g + 0.7]], PALE, 8); b.lathe('top', [x, -z], [[0.22, g + 0.7], [0.001, g + 0.71]], PALE, 8); }
  for (const s of BOWLS) {
    const [x, z] = square(s, 5.2), g = y(x, z);
    b.lathe('stone', [x, -z], [[0.35, g], [0.25, g + 0.12], [1.05, g + 0.6], [1.1, g + 0.64]], '#3b3f40', 12);
  }
  for (const s of [14, 31, 56, 73]) bench(b, ...square(s, 5), Math.atan2(dz, dx), y);
  for (const [x, z, t] of [[470, 182, 0.52], [474, 186, 0.52], [441, 226, 2.1], [446, 219, 2.1], [482, 250, 2.1]]) bench(b, x, z, t, y);
}

/** What is not there in the snow: flowers in the bowls, and shrubs along the lawns of Tullinløkka. */
export function blooms(y: Height): Works {
  const b = new Works('plaster', true);
  for (const s of BOWLS) {
    const [x, z] = square(s, 5.2), g = y(x, z);
    for (let i = 0; i < 12; i++) { const t = i * 2.4, r = 0.12 + (i % 4) * 0.23; b.egg([x + Math.cos(t) * r, g + 0.72 + (3 - (i % 4)) * 0.07, -z + Math.sin(t) * r], [0.24, 0.17, 0.24], ['#c8343c', '#4f7a35', '#d9578c', '#c8343c', '#e4b43a'][i % 5], i, 4); }
  }
  // Shrubs round the lawns: low and loose, as they were planted when the square was cleared of cars.
  for (const [x0, z0, x1, z1] of [[432, 236, 454, 248], [466, 174, 452, 197], [486, 180, 505, 191], [470, 265, 478, 252]]) {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5);
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n + noise(i + x0) - 0.5, z = z0 + ((z1 - z0) * i) / n + noise(i + z0) - 0.5, r = 0.7 + noise(i * 3 + x1) * 0.5; b.egg([x, y(x, z) + r * 0.4, -z], [r * 1.15, r * 0.85, r], i % 3 ? HEDGE : '#64843f', i, 6); }
  }
  return b;
}

function bench(b: Works, x: number, z: number, turn: number, y: Height): void {
  const g = y(x, z), f: Face = { u: x, v: -z, du: Math.cos(turn), dv: -Math.sin(turn), len: 2.4 };
  for (const d of [0.25, 1.85]) b.slab('stone', f, d, d + 0.3, g - 0.2, g + 0.4, -0.25, 0.25, '#55585a');
  b.slab('stone', f, 0, 2.4, g + 0.4, g + 0.48, -0.28, 0.28, '#7a5a3c');
}

/** Cast iron on a granite kerb, in lengths of about three metres, so that it follows the slope. */
function railing(b: Works, p: Path, y: Height): void {
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, c] = [p[i], p[i + 1]], n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 3.2)), at = (k: number) => [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n] as const;
    for (let k = 0; k < n; k++) {
      const q = at(k), r = at(k + 1), f = face([q[0], -q[1]], [r[0], -r[1]]), [g, h] = [y(...q), y(...r)], P = (x: number, t: number): Point => b.at(f, x, t);
      b.rake('stone', f, [0, g - 0.4], [f.len, h - 0.4], 0.65, -0.13, 0.13, PALE);
      b.quad('decal', P(0, g + 0.28), P(f.len, h + 0.28), P(f.len, h + 1.35), P(0, g + 1.35), '#ffffff', DECAL.lattice as Cell);
      b.post(q[0], -q[1], g, g + 1.6, 0.06, IRON, 4);
    }
  }
}

/** Paving drawn on a copy of the ground, so that it lies exactly on it. `paint` draws in metres from the corner (x0, z0). */
function carpet(terrain: Terrain, x0: number, z0: number, x1: number, z1: number, scale: number, paint: (c: CanvasRenderingContext2D) => void): THREE.Mesh {
  const step = 10, nx = (x1 - x0) / step, nz = (z1 - z0) / step, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * step, z = z0 + j * step, k = pos.length / 3;
    pos.push(x, terrain.height(x, z)!, z); uv.push(i / nx, 1 - j / nz);
    if (i < nx && j < nz) idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); // cut the same way as in ground.ts
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const map = canvas((x1 - x0) * scale, (z1 - z0) * scale, (c) => { c.scale(scale, scale); c.translate(-x0, -z0); paint(c); });
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }));
  mesh.receiveShadow = true;
  return mesh;
}
const trace = (c: CanvasRenderingContext2D, p: Path): void => { c.beginPath(); p.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); };

export function carpets(terrain: Terrain): THREE.Mesh[] {
  const gravel = carpet(terrain, -60, 90, 100, 260, 6, (c) => {
    // A border of flowers and lawn on the side of the queen's statue.
    c.lineJoin = c.lineCap = 'round';
    trace(c, GRAVEL); c.closePath(); c.fillStyle = '#c4a792'; c.fill();
    c.save(); c.clip();
    for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? 'rgba(150,112,94,.3)' : 'rgba(240,222,208,.3)'; c.fillRect(-60 + noise(i) * 160, 90 + noise(i + 0.5) * 170, 0.17, 0.17); }
    // Trodden paler where people walk from the stairs to the palace.
    for (let i = 0; i < 40; i++) { const t = i / 39, x = 2 + t * 76, z = 172 + t * 44, g = c.createRadialGradient(x, z, 0, x, z, 9); g.addColorStop(0, 'rgba(232,214,200,.16)'); g.addColorStop(1, 'rgba(232,214,200,0)'); c.fillStyle = g; c.fillRect(x - 9, z - 9, 18, 18); }
    c.restore();
    c.strokeStyle = '#a9a39a'; c.lineWidth = 0.35; trace(c, [...GRAVEL, GRAVEL[0]]); c.stroke();
    for (const [css, w] of [['#4a6a34', 2.6], ['#c97aa4', 1.6]] as const) { c.strokeStyle = css; c.lineWidth = w; trace(c, [[-33, 246], [-22, 247], [-8, 249], [8, 250], [22, 248]]); c.stroke(); }
    for (let i = 0; i < 260; i++) { const t = noise(i + 0.2); c.fillStyle = ['#e7a9c6', '#b4588b', '#5d7d3e'][i % 3]; c.fillRect(-33 + t * 55, 246.2 + Math.sin(t * 2.6) * 2.8 + (noise(i + 0.7) - 0.5) * 1.6, 0.3, 0.3); }
  });
  const setts = carpet(terrain, 340, 320, 450, 410, 16, (c) => {
    trace(c, UNIVERSITY); c.closePath(); c.save(); c.clip();
    c.fillStyle = '#a9a59c'; c.fillRect(340, 320, 110, 90);
    c.translate(345.5, 360.1); c.rotate(Math.atan2(44.5, 75.4)); // x along Karl Johans gate, y away from the square
    for (let i = 0; i < 9000; i++) { const k = 120 + Math.floor(noise(i) * 90); c.fillStyle = `rgba(${k},${k - 4},${k - 10},.4)`; c.fillRect(noise(i + 0.31) * 88, -42 + noise(i + 0.77) * 42, 0.14, 0.14); }
    // Rings of red, dark and pale setts, set out in rows, with dark lines winding from one to the next.
    const at: [number, number, number][] = [];
    for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) at.push([4 + i * 10 + (row % 2) * 5 + noise(i + row * 9) * 1.6, -10.5 - row * 7.2, 2.9 + noise(i * 3 + row) * 1.1]);
    c.strokeStyle = '#716c66'; c.lineWidth = 0.22;
    for (const [i, [x, y, r]] of at.entries()) { const to = at[i + 9] ?? at[i + 1]; if (to) { c.beginPath(); c.moveTo(x + r, y); c.bezierCurveTo(x + r + 3, y - 3, to[0] - to[2] - 3, to[1] + 3, to[0] - to[2], to[1]); c.stroke(); } }
    for (const [x, y, r] of at) for (const [k, css] of [[1, '#6a6560'], [0.93, '#b08c7c'], [0.72, '#b9b3a7'], [0.6, '#6a6560'], [0.53, '#b08c7c'], [0.32, '#b9b3a7'], [0.2, '#6f6863']] as const) { c.fillStyle = css; c.beginPath(); c.arc(x, y, r * k, 0, 7); c.fill(); }
    // Faint joints along the arcs.
    c.strokeStyle = 'rgba(60,55,50,.22)'; c.lineWidth = 0.035; for (const [x, y, r] of at) for (let q = 0.3; q < r; q += 0.24) { c.beginPath(); c.arc(x, y, q, 0, 7); c.stroke(); }
    // Slabs towards the street, with a band of red stone.
    c.fillStyle = '#b9b2a8'; c.fillRect(-2, -6.4, 94, 8); c.fillStyle = '#a5786a'; c.fillRect(-2, -6.9, 94, 0.9); c.fillRect(-2, -1.1, 94, 0.5);
    c.strokeStyle = 'rgba(80,74,68,.4)'; c.lineWidth = 0.05; for (let x = 0; x < 92; x += 1.2) { c.beginPath(); c.moveTo(x, -6); c.lineTo(x, 1); c.stroke(); } for (let y = -5; y < 1; y += 0.9) { c.beginPath(); c.moveTo(-2, y); c.lineTo(92, y); c.stroke(); }
    c.restore();
  });
  return [gravel, setts];
}
