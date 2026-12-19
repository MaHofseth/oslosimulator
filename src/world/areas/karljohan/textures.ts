import * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';

type Pen = CanvasRenderingContext2D;
export function canvas(w: number, h: number, draw: (c: Pen) => void, repeat = false): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Brick in 4.4 m squares, as Builder expects: 58 courses of 7.6 cm, six groups of two stretchers and a header. */
function masonry(mortar: string, tones: string[], blotch: string): THREE.Texture {
  return canvas(1024, 1024, (c) => {
    c.fillStyle = mortar; c.fillRect(0, 0, 1024, 1024);
    const course = 1024 / 58, group = 1024 / 6;
    // One colour at a time, as changing it is what takes time.
    tones.forEach((tone, t) => {
      c.fillStyle = tone; c.beginPath();
      for (let row = 0; row < 58; row++) {
        let x = -((row * 0.5 + (row % 4 > 1 ? 0.2 : 0)) % 1) * group;
        for (let i = 0; x < 1024; i++) {
          const w = group * (i % 3 === 2 ? 0.2 : 0.4);
          if (Math.floor(noise(row * 31.7 + (i % 18) * 3.3) * tones.length) === t) c.rect(x + 1.5, row * course + 1.5, w - 3, course - 3);
          x += w;
        }
      }
      c.fill();
    });
    // Soft unevenness that survives at a distance, when single bricks have blurred together.
    for (let i = 0; i < 14; i++) {
      const x = 150 + noise(i + 0.3) * 724, y = 150 + noise(i + 7.7) * 724, g = c.createRadialGradient(x, y, 0, x, y, 150);
      g.addColorStop(0, blotch); g.addColorStop(1, 'rgba(128,128,128,0)');
      c.fillStyle = g; c.fillRect(x - 150, y - 150, 300, 300);
    }
  }, true);
}

/** Nasjonalgalleriet: hand-made brick from salmon to violet, in pale mortar. */
export const red = () => masonry('#c4b5ab', ['#c48b75', '#bb7e69', '#cd9a82', '#b1735f', '#d3a48d', '#a8736a', '#c28672', '#b98878'], 'rgba(120,60,44,.10)');
/** Historisk museum: buff brick, light and even. */
export const buff = () => masonry('#b3a58a', ['#dcc7a2', '#d6bf99', '#e2cfad', '#cfb690', '#d9c39d', '#dfcaa7', '#cab18b'], 'rgba(150,115,66,.10)');

/** Near-white granite in courses of half a metre, tinted by vertex colour. 4 m square; smooth around (0.3, 0.4), where sculpture takes its colour. */
export const ashlar = () => canvas(512, 512, (c) => {
  c.fillStyle = '#e9e7e2'; c.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
    const k = 222 + Math.floor(noise(y * 7 + x + 0.4) * 26);
    c.fillStyle = `rgb(${k},${k - 1},${k - 5})`;
    for (const wrap of [0, 512]) c.fillRect(x * 128 + (y % 2) * 64 - wrap, y * 64, 128, 64);
  }
  for (let i = 0; i < 5000; i++) { const g = Math.floor(165 + noise(i) * 85); c.fillStyle = `rgba(${g},${g},${g - 4},.35)`; c.fillRect(noise(i + 0.17) * 512, noise(i + 0.71) * 512, 2, 2); }
  for (const [css, d] of [['rgba(255,255,255,.35)', 3], ['rgba(58,55,50,.3)', 0]] as const) {
    c.fillStyle = css;
    for (let y = 0; y < 8; y++) { c.fillRect(0, y * 64 + d, 512, 3); for (let x = 0; x < 4; x++) c.fillRect(x * 128 + (y % 2) * 64 + d, y * 64, 3, 64); }
  }
}, true);

/** Painted render and sheet metal: next to nothing, but not dead flat. */
export const plaster = () => canvas(256, 256, (c) => {
  c.fillStyle = '#f6f5f2'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const g = Math.floor(215 + noise(i) * 40); c.fillStyle = `rgba(${g},${g},${g - 2},.4)`; c.fillRect(noise(i + 0.17) * 256, noise(i + 0.71) * 256, 3, 3); }
}, true);

const SIZE = 1024;
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / SIZE, (x + w - pad) / SIZE, 1 - (y + pad) / SIZE];
export const GLASS = {
  great: cell(0, 0, 512, 512), low: cell(512, 0, 256, 256), top: cell(768, 0, 256, 256), portal: cell(512, 256, 256, 320), gallery: cell(768, 256, 160, 320),
  lancet: cell(928, 256, 96, 256), vent: cell(0, 512, 256, 128), grate: cell(256, 512, 128, 128), dark: cell(384, 512, 64, 64),
  palace: cell(0, 640, 160, 320), chapel: cell(160, 640, 160, 320), hall: cell(320, 640, 160, 320), study: cell(480, 640, 160, 384), green: cell(640, 640, 160, 384), oak: cell(800, 640, 160, 320),
};

export const glass = () => canvas(SIZE, SIZE, (c) => {
  const box = (x: number, y: number, w: number, h: number, css: string) => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  const pane = (x: number, y: number, w: number, h: number, hi = '#b4c5d0', lo = '#546672') => {
    const g = c.createLinearGradient(x, y, x + w * 0.5, y + h);
    g.addColorStop(0, hi); g.addColorStop(0.6, lo); g.addColorStop(1, '#39474f');
    c.fillStyle = g; c.fillRect(x, y, w, h);
  };
  /** Rows of panes between bars. The wall cuts round heads out of the rectangle; `head` draws the frame that follows the curve. */
  const sash = (x: number, y: number, w: number, h: number, cols: number, rows: number[], css: string, bar = 7, hi?: string, lo?: string) => {
    box(x, y, w, h, css);
    const pw = (w - bar * (cols + 1)) / cols; let q = y + bar;
    const total = rows.reduce((a, b) => a + b, 0), free = h - bar * (rows.length + 1);
    for (const r of rows) { const ph = (free * r) / total; for (let i = 0; i < cols; i++) pane(x + bar + i * (pw + bar), q, pw, ph, hi, lo); q += ph + bar; }
  };
  const head = (x: number, y: number, w: number, rise: number, css: string, line = 12) => {
    const r = ((w / 2) ** 2 + rise ** 2) / (2 * rise), a = Math.asin(w / 2 / r);
    c.strokeStyle = css; c.lineWidth = line; c.beginPath(); c.arc(x + w / 2, y + r + line / 2, r, -Math.PI / 2 - a, -Math.PI / 2 + a); c.stroke();
  };
  const BRONZE = '#3b2c25', LEAD = '#31383b';

  // Historisk museum. The great window over the entrance: three tall lights over three arched ones, all between stone posts.
  box(0, 0, 512, 512, '#b8b0a0');
  for (const [x, w] of [[14, 130], [166, 180], [368, 130]]) { sash(x, 10, w, 246, w > 150 ? 3 : 2, [1, 1, 1], BRONZE, 7, '#d2dee6', '#7d909d'); sash(x, 318, w, 184, 2, [1.3, 1], BRONZE, 7, '#a9bac5', '#4d5c67'); }
  box(0, 256, 512, 62, '#c3bbab');
  c.strokeStyle = '#847b6c'; c.lineWidth = 5;
  for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(26 + i * 42, 288, 15, 0, 5); c.stroke(); }
  sash(512, 0, 256, 256, 3, [1.5, 1.1], BRONZE); // ground floor: small panes in the lower part
  c.fillStyle = BRONZE; for (const x of [551, 634, 717]) c.fillRect(x, 150, 5, 104); c.fillRect(512, 200, 256, 5);
  head(512, 0, 256, 66, BRONZE);
  sash(768, 0, 256, 256, 3, [1, 1.25], BRONZE, 8, '#d6e2ea', '#74899a'); head(768, 0, 256, 116, BRONZE, 14);
  // Its doors: dark oak under a fanlight with ironwork.
  box(512, 256, 256, 320, '#2f211b'); pane(526, 268, 228, 110, '#59625f', '#262b2c');
  c.strokeStyle = '#2f211b'; c.lineWidth = 5; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(640, 380, 18 + i * 17, Math.PI, 0); c.stroke(); c.beginPath(); c.moveTo(640, 380); c.lineTo(640 + Math.cos(-i * 0.52) * 130, 380 + Math.sin(-i * 0.52) * 130); c.stroke(); }
  for (const x of [522, 644]) { box(x, 386, 102, 188, '#4a3126'); for (const [y, h] of [[396, 74], [480, 84]]) { box(x + 10, y, 82, h, '#37241c'); if (h < 80) pane(x + 16, y + 6, 70, h - 12, '#57615f', '#23282a'); } }
  sash(928, 256, 96, 256, 1, [1, 2.2], BRONZE, 8); head(928, 256, 96, 46, BRONZE, 10);
  box(0, 512, 256, 128, '#1d2022'); c.strokeStyle = '#4a4e50'; c.lineWidth = 4; for (let i = 1; i < 12; i++) { c.beginPath(); c.moveTo(i * 22, 512); c.lineTo(i * 22, 640); c.stroke(); } c.strokeRect(2, 560, 252, 34);

  // Nasjonalgalleriet: an arched light inside an arched window, and lattices in the plinth.
  sash(768, 256, 160, 320, 3, [1.5, 0.9, 1.5], LEAD, 7, '#9dafba', '#46545e'); head(768, 256, 160, 78, LEAD, 14);
  c.strokeStyle = LEAD; c.lineWidth = 8; c.beginPath(); c.arc(848, 336, 34, Math.PI, 0); c.stroke();
  box(256, 512, 128, 128, '#3a332b'); pane(264, 520, 112, 112, '#8c8468', '#3b3a33'); box(316, 512, 8, 128, '#3a332b');
  c.strokeStyle = 'rgba(225,215,190,.5)'; c.lineWidth = 2; for (let i = -6; i < 8; i++) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(264 + i * 16, 520); c.lineTo(264 + i * 16 + (s > 0 ? 112 : -112) + (s < 0 ? 112 : 0), 632); c.stroke(); }
  box(384, 512, 64, 64, '#1c2125');
  box(800, 640, 160, 320, '#7a4318'); pane(812, 650, 136, 92, '#5e5a4a', '#2a2a28'); c.strokeStyle = '#7a4318'; c.lineWidth = 7; c.beginPath(); c.arc(880, 742, 46, Math.PI, 0); c.stroke();
  for (const x of [812, 884]) { box(x, 752, 64, 200, '#b9671f'); pane(x + 10, 764, 44, 92, '#4d4538', '#24201c'); box(x + 10, 872, 44, 66, '#a35618'); }

  // The palace: casements with a cross bar; round heads on the ground floor; the passage behind the arcade.
  sash(0, 640, 160, 320, 2, [1, 1, 1], '#4d4237', 9, '#aebfcb', '#4c5a65');
  sash(160, 640, 160, 320, 2, [1.1, 1, 1], '#4d4237', 9, '#a8b9c4', '#4a5862'); head(160, 640, 160, 80, '#4d4237', 16);
  box(320, 640, 160, 320, '#6d6047'); pane(332, 652, 136, 120, '#c4a568', '#5b4a30'); for (const x of [332, 404]) { box(x, 784, 64, 170, '#3f362c'); pane(x + 8, 794, 48, 100, '#77705c', '#2a2823'); }

  // The university: tall windows of eight panes, and doors in bronze green.
  sash(480, 640, 160, 384, 2, [1, 1, 1, 1], '#2e3432', 8, '#9bacb5', '#47555e');
  box(640, 640, 160, 384, '#2b3f36'); c.fillStyle = '#16211d'; c.fillRect(652, 652, 136, 84);
  c.strokeStyle = '#5d7567'; c.lineWidth = 3; for (let i = 0; i < 9; i++) for (const d of [-1, 1]) { c.beginPath(); c.moveTo(652 + i * 17, d > 0 ? 652 : 736); c.lineTo(652 + i * 17 + 17, d > 0 ? 736 : 652); c.stroke(); }
  for (const x of [652, 724]) for (const y of [748, 838, 928]) { box(x, y, 64, 82, '#4c6a5b'); box(x + 9, y + 9, 46, 64, '#39544a'); }
});

export const DECAL = {
  pediment: cell(0, 0, 1024, 192), arms: cell(0, 192, 384, 192), panel: cell(384, 192, 320, 96), scroll: cell(384, 288, 320, 96), ring: cell(704, 192, 192, 192), rosette: cell(0, 384, 320, 96),
  gilt: cell(0, 480, 512, 128), spandrel: cell(512, 480, 256, 128), standard: cell(768, 480, 256, 176), flag: cell(896, 192, 128, 256), museum: cell(320, 384, 160, 96), lattice: cell(0, 608, 256, 96),
};

/** Carving, emblems and signs on a clear ground. */
export const decals = () => canvas(SIZE, SIZE, (c) => {
  const figure = (x: number, y: number, h: number, lean: number, css: string) => {
    c.save(); c.translate(x, y); c.rotate(lean); c.fillStyle = css;
    c.beginPath(); c.arc(0, -h * 0.9, h * 0.1, 0, 7); c.fill();
    c.beginPath(); c.ellipse(0, -h * 0.55, h * 0.15, h * 0.28, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-h * 0.13, -h * 0.5); c.lineTo(h * 0.13, -h * 0.5); c.lineTo(h * 0.2, 0); c.lineTo(-h * 0.2, 0); c.fill();
    c.lineWidth = h * 0.07; c.strokeStyle = css; c.beginPath(); c.moveTo(h * 0.1, -h * 0.72); c.lineTo(h * 0.32, -h * 0.5 - h * 0.25 * Math.sin(x)); c.moveTo(-h * 0.1, -h * 0.72); c.lineTo(-h * 0.3, -h * 0.4); c.stroke(); c.restore();
  };
  // Athena gives the clay figure its soul, in the pediment of Domus Media: bronze-dark figures, tallest in the middle.
  for (const [css, off] of [['#1d221f', 4], ['#4d5750', 0], ['#75817a', -2]] as const) for (let i = 0; i < 23; i++) {
    const x = 60 + i * 41, room = 178 * (1 - Math.abs(x - 512) / 500), h = Math.max(22, room * (0.78 + noise(i) * 0.18));
    figure(x + off, 188 + off * 0.5, h * (css === '#75817a' ? 0.82 : 1), (noise(i + 4) - 0.5) * 0.35 + (x < 512 ? 0.12 : -0.12), css);
  }
  // Historisk museum, over the great window: the arms with a lion on each side.
  c.save(); c.beginPath(); c.ellipse(192, 378, 188, 182, 0, Math.PI, 0); c.clip(); c.fillStyle = '#b4ad9f'; c.fillRect(0, 192, 384, 192);
  for (const [css, off] of [['#6f685b', 5], ['#d8d2c5', 0]] as const) {
    c.fillStyle = css; c.beginPath(); c.moveTo(150 + off, 252); c.lineTo(234 + off, 252); c.lineTo(234 + off, 320); c.quadraticCurveTo(226 + off, 358, 192 + off, 370); c.quadraticCurveTo(158 + off, 358, 150 + off, 320); c.fill();
    c.fillRect(164 + off, 216, 56, 26); c.lineCap = 'round'; c.strokeStyle = css; c.lineWidth = 15;
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(192 + d * 62 + off, 262); c.quadraticCurveTo(192 + d * 112 + off, 290, 192 + d * 78 + off, 368); c.moveTo(192 + d * 92 + off, 300); c.quadraticCurveTo(192 + d * 140 + off, 310, 192 + d * 150 + off, 368); c.stroke(); }
  }
  c.fillStyle = '#8c8576'; c.fillRect(184, 268, 16, 82); c.restore();
  // Its carved panels between the storeys, with interlace after the stave churches, and a plain running scroll.
  c.fillStyle = '#beb6a6'; c.fillRect(384, 192, 320, 96); c.lineWidth = 8;
  for (const [css, o] of [['#7d7566', 3], ['#d6cfbf', 0]] as const) { c.strokeStyle = css; for (const s of [-1, 1]) { c.beginPath(); for (let x = 0; x <= 300; x += 6) c.lineTo(394 + x + o, 240 + s * Math.sin((x / 300) * Math.PI * 5) * 30 + o); c.stroke(); } }
  for (const [css, o] of [['rgba(60,52,40,.6)', 3], ['#d2cabb', 0]] as const) { c.strokeStyle = css; for (let i = 0; i < 5; i++) { c.beginPath(); for (let t = 0; t <= 1; t += 0.1) c.lineTo(416 + i * 64 + o + Math.cos(t * 5 + (i % 2) * Math.PI) * 30 * (1 - t * 0.75), 336 + o + Math.sin(t * 5 + (i % 2) * Math.PI) * 30 * (1 - t * 0.75)); c.stroke(); } }
  // Nasjonalgalleriet: empty roundels, rosettes under the windows, and the gilt frieze.
  for (const [r, css, w] of [[78, '#5d574e', 22], [86, '#8d867a', 5], [62, '#3f3a34', 7]] as const) { c.strokeStyle = css; c.lineWidth = w; c.beginPath(); c.arc(800, 288, r, 0, 7); c.stroke(); }
  c.fillStyle = '#b9b2a2'; c.fillRect(0, 384, 320, 96); c.strokeStyle = '#81796a'; c.lineWidth = 5; c.strokeRect(10, 394, 104, 76); c.strokeRect(206, 394, 104, 76);
  c.beginPath(); c.arc(160, 432, 36, 0, 7); c.stroke(); for (let i = 0; i < 8; i++) { c.save(); c.translate(160, 432); c.rotate(i * 0.785); c.beginPath(); c.ellipse(0, -18, 7, 13, 0, 0, 7); c.stroke(); c.restore(); }
  c.fillStyle = '#d3a546'; c.fillRect(0, 480, 512, 128);
  for (let i = 0; i < 16; i++) {
    const x = i * 32;
    c.fillStyle = '#8a6526'; c.fillRect(x + 18, 484, 13, 22); // dentils
    for (const [css, o] of [['#8f6a2a', 2], ['#f0cc76', 0]] as const) { c.strokeStyle = c.fillStyle = css; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 16 + o, 590); c.lineTo(x + 16 + o, 536); c.stroke(); for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + 16 + o + (k - 2) * 5, 534 - (2 - Math.abs(k - 2)) * 4, 2.6, 13, (k - 2) * 0.45, 0, 7); c.fill(); } c.beginPath(); c.arc(x + o, 560, 13, 0.2, 2.9); c.stroke(); }
  }
  c.fillStyle = '#a27a33'; c.fillRect(0, 510, 512, 4); c.fillRect(0, 598, 512, 6);
  // White reliefs between the arches of the palace arcade.
  for (const [css, o] of [['#a9a596', 4], ['#f2efe6', 0]] as const) { c.strokeStyle = c.fillStyle = css; c.lineWidth = 9; for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(640 + d * (26 + i * 26) + o, 520 - i * 6 + o, 17 - i * 2, i, i + 4.4); c.stroke(); } c.beginPath(); c.ellipse(640 + o, 544 + o, 18, 42, 0, 0, 7); c.fill(); }
  // The royal standard: red with a golden lion.
  c.fillStyle = '#c21a2c'; c.fillRect(768, 480, 256, 176);
  c.strokeStyle = c.fillStyle = '#f0be2e'; c.lineCap = 'round'; c.lineWidth = 14; c.beginPath(); c.moveTo(880, 632); c.lineTo(892, 590); c.lineTo(884, 544); c.moveTo(928, 634); c.lineTo(906, 592); c.moveTo(888, 552); c.lineTo(850, 536); c.moveTo(888, 566); c.lineTo(852, 572); c.moveTo(908, 600); c.quadraticCurveTo(958, 596, 946, 528); c.stroke();
  c.lineWidth = 26; c.beginPath(); c.moveTo(902, 590); c.lineTo(888, 548); c.stroke(); c.beginPath(); c.arc(884, 526, 18, 0, 7); c.fill(); c.fillRect(868, 496, 32, 12); c.lineWidth = 6; c.beginPath(); c.moveTo(838, 590); c.lineTo(852, 504); c.stroke();
  // Banners of the museum: the magenta cloth with the three pointed heads.
  c.fillStyle = '#8f2b55'; c.fillRect(896, 192, 128, 256); c.fillStyle = '#f4dfe8'; for (const x of [936, 960, 984]) { c.beginPath(); c.moveTo(x - 11, 318); c.lineTo(x - 11, 282); c.lineTo(x, 262); c.lineTo(x + 11, 282); c.lineTo(x + 11, 318); c.fill(); }
  c.font = '700 17px Helvetica, Arial'; c.textAlign = 'center'; c.fillText('HISTORISK', 960, 352); c.fillText('MUSEUM', 960, 372);
  c.fillStyle = '#3d423f'; c.fillRect(320, 384, 160, 96); c.fillStyle = '#e8e6df'; c.font = '700 24px Helvetica, Arial'; c.fillText('HISTORISK', 400, 424); c.fillText('MUSEUM', 400, 452);
// Iron lattice on the roof of the palace.
  c.strokeStyle = '#3c4144'; c.lineWidth = 7; c.strokeRect(0, 614, 256, 82);
  for (let i = 0; i < 4; i++) { const x = i * 64; c.beginPath(); c.moveTo(x, 616); c.lineTo(x, 694); c.moveTo(x, 616); c.lineTo(x + 64, 694); c.moveTo(x + 64, 616); c.lineTo(x, 694); c.stroke(); c.beginPath(); c.arc(x + 32, 655, 16, 0, 7); c.stroke(); }
});
