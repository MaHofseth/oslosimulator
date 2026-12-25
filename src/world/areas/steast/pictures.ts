/** Pictures for the station houses in the east: small repeating ones, one sheet of panes and doors, and one of signs. All drawn here, and near-white where they are tinted. */
import * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';

type Pen = CanvasRenderingContext2D;
const canvas = (w: number, h: number, draw: (c: Pen) => void, repeat = false): THREE.CanvasTexture => {
  const e = document.createElement('canvas'); e.width = w; e.height = h; draw(e.getContext('2d')!);
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
const fill = (c: Pen, x: number, y: number, w: number, h: number, css: string): void => { c.fillStyle = css; c.fillRect(x, y, w, h); };

/** Concrete cast against boards, with streaks where water runs down. */
export const concrete = (): THREE.Texture => canvas(512, 512, (c) => {
  fill(c, 0, 0, 512, 512, '#e6e4df');
  for (let j = 0; j < 32; j++) { const v = 214 + noise(j * 3.7) * 34; fill(c, 0, j * 16, 512, 16, `rgba(${v},${v - 1},${v - 5},.8)`); fill(c, 0, j * 16, 512, 1, 'rgba(70,66,58,.2)'); }
  for (let i = 0; i < 2600; i++) { const v = Math.floor(130 + noise(i) * 120); fill(c, noise(i + 0.2) * 512, noise(i + 0.7) * 512, 2, 2, `rgba(${v},${v},${v - 6},.22)`); }
  for (let i = 0; i < 26; i++) { const x = noise(i + 9.1) * 512, h = 120 + noise(i + 4.4) * 392, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(74,70,60,.2)'); g.addColorStop(1, 'rgba(74,70,60,0)'); c.fillStyle = g; c.fillRect(x, 0, 3 + noise(i + 2.2) * 9, h); }
}, true);
/** Sheets of metal with standing seams, four across the picture. */
export const seams = (): THREE.Texture => canvas(256, 256, (c) => {
  for (let i = 0; i < 4; i++) {
    const v = 214 + noise(i * 5.3) * 26; fill(c, i * 64, 0, 64, 256, `rgb(${v},${v + 1},${v + 2})`);
    fill(c, i * 64, 0, 3, 256, '#ffffff'); fill(c, i * 64 + 3, 0, 4, 256, '#83888b'); fill(c, i * 64, 100 + i * 37, 64, 2, 'rgba(60,64,68,.35)');
  }
}, true);
/** Roofing felt, asphalt and paving from above: fine grain only. */
export const grain = (): THREE.Texture => canvas(256, 256, (c) => {
  fill(c, 0, 0, 256, 256, '#dcdcda'); for (let i = 0; i < 5200; i++) { const v = Math.floor(150 + noise(i * 1.3) * 105); fill(c, noise(i + 0.4) * 256, noise(i + 0.8) * 256, 2, 2, `rgba(${v},${v},${v},.4)`); }
}, true);
/** Wire mesh in a steel frame, 1 m square; what is between the wires is empty. */
export const mesh = (): THREE.Texture => canvas(256, 256, (c) => {
  c.clearRect(0, 0, 256, 256); c.fillStyle = '#ffffff';
  for (let i = 0; i < 20; i++) { c.fillRect(i * 12.8, 0, 3, 256); if (i % 4 === 0) c.fillRect(0, i * 12.8, 256, 4); }
}, true);

const W = 1024, cell = (x: number, y: number, w: number, h: number, H = W): Cell => [(x + 1.5) / W, 1 - (y + h - 1.5) / H, (x + w - 1.5) / W, 1 - (y + 1.5) / H];
/** Glass is bluish, which is how it is told from frames and goods as lamps come on behind it (shade/rooms.ts). */
export const PANE = { tall: cell(0, 0, 160, 512), door: cell(160, 0, 160, 512), slide: cell(320, 0, 640, 512), clere: cell(0, 512, 192, 256), ribbon: cell(192, 512, 384, 256), wide: cell(576, 512, 384, 256), slit: cell(0, 768, 128, 256), shutter: cell(128, 768, 256, 256), lift: cell(384, 768, 256, 256) } as const;
export const panes = (): THREE.Texture => canvas(W, W, (c) => {
  const pane = (x: number, y: number, w: number, h: number, hi = '#93a7b6', lo = '#3b4a56'): void => {
    const g = c.createLinearGradient(x, y, x + w * 0.5, y + h); g.addColorStop(0, hi); g.addColorStop(0.55, lo); g.addColorStop(1, '#27323a'); c.fillStyle = g; c.fillRect(x, y, w, h);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = 'rgba(205,222,236,.13)'; c.beginPath(); c.moveTo(x + w * 0.1, y); c.lineTo(x + w * 0.5, y); c.lineTo(x + w * 0.2, y + h); c.lineTo(x - w * 0.2, y + h); c.fill(); c.restore();
  };
  /** Shelves with goods in colours of no brand, low behind a shop window. */
  const goods = (x: number, y: number, w: number, h: number, seed: number): void => {
    const css = ['#b9763f', '#c9a44a', '#8f3b33', '#d8cdb2', '#6f8a4c', '#a8603f'];
    for (let j = 0; j < 4; j++) { const top = y + (j * h) / 4; fill(c, x, top + h / 4 - 5, w, 4, '#c9bfae'); for (let i = 0; i * 13 < w - 12; i++) { const n = noise(seed + j * 17 + i * 3.1), k = 14 + n * (h / 4 - 26); c.globalAlpha = 0.8; fill(c, x + 2 + i * 13, top + h / 4 - 5 - k, 10, k, css[Math.floor(noise(seed * 3 + i + j * 7) * css.length)]); c.globalAlpha = 1; } }
  };
  const DARK = '#1d2430', ALU = '#b7bab9';
  fill(c, 0, 0, 160, 512, DARK); pane(14, 14, 132, 400); goods(20, 190, 120, 220, 5); fill(c, 14, 424, 132, 74, '#2a3340');
  fill(c, 160, 0, 160, 512, DARK); pane(178, 14, 124, 484); fill(c, 288, 240, 7, 90, ALU);
  // Four sliding leaves of aluminium under the box of their motor, with the lit hall behind.
  fill(c, 320, 0, 640, 512, ALU); fill(c, 320, 60, 640, 4, '#6d7070'); fill(c, 620, 24, 40, 12, '#1a1c1e');
  for (let i = 0; i < 4; i++) { const x = 332 + i * 155; fill(c, x - 4, 70, 155, 442, '#8d9190'); pane(x + 6, 82, 131, 414, '#a2b3bd', '#46565f'); }
  for (let i = 0; i < 3; i++) { fill(c, 520 + i * 84, 96, 74, 46, '#121417'); for (let k = 0; k < 4; k++) { fill(c, 526 + i * 84, 104 + k * 9, 8, 4, '#d88b3a'); fill(c, 540 + i * 84, 104 + k * 9, 34, 3, '#cfd3d4'); } }
  fill(c, 0, 512, 192, 256, '#2c3338'); pane(12, 526, 168, 228, '#a9bac6', '#63737f');
  fill(c, 192, 512, 384, 256, '#343a3e'); for (let i = 0; i < 2; i++) pane(204 + i * 184, 524, 174, 232);
  fill(c, 576, 512, 384, 256, '#d5d6d2'); for (let i = 0; i < 2; i++) pane(588 + i * 184, 524, 174, 232, '#9db0bd', '#42525e');
  fill(c, 0, 768, 128, 256, '#6e7475'); pane(12, 780, 104, 232);
  fill(c, 128, 768, 256, 256, '#a9acab'); for (let i = 0; i < 16; i++) { fill(c, 128, 768 + i * 16, 256, 3, '#7a7e7e'); fill(c, 128, 771 + i * 16, 256, 3, '#c9cccb'); }
  fill(c, 384, 768, 256, 256, '#8c9192'); fill(c, 400, 788, 224, 236, '#c1c5c5'); fill(c, 510, 788, 4, 236, '#5a5f60'); pane(424, 820, 70, 130); pane(530, 820, 70, 130);
});

const NAMES = ['Helsfyr', 'Brynseng', 'Manglerud', 'Mortensrud', 'Oppsal', 'Bøler', 'Linderud', 'Lambertseter'] as const, H = 1024;
export type Name = (typeof NAMES)[number];
/** The sign over a way in, 6.2 times as wide as high; the T of the underground; and made-up posters. */
export const SIGN = {
  name: (n: Name): Cell => cell(0, NAMES.indexOf(n) * 84, 520, 84, H), tee: cell(540, 0, 160, 160, H), poster: [0, 1, 2].map((i) => cell(720 + i * 100, 0, 96, 144, H)),
} as const;
const letters = (c: Pen, s: string, x: number, y: number, size: number, css: string): void => { c.font = `600 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`; c.textBaseline = 'middle'; c.fillStyle = css; c.fillText(s, x, y); };
const tee = (c: Pen, x: number, y: number, r: number, css: string): void => { c.strokeStyle = css; c.lineWidth = r * 0.14; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); fill(c, x - r * 0.5, y - r * 0.5, r, r * 0.2, css); fill(c, x - r * 0.11, y - r * 0.5, r * 0.22, r * 1.1, css); };
export const signs = (): THREE.Texture => canvas(W, H, (c) => {
  NAMES.forEach((n, i) => { const y = i * 84; fill(c, 0, y, 520, 84, '#a5a8a6'); fill(c, 4, y + 4, 512, 76, '#24272b'); fill(c, 82, y + 4, 78, 76, '#e4622a'); letters(c, '#', 24, y + 44, 60, '#ffffff'); tee(c, 121, y + 42, 27, '#ffffff'); letters(c, n, 182, y + 45, 50, '#ffffff'); });
  fill(c, 540, 0, 160, 160, '#9ba0a2'); fill(c, 550, 10, 140, 140, '#d9dcdc'); tee(c, 620, 80, 50, '#24272b');
  const [a, b, d] = [['#2f7f86', '#f2d38a'], ['#e8c9d6', '#7a2f55'], ['#dfe7d2', '#3f6b3a']];
  [a, b, d].forEach(([back, ink], i) => { const x = 720 + i * 100; fill(c, x, 0, 96, 144, '#c4c6c4'); fill(c, x + 4, 4, 88, 136, back); c.fillStyle = ink; c.beginPath(); c.arc(x + 48, 56, 26 - i * 5, 0, 7); c.fill(); for (let k = 0; k < 3; k++) fill(c, x + 16, 98 + k * 12, 64 - k * 14, 6, ink); });
});
