import * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';

type Pen = CanvasRenderingContext2D;
const SIZE = 1024;
function canvas(size: number, draw: (c: Pen) => void, repeat = false): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const cell = (x: number, y: number, w: number, h: number, pad = 1.5): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / SIZE, (x + w - pad) / SIZE, 1 - (y + pad) / SIZE];

/** Glazed pantiles in near-white, tinted by vertex colour. 2 m square: 6 courses of 8 tiles. Metal roofs use it too, where it reads as seams. */
export const pantiles = () => canvas(512, (c) => {
  c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) {
    const x = i * 64, y = (j * 512) / 6, h = 512 / 6, g = c.createLinearGradient(x, 0, x + 64, 0), k = 205 + Math.floor(noise(i * 7 + j * 31) * 50);
    g.addColorStop(0, '#5c5c5c'); g.addColorStop(0.18, `rgb(${k},${k},${k})`); g.addColorStop(0.5, `rgb(${k - 40},${k - 40},${k - 40})`); g.addColorStop(1, '#8a8a8a');
    c.fillStyle = g; c.fillRect(x, y, 64, h);
    c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(x, y + h - 9, 64, 9);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 10, y, 22, 5);
  }
}, true);

/** Pale ashlar in slabs, 4 m square, tinted by vertex colour. */
export const ashlar = () => canvas(512, (c) => {
  c.fillStyle = '#eceae6'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) { const g = Math.floor(165 + noise(i) * 90); c.fillStyle = `rgba(${g},${g},${g - 4},.35)`; c.fillRect(noise(i + 0.17) * 512, noise(i + 0.71) * 512, 3, 2); }
  c.fillStyle = 'rgba(60,58,52,.2)';
  for (let y = 0; y < 4; y++) { c.fillRect(0, y * 128, 512, 2); for (let x = 0; x < 2; x++) c.fillRect(x * 256 + (y % 2) * 128, y * 128, 2, 128); }
}, true);

export const WINDOW = {
  lead: cell(0, 0, 128, 512), shop: cell(128, 0, 256, 256), mezzanine: cell(384, 0, 256, 256), sash: cell(640, 0, 128, 256), white: cell(768, 0, 128, 256), blue: cell(896, 0, 128, 256),
  clere: cell(128, 256, 256, 128), skylight: cell(128, 384, 128, 128), dark: cell(256, 384, 128, 128), louvre: cell(384, 256, 128, 256), oak: cell(512, 256, 128, 256), black: cell(640, 256, 128, 256), gothic: cell(768, 256, 128, 256), band: cell(896, 256, 128, 256),
  arcade: cell(0, 512, 256, 256), green: cell(256, 512, 128, 256), rose: cell(384, 512, 128, 128), entrance: cell(512, 512, 256, 256), portico: cell(768, 512, 128, 256),
};

export const windows = () => canvas(SIZE, (c) => {
  const pane = (x: number, y: number, w: number, h: number, hi = '#8396a2', lo = '#333e46') => {
    const g = c.createLinearGradient(x, y, x + w * 0.4, y + h);
    g.addColorStop(0, hi); g.addColorStop(0.6, lo); g.addColorStop(1, '#222a30');
    c.fillStyle = g; c.fillRect(x, y, w, h);
  };
  const fill = (x: number, y: number, w: number, h: number, css: string) => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  /** Sash bars over one sheet of glass. */
  const grid = (x: number, y: number, w: number, h: number, cols: number, rows: number, rim: number, bar: number, css: string, hi?: string, lo?: string) => {
    fill(x, y, w, h, css); pane(x + rim, y + rim, w - rim * 2, h - rim * 2, hi, lo);
    c.fillStyle = css;
    for (let i = 1; i < cols; i++) c.fillRect(x + rim + ((w - rim * 2) * i) / cols - bar / 2, y, bar, h);
    for (let j = 1; j < rows; j++) c.fillRect(x, y + rim + ((h - rim * 2) * j) / rows - bar / 2, w, bar);
  };
  /** A lit shop interior: shelves and patches of warm colour behind the glass. */
  const display = (x: number, y: number, w: number, h: number, seed: number) => {
    const g = c.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#f1dcb0'); g.addColorStop(0.35, '#a98f6a'); g.addColorStop(1, '#4d4337');
    c.fillStyle = g; c.fillRect(x, y, w, h);
    const tone = ['#7b3b34', '#d9d2c4', '#37506a', '#c79b52', '#5b6b4c', '#e6e1d6', '#2f2c2c'];
    for (let i = 0; i < w / 9; i++) { const bw = 6 + noise(seed + i) * 16, bh = h * (0.15 + noise(seed + i + 0.5) * 0.4); c.fillStyle = tone[Math.floor(noise(seed + i * 1.7) * tone.length)]; c.globalAlpha = 0.75; c.fillRect(x + noise(seed + i * 3.1) * (w - bw), y + h - bh, bw, bh); }
    c.globalAlpha = 1;
    const s = c.createLinearGradient(x, y, x + w, y + h); s.addColorStop(0, 'rgba(190,210,222,.5)'); s.addColorStop(0.4, 'rgba(120,140,152,.12)'); s.addColorStop(0.75, 'rgba(160,182,196,.3)'); s.addColorStop(1, 'rgba(60,70,78,.2)');
    c.fillStyle = s; c.fillRect(x, y, w, h);
  };

  // Church windows: small leaded panes behind a protecting grid, dark from outside.
  grid(0, 0, 128, 512, 5, 17, 5, 3, '#6d7072', '#5d6d78', '#343d44');
  fill(0, 250, 128, 5, '#55585a');
  fill(128, 0, 256, 256, '#26292e'); display(138, 10, 114, 236, 3); display(260, 10, 114, 236, 11);
  // First floor of the department store: three lights and a rail of goods.
  fill(384, 0, 256, 256, '#33312f'); for (let i = 0; i < 3; i++) { display(392 + i * 82, 8, 76, 190, 20 + i * 7); pane(392 + i * 82, 204, 76, 44); }
  fill(640, 0, 128, 256, '#37383a'); pane(650, 10, 108, 70, '#93a7b4', '#4a5862'); pane(650, 90, 108, 156); fill(650, 10, 12, 236, 'rgba(230,226,214,.3)');
  grid(768, 0, 128, 256, 3, 5, 8, 5, '#eceae2', '#7f93a0', '#333f48');
  grid(896, 0, 128, 256, 3, 5, 10, 7, '#dfe5e8', '#6f8290', '#2f3a43');

  // The row of small lights above the lean-to roofs of the Basarene.
  fill(128, 256, 256, 128, '#74422f');
  for (let i = 0; i < 6; i++) { fill(134 + i * 42, 264, 36, 112, '#4c352a'); pane(138 + i * 42, 270, 28, 100, '#73848e', '#2b343b'); fill(138 + i * 42, 318, 28, 4, '#4c352a'); }
  fill(128, 384, 128, 128, '#6b7377'); pane(138, 394, 108, 108, '#b9cbd6', '#71848f');
  fill(256, 384, 128, 128, '#1d2226');
  fill(384, 256, 128, 256, '#2a2623'); for (let j = 0; j < 14; j++) { fill(388, 260 + j * 18, 120, 10, '#5a5048'); fill(388, 270 + j * 18, 120, 4, '#15120f'); }
  // Doors.
  for (const [x, wood, iron] of [[512, '#6f4525', '#2c2019'], [640, '#2c2c2e', '#161617']] as const) {
    fill(x, 256, 128, 256, wood); c.fillStyle = iron;
    for (let i = 1; i < 8; i++) c.fillRect(x + i * 16, 256, 2, 256);
    c.fillRect(x + 62, 256, 4, 256); for (const y of [330, 400, 470]) { c.fillRect(x + 4, y, 48, 6); c.fillRect(x + 76, y, 48, 6); }
  }
  // Gothic window: two lights under a round one.
  fill(768, 256, 128, 256, '#8a5a48'); for (const x of [776, 836]) { pane(x, 350, 52, 154, '#5b6a75', '#2a3239'); c.beginPath(); c.arc(x + 26, 352, 26, Math.PI, 0); c.fill(); }
  c.fillStyle = '#36424b'; c.beginPath(); c.arc(832, 296, 28, 0, 7); c.fill();
  c.strokeStyle = 'rgba(150,150,140,.35)'; c.lineWidth = 1.5; for (let i = 0; i < 18; i++) { c.beginPath(); c.moveTo(776, 340 + i * 10); c.lineTo(888, 340 + i * 10); c.stroke(); }
  // Long steel windows of the functionalist house.
  fill(896, 256, 128, 256, '#e9ebea'); for (const x of [902, 966]) { pane(x, 262, 54, 52, '#a8c3d6', '#5c7a90'); pane(x, 320, 54, 186, '#8fb0c6', '#33495a'); }

  // Shop fronts under the arcades: dark joinery, a lit interior, a round fanlight. The wall hides the corners.
  fill(0, 512, 256, 256, '#2c211b'); display(14, 600, 92, 150, 41); display(152, 600, 90, 150, 47); fill(112, 590, 34, 178, '#3b2a20'); pane(116, 600, 26, 90);
  c.save(); c.beginPath(); c.rect(14, 520, 228, 70); c.clip(); c.fillStyle = '#4a5a64'; c.beginPath(); c.arc(128, 592, 92, Math.PI, 0); c.fill(); c.strokeStyle = '#2c211b'; c.lineWidth = 6; for (let i = 1; i < 6; i++) { const a = Math.PI * (1 + i / 6); c.beginPath(); c.moveTo(128, 592); c.lineTo(128 + Math.cos(a) * 94, 592 + Math.sin(a) * 94); c.stroke(); } c.restore();
  fill(256, 512, 128, 256, '#2f5a49'); for (const x of [266, 326]) { pane(x, 612, 48, 70); fill(x, 692, 48, 62, '#244638'); } c.fillStyle = '#55666d'; c.beginPath(); c.arc(320, 596, 52, Math.PI, 0); c.fill();
  // Rose window.
  fill(384, 512, 128, 128, '#7d5040'); c.fillStyle = '#2b333a'; c.beginPath(); c.arc(448, 576, 60, 0, 7); c.fill();
  c.strokeStyle = '#8f7a6c'; c.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; c.beginPath(); c.arc(448 + Math.cos(a) * 38, 576 + Math.sin(a) * 38, 15, 0, 7); c.stroke(); } c.beginPath(); c.arc(448, 576, 16, 0, 7); c.stroke(); c.beginPath(); c.arc(448, 576, 58, 0, 7); c.stroke();
  // Main entrance of the store, and the doors behind the columns of the exchange.
  fill(512, 512, 256, 256, '#211f1e'); display(524, 560, 70, 196, 61); display(686, 560, 70, 196, 67); for (const x of [606, 644]) { pane(x, 560, 32, 196, '#b0a37f', '#4a4032'); } fill(524, 524, 232, 26, '#4a453e');
  fill(768, 512, 128, 256, '#2a1d19'); for (const x of [776, 836]) for (const [y, h] of [[522, 50], [582, 80], [672, 84]]) { fill(x, y, 52, h, '#3a2924'); fill(x + 6, y + 6, 40, h - 12, '#2f211d'); }
});

export const DECAL = {
  clock: cell(0, 0, 256, 256), dial: cell(256, 0, 256, 256), glas: cell(0, 256, 1024, 160), borsen: cell(0, 416, 512, 96), rail: cell(0, 512, 256, 96), fence: cell(256, 512, 256, 96), frieze: cell(0, 608, 512, 64),
  flowers: cell(512, 512, 256, 256), monogram: cell(768, 512, 128, 160), plaque: cell(896, 512, 128, 160), diaper: cell(0, 672, 256, 128), tablet: cell(256, 672, 256, 128),
};

export const decals = () => canvas(SIZE, (c) => {
  const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  // Clocks, both at ten past ten: the dark rim and blue-grey dial of the cathedral, and a white one with a black rim.
  for (const [x, rim, dial, mark, hand] of [[128, '#2d2f33', '#b9c6cf', '#23262a', '#1d2024'], [384, '#26231f', '#f2f0ea', '#1d1b19', '#1d1b19']] as const) {
    c.save(); c.translate(x, 128);
    for (const [r, css] of [[126, rim], [114, dial], [70, mark], [67, dial]] as const) { c.fillStyle = css; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
    c.fillStyle = mark; c.font = '700 30px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    ROMAN.forEach((n, i) => { c.save(); c.rotate((i / 12) * Math.PI * 2); c.translate(0, -92); c.fillText(n, 0, 0); c.restore(); });
    for (const [turn, len, w] of [[1 / 6, 104, 11], [(10 + 1 / 6) / 12, 66, 15]]) { c.save(); c.rotate(turn * Math.PI * 2); c.fillStyle = hand; c.beginPath(); c.moveTo(-w / 2, 20); c.lineTo(-w / 2, -len * 0.75); c.lineTo(0, -len); c.lineTo(w / 2, -len * 0.75); c.lineTo(w / 2, 20); c.fill(); c.restore(); }
    c.restore();
  }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '700 138px Georgia, serif'; c.fillStyle = 'rgba(30,32,36,.55)'; c.fillText('GlasMagasinet', 518, 342, 980); c.fillStyle = '#ffffff'; c.fillText('GlasMagasinet', 512, 336, 980);
  c.font = '700 84px Arial, sans-serif'; c.letterSpacing = '14px'; c.fillStyle = 'rgba(90,80,60,.35)'; c.fillText('BØRSEN', 266, 470, 480); c.fillStyle = '#2b2624'; c.fillText('BØRSEN', 262, 465, 480); c.letterSpacing = '0px';

  // Cast-iron railing of scrolls between two bars, and a plain fence.
  c.strokeStyle = c.fillStyle = '#1b1c1e';
  c.fillRect(0, 514, 256, 7); c.fillRect(0, 596, 256, 8);
  c.lineWidth = 4.5; for (let i = 0; i < 8; i++) { const x = 16 + i * 32; c.beginPath(); c.arc(x, 542, 12, 0, 7); c.stroke(); c.beginPath(); c.arc(x, 574, 15, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x + 16, 520); c.lineTo(x + 16, 598); c.stroke(); }
  c.fillRect(256, 520, 256, 5); c.fillRect(256, 594, 256, 6); for (let i = 0; i < 20; i++) c.fillRect(260 + i * 12.8, 512, 4, 96);
  // Round-arched corbel table under the eaves, as light and shade only.
  for (let i = 0; i < 16; i++) { const x = i * 32; c.fillStyle = 'rgba(20,8,4,.55)'; c.beginPath(); c.arc(x + 16, 640, 12, Math.PI, 0); c.lineTo(x + 28, 672); c.lineTo(x + 4, 672); c.fill(); c.fillStyle = 'rgba(255,225,205,.25)'; c.fillRect(x + 1, 640, 3, 32); }
  c.fillStyle = 'rgba(20,8,4,.5)'; c.fillRect(0, 608, 512, 5); c.fillStyle = 'rgba(255,225,205,.22)'; c.fillRect(0, 613, 512, 6);

  // Cut flowers and potted plants seen from above and from the side.
  c.fillStyle = '#3c5a2c'; c.fillRect(512, 512, 256, 256);
  const bloom = ['#c8283c', '#e8d24a', '#e7e3ec', '#b14a9c', '#e8742c', '#7a53b0', '#e58fb0', '#d93a2b'];
  for (let i = 0; i < 1500; i++) { const x = 512 + noise(i + 0.2) * 256, y = 512 + noise(i + 0.8) * 256, patch = Math.floor((x - 512) / 43) + Math.floor((y - 512) / 43) * 6; c.fillStyle = i % 4 === 0 ? (i % 8 ? '#58803a' : '#2c4522') : bloom[Math.floor(noise(patch * 3.7) * bloom.length)]; c.beginPath(); c.arc(x, y, 2 + noise(i) * 3, 0, 7); c.fill(); }

  // Crowned monogram in wrought iron, as on the gables of the cathedral.
  c.strokeStyle = '#b08c3c'; c.lineWidth = 8; c.lineCap = 'round';
  c.beginPath(); c.arc(830, 610, 36, 0.8, 5.5); c.stroke(); c.font = '700 44px Georgia, serif'; c.fillStyle = '#b08c3c'; c.fillText('5', 838, 612); c.fillRect(800, 552, 64, 8); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(806 + i * 13, 543 - (i % 2) * 8, 5, 0, 7); c.fill(); }
  // Bronze plate on the pedestal.
  c.fillStyle = '#39463f'; c.fillRect(896, 512, 128, 160); c.strokeStyle = '#6f8578'; c.lineWidth = 5; c.strokeRect(904, 520, 112, 144); c.fillStyle = '#93a89a'; c.font = '700 20px Georgia, serif'; c.fillText('CHRISTIAN', 960, 574, 98); c.fillText('IV', 960, 604);
  // Courses of red brick in a zigzag near the top of the cathedral tower.
  c.lineWidth = 9; c.lineCap = 'butt'; c.save(); c.beginPath(); c.rect(0, 672, 256, 128); c.clip();
  for (let k = -1; k < 8; k++) { c.strokeStyle = 'rgba(140,52,40,.26)'; c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(i * 32, 680 + k * 19 + (i % 2 ? 14 : 0)); c.stroke(); }
  c.restore();
  // Stone tablet with a line of text too small to read.
  c.fillStyle = '#8d8577'; c.fillRect(256, 672, 256, 128); c.fillStyle = '#4e483f'; for (let j = 0; j < 6; j++) for (let i = 0; i < 11; i++) c.fillRect(274 + i * 20, 688 + j * 17, 8 + noise(i + j * 11) * 9, 6);
});
