import * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

const SIZE = 1024;
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / SIZE, (x + w - pad) / SIZE, 1 - (y + pad) / SIZE];

/** Windows of the houses along the street: two rows of upper windows, then shops. */
export const GLASS = {
  white: cell(0, 0, 128, 224), dark: cell(128, 0, 128, 224), cross: cell(256, 0, 128, 224), tall: cell(384, 0, 128, 224), bronze: cell(512, 0, 128, 224), blind: cell(640, 0, 128, 224), ribbon: cell(768, 0, 256, 160), loft: cell(768, 160, 64, 64),
  fashion: cell(0, 224, 256, 256), jewels: cell(256, 224, 256, 256), books: cell(512, 224, 256, 256), bags: cell(768, 224, 256, 256),
  cafe: cell(0, 480, 256, 256), dim: cell(256, 480, 256, 256), door: cell(512, 480, 160, 256), oak: cell(672, 480, 160, 256), slab: cell(832, 480, 128, 256), night: cell(960, 480, 64, 64),
  stairs: cell(0, 736, 128, 256), kiosk: cell(128, 736, 256, 160), ice: cell(384, 736, 256, 256), water: cell(640, 736, 256, 256),
};
export type Pane = keyof typeof GLASS;

export const glass = (): THREE.CanvasTexture => canvas(SIZE, SIZE, (c) => {
  const box = (x: number, y: number, w: number, h: number, css: string): void => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  const pane = (x: number, y: number, w: number, h: number, hi = '#a9bcc8', lo = '#45545f'): void => {
    const g = c.createLinearGradient(x, y, x + w * 0.5, y + h);
    g.addColorStop(0, hi); g.addColorStop(0.6, lo); g.addColorStop(1, '#333f47');
    c.fillStyle = g; c.fillRect(x, y, w, h);
  };
  const sash = (x: number, y: number, w: number, h: number, cols: number, rows: number[], css: string, bar: number, hi?: string, lo?: string): void => {
    box(x, y, w, h, css);
    const pw = (w - bar * (cols + 1)) / cols, total = rows.reduce((a, b) => a + b, 0), free = h - bar * (rows.length + 1); let q = y + bar;
    for (const r of rows) { const ph = (free * r) / total; for (let i = 0; i < cols; i++) pane(x + bar + i * (pw + bar), q, pw, ph, hi, lo); q += ph + bar; }
  };
  sash(0, 0, 128, 224, 2, [1, 1, 1], '#e9e6dd', 8); sash(128, 0, 128, 224, 2, [1, 1.9], '#2c3032', 8); sash(256, 0, 128, 224, 2, [1, 2], '#ece8de', 9, '#b4c4ce', '#51606b');
  sash(384, 0, 128, 224, 1, [1, 2.6], '#23272a', 8, '#8ea2af', '#37444d'); sash(512, 0, 128, 224, 2, [1], '#3d2c22', 9, '#8b7c6c', '#3c322b');
  sash(640, 0, 128, 224, 2, [1, 1.9], '#e9e6dd', 8); box(648, 8, 112, 90, 'rgba(236,228,206,.8)'); // a blind pulled half down
  for (let i = 0; i < 4; i++) sash(768 + i * 64, 0, 64, 160, 1, [1], '#383c3e', 5, i % 2 ? '#93a6b1' : '#b4c3cc', '#4a5964');
  sash(768, 160, 64, 64, 2, [1], '#e9e6dd', 6);

  /** A lit shop behind one big pane: a warm back wall, something on show, and the street reflected in the top. */
  const shop = (x: number, y: number, back: string, floor: string, show: () => void): void => {
    box(x, y, 256, 256, '#1b1d20');
    const g = c.createLinearGradient(x, y, x, y + 256);
    g.addColorStop(0, back); g.addColorStop(1, floor); c.fillStyle = g; c.fillRect(x + 6, y + 6, 244, 244);
    for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(255,246,220,.9)'; c.beginPath(); c.arc(x + 26 + i * 41, y + 18, 5, 0, 7); c.fill(); } // spotlights
    show();
    const r = c.createLinearGradient(x, y, x + 200, y + 256);
    r.addColorStop(0, 'rgba(190,212,226,.5)'); r.addColorStop(0.35, 'rgba(160,184,200,.14)'); r.addColorStop(0.5, 'rgba(210,226,236,.24)'); r.addColorStop(0.62, 'rgba(120,140,150,.05)');
    c.fillStyle = r; c.fillRect(x + 6, y + 6, 244, 244);
  };
  const dummy = (x: number, y: number, h: number, coat: string, legs: string): void => {
    c.fillStyle = legs; c.fillRect(x - h * 0.07, y - h * 0.48, h * 0.06, h * 0.48); c.fillRect(x + h * 0.01, y - h * 0.48, h * 0.06, h * 0.48);
    c.fillStyle = coat; c.beginPath(); c.moveTo(x - h * 0.13, y - h * 0.82); c.lineTo(x + h * 0.13, y - h * 0.82); c.lineTo(x + h * 0.11, y - h * 0.4); c.lineTo(x - h * 0.11, y - h * 0.4); c.fill();
    c.fillStyle = '#e3d6c6'; c.beginPath(); c.ellipse(x, y - h * 0.91, h * 0.045, h * 0.065, 0, 0, 7); c.fill();
  };
  shop(0, 224, '#f1e2c4', '#a9906f', () => { box(6, 440, 244, 34, '#7d6a54'); dummy(60, 448, 168, '#24384e', '#2b2a2c'); dummy(122, 448, 172, '#b5443a', '#3a3f48'); dummy(194, 448, 164, '#d8cfba', '#54463b'); });
  shop(256, 224, '#e9e4d8', '#b7ab98', () => { for (let i = 0; i < 3; i++) { box(276 + i * 76, 372, 62, 102, '#3a3431'); box(280 + i * 76, 352, 54, 22, '#f5efe0'); c.fillStyle = '#d4a741'; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(288 + i * 76 + k * 13, 362, 4, 0, 7); c.fill(); } } box(300, 262, 170, 60, '#8c2230'); });
  shop(512, 224, '#f3dcae', '#8a6b48', () => { for (let r = 0; r < 4; r++) { box(520, 270 + r * 50, 240, 5, '#5b4530'); for (let i = 0; i < 20; i++) { const h = 26 + noise(i + r * 31) * 14; box(522 + i * 12, 270 + r * 50 - h, 10, h, ['#c0392b', '#2e6f8e', '#e0b13c', '#f2ede0', '#3f7f55', '#6a4c86'][Math.floor(noise(i * 3.1 + r) * 6)]); } } });
  shop(768, 224, '#efe9df', '#c3b7a6', () => { for (let i = 0; i < 4; i++) { const h = 60 + (i % 2) * 46; box(786 + i * 57, 474 - h, 44, h, '#f7f3ea'); box(792 + i * 57, 474 - h - 30, 32, 30, ['#7d4a2b', '#1e1e20', '#b23a35', '#c7a36d'][i]); c.strokeStyle = '#4a3323'; c.lineWidth = 3; c.beginPath(); c.arc(808 + i * 57, 474 - h - 30, 11, Math.PI, 0); c.stroke(); } });
  shop(0, 480, '#e8b66e', '#5a3c26', () => { for (let i = 0; i < 4; i++) { c.fillStyle = '#ffe3a3'; c.beginPath(); c.arc(40 + i * 60, 548, 13, 0, 7); c.fill(); c.strokeStyle = '#3b2a1c'; c.lineWidth = 2; c.beginPath(); c.moveTo(40 + i * 60, 486); c.lineTo(40 + i * 60, 536); c.stroke(); } for (const x of [46, 128, 210]) { box(x - 26, 668, 52, 6, '#2d1f15'); box(x - 3, 674, 6, 54, '#2d1f15'); dummy(x - 18, 716, 120, '#3c3f52', '#22252b'); dummy(x + 22, 716, 116, '#8d3f3b', '#2b2a2c'); } });
  shop(256, 480, '#8f9aa2', '#3e464c', () => { box(290, 540, 190, 130, '#e9e5da'); box(302, 552, 166, 40, '#b8473f'); box(302, 604, 110, 10, '#6b6f72'); box(302, 624, 140, 10, '#6b6f72'); });
  // Doors: glazed ones in a metal frame, old ones in oak, and plain panes over two floors.
  box(512, 480, 160, 256, '#26292b'); pane(522, 490, 140, 44); for (const x of [522, 596]) { pane(x, 544, 66, 182, '#e2c690', '#5c5040'); box(x === 522 ? 578 : 600, 620, 5, 50, '#d7d9da'); }
  box(672, 480, 160, 256, '#3a2519'); pane(684, 490, 136, 52, '#8d978f', '#33383a'); for (const x of [684, 756]) { box(x, 552, 64, 178, '#6a4126'); pane(x + 9, 562, 46, 74, '#80796a', '#2a2926'); box(x + 9, 648, 46, 70, '#553320'); }
  pane(832, 480, 128, 256, '#c5d2d9', '#5c6c76'); box(832, 480, 5, 256, '#2a2d2f'); box(955, 480, 5, 256, '#2a2d2f'); box(832, 604, 128, 8, '#2a2d2f');
  box(960, 480, 64, 64, '#15181b');
  // A stair going down into the dark, and the hatch of a kiosk.
  for (let i = 0; i < 16; i++) { const k = 150 - i * 9.5; box(0, 976 - i * 16, 128, 11, `rgb(${k},${k},${k + 2})`); box(0, 987 - i * 16, 128, 5, `rgb(${k * 0.45},${k * 0.45},${k * 0.45})`); box(60, 976 - i * 16, 8, 16, `rgb(${k + 40},${k + 40},${k + 36})`); }
  box(128, 736, 256, 160, '#22332c'); for (let i = 0; i < 3; i++) pane(136 + i * 82, 744, 76, 92, '#f0d9a4', '#6b5738'); for (let i = 0; i < 15; i++) box(138 + i * 16, 842, 14, 46, ['#c93a33', '#e8e2d2', '#e3b23a', '#2f6d92', '#e8e2d2'][i % 5]);
  // Ice with the marks of skates, and water with the sky in it.
  box(384, 736, 256, 256, '#e6eff4'); c.lineWidth = 1; for (let i = 0; i < 130; i++) { c.strokeStyle = i % 3 ? 'rgba(150,178,194,.5)' : 'rgba(255,255,255,.9)'; c.save(); c.beginPath(); c.rect(384, 736, 256, 256); c.clip(); c.beginPath(); const a = noise(i) * 6; c.arc(384 + noise(i + 0.3) * 256, 736 + noise(i + 0.6) * 256, 14 + noise(i + 0.9) * 60, a, a + 0.9); c.stroke(); c.restore(); }
  box(640, 736, 256, 256, '#4c6670'); for (let i = 0; i < 420; i++) { c.fillStyle = i % 3 ? 'rgba(150,182,196,.28)' : 'rgba(30,48,54,.3)'; c.fillRect(640 + noise(i) * 236, 736 + noise(i + 0.5) * 252, 8 + noise(i + 0.2) * 14, 2); }
});

const FACE = 'Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
/** Lettering on the houses, white so that each sign can have its own colour. */
export const NAMES = {
  'DALE OF NORWAY': SERIF, SUMO: FACE, 'PALEET SHOPPING': FACE, '7-ELEVEN': FACE, 'ÅPENT BAKERI': SERIF, 'EGON KARL JOHAN': SERIF, SCOTSMAN: SERIF, 'VICTORIA NASJONAL JAZZSCENE': SERIF, 'BRØDRENE BERGH': FACE, 'KARL JOHAN HOTELL': SERIF, NIO: FACE,
  'GRAND CAFÉ': SERIF, 'GRAND HOTEL': SERIF, FREIA: SERIF, 'URMAKER BJERKE': SERIF, DNB: FACE, 'TOSTRUPGÅRDEN': SERIF, 'JOE & THE JUICE': FACE, "STOCKFLETH'S": SERIF, 'SPORT OUTLET': FACE, FOLLESTAD: SERIF, OLIVIA: SERIF, 'EGER KARL JOHAN': FACE, BJERKE: SERIF, 'ARK BOKHANDEL': FACE,
  VOLT: FACE, LULULEMON: FACE, BOSS: FACE, KICKS: FACE, 'FJÄLLRÄVEN': FACE, 'MASSIMO DUTTI': SERIF, WEEKDAY: FACE, IKEA: FACE, DRESSMANN: FACE, "VICTORIA'S SECRET": SERIF, 'SVANEN BAR': SERIF, PARADIS: SERIF, 'VERO MODA': FACE, AMBIENTE: SERIF, 'BRANNVAKTEN': SERIF,
  'ARKADEN SHOPPING': FACE, 'FLYING TIGER': FACE, KAFFEBRENNERIET: SERIF, 'NEO TOKYO': FACE, PANDORA: SERIF, BIANCO: FACE, 'FOOT LOCKER': FACE, 'JACK & JONES': FACE, 'DELI DE LUCA': SERIF, GLITTER: SERIF, "LEVI'S": FACE, NARVESEN: FACE, CUTTERS: FACE, 'HELLY HANSEN': FACE, 'PEPPES PIZZA': SERIF,
  'DAVID-ANDERSEN': SERIF, 'SAMSON KONDITORI': SERIF, MAX: FACE, JAIPUR: SERIF, MARIMEKKO: FACE, ZARA: SERIF, SWATCH: FACE, PRADA: SERIF, 'LOUIS VUITTON': FACE, LUCID: FACE, 'MAX MARA': SERIF, CUBUS: FACE, CARLINGS: FACE, 'H&M': FACE, ARKET: FACE, 'BIK BOK': FACE, 'COMFORT HOTEL': FACE, NIKE: FACE, 'SIR WINSTON': SERIF,
  "MENDEL'S": SERIF, 'THE WILD ROVER': SERIF, SYNSAM: FACE, ONLY: FACE, NORMAL: FACE, 'WAY NOR': SERIF, PANDURO: FACE, CHANGE: FACE, 'KROGH OPTIKK': FACE, FOREX: FACE, 'LAWO TERRASSE': SERIF, STORTINGET: FACE, TIL: FACE,
} as const;
export type Name = keyof typeof NAMES;
/** Where each name is in the atlas, and how wide it is for its height. Filled in by `decals`. */
export const SIGN = {} as Record<Name, { cell: Cell; wide: number }>;

const ROW = 34, PICTURES = 620; // names above, pictures below
export const DECAL = {
  clock: cell(0, PICTURES, 160, 160), flag: cell(160, PICTURES, 220, 160), rail: cell(380, PICTURES, 256, 64, 0), tee: cell(380, PICTURES + 64, 96, 96), flowers: cell(0, PICTURES + 160, 256, 128), heather: cell(256, PICTURES + 160, 256, 128),
  lights: cell(478, PICTURES + 66, 60, 94, 4), frieze: cell(640, PICTURES, 256, 64), dial: cell(640, PICTURES + 64, 224, 224), script: cell(0, PICTURES + 288, 480, 112, 0), jet: cell(900, PICTURES, 120, 200), steps: cell(512, PICTURES + 160, 100, 100), tile: cell(512, PICTURES + 288, 112, 112, 0),
};

export const decals = (): THREE.CanvasTexture => canvas(SIZE, SIZE, (c) => {
  c.textBaseline = 'middle';
  let x = 0, y = 0;
  for (const [name, font] of Object.entries(NAMES) as [Name, string][]) {
    c.font = `${font === SERIF ? 'bold' : '800'} 26px ${font}`;
    const w = Math.ceil(c.measureText(name).width) + 8;
    if (x + w > SIZE) { x = 0; y += ROW; }
    c.fillStyle = '#ffffff'; c.fillText(name, x + 4, y + ROW / 2 + 1);
    SIGN[name] = { cell: cell(x, y, w, ROW, 1), wide: w / ROW };
    x += w;
  }
  const P = PICTURES, hand = (cx: number, cy: number, r: number, n: number, css: string, len: number, w: number): void => { c.strokeStyle = css; c.lineWidth = w; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; c.beginPath(); c.moveTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r); c.lineTo(cx + Math.sin(a) * (r - len), cy - Math.cos(a) * (r - len)); c.stroke(); } };
  c.fillStyle = '#2c3134'; c.beginPath(); c.arc(80, P + 80, 78, 0, 7); c.fill(); c.fillStyle = '#f4f1e6'; c.beginPath(); c.arc(80, P + 80, 69, 0, 7); c.fill(); hand(80, P + 80, 64, 12, '#1d2022', 16, 6);
  // The flag: red, with a blue cross in a white one.
  for (const [css, b] of [['#ba0c2f', 0], ['#ffffff', 40], ['#00205b', 20]] as const) { c.fillStyle = css; if (!b) c.fillRect(160, P, 220, 160); else { c.fillRect(160 + 80 - b / 2, P, b, 160); c.fillRect(160, P + 80 - b / 2, 220, b); } }
  // Iron railing, the sign of the underground, beds of flowers, and beds of heather for the cold months.
  c.strokeStyle = c.fillStyle = '#22272a'; c.lineWidth = 6; c.beginPath(); c.moveTo(380, P + 5); c.lineTo(636, P + 5); c.moveTo(380, P + 58); c.lineTo(636, P + 58); c.stroke(); c.lineWidth = 4;
  for (let i = 0; i < 8; i++) { const q = 396 + i * 32; c.beginPath(); c.moveTo(q, P + 4); c.lineTo(q, P + 60); c.stroke(); c.beginPath(); c.arc(q + 16, P + 31, 11, 0, 7); c.stroke(); }
  c.fillStyle = '#1b3f8f'; c.beginPath(); c.arc(428, P + 112, 46, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(428, P + 112, 37, 0, 7); c.fill(); c.fillStyle = '#1b3f8f'; c.fillRect(402, P + 90, 52, 12); c.fillRect(421, P + 90, 14, 48);
  for (const [x0, list, base] of [[0, ['#d8455c', '#e9b93c', '#f0e6ee', '#b64a9c', '#e2703a', '#8a3fa0'], '#3f6a30'], [256, ['#8d5a72', '#a77f86', '#6f7a4a', '#c3b7a8', '#7a4560'], '#5d5f3c']] as const) {
    c.fillStyle = base; c.fillRect(x0, P + 160, 256, 128);
    for (let i = 0; i < 620; i++) { c.fillStyle = i % 4 ? list[i % list.length] : base; c.beginPath(); c.arc(x0 + 5 + noise(i + x0) * 246, P + 165 + noise(i + 0.5) * 118, 3 + noise(i + 0.2) * 4, 0, 7); c.fill(); }
  }
  // Strings of lights, a carved frieze, the dial of the Freia clock and its lettering, a jet of water, joints of steps.
  for (let i = 0; i < 9; i++) { const g = c.createRadialGradient(508, P + 74 + i * 10, 0, 508, P + 74 + i * 10, 8); g.addColorStop(0, '#fff8e2'); g.addColorStop(0.35, 'rgba(255,226,160,.85)'); g.addColorStop(1, 'rgba(255,214,130,0)'); c.fillStyle = g; c.fillRect(482, P + 66, 52, 94); }
  c.fillStyle = '#d9d3c6'; c.fillRect(640, P, 256, 64); c.lineWidth = 5; for (const [css, o] of [['#837c6f', 2], ['#f3eee2', 0]] as const) { c.strokeStyle = css; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(656 + i * 32 + o, P + 32 + o, 12, i, i + 4.6); c.stroke(); } }
  c.fillStyle = '#f2f0ea'; c.beginPath(); c.arc(752, P + 176, 110, 0, 7); c.fill(); c.fillStyle = '#8f8257'; c.beginPath(); c.arc(752, P + 176, 92, 0, 7); c.fill(); hand(752, P + 176, 104, 12, '#fbfaf6', 30, 12);
  c.save(); c.translate(240, P + 346); c.transform(1, -0.06, -0.16, 1, 0, 0); c.textAlign = 'center'; c.lineJoin = 'round';
  c.font = 'italic 700 104px "Snell Roundhand", "Brush Script MT", "Segoe Script", Georgia, serif';
  c.strokeStyle = '#d3131f'; c.fillStyle = '#d3131f'; c.lineWidth = 11; c.strokeText('Freia', 0, 0); c.fillText('Freia', 0, 0);
  c.lineCap = 'round'; c.lineWidth = 12; c.beginPath(); c.moveTo(-30, 44); c.quadraticCurveTo(90, 22, 188, 30); c.quadraticCurveTo(226, 28, 214, -4); c.stroke(); c.beginPath(); c.moveTo(-200, -30); c.quadraticCurveTo(-120, -56, -20, -44); c.stroke(); c.restore();
  const g = c.createLinearGradient(0, P, 0, P + 200); g.addColorStop(0, 'rgba(255,255,255,.15)'); g.addColorStop(0.3, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(235,244,248,.35)'); c.fillStyle = g; c.beginPath(); c.moveTo(944, P + 198); c.quadraticCurveTo(952, P + 60, 960, P + 4); c.quadraticCurveTo(968, P + 60, 976, P + 198); c.fill();
  for (let i = 0; i < 160; i++) { c.fillStyle = 'rgba(255,255,255,.5)'; const t = noise(i), k = P + 10 + t * 186; c.fillRect(960 + (noise(i + 0.4) - 0.5) * (10 + t * 80), k, 2, 5); }
  // Chequered tiles at the door of the arcade.
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#f2f0ea' : ['#c9372f', '#2b5f9e', '#3c8a50', '#e0b23a', '#22252a'][Math.floor(noise(i * 8 + j) * 5)]; c.fillRect(512 + i * 14, P + 288 + j * 14, 14, 14); }
});

let panes: THREE.CanvasTexture | undefined;
/** The windows once for all streets that use them. */
/** Shader code for rooms(): the part of this picture with things on show. */
export const SHOWN = 'step(.21875, 1. - vMapUv.y) * step(1. - vMapUv.y, mix(.46875, .71875, step(vMapUv.x, .5)))';
export const windows = (): THREE.CanvasTexture => (panes ??= glass());

/** Granite slabs in rows across the street, 6 m square, for where one walks. */
export const slabs = (): THREE.CanvasTexture => canvas(512, 512, (c) => {
  c.fillStyle = '#a7a49d'; c.fillRect(0, 0, 512, 512);
  const rows = 8, h = 512 / rows;
  for (let r = 0; r < rows; r++) for (let x = -noise(r) * 110, i = 0; x < 512; i++) {
    const w = 76 + noise(r * 13 + i) * 60, k = 158 + Math.floor(noise(r * 7 + i * 3.1) * 34);
    c.fillStyle = `rgb(${k},${k - 2},${k - 7})`; c.fillRect(x, r * h, w, h); c.fillStyle = 'rgba(70,66,60,.55)'; c.fillRect(x, r * h, 2, h); x += w;
  }
  c.fillStyle = 'rgba(70,66,60,.55)'; for (let r = 0; r < rows; r++) c.fillRect(0, r * h, 512, 2);
  for (let i = 0; i < 5200; i++) { const g = Math.floor(120 + noise(i) * 110); c.fillStyle = `rgba(${g},${g},${g - 4},.25)`; c.fillRect(noise(i + 0.17) * 512, noise(i + 0.71) * 512, 2, 2); }
}, true);

/** Setts in rows across the street, 4 m square, for the part where cars drive. */
export const setts = (): THREE.CanvasTexture => canvas(512, 512, (c) => {
  c.fillStyle = '#57544f'; c.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 26; r++) for (let i = -1; i < 18; i++) {
    const w = 512 / 18, h = 512 / 26, k = 96 + Math.floor(noise(r * 19 + ((i + 18) % 18) * 1.7) * 52), warm = noise(r * 5.3 + ((i + 18) % 18)) > 0.8 ? 10 : 0;
    c.fillStyle = `rgb(${k + warm},${k},${k - 4})`; c.fillRect(i * w + (r % 2) * (w / 2) + 1.5, r * h + 1.5, w - 3, h - 3);
  }
}, true);
