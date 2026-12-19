import type * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

const SIZE = 1024, ROW = 34, P = 760; // names above, pictures below
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / SIZE, (x + w - pad) / SIZE, 1 - (y + pad) / SIZE];

const FACE = 'Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
/** Lettering on the houses, white so that each sign can have its own colour. Plain letters, not the shops' own. */
export const NAMES = {
  'DEN GAMLE MAJOR': SERIF, INTEROPTIK: FACE, 'GATE OF INDIA': SERIF, 'LOS TACOS': FACE, 'DIGG PIZZA': FACE, 'BELLAS HUS': SERIF, BRILLELAND: FACE, 'SANTA ROSA': SERIF, SYNSAM: FACE, SPILLBAREN: FACE, 'GUNNAR ØYE': SERIF, 'THE HIGHBURY PUB': SERIF, 'LES DEUX': FACE, BAGORAMA: FACE,
  'NORRØNA': FACE, KICKS: FACE, 'SMOOTHIE EXCHANGE': FACE, SAPATOS: FACE, DELI: FACE, LINDEX: FACE, ARK: FACE, VITUSAPOTEK: FACE, VESTSIDE: FACE, TILBORDS: FACE, 'SØSTRENE GRENE': SERIF, DRESSMANN: FACE, BOOTS: SERIF, TELENOR: FACE, NARVESEN: FACE, 'BAKER BRUN': SERIF, NILLE: FACE,
  'CLAS OHLSON': FACE, VIC: FACE, MATCH: FACE, CUBUS: FACE, CARLINGS: FACE, 'THON HOTEL': FACE, 'EL CAMINO': SERIF, CUTTERS: FACE, ZARA: SERIF, FOLLESTAD: SERIF, CHANGE: FACE, 'EMBLA BUNADER': SERIF, 'EL AROMA': SERIF, APOTEK: FACE, 'FALAFEL N JUICE': FACE, NIKITA: FACE, 'BRUN OG BLID': SERIF, 'MAJORSTUEN BLOMSTER': SERIF,
  'VALKYRIEN SKO': FACE, 'VALKYRIEN GRILL': FACE, KAFFEBRENNERIET: SERIF, VINMONOPOLET: FACE, '& OTHER STORIES': FACE, ARKET: FACE, 'BIK BOK': FACE, GULLBORGEN: SERIF, ELKJØP: FACE, SUBWAY: FACE, "KITCH'N": FACE, HAKONE: FACE, LETT: FACE, GANT: SERIF, RITUALS: FACE, 'OLIVIERS & CO': SERIF, LAGERHAUS: FACE,
  NORLI: FACE, MUSTI: FACE, 'FLYING TIGER': FACE, 'THE BROKER': SERIF, 'TRAKTØREN': SERIF, BYTIMO: SERIF, 'DAVID-ANDERSEN': SERIF, SAMSONITE: FACE, 'JOE & THE JUICE': FACE, 'VARSITY HEADWEAR': SERIF, 'POLARN O. PYRET': FACE, HESTRA: SERIF, 'HEGDEHAUGENS JERNVAREHANDEL': SERIF, 'URBAN PIONEERS': FACE, TELIA: FACE, 'KJELL & COMPANY': FACE,
  MESSAGE: FACE, 'FLEWÉ': SERIF, GARBO: SERIF, 'GINA TRICOT': FACE, 'OSLO MIKROBRYGGERI': SERIF, TATLER: SERIF, PANDURO: FACE, 'INSTITUT FRANÇAIS': SERIF, 'REMA 1000': FACE, 'KAFÉ ALBIN': SERIF, VADIO: SERIF, JOKER: FACE, 'BÁNH MÌ': FACE, 'SVERRE SÆTRE': SERIF, MOCCA: SERIF, DUGG: FACE, FLANEUR: SERIF, 'PERFECT HAIR': FACE, 'CATHRINE HAMMEL': SERIF, 'BRISKEBY OPTIKK': SERIF, ZENIT: FACE,
} as const;
export type Name = keyof typeof NAMES;
/** Where each name is in the atlas, and how wide it is for its height. Filled in by `decals`. */
export const SIGN = {} as Record<Name, { cell: Cell; wide: number }>;

export const DECAL = { rail: cell(0, P, 256, 64, 0), spears: cell(256, P, 256, 96, 0), picket: cell(512, P, 256, 96, 0), clock: cell(768, P, 160, 160), flowers: cell(0, P + 100, 256, 128), tracery: cell(256, P + 100, 128, 160), flag: cell(390, P + 100, 120, 88), heather: cell(514, P + 100, 250, 128) };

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
  const line = (x0: number, y0: number, x1: number, y1: number, w: number): void => { c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  // The railing of a balcony, an iron fence with points, and one of white boards.
  c.strokeStyle = c.fillStyle = '#22272a'; line(0, P + 5, 256, P + 5, 8); line(0, P + 58, 256, P + 58, 6); for (let i = 0; i < 16; i++) line(8 + i * 16, P + 4, 8 + i * 16, P + 60, 3.4); for (let i = 0; i < 4; i++) { c.lineWidth = 3; c.beginPath(); c.arc(32 + i * 64, P + 32, 13, 0, 7); c.stroke(); }
  line(256, P + 26, 512, P + 26, 6); line(256, P + 84, 512, P + 84, 6); for (let i = 0; i < 12; i++) { const q = 267 + i * 21.3; line(q, P + 14, q, P + 96, 5); c.beginPath(); c.moveTo(q - 6, P + 16); c.lineTo(q, P + 1); c.lineTo(q + 6, P + 16); c.fill(); }
  c.fillStyle = '#cfccc2'; c.fillRect(512, P + 24, 256, 9); c.fillRect(512, P + 70, 256, 9); c.fillStyle = '#f3f1e9'; for (let i = 0; i < 10; i++) { const q = 515 + i * 25.6; c.beginPath(); c.moveTo(q, P + 96); c.lineTo(q, P + 14); c.lineTo(q + 9, P + 3); c.lineTo(q + 18, P + 14); c.lineTo(q + 18, P + 96); c.fill(); }
  c.fillStyle = '#e9e4d4'; c.beginPath(); c.arc(848, P + 80, 78, 0, 7); c.fill(); c.fillStyle = '#23282b'; c.beginPath(); c.arc(848, P + 80, 70, 0, 7); c.fill(); c.strokeStyle = '#e8cf86';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, q = Math.cos(a), r = Math.sin(a); line(848 + q * 50, P + 80 + r * 50, 848 + q * 64, P + 80 + r * 64, 7); } line(848, P + 80, 848 + 34, P + 80 - 20, 8); line(848, P + 80, 848 - 12, P + 80 - 56, 6);
  for (const [x0, w, list, base] of [[0, 256, ['#d8455c', '#e9b93c', '#f0e6ee', '#b64a9c', '#e2703a', '#8a3fa0'], '#3f6a30'], [514, 250, ['#8d5a72', '#a77f86', '#6f7a4a', '#c3b7a8', '#7a4560'], '#5d5f3c']] as const) { c.fillStyle = base; c.fillRect(x0, P + 100, w, 128); for (let i = 0; i < 620; i++) { c.fillStyle = i % 4 ? list[i % list.length] : base; c.beginPath(); c.arc(x0 + 5 + noise(i + 3) * (w - 10), P + 105 + noise(i + 0.5) * 118, 3 + noise(i + 0.2) * 4, 0, 7); c.fill(); } }
  // Leaded glass between stone bars, for a church: two lancets and a ring under one point.
  c.fillStyle = '#2b3138'; c.fillRect(256, P + 100, 128, 160); for (let i = 0; i < 150; i++) { c.fillStyle = ['#3b4b5c', '#54606a', '#6a5a4a', '#3d5548', '#5d3f42', '#7b8790'][i % 6]; c.fillRect(258 + noise(i) * 118, P + 102 + noise(i + 0.4) * 150, 8, 10); }
  c.strokeStyle = '#b9a98f'; line(320, P + 130, 320, P + 260, 9); line(260, P + 100, 260, P + 260, 8); line(380, P + 100, 380, P + 260, 8); c.lineWidth = 8; c.beginPath(); c.arc(320, P + 134, 20, 0, 7); c.stroke(); for (const q of [290, 350]) { c.beginPath(); c.arc(q, P + 184, 28, Math.PI, 0); c.stroke(); }
  for (const [css, b] of [['#ba0c2f', 0], ['#ffffff', 22], ['#00205b', 11]] as const) { c.fillStyle = css; if (!b) c.fillRect(390, P + 100, 120, 88); else { c.fillRect(390 + 43 - b / 2, P + 100, b, 88); c.fillRect(390, P + 144 - b / 2, 120, b); } }
});

/** Painted boards lying one over the other, light so that the house can give them its colour. One picture is 4.4 m wide and high. */
export const boards = (): THREE.CanvasTexture => canvas(256, 256, (c) => {
  for (let i = 0; i < 22; i++) {
    const y = (i * 256) / 22, h = 256 / 22, k = 232 + Math.floor(noise(i) * 16), g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgb(${k - 78},${k - 80},${k - 82})`); g.addColorStop(0.14, `rgb(${k - 8},${k - 9},${k - 12})`); g.addColorStop(1, `rgb(${k},${k},${k - 3})`); c.fillStyle = g; c.fillRect(0, y, 256, h + 1);
    const x = noise(i + 0.5) * 256; c.fillStyle = 'rgba(70,64,58,.4)'; c.fillRect(x, y, 1.5, h);
  }
}, true);
