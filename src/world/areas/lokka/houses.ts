import { grow, walls } from '../../jernbanetorget/kit';
import { drum, type Cell, type Face, type Opening, type Point } from '../../landmarks/builder';
import { PLAIN, type Plan, type Works } from '../karljohan/kit';
import { corners, inside } from '../karljohansgate/houses';
import { GLASS, type Pane } from '../karljohansgate/textures';
import { street } from './line';
import { DECAL, SIGN, type Name } from './textures';

export type Height = (x: number, z: number) => number;
export interface House<N extends string = Name> {
  /** Number in OpenStreetMap; the footprint is the landmark `gl-<id>`. */
  id: number;
  /** Its address: a number alone is in Thorvald Meyers gate, V in Vogts gate, O at Olaf Ryes plass. With ? the address is known but not the looks, which are then typical ones. */
  at: string;
  /** Floors over the ground floor. */
  floors: number; css: string; trim: string;
  storey?: number; shop?: number; bay?: number; wall?: 'brick' | 'buff' | 'stone'; pane?: Pane;
  /** Ground floor: shops (as if left out), windows as above, or round-headed windows. */
  ground?: 'flat' | 'arches';
  /** Shop windows with round heads. */
  vault?: boolean;
  /** Shops: their wall, the board over them, the letters, what is on show, and the cloth over the windows. */
  front?: string; band?: string; letters?: string; show?: Pane[]; awning?: string;
  /** Names and how far along the front towards the tram they stand, from 0 to 1; 2 is the cut-off corner. */
  names?: [N, number][];
  /** Gateway to the yard: how far along the front, and the colour of its doors. */
  gate?: [number, string];
  /** Upper windows: plain surrounds, those and shelves over the first floor, sills only, or pilasters between them. */
  style?: 'frames' | 'hoods' | 'bare' | 'pilasters';
  /** Other colours: of the first floor, and of stretches of the front, each up to a share of its length. */
  first?: string; parts?: [number, string][];
  quoins?: boolean; balcony?: boolean;
  /** Jogs in the footprint up to so many metres are left out. */
  even?: number;
  /** Roof: its colour, how high it rises, steep or not, and a dormer over every `dormer`th window. */
  slate?: string; rise?: number; steep?: boolean; dormer?: number;
  /** How far in the slopes of the roof go, if not as usual for its height. */
  deep?: number;
  /** Walls that end without mouldings, as from about 1930. */
  sharp?: boolean;
  /** Small gable in the middle of the front. */
  gable?: boolean;
  /** On the cut-off corner: a dome, a small flat tower, or a bay window under a spire. */
  tower?: ['dome' | 'cap' | 'bay', string];
}

/** What another part of town brings along: its streets, its names, and its own way of building what it needs other than here. */
export interface Town<H extends House<string>> {
  street(x: number, z: number, nx: number, nz: number): number;
  /** How many of those streets have trams; they come first. */
  trams: number;
  sign: Record<string, { cell: Cell; wide: number }>;
  /** Tells whether it has made the ground floor of a wall. */
  foot?(b: Works, h: H, w: Wall, base: number, at: Built, fine: boolean): boolean;
  upper?(b: Works, h: H, w: Wall, base: number, top: number, fine: boolean): void;
}

const SLATE = '#43474b', BLACK = '#25282b', CAFE: Pane[] = ['cafe', 'cafe', 'dim'], SHOW: Pane[] = ['fashion', 'bags', 'books', 'cafe'], DARK = '#3c3f43';

/** Along the tram from the river to Torshov. Colours, floors and features are from photographes of each house, except those marked with ?. */
export const HOUSES: readonly House[] = [
  // Thorvald Meyers gate from the river to Schous plass: west side, then east.
  { id: 105615401, at: '89', floors: 1, css: '#cfc8b9', trim: '#ddd8cc', storey: 3.7, shop: 4.3, front: '#c9c2b4', show: CAFE, awning: BLACK, pane: 'cross', style: 'bare', slate: '#3c3f42', rise: 2.2 },
  { id: 105615393, at: '87', floors: 4, css: '#e4b9a0', trim: '#e6e0d0', wall: 'brick', storey: 2.9, shop: 3.9, front: '#b98a72', band: '#2f7a3e', letters: '#ffe14a', names: [['JOKER', 2]], style: 'bare', pane: 'white', slate: '#6e7274', rise: 1.4, tower: ['bay', '#e6e0d0'] },
  { id: 105721053, at: '85', floors: 4, css: '#eadcb6', trim: '#d8c9a2', storey: 3, shop: 3.8, front: '#e2d5b2', show: ['bags', 'dim'], style: 'bare', pane: 'dark', slate: SLATE, rise: 1.8 },
  { id: 105721044, at: '83B?', floors: 3, css: '#cdb693', trim: '#e2d4b8', front: '#b7a88c', slate: SLATE, rise: 1.8 },
  { id: 105721033, at: '83C?', floors: 2, css: '#b9c0bd', trim: '#dfe2de', storey: 3.6, slate: SLATE, rise: 2.4, dormer: 2 },
  { id: 105721048, at: '83?', floors: 3, css: '#e3d3ad', trim: '#f1e8d0', style: 'hoods', awning: '#7b2f2a', show: CAFE, slate: SLATE, rise: 2 },
  { id: 105872945, at: '72', floors: 3, css: '#e6e4dc', trim: '#f0eee8', storey: 3.7, shop: 4.6, front: '#bfc1c6', letters: '#2a2d30', names: [['BOLIA', 0.72]], show: ['slab', 'bags'], pane: 'cross', bay: 3.3, slate: SLATE, rise: 1.6 },
  { id: 105872954, at: '74A', floors: 2, css: '#e4e0d4', trim: '#efece3', storey: 3.8, shop: 4.6, front: '#a7a9b6', ground: 'arches', pane: 'cross', bay: 2.9, gate: [0.1, '#4d4238'], slate: '#4b4e52', steep: true, rise: 3.2, dormer: 1 },
  { id: 105873017, at: '74B', floors: 4, css: '#e8e6e0', trim: '#f3f1ec', storey: 3.1, front: '#8a5a3c', show: ['books', 'cafe', 'fashion'], gate: [0.08, '#2d2f31'], slate: SLATE, rise: 1.6 },
  { id: 105872952, at: '76A', floors: 5, css: '#e7cf9f', trim: '#f2ecdd', wall: 'buff', storey: 3.15, style: 'pilasters', front: '#5c2d2a', band: '#4a2422', show: CAFE, slate: SLATE, rise: 1.8, dormer: 2 },
  { id: 105872995, at: '76B', floors: 5, css: '#e7cf9f', trim: '#f2ecdd', wall: 'buff', storey: 3.15, style: 'pilasters', front: '#3d5a52', band: '#2f6a5e', show: CAFE, awning: '#2d8f7c', slate: SLATE, rise: 1.8, dormer: 2 },
  { id: 105872957, at: '78A', floors: 4, css: '#dcdcd9', trim: '#f2f1ee', style: 'hoods', storey: 3.5, front: '#a9abae', show: CAFE, awning: '#8d9092', slate: SLATE, rise: 1.8 },
  { id: 105873000, at: '78C', floors: 4, css: '#e6cda6', trim: '#f0e2c6', style: 'hoods', storey: 3.6, show: ['dim', 'cafe'], slate: SLATE, rise: 2, dormer: 2 },
  { id: 105872990, at: '78D', floors: 5, css: '#eceded', trim: '#8f979d', storey: 3, style: 'bare', pane: 'tall', bay: 3, balcony: true, front: '#8f9599', show: ['slab'] },
  // From Schous plass to Olaf Ryes plass.
  { id: 106090830, at: '81', floors: 3, css: '#dfe1e0', trim: '#f1f1ee', style: 'hoods', front: '#c9cccc', letters: BLACK, show: ['dim', 'books'], slate: SLATE, rise: 2, dormer: 2 },
  { id: 106090828, at: '79', floors: 2, css: '#d87f74', trim: '#8c3d36', storey: 3.8, shop: 4.6, front: '#ccd6dc', ground: 'arches', pane: 'cross', slate: SLATE, rise: 2 },
  { id: 106090804, at: '77', floors: 3, css: '#ecdcb9', trim: '#f4ead0', storey: 3.2, front: '#dcab76', letters: '#2c2320', names: [['VIA FRISØR', 0.75]], gate: [0.1, BLACK], show: ['books', 'slab'], pane: 'dark', slate: SLATE, rise: 1.6 },
  { id: 106090807, at: '75', floors: 2, css: '#e7b47c', trim: '#c98f58', storey: 3.9, front: '#8d9094', band: BLACK, show: ['slab', 'fashion'], pane: 'dark', slate: SLATE, rise: 2.4, dormer: 3 },
  { id: 106090816, at: '73C', floors: 2, css: '#92bda9', trim: '#b9d2c4', storey: 3.5, front: '#2b2d2f', band: '#202224', letters: '#f0ede2', names: [['SMASH', 0.6]], show: CAFE, bay: 4.4, style: 'bare', pane: 'ribbon' },
  { id: 106090822, at: '73', floors: 1, css: '#d4522f', trim: '#a9452c', storey: 4, shop: 4.3, front: '#ece9e1', band: '#c94a2b', show: ['cafe', 'fashion'], pane: 'dark', slate: '#34383b', rise: 2.6, dormer: 2, tower: ['cap', '#d4522f'] },
  { id: 106090811, at: '66', floors: 2, css: '#4c9fdf', trim: '#d8d5c8', ground: 'flat', storey: 3.7, shop: 4, bay: 2.8, pane: 'dark', slate: '#4a4642', rise: 3 },
  { id: 106090806, at: '70', floors: 2, css: '#d2d8bd', trim: '#f0eee0', storey: 3.8, front: '#e2e4d4', letters: '#26302a', show: CAFE, pane: 'dark', slate: SLATE, rise: 2 },
  { id: 113080246, at: 'Schous plass 1', floors: 2, css: '#f2e5bd', trim: '#8e9a9b', storey: 4, shop: 4.5, front: '#848f93', band: '#79858a', letters: '#f2e5bd', names: [['SCHOUS PLASS', 2]], show: CAFE, awning: '#2b3f9e', style: 'bare', pane: 'dark', slate: SLATE, rise: 1.8 },
  { id: 1031362260, at: '64', floors: 1, css: '#d2cab9', trim: '#8b4a38', storey: 4, shop: 4.4, front: '#3c4356', show: ['slab', 'dim'], pane: 'bronze', slate: '#3a3e44', steep: true, rise: 3.4, dormer: 2 },
  { id: 113080238, at: '64, round the yard?', floors: 1, css: '#c9c1b0', trim: '#b7ae9c', storey: 3.6, shop: 4.4, front: '#8f8a80', show: ['dim'], gate: [0.5, '#15171a'], slate: SLATE, rise: 1.2 },
  { id: 113080232, at: '62', floors: 2, css: '#d3e0cc', trim: '#eef2e8', storey: 3.9, front: '#74767e', show: ['slab', 'dim', 'bags'], gate: [0.5, '#3a3c40'], style: 'hoods', pane: 'dark', slate: SLATE, rise: 1.8 },
  { id: 113080263, at: '60', floors: 2, css: '#f0c43f', trim: '#e0b436', storey: 3.9, front: '#83868c', show: ['books', 'dim'], gate: [0.1, '#2f6a48'], pane: 'dark', slate: SLATE, rise: 1.8 },
  { id: 113080252, at: '58', floors: 2, css: '#e9e0d2', trim: '#8f8c89', storey: 3.9, front: '#8c8f97', letters: '#d95a2f', names: [['WAX ON! WAX OFF', 0.55]], show: ['dim', 'fashion'], gate: [0.92, '#2c2e30'], pane: 'bronze', slate: SLATE, rise: 1.8 },
  { id: 113080241, at: '56B', floors: 1, css: '#d9d7d0', trim: '#c9c7c0', storey: 3.9, shop: 4.6, front: '#22b4ca', show: CAFE, awning: '#8f9496', pane: 'dark', slate: SLATE, rise: 2.2 },
  { id: 113071918, at: '71', floors: 3, css: '#dd6440', trim: '#efe6d8', front: '#efede6', letters: '#1c7a45', names: [['7-ELEVEN', 2]], show: ['fashion', 'books', 'slab'], pane: 'dark', slate: SLATE, rise: 1.8 },
  { id: 113071897, at: '69', floors: 3, css: '#dd6440', trim: '#efe6d8', front: '#cc3328', letters: '#ffffff', names: [['DOGMAN', 0.5]], show: ['bags', 'fashion'], pane: 'dark', slate: SLATE, rise: 1.8 },
  { id: 113071894, at: '67', floors: 2, css: '#d9cf7e', trim: '#5c5f68', parts: [[0.24, '#8196cf'], [1, '#d9cf7e']], storey: 3.3, shop: 4.5, front: '#8a8d96', letters: '#ffffff', show: ['books', 'bags', 'fashion'], style: 'bare', pane: 'dark', slate: '#3d4146', steep: true, rise: 2.8, dormer: 2 },
  { id: 1031362537, at: '63', floors: 2, css: '#8196cf', trim: '#5c5f68', storey: 3.3, shop: 4.5, front: '#8a8d96', show: ['dim', 'bags'], style: 'bare', pane: 'dark', slate: '#3d4146', steep: true, rise: 2.8, dormer: 2 },
  { id: 113071875, at: '61', floors: 0, css: '#b0a594', trim: '#9d9282', shop: 4.6, front: '#b0a594', show: ['dim', 'slab'], slate: '#8d4a38', rise: 2.6 },
  { id: 113071912, at: '59 Halléngården', floors: 2, css: '#cfc6ae', trim: '#ded7c4', storey: 4, shop: 4.6, front: '#6a5a4e', band: '#5a463a', show: ['dim', 'fashion', 'slab', 'bags'], style: 'hoods', pane: 'dark', slate: SLATE, rise: 1.8, tower: ['bay', '#8fa3a3'] },
  // Round Olaf Ryes plass: east, south, west, north.
  { id: 113500978, at: '54', floors: 2, css: '#767a84', trim: '#989ca5', storey: 3.8, show: ['books', 'dim'], front: '#767a84', pane: 'white', slate: '#4e4a4a', rise: 2.4 },
  { id: 113500990, at: '52', floors: 2, css: '#989ea8', trim: '#c6cad1', storey: 3.8, front: '#7f858f', show: ['fashion', 'books'], gate: [0.35, '#5f656e'], slate: SLATE, rise: 2 },
  { id: 113500980, at: '50', floors: 2, css: '#d6d7d6', trim: '#eceded', storey: 3.6, show: ['dim', 'slab'], gate: [0.9, '#3a3c40'], gable: true, pane: 'dark', slate: '#3b3e42', rise: 3 },
  { id: 113500993, at: '48', floors: 3, css: '#c9cdd3', trim: '#dfe2e6', front: '#c0c4ca', band: '#b4b8be', show: ['slab', 'dim'], gate: [0.4, '#5fa3b8'], gable: true, slate: '#3b3e42', rise: 1.8 },
  { id: 113500973, at: '46', floors: 2, css: '#ead79f', trim: '#d8c68e', storey: 3.5, shop: 4.6, front: '#65696e', band: '#5a5e63', letters: '#c9cccb', names: [['PAULUS MENIGHETSHUS', 0.5]], show: ['fashion', 'slab'], slate: '#4a4d51', steep: true, rise: 3, dormer: 1 },
  { id: 113500970, at: '44?', floors: 3, css: '#e2dfd6', trim: '#f2f0ea', style: 'hoods', awning: '#3a5a48', show: CAFE, slate: SLATE, rise: 2 },
  { id: 113071885, at: 'O1', floors: 2, css: '#dc6233', trim: '#d9d5ca', storey: 4, shop: 4.7, front: '#9c998f', show: ['dim', 'bags'], gate: [0.5, '#2e2522'], pane: 'dark', slate: SLATE, rise: 2 },
  { id: 113071908, at: 'O2 Hauges Minde', floors: 2, css: '#e9e7e0', trim: '#f5f3ee', storey: 4.1, ground: 'flat', shop: 4.4, pane: 'dark', bay: 3, slate: SLATE, rise: 2.4 },
  { id: 113071880, at: 'Sofienberggata?', floors: 3, css: '#b4ae8a', trim: '#d8d2b2', style: 'hoods', show: ['books', 'cafe'], slate: SLATE, rise: 2 },
  { id: 113067693, at: 'O3', floors: 3, css: '#c9bdb3', trim: '#ddd4cb', storey: 3.6, front: '#6d4a40', show: ['slab', 'books'], awning: '#2f5c46', style: 'pilasters', slate: SLATE, rise: 1.8 },
  { id: 113067720, at: 'O4', floors: 3, css: '#e9eaea', trim: '#f6f6f4', storey: 3.7, front: '#2f9a67', show: CAFE, style: 'hoods', pane: 'bronze', slate: SLATE, rise: 2 },
  { id: 113067794, at: 'O5', floors: 3, css: '#d9d8d4', trim: '#b7b7b8', storey: 3.9, front: '#e3e2de', letters: BLACK, names: [['FRANK WALTON', 0.3]], show: ['slab', 'bags'], style: 'pilasters', pane: 'dark', slate: SLATE, rise: 1.8 },
  { id: 113067762, at: 'O6', floors: 4, css: '#ebd3a2', trim: '#efe6d0', wall: 'buff', storey: 3.5, front: '#3a3d42', show: ['dim', 'books'], style: 'pilasters', pane: 'dark', slate: SLATE, rise: 2, dormer: 2 },
  { id: 113067740, at: 'O7', floors: 3, css: '#e6a377', trim: '#ecc9a4', storey: 3.7, front: '#d98a63', show: ['slab', 'slab', 'dim'], style: 'hoods', pane: 'bronze', slate: SLATE, rise: 2 },
  { id: 113067681, at: 'Grüners gate 9', floors: 4, css: '#cfae52', trim: '#8d8f86', storey: 3.6, front: '#a88c46', show: ['dim', 'cafe'], style: 'hoods', pane: 'dark', slate: SLATE, rise: 2 },
  { id: 70228013, at: 'O8', floors: 2, css: '#b9c3d6', trim: '#d5dbe6', storey: 4, shop: 4.6, front: '#e0ae5c', band: '#efe3b4', letters: '#5d5638', names: [['VILLA PARADISO', 0.5]], show: CAFE, style: 'bare', pane: 'dark', slate: SLATE, rise: 1.8 },
  { id: 70228001, at: 'O9', floors: 2, css: '#e3c6c2', trim: '#b07a74', storey: 3.9, front: '#cdb9b8', show: CAFE, awning: '#c8483a', slate: '#3d4044', rise: 2.6, dormer: 2 },
  { id: 70228015, at: 'O10', floors: 2, css: '#ddd8c6', trim: '#c9c4b2', storey: 4, front: '#d9603a', band: '#d9603a', letters: '#4fc4d6', names: [['THEKA', 0.68]], show: CAFE, slate: SLATE, rise: 1.8 },
  { id: 70228018, at: 'O11 Parkteatret', floors: 2, css: '#e2b955', trim: '#eee0b6', storey: 3.9, shop: 4.6, front: '#d8ad4c', band: '#3a2d28', letters: '#ffd98a', names: [['PARKTEATRET', 0.5]], show: CAFE, style: 'hoods', slate: SLATE, rise: 2.4 },
  { id: 70228011, at: 'O12?', floors: 3, css: '#cfc6b2', trim: '#e8e1d0', style: 'hoods', show: CAFE, slate: SLATE, rise: 2 },
  // From there to Birkelunden.
  { id: 70228005, at: '55', floors: 2, css: '#ebe8e1', trim: '#f6f4ef', storey: 4, shop: 4.7, front: '#efebdc', band: '#efebdc', letters: '#33363a', names: [['ARK', 2], ['ARK', 0.2], ['KAFFEBRENNERIET', 0.75]], show: ['books', 'books', 'cafe'], style: 'hoods', slate: SLATE, rise: 1.8 },
  { id: 70498502, at: '53', floors: 4, css: '#dba140', trim: '#c08a34', first: '#bac4e4', storey: 3, shop: 4.6, front: '#f2f0e9', show: ['books', 'bags'], style: 'bare', bay: 3.2, balcony: true, pane: 'cross' },
  { id: 70498508, at: '51', floors: 2, css: '#eceae5', trim: '#dcdad4', storey: 3.8, shop: 4.6, front: '#e4e2dc', band: '#35404e', letters: '#ffffff', names: [['CARLINGS', 0.78]], show: ['fashion', 'slab'], gate: [0.5, '#4a4238'], style: 'bare', pane: 'tall', slate: SLATE, rise: 1.6 },
  { id: 70498509, at: '49', floors: 1, css: '#efd56f', trim: '#d9bf5c', storey: 4.4, shop: 4.6, front: '#efd56f', letters: '#4b4636', names: [['SÆKKECENTRALEN', 0.84]], show: ['bags', 'fashion'], gate: [0.84, '#2e6e54'], style: 'bare', pane: 'cross' },
  { id: 70498512, at: '47', floors: 2, css: '#ef8467', trim: '#908f76', storey: 3.9, front: '#2c2f32', band: '#2c2f32', letters: '#d8d4c8', names: [['BRØD & TOAST', 0.7]], show: CAFE, gate: [0.1, '#7a2b28'], style: 'hoods', pane: 'dark', slate: SLATE, rise: 1.8 },
  { id: 70498506, at: '45', floors: 2, css: '#b9c2cc', trim: '#d3d9df', storey: 4, shop: 4.7, front: '#5f6774', band: '#2c3f86', letters: '#ffffff', names: [['CHAIR', 0.8]], show: CAFE, gate: [0.12, '#2a2c30'], style: 'pilasters', bay: 3, slate: SLATE, rise: 1.8 },
  { id: 70498505, at: '43', floors: 3, css: '#dddee0', trim: '#cccfd3', first: '#50779a', front: '#5c7f9e', band: '#50779a', letters: '#ffffff', names: [['MANGIAMO', 0.45], ['RISTORANTE & BAR', 2]], show: CAFE, storey: 3.5, style: 'bare', slate: SLATE, rise: 1.6 },
  { id: 113486608, at: '42', floors: 3, css: '#96403a', trim: '#f0ebe1', storey: 3.5, shop: 4.6, front: '#efede6', band: '#efede6', letters: '#1c7a45', names: [['7-ELEVEN', 2]], show: ['fashion', 'bags'], slate: SLATE, rise: 1.8 },
  { id: 113486594, at: '40', floors: 2, css: '#f0e4c4', trim: '#dccfae', storey: 4, front: '#e9d7a2', band: '#e0c878', letters: '#e2622a', names: [['DIGG', 0.22]], show: ['cafe', 'slab', 'dim'], style: 'bare', pane: 'dark', slate: SLATE, rise: 1.8 },
  { id: 113486619, at: '36', floors: 3, css: '#c5d9ca', trim: '#eaf0e6', storey: 3.7, front: '#59625c', show: CAFE, awning: '#e5b232', style: 'hoods', quoins: true, slate: SLATE, rise: 1.8 },
  { id: 113486635, at: '34', even: 1, floors: 4, css: '#e8cb95', trim: '#f2eee4', wall: 'buff', storey: 3.4, shop: 4.6, front: '#75645a', letters: '#f2eee4', band: '#5c4d46', names: [['VELOURIA VINTAGE', 0.85]], show: CAFE, awning: '#7d2b3c', slate: '#3d4045', rise: 2.6, dormer: 2, tower: ['bay', '#f2eee4'] },
  { id: 113113969, at: '41', floors: 4, css: '#a58a70', trim: '#c9b294', storey: 3, shop: 4.3, front: '#5a4a40', show: ['dim', 'cafe'], style: 'bare', bay: 2.4, slate: '#6b5548', steep: true, rise: 2.6, dormer: 2 },
  { id: 113113948, at: '39', floors: 4, css: '#b96247', trim: '#ece6d8', storey: 3.1, shop: 4.3, front: '#6a5a50', letters: '#f2c230', names: [["McDONALD'S", 0.4]], show: CAFE, pane: 'white', balcony: true, bay: 3.2, style: 'frames' },
  { id: 113113966, at: '37', floors: 4, css: '#e8e4d9', trim: '#d4cfc2', storey: 3.1, shop: 4.3, front: '#c9c5b8', show: ['cafe', 'books'], balcony: true, bay: 3.2, style: 'frames' },
  { id: 113113963, at: '35', floors: 4, css: '#d89343', trim: '#efe9da', storey: 3.1, shop: 4.3, front: '#c9793a', letters: '#ffffff', band: '#2a5a9c', names: [['NARVESEN', 0.3]], show: ['books', 'fashion'], balcony: true, bay: 3.2, style: 'frames' },
  { id: 113485499, at: 'Helgesens gate?', floors: 3, css: '#d9cba9', trim: '#efe6cc', style: 'hoods', show: ['books', 'cafe'], slate: SLATE, rise: 2 },
  { id: 113485501, at: '32', floors: 3, css: '#c79d5e', trim: '#dcbd86', front: '#5a3f34', letters: '#d8342c', names: [['LOUD', 0.1]], show: ['fashion', 'cafe'], awning: '#a8302c', style: 'hoods', slate: SLATE, rise: 1.8 },
  { id: 113485513, at: '30B', floors: 3, css: '#98adb4', trim: '#e2e7e5', storey: 3.8, front: '#3f2f27', band: '#33261f', show: CAFE, style: 'hoods', quoins: true, slate: SLATE, rise: 1.8 },
  { id: 113485498, at: '30A', floors: 3, css: '#eceae3', trim: '#d8d5cc', storey: 3.8, front: '#4a4540', band: '#1f3a2c', show: CAFE, awning: '#26292b', style: 'bare', slate: SLATE, rise: 1.8 },
  { id: 113485496, at: '28', floors: 2, css: '#d2512f', trim: '#8f958c', storey: 4, shop: 4.8, front: '#d2512f', letters: '#ffffff', names: [['EIENDOM', 2]], show: ['slab', 'dim'], awning: '#1f2123', slate: SLATE, rise: 1.8 },
  { id: 113485492, at: 'Seilduksgata?', floors: 3, css: '#a99d88', trim: '#c9bfac', style: 'hoods', show: ['books', 'dim'], slate: SLATE, rise: 2 },
  // Round Birkelunden.
  { id: 113113535, at: '33D', floors: 4, css: '#b8c2b8', trim: '#62839a', storey: 3.4, shop: 4.5, front: '#8f2a45', band: '#8f2a45', letters: '#f0e6d2', names: [['CAFÉ 33', 2]], show: CAFE, awning: '#2c6b4c', style: 'hoods', slate: '#3f464c', rise: 2.4, dormer: 2, tower: ['cap', '#3f464c'] },
  { id: 113113538, at: '33C', floors: 4, css: '#d0b67f', trim: '#e6d3a6', storey: 3.4, front: '#54302a', band: '#8e2a26', show: CAFE, style: 'hoods', slate: SLATE, rise: 2 },
  { id: 113113556, at: '33A', floors: 3, css: '#8f6450', trim: '#b08a74', storey: 3.8, shop: 4.7, front: '#4a332a', band: '#3a2822', letters: '#e8c46a', names: [['GRÜNERLØKKA', 0.6]], show: ['books', 'cafe'], awning: '#4f86b8', style: 'hoods', pane: 'bronze', slate: '#4c5258', rise: 2.2, tower: ['dome', '#77838a'] },
  { id: 113113537, at: '27', floors: 4, css: '#dfcdb2', trim: '#cdb999', storey: 3.5, shop: 4.6, front: '#c9b596', show: ['slab', 'books'], style: 'frames', pane: 'bronze', slate: '#8a4a38', rise: 2.2, tower: ['cap', '#a8563f'] },
  { id: 113113555, at: '25', floors: 3, css: '#9d9082', trim: '#b9ac9a', storey: 3.9, shop: 4.6, front: '#c9a867', show: CAFE, style: 'hoods', slate: SLATE, rise: 1.8 },
  { id: 113127056, at: '23', even: 1.6, floors: 4, css: '#e0c688', trim: '#c96f4a', storey: 2.9, shop: 4.2, front: '#d3b77c', letters: '#ffffff', show: ['slab', 'dim'], style: 'bare', bay: 3, balcony: true, slate: '#5d4a42', rise: 1.6, tower: ['bay', '#e0c688'] },
  { id: 113131247, at: '26', floors: 3, css: '#aea69c', trim: '#c9c2b6', storey: 3.7, front: '#bcd3e4', band: '#2c2a2a', letters: '#d8a83c', names: [['MEKONG', 2]], show: CAFE, awning: BLACK, style: 'hoods', slate: SLATE, rise: 1.8 },
  { id: 113131235, at: 'Schleppegrells gate', floors: 2, css: '#c9543e', trim: '#e2c9b0', storey: 3.9, show: ['dim', 'books'], slate: SLATE, rise: 1.8 },
  { id: 113131218, at: 'Schleppegrells gate', floors: 3, css: '#efebdf', trim: '#dcd6c4', front: '#c79a4c', show: ['fashion', 'dim'], style: 'frames', slate: SLATE, rise: 1.8 },
  { id: 113131250, at: 'Schleppegrells gate', floors: 3, css: '#dfe9f3', trim: '#5a7db8', show: CAFE, front: '#c9d6e4', awning: '#e8e6de', style: 'hoods', slate: '#a84a38', rise: 2.4 },
  { id: 113131274, at: 'Schleppegrells gate', floors: 4, css: '#eceae3', trim: '#f7f6f1', show: ['dim', 'books'], storey: 3.4, style: 'frames', slate: SLATE, rise: 1.8 },
  { id: 1031362559, at: 'Toftes gate?', floors: 4, css: '#d5c096', trim: '#ebdfc0', storey: 3.4, style: 'hoods', show: ['books', 'dim'], slate: SLATE, rise: 2 },
  { id: 113503303, at: 'Toftes gate', floors: 4, css: '#dcb35f', trim: '#eed9a2', storey: 3.4, style: 'hoods', show: ['cafe', 'dim'], slate: SLATE, rise: 2 },
  { id: 113503326, at: 'Toftes gate', floors: 4, css: '#d3a552', trim: '#ead09a', storey: 3.4, style: 'hoods', show: ['dim', 'books'], slate: SLATE, rise: 2 },
  { id: 113503297, at: 'Toftes gate', floors: 4, css: '#cfa264', trim: '#e6cda0', storey: 3.4, style: 'hoods', show: ['dim', 'cafe'], slate: SLATE, rise: 2 },
  { id: 113503306, at: 'Toftes gate?', floors: 3, css: '#c9bda4', trim: '#e2d9c4', style: 'frames', show: ['dim', 'books'], slate: SLATE, rise: 2 },
  // Vogts gate at Torshov: west side from the corner with the trees, then east.
  { id: 113628784, at: 'V44', floors: 3, css: '#dfcfa9', trim: '#c2ae84', storey: 3.7, front: '#cdbd98', letters: BLACK, show: ['slab', 'dim'], style: 'hoods', pane: 'cross', slate: SLATE, rise: 1.8 },
  { id: 1031709206, at: 'V46', floors: 3, css: '#e9dfc2', trim: '#b9ae93', storey: 3.5, shop: 4.2, front: '#ddd2b4', letters: BLACK, names: [['APOTEK', 0.5]], show: ['slab', 'dim'], quoins: true, style: 'frames', slate: '#75584a', steep: true, rise: 4, dormer: 2 },
  { id: 72756639, at: 'V48?', floors: 4, css: '#cfc09a', trim: '#e6dcc0', storey: 3.3, style: 'hoods', show: ['books', 'dim'], slate: SLATE, rise: 2 },
  { id: 1031709192, at: 'V50?', floors: 4, css: '#dfd5bd', trim: '#f0e9d8', storey: 3.3, style: 'frames', show: ['cafe', 'dim'], awning: '#7a3a30', slate: SLATE, rise: 2 },
  { id: 1031709194, at: 'V52', floors: 3, css: '#a9443a', trim: '#c9b9a0', storey: 3.7, front: '#8d938a', letters: '#ffffff', show: ['fashion', 'books'], awning: '#3f7a52', gate: [0.72, '#3a322c'], style: 'bare', pane: 'cross', slate: SLATE, rise: 1.8 },
  { id: 1031709191, at: 'V54', floors: 3, css: '#e8a262', trim: '#f4e2c6', storey: 3.7, front: '#a9a89c', show: CAFE, awning: '#2b2d30', gate: [0.5, '#2f5a44'], style: 'frames', slate: SLATE, rise: 2, gable: true },
  { id: 72756620, at: 'V56', floors: 3, css: '#d8dfe5', trim: '#eceff1', storey: 3.7, front: '#8a9096', letters: '#ffffff', show: ['fashion', 'bags'], gate: [0.5, '#2c2e30'], style: 'frames', slate: '#4a4d52', steep: true, rise: 3, dormer: 4 },
  { id: 1031709199, at: 'V58', floors: 3, css: '#b5503f', trim: '#cfa08a', storey: 3.7, front: '#8a3c30', letters: '#ffffff', names: [['CONTRAST', 0.3]], show: ['slab', 'fashion'], gate: [0.62, '#3a4048'], style: 'frames', slate: SLATE, rise: 1.8 },
  { id: 1031709190, at: 'V60', floors: 3, css: '#dcc06c', trim: '#efe0ac', storey: 3.7, style: 'hoods', show: ['cafe', 'dim'], slate: SLATE, rise: 2 },
  { id: 72756607, at: 'V64 Soria Moria', floors: 3, css: '#b9503f', trim: '#efe6d8', storey: 3.8, shop: 4.8, front: '#e9e4d8', letters: '#8a2f28', names: [['TORSHOVTEATRET', 0.4], ['SORIA MORIA', 0.75]], show: ['cafe', 'dim'], style: 'frames', slate: SLATE, rise: 2 },
  { id: 1031709310, at: 'Torshov, corner by V45', floors: 4, css: '#e2d6ba', trim: '#f2ecdc', storey: 3.3, shop: 4.4, front: '#7a2230', band: '#6a1c2a', show: CAFE, awning: '#7d2433', style: 'frames', balcony: true, slate: SLATE, rise: 2 },
  { id: 1031709209, at: 'V45', floors: 4, css: '#e2d6ba', trim: '#f2ecdc', storey: 3.3, shop: 4.4, front: '#7a2230', band: '#6a1c2a', letters: '#f0dfae', names: [['OLYMPEN', 0.3]], show: CAFE, awning: '#7d2433', style: 'frames', balcony: true, slate: SLATE, rise: 2 },
  { id: 72756616, at: 'V47', floors: 4, css: '#dfbb62', trim: '#f0dca4', storey: 3.5, style: 'hoods', quoins: true, show: ['books', 'cafe', 'dim'], gate: [0.45, '#4a3a2c'], slate: SLATE, rise: 2, dormer: 3 },
  { id: 1031709208, at: 'V51', floors: 3, css: '#dcb766', trim: '#eed9a4', storey: 3.7, style: 'hoods', show: ['dim', 'cafe'], awning: '#8d2f2a', slate: SLATE, rise: 2 },
  { id: 1031709193, at: 'V53', floors: 3, css: '#ebe2cc', trim: '#d6ccb2', storey: 3.5, show: ['books', 'slab'], style: 'frames', slate: '#4a4744', steep: true, rise: 3.2, dormer: 2, gable: true },
  { id: 1031709202, at: 'V55?', floors: 3, css: '#e6dfcf', trim: '#f4f0e6', storey: 3.5, show: ['cafe', 'dim'], style: 'frames', slate: '#4a4744', steep: true, rise: 3, dormer: 2 },
  { id: 72756634, at: 'V59', floors: 3, css: '#ecdcb8', trim: '#dccba4', storey: 3.4, shop: 4.2, front: '#e3d2ac', letters: '#2c8a86', names: [['APOTEK', 2]], show: ['slab', 'dim'], style: 'bare', pane: 'white', slate: '#a5553c', steep: true, rise: 3.4, dormer: 3, gable: true },
  { id: 1031709197, at: 'V61?', floors: 3, css: '#cdcdb4', trim: '#e2e2cf', storey: 3.5, show: ['books', 'dim'], style: 'frames', slate: '#54595c', steep: true, rise: 3, dormer: 2 },
  { id: 1031709198, at: 'V63?', floors: 3, css: '#dccfae', trim: '#eee5cc', storey: 3.5, show: ['dim', 'cafe'], style: 'frames', slate: '#54595c', steep: true, rise: 3, dormer: 3 },
  { id: 1031709195, at: 'V65?', floors: 3, css: '#cbac7a', trim: '#e2cda4', storey: 3.5, show: ['cafe', 'books'], style: 'frames', slate: '#54595c', steep: true, rise: 3, dormer: 2 },
];

/** How high the eaves stand over the highest ground at the front. */
export const eaves = (h: House<string>): number => (h.shop ?? 4.4) + h.floors * (h.storey ?? 3.6) + (h.floors ? 0.5 : 0.1);

type Kind = 'front' | 'side' | 'party';
export interface Wall { f: Face; kind: Kind; y0: number; y1: number; /** Street it looks at, see line.ts. */ street: number }
/** What a special part needs to know of the house it is added to. */
export interface Built { walls: Wall[]; main: Wall; corner?: Wall; base: number; top: number; body: Plan }
/** A footprint as corners in order; some in OpenStreetMap name a corner twice. */
export const outline = (p: number[], even?: number): Plan => corners(p.filter((_, i) => { const j = i - (i % 2); return !j || Math.hypot(p[j] - p[j - 2], p[j + 1] - p[j - 1]) > 0.05; }), even);
export const layerOf = (h: House<string>): 'brick' | 'yellow' | 'stone' => (h.wall === 'brick' || h.wall === 'stone' ? h.wall : 'yellow');

/** The walls of a house and what each of them looks at. `others` are the outlines round it: walls against them have no windows. */
export function survey(b: Works, h: House<string>, p: number[], y: Height, others: readonly Plan[], town: { street: typeof street; trams: number } = { street, trams: 2 }): Built {
  const body = outline(p, h.even), list: Wall[] = walls(body).map((f) => {
    const [u, , v] = b.at(f, f.len / 2, 0), g = (x: number): number => { const q = b.at(f, x, 0, 0.6); return y(q[0], -q[2]); }, s = town.street(u, -v, f.dv, f.du);
    const shut = [0.2, 0.5, 0.8].filter((t) => { const q = b.at(f, f.len * t, 0, 1.3); return others.some((o) => inside(o, q[0], q[2])); }).length;
    return { f, kind: shut > 1 ? 'party' : s >= 0 ? 'front' : 'side', y0: g(0), y1: g(f.len), street: s };
  });
  const fronts = list.filter((w) => w.kind === 'front'), long = (l: Wall[]): Wall => l.reduce((a, w) => (w.f.len > a.f.len ? w : a)), tram = fronts.filter((w) => w.street >= 0 && w.street < town.trams && w.f.len > 7);
  const main = long(tram.length ? tram : fronts.length ? fronts : list), n = list.length;
  const corner = list.find((w, i) => w.kind === 'front' && w.f.len > 1.8 && w.f.len < 6.5 && [list[(i + n - 1) % n], list[(i + 1) % n]].every((o) => o.kind === 'front' && o.f.len > 6.5));
  const base = Math.max(...(fronts.length ? fronts : list).flatMap((w) => [w.y0, w.y1])) + (h.shop ?? 4.4);
  return { walls: list, main, corner, base, top: base - (h.shop ?? 4.4) + eaves(h), body };
}

export const wide = (h: House<string>): number => Math.min(1.5, (h.bay ?? 2.7) * 0.46);
export const bays = (h: House<string>, len: number): number => Math.max(1, Math.round((len - 0.7) / (h.bay ?? 2.7)));

/** One house with everything on it. */
export function house<H extends House<string>>(b: Works, h: H, at: Built, town?: Town<H>): void {
  const { walls: list, body, base, top } = at, layer = layerOf(h), open = new Set(list.filter((w) => w.kind !== 'party').map((w) => w.f)), same = (f: Face): boolean => [...open].some((o) => Math.hypot(o.u - f.u, o.v - f.v) < 0.05);
  for (const w of list) {
    const { f, kind } = w, low = Math.min(w.y0, w.y1) - 0.8;
    if (kind !== 'front') { const foot = kind === 'side' && f.len < 2.5 && !h.ground ? base : low; // round the corner of a shop
      if (foot > low) b.panel('stone', f, 0, f.len, low, base, 0, h.front ?? h.css, 0.93, PLAIN); b.panel(layer, f, 0, f.len, foot, top, 0, w.kind === 'party' ? blend(h.css, '#b9b2a6') : h.css, 0.93); if (kind === 'side') panes(b, h, w, base, top); continue; }
    if (town?.foot?.(b, h, w, base, at, true)) { /* made there */ } else if (h.ground) flat(b, h, w, base, w === at.main); else shops(b, h, w, base, w === at.main || w === at.corner, w === at.main);
    signs(b, h, w, base, at, town?.sign ?? SIGN);
    if (h.floors) if (town?.upper) town.upper(b, h, w, base, top, true); else upper(b, h, w, base, top);
  }
  if (h.floors && !h.sharp) b.belt(body, base - 0.14, base + 0.16, 0.16, h.trim, 1, same);
  const lid = roof(b, h, at, top, same, true);
  if (h.tower && at.corner) tower(b, h, at, lid);
}

/** The same house for seeing from afar: walls, windows and a roof, in a few dozen triangles. */
export function plain<H extends House<string>>(b: Works, h: H, at: Built, town?: Town<H>): void {
  const { walls: list, base, top } = at, layer = layerOf(h);
  for (const w of list) {
    const low = Math.min(w.y0, w.y1) - 0.8, { f } = w;
    if (w.kind !== 'front') { b.panel(layer, f, 0, f.len, low, top, 0, h.css, 0.93); continue; }
    if (!town?.foot?.(b, h, w, base, at, false)) b.panel(layer, f, 0, f.len, low, base, 0, h.front ?? h.css, 0.9);
    if (town?.upper) { if (f.len > 4 && !h.ground) b.bays(f, 0.4, f.len - 0.4, Math.max(w.y0, w.y1) + 0.5, base - 1, 5, GLASS[(h.show ?? SHOW)[0]], 0.03); if (h.floors) town.upper(b, h, w, base, top, false); continue; }
    b.panel(layer, f, 0, f.len, base, top, 0, h.css);
    if (f.len > 4 && !h.ground) b.bays(f, 0.4, f.len - 0.4, Math.max(w.y0, w.y1) + 0.5, base - 1, 5, GLASS[(h.show ?? SHOW)[0]], 0.03);
    panes(b, h, w, base, top, h.ground ? 0 : 1);
    if (h.floors) b.bar(f, 0, f.len, top - 0.6, top, 0, 0.4, h.trim);
  }
  roof(b, h, at, top, () => false, false);
}

/** Windows without depth, for yards and for far away. `from` 1 leaves the ground floor out. */
function panes(b: Works, h: House<string>, { f, y0, y1 }: Wall, base: number, top: number, from = 0): void {
  if (f.len < 2.4) return;
  const n = bays(h, f.len), bay = (f.len - 0.7) / n, storey = h.storey ?? 3.6, half = wide(h) / 2 + 0.06;
  for (let i = 0; i < n; i++) { const x = 0.35 + (i + 0.5) * bay; for (let k = from; k <= h.floors; k++) { const y = k ? base + (k - 1) * storey + 0.85 : Math.max(y0, y1) + 1.1, t = k ? y + storey - 1.4 : base - 1; if (t < top) b.panel('glass', f, x - half, x + half, y, t, 0.03, '#ffffff', 0.92, GLASS[h.pane ?? 'white']); } }
}

/** A way into the yard or a stair, with its door set back. */
export function gateway(b: Works, f: Face, x: number, w: number, low: number, foot: number, head: number, css: string, door: string, arch: boolean): void {
  const a = x - w / 2, c = x + w / 2, d = -0.5, q = (u: number, t: number, o: number): Point => b.at(f, u, t, o);
  b.panel('stone', f, a, c, low, head, d, door, 1, PLAIN);
  for (const s of [a + w * 0.08, x + w * 0.04]) b.bar(f, s, s + w * 0.38, foot + 0.3, head - 0.5, d, d + 0.05, door, 0.8);
  b.quad('stone', q(a, low, 0), q(a, low, d), q(a, head, d), q(a, head, 0), css, PLAIN, 0.7); b.quad('stone', q(c, low, d), q(c, low, 0), q(c, head, 0), q(c, head, d), css, PLAIN, 0.7); b.quad('stone', q(a, head, d), q(c, head, d), q(c, head, 0), q(a, head, 0), css, PLAIN, 0.5);
  if (arch) corner2(b, f, a, c, head, css);
}
/** Fills the upper corners of an opening, so that its head is round. */
export function corner2(b: Works, f: Face, a: number, c: number, head: number, css: string): void {
  const r = (c - a) / 2, layer = 'stone', n = 4;
  for (const s of [0, 1]) for (let k = 0; k < n; k++) {
    const p = (i: number): [number, number] => { const t = (i / n) * Math.PI / 2; return [s ? c - r * (1 - Math.cos(t)) : a + r * (1 - Math.cos(t)), head - r * 0.8 * (1 - Math.sin(t))]; }, A = p(k), C = p(k + 1), e = s ? c : a;
    b.shape(layer, f, s ? [A, [e, head], C] : [A, C, [e, head]], 0.005, css);
  }
}

/** Windows on show between piers, with a board for the names over them. They follow the slope of the street. */
function shops(b: Works, h: House<string>, { f, y0, y1 }: Wall, base: number, dressed: boolean, main: boolean): void {
  const low = Math.min(y0, y1) - 0.8, css = h.front ?? h.css, g = (x: number): number => y0 + ((y1 - y0) * x) / f.len, n = Math.max(1, Math.round((f.len - 0.6) / 3.3)), layer = h.front || h.wall ? 'stone' : 'yellow', tone = layer === 'stone' && (h.front || h.wall !== 'stone') ? PLAIN : undefined;
  if (f.len < 2) { b.panel(layer, f, 0, f.len, low, base, 0, css, 1, tone); return; }
  const pitch = (f.len - 0.6) / n, half = 0.3, head = base - 1.05, d = -0.34, show = h.show ?? SHOW, door = Math.floor(n / 2), yard = main && h.gate ? Math.min(n - 1, Math.floor(h.gate[0] * n)) : -1;
  b.panel(layer, f, 0, f.len, head, base, 0, css, 1, tone);
  if (h.band && dressed) b.bar(f, 0.15, f.len - 0.15, base - 0.98, base - 0.24, 0, 0.09, h.band);
  for (let i = 0; i <= n; i++) { const x = 0.3 + i * pitch, a = i ? x - half : 0, c = i < n ? x + half : f.len; b.panel(layer, f, a, c, low, head, 0, css, 1, tone); if (c - a > 0.4) b.bar(f, a, c, low, g(x) + 0.5, 0, 0.05, css, 0.72); }
  for (let i = 0; i < n; i++) {
    const x0 = 0.3 + i * pitch + half, x1 = x0 + pitch - half * 2, q = (x: number, t: number, o: number): Point => b.at(f, x, t, o);
    if (i === yard) { gateway(b, f, (x0 + x1) / 2, x1 - x0, low, g((x0 + x1) / 2), head, css, h.gate![1], true); continue; }
    const foot = Math.max(g(x0), g(x1)) + 0.4, way = i === door && x1 - x0 > 2.2, x2 = way ? x1 - 1.3 : x1;
    if (way) b.panel('glass', f, x2, x1, g((x1 + x2) / 2) - 0.1, head, d, '#ffffff', 1, GLASS.door);
    b.panel(layer, f, x0, x2, low, foot, 0, css, 0.8, tone);
    b.quad('top', q(x0, foot, 0), q(x2, foot, 0), q(x2, foot, d), q(x0, foot, d), css, PLAIN, 0.8);
    b.panel('glass', f, x0, x2, foot, head, d, '#ffffff', 1.05, GLASS[show[(i + h.id) % show.length]]);
    b.quad('stone', q(x0, low, 0), q(x0, low, d), q(x0, head, d), q(x0, head, 0), css, PLAIN, 0.7); b.quad('stone', q(x1, low, d), q(x1, low, 0), q(x1, head, 0), q(x1, head, d), css, PLAIN, 0.7);
    b.quad('stone', q(x0, head, d), q(x1, head, d), q(x1, head, 0), q(x0, head, 0), css, PLAIN, 0.5);
    if (h.vault) corner2(b, f, x0, x1, head, css);
    if (h.awning && dressed) { // cloth out over the pavement, with a hanging edge
      const a = head + 0.08, o = 1.2, t = a - 0.75;
      b.quad('stone', q(x0 - 0.1, t, o), q(x1 + 0.1, t, o), q(x1 + 0.1, a, 0.06), q(x0 - 0.1, a, 0.06), h.awning, PLAIN); b.quad('stone', q(x0 - 0.1, t - 0.24, o), q(x1 + 0.1, t - 0.24, o), q(x1 + 0.1, t, o), q(x0 - 0.1, t, o), h.awning, PLAIN, 0.88);
    }
  }
}

/** A ground floor with windows like those above, or with round heads, over a dark foot. */
function flat(b: Works, h: House<string>, { f, y0, y1 }: Wall, base: number, main: boolean): void {
  const low = Math.min(y0, y1) - 0.8, css = h.front ?? h.css, layer = layerOf(h), n = bays(h, f.len), bay = (f.len - 0.7) / n, g = Math.max(y0, y1), gate = main && h.gate ? Math.floor(h.gate[0] * n) : -1, arches = h.ground === 'arches';
  if (f.len < 1.8) { b.panel(layer, f, 0, f.len, low, base, 0, css); return; }
  const w = arches ? Math.min(1.9, bay * 0.62) : wide(h), head = base - (arches ? 0.75 : 0.95);
  const holes = Array.from({ length: n }, (_, i) => ({ x: 0.35 + (i + 0.5) * bay, w, y0: g + (arches ? 0.75 : 1.15), y1: head, depth: 0.25, rise: arches ? 0.35 : undefined, fill: GLASS[arches ? (h.show?.[i % h.show.length] ?? 'slab') : h.pane ?? 'white'] as Cell, i })).filter((o) => o.i !== gate);
  b.pierce(layer, f, 0, f.len, low, base, css, holes);
  b.bar(f, 0, f.len, low, g + 0.45, 0, 0.07, '#6b6c6c', 0.9);
  if (gate >= 0) { const x = 0.35 + (gate + 0.5) * bay, k = Math.min(2.6, bay * 0.9); b.bar(f, x - k / 2 - 0.25, x + k / 2 + 0.25, low, head + 0.2, 0.02, 0.12, '#6a645b'); b.panel('stone', f, x - k / 2, x + k / 2, low, head - 0.15, 0.13, h.gate![1], 1, PLAIN); }
  if (!arches) for (const o of holes) surround(b, f, o, h.trim, 0);
}

/** The names over the shops. */
function signs(b: Works, h: House<string>, w: Wall, base: number, at: Built, all: Record<string, { cell: Cell; wide: number }>): void {
  for (const [name, t] of h.names ?? []) {
    if (w !== (t > 1 ? at.corner ?? at.main : at.main)) continue;
    const { cell, wide: r } = all[name], high = Math.min(0.6, (w.f.len - 0.5) / r), half = (high * r) / 2, c = Math.max(half + 0.2, Math.min(w.f.len - half - 0.2, (t > 1 ? 0.5 : t) * w.f.len));
    b.panel('decal', w.f, c - half, c + half, base - 0.61 - high / 2, base - 0.61 + high / 2, 0.12, h.letters ?? '#ffffff', 1, cell);
  }
}

/** Mouldings round a window: 0 a flat frame, 1 with a shelf over it, 2 the same with a gable. */
export function surround(b: Works, f: Face, o: Opening, css: string, rich: 0 | 1 | 2): void {
  const a = o.x - o.w / 2, c = o.x + o.w / 2, line = (x0: number, x1: number, y0: number, y1: number, out: number): void => b.panel('stone', f, x0, x1, y0, y1, out, css, 1, PLAIN);
  line(a - 0.15, a, o.y0, o.y1 + 0.15, 0.05); line(c, c + 0.15, o.y0, o.y1 + 0.15, 0.05); line(a, c, o.y1, o.y1 + 0.15, 0.05);
  shelf(b, f, a - 0.22, c + 0.22, o.y0, 0.14, css);
  if (rich) shelf(b, f, a - 0.28, c + 0.28, o.y1 + 0.42, 0.26, css);
  if (rich === 2) b.shape('stone', f, [[a - 0.28, o.y1 + 0.42], [c + 0.28, o.y1 + 0.42], [o.x, o.y1 + 0.82]], 0.2, css);
}
export function shelf(b: Works, f: Face, x0: number, x1: number, y: number, out: number, css: string): void {
  const p = (x: number, t: number, o: number): Point => b.at(f, x, t, o);
  b.panel('stone', f, x0, x1, y - 0.14, y, out, css, 1, PLAIN); b.quad('top', p(x0, y, out), p(x1, y, out), p(x1, y, 0), p(x0, y, 0), css, PLAIN); b.quad('stone', p(x0, y - 0.14, 0), p(x1, y - 0.14, 0), p(x1, y - 0.14, out), p(x0, y - 0.14, out), css, PLAIN, 0.65);
}

/** The floors over the shops. */
function upper(b: Works, h: House<string>, w: Wall, base: number, top: number): void {
  const { f } = w, storey = h.storey ?? 3.6, layer = layerOf(h), style = h.style ?? 'frames', n = bays(h, f.len), bay = (f.len - 0.7) / n, cell = GLASS[h.pane ?? 'white'], half = wide(h);
  if (f.len < 1.8) { b.panel(layer, f, 0, f.len, base, top, 0, h.css); return; }
  const holes: (Opening & { k: number; i: number })[] = [];
  for (let k = 0; k < h.floors; k++) for (let i = 0; i < n; i++) {
    const y = base + k * storey, french = h.balcony && i % 3 === 1;
    holes.push({ x: 0.35 + (i + 0.5) * bay, w: french ? half + 0.35 : half, y0: y + (french ? 0.25 : 0.85), y1: y + storey - (k ? 0.62 : 0.5), depth: 0.2, fill: (i * 5 + k * 3 + h.id) % 11 === 0 && cell === GLASS.white ? GLASS.blind : cell, k, i });
  }
  // Painted in stretches: each is a wall of its own with the openings that lie in it.
  const cuts: [number, number, string][] = [], split = w.f.len > 20 && h.parts ? h.parts : [[1, h.css] as [number, string]]; let from = 0;
  for (const [t, css] of split) { const i = Math.round(t * n), to = t >= 1 ? f.len : 0.35 + i * bay; cuts.push([from, to, css]); from = to; }
  for (const [x0, x1, css] of cuts) {
    const own = holes.filter((o) => o.x > x0 && o.x < x1);
    if (h.first) { b.wall(layer, f, x0, x1, base, base + storey, h.first, own.filter((o) => !o.k)); b.wall(layer, f, x0, x1, base + storey, top, css, own.filter((o) => o.k)); } else b.wall(layer, f, x0, x1, base, top, css, own);
  }
  for (const o of holes) {
    if (h.balcony && o.i % 3 === 1) { b.panel('decal', f, o.x - half / 2 - 0.4, o.x + half / 2 + 0.4, o.y0 + 0.02, o.y0 + 1.02, 0.12, '#ffffff', 1, DECAL.bars); if (style === 'bare') continue; }
    if (style === 'bare') shelf(b, f, o.x - o.w / 2 - 0.1, o.x + o.w / 2 + 0.1, o.y0, 0.1, h.trim); else surround(b, f, o, h.trim, style === 'hoods' && o.k < 2 ? (o.k === 0 && h.floors > 2 && o.i % 2 === 0 ? 2 : 1) : 0);
  }
  if (style === 'pilasters') for (let i = 0; i <= n; i++) { const x = Math.max(0.3, Math.min(f.len - 0.3, 0.35 + i * bay)); b.bar(f, x - 0.2, x + 0.2, base + 0.16, top - 0.55, 0, 0.12, h.trim); }
  if (style !== 'bare') for (let k = 1; k < h.floors; k++) b.panel('stone', f, 0, f.len, base + k * storey + 0.12, base + k * storey + 0.3, 0.06, h.trim, 1, PLAIN);
  if (h.quoins) for (const x of [0, f.len - 0.6]) for (let y = base + 0.2; y < top - 0.8; y += 0.8) b.panel('stone', f, x, x + 0.6, y, y + 0.55, 0.05, h.trim, 1, PLAIN);
}

/** Cornice, slopes and a flat top, dormers and chimneys. Gives the height of the eaves. */
function roof(b: Works, h: House<string>, at: Built, top: number, same: (f: Face) => boolean, rich: boolean): number {
  const { body, walls: list } = at, lid = top + 0.2;
  if (h.sharp) b.belt(body, top - 0.12, lid, 0.07, h.trim, 1, same); else if (rich) b.cornice(body, top - 0.5, [[0.26, 0.12], [0.22, 0.3], [0.22, 0.5]], h.trim, same);
  if (!h.slate) { b.belt(body, lid, lid + 0.35, 0.03, h.trim, 0.95); b.cap(body, lid + 0.02, '#8b8a86'); return lid; }
  const rise = h.rise ?? 1.8, deep = h.deep ?? (h.steep ? Math.min(1.5, rise * 0.5) : Math.min(2.6, rise * 1.35)), low = grow(body, rich ? 0.42 : 0.1), high = grow(body, -deep), up = walls(high);
  walls(low).forEach((f, i) => { const g = up[i]; b.quad('top', b.at(f, 0, lid), b.at(f, f.len, lid), b.at(g, g.len, lid + rise), b.at(g, 0, lid + rise), h.slate!, [0, 0, f.len / 4, rise / 4]); });
  b.cap(high, lid + rise, h.slate, 1.12);
  if (!rich) return lid;
  const m = at.main.f, stack = (x: number): void => { if (x > 1 && x < m.len - 1) b.bar(m, x - 0.5, x + 0.5, lid + rise - 0.8, lid + rise + 1.1, -deep - 2.1, -deep - 1.4, '#9a6350', 0.95); };
  stack(m.len * 0.28); if (m.len > 15) stack(m.len * 0.78);
  if (h.dormer) for (const { f, kind } of list) {
    if (kind !== 'front' || f.len < 6) continue;
    const n = bays(h, f.len), bay = (f.len - 0.7) / n;
    for (let i = h.dormer > 2 ? 1 : 0; i < n; i += h.dormer) {
      const x = 0.35 + (i + 0.5) * bay, t = lid + Math.min(2.3, rise - 0.35), w = 0.72, o = h.steep ? -0.25 : -0.7;
      if (x < 1.7 || x > f.len - 1.7) continue;
      b.bar(f, x - w, x + w, lid - 0.1, t, -deep - 0.6, o, h.steep ? h.slate : h.trim); b.panel('glass', f, x - 0.5, x + 0.5, lid + 0.45, t - 0.15, o + 0.03, '#ffffff', 1, GLASS.white);
      b.bar(f, x - w - 0.1, x + w + 0.1, t, t + 0.14, -deep - 0.6, o + 0.14, h.slate, 0.9);
    }
  }
  if (h.gable) { // a small front rising through the eaves
    const x = m.len / 2, w = Math.min(2.4, m.len * 0.13), t = lid + 1.9;
    b.shape(layerOf(h), m, [[x - w, lid - 0.2], [x + w, lid - 0.2], [x + w, t], [x, t + 1], [x - w, t]], 0.06, h.css); b.panel('glass', m, x - 0.55, x + 0.55, lid + 0.2, t - 0.1, 0.09, '#ffffff', 1, GLASS[h.pane ?? 'white']);
    for (const s of [-1, 1]) { const q = (u: number, y: number, o: number): Point => b.at(m, x + u * s * (w + 0.25), y, o), p = [q(1, t - 0.1, 0.3), q(0, t + 1.12, 0.3), q(0, t + 1.12, -deep - 2), q(1, t - 0.1, -deep - 2)]; b.quad('top', p[0], p[1], p[2], p[3], h.slate, PLAIN); b.quad('stone', b.at(m, x + s * w, lid - 0.2, -deep - 2), b.at(m, x + s * w, lid - 0.2, 0.06), b.at(m, x + s * w, t, 0.06), b.at(m, x + s * w, t, -deep - 2), h.css, PLAIN, 0.85); }
  }
  return lid;
}

/** What crowns the cut-off corner. */
function tower(b: Works, h: House<string>, { corner, base }: Built, lid: number): void {
  const [kind, css] = h.tower!, f = corner!.f, m = f.len / 2, storey = h.storey ?? 3.6, n = Math.max(1, h.floors);
  if (kind === 'cap') { // the corner goes up one more floor, under a small roof
    const w = Math.min(m - 0.1, 1.7), t = lid + 2.7;
    b.bar(f, m - w, m + w, lid - 0.3, t, -2.6, 0.04, css); b.panel('glass', f, m - 0.55, m + 0.55, lid + 0.5, t - 0.5, 0.07, '#ffffff', 1, GLASS[h.pane ?? 'white']); b.bar(f, m - w - 0.2, m + w + 0.2, t, t + 0.25, -2.8, 0.26, h.trim);
    const p = [[-w, 0.1], [w, 0.1], [w, -2.6], [-w, -2.6]].map(([x, o]) => b.at(f, m + x, t + 0.25, o)), k = [[-0.7, -0.6], [0.7, -0.6], [0.7, -1.9], [-0.7, -1.9]].map(([x, o]) => b.at(f, m + x, t + 1.5, o));
    for (let i = 0; i < 4; i++) b.quad('top', p[i], p[(i + 1) % 4], k[(i + 1) % 4], k[i], h.slate ?? DARK, PLAIN); b.quad('top', k[0], k[1], k[2], k[3], h.slate ?? DARK, PLAIN);
    return;
  }
  const r = Math.min(2, m), [u, , v] = b.at(f, m, 0, kind === 'dome' ? -1.2 : -r * 0.45);
  if (kind === 'dome') {
    b.lathe('stone', [u, v], [[r, lid - 0.1], [r, lid + 1.3], [r + 0.2, lid + 1.45]], h.trim, 12);
    b.lathe('top', [u, v], [[r + 0.15, lid + 1.45], [r * 0.97, lid + 2.3], [r * 0.75, lid + 3.1], [r * 0.4, lid + 3.65], [0.25, lid + 3.9], [0.1, lid + 4.6], [0.01, lid + 5.6]], css, 12, -Math.PI, Math.PI, true);
    return;
  }
  // Bay window from the first floor up, glazed on all sides.
  const from = base + 0.2, up = lid + (h.slate ? 1.2 : 0.4), d = drum(u, v, r, Math.atan2(-f.du, f.dv) - 1.75, Math.atan2(-f.du, f.dv) + 1.75);
  b.lathe('stone', [u, v], [[r * 0.5, from - 0.9], [r, from]], css, 14); b.lathe('yellow', [u, v], [[r, from], [r, up]], css, 14);
  for (let k = 0; k < n; k++) for (let i = 0; i < 5; i++) { const x = (i + 0.5) * (d.len / 5), w = d.len / 11; b.panel('glass', d, x - w, x + w, base + k * storey + 0.75, base + (k + 1) * storey - 0.55, 0.05, '#ffffff', 1, GLASS[h.pane ?? 'white']); }
  for (let k = 1; k <= n; k++) b.lathe('stone', [u, v], [[r, base + k * storey - 0.1], [r + 0.1, base + k * storey], [r, base + k * storey + 0.12]], h.trim, 14);
  b.lathe('stone', [u, v], [[r, up - 0.3], [r + 0.3, up], [r, up + 0.02]], h.trim, 14); b.lathe('top', [u, v], [[r + 0.25, up], [r * 0.7, up + 1], [0.05, up + 2.2]], h.slate ?? DARK, 12);
}

const blend = (a: string, c: string): string => `#${[1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(c.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`;
