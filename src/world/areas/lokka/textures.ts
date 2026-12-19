import type * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

const W = 1024, H = 512, ROW = 34, P = 350; // names above, pictures below
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / W, 1 - (y + h - pad) / H, (x + w - pad) / W, 1 - (y + pad) / H];

const FACE = 'Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
/** Lettering on the houses, white so that each sign can have its own colour. Plain letters, not the shops' own. */
export const NAMES = {
  'SCHOUS BRYGGERI': SERIF, JOKER: FACE, BOLIA: FACE, 'VIA FRISØR': FACE, SMASH: FACE, '7-ELEVEN': FACE, DOGMAN: SERIF, 'WAX ON! WAX OFF': FACE, 'SCHOUS PLASS': SERIF, BIBLIOTEK: SERIF,
  ARK: FACE, KAFFEBRENNERIET: SERIF, CARLINGS: FACE, 'SÆKKECENTRALEN': SERIF, 'BRØD & TOAST': SERIF, CHAIR: FACE, MANGIAMO: SERIF, 'RISTORANTE & BAR': SERIF, DIGG: FACE, 'PAULUS MENIGHETSHUS': SERIF,
  'VILLA PARADISO': SERIF, PARKTEATRET: FACE, THEKA: FACE, 'GRÜNERLØKKA': SERIF, 'FRANK WALTON': FACE, "McDONALD'S": FACE, NARVESEN: FACE, LOUD: FACE, 'EIENDOM': FACE, 'CAFÉ 33': SERIF, 'VELOURIA VINTAGE': SERIF, MEKONG: SERIF,
  OLYMPEN: SERIF, CONTRAST: FACE, 'SORIA MORIA': FACE, 'TORSHOVTEATRET': FACE, APOTEK: FACE, 
} as const;
export type Name = keyof typeof NAMES;
/** Where each name is in the atlas, and how wide it is for its height. Filled in by `decals`. */
export const SIGN = {} as Record<Name, { cell: Cell; wide: number }>;

export const DECAL = {
  rail: cell(0, P, 256, 64, 0), fence: cell(256, P, 256, 64, 0), clock: cell(512, P, 128, 128), flowers: cell(640, P, 128, 128), jet: cell(772, P, 100, 160), bars: cell(880, P, 140, 64, 0), wheel: cell(880, P + 66, 94, 94),
  heather: cell(0, P + 66, 128, 94), lattice: cell(260, P + 66, 128, 94, 0),
};

export const decals = (): THREE.CanvasTexture => canvas(W, H, (c) => {
  c.textBaseline = 'middle';
  let x = 0, y = 0;
  for (const [name, font] of Object.entries(NAMES) as [Name, string][]) {
    c.font = `${font === SERIF ? 'bold' : '800'} 26px ${font}`;
    const w = Math.ceil(c.measureText(name).width) + 8;
    if (x + w > W) { x = 0; y += ROW; }
    c.fillStyle = '#ffffff'; c.fillText(name, x + 4, y + ROW / 2 + 1);
    SIGN[name] = { cell: cell(x, y, w, ROW, 1), wide: w / ROW };
    x += w;
  }
  const line = (css: string, w: number, ...p: number[]): void => { c.strokeStyle = css; c.lineWidth = w; c.beginPath(); for (let i = 0; i < p.length; i += 4) { c.moveTo(p[i], p[i + 1]); c.lineTo(p[i + 2], p[i + 3]); } c.stroke(); };
  // The railing of Nybrua, the spiked fence of the school, and the plain bars of balconies.
  line('#23292b', 5, 0, P + 5, 256, P + 5, 0, P + 14, 256, P + 14, 0, P + 58, 256, P + 58);
  for (let i = 0; i < 16; i++) line('#23292b', 3.4, 8 + i * 16, P + 5, 8 + i * 16, P + 60);
  line('#1e2224', 5, 256, P + 16, 512, P + 16, 256, P + 54, 512, P + 54);
  for (let i = 0; i < 16; i++) line('#1e2224', i % 8 ? 3 : 7, 264 + i * 16, P + (i % 8 ? 4 : 0), 264 + i * 16, P + 64);
  line('#22272a', 5, 880, P + 4, 1020, P + 4, 880, P + 60, 1020, P + 60); for (let i = 0; i < 15; i++) line('#22272a', 2.6, 885 + i * 9.3, P + 4, 885 + i * 9.3, P + 60);
  c.fillStyle = '#e9e7df'; c.beginPath(); c.arc(576, P + 64, 61, 0, 7); c.fill(); c.strokeStyle = '#2b3236'; c.lineWidth = 6; c.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, s = Math.sin(a), o = Math.cos(a); line('#22282b', 5, 576 + s * 42, P + 64 - o * 42, 576 + s * 53, P + 64 - o * 53); }
  line('#22282b', 6, 576, P + 64, 576 + 24, P + 44, 576, P + 64, 576 - 8, P + 24);
  const bed = (x0: number, y0: number, w: number, h: number, base: string, list: string[], r: number): void => {
    c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip(); c.fillStyle = base; c.fillRect(x0, y0, w, h);
    for (let i = 0; i < 360; i++) { c.fillStyle = list[i % list.length]; c.beginPath(); c.arc(x0 + noise(i + x0) * w, y0 + noise(i + 0.5) * h, r * (0.6 + noise(i + 0.2)), 0, 7); c.fill(); }
    c.restore();
  };
  bed(640, P, 128, 128, '#3f6a30', ['#4f7d3a', '#d8455c', '#e9b93c', '#58863f', '#f0e6ee', '#b64a9c', '#4a7436'], 3.4);
  bed(0, P + 66, 128, 94, '#6a6248', ['#8d5a72', '#a8926a', '#6f7a4a', '#c9b78c', '#7a6a4c'], 3);
  // Iron lattice of the band stand, a jet of water, and the wheel of a bicycle.
  for (let i = 0; i < 9; i++) line('#e9e7dd', 4, 260 + i * 16, P + 68, 260 + i * 16, P + 158); line('#e9e7dd', 8, 260, P + 70, 388, P + 70, 260, P + 156, 388, P + 156);
  const g = c.createLinearGradient(0, P, 0, P + 160); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(0.3, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(235,244,248,.4)');
  c.fillStyle = g; c.beginPath(); c.moveTo(800, P + 158); c.quadraticCurveTo(812, P + 50, 822, P + 3); c.quadraticCurveTo(832, P + 50, 844, P + 158); c.fill();
  for (let i = 0; i < 150; i++) { const t = noise(i); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(822 + (noise(i + 0.4) - 0.5) * (10 + t * 84), P + 8 + t * 148, 2, 5); }
  c.strokeStyle = '#1d2022'; c.lineWidth = 7; c.beginPath(); c.arc(927, P + 113, 40, 0, 7); c.stroke(); for (let i = 0; i < 9; i++) { const a = i * 0.698; line('#8c9296', 1.4, 927, P + 113, 927 + Math.cos(a) * 38, P + 113 + Math.sin(a) * 38); }
});
