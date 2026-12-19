import * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

const SIZE = 1024;
const cell = (x: number, y: number, w: number, h: number, pad = 2, high = SIZE): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / high, (x + w - pad) / SIZE, 1 - (y + pad) / high];

/** Windows, doors and shiny cladding of the buildings made one by one. The plain town houses use the panes of Karl Johans gate. */
export const PANE = {
  hotel: cell(0, 0, 128, 128, 1), bronze: cell(128, 0, 128, 128, 1), podium: cell(256, 0, 128, 128, 1), tile: cell(384, 0, 128, 128, 1), curtain: cell(512, 0, 128, 128, 1), framed: cell(640, 0, 128, 128, 1), gate: cell(768, 0, 256, 128),
  wide: cell(0, 128, 192, 96), bay: cell(192, 128, 96, 128, 1), lattice: cell(288, 128, 96, 160), band: cell(384, 128, 256, 96, 1), ribbon: cell(640, 128, 256, 128, 1), strip: cell(896, 128, 128, 32), black: cell(896, 160, 64, 64, 8),
  entrance: cell(0, 288, 256, 256), shop: cell(256, 288, 256, 160), cafe: cell(512, 288, 256, 160), bath: cell(768, 288, 96, 160), bathArch: cell(864, 288, 96, 160),
  ward: cell(256, 448, 96, 128), pair: cell(352, 448, 96, 96), triple: cell(448, 448, 128, 96), dormer: cell(576, 448, 64, 96), kino: cell(640, 448, 96, 160), shutter: cell(736, 448, 160, 160), small: cell(896, 448, 96, 112),
  slate: cell(0, 608, 256, 256, 1), oak: cell(256, 608, 128, 256), passage: cell(384, 608, 128, 160), crown: cell(640, 608, 128, 128, 1), hall: cell(768, 608, 256, 160),
};

export const panes = (): THREE.CanvasTexture => canvas(SIZE, SIZE, (c) => {
  const box = (x: number, y: number, w: number, h: number, css: string): void => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  const pane = (x: number, y: number, w: number, h: number, hi = '#a9bcc8', lo = '#45545f', end = '#333f47'): void => {
    const g = c.createLinearGradient(x, y, x + w * 0.5, y + h);
    g.addColorStop(0, hi); g.addColorStop(0.6, lo); g.addColorStop(1, end); c.fillStyle = g; c.fillRect(x, y, w, h);
  };
  const sash = (x: number, y: number, w: number, h: number, cols: number, rows: number[], css: string, bar: number, hi?: string, lo?: string): void => {
    box(x, y, w, h, css);
    const pw = (w - bar * (cols + 1)) / cols, all = rows.reduce((a, b) => a + b, 0), free = h - bar * (rows.length + 1); let q = y + bar;
    for (const r of rows) { const ph = (free * r) / all; for (let i = 0; i < cols; i++) pane(x + bar + i * (pw + bar), q, pw, ph, hi, lo); q += ph + bar; }
  };
  // Hotel Scandinavia: bronze-dark sheets with a ribbon of windows on every floor, most with pale curtains.
  for (const x of [0, 128]) { box(x, 0, 128, 128, '#211f20'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) box(x + i * 32 + 1, j * 32 + 1, 30, 30, ['#423c3a', '#3a3534', '#48403c', '#3e3837'][(i * 3 + j) % 4]); }
  for (let i = 0; i < 4; i++) { const lit = i !== 2; pane(i * 32 + 2, 36, 28, 52, lit ? '#dfe3e2' : '#8b9ba6', lit ? '#b9bdb9' : '#3a4650', lit ? '#9fa5a4' : '#2a3238'); }
  box(256, 0, 128, 128, '#17191a'); pane(262, 6, 116, 116, '#aab4b4', '#68706f', '#4a504f'); for (let i = 0; i < 11; i++) { c.fillStyle = i % 2 ? 'rgba(240,238,228,.22)' : 'rgba(60,62,60,.2)'; c.fillRect(264 + i * 10.4, 8, 6, 112); } box(318, 0, 5, 128, '#17191a');
  box(384, 0, 128, 128, '#3b2723'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const k = noise(i * 4 + j + 0.3) * 22; box(384 + i * 32 + 1, j * 32 + 1, 30, 30, `rgb(${92 + k},${62 + k * 0.7},${54 + k * 0.6})`); }
  // Pilestredet 35: glass behind sheets of metal, and the part with pale frames.
  box(512, 0, 128, 128, '#5f6c6b'); for (const x of [516, 580]) pane(x, 34, 56, 88, '#9fb4b6', '#4c6064', '#33454a'); box(512, 4, 128, 22, '#84908d'); box(512, 26, 128, 3, '#3c4645'); box(512, 70, 128, 4, '#7d8986');
  box(640, 0, 128, 128, '#c4c1b6'); for (const x of [652, 708]) { box(x, 22, 48, 92, '#39413f'); pane(x + 3, 25, 42, 60, '#a2b3ba', '#4b5b62'); pane(x + 3, 89, 42, 22, '#7f9097', '#39474d'); }
  // Bislett: dark gates of slats.
  box(768, 0, 256, 128, '#191c1e'); for (let i = 0; i < 4; i++) { box(770 + i * 64, 2, 60, 124, '#2c3033'); for (let j = 0; j < 17; j++) box(773 + i * 64, 6 + j * 7, 54, 3, j % 2 ? '#1b1e20' : '#3c4145'); }

  // The court house: windows of three panes, the blue bay in the middle, screens of brown slats, the glass floor under the roof.
  box(0, 128, 192, 96, '#4a4d4f'); for (const [x, w] of [[5, 66], [76, 72], [153, 34]]) pane(x, 133, w, 86, '#9cb6c9', '#3d5263', '#2b3a45');
  box(192, 128, 96, 128, '#27343f'); for (const x of [196, 242]) for (const [y, h] of [[132, 76], [212, 40]]) pane(x, y, 42, h, h > 50 ? '#8fb1d0' : '#5f7f9e', h > 50 ? '#3f5f80' : '#324c66', '#26394b');
  box(288, 128, 96, 160, '#1b1512'); for (let i = 0; i < 17; i++) box(290 + i * 5.5, 130, 3, 156, i % 3 ? '#4d3426' : '#5f4230'); box(288, 206, 96, 4, '#241a15');
  sash(384, 128, 256, 96, 6, [1], '#383d40', 5, '#a5b9c6', '#4d5f6b');
  // The university: a ribbon of windows over dark panels.
  box(640, 128, 256, 128, '#34383a'); box(640, 130, 256, 5, '#8d908c'); for (let i = 0; i < 6; i++) { box(641 + i * 42.6, 138, 41, 66, '#d3d1c8'); pane(645 + i * 42.6, 142, 33, 58, i === 2 ? '#e2dfd3' : '#9fb1bb', i === 2 ? '#bdb9ab' : '#43525b'); } box(640, 206, 256, 4, '#9c9e99'); for (let i = 0; i < 6; i++) box(642 + i * 42.6, 213, 39, 40, i % 2 ? '#4d5254' : '#474c4e');
  sash(896, 128, 128, 32, 4, [1], '#3a4750', 3, '#8aa7bd', '#486276'); box(896, 160, 64, 64, '#121416');

  // Its entrance: glass over two floors, warm light behind, and tall doors of red wood.
  box(0, 288, 256, 256, '#2b2a27'); for (let i = 0; i < 5; i++) pane(5 + i * 50, 293, 46, 88, '#e8c98e', '#8a6b40', '#4d3f2c'); for (const i of [0, 1, 3, 4]) pane(5 + i * 50, 386, 46, 154, '#d9c79f', '#7c6c50', '#4b4437');
  box(100, 384, 56, 160, '#7c2f17'); for (const x of [103, 129]) { box(x, 387, 24, 157, '#a94a22'); box(x + 5, 396, 14, 60, '#bf5a2c'); box(x + 5, 466, 14, 64, '#bf5a2c'); } box(125, 450, 3, 40, '#d9c9a5'); box(96, 378, 64, 10, '#e9e2cf');
  const shop = (x: number, back: string, floor: string, lamps: string): void => {
    box(x, 288, 256, 160, '#202325'); const g = c.createLinearGradient(0, 292, 0, 444); g.addColorStop(0, back); g.addColorStop(1, floor); c.fillStyle = g; c.fillRect(x + 5, 293, 246, 150);
    for (let i = 0; i < 7; i++) { box(x + 14 + i * 34, 372 + noise(i + x) * 24, 24, 70, ['#5a4436', '#8d8577', '#3f4a52', '#a3563f'][Math.floor(noise(i * 3 + x) * 4)]); c.fillStyle = lamps; c.beginPath(); c.arc(x + 26 + i * 34, 312, 5, 0, 7); c.fill(); }
    const r = c.createLinearGradient(x, 288, x + 220, 448); r.addColorStop(0, 'rgba(188,210,224,.55)'); r.addColorStop(0.4, 'rgba(150,172,186,.12)'); r.addColorStop(0.55, 'rgba(204,220,230,.26)'); r.addColorStop(0.7, 'rgba(120,140,150,.05)'); c.fillStyle = r; c.fillRect(x + 5, 293, 246, 150);
    for (const q of [84, 168]) box(x + q, 288, 4, 160, '#202325');
  };
  shop(256, '#d9cfb8', '#8c8576', '#fff4d6'); shop(512, '#b98648', '#4a3422', '#ffdf9c');
  // The baths: brown casements of small panes.
  sash(768, 288, 96, 160, 2, [1, 1, 1, 1], '#4b3227', 7, '#8ea0aa', '#3b4850'); sash(864, 288, 96, 160, 3, [1.3, 1, 1], '#4b3227', 6, '#8ea0aa', '#3b4850');

  // The hospital: white frames with a cross bar; small pairs and threes higher up.
  sash(256, 448, 96, 128, 2, [1, 1.8], '#f1efe8', 8, '#a3b4be', '#46545d'); box(352, 448, 96, 96, '#c98f66'); for (const x of [354, 403]) sash(x, 448, 43, 96, 1, [1, 1.6], '#f1efe8', 6, '#a3b4be', '#46545d');
  box(448, 448, 128, 96, '#c98f66'); for (let i = 0; i < 3; i++) sash(450 + i * 43, 448, 38, 96, 1, [1, 1.6], '#f1efe8', 5, '#a3b4be', '#46545d'); sash(576, 448, 64, 96, 2, [1, 1.5], '#f4f2ec', 6);
  // The cinema: green frames, and shutters where the shops were.
  sash(640, 448, 96, 160, 2, [1, 1.9], '#5c6b52', 8, '#a7b9c2', '#4a5a64'); sash(896, 448, 96, 112, 2, [1], '#5c6b52', 9, '#a7b9c2', '#4a5a64');
  box(736, 448, 160, 160, '#5d6258'); box(742, 454, 148, 148, '#7f96a2'); for (let i = 0; i < 18; i++) box(742, 456 + i * 8.2, 148, 3, '#6e8593');
  // Ole-Johan Dahls hus: dark metal, the windows out of step from floor to floor.
  box(0, 608, 256, 256, '#3c4246'); for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) box((i * 64 + (j % 2) * 30) % 256 + 1, 608 + j * 32 + 1, 60, 30, ['#555d63', '#4c545a', '#5c646a', '#50585d'][(i + j * 2) % 4]);
  for (const [x, y, w] of [[14, 620, 22], [62, 620, 40], [130, 620, 22], [196, 620, 40], [30, 748, 40], [100, 748, 22], [150, 748, 40], [222, 748, 22]]) { box(x - 2, y - 2, w + 4, 104, '#c8ccc9'); pane(x, y, w, 100, '#a6bac5', '#465761'); }
  box(256, 608, 128, 256, '#3a2519'); pane(268, 618, 104, 56, '#8d978f', '#33383a'); for (const x of [266, 324]) { box(x, 684, 52, 178, '#6a4126'); pane(x + 8, 694, 36, 70, '#80796a', '#2a2926'); box(x + 8, 776, 36, 72, '#553320'); }
  const g = c.createLinearGradient(0, 608, 0, 768); g.addColorStop(0, '#171513'); g.addColorStop(1, '#4a443d'); c.fillStyle = g; c.fillRect(384, 608, 128, 160);
  sash(640, 608, 128, 128, 2, [1], '#34322f', 5, '#7d8a92', '#424c52');
  // The ground floor of schools and offices: a hall with rows of lamps, a wall of light wood and some furniture.
  const h = c.createLinearGradient(0, 608, 0, 768); h.addColorStop(0, '#3c4548'); h.addColorStop(0.5, '#7d7c74'); h.addColorStop(1, '#565a5a'); c.fillStyle = h; c.fillRect(768, 608, 256, 160);
  for (let i = 0; i < 12; i++) box(776 + i * 21, 624 + (i % 3) * 9, 13, 3, '#fff2cf'); box(790, 668, 70, 62, '#a88a64'); box(884, 676, 26, 54, '#4b5458'); for (const x of [926, 950, 974]) { box(x, 712, 18, 18, '#8e4f3c'); box(x + 2, 730, 3, 14, '#2b2e30'); } box(768, 744, 256, 24, '#4a4d4c');
  const l = c.createLinearGradient(768, 608, 960, 768); l.addColorStop(0, 'rgba(180,204,214,.5)'); l.addColorStop(0.45, 'rgba(150,172,182,.12)'); l.addColorStop(0.6, 'rgba(204,220,230,.28)'); l.addColorStop(0.75, 'rgba(120,140,150,.08)'); c.fillStyle = l; c.fillRect(768, 608, 256, 160);
  for (const x of [768, 851, 936, 1019]) box(x, 608, 5, 160, '#2c3132'); box(768, 608, 256, 6, '#2c3132'); box(768, 762, 256, 6, '#2c3132'); box(768, 654, 256, 3, '#2c3132');
});

const FACE = 'Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
/** Plain lettering, white so that each sign can have its own colour. */
export const WORDS = {
  'OSLO TINGHUS': FACE, 'BISLETT STADION': FACE, 'INNGANG 1': FACE, 'INNGANG 2': FACE, 'INNGANG 3': FACE, 'BISLET BAD': SERIF, SCANDINAVIA: SERIF, OSLOMET: FACE, 'HOLBERGS PLASS 4': FACE, 'ULLEVÅL KINO': SERIF,
  'UNIVERSITETET I OSLO': FACE, 'Ragnar Frischs auditorium': SERIF, 'EILERT SUNDTS HUS': FACE, 'OLE-JOHAN DAHLS HUS': FACE, HOTELL: FACE, APOTEK: FACE, KIOSK: FACE, BAKERI: SERIF, 'CAFÉ': SERIF, BLOMSTER: SERIF, FRISØR: FACE, RESTAURANT: SERIF,
} as const;
export type Word = keyof typeof WORDS;
/** Where each is in the atlas and how wide it is for its height. Filled in by `signs`. */
export const SIGN = {} as Record<Word, { cell: Cell; wide: number }>;
const HIGH = 512, ROW = 40, at = (x: number, y: number, w: number, h: number, pad = 2): Cell => cell(x, y, w, h, pad, HIGH);
export const DECAL = { clock: at(0, 240, 136, 136), rail: at(370, 240, 256, 64, 0), balusters: at(370, 310, 256, 64, 0), bed: at(630, 240, 256, 128), banner: at(890, 240, 60, 260), grate: at(370, 380, 256, 64, 0) };

export const signs = (): THREE.CanvasTexture => canvas(SIZE, HIGH, (c) => {
  c.textBaseline = 'middle'; let x = 0, y = 0;
  for (const [word, font] of Object.entries(WORDS) as [Word, string][]) {
    c.font = `${font === SERIF ? 'bold' : '700'} 30px ${font}`;
    const w = Math.ceil(c.measureText(word).width) + 8;
    if (x + w > SIZE) { x = 0; y += ROW; }
    c.fillStyle = '#ffffff'; c.fillText(word, x + 4, y + ROW / 2 + 1); SIGN[word] = { cell: at(x, y, w, ROW, 1), wide: w / ROW }; x += w;
  }
  // The clock of the hospital: red brick round a white dial.
  c.fillStyle = '#a4492f'; c.beginPath(); c.arc(68, 308, 67, 0, 7); c.fill(); c.fillStyle = '#f5f2e8'; c.beginPath(); c.arc(68, 308, 54, 0, 7); c.fill(); c.strokeStyle = '#23262a';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.lineWidth = i % 3 ? 4 : 7; c.beginPath(); c.moveTo(68 + Math.sin(a) * 50, 308 - Math.cos(a) * 50); c.lineTo(68 + Math.sin(a) * 38, 308 - Math.cos(a) * 38); c.stroke(); }
  c.lineWidth = 6; c.beginPath(); c.moveTo(68, 308); c.lineTo(48, 290); c.moveTo(68, 308); c.lineTo(92, 274); c.stroke();
  // Wrought iron for balconies, white balusters, and a plain fence.
  c.strokeStyle = '#1f2224'; c.lineWidth = 6; c.strokeRect(367, 244, 262, 56); c.lineWidth = 4; for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(378 + i * 16, 244); c.lineTo(378 + i * 16, 300); c.stroke(); } for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(402 + i * 64, 272, 13, 0, 7); c.stroke(); }
  c.fillStyle = '#eef0e6'; c.fillRect(370, 310, 256, 12); c.fillRect(370, 362, 256, 12); for (let i = 0; i < 13; i++) { c.beginPath(); c.ellipse(380 + i * 19.7, 346, 6, 15, 0, 0, 7); c.fill(); c.fillRect(376 + i * 19.7, 320, 8, 14); }
  c.fillStyle = '#2a2d2f'; c.fillRect(370, 384, 256, 6); c.fillRect(370, 434, 256, 6); for (let i = 0; i < 21; i++) c.fillRect(372 + i * 12.2, 384, 4, 60);
  // A kitchen garden with marigolds.
  c.fillStyle = '#4b4a2c'; c.fillRect(630, 240, 256, 128);
  for (let i = 0; i < 900; i++) { c.fillStyle = ['#4f7a33', '#6d9340', '#3f6a2c', '#86a44c', '#e39a2e', '#d8662b', '#e8d9a8', '#7a5a86'][Math.floor(noise(i + 0.4) ** 1.7 * 8)]; c.beginPath(); c.arc(634 + noise(i) * 248, 244 + noise(i + 0.5) * 120, 2.5 + noise(i + 0.2) * 4.5, 0, 7); c.fill(); }
  c.fillStyle = '#1d4f9a'; c.fillRect(890, 240, 60, 260); c.save(); c.translate(920, 372); c.rotate(-Math.PI / 2); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = `700 25px ${FACE}`; c.fillText('Ullevål sykehus', 0, 2); c.restore();
});
