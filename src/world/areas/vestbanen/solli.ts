import { faces, frame, type Opening } from '../../landmarks/builder';
import { grow, walls, type Plan } from '../../jernbanetorget/kit';
import { between, corners, Model, type Placed, type Site } from './model';
import { DECAL, PANE } from './textures';

/*
 * The National Library at Solli plass (Holger Sinding-Larsen, 1914), built as the university's library, hence the words
 * over the door. Plan from OSM (S); heights are scaled off a square-on photograph of the middle part, 18.1 m wide (P).
 */
const SILL = 24.1, at = (h: number) => SILL + h, DEEP = 18;   // the doors stand three metres above the street behind a flight of steps
const ROUGH = '#f3e6dc', DRESSED = '#cbb9a7', PALE = '#dccdbc', BASE = '#9d8c7c', ROOF = '#6f777a';
const BODY: Plan = [[0.3, 3.6], [58.8, 3.5], [59, 61], [0.3, 61.1]]; // (S)
const MID = { u0: 20.5, u1: 38.65, top: 15.6, peak: 19.2 };          // (S) plan, (P) heights
const TOP = 14.6;

export function library(site: Site): Placed {
  const b = new Model(), f = frame(site.p, 338), [, east, back, west] = walls(BODY);

  // Long sides: tall leaded windows in threes over pairs of small ones, and low windows in the base.
  const bay = (x: number, w = 1.95): Opening[] => [
    { x, w, y0: at(7.55), y1: at(10.5), depth: 0.4, fill: PANE.leaded }, { x: x - 0.48, w: 0.74, y0: at(5), y1: at(6.4), depth: 0.35, fill: PANE.small },
    { x: x + 0.48, w: 0.74, y0: at(5), y1: at(6.4), depth: 0.35, fill: PANE.small }, { x, w: 1.6, y0: at(1.2), y1: at(3.5), depth: 0.35, fill: PANE.small },
  ];
  const side = (wall: ReturnType<typeof between>, centres: number[]) => {
    b.wall('brick', wall, 0, wall.len, DEEP, at(TOP - 1.5), ROUGH, centres.flatMap((x) => bay(x)));
    for (const x of centres) for (const [y, h] of [[7.2, 0.35], [4.7, 0.3], [10.5, 0.4]]) b.slab('stone', wall, x - 1.2, x + 1.2, at(y), at(y + h), 0, 0.13, DRESSED);
    b.slab('stone', wall, 0, wall.len, DEEP, at(-0.7), 0, 0.2, BASE); b.slab('stone', wall, 0, wall.len, at(0.45), at(0.75), 0, 0.15, DRESSED);
    b.slab('stone', wall, 0, wall.len, at(TOP - 2.5), at(TOP - 2.15), 0, 0.1, DRESSED);
    b.slab('stone', wall, 0, wall.len, at(TOP - 1.5), at(TOP - 0.5), 0, 0.12, DRESSED);
    b.slab('stone', wall, 0, wall.len, at(TOP - 0.5), at(TOP), -0.5, 0.45, PALE);
  };
  const left = between(BODY[0], [MID.u0, 3.6]), right = between([MID.u1, 3.6], BODY[1]), five = [0, 1, 2, 3, 4].map((i) => 1.75 + i * 3.68);
  side(left, five.map((x) => left.len - x)); side(right, five);
  const long = Array.from({ length: 13 }, (_, i) => 3.2 + i * 4.25);
  side(east, long); side(west, long); side(back, []);

  // The middle part: dressed stone round the windows and doors between strips of rough masonry, under a low gable.
  const front = between([MID.u0, 0], [MID.u1, 0]), m = front.len / 2, half = 5.35;
  const open: Opening[] = [...[-2.83, 0, 2.83].map((d) => ({ x: m + d, w: 1.95, y0: at(8.2), y1: at(11.7), depth: 0.5, fill: PANE.leaded })),
    { x: m, w: 2.4, y0: at(0), y1: at(5), depth: 1, arch: true, fill: PANE.gate }, ...[-3.35, 3.35].map((d) => ({ x: m + d, w: 1.6, y0: at(1.35), y1: at(4.85), depth: 0.5, arch: true, fill: PANE.chapel }))];
  b.wall('stone', front, m - half, m + half, DEEP, at(13), PALE, open);
  for (const [x0, x1] of [[0, m - half], [m + half, front.len]]) b.wall('brick', front, x0, x1, DEEP, at(13), ROUGH);
  b.panel('brick', front, 0, front.len, at(13), at(14.4), 0, ROUGH);
  b.panel('stone', front, 0, front.len, at(14.4), at(MID.top), 0, PALE);
  for (const e of [-1, 1]) for (const w of [0.16]) b.slab('stone', front, m + e * half - 0.2, m + e * half + 0.2, at(0), at(13), 0, w, DRESSED);
  b.archivolt('stone', front, m, at(3.8), 1.25, 0.4, 0.16, DRESSED); for (const d of [-3.35, 3.35]) b.archivolt('stone', front, m + d, at(4.05), 0.84, 0.3, 0.1, DRESSED);
  for (const [y0, y1, o] of [[7.75, 8.2, 0.3], [6.55, 6.75, 0.12], [13, 13.3, 0.12]]) b.slab('stone', front, m - half - 0.2, m + half + 0.2, at(y0), at(y1), 0, o, DRESSED);
  for (const d of [-1.42, 1.42]) b.slab('stone', front, m + d - 0.2, m + d + 0.2, at(8.2), at(11.9), 0, 0.14, DRESSED);
  b.sign(front, m - 4.3, m + 4.3, at(6.8), at(7.5), DECAL.library, 0.04);
  b.slab('stone', front, 0, front.len, DEEP, at(0), 0, 0.2, BASE);
  b.sign(front, front.len - 3.1, front.len - 1.9, at(3.2), at(12.8), DECAL.banner, 0.35);
  // Gable with a heavy sloping cornice that is cut off at the ends.
  b.shape('stone', front, [[0, at(MID.top)], [front.len, at(MID.top)], [m, at(MID.peak - 0.5)]], 0, PALE);
  b.slab('stone', front, m - 0.5, m + 0.5, at(15.9), at(17.1), 0, 0.14, DRESSED); b.panel('glass', front, m - 0.32, m + 0.32, at(16.1), at(16.9), 0.16, '#ffffff', 1, PANE.small);
  b.rake('stone', front, [-0.4, at(MID.top - 0.2)], [m, at(MID.peak - 0.75)], 0.75, -0.6, 0.6, DRESSED); b.rake('stone', front, [m, at(MID.peak - 0.75)], [front.len + 0.4, at(MID.top - 0.2)], 0.75, -0.6, 0.6, DRESSED);
  for (const x of [-0.4, front.len - 0.7]) b.slab('stone', front, x, x + 1.1, at(MID.top - 1), at(MID.top + 0.6), -0.6, 0.6, DRESSED);
  for (const w of [faces([MID.u0, 0, MID.u1, 9])[1], faces([MID.u0, 0, MID.u1, 9])[3]]) b.wall('brick', w, 0, w.len, DEEP, at(MID.top), ROUGH);
  b.saddle([MID.u0 - 0.2, 0, MID.u1 + 0.2, 14], at(MID.top - 0.1), at(MID.peak - 0.2), 'v', ROOF);

  // Steps, with iron lamps on the blocks at their sides.
  for (let i = 0; i < 12; i++) b.box('stone', [m + MID.u0 - 5 - (i > 6 ? 3 : 0), -1.6 - i * 0.42, m + MID.u0 + 5 + (i > 6 ? 3 : 0), 0], DEEP, at(-0.16 * i), '#a98a78', 0.94 + 0.06 * (i % 2), false);
  for (const e of [-1, 1]) {
    const u = m + MID.u0 + e * 5.6;
    b.box('stone', [u - 0.6, -3.4, u + 0.6, 0], DEEP, at(1), DRESSED);
    for (const [du, dv] of [[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]]) b.rod([u + du, at(1), -2.6 + dv], [u + du * 0.8, at(3.1), -2.6 + dv * 0.8], 0.04, '#23211f');
    b.box('stone', [u - 0.3, -2.9, u + 0.3, -2.3], at(3), at(3.7), '#3b3833');
  }

  for (const w of walls(corners([20.5, 60, 38.2, 65.5]))) b.wall('brick', w, 0, w.len, DEEP, at(TOP - 2), ROUGH);
  b.cap(corners([20.5, 60, 38.2, 65.5]), at(TOP - 2), ROOF);

  // Roof: low slopes behind the parapet, and the glass over the reading room.
  b.slope(BODY, at(TOP - 0.3), grow(BODY, -4), at(TOP + 0.9), ROOF); b.cap(grow(BODY, -4), at(TOP + 0.9), '#7d8486');
  const lantern = corners([7, 8.5, 52, 22]), ridge = corners([12, 14, 47, 16.5]);
  lantern.forEach((p, i) => { const j = (i + 1) % 4, n = i % 2 ? 2 : 9, a = between(p, lantern[j]), c = between(ridge[i], ridge[j]); for (let k = 0; k < n; k++) { const q = (w: typeof a, t: number, y: number) => b.at(w, w.len * t, y); b.quad('glass', q(a, k / n, at(TOP + 0.8)), q(a, (k + 1) / n, at(TOP + 0.8)), q(c, (k + 1) / n, at(TOP + 3.6)), q(c, k / n, at(TOP + 3.6)), '#ffffff', PANE.roof); } });
  b.cap(ridge, at(TOP + 3.6), ROOF);
  b.prism(BODY, DEEP, at(TOP)); b.prism(corners([MID.u0, 0, MID.u1, 4]), DEEP, at(MID.top));
  return { kit: b, x: f.x, z: f.z, turn: f.turn };
}
