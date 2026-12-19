import { walls } from '../../jernbanetorget/kit';
import type { Face, Opening, Point, Spot } from '../../landmarks/builder';
import { PLAIN, type Plan, type Works } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import { block, site } from './parts';
import { DECAL } from './textures';

const BRICK = '#f8dccd', PALE = '#d8cbb2', SLATE = '#747a80', COPPER = '#86b39d', GRANITE = '#a7a298', IRON = '#2b2f31';
/** The floor of the church: its hill is five metres higher at the choir than by the street. */
const FLOOR = 50, at = (h: number): number => FLOOR + h, DEEP = 44;
/** Heights over the floor. Only the proportions are from photographs; no source for the height of the tower was found. */
const EAVES = 10.5, RIDGE = 24, TOWER = 27, TOP = 58;

interface Lancet { x: number; w: number; y0: number; y1: number }
/** Wall with pointed windows: bars of pale stone in front of dark glass, under a brick arch with a pale edge. */
function pierced(b: Works, f: Face, x0: number, x1: number, y0: number, y1: number, list: Lancet[], bars = true): void {
  b.wall('brick', f, x0, x1, y0, y1, BRICK, list.map((o): Opening => ({ ...o, depth: 0.4, fill: GLASS.night })));
  for (const o of list) {
    const a = o.x - o.w / 2, c = o.x + o.w / 2, spring = o.y1 - o.w * 0.866, n = 4, arc = (i: number, r: number): Spot => { const t = (Math.PI / 3) * (i / n); return [c - Math.cos(t) * r, spring + Math.sin(t) * r]; };
    if (bars) b.panel('decal', f, a, c, o.y0, o.y1, -0.36, '#ffffff', 1, DECAL.tracery);
    for (let i = 0; i < n; i++) for (const s of [1, -1]) {
      const m = (q: Spot): Spot => (s > 0 ? q : [2 * o.x - q[0], q[1]]), p = m(arc(i, o.w)), q = m(arc(i + 1, o.w)), P = m(arc(i, o.w + 0.2)), Q = m(arc(i + 1, o.w + 0.2)), corner = m([a, o.y1]);
      b.shape('brick', f, s > 0 ? [corner, p, q] : [corner, q, p], 0.005, BRICK); b.shape('stone', f, s > 0 ? [P, p, q, Q] : [Q, q, p, P], 0.06, PALE);
    }
    b.bar(f, a - 0.15, c + 0.15, o.y0 - 0.2, o.y0, 0, 0.14, PALE);
  }
}

/** Steep gable with a wall under it: copper or slate behind, a pale coping, a cross on top. */
function gable(b: Works, f: Face, x0: number, x1: number, y: number, h: number, deep: number, css: string, wall = BRICK): void {
  const m = (x0 + x1) / 2, p = (x: number, t: number, o: number): Point => b.at(f, x, t, o);
  b.shape('brick', f, [[x0, y], [x1, y], [m, y + h]], 0.02, wall);
  b.quad('top', p(x0 - 0.15, y - 0.1, 0.15), p(m, y + h, 0.15), p(m, y + h, -deep), p(x0 - 0.15, y - 0.1, -deep), css, [0, 0, 1, 1]); b.quad('top', p(m, y + h, 0.15), p(x1 + 0.15, y - 0.1, 0.15), p(x1 + 0.15, y - 0.1, -deep), p(m, y + h, -deep), css, [0, 0, 1, 1]);
  b.rake('stone', f, [x0 - 0.15, y - 0.1], [m, y + h], 0.28, -0.1, 0.2, PALE); b.rake('stone', f, [m, y + h], [x1 + 0.15, y - 0.1], 0.28, -0.1, 0.2, PALE);
}
const ring = (u: number, v: number, r: number, n = 8): Plan => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [u + Math.cos(a) * r, v + Math.sin(a) * r]; });
/** A point of slate or copper over a plan. Snow slides off the copper, which is far steeper. */
const cone = (b: Works, p: Plan, y: number, tip: Point, css: string): void => p.forEach((q, i) => { const r = p[(i + 1) % p.length]; b.quad(css === COPPER ? 'stone' : 'top', [q[0], y, q[1]], [r[0], y, r[1]], tip, tip, css, css === COPPER ? PLAIN : [0, 0, 1, 4]); });

/**
 * Uranienborg kirke (Balthazar Lange, 1886): red brick, with the tower over the main door towards Holtegata, steep gables
 * under its spire, a stair turret on either side, buttresses between pointed windows and a choir with many sides.
 */
export function church(b: Works, p: number[]): void {
  const s = site(p), M = 11.95, plan = (u0: number, v0: number, u1: number, v1: number): Plan => block(s, u0, v0, u1, v1), P = (u: number, v: number, y: number): Point => { const [x, z] = s.at(u, v); return [x, y, z]; };
  // Nave and choir.
  const nave = plan(1.45, 10.7, 22.45, 40), bays = [12.4, 17.3, 22.2, 27, 31.8, 36.8];
  for (const [i, f] of walls(nave).entries()) {
    const side = i === 1 || i === 3;
    pierced(b, f, 0, f.len, DEEP, at(EAVES), side ? bays.map((v) => ({ x: (i === 1 ? v : 50.7 - v) - 10.7, w: 2.1, y0: at(2.9), y1: at(9.4) })) : i ? [] : [{ x: 3, w: 1.5, y0: at(3), y1: at(8.4) }, { x: 18, w: 1.5, y0: at(3), y1: at(8.4) }]);
    if (side) for (const v of [9.9, 14.9, 19.8, 24.6, 29.4, 34.3, 39.4]) {
      const x = (i === 1 ? v : 50.7 - v) - 10.7, q = (t: number, y: number, o: number): Point => b.at(f, x + t, y, o);
      b.slab('brick', f, x - 0.6, x + 0.6, DEEP, at(5.4), 0, 1.15, BRICK, 1, false); b.slab('brick', f, x - 0.6, x + 0.6, at(5.4), at(8.4), 0, 0.7, BRICK, 1, false);
      for (const [y, o, r] of [[5.4, 1.2, 0.8], [8.4, 0.75, 1]] as const) { b.quad('top', q(-0.66, at(y), o), q(0.66, at(y), o), q(0.66, at(y + r), o > 1 ? 0.68 : 0), q(-0.66, at(y + r), o > 1 ? 0.68 : 0), SLATE, PLAIN); for (const t of [-0.6, 0.6]) b.quad('stone', q(t, at(y), o), q(t, at(y), 0), q(t, at(y + r), o > 1 ? 0.68 : 0), q(t, at(y + r), o > 1 ? 0.68 : 0), PALE, PLAIN, 0.85); }
    }
  }
  b.cornice(nave, at(EAVES - 0.5), [[0.25, 0.12], [0.25, 0.3]], PALE); b.belt(nave, at(2.3), at(2.5), 0.1, PALE); b.belt(nave, DEEP, at(0.9), 0.14, GRANITE, 0.95);
  const eaves = at(EAVES - 0.1), o = 0.45, a = P(M, 10.7 - 0.1, at(RIDGE)), c = P(M, 34, at(RIDGE)), [sw, se, ne, nw] = [P(1.45 - o, 10.6, eaves), P(22.45 + o, 10.6, eaves), P(22.45 + o, 40 + o, eaves), P(1.45 - o, 40 + o, eaves)];
  b.quad('top', se, ne, c, a, SLATE, [0, 0, 7, 4]); b.quad('top', nw, sw, a, c, SLATE, [0, 0, 7, 4]); b.quad('top', ne, nw, c, c, SLATE, [0, 0, 5, 3]);
  const front = walls(nave)[0]; b.shape('brick', front, [[0, at(EAVES)], [21, at(EAVES)], [10.5, at(RIDGE)]], 0, BRICK); b.rake('stone', front, [-0.3, eaves - 0.3], [10.5, at(RIDGE)], 0.35, -0.2, 0.2, PALE); b.rake('stone', front, [10.5, at(RIDGE)], [21.3, eaves - 0.3], 0.35, -0.2, 0.2, PALE);
  const choir: Plan = ([[6.3, 39], [17.7, 39], [17.7, 48.2], [14.4, 51.5], [9.6, 51.5], [6.3, 48.2]] as const).map(([u, v]) => s.at(u, v));
  walls(choir).forEach((f, i) => { if (i) pierced(b, f, 0, f.len, DEEP, at(9), i === 1 || i === 5 ? [{ x: i === 1 ? 6.4 : f.len - 6.4, w: 1.5, y0: at(3), y1: at(8) }] : [{ x: f.len / 2, w: 1.7, y0: at(3), y1: at(8) }]); });
  b.cornice(choir, at(8.6), [[0.25, 0.12], [0.2, 0.3]], PALE); cone(b, choir, at(9), P(M, 42.5, at(18.5)), SLATE);
  for (const [u0, u1] of [[0.6, 6.4], [17.6, 23.5]]) { const q = plan(u0, 40, u1, 47.6); for (const f of walls(q)) { pierced(b, f, 0, f.len, DEEP, at(4.6), f.len > 6.5 ? [{ x: 2.4, w: 1, y0: at(1.8), y1: at(4) }, { x: 5.2, w: 1, y0: at(1.8), y1: at(4) }] : [], false); } b.cornice(q, at(4.4), [[0.25, 0.25]], PALE); cone(b, q, at(4.65), P((u0 + u1) / 2, 43.8, at(8)), SLATE); }
  // Stair turrets beside the tower.
  for (const u of [4.35, M * 2 - 4.35]) {
    const [x, v] = s.at(u, 9), t = ring(x, v, 2.05); for (const [i, f] of walls(t).entries()) pierced(b, f, 0, f.len, DEEP, at(13.4), i % 2 ? [{ x: f.len / 2, w: 0.5, y0: at(4 + i), y1: at(5.7 + i) }] : [], false);
    b.cornice(t, at(13.2), [[0.25, 0.12], [0.2, 0.28]], PALE); b.belt(t, at(2.3), at(2.5), 0.08, PALE); b.belt(t, DEEP, at(0.9), 0.12, GRANITE, 0.95); cone(b, ring(x, v, 2.35), at(13.6), [x, at(19.6), v], COPPER); b.post(x, v, at(19.4), at(20.6), 0.05, IRON, 4);
  }
  // The tower.
  const [tx, tv] = s.at(M, 7.1), tower = plan(M - 3.95, 3.15, M + 3.95, 11.05);
  for (const [i, f] of walls(tower).entries()) {
    const m = f.len / 2; pierced(b, f, 0, f.len, DEEP, at(TOWER), [...(i ? [] : [{ x: m, w: 3, y0: at(11.2), y1: at(16.6) }]), { x: m - 1.25, w: 1.5, y0: at(21.2), y1: at(26) }, { x: m + 1.25, w: 1.5, y0: at(21.2), y1: at(26) }]);
    gable(b, f, 0.9, f.len - 0.9, at(TOWER), 6.2, 3.6, COPPER); b.panel('decal', f, m - 1.15, m + 1.15, at(17.7), at(20), 0.14, '#ffffff', 1.1, DECAL.clock); b.bar(f, m - 1.3, m + 1.3, at(17.55), at(17.7), 0, 0.2, PALE);
    b.shape('stone', f, Array.from({ length: 8 }, (_, k): Spot => { const t = (k / 8) * Math.PI * 2; return [m + Math.cos(t) * 0.62, at(TOWER + 2.1) + Math.sin(t) * 0.62]; }), 0.06, PALE);
    if (i !== 2) for (const x of [0.1, f.len - 0.1]) { b.slab('brick', f, x - 0.6, x + 0.6, DEEP, at(17), 0, 0.75, BRICK, 1, false); const q = (t: number, y: number, d: number): Point => b.at(f, x + t, y, d); b.quad('top', q(-0.65, at(17), 0.8), q(0.65, at(17), 0.8), q(0.65, at(18.2), 0), q(-0.65, at(18.2), 0), PALE, PLAIN); }
  }
  for (const y of [9.6, 17, 20.4]) b.belt(tower, at(y), at(y + 0.25), 0.12, PALE); b.belt(tower, at(TOWER - 0.3), at(TOWER + 0.1), 0.25, PALE); b.belt(tower, DEEP, at(0.9), 0.16, GRANITE, 0.95);
  for (const [x, v] of tower) { const t = ring(x, v, 0.85); for (const f of walls(t)) b.panel('brick', f, 0, f.len, at(18), at(TOWER + 4), 0, BRICK); b.belt(t, at(TOWER + 3.8), at(TOWER + 4.1), 0.12, PALE); cone(b, ring(x, v, 1), at(TOWER + 4.1), [x, at(TOWER + 9.4), v], COPPER); }
  cone(b, ring(tx, tv, 3.95), at(TOWER), [tx, at(TOP), tv], COPPER); b.lathe('stone', [tx, tv], [[0.3, at(TOP - 0.6)], [0.34, at(TOP - 0.2)], [0.02, at(TOP + 0.2)]], '#c9a24b', 6); b.post(tx, tv, at(TOP - 0.2), at(TOP + 3), 0.07, '#c9a24b', 5); const cross = walls(tower)[0]; b.bar({ ...cross, u: tx - cross.du * 0.8, v: tv - cross.dv * 0.8 }, 0, 1.6, at(TOP + 1.8), at(TOP + 1.95), -0.06, 0.06, '#c9a24b');
  // The door: a deep pointed opening under a gable of copper, and the stairs up from the street.
  const porch = plan(M - 3.6, 0.1, M + 3.6, 3.2), f = walls(porch)[0], m = f.len / 2;
  for (const [i, w] of walls(porch).entries()) if (i !== 2) { if (i) b.panel('brick', w, 0, w.len, DEEP, at(6), 0, BRICK); else b.panel('brick', w, 0, w.len, DEEP, at(6), 0, BRICK); b.panel('stone', w, 0, w.len, DEEP, at(0.1), 0.06, GRANITE, 0.95); }
  gable(b, f, -0.1, f.len + 0.1, at(6), 5.4, 3.3, COPPER);
  for (const [r, out, css] of [[2.2, 0.04, PALE], [1.85, 0.06, BRICK], [1.5, 0.08, PALE], [1.15, 0.1, '#5a3a24']] as const) { const n = 5, h = 2.9, arc = (i: number): Spot => { const t = (Math.PI / 3) * (i / n); return [m + r - Math.cos(t) * 2 * r, at(h) + Math.sin(t) * 2 * r]; }, left = Array.from({ length: n + 1 }, (_, i) => arc(i)), right = left.slice(0, n).map(([x, y]): Spot => [2 * m - x, y]); b.shape('stone', f, [[m - r, at(0.05)], [m + r, at(0.05)], ...right, ...left.reverse()], out, css); }
  b.bar(f, m - 0.04, m + 0.04, at(0.05), at(3), 0.1, 0.14, '#2f1d12'); for (const x of [-0.6, 0.6]) b.bar(f, m + x - 0.45, m + x + 0.45, at(1.5), at(1.6), 0.1, 0.13, IRON);
  b.steps(f, m - 3.2, m + 3.2, at(-3.9), at(0.05), 0, 7, GRANITE); for (const x of [m - 3.6, m + 3.2]) { b.rake('stone', f, [x, at(-4.2)], [x + 0.4, at(-4.2)], 0.01, 0, 0.01, GRANITE); const q = (d: number, y: number, e = 0): Point => b.at(f, x + e, at(y), d); for (const e of [0, 0.4]) b.quad('stone', q(7.2, -5, e), q(0, -5, e), q(0, 1, e), q(7.2, -3.1, e), GRANITE, PLAIN, 0.9); b.quad('top', q(7.2, -3.1), q(7.2, -3.1, 0.4), q(0, 1, 0.4), q(0, 1), GRANITE, PLAIN); b.quad('stone', q(7.2, -5), q(7.2, -5, 0.4), q(7.2, -3.1, 0.4), q(7.2, -3.1), GRANITE, PLAIN); }
  // The terrace wall on both sides of the stairs, with an iron railing.
  for (const [u0, u1] of [[-16, M - 3.65], [M + 3.65, 38]]) { const t = walls(plan(u0, 2, u1, 2.6)); for (const w of t) if (w.len > 1) b.panel('stone', w, 0, w.len, 44.5, 48.2, 0, GRANITE); b.cap(plan(u0 - 0.06, 1.94, u1 + 0.06, 2.66), 48.2, '#bdb8ae'); b.strip(t[0], 0, t[0].len, 48.2, 49.3, -0.3, DECAL.spears, 2.6); }
}
/** What the camera must not go through. */
export const bulk = (p: number[]): [Plan, number, number][] => { const s = site(p); return [[block(s, 1.45, 8, 22.45, 49), DEEP, at(EAVES + 3)], [block(s, 8, 0.1, 15.9, 11), DEEP, at(TOWER + 6)]]; };
