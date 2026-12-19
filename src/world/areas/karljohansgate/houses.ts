import { ORIGIN, area, grow, plan as outline, walls } from '../../jernbanetorget/kit';
import { drum, type Cell, type Face, type Opening, type Point } from '../../landmarks/builder';
import { PLAIN, type Plan, type Works } from '../karljohan/kit';
import { LINE, nearest } from './line';
import { GLASS, SIGN, type Name, type Pane } from './textures';

export type Height = (x: number, z: number) => number;
/** How the upper floors are built: single windows, the same without frames (`smooth`), pilasters between them, tall piers with dark fields, a grid of slabs, or bands of glass. */
type Style = 'plain' | 'smooth' | 'pilaster' | 'piers' | 'grid' | 'bands';
export interface House {
  /** Number in OpenStreetMap; the footprint is the landmark `kj-<id>`. */
  id: number;
  /** Floors over the shops. */
  floors: number; css: string; trim: string;
  style?: Style; pane?: Pane; wall?: 'stone' | 'yellow' | 'brick'; storey?: number; shop?: number; bay?: number;
  /** Shop front: its colour, that of the band over it and of the letters on it, and who is there at which x. */
  front?: string; band?: string; letters?: string; names?: [Name, number][]; show?: Pane[]; awning?: string; arches?: boolean;
  /** Over the eaves: a flat roof, or a steep one with a dormer over every `dormer`th window. */
  slate?: string; dormer?: number; rise?: number;
  /** No shops: `shop` is the height of a plinth in the colour of `front`, and the ground floor is like the others. */
  home?: boolean;
  /** Seen from all round, not only from the street: every wall gets shops and windows with depth. */
  round?: boolean;
  /** Corner tower at x, z: radius, height over the eaves, height and colour of its spire. */
  turret?: [x: number, z: number, r: number, over: number, spire: number, css: string];
}

const SLATE = '#4a4e52', COPPER = '#7fa894', BLACK = '#23262a', WHITE = '#f2efe6', SHOW: Pane[] = ['fashion', 'bags', 'fashion', 'jewels'], FOOD: Pane[] = ['cafe'];

/** Every house on the street, first the north side and then the south, from the palace to the station. Looks are from photographs; what the photographs did not show is guessed and said so. */
export const HOUSES: readonly House[] = [
  { id: 111845745, round: true, floors: 4, css: '#a8705a', trim: '#8a5846', front: '#6d4638', band: '#4a3028', letters: '#f0dfba', names: [['SUMO', 476], ['DALE OF NORWAY', 487]], show: ['cafe', 'fashion'], awning: '#2f5d46', arches: true, slate: '#3b3f44', dormer: 2, rise: 5, pane: 'dark', turret: [473, 432, 2.9, 1.6, 9.5, '#3b3f44'] },
  { id: 111845772, floors: 3, css: '#e3d8bf', trim: '#f0e8d4', band: BLACK, letters: '#ffffff', names: [['PALEET SHOPPING', 520], ['7-ELEVEN', 505], ['ÅPENT BAKERI', 533]], show: ['fashion', 'bags', 'cafe', 'books'], pane: 'cross', bay: 2.9, storey: 3.3 },
  { id: 111845764, floors: 4, css: '#cf9f4c', trim: '#6b5f52', band: '#3a3430', letters: '#f3dca0', names: [['EGON KARL JOHAN', 552]], show: FOOD, awning: '#3a2f2a', slate: SLATE, dormer: 2 },
  { id: 111845741, floors: 2, css: '#b5483e', trim: WHITE, style: 'pilaster', storey: 4, band: '#8d9296', letters: '#ffffff', names: [['SCOTSMAN', 565], ['VICTORIA NASJONAL JAZZSCENE', 575.5]], show: ['dim', 'cafe'], awning: BLACK, pane: 'tall', slate: '#5a5d5f', rise: 1.6 },
  { id: 13931030, floors: 4, css: '#cdc6b6', trim: '#ddd6c6', wall: 'stone', band: '#3b3d3e', letters: '#ffffff', names: [['KARL JOHAN HOTELL', 594], ['NIO', 584]], show: ['cafe', 'slab'], slate: SLATE, dormer: 2, turret: [603.5, 509.5, 2.6, 0.6, 3, SLATE] },
  { id: 13943073, floors: 5, css: '#e4e1da', trim: '#eceae4', wall: 'stone', storey: 3.7, shop: 5.2, band: '#d8d5cd', letters: '#4a3a24', names: [['GRAND CAFÉ', 628], ['FREIA', 652.5], ['URMAKER BJERKE', 657.2]], show: ['cafe', 'cafe', 'jewels'], awning: '#6d1f2a', arches: true, slate: '#3e4246', dormer: 1, rise: 4.6, pane: 'cross', bay: 2.35, turret: [618.5, 517.5, 2.4, 1.2, 3.4, COPPER] },
  { id: 111851434, round: true, floors: 5, css: '#cfc8ba', trim: '#d9d3c6', wall: 'stone', style: 'grid', pane: 'bronze', band: '#8c8577', letters: '#0d5f6b', names: [['DNB', 668]], show: ['slab', 'dim'], slate: '#4d4238', rise: 3.4, bay: 2.9 },
  { id: 9313000, floors: 5, css: '#d8cdb4', trim: '#e2d8c2', style: 'piers', front: '#1f2224', band: '#1f2224', letters: '#e0c279', names: [['TOSTRUPGÅRDEN', 727.5]], show: ['books', 'fashion'], pane: 'tall', slate: '#6c7073', dormer: 2, rise: 4.4, shop: 5.4, storey: 3.6 },
  { id: 111853222, floors: 5, css: '#9ea2a2', trim: '#b5b8b6', style: 'bands', pane: 'ribbon', band: '#2c2f31', letters: '#ffffff', names: [['SPORT OUTLET', 737], ['FOLLESTAD', 743.6]], storey: 3.4 },
  { id: 669513105, floors: 4, css: '#eceae2', trim: '#f7f5ee', style: 'pilaster', band: '#e4e1d7', letters: '#3a3f3a', names: [['OLIVIA', 761], ['EGER KARL JOHAN', 767]], show: ['cafe', 'bags'], pane: 'cross' },
  { id: 669513094, floors: 3, css: '#d98a4a', trim: WHITE, storey: 3.8, band: '#f0ece0', letters: '#b0342a', names: [['ARK BOKHANDEL', 783], ['BJERKE', 775]], show: ['jewels', 'books', 'books'], slate: '#7a5a44', dormer: 3, rise: 2.6 },
  { id: 112089126, round: true, floors: 3, css: '#f0eee6', trim: '#fbfaf5', storey: 3.9, front: BLACK, band: BLACK, letters: '#ffffff', names: [['VOLT', 808]], pane: 'cross', slate: SLATE, rise: 2.2 },
  { id: 112089117, floors: 4, css: '#a3927c', trim: '#b7a68f', wall: 'stone', style: 'piers', bay: 3.4, band: '#2d2b29', letters: '#ffffff', names: [['LULULEMON', 817]], slate: '#9a4b3c', dormer: 1, rise: 3.4, pane: 'dark' },
  { id: 112089120, floors: 4, css: '#c4593c', trim: WHITE, front: BLACK, band: BLACK, letters: '#ffffff', names: [['BOSS', 826], ['KICKS', 835.5]], show: ['fashion', 'jewels'], slate: SLATE, dormer: 2, rise: 3.6, turret: [841, 640.6, 2.3, 2.2, 7, COPPER] },
  { id: 112089133, floors: 3, css: '#ddd6c8', trim: '#ece6d8', storey: 3.8, band: '#3f5a45', letters: '#ffffff', names: [['FJÄLLRÄVEN', 854.5]], slate: SLATE, rise: 2.4 }, // colour guessed
  { id: 9312995, floors: 4, css: '#b08a80', trim: '#e9e4d8', wall: 'brick', storey: 3.8, band: '#e7e2d6', letters: '#1d1d1f', names: [['MASSIMO DUTTI', 864], ['WEEKDAY', 872]] },
  { id: 112089115, round: true, floors: 6, css: '#d8d5cb', trim: '#e6e3da', style: 'grid', pane: 'dark', storey: 3.3, shop: 6.6, band: '#1c4f9c', letters: '#f7d02c', names: [['IKEA', 893]], show: ['slab'], bay: 2.4 },
  { id: 112087250, floors: 4, css: '#cfc8b4', trim: '#e0d9c6', band: '#26282a', letters: '#ffffff', names: [['DRESSMANN', 916]], slate: SLATE, dormer: 2, rise: 3.2, arches: true, turret: [910.6, 670.6, 2.5, 1.4, 2.6, '#5d6468'] },
  { id: 112087254, floors: 4, css: '#b09a74', trim: '#c9b691', front: BLACK, band: BLACK, letters: '#ffffff', names: [["VICTORIA'S SECRET", 930.5], ['7-ELEVEN', 924.5], ['SVANEN BAR', 936]], awning: '#93302f', slate: '#54565a', dormer: 2, rise: 3.2 },
  { id: 112087245, floors: 4, css: '#e9dfc6', trim: '#f5eedc', style: 'pilaster', bay: 2.4, front: '#202224', band: '#202224', letters: '#f0d9a8', names: [['PARADIS', 943.5]], show: FOOD, arches: true, slate: SLATE, dormer: 2 },
  { id: 9313003, floors: 4, css: '#d3d0c8', trim: '#e6e3da', band: '#2a2c2e', letters: '#ffffff', names: [['VERO MODA', 961]], slate: SLATE, dormer: 2, rise: 3.6, turret: [975.5, 700.2, 2.2, 1.6, 4.6, SLATE] },
  { id: 112087247, floors: 1, css: '#c08a78', trim: '#b7a695', wall: 'brick', band: '#4a3a32', letters: '#f0e2c4', names: [['AMBIENTE', 1041]], slate: '#59605f', rise: 2 },
  { id: 619758008, round: true, floors: 4, css: '#cfae86', trim: '#ead9bc', wall: 'brick', band: '#f1eee6', letters: '#22252a', names: [['KAFFEBRENNERIET', 1110.5], ['FLYING TIGER', 1105]], show: ['bags', 'cafe', 'fashion'], slate: '#8b9496', dormer: 1, rise: 2.6, turret: [1101, 757, 2.4, 1, 3, COPPER] },
  { id: 8593888, floors: 4, css: '#e8e1d1', trim: '#f5f0e4', band: '#1f2124', letters: '#ffffff', names: [['BIANCO', 1123], ['FOOT LOCKER', 1131], ['JACK & JONES', 1137]] },
  { id: 9313004, floors: 3, css: '#efede6', trim: '#ffffff', storey: 3.9, front: '#2a2d30', band: '#2a2d30', letters: '#ffffff', names: [['DELI DE LUCA', 1158.2], ["LEVI'S", 1163.8]], show: ['cafe', 'fashion'], slate: SLATE, dormer: 2, turret: [1155, 784, 1.9, 1.6, 4.4, '#5d6468'] },
  { id: 112089427, floors: 2, css: '#d9cbb0', trim: '#eee4cf', storey: 4, front: '#6c6f70', band: '#6c6f70', letters: '#ffffff', names: [['NARVESEN', 1172], ['CUTTERS', 1178.5], ['HELLY HANSEN', 1186]], show: ['books', 'dim', 'fashion'], slate: SLATE, rise: 2.6 },
  { id: 112089421, floors: 5, css: '#d3cab8', trim: '#dfd7c7', wall: 'stone', band: '#8f2c27', letters: '#ffffff', names: [['PEPPES PIZZA', 1199]], show: FOOD, arches: true, slate: '#3d4145', dormer: 2, rise: 6 },

  { id: 9312397, round: true, floors: 3, css: '#5f6a5c', trim: '#d8d2bd', band: '#39423a', letters: '#e2c885', names: [['DAVID-ANDERSEN', 753], ['SAMSON KONDITORI', 761]], show: ['jewels', 'jewels', 'cafe'], slate: '#4b5052', dormer: 2, rise: 4, pane: 'cross' },
  { id: 112507914, floors: 7, css: '#b24a38', trim: '#9aa0a0', style: 'bands', pane: 'ribbon', band: '#8c9294', letters: '#ffffff', names: [['MAX', 770.5], ['JAIPUR', 774.5]], show: FOOD, storey: 3.2 },
  { id: 7008092, round: true, floors: 4, css: '#ddd0b6', trim: '#ebe1cb', band: '#efe9dc', letters: '#1b1c1e', names: [['ZARA', 803]], awning: '#f1eee6', slate: '#5a5e61', dormer: 2, rise: 3, turret: [807.6, 641.6, 1.9, 1.2, 3.6, '#5a5e61'] },
  { id: 669476330, floors: 3, css: '#e8dec6', trim: '#f4ecd9', band: '#e8dec6', letters: '#b0262b', names: [['SWATCH', 815]], show: ['jewels'], storey: 3.8, slate: SLATE, rise: 2.2 },
  { id: 112509661, floors: 3, css: '#e5dcc8', trim: '#f2ead8', band: '#1e1f21', letters: '#ffffff', names: [['PRADA', 826.5]], show: ['bags', 'fashion'], storey: 3.8, slate: SLATE, rise: 2.2 },
  { id: 9312413, floors: 4, css: '#f0eee8', trim: '#ffffff', style: 'pilaster', band: '#d9c9a8', letters: '#3a2a1a', names: [['LOUIS VUITTON', 852], ['LUCID', 864.5]], show: ['bags', 'slab'], slate: SLATE, dormer: 2 },
  { id: 9312402, floors: 4, css: '#b04a3a', trim: WHITE, front: BLACK, band: BLACK, letters: '#ffffff', names: [['MAX MARA', 880]], slate: SLATE, dormer: 2, rise: 3 },
  { id: 112509646, floors: 4, css: '#d6cdbb', trim: '#e6decd', band: '#1d1f22', letters: '#ffffff', names: [['CUBUS', 911], ['CARLINGS', 929]], style: 'piers', pane: 'dark' },
  { id: 112509649, round: true, floors: 4, css: '#e6dcc2', trim: '#f1e9d4', style: 'piers', band: '#e6dcc2', letters: '#c1272d', names: [['H&M', 947], ['ARKET', 961]], pane: 'tall', slate: '#6a7073', rise: 3, turret: [967.5, 715, 3, 3.4, 1.4, '#8ea0a4'] },
  { id: 669476310, floors: 4, css: '#c9c3b6', trim: '#dad4c6', band: '#202124', letters: '#ffffff', names: [['BIK BOK', 991], ['VOLT', 999.5]], slate: SLATE, rise: 2.4 },
  { id: 112500582, floors: 4, css: '#eeece6', trim: '#fbfaf6', band: '#2b2d30', letters: '#ffffff', names: [['COMFORT HOTEL', 1015]], show: ['cafe', 'dim'] },
  { id: 112500575, floors: 3, css: '#d9d0bb', trim: '#e7dfcc', style: 'piers', band: '#d9d0bb', letters: '#1c1d20', names: [['NIKE', 1034.5]], arches: true, storey: 3.9, pane: 'tall' },
  { id: 112500566, floors: 3, css: '#d7d5cd', trim: '#eceae2', band: '#2e4034', letters: '#e7cf93', names: [['SIR WINSTON', 1046], ["MENDEL'S", 1060], ['THE WILD ROVER', 1073]], show: ['cafe', 'dim', 'cafe'], storey: 3.8, slate: SLATE, dormer: 3, rise: 2.8 },
  { id: 112495453, floors: 3, css: '#d8c69e', trim: '#ebdfc2', show: ['dim', 'fashion'], storey: 3.7, slate: SLATE, rise: 2.2 }, // colour guessed
  { id: 112495391, floors: 3, css: '#f0eee7', trim: '#ffffff', front: '#2c2e31', band: '#2c2e31', letters: '#ffffff', names: [['ONLY', 1118], ['SYNSAM', 1128]], show: ['fashion', 'jewels'], storey: 3.9, slate: SLATE, dormer: 2, turret: [1133.4, 789, 2.2, 2, 5.6, COPPER] },
  { id: 112495428, floors: 3, css: '#e0d6c0', trim: '#efe7d4', band: '#e8e4d8', letters: '#24262a', names: [['NORMAL', 1156.5], ['WAY NOR', 1152]], storey: 3.7, slate: SLATE, rise: 2.2 },
  { id: 112495411, floors: 3, css: '#cfd2cc', trim: '#e2e4de', band: '#2f7f86', letters: '#ffffff', names: [['PANDURO', 1166]], show: ['books'], storey: 3.7, slate: SLATE, rise: 2.2 }, // colour guessed
  { id: 7008088, floors: 4, css: '#e6d9b4', trim: '#f4ecd4', band: '#3b3d40', letters: '#ffffff', names: [['CHANGE', 1177], ['KROGH OPTIKK', 1188]], show: ['fashion', 'jewels'], slate: SLATE, dormer: 2, rise: 3 },
  // Pavilions in the park.
  { id: 111830206, floors: 0, css: '#e9e6dc', trim: '#e9e6dc', shop: 4.2, front: '#e9e6dc', band: '#39413c', letters: '#f3e6c0', names: [['LAWO TERRASSE', 413]], show: FOOD },
  { id: 111830208, floors: 0, css: '#31463b', trim: '#31463b', shop: 3.6, front: '#31463b', band: '#31463b', letters: '#ffffff', names: [['NARVESEN', 582]], show: ['kiosk'] },
  { id: 980237644, floors: 0, css: '#4a3a30', trim: '#4a3a30', shop: 3.3, front: '#4a3a30', band: '#4a3a30', letters: '#f3e6c0', names: [['KAFFEBRENNERIET', 463]], show: FOOD },
  { id: 1040907151, floors: 0, css: '#26292c', trim: '#26292c', shop: 3.3, front: '#26292c', band: '#26292c', letters: '#f3e6c0', show: FOOD },
];

/** Corners of a footprint in the frame of this street, u = x and v = -z, so that nothing has to be moved or turned. */
export const corners = (p: number[], straight = 0.35): Plan => outline(p, straight).map(([u, v]) => [u + ORIGIN.x, v - ORIGIN.z]);
/** How high the eaves stand over the ground at the top end of the front. */
export const eaves = (h: House): number => (h.shop ?? 4.7) + h.floors * (h.storey ?? 3.5) + (h.floors ? 0.5 : 0);

type Kind = 'front' | 'side' | 'party';
export interface Wall { f: Face; kind: Kind; y0: number; y1: number }
export const inside = (p: Plan, u: number, v: number): boolean => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > v !== p[j][1] > v && u < ((p[j][0] - p[i][0]) * (v - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

/** Which walls look at the street, and whether to leave out all depth because the house is far away. Other parts of town bring their own. */
export interface Setting { street(b: Works, f: Face): boolean; plain?: boolean }
const HERE: Setting = { street: (b, f) => { const [u, , v] = b.at(f, f.len / 2, 0, 1.2); return Math.abs(nearest(LINE, u, -v).d) < 24; } };

/** One house on its footprint; tells where its first floor and its eaves are. `others` are the outlines next to it: walls against them have no windows. */
export function house(b: Works, h: House, p: number[], y: Height, others: readonly Plan[], { street, plain }: Setting = HERE): { base: number; top: number } {
  const body = corners(p), storey = h.storey ?? 3.5, shop = h.shop ?? 4.7, layer = h.wall ?? 'yellow', kiosk = !h.floors;
  const list: Wall[] = walls(body).map((f) => {
    const [u, , v] = b.at(f, f.len / 2, 0, 1.2), ground = (x: number): number => { const q = b.at(f, x, 0, 0.6); return y(q[0], -q[2]); };
    return { f, kind: others.some((o) => inside(o, u, v)) ? 'party' : street(b, f) || kiosk || h.round ? 'front' : 'side', y0: ground(0), y1: ground(f.len) };
  });
  const fronts = list.filter((w) => w.kind === 'front'), facing = fronts.filter(({ f }) => street(b, f)), ground = facing.length ? facing : fronts.length ? fronts : list;
  const base = Math.max(...ground.flatMap((w) => [w.y0, w.y1])) + shop, top = base + h.floors * storey + (kiosk ? 0 : 0.5), open = new Set(list.filter((w) => w.kind !== 'party').map((w) => w.f));
  const same = (f: Face): boolean => [...open].some((o) => Math.hypot(o.u - f.u, o.v - f.v) < 0.05);
  for (const w of list) {
    const { f, kind } = w, low = Math.min(w.y0, w.y1) - 0.6;
    if (kind === 'party') { b.panel(layer, f, 0, f.len, low, top, 0, h.css, 0.92); continue; }
    if (h.home) b.panel('stone', f, 0, f.len, low, base, 0, h.front ?? h.trim, 0.9, PLAIN);
    else if (kind === 'front' && !plain) { shops(b, h, w, base); signs(b, h, w, base, fronts); } else { b.panel(layer, f, 0, f.len, low, base, 0, h.css, 0.95); if (f.len > 4) b.bays(f, 0.6, f.len - 0.6, Math.max(w.y0, w.y1) + 0.5, base - 1.05, 4.2, GLASS[h.floors > 2 ? 'dim' : 'slab'], 0.03, 0.85); }
    if (!kiosk) upper(b, h, f, base, top, kind === 'front' && !plain, layer);
  }
  // Mouldings: over the shops and under the roof.
  b.belt(body, base - 0.12, base + 0.14, 0.2, kiosk ? h.band! : h.trim, 1, same);
  if (kiosk) { b.belt(body, base, base + 0.3, 0.7, h.css); b.cap(grow(body, 0.7), base + 0.3, '#8d918f'); return { base, top }; }
  const modern = h.style === 'grid' || h.style === 'bands';
  if (modern) b.belt(body, top - 0.1, top + 0.5, 0.12, h.trim, 1, same);
  else b.cornice(body, top - 0.55, [[0.3, 0.14], [0.25, 0.34], [0.22, 0.55]], h.trim, same);
  const lid = modern ? top + 0.5 : top + 0.22;
  if (h.slate) roof(b, h, p, lid, plain ? [] : list); else { for (const f of walls(grow(body, -0.35))) b.panel('stone', f, 0, f.len, top - 0.3, lid, 0, h.trim, 0.8, PLAIN); b.cap(grow(body, modern ? 0 : -0.05), lid - 0.02, '#8b8a86'); }
  if (h.turret) turret(b, h, h.turret, base, top);
  return { base, top };
}

/** Windows on show between piers, with a band for the names over them. They follow the slope of the street. */
export function shops(b: Works, h: House, { f, y0, y1 }: Wall, base: number): void {
  const low = Math.min(y0, y1) - 0.6, css = h.front ?? h.css, band = h.band ?? '#34373a', n = Math.round((f.len - 0.5) / 4.4), g = (x: number): number => y0 + ((y1 - y0) * x) / f.len, layer = h.front ? 'stone' : h.wall ?? 'yellow';
  if (f.len < 2.4 || !n) { b.panel(layer, f, 0, f.len, low, base, 0, css, 1, h.front ? PLAIN : undefined); return; }
  const pitch = (f.len - 0.5) / n, half = 0.32, head = base - 1.05, d = -0.32, show = h.show ?? SHOW, door = Math.floor(n / 2), tone = h.front ? PLAIN : undefined;
  b.panel(layer, f, 0, f.len, head, base, 0, css, 1, tone);
  b.bar(f, 0.1, f.len - 0.1, base - 0.95, base - 0.2, 0, 0.1, band);
  for (let i = 0; i <= n; i++) { const x = 0.25 + i * pitch, a = i ? x - half : 0, c = i < n ? x + half : f.len; b.panel(layer, f, a, c, low, head, 0, css, 1, tone); if (c - a > 0.5) b.bar(f, a + 0.06, c - 0.06, low, g(x) + 0.55, 0, 0.06, css, 0.8); }
  for (let i = 0; i < n; i++) {
    const x0 = 0.25 + i * pitch + half, x1 = x0 + pitch - half * 2, foot = Math.max(g(x0), g(x1)) + 0.42, way = i === door && x1 - x0 > 2.4, q = (x: number, t: number, o: number): Point => b.at(f, x, t, o);
    const pane: Cell = GLASS[show[(i + h.id) % show.length]], x2 = way ? x1 - 1.7 : x1;
    if (way) { b.panel('glass', f, x2, x1, g((x1 + x2) / 2) - 0.1, head, d, '#ffffff', 1, GLASS.door); }
    b.panel(layer, f, x0, x2, low, foot, 0, css, 0.82, tone);
    b.quad('top', q(x0, foot, 0), q(x2, foot, 0), q(x2, foot, d), q(x0, foot, d), css, PLAIN, 0.8);
    b.panel('glass', f, x0, x2, foot, head, d, '#ffffff', 1.08, pane);
    b.quad('stone', q(x0, low, 0), q(x0, low, d), q(x0, head, d), q(x0, head, 0), css, PLAIN, 0.7); b.quad('stone', q(x1, low, d), q(x1, low, 0), q(x1, head, 0), q(x1, head, d), css, PLAIN, 0.7);
    b.quad('stone', q(x0, head, d), q(x1, head, d), q(x1, head, 0), q(x0, head, 0), css, PLAIN, 0.5);
    if (h.arches) for (const s of [0, 1]) { const r = 1, e = s ? x1 : x0, t = s ? -1 : 1; for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI / 2, c = ((k + 1) / 3) * Math.PI / 2, A = [e + t * r * (1 - Math.cos(a)), head - r * (1 - Math.sin(a))] as const, C = [e + t * r * (1 - Math.cos(c)), head - r * (1 - Math.sin(c))] as const; b.shape(layer, f, s ? [A, [e, head], C] : [A, C, [e, head]], 0, css); } }
    if (h.awning) { // cloth from under the names out over the pavement, with a hanging edge
      const a = head + 0.12, o = 1.15, t = a - 0.75;
      b.quad('stone', q(x0, t, o), q(x1, t, o), q(x1, a, 0.06), q(x0, a, 0.06), h.awning, PLAIN); b.quad('stone', q(x0, t - 0.26, o), q(x1, t - 0.26, o), q(x1, t, o), q(x0, t, o), h.awning, PLAIN, 0.9);
      for (const e of [x0, x1]) b.quad('stone', q(e, t - 0.26, o), q(e, t - 0.26, o), q(e, a, 0.06), q(e, t, o), h.awning, PLAIN, 0.8);
    }
  }
}

/** The names over the shops, each on the wall of this house that looks at the street where the shop is. */
function signs(b: Works, h: House, w: Wall, base: number, fronts: Wall[]): void {
  for (const [name, x] of h.names ?? []) {
    const off = (f: Face): number => { const t = Math.abs(f.du) < 0.3 || f.len < 2.5 ? 1e6 : (x - f.u) / f.du; return Math.max(0, -t, t - f.len) - (f.len > 8 ? 0.5 : 0) + (h.floors ? 0 : nearest(LINE, f.u, -f.v).d * 0.01); };
    if (fronts.some((o) => off(o.f) < off(w.f)) || off(w.f) > 1e5) continue;
    const { cell, wide } = SIGN[name], high = Math.min(0.62, (w.f.len - 0.6) / wide), half = (high * wide) / 2, c = Math.max(half + 0.2, Math.min(w.f.len - half - 0.2, (x - w.f.u) / w.f.du));
    b.panel('decal', w.f, c - half, c + half, base - 0.58 - high / 2, base - 0.58 + high / 2, 0.13, h.letters ?? '#ffffff', 1, cell);
  }
}

/** The floors over the shops. Walls away from the street get plain windows without depth. */
function upper(b: Works, h: House, f: Face, base: number, top: number, rich: boolean, layer: 'stone' | 'yellow' | 'brick'): void {
  const storey = h.storey ?? 3.5, n = Math.round((f.len - 0.4) / (h.bay ?? 2.6)), style = h.style ?? 'plain', cell = GLASS[h.pane ?? 'white'];
  if (f.len < 1.8 || !n) { b.panel(layer, f, 0, f.len, base, top, 0, h.css); return; }
  const bay = (f.len - 0.4) / n, at = (i: number): number => 0.2 + (i + 0.5) * bay, wide = bay * (style === 'piers' || style === 'grid' ? 0.66 : style === 'smooth' ? 0.6 : 0.46), best = h.home && h.floors > 1 ? 1 : 0;
  if (style === 'bands') {
    b.panel(layer, f, 0, f.len, base, top, 0, h.css);
    for (let k = 0; k < h.floors; k++) { const y = base + k * storey; b.bays(f, 0.3, f.len - 0.3, y + 1, y + storey - 0.55, 3.2, cell, 0.04); if (rich) { b.bar(f, 0.2, f.len - 0.2, y + 0.86, y + 1, 0, 0.16, h.trim); b.bar(f, 0.2, f.len - 0.2, y + storey - 0.55, y + storey - 0.43, 0, 0.16, h.trim); } }
    return;
  }
  const holes: Opening[] = [];
  for (let k = 0; k < h.floors; k++) for (let i = 0; i < n; i++) { const y = base + k * storey, tall = style === 'piers' || style === 'grid'; holes.push({ x: at(i), w: wide, y0: y + (tall ? 0.75 : 0.95), y1: y + storey - (tall ? 0.35 : 0.65 - (k ? 0 : 0.2)), depth: style === 'grid' ? 0.42 : 0.2, fill: (i * 5 + k * 3 + h.id) % 11 === 0 && cell === GLASS.white ? GLASS.blind : cell }); }
  if (!rich) { b.panel(layer, f, 0, f.len, base, top, 0, h.css); for (const o of holes) b.panel('glass', f, o.x - o.w / 2, o.x + o.w / 2, o.y0, o.y1, 0.03, '#ffffff', 0.9, o.fill as Cell); return; }
  b.wall(layer, f, 0, f.len, base, top, style === 'piers' ? darker(h.css) : h.css, holes);
  if (style === 'piers' || style === 'pilaster') for (let i = 0; i <= n; i++) { const x = Math.max(0.28, Math.min(f.len - 0.28, 0.2 + i * bay)), r = style === 'piers' ? 0.27 : 0.22; b.bar(f, x - r, x + r, base + 0.14, top - 0.5 + (style === 'piers' && !h.slate ? 1.9 : 0), 0, style === 'piers' ? 0.3 : 0.14, h.trim); }
  if (style === 'grid') for (let k = 0; k <= h.floors; k++) b.bar(f, 0, f.len, base + k * storey - 0.15, base + k * storey + 0.2, 0, 0.2, h.trim);
  if (style !== 'plain' && style !== 'pilaster') return;
  const line = (x0: number, x1: number, y0: number, y1: number, out: number): void => b.panel('stone', f, x0, x1, y0, y1, out, h.trim, 1, PLAIN);
  for (const [i, o] of holes.entries()) {
    const a = o.x - o.w / 2, c = o.x + o.w / 2, floor = Math.floor(i / n);
    if (style === 'plain') { line(a - 0.15, a, o.y0, o.y1 + 0.16, 0.05); line(c, c + 0.15, o.y0, o.y1 + 0.16, 0.05); }
    line(a, c, o.y1, o.y1 + 0.16, 0.05);
    const p = (x: number, t: number, out: number): Point => b.at(f, x, t, out), shelf = (t: number, out: number, more: number): void => { line(a - more, c + more, t - 0.14, t, out); b.quad('top', p(a - more, t, out), p(c + more, t, out), p(c + more, t, 0), p(a - more, t, 0), h.trim, PLAIN); b.quad('stone', p(a - more, t - 0.14, 0), p(c + more, t - 0.14, 0), p(c + more, t - 0.14, out), p(a - more, t - 0.14, out), h.trim, PLAIN, 0.7); };
    shelf(o.y0, 0.14, 0.2);
    if (floor === best) { shelf(o.y1 + 0.42, 0.26, 0.28); if (i % 2 === 0 && h.floors > 2) b.shape('stone', f, [[a - 0.28, o.y1 + 0.42], [c + 0.28, o.y1 + 0.42], [o.x, o.y1 + 0.85]], 0.2, h.trim); }
  }
  for (let k = 1; k < h.floors; k += 2) line(0, f.len, base + k * storey + 0.1, base + k * storey + 0.28, 0.06);
}
const darker = (css: string): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(css.slice(i, i + 2), 16) * 0.45).toString(16).padStart(2, '0')).join('')}`;

/** A steep lower slope with dormers, and a flat top that is only seen from above. */
export function roof(b: Works, h: Pick<House, 'rise' | 'slate' | 'dormer' | 'bay' | 'trim'>, p: number[], y: number, list: Wall[]): void {
  let foot = corners(p, 1.5); if (area(foot) < 60) foot = corners(p);
  const rise = h.rise ?? 3.2, deep = Math.min(2.2, rise * 0.55), low = grow(foot, 0.05), high = grow(foot, -deep), up = walls(high);
  walls(low).forEach((f, i) => { const g = up[i]; b.quad('top', b.at(f, 0, y), b.at(f, f.len, y), b.at(g, g.len, y + rise), b.at(g, 0, y + rise), h.slate!, [0, 0, f.len / 4, rise / 4]); });
  b.cap(high, y + rise, h.slate!, 1.15);
  if (!h.dormer) return;
  for (const { f, kind } of list) {
    if (kind !== 'front' || f.len < 6) continue;
    const n = Math.round((f.len - 0.4) / (h.bay ?? 2.6)), bay = (f.len - 0.4) / n;
    for (let i = h.dormer > 1 ? 0 : 0; i < n; i += h.dormer) {
      const x = 0.2 + (i + 0.5) * bay, t = y + Math.min(2.5, rise - 0.5), w = 0.68, o = -0.3;
      if (x < 1.6 || x > f.len - 1.6) continue;
      b.bar(f, x - w, x + w, y, t, -deep - 0.3, o, h.trim); b.panel('glass', f, x - 0.45, x + 0.45, y + 0.35, t - 0.2, o + 0.02, '#ffffff', 1, GLASS.white);
      b.shape('stone', f, [[x - w - 0.12, t], [x + w + 0.12, t], [x, t + 0.5]], o + 0.03, h.trim);
      for (const s of [-1, 1]) { const e = x + s * (w + 0.12), q = [b.at(f, e, t, o + 0.06), b.at(f, x, t + 0.5, o + 0.06), b.at(f, x, t + 0.5, -deep - 0.5), b.at(f, e, t, -deep - 0.5)]; b.quad('top', q[0], q[1], q[2], q[3], h.slate!, PLAIN); }
    }
  }
}

/** Round tower on a corner, from the first floor up through the roof. */
export function turret(b: Works, h: House, [x, z, r, over, spire, css]: NonNullable<House['turret']>, base: number, top: number): void {
  const storey = h.storey ?? 3.5, eave = top + over, f = drum(x, -z, r, -Math.PI, Math.PI), layer = h.wall === 'stone' ? 'stone' : 'yellow';
  b.lathe('stone', [x, -z], [[r * 0.35, base - 0.9], [r, base - 0.1]], h.trim, 16);
  b.lathe(layer, [x, -z], [[r, base - 0.1], [r, eave]], h.wall === 'brick' ? '#a06a58' : h.css, 16);
  for (let k = 0; k < h.floors + (over > 3 ? 1 : 0); k++) for (let i = 0; i < 8; i++) { const w = r * 0.36, c = (i + 0.5) * (f.len / 8); b.panel('glass', f, c - w / 2 - 0.1, c + w / 2 + 0.1, base + k * storey + 0.9, base + k * storey + storey - 0.6, 0.05, '#ffffff', 1, GLASS[h.pane ?? 'white']); }
  b.lathe('stone', [x, -z], [[r, eave - 0.5], [r + 0.25, eave - 0.2], [r + 0.4, eave], [r, eave + 0.02]], h.trim, 16);
  const round = css === COPPER || spire < 3.5;
  b.lathe('top', [x, -z], round ? [[r + 0.3, eave], [r * 0.98, eave + spire * 0.22], [r * 0.7, eave + spire * 0.45], [r * 0.3, eave + spire * 0.62], [r * 0.16, eave + spire * 0.75], [0.01, eave + spire]] : [[r + 0.35, eave], [r * 0.8, eave + spire * 0.16], [r * 0.45, eave + spire * 0.5], [0.02, eave + spire]], css, 12);
  b.post(x, -z, eave + spire - 0.2, eave + spire + 1.2, 0.04, '#3a3d3f', 4);
}
