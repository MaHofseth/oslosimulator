import type * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

const SIZE = 1024, B = 256;
/** Squares of façade, each `nx` bays wide and `ny` floors high. Panes are painted half see-through, which the material in storgata.ts reads as glass. */
export const SKIN = {
  city: [0, 0, 4, 4], bronzed: [1, 0, 4, 4], tile: [2, 0, 4, 4], metal: [3, 0, 4, 1],
  ribbon: [0, 1, 8, 4], grid: [1, 1, 2, 4], fins: [2, 1, 4, 4], podium: [3, 1, 4, 1],
  poster: [0, 2, 4, 1], steel: [1, 2, 1, 1], plates: [2, 2, 1, 1], leaded: [3, 2, 4, 2], roof: [0, 3, 1, 1], copper: [1, 3, 1, 1],
} as const;
export type Skin = keyof typeof SKIN;
/** The part of a square from bay `i0` to `i1` and floor `j0` to `j1`, counted from below. */
export function part(s: Skin, i0: number, i1: number, j0: number, j1: number): Cell {
  const [x, y, nx, ny] = SKIN[s], pad = 1.5, u = (i: number, d: number): number => (x * B + (i * B) / nx + d * pad) / SIZE, v = (j: number, d: number): number => 1 - (y * B + B - (j * B) / ny - d * pad) / SIZE;
  return [u(i0, 1), v(j0, 1), u(i1, -1), v(j1, -1)];
}

export const skins = (): THREE.CanvasTexture => canvas(SIZE, SIZE, (c) => {
  const box = (css: string, x: number, y: number, w: number, h: number): void => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  const pane = (css: string, x: number, y: number, w: number, h: number, lit = 0): void => {
    c.clearRect(x, y, w, h); c.globalAlpha = 0.5; box(css, x, y, w, h); c.globalAlpha = 1;
    if (lit) { c.globalCompositeOperation = 'source-atop'; box(`rgba(255,222,168,${lit})`, x, y, w, h); c.globalCompositeOperation = 'source-over'; }
  };
  /** Runs through the bays of a square; `x`, `y` is the upper left corner of each and `r` a number of chance. */
  const each = (s: Skin, base: string, draw: (x: number, y: number, w: number, h: number, r: number) => void): void => {
    const [X, Y, nx, ny] = SKIN[s]; box(base, X * B, Y * B, B, B);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) draw(X * B + (i * B) / nx, Y * B + (j * B) / ny, B / nx, B / ny, noise(i * 3.7 + j * 11.3 + X * 5 + Y * 29));
  };
  const pick = <T>(r: number, list: readonly T[]): T => list[Math.floor(r * list.length)];
  // Oslo City: pale mullions, blue glass that hides the floors, and darker windows.
  each('city', '#b3bcc6', (x, y, w, h, r) => { pane('#3f6da6', x + 4, y + 2, w - 5, h - 4); pane(pick(r, ['#22344a', '#2b4159', '#31506e', '#1c2b3b']), x + 4, y + 13, w - 5, h - 31, r > 0.85 ? 0.22 : 0); box('#8f9aa6', x, y + h - 2, w, 2); box('#99a4b0', x + 4, y + 13, w - 5, 1.5); });
  each('bronzed', '#6a635d', (x, y, w, h, r) => { box('#4c4641', x + 5, y + 14, w - 10, h - 30); for (const d of [0, 1]) pane(pick((r * 7 + d * 0.37) % 1, ['#54687a', '#3b4b59', '#7389a0', '#2d3841']), x + 7 + d * 26, y + 16, 24, h - 34, r > 0.8 ? 0.25 : 0); box('#7d756e', x, y, 4, h); box('#847c74', x, y + 2, w, 3); });
  each('tile', '#b9bcbc', (x, y, w, h, r) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) box(`rgba(${r > 0.5 ? '255,255,255' : '70,80,90'},${0.1 * noise(i * 5 + j + r * 90)})`, x + i * 16, y + j * 16, 16, 16); for (let i = 0; i < 4; i++) { box('rgba(84,92,100,.4)', x + i * 16, y, 1.2, h); box('rgba(84,92,100,.4)', x, y + i * 16, w, 1.2); } if (y % 256 === 0) box('#7f97b8', x, y + 2, w, 13); });
  each('metal', '#8b9196', (x, y, w, h, r) => { for (let i = 0; i < 8; i++) box('rgba(40,48,56,.28)', x + i * 8, y, 2, h); box('#5f676d', x, y + 60, w, 78); pane(r > 0.5 ? '#50677c' : '#3b5063', x + 3, y + 66, w - 5, 66); box('#a6acb0', x, y, w, 10); });
  // Gunerius: one narrow window in a white frame beside the other; the bands between are modelled.
  each('ribbon', '#dfe1de', (x, y, w, h, r) => { pane(pick(r, ['#48545d', '#5c6a73', '#39444c', '#7d8b93', '#9aa5aa']), x + 4, y + 3, w - 8, h - 7, r > 0.86 ? 0.35 : 0); });
  // The old part of The Hub: brick behind a pale frame, windows in pairs.
  each('grid', '#8e5745', (x, y, w, h, r) => {
    for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 9) box(`rgba(${noise(i + j * 7) > 0.5 ? '190,120,96' : '70,34,26'},.22)`, x + i + (j % 8 ? 4 : 0), y + j, 8, 3);
    box('#23272a', x + w * 0.2, y + 10, w * 0.62, h - 24); for (const d of [0, 1]) pane(pick((r * 5 + d * 0.43) % 1, ['#39454d', '#4a5962', '#2a3339', '#5d6b72']), x + w * (0.215 + d * 0.31), y + 12, w * 0.275, h - 28, (r * 9 + d * 0.5) % 1 > 0.8 ? 0.45 : 0);
    box('#cfc6b8', x, y, 9, h); box('#c8beb0', x, y + h - 7, w, 7);
  });
  // Its new parts: bronze fins, a narrow window beside each.
  each('fins', '#8a6b40', (x, y, w, h, r) => { const s = r > 0.5 ? 22 : 8; box('#3b2f22', x + 3, y + 5, w - 4, h - 8); box('#a5814d', x + s + 24, y + 5, 8, h - 8); pane(pick(r, ['#3a454c', '#2b343a', '#4b5860']), x + s, y + 6, 24, h - 10, r > 0.78 ? 0.45 : 0); box('#b48d55', x, y, 5, h); box('#9c7946', x, y + h - 5, w, 5); });
  each('podium', '#3c4044', (x, y, w, h, r) => { pane(pick(r, ['#4d5c66', '#3f4d57', '#5d6d77']), x + 3, y + 14, w - 6, h - 40, 0.08 + r * 0.2); for (let i = 0; i < 3; i++) { c.globalCompositeOperation = 'source-atop'; box('rgba(255,236,196,.55)', x + 12 + i * 17, y + 40 + (i % 2) * 10, 6, 6); box('rgba(24,28,32,.3)', x + 4, y + 170 + i * 18, w - 8, 3); c.globalCompositeOperation = 'source-over'; } box('#c9c1b4', x, y, w, 10); });
  // Big pictures over the shops of Oslo City: birds and flowers in bright colours, of nothing in particular.
  each('poster', '#f2f0ea', (x, y, w, h, r) => { const ink = ['#d2403a', '#2c6ba8', '#e7b23a', '#2b2b30', '#3f9a77', '#c95a93']; for (let i = 0; i < 13; i++) { const q = noise(i * 2.3 + r * 70), t = noise(i * 4.1 + r * 31); c.fillStyle = ink[Math.floor(q * 6)]; c.beginPath(); c.ellipse(x + 10 + t * (w - 20), y + 34 + noise(i + r * 9) * (h - 70), 5 + q * 11, 8 + t * 26, t * 3, 0, 7); c.fill(); } box('#6d7278', x, y, 4, h); box('#6d7278', x, y, w, 8); box('#6d7278', x, y + h - 10, w, 10); });
  each('steel', '#6f7578', (x, y, _w, h) => { for (let i = 0; i < 16; i++) { box('#b9bec0', x + i * 16 + 3, y, 5, h); box('#8e9598', x + i * 16 + 8, y, 3, h); box('#4b5154', x + i * 16 + 13, y, 3, h); } });
  each('plates', '#a4a9ac', (x, y, w) => { for (let i = 0; i < 16; i++) { box(['#f3f3f0', '#eceae4', '#f6f5f1', '#dfe3e6'][i % 4], x + 8, y + i * 16 + 2, w - 16, 12); box(['#b23a36', '#26282b', '#2c5a8e', '#26282b', '#58774a'][i % 5], x + 60 + (i % 3) * 14, y + i * 16 + 6, 100 - (i % 4) * 14, 4); } });
  // Folketeaterbygningen: shop and mezzanine windows with thin dark bars.
  each('leaded', '#24282a', (x, y, w, h, r) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) pane(pick((r + i * 0.3 + j * 0.17) % 1, ['#5b6a70', '#48555b', '#6f7d80', '#3a454a']), x + 4 + i * (w / 2 - 2), y + 5 + (j * (h - 8)) / 3, w / 2 - 6, (h - 8) / 3 - 4, r > 0.4 ? 0.3 : 0.1); });
  each('roof', '#9db4bd', (x, y, w, h) => { pane('#7f9eac', x, y, w, h); for (let i = 0; i < 16; i++) { box('#d7dde0', x + i * 16, y, 3, h); box('#c6ced2', x, y + i * 32, w, 2); } });
  each('copper', '#36423f', (x, y, w, h) => { for (let i = 0; i < 4; i++) box('rgba(120,168,150,.25)', x + i * 64, y, 3, h); for (let i = 0; i < 40; i++) box('rgba(116,170,150,.10)', x + noise(i) * w, y + noise(i + 0.5) * h * 0.6, 4, h * 0.4); });
});

const name = (x: number, y: number, w: number, h: number): { cell: Cell; wide: number } => ({ cell: [x / SIZE, 1 - (y + h) / SIZE, (x + w) / SIZE, 1 - y / SIZE], wide: w / h });
/** Where each name is among the signs, and how wide it is for its height. */
export const SIGN = { gunerius: name(0, 0, 1024, 208), folketeateret: name(0, 210, 1024, 110), osloCity: name(0, 322, 512, 110), pyramid: name(520, 322, 300, 210), parking: name(0, 434, 512, 64), hub: name(0, 500, 512, 44), upright: name(900, 324, 60, 700) };
export type Sign = keyof typeof SIGN;

export const signs = (): THREE.CanvasTexture => canvas(SIZE, SIZE, (c) => {
  const say = (s: string, font: string, css: string, x: number, y: number, w: number): void => { c.font = font; c.fillStyle = css; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText(s, x, y, w); };
  // The square letters of Gunerius as strokes: blue tubes with a pale line on either side.
  const letters: number[][][] = [
    [[80, 0, 80, 122, 8, 122], [80, 0, 0, 0, 0, 80, 80, 80]], [[0, 0, 0, 80, 80, 80, 80, 0]], [[0, 80, 0, 0, 80, 0, 80, 80]], [[80, 80, 0, 80, 0, 0, 80, 0, 80, 42, 4, 42]],
    [[0, 80, 0, 0, 52, 0]], [[0, 80, 0, 0], [0, -30, 0, -29]], [[0, 0, 0, 80, 80, 80, 80, 0]], [[80, 0, 0, 0, 0, 40, 80, 40, 80, 80, 0, 80]],
  ], wide = [80, 80, 80, 80, 52, 0, 80, 80], k = 1.2;
  c.lineJoin = c.lineCap = 'round';
  for (const [css, w] of [['#f0f3fb', 33], ['#3346c4', 25], ['#b4c1ff', 7], ['#3346c4', 2]] as const) {
    let x = 45; c.strokeStyle = css; c.lineWidth = w;
    letters.forEach((l, i) => { for (const p of l) { c.beginPath(); for (let j = 0; j < p.length; j += 2) c[j ? 'lineTo' : 'moveTo'](x + p[j] * k, 49 + p[j + 1] * k); c.stroke(); } x += (wide[i] + 34) * k; });
  }
  say('FOLKETEATERET', '800 104px Helvetica, Arial, sans-serif', '#f7f4ea', 512, 270, 1010);
  c.fillStyle = '#b1282f'; c.beginPath(); c.roundRect(2, 324, 508, 106, 26); c.fill(); say('OSLO CITY', '800 74px Helvetica, Arial, sans-serif', '#fff6f0', 256, 380, 450);
  c.strokeStyle = '#2b3a9a'; c.lineWidth = 11; c.beginPath(); for (const [a, b] of [[0.04, 0.96], [0.2, 0.72], [0.34, 0.46], [0.44, 0.2]] as const) { c.moveTo(520 + a * 300, 322 + b * 205); c.quadraticCurveTo(670, 322 + b * 205 - 26, 520 + (1 - a) * 300, 322 + b * 205); } for (const s of [-1, 1]) { c.moveTo(670 + s * 138, 518); c.lineTo(670 + s * 14, 340); c.moveTo(670 + s * 60, 496); c.lineTo(670 + s * 8, 340); } c.stroke();
  c.fillStyle = '#2f62a0'; c.fillRect(0, 434, 512, 64); say('OSLO CITY P-HUS', '700 42px Helvetica, Arial, sans-serif', '#ffffff', 256, 468, 480);
  say('CLARION HOTEL THE HUB', '600 34px Helvetica, Arial, sans-serif', '#f4efe2', 256, 523, 500);
  [...'CLARION THE HUB'].forEach((l, i) => say(l, '700 50px Helvetica, Arial, sans-serif', '#ffffff', 930, 350 + i * 46.4, 56));
});
