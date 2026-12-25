import * as THREE from 'three';
import type { Cell } from '../../landmarks/builder';

type Pen = CanvasRenderingContext2D;
const SIZE = 1024;
function canvas(draw: (c: Pen) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas'); el.width = el.height = SIZE; draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const cell = (x: number, y: number, w: number, h: number, pad = 1.5): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / SIZE, (x + w - pad) / SIZE, 1 - (y + pad) / SIZE];

/** Windows and doors of these buildings. The glass is bluish and nothing else is, as that is what is lit at night (shade/rooms.ts). */
export const PANE = {
  /** Tollboden: two lights under a wide one, and the same with a dark panel at the foot. */
  toll: cell(0, 0, 160, 320), panel: cell(160, 0, 160, 400), wide: cell(320, 0, 256, 320),
  /** Havnelageret: small ones of nine panes in the shadow of the wall, the tall strips of the bays, and the glazed front below. */
  nine: cell(576, 0, 160, 208), strip: cell(736, 0, 128, 512), front: cell(320, 320, 256, 192),
  /** Churches: two lights and three lights under tracery, one light, and a round one. */
  two: cell(0, 512, 160, 512), three: cell(160, 512, 256, 512), one: cell(416, 512, 96, 384), rose: cell(416, 896, 128, 128),
  oak: cell(544, 512, 192, 320), dark: cell(864, 0, 128, 128), sky: cell(864, 128, 128, 128),
  /** The silo: two casements in a recess, and a small one. */
  room: cell(736, 512, 160, 160), slit: cell(896, 512, 96, 192),
  /** A storey of a glass front. */
  curtain: cell(864, 256, 128, 256),
  /** The hotel: a window over a window with a grey panel between, two lights wide, and a low one of five lights. */
  pair: cell(930, 706, 92, 252), ribbon: cell(544, 838, 192, 52),
  /** The supreme court: brown wood, four lights and two over them, and the great door. */
  brown: cell(576, 208, 160, 300), gate: cell(736, 672, 192, 352),
};

export const windows = (): THREE.Texture => canvas((c) => {
  const fill = (x: number, y: number, w: number, h: number, css: string): void => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  const pane = (x: number, y: number, w: number, h: number, hi = '#7f95a6', lo = '#2f3c47'): void => { const g = c.createLinearGradient(x, y, x + w * 0.4, y + h); g.addColorStop(0, hi); g.addColorStop(0.55, lo); g.addColorStop(1, '#1f2830'); fill(x, y, w, h, '#1f2830'); c.fillStyle = g; c.fillRect(x, y, w, h); };
  /** The shadow the wall throws on a window that sits back in it. */
  const shade = (x: number, y: number, w: number, h: number, t = 14): void => { fill(x, y, w, t, 'rgba(12,12,14,.55)'); fill(x, y, t * 0.7, h, 'rgba(12,12,14,.4)'); };
  const FRAME = '#4b453d';
  const lights = (x: number, y: number, w: number, h: number, n: number, foot = 0): void => {
    fill(x, y, w, h, FRAME); const top = (h - foot) * 0.27, each = (w - 12) / n;
    for (let i = 0; i < n; i++) { pane(x + 12 + i * each, y + 12, each - 12, top - 12); pane(x + 12 + i * each, y + top + 10, each - 12, h - foot - top - 22); }
    if (foot) { fill(x + 10, y + h - foot, w - 20, foot - 10, '#26262a'); fill(x + 18, y + h - foot + 8, w - 36, foot - 26, '#34343a'); }
    shade(x, y, w, h);
  };
  lights(0, 0, 160, 320, 2); lights(160, 0, 160, 400, 2, 80); lights(320, 0, 256, 320, 3);
  // Nine panes in dark green frames.
  fill(576, 0, 160, 208, '#39463f'); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) pane(585 + i * 49, 9 + j * 64, 43, 58, '#8ba0ae', '#36444f'); shade(576, 0, 160, 208, 12);
  fill(576, 208, 160, 304, '#7c4d2a'); for (let i = 0; i < 2; i++) { pane(586 + i * 73, 218, 66, 78, '#8ba0b2', '#3a4b59'); pane(586 + i * 73, 306, 66, 196); } fill(576, 298, 160, 8, '#8f5c34'); shade(576, 208, 160, 304, 12);
  // A strip of glass over many floors: three lights, with a dark band at each floor.
  fill(736, 0, 128, 512, '#22282a'); for (let j = 0; j < 7; j++) for (let i = 0; i < 3; i++) { pane(742 + i * 40, 4 + j * 73, 36, 50, '#66798a', '#202b34'); fill(742 + i * 40, 56 + j * 73, 36, 17, '#2b3031'); }
  fill(320, 320, 256, 192, '#2b2e2d'); for (let i = 0; i < 4; i++) { pane(326 + i * 63, 326, 56, 38, '#6d8190', '#36454f'); pane(326 + i * 63, 370, 56, 138, '#718696', '#27323b'); }

  // Church windows: leaded glass, nearly black by day, between bars of stone or painted wood.
  const lead = (x: number, y: number, w: number, h: number, bar: string): void => { pane(x, y, w, h, '#5b6c7a', '#28333d'); c.strokeStyle = bar; c.lineWidth = 1.6; for (let j = 12; j < h; j += 13) { c.beginPath(); c.moveTo(x, y + j); c.lineTo(x + w, y + j); c.stroke(); } for (let i = 13; i < w; i += 13) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i, y + h); c.stroke(); } };
  const tracery = (x: number, y: number, w: number, h: number, n: number, css: string): void => {
    lead(x, y, w, h, 'rgba(130,134,128,.45)'); const spring = y + w * 0.866, each = w / n; c.strokeStyle = css; c.lineWidth = 7;
    for (let i = 1; i < n; i++) { c.beginPath(); c.moveTo(x + i * each, y + h); c.lineTo(x + i * each, spring); c.stroke(); }
    for (let i = 0; i < n; i++) { const m = x + (i + 0.5) * each; c.beginPath(); c.moveTo(m - each / 2, spring); c.quadraticCurveTo(m - each * 0.4, spring - each * 0.6, m, spring - each * 0.9); c.quadraticCurveTo(m + each * 0.4, spring - each * 0.6, m + each / 2, spring); c.stroke(); }
    c.beginPath(); c.arc(x + w / 2, y + w * 0.42, w * 0.17, 0, 7); c.stroke(); c.lineWidth = 9; c.strokeRect(x + 3, y + 3, w - 6, h - 3);
    for (const k of [0.42, 0.7]) { c.lineWidth = 5; c.beginPath(); c.moveTo(x, y + h * k); c.lineTo(x + w, y + h * k); c.stroke(); }
  };
  tracery(0, 512, 160, 512, 2, '#8a7566'); tracery(160, 512, 256, 512, 3, '#6f6a62'); lead(416, 512, 96, 384, 'rgba(130,134,128,.45)'); c.strokeStyle = '#6b5a4e'; c.lineWidth = 8; c.strokeRect(419, 515, 90, 378);
  fill(416, 896, 128, 128, '#6b5a4e'); lead(424, 904, 112, 112, 'rgba(130,134,128,.5)'); c.strokeStyle = '#8a7566'; c.lineWidth = 6; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c.beginPath(); c.arc(480 + Math.cos(a) * 32, 960 + Math.sin(a) * 32, 16, 0, 7); c.stroke(); }
  // A church door of oak boards with long iron hinges.
  fill(544, 512, 192, 320, '#6a4a2e'); for (let i = 0; i < 12; i++) fill(544 + i * 16, 512, 2, 320, '#3c2a1b'); fill(637, 512, 6, 320, '#2a1d13'); for (const y of [610, 700, 790]) { fill(550, y, 74, 8, '#241d18'); fill(656, y, 74, 8, '#241d18'); }
  pane(864, 256, 128, 256, '#a9c4d3', '#5d7c8c'); fill(864, 256, 128, 22, '#d5dcde'); fill(864, 440, 128, 6, '#b9c4c8'); fill(872, 446, 112, 60, 'rgba(210,222,228,.35)');
  fill(864, 0, 128, 128, '#1b1d20'); fill(864, 128, 128, 128, '#6a7074'); pane(872, 136, 112, 112, '#b3c6d4', '#5d717f');

  fill(736, 512, 160, 160, '#5d656b'); for (const x of [746, 820]) pane(x, 524, 66, 140, '#8ea6b8', '#33424e'); shade(736, 512, 160, 160, 10); fill(736, 652, 160, 6, '#a9b0b4');
  fill(736, 672, 192, 352, '#53301d'); pane(752, 684, 160, 96, '#71808c', '#2c363f'); fill(828, 676, 8, 104, '#53301d'); for (const x of [752, 836]) for (const [y, h] of [[800, 90], [900, 110]]) { fill(x, y, 76, h, '#6d4127'); fill(x + 10, y + 10, 56, h - 20, '#5d3520'); }
  fill(928, 704, 96, 256, '#8d8d86'); fill(934, 798, 84, 68, '#adada6'); fill(975, 798, 2, 68, '#8d8d86'); for (const y of [710, 870]) for (const x of [934, 978]) pane(x, y, 40, 82, '#8ba2b1', '#33434d'); shade(928, 704, 96, 256, 10);
  fill(544, 834, 192, 60, '#8d8d86'); for (let i = 0; i < 5; i++) pane(548 + i * 38, 842, 34, 44, '#8ba2b1', '#33434d'); shade(544, 834, 192, 60, 8);
  fill(896, 512, 96, 192, '#4d5459'); pane(904, 520, 80, 176, '#8398a8', '#2d3a45');
});

/** Lettering, a clock and ironwork. */
export const MARK = { name: cell(0, 0, 640, 80), dial: cell(640, 0, 256, 256), rail: cell(0, 128, 256, 96), frieze: cell(0, 256, 512, 64), clockRed: cell(640, 256, 256, 256), ear: cell(0, 384, 256, 512), boler: cell(256, 384, 384, 64), okern: cell(256, 448, 384, 64) };
export const decals = (): THREE.Texture => canvas((c) => {
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 60px Georgia, serif'; c.letterSpacing = '12px'; c.fillStyle = '#4b4037'; c.fillText('TOLDKAMMER', 322, 42, 620); c.letterSpacing = '0px';
  const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (const [y, rim] of [[128, '#24282a'], [384, '#6b4236']] as const) { // both at ten past ten
    c.save(); c.translate(768, y); for (const [r, css] of [[126, rim], [114, '#e9e8e2'], [66, rim], [63, '#e9e8e2']] as const) { c.fillStyle = css; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
    c.fillStyle = '#22211f'; c.font = '700 30px Georgia, serif'; ROMAN.forEach((n, i) => { c.save(); c.rotate((i / 12) * Math.PI * 2); c.translate(0, -90); c.fillText(n, 0, 0); c.restore(); });
    for (const [turn, len, w] of [[1 / 6, 100, 10], [(10 + 1 / 6) / 12, 64, 14]]) { c.save(); c.rotate(turn * Math.PI * 2); c.fillRect(-w / 2, -len, w, len + 18); c.restore(); }
    c.restore();
  }
  // Two ears of wheat, 5.6 m wide and 11 m high: yellow grains in the white at the top, white leaves on the yellow below.
  c.save(); c.beginPath(); c.rect(0, 384, 256, 512); c.clip(); c.lineCap = 'round';
  for (const x of [64, 192]) {
    c.strokeStyle = '#dcc68a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 388); c.lineTo(x, 470); c.stroke();
    c.fillStyle = '#f0d694'; c.beginPath(); c.moveTo(x, 456); c.quadraticCurveTo(x + 40, 520, x + 22, 552); c.quadraticCurveTo(x, 574, x - 22, 552); c.quadraticCurveTo(x - 40, 520, x, 456); c.fill();
    c.strokeStyle = '#f6f7f4'; c.lineWidth = 7; c.beginPath(); c.moveTo(x - 30, 536); c.quadraticCurveTo(x - 22, 570, x, 580); c.quadraticCurveTo(x + 22, 570, x + 30, 536); c.moveTo(x, 580); c.lineTo(x, 880); c.stroke();
    for (const y of [640, 720, 800, 880]) { c.beginPath(); c.moveTo(x - 64, y - 52); c.quadraticCurveTo(x - 54, y - 10, x, y); c.quadraticCurveTo(x + 54, y - 10, x + 64, y - 52); c.stroke(); }
  }
  c.restore();
  c.fillStyle = '#9a7a5c'; c.font = '600 44px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BØLER  KIRKE', 448, 418, 370); c.fillStyle = '#2b3f92'; c.font = '700 46px Arial, sans-serif'; c.fillText('ØKERNSENTERET', 448, 482, 374);
  c.strokeStyle = c.fillStyle = '#1b1c1e'; c.fillRect(0, 130, 256, 7); c.fillRect(0, 214, 256, 8); c.lineWidth = 4.5; for (let i = 0; i < 8; i++) { const x = 16 + i * 32; c.beginPath(); c.arc(x, 158, 12, 0, 7); c.stroke(); c.beginPath(); c.arc(x, 192, 15, 0, 7); c.stroke(); c.fillRect(x + 14, 134, 4, 82); }
  // Round-arched corbels under the eaves, as light and shade only.
  for (let i = 0; i < 16; i++) { const x = i * 32; c.fillStyle = 'rgba(20,8,4,.55)'; c.beginPath(); c.arc(x + 16, 288, 12, Math.PI, 0); c.lineTo(x + 28, 320); c.lineTo(x + 4, 320); c.fill(); c.fillStyle = 'rgba(255,225,205,.25)'; c.fillRect(x + 1, 288, 3, 32); }
  c.fillStyle = 'rgba(20,8,4,.5)'; c.fillRect(0, 256, 512, 5); c.fillStyle = 'rgba(255,225,205,.22)'; c.fillRect(0, 261, 512, 6);
});
