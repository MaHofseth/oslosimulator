import * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

const W = 1024, H = 512, ROW = 40;
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / W, 1 - (y + h - pad) / H, (x + w - pad) / W, 1 - (y + pad) / H];

/** Lettering, white so that each sign has its own colour. Shops only say what they sell: who they really are changes too often. */
export const NAMES = ['SOMMERRO', 'APOTEK', 'BAKERI', 'BLOMSTER', 'KAFÉ', 'ANTIKVITETER', 'FRISØR', 'GALLERI', 'OPTIKER', 'VINBAR', 'INTERIØR', 'RENSERI', 'KOLONIAL', 'BOKHANDEL', 'GULLSMED', 'RESTAURANT', 'SKOMAKER'] as const;
export type Name = (typeof NAMES)[number];
/** Where each name is in the atlas, and how wide it is for its height. Filled in by `decals`. */
export const SIGN = {} as Record<Name, { cell: Cell; wide: number }>;

const TOP = 128; // names above, pictures below
export const DECAL = {
  /** Railings: wrought iron with scrolls for balconies, plain bars for gardens. */
  rail: cell(0, TOP, 256, 96, 0), bars: cell(256, TOP, 256, 128, 0),
  jet: cell(512, TOP, 96, 128), spray: cell(608, TOP, 160, 128), roses: cell(0, TOP + 128, 256, 64, 0), mesh: cell(256, TOP + 128, 64, 256, 0), number: cell(320, TOP + 128, 64, 64),
  /** The lamps on the bridge in the park: an opal lantern in an iron cage. */
  lamp: cell(384, TOP + 128, 96, 160),
};

export const decals = (): THREE.CanvasTexture => canvas(W, H, (c) => {
  c.textBaseline = 'middle'; c.font = '600 30px Georgia, "Times New Roman", serif'; c.fillStyle = '#ffffff';
  let x = 0, y = 0;
  for (const name of NAMES) {
    const w = Math.ceil(c.measureText(name).width) + 8;
    if (x + w > W) { x = 0; y += ROW; }
    c.fillText(name, x + 4, y + ROW / 2 + 1); SIGN[name] = { cell: cell(x, y, w, ROW, 1), wide: w / ROW }; x += w;
  }
  const line = (w: number, ...p: number[]): void => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const ring = (cx: number, cy: number, r: number, a = 0, b = 7): void => { c.beginPath(); c.arc(cx, cy, r, a, b); c.stroke(); };
  c.strokeStyle = '#1d2022';
  line(9, 0, TOP + 6, 256, TOP + 6); line(5, 0, TOP + 26, 256, TOP + 26); line(7, 0, TOP + 89, 256, TOP + 89);
  for (let i = 0; i < 8; i++) { const q = i * 32 + 16; line(4, q, TOP + 4, q, TOP + 90); c.lineWidth = 3.5; ring(q - 8, TOP + 46, 8); ring(q + 8, TOP + 46, 8); ring(q - 8, TOP + 70, 8, 3, 8); ring(q + 8, TOP + 70, 8, 1.4, 6.4); ring(q, TOP + 16, 7); }
  line(7, 256, TOP + 22, 512, TOP + 22); line(7, 256, TOP + 112, 512, TOP + 112);
  for (let i = 0; i < 16; i++) { const q = 264 + i * 16; line(4.5, q, TOP + 8, q, TOP + 126); c.fillStyle = '#1d2022'; c.beginPath(); c.moveTo(q - 5, TOP + 12); c.lineTo(q, TOP); c.lineTo(q + 5, TOP + 12); c.fill(); }
  // Water: a low bubbling jet, and the veil that falls from a bowl.
  for (let i = 0; i < 900; i++) { const t = noise(i), a = noise(i + 0.4) - 0.5, up = 1 - t; c.fillStyle = `rgba(255,255,255,${0.2 + noise(i + 0.8) * 0.45})`; c.beginPath(); c.arc(560 + a * (10 + Math.sin(Math.min(1, up * 1.25 + 0.1) * Math.PI) * 30 + t * 14) + (i % 5 ? 0 : a * 40 * t), TOP + 10 + t * 114, 1 + noise(i + 0.6) * 2.4, 0, 7); c.fill(); }
  for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(240,247,250,${0.12 + noise(i) * 0.4})`; c.fillRect(610 + noise(i + 0.3) * 154, TOP + noise(i + 0.6) * 60, 1.5 + noise(i + 0.9) * 2, 40 + noise(i + 0.2) * 60); }
  // Beds of roses.
  c.fillStyle = '#40602f'; c.fillRect(0, TOP + 128, 256, 64);
  for (let i = 0; i < 520; i++) { c.fillStyle = i % 3 ? ['#c8283a', '#e04a55', '#f0d9de', '#b01e3c'][i % 4] : ['#4f7a38', '#34522a'][i % 2]; c.beginPath(); c.arc(noise(i) * 256, TOP + 130 + noise(i + 0.5) * 60, 2 + noise(i + 0.2) * 3, 0, 7); c.fill(); }
  // The lattice of the mast in the middle of Solli plass.
  c.strokeStyle = '#70777a'; for (const q of [259, 317]) line(6, q, TOP + 128, q, TOP + 384); for (let i = 0; i < 8; i++) { const t = TOP + 128 + i * 32; line(4, 258, t, 318, t + 32); line(4, 318, t, 258, t + 32); }
  c.fillStyle = '#1b3f8f'; c.fillRect(322, TOP + 130, 60, 60); c.fillStyle = '#ffffff'; c.font = '700 34px Helvetica, Arial, sans-serif'; c.textAlign = 'center'; c.fillText('1', 352, TOP + 162);
  const g = c.createLinearGradient(0, TOP + 128, 0, TOP + 288); g.addColorStop(0, '#fffdf4'); g.addColorStop(1, '#efe6cd'); c.fillStyle = g; c.beginPath(); c.moveTo(396, TOP + 140); c.lineTo(468, TOP + 140); c.lineTo(456, TOP + 276); c.lineTo(408, TOP + 276); c.fill();
  c.strokeStyle = '#1d2022'; line(8, 390, TOP + 136, 474, TOP + 136, 458, TOP + 280, 406, TOP + 280, 390, TOP + 136); line(4, 418, TOP + 136, 424, TOP + 280); line(4, 446, TOP + 136, 440, TOP + 280); line(4, 396, TOP + 190, 468, TOP + 190);
});
