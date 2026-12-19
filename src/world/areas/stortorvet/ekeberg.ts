import type { Point } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Model, type P2 } from './kit';
import { WINDOW } from './textures';

/** One light of the window band, for the narrow facets of the round corner. */
const PANE: typeof WINDOW.band = [WINDOW.band[0], WINDOW.band[1], WINDOW.band[0] + (WINDOW.band[2] - WINDOW.band[0]) / 3, WINDOW.band[3]];

/**
 * Ekebergrestauranten (Lars Backer, 1929): white functionalism on the hillside, two floors of long windows towards the fjord and a
 * taller entrance tower with a rounded corner in the north. Frame from the OSM footprint: v = 0 is the entrance front, u = 19.8
 * the side towards the city. Heights are measured off photographs. The slope is steep, so the terraces stand on deep walls.
 */
export function ekeberg(): Model {
  const m = new Model(true), G = 85, DEEP = 74, WHITE = '#fdfdf9', GREY = '#b9bcbb', ROOF = '#8b8e8f';
  const upper = G + 3.7, eaves = G + 7.6;
  const house: Plan = [[6, 2.9], [19.7, 2.9], [19.8, 34.5], [0.4, 34.5], [0.2, 9], [6, 9]];
  const band = (x0: number, x1: number, y0: number, y1: number, w: number, post = 0.28, cell = WINDOW.band) => { const n = Math.max(1, Math.round((x1 - x0) / w)), s = (x1 - x0) / n; return m.row(Array.from({ length: n }, (_, i) => x0 + (i + 0.5) * s), s - post, y0, y1, cell, false, 0.16); };
  walls(house).forEach((f, i) => {
    const long = i === 1, back = i === 3 || i === 4, a = long || i === 2 ? 0.7 : i === 0 ? 4.4 : 2, b = f.len - 0.7;
    const open = f.len < 8 ? [] : back ? [...band(a, b, upper + 1, upper + 2.2, 2.6), ...band(a + 12, b, G + 2, G + 3, 2.6)] : [...band(a, b, upper + 0.75, eaves - 0.55, 2.7), ...band(i === 0 ? a : 1.5, b - 1, G + 1, G + 2.9, 2.7)];
    m.wall('stone', f, 0, f.len, DEEP, eaves, WHITE, open);
    if (f.len > 8) { m.slab('stone', f, 0.4, f.len - 0.4, upper + 0.6, upper + 0.74, 0, 0.12, WHITE); m.slab('stone', f, 0.4, f.len - 0.4, eaves - 0.5, eaves - 0.4, 0, 0.12, GREY); }
  });
  // Thin roof that reaches well out over the windows.
  const lid = grow(house, 0.75); m.cap(lid, eaves + 0.28, ROOF); m.cap([...lid].reverse(), eaves, WHITE, 0.75, 'stone'); for (const f of walls(lid)) m.panel('stone', f, 0, f.len, eaves, eaves + 0.28, 0, WHITE);
  m.crate('stone', face([7, 14], [9, 14]), 0, 2, eaves, eaves + 2.1, -1.6, 0, WHITE);

  // Entrance tower, rounded towards the drive, with a curved band of windows and a canopy.
  const r = 3.6, top = G + 11.6, corner: Plan = Array.from({ length: 9 }, (_, i): P2 => { const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2); return [8.8 - r + Math.cos(a) * r, r + Math.sin(a) * r]; }), T: Plan = [[0.6, 0], ...corner, [8.8, 9.2], [0.6, 9.2]];
  walls(T).forEach((f, i) => {
    const curve = i > 0 && i < 9, flat = i === 0 || i === 9;
    m.wall('stone', f, 0, f.len, DEEP, top, WHITE, curve ? band(0, f.len, upper + 0.6, upper + 2.5, 1, 0.02, PANE) : flat && f.len > 3 ? [...band(i ? 1 : 1.2, i ? 3 : f.len - 0.2, upper + 0.6, upper + 2.5, 2), ...(i ? [] : m.row([2.6], 1.9, G, G + 2.5, WINDOW.band))] : []);
    m.slab('stone', f, 0, f.len, top - 0.12, top + 0.1, 0, 0.1, GREY);
  });
  m.cap(T, top - 0.5, ROOF); for (const f of walls(T)) m.panel('stone', { ...f, u: f.u + f.du * f.len, v: f.v + f.dv * f.len, du: -f.du, dv: -f.dv }, 0, f.len, top - 0.5, top + 0.1, -0.02, WHITE, 0.9);
  const hood = grow([[1.4, -1.8], [5.2, -1.8], [7.6, -0.9], [9.4, 1], [9.4, 3], [1.4, 3]], 0.2); m.cap(hood, G + 3.25, ROOF); m.cap([...hood].reverse(), G + 3, WHITE, 0.8, 'stone'); for (const f of walls(hood)) m.panel('stone', f, 0, f.len, G + 3, G + 3.25, 0, WHITE);
  for (let i = 0; i < 3; i++) m.crate('stone', face([1 - i * 0.2, -1.4], [8 + i * 0.2, -1.4]), 0, 7 + i * 0.4, DEEP, G - 0.05 - i * 0.16, -2, i * 0.35, '#aaa9a5');
  m.crate('stone', face([0.9, 5], [1.9, 5]), 0, 1, top, top + 1.1, -1.5, 0, WHITE); m.post(3, 3, top, top + 6.5, 0.06, '#dfe2e2', 5);

  // Terraces along the side towards the city and at the south end, behind white parapets.
  const p: Plan = [[19.8, 4], [24.6, 4], [24.6, 41.5], [2, 41.5], [2, 34.5], [19.8, 34.5]], y = G - 0.1;
  m.cap(p, y, '#b4aca0');
  walls(p).slice(0, 4).forEach((f) => { m.panel('stone', f, 0, f.len, DEEP, y + 0.95, 0, WHITE, 0.97); m.slab('stone', f, 0, f.len, y + 0.85, y + 0.98, -0.2, 0.06, WHITE); m.panel('stone', { ...f, u: f.u + f.du * f.len, v: f.v + f.dv * f.len, du: -f.du, dv: -f.dv }, 0, f.len, y, y + 0.9, 0.2, WHITE, 0.9); });
  for (const v of [9, 16, 23, 30]) { const q: Point = [22.4, y, v]; m.post(q[0], q[2], y, y + 2.5, 0.04, '#8d8f90', 4); m.spire(grow([[21, v - 1.4], [23.8, v - 1.4], [23.8, v + 1.4], [21, v + 1.4]], 0), y + 2.2, y + 2.8, '#e9dcc0'); m.crate('stone', face([21.8, v], [23, v]), 0, 1.2, y, y + 0.72, -0.5, 0.5, '#7d6a55'); }
  m.block([0.4, 2.9, 19.8, 34.5], DEEP, eaves); m.block([0.6, 0, 8.8, 9.2], DEEP, top); m.block([19.8, 4, 24.6, 41.5], DEEP, G);
  return m;
}
