import type { Face } from '../../landmarks/builder';
import { face, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { LAMBERTSETER } from './plan';
import { PANE } from './textures';

const BRICK = '#ffcdb8', ZINC = '#4d5458', SEAM = '#6a7276', EDGE = '#5b5f60', CONCRETE = '#b4afa6', DARK = '#2e3032', WOOD = '#8a5a3c', ROOF = '#77777a';

/**
 * Lambertseter kirke (Harald Hille, 1966), beside the metro: boxes of red brick with slanted sides that climb towards the middle, bands of dark zinc
 * along the tops of the highest, hardly a window, and a bell tower that stands by itself, two slabs of brick with a gap between them that is held by
 * beams of concrete.
 */
export function lambertseter(): Church {
  const m = new Church(), G = LAMBERTSETER.ground, H = (h: number): number => G + h, DEEP = G - 4;

  /** One box with a flat roof. `zinc`: the sides whose top has the band, and how far down it goes. */
  const box = (p: Plan, y: number, zinc: readonly number[] = [], band = 1.5, k = 1): Face[] => { m.prism(p, DEEP, H(y)); return walls(p).map((f, i) => {
    const metal = zinc.includes(i), top = H(metal ? y - band : y); m.panel('brick', f, 0, f.len, DEEP, top, 0, BRICK, k);
    if (metal) {
      m.slab('stone', f, 0, f.len, top, H(y), -0.1, 0.1, ZINC); const n = Math.max(1, Math.round(f.len / 0.55));
      for (let j = 0; j <= n; j++) { const x = (j / n) * f.len; m.slab('stone', f, x - 0.025, x + 0.025, top, H(y), 0.1, 0.15, SEAM, 1, false); }
    }
    m.slab('stone', f, -0.05, f.len + 0.05, H(y), H(y + 0.12), -0.3, metal ? 0.17 : 0.06, EDGE); if (i === 0) m.cap(p, H(y), ROOF);
    return f;
  }); };
  /** A low window in a frame of concrete. */
  const window = (f: Face, x: number, w: number, y: number, h: number): void => { m.slab('stone', f, x - w / 2 - 0.12, x + w / 2 + 0.12, H(y - 0.12), H(y + h + 0.12), 0, 0.05, CONCRETE); m.panel('glass', f, x - w / 2, x + w / 2, H(y), H(y + h), 0.07, '#ffffff', 0.9, PANE.one); };

  // The church itself, highest in the middle: its sides step in towards the south and the north.
  box([[-8.6, -12.2], [-6.9, -13.19], [-6.7, -14.05], [-5.2, -13.95], [-5.1, -13.1], [-0.1, -13], [0.16, -14.5], [2.4, -14.1], [2.6, -13], [3.9, -12.5], [4.4, -6], [4.6, 0], [3.9, 3.5], [2.6, 9.4], [-5.1, 9.6], [-5.3, 8.6], [-8.4, 8.2]], 12.55, [9, 10, 11, 12, 13], 1.7);
  box([[2, -13], [8.41, -12.7], [8.41, -11.85], [9, -11.5], [9.25, -8], [8.95, -1], [8.2, 3], [6.6, 9.3], [2, 9.3]], 10.65, [0, 1, 2, 3, 4, 5, 6], 1.5, 0.97);
  box([[-11, -5], [-9.5, -11.9], [-9.26, -13.05], [-6.9, -13.1], [-6, 0], [-6, 8.6], [-11.2, 8.2]], 10.75, [], 0, 0.97);
  const south = box([[-13.28, -2.21], [-11.26, -12.02], [-9.4, -11.9], [-8, -10], [-8, 8], [-13.05, 7.6]], 8.85);
  // Lower parts in the nooks of the east side, and the rooms along the way in.
  box([[-5.6, -14], [0.4, -13.7], [0.4, -12], [-5.6, -12]], 7, [], 0, 0.95); box([[2, -14.15], [8.41, -13.03], [8.41, -11.8], [2, -11.8]], 5.95, [], 0, 0.95);
  box([[7, -11.9], [8.41, -11.9], [10.93, -11.23], [10.78, -9.61], [12.54, -9.23], [12.65, -1.92], [11.41, 4.6], [10.6, 9.7], [5, 9.7]], 5.25);
  const porch = box([[11.3, 4.37], [17.35, 5.48], [16.62, 9.79], [10.47, 9.74], [10, 7]], 6.15);
  // The parish rooms to the west, a storey lower down the hill, and their two taller corners against the church.
  const rooms = box([[-4.8, 9], [10.47, 9], [8.91, 18.3], [-4.8, 18.3]], 5.3), wing = box([[-22.25, 7.82], [-4.5, 7.9], [-4.75, 20.87], [-14.26, 20.85], [-23.27, 19.07]], 6.95);
  box([[-5.4, 9.2], [0, 9.2], [0, 10.5], [-5.4, 10.5]], 9.05); box([[0, 9.2], [6.2, 9.2], [6.2, 10.5], [0, 10.5]], 8); box([[2.9, 13.8], [5.4, 13.8], [5.4, 16.4], [2.9, 16.4]], 6.6, [0, 1, 2, 3], 1.1);

  // West side: a few windows high up, a strip of them over the ground, and the way in under a balcony where the two parts meet.
  const w = rooms[2]; window(w, 1.6, 1.3, 2.9, 0.9); for (const x of [6.4, 7.8, 9]) window(w, x, 0.95, 2.7, 0.75); for (let i = 0; i < 6; i++) window(w, 1.6 + i * 1.5, 1.2, -0.5, 0.75);
  const g = face([-1.6, 18.36], [-4.75, 18.36]); m.panel('stone', g, 0, g.len, DEEP, H(5.1), 0, DARK); m.bays(g, 0.1, g.len - 0.1, H(2.2), H(4.9), 1.1, PANE.one, 0.04); m.slab('stone', g, 0, g.len, H(1.3), H(1.75), 0, 1.5, CONCRETE);
  for (const y of [2.25, 2.7]) m.slab('stone', g, 0, g.len, H(y), H(y + 0.06), 1.4, 1.46, DARK); m.bays(g, 0.1, g.len - 0.1, H(-1.6), H(1.1), 1.1, PANE.one, 0.04);
  const s = wing[0]; for (let i = 0; i < 5; i++) window(s, 2.4 + i * 1.6, 1.25, 3.4, 0.9); for (let i = 0; i < 3; i++) window(wing[3], 2 + i * 2.6, 1.3, 2.6, 0.9);
  // North side: the door of the church, set back in wood between the porch and the parish rooms.
  const d = rooms[1]; m.panel('stone', d, 0.9, 5.3, DEEP, H(4.6), 0.05, WOOD); m.panel('glass', d, 1.7, 4.5, H(-0.95), H(1.6), 0.09, '#ffffff', 0.8, PANE.one); m.slab('stone', d, 0.8, 5.4, H(4.6), H(4.9), 0, 0.9, CONCRETE);
  window(porch[1], porch[1].len / 2, 0.9, 3.6, 0.7); window(south[5], south[5].len / 2, 0.8, 5.6, 0.7);

  // The bell tower in a frame of its own: `a` along it from the south, `b` across it from the west.
  const at = (a: number, b: number): [number, number] => [24.79 + a * 0.984 + b * 0.178, -3.21 + a * 0.181 - b * 0.985], bit = (a0: number, a1: number, b0: number, b1: number): Plan => [at(a0, b1), at(a1, b1), at(a1, b0), at(a0, b0)];
  const block = (p: Plan, y: number): void => { m.prism(p, DEEP, H(y)); for (const f of walls(p)) { m.panel('brick', f, 0, f.len, DEEP, H(y), 0, BRICK); m.slab('stone', f, -0.04, f.len + 0.04, H(y), H(y + 0.1), -0.3, 0.05, EDGE); } m.cap(p, H(y), ROOF); };
  for (const [a0, a1, end] of [[0, 2.2, -0.55], [3.1, 5.33, 5.88]]) { block(bit(a0, a1, 0, 3.31), 11.7); block(end < 0 ? bit(end, 0.1, 0.3, 3) : bit(5.2, end, 0.3, 3), 9); }
  for (const [y, h] of [[11.2, 0.4], [8.5, 0.45]]) { const p = bit(2.1, 3.2, 0.35, 2.95); for (const f of walls(p)) m.panel('stone', f, 0, f.len, H(y), H(y + h), 0, CONCRETE); m.cap(p, H(y + h), CONCRETE); m.cap([...p].reverse(), H(y), CONCRETE, 0.6); }
  for (const b of [0.6, 2.7]) for (const y of [9.4, 9.9]) { const f = face(at(2.2, b), at(3.1, b)); m.slab('stone', f, 0, f.len, H(y), H(y + 0.06), -0.03, 0.03, CONCRETE); }
  const cross = face(at(3.3, 2.9), at(3.3, 0.9)); m.slab('stone', cross, 0.95, 1.05, H(11.7), H(13.9), -0.05, 0.05, DARK); m.slab('stone', cross, 0.55, 1.45, H(13.05), H(13.15), -0.05, 0.05, DARK);

  // The wall that shuts the yard between the church and the tower.
  for (const [p, y] of [[[[12.4, -3.75], [18.3, -3.55], [18.3, -3.2], [12.4, -3.4]], 3.1], [[[18.2, -3.95], [25.2, -3.75], [25.2, -3.4], [18.2, -3.6]], 2.1]] as [Plan, number][]) block(p, y);
  return m;
}
