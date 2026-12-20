import type * as THREE from 'three';
import type { Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';
import { SIGN, decals as centre, type Name as Centre } from '../sentrum/textures';

const W = 1024, H = 512, ROW = 34;
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / W, 1 - (y + h - pad) / H, (x + w - pad) / W, 1 - (y + pad) / H];

const FACE = 'Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
/** Names that only these streets have, and where there is room for them in the picture of those of the centre. */
const NAMES = {
  'KRISTELIG GYMNASIUM': [SERIF, 452, 374], THAI: [FACE, 812, 374], PUB: [SERIF, 884, 374], 'KVINNENES HUS': [SERIF, 0, 474], TANNLEGE: [FACE, 256, 474], BARNEHAGE: [FACE, 410, 474],
} as const;
export type Name = Centre | keyof typeof NAMES;
export const OWN = Object.keys(NAMES) as Name[];
/** Fences: iron with points, and white boards. Pieces of 1.7 m. */
export const FENCE = { spears: cell(680, 412, 170, 96, 0), picket: cell(852, 412, 170, 96, 0) };

/** The picture of the centre's names, balconies and fruit, with these names and fences added. */
export const decals = (): THREE.CanvasTexture => canvas(W, H, (c) => {
  c.drawImage(centre().image as HTMLCanvasElement, 0, 0);
  c.textBaseline = 'middle'; c.fillStyle = '#ffffff';
  for (const [name, [font, x, y]] of Object.entries(NAMES)) {
    c.font = `${font === SERIF ? 'bold' : '800'} 26px ${font}`; const w = Math.ceil(c.measureText(name).width) + 8;
    c.fillText(name, x + 4, y + ROW / 2 + 1); (SIGN as Record<string, { cell: Cell; wide: number }>)[name] = { cell: cell(x, y, w, ROW, 1), wide: w / ROW };
  }
  c.fillStyle = '#22272a'; c.fillRect(680, 436, 170, 6); c.fillRect(680, 494, 170, 6);
  for (let i = 0; i < 10; i++) { const q = 688.5 + i * 17; c.fillRect(q - 2, 424, 4, 84); c.beginPath(); c.moveTo(q - 5, 427); c.lineTo(q, 413); c.lineTo(q + 5, 427); c.fill(); }
  c.fillStyle = '#d3d0c6'; c.fillRect(852, 436, 170, 8); c.fillRect(852, 484, 170, 8); c.fillStyle = '#f3f1e9';
  for (let i = 0; i < 9; i++) { const q = 854 + i * 18.9; c.beginPath(); c.moveTo(q, 508); c.lineTo(q, 424); c.lineTo(q + 6.5, 414); c.lineTo(q + 13, 424); c.lineTo(q + 13, 508); c.fill(); }
});
export { SIGN };
