import type { Cell, Face } from '../../landmarks/builder';
import { PLAIN, walls, type Plan } from '../../jernbanetorget/kit';
import { WINDOW } from '../stortorvet/textures';
import { Landmark, SIGN } from './kit';
import { NEUF } from './plan';

/**
 * Chateau Neuf, the students' house: a square block of raw concrete 39 m wide with fields of red tiles high up, rows of windows and glass bricks
 * below, and a stair tower standing out from each of two sides. The outline is OpenStreetMap's and the heights the survey's; the front is
 * from photographs, and the other three sides are taken to be like it, without the canopy and the awnings.
 */
const G = NEUF.ground, TOP = 76.5, W = 38.7, D = 38.6, CONCRETE = '#a9a598', WARM = '#b1ac9e', JOINT = '#7d7a70', RED = ['#a4503f', '#97463a', '#b05c49', '#8c4336', '#a95744'], GROUT = '#6d4a40', AWNING = '#d8492c', CANOPY = '#a8503f', FRAME = '#3a3f42';
const PANE: Cell = [0.65, 0.775, 0.73, 0.9];
/** The two towers: which side they stand on, from where to where along it, how far out, and how high. */
const TOWERS = [{ side: 0, x0: 6.4, x1: 13.3, out: 4.8, top: 84.4 }, { side: 1, x0: 6.4, x1: 13.2, out: 3.6, top: 82.5 }] as const;

export function neuf(): Landmark {
  const m = new Landmark(), p: Plan = [[0, 0], [W, 0], [W, D], [0, D]], sides = walls(p);
  sides.forEach((f, i) => side(m, f, i));
  m.cap(p, TOP - 0.35, '#77766f'); m.belt(p, TOP - 0.1, TOP + 0.06, 0.1, '#8f938f');
  for (const [u, v, a, b, h] of [[12, 14, 7, 5, 1.8], [25, 22, 5, 8, 1.6], [17, 30, 4, 3, 1.2]]) m.box('stone', [u, v, u + a, v + b], TOP - 0.4, TOP + h, '#8d8b83');
  for (const t of TOWERS) tower(m, sides[t.side], t);
  m.prism(p, G - 1, TOP);
  return m;
}

/** Heights over the ground: glass bricks, two rows of windows, tiles. */
const ROWS = { bricks: [3.9, 6.1], lower: [6.9, 9.2], upper: [10.2, 12.6], tiles: [13.6, 20] } as const;

function side(m: Landmark, f: Face, i: number): void {
  const front = i === 0, stand = TOWERS.find((t) => t.side === i), y = (h: number): number => G + h;
  m.panel('stone', f, 0, f.len, G - 1.5, TOP, 0, CONCRETE, 1, PLAIN);
  // What the shuttering left: a joint at every floor.
  for (const h of [3.7, 6.5, 9.7, 13.1, 20.4]) m.panel('stone', f, 0, f.len, y(h), y(h + 0.05), 0.02, JOINT, 1, PLAIN);
  /** Fields between the piers: a narrow one left of the tower, and three wide ones. */
  const fields: [number, number][] = stand ? [[1.1, stand.x0 - 0.5], [stand.x1 + 0.4, 25.6], [26.4, f.len - 0.9]] : [[1.1, 12.4], [13.2, 25.5], [26.3, f.len - 0.9]];
  fields.forEach(([a, b], k) => {
    const narrow = stand !== undefined && k === 0;
    tiles(m, f, a, b, y(ROWS.tiles[0]), y(ROWS.tiles[1]));
    if (narrow) { for (const r of [ROWS.bricks, ROWS.lower, ROWS.upper]) tiles(m, f, a, b, y(r[0]), y(r[1])); m.panel('glass', f, a, b, y(0.6), y(3.1), 0.03, '#ffffff', 0.9, WINDOW.white); return; }
    for (const r of [ROWS.lower, ROWS.upper]) {
      const n = Math.round((b - a) / 3), w = (b - a) / n;
      m.bar(f, a, b, y(r[0]) - 0.12, y(r[0]), 0, 0.14, WARM); m.panel('stone', f, a, b, y(r[0]), y(r[1]), 0.02, FRAME, 1, PLAIN);
      for (let j = 0; j < n; j++) { m.panel('glass', f, a + j * w + 0.07, a + (j + 1) * w - 0.07, y(r[0]) + 0.08, y(r[1]) - 0.85, 0.05, '#ffffff', 0.9 + 0.1 * ((j * 7 + i) % 3) / 2, PANE); m.panel('glass', f, a + j * w + 0.07, a + (j + 1) * w - 0.07, y(r[1]) - 0.75, y(r[1]) - 0.08, 0.05, '#ffffff', 0.85, PANE); }
      if (front && r === ROWS.upper) for (let j = 0; j < n; j++) { // awnings, out over the windows
        const x0 = a + j * w + 0.05, x1 = a + (j + 1) * w - 0.05, h = y(r[1]) + 0.1, l = h - 1.15;
        m.quad('stone', m.at(f, x0, l, 1.15), m.at(f, x1, l, 1.15), m.at(f, x1, h, 0.08), m.at(f, x0, h, 0.08), AWNING, PLAIN, 0.96 + 0.06 * (j % 2)); m.quad('stone', m.at(f, x0, l - 0.2, 1.15), m.at(f, x1, l - 0.2, 1.15), m.at(f, x1, l, 1.15), m.at(f, x0, l, 1.15), AWNING, PLAIN, 0.85);
      }
    }
    const g = Math.max(1, Math.round((b - a) / 1.3)), w = (b - a) / g;
    for (let j = 0; j < g; j++) m.panel('glass', f, a + j * w, a + (j + 1) * w, y(ROWS.bricks[0]), y(ROWS.bricks[1]), 0.03, '#d7dcd8', 0.95, WINDOW.white);
    // The ground floor: dark, with glass; on the front the doors, under the canopy.
    m.panel('stone', f, a, b, G - 0.5, y(3.3), 0.03, '#4a3d35', 1, PLAIN);
    for (let j = 0; j < g; j++) { const door = front && k === 1 && j < 5; m.panel('glass', f, a + j * w + 0.08, a + (j + 1) * w - 0.08, y(door ? 0.05 : 0.9), y(door ? 2.4 : 2.9), 0.06, '#ffffff', 0.9, door ? PANE : WINDOW.white); }
    for (const x of [(a + b) / 2 - 1.1, (a + b) / 2 + 1.1]) vent(m, f, x, y(21.35));
  });
  if (stand) vent(m, f, stand.x0 / 2, y(21.35));
  if (!front || !stand) return;
  m.bar(f, stand.x1, f.len + 0.4, y(3.35), y(3.75), 0, 3.1, CANOPY); m.quad('stone', m.at(f, stand.x1, y(3.3), 3.05), m.at(f, stand.x1, y(3.3), 0), m.at(f, f.len + 0.4, y(3.3), 0), m.at(f, f.len + 0.4, y(3.3), 3.05), '#8f8a7d', PLAIN, 0.8);
  for (let x = stand.x1 + 1; x < f.len; x += 4.1) m.rod(m.at(f, x, y(3.75), 2.7), m.at(f, x + 0.9, y(6.4), 0.05), 0.06, '#7f8f98'); // what holds the canopy
  for (const x of [20.5, 27.5, 34.5]) m.bar(f, x - 0.16, x + 0.16, G - 0.5, y(3.35), 2.4, 2.72, '#6f5a4e');
}

/** A field of large square tiles, no two quite the same red. */
function tiles(m: Landmark, f: Face, x0: number, x1: number, y0: number, y1: number): void {
  m.panel('stone', f, x0, x1, y0, y1, 0.02, GROUT, 1, PLAIN);
  const n = Math.max(1, Math.round((x1 - x0) / 0.8)), k = Math.max(1, Math.round((y1 - y0) / 0.8)), w = (x1 - x0) / n, h = (y1 - y0) / k;
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) m.panel('stone', f, x0 + i * w + 0.035, x0 + (i + 1) * w - 0.035, y0 + j * h + 0.035, y0 + (j + 1) * h - 0.035, 0.05, RED[(i * 7 + j * 13 + ((i * j) % 5)) % 5], 0.96 + 0.08 * (((i * 3 + j * 5) % 7) / 6), PLAIN);
}

/** A round opening with slats, high on the wall. */
function vent(m: Landmark, f: Face, x: number, y: number): void {
  const ring = (r: number): [number, number][] => Array.from({ length: 14 }, (_, i) => [x + Math.cos((i / 14) * Math.PI * 2) * r, y + Math.sin((i / 14) * Math.PI * 2) * r]);
  m.shape('stone', f, ring(0.62), 0.03, '#c0bbad'); m.shape('stone', f, ring(0.52), 0.05, '#2b2d2e'); for (const d of [-0.28, 0, 0.28]) m.panel('stone', f, x - 0.4, x + 0.4, y + d - 0.05, y + d + 0.05, 0.07, '#8f9294', 1, PLAIN);
}

function tower(m: Landmark, f: Face, t: (typeof TOWERS)[number]): void {
  const c = (x: number, o: number): [number, number] => { const q = m.at(f, x, 0, o); return [q[0], q[2]]; }, p: Plan = [c(t.x0, t.out), c(t.x1, t.out), c(t.x1, -2), c(t.x0, -2)], w = walls(p), g = w[0], mid = g.len / 2;
  w.forEach((q, i) => {
    m.panel('stone', q, 0, q.len, G - 1.5, t.top, 0, WARM, [1, 0.97, 1, 0.97][i], PLAIN);
    for (let h = G + 3.4; h < t.top - 1; h += 3.35) m.panel('stone', q, 0, q.len, h, h + 0.06, 0.02, JOINT, 1, PLAIN);
    for (let x = 1.75; x < q.len - 0.5; x += 1.75) m.panel('stone', q, x, x + 0.03, G, t.top, 0.015, JOINT, 1.12, PLAIN);
  });
  m.cap(p, t.top, '#77766f'); m.belt(p, t.top - 0.12, t.top, 0.06, '#6d7172');
  for (let h = G + 0.6; h < TOP - 0.8; h += 1.1) m.panel('glass', g, g.len * 0.32, g.len * 0.32 + 0.24, h, h + 1.02, 0.03, '#ffffff', 0.9, PANE); // a slit of glass up the stairs
  for (const q of [w[1], w[3]]) m.panel('glass', q, 1, q.len - 2.2, t.top - 4.1, t.top - 2.5, 0.03, '#30363b', 1, PANE);
  m.prism(p, G - 1, t.top);
  if (t.side) return;
  m.panel('decal', g, mid - 2.9, mid + 2.9, t.top - 2.5, t.top - 1.35, 0.3, '#ffffff', 1, SIGN.neuf); m.bar(g, mid - 2.7, mid + 2.7, t.top - 3.4, t.top - 3.3, 0.05, 0.2, '#e8e8e4');
}
