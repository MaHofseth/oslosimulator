import type { Cell, Face, Spot } from '../../landmarks/builder';
import { PLAIN, face, type Plan } from '../../jernbanetorget/kit';
import type { Model } from '../stortorvet/kit';
import { WINDOW } from './textures';

export const WHITE = '#efece4', RED = '#9a3329', TILE = '#e0673a', STONE = '#8e8b85', SOOT = '#7a3a2c';

/** A window on a wall of boards: the glass, the four pieces of its casing and a sill. */
export function light(m: Model, f: Face, x: number, y0: number, w: number, h: number, cell: Cell = WINDOW.cottage, trim = WHITE, k = 0.13): void {
  m.panel('glass', f, x - w / 2, x + w / 2, y0, y0 + h, 0.025, '#ffffff', 1, cell);
  for (const s of [-1, 1]) m.slab('stone', f, x + s * (w / 2 + k / 2) - k / 2, x + s * (w / 2 + k / 2) + k / 2, y0 - 0.03, y0 + h, 0, 0.07, trim, 1, false);
  m.slab('stone', f, x - w / 2 - k - 0.04, x + w / 2 + k + 0.04, y0 + h, y0 + h + k + 0.03, 0, 0.09, trim);
  m.slab('stone', f, x - w / 2 - k - 0.04, x + w / 2 + k + 0.04, y0 - k, y0 - 0.02, 0, 0.12, trim);
}

/** A house of upright boards with a saddle roof of tiles over a rectangle, its ridge along u or v, on a foot of stone down to `foot`. */
export interface Cottage { rect: [u0: number, v0: number, u1: number, v1: number]; along: 'u' | 'v'; foot: number; floor: number; eaves: number; ridge: number; over: number; paint?: string }
export function cottage(m: Model, c: Cottage): { walls: Face[]; /** The two walls under the gables. */ gables: [Face, Face] } {
  const [u0, v0, u1, v1] = c.rect, p: Plan = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], walls = p.map((a, i) => face(a, p[(i + 1) % 4])), paint = c.paint ?? RED, along = c.along === 'v';
  for (const f of walls) {
    m.panel('stone', f, -0.06, f.len + 0.06, c.foot, c.floor, 0.06, STONE);
    m.panel('brick', f, 0, f.len, c.floor, c.eaves, 0, paint);
    m.slab('stone', f, -0.02, f.len + 0.02, c.floor - 0.02, c.floor + 0.16, 0, 0.08, WHITE, 0.96);
    for (const x of [0, f.len]) m.slab('stone', f, x - (x ? 0.17 : 0), x + (x ? 0 : 0.17), c.floor + 0.16, c.eaves + 0.05, 0, 0.05, WHITE, 1, false);
  }
  const gables: [Face, Face] = along ? [walls[0], walls[2]] : [walls[1], walls[3]], half = gables[0].len / 2, pitch = (c.ridge - c.eaves) / half, o = c.over, low = c.eaves - o * pitch;
  for (const f of gables) {
    m.shape('brick', f, [[0, c.eaves], [f.len, c.eaves], [half, c.ridge]], 0, paint);
    const board = (a: Spot, b: Spot): void => m.rake('stone', f, a, b, 0.24, o - 0.05, o + 0.02, WHITE);
    board([-o, low - 0.06], [half, c.ridge - 0.06]); board([half, c.ridge - 0.06], [f.len + o, low - 0.06]); // just under the tiles, or the picture flickers between them
  }
  // Two planes of tiles with their undersides, and a gutter along each.
  const mid = along ? (u0 + u1) / 2 : (v0 + v1) / 2, t = 0.2;
  const plane = (side: -1 | 1): void => {
    const e = (along ? (side < 0 ? u0 : u1) : side < 0 ? v0 : v1) + side * o, a = (along ? v0 : u0) - o, b = (along ? v1 : u1) + o;
    const at = (cross: number, y: number, run: number): [number, number, number] => (along ? [cross, y, run] : [run, y, cross]);
    const flip = along === (side < 0), [s, n] = flip ? [b, a] : [a, b];
    m.slope(at(e, low + t, s), at(e, low + t, n), at(mid, c.ridge + t, n), at(mid, c.ridge + t, s), TILE);
    m.quad('stone', at(e, low, n), at(e, low, s), at(mid, c.ridge, s), at(mid, c.ridge, n), WHITE, PLAIN, 0.72);
    m.quad('stone', at(e, low, s), at(e, low, n), at(e, low + t, n), at(e, low + t, s), WHITE, PLAIN);
    for (const [q, w] of [[a, side], [b, -side]] as const) { const x = at(e, low, q), y = at(mid, c.ridge, q), z = at(mid, c.ridge + t, q), v = at(e, low + t, q); if (w > 0 === along) m.quad('stone', x, y, z, v, WHITE, PLAIN); else m.quad('stone', y, x, v, z, WHITE, PLAIN); }
  };
  plane(-1); plane(1);
  return { walls, gables };
}

/** A chimney of brick with its cap. */
export function chimney(m: Model, u: number, v: number, y0: number, y1: number, r = 0.42, css = SOOT): void {
  m.box('stone', [u - r, v - r, u + r, v + r], y0, y1 - 0.24, css, 1, false); m.box('stone', [u - r - 0.08, v - r - 0.08, u + r + 0.08, v + r + 0.08], y1 - 0.24, y1 - 0.1, css, 0.9); m.box('stone', [u - r * 0.6, v - r * 0.6, u + r * 0.6, v + r * 0.6], y1 - 0.1, y1, '#4a4644', 1, false);
}
