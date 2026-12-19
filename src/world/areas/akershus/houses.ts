import type { NetworkData } from '../../../map';
import { faces, frame, noise, type Cell, type Face } from '../../landmarks/builder';
import { rect, type Hole } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import type { Frame } from '../ekeberg/kit';
import { height } from './ground';
import { Fort } from './kit';

export type Mark = NonNullable<NetworkData['landmarks']>[number];
/** A house placed by itself: frame, length along the front and depth. */
type Box = Frame & { width: number; depth: number };
/** Frame for a wing whose middle runs from a to b, its front on the right hand. */
export function wing(ax: number, az: number, bx: number, bz: number, depth: number): Box {
  const width = Math.hypot(bx - ax, bz - az), turn = -Math.atan2(bz - az, bx - ax), s = Math.sin(turn), c = Math.cos(turn);
  return { x: ax + (s * depth) / 2, z: az + (c * depth) / 2, turn, width, depth };
}

type Wall = 'plaster' | 'red' | 'timber' | 'stone' | 'brick' | 'wood';
interface House {
  /** Number in the map, which way the front looks, and wings where one rectangle is not enough. */
  id: number; face?: number; wings?: string[];
  /** Ground, eaves and ridge above the sea. */
  h: readonly [number, number, number];
  wall: Wall; css: string; tile: string; floors: number;
  roof?: 'hip' | 'gable' | 'lean'; pane?: Cell; every?: number; arched?: boolean; doors?: string; dormers?: number; chimneys?: number; trim?: string; plinth?: number; small?: boolean; shutters?: string;
}
const RED = '#b5674c', DARK = '#57504c', GREY = '#73706c', WHITE = '#ece7da', YELLOW = '#e3bd6c', OCHRE = '#d3a258', { white, cross, blind, dark } = GLASS;
/** Everything with a plain roof over plain walls, inside the walls and around Festningsplassen. */
const HOUSES: readonly House[] = [
  // On the rock and by Kontraskjæret.
  { id: 111833883, face: 135, h: [18, 24.3, 28], wall: 'plaster', css: WHITE, tile: RED, floors: 2, chimneys: 2, doors: 'S' },
  { id: 111833891, face: 45, h: [16, 21.7, 26.8], wall: 'plaster', css: '#d9b36a', tile: RED, floors: 2, roof: 'gable', small: true, doors: 'SN' },
  { id: 111833904, face: 125, h: [24.3, 26.6, 28.8], wall: 'stone', css: '#c9c2b4', tile: RED, floors: 1, every: 6, small: true, doors: 'S' },
  { id: 111833898, face: 245, h: [10.6, 16, 20.5], wall: 'plaster', css: '#e2c076', tile: RED, floors: 1, arched: true, every: 4.6, doors: 'SE' },
  { id: 111833917, face: 245, h: [10, 17, 20], wall: 'brick', css: '#c47563', tile: GREY, floors: 2, every: 4, doors: 'SN' },
  { id: 111833912, face: 25, wings: ['573.8,1097.6 533.5,1079.2 16'], h: [9.4, 16.5, 20.7], wall: 'plaster', css: '#d9ae62', tile: RED, floors: 2, doors: 'SN', chimneys: 2 },
  { id: 111833873, wings: ['513.4,1102.3 559.8,1140.8 10.2'], h: [10.5, 22, 26.5], wall: 'timber', css: '#8d4234', tile: RED, floors: 4, small: true, every: 3.1, doors: 'NS' },
  { id: 71960808, wings: ['646,1121 619,1117.5 14', '634,1114.5 630,1143 16'], h: [8.5, 16.3, 21.5], wall: 'plaster', css: '#e0c48c', tile: RED, floors: 2, chimneys: 3, doors: 'SNW' },
  // Before the castle.
  { id: 906899512, face: 90, h: [25.2, 27.6, 29.4], wall: 'plaster', css: '#ddd2b8', tile: RED, floors: 1, every: 2.6 },
  { id: 906178590, face: 0, h: [25, 27.2, 28.6], wall: 'stone', css: '#c4bdb0', tile: RED, floors: 1, small: true },
  { id: 292242386, face: 180, h: [25.2, 27.2, 28], wall: 'stone', css: '#c4bdb0', tile: RED, floors: 1, small: true },
  // The lower ward.
  { id: 54829933, face: 265, h: [12.4, 18, 23], wall: 'plaster', css: YELLOW, tile: RED, floors: 2, chimneys: 3, dormers: 5, doors: 'SSN', every: 3.4 },
  { id: 669390521, face: 255, wings: ['541.9,1233.8 529.6,1274 11.4'], h: [11.9, 17.5, 23.9], wall: 'plaster', css: '#d9974f', tile: '#a56a56', floors: 2, chimneys: 2, dormers: 3, doors: 'SN', plinth: 1 },
  { id: 669390505, face: 80, h: [11.9, 18.8, 24.5], wall: 'plaster', css: '#e9bd74', tile: RED, floors: 3, small: true, every: 3.4, doors: 'SN', dormers: 2 },
  { id: 54830048, face: 85, wings: ['563.2,1155.6 561.4,1219.3 12.6', '568,1192.3 593,1193.8 13', '566,1167.3 583.3,1168 11.8'], h: [12.8, 22.8, 26], wall: 'plaster', css: '#dcd3bf', tile: GREY, floors: 3, every: 3.2, arched: true, doors: 'S' },
  { id: 669390504, face: 5, wings: ['587.2,1177.6 600,1178.8 12.9'], h: [13.2, 24.5, 27.7], wall: 'stone', css: '#cfc7b8', tile: RED, floors: 3, small: true, every: 3.6, doors: 'S' },
  { id: 1040907164, wings: ['594,1190 603.6,1190.6 7'], h: [13.3, 16, 18], wall: 'plaster', css: '#dcd3bf', tile: GREY, floors: 1, every: 3 },
  { id: 54829956, face: 245, h: [11.5, 19.8, 22], wall: 'plaster', css: '#dfb765', tile: RED, floors: 2, every: 4.2, doors: 'SS', chimneys: 2 },
  { id: 111833892, face: 110, h: [10.4, 14.8, 19], wall: 'plaster', css: '#f0ece1', tile: RED, floors: 1, arched: true, every: 3.1, doors: 'S', chimneys: 2, trim: '#ffffff' },
  { id: 111833908, face: 70, h: [12, 19.5, 22], wall: 'plaster', css: '#f0ece1', tile: RED, floors: 2, chimneys: 2, doors: 'S' },
  { id: 111833918, wings: ['527.8,1354.4 493.4,1348.4 10.4', '497,1325.8 531.7,1331.2 10.4', '501.2,1330 498.8,1344.6 10.4'], h: [9.2, 13.3, 17.6], wall: 'plaster', css: OCHRE, tile: DARK, floors: 1, every: 3, chimneys: 2, doors: 'S' },
  // Round Festningsplassen.
  { id: 15093298, face: 320, wings: ['605,1330.4 595.3,1327.4 6.2'], h: [9, 10.9, 12.6], wall: 'plaster', css: '#e2c48a', tile: RED, floors: 1, every: 2.6, small: true },
  { id: 669390508, face: 60, h: [8.6, 14, 15.5], wall: 'plaster', css: '#dcc597', tile: RED, floors: 2, every: 3 },
  { id: 54830300, face: 200, h: [7.4, 10.8, 13], wall: 'plaster', css: '#ead9ae', tile: RED, floors: 1, every: 3, doors: 'S' },
  { id: 620165309, face: 190, h: [8.4, 12.2, 14.7], wall: 'plaster', css: YELLOW, tile: RED, floors: 1, every: 3.2, doors: 'SS' },
  { id: 111843190, face: 195, h: [7.8, 12.4, 16.4], wall: 'plaster', css: YELLOW, tile: RED, floors: 1, every: 3, doors: 'SN', chimneys: 2 },
  { id: 111843186, face: 195, h: [7.8, 12.6, 16.5], wall: 'plaster', css: YELLOW, tile: RED, floors: 1, every: 3, doors: 'SN', chimneys: 2 },
  { id: 111843192, face: 195, h: [7.8, 12.4, 15.6], wall: 'plaster', css: YELLOW, tile: RED, floors: 1, every: 3, doors: 'SN', chimneys: 2 },
  { id: 111843205, face: 280, h: [7, 11.6, 15.3], wall: 'plaster', css: '#e6cd92', tile: RED, floors: 1, every: 3, doors: 'S' },
  { id: 13931028, wings: ['677,1381 678.6,1418 9', '712.6,1380.6 712.6,1416 8', '680,1416.4 714,1414 8'], h: [8.8, 14.8, 18.5], wall: 'plaster', css: YELLOW, tile: RED, floors: 2, every: 3.3, doors: 'SN', chimneys: 1 },
  { id: 111843188, face: 195, wings: ['675,1456 703.4,1463.6 13.6'], h: [9.4, 17.7, 23], wall: 'plaster', css: '#ecd9a6', tile: DARK, floors: 2, every: 3.1, doors: 'SN', chimneys: 3, dormers: 3 },
  { id: 54830235, wings: ['712,1480 789.4,1452.4 15.4', '745.6,1458 749.4,1468 22'], h: [7, 20, 28.5], wall: 'brick', css: '#cf8068', tile: DARK, floors: 3, every: 3.5, arched: true, doors: 'SSNN', dormers: 6 },
  { id: 54830211, wings: ['673,1583 769.6,1541.8 17', '714.6,1552 724.4,1575 25'], h: [7, 19.4, 28.4], wall: 'brick', css: '#cf8068', tile: DARK, floors: 3, every: 3.6, arched: true, doors: 'SSNN', dormers: 6 },
  { id: 54830274, wings: ['607,1550 658.4,1528.4 17'], h: [7.3, 14.5, 20], wall: 'brick', css: '#cf8068', tile: DARK, floors: 1, every: 4.2, arched: true, doors: 'SN' },
  { id: 907149533, face: 245, h: [8.3, 13, 19], wall: 'plaster', css: '#e6cd92', tile: RED, floors: 1, every: 3.2, doors: 'S', chimneys: 2, dormers: 2 },
  { id: 111843170, face: 255, h: [7.6, 12.9, 17.8], wall: 'plaster', css: YELLOW, tile: RED, floors: 1, arched: true, every: 4.4, doors: 'SE' },
  { id: 15093131, wings: ['684,1229.6 713.6,1282 14'], h: [6.8, 14.3, 19], wall: 'brick', css: '#cf8068', tile: DARK, floors: 1, arched: true, every: 4.4, doors: 'SW' },
  { id: 15093132, wings: ['715,1169 742,1223 15'], h: [6, 16.8, 23], wall: 'plaster', css: '#e6c98c', tile: RED, floors: 3, every: 3.4, small: true, doors: 'SN' },
  { id: 15093133, wings: ['666,1170 735,1150 15.4', '702,1144 707,1162 20'], h: [6.6, 21, 26.5], wall: 'brick', css: '#cd826c', tile: DARK, floors: 4, every: 3.1, doors: 'SN', dormers: 5 },
  { id: 111843210, face: 195, h: [8.6, 16.2, 21], wall: 'plaster', css: YELLOW, tile: RED, floors: 2, every: 3.2, doors: 'SN', chimneys: 2 },
  { id: 111843211, face: 195, h: [8.4, 17.4, 22.3], wall: 'plaster', css: '#e6cd92', tile: RED, floors: 2, every: 3.1, doors: 'S', chimneys: 2 },
  { id: 111843187, face: 105, h: [7, 14, 18], wall: 'plaster', css: '#dfc491', tile: RED, floors: 2, every: 3.2, doors: 'S' },
  { id: 15093134, face: 200, h: [8, 13.5, 16.3], wall: 'plaster', css: WHITE, tile: RED, floors: 1, every: 3, doors: 'S' },
  { id: 15093135, face: 250, h: [8.4, 13.2, 17], wall: 'plaster', css: YELLOW, tile: RED, floors: 1, every: 3.4, doors: 'SN' },
  { id: 111843171, wings: ['667,1602 716.4,1580 19'], h: [6.8, 29, 33], wall: 'plaster', css: '#cdbb98', tile: DARK, floors: 6, every: 3.2, doors: 'S' },
  { id: 54830257, wings: ['592,1576 564,1632 8'], h: [2.4, 14.6, 18], wall: 'brick', css: '#d7c7b0', tile: GREY, floors: 4, every: 3.6, doors: 'SS' },
  { id: 111843178, face: 250, h: [3.5, 15.2, 18], wall: 'plaster', css: '#d8c39a', tile: GREY, floors: 4, every: 3.2, doors: 'S' },
  { id: 15093128, wings: ['779,1330 783,1378 15', '766,1337 779,1336 15'], h: [5.4, 22.7, 28], wall: 'plaster', css: '#e2c98f', tile: RED, floors: 4, every: 3.2, doors: 'SN', dormers: 4 },
  { id: 669390518, wings: ['748,1290 788,1262 17'], h: [5.4, 17, 23], wall: 'plaster', css: '#ead7a4', tile: DARK, floors: 2, arched: true, every: 4, doors: 'SN' },
  { id: 15093129, wings: ['768,1309 780,1309 22'], h: [5.8, 14, 17], wall: 'plaster', css: '#d9cfb8', tile: GREY, floors: 2, every: 3.2, doors: 'S' },
  { id: 1040907144, face: 180, h: [9.2, 11.6, 12.6], wall: 'wood', css: '#8f4638', tile: GREY, floors: 1, every: 3 },
  { id: 1040907145, face: 180, h: [9, 11.6, 13], wall: 'wood', css: '#8f4638', tile: GREY, floors: 1, every: 3 },
  { id: 1040907165, face: 250, h: [8.6, 11.6, 13], wall: 'wood', css: '#8f4638', tile: GREY, floors: 1, every: 3 },
];
/** Which houses are drawn with which part of the fortress. */
export const PART = {
  rock: [111833883, 111833891, 111833904, 111833898, 111833917, 111833912, 111833873, 71960808, 906899512, 906178590, 292242386],
  ward: [54829933, 669390521, 669390505, 54830048, 669390504, 1040907164, 54829956, 111833892, 111833908, 111833918],
  north: [15093298, 669390508, 54830300, 111843170, 15093131, 15093132, 15093133, 111843210, 111843211, 111843187, 15093134, 15093135, 669390518, 15093129, 1040907165],
  south: [620165309, 111843190, 111843186, 111843192, 111843205, 13931028, 111843188, 54830235, 54830211, 54830274, 907149533, 111843171, 54830257, 111843178, 15093128, 1040907144, 1040907145],
};

const boxes = (h: House, l: Mark): Box[] => (h.wings ? h.wings.map((s) => { const [a, b, w] = s.split(' '), [ax, az] = a.split(',').map(Number), [bx, bz] = b.split(',').map(Number); return wing(ax, az, bx, bz, Number(w)); }) : [frame(l.p, h.face ?? 180)]);
/** Ground outside a wall, in map terms. */
const around = (at: Frame, f: Face, x: number): number | undefined => { const c = Math.cos(at.turn), s = Math.sin(at.turn), u = f.u + f.du * x + f.dv * 0.6, v = f.v + f.dv * x - f.du * 0.6; return height(at.x + c * u - s * v, at.z - s * u - c * v); };

/** Walls with windows in straight rows, doors, and a tiled roof with dormers and chimneys. */
function build(h: House, at: Box, n: number): Fort {
  const b = new Fort(h.wall === 'wood'), { width: w, depth: d } = at, [g, eaves, ridge] = h.h, { css, floors, every = 2.9, trim = '#f1ede2', plinth = 0.5 } = h, R = [0, 0, w, d] as const;
  const layer = h.wall === 'stone' ? 'brick' : h.wall === 'brick' ? 'brick' : 'yellow', to = h.wall === 'brick' ? b.red : b, roof = h.roof ?? 'hip', up = eaves - g - plinth, high = up / floors, doors = [...(h.doors ?? '')];
  // As deep as the lowest ground anywhere round it, with the corners.
  const low = Math.min(g, ...faces(R).flatMap((f) => Array.from({ length: 9 }, (_, i) => around(at, f, -0.5 + ((f.len + 1) * i) / 8) ?? g)), ...faces(R).map((f) => around(at, { ...f, u: f.u - f.dv * 0.6, v: f.v + f.du * 0.6 }, 0) ?? g)) - 0.8;
  faces(R).forEach((f, i) => {
    const side = 'SENW'[i], count = Math.max(1, Math.round(f.len / every)), bay = f.len / count, gable = roof === 'gable' && (w > d ? i % 2 === 1 : i % 2 === 0), holes: Hole[] = [], mine = doors.filter((q) => q === side).length;
    const at2 = Array.from({ length: count }, (_, k) => around(at, f, (k + 0.5) * bay) ?? g), foot = g + plinth;
    const entry = mine === 1 ? [Math.floor(count / 2)] : mine ? [Math.floor(count * 0.22), Math.ceil(count * 0.78) - 1] : [];
    for (let k = 0; k < count; k++) {
      const x = (k + 0.5) * bay, out = at2[k];
      for (let fl = 0; fl < floors; fl++) {
        const y = foot + fl * high, tall = h.small ? 0.85 : Math.min(h.arched ? 2.6 : 1.75, high - 1.35), wide = h.small ? 0.8 : h.arched && high > 4 ? 1.7 : 1.1, sill = y + (high - tall) * 0.52;
        if (fl === 0 && entry.includes(k)) { holes.push({ x, w: 1.5, y0: Math.max(low + 0.4, Math.min(out + 0.12, foot + 0.2)), y1: Math.max(Math.min(out + 0.12, foot + 0.2) + 2.45, y + 2.1), depth: 0.28, fill: GLASS.oak, rise: h.arched ? 0.6 : undefined }); continue; }
        if (sill < out + 0.35) continue;
        holes.push({ x, w: wide, y0: sill, y1: sill + tall, depth: h.wall === 'stone' ? 0.45 : 0.16, fill: h.small ? dark : h.pane ?? (noise(x * 3.7 + fl + n) > 0.8 ? blind : h.css === WHITE ? white : cross), rise: h.arched ? Math.min(wide / 2, 0.75) : undefined });
      }
      // Below the plinth, where the ground falls away, the cellar shows.
      if (foot - low > 3.4 && out < foot - 2.6) holes.push({ x, w: 0.8, y0: foot - 1.5, y1: foot - 0.8, depth: 0.3, fill: dark });
    }
    const down = holes.filter((o) => o.y0 < foot), rest = holes.filter((o) => o.y0 >= foot);
    if (down.some((o) => o.y1 > foot)) {
      to.pierce(layer, f, 0, f.len, low, eaves, css, holes);
      let x = 0; // the plinth, with gaps for the doors
      for (const o of [...down.filter((q) => q.y1 > foot), { x: f.len + 1, w: 2 }]) { const e = o.x - o.w / 2; if (e - x > 0.05) { b.panel('brick', f, x, e, low, foot, 0.04, '#b5aea2'); b.bar(f, x, e, foot - 0.12, foot, 0, 0.08, '#b5aea2'); } x = o.x + o.w / 2; }
    } else { b.pierce('brick', f, 0, f.len, low, foot, '#b5aea2', down); to.pierce(layer, f, 0, f.len, foot, eaves, css, rest); b.bar(f, 0, f.len, foot - 0.12, foot, 0, 0.08, '#b5aea2'); }
    for (const o of holes) {
      if (o.y0 < foot - 0.6 && o.fill === dark) continue;
      const a = o.x - o.w / 2, c = o.x + o.w / 2, strip = (x0: number, x1: number, y0: number, y1: number): void => b.panel('stone', f, x0, x1, y0, y1, 0.05, h.wall === 'brick' ? '#d9c9b4' : trim, 1, [0.3, 0.4, 0.3, 0.4]);
      if (h.arched && h.trim) b.hood('stone', f, o, 0.14, 0.07, trim, o.y0); else if (h.arched) strip(a - 0.1, c + 0.1, o.y0 - 0.16, o.y0); else if (!h.small && h.wall !== 'stone') { strip(a - 0.12, a, o.y0, o.y1 + 0.12); strip(c, c + 0.12, o.y0, o.y1 + 0.12); strip(a, c, o.y1, o.y1 + 0.12); strip(a - 0.18, c + 0.18, o.y0 - 0.14, o.y0); }
      else if (h.small && h.wall !== 'stone') for (const s of [-1, 1]) b.panel('stone', f, o.x + s * (o.w * 0.97) - o.w * 0.42, o.x + s * (o.w * 0.97) + o.w * 0.42, o.y0 - 0.05, o.y1 + 0.05, 0.05, h.wall === 'timber' ? '#7c3327' : '#4f5f52', 1, [0.3, 0.4, 0.3, 0.4]);
      if (o.fill === GLASS.oak) { const out = around(at, f, o.x) ?? g; if (o.y0 > out + 0.2) b.steps(f, o.x - 1, o.x + 1, out, o.y0, 0, 1.2, '#b5aea2'); }
    }
    if (h.wall === 'timber') { // posts, rails and braces
      for (let fl = 0; fl <= floors; fl++) b.bar(f, 0, f.len, foot + fl * high - 0.1, foot + fl * high + 0.1, 0, 0.05, '#7c3327');
      for (let k = 0; k <= count; k++) { const x = Math.min(f.len - 0.1, Math.max(0.1, k * bay)); b.panel('stone', f, x - 0.1, x + 0.1, foot, eaves, 0.045, '#7c3327', 1, [0.3, 0.4, 0.3, 0.4]); }
    } else if (h.wall === 'plaster') { b.bar(f, -0.12, f.len + 0.12, eaves - 0.35, eaves - 0.02, 0, 0.16, trim); if (floors > 1 && !h.small) b.bar(f, 0, f.len, foot + high - 0.09, foot + high + 0.09, 0, 0.07, trim); for (const x of [0.28, f.len - 0.28]) b.panel('stone', f, x - 0.28, x + 0.28, foot, eaves - 0.3, 0.04, trim, 1, [0.3, 0.4, 0.3, 0.4]); }
    else if (h.wall === 'brick') for (const [y, o] of [[eaves - 0.5, 0.14], [eaves - 0.25, 0.24], ...Array.from({ length: floors - 1 }, (_, k) => [foot + (k + 1) * high - 0.1, 0.08])]) b.bar(f, -o, f.len + o, y, y + 0.22, 0, o, '#b87f68');
    if (gable) { to.shape(layer, f, [[0, eaves], [f.len, eaves], [f.len / 2, ridge - 0.1]], 0, css); b.panel('glass', f, f.len / 2 - 0.45, f.len / 2 + 0.45, eaves + 0.9, eaves + 2, 0.03, '#ffffff', 0.9, dark); }
  });
  const along = w > d ? 'u' : 'v', half = Math.min(w, d) / 2;
  if (roof === 'gable') b.ridged(R, eaves, ridge, along, h.tile); else b.hipped(R, eaves, ridge, h.tile, 0.45);
  // Chimneys on the ridge and dormers on both slopes.
  const long = Math.max(w, d), spot = (t: number, o: number): [number, number] => (along === 'u' ? [t, d / 2 + o] : [w / 2 + o, t]);
  for (let k = 0; k < (h.chimneys ?? 0); k++) { const t = half + ((long - 2 * half) * (k + 0.5)) / h.chimneys!, [u, v] = spot(t, k % 2 ? 0.9 : -0.9); b.chimney(u, v, ridge - 1.6, ridge + 1.2, 0.45, '#b0654f'); }
  for (let k = 0; k < (h.dormers ?? 0); k++) for (const s of [-1, 1]) {
    const t = half * 0.8 + ((long - 1.6 * half) * (k + 0.5)) / h.dormers!, o = half * 0.58, y = ridge - ((ridge - eaves) * o) / half;
    dormer(b, spot(t, s * (o + 0.9)), along, s, y, h.tile, css);
  }
  b.prism(rect(R), g - 3, eaves);
  return b;
}
/** Small gabled window on a roof, looking out along v or u. `y` is the roof 0.9 m behind its front. */
export function dormer(b: Fort, [u, v]: [number, number], along: 'u' | 'v', s: number, y: number, tile: string, css: string, wide = 1.3, high = 1.1): void {
  const q = wide / 2, p = (a: number, o: number, h: number): readonly [number, number, number] => (along === 'u' ? [u - s * a, h, v - s * o] : [u - s * o, h, v + s * a]), e = y + high, r = e + wide * 0.45, back = 2.6, lo = y - 1.6;
  b.quad('yellow', p(-q, 0, lo), p(q, 0, lo), p(q, 0, e), p(-q, 0, e), css, [0, 0, 0.3, 0.5]); b.quad('yellow', p(-q, 0, e), p(q, 0, e), p(0, 0, r), p(0, 0, r), css, [0, 0, 0.3, 0.1]);
  b.quad('glass', p(-q * 0.62, -0.03, y - 0.1), p(q * 0.62, -0.03, y - 0.1), p(q * 0.62, -0.03, e - 0.12), p(-q * 0.62, -0.03, e - 0.12), '#ffffff', white);
  for (const t of [-1, 1]) { const a = p(t * q, 0, lo), c = p(t * q, back, lo), d2 = p(t * q, back, e), f2 = p(t * q, 0, e); if (t > 0) b.quad('yellow', a, c, d2, f2, css, [0, 0, 0.5, 0.3], 0.9); else b.quad('yellow', c, a, f2, d2, css, [0, 0, 0.5, 0.3], 0.9); }
  const o = q + 0.16, l = e - 0.1; b.slope(p(o, -0.15, l), p(o, back, l), p(0, back, r), p(0, -0.15, r), tile); b.slope(p(-o, back, l), p(-o, -0.15, l), p(0, -0.15, r), p(0, back, r), tile, 0.94);
}

/** The houses of one part, one after the other. */
export function* houses(part: keyof typeof PART, marks: ReadonlyMap<number, Mark>): Generator<[Fort, Frame]> {
  for (const id of PART[part]) {
    const h = HOUSES.find((q) => q.id === id), l = marks.get(id); if (!h || !l) continue;
    let n = 0; for (const at of boxes(h, l)) yield [build(h, at, id % 97 + n++), at];
  }
}
/** Footprints for the tests. */
export const footprints = (marks: ReadonlyMap<number, Mark>): Box[] => HOUSES.flatMap((h) => { const l = marks.get(h.id); return l ? boxes(h, l) : []; });
