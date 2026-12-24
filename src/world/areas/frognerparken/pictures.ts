import * as THREE from 'three';
import { canvas } from '../karljohan/textures';
import { dice } from '../gronland/kit';

const STONE = '#cfcabd', DARK = '#6f6c66';
const speck = (c: CanvasRenderingContext2D, w: number, h: number, size: number): void => { for (let x = 0, i = 0; x < w; x += size, i++) for (let y = 0, j = 0; y < h; y += size, j++) { c.fillStyle = `rgba(${dice(i, j) > 0.5 ? '255,250,238' : '96,92,84'},${0.1 * dice(j, i)})`; c.fillRect(x, y, size, size); } };

/** The floor round the fountain: dark lines set in pale granite, winding between rings in a square net. A pattern of our own. 68 by 60 m. */
export const mosaic = (): THREE.CanvasTexture => canvas(1088, 960, (c) => {
  c.fillStyle = STONE; c.fillRect(0, 0, 1088, 960); speck(c, 1088, 960, 16); c.strokeStyle = DARK; c.lineWidth = 2.4;
  const n = 8, m = 7, a = 1088 / n, b = 960 / m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const x = i * a, y = j * b, mx = x + a / 2, my = y + b / 2; c.strokeRect(x + 5, y + 5, a - 10, b - 10);
    if ((i + j) % 2) { for (const r of [48, 35, 14]) { c.beginPath(); c.arc(mx, my, r, 0, Math.PI * 2); c.stroke(); } }
    else for (let k = 1; k < 5; k++) { const d = 5 + k * 11, open = (i * 3 + j + k) % 4; c.beginPath(); const q: [number, number][] = [[x + d, y + d], [x + a - d, y + d], [x + a - d, y + b - d], [x + d, y + b - d]]; c.moveTo(...q[open]); for (let s = 1; s < 4; s++) c.lineTo(...q[(open + s) % 4]); c.lineTo(q[open][0], q[open][1] + (q[(open + 3) % 4][1] - q[open][1]) * 0.35); c.stroke(); }
  }
});
/** Half a circle of paving at an end of the plateau: rays from the middle, and a row of rings along its edge. Its middle is in the middle of the left side. */
export const fan = (): THREE.CanvasTexture => canvas(480, 960, (c) => {
  c.fillStyle = STONE; c.fillRect(0, 0, 480, 960); speck(c, 480, 960, 16); c.strokeStyle = DARK; c.lineWidth = 2.2;
  for (let k = 1; k < 16; k++) { const t = -Math.PI / 2 + (k / 16) * Math.PI; c.beginPath(); c.moveTo(Math.cos(t) * 48, 480 + Math.sin(t) * 48); c.lineTo(Math.cos(t) * 376, 480 + Math.sin(t) * 376); c.stroke(); }
  for (const r of [48, 376, 466]) { c.beginPath(); c.arc(0, 480, r, -Math.PI / 2, Math.PI / 2); c.stroke(); }
  for (let k = 0; k < 14; k++) { const t = -Math.PI / 2 + ((k + 0.5) / 14) * Math.PI; for (const r of [38, 25, 7]) { c.beginPath(); c.arc(Math.cos(t) * 421, 480 + Math.sin(t) * 421, r, 0, Math.PI * 2); c.stroke(); } }
});
/** Falling water, white threads one can see through. */
export const falling = (): THREE.CanvasTexture => canvas(256, 128, (c) => { c.clearRect(0, 0, 256, 128); for (let i = 0; i < 150; i++) { c.strokeStyle = `rgba(255,255,255,${0.2 + dice(i, 1) * 0.5})`; c.lineWidth = 0.6 + dice(i, 2) * 2; const x = dice(i, 3) * 256, y = dice(i, 4) * 128, l = 30 + dice(i, 5) * 80; for (const o of [0, -128]) { c.beginPath(); c.moveTo(x, y + o); c.lineTo(x, y + l + o); c.stroke(); } } });
