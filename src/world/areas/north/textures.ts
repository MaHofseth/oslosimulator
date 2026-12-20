import type * as THREE from 'three';
import type { Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

const SIZE = 1024, cell = (x: number, y: number, w: number, h: number): Cell => [(x + 1) / SIZE, 1 - (y + h - 1) / SIZE, (x + w - 1) / SIZE, 1 - (y + 1) / SIZE];
/** What is written and painted on the houses: where it is on the sheet, and how many times wider than high. */
export const SIGN = {
  hall: { cell: cell(0, 0, 760, 92), wide: 760 / 92 }, youth: { cell: cell(0, 96, 560, 56), wide: 10 }, grefsen: { cell: cell(0, 156, 480, 72), wide: 480 / 72 },
  senter: { cell: cell(0, 232, 1000, 80), wide: 12.5 }, mural: { cell: cell(0, 320, 1024, 560), wide: 1024 / 560 }, banner: { cell: cell(780, 0, 100, 228), wide: 100 / 228 }, door: { cell: cell(890, 0, 130, 228), wide: 130 / 228 },
} as const;

export const signs = (): THREE.CanvasTexture => canvas(SIZE, SIZE, (c) => {
  const say = (s: string, px: number, css: string, x: number, y: number, w: number, weight = 800): void => { c.font = `${weight} ${px}px Helvetica, Arial, sans-serif`; c.fillStyle = css; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(s, x, y, w); };
  const box = (css: string, x: number, y: number, w: number, h: number): void => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  const blob = (css: string, x: number, y: number, rx: number, ry = rx): void => { c.fillStyle = css; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  say('TRIKKEHALLEN', 96, '#2b3136', 4, 50, 752, 900); say('Kultur- og ungdomshus', 48, '#2b3136', 4, 124, 552, 700);
  say('GREFSEN', 76, '#f3eee2', 6, 194, 468); say('SANDAKER SENTER', 84, '#f4f6f2', 6, 274, 988);
  // A roller shutter with a wood, a blue tram and houses under a red evening sky.
  box('#a6473c', 0, 320, 1024, 560); for (let i = 0; i < 5; i++) box(`rgba(214,120,96,${0.1 + i * 0.07})`, 0, 320 + i * 62, 1024, 62);
  for (let i = 0; i < 9; i++) { c.strokeStyle = '#f0ddd2'; c.lineWidth = 5; c.beginPath(); const x = 130 + i * 98, y = 356 + (i * 37) % 70; c.moveTo(x - 20, y - 8); c.quadraticCurveTo(x - 8, y - 14, x, y); c.quadraticCurveTo(x + 8, y - 14, x + 20, y - 8); c.stroke(); }
  for (let i = 0; i < 12; i++) box(['#e8e2d4', '#c9ced2', '#d9b25c', '#9c3a30'][i % 4], 330 + i * 36, 600 - (i * 23) % 40, 30, 90);
  box('#2e5a34', 0, 690, 1024, 190); for (let i = 0; i < 7; i++) { const x = [60, 170, 290, 730, 820, 910, 985][i], t = 600 - (i * 31) % 60; box('#6b3a1f', x - 14, t, 28, 250); blob('#58a84a', x, t - 30, 74, 66); blob('#7cc765', x - 14, t - 50, 44, 36); }
  box('#3f86cf', 410, 640, 270, 130); box('#2a62a8', 410, 742, 270, 28); for (let i = 0; i < 5; i++) box('#dfeaf2', 424 + i * 52, 662, 40, 50); blob('#20242a', 462, 776, 20); blob('#20242a', 628, 776, 20);
  blob('#e8a33a', 350, 800, 70, 34); blob('#d98a2b', 720, 812, 80, 30); blob('#3f7a3f', 200, 850, 120, 40); blob('#3f7a3f', 560, 860, 180, 34);
  c.fillStyle = 'rgba(20,10,10,.16)'; for (let y = 320; y < 880; y += 14) c.fillRect(0, y, 1024, 3); // the slats
  box('#3f8f52', 780, 0, 100, 228); blob('#f1f5ec', 830, 60, 26); c.save(); c.translate(832, 214); c.rotate(-Math.PI / 2); say('Sandaker', 34, '#f1f5ec', 0, 0, 120); c.restore();
  // The orange doors of Trikkehallen with their glass and long curved handles.
  box('#6a625c', 890, 0, 130, 228); box('#39484f', 898, 6, 114, 60); for (const x of [898, 957]) { box('#c9742a', x, 74, 55, 150); box('#222b2f', x + 10, 84, 35, 52); box('#222b2f', x + 10, 150, 35, 58); }
  c.strokeStyle = '#d7dadb'; c.lineWidth = 4; c.beginPath(); c.moveTo(944, 92); c.quadraticCurveTo(958, 150, 930, 214); c.moveTo(966, 92); c.quadraticCurveTo(952, 150, 980, 214); c.stroke();
});
