import type * as THREE from 'three';
import type { Cell } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

const W = 1024, H = 512, ROW = 34, P = 400; // names above, pictures below
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / W, 1 - (y + h - pad) / H, (x + w - pad) / W, 1 - (y + pad) / H];

const FACE = 'Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif', DECO = 'Futura, "Century Gothic", "Trebuchet MS", sans-serif';
/** Lettering on the houses, white so that each sign can have its own colour: kinds of shops, and names that belong to the houses themselves. */
export const NAMES = {
  SKO: FACE, 'UR & GULL': SERIF, 'KAFÉ': SERIF, KAFFE: FACE, BAKERI: SERIF, BOKHANDEL: SERIF, APOTEK: FACE, 'FRISØR': DECO, OPTIKER: FACE, BLOMSTER: SERIF, 'KLÆR': FACE, 'HERREKLÆR': SERIF, SPORT: FACE, MUSIKK: DECO, 'FRUKT & GRØNT': FACE, KEBAB: FACE, PIZZA: FACE, 'GATEKJØKKEN': FACE,
  HOTELL: DECO, KIOSK: FACE, BRUKTHANDEL: FACE, BAR: DECO, GULLSMED: SERIF, PARFYMERI: DECO, VESKER: FACE, 'KJØKKENUTSTYR': FACE, 'DAGLIGVARER': FACE, TEGNESERIER: FACE, 'LEKER & SPILL': FACE, KONDITORI: SERIF, RESTAURANT: SERIF, 'VIN & MAT': SERIF, BANK: SERIF, 'REISEBYRÅ': FACE, 'MYNTER': SERIF, 'MØBLER': DECO, 'SKREDDER': SERIF, 'SUSHI': FACE, 'GAVER': SERIF, 'TURUTSTYR': FACE,
  'STORTORVETS GJÆSTGIVERI': SERIF, 'SONTUMGÅRDEN': SERIF, 'GRENSEN 9': DECO, 'GRÆNDSENS SKOTØIMAGAZIN': DECO, 'DOBLOUGGÅRDEN': SERIF, 'NAF-HUSET': FACE, 'STRØGET': DECO, DOVREHALLEN: SERIF, 'STORGATA 26': DECO, 'STORGATA 51': DECO, SALGSHALLEN: FACE, GASSVERKET: SERIF, 'GRESVIGGÅRDEN': SERIF, 'GILBOGÅRDEN': SERIF,
  'ATHENÆUM': SERIF, 'BRAGEGÅRDEN': SERIF, 'STEEN & STRØM': SERIF, TELEGRAFBYGNINGEN: SERIF, 'POSTGÅRDEN': SERIF, STENPAKKHUSET: SERIF, 'P-HUS': FACE, SCALA: DECO,
} as const;
export type Name = keyof typeof NAMES;
/** Where each name is in the atlas, and how wide it is for its height. Filled in by `decals`. */
export const SIGN = {} as Record<Name, { cell: Cell; wide: number }>;
export const DECAL = { bars: cell(0, P, 140, 64, 0), fruit: cell(150, P, 256, 64), balusters: cell(420, P, 256, 64, 0) };

export const decals = (): THREE.CanvasTexture => canvas(W, H, (c) => {
  c.textBaseline = 'middle';
  let x = 0, y = 0;
  for (const [name, font] of Object.entries(NAMES) as [Name, string][]) {
    c.font = `${font === SERIF ? 'bold' : font === DECO ? '600' : '800'} 26px ${font}`;
    const w = Math.ceil(c.measureText(name).width) + 8;
    if (x + w > W) { x = 0; y += ROW; }
    c.fillStyle = '#ffffff'; c.fillText(name, x + 4, y + ROW / 2 + 1);
    SIGN[name] = { cell: cell(x, y, w, ROW, 1), wide: w / ROW };
    x += w;
  }
  const line = (css: string, w: number, ...p: number[]): void => { c.strokeStyle = css; c.lineWidth = w; c.beginPath(); for (let i = 0; i < p.length; i += 4) { c.moveTo(p[i], p[i + 1]); c.lineTo(p[i + 2], p[i + 3]); } c.stroke(); };
  line('#22272a', 5, 0, P + 4, 140, P + 4, 0, P + 60, 140, P + 60); for (let i = 0; i < 15; i++) line('#22272a', 2.6, 5 + i * 9.3, P + 4, 5 + i * 9.3, P + 60);
  // Crates of fruit, and the stone balusters of a balcony.
  for (let i = 0; i < 5; i++) {
    c.fillStyle = '#3f7a48'; c.fillRect(152 + i * 51, P + 30, 48, 32); const css = ['#d8452f', '#e8a02e', '#6fa63a', '#e6cf3a', '#8f3f6a'][i];
    for (let k = 0; k < 22; k++) { c.fillStyle = css; c.beginPath(); c.arc(158 + i * 51 + (k % 6) * 7.2, P + 26 - Math.floor(k / 6) * 5, 4.4, 0, 7); c.fill(); }
  }
  c.fillStyle = '#e9e2cf'; c.fillRect(420, P, 256, 12); c.fillRect(420, P + 54, 256, 10);
  for (let i = 0; i < 16; i++) { c.beginPath(); c.ellipse(428 + i * 16, P + 34, 4.6, 21, 0, 0, 7); c.fill(); }
});
