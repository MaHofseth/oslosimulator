import { grow, walls } from '../../jernbanetorget/kit';
import { noise, type Cell, type Face, type Layer, type Opening, type Point } from '../../landmarks/builder';
import { PLAIN, Works, type Hole, type Plan } from '../karljohan/kit';
import { corners, inside, roof, shops, turret, type Height, type House, type Wall } from '../karljohansgate/houses';
import { GLASS } from '../karljohansgate/textures';
import { DECAL, SIGN, type Name } from './textures';

/** A house on Frognerveien or one of its squares. The fields it shares with the houses on Karl Johans gate mean the same. */
export interface Home extends Pick<House, 'id' | 'floors' | 'css' | 'trim' | 'pane' | 'wall' | 'storey' | 'shop' | 'bay' | 'front' | 'band' | 'awning' | 'arches' | 'show' | 'slate' | 'dormer' | 'rise' | 'turret' | 'round'> {
  /** Homes on the ground floor, behind a wall of dressed stone in this colour. Without it there are shops. */
  base?: string;
  /** The brick is the yellow one. */
  buff?: boolean;
  /** Bands of another colour across the walls. */
  stripe?: string;
  /** Balconies one above the other at every `every`th window from the `from`th. A colour makes their fronts solid, as in the 1930s. */
  balcony?: { every: number; from: number; wide?: 1 | 2; css?: string };
  /** Bays that stand out from the first floor up, in the same way. */
  oriel?: { every: number; from: number };
  /** What the narrow wall across the corner has. */
  corner?: 'balcony' | 'oriel';
  /** Gables over the ends of the front, or over the corner. */
  gable?: 'ends' | 'corner';
  /** No ornament: houses from after 1925. */
  modern?: boolean;
  /** Wide square windows close together, as in offices. */
  grid?: boolean;
  /** Round heads to the windows of the top floor. */
  crown?: boolean;
  signs?: Name[];
}

const SLATE = '#4a4e52', BLACK = '#26282b', TILE = '#8f4a3a';
/** From Solli plass to Frogner plass. (P) the looks are from photographs, (G) guessed after its neighbours. Number of floors from OpenStreetMap, where the photographs do not show it. */
export const HOMES: readonly Home[] = [
  // Solli plass
  { id: 88580249, floors: 3, css: '#dedfda', trim: '#ecece7', front: BLACK, band: BLACK, pane: 'dark', storey: 3.6, slate: SLATE, dormer: 2, rise: 2.8, signs: ['VINBAR', 'INTERIØR'], show: ['cafe', 'fashion'], balcony: { every: 6, from: 2 } }, // Bygdøy allé 1 (P)
  { id: 88580316, floors: 3, css: '#d6c8ac', trim: '#e9dfc9', band: '#4d4438', pane: 'cross', slate: SLATE, rise: 2.4, signs: ['OPTIKER'], show: ['jewels', 'dim'] }, // Frognerveien 2B (G)
  { id: 88580259, floors: 4, css: '#c3a98a', trim: '#e4d8c2', band: '#5a4a3a', storey: 3.4, balcony: { every: 5, from: 2 }, signs: ['SKOMAKER', 'GULLSMED'], show: ['bags', 'jewels'], slate: SLATE, rise: 2.2, dormer: 2 }, // 2C-E (G)
  { id: 88580281, floors: 3, css: '#cfa493', trim: '#e8dcc4', wall: 'brick', front: '#ded1b8', band: '#ded1b8', storey: 3.6, pane: 'cross', stripe: '#e8dcc4', balcony: { every: 7, from: 1, wide: 1 }, gable: 'ends', signs: ['INTERIØR', 'BAKERI'], show: ['fashion', 'bags'], arches: true }, // 4 (P)
  { id: 88580288, floors: 4, css: '#dfe2df', trim: '#f0f1ee', base: '#cfd2d0', storey: 3.4, pane: 'cross', slate: SLATE, rise: 2 }, // 6 (P)
  { id: 88580296, floors: 5, css: '#e2d2ae', trim: '#eadfc6', buff: true, band: '#3d3a34', storey: 3.3, stripe: '#e9dcc0', balcony: { every: 4, from: 1 }, corner: 'balcony', signs: ['KAFÉ', 'FRISØR'], show: ['cafe', 'dim'] }, // Skovveien 3 (G)
  { id: 88639595, floors: 4, css: '#dfe1de', trim: '#eff0ed', base: '#b9bab6', arches: true, storey: 3.5, shop: 4.8, pane: 'dark', slate: '#6a7073', rise: 1.6, corner: 'balcony' }, // Sommerrogata 17 (P)
  { id: 88639609, floors: 3, css: '#d9ccb0', trim: '#ece3cf', base: '#b7aa92', storey: 3.7, slate: SLATE, rise: 3, dormer: 2, balcony: { every: 5, from: 2 }, gable: 'ends' }, // Sommerrogata 13-15 (G)
  { id: 88639608, floors: 4, css: '#e6cfa6', trim: '#e2d8c4', buff: true, stripe: '#dfd3bb', band: '#4b4741', storey: 3.5, balcony: { every: 6, from: 1 }, signs: ['KOLONIAL', 'KAFÉ', 'APOTEK'], show: ['cafe', 'dim', 'books'], awning: '#4c5350' }, // 1 (P)
  { id: 88639604, floors: 4, css: '#e6cfa6', trim: '#e2d8c4', buff: true, stripe: '#dfd3bb', band: '#5b2d28', storey: 3.5, balcony: { every: 6, from: 1 }, signs: ['RESTAURANT', 'FRISØR'], show: ['cafe', 'fashion'], awning: '#4c5350' }, // 1B (P)
  { id: 88639590, floors: 4, css: '#e6d8a8', trim: '#f0e6c4', base: '#dccf9f', storey: 3.5, pane: 'dark' }, // 3 (P)
  { id: 134563624, floors: 4, css: '#d4b98e', trim: '#eadfc9', buff: true, base: '#c2b193', storey: 3.5, slate: SLATE, dormer: 2, corner: 'balcony', balcony: { every: 5, from: 2 } }, // Drammensveien 42 (G)
  { id: 88639599, floors: 5, css: '#a4938b', trim: '#d6cbb4', wall: 'brick', modern: true, base: '#d6cbb4', storey: 3.2, shop: 5.6 }, // Sommerro: a model of its own (sommerro.ts), and its height here for the houses beside it (P)
  { id: 253145762, floors: 2, css: '#a9a69d', trim: '#b7b4ab', modern: true, grid: true, front: '#57554f', band: '#8f8b82', storey: 3.3, bay: 2.2, pane: 'slab', signs: ['GALLERI', 'BOKHANDEL'], show: ['slab', 'books'] }, // Indekshuset (P)
  { id: 1040016659, floors: 2, css: '#a9a69d', trim: '#b7b4ab', modern: true, grid: true, front: '#57554f', band: '#8f8b82', storey: 3.3, bay: 2.2, pane: 'slab', signs: ['RENSERI'], show: ['slab'] }, // (P)
  { id: 669285220, floors: 1, css: '#a9a69d', trim: '#b7b4ab', modern: true, grid: true, front: '#57554f', band: '#8f8b82', storey: 3.3, bay: 2.2, pane: 'slab', signs: ['KAFÉ', 'INTERIØR', 'APOTEK'], show: ['cafe', 'fashion', 'dim'] }, // (P)
  { id: 669285261, floors: 3, css: '#a9a69d', trim: '#b7b4ab', modern: true, grid: true, base: '#98958c', storey: 3.3, bay: 2.2, pane: 'slab' }, // (P)
  { id: 669285221, floors: 16, css: '#aeaba2', trim: '#bbb8af', modern: true, grid: true, base: '#8f8c84', storey: 3.25, bay: 1.95, pane: 'slab', round: true }, // the tower (P)
  { id: 88639594, floors: 6, css: '#b4b0a6', trim: '#c4c0b6', modern: true, grid: true, front: '#57554f', band: '#8f8b82', storey: 3.2, bay: 2.2, pane: 'slab', signs: ['RESTAURANT'], show: ['slab', 'cafe'] }, // beside it (G)
  // Skovveien and Niels Juels gate
  { id: 132766720, floors: 3, css: '#d8b878', trim: '#f0e5cb', base: '#bfa676', storey: 3.7, slate: SLATE, dormer: 2, oriel: { every: 6, from: 1 } }, // 5 (G)
  { id: 132766713, floors: 4, css: '#dfddd3', trim: '#eeece4', front: '#8b8d89', band: '#5d6160', storey: 3.5, pane: 'cross', balcony: { every: 4, from: 1 }, awning: '#2a2d30', signs: ['KAFÉ', 'BLOMSTER', 'GALLERI'], show: ['cafe', 'bags'] }, // Skovveien 5 (P)
  { id: 9305699, floors: 5, css: '#d9d2c2', trim: '#e6e0d3', modern: true, storey: 3.1, band: '#55585a', balcony: { every: 4, from: 1, css: '#c8c0ae' }, signs: ['APOTEK'], show: ['dim', 'slab'] }, // Skovveien 6 (G)
  { id: 88561782, floors: 5, css: '#e0d8c6', trim: '#ece7db', modern: true, storey: 3.2, band: '#4c4f50', slate: '#7d8486', dormer: 3, rise: 3.2, balcony: { every: 4, from: 2, css: '#7f9296' }, gable: 'ends', signs: ['BOKHANDEL', 'RENSERI'], show: ['books', 'dim'] }, // 8-10 (P in part)
  { id: 132844449, floors: 4, css: '#e8dfcd', trim: '#f4eee0', base: '#cfc3ad', storey: 3.5, slate: SLATE, dormer: 2, rise: 3, corner: 'balcony' }, // Skovveien 8 (G)
  { id: 132844458, floors: 3, css: '#e9e2cf', trim: '#f5f0e2', base: '#cabfa7', storey: 3.7, slate: SLATE, rise: 2.4, balcony: { every: 4, from: 1 } }, // 9A-B (G)
  { id: 132844468, floors: 4, css: '#c9b183', trim: '#e9dfc6', base: '#ab9770', storey: 3.5, balcony: { every: 5, from: 2 } }, // 9C (G)
  { id: 132844470, floors: 3, css: '#e4d2ac', trim: '#ecebe4', buff: true, stripe: '#e6e2d6', front: '#dcdcd6', band: '#8b8d8a', storey: 3.8, pane: 'dark', balcony: { every: 6, from: 4 }, slate: '#3f5a50', dormer: 2, rise: 2.6, signs: ['ANTIKVITETER', 'VINBAR'], show: ['dim', 'cafe'] }, // Niels Juels gate 29 (P)
  { id: 88561802, floors: 3, css: '#d3afa6', trim: '#eee6dc', front: BLACK, band: BLACK, storey: 3.7, slate: '#4c5054', dormer: 1, rise: 4, oriel: { every: 6, from: 1 }, signs: ['FRISØR', 'OPTIKER'], show: ['fashion', 'jewels'] }, // Niels Juels gate 27 (P)
  { id: 88270540, floors: 3, css: '#e3cb9c', trim: '#ece2cd', buff: true, stripe: '#efe8d8', front: '#c8b79b', band: '#3a3733', storey: 3.7, pane: 'dark', corner: 'balcony', balcony: { every: 5, from: 2 }, slate: '#a0493a', dormer: 2, rise: 4, signs: ['KAFÉ', 'GALLERI'], show: ['cafe', 'fashion'] }, // Niels Juels gate 38 (P)
  { id: 132844452, floors: 3, css: '#e4dccd', trim: '#f2ede2', front: '#8f8069', band: '#6f6250', storey: 3.8, pane: 'white', oriel: { every: 6, from: 0 }, awning: '#4f7f96', signs: ['INTERIØR', 'BLOMSTER', 'SKOMAKER'], show: ['bags', 'fashion'] }, // Niels Juels gate 40 (P)
  { id: 132844471, floors: 4, css: '#e2b887', trim: '#f0e3cb', front: '#e6e4de', band: '#e6e4de', storey: 3.5, pane: 'dark', signs: ['RENSERI'], show: ['slab', 'dim'], slate: SLATE, rise: 1.8 }, // 13 (P)
  { id: 88270542, floors: 3, css: '#e5d397', trim: '#efe3b8', base: '#e0ce94', arches: true, storey: 3.9, shop: 5, pane: 'cross', balcony: { every: 4, from: 1 }, slate: SLATE, rise: 1.8 }, // 12 (P)
  { id: 88270533, floors: 4, css: '#d09a42', trim: '#e6c27a', band: '#6d1f2a', storey: 3.4, pane: 'dark', balcony: { every: 4, from: 1 }, signs: ['VINBAR', 'BAKERI'], awning: '#6d1f2a', show: ['cafe', 'dim'] }, // 14 (P)
  { id: 88270538, floors: 5, css: '#d9c9a8', trim: '#eae0c8', base: '#b8a98b', storey: 3.3, slate: SLATE, dormer: 2, rise: 3, balcony: { every: 5, from: 2 } }, // Bygdøy allé 23 (G)
  { id: 132873852, floors: 3, css: '#ebe6d9', trim: '#f6f3ea', base: '#d3ccbb', storey: 3.6, slate: TILE, rise: 3, dormer: 2, balcony: { every: 4, from: 1 } }, // 13B (G)
  // Lille Frogner allé
  { id: 669155388, floors: 5, css: '#e7e3d9', trim: '#f0ede5', modern: true, base: '#b5b1a6', storey: 3.1, bay: 3.2, balcony: { every: 4, from: 1, css: '#e7e3d9' } }, // Gabels gate 47B (P)
  { id: 669155382, floors: 6, css: '#d5d7de', trim: '#e2e4e9', modern: true, base: '#c5c7cd', storey: 3, shop: 4, pane: 'cross', balcony: { every: 3, from: 1, css: '#5b7cae' } }, // 20 (P)
  { id: 88267391, floors: 5, css: '#eceef0', trim: '#f5f6f7', modern: true, front: '#4b4747', band: '#4b4747', storey: 3, balcony: { every: 4, from: 2, css: '#eceef0' }, signs: ['GALLERI'], show: ['slab', 'dim'] }, // 22 (P)
  { id: 88267399, floors: 3, css: '#eeb0a6', trim: '#e3c585', base: '#cf9c8f', storey: 3.8, pane: 'dark', crown: true, arches: true }, // 24 (P)
  { id: 88267396, floors: 4, css: '#dde1e4', trim: '#f2f4f5', base: '#c4c8cb', storey: 3.4, pane: 'dark', slate: SLATE, rise: 1.8, dormer: 2 }, // 26 (P)
  { id: 132966232, floors: 4, css: '#e2b596', trim: '#c9763f', wall: 'brick', base: '#b3653a', storey: 3.4, pane: 'dark', stripe: '#c9763f' }, // Balders gate 7 (P)
  { id: 132966849, floors: 2, css: '#e9e8de', trim: '#aaa785', base: '#e2e1d6', storey: 3.5, shop: 3.9, slate: '#6f4337', rise: 3.2, bay: 3.2 }, // 27 (P)
  { id: 132966235, floors: 4, css: '#dcd6c9', trim: '#e6e1d6', modern: true, front: '#706d68', band: '#5d5a56', storey: 3.2, pane: 'cross', slate: SLATE, rise: 2.2, dormer: 4, signs: ['BAKERI', 'BLOMSTER', 'FRISØR', 'BOKHANDEL'], show: ['cafe', 'dim', 'books'] }, // 30 (P)
  { id: 133196330, floors: 4, css: '#d9a997', trim: '#f0efea', wall: 'brick', stripe: '#f0efea', base: '#e8e7e1', storey: 3.5, pane: 'cross', balcony: { every: 4, from: 2 }, slate: '#5d6a64', dormer: 2, rise: 3.8, turret: [-962.5, -11.5, 2.7, 4.2, 6.5, '#8c9aa0'] }, // 29 (P)
  { id: 133196360, floors: 4, css: '#c28e82', trim: '#d9cdb4', wall: 'brick', base: '#b9ad97', storey: 3.5, pane: 'dark', balcony: { every: 4, from: 1 }, slate: '#47544e', dormer: 2, rise: 3 }, // 31 (P)
  { id: 133196384, floors: 4, css: '#dcbf85', trim: '#efeee8', buff: true, base: '#e4e3dc', storey: 3.5, pane: 'dark', balcony: { every: 4, from: 1, wide: 2 } }, // 33A (P)
  { id: 132846427, floors: 1, css: '#5d4636', trim: '#8a6a4a', modern: true, base: '#6a5140', storey: 3.2, shop: 4, pane: 'white', slate: '#7a3f31', rise: 4.6 }, // 19, a wooden villa (P)
  // Elisenberg
  { id: 133328240, floors: 4, css: '#e8d9a8', trim: '#f2e8c6', front: '#8d8c88', band: '#6d6d6a', storey: 3.5, pane: 'dark', corner: 'balcony', balcony: { every: 5, from: 3 }, signs: ['APOTEK', 'KOLONIAL'], show: ['dim', 'cafe'], slate: '#55595c', rise: 1.8 }, // 38 (P)
  { id: 133328225, floors: 3, css: '#d9a93f', trim: '#f0eee6', band: '#c5962f', storey: 3.8, corner: 'balcony', balcony: { every: 5, from: 2 }, signs: ['KAFÉ', 'VINBAR'], show: ['cafe', 'fashion'], slate: SLATE, rise: 3, dormer: 2 }, // 40 (P in part)
  { id: 133196349, floors: 4, css: '#e0aa92', trim: '#f0ede4', wall: 'brick', stripe: '#efeadd', front: '#3b2f2a', band: '#3b2f2a', storey: 3.6, pane: 'white', oriel: { every: 5, from: 2 }, slate: '#4d5354', dormer: 2, rise: 3.8, awning: '#5a4636', signs: ['RESTAURANT', 'VINBAR'], show: ['cafe'], turret: [-1053, -99.6, 2.9, 2.6, 7.5, '#4d4a48'] }, // Løvenskiolds gate 2 (P)
  { id: 133196388, floors: 3, css: '#d6ab55', trim: '#eadbb0', buff: true, stripe: '#e5cf9a', base: '#b39150', storey: 3.7, balcony: { every: 4, from: 1 }, slate: SLATE, dormer: 2, rise: 3 }, // 35 (P)
  { id: 133328226, floors: 3, css: '#e9e7df', trim: '#f6f5f0', base: '#cfccc2', storey: 3.8, pane: 'cross', balcony: { every: 6, from: 2 }, slate: SLATE, rise: 2.4, dormer: 3 }, // 42 (P)
  { id: 133328232, floors: 4, css: '#e2b4a9', trim: '#f0ece2', stripe: '#f0ece2', front: BLACK, band: BLACK, storey: 3.4, pane: 'white', signs: ['ANTIKVITETER', 'KOLONIAL'], show: ['bags', 'jewels'], awning: '#24304a' }, // Eckersbergs gate 41 (P)
  { id: 133198339, floors: 4, css: '#dcb877', trim: '#efe2c4', base: '#b89c69', storey: 3.4, slate: TILE, rise: 3, dormer: 2 }, // 39 (G)
  { id: 133325175, floors: 3, css: '#d5d9d5', trim: '#eef0ec', base: '#b7bbb7', storey: 3.8, pane: 'dark', balcony: { every: 5, from: 2 }, slate: SLATE, rise: 2 }, // 44A-F (P in part)
  { id: 133325182, floors: 3, css: '#d89489', trim: '#f0e5cc', base: '#cf9086', storey: 3.8, pane: 'dark' }, // 44G-H (P)
  { id: 133325185, floors: 3, css: '#e3d3ac', trim: '#f2e8cd', base: '#c4b48e', storey: 3.8, slate: SLATE, rise: 2.4, dormer: 2, corner: 'balcony' }, // at the corner of Nordraaks gate (G)
  { id: 133325189, floors: 3, css: '#d9dddd', trim: '#eff1f0', base: '#d3d7d7', storey: 3.9, pane: 'dark', corner: 'oriel', balcony: { every: 8, from: 3, wide: 2 }, slate: '#4a5257', dormer: 3, rise: 2.8 }, // 46 (P)
  { id: 133325167, floors: 3, css: '#a5aab0', trim: '#f0f1f1', base: '#b4b6b5', storey: 3.9, pane: 'dark' }, // 48 (P)
  { id: 133325188, floors: 3, css: '#cf9a92', trim: '#e6cfc2', base: '#a68d85', storey: 3.9, pane: 'dark', corner: 'balcony', balcony: { every: 6, from: 2 } }, // 50 (P)
  { id: 133319758, floors: 3, css: '#dcdacb', trim: '#a9a58c', base: '#8f8b7a', storey: 3.9, pane: 'dark', corner: 'balcony', gable: 'corner' }, // 52 (P)
  { id: 133319744, floors: 4, css: '#e2dccd', trim: '#f1ede2', base: '#c6beac', storey: 3.5, slate: '#565c61', rise: 3, dormer: 2, balcony: { every: 5, from: 2 }, turret: [-1282, -379, 2.6, 1.2, 6, '#4d5358'] }, // 54 (P)
  { id: 88051947, floors: 1, css: '#f1f0ea', trim: '#faf9f5', base: '#e6e4dc', storey: 4.4, shop: 4.4, pane: 'cross', arches: true, crown: true, slate: '#5f8a72', rise: 3 }, // 47 (P)
  // Frogner plass
  { id: 669155317, floors: 5, css: '#cc8b7c', trim: '#d8a697', modern: true, front: '#6b6d6c', band: '#4d4f4f', storey: 3.1, pane: 'cross', balcony: { every: 4, from: 2, css: '#c6cdd0' }, slate: TILE, rise: 2, signs: ['BAKERI', 'KOLONIAL'], show: ['cafe', 'dim'] }, // Thomas Heftyes gate 64 (P)
  { id: 669155314, floors: 9, css: '#9fb0aa', trim: '#b4c2bd', modern: true, front: '#5e6866', band: '#4f5856', storey: 3.1, bay: 2.9, pane: 'cross', round: true, signs: ['GALLERI'], show: ['slab'] }, // 58 (P)
  { id: 669155319, floors: 5, css: '#d0b28c', trim: '#dcc6a6', modern: true, front: '#6b6d6c', band: '#4d4f4f', storey: 3.1, pane: 'cross', round: true, balcony: { every: 4, from: 1, css: '#c6cdd0' }, slate: TILE, rise: 2, signs: ['KAFÉ'], show: ['cafe'] }, // 60 (P)
];

export const eaves = (h: Home): number => (h.shop ?? 4.5) + h.floors * (h.storey ?? 3.5) + 0.5;
const lie = (x: number, n: number): number => noise(x * 3.7 + n * 1.9);

/** A house next to it, and how high its walls stand. */
export interface Near { outline: Plan; top: number }

/** Walls of render have no joints, so while `smooth` is on the pattern of the stones is left out. */
export class Town extends Works {
  smooth = false;
  override panel(layer: Layer, f: Face, x0: number, x1: number, y0: number, y1: number, out: number, css: string, k = 1, cell?: Cell): void { super.panel(layer, f, x0, x1, y0, y1, out, css, k, cell ?? (this.smooth && layer === 'stone' ? PLAIN : undefined)); }
}

/** One house on its footprint. `d` gets the small parts, which are left out when it is far away. `street` tells which walls are seen from the rails; `others` are the houses it leans on. */
export function* home(b: Town, d: Works, h: Home, p: number[], y: Height, others: readonly Near[], street: (x: number, z: number, nx: number, nz: number) => boolean): Generator<void, { base: number; top: number }> {
  const body = corners(p), storey = h.storey ?? 3.5, shop = h.shop ?? 4.5, layer = h.buff ? 'yellow' : h.wall ?? 'stone';
  const list: Wall[] = walls(body).map((f) => {
    const [u, , v] = b.at(f, f.len / 2, 0, 1.2), ground = (x: number): number => { const q = b.at(f, x, 0, 0.6); return y(q[0], -q[2]); };
    return { f, kind: others.some((o) => inside(o.outline, u, v)) ? 'party' : h.round || street(u, -v, f.dv, f.du) ? 'front' : 'side', y0: ground(0), y1: ground(f.len) };
  });
  const fronts = list.filter((w) => w.kind === 'front'), seen = fronts.length ? fronts : list;
  const base = Math.max(...seen.flatMap((w) => [w.y0, w.y1])) + shop, top = base + h.floors * storey + 0.5;
  const open = new Set(list.filter((w) => w.kind !== 'party').map((w) => w.f)), same = (f: Face): boolean => [...open].some((o) => Math.hypot(o.u - f.u, o.v - f.v) < 0.05);
  let sign = 0;
  for (const w of list) {
    const { f, kind } = w, low = Math.min(w.y0, w.y1) - 0.6; if (f.len > 6) yield;
    if (kind === 'party') { // windows only over the roof of a lower neighbour
      wallOf(b, layer, f, low, top, h.css, 0.92); const [u, , v] = b.at(f, f.len / 2, 0, 1.2), over = Math.max(...others.filter((o) => inside(o.outline, u, v)).map((o) => o.top));
      if (f.len > 5) for (let k = 0; k < h.floors; k++) if (base + k * storey > over + 0.6) b.bays(f, 0.8, f.len - 0.8, base + k * storey + 1, base + (k + 1) * storey - 0.8, 3.4, GLASS[h.grid ? 'slab' : 'white'], 0.03, 0.9);
      continue;
    }
    if (kind === 'side') { wallOf(b, layer, f, low, top, h.css, 0.95); if (f.len > 3) for (let k = -1; k < h.floors; k++) b.bays(f, 0.8, f.len - 0.8, k < 0 ? base - 3 : base + k * storey + 1, k < 0 ? base - 1 : base + (k + 1) * storey - 0.8, 2.9, GLASS[k % 2 ? 'white' : 'loft'], 0.03, 0.9); continue; }
    if (h.base) stone(b, d, h, w, base); else { shops(b, { ...h, wall: h.buff ? 'yellow' : h.wall ?? 'stone' }, w, base); if (f.len > 1 && f.len < 2.4) narrow(b, h, f, Math.max(w.y0, w.y1) + 0.75, base); if (f.len > 5 && h.signs) sign = letters(d, h, f, base, sign); }
    (h.modern ? plain : rich)(b, d, h, f, base, top, layer);
  }
  yield;
  if (h.modern) {
    b.belt(body, base - 0.1, base + 0.1, 0.08, h.trim, 1, same); b.belt(body, top - 0.05, top + 0.35, 0.18, h.trim, 1, same);
    if (h.slate) roof(b, h, p, top + 0.3, list); else { for (const f of walls(grow(body, -0.3))) b.panel('stone', f, 0, f.len, top - 0.3, top + 0.35, 0, h.trim, 0.8, PLAIN); b.cap(body, top + 0.1, '#85878a'); hut(b, body, top, h.css); }
  } else {
    b.belt(body, base - 0.14, base + 0.16, 0.22, h.trim, 1, same); b.cornice(body, top - 0.55, [[0.3, 0.14], [0.25, 0.34], [0.22, 0.55]], h.trim, same);
    if (h.slate) roof(b, h, p, top + 0.22, list); else { b.cap(grow(body, -0.05), top + 0.2, '#6c6f72'); ridge(b, p, top + 0.2); }
  }
  for (const w of fronts) gables(b, h, w.f, top);
  if (h.turret) tower(b, h, base, top);
  return { base, top };
}

/** Bare wall; render has no joints. */
function wallOf(b: Works, layer: 'stone' | 'yellow' | 'brick', f: Face, y0: number, y1: number, css: string, k: number): void { b.panel(layer, f, 0, f.len, y0, y1, 0, css, k, layer === 'stone' ? PLAIN : undefined); }

/** A low roof behind the cornice, as most of these houses have: only its front slope is seen from the street. */
function ridge(b: Works, p: number[], y: number): void {
  const foot = corners(p, 1.5), high = walls(grow(foot, -3.2));
  walls(foot).forEach((f, i) => { const g = high[i]; if (g) b.quad('top', b.at(f, 0, y), b.at(f, f.len, y), b.at(g, g.len, y + 1.5), b.at(g, 0, y + 1.5), '#5d6164', PLAIN); });
  b.cap(grow(foot, -3.2), y + 1.5, '#5d6164', 1.1);
}
/** The stairs and lift come up through a flat roof. */
function hut(b: Works, body: Plan, top: number, css: string): void {
  const n = body.length, u = body.reduce((s, q) => s + q[0], 0) / n, v = body.reduce((s, q) => s + q[1], 0) / n;
  if (inside(body, u, v)) b.box('stone', [u - 2.4, v - 1.8, u + 2.4, v + 1.8], top, top + 2.6, css, 0.95, false);
}

/** Ground floor with homes: dressed stone on a foot of granite, windows, and doors with a step. */
function stone(b: Town, d: Works, h: Home, { f, y0, y1 }: Wall, base: number): void {
  const low = Math.min(y0, y1) - 0.6, g = (x: number): number => y0 + ((y1 - y0) * x) / f.len, n = Math.round((f.len - 0.4) / (h.bay ?? 2.6)), css = h.base!, smooth = h.modern;
  if (f.len < 1.6 || !n) { b.panel('stone', f, 0, f.len, low, base, 0, css); return; }
  const pitch = (f.len - 0.4) / n, at = (i: number): number => 0.2 + (i + 0.5) * pitch, cell = GLASS[h.pane ?? 'white'], door = f.len > 9 || n === 1 ? Math.floor(n / 2) : -1, head = base - 0.95, rise = h.arches ? Math.min(0.7, pitch * 0.27) : undefined;
  const holes: Hole[] = Array.from({ length: n }, (_, i) => (i === door ? { x: at(i), w: Math.min(1.7, pitch * 0.7), y0: g(at(i)) + 0.12, y1: head, depth: 0.45, fill: GLASS.oak, rise } : { x: at(i), w: pitch * 0.5, y0: base - shopSill(h), y1: head, depth: 0.24, fill: lie(f.u, i) > 0.86 && cell === GLASS.white ? GLASS.blind : cell, rise }));
  b.smooth = !!smooth; if (rise) b.pierce('stone', f, 0, f.len, low, base, css, holes); else b.wall('stone', f, 0, f.len, low, base, css, holes); b.smooth = false;
  for (const [i, o] of holes.entries()) {
    const a = o.x - o.w / 2, c = o.x + o.w / 2;
    if (i === door) { d.bar(f, a - 0.3, c + 0.3, g(o.x) - 0.3, g(o.x) + 0.12, 0, 0.4, '#a9a59d'); if (!smooth) for (const x of [a, c]) d.bar(f, x - 0.16, x + 0.16, g(o.x) + 0.12, head + 0.1, 0, 0.1, h.trim); if (!smooth) d.bar(f, a - 0.3, c + 0.3, head + 0.1, head + 0.34, 0, 0.3, h.trim); continue; }
    sill(d, f, a - 0.12, c + 0.12, o.y0, 0.1, smooth ? css : h.trim);
    if (!smooth && !rise) d.shape('stone', f, [[o.x - 0.16, head], [o.x + 0.16, head], [o.x + 0.24, head + 0.42], [o.x - 0.24, head + 0.42]], 0.07, h.trim); // keystone
    if (i % 2) b.panel('glass', f, o.x - 0.4, o.x + 0.4, g(o.x) + 0.12, g(o.x) + 0.42, 0.13, '#ffffff', 0.7, GLASS.night); // light for the cellar
  }
  const cuts = door < 0 ? [[0, f.len]] : [[0, at(door) - holes[door].w / 2 - 0.16], [at(door) + holes[door].w / 2 + 0.16, f.len]];
  for (const [a, c] of cuts) if (c - a > 0.2) { const q = (x: number, t: number, o: number): Point => b.at(f, x, t, o), y = (x: number): number => g(x) + 0.55; b.quad('stone', q(a, low, 0.1), q(c, low, 0.1), q(c, y(c), 0.1), q(a, y(a), 0.1), '#a7a297', [0, 0, (c - a) / 4, 0.25], 0.92); b.quad('top', q(a, y(a), 0.1), q(c, y(c), 0.1), q(c, y(c), 0), q(a, y(a), 0), '#a7a297', PLAIN); }
}
const shopSill = (h: Home): number => (h.shop ?? 4.5) - 1.55;

const sill = (b: Works, f: Face, a: number, c: number, y: number, out: number, css: string, high = 0.13): void => {
  b.panel('stone', f, a, c, y - high, y, out, css, 1, PLAIN); const p = (x: number, t: number, o: number): Point => b.at(f, x, t, o);
  b.quad('top', p(a, y, out), p(c, y, out), p(c, y, 0), p(a, y, 0), css, PLAIN); b.quad('stone', p(a, y - high, 0), p(c, y - high, 0), p(c, y - high, out), p(a, y - high, out), css, PLAIN, 0.7);
};
const chosen = (o: { every: number; from: number } | undefined, i: number): boolean => !!o && i % o.every === o.from % o.every;

/** The floors above, as built around 1900: framed windows, gables over those of the first floor, balconies and bays. */
function rich(b: Town, d: Works, h: Home, f: Face, base: number, top: number, layer: 'stone' | 'yellow' | 'brick'): void {
  const storey = h.storey ?? 3.5, n = Math.round((f.len - 0.4) / (h.bay ?? 2.6)), cell = GLASS[h.pane ?? 'white'], cut = f.len > 2 && f.len < 6.6;
  if (f.len < 1.5 || !n) { wallOf(b, layer, f, base, top, h.css, 1); if (f.len > 0.9) for (let k = 0; k < h.floors; k++) b.panel('glass', f, f.len / 2 - 0.3, f.len / 2 + 0.3, base + k * storey + 0.95, base + (k + 1) * storey - 0.75, 0.02, '#ffffff', 0.95, GLASS.tall); return; }
  const pitch = (f.len - 0.4) / n, at = (i: number): number => 0.2 + (i + 0.5) * pitch, long = n > 3;
  const out = (i: number): 'balcony' | 'oriel' | undefined => (cut && n < 3 ? h.corner : long && chosen(h.oriel, i) ? 'oriel' : long && chosen(h.balcony, i) ? 'balcony' : undefined);
  const holes: (Hole & { i: number; k: number })[] = [];
  for (let k = 0; k < h.floors; k++) for (let i = 0; i < n; i++) {
    const what = out(i), yk = base + k * storey, last = k === h.floors - 1;
    if (what === 'oriel') continue;
    holes.push({ i, k, x: at(i), w: pitch * (what ? 0.56 : 0.47), y0: yk + (what ? 0.16 : 0.95), y1: yk + storey - (last ? 0.95 : 0.72), depth: 0.22, fill: lie(f.u + i, k) > 0.88 && cell === GLASS.white ? GLASS.blind : cell, rise: last && h.crown ? pitch * 0.235 : undefined });
  }
  b.smooth = true; if (h.crown) b.pierce(layer, f, 0, f.len, base, top, h.css, holes); else b.wall(layer, f, 0, f.len, base, top, h.css, holes); b.smooth = false;

  const line = (x0: number, x1: number, y0: number, y1: number, o: number, c = h.trim, to = d): void => to.panel('stone', f, x0, x1, y0, y1, o, c, 1, PLAIN);
  if (h.stripe) for (let k = 0; k < h.floors; k++) { // between the windows there is more of them than over and under
    const t = base + k * storey, piers = [0, ...holes.filter((o) => o.k === k).flatMap((o) => [o.x - o.w / 2 - 0.15, o.x + o.w / 2 + 0.15]), f.len];
    line(0, f.len, t + 0.35, t + 0.55, 0.02, h.stripe, b);
    for (let j = 0; j < piers.length; j += 2) if (piers[j + 1] - piers[j] > 0.25) for (const e of [1.15, 1.75, 2.3]) line(piers[j], piers[j + 1], t + e, t + e + 0.2, 0.02, h.stripe, b);
  }
  for (const o of holes) {
    const a = o.x - o.w / 2, c = o.x + o.w / 2, what = out(o.i);
    if (!o.rise) { line(a - 0.15, a, o.y0, o.y1 + 0.17, 0.05); line(c, c + 0.15, o.y0, o.y1 + 0.17, 0.05); line(a, c, o.y1, o.y1 + 0.17, 0.05); } else d.hood('stone', f, o, 0.16, 0.07, h.trim, o.y0);
    if (!what) sill(d, f, a - 0.2, c + 0.2, o.y0, 0.14, h.trim);
    if (o.k < h.floors - 1 || !h.crown) if (o.k < 2 && h.floors > 2) {
      sill(d, f, a - 0.26, c + 0.26, o.y1 + 0.4, 0.25, h.trim);
      if (!o.k && (o.i % 2 === 0 || n < 4)) d.shape('stone', f, [[a - 0.26, o.y1 + 0.4], [c + 0.26, o.y1 + 0.4], [o.x, o.y1 + 0.8]], 0.2, h.trim);
    }
    if (!what && o.k === 1) line(a, c, o.y0 - 0.62, o.y0 - 0.2, 0.04); // panel under the sill
  }
  for (const x of [0, f.len - 0.4]) if (f.len > 5) for (let t = base + 0.3; t < top - 0.9; t += 0.8) line(x, x + 0.4, t, t + 0.52, 0.04); // corner stones
  if (f.len > 5) for (let i = 0, m = Math.round(f.len / 0.85); i < m; i++) { const x = (i + 0.5) * (f.len / m); d.panel('stone', f, x - 0.12, x + 0.12, top - 0.62, top - 0.26, 0.3, h.trim, 0.9, PLAIN); for (const s of [-0.12, 0.12]) { const q = (t: number, o: number): Point => b.at(f, x + s, t, o); d.quad('stone', q(top - 0.62, s < 0 ? 0 : 0.3), q(top - 0.62, s < 0 ? 0.3 : 0), q(top - 0.26, s < 0 ? 0.3 : 0), q(top - 0.26, s < 0 ? 0 : 0.3), h.trim, PLAIN, 0.75); } }
  if (f.len > 8) { const p = b.at(f, 0.08, 0, 0.14); d.tube([{ p: [p[0], base - (h.shop ?? 4.5) + 0.4, p[2]], r: 0.06 }, { p: [p[0], top - 0.5, p[2]], r: 0.06 }], '#4b4f50', 4); } // rain pipe
  for (let i = 0; i < n; i++) {
    const what = out(i), w = pitch * (h.balcony?.wide === 2 ? 0.95 : 0.46);
    if (what === 'balcony') for (let k = 0; k < h.floors; k++) balcony(b, d, f, at(i) + (h.balcony?.wide === 2 && i < n - 1 ? pitch / 2 : 0), w, base + k * storey, h.trim);
    if (what === 'oriel') oriel(b, d, h, f, at(i), Math.min(pitch * 0.5, 1.5), base, top);
  }
}

/** Slab on two brackets with an iron railing. */
function balcony(b: Works, d: Works, f: Face, x: number, w: number, y: number, css: string): void {
  const o = 1.02, a = x - w, c = x + w, q = (e: number, t: number, o: number): Point => b.at(f, e, t, o);
  b.bar(f, a, c, y - 0.06, y + 0.12, 0, o, css);
  for (const e of [a + 0.18, c - 0.18]) { d.quad('stone', q(e, y - 0.7, 0), q(e, y - 0.7, 0), q(e, y - 0.06, o * 0.8), q(e, y - 0.06, 0), css, PLAIN, 0.75); d.quad('stone', q(e - 0.1, y - 0.7, 0), q(e + 0.1, y - 0.7, 0), q(e + 0.1, y - 0.06, o * 0.8), q(e - 0.1, y - 0.06, o * 0.8), css, PLAIN, 0.85); }
  d.strip(f, a, c, y + 0.12, y + 1.02, o - 0.04, DECAL.rail, 2.2);
  for (const e of [a, c]) d.quad('decal', q(e, y + 0.12, 0), q(e, y + 0.12, o - 0.04), q(e, y + 1.02, o - 0.04), q(e, y + 1.02, 0), '#ffffff', [DECAL.rail[0], DECAL.rail[1], (DECAL.rail[0] + DECAL.rail[2]) / 2, DECAL.rail[3]]);
}

/** Bay with three sides from the first floor to the eaves, under a little roof. */
function oriel(b: Works, d: Works, h: Home, f: Face, x: number, w: number, base: number, top: number): void {
  const o = 0.9, storey = h.storey ?? 3.5, corner = (e: number, n: number): [number, number] => { const q = b.at(f, e, 0, n); return [q[0], q[2]]; }, t = top - 0.9, y = base - 0.1;
  const p: Plan = [corner(x - w - 0.35, 0), corner(x - w + 0.15, o), corner(x + w - 0.15, o), corner(x + w + 0.35, 0)], cell = GLASS[h.pane ?? 'white'];
  walls(p).slice(0, 3).forEach((g, s) => {
    b.panel('stone', g, 0, g.len, y, t, 0, h.trim, 0.97, PLAIN);
    for (let k = 0; k < h.floors; k++) { const t0 = base + k * storey + 0.95, t1 = Math.min(t - 0.35, base + (k + 1) * storey - 0.7), m = s === 1 ? 0.2 : 0.12; b.panel('glass', g, m, g.len - m, t0, t1, 0.02, '#ffffff', 1, cell); sill(d, g, 0, g.len, t0, 0.1, h.trim); d.panel('stone', g, m, g.len - m, t0 - 0.62, t0 - 0.2, 0.04, h.css, 1, PLAIN); }
    const low = walls(grow(p, 0)).at(s)!, m = b.at(f, x, y - 0.9, 0); b.quad('stone', m, m, b.at(low, low.len, y), b.at(low, 0, y), h.trim, PLAIN, 0.75); // runs out to a point below
    b.bar(g, -0.05, g.len + 0.05, t, t + 0.25, 0, 0.14, h.trim);
    const peak = b.at(f, x, t + 1.1, 0); b.quad('top', b.at(g, 0, t + 0.25, 0.14), b.at(g, g.len, t + 0.25, 0.14), peak, peak, h.slate ?? '#5d6164', PLAIN);
  });
}

/** Floors without ornament: windows cut into a smooth wall, and balconies with solid fronts. */
function plain(b: Town, d: Works, h: Home, f: Face, base: number, top: number, layer: 'stone' | 'yellow' | 'brick'): void {
  const storey = h.storey ?? 3.1, n = Math.round((f.len - 0.6) / (h.bay ?? 2.9)), cell = GLASS[h.pane ?? 'cross'];
  if (f.len < 1.8 || !n) { wallOf(b, layer, f, base, top, h.css, 1); return; }
  const pitch = (f.len - 0.6) / n, at = (i: number): number => 0.3 + (i + 0.5) * pitch, holes: Opening[] = [], has = (i: number): boolean => n > 2 && chosen(h.balcony, i);
  for (let k = 0; k < h.floors; k++) for (let i = 0; i < n; i++) holes.push({ x: at(i), w: pitch * (has(i) ? 0.66 : h.grid ? 0.74 : 0.52), y0: base + k * storey + (has(i) ? 0.2 : h.grid ? 0.8 : 0.95), y1: base + (k + 1) * storey - 0.55, depth: 0.14, fill: cell });
  b.smooth = true; b.wall(layer, f, 0, f.len, base, top, h.css, holes); b.smooth = false;
  for (const [j, o] of holes.entries()) {
    const i = j % n;
    if (!has(i)) { sill(d, f, o.x - o.w / 2 - 0.06, o.x + o.w / 2 + 0.06, o.y0, 0.08, h.trim, 0.07); continue; }
    const w = pitch * 0.48, y = o.y0 - 0.2, p = (e: number, t: number, n: number): Point => b.at(f, e, t, n), css = h.balcony!.css ?? h.css;
    b.bar(f, o.x - w, o.x + w, y, y + 0.14, 0, 1.05, h.trim); b.bar(f, o.x - w, o.x + w, y + 0.14, y + 0.98, 0.98, 1.05, css);
    for (const s of [-1, 1]) { const e = o.x + s * w, A = [p(e, y + 0.14, 0), p(e, y + 0.14, 1.05), p(e, y + 0.98, 1.05), p(e, y + 0.98, 0)]; b.quad('stone', A[0], A[1], A[2], A[3], css, PLAIN, 0.9); }
  }
}

/** Gables standing on the cornice, with a round light in them. */
function gables(b: Works, h: Home, f: Face, top: number): void {
  const cut = f.len > 2 && f.len < 6.6, at = h.gable === 'corner' ? (cut ? [f.len / 2] : []) : h.gable === 'ends' && f.len > 14 ? [2.9, f.len - 2.9] : [], y = top + 0.15;
  for (const x of at) {
    const w = h.gable === 'corner' ? Math.min(1.8, f.len / 2) : 2.5, rise = h.gable === 'corner' ? 1.3 : 2.1, arc = Array.from({ length: 7 }, (_, i): [number, number] => { const a = (Math.PI * i) / 6; return [x + Math.cos(a) * w * 0.62, y + 1 + Math.sin(a) * rise * 0.6]; });
    b.bar(f, x - w, x + w, y, y + 1, -0.5, 0.22, h.trim); b.shape('stone', f, arc, 0.16, h.trim); b.shape('stone', { u: f.u + f.du * f.len, v: f.v + f.dv * f.len, du: -f.du, dv: -f.dv, len: f.len }, arc.map(([e, t]): [number, number] => [f.len - e, t]).reverse(), 0.3, h.trim, 0.9);
    for (let i = 0; i < 6; i++) { const [p, q] = [arc[i], arc[i + 1]]; b.quad('top', b.at(f, p[0], p[1], 0.22), b.at(f, q[0], q[1], 0.22), b.at(f, q[0], q[1], -0.36), b.at(f, p[0], p[1], -0.36), h.trim, PLAIN); }
    if (h.gable === 'ends') b.panel('glass', f, x - 0.45, x + 0.45, y + 0.2, y + 1.5, 0.24, '#ffffff', 1, GLASS.loft);
  }
}

/** Corner tower; the one at Balders gate has balconies all the way round it. */
function tower(b: Works, h: Home, base: number, top: number): void {
  turret(b, { ...h, css: h.trim, wall: 'stone' } as House, h.turret!, base, top);
  const [x, z, r, over, spire] = h.turret!, storey = h.storey ?? 3.5, up = top + over;
  if (spire < 7 && over > 3) for (let k = 0; k < h.floors; k++) { const y = base + k * storey; b.lathe('stone', [x, -z], [[r, y - 0.35], [r + 0.75, y - 0.05], [r + 0.8, y + 0.1], [r, y + 0.1]], h.trim, 16); if (k) b.lathe('stone', [x, -z], [[r + 0.72, y + 0.1], [r + 0.72, y + 0.85], [r + 0.8, y + 0.92], [r + 0.6, y + 0.92], [r + 0.62, y + 0.1]], h.trim, 16); }
  b.lathe('stone', [x, -z], [[0.35, up + spire - 1.2], [0.3, up + spire - 0.3], [0.42, up + spire - 0.2], [0.02, up + spire + 0.5]], h.trim, 8);
}

/** A window in one of the short walls of a rounded corner, which are too narrow for a shop. */
function narrow(b: Works, h: Home, f: Face, y: number, base: number): void {
  b.bar(f, 0, f.len, base - 0.95, base - 0.2, 0, 0.1, h.band ?? '#34373a'); b.panel('glass', f, 0.18, f.len - 0.18, y, base - 1.05, 0.02, '#ffffff', 1, GLASS[(h.show ?? ['slab'])[0]]); sill(b, f, 0.1, f.len - 0.1, y, 0.08, h.front ?? h.trim);
}

/** A sign over every other shop. */
function letters(b: Works, h: Home, f: Face, base: number, first: number): number {
  const n = Math.max(1, Math.round((f.len - 0.5) / 8.8));
  for (let i = 0; i < n; i++) {
    const { cell, wide } = SIGN[h.signs![(first + i) % h.signs!.length]], x = ((i + 0.5) * f.len) / n, high = Math.min(0.55, (f.len / n - 1) / wide), w = (high * wide) / 2, dark = /^#[a-f]/.test(h.band ?? '');
    b.panel('decal', f, x - w, x + w, base - 0.58 - high / 2, base - 0.58 + high / 2, 0.13, dark ? '#2b2c2e' : '#f4efe2', 1, cell);
  }
  return first + n;
}
