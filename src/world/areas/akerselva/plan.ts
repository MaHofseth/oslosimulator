/**
 * Akerselva from Sannerbrua down to Vaterland: its course, its water and the bridges over it, out of survey.ts. No graphics, and nothing
 * from decks.ts but its types, as decks.ts takes its bridges from here.
 */
import type { DeckPlan, Rail, Spot3 } from '../../decks';
import { BRIDGES, COURSE, EDGES, GRID } from './survey';

/** One point of the course, from upstream: the water's height, its width to the left and right of the way it runs, and the land at its edges. */
export interface Bend { x: number; z: number; water: number; l: number; r: number; dx: number; dz: number; s: number; edgeL: number; edgeR: number }
/** The bed lies so far under the water. */
export const DEEP = 1;
/** A drop in the water between two points of the course at least this big is white water. */
export const FALL = 0.45;

export const BENDS: readonly Bend[] = (() => {
  const out: Bend[] = [], n = COURSE.length / 5;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const p = (k: number, c: number): number => COURSE[Math.max(0, Math.min(n - 1, k)) * 5 + c], dx = p(i + 1, 0) - p(i - 1, 0), dz = p(i + 1, 1) - p(i - 1, 1), l = Math.hypot(dx, dz);
    if (i) s += Math.hypot(p(i, 0) - p(i - 1, 0), p(i, 1) - p(i - 1, 1));
    out.push({ x: p(i, 0), z: p(i, 1), water: p(i, 2), l: p(i, 3), r: p(i, 4), dx: dx / l, dz: dz / l, s, edgeL: EDGES[i * 2], edgeR: EDGES[i * 2 + 1] });
  }
  return out;
})();
/** A point `side` metres to the right of a bend (negative to the left), as out() in decks.ts. */
export const aside = (b: Bend, side: number): [number, number] => [b.x - b.dz * side, b.z + b.dx * side];

// ---------- where something is beside the water ----------
const CELL = 25, cells = new Map<string, number[]>();
for (let i = 0; i + 1 < BENDS.length; i++) {
  const a = BENDS[i], b = BENDS[i + 1], w = Math.max(a.l, a.r, b.l, b.r) + 30;
  for (let x = Math.floor((Math.min(a.x, b.x) - w) / CELL); x <= Math.floor((Math.max(a.x, b.x) + w) / CELL); x++) for (let z = Math.floor((Math.min(a.z, b.z) - w) / CELL); z <= Math.floor((Math.max(a.z, b.z) + w) / CELL); z++) {
    const k = `${x},${z}`, l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]);
  }
}
/** The nearest piece of the course: from bend `i` towards the next by `t`, `side` metres to the right, `out` metres past the water's edge (negative over the water), and the water's height there. */
export interface Beside { i: number; t: number; side: number; out: number; water: number; edge: number; s: number }
export function beside(x: number, z: number): Beside | undefined {
  let best: Beside | undefined, near = Infinity;
  for (const i of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
    const a = BENDS[i], b = BENDS[i + 1], ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz, raw = ((x - a.x) * ux + (z - a.z) * uz) / l2, t = Math.max(0, Math.min(1, raw));
    if ((i === 0 && raw < -0.01) || (i === BENDS.length - 2 && raw > 1.01)) continue; // past the ends the land is as it is
    const d = Math.hypot(x - a.x - ux * t, z - a.z - uz * t);
    if (d >= near) continue;
    near = d;
    const side = (-(x - a.x) * uz + (z - a.z) * ux) / Math.sqrt(l2), m = (p: number, q: number): number => p + (q - p) * t;
    best = { i, t, side, out: Math.abs(side) - (side < 0 ? m(a.l, b.l) : m(a.r, b.r)), water: m(a.water, b.water), edge: side < 0 ? m(a.edgeL, b.edgeL) : m(a.edgeR, b.edgeR), s: m(a.s, b.s) };
  }
  return best;
}
/** The height of the water at a place over it. */
export function water(x: number, z: number): number | undefined { const b = beside(x, z); return b && b.out < 0 ? b.water : undefined; }

// ---------- the land beside it ----------
const land = new Map<number, number>(), key = (i: number, j: number): number => i * 100003 + j;
for (const row of GRID.rows.trim().split('\n')) { const [j, i0, ...v] = row.split(' ').map(Number); v.forEach((y, k) => land.set(key(i0 + k, j), y / 100)); }
/**
 * The land by the water as it was measured, bilinear on the 5 m grid the ground is drawn on, and the map's own (`coarse`) where that is not
 * all known: at the edge of what was measured it is the map's already.
 */
export function bank(x: number, z: number, coarse: number): number {
  const fx = (x - GRID.x0) / GRID.step, fz = (z - GRID.z0) / GRID.step, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  let sum = 0;
  for (const [a, b, w] of [[i, j, (1 - u) * (1 - v)], [i + 1, j, u * (1 - v)], [i, j + 1, (1 - u) * v], [i + 1, j + 1, u * v]]) {
    if (w < 1e-9) continue;
    const h = land.get(key(a, b)); if (h === undefined) return coarse;
    sum += h * w;
  }
  return sum;
}
/** Whether the measured land reaches here. */
export const measured = (x: number, z: number): boolean => land.has(key(Math.round((x - GRID.x0) / GRID.step), Math.round((z - GRID.z0) / GRID.step)));

// ---------- the bridges ----------
export type Bridge = (typeof BRIDGES)[number];
/** Stone arches carry the streets; the paths go over on decks of steel or wood with railings. Over Nybrua's edges stand the railings of areas/lokka. */
const rails = (b: Bridge): Rail => (b.arch ? 'wall' : 'bars');
export const PLANS: readonly (DeckPlan & { bridge: Bridge })[] = BRIDGES.map((b) => ({
  bridge: b, name: b.name || `Akerselva ${b.id}`, line: b.line.map(([x, z, y]): Spot3 => [x, z, y]), half: [b.half, b.half] as const,
  thick: b.arch ? 1 : b.foot ? 0.55 : 0.9, beam: b.arch ? 0.5 : 0.3, rails: [rails(b), rails(b)] as const, foot: b.foot, walk: !b.foot, abut: [false, false] as const,
}));
