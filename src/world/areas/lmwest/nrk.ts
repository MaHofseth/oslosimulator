import type { Cell, Face, Spot } from '../../landmarks/builder';
import { PLAIN, face, walls, type Plan } from '../../jernbanetorget/kit';
import { disc } from '../stortorvet/kit';
import { Landmark } from './kit';
import { NRK } from './plan';

/**
 * Kringkastingshuset at Marienlyst (Nils Holter, 1938-50): long blocks clad in pale slabs round three courts, with a lower one between the two
 * ends towards the park, and on the corner of the western end the great clock over a loggia. The outline is OpenStreetMap's and every height the
 * survey's. The south side is from photographs; the other sides are taken to have the same windows in the same rows.
 */
const G = NRK.ground, DEEP = G - 2.5, TOP = 85, PALE = '#d9d6cd', JOINT = '#b3afa5', FRAME = '#6d4c41', RIM = '#c6c2b8', ROOF = '#8f8f8b', INNER = '#c2beb4', DARK = '#3c3f42';
const PANE: Cell = [0.65, 0.775, 0.73, 0.9];
/** Sills of the storeys of the high blocks and of the low one, over the ground. */
const HIGH = [1.6, 5, 8, 11.3, 14.6] as const, LOWER = [1.3, 4.6, 7.8, 11] as const;

/** A wall of slabs with their joints, and windows in rows: every `step` metres from x0 to x1, in the storeys given. */
function slabs(m: Landmark, f: Face, top: number, sills: readonly number[], step = 2.9, x0 = 1, x1 = f.len - 1, w = 1.5): void {
  m.panel('stone', f, 0, f.len, DEEP, top, 0, PALE, 1, PLAIN); for (let h = 1.7; h < top - G - 0.6; h += 1.68) m.panel('stone', f, 0, f.len, G + h, G + h + 0.04, 0.015, JOINT, 1, PLAIN);
  for (let x = 1.45; x < f.len - 0.5; x += 2.9) m.panel('stone', f, x, x + 0.035, G, top, 0.012, JOINT, 1.04, PLAIN);
  m.bar(f, 0, f.len, top - 0.02, top + 0.12, -0.3, 0.05, RIM); const n = Math.max(0, Math.floor((x1 - x0) / step)), o = (x1 - x0 - n * step) / 2;
  for (const [i, s] of sills.entries()) for (let j = 0; j < n; j++) window(m, f, x0 + o + (j + 0.5) * step, w, G + s, G + s + 1.28, (j * 5 + i * 3) % 4);
}
function window(m: Landmark, f: Face, x: number, w: number, y0: number, y1: number, tone: number): void {
  m.panel('stone', f, x - w / 2 - 0.07, x + w / 2 + 0.07, y0 - 0.07, y1 + 0.07, 0.03, FRAME, 1, PLAIN); m.panel('glass', f, x - w / 2, x + w / 2, y0, y1, 0.05, '#ffffff', 0.86 + tone * 0.045, PANE);
}

export function nrk(): Landmark {
  const m = new Landmark();
  west(m);
  // The eastern block, shorter towards the park, with an open ground floor on pillars at its end.
  const e = face([78.1, 7], [90.8, 7]); slabs(m, e, 84.6, HIGH.slice(1), 2.9, 0.5, 12.2); portico(m, e, 1.2, 11.5, 4);
  slabs(m, face([90.8, 7], [90.8, 103]), 84.6, HIGH); slabs(m, face([78.1, 22.6], [78.1, 7]), 84.6, HIGH.slice(1)); slabs(m, face([78, 86], [78, 35.1]), 84.6, HIGH.slice(2));
  for (const [f, y] of [[face([78.1, 35.1], [78.1, 22.6]), 84.6], [face([39.7, 35.15], [51.4, 35.15]), 84.4]] as const) slabs(m, f, y, HIGH.slice(4)); // over the low roof
  // The northern one, the one down the middle, and the low one towards the park, which has a floor less.
  slabs(m, face([90.8, 103], [0, 103]), 84.7, HIGH); slabs(m, face([14.9, 85.4], [39.7, 85.4]), 84.7, HIGH); slabs(m, face([51.4, 86], [78, 86]), 84.7, HIGH.slice(3));
  slabs(m, face([39.7, 85.4], [39.7, 35.2]), 84.4, HIGH); slabs(m, face([51.4, 35.1], [51.4, 86]), 84.4, HIGH.slice(3));
  slabs(m, face([14.8, 22.6], [78.1, 22.6]), 80.2, LOWER, 2.35, 1, 56.5, 1.2); slabs(m, face([39.7, 35.1], [14.9, 35.1]), 80.2, LOWER, 2.35, 1, 23.8, 1.2); slabs(m, face([78, 35.1], [51.4, 35.1]), 80.2, LOWER.slice(3), 2.35, 1, 25, 1.2);
  const flat = (p: Plan, y: number): void => m.cap(p, y, ROOF), box = (u0: number, v0: number, u1: number, v1: number, y0: number, y: number, css = INNER): void => { for (const f of walls([[u0, v0], [u1, v0], [u1, v1], [u0, v1]])) { m.panel('stone', f, 0, f.len, y0, y, 0, css, 1, PLAIN); m.bar(f, 0, f.len, y - 0.15, y + 0.05, 0, 0.12, RIM); } flat([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], y); };
  flat([[78.1, 7], [90.8, 7], [90.8, 86], [78.1, 86]], 84.55); flat([[0, 85.4], [90.8, 85.4], [90.8, 103], [0, 103]], 84.65); flat([[39.7, 35.1], [51.4, 35.1], [51.4, 86], [39.7, 86]], 84.35); flat([[14.8, 22.6], [78.1, 22.6], [78.1, 35.1], [14.8, 35.1]], 80.15);
  // Set back on the roofs: a storey more, and rooms for machines.
  box(9.5, 87.5, 87, 96.5, 84.5, 86.9); box(82.5, 14, 88, 85, 84.4, 86.1); box(42.6, 47, 49.2, 88, 84.2, 87.3); box(30, 24.5, 44, 31.5, 80, 81.4); for (let u = 13; u < 85; u += 3.1) window(m, face([9.5, 87.5], [87, 87.5]), u - 9.5, 2, 85, 86.3, u % 3);
  // The studios in the courts: windowless and low.
  box(51.5, 57.8, 78, 85.9, DEEP, 75.5); box(51.5, 41.7, 69.6, 57.8, DEEP, 75.4); box(56.8, 35.1, 71, 41.7, DEEP, 79.9); box(24, 44, 31, 71, DEEP, 72.5);
  porch(m);
  for (const [u, v, h] of [[7.4, 12, 6.5], [84.4, 20, 5], [46, 60, 4]]) m.post(u, v, 85, 86 + h, 0.07, '#e6e6e2', 6);
  for (const r of [[0, 0, 14.8, 103], [78.1, 7, 90.8, 103], [14.8, 85.4, 78.1, 103], [39.7, 35.1, 51.4, 85.4]] as const) m.block([...r], DEEP, 85); m.block([14.8, 22.6, 78.1, 35.1], DEEP, 80); m.block([51.4, 35.1, 78.1, 85.4], DEEP, 75.5);
  return m;
}

/** An end that stands on pillars: the ground floor lies in the shade behind them, all of glass. */
function portico(m: Landmark, f: Face, x0: number, x1: number, n: number): void {
  const deep = 0.02; m.panel('stone', f, x0, x1, G - 0.3, G + 3.5, deep, DARK, 1, PLAIN); const w = (x1 - x0) / (n - 1);
  for (let i = 0; i + 1 < n; i++) { const k = 3; for (let j = 0; j < k; j++) m.panel('glass', f, x0 + i * w + 0.35 + (j * (w - 0.7)) / k, x0 + i * w + 0.29 + ((j + 1) * (w - 0.7)) / k, G + 0.15, G + 3.1, 0.05, '#ffffff', 0.8, PANE); }
  for (let i = 0; i < n; i++) m.bar(f, x0 + i * w - 0.25, x0 + i * w + 0.25, DEEP, G + 3.5, 0, 0.14, PALE); m.bar(f, x0 - 0.3, x1 + 0.3, G - 0.5, G + 0.12, 0, 1.6, RIM);
}

function west(m: Landmark): void {
  const f = face([0, 0], [14.8, 0]), [a, b, y0, y1] = [2.9, 12.5, G + 13.4, G + 16.4];
  // The end towards the park: pillars, three rows of four windows, the loggia, and the clock on the corner of the roof.
  m.wall('stone', f, 0, f.len, DEEP, TOP, PALE, [{ x: (a + b) / 2, w: b - a, y0, y1, depth: 2.2, arch: false, fill: [...PANE] }]);
  for (let h = 1.7; h < 18.6; h += 1.68) for (const [p, q] of h > 13 && h < 16.5 ? [[0, a], [b, f.len]] : [[0, f.len]]) m.panel('stone', f, p, q, G + h, G + h + 0.04, 0.015, JOINT, 1, PLAIN);
  m.bar(f, 0, f.len, TOP - 0.02, TOP + 0.12, -0.3, 0.05, RIM); portico(m, f, 2.3, 12.7, 4);
  for (const [i, s] of [5, 8.1, 11.4].entries()) for (const [j, x] of [3.75, 6.4, 9.1, 11.75].entries()) window(m, f, x, 1.55, G + s, G + s + 1.3, (j * 5 + i * 3) % 4);
  for (const x of [5.2, 10.3]) m.bar(f, x - 0.2, x + 0.2, y0, y1, -0.5, -0.05, PALE); m.bar(f, 5.4, 10.1, y0 + 0.95, y0 + 1, -0.12, -0.07, DARK); for (let x = 5.5; x < 10.1; x += 0.3) m.bar(f, x, x + 0.03, y0, y0 + 0.95, -0.11, -0.08, DARK);
  clock(m, f, 11.75, G + 17.95, 1.5);
  slabs(m, face([14.8, 0], [14.8, 22.6]), TOP, HIGH.slice(1)); slabs(m, face([14.8, 22.6], [14.8, 35.1]), TOP, HIGH.slice(4)); slabs(m, face([14.8, 35.1], [14.8, 85.4]), TOP, HIGH);
  // The long side to the west is nearly blank by the park: a group of small windows high up and some at the ground.
  const w = face([0, 103], [0, 0]); slabs(m, w, TOP, HIGH, 2.9, 1, 58); for (let j = 0; j < 4; j++) for (const h of [11.6, 13.1, 14.6]) window(m, w, 80 + j * 1.35, 0.8, G + h, G + h + 0.95, (j + h) % 4); for (let j = 0; j < 5; j++) window(m, w, 63 + j * 2.9, 1.5, G + 1.6, G + 2.9, j % 4);
  m.cap([[0, 0], [14.8, 0], [14.8, 85.4], [0, 85.4]], TOP - 0.05, ROOF);
  for (const [u0, v0, u1, v1, y] of [[4.8, 26, 12.4, 57, 87.4], [3.7, 57, 13.2, 85, 89.1]]) { const p: Plan = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; for (const g of walls(p)) { m.panel('stone', g, 0, g.len, TOP - 0.1, y, 0, INNER, 1, PLAIN); m.bar(g, 0, g.len, y - 0.15, y + 0.05, 0, 0.12, RIM); } m.cap(p, y, ROOF); }
}

/** The clock: a pale face in a dark ring that stands a little over the edge of the roof, lit after dark. */
function clock(m: Landmark, f: Face, x: number, y: number, r: number): void {
  m.shape('stone', f, disc(x, y, r, 32), 0.42, DARK); m.shape('brick', f, disc(x, y, r - 0.11, 32), 0.45, '#e9e7dc'); const back = face([f.u + f.du * f.len, f.v + f.dv * f.len], [f.u, f.v]); m.shape('stone', back, disc(f.len - x, y, r, 32), 0.05, DARK);
  const ring = disc(x, y, r, 32); ring.forEach((p, i) => { const q = ring[(i + 1) % 32]; m.quad('stone', m.at(f, p[0], p[1], 0.42), m.at(f, p[0], p[1], -0.05), m.at(f, q[0], q[1], -0.05), m.at(f, q[0], q[1], 0.42), DARK, PLAIN); });
  /** A bar on the face from r0 to r1, `t` parts of a turn after twelve. */
  const hand = (t: number, r0: number, r1: number, w: number, out: number): void => { const s = Math.sin(t * Math.PI * 2), c = Math.cos(t * Math.PI * 2), p = (q: number, e: number): Spot => [x + s * q + c * e, y + c * q - s * e]; m.shape('stone', f, [p(r0, w / 2), p(r1, w / 2), p(r1, -w / 2), p(r0, -w / 2)], out, '#1f2123'); };
  for (let i = 0; i < 12; i++) hand(i / 12, i % 3 ? r - 0.42 : r - 0.52, r - 0.2, i % 3 ? 0.07 : 0.12, 0.47); hand((10 + 9 / 60) / 12, -0.18, r * 0.55, 0.13, 0.49); hand(9 / 60, -0.22, r * 0.82, 0.09, 0.51);
}

/** The way in, in the corner between the low block and the eastern one. */
function porch(m: Landmark): void {
  const p: Plan = [[70.9, 11.1], [78.1, 11.1], [78.1, 22.6], [70.9, 22.6]], y = G + 4.8;
  for (const [i, f] of walls(p).entries()) { if (i === 1 || i === 2) continue; m.panel('stone', f, 0, f.len, DEEP, y, 0, PALE, 0.96, PLAIN); const n = Math.floor(f.len / 1.5); for (let j = 0; j < n; j++) { const x = ((j + 0.5) / n) * f.len; m.panel('glass', f, x - 0.62, x + 0.62, G + 0.2, G + 3.4, 0.04, '#ffffff', 0.9, PANE); } m.bar(f, -0.4, f.len + 0.4, y - 0.35, y, 0, 0.9, RIM); }
  m.cap(p, y, ROOF); m.block([70.9, 11.1, 78.1, 22.6], DEEP, y);
}
