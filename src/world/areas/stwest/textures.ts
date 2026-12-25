import * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';

type Pen = CanvasRenderingContext2D;
const SIZE = 1024;
function canvas(size: number, draw: (c: Pen) => void, repeat = false): THREE.CanvasTexture {
  const el = document.createElement('canvas'); el.width = el.height = size; draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const cell = (x: number, y: number, w: number, h: number, pad = 1.5): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / SIZE, (x + w - pad) / SIZE, 1 - (y + pad) / SIZE];
const grey = (v: number): string => { const g = Math.round(v); return `rgb(${g},${g},${g})`; };

/** Upright boards with a narrow one over each joint, near white, 4.4 m square: 28 of them. The colour is the paint. */
export const upright = () => canvas(1024, (c) => {
  for (let i = 0; i < 28; i++) {
    const x = (i * 1024) / 28, w = 1024 / 28;
    c.fillStyle = grey(214 + noise(i) * 30); c.fillRect(x, 0, w + 1, 1024);
    c.fillStyle = 'rgba(0,0,0,.34)'; c.fillRect(x, 0, 3, 1024); c.fillRect(x + w * 0.36, 0, 4, 1024);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 3, 0, w * 0.36 - 3, 1024);
  }
  for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(0,0,0,${0.03 + noise(i + 0.4) * 0.07})`; c.fillRect(noise(i + 0.1) * 1024, noise(i + 0.7) * 1024, 1.5, 20 + noise(i) * 70); }
}, true);

/** Lying boards, near white, 4.4 m square: 22 courses with a shadow under each. */
export const lying = () => canvas(1024, (c) => {
  for (let j = 0; j < 22; j++) {
    const y = (j * 1024) / 22, h = 1024 / 22;
    c.fillStyle = grey(206 + noise(j + 0.3) * 34); c.fillRect(0, y, 1024, h + 1);
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, y, 1024, 3); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, y + h - 5, 1024, 5);
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(noise(j + 0.6) * 1024, y, 2, h);
  }
}, true);

/** Asphalt and gravel from above, near white, 4 m square: fine grit, with a few paler and darker patches. */
export const grit = () => canvas(512, (c) => {
  c.fillStyle = '#e4e3e0'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) { c.fillStyle = noise(i) > 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.05)'; const r = 20 + noise(i + 0.3) * 60; c.beginPath(); c.arc(80 + noise(i + 0.17) * 352, 80 + noise(i + 0.71) * 352, r, 0, 7); c.fill(); }
  for (let i = 0; i < 9000; i++) { const g = Math.floor(120 + noise(i) * 135); c.fillStyle = `rgba(${g},${g},${g - 3},.35)`; c.fillRect(noise(i + 0.17) * 512, noise(i + 0.71) * 512, 2, 2); }
}, true);

/** Concrete cast in lying courses of half a metre, 4 m square. It is smooth where the kits look for plain stone. */
export const concrete = () => canvas(512, (c) => {
  c.fillStyle = '#e9e8e4'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const g = Math.floor(170 + noise(i) * 85); c.fillStyle = `rgba(${g},${g},${g - 4},.3)`; c.fillRect(noise(i + 0.17) * 512, noise(i + 0.71) * 512, 4, 2); }
  for (let y = 0; y < 8; y++) {
    c.fillStyle = 'rgba(40,40,38,.34)'; c.fillRect(0, y * 64, 512, 3); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(0, y * 64 + 3, 512, 2);
    c.fillStyle = 'rgba(40,40,38,.22)'; c.fillRect(((y * 5) % 8) * 64 + 20, y * 64, 2, 64);
  }
}, true);

export const WINDOW = {
  cottage: cell(0, 0, 128, 192), arched: cell(128, 0, 128, 256), ash: cell(256, 0, 384, 192), tall: cell(640, 0, 384, 256), blind: cell(256, 192, 256, 128),
  shutter: cell(0, 256, 256, 256), dark: cell(512, 256, 128, 128), door: cell(640, 256, 128, 256), grille: cell(768, 256, 128, 128), band: cell(0, 512, 512, 192), green: cell(512, 512, 128, 224), office: cell(640, 512, 128, 128), dusk: cell(768, 512, 128, 128),
};
export const windows = () => canvas(SIZE, (c) => {
  const fill = (x: number, y: number, w: number, h: number, css: string) => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  const pane = (x: number, y: number, w: number, h: number, hi = '#8a9fad', lo = '#33424d') => { const g = c.createLinearGradient(x, y, x + w * 0.5, y + h); g.addColorStop(0, hi); g.addColorStop(0.65, lo); g.addColorStop(1, '#26313a'); c.fillStyle = g; c.fillRect(x, y, w, h); };
  // Two casements of three panes each, painted white.
  fill(0, 0, 128, 192, '#f0eee6'); for (const x of [10, 68]) for (let j = 0; j < 3; j++) pane(x, 10 + j * 59, 50, 53);
  // The round-headed ones of the house at Voksenkollen. The wall's moulding hides the corners.
  fill(128, 0, 128, 256, '#f0eee6'); for (const x of [138, 196]) for (let j = 0; j < 4; j++) pane(x, 12 + j * 61, 50, 54);
  // Frames of oiled wood in the dark walls: one broad pane and a narrow one.
  fill(256, 0, 384, 192, '#c9a25c'); pane(272, 16, 236, 160, '#9fb4c2', '#41525e'); pane(524, 16, 100, 160, '#90a5b3', '#394954');
  // Doors and panes from floor to ceiling, in dark red wood, with a curtain here and there.
  fill(640, 0, 384, 256, '#5e2226'); for (let i = 0; i < 4; i++) { pane(650 + i * 94, 12, 82, 232, '#93a8b6', '#2f3d47'); if (i % 3 === 1) fill(650 + i * 94, 12, 20, 232, 'rgba(226,220,206,.75)'); }
  // A blind let down in front of a window.
  fill(256, 192, 256, 128, '#8d9396'); for (let j = 0; j < 16; j++) fill(260, 194 + j * 8, 248, 5, j % 2 ? '#c3c8ca' : '#b4babd');
  // Rolling shutter of the store rooms, dark opening, steel door, ventilation grille.
  fill(0, 256, 256, 256, '#7f8380'); for (let j = 0; j < 20; j++) { fill(4, 260 + j * 12.6, 248, 9, '#a3a6a1'); fill(4, 269 + j * 12.6, 248, 3, '#62655f'); }
  fill(512, 256, 128, 128, '#17191b');
  fill(640, 256, 128, 256, '#3a3f43'); fill(650, 268, 108, 244, '#4a5055'); fill(738, 392, 12, 5, '#c9cdce');
  fill(768, 256, 128, 128, '#5b5f61'); for (let j = 0; j < 9; j++) fill(774, 262 + j * 14, 116, 7, '#2b2e30');
  // Green casements with small panes above, at Vinderen.
  fill(512, 512, 128, 224, '#4e6f5f'); for (const x of [521, 580]) { pane(x, 522, 51, 48, '#93a8b2', '#4a5a62'); pane(x, 580, 51, 148, '#8a9fab', '#36454e'); } fill(568, 512, 14, 224, '#43614f');
  // Offices: a pane that opens beside a fixed one, and the same behind a dark blind.
  fill(640, 512, 128, 128, '#4d565e'); pane(648, 520, 62, 112, '#9db3c2', '#3d4d59'); pane(718, 520, 42, 112, '#93a9b8', '#36454f');
  fill(768, 512, 128, 128, '#3c4248'); for (let j = 0; j < 15; j++) fill(775, 519 + j * 7.6, 114, 5, j % 2 ? '#2a2d31' : '#303439');
  // The set-back upper floor: metal frames, floor to ceiling.
  fill(0, 512, 512, 192, '#a9adae'); for (let i = 0; i < 5; i++) pane(8 + i * 101, 520, 92, 176, '#a5bac8', '#3c4d59');
});

export const DECAL = { rail: cell(0, 0, 512, 160, 0), slats: cell(512, 0, 512, 160, 0), picket: cell(0, 192, 512, 160, 0), mesh: cell(512, 192, 256, 256, 0), pergola: cell(0, 384, 512, 256, 0) };
export const decals = () => canvas(SIZE, (c) => {
  const fill = (x: number, y: number, w: number, h: number, css: string) => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  // Balcony rail of flat steel, five lying bars.
  for (let j = 0; j < 5; j++) fill(0, 6 + j * 30, 512, 8, '#6f777b'); fill(0, 0, 512, 12, '#8d9598'); for (let i = 0; i < 5; i++) fill(i * 126, 0, 8, 160, '#6f777b');
  // Fence of upright slats stained black, and one painted red with a rail behind.
  for (let i = 0; i < 32; i++) fill(512 + i * 16, 4 + (i % 3), 12.5, 156, i % 4 ? '#25272a' : '#2e3134');
  fill(512, 0, 512, 9, '#1c1e20');
  for (const y of [226, 316]) fill(0, y, 512, 11, '#5f1d18');
  for (let i = 0; i < 26; i++) { const x = i * 19.7; c.fillStyle = i % 3 ? '#8a2c25' : '#7c2620'; c.beginPath(); c.moveTo(x, 352); c.lineTo(x, 204); c.lineTo(x + 7, 193); c.lineTo(x + 14, 204); c.lineTo(x + 14, 352); c.fill(); }
  c.strokeStyle = '#7d8589'; c.lineWidth = 2; for (let i = -16; i < 16; i++) { c.beginPath(); c.moveTo(512 + i * 16, 192); c.lineTo(512 + i * 16 + 256, 448); c.moveTo(512 + i * 16 + 256, 192); c.lineTo(512 + i * 16, 448); c.stroke(); }
});
