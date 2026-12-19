/** Everything printed, woven or grained inside the shop: one atlas of 1024 pixels, and one worn surface that repeats. */
import * as THREE from 'three';
import { GENRES, motif, seeded, words, type Genre, type Pen } from './records';

export type Cell = readonly [u0: number, v0: number, u1: number, v1: number];
type Draw = (c: Pen, w: number, h: number, r: () => number) => void;

const SIZE = 1024, SANS = 'bold $ "Helvetica Neue", Helvetica, Arial, sans-serif', LIGHT = '$ "Helvetica Neue", Helvetica, Arial, sans-serif', HAND = '$ "Marker Felt", "Comic Sans MS", "Segoe Print", cursive', FAT = '$ "Cooper Black", "Arial Rounded MT Bold", Georgia, serif', TALL = '$ Impact, "Arial Narrow Bold", sans-serif', ROUND = 'bold $ Futura, "Century Gothic", "Trebuchet MS", sans-serif';
const box = (c: Pen, css: string | CanvasGradient, x: number, y: number, w: number, h: number) => { c.fillStyle = css; c.fillRect(x, y, w, h); };
const disc = (c: Pen, css: string | CanvasGradient, x: number, y: number, r: number) => { c.fillStyle = css; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

/** The seven stars from the tip of the handle to the front of the bowl, as they stand in the sky; x 0..1, y in the same unit. */
export const STARS: readonly (readonly [x: number, y: number])[] = [[0, 0], [0.14, 0.243], [0.32, 0.291], [0.556, 0.335], [0.69, 0.19], [1, 0.308], [0.99, 0.54]];
export const LINES: readonly (readonly [number, number])[] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]];
const plough = (c: Pen, x: number, y: number, w: number, css: string, dot: number) => {
  c.strokeStyle = css; c.lineWidth = dot * 0.45; c.beginPath();
  for (const [a, b] of LINES) { c.moveTo(x + STARS[a][0] * w, y - STARS[a][1] * w); c.lineTo(x + STARS[b][0] * w, y - STARS[b][1] * w); }
  c.stroke(); for (const [a, b] of STARS) disc(c, css, x + a * w, y - b * w, dot);
};

const centre = { align: 'center' as const };
const posters: Draw[] = [
  (c, w, h, r) => { box(c, '#10182e', 0, 0, w, h); for (let i = 0; i < 90; i++) disc(c, `rgba(255,255,255,${0.15 + r() * 0.5})`, r() * w, r() * h, 0.4 + r()); plough(c, 18, h * 0.6, w - 36, '#ffe3a1', 3); c.fillStyle = '#ffe3a1'; words(c, 'Karlsvogna', w / 2, 10, w - 18, 25, FAT, centre); c.fillStyle = '#cfd8ea'; words(c, 'stjernehimmelen over Oslo', w / 2, h - 26, w - 18, 12, LIGHT, centre); },
  (c, w, h) => { box(c, '#f3e4c4', 0, 0, w, h); disc(c, '#e2572b', w / 2, h * 0.47, 42); c.fillStyle = '#20302c'; motif(c, 'cabin', w / 2, h * 0.49, 62); words(c, 'Cabin Without Water', w / 2, 10, w - 16, 23, ROUND, { ...centre, lines: 2 }); words(c, 'spiller i butikken', w / 2, h - 52, w - 18, 15, LIGHT, centre); words(c, 'torsdag kl. 18', w / 2, h - 32, w - 18, 18, ROUND, centre); },
  (c, w, h) => { box(c, '#111', 0, 0, w, h); c.fillStyle = '#c3202b'; motif(c, 'goat', w / 2, h * 0.46, 92); c.fillStyle = '#e9e0cf'; words(c, 'Goat Tribunal', w / 2, 10, w - 16, 25, 'bold $ Georgia, serif', centre); words(c, 'Retten er satt. Turné i mørketiden.', w / 2, h - 44, w - 20, 14, LIGHT, { ...centre, lines: 2, lead: 1.2 }); },
  (c, w, h) => { box(c, '#2aa39a', 0, 0, w, h); for (let i = 0; i < 7; i++) { c.strokeStyle = i % 2 ? '#f6e7c1' : '#ee5a36'; c.lineWidth = 8; c.beginPath(); c.arc(w / 2, h + 6, 22 + i * 14, Math.PI, 0); c.stroke(); } c.fillStyle = '#fff7df'; words(c, 'Plate messe', w / 2, 10, w - 14, 40, FAT, { ...centre, lines: 2, lead: 0.95 }); },
  (c, w, h) => { box(c, '#f6d21f', 0, 0, w, h); c.fillStyle = '#111'; motif(c, 'tram', w / 2, h * 0.62, 88); words(c, 'TRIKKEROCK', w / 2, 8, w - 14, 34, TALL, centre); words(c, 'De ubetalte billettene + gjester', w / 2, 40, w - 18, 13, SANS, { ...centre, lines: 2, lead: 1.15 }); words(c, 'Stortorvet', w / 2, h - 30, w - 18, 20, SANS, centre); },
  (c, w, h) => { box(c, '#f2c6cf', 0, 0, w, h); c.fillStyle = '#7c1f33'; motif(c, 'umbrella', w / 2, h * 0.58, 82, 0.2); words(c, 'Velvet Umbrella', w / 2, 12, w - 16, 25, FAT, { ...centre, lines: 2, lead: 1 }); words(c, 'høstturné', w / 2, h - 30, w - 18, 17, LIGHT, centre); },
  (c, w, h) => { box(c, '#f7f4ea', 0, 0, w, h); for (let i = 0; i < 4; i++) disc(c, ['#e2572b', '#1f5fa8', '#f2b134', '#111'][i], w * (0.32 + 0.36 * (i % 2)), h * (0.34 + 0.25 * (i >> 1)), 27); c.fillStyle = '#111'; words(c, 'rett fra rilla', 12, 10, w - 20, 22, SANS); words(c, 'lytt, bla, spør', 12, h - 30, w - 20, 16, LIGHT); },
  (c, w, h, r) => { box(c, '#3c1f4d', 0, 0, w, h); for (let i = 0; i < 60; i++) { c.fillStyle = ['#f25f5c', '#ffe066', '#37c2b1'][i % 3]; c.globalAlpha = 0.75; c.save(); c.translate(w / 2, h / 2); c.rotate(i * 0.42); c.fillRect(14 + r() * 18, 0, 14 + r() * 26, 3); c.restore(); } c.globalAlpha = 1; c.fillStyle = '#ffe9b8'; words(c, 'Boom Bap Bakery', w / 2, 8, w - 14, 24, TALL, centre); words(c, 'åpne dekk hver fredag', w / 2, h - 26, w - 16, 14, SANS, centre); },
];
const notes = ['Anbefales!', 'Ny inn', 'Lokale helter', 'Spill høyt', 'Ukas favoritt', 'Må høres'];
const sheets: Draw[] = [
  (c, w) => { words(c, 'Ta ut plata, kjenn på den, bær den til kassa.', w / 2, 14, w - 14, 15, SANS, { ...centre, lines: 5, lead: 1.2 }); },
  (c, w, h) => { words(c, 'Konserter i butikken', w / 2, 8, w - 12, 15, SANS, { ...centre, lines: 2, lead: 1.1 }); for (let i = 0; i < 6; i++) { box(c, '#555', 10, 50 + i * 10, 16, 3); box(c, '#999', 30, 50 + i * 10, 20 + ((i * 17) % 26), 3); } c.fillStyle = '#c33'; motif(c, 'mic', w - 18, h - 18, 22); },
  (c, w, h) => { words(c, 'Ring på bjella', w / 2, 10, w - 12, 16, HAND, { ...centre, lines: 2 }); c.fillStyle = '#e2572b'; motif(c, 'heart', w / 2, h * 0.66, 34); },
  (c, w, h) => { words(c, 'Katten heter Vinyl', w / 2, 8, w - 12, 15, HAND, { ...centre, lines: 2 }); words(c, '(den er ute)', w / 2, h - 20, w - 12, 12, HAND, centre); disc(c, '#333', w / 2, h * 0.62, 15); c.fillStyle = '#333'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w / 2 + s * 14, h * 0.6); c.lineTo(w / 2 + s * 13, h * 0.42); c.lineTo(w / 2 + s * 3, h * 0.52); c.fill(); disc(c, '#f4d24b', w / 2 + s * 6, h * 0.6, 2.6); } },
];
const spines: Draw = (c, w, h, r) => {
  box(c, '#15110e', 0, 0, w, h); const hues = ['#e9e2d0', '#d8d2c4', '#b23a2c', '#23466e', '#1a1a1c', '#e3a735', '#2f6b54', '#7c2f55', '#f1efe8', '#c9613a', '#4c8fa8', '#26231f'];
  for (let x = 0; x < w;) { const t = 1 + Math.floor(r() * 2.4), top = Math.floor(r() * 5); box(c, hues[Math.floor(r() * hues.length)], x, top, t, h - top); if (t > 1) { box(c, r() < 0.5 ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.75)', x + 0.5, 12 + r() * 14, 1, 12 + r() * 34); } x += t + (r() < 0.3 ? 1 : 0); }
};

/** name, width, height and how it is drawn, from its own top left corner. */
const ART: [name: string, w: number, h: number, draw: Draw][] = [
  ['plain', 16, 16, (c, w, h) => box(c, '#fff', 0, 0, w, h)],
  // Pale, so that a vertex colour decides between ply, oak and walnut. The grain runs across.
  ['wood', 256, 160, (c, w, h, r) => { box(c, '#e4e0da', 0, 0, w, h); for (let i = 0; i < 260; i++) { const y = r() * h, k = r(); c.strokeStyle = k < 0.5 ? `rgba(70,45,25,${0.04 + k * 0.17})` : `rgba(255,250,240,${k * 0.2})`; c.lineWidth = 0.5 + r() * 1.8; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + r() * 9 - 4, w * 0.6, y + r() * 9 - 4, w, y); c.stroke(); } for (let i = 0; i < 3; i++) { const x = r() * w, y = r() * h; c.strokeStyle = 'rgba(80,50,30,.35)'; for (let k = 1; k < 5; k++) { c.beginPath(); c.ellipse(x, y, k * 6, k * 2, 0, 0, 7); c.stroke(); } } }],
  ...GENRES.flatMap((g): typeof ART => [
    [`sign ${g}`, 248, 54, (c, w, h) => { box(c, '#121212', 0, 0, w, h); box(c, '#f4f1e8', 0, h - 5, w, 2); c.fillStyle = '#f7f4ea'; words(c, g.toLowerCase(), 14, 5, w - 82, 40, SANS); plough(c, w - 48, 32, 36, '#f3b13c', 2); }],
    [`white ${g}`, 124, 36, (c, w, h) => { box(c, '#f6f4ee', 0, 0, w, h); c.fillStyle = '#141414'; words(c, g.toLowerCase(), w / 2, 4, w - 12, 25, SANS, centre); }],
    [`black ${g}`, 124, 36, (c, w, h) => { box(c, '#141414', 0, 0, w, h); c.fillStyle = '#f6f4ee'; words(c, g.toLowerCase(), w / 2, 4, w - 12, 25, SANS, centre); }],
  ]),
  ...posters.map((draw, i): (typeof ART)[number] => [`poster${i}`, 124, 178, draw]),
  ...notes.map((t, i): (typeof ART)[number] => [`note${i}`, 80, 42, (c, w, h) => { box(c, i % 3 === 0 ? '#ffe04a' : i % 3 === 1 ? '#fbfaf5' : '#f9a9b8', 0, 0, w, h); c.fillStyle = '#222'; words(c, t, w / 2, 5, w - 8, 19, HAND, { ...centre, lines: 2, lead: 0.95 }); }]),
  ...sheets.map((draw, i): (typeof ART)[number] => [`sheet${i}`, 84, 118, (c, w, h, r) => { box(c, '#fbfaf6', 0, 0, w, h); c.fillStyle = '#1b1b1b'; draw(c, w, h, r); }]),
  ['board', 440, 158, (c, w, h, r) => { const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6); g.addColorStop(0, '#1c2748'); g.addColorStop(1, '#0a0d18'); box(c, g, 0, 0, w, h); for (let i = 0; i < 130; i++) disc(c, `rgba(220,230,255,${r() * 0.5})`, r() * w, r() * h, 0.3 + r() * 0.8); c.fillStyle = '#f7f2e4'; words(c, 'big dipper', 14, h - 42, 166, 38, SANS); }],
  ['spines0', 256, 96, spines], ['spines1', 256, 96, spines],
  // Back of a sleeve; the colour of the sleeve tints it.
  ['back', 200, 200, (c, w, h, r) => { box(c, '#fff', 0, 0, w, h); box(c, '#d9d9d9', 14, 14, 78, 78); disc(c, '#bdbdbd', 53, 53, 27); disc(c, '#fff', 53, 53, 5); c.fillStyle = '#555'; for (const [x, y, s] of [[106, 14, 'side a'], [106, 112, 'side b']] as const) { words(c, s, x, y, 80, 13, SANS); for (let i = 0; i < 6; i++) { box(c, '#8a8a8a', x, y + 20 + i * 11, 30 + r() * 48, 3); c.fillStyle = '#555'; } } for (let i = 0; i < 7; i++) box(c, '#aaa', 14, 104 + i * 7, 62 + r() * 16, 2.4); box(c, '#fff', 14, 164, 52, 24); for (let x = 16; x < 64; x += 1 + r() * 2.5) box(c, '#333', x, 166, 1, 20); words(c, 'stereo', 70, 176, 30, 10, SANS); c.strokeStyle = '#ddd'; c.strokeRect(1, 1, w - 2, h - 2); }],
  ['rug', 224, 104, (c, w, h, r) => { box(c, '#7a2420', 0, 0, w, h); for (const [i, css] of [[5, '#e0b76a'], [9, '#1e2f48'], [18, '#e0b76a'], [20, '#7a2420']] as const) box(c, css, i, i, w - i * 2, h - i * 2); for (let x = 14; x < w - 8; x += 12) for (const y of [13.5, h - 13.5]) disc(c, '#c9553a', x, y, 3); for (let i = 0; i < 5; i++) { const x = 40 + i * 36; for (const [s, css] of [[26, '#1e2f48'], [19, '#e0b76a'], [13, '#b23a2c'], [6, '#f1e0b8']] as const) { c.fillStyle = css; c.beginPath(); c.moveTo(x, h / 2 - s); c.lineTo(x + s * 0.7, h / 2); c.lineTo(x, h / 2 + s); c.lineTo(x - s * 0.7, h / 2); c.fill(); } } for (let i = 0; i < 1800; i++) box(c, r() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,230,190,.1)', r() * w, r() * h, 2, 1); }],
  ['speaker', 84, 130, (c, w, h) => { box(c, '#1a1918', 0, 0, w, h); for (const [y, q] of [[32, 14], [86, 32]]) { const g = c.createRadialGradient(w / 2 - 4, y - 4, 1, w / 2, y, q); g.addColorStop(0, '#6a6660'); g.addColorStop(0.3, '#1b1b1b'); g.addColorStop(0.75, '#48443f'); g.addColorStop(1, '#0c0c0c'); disc(c, '#8d8a84', w / 2, y, q + 2); disc(c, g, w / 2, y, q); } box(c, '#c9c4b8', w / 2 - 12, h - 8, 24, 3); }],
  ['hifi', 190, 58, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d8d6d0'); g.addColorStop(0.5, '#b4b1aa'); g.addColorStop(1, '#cac7c0'); box(c, g, 0, 0, w, h); box(c, '#161310', 16, 9, 84, 24); for (const x of [38, 78]) { const m = c.createRadialGradient(x, 28, 2, x, 24, 20); m.addColorStop(0, '#ffe9a6'); m.addColorStop(1, '#d08a2c'); box(c, m, x - 17, 11, 34, 20); c.strokeStyle = '#33200a'; c.beginPath(); c.moveTo(x, 31); c.lineTo(x + (x - 60) * 0.4, 15); c.stroke(); } for (const [x, q] of [[122, 11], [150, 11], [175, 8]]) { disc(c, '#8a877f', x, 22, q + 1.5); disc(c, '#e6e3da', x, 21, q); box(c, '#333', x - 0.8, 21 - q, 1.6, q * 0.7); } for (let i = 0; i < 7; i++) disc(c, '#77736b', 22 + i * 13, 46, 3); disc(c, '#ff5a3c', 175, 46, 3); }],
  ['combo', 150, 122, (c, w, h, r) => { box(c, '#1b1a1a', 0, 0, w, h); box(c, '#c7bfae', 8, 7, w - 16, 20); for (let i = 0; i < 7; i++) { disc(c, '#151515', 20 + i * 15, 17, 5); box(c, '#fff', 19.5 + i * 15, 12, 1, 4); } disc(c, '#ff4a2e', w - 16, 17, 3); box(c, '#8d7f63', 8, 32, w - 16, h - 40); for (let x = 8; x < w - 8; x += 2) for (let y = 32; y < h - 8; y += 2) if ((x + y) % 4 === 0 || r() < 0.1) box(c, 'rgba(40,30,18,.5)', x, y, 1.4, 1.4); box(c, '#e8e1cf', 14, 38, 42, 9); c.fillStyle = '#222'; words(c, 'Elgbrøl', 17, 38.5, 36, 9, SANS); }],
  ['vinyl', 190, 190, (c, w, h) => { box(c, '#0d0d0e', 0, 0, w, h); for (let q = 93; q > 34; q -= 1.5) { c.strokeStyle = q % 12 < 1.5 ? '#2e2e31' : q % 3 ? '#19191b' : '#131315'; c.lineWidth = 0.8; c.beginPath(); c.arc(95, 95, q, 0, 7); c.stroke(); } disc(c, '#e2572b', 95, 95, 32); c.fillStyle = '#fff3d6'; words(c, 'The Overhead Wires', 95, 70, 48, 9, SANS, { ...centre, lines: 2 }); words(c, 'side a', 95, 107, 40, 9, SANS, centre); disc(c, '#f2c14e', 80, 97, 4); disc(c, '#0a0a0a', 95, 95, 2.6); }],
  ['till', 132, 88, (c, w, h) => { box(c, '#f3f4f6', 0, 0, w, h); box(c, '#1b2440', 0, 0, w, 14); c.fillStyle = '#fff'; words(c, 'big dipper · kasse 1', 5, 2, 100, 9, SANS); for (let i = 0; i < 12; i++) box(c, ['#f2b134', '#e2572b', '#2f7d66', '#4d84b8', '#7c3fa0', '#c9ccd4'][i % 6], 5 + (i % 4) * 19, 20 + Math.floor(i / 4) * 19, 16, 16); box(c, '#fff', 86, 18, 42, 48); for (let i = 0; i < 5; i++) box(c, '#9aa0ad', 89, 23 + i * 8, 34 - i * 4, 3); box(c, '#2f9e57', 86, 70, 42, 13); c.fillStyle = '#fff'; words(c, 'Betal', 107, 72, 36, 10, SANS, centre); }],
  ['welcome', 132, 54, (c, w, h) => { box(c, '#0f1830', 0, 0, w, h); c.fillStyle = '#ffe3a1'; words(c, 'Velkommen!', w / 2, 6, w - 12, 21, SANS, centre); c.fillStyle = '#b9c8ea'; words(c, 'Legg platene på disken', w / 2, 33, w - 10, 11, LIGHT, centre); }],
  ['terminal', 54, 84, (c, w, h) => { box(c, '#23262b', 0, 0, w, h); box(c, '#bfe6f2', 5, 6, w - 10, 28); c.fillStyle = '#12303c'; words(c, 'Klar', w / 2, 8, 40, 11, SANS, centre); c.strokeStyle = '#12303c'; for (const q of [3, 6, 9]) { c.beginPath(); c.arc(w / 2 - 5, 27, q, -0.7, 0.7); c.stroke(); } for (let i = 0; i < 12; i++) box(c, i === 9 ? '#d8402f' : i === 10 ? '#f0c030' : i === 11 ? '#3da35a' : '#e7e8ea', 7 + (i % 3) * 14, 40 + Math.floor(i / 3) * 10.5, 11, 7.5); }],
  ['carton', 112, 80, (c, w, h, r) => { box(c, '#b98b57', 0, 0, w, h); for (let i = 0; i < 160; i++) box(c, `rgba(80,50,20,${r() * 0.12})`, r() * w, r() * h, 10 + r() * 20, 1); box(c, '#d9bd8b', w / 2 - 8, 0, 16, h); c.fillStyle = '#4a2f17'; words(c, 'VINYL', 6, 50, 40, 15, SANS); words(c, 'ikke brett', 6, 65, 40, 9, SANS); motif(c, 'umbrella', w - 16, h - 18, 18); }],
  ['glow', 64, 64, (c, w, h) => { box(c, '#000', 0, 0, w, h); const g = c.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(0.18, '#8a8a8a'); g.addColorStop(0.5, '#262626'); g.addColorStop(1, '#000'); box(c, g, 0, 0, w, h); }],
  // Stickers and badges on their card.
  ['stickers', 150, 112, (c, w, h, r) => { box(c, '#201d1b', 0, 0, w, h); c.fillStyle = '#f7f2e4'; words(c, 'klistremerker & buttons', w / 2, 3, w - 8, 12, SANS, centre); const names = ['tram', 'star', 'moon', 'heart', 'bolt', 'cup', 'mic', 'pigeon', 'waffle', 'boombox', 'goat', 'umbrella'] as const; names.forEach((m, i) => { const x = 20 + (i % 4) * 37, y = 34 + Math.floor(i / 4) * 31, css = ['#f2b134', '#e2572b', '#f6f2e6', '#2aa39a', '#f2c6cf', '#4d84b8'][(i * 5 + Math.floor(i / 4)) % 6]; if (r() < 0.6) disc(c, css, x, y, 13.5); else box(c, css, x - 15, y - 11, 30, 22); c.fillStyle = '#181818'; motif(c, m, x, y, 18); }); }],
  ['mat', 190, 90, (c, w, h, r) => { box(c, '#1d1c1b', 0, 0, w, h); c.fillStyle = '#b9b2a2'; words(c, 'big dipper', w / 2, 22, w - 40, 36, SANS, centre); plough(c, w / 2 - 24, 80, 48, '#b9b2a2', 1.6); for (let i = 0; i < 2600; i++) box(c, r() < 0.6 ? 'rgba(0,0,0,.3)' : 'rgba(255,255,255,.08)', r() * w, r() * h, 1.5, 1.5); }],
  ['tote', 96, 100, (c, w, h) => { box(c, '#efe6d2', 0, 0, w, h); plough(c, 16, 52, 62, '#1b2440', 3); c.fillStyle = '#1b2440'; words(c, 'big dipper', w / 2, 66, w - 16, 18, SANS, centre); }],
  ['here', 150, 44, (c, w, h) => { box(c, '#f3b13c', 0, 0, w, h); c.fillStyle = '#16181d'; words(c, 'lytt her', 10, 7, 92, 30, SANS); disc(c, '#16181d', w - 24, 22, 15); disc(c, '#e2572b', w - 24, 22, 5.5); disc(c, '#f3b13c', w - 24, 22, 1.5); }],
  // The office: wallpaper (one roll wide, 0.5 m), unpaid bills, a calendar, a gold record, the radio and a label written by hand.
  ['paper', 88, 88, (c, w, h) => { box(c, '#b98a4a', 0, 0, w, h); for (let x = -1; x < 2; x++) for (let y = -1; y < 3; y++) { const X = x * 44 + (y % 2 ? 22 : 0) + 22, Y = y * 44; for (const [q, css] of [[21, '#a0723a'], [16, '#cb9c58'], [11, '#a9633a'], [5, '#d3a964']] as const) { c.fillStyle = css; c.beginPath(); c.ellipse(X, Y + 22, q * 0.86, q, 0, 0, 7); c.fill(); } } }],
  ['bill0', 60, 82, (c, w, h, r) => { box(c, '#f8f6ee', 0, 0, w, h); c.fillStyle = '#222'; words(c, 'FAKTURA', 5, 5, w - 10, 11, SANS); for (let i = 0; i < 8; i++) box(c, '#8b8f96', 5, 23 + i * 5, 20 + r() * 28, 1.6); box(c, '#222', 34, 68, 20, 3); c.save(); c.translate(34, 52); c.rotate(-0.35); c.strokeStyle = c.fillStyle = '#c8202c'; c.lineWidth = 1.6; c.strokeRect(-24, -8, 48, 16); words(c, 'PURRING', 0, -5, 42, 11, SANS, centre); c.restore(); }],
  ['bill1', 60, 82, (c, w, h, r) => { box(c, '#fdf3c9', 0, 0, w, h); c.fillStyle = '#c8202c'; words(c, 'SISTE PURRING', w / 2, 6, w - 10, 13, SANS, { ...centre, lines: 2 }); for (let i = 0; i < 7; i++) box(c, '#8b8f96', 5, 36 + i * 5, 24 + r() * 26, 1.6); }],
  ['calendar', 92, 132, (c, w, h) => { box(c, '#fbf8ef', 0, 0, w, h); box(c, '#9cc4dc', 4, 4, w - 8, 62); box(c, '#e9eef0', 4, 52, w - 8, 14); c.fillStyle = '#2d62a8'; motif(c, 'tram', w / 2, 37, 56); c.fillStyle = '#c8202c'; words(c, 'desember', w / 2, 69, w - 10, 14, SANS, centre); c.fillStyle = '#2a2a2a'; for (let i = 0; i < 31; i++) { const x = 11 + ((i + 1) % 7) * 11.7, y = 87 + Math.floor((i + 1) / 7) * 8.6; c.fillStyle = (i + 1) % 7 === 6 ? '#c8202c' : '#2a2a2a'; words(c, `${i + 1}`, x, y, 11, 7.6, SANS, centre); } c.strokeStyle = '#c8202c'; c.lineWidth = 1.5; c.beginPath(); c.arc(11 + 6 * 11.7, 90.5 + 8.6 * 2, 6, 0, 7); c.stroke(); }],
  ['gold', 104, 116, (c, w, h) => { box(c, '#1d2b26', 0, 0, w, h); disc(c, '#7a5516', 52, 49, 44); const g = c.createLinearGradient(12, 8, 92, 92); g.addColorStop(0, '#f9e08e'); g.addColorStop(0.35, '#c08a26'); g.addColorStop(0.55, '#ffeeb0'); g.addColorStop(1, '#a8741c'); disc(c, g, 52, 49, 42); c.strokeStyle = 'rgba(90,55,5,.35)'; c.lineWidth = 0.7; for (let q = 18; q < 42; q += 2) { c.beginPath(); c.arc(52, 49, q, 0, 7); c.stroke(); } disc(c, '#7c1f2a', 52, 49, 14); disc(c, '#1d2b26', 52, 49, 2); box(c, '#e7c466', 24, 97, 56, 14); c.fillStyle = '#2a1c05'; words(c, 'solgt: 412 stk', 52, 99.5, 52, 9, SANS, centre); }],
  ['radio', 120, 62, (c, w, h) => { box(c, '#6d4021', 0, 0, w, h); box(c, '#c9ae7a', 5, 5, 64, 52); for (let y = 8; y < 56; y += 3) box(c, 'rgba(70,40,15,.55)', 5, y, 64, 1.2); box(c, '#ffdf9a', 74, 7, 41, 22); for (let i = 0; i < 8; i++) box(c, '#5a3210', 77 + i * 5, 10, 1, i % 2 ? 6 : 10); box(c, '#d4261c', 93, 8, 1.6, 20); for (const x of [84, 105]) { disc(c, '#e9dcc0', x, 44, 8); box(c, '#5a3210', x - 0.8, 37, 1.6, 7); } }],
  ['dram', 92, 66, (c, w, h) => { box(c, '#f3e7c6', 0, 0, w, h); c.strokeStyle = '#33415e'; c.lineWidth = 1.2; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#1d2c50'; c.save(); c.translate(w / 2, 8); c.rotate(-0.04); words(c, 'Lasskjørerdram', 0, 0, w - 12, 20, HAND, centre); c.restore(); words(c, 'hjemmelaget', w / 2, 25, w - 20, 11, HAND, centre); motif(c, 'tractor', w / 2, 48, 25); }],
  ['staff', 110, 32, (c, w, h) => { box(c, '#f6f4ee', 0, 0, w, h); c.fillStyle = '#b23a2c'; words(c, 'kun ansatte', w / 2, 6, w - 10, 18, SANS, centre); }],
];

const places = new Map<string, readonly [x: number, y: number, w: number, h: number]>();
{ // The tallest first, each as high up as it goes without wasting much below, with a rim of two pixels. `edge`: how far down every fourth column is taken.
  const edge = new Array<number>(SIZE / 4).fill(0);
  for (const [name, w, h] of [...ART].sort((a, b) => b[2] - a[2] || b[1] - a[1])) {
    const wide = Math.ceil((w + 4) / 4); let x = 0, y = 0, best = Infinity;
    for (let i = 0; i + wide <= edge.length; i++) { const under = edge.slice(i, i + wide), top = Math.max(...under), cost = top + under.reduce((q, e) => q + top - e, 0) / wide; if (cost < best) { best = cost; y = top; x = i; } }
    if (y + h + 4 > SIZE) throw new Error(`No room for the print ${name} in Big Dipper's atlas`);
    edge.fill(y + h + 4, x, x + wide); places.set(name, [x * 4 + 2, y + 2, w, h]);
  }
}
/** Where a print lies in the atlas. */
export function cell(name: string): Cell {
  const p = places.get(name);
  if (!p) throw new Error(`No print called ${name}`);
  const [x, y, w, h] = p;
  return [(x + 0.75) / SIZE, 1 - (y + h - 0.75) / SIZE, (x + w - 0.75) / SIZE, 1 - (y + 0.75) / SIZE];
}
export const sign = (g: Genre) => cell(`sign ${g}`);
export const card = (g: Genre, black: boolean) => cell(`${black ? 'black' : 'white'} ${g}`);

function texture(draw: (c: Pen) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas'); el.width = el.height = SIZE; draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export const prints = () => texture((c) => {
  ART.forEach(([name, w, h, draw], i) => {
    const [x, y] = places.get(name)!;
    // Drawn slightly larger underneath first, so that the rim has the print's own colours when it is seen from afar.
    for (const rim of [2, 0]) { c.save(); c.beginPath(); c.rect(x - rim, y - rim, w + rim * 2, h + rim * 2); c.clip(); c.translate(x - rim, y - rim); c.scale(1 + (rim * 2) / w, 1 + (rim * 2) / h); draw(c, w, h, seeded(i + 11)); c.restore(); }
  });
});
/** A worn, nearly white surface that repeats: 4 m of floor, wall or ceiling, tinted by vertex colour. */
export const worn = () => {
  const t = texture((c) => {
    const r = seeded(5); box(c, '#d2d0cc', 0, 0, SIZE, SIZE);
    const all = (x: number, y: number, q: number, draw: (x: number, y: number) => void) => { for (const a of [-SIZE, 0, SIZE]) for (const b of [-SIZE, 0, SIZE]) if (x + a > -q && x + a < SIZE + q && y + b > -q && y + b < SIZE + q) draw(x + a, y + b); };
    for (let i = 0; i < 150; i++) { const q = 40 + r() * 140, light = r() < 0.5, a = 0.03 + r() * 0.055; all(r() * SIZE, r() * SIZE, q, (x, y) => { const g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, light ? `rgba(255,252,245,${a})` : `rgba(60,50,42,${a})`); g.addColorStop(1, 'rgba(128,128,128,0)'); box(c, g, x - q, y - q, q * 2, q * 2); }); }
    for (let i = 0; i < 9000; i++) box(c, r() < 0.5 ? `rgba(255,255,255,${r() * 0.2})` : `rgba(30,24,20,${r() * 0.22})`, r() * SIZE, r() * SIZE, 1 + r() * 2, 1 + r() * 2);
    c.lineCap = 'round';
    for (let i = 0; i < 150; i++) { const a = r() * 7, len = 6 + r() * 34, bend = (r() - 0.5) * 20, css = r() < 0.6 ? `rgba(255,255,255,${0.06 + r() * 0.16})` : `rgba(20,16,14,${0.04 + r() * 0.1})`, wide = 0.6 + r() * 1.8; all(r() * SIZE, r() * SIZE, 80, (x, y) => { c.strokeStyle = css; c.lineWidth = wide; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + bend, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len); c.stroke(); }); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
