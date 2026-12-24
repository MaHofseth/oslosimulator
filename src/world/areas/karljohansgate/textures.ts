import * as THREE from 'three';
import { KINDS, noise, type Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

const SIZE = 1024, WIDE = 2048;
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / SIZE, (x + w - pad) / SIZE, 1 - (y + pad) / SIZE];
/** The windows are twice as wide as they are high: the right half is all shops, lit or dark. */
const slot = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / WIDE, 1 - (y + h - pad) / SIZE, (x + w - pad) / WIDE, 1 - (y + pad) / SIZE];

/** Windows of the houses along the street: two rows of upper windows, then shops, and more shops in the right half. */
export const GLASS = {
  white: slot(0, 0, 128, 224), dark: slot(128, 0, 128, 224), cross: slot(256, 0, 128, 224), tall: slot(384, 0, 128, 224), bronze: slot(512, 0, 128, 224), blind: slot(640, 0, 128, 224), ribbon: slot(768, 0, 256, 160), loft: slot(768, 160, 64, 64),
  fashion: slot(0, 224, 256, 256), jewels: slot(256, 224, 256, 256), books: slot(512, 224, 256, 256), bags: slot(768, 224, 256, 256),
  cafe: slot(0, 480, 256, 256), dim: slot(256, 480, 256, 256), door: slot(512, 480, 160, 256), oak: slot(672, 480, 160, 256), slab: slot(832, 480, 128, 256), night: slot(960, 480, 64, 64),
  stairs: slot(0, 736, 128, 256), kiosk: slot(128, 736, 256, 160), ice: slot(384, 736, 256, 256), water: slot(640, 736, 256, 256),
  // Shops in the dark, a poster now and then, and more things on show.
  gloom: slot(1024, 0, 256, 256), shade: slot(1280, 0, 256, 256), murk: slot(1536, 0, 256, 256), notice: slot(1792, 0, 256, 256),
  bill: slot(1024, 256, 256, 256), flyer: slot(1280, 256, 256, 256), modes: slot(1536, 256, 256, 256), shoes: slot(1792, 256, 256, 256),
  gifts: slot(1024, 512, 256, 256), deli: slot(1280, 512, 256, 256), bistro: slot(1536, 512, 256, 256), greens: slot(1792, 512, 256, 256),
  blooms: slot(1024, 768, 256, 256), tech: slot(1280, 768, 256, 256), optic: slot(1536, 768, 256, 256), sport: slot(1792, 768, 256, 256),
};
export type Pane = keyof typeof GLASS;

/**
 * What each kind of shop window may show instead, and how often: the houses name a kind, and every window picks one of
 * these by where it is (see KINDS in landmarks/builder.ts). 'dim' is a shop in the dark, with a poster in some windows.
 */
export const SHOPS: Partial<Record<Pane, [Pane, number][]>> = {
  dim: [['dim', 4], ['gloom', 4], ['shade', 3], ['murk', 3], ['notice', 1], ['bill', 1], ['flyer', 1]],
  fashion: [['fashion', 3], ['modes', 3], ['shoes', 2], ['gloom', 1], ['bags', 1]],
  bags: [['bags', 3], ['shoes', 2], ['gifts', 2], ['modes', 1], ['dim', 1]],
  jewels: [['jewels', 3], ['optic', 2], ['gifts', 2], ['tech', 1], ['notice', 1]],
  books: [['books', 3], ['gifts', 1], ['sport', 1], ['flyer', 1], ['tech', 1], ['dim', 1]],
  cafe: [['cafe', 3], ['bistro', 3], ['deli', 2], ['shade', 1]],
  kiosk: [['kiosk', 3], ['greens', 2], ['blooms', 2], ['deli', 1]],
};
/** Light that the glass and the lamps inside give each window: a little warmer, cooler, darker or brighter. */
const TINTS = [[1, 1, 1], [1.07, 1, 0.9], [0.95, 0.97, 1], [1.05, 0.95, 0.94], [0.95, 1.03, 0.95], [0.88, 0.88, 0.88], [1.1, 1.06, 1], [1, 0.95, 0.86]] as const;
/** Each kind's pictures spread evenly through its list, so that windows next to each other differ. */
for (const [kind, list] of Object.entries(SHOPS) as [Pane, [Pane, number][]][]) {
  const order = list.flatMap(([p, n], i) => Array.from({ length: n }, (_, j) => [(j + (i + 0.5) / list.length) / n, p] as const)).sort((a, b) => a[0] - b[0]);
  KINDS.set(GLASS[kind], { cells: order.map(([, p]) => GLASS[p]), tints: TINTS });
}
export const glass = (): THREE.CanvasTexture => canvas(WIDE, SIZE, (c) => {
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
  // Shops with the lights off: little but the street in the glass, and shapes in the shadow behind it.
  const dark = (x: number, y: number, back: string, floor: string, show: () => void): void => {
    box(x, y, 256, 256, '#141517');
    const g = c.createLinearGradient(x, y, x, y + 256);
    g.addColorStop(0, back); g.addColorStop(1, floor); c.fillStyle = g; c.fillRect(x + 6, y + 6, 244, 244);
    c.save(); c.beginPath(); c.rect(x + 6, y + 6, 244, 244); c.clip(); show(); c.restore();
    const r = c.createLinearGradient(x, y, x + 220, y + 256);
    r.addColorStop(0, 'rgba(176,198,214,.5)'); r.addColorStop(0.3, 'rgba(140,160,176,.16)'); r.addColorStop(0.48, 'rgba(196,212,224,.3)'); r.addColorStop(0.6, 'rgba(90,104,114,.06)'); r.addColorStop(1, 'rgba(60,70,78,.1)');
    c.fillStyle = r; c.fillRect(x + 6, y + 6, 244, 244);
  };
  const MUTE = ['#5b4c40', '#3f4b54', '#6b5b3c', '#4b3b46', '#3d4b3e', '#63594d', '#2f3439'], round = (x: number, y: number, r: number, css: string): void => { c.fillStyle = css; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const words = (text: string, x: number, y: number, px: number, css: string): void => { c.fillStyle = css; c.font = `900 ${px}px Helvetica, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y); };
  // Shelves of goods, a counter and one lamp left on.
  dark(256, 480, '#4b4741', '#1b1a18', () => {
    for (let r = 0; r < 3; r++) { box(268, 548 + r * 46, 232, 4, '#262320'); for (let i = 0; i < 13; i++) { const h = 12 + noise(i + r * 17) * 24; box(271 + i * 17.6, 548 + r * 46 - h, 14, h, MUTE[Math.floor(noise(i * 2.3 + r) * MUTE.length)]); } }
    box(286, 690, 196, 46, '#2a231e'); box(286, 690, 196, 5, '#4d3f34');
    const l = c.createRadialGradient(440, 500, 0, 440, 500, 60); l.addColorStop(0, 'rgba(255,214,150,.35)'); l.addColorStop(1, 'rgba(255,214,150,0)'); c.fillStyle = l; c.fillRect(380, 486, 120, 100);
  });
  // Clothes on rails, a mirror and a dummy.
  dark(1024, 0, '#3f3b37', '#181716', () => {
    for (const [x0, y0, w] of [[1040, 70, 120], [1150, 96, 104]] as const) { box(x0, y0, w, 3, '#5a554e'); for (let i = 0; i * 10 < w - 8; i++) box(x0 + 2 + i * 10, y0 + 3, 8, 48 + noise(i + x0) * 34, MUTE[Math.floor(noise(i * 1.7 + x0) * MUTE.length)]); }
    box(1200, 170, 40, 76, 'rgba(140,150,156,.3)'); dummy(1080, 246, 104, '#3b3e46', '#26272a');
  });
  // A bar after closing time: bottles on the shelves, chairs up on the tables.
  dark(1280, 0, '#43362d', '#181411', () => {
    box(1292, 50, 232, 74, '#2a221c');
    for (let r = 0; r < 2; r++) { box(1292, 84 + r * 36, 232, 3, '#3d3128'); for (let i = 0; i < 19; i++) { const h = 14 + noise(i + r * 9) * 12; box(1296 + i * 12, 84 + r * 36 - h, 6, h, ['#3e5a44', '#6b4a2c', '#4a4f5a', '#7a6a4a'][(i + r) % 4]); } }
    box(1292, 140, 232, 34, '#3a2c22'); box(1292, 140, 232, 4, '#5a4636');
    c.strokeStyle = '#5a4838'; c.lineWidth = 3;
    for (const x of [1320, 1408, 1490]) { box(x - 26, 206, 52, 5, '#4a3a2e'); box(x - 3, 211, 6, 40, '#2c221b'); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 8, 206); c.lineTo(x + s * 14, 176); c.lineTo(x + s * 22, 176); c.lineTo(x + s * 22, 192); c.stroke(); } }
  });
  // Boxes on the floor and a blind drawn half down.
  dark(1536, 0, '#393c3f', '#1a1c1e', () => {
    for (let i = 0; i < 6; i++) { const h = 90 - noise(i + 3) * 40; box(1560 + i * 36, 246 - h, 28, h, MUTE[i % MUTE.length]); }
    for (let i = 0; i < 16; i++) box(1542, 6 + i * 8, 244, 6, i % 2 ? '#c6bfae' : '#d3ccba'); box(1542, 134, 244, 6, '#8b8475'); box(1660, 140, 2, 40, '#8b8475');
  });
  // Posters: a sale, somewhere to travel, and notes on the glass of an empty shop.
  dark(1792, 0, '#3c3a38', '#1a1918', () => {
    box(1834, 34, 172, 196, '#f2c230'); round(1920, 112, 58, '#d8402c'); words('SALG', 1920, 102, 40, '#fff6e0'); words('-50%', 1920, 138, 24, '#fff6e0');
    box(1852, 190, 136, 8, '#2b2a28'); box(1870, 206, 100, 6, '#2b2a28');
  });
  dark(1024, 256, '#46494b', '#1c1d1e', () => {
    box(1060, 290, 136, 190, '#24518a'); round(1150, 336, 20, '#f4d35e');
    c.fillStyle = '#e9eef2'; c.beginPath(); c.moveTo(1060, 420); c.lineTo(1100, 360); c.lineTo(1124, 392); c.lineTo(1150, 350); c.lineTo(1196, 420); c.fill();
    box(1060, 420, 136, 60, '#163a66'); box(1074, 436, 96, 8, '#ffffff'); box(1074, 452, 70, 6, '#9fb8d6'); box(1206, 380, 30, 110, '#3a3631');
  });
  dark(1280, 256, '#3e3c3a', '#1b1a19', () => {
    box(1300, 290, 120, 80, '#f3efe4'); words('LEDIG', 1360, 318, 30, '#2d6b4a'); box(1318, 342, 84, 5, '#6b6a66'); box(1330, 354, 60, 5, '#6b6a66');
    for (const [x, y, w, h, css, t] of [[1440, 300, 70, 96, '#e86a8c', 0.06], [1310, 392, 76, 60, '#9fcf6a', -0.05], [1404, 420, 64, 84, '#f1a43a', 0.04], [1478, 410, 46, 60, '#e6e2d6', -0.08]] as const) {
      c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(t); box(-w / 2, -h / 2, w, h, css);
      for (let k = 0; k < 3; k++) box(-w / 2 + 8, -h / 2 + 12 + k * 14, w - 16 - k * 8, 5, 'rgba(30,30,30,.55)');
      box(-8, -h / 2 - 4, 16, 8, 'rgba(240,236,220,.7)'); c.restore();
    }
  });
  // Lit shops: clothes in colour, shoes, things for the home, a bakery, a restaurant, fruit, flowers, telephones, glasses, skis.
  shop(1536, 256, '#f3e3df', '#b49c94', () => {
    box(1550, 300, 160, 4, '#8a8580'); for (let i = 0; i < 14; i++) { box(1554 + i * 11, 304, 9, 62 + noise(i + 40) * 30, ['#c9473d', '#efe6d2', '#2f5d7c', '#e3b04b', '#6d8f5a', '#1f2124', '#d98aa0'][i % 7]); box(1557 + i * 11, 298, 3, 6, '#8a8580'); }
    box(1590, 440, 120, 10, '#e9e2d4'); box(1596, 450, 6, 50, '#bdb4a6'); box(1698, 450, 6, 50, '#bdb4a6');
    for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) box(1596 + i * 22, 432 - k * 8, 20, 7, ['#2f5d7c', '#efe6d2', '#c9473d', '#6d8f5a', '#e3b04b'][(i + k) % 5]);
    dummy(1740, 500, 160, '#e3b04b', '#2f3a48');
  });
  shop(1792, 256, '#ebe7e1', '#a9a198', () => {
    for (let r = 0; r < 4; r++) {
      const y = 320 + r * 44; box(1804, y, 232, 5, '#cfc6b8');
      for (let i = 0; i < 7; i++) { const x = 1812 + i * 32; c.fillStyle = ['#1f1f22', '#8a5a34', '#c7c2b8', '#b23a35', '#2f5d7c', '#d9b25a', '#5b6b4a'][Math.floor(noise(i * 3.3 + r * 7) * 7)]; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 14); c.quadraticCurveTo(x + 6, y - 20, x + 12, y - 14); c.lineTo(x + 24, y - 8); c.quadraticCurveTo(x + 28, y, x + 24, y); c.fill(); }
    }
    box(1880, 480, 80, 26, '#d9cfc0');
  });
  shop(1024, 512, '#f0e6d6', '#a89478', () => {
    for (let r = 0; r < 3; r++) box(1036, 600 + r * 52, 232, 5, '#9c8566');
    for (let i = 0; i < 7; i++) { const x = 1050 + i * 32, css = ['#3e7f8f', '#d9774a', '#efe9dc', '#7a5a8c', '#c9a43c', '#4d7a52', '#b84a4a'][i]; c.fillStyle = css; c.beginPath(); c.ellipse(x, 584, 9, 16, 0, 0, 7); c.fill(); box(x - 4, 566, 8, 6, css); }
    c.lineWidth = 2; for (let i = 0; i < 6; i++) { round(1056 + i * 38, 634, 14, ['#f3efe6', '#d6e3e8', '#f1dcc4'][i % 3]); c.strokeStyle = ['#3e7f8f', '#b84a4a', '#c9a43c'][i % 3]; c.beginPath(); c.arc(1056 + i * 38, 634, 10, 0, 7); c.stroke(); }
    for (let i = 0; i < 4; i++) { const x = 1062 + i * 58; box(x - 2, 662, 4, 38, '#3a3532'); c.fillStyle = ['#e9c46a', '#f1ece0', '#e07a5f', '#a8c5b5'][i]; c.beginPath(); c.moveTo(x - 16, 676); c.lineTo(x + 16, 676); c.lineTo(x + 10, 656); c.lineTo(x - 10, 656); c.fill(); }
    box(1060, 724, 184, 24, '#8f7556');
  });
  shop(1280, 512, '#f1d9ad', '#7a5636', () => {
    box(1296, 548, 90, 62, '#2c2f2c'); for (let k = 0; k < 4; k++) box(1304, 560 + k * 12, 50 + noise(k + 61) * 26, 3, '#e8e4d8');
    for (let r = 0; r < 2; r++) { box(1296, 650 + r * 40, 224, 4, '#8a6440'); for (let i = 0; i < 7; i++) { c.fillStyle = ['#c98a45', '#b7743a', '#e0b070', '#a5652f'][(i + r) % 4]; c.beginPath(); c.ellipse(1312 + i * 31, 640 + r * 40, 13, 8 - (i % 2) * 2, 0, 0, 7); c.fill(); } }
    box(1296, 700, 224, 52, '#e9e3d8'); box(1296, 700, 224, 6, '#bba78e'); for (let i = 0; i < 9; i++) round(1310 + i * 24, 716, 8, ['#e7b65c', '#9b4f2e', '#f2e2c4', '#d9763a'][i % 4]);
    for (const x of [1420, 1470]) round(x, 560, 10, '#ffe3a3');
  });
  shop(1536, 512, '#2f4a3e', '#1f2a24', () => {
    c.strokeStyle = '#151a17'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) { const x = 1580 + i * 74; c.beginPath(); c.moveTo(x, 518); c.lineTo(x, 570); c.stroke(); const g = c.createRadialGradient(x, 578, 0, x, 578, 34); g.addColorStop(0, 'rgba(255,226,160,.95)'); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(x - 34, 544, 68, 68); }
    for (const x of [1596, 1690]) {
      box(x - 36, 690, 72, 26, '#f4f1ea'); box(x - 3, 716, 6, 40, '#262a27');
      for (const s of [-1, 1]) { box(x + s * 46 - 3, 670, 6, 86, '#6b4a32'); box(x + s * 46 - (s > 0 ? 15 : 3), 712, 18, 5, '#6b4a32'); }
      box(x - 14, 674, 4, 16, '#d8eef2'); box(x + 10, 674, 4, 16, '#d8eef2'); round(x, 684, 4, '#ffd27a');
    }
    c.fillStyle = '#3f7a46'; for (let i = 0; i < 30; i++) { c.beginPath(); c.ellipse(1764 + noise(i + 90) * 24 - 12, 640 + noise(i + 95) * 90, 8, 4, noise(i) * 3, 0, 7); c.fill(); } box(1754, 722, 22, 30, '#8a5a3c');
  });
  shop(1792, 512, '#f2ead8', '#9c8a6a', () => {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) {
      const x = 1806 + i * 57, y = 616 + r * 46, css = ['#d23b2e', '#f08a24', '#f2d03a', '#6aa84f', '#8e3b5e', '#3f7f3a'][Math.floor(noise(i * 5.1 + r * 3) * 6)];
      box(x, y, 52, 30, '#b48a5a'); box(x, y + 10, 52, 3, '#8a6a42'); for (let k = 0; k < 9; k++) round(x + 6 + (k % 5) * 10 + (k > 4 ? 5 : 0), y + (k > 4 ? -8 : -1), 6, css);
    }
    box(1806, 556, 110, 30, '#2c2f2c'); box(1814, 566, 60, 3, '#e8e4d8'); box(1814, 575, 40, 3, '#e8e4d8');
  });
  shop(1024, 768, '#eef0e6', '#8f9a86', () => {
    for (let i = 0; i < 6; i++) {
      const x = 1050 + i * 38, y = 900 + (i % 2) * 30, two = [['#e0457b', '#f7a1c4'], ['#f2c84b', '#fff1a8'], ['#c0392b', '#e74c3c'], ['#ffffff', '#f2eee4'], ['#8e5cc4', '#c3a3ea'], ['#f08a24', '#ffc078']][i];
      c.fillStyle = '#4f7a3a'; for (let k = 0; k < 12; k++) { c.beginPath(); c.ellipse(x + (noise(i * 13 + k) - 0.5) * 30, y - 10 - noise(i * 7 + k) * 40, 3, 9, noise(k + i) * 2 - 1, 0, 7); c.fill(); }
      for (let k = 0; k < 16; k++) round(x + (noise(i * 11 + k * 1.3) - 0.5) * 32, y - 22 - noise(i * 5 + k * 2.1) * 46, 4 + noise(k * 0.7 + i) * 3, two[k % 2]);
      box(x - 14, y, 28, 34, ['#6d7a80', '#3a4a52', '#8a8f86'][i % 3]);
    }
    box(1036, 964, 232, 36, '#6b7a62');
  });
  shop(1280, 768, '#f4f5f6', '#c9ccd0', () => {
    for (let i = 0; i < 3; i++) { const x = 1300 + i * 74, g = c.createLinearGradient(x, 810, x + 60, 850); g.addColorStop(0, ['#2b6cb0', '#d0563b', '#3a9a6b'][i]); g.addColorStop(1, ['#8fd3f4', '#f6c26b', '#c7e98a'][i]); box(x - 2, 808, 64, 42, '#1d1f22'); c.fillStyle = g; c.fillRect(x, 810, 60, 38); }
    box(1296, 920, 224, 12, '#e6e7e9'); box(1300, 932, 216, 60, '#d9dbde');
    for (let i = 0; i < 6; i++) { const x = 1306 + i * 36; box(x, 896, 18, 26, '#1d1f22'); box(x + 2, 898, 14, 22, ['#5b8def', '#ef8f5b', '#6bcf9a', '#c58fef', '#efd35b', '#5bc7ef'][i]); }
  });
  shop(1536, 768, '#f2f0ec', '#bdb6ac', () => {
    c.lineWidth = 2.5;
    for (let r = 0; r < 4; r++) { box(1548, 836 + r * 36, 150, 3, '#d6cfc4'); for (let i = 0; i < 5; i++) { const x = 1562 + i * 28, y = 828 + r * 36; c.strokeStyle = ['#1d1f22', '#8a5a34', '#b23a35', '#2f5d7c', '#c9a43c'][Math.floor(noise(i * 2.7 + r * 5) * 5)]; c.beginPath(); c.arc(x - 6, y, 5, 0, 7); c.stroke(); c.beginPath(); c.arc(x + 6, y, 5, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x - 1, y - 1); c.lineTo(x + 1, y - 1); c.stroke(); } }
    round(1744, 880, 34, '#9fb3bf'); c.strokeStyle = '#c9a43c'; c.lineWidth = 4; c.stroke(); box(1720, 940, 50, 60, '#d6cfc4');
  });
  shop(1792, 768, '#e9edf0', '#9aa3aa', () => {
    for (let i = 0; i < 7; i++) box(1812 + i * 15, 800 + (i % 3) * 6, 8, 170, ['#d23b2e', '#1f4e8c', '#f2d03a', '#2b2d31', '#3aa36b', '#e86a1c', '#ffffff'][i]);
    c.strokeStyle = '#1f2124'; c.lineWidth = 5; for (const x of [1940, 2010]) { c.beginPath(); c.arc(x, 950, 26, 0, 7); c.stroke(); }
    c.strokeStyle = '#c0392b'; c.beginPath(); c.moveTo(1940, 950); c.lineTo(1968, 910); c.lineTo(2000, 910); c.lineTo(2010, 950); c.moveTo(1968, 910); c.lineTo(1975, 950); c.lineTo(2000, 910); c.moveTo(1940, 950); c.lineTo(1975, 950); c.moveTo(1964, 902); c.lineTo(1976, 902); c.moveTo(1998, 910); c.lineTo(1996, 896); c.stroke();
  });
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
/** Shader code for rooms(): the part of this picture with things on show, two rows on the left and all of the right half. */
export const SHOWN = 'max(step(.21875, 1. - vMapUv.y) * step(1. - vMapUv.y, mix(.46875, .71875, step(vMapUv.x, .25))) * step(vMapUv.x, .5), step(.5, vMapUv.x))';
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
