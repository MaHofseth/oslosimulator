import { Plot, Tower, type Kit, type Side } from './kit';
import { plant, type Corners } from './barcode';
import { NAME, type Surface } from './surfaces';

/**
 * The two DNB houses that are piles of boxes. Both are built from cells on a grid: `height` gives the storeys standing on
 * each cell, `empty` the holes, `skin` what a cell is clad in. Only faces between full and empty are drawn.
 */
const STOREY = 3.65;
type Skin = { surface: Surface; css?: string; roof: readonly [Surface, string] };
interface Pile { rows: number; cols: number; floors: number; full: (i: number, j: number, f: number) => boolean; skin: (i: number, j: number, f: number, side: Side) => Skin; trim?: string }

function pile(t: Tower, y0: number, o: Pile): void {
  const { length: L, width: W } = t.plot, ds = L / o.rows, dt = W / o.cols, y = (f: number) => (f <= 0 ? 2.5 : y0 + f * STOREY);
  const full = (i: number, j: number, f: number) => f >= 0 && f < o.floors && i >= 0 && j >= 0 && i < o.rows && j < o.cols && o.full(i, j, f);
  const lift = { shift: [0, 4 - y0] as const };
  for (let i = 0; i < o.rows; i++) for (let j = 0; j < o.cols; j++) {
    const s0 = i * ds, s1 = s0 + ds, t0 = j * dt, t1 = t0 + dt;
    for (const [side, di, dj, on, a0, a1] of [['S', -1, 0, s0, t0, t1], ['N', 1, 0, s1, t0, t1], ['W', 0, -1, t0, s0, s1], ['E', 0, 1, t1, s0, s1]] as const) {
      // Floors that look the same are one tall wall.
      for (let f = 0; f < o.floors; f++) {
        if (!full(i, j, f) || full(i + di, j + dj, f)) continue;
        const skin = o.skin(i, j, f, side), from = f;
        while (full(i, j, f + 1) && !full(i + di, j + dj, f + 1) && o.skin(i, j, f + 1, side) === skin) f++;
        t.wall(side, on, a0, a1, y(from), y(f + 1), skin.surface, skin.css, lift);
        if (o.trim && !full(i, j, f + 1)) t.wall(side, on + (side === 'S' || side === 'W' ? -0.06 : 0.06), a0, a1, y(f + 1) - 0.1, y(f + 1) + 0.35, 'plain', o.trim);
      }
    }
    for (let f = 0; f < o.floors; f++) {
      if (!full(i, j, f)) continue;
      if (!full(i, j, f + 1)) t.roof(s0, s1, t0, t1, y(f + 1), ...o.skin(i, j, f, 'S').roof);
      if (f && !full(i, j, f - 1)) t.under(s0, s1, t0, t1, y(f), 'plain', '#8f887c', 0.6);
    }
  }
}

/** DNB middle by MVRDV, 2012: six-metre cubes of brown brick, stepped, hollowed out, with white fins and glass on the terraces, a white line along every edge. */
export function dnbMiddle(kit: Kit, corners: Corners): void {
  const t = new Tower(kit, new Plot(...corners), 4), y0 = 4.6, rows = 16, cols = 5;
  // Storeys per cell; rows from the street northwards, columns from west to east.
  const height = ['AAA97', 'CCCA8', 'EEEB9', 'FFFCA', 'FFFDA', 'EFFDB', 'EFFEC', 'EGFEC', 'EGGFE', 'EGGGE', 'DGGGF', 'DFGGG', 'CFGGG', 'CEFGG', 'BEFFG', 'AEEFG'].map((r) => [...r].map((c) => parseInt(c, 17)));
  // Hollows: row, column, first and last floor.
  const holes = [[4, 0, 5, 7], [5, 0, 5, 6], [8, 0, 8, 10], [9, 0, 8, 9], [10, 4, 12, 14], [12, 0, 4, 6], [13, 0, 4, 6], [2, 0, 1, 2], [3, 0, 1, 2], [0, 3, 0, 1], [0, 4, 0, 1], [7, 4, 7, 9], [8, 4, 7, 8], [12, 4, 10, 11], [4, 4, 3, 4], [10, 4, 1, 3], [11, 4, 1, 3], [15, 4, 7, 8], [15, 3, 7, 7]];
  const brick: Skin = { surface: 'brick', roof: ['plain', '#8d8375'] }, glass: Skin = { surface: 'curtain', css: '#c6dbe6', roof: ['plain', '#8f979b'] }, fins: Skin = { surface: 'fins', roof: ['plain', '#b9bcba'] };
  pile(t, y0, {
    rows, cols, floors: 17, trim: '#e6e4de',
    full: (i, j, f) => f < height[i][j] && !holes.some(([r, c, a, b]) => r === i && c === j && f >= a && f <= b),
    skin: (i, j, f) => {
      if ((i === 1 && j < 4) || (j > 2 && i < 8 && f >= height[i][j] - 2 && i % 2 === 1) || (f >= height[i][j] - 1 && i > 5 && i < 12)) return fins;
      return Math.abs(f - (3 + i * 0.75 - (j === 0 ? 1 : 0))) < 1 && i > 1 ? glass : brick;
    },
  });
  // Where a cube at the corner is missing there is a glass hall behind it.
  t.box(0.9, 7, 18.5, t.plot.width - 1, 2, y0 + STOREY * 2, 'curtain', '#bcd6e2', { sides: 'SE' });
  t.plinth(0, t.plot.length, 0, 16.3, 5.2, '#8b7c68'); t.plinth(12, t.plot.length, 0, t.plot.width, 5.3, '#8b7c68');
  t.wall('S', -0.1, 1, 17, 3.2, 8, 'shop', '#ffffff', { shift: [0, 0.8] });
  t.name(NAME.dnb, 'S', (t.plot.length / rows) * 2, 12.6, y0 + STOREY * 13.1, 5, 2.5);
  plant(t, 52, 66, 9, 20, y0 + STOREY * 16, 2.4, '#8f887c');
  t.bulk(y0 + STOREY * 10, 0, 30); t.bulk(y0 + STOREY * 15, 30, t.plot.length);
}

/** DNB east, "The Carve", by a-lab, 2013: a white stone slab whose ends are cut into terraces of wood, and black glass where more was cut from its side. */
export function carve(kit: Kit, corners: Corners): void {
  const t = new Tower(kit, new Plot(...corners), 4), y0 = 4.8, rows = 20, cols = 4, white = 9;
  // Terraces climb from both ends to the middle; the cut is steeper from the street.
  const height = (i: number) => (i < 4 ? white : Math.min(15, i < 12 ? white + i - 3 : white + Math.floor((rows - i) * 0.85)));
  const pit = (i: number, f: number) => i > 5 && i < 16 && f > 8 && f < 13 && Math.abs(i - 10.5) < [5, 5, 3, 1.6][f - 9];
  const stone: Skin = { surface: 'carve', roof: ['plain', '#dcdad4'] }, wood: Skin = { surface: 'timber', roof: ['plain', '#8a6a52'] }, black: Skin = { surface: 'curtain', css: '#4d565e', roof: ['plain', '#33383c'] };
  pile(t, y0, {
    rows, cols, floors: 15,
    full: (i, j, f) => f < height(i) && !(i > 9 && i < 13 && f < 2 && j < 2) && !(j === 3 && pit(i, f)),
    skin: (i, j, f, side) => {
      if ((j === 2 && pit(i, f)) || (j === 3 && pit(i + (side === 'S' ? -1 : side === 'N' ? 1 : 99), f))) return black;
      return (side === 'S' || side === 'N' ? f >= white : i > 8 && i < 14 && f < 3 && j > 0 && j < 3) ? wood : stone;
    },
  });
  // White frames carry the line of the wall past the first terraces.
  for (let i = 4; i < 9; i++) for (const x of [0, t.plot.width - 0.5]) t.box(i * (t.plot.length / rows), (i + 1) * (t.plot.length / rows), x, x + 0.5, y0 + height(i) * STOREY, y0 + height(i) * STOREY + 1.1, 'plain', '#efeeea', { roof: ['plain', '#efeeea'] });
  for (let i = 4; i < rows; i++) if (i !== 11) { const s = (i + (i < 11 ? 0 : 1)) * (t.plot.length / rows), y = y0 + height(i) * STOREY; t.wall(i < 11 ? 'S' : 'N', s, 0.5, t.plot.width - 0.5, y, y + 1.1, 'plain', '#c9d8dc', { part: 'clear' }); }
  t.plinth(0, t.plot.length, 0, t.plot.width, 5.5, '#dad8d1');
  t.wall('S', -0.1, 1.2, t.plot.width - 1.2, 3.2, 8.2, 'shop', '#ffffff', { shift: [0, 0.8] });
  t.bulk(y0 + white * STOREY);
}
