import * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';

type Pen = CanvasRenderingContext2D;
function canvas(w: number, h: number, draw: (c: Pen) => void, repeat = false): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Plaster, dressed stone and metal, tinted by vertex colour. 4 m square, without joints. */
export const plain = () => canvas(256, 256, (c) => {
  c.fillStyle = '#eeece8'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) { const g = Math.floor(200 + noise(i) * 55); c.fillStyle = `rgba(${g},${g},${g - 3},.3)`; c.fillRect(noise(i + 0.17) * 256, noise(i + 0.71) * 256, 2, 2); }
}, true);

/** The National Museum: slabs of slate 3 to 9 cm thick and up to two metres long, no two alike. 4.4 m square. */
export const slate = () => canvas(1024, 1024, (c) => {
  c.fillStyle = '#75756f'; c.fillRect(0, 0, 1024, 1024);
  for (let y = 0, row = 0; y < 1024; row++) {
    const h = Math.min(1024 - y, 8 + Math.floor(noise(row * 3.7) * 13)), from = noise(row * 9.1) * 400;
    for (let x = from, i = 0; x < from + 1024; i++) {
      const n = noise(row * 17.3 + i * 5.9), w = Math.min(from + 1024 - x, 60 + noise(row * 7.7 + i * 2.3) * 330), g = 176 + (n - 0.5) * 78;
      c.fillStyle = `rgb(${g - 3},${g - 2},${g - 4 - n * 4})`;
      for (const wrap of [0, -1024]) c.fillRect(x + wrap, y, w - 1.5, h - 1.5);
      x += w;
    }
    y += h;
  }
}, true);

/** The National Library: rough granite blocks in courses of uneven height, brown, grey and reddish. 4.4 m square. */
export const rubble = () => canvas(1024, 1024, (c) => {
  c.fillStyle = '#8d8175'; c.fillRect(0, 0, 1024, 1024);
  const courses = [56, 38, 50, 34, 60, 44, 36, 54, 40, 52, 34, 58, 42, 48, 36, 62, 40, 54, 38, 50, 46, 52];
  for (let y = 0, row = 0; row < courses.length; row++) {
    const h = courses[row], from = noise(row * 4.1) * 200;
    for (let x = from, i = 0; x < from + 1024; i++) {
      const n = noise(row * 11.3 + i * 3.1), m = noise(row * 2.3 + i * 7.9), w = Math.min(from + 1024 - x, 30 + m * 84), g = 162 + (n - 0.5) * 36;
      for (const wrap of [0, -1024]) {
        c.fillStyle = `rgb(${g + 8 + m * 8},${g + 1 + m * 2},${g - 8})`; c.fillRect(x + wrap + 2, y + 2, w - 4, h - 4);
        c.fillStyle = 'rgba(255,240,220,.13)'; c.fillRect(x + wrap + 2, y + 2, w - 4, 5);
        c.fillStyle = 'rgba(20,14,10,.2)'; c.fillRect(x + wrap + 2, y + h - 8, w - 4, 6);
      }
      x += w;
    }
    y += h;
  }
  for (let i = 0; i < 9000; i++) { c.fillStyle = noise(i) > 0.5 ? 'rgba(255,240,225,.1)' : 'rgba(30,20,14,.14)'; c.fillRect(noise(i + 0.17) * 1024, noise(i + 0.71) * 1024, 5, 4); }
}, true);

/** The Light Hall: marble between sheets of glass, in staggered panels that differ a little in how much light they let out. */
export const panels = () => canvas(512, 512, (c) => {
  for (let row = 0; row < 4; row++) for (let i = -1; i < 2; i++) {
    const g = 236 + noise(row * 5.3 + ((i + 2) % 2) * 3.1) * 16, x = (i + (row % 2) / 2) * 256, y = row * 128;
    c.fillStyle = `rgb(${g},${g},${g - 2})`; c.fillRect(x, y, 256, 128);
    c.strokeStyle = 'rgba(150,158,162,.5)'; c.lineWidth = 1;
    for (let k = 0; k < 7; k++) { const a = y + 10 + noise(row * 3 + i + 5 + k * 1.7) * 108; c.beginPath(); c.moveTo(x + 4, a); c.bezierCurveTo(x + 90, a + 12 - k * 4, x + 160, a - 10 + k * 3, x + 252, a + 4); c.stroke(); }
    c.fillStyle = '#b3b8b8'; c.fillRect(x, y, 256, 3); c.fillRect(x, y, 3, 128);
  }
}, true);

const SIZE = 1024;
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / SIZE, (x + w - pad) / SIZE, 1 - (y + pad) / SIZE];
export const PANE = {
  museum: cell(0, 0, 256, 192), ribbon: cell(256, 0, 128, 128), recess: cell(384, 0, 128, 128),
  arch: cell(0, 192, 128, 256), door: cell(128, 192, 128, 256), slim: cell(256, 192, 64, 256), shop: cell(320, 192, 192, 256),
  leaded: cell(0, 448, 128, 256), small: cell(128, 448, 128, 128), chapel: cell(256, 448, 128, 256), gate: cell(384, 448, 128, 256), roof: cell(128, 576, 128, 128),
  sash: cell(0, 704, 128, 192), blind: cell(128, 704, 128, 192), dormer: cell(256, 704, 128, 128), bronze: cell(384, 704, 128, 256),
  curtain: cell(512, 0, 512, 512, 0), base: cell(512, 512, 512, 256, 0),
};

export const windows = () => canvas(SIZE, SIZE, (c) => {
  const fill = (x: number, y: number, w: number, h: number, css: string) => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  const pane = (x: number, y: number, w: number, h: number, hi = '#b4c8d6', lo = '#5d7383', end = '#3c4a54') => {
    const g = c.createLinearGradient(x, y, x + w * 0.5, y + h);
    g.addColorStop(0, hi); g.addColorStop(0.6, lo); g.addColorStop(1, end);
    c.fillStyle = g; c.fillRect(x, y, w, h);
  };
  // National Museum: large dark sheets, the office ribbons, and the deep recess towards the square.
  fill(0, 0, 256, 192, '#1b1e20'); for (let i = 0; i < 4; i++) pane(6 + i * 62, 8, 57, 176, '#8fb4c9', '#42596a');
  fill(256, 0, 128, 128, '#202325'); pane(264, 8, 112, 112, '#b3c9d6', '#5b7080'); fill(318, 8, 4, 112, '#202325');
  fill(384, 0, 128, 128, '#1c2023'); for (let i = 0; i < 2; i++) pane(388 + i * 62, 4, 58, 120, '#66777f', '#38444b');

  // Old station: two lights with a transom under the head, brown joinery. The wall cuts the round corners.
  fill(0, 192, 128, 256, '#4a3a2c'); for (const x of [9, 68]) { pane(x, 200, 51, 66, '#b5cfe8', '#6486ad'); pane(x, 274, 51, 78, '#a9c6e4', '#587ba3'); pane(x, 358, 51, 82, '#8fb0d2', '#486580'); }
  fill(128, 192, 128, 256, '#3a2a1e'); for (let i = 0; i < 3; i++) pane(138 + i * 37, 202, 34, 62, '#6d7f88', '#232c31');
  for (const x of [136, 194]) { fill(x, 276, 54, 166, '#4b3626'); pane(x + 8, 286, 38, 82, '#4c5b63', '#1f272c'); fill(x + 8, 380, 38, 52, '#382718'); }
  fill(256, 192, 64, 256, '#54422f'); pane(264, 200, 48, 240, '#a9c3da', '#577089');
  // Shops on the ground floor: lit inside, behind dark frames.
  fill(320, 192, 192, 256, '#1d1c1b'); fill(320, 192, 192, 56, '#2b2927');
  for (let i = 0; i < 2; i++) { pane(328 + i * 92, 256, 84, 186, '#8b8775', '#3a3731'); c.fillStyle = 'rgba(255,214,150,.2)'; c.fillRect(328 + i * 92, 262, 84, 66); }

  // Library: small leaded panes.
  const leaded = (x: number, y: number, w: number, h: number, nx: number, ny: number) => {
    fill(x, y, w, h, '#2c231d'); pane(x + 7, y + 7, w - 14, h - 14, '#aebdc4', '#5d6a72');
    c.fillStyle = '#241d18'; for (let i = 1; i < nx; i++) c.fillRect(x + (w * i) / nx - 2, y, 4, h); for (let j = 1; j < ny; j++) c.fillRect(x, y + (h * j) / ny - 2, w, 4);
  };
  leaded(0, 448, 128, 256, 3, 5); leaded(128, 448, 128, 128, 3, 4); leaded(256, 448, 128, 256, 4, 8);
  fill(384, 448, 128, 256, '#23352c'); pane(392, 456, 112, 76, '#5f6e6b', '#20302b'); for (const x of [390, 450]) { fill(x, 540, 56, 160, '#2d4639'); fill(x + 10, 552, 36, 58, '#1d2f26'); fill(x + 10, 624, 36, 62, '#1d2f26'); }
  fill(128, 576, 128, 128, '#788489'); for (let i = 0; i < 4; i++) pane(130 + i * 32, 578, 28, 124, '#b9ccd6', '#7d929d');

  // Majorstuhuset: dark casements in grey stone surrounds; some with the blinds down.
  for (const [x, down] of [[0, false], [128, true]] as const) {
    fill(x, 704, 128, 192, '#8b867d'); fill(x + 12, 712, 104, 172, '#4d4038');
    for (const d of [18, 67]) { pane(x + d, 718, 43, 46, '#bccbd4', '#6a7780'); pane(x + d, 772, 43, 106, '#acbbc4', '#566169'); if (down) fill(x + d, 718, 43, 118, '#b9b5ab'); }
  }
  fill(256, 704, 128, 128, '#5c7a6c'); pane(268, 718, 92, 102, '#a5b8c2', '#4a575f'); fill(311, 718, 6, 102, '#42564c');
  // Bronze door with lion's head rings on the gatehouses.
  fill(384, 704, 128, 256, '#39504a'); c.strokeStyle = '#7f9a8d'; c.lineWidth = 6; for (let j = 0; j < 3; j++) for (const x of [418, 478]) { c.beginPath(); c.arc(x, 750 + j * 80, 17, 0, 7); c.stroke(); }

  // Aker Brygge: four bays of two storeys, glass from floor to floor with pale screens behind it.
  fill(512, 0, 512, 512, '#5a656e');
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
    const x = 512 + i * 128, y = j * 256, n = noise(i * 3.1 + j * 7.7);
    pane(x + 5, y + 26, 118, 226, '#cfdde8', '#9db1c0', '#7f95a5');
    c.fillStyle = `rgba(226,232,235,${0.16 + n * 0.3})`; c.fillRect(x + 5, y + 26, 118, 40 + n * 170);
    fill(x + 5, y, 118, 24, '#93a0a9'); fill(x + 62, y, 3, 256, '#75828b');
  }
  fill(512, 512, 512, 256, '#16191b');
  for (let i = 0; i < 4; i++) { pane(518 + i * 128, 560, 116, 204, '#5d6a70', '#262c2f'); c.fillStyle = 'rgba(255,200,130,.28)'; c.fillRect(518 + i * 128, 566, 116, 50 + noise(i) * 60); }
});

export const DECAL = {
  museum: cell(0, 0, 512, 96), logo: cell(512, 0, 160, 144), ivy: cell(896, 0, 128, 256), medal: cell(704, 0, 128, 128),
  nobel: cell(0, 190, 640, 44), library: cell(0, 144, 512, 44), banner: cell(832, 0, 64, 512), rose: cell(640, 144, 112, 112),
  leaf: cell(0, 256, 256, 448), side: cell(256, 256, 160, 448), crown: cell(0, 704, 256, 112), fence: cell(416, 256, 256, 256), scroll: cell(672, 256, 64, 256), stone: cell(744, 256, 88, 160), rail: cell(416, 512, 256, 48),
};

export const decals = () => canvas(SIZE, SIZE, (c) => {
  const text = (s: string, x: number, y: number, w: number, font: string, css: string, gap = 0) => { c.fillStyle = css; c.font = font; c.letterSpacing = `${gap}px`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, w); c.letterSpacing = '0px'; };
  const line = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const ring = (x: number, y: number, r: number, a = 0, b = 7) => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
  text('Nasjonalmuseet', 256, 50, 500, '700 74px Helvetica, Arial, sans-serif', '#33333a');
  // The museum's mark: an N, two bows beside it and two under it.
  c.strokeStyle = '#34343c'; c.lineWidth = 17; line(526, 84, 526, 14); line(528, 16, 578, 82); line(580, 84, 580, 14);
  c.lineWidth = 14; ring(634, 30, 17, 1.7, 5.4); ring(634, 66, 17, 1.1, 4.6); ring(543, 134, 18, Math.PI, 0); ring(581, 134, 18, Math.PI, 0);
  text('NOBELS FREDSSENTER  •  NOBEL PEACE CENTER', 320, 212, 630, '600 30px Helvetica, Arial, sans-serif', '#5c5136', 1);
  text('VNIVERSITETSBIBLIOTEKET', 256, 167, 490, '700 36px Georgia, serif', '#4b4038', 4);
  // Gilt medallion over the doors of the Peace Center.
  for (const [r, css] of [[62, '#8d6f27'], [56, '#d8b552'], [46, '#b8923a']] as const) { c.fillStyle = css; c.beginPath(); c.arc(768, 64, r, 0, 7); c.fill(); }
  c.fillStyle = '#e6cb78'; c.beginPath(); c.ellipse(764, 54, 17, 22, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(768, 92, 28, 16, 0, Math.PI, 0); c.fill();
  c.strokeStyle = 'rgba(120,104,66,.6)'; c.lineWidth = 6; ring(696, 200, 50); for (let i = 0; i < 3; i++) ring(696 + Math.cos(i * 2.1 - 1.57) * 20, 200 + Math.sin(i * 2.1 - 1.57) * 20, 17);
  // Climbers on the slate.
  for (let i = 0; i < 620; i++) {
    const t = noise(i * 1.3), y = 4 + t * 248, wide = 14 + 44 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.55), g = noise(i * 2.7);
    c.fillStyle = `rgb(${58 + g * 44},${82 + g * 48},${34 + g * 22})`; c.beginPath(); c.ellipse(960 + (noise(i * 3.9) - 0.5) * 2 * wide, y, 5 + g * 4, 4 + g * 3, g * 6, 0, 7); c.fill();
  }
  // Banner on the library.
  c.fillStyle = '#33363a'; c.fillRect(832, 0, 64, 512); c.save(); c.translate(864, 250); c.rotate(Math.PI / 2); text('Nasjonalbiblioteket', 0, 2, 400, '700 42px Helvetica, Arial, sans-serif', '#eceae4'); c.restore();

  // Wrought iron of Vigelandsparken. The main gate: two leaves of wheels, each wheel full of spokes and coils.
  c.strokeStyle = c.fillStyle = '#1b1f20'; c.lineCap = 'butt';
  const coil = (x: number, y: number, r: number, turn: number, way: number) => { c.beginPath(); for (let t = 0; t <= 1; t += 0.06) { const a = turn + way * t * 6, q = r * (1 - t * 0.85); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.stroke(); };
  const wheel = (x: number, y: number, r: number) => { c.lineWidth = 4.5; ring(x, y, r); ring(x, y, r * 0.34); c.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; line(x + Math.cos(a) * r * 0.34, y + Math.sin(a) * r * 0.34, x + Math.cos(a) * r, y + Math.sin(a) * r); coil(x + Math.cos(a + 0.39) * r * 0.68, y + Math.sin(a + 0.39) * r * 0.68, r * 0.24, a, i % 2 ? 1 : -1); } };
  const frame = (x: number, y: number, w: number, h: number, t: number) => { c.lineWidth = t; c.strokeRect(x + t / 2, y + t / 2, w - t, h - t); };
  frame(0, 256, 127, 448, 7); frame(129, 256, 127, 448, 7);
  for (const x of [64, 192]) {
    for (const y of [326, 600]) wheel(x, y, 52);
    c.lineWidth = 4; for (const y of [268, 384, 396, 530, 542, 660]) line(x - 60, y, x + 60, y);
    for (const d of [-36, 0, 36]) for (const y of [424, 502]) { coil(x + d, y, 18, d, d < 0 ? 1 : -1); line(x + d, 396, x + d, 530); }
    for (let i = 0; i < 9; i++) line(x - 52 + i * 13, 660, x - 52 + i * 13, 700);
  }
  // The smaller gates: upright bars bent into angular loops.
  frame(256, 256, 160, 448, 7); c.lineWidth = 4;
  for (let i = 0; i < 9; i++) line(272 + i * 16, 440, 272 + i * 16, 700);
  for (const y of [436, 520, 620]) line(258, y, 414, y);
  for (const x of [296, 376]) { wheel(x, 570, 34); for (let k = 0; k < 4; k++) c.strokeRect(x - 30 + k * 7, 270 + k * 18, 60 - k * 14, 158 - k * 30); }
  line(336, 256, 336, 700);
  // Grid that carries the five lanterns over the main gate.
  frame(0, 704, 256, 112, 6); c.lineWidth = 4; line(0, 744, 256, 744); line(0, 776, 256, 776);
  for (let i = 0; i < 12; i++) { line(i * 21.3, 744, (i + 1) * 21.3, 776); line((i + 1) * 21.3, 744, i * 21.3, 776); ring(10.6 + i * 21.3, 724, 8); ring(10.6 + i * 21.3, 796, 8); }
  // Fence, and the twisted standards under each lantern.
  c.lineWidth = 6; for (const y of [262, 300, 494]) line(416, y, 672, y);
  c.lineWidth = 5; for (let i = 0; i < 12; i++) line(427 + i * 21.3, 258, 427 + i * 21.3, 510);
  c.lineWidth = 4; for (let i = 0; i < 6; i++) { ring(437.6 + i * 42.6, 281, 12); coil(437.6 + i * 42.6, 400, 17, 0, i % 2 ? 1 : -1); ring(437.6 + i * 42.6, 440, 12); }
  c.lineWidth = 7; line(704, 256, 704, 512); c.lineWidth = 5;
  for (let i = 0; i < 3; i++) { c.strokeRect(688, 268 + i * 82, 32, 18); for (const s of [-1, 1]) { ring(704 + s * 13, 306 + i * 82, 11); ring(704 + s * 13, 328 + i * 82, 11); } }
  // Pierced granite beside the main gate, drawn as its holes.
  c.fillStyle = 'rgba(24,26,24,.92)';
  for (const [x, y, w, h] of [[774, 262, 28, 10], [758, 278, 12, 34], [806, 278, 12, 34], [776, 284, 24, 14], [764, 320, 48, 10], [782, 336, 12, 14], [764, 356, 48, 10], [776, 388, 24, 14], [758, 374, 12, 34], [806, 374, 12, 34], [774, 408, 28, 8]]) c.fillRect(x, y, w, h);
  // Iron cresting on the roof of the old station.
  c.lineWidth = 4; line(416, 556, 672, 556); line(416, 528, 672, 528); for (let i = 0; i < 12; i++) { line(426 + i * 21.3, 514, 426 + i * 21.3, 558); ring(436.6 + i * 21.3, 542, 8); }
});
