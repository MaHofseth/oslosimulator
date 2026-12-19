import { grow, walls } from '../../jernbanetorget/kit';
import { drum, figure, type Cell, type Face, type Point, type Spot } from '../../landmarks/builder';
import { PLAIN, face, rect, type Hole, type Plan, type Works } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import type { Built, Height } from './houses';
import { DECAL, SIGN, type Name } from './textures';

/** Houses that are like no others, each made by hand on its footprint `gl-<id>`. `high` is the height of their walls, for the camera to bump into. */
export interface Special { id: number; relation?: true; at: string; high: number; walls?: 'buff'; make(b: Works, y: Height): void }

const WHITE = '#e9e6dd', GRANITE = '#a6a39b', SLATE = '#383c41', IRON = '#2a2e30';
type Sides = readonly [u0: number, v0: number, u1: number, v1: number];
/** Walls of a rectangle by the way they face. */
const sides = ([u0, v0, u1, v1]: Sides): Record<'s' | 'e' | 'n' | 'w', Face> => ({ s: face([u0, v0], [u1, v0]), e: face([u1, v0], [u1, v1]), n: face([u1, v1], [u0, v1]), w: face([u0, v1], [u0, v0]) });
/** Highest and lowest ground round a rectangle. */
const ground = (y: Height, [u0, v0, u1, v1]: Sides): [low: number, high: number] => { const h = [0, 0.5, 1].flatMap((a) => [0, 0.5, 1].map((c) => y(u0 + (u1 - u0) * a, -(v0 + (v1 - v0) * c)))); return [Math.min(...h) - 0.8, Math.max(...h)]; };
/** Equal openings along a wall, from x0 to x1. */
const row = (x0: number, x1: number, n: number, w: number, y0: number, y1: number, fill: Cell, rise?: number): Hole[] => Array.from({ length: n }, (_, i) => ({ x: x0 + ((x1 - x0) * (i + 0.5)) / n, w, y0, y1, depth: 0.24, fill, rise }));
function sign(b: Works, f: Face, name: Name, x: number, y: number, high: number, css: string, out = 0.08): void { const { cell, wide } = SIGN[name], w = (high * wide) / 2; b.panel('decal', f, x - w, x + w, y - high / 2, y + high / 2, out, css, 1, cell); }
/** Roof over a gable that stands out from a bigger roof: from `a` metres before the wall to `z` behind it. */
function ridge(b: Works, f: Face, x0: number, x1: number, eave: number, top: number, a: number, z: number, css: string): void {
  const m = (x0 + x1) / 2, p = (x: number, y: number, o: number): Point => b.at(f, x, y, o), uv: Cell = [0, 0, 1.5, 1.5];
  b.quad('top', p(x0, eave, z), p(x0, eave, a), p(m, top, a), p(m, top, z), css, uv); b.quad('top', p(x1, eave, a), p(x1, eave, z), p(m, top, z), p(m, top, a), css, uv);
  for (const [x, e] of [[x0, 1], [x1, -1]] as const) { const q = [p(x, eave - 0.18, a), p(m, top - 0.18, a), p(m, top, a), p(x, eave, a)]; if (e > 0) b.quad('stone', q[0], q[1], q[2], q[3], css, PLAIN, 0.8); else b.quad('stone', q[1], q[0], q[3], q[2], css, PLAIN, 0.8); }
}
/** Roof of four slopes that can be steep. */
function hipped(b: Works, [u0, v0, u1, v1]: Sides, out: number, y: number, high: number, css: string): void { b.hip([u0 - out, v0 - out, u1 + out, v1 + out], y, y + high, css); for (const f of Object.values(sides([u0 - out, v0 - out, u1 + out, v1 + out]))) b.panel('stone', f, 0, f.len, y - 0.2, y, 0, css, 0.8, PLAIN); }

/**
 * The library on Schous plass, by August Nielsen, 1912 to 1914: one high white floor on granite under a steep roof of black tiles,
 * with the gable and its granite portal to the south.
 */
function library(b: Works, y: Height): void {
  const main: Sides = [1785.4, 255.8, 1820.1, 270.4], [low, g] = ground(y, main), floor = g + 1.1, eave = floor + 5, S = sides(main), stone = '#b9b3a6';
  const group = (x: number): Hole[] => row(x - 2.75, x + 2.75, 5, 0.82, floor + 1.1, floor + 4.2, GLASS.tall);
  b.pierce('yellow', S.s, 0, S.s.len, low, eave, WHITE, [3.3, 9.7, 25, 31.4].flatMap(group));
  for (const x of [3.3, 9.7, 25, 31.4]) { b.bar(S.s, x - 3, x + 3, floor + 0.9, floor + 1.1, 0, 0.16, stone); b.bar(S.s, x - 3, x + 3, floor + 4.2, floor + 4.42, 0, 0.1, stone); for (let i = 0; i <= 5; i++) b.bar(S.s, x - 2.75 + i * 1.1 - 0.13, x - 2.75 + i * 1.1 + 0.13, floor + 1.1, floor + 4.2, 0, 0.06, stone); }
  for (const k of ['e', 'n', 'w'] as const) { const f = S[k]; b.pierce('yellow', f, 0, f.len, low, eave, WHITE, k === 'n' ? [4, 30].flatMap(group) : row(0.6, f.len - 0.6, 5, 1, floor + 1.1, floor + 4.2, GLASS.tall)); }
  for (const f of Object.values(S)) b.bar(f, -0.08, f.len + 0.08, low, floor, 0, 0.1, GRANITE, 0.95, undefined);
  b.cornice(rect(main), eave - 0.45, [[0.2, 0.15], [0.25, 0.35]], WHITE); hipped(b, main, 0.55, eave, 6.6, SLATE);
  // Low wings at both ends and the round reading room to the north.
  for (const r of [[1784.5, 259.8, 1785.5, 266.8], [1820, 259, 1822.6, 265.9]] as Sides[]) { for (const f of Object.values(sides(r))) { b.panel('yellow', f, 0, f.len, low, eave - 1.2, 0, WHITE); if (f.len > 4) b.bays(f, 1, f.len - 1, floor + 1.1, floor + 3, 1.7, GLASS.tall, 0.03); } b.box('stone', [r[0] - 0.2, r[1] - 0.2, r[2] + 0.2, r[3] + 0.2], eave - 1.2, eave - 0.95, SLATE); }
  const apse = drum(1803.2, 268.6, 4.9, 0.3, Math.PI - 0.3); b.lathe('yellow', [1803.2, 268.6], [[4.9, low], [4.9, eave - 0.8]], WHITE, 12, 0.2, Math.PI - 0.2); b.lathe('top', [1803.2, 268.6], [[5.3, eave - 0.8], [0.05, eave + 3.2]], SLATE, 12, 0, Math.PI);
  b.bays(apse, 0.5, apse.len - 0.5, floor + 1.3, floor + 3.6, 1.6, GLASS.tall, 0.04);
  // The gable.
  const G: Sides = [1798.4, 254, 1807, 255.9], { s: f, e, w } = sides(G), m = f.len / 2, peak = eave + 6.2;
  for (const q of [e, w]) b.panel('yellow', q, 0, q.len, low, eave, 0, WHITE, 0.95);
  b.pierce('yellow', f, 0, f.len, low, eave, WHITE, [{ x: m, w: 2, y0: floor, y1: floor + 3.1, depth: 0.7, rise: 1, shade: 0.6, fill: GLASS.door }]);
  b.shape('yellow', f, [[0, eave], [f.len, eave], [m, peak]], 0, WHITE); ridge(b, f, -0.45, f.len + 0.45, eave - 0.3, peak + 0.35, 0.4, -7, SLATE);
  b.bar(f, 0, m - 1, low, floor, 0, 0.1, GRANITE); b.bar(f, m + 1, f.len, low, floor, 0, 0.1, GRANITE);
  // Portal: granite round the door, the name, and three figures in relief.
  for (const s of [-1, 1]) b.bar(f, m + s * 1.45 - 0.45, m + s * 1.45 + 0.45, floor, floor + 3.3, 0, 0.28, stone); b.hood('stone', f, { x: m, w: 2, y1: floor + 3.1, rise: 1 }, 0.35, 0.22, stone);
  b.bar(f, m - 2.1, m + 2.1, floor + 3.3, floor + 4.6, 0, 0.32, stone); b.bar(f, m - 2.3, m + 2.3, floor + 4.6, floor + 4.8, 0, 0.48, stone); sign(b, f, 'BIBLIOTEK', m, floor + 3.6, 0.42, '#3a3833', 0.35);
  for (const s of [-1, 0, 1]) { const [u, , v] = b.at(f, m + s * 1.1, 0, 0.3); figure(b, [u, floor + 3.82, v], 0.76, stone, s ? 0 : 1, 0.4); }
  b.panel('glass', f, m - 1.35, m + 1.35, floor + 5.15, floor + 7.2, 0.04, '#ffffff', 1, GLASS.cross); b.trim(f, { x: m, w: 2.7, y0: floor + 5.15, y1: floor + 7.2, depth: 0 }, 0.16, stone);
  b.shape('stone', f, [[m, floor + 8.1], [m + 0.6, floor + 8.6], [m + 0.6, floor + 9.5], [m - 0.6, floor + 9.5], [m - 0.6, floor + 8.6]], 0.1, stone);
  b.steps(f, m - 2, m + 2, y(1802.7, -252.5), floor, 0, 2.2, GRANITE);
  for (const s of [-1, 1]) { const [u, , v] = b.at(f, m + s * 2.35, 0, 1.1); b.box('stone', [u - 0.3, v - 1.1, u + 0.3, v + 1.1], low, floor + 0.5, GRANITE); }
  for (const u of [1789, 1813]) b.box('stone', [u - 0.5, 262.5, u + 0.5, 263.7], eave + 1, eave + 7.6, '#8e5b4a');
}

/** The former fire and police station, 1876, by Jacob Wilhelm Nordan: round-headed windows in grey frames on white walls, and a clock tower over the gate. */
function station(b: Works, y: Height): void {
  const main: Sides = [1756.8, 591.9, 1771.7, 623.4], [low, g] = ground(y, main), S = sides(main), grey = '#a3a5a6', floors = [g + 0.9, g + 5, g + 9.1], eave = g + 13.4, f = S.w, m = 15.9;
  const cell = GLASS.cross, rows = (x0: number, x1: number, n: number): Hole[] => floors.flatMap((t, i) => row(x0, x1, n, 1.35, t + (i ? 0.75 : 0.5), t + 3.3, cell, 0.67));
  const dress = (q: Face, holes: Hole[]): void => { for (const o of holes) { b.hood('stone', q, o, 0.26, 0.09, grey, o.y0); b.bar(q, o.x - 1, o.x + 1, o.y0 - 0.18, o.y0, 0, 0.16, grey); } };
  const left = rows(0.6, m - 2.7, 4), right = rows(m + 2.7, f.len - 0.6, 4);
  b.pierce('yellow', f, 0, f.len, low, eave, WHITE, [...left, ...right]); dress(f, [...left, ...right]);
  for (const k of ['s', 'n', 'e'] as const) { const q = S[k], h = rows(0.6, q.len - 0.6, k === 'e' ? 9 : 4); if (k === 'e') { b.panel('yellow', q, 0, q.len, low, eave, 0, WHITE, 0.95); for (const o of h) b.panel('glass', q, o.x - 0.6, o.x + 0.6, o.y0, o.y1, 0.03, '#ffffff', 0.95, cell); } else { b.pierce('yellow', q, 0, q.len, low, eave, WHITE, h); dress(q, h); } }
  const body = rect(main); b.belt(body, low, g + 0.7, 0.1, grey, 0.95); for (const t of floors.slice(1)) b.belt(body, t - 0.1, t + 0.14, 0.12, grey);
  // Little arches under the eaves, as a row of teeth.
  for (const q of [f, S.s, S.n]) { b.panel('stone', q, 0, q.len, eave - 0.75, eave - 0.5, 0.1, WHITE, 1, PLAIN); for (let x = 0.25; x < q.len - 0.3; x += 0.75) b.bar(q, x, x + 0.34, eave - 1.15, eave - 0.6, 0, 0.1, WHITE); for (const x of [0.3, q.len - 0.3]) b.bar(q, x - 0.3, x + 0.3, g + 0.7, eave - 0.6, 0, 0.1, grey); }
  b.cornice(body, eave - 0.3, [[0.14, 0.2], [0.22, 0.45]], WHITE); hipped(b, main, 0.5, eave + 0.06, 2.6, SLATE);
  // The bay in the middle goes up into a tower.
  const T: Sides = [1756.2, 604.9, 1761, 610.1], Q = sides(T), top = eave + 4.6, up = { x: Q.w.len / 2, w: 2.1 };
  b.pierce('yellow', Q.w, 0, Q.w.len, low, top, WHITE, [{ ...up, y0: g + 0.1, y1: g + 4, depth: 0.5, rise: 1.05, fill: GLASS.oak, shade: 0.6 }, ...[floors[1], floors[2]].flatMap((t) => row(0.7, Q.w.len - 0.7, 2, 1.2, t + 0.75, t + 3.3, cell, 0.6))]);
  for (const o of [floors[1], floors[2]].flatMap((t) => row(0.7, Q.w.len - 0.7, 2, 1.2, t + 0.75, t + 3.3, cell, 0.6))) { b.hood('stone', Q.w, o, 0.24, 0.09, grey, o.y0); b.bar(Q.w, o.x - 0.9, o.x + 0.9, o.y0 - 0.18, o.y0, 0, 0.16, grey); }
  for (const k of ['s', 'e', 'n'] as const) b.panel('yellow', Q[k], 0, Q[k].len, k === 'e' ? eave : low, top, 0, WHITE, 0.95);
  b.hood('stone', Q.w, { ...up, y1: g + 4, rise: 1.05 }, 0.5, 0.35, grey, g); b.bar(Q.w, 0.6, Q.w.len - 0.6, g + 4.5, g + 4.75, 0, 0.5, grey);
  b.belt(rect(T), eave - 0.2, eave + 0.14, 0.14, grey); b.cornice(rect(T), top - 0.3, [[0.16, 0.12], [0.2, 0.34]], WHITE);
  for (const k of ['w', 's', 'n'] as const) { b.panel('decal', Q[k], Q[k].len / 2 - 0.95, Q[k].len / 2 + 0.95, eave + 1.4, eave + 3.3, 0.05, '#ffffff', 1, DECAL.clock); }
  b.hip([T[0] - 0.3, T[1] - 0.3, T[2] + 0.3, T[3] + 0.3], top + 0.06, top + 2, SLATE);
  for (const v of [T[1] + 0.35, T[3] - 0.35]) { b.lathe('stone', [T[0] + 0.35, v], [[0.1, eave - 0.9], [0.5, eave - 0.1], [0.5, top + 0.7], [0.62, top + 0.8]], WHITE, 8); b.lathe('top', [T[0] + 0.35, v], [[0.64, top + 0.8], [0.02, top + 2.4]], SLATE, 8); }
  b.post(T[0] + 2.4, 607.5, top + 1.8, top + 5.2, 0.05, '#d8d8d4', 5);
}

/** The Methodist church: a gable of buff brick with tall round-headed windows, and a lower one for the door. */
function church(b: Works, y: Height): void {
  const main: Sides = [1760.2, 404.2, 1780.6, 421], [low, g] = ground(y, main), S = sides(main), B = '#ecd3a0', stone = '#d9cfb8', eave = g + 8.2, peak = g + 15.4, f = S.w, m = f.len / 2;
  const holes: Hole[] = [-5.6, 5.6].map((x) => ({ x: m + x, w: 1.5, y0: g + 2.6, y1: g + 7.2, depth: 0.35, rise: 0.75, fill: GLASS.tall })), trio: Hole[] = [-2, 0, 2].map((x) => ({ x: m + x, w: 1.3, y0: eave + 0.1, y1: eave + (x ? 2.6 : 3.7), depth: 0, rise: 0.65, fill: GLASS.tall }));
  b.pierce('yellow', f, 0, f.len, low, eave, B, holes); b.shape('yellow', f, [[0, eave], [f.len, eave], [m, peak]], 0, B);
  for (const o of trio) { b.panel('glass', f, o.x - o.w / 2, o.x + o.w / 2, o.y0, o.y1 - 0.4, 0.03, '#ffffff', 1, GLASS.tall); b.hood('stone', f, o, 0.2, 0.1, stone, o.y0); b.bar(f, o.x - 0.9, o.x + 0.9, o.y0 - 0.16, o.y0, 0, 0.14, stone); }
  for (const o of holes) { b.hood('stone', f, o, 0.22, 0.08, stone, o.y0); b.bar(f, o.x - 1, o.x + 1, o.y0 - 0.16, o.y0, 0, 0.14, stone); }
  ridge(b, f, -0.4, f.len + 0.4, eave - 0.35, peak + 0.3, 0.35, -(main[2] - main[0]) - 0.35, '#4a4643');
  b.panel('yellow', S.e, 0, S.e.len, low, eave, 0, B); b.shape('yellow', S.e, [[0, eave], [f.len, eave], [m, peak]], 0, B);
  for (const q of [S.s, S.n]) { const h = row(1, q.len - 1, 5, 1.2, g + 2.8, g + 6.8, GLASS.tall, 0.6); b.pierce('yellow', q, 0, q.len, low, eave, B, h); for (let i = 0; i <= 5; i++) b.slab('yellow', q, 1 + ((q.len - 2) * i) / 5 - 0.3, 1 + ((q.len - 2) * i) / 5 + 0.3, low, g + 6.6, 0, 0.35, B); }
  b.belt(rect(main), low, g + 0.6, 0.1, GRANITE, 1, (w) => Math.abs(w.dv) < 0.5);
  // Lower house for the door.
  const P: Sides = [1756.6, 409.1, 1760.3, 417.2], Q = sides(P), k = Q.w.len / 2, e2 = g + 4.1, p2 = g + 7.6;
  b.pierce('yellow', Q.w, 0, Q.w.len, low, e2, B, [{ x: k, w: 2.2, y0: g + 0.35, y1: g + 3.9, depth: 0.45, rise: 1.1, fill: GLASS.oak, shade: 0.65 }, ...[-2.9, 2.9].map((x) => ({ x: k + x, w: 0.8, y0: g + 1.6, y1: g + 3.4, depth: 0.25, rise: 0.4, fill: GLASS.tall }))]);
  b.shape('yellow', Q.w, [[0, e2], [Q.w.len, e2], [k, p2]], 0, B); for (const q of [Q.s, Q.n]) b.panel('yellow', q, 0, q.len, low, e2, 0, B, 0.95);
  b.hood('stone', Q.w, { x: k, w: 2.2, y1: g + 3.9, rise: 1.1 }, 0.35, 0.12, stone, g); ridge(b, Q.w, -0.3, Q.w.len + 0.3, e2 - 0.25, p2 + 0.25, 0.3, -4.2, '#4a4643'); b.steps(Q.w, k - 1.7, k + 1.7, y(P[0] - 1, -413.2), g + 0.35, -0.1, 0.9, GRANITE);
  const c = b.at(Q.w, k, p2 + 0.2, 0.1); b.box('stone', [c[0] - 0.06, c[2] - 0.06, c[0] + 0.06, c[2] + 0.06], c[1], c[1] + 1.5, '#e6dfce'); b.box('stone', [c[0] - 0.06, c[2] - 0.45, c[0] + 0.06, c[2] + 0.45], c[1] + 0.85, c[1] + 0.98, '#e6dfce');
  // Small tower on the corner.
  const t: Sides = [1759.7, 419.2, 1762, 421.5]; for (const q of Object.values(sides(t))) { b.panel('yellow', q, 0, q.len, low, g + 12, 0, B); b.panel('glass', q, q.len / 2 - 0.3, q.len / 2 + 0.3, g + 9.4, g + 11, 0.03, '#ffffff', 0.8, GLASS.dark); } b.belt(rect(t), g + 11.8, g + 12.1, 0.15, stone); b.hip([t[0] - 0.2, t[1] - 0.2, t[2] + 0.2, t[3] + 0.2], g + 12.1, g + 15, '#4a4643');
}

const flat = (...p: Spot[]): Plan => p.map(([x, z]) => [x, -z]);
/** The corner of Schous brewery: yellow plaster by the street, and red brick with stone bands along the slanting wall, with the brewer up on the roof. */
function brewery(b: Works, y: Height): void {
  const plaster = flat([1764.4, 3.6], [1764.5, 13.3], [1766.6, 16.5], [1776.7, 22.7], [1776.3, 6.8], [1775.2, 3.8]), brick = flat([1776.7, 22.5], [1791.8, 32.1], [1799.8, 28], [1795.1, 19.4], [1776.3, 6.8]);
  const at = [...plaster, ...brick].map(([u, v]) => y(u, -v)), low = Math.min(...at) - 0.8, g = Math.max(y(1764.4, 8), y(1770, 19), y(1784, 28)), Y = '#e6c069', trim = '#f3efe4', band = '#ddd2bb';
  // Yellow: round-headed windows below, two floors above.
  const eave = g + 12.6; walls(plaster).forEach((f, i) => {
    if (i > 2) { b.panel('yellow', f, 0, f.len, low, eave, 0, Y, 0.9); return; }
    const n = Math.max(1, Math.round(f.len / 2.8)), holes = [...row(0.4, f.len - 0.4, n, 1.6, g + 0.9, g + 3.8, GLASS.cafe, 0.8), ...row(0.4, f.len - 0.4, n, 1.2, g + 5.6, g + 7.9, GLASS.white), ...row(0.4, f.len - 0.4, n, 1.2, g + 9.2, g + 11.4, GLASS.white)];
    b.pierce('yellow', f, 0, f.len, low, eave, Y, holes);
    for (const o of holes) if (o.rise) b.hood('stone', f, o, 0.25, 0.08, trim, o.y0); else b.trim(f, o, 0.18, trim, o.y0 < g + 9 ? 0.22 : 0);
    for (const x of [0.3, f.len - 0.3]) b.bar(f, x - 0.3, x + 0.3, g, eave - 0.4, 0, 0.08, trim);
    b.bar(f, 0, f.len, g + 4.6, g + 4.9, 0, 0.16, trim); b.bar(f, 0, f.len, low, g + 0.5, 0, 0.08, GRANITE);
  });
  b.cornice(plaster, eave - 0.45, [[0.2, 0.2], [0.3, 0.45]], trim); slopes(b, plaster, eave + 0.05, 2.2, 3, SLATE);
  // Brick, with a gable of steps and curves over the way in.
  const R = '#e9ab98', top = g + 9; walls(brick).forEach((f, i) => {
    if (i > 2) { b.panel('brick', f, 0, f.len, low, top, 0, R, 0.9); return; }
    const gate = i ? undefined : f.len * 0.5, n = Math.max(2, Math.round(f.len / 2.6)), cut = (o: Hole): boolean => gate === undefined || Math.abs(o.x - gate) > 2.9;
    const holes = [...row(0.5, f.len - 0.5, n, 1.5, g + 1, g + 3.7, GLASS.cafe, 0.35), ...row(0.5, f.len - 0.5, n, 1.2, g + 5.4, g + 7.7, GLASS.white, 0.3)].filter(cut);
    if (gate) holes.push({ x: gate, w: 3, y0: g + 0.05, y1: g + 4, depth: 0.8, rise: 1.5, fill: GLASS.oak, shade: 0.55 }, ...row(gate - 1.6, gate + 1.6, 2, 1.1, g + 5.4, g + 7.7, GLASS.white, 0.3));
    b.pierce('brick', f, 0, f.len, low, top, R, holes);
    for (const t of [g + 0.5, g + 2.3, g + 4.6, g + 6.6, g + 8.2]) { let x = 0; for (const o of [...holes.filter((h) => h.y0 < t && h.y1 > t - 0.25).sort((p, q) => p.x - q.x), undefined]) { const e = o ? o.x - o.w / 2 - 0.05 : f.len; if (e > x) b.panel('stone', f, x, e, t - 0.25, t, 0.03, band, 1, PLAIN); x = o ? o.x + o.w / 2 + 0.05 : 0; } }
    for (const o of holes) if (o.w < 2) b.hood('stone', f, { ...o, rise: o.rise }, 0.24, 0.06, band);
    if (!gate) return;
    b.hood('stone', f, { x: gate, w: 3, y1: g + 4, rise: 1.5 }, 0.45, 0.2, band, g);
    // The gable: straight sides, shoulders and a round top.
    const w = 3, s = (k: number): Spot[] => Array.from({ length: 7 }, (_, j) => { const a = Math.PI * (1 - j / 6); return [gate + Math.cos(a) * 1.5 * k, top + 3 + Math.sin(a) * 1.5 * k]; });
    b.panel('brick', f, gate - w, gate + w, top - 0.3, top + 1.6, 0.06, R); b.panel('brick', f, gate - 2.2, gate + 2.2, top + 1.6, top + 3, 0.06, R); b.shape('brick', f, [[gate + 1.5, top + 3], ...s(1).reverse().slice(1, -1), [gate - 1.5, top + 3]], 0.06, R);
    for (const [x0, x1, t] of [[-w, -2.2, 1.6], [2.2, w, 1.6], [-2.2, -1.5, 3], [1.5, 2.2, 3]]) b.bar(f, gate + x0 - 0.08, gate + x1 + 0.08, top + t, top + t + 0.24, -0.5, 0.18, band); b.archivolt('stone', f, gate, top + 3, 1.5, 0.26, 0.16, band);
    const back = ([x0, x1, t0, t1]: number[]): void => { b.bar(f, x0, x1, t0, t1, -0.5, 0, R, 0.9); }; back([gate - w, gate + w, top - 0.3, top + 1.6]); back([gate - 2.2, gate + 2.2, top + 1.6, top + 3]); back([gate - 1.2, gate + 1.2, top + 3, top + 3.9]);
    b.panel('glass', f, gate - 0.6, gate + 0.6, top + 0.5, top + 2.4, 0.09, '#ffffff', 1, GLASS.white); sign(b, f, 'SCHOUS BRYGGERI', gate, g + 8.55, 0.72, '#f0c84e', 0.12);
  });
  b.cornice(brick, top - 0.35, [[0.15, 0.15], [0.25, 0.38]], band, (w) => walls(brick).slice(0, 3).some((q) => Math.hypot(q.u - w.u, q.v - w.v) < 0.05));
  slopes(b, brick, top + 0.05, 3.6, 4.4, '#4a4e54');
  const [u, , v] = b.at(walls(brick)[0], 14.6, 0, -4.4); b.box('stone', [u - 0.5, v - 0.5, u + 0.5, v + 0.5], top + 3, top + 4.3, band); figure(b, [u, top + 4.3, v], 2.1, '#33403c', 1);
}
/** Slopes round any outline with a flat middle. */
function slopes(b: Works, p: Plan, y: number, rise: number, deep: number, css: string): void {
  const low = grow(p, 0.52), high = grow(p, -deep), up = walls(high);
  walls(low).forEach((f, i) => { const g = up[i]; b.quad('top', b.at(f, 0, y), b.at(f, f.len, y), b.at(g, g.len, y + rise), b.at(g, 0, y + rise), css, [0, 0, f.len / 4, rise / 4]); b.panel('stone', f, 0, f.len, y - 0.15, y, 0, css, 0.8, PLAIN); }); b.cap(high, y + rise, css, 1.1);
}

/** Grünerløkka school, in use since 1895: three high floors of red brick with pale bands, and a tower one floor higher on each corner. */
function school(b: Works, y: Height): void {
  const main: Sides = [1881.2, 859.5, 1924, 900.2], [low, g] = ground(y, main), R = '#dd9c88', band = '#d9cdb6', base = g + 1.1, h = 4.3, eave = base + 3 * h + 0.6;
  const front = (f: Face, x0: number, x1: number, n: number, floors: number, top: number, plain = false): void => {
    const holes: Hole[] = []; for (let k = 0; k < floors; k++) for (let i = 0; i < n; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / n, small = k > 2; for (const s of small ? [-1.3, 0, 1.3] : [-0.85, 0.85]) holes.push({ x: x + s, w: small ? 0.8 : 1.35, y0: base + k * h + (small ? 1.3 : 1), y1: base + (k + 1) * h - (small ? 1 : 0.75), depth: 0.24, rise: small ? 0.4 : 0.28, fill: GLASS.white }); }
    if (plain) { b.panel('brick', f, 0, f.len, low, top, 0, R, 0.95); for (const o of holes) b.panel('glass', f, o.x - o.w / 2, o.x + o.w / 2, o.y0, o.y1, 0.03, '#ffffff', 1, GLASS.white); return; }
    b.pierce('brick', f, 0, f.len, low, top, R, holes); for (const o of holes) { b.hood('stone', f, o, 0.2, 0.05, band); b.bar(f, o.x - o.w / 2 - 0.1, o.x + o.w / 2 + 0.1, o.y0 - 0.15, o.y0, 0, 0.12, band); }
  };
  const S = sides(main); front(S.w, 11.7, S.w.len - 11.7, 5, 3, eave); front(S.s, 11.7, S.s.len - 11.7, 5, 3, eave); front(S.n, 11.7, S.n.len - 11.7, 5, 3, eave, true); front(S.e, 11.7, S.e.len - 11.7, 5, 3, eave, true);
  b.cornice(rect(main), eave - 0.5, [[0.2, 0.12], [0.3, 0.35]], band); hipped(b, main, 0.45, eave, 4.6, '#5a5450');
  const towers: Sides[] = [[1880.2, 888.6, 1890.4, 900.8], [1880.2, 858.6, 1890.4, 870.6], [1915.4, 858.8, 1925.2, 870.8], [1915.4, 889, 1925.2, 900.8]], high = eave + 3.6;
  towers.forEach((t, i) => {
    const Q = sides(t), far = i > 1; front(Q.w, 0.6, Q.w.len - 0.6, 2, 4, high, far); front(Q.s, 0.6, Q.s.len - 0.6, 2, 4, high, i === 0 || i === 3); front(Q.n, 0.6, Q.n.len - 0.6, 2, 4, high, true); front(Q.e, 0.6, Q.e.len - 0.6, 2, 4, high, true);
    for (const z of [base - 0.15, base + h, base + 2 * h, base + 3 * h]) b.belt(rect(t), z, z + 0.3, 0.1, band); b.cornice(rect(t), high - 0.5, [[0.2, 0.15], [0.3, 0.4]], band); hipped(b, t, 0.5, high, 2.4, '#5a5450');
    const u = (t[0] + t[2]) / 2, v = (t[1] + t[3]) / 2; b.lathe('stone', [u, v], [[0.75, high + 1.6], [0.75, high + 3.2], [0.95, high + 3.3]], '#7d8a86', 10); b.lathe('top', [u, v], [[0.98, high + 3.3], [0.6, high + 3.9], [0.05, high + 4.4]], '#7d8a86', 10);
  });
  for (const f of Object.values(S)) for (const z of [base - 0.15, base + h, base + 2 * h]) b.bar(f, 11, f.len - 11, z, z + 0.3, 0, 0.1, band);
  b.belt(rect(main), low, base - 0.15, 0.08, GRANITE, 0.95);
  // Way in from Toftes gate, and the fence with its spikes.
  const m = S.w.len / 2; b.bar(S.w, m - 2, m + 2, base - 0.1, base + 4, 0, 0.35, band); b.panel('glass', S.w, m - 1.1, m + 1.1, base, base + 3.2, 0.38, '#ffffff', 1, GLASS.oak); b.steps(S.w, m - 1.9, m + 1.9, y(1878, -879.9), base, 0.3, 2.4, GRANITE);
  for (const [v0, v1] of [[857, 877], [883, 903]]) { const f = face([1866.5, v1], [1866.5, v0]); run(b, f, y, 0.35, 1.55, DECAL.fence, 2.6, GRANITE); }
}
/** A railing on a low kerb that follows the ground. */
function run(b: Works, f: Face, y: Height, foot: number, high: number, cell: Cell, wide: number, css: string): void {
  const n = Math.max(1, Math.round(f.len / wide)), w = f.len / n, h = (x: number): number => { const q = b.at(f, x, 0); return y(q[0], -q[2]); };
  for (let i = 0; i < n; i++) { const a = h(i * w), c = h((i + 1) * w), p = (x: number, t: number): Point => b.at(f, x, t); b.rake('stone', f, [i * w, a - 0.4], [(i + 1) * w, c - 0.4], foot + 0.4, -0.15, 0.15, css); b.quad('decal', p(i * w, a + foot), p((i + 1) * w, c + foot), p((i + 1) * w, c + foot + high), p(i * w, a + foot + high), '#ffffff', cell); b.bar(f, i * w - 0.07, i * w + 0.07, a, a + foot + high + 0.08, -0.07, 0.07, IRON); }
}

/** The band stand in Birkelunden, from 1926, by Otto Hald: white columns in pairs under a low green roof. */
function pavilion(b: Works, y: Height): void {
  const c: Spot = [1825.8, 878.6], g = Math.max(...[0, 1, 2, 3].map((i) => y(c[0] + Math.cos(i * 1.571) * 4.5, -c[1] - Math.sin(i * 1.571) * 4.5))), f = g + 1.15, t = f + 3.5, green = '#6f9682';
  b.lathe('stone', c, [[5.1, g - 0.8], [5.1, f - 0.2], [5.25, f - 0.18], [5.25, f]], WHITE, 24); b.lathe('top', c, [[5.25, f], [0.01, f + 0.02]], '#b8b2a6', 24);
  for (let i = 0; i < 6; i++) for (const s of [-0.17, 0.17]) { const a = Math.PI / 6 + (i * Math.PI) / 3 + s, u = c[0] + Math.cos(a) * 4.6, v = c[1] + Math.sin(a) * 4.6; b.lathe('stone', [u, v], [[0.24, f], [0.24, f + 0.14], [0.16, f + 0.24], [0.135, t - 0.2], [0.23, t - 0.08], [0.23, t]], WHITE, 8); }
  // A low lattice between the pairs, but for the side with the stairs.
  for (let i = 0; i < 6; i++) { if (i === 2) continue; const a0 = Math.PI / 6 + (i * Math.PI) / 3 + 0.2, a1 = a0 + Math.PI / 3 - 0.4, p = (a: number): [number, number] => [c[0] + Math.cos(a) * 4.6, c[1] + Math.sin(a) * 4.6], q = face(p(a0), p(a1)); b.strip(q, 0, q.len, f + 0.02, f + 0.95, 0, DECAL.lattice, 1.5); }
  b.lathe('stone', c, [[4.3, t], [4.95, t], [4.95, t + 0.45], [5.35, t + 0.55], [5.35, t + 0.75]], WHITE, 24); b.lathe('stone', c, [[0.01, t + 0.12], [4.3, t]], WHITE, 24, -Math.PI, Math.PI, false, 0.7);
  b.lathe('top', c, [[5.4, t + 0.75], [3, t + 1.5], [0.5, t + 2.1], [0.02, t + 2.3]], green, 24, -Math.PI, Math.PI, true); b.lathe('stone', c, [[0.16, t + 2.1], [0.12, t + 2.7], [0.24, t + 2.95], [0.01, t + 3.2]], green, 8);
  const w: Face = { u: c[0] - 4.9, v: c[1] + 2, du: 0, dv: -1, len: 4 }; for (const x of [0, 2.4]) { b.steps(w, x, x + 1.6, y(c[0] - 6.5, -c[1]), f, 0, 2.1, GRANITE); } for (const x of [-0.2, 1.85, 4]) b.bar(w, x, x + 0.3, g - 0.6, f + 0.5, 0, 1.9, WHITE);
}

/** Kiosk at the north end of Olaf Ryes plass; its looks are a guess. */
function kiosk(b: Works, y: Height): void {
  const r: Sides = [1690.3, 534.4, 1699, 542.9], [low, g] = ground(y, r), css = '#3f5c4b';
  for (const f of Object.values(sides(r))) { b.panel('stone', f, 0, f.len, low, g + 3.1, 0, css, 1, PLAIN); b.bays(f, 0.5, f.len - 0.5, g + 0.75, g + 2.6, 1.9, GLASS.cafe, 0.03); for (let i = 0; i <= 4; i++) b.bar(f, (f.len * i) / 4 - 0.1, (f.len * i) / 4 + 0.1, g, g + 2.9, 0, 0.08, css, 1.1); }
  b.box('stone', [r[0] - 0.8, r[1] - 0.8, r[2] + 0.8, r[3] + 0.8], g + 3, g + 3.3, '#d9d5c8'); b.hip([r[0] - 0.3, r[1] - 0.3, r[2] + 0.3, r[3] + 0.3], g + 3.3, g + 4.6, SLATE);
}

export const SPECIALS: readonly Special[] = [
  { id: 129296266, at: 'Schous plass library', high: 6, make: library }, { id: 113486604, at: 'Thorvald Meyers gate 38', high: 13.4, make: station },
  { id: 108228045, at: 'Methodist church', high: 8, walls: 'buff', make: church }, { id: 105872949, at: 'Schous brewery', high: 9, make: brewery },
  { id: 13803838, relation: true, at: 'Grünerløkka school', high: 14, make: school }, { id: 108324384, at: 'Birkelunden band stand', high: 1.1, make: pavilion }, { id: 124634170, at: 'Kiosk on Olaf Ryes plass', high: 3.3, make: kiosk },
];
export { run };

/** What some of the other houses have besides what the table can say. */
export const EXTRA: Record<number, (b: Works, at: Built) => void> = {
  // 61: one low floor with a stepped gable in the middle.
  113071875: (b, { main: { f }, top }) => {
    const m = f.len / 2, css = '#b0a594', t = top + 0.1; b.shape('yellow', f, [[m - 2.6, t - 0.3], [m + 2.6, t - 0.3], [m + 2.6, t + 1.4], [m, t + 3.2], [m - 2.6, t + 1.4]], 0.08, css); b.bar(f, m - 2.6, m + 2.6, t - 0.3, t + 1.4, -1.6, 0.07, css, 0.95);
    for (const s of [-1, 1]) b.rake('stone', f, s < 0 ? [m - 2.8, t + 1.4] : [m, t + 3.2], s < 0 ? [m, t + 3.2] : [m + 2.8, t + 1.4], 0.2, -0.5, 0.22, '#cfc6b6'); b.panel('glass', f, m - 0.9, m + 0.9, t + 0.1, t + 1.7, 0.1, '#ffffff', 1, GLASS.cross);
    for (const x of [m - 5.2, m + 5.2]) if (x > 1.2 && x < f.len - 1.2) { b.bar(f, x - 0.9, x + 0.9, t, t + 1.5, -2, -0.5, css); b.panel('glass', f, x - 0.6, x + 0.6, t + 0.35, t + 1.3, -0.47, '#ffffff', 1, GLASS.cross); b.bar(f, x - 1.05, x + 1.05, t + 1.5, t + 1.65, -2, -0.35, '#8d4a38'); }
  },
  // 53: white pillars between the shop windows and a row of round windows over them.
  70498502: (b, { main: { f }, base }) => {
    const n = 5, round = (x: number, r: number): Spot[] => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [x + Math.cos(a) * r, base - 0.42 + Math.sin(a) * r]; });
    b.bar(f, 0, f.len, base - 1, base + 0.1, 0, 0.3, '#bac4e4'); for (let i = 0; i < n; i++) { const x = ((i + 0.5) * f.len) / n; b.shape('stone', f, round(x, 0.46), 0.33, '#f4f3ee'); b.shape('stone', f, round(x, 0.34), 0.35, '#39485a'); }
  },
  // 49, once a stable for the tram horses: a strip of red brick under the roof.
  70498509: (b, { main: { f }, top }) => { b.panel('brick', f, 0, f.len, top - 1.15, top - 0.5, 0.05, '#d98a74'); for (let x = 0.2; x < f.len - 0.4; x += 0.8) b.bar(f, x, x + 0.3, top - 1.4, top - 1.15, 0, 0.1, '#b0563f'); },
  // Soria Moria: a half-round colonnade on the corner.
  72756607: (b, { walls: list, base }) => {
    const bow = list.filter(({ kind, f }) => { const [u, , v] = b.at(f, f.len / 2, 0); return kind === 'front' && Math.hypot(u - 2107, v - 1963) < 7.5; });
    for (const { f, y0 } of bow) { const [u, , v] = b.at(f, 0, 0, 1.1); b.lathe('stone', [u, v], [[0.42, y0 - 0.6], [0.42, y0 + 0.2], [0.3, y0 + 0.35], [0.27, base - 0.9], [0.42, base - 0.7], [0.42, base - 0.5]], '#f0ede4', 10); b.bar(f, -0.6, f.len + 0.6, base - 0.5, base + 0.35, 0, 1.6, '#f0ede4'); const [p, , q] = b.at(f, f.len / 2, 0, 1.1); if (f.len > 3) b.lathe('stone', [p, q], [[0.42, y0 - 0.6], [0.42, y0 + 0.2], [0.3, y0 + 0.35], [0.27, base - 0.9], [0.42, base - 0.7], [0.42, base - 0.5]], '#f0ede4', 10); }
  },
};
