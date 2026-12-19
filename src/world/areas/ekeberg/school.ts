import { faces, noise, type Face, type Point, type Rect } from '../../landmarks/builder';
import { PLAIN, type Hole } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import type { Site } from './kit';
import { SIGN } from './textures';

type Level = (u: number, v: number) => number;
const WALL = '#97876f', PALE = '#cfc6b2', BASE = '#a29c91', COPPER = '#5f6a62';
/** Height above the sea of the ground floor, the first floor, the roof of the house and of the four towers. */
const G = 61.2, FIRST = 66, STOREY = 3.75, EAVES = FIRST + STOREY * 3 + 1.1, TOWER = EAVES + 4.4;

/**
 * Sjømannsskolen, the former seamen's school on the edge of the hill, by Andreas Bjercke and Georg Eliassen, opened in 1917:
 * four floors round a court between square corner towers. The front looks south over the fjord; u runs from west to east.
 * The tall south-west tower is 90 m above the sea at the top.
 */
export function school(b: Site, y: Level): void {
  const low = (f: Face): number => Math.min(y(...b.at(f, 0, 0, 0).filter((_, i) => i !== 1) as [number, number]), y(...b.at(f, f.len, 0, 0).filter((_, i) => i !== 1) as [number, number])) - 1;
  /** A wall: round-arched windows below in coarser stone, `floors` rows of tall ones over them. */
  const wall = (f: Face, x0: number, x1: number, n: number, o: { floors: number; top: number; w?: number; piers?: boolean; doors?: number[]; small?: boolean }): void => {
    const bay = (x1 - x0) / n, at = (i: number): number => x0 + (i + 0.5) * bay, w = o.w ?? 1.25, holes: Hole[] = [], foot = low(f);
    b.panel('brick', f, 0, f.len, foot, G - 0.2, 0, '#b1aa9d');
    for (let i = 0; i < n; i++) holes.push(o.doors?.includes(i) ? { x: at(i), w: 1.9, y0: G, y1: G + 3.9, rise: 0.95, depth: 0.6, fill: GLASS.oak } : { x: at(i), w: w * 1.25, y0: G + 1, y1: G + 3.9, rise: w * 0.6, depth: 0.35, fill: GLASS.white });
    b.pierce('stone', f, 0, f.len, G - 0.2, FIRST - 0.35, BASE, holes);
    b.bar(f, 0, f.len, G - 0.35, G - 0.1, 0, 0.12, BASE); b.bar(f, -0.12, f.len + 0.12, FIRST - 0.35, FIRST, 0, 0.16, PALE);
    const up: Hole[] = [];
    for (let k = 0; k < o.floors; k++) for (let i = 0; i < n; i++) { const t = FIRST + k * STOREY; up.push(o.small ? { x: at(i), w: 1, y0: t + 1.1, y1: t + 2.3, depth: 0.22, fill: GLASS.white } : { x: at(i), w, y0: t + 0.85, y1: t + 3.05, rise: k === 2 ? 0.18 : 0, depth: 0.22, fill: GLASS.white }); }
    b.pierce('yellow', f, 0, f.len, FIRST, o.top, WALL, up);
    for (const h of up) { const a = h.x - h.w / 2, c = h.x + h.w / 2; b.bar(f, a - 0.1, c + 0.1, h.y0 - 0.16, h.y0, 0, 0.12, PALE); for (const [p, q] of [[a - 0.13, a], [c, c + 0.13]]) b.panel('stone', f, p, q, h.y0, h.y1, 0.025, PALE, 1, PLAIN); if (!h.rise) b.panel('stone', f, a - 0.13, c + 0.13, h.y1, h.y1 + 0.15, 0.025, PALE, 1, PLAIN); }
    if (o.piers) for (let i = 0; i <= n; i++) { const x = Math.max(0.3, Math.min(f.len - 0.3, x0 + i * bay)); b.bar(f, x - 0.28, x + 0.28, FIRST, o.top - 0.9, 0, 0.16, WALL, 1.06); }
  };
  /** Coping with the low teeth of a castle. */
  const crown = ([u0, v0, u1, v1]: Rect, t: number, teeth: boolean): void => {
    b.band('stone', [u0, v0, u1, v1], t - 0.9, t - 0.5, 0.14, 0, PALE); b.band('stone', [u0, v0, u1, v1], t, t + 0.22, 0.12, 0.45, PALE);
    b.flat([u0, v0, u1, v1], t - 0.6, '#74716a');
    for (const f of faces([u0 + 0.45, v0 + 0.45, u1 - 0.45, v1 - 0.45])) b.quad('yellow', b.at(f, f.len, t - 0.6, 0), b.at(f, 0, t - 0.6, 0), b.at(f, 0, t + 0.2, 0), b.at(f, f.len, t + 0.2, 0), WALL, [0, 0, 1, 0.2], 0.8);
    if (teeth) for (const f of faces([u0, v0, u1, v1])) { const n = Math.round(f.len / 1.3); for (let i = 0; i < n; i += 2) b.ledge('stone', f, (i * f.len) / n, ((i + 1) * f.len) / n, t + 0.22, t + 0.6, -0.42, 0.1, PALE); }
  };

  // The wings between the towers.
  const [S, E, N, W] = faces([0.4, 3.6, 35.6, 37.8]);
  const strip = (f: Face, a: number, c: number): Face => ({ ...f, u: f.u + f.du * a, v: f.v + f.dv * a, len: c - a });
  wall(strip(S, 7.6, 27.8), 0.3, 19.9, 7, { floors: 3, top: EAVES, w: 1.5, piers: true, doors: [3] });
  wall(strip(E, 7.4, 30.4), 0.4, 22.6, 8, { floors: 3, top: EAVES });
  wall(strip(W, 3.9, 26.9), 0.4, 22.6, 8, { floors: 3, top: EAVES });
  wall(strip(N, 7.8, 27.6), 0.3, 19.5, 6, { floors: 3, top: EAVES, small: true });
  { // shallow blind arches on the north side, high up between the towers
    const f = strip(N, 7.8, 27.6); for (let i = 0; i < 4; i++) { const x = 2.9 + i * 4.7; b.hood('stone', f, { x, w: 3.6, y1: EAVES - 1.2, rise: 1.5 }, 0.28, 0.14, PALE, FIRST + 0.6); }
  }
  crown([0.4, 3.6, 35.6, 37.8], EAVES + 0.4, false);
  for (const f of [S, E, N, W]) b.panel('yellow', f, 0, f.len, EAVES, EAVES + 0.4, 0, WALL);
  // Towers.
  const towers: [Rect, number][] = [[[0, 3, 8.2, 11.2], TOWER + 2.6], [[27.9, 3.2, 36.1, 11.2], TOWER], [[0, 33.7, 8, 41.8], TOWER], [[27.8, 33.8, 35.9, 42], TOWER]];
  towers.forEach(([r, top], q) => {
    for (const f of faces(r)) {
      wall(f, 0.9, f.len - 0.9, 2, { floors: 3, top: EAVES, w: 1.2 });
      const h = top - 3.6, row: Hole[] = [1.9, f.len / 2, f.len - 1.9].map((x) => ({ x, w: 1, y0: h + 0.7, y1: h + 2.2, depth: 0.25, fill: GLASS.white }));
      b.pierce('yellow', f, 0, f.len, EAVES, top, WALL, row); b.bar(f, -0.1, f.len + 0.1, EAVES + 0.1, EAVES + 0.32, 0, 0.1, PALE);
      for (const o of row) b.bar(f, o.x - 0.65, o.x + 0.65, o.y0 - 0.16, o.y0, 0, 0.12, PALE);
    }
    crown(r, top, true);
    const [u0, v0, u1, v1] = r, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    b.box('yellow', [u0 < 10 ? u1 - 1.6 : u0 + 0.4, cv - 0.7, u0 < 10 ? u1 - 0.4 : u0 + 1.6, cv + 0.7], top - 0.6, top + 2.1, WALL, 0.95, false);
    if (q !== 2) { b.post(cu, cv, top - 0.6, top + 8, 0.07, '#e9e8e3', 5); b.egg([cu, top + 8.1, cv], [0.13, 0.13, 0.13], '#c9a44a', 0, 6); }
  });
  // Main entrance: steps, a stone portal, and the balcony along the first floor.
  const f = strip(S, 7.6, 27.8), x = 10.1, g = Math.min(G - 0.15, Math.max(y(17, 0.5), G - 2.2));
  b.steps(f, x - 2.2, x + 2.2, g, G, 0, 3, BASE);
  for (const s of [-1, 1]) b.bar(f, x + s * 1.75 - 0.35, x + s * 1.75 + 0.35, G - 0.2, FIRST - 0.4, 0, 0.5, PALE);
  b.bar(f, 0, 20.2, FIRST - 0.3, FIRST + 0.02, 0, 1.15, PALE); b.strip(f, 0, 20.2, FIRST, FIRST + 1, 1.1, SIGN.iron, 2.4);
  for (let i = 0; i <= 7; i++) b.bar(f, 0.2 + i * 2.8, 0.55 + i * 2.8, FIRST - 1, FIRST - 0.3, 0, 0.9, PALE, 0.9);
  b.block([0, 3, 36, 42], 50, TOWER);
  for (const [r, top] of towers) b.block(r, EAVES, top);
}

/** The slanting shaft of a road tunnel beside the school, in grey concrete with louvres. Front u along its long side. What it is for is inferred from its looks. */
export function shaft(b: Site, g: number): void {
  const low = [[0.6, 0.9], [13, 0.1], [19.2, 1.7], [18.4, 5.3], [12.9, 4.7], [1.3, 5.3]] as const, lean = 1.1, top = (u: number): number => g + 2.6 + (u / 19.6) * 4;
  low.forEach(([u, v], i) => {
    const [p, q] = low[(i + 1) % low.length], k = 0.9 + 0.1 * (i % 2);
    b.quad('stone', [u, g - 1.5, v], [p, g - 1.5, q], [p + lean, top(p), q], [u + lean, top(u), v], '#b4b3ae', PLAIN, k);
  });
  b.quad('top', [0.6 + lean, top(0.6), 0.9], [13 + lean, top(13), 0.1], [12.9 + lean, top(12.9), 4.7], [1.3 + lean, top(1.3), 5.3], '#9b9a95', PLAIN); b.quad('top', [13 + lean, top(13), 0.1], [19.2 + lean, top(19.2), 1.7], [18.4 + lean, top(18.4), 5.3], [12.9 + lean, top(12.9), 4.7], '#9b9a95', PLAIN);
  const f = { u: 13, v: 0.1, du: 0.968, dv: 0.25, len: 6.4 }; b.panel('decal', f, 0.6, 5.8, g + 2.4, g + 5.2, 0.55, '#ffffff', 1, SIGN.louvre);
  b.block([0, 0, 19.6, 5.4], g - 2, g + 6);
}

/** Helhesten by Gunnar Utsond (1921): the three-legged horse of death with its rider, in green bronze on a mound of rock. Only its outline is known from photographs. */
export function horse(b: Site, g: number): void {
  for (let i = 0; i < 9; i++) { const a = i * 0.7, r = i ? 1.5 : 0; b.tube([{ p: [Math.cos(a) * r, g - 0.8, Math.sin(a) * r * 0.7], r: 1.3 - i * 0.04 }, { p: [Math.cos(a) * r * 0.75, g + 1 + noise(i) * 0.9 + (i ? 0 : 0.7), Math.sin(a) * r * 0.55], r: 0.95 }], '#8a857d', 6, i); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.bush([Math.cos(a) * 3.4, g - 0.1, Math.sin(a) * 2.8], 0.95, 0.9 + noise(i) * 0.5, '#42562c'); }
  const t = g + 2.1, css = COPPER, p = (u: number, h: number, v = 0): Point => [u * 1.1, t + h * 1.1, v * 1.1];
  b.tube([{ p: p(-1.05, 1.55), r: 0.36 }, { p: p(-0.4, 1.62), r: 0.42 }, { p: p(0.5, 1.75), r: 0.45 }, { p: p(0.95, 1.95), r: 0.34 }], css, 8); // body
  b.tube([{ p: p(0.85, 2), r: 0.32 }, { p: p(1.25, 2.6), r: 0.22 }, { p: p(1.4, 3), r: 0.17 }], css, 7); b.tube([{ p: p(1.32, 3.05), r: 0.17 }, { p: p(1.75, 2.75), r: 0.13 }, { p: p(1.98, 2.6), r: 0.09 }], css, 6); // neck and head
  for (const [u, v, k] of [[-0.95, 0.2, -0.25], [-0.95, -0.2, 0.15], [0.75, 0, 0.3]] as const) b.tube([{ p: p(u, 1.4, v), r: 0.19 }, { p: p(u + k * 0.6, 0.75, v), r: 0.11 }, { p: p(u + k, 0, v), r: 0.1 }], css, 6); // its three legs
  b.tube([{ p: p(-1.3, 1.7), r: 0.1 }, { p: p(-1.7, 1.2), r: 0.13 }, { p: p(-1.75, 0.6), r: 0.04 }], css, 5);
  b.tube([{ p: p(0, 2), r: 0.3 }, { p: p(0.1, 2.8), r: 0.34 }, { p: p(0.15, 3.1), r: 0.12 }], css, 7); b.egg(p(0.2, 3.35), [0.16, 0.2, 0.16], css, 0, 6);
  for (const s of [-1, 1]) { b.tube([{ p: p(0, 2.1, s * 0.2), r: 0.17 }, { p: p(0.4, 1.6, s * 0.5), r: 0.13 }, { p: p(0.2, 1, s * 0.48), r: 0.1 }], css, 5); b.tube([{ p: p(0.1, 2.85, s * 0.3), r: 0.11 }, { p: p(0.6, 2.5, s * 0.35), r: 0.09 }, { p: p(0.95, 2.6, s * 0.15), r: 0.07 }], css, 5); }
}
