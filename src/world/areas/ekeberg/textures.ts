import type * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

const grey = (k: number, css = [1, 1, 1]): string => `rgb(${css.map((c) => Math.round(Math.max(0, Math.min(255, k * c)))).join(',')})`;
/** Draws something nine times, so that what sticks out on one side comes in again on the other. */
const wrapped = (size: number, x: number, y: number, r: number, draw: (x: number, y: number) => void): void => { for (const a of x < r ? [0, size] : x > size - r ? [0, -size] : [0]) for (const b of y < r ? [0, size] : y > size - r ? [0, -size] : [0]) draw(x + a, y + b); };

/** Walls of unhewn stones in pale mortar, 4.4 m square, tinted by vertex colour. */
export const rubble = (): THREE.CanvasTexture => canvas(512, 512, (c) => {
  c.fillStyle = '#a9a294'; c.fillRect(0, 0, 512, 512);
  let i = 0;
  for (let y = 0; y < 512;) {
    const h = 512 / 13; let x = -noise(y) * 40;
    for (const first = x; x < first + 512;) {
      const left = first + 512 - x, w = left < 70 ? left : 26 + noise(i * 1.7) * 42, k = 150 + noise(i * 3.1) * 85, warm = noise(i * 5.3), tone = warm > 0.8 ? [1, 0.88, 0.76] : warm > 0.5 ? [1, 0.96, 0.88] : [0.96, 0.98, 1];
      for (const dx of [0, 512]) {
        c.fillStyle = 'rgba(50,46,40,.65)'; c.beginPath(); c.ellipse(x + dx + w / 2, y + h / 2 + 2, w / 2 - 0.5, h / 2 - 1.5, 0, 0, 7); c.rect(x + dx + 5, y + 5, w - 9, h - 7); c.fill();
        c.fillStyle = grey(k, tone); c.beginPath(); c.moveTo(x + dx + 4, y + 8 + noise(i) * 6); c.lineTo(x + dx + w * 0.4, y + 2 + noise(i + 0.3) * 4); c.lineTo(x + dx + w - 4, y + 4 + noise(i + 0.5) * 6); c.lineTo(x + dx + w - 2, y + h - 8); c.lineTo(x + dx + w * 0.6, y + h - 3); c.lineTo(x + dx + 3, y + h - 5 - noise(i + 0.7) * 5); c.fill();
        c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x + dx + 6, y + 7, w - 13, 4); c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x + dx + 6, y + h - 12, w - 13, 5);
      }
      x += w; i++;
    }
    y += h;
  }
  for (let k = 0; k < 2600; k++) { c.fillStyle = k % 2 ? 'rgba(255,255,255,.10)' : 'rgba(20,18,14,.14)'; c.fillRect(noise(k + 0.1) * 512, noise(k + 0.6) * 512, 3, 2); }
}, true);

/** Upright boards with a fillet over each joint, 4.4 m wide. */
export const boards = (): THREE.CanvasTexture => canvas(512, 256, (c) => {
  for (let i = 0; i < 28; i++) { const x = (i * 512) / 28, w = 512 / 28, k = 222 + noise(i) * 24; c.fillStyle = grey(k); c.fillRect(x, 0, w, 256); c.fillStyle = 'rgba(0,0,0,.30)'; c.fillRect(x, 0, 2.2, 256); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(x + 2.2, 0, 1.6, 256); c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(x + w - 3, 0, 2, 256); }
  for (let k = 0; k < 500; k++) { c.fillStyle = 'rgba(60,40,20,.06)'; c.fillRect(noise(k + 0.2) * 512, noise(k + 0.9) * 256, 1.5, 22); }
}, true);

/** Foliage close up, 1.2 m square: many small leaves over darkness. */
export const leaves = (): THREE.CanvasTexture => canvas(256, 256, (c) => {
  c.fillStyle = '#6f7562'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const k = 112 + noise(i * 2.1) * 140 * Math.min(1, 0.35 + i / 1500), x = noise(i + 0.21) * 256, y = noise(i + 0.77) * 256, a = noise(i * 3.7) * 3.14;
    wrapped(256, x, y, 8, (p, q) => { c.fillStyle = grey(k, [0.97, 1, 0.86]); c.beginPath(); c.ellipse(p, q, 6.5, 3.2, a, 0, 7); c.fill(); });
  }
}, true);

/** Gneiss with slanting bands and cracks, 4 m square. The forest floor uses it too, where it reads as litter and moss. */
export const rock = (): THREE.CanvasTexture => canvas(512, 512, (c) => {
  c.fillStyle = '#c4c2bd'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { const y = noise(i + 0.4) * 512, x = noise(i + 0.9) * 512, k = 135 + noise(i * 1.3) * 115, l = 60 + noise(i * 2.9) * 180, h = 5 + noise(i * 4.1) * 18; c.fillStyle = grey(k, noise(i * 7) > 0.7 ? [1, 0.93, 0.84] : [1, 1, 1]); c.globalAlpha = 0.4; wrapped(512, x, y, 240, (p, q) => { c.beginPath(); c.ellipse(p, q, l / 2, h / 2, -0.28, 0, 7); c.fill(); }); }
  c.globalAlpha = 1;
  for (let i = 0; i < 4200; i++) { const k = noise(i * 1.9) > 0.5; c.fillStyle = k ? 'rgba(255,255,252,.20)' : 'rgba(30,28,26,.22)'; c.fillRect(noise(i + 0.13) * 512, noise(i + 0.57) * 512, 1.5 + noise(i) * 3, 1.5); }
  c.strokeStyle = 'rgba(38,36,34,.6)'; c.lineCap = 'round';
  for (let i = 0; i < 16; i++) { const x = noise(i + 0.31) * 512, y = noise(i + 0.83) * 512, steep = i % 3 === 0; c.lineWidth = 1 + noise(i) * 2.2; wrapped(512, x, y, 150, (p, q) => { c.beginPath(); c.moveTo(p, q); for (let k = 1; k < 5; k++) c.lineTo(p + (steep ? k * 5 : k * 32) + noise(i + k) * 16, q + (steep ? k * 34 : -k * 9) + noise(i * 2 + k) * 14); c.stroke(); }); }
}, true);

const W = 1024, H = 512, cell = (x: number, y: number, w: number, h: number): Cell => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];
export const SIGN = {
  /** 2.6 x 1.3 m of wire netting, iron railings, and pickets. */
  wire: cell(0, 1, 256, 126), iron: cell(256, 1, 256, 126), pipe: cell(512, 1, 256, 126), louvre: cell(768, 0, 256, 128),
  hospital: cell(0, 130, 512, 60), karlsborg: cell(512, 130, 400, 60), school: cell(0, 200, 256, 80), kiosk: cell(260, 200, 250, 80), ladegard: cell(520, 200, 250, 80), clock: cell(800, 200, 128, 128),
  flowers: cell(2, 300, 252, 124), gravel: cell(258, 300, 252, 124), picket: cell(0, 432, 256, 78),
};
export const signs = (): THREE.CanvasTexture => canvas(W, H, (c) => {
  // Wire netting on a frame. The wires are a little thicker than real ones, or they would vanish a few metres away.
  c.strokeStyle = 'rgba(120,126,128,.92)'; c.lineWidth = 2; c.save(); c.beginPath(); c.rect(0, 0, 256, 128); c.clip();
  for (let i = -8; i < 24; i++) { c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16 + 128, 128); c.moveTo(i * 16, 0); c.lineTo(i * 16 - 128, 128); c.stroke(); }
  c.restore(); c.fillStyle = '#7c8284'; c.fillRect(0, 1, 256, 5); c.fillRect(0, 121, 256, 4);
  c.fillStyle = '#1d1f20'; c.fillRect(256, 12, 256, 6); c.fillRect(256, 106, 256, 6); for (let i = 0; i < 16; i++) { const x = 261 + i * 16; c.fillRect(x, 4, 5, 122); c.beginPath(); c.arc(x + 2.5, 4, 4.5, 0, 7); c.fill(); }
  c.fillStyle = '#868d90'; for (const y of [2, 44, 84]) c.fillRect(512, y, 256, 9);
  c.fillStyle = '#5d6263'; c.fillRect(768, 0, 256, 128); for (let j = 0; j < 9; j++) { c.fillStyle = '#8d9394'; c.fillRect(768, j * 14.3, 256, 7); c.fillStyle = '#303435'; c.fillRect(768, j * 14.3 + 7, 256, 5); }
  // Pickets with pointed tops on two rails, in white, tinted by vertex colour.
  c.fillStyle = '#d4d1c8'; c.fillRect(0, 450, 256, 7); c.fillRect(0, 488, 256, 7); c.fillStyle = '#f4f2ec'; for (let i = 0; i < 18; i++) { const x = 2.5 + i * 14.22; c.beginPath(); c.moveTo(x, 512); c.lineTo(x, 440); c.lineTo(x + 4.5, 433); c.lineTo(x + 9, 440); c.lineTo(x + 9, 512); c.fill(); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.letterSpacing = '10px'; c.font = '700 44px Georgia, serif'; c.fillStyle = '#4e4a42'; c.fillText('OSLO HOSPITAL', 258, 162, 500);
  c.letterSpacing = '8px'; c.fillStyle = '#e9d9a8'; c.fillText('KARLSBORG', 714, 162, 390); c.letterSpacing = '0px';
  for (const [x, w, css, ink, a, b] of [[0, 256, '#f2f3f1', '#2c3a4c', 'Kongshavn', 'videregående skole'], [260, 250, '#f4ead0', '#8a2f24', 'PIZZA', '& GRILL'], [520, 250, '#e9e6dc', '#4a3c30', 'OSLO LADEGÅRD', 'Anno 1725']] as const) { c.fillStyle = css; c.fillRect(x, 200, w, 80); c.fillStyle = ink; c.font = '700 29px Georgia, serif'; c.fillText(a, x + w / 2, 226, w - 16); c.font = '400 24px Georgia, serif'; c.fillText(b, x + w / 2, 258, w - 16); }
  c.fillStyle = '#f1efe6'; c.beginPath(); c.arc(864, 264, 62, 0, 7); c.fill(); c.strokeStyle = '#26282a'; c.lineWidth = 6; c.stroke(); for (let i = 0; i < 12; i++) { c.save(); c.translate(864, 264); c.rotate((i / 12) * Math.PI * 2); c.fillStyle = '#26282a'; c.fillRect(-3, -56, 6, 14); c.restore(); }
  c.lineWidth = 7; c.beginPath(); c.moveTo(864, 264); c.lineTo(886, 238); c.moveTo(864, 264); c.lineTo(842, 226); c.stroke();
  const bloom = ['#a8383c', '#c2a846', '#c9b4c0', '#96568a', '#b8623a', '#6d589a'];
  c.fillStyle = '#3f5a2e'; c.fillRect(0, 298, 256, 128); for (let i = 0; i < 1100; i++) { c.fillStyle = i % 7 ? (i % 2 ? '#5d7d3c' : '#2f4724') : bloom[Math.floor(noise(i) * 6)]; c.beginPath(); c.arc(noise(i + 0.2) * 256, 298 + noise(i + 0.7) * 128, 2.5 + noise(i + 0.4) * 3, 0, 7); c.fill(); }
  c.fillStyle = '#b08a72'; c.fillRect(256, 298, 256, 128); for (let i = 0; i < 2200; i++) { const k = noise(i * 1.3); c.fillStyle = k > 0.66 ? 'rgba(220,190,168,.6)' : k > 0.33 ? 'rgba(130,92,72,.5)' : 'rgba(168,150,140,.6)'; c.fillRect(256 + noise(i + 0.15) * 254, 298 + noise(i + 0.65) * 126, 2, 2); }
});

/** Grass and litter under the trees, 5 m square, quiet like the ground of the map. */
export const litter = (): THREE.CanvasTexture => canvas(256, 256, (c) => {
  c.fillStyle = '#d2d2ca'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) { const x = noise(i + 0.3) * 256, y = noise(i + 0.8) * 256, r = 12 + noise(i) * 26; c.globalAlpha = 0.16; c.fillStyle = noise(i * 3) > 0.5 ? '#f2efdc' : '#8f8a70'; wrapped(256, x, y, r, (p, q) => { c.beginPath(); c.arc(p, q, r, 0, 7); c.fill(); }); }
  c.globalAlpha = 1; for (let i = 0; i < 1500; i++) { c.fillStyle = i % 3 ? 'rgba(255,255,240,.16)' : 'rgba(70,56,30,.2)'; c.fillRect(noise(i + 0.11) * 256, noise(i + 0.67) * 256, 2.5, 1.5); }
}, true);
