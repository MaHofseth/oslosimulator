import { face, grow, walls as sides } from '../../jernbanetorget/kit';
import type { Face } from '../../landmarks/builder';
import { PLAIN, type Plan, type Works } from '../karljohan/kit';
import { corners } from '../karljohansgate/houses';
import { nearest } from '../karljohansgate/line';
import { GLASS } from '../karljohansgate/textures';
import type { Town } from '../lokka/houses';
import { TOWN, type Home } from '../sentrum/fronts';
import { SIGN } from '../sentrum/textures';
import { CLOCK, type OWN } from './textures';
import { TUNNEL, floor, toStation, track } from './plan';

type Line = readonly (readonly [x: number, z: number])[];
/** Middles of the streets round the square, from the map. Those with trams come first. */
export const STREETS: readonly Line[] = [
  [[-759, -1087], [-725, -1129], [-699, -1150], [-648, -1187], [-632, -1199]], [[-632, -1199], [-606, -1166], [-581, -1134], [-518, -1056]], [[-699, -1150], [-620, -1104], [-568, -1073], [-498, -1032]], // Kirkeveien, and the two arms round Valkyrie plass
  [[-632, -1199], [-603, -1222], [-551, -1264], [-450, -1343]], [[-640, -1209], [-669, -1244], [-714, -1304], [-773, -1382], [-842, -1469]], // Kirkeveien on, Slemdalsveien
  [[-732, -1170], [-757, -1193], [-797, -1238], [-847, -1304], [-925, -1377]], [[-767, -1191], [-742, -1164], [-729, -1139]], [[-689, -1177], [-726, -1168], [-732, -1170]], // Sørkedalsveien
  [[-699, -1044], [-725, -1129]], [[-699, -1044], [-620, -1104]], [[-581, -1134], [-538, -1167]], [[-445, -1088], [-570, -1231]], [[-705, -1291], [-588, -1386]], [[-591, -1258], [-650, -1335]], [[-759, -1087], [-815, -1017]],
];
const MAIN = 3, REACH = 22;
/** Which street a wall looks out on, by its middle and the way it faces; -1 for yards. */
export function street(x: number, z: number, nx: number, nz: number, reach = REACH): number {
  let best = -1, least = reach;
  STREETS.forEach((l, i) => { const here = Math.abs(nearest(l, x, z).d); if (here < least && here - Math.abs(nearest(l, x + nx * 2, z + nz * 2).d) > 1.2) { best = i; least = here; } });
  return best;
}
export type House = Omit<Home, 'names'> & { names?: [keyof typeof SIGN | keyof typeof OWN, number][] };
export const town = (h: House): Town<House> => ({ ...(TOWN as unknown as Town<House>), street: (x, z, nx, nz) => street(x, z, nx, nz, h.open), trams: MAIN, sign: SIGN });

const SLATE = '#45494d', SHOP = '#33373a';
/** Colours and features are from photographs, except those marked with ?: they have typical ones of the same age. */
export const HOUSES: readonly House[] = [
  // Across Kirkeveien, round the corner to Bogstadveien.
  { id: 128799197, at: 'Kirkeveien 64, corner', floors: 4, css: '#e9e6dd', trim: '#f5f3ec', rows: 'w', storey: 3.1, shop: 4.6, bay: 3.4, base: 'glass', front: SHOP, band: '#2a2d30', letters: '#f2c230', parts: [[0.3, '#a9503c'], [0.72, '#e9e6dd'], [1, '#a9503c']], names: [['KAFFE', 0.5], ['KIOSK', 0.2]], show: ['cafe', 'dim'], style: 'bare', sharp: true, slate: SLATE },
  { id: 128799175, at: 'Bogstadveien 72', floors: 4, css: '#a44c38', trim: '#d9cdb9', rows: 's', storey: 3.1, shop: 4.6, wall: 'brick', base: 'glass', front: '#2d3033', band: '#25282a', letters: '#ffffff', names: [['OPTIKER', 0.3], ['SPORT', 0.75]], show: ['fashion', 'jewels', 'bags'], style: 'bare', slate: SLATE, rise: 2.4, balcony: true },
  { id: 128799196, at: 'Kirkeveien 66', floors: 4, css: '#dfd2b4', trim: '#efe8d6', rows: 's', storey: 3.1, shop: 4.2, show: ['books', 'dim'], names: [['FRISØR', 0.4]], style: 'frames', slate: '#7a4b3d', rise: 2.6, dormer: 3 },
  { id: 128799204, at: 'Bogstadveien 70, corner', floors: 4, css: '#d8c7a6', trim: '#f0e9d8', rows: 'sss', storey: 3.2, shop: 4.6, front: '#50463f', band: '#3d3530', letters: '#f1e3bd', names: [['BAKERI', 0.3], ['BOKHANDEL', 0.8]], show: ['cafe', 'books', 'fashion'], style: 'hoods', slate: SLATE, rise: 2.6, dormer: 3, quoins: true, turret: [2.3, 2.4, 4.6, '#78988a'] },
  // Between Kirkeveien and Slemdalsveien: whitish render and round balconies.
  { id: 115920949, at: 'Slemdalsveien 1, corner', floors: 3, css: '#ece8dd', trim: '#f7f5ee', rows: 'w', storey: 3.1, shop: 4.6, base: 'glass', front: '#3a3e41', band: '#2d3134', letters: '#ffffff', names: [['BANK', 0.25], ['APOTEK', 0.7]], show: ['slab', 'dim', 'cafe'], style: 'bare', sharp: true, slate: SLATE, bay: 3.2 },
  { id: 115920947, at: 'Slemdalsveien 3', floors: 5, css: '#e8e2d3', trim: '#f4f1e8', rows: 'wwwww', storey: 3, shop: 4.3, base: 'glass', front: '#45494c', names: [['DAGLIGVARER', 0.5]], letters: '#ffffff', show: ['cafe', 'dim'], style: 'bare', sharp: true, slate: SLATE, bay: 3.4 },
  { id: 115920948, at: 'Slemdalsveien 5', floors: 5, css: '#e3ddcf', trim: '#f2efe6', rows: 'wwwww', storey: 3, shop: 4.3, base: 'glass', front: '#50443c', names: [['SUSHI', 0.4]], letters: '#f4e4c0', show: ['cafe', 'fashion'], style: 'bare', sharp: true, slate: SLATE, bay: 3.4 },
  { id: 115920952, at: 'Slemdalsveien 7?', floors: 4, css: '#d9c9a8', trim: '#ece3cf', rows: 'ss', storey: 3.1, shop: 4.2, show: ['books', 'dim'], names: [['BLOMSTER', 0.5]], style: 'frames', slate: '#7a4b3d', rise: 2.4, dormer: 3 },
  { id: 115920943, at: 'Kirkeveien 68?', floors: 4, css: '#e6dcc4', trim: '#f3ede0', rows: 'ss', storey: 3.1, shop: 4.2, show: ['dim', 'books'], names: [['KAFÉ', 0.4]], style: 'frames', slate: SLATE, rise: 2.4, balcony: true },
  { id: 115920944, at: 'Misjonskirken', floors: 2, css: '#9d4a38', trim: '#cbbfa9', rows: 'a', storey: 4.2, shop: 4.6, ground: 'flat', wall: 'brick', even: 1.4, names: [['MISJONSKIRKEN', 0.5]], letters: '#efe6d2', style: 'bare', sharp: true, slate: SLATE, bay: 4, open: 30, gables: [[0.5, 6, 6.5, 'point']] },
  // Blocks of flats behind the platforms, towards Sørkedalsveien. The first has yellow stair towers on its roof.
  { id: 108956001, at: 'Sørkedalsveien 1', floors: 6, css: '#7f5a47', trim: '#b9a793', rows: 'w', storey: 3.1, shop: 4.6, wall: 'brick', base: 'glass', front: '#3a3d3f', names: [['TRENING', 0.3], ['APOTEK', 0.75]], letters: '#ffffff', show: ['slab', 'fashion', 'cafe'], style: 'bare', sharp: true, slate: SLATE, bay: 3.4 },
  { id: 108955995, at: 'Sørkedalsveien 3', floors: 6, css: '#b9aa93', trim: '#d5cab6', rows: 'w', storey: 3.1, shop: 4.6, base: 'glass', front: '#54504a', names: [['MØBLER', 0.6]], letters: '#ffffff', show: ['slab', 'dim'], style: 'bare', sharp: true, slate: SLATE, bay: 3.4 },
  { id: 108955991, at: 'Sørkedalsveien 5?', floors: 6, css: '#a9a08f', trim: '#cbc3b2', rows: 'w', storey: 3.1, shop: 4.6, base: 'glass', front: '#4b4d4d', show: ['slab', 'dim'], style: 'bare', sharp: true, slate: SLATE, bay: 3.4 },
  // South of Sørkedalsveien: the school, and the corner towards Frogner.
  { id: 109816448, at: 'Majorstuen skole', floors: 3, css: '#e3dcc6', trim: '#c5bda6', rows: 'ssa', storey: 4, shop: 3.4, ground: 'arches', front: '#b9b2a2', even: 1.6, open: 60, names: [['MAJORSTUEN SKOLE', 0.5]], letters: '#3b3a36', show: ['slab'], style: 'frames', slate: '#3f4347', steep: true, rise: 4.4, bay: 3.1, gables: [[0.2, 4.6, 6.4, 'point'], [0.8, 4.6, 6.4, 'point']] },
  { id: 116049684, at: 'Kirkeveien 59', floors: 4, css: '#a8503b', trim: '#ddd0ba', rows: 's', storey: 3.2, shop: 4.6, wall: 'brick', front: '#3a3230', band: '#2b2624', letters: '#f1e0b4', names: [['RESTAURANT', 0.5]], show: ['cafe', 'dim'], style: 'bare', slate: SLATE, rise: 2.6, dormer: 3 },
  { id: 116049680, at: 'Kirkeveien 57?', floors: 4, css: '#dfc98f', trim: '#f1e8cd', rows: 'ss', storey: 3.2, shop: 4.6, front: '#4c4a45', band: '#34332f', letters: '#ffffff', names: [['PIZZA', 0.4]], show: ['cafe', 'books'], style: 'hoods', slate: SLATE, rise: 2.6, dormer: 2, quoins: true },
  { id: 116049685, at: 'Kirkeveien 55?', floors: 3, css: '#c98c63', trim: '#eadfca', rows: 'ss', storey: 3.3, shop: 4.4, show: ['fashion', 'dim'], names: [['SKREDDER', 0.5]], style: 'frames', slate: SLATE, rise: 2.4, dormer: 3 },
  { id: 129247488, at: 'Kirkeveien 60?', floors: 6, css: '#cfc6b3', trim: '#e6dfd0', rows: 'w', storey: 3.1, shop: 4.6, base: 'glass', front: '#474a4c', show: ['slab', 'cafe'], names: [['KLÆR', 0.5]], letters: '#ffffff', style: 'bare', sharp: true, slate: SLATE, bay: 3.3 },
  { id: 129247501, at: 'Kirkeveien 58?', floors: 5, css: '#d9bd93', trim: '#efe3cc', rows: 's', storey: 3.1, shop: 4.4, show: ['books', 'dim'], style: 'frames', slate: '#7a4b3d', rise: 2.4, balcony: true },
];

/** Yellow towers with the stairs on the roof of the brown block. */
export function towers(b: Works, plan: Plan, top: number): void {
  const f = sides(plan).reduce((a, w) => (w.len > a.len ? w : a)); for (const t of [0.22, 0.52, 0.82]) { const x = f.len * t; b.bar(f, x - 1.9, x + 1.9, top - 0.6, top + 3, -6.5, -1.4, '#e3b03a'); b.bar(f, x - 2, x + 2, top + 3, top + 3.2, -6.6, -1.3, '#4a4d50'); b.panel('glass', f, x - 1.2, x + 1.2, top + 0.9, top + 2.4, -1.37, '#ffffff', 1, GLASS.ribbon); }
}

/** What shines at Vinkelgården: thin lines of light under its bands, and the tower with the clock. */
export interface Glow { quad(a: readonly [number, number, number], b: readonly [number, number, number], c: readonly [number, number, number], d: readonly [number, number, number], css: string): void }
/**
 * Vinkelgården as rebuilt in 2023: bands of olive grey that follow the rounded corners, windows all along between them, a line of light
 * under each, a tall slab with a clock at one end, and at the other two more floors, set back, with a blue wedge on the roof.
 */
export function vinkel(b: Works, glow: Glow, outline: Plan, ground: (x: number, z: number) => number, fine: boolean): number {
  const plan = corners(outline.flatMap(([u, v]) => [u, -v])), list = sides(plan), g = Math.min(...plan.map(([u, v]) => ground(u, -v))), base = g + 4.7, storey = 3.5, n = 4, OLIVE = '#8d8b76', top = base + n * storey;
  const own = (f: { u: number; v: number; du: number; dv: number; len: number }): boolean => { const u = f.u + (f.du * f.len) / 2, v = f.v + (f.dv * f.len) / 2; return u > -655 || v > 1166; }; // not against the red house
  for (const f of list) {
    if (!own(f)) { b.panel('yellow', f, 0, f.len, g - 1, top, 0, '#a39f92'); continue; }
    b.panel('stone', f, 0, f.len, g - 1, g + 0.3, 0, '#4a4c4d', 1, PLAIN); b.bays(f, 0, f.len, g + 0.3, base - 0.7, 2.6, GLASS[(Math.round(f.u) + 900) % 3 ? 'slab' : 'cafe'], -0.3);
    for (let k = 0; k <= n; k++) {
      const y = base - 0.7 + k * storey; b.slab('stone', f, 0, f.len, y, y + (k === n ? 1.1 : 1.55), -0.5, 0.28, OLIVE);
      if (k < n) b.bays(f, 0, f.len, y + 1.55, y + storey, 1.5, GLASS.ribbon, -0.12);
      const p = (x: number, h: number): readonly [number, number, number] => { const [u, w, v] = b.at(f, x, h, 0.3); return [u, w, -v]; }; glow.quad(p(0, y - 0.02), p(f.len, y - 0.02), p(f.len, y + 0.09), p(0, y + 0.09), '#ffdf9a');
    }
    if (fine && f.len > 3) for (let x = 2.6; x < f.len - 1; x += 5.2) b.slab('stone', f, x - 0.14, x + 0.14, g - 0.5, base - 0.6, -0.25, 0.05, '#5d5e56');
  }
  b.cap(plan, top + 0.2, '#5c5f5d'); b.prism(plan, g - 2, top + 0.4);
  // Two floors more above the wing towards Bogstadveien.
  const high: Plan = [[-625.5, 1155.5], [-613.8, 1164.8 - 4.4], [-609.9, 1158.4], [-617.4, 1152.4], [-627, 1144.6], [-632.8, 1149]];
  const wing = grow(corners(high.flatMap(([u, v]) => [u, -v])), -0.6); for (const f of sides(wing)) { for (let k = 0; k < 2; k++) { const y = top + 0.2 + k * storey; b.slab('stone', f, 0, f.len, y, y + 0.9, -0.3, 0.15, OLIVE); b.bays(f, 0, f.len, y + 0.9, y + storey, 1.5, GLASS.ribbon, -0.1); } b.slab('stone', f, 0, f.len, top + 0.2 + 2 * storey, top + 1.1 + 2 * storey, -0.3, 0.25, OLIVE); }
  b.cap(wing, top + 1 + 2 * storey, '#5c5f5d'); b.prism(wing, top, top + 1.1 + 2 * storey);
  // The slab with the clock, where the front bends back from Bogstadveien.
  const w = face([-616.6, 1162.2], [-612.2, 1158.7]), tower = top + 12; b.bar(w, 0, 3.4, g - 1, tower, -1.5, 0.4, '#d8b24a');
  const q = (x: number, y: number, o: number): readonly [number, number, number] => { const [u, t, v] = b.at(w, x, y, o); return [u, t, -v]; };
  for (const [a, c, o] of [[0.15, 3.25, 0.43], [3.25, 0.15, -1.53]] as const) { glow.quad(q(a, g + 5, o), q(c, g + 5, o), q(c, tower - 0.3, o), q(a, tower - 0.3, o), '#ffc935'); }
  const back = { ...w, u: w.u + w.du * 3.4, v: w.v + w.dv * 3.4, du: -w.du, dv: -w.dv }; b.panel('decal', w, 0.5, 2.9, tower - 3.2, tower - 0.8, 0.46, '#ffffff', 1, CLOCK); b.panel('decal', back, 0.5, 2.9, tower - 3.2, tower - 0.8, 1.56, '#ffffff', 1, CLOCK);
  // The blue wedge with the name, over the round corner.
  const s = face([-643, 1163.6], [-636, 1163.2]), V = SIGN['VINKELGÅRDEN' as keyof typeof SIGN], N = SIGN['NIKITA' as keyof typeof SIGN];
  b.shape('stone', s, [[0, top], [9.4, top], [9.4, top + 4.2], [0, top + 2.2]], 0.1, '#1f3f7c'); b.shape('stone', { ...s, u: s.u + s.du * 9.4, v: s.v + s.dv * 9.4, du: -s.du, dv: -s.dv }, [[0, top], [9.4, top], [9.4, top + 2.2], [0, top + 4.2]], 0.1, '#1f3f7c'); b.bar(s, 0, 9.4, top, top + 2.2, -0.1, 0.1, '#1f3f7c');
  if (V) b.panel('decal', s, 0.6, 8.8, top + 0.75, top + 0.75 + 8.2 / V.wide, 0.14, '#ffd43a', 1, V.cell);
  const r = list.filter(own).reduce((a, f) => (Math.hypot(f.u + 654, f.v - 1167) < Math.hypot(a.u + 654, a.v - 1167) ? f : a)); if (N && r.len > 3) b.panel('decal', r, 0.4, Math.min(r.len - 0.3, 0.4 + 0.9 * N.wide), base - 0.6, base + 0.3, 0.31, '#ffffff', 1, N.cell);
  return top;
}

/**
 * How low a wall along `f` may reach: over the metro's tunnels under Majorstuhuset, no lower than their roof, the station's low one by the
 * portals (station.ts) and the map's further in; elsewhere as low as it likes.
 */
export function over(f: Face): number {
  let low = -Infinity;
  for (let t = 0; t <= f.len; t += 0.5) {
    const [s, d] = toStation(f.u + f.du * t, -(f.v + f.dv * t));
    if (s < 0.5 && s > -90 && d > track(0, s) - 3 && d < track(1, s) + 3) low = Math.max(low, s > TUNNEL.s ? floor(0) - 0.08 : TUNNEL.roof);
  }
  return low;
}

/** The back of Majorstuhuset: vestbanen/majorstuen.ts has its fronts, and this what one sees from the platforms. */
export function rear(b: Works, plan: Plan, ground: (x: number, z: number) => number): void {
  const top = 48.4 + 21;
  for (const f of sides(plan)) {
    const low = over(f); // a wall that crosses the tunnels under the house stands on their roof
    if (f.len > 45) { b.panel('yellow', f, 0, f.len, Math.max(46, low), top, 0, '#d9b866'); continue; } // behind the fronts
    const y = ground(f.u + (f.du * f.len) / 2 + f.dv, -(f.v + (f.dv * f.len) / 2 - f.du)), n = Math.max(0, Math.round((f.len - 1) / 3.1)), step = f.len / Math.max(1, n);
    b.wall('yellow', f, 0, f.len, Math.max(Math.min(y, 47.6) - 1.5, low), top, '#e3c478', Array.from({ length: n * 6 }, (_, i) => { const k = Math.floor(i / n), g = 48.4 + (k ? 4.9 + (k - 1) * 3.1 : 0.9); return { x: ((i % n) + 0.5) * step, w: k ? 1.4 : 1.7, y0: g, y1: g + (k ? 1.75 : 2.2), depth: 0.16, fill: GLASS[k ? (i % 7 === 3 ? 'blind' : 'cross') : 'stairs'] }; }));
    b.slab('stone', f, -0.15, f.len + 0.15, top - 0.3, top + 0.2, -0.2, 0.3, '#5a554f'); b.slab('stone', f, 0, f.len, Math.max(y - 1, low), y + 0.6, 0, 0.06, '#77726a', 1, false);
  }
  b.cap(plan, top, '#4a4b4c'); b.prism(plan, 45, top);
}

/** Majorstuen kirke from 1926, up Kirkeveien: a long church under a high roof, with a wing towards the street. Its colours are guessed. */
export function church(b: Works, plan: Plan, ground: (x: number, z: number) => number): void {
  const A = [-360.4, 1433.6], B = [-389.2, 1411], C = [-404.6, 1428.4], D = [-375.2, 1451.4], g = Math.min(...plan.map(([u, v]) => ground(u, -v))), CSS = '#e6dcc6', TILE = '#8c4a3a', box = (p: number[][], eave: number, ridge: number): void => {
    const P = p.map(([u, v]) => [u, v] as [number, number]), list = sides(P), mid = (i: number): [number, number] => { const q = P[i], r = P[(i + 1) % 4]; return [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; }, m1 = mid(1), m3 = mid(3);
    for (const [i, f] of list.entries()) {
      const n = Math.max(2, Math.round(f.len / 4.4)), long = i % 2 === 0; b.pierce('yellow', f, 0, f.len, g - 1.5, g + eave, CSS, Array.from({ length: n }, (_, k) => ({ x: ((k + 0.5) * f.len) / n, w: 1.3, y0: g + eave * 0.3, y1: g + eave * 0.82, depth: 0.3, rise: 0.65, fill: GLASS.tall })));
      if (!long) { b.shape('yellow', f, [[0, g + eave], [f.len, g + eave], [f.len / 2, g + ridge]], 0, CSS); b.panel('glass', f, f.len / 2 - 0.9, f.len / 2 + 0.9, g + eave + 0.8, g + eave + 2.8, 0.03, '#ffffff', 1, GLASS.tall); }
      b.slab('stone', f, -0.2, f.len + 0.2, g + eave - 0.25, g + eave + 0.05, -0.1, 0.35, '#cfc4ac');
    }
    const e = g + eave, r = g + ridge; b.quad('top', [P[0][0], e, P[0][1]], [P[1][0], e, P[1][1]], [m1[0], r, m1[1]], [m3[0], r, m3[1]], TILE, [0, 0, 6, 3]); b.quad('top', [P[2][0], e, P[2][1]], [P[3][0], e, P[3][1]], [m3[0], r, m3[1]], [m1[0], r, m1[1]], TILE, [0, 0, 6, 3]);
  };
  const ring = corners([A, B, C, D].flatMap(([u, v]) => [u, -v]));
  const long = sides(ring)[0].len > sides(ring)[1].len ? ring : [...ring.slice(1), ring[0]]; box(long, 9, 18.5);
  const side = corners([-395.6, -1418.6, -405.8, -1410.8, -412.7, -1419.4, -402.6, -1427.4]), wide = sides(side)[0].len > sides(side)[1].len ? side : [...side.slice(1), side[0]]; box(wide, 11, 17);
  b.prism(long, g - 2, g + 12); b.prism(side, g - 2, g + 14);
}
