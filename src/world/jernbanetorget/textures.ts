import * as THREE from 'three';
import { noise, type Cell } from '../landmarks/builder';

const SIZE = 1024;
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / SIZE, (x + w - pad) / SIZE, 1 - (y + pad) / SIZE];
function atlas(draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = el.height = SIZE;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export const WINDOW = {
  arch: cell(0, 0, 128, 256), door: cell(128, 0, 128, 256), shop: cell(256, 0, 256, 256), dining: cell(512, 0, 256, 256), hall: cell(768, 0, 256, 256),
  hotel: cell(0, 256, 256, 128), office: cell(256, 256, 256, 256), louvre: cell(512, 256, 128, 128), shutter: cell(640, 256, 128, 128), entrance: cell(768, 256, 256, 256),
  copper: cell(0, 384, 256, 128), ribbon: cell(512, 384, 256, 128),
};

/** Windows, doors and ribbed metal. */
export const windows = (): THREE.Texture => atlas((c) => {
  const box = (x: number, y: number, w: number, h: number, css: string) => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  const pane = (x: number, y: number, w: number, h: number, hi: string, lo: string) => {
    const g = c.createLinearGradient(x, y, x + w * 0.4, y + h);
    g.addColorStop(0, hi); g.addColorStop(0.6, lo); g.addColorStop(1, '#20282d');
    c.fillStyle = g; c.fillRect(x, y, w, h);
  };
  // Old station: two casements under a fanlight, dark frames.
  box(0, 0, 128, 256, '#4b443c');
  for (const x of [8, 68]) { pane(x, 8, 52, 78, '#8c9ca6', '#3a474f'); pane(x, 94, 52, 72, '#7a8b96', '#313d45'); pane(x, 174, 52, 74, '#6c7d88', '#2b363d'); }
  box(128, 0, 128, 256, '#35302b');
  pane(136, 8, 112, 80, '#8c9ca6', '#3a474f');
  for (const x of [136, 196]) { box(x, 96, 52, 156, '#4a3323'); pane(x + 8, 104, 36, 100, '#78828a', '#333c42'); }

  // Byporten: shop windows with lit goods behind, and the darker restaurant floor.
  box(256, 0, 256, 256, '#25302c');
  for (let i = 0; i < 4; i++) {
    pane(260 + i * 64, 6, 57, 244, '#93a7ab', '#4c6066');
    c.fillStyle = ['rgba(236,226,196,.5)', 'rgba(205,222,226,.42)', 'rgba(190,120,90,.35)', 'rgba(236,236,230,.5)'][i]; c.fillRect(264 + i * 64, 96 + (i % 2) * 26, 49, 140 - (i % 2) * 26);
  }
  box(512, 0, 256, 256, '#1d2523');
  for (let i = 0; i < 4; i++) { pane(516 + i * 64, 6, 57, 244, '#62747a', '#2a3436'); c.fillStyle = `rgba(228,184,116,${0.12 + 0.12 * noise(i + 4)})`; c.fillRect(520 + i * 64, 130, 49, 110); }

  // Oslo S: large brown frames.
  box(768, 0, 256, 256, '#3a2f2a');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) pane(772 + i * 64, 4 + j * 64, 57, 57, j < 2 ? '#7c8a91' : '#5b686e', '#2c363b');

  // Hotel floors: clear and milky panes in turn.
  box(0, 256, 256, 128, '#4c5a50');
  for (const [x, w, hi, lo] of [[4, 74, '#a9c2d6', '#5d7a91'], [82, 50, '#b9c9d2', '#9db2bf'], [136, 66, '#9fbad0', '#516c82'], [206, 46, '#b5c6d0', '#98adba']] as const) { pane(x, 260, w, 120, hi, lo); if (lo > '#9') box(x, 260, w, 120, '#a9bcc8'); }

  box(256, 256, 256, 256, '#c7b68b');
  for (const x of [270, 394]) { box(x - 5, 316, 114, 124, '#8f8261'); pane(x, 321, 50, 114, '#8fa0aa', '#3b4850'); pane(x + 54, 321, 50, 114, '#8fa0aa', '#3b4850'); }

  box(512, 256, 128, 128, '#c3c4bd');
  for (let i = 0; i < 12; i++) { box(512, 257 + i * 10.7, 128, 3.5, '#8f928c'); box(512, 261 + i * 10.7, 128, 2, '#d8d9d2'); }
  box(640, 256, 128, 128, '#5d5752');
  for (let i = 0; i < 10; i++) { box(640, 257 + i * 12.8, 128, 6, '#2c2a29'); box(640, 263 + i * 12.8, 128, 2, '#8a837b'); }

  // Entrance: a row of glazed doors under tall panes.
  box(768, 256, 256, 256, '#2e2521');
  for (let i = 0; i < 4; i++) { pane(772 + i * 64, 260, 57, 100, '#77858c', '#39444a'); pane(774 + i * 64, 372, 24, 134, '#8d9aa0', '#4c5557'); pane(804 + i * 64, 372, 24, 134, '#8d9aa0', '#4c5557'); }

  // Weathered copper: ribs, with brown showing through the green.
  box(0, 384, 256, 128, '#616f5c');
  for (let i = 0; i < 90; i++) { c.fillStyle = i % 3 ? 'rgba(72,66,48,.16)' : 'rgba(128,160,128,.16)'; c.fillRect(noise(i) * 230, 384 + noise(i + 50) * 120, 26 + noise(i + 9) * 60, 8); }
  for (let i = 0; i < 5; i++) { box(0, 384 + i * 26, 256, 5, '#3f483b'); box(0, 389 + i * 26, 256, 3, '#849279'); }
  box(512, 384, 256, 128, '#4a3d36');
  for (let i = 0; i < 4; i++) pane(516 + i * 64, 396, 57, 104, '#6d7a80', '#2e383d');
});

export const SIGN = {
  clock: cell(0, 0, 256, 256), small: cell(256, 0, 128, 128),
  hall: cell(0, 256, 768, 96), station: cell(0, 352, 768, 96), gate: cell(0, 448, 512, 96), tower: cell(0, 544, 512, 80), flag: cell(512, 448, 220, 160), amerika: cell(0, 640, 768, 80),
};
/** Letters and clock faces. The same picture lights them up a little. */
export const signs = (): THREE.Texture => atlas((c) => {
  // Tower clock: a broad red neon ring with marks, red hands on grey. A quarter to three, as on one of the photos.
  c.save(); c.translate(128, 128);
  c.lineWidth = 26; c.strokeStyle = '#ddd8d0'; c.beginPath(); c.arc(0, 0, 104, 0, 7); c.stroke();
  c.lineWidth = 8; c.strokeStyle = '#dd3b2a';
  for (const r of [89, 119]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
  c.fillStyle = '#55565a'; c.beginPath(); c.arc(0, 0, 85, 0, 7); c.fill();
  for (let i = 0; i < 12; i++) { c.save(); c.rotate((i / 12) * Math.PI * 2); c.fillStyle = '#b02c20'; c.fillRect(-3, -114, 6, 20); c.restore(); }
  c.fillStyle = '#e8412e';
  for (const [turn, length, width] of [[0.75, 78, 9], [0.229, 52, 13]]) { c.save(); c.rotate(turn * Math.PI * 2); c.fillRect(-width / 2, -length, width, length + 14); c.restore(); }
  c.restore();
  // Station clock in the attic of the old building.
  c.save(); c.translate(320, 64);
  for (const [r, css] of [[60, '#77736a'], [52, '#f2efe6']] as const) { c.fillStyle = css; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
  c.fillStyle = '#23211f';
  for (let i = 0; i < 12; i++) { c.save(); c.rotate((i / 12) * Math.PI * 2); c.fillRect(-2, -49, 4, 11); c.restore(); }
  for (const [turn, length, width] of [[0.75, 42, 5], [0.229, 28, 7]]) { c.save(); c.rotate(turn * Math.PI * 2); c.fillRect(-width / 2, -length, width, length + 6); c.restore(); }
  c.restore();
  const word = (text: string, x: number, y: number, w: number, h: number, font: string, css: string) => {
    c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = css; c.fillText(text, x + w / 2, y + h / 2 + 3, w - 16);
  };
  word('ØSTBANEHALLEN', 0, 256, 768, 96, '700 78px Georgia, serif', '#22b764');
  word('Oslo Sentralstasjon', 0, 352, 768, 96, '600 74px Helvetica, Arial, sans-serif', '#f4f1ea');
  word('BYPORTEN', 0, 448, 512, 96, '700 84px Helvetica, Arial, sans-serif', '#f4f4ee');
  word('TRAFIKANTEN', 0, 544, 512, 80, '700 68px Helvetica, Arial, sans-serif', '#f4f1ea');
  word('AMERIKALINJEN', 0, 640, 768, 80, '600 62px Georgia, serif', '#ece6d6');
  // National flag on the pole by the steps, 22:16.
  c.fillStyle = '#ba0c2f'; c.fillRect(512, 448, 220, 160);
  c.fillStyle = '#ffffff'; c.fillRect(572, 448, 40, 160); c.fillRect(512, 508, 220, 40);
  c.fillStyle = '#00205b'; c.fillRect(582, 448, 20, 160); c.fillRect(512, 518, 220, 20);
});
