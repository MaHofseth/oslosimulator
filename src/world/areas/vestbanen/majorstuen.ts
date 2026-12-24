import { frame, type Face, type Opening } from '../../landmarks/builder';
import { over } from '../majorstuen/houses';
import { PLAIN, walls, type Plan } from '../../jernbanetorget/kit';
import { corners, Model, type Placed, type Site } from './model';
import { PANE } from './textures';

/*
 * Majorstuhuset over the underground station (1930): a tall red block between two lower yellow wings. The landmark in the
 * map is the wing with the station entrance; the rest is one large building beside it, which world chunks draw as a grey
 * box 21 m high. The red block and the front of the west wing are therefore built around that box. Plan (S), heights (P).
 */
const STREET = 48.4, at = (h: number) => STREET + h, DEEP = 46;
const YELLOW = '#f0cf74', RED = '#e56a4e', STONE = '#8f8b84', COPPER = '#82a596', SLATE = '#3c3d3f';
const WING = 16, BLOCK = 22.6, BOX = 21.15;
const EAST: Plan = [[0.3, 0], [28.5, 0], [28.5, 17.5], [0.3, 17.6]], TALL: Plan = [[-28, -0.25], [0.3, -0.25], [0.3, 17.9], [-28, 17.9]];

/** The foot of a wall from x0 to x1, `off` metres before it: in the ground, but over the metro's two tunnels under the house no lower than their roofs. */
type Foot = (w: Face, x0: number, x1: number, off?: number) => number;

export function majorstuhuset(site: Site): Placed {
  const b = new Model(), f = frame(site.p, 142), door = [9.6, 19.2] as const, c = Math.cos(f.turn), s = Math.sin(f.turn);
  const foot: Foot = (w, x0, x1, off = 0) => {
    const u = w.u + w.du * x0 + w.dv * off, v = w.v + w.dv * x0 - w.du * off;
    return Math.max(DEEP, over({ ...w, u: f.x + u * c - v * s, v: u * s + v * c - f.z, du: w.du * c - w.dv * s, dv: w.du * s + w.dv * c, len: x1 - x0 }));
  };
  for (const [i, w] of walls(EAST).entries()) wing(b, w, WING, foot, i ? undefined : door);
  eaves(b, EAST, WING);
  // Station entrance: an open hall three bays wide behind pillars, under a flat canopy.
  const front = walls(EAST)[0];
  for (let x = door[0]; x < door[1] - 0.1; x += 1.2) b.panel('stone', front, x, x + 1.2, foot(front, x, x + 1.2, -2.6), at(5.9), -2.6, '#2a2725', 1, PLAIN);
  for (let i = 0; i < 3; i++) b.panel('glass', front, door[0] + 0.5 + i * 3, door[0] + 3.1 + i * 3, at(0), at(4.6), -2.5, '#ffffff', 0.9, PANE.shop);
  for (let i = 0; i < 4; i++) b.slab('stone', front, door[0] - 0.3 + i * 3.2, door[0] + 0.3 + i * 3.2, foot(front, door[0] - 0.3 + i * 3.2, door[0] + 0.3 + i * 3.2), at(5.9), -0.5, 0.15, STONE);
  b.slab('stone', front, door[0] - 0.9, door[1] + 0.9, at(5.5), at(5.95), -2.6, 2.1, '#c9c5bb');

  // West wing, as a front as high as the box behind it.
  const west = corners([-48, -0.2, -28, 9]);
  walls(west).forEach((w, i) => { if (i === 0 || i === 3) wing(b, w, BOX, foot); });
  eaves(b, west, BOX);

  // Red block: shops, six rows of seven windows with grey surrounds, and a copper mansard with dormers.
  for (const w of walls(TALL)) {
    const n = Math.round(w.len / 3.9), pad = 1.4, step = (w.len - 2 * pad) / n, open: Opening[] = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) open.push({ x: pad + (i + 0.5) * step, w: 1.5, y0: at(4.9 + k * 2.93), y1: at(6.75 + k * 2.93), depth: 0.18, fill: (i * 5 + k * 3) % 4 === 1 ? PANE.blind : PANE.sash });
    b.wall('stone', w, 0, w.len, at(4.1), at(BLOCK), RED, open);
    for (let i = 0; i < n; i++) b.slab('stone', w, pad + (i + 0.5) * step - 1.05, pad + (i + 0.5) * step + 1.05, at(21.55), at(21.75), 0, 0.12, STONE, 1, false);
    b.slab('stone', w, 0, w.len, at(18.65), at(18.85), 0, 0.12, '#c95a42');
    shops(b, w, 0, w.len, foot);
    b.slab('stone', w, -0.4, w.len + 0.4, at(BLOCK), at(BLOCK + 0.45), -0.4, 0.75, STONE);
  }
  const base = TALL, head: Plan = [[-26.6, 1.2], [-1.1, 1.2], [-1.1, 16.5], [-26.6, 16.5]], Y0 = at(BLOCK + 0.45), Y1 = at(BLOCK + 3.5);
  base.forEach((p, i) => { const j = (i + 1) % 4, q = base[j]; b.quad('stone', [p[0], Y0, p[1]], [q[0], Y0, q[1]], [head[j][0], Y1, head[j][1]], [head[i][0], Y1, head[i][1]], COPPER, PLAIN); });
  for (const w of walls(base)) {
    const n = Math.round(w.len / 3.9), step = (w.len - 2.8) / n;
    for (let i = 0; i < n; i++) { const x = 1.4 + (i + 0.5) * step; b.slab('stone', w, x - 0.85, x + 0.85, Y0, at(BLOCK + 2.6), -1.3, -0.1, COPPER); b.panel('glass', w, x - 0.7, x + 0.7, at(BLOCK + 0.8), at(BLOCK + 2.4), -0.06, '#ffffff', 1, PANE.dormer); }
    for (let x = 1.7; x < w.len - 1.5; x += 1.1) b.rod(b.at(w, x, Y0, 0), b.at(w, x, Y1, -1.4), 0.035, '#6f9484');
  }
  b.cap(head, Y1, '#6f8f82');
  b.belt(head, Y1 - 0.1, Y1 + 0.25, 0.15, COPPER);

  b.prism(EAST, DEEP, at(WING + 1)); b.prism(TALL, DEEP, at(BLOCK + 3));
  return { kit: b, x: f.x, z: f.z, turn: f.turn };
}

/** Yellow front: shops, three rows of windows and a row of small ones under the eaves, stretched to the height given. */
function wing(b: Model, w: Face, height: number, foot: Foot, gap?: readonly [number, number]): void {
  const n = Math.max(1, Math.round(w.len / 3.1)), step = w.len / n, up = (h: number) => at((h * height) / WING), open: Opening[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * step;
    for (const [k, [y0, y1]] of [[5.95, 7.85], [9.1, 11.1], [12.2, 14.1]].entries()) if (k || !gap || x < gap[0] || x > gap[1]) open.push({ x, w: 1.45, y0: up(y0), y1: up(y1), depth: 0.2, fill: (i * 3 + k) % 5 === 2 ? PANE.blind : PANE.sash });
    for (const d of [-0.45, 0.45]) open.push({ x: x + d, w: 0.6, y0: up(14.85), y1: up(15.35), depth: 0.15, fill: PANE.slim });
    b.slab('stone', w, x - 0.95, x + 0.95, up(8.85), up(9.05), 0, 0.12, STONE); b.slab('stone', w, x - 0.95, x + 0.95, up(11.95), up(12.15), 0, 0.12, STONE);
  }
  if (gap) { open.push({ x: (gap[0] + gap[1]) / 2, w: gap[1] - gap[0], y0: at(4.1), y1: at(5.9), depth: 2.6 }); shops(b, w, 0, gap[0], foot); shops(b, w, gap[1], w.len, foot); } else shops(b, w, 0, w.len, foot);
  b.wall('stone', w, 0, w.len, at(4.1), up(WING), YELLOW, open);
  b.slab('stone', w, 0, w.len, up(14.45), up(14.65), 0, 0.14, STONE);
}

function shops(b: Model, w: Face, x0: number, x1: number, foot: Foot): void {
  // The plinth goes down into the ground, piece by piece, where no tunnel is under it.
  const n = Math.max(1, Math.ceil(x1 - x0)), cut = (k: number): number => x0 + ((x1 - x0) * k) / n;
  for (let k = 0, from = 0; k < n; k++) { const low = foot(w, cut(k), cut(k + 1)); if (k + 1 < n && foot(w, cut(k + 1), cut(k + 2)) === low) continue; b.panel('stone', w, cut(from), cut(k + 1), low, at(0.35), 0, '#6f6b66', 1, PLAIN); from = k + 1; }
  b.bays(w, x0, x1, at(0.35), at(4.1), 3.2, PANE.shop, 0);
  b.slab('stone', w, x0, x1, at(4.0), at(4.45), 0, 0.3, '#5c5852');
}

/** Wide eaves and a low dark roof. */
function eaves(b: Model, p: Plan, height: number): void {
  const [[u0, v0], [u1], [, v1]] = p, out = corners([u0 - 0.1, v0 - 0.9, u1 + 0.9, v1 + 0.9]), m = (v0 + v1) / 2;
  b.belt(p, at(height), at(height + 0.3), 0.9, '#4a4744');
  b.slope(out, at(height + 0.3), corners([u0 - 0.1, m - 1, u1 - 6, m + 1]), at(height + 2.4), SLATE); b.cap(corners([u0 - 0.1, m - 1, u1 - 6, m + 1]), at(height + 2.4), SLATE);
}
