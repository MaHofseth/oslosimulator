import type * as THREE from 'three';
import type { Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';
import { SIGN, decals as centre } from '../sentrum/textures';

const W = 1024, H = 512, ROW = 34, FACE = 'Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / W, 1 - (y + h - pad) / H, (x + w - pad) / W, 1 - (y + pad) / H];
/** Names that only this part of town has, and where there is room for them in the picture of those of the centre. */
export const OWN = { MAJORSTUEN: [FACE, 452, 374], 'VINKELGÅRDEN': [FACE, 680, 374], 'SPORVEISMUSEET': [FACE, 0, 474], NIKITA: [FACE, 280, 474], MISJONSKIRKEN: [SERIF, 420, 474], 'MAJORSTUEN SKOLE': [SERIF, 678, 420], TRENING: [FACE, 690, 474] } as const;
/** A clock without its hands, and a map of the lines in a frame. */
export const CLOCK = cell(960, 412, 62, 62, 0), PLAN = cell(880, 474, 76, 36, 0);

export const decals = (): THREE.CanvasTexture => canvas(W, H, (c) => {
  c.drawImage(centre().image as HTMLCanvasElement, 0, 0); c.textBaseline = 'middle'; c.fillStyle = '#ffffff';
  for (const [name, [font, x, y]] of Object.entries(OWN)) {
    c.font = `${font === SERIF ? 'bold' : '800'} ${name.length > 15 ? 22 : 26}px ${font}`; const w = Math.ceil(c.measureText(name).width) + 8;
    c.fillText(name, x + 4, y + ROW / 2 + 1); (SIGN as Record<string, { cell: Cell; wide: number }>)[name] = { cell: cell(x, y, w, ROW, 1), wide: w / ROW };
  }
  c.fillStyle = '#f8f6ee'; c.beginPath(); c.arc(991, 443, 30, 0, 7); c.fill(); c.strokeStyle = '#1e2124';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = i % 3 ? 24 : 20; c.lineWidth = i % 3 ? 2 : 4; c.beginPath(); c.moveTo(991 + Math.sin(a) * r, 443 - Math.cos(a) * r); c.lineTo(991 + Math.sin(a) * 28, 443 - Math.cos(a) * 28); c.stroke(); }
  c.lineWidth = 4; c.beginPath(); c.moveTo(991, 443); c.lineTo(1005, 434); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(991, 443); c.lineTo(986, 420); c.stroke();
  c.fillStyle = '#f4f2ea'; c.fillRect(880, 474, 76, 36);
  for (const [i, css] of ['#0f8fd0', '#ec6b1f', '#8a3f97', '#2f9a4e', '#9c6b34'].entries()) { c.strokeStyle = css; c.lineWidth = 2.4; c.beginPath(); c.moveTo(884, 480 + i * 6); c.lineTo(906 + i * 3, 492); c.lineTo(930, 492); c.lineTo(952, 479 + i * 6); c.stroke(); }
});
export { SIGN };
