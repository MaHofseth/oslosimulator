/**
 * The roof over the platform into town at Mortensrud, 120 m of it, where the buses stop on the other side: beams of glued timber on two rows
 * of steel posts, hanging like a rope between its ends, and along the middle a vault of glass in a net of steel that bulges the other way.
 * Under its ends are the stairs (decks, plan.ts), and along the road of the buses and behind the other platform walls of brick.
 */
import type { Point } from '../../landmarks/builder';
import { face } from '../../jernbanetorget/kit';
import { CONCRETE, DARK, Station } from './kit';
import { SIGN } from './pictures';
import { MORTENSRUD } from './plan';

/** The top of the timber roof by the laser, from the north end every 4 m, and that of the glass where it is over it. */
const SAG = [159.1, 159.06, 158.67, 158.28, 157.72, 157.2, 156.7, 156.32, 155.9, 155.57, 155.35, 155.21, 155.05, 154.95, 154.92, 154.91, 154.93, 154.95, 155.05, 155.18, 155.35, 155.57, 155.88, 156.21, 156.61, 157.01, 157.33, 157.58, 157.83, 158.03, 158.1];
export const HALF = { u: 60, v: 4.1 } as const, POSTS = { v: 2.3, n: 16 } as const, GLASS = { u: 38, v: 1.75 } as const;
export const sag = (u: number): number => { const t = Math.min(29.999, Math.max(0, (u + 60) / 4)), i = Math.floor(t), k = t - i; return SAG[i] + (SAG[i + 1] - SAG[i]) * k; };
/** How far the glass stands over the timber: nothing at its ends. */
export const bulge = (u: number): number => Math.max(0, 156.45 + 0.62 * (u / GLASS.u) ** 2 - sag(u) + 0.1);
const WOOD = ['#c08a50', '#b98149', '#c49257'], BOARD = '#a5733f', STEEL = '#737b7e', SHEET = '#8b9294', WHITE = '#ffffff';

/** The walls of brick: how far they lie from the middle, and how high they are, by the laser, as [u, top]. Their feet are at `foot`. */
export const WALLS = [
  { v: -17.6, foot: 149.9, top: [[-59, 151.7], [-48, 152.4], [-36, 152.9], [-24, 153], [-12, 153.2], [0, 153.5], [12, 153.6], [24, 152.9], [32, 152.6]], side: 1 },
  { v: 17.75, foot: 150.5, top: [[14, 151.4], [18, 152], [24, 152.4], [30, 152.9], [36, 153.2], [42, 153.7], [48, 154.2], [53, 154.6]], side: -1 },
  { v: 21.7, foot: 151.3, top: [[-2, 155.4], [12, 155.4], [24, 155.4], [36, 155.5], [53, 155.5]], side: -1 },
] as const;

export function mortensrud(): Station {
  const m = new Station(), G = MORTENSRUD.ground, step = 2, n = (HALF.u * 2) / step, at = (k: number): number => -HALF.u + k * step;
  const covered = (u: number): boolean => Math.abs(u) < GLASS.u;
  // Sheets of metal above, boards below, and a folded edge along them; where the glass is, only to either side of it.
  for (let k = 0; k < n; k++) {
    const a = at(k), b = at(k + 1), ya = sag(a), yb = sag(b), open = covered((a + b) / 2);
    for (const [v0, v1] of open ? [[-HALF.v, -GLASS.v], [GLASS.v, HALF.v]] : [[-HALF.v, HALF.v]]) {
      m.slope([a, ya, v1], [b, yb, v1], [b, yb, v0], [a, ya, v0], SHEET, 1);
      m.quad('stone', [a, ya - 0.12, v0], [b, yb - 0.12, v0], [b, yb - 0.12, v1], [a, ya - 0.12, v1], BOARD, [0, 0, 1, 1], 0.86 + 0.08 * (k % 2));
    }
    for (const v of [-HALF.v, HALF.v]) for (const [y0, y1, css] of [[-0.16, 0.03, '#5f676a']] as const) m.quad('stone', [a, ya + y0, v], [b, yb + y0, v], [b, yb + y1, v], [a, ya + y1, v], css, [0, 0, 1, 1]);
    // The two beams along it on the posts, each of one piece as deep as an arm is long.
    for (const [r, v] of [-POSTS.v, POSTS.v].entries()) for (const [s, w] of [[-1, v - 0.11], [1, v + 0.11]]) m.quad('stone', [a, ya - 0.98, w], [b, yb - 0.98, w], [b, yb - 0.42, w], [a, ya - 0.42, w], WOOD[r], [0, 0, 1, 1], s > 0 ? 1 : 0.94);
    for (const v of [-POSTS.v, POSTS.v]) m.quad('stone', [a, ya - 0.98, v - 0.11], [b, yb - 0.98, v - 0.11], [b, yb - 0.98, v + 0.11], [a, ya - 0.98, v + 0.11], WOOD[1], [0, 0, 1, 1], 0.7);
  }
  for (const u of [-HALF.u, HALF.u]) m.quad('stone', [u, sag(u) - 0.42, -HALF.v], [u, sag(u) - 0.42, HALF.v], [u, sag(u) + 0.03, HALF.v], [u, sag(u) + 0.03, -HALF.v], '#5f676a', [0, 0, 1, 1]);
  // Rafters across it on the beams, thinner towards their ends.
  const joist = (u: number, v0: number, v1: number, d0: number, d1: number, css: string): void => {
    const y = sag(u) - 0.12, t = 0.06;
    for (const o of [-t, t]) m.quad('stone', [u + o, y - d0, v0], [u + o, y - d1, v1], [u + o, y, v1], [u + o, y, v0], css, [0, 0, 1, 1], o > 0 ? 1 : 0.9);
    m.quad('stone', [u - t, y - d0, v0], [u + t, y - d0, v0], [u + t, y - d1, v1], [u - t, y - d1, v1], css, [0, 0, 1, 1], 0.72); m.quad('stone', [u - t, y - d1, v1], [u + t, y - d1, v1], [u + t, y, v1], [u - t, y, v1], css, [0, 0, 1, 1], 0.95);
  };
  for (let u = -HALF.u + 0.5, i = 0; u < HALF.u; u += 1.24, i++) { const css = WOOD[i % 3], inner = covered(u) ? GLASS.v : 0; for (const k of [-1, 1]) joist(u, inner * k, (HALF.v - 0.12) * k, 0.31, 0.15, css); }
  // The vault: panes from side to side, and pipes across them both ways, that make diamonds.
  const arc = (u: number, t: number): Point => { const g = Math.PI * t; return [u, sag(u) + 0.02 + bulge(u) * Math.sin(g), -GLASS.v * Math.cos(g)]; }, seg = 6, bays = 46, du = (GLASS.u * 2) / bays, un = (i: number): number => -GLASS.u + i * du;
  for (let i = 0; i < bays; i++) for (let j = 0; j < seg; j++) {
    m.pane(arc(un(i), j / seg), arc(un(i + 1), j / seg), arc(un(i + 1), (j + 1) / seg), arc(un(i), (j + 1) / seg));
    const flip = (i + j) % 2 === 0; m.pipe([arc(un(i), (flip ? j : j + 1) / seg), arc(un(i + 1), (flip ? j + 1 : j) / seg)], 0.026, '#c9cfd1', 3);
  }
  for (const t of [0, 1]) for (let i = 0; i < bays; i += 2) m.pipe([arc(un(i), t), arc(un(i + 2), t)], 0.06, SHEET, 4);
  // Posts, with plates of steel that hold the beam between them.
  for (let k = 0; k < POSTS.n; k++) for (const v of [-POSTS.v, POSTS.v]) {
    const u = -HALF.u + 2.4 + (k * (HALF.u * 2 - 4.8)) / (POSTS.n - 1), y = sag(u) - 0.98;
    m.post(u, v, G - 0.3, y + 0.05, 0.1, STEEL, 10); m.post(u, v, G - 0.3, G + 0.03, 0.2, '#8f8f8a', 10); m.block([u - 0.12, v - 0.12, u + 0.12, v + 0.12], G - 0.3, y);
    for (const o of [-0.135, 0.135]) { m.quad('stone', [u - 0.24, y - 0.04, v + o], [u + 0.24, y - 0.04, v + o], [u + 0.24, y + 0.42, v + o], [u - 0.24, y + 0.42, v + o], STEEL, [0, 0, 1, 1]); m.quad('stone', [u - 0.24, y + 0.42, v + o], [u + 0.24, y + 0.42, v + o], [u, y + 0.56, v + o], [u, y + 0.56, v + o], STEEL, [0, 0, 1, 1]); }
    if (k % 2 && Math.abs(u) < 46) { m.box('stone', [u + 2.6, v - 0.08, u + 4.2, v + 0.08], y - 0.05, y, '#fff3d8'); if (v > 0) m.lamps.push([u + 3.4, y - 0.3, 0]); }
  }
  // Under it: names across the platform, panes against the wind, benches, maps, and blue columns where the buses stop.
  for (const u of [-33.6, -3.2, 27.2]) { const y = sag(u) - 1.95; m.box('stone', [u - 0.05, 1, u + 0.05, 3.6], y, y + 0.42, DARK); for (const [f, x] of [[face([u + 0.05, 3.55], [u + 0.05, 1.05]), 1], [face([u - 0.05, 1.05], [u - 0.05, 3.55]), -1]] as const) m.panel('decal', f, 0, f.len, y + 0.01, y + 0.41, 0.012 * Math.abs(x), WHITE, 1, SIGN.name('Mortensrud')); for (const v of [1.2, 3.4]) m.pipe([[u, y + 0.4, v], [u, sag(u) - 0.3, v]], 0.02, STEEL, 4); }
  for (const u of [-28, -12.5, 5, 20.5]) {
    m.box('stone', [u - 2.1, -0.03, u + 2.1, 0.03], G + 0.12, G + 0.2, STEEL); for (const x of [-2.1, 0, 2.1]) m.box('stone', [u + x - 0.03, -0.03, u + x + 0.03, 0.03], G - 0.05, G + 2.15, STEEL); m.box('stone', [u - 2.1, -0.03, u + 2.1, 0.03], G + 2.09, G + 2.15, STEEL);
    for (const x of [-2.05, 0.05]) m.pane([u + x, G + 0.22, 0], [u + x + 2, G + 0.22, 0], [u + x + 2, G + 2.08, 0], [u + x, G + 2.08, 0]); m.block([u - 2.1, -0.06, u + 2.1, 0.06], G, G + 2.15);
    for (const v of [-0.42, 0.42]) { m.box('stone', [u - 1.5, v - 0.2, u + 1.5, v + 0.2], G + 0.43, G + 0.48, '#a5733f'); for (const x of [-1.2, 1.2]) m.box('stone', [u + x - 0.04, v - 0.16, u + x + 0.04, v + 0.16], G - 0.02, G + 0.43, STEEL); }
  }
  for (const u of [-20, 12.8]) { m.box('stone', [u - 0.75, -0.09, u + 0.75, 0.09], G - 0.05, G + 2.1, '#5e6669'); for (const [i, f] of [face([u - 0.7, -0.09], [u + 0.7, -0.09]), face([u + 0.7, 0.09], [u - 0.7, 0.09])].entries()) m.panel('decal', f, 0.12, 1.28, G + 0.32, G + 2.02, 0.012, WHITE, 1, SIGN.poster[i]); m.block([u - 0.75, -0.1, u + 0.75, 0.1], G, G + 2.1); }
  for (const u of [-38, -24.5, -8, 9, 24, 36]) { m.box('stone', [u - 0.36, -3.62, u + 0.36, -3.5], G - 0.1, G + 2.35, '#2b4f9e'); m.box('stone', [u - 0.3, -3.635, u + 0.3, -3.485], G + 1.1, G + 1.95, '#e9ecec'); m.block([u - 0.36, -3.65, u + 0.36, -3.47], G, G + 2.35); }
  // The walls of brick, with a coping of concrete.
  for (const w of WALLS) for (let i = 1; i < w.top.length; i++) {
    const [u0, y0] = w.top[i - 1], [u1, y1] = w.top[i], low = w.foot - 0.8, t = 0.17;
    for (const v of [w.v - t, w.v + t]) m.quad('brick', [u0, low, v], [u1, low, v], [u1, y1, v], [u0, y0, v], WHITE, [u0 / 2, low / 2, u1 / 2, (y0 + y1) / 4]);
    m.curb([[u0, y0, w.v], [u1, y1, w.v]], 0.02, 0.12, 0.44, CONCRETE); m.block([u0, w.v - t, u1, w.v + t], low, (y0 + y1) / 2);
    if (i === 1 || i === w.top.length - 1) { const [u, y] = i === 1 ? [u0, y0] : [u1, y1]; m.quad('brick', [u, low, w.v - t], [u, low, w.v + t], [u, y, w.v + t], [u, y, w.v - t], WHITE, [0, low / 2, 0.17, y / 2]); }
  }
  return m;
}
