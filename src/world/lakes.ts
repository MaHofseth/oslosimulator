/**
 * Lakes with level water (areas/bogstad/plan.ts). The land of the map goes down under them and stands a little over them on the shore, so the water is laid
 * in whole squares of the terrain, a little out under the shore, and the land draws the line of the shore itself. No graphics.
 */
import { LAKES, type Lake } from './areas/bogstad/plan';
import { inside } from './index2d';

/** Metres: the squares of the terrain, and how far an outline has to be from a square to count as beside it. */
const GRID = 10;
interface Sheet { lake: Lake; box: [number, number, number, number]; rows: Map<number, [from: number, to: number][]> }
let sheets: Sheet[] | undefined;

/** The squares of a lake, row by row from the north, as runs from west to east: those whose middle or a corner is in the lake, and those the shore goes through. */
function sheet(lake: Lake): Sheet {
  const { p } = lake, xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2), box: Sheet['box'] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], [i0, j0, i1, j1] = box.map((v) => Math.floor(v / GRID)), wet = new Set<string>();
  for (let k = 0, m = p.length - 2; k < p.length; m = k, k += 2) { const n = Math.ceil(Math.hypot(p[k] - p[m], p[k + 1] - p[m + 1])); for (let q = 0; q <= n; q++) wet.add(`${Math.floor((p[m] + ((p[k] - p[m]) * q) / (n || 1)) / GRID)},${Math.floor((p[m + 1] + ((p[k + 1] - p[m + 1]) * q) / (n || 1)) / GRID)}`); }
  const rows: Sheet['rows'] = new Map();
  for (let j = j0; j <= j1; j++) {
    const runs: [number, number][] = [];
    for (let i = i0; i <= i1; i++) if (wet.has(`${i},${j}`) || inside((i + 0.5) * GRID, (j + 0.5) * GRID, p as number[])) { const last = runs[runs.length - 1]; if (last?.[1] === i) last[1]++; else runs.push([i, i + 1]); }
    rows.set(j, runs);
  }
  return { lake, box, rows };
}

/** What a square piece of the map has of the lakes: flat pieces of water [x0, z0, x1, z1, height]. */
export function water(x0: number, z0: number, size: number): number[][] {
  sheets ??= LAKES.map(sheet);
  return sheets.flatMap(({ lake, box, rows }) => {
    if (box[0] - GRID > x0 + size || box[2] + GRID < x0 || box[1] - GRID > z0 + size || box[3] + GRID < z0) return [];
    const out: number[][] = [];
    for (let j = Math.round(z0 / GRID); j < Math.round((z0 + size) / GRID); j++) for (const [a, b] of rows.get(j) ?? []) { const u = Math.max(a * GRID, x0), v = Math.min(b * GRID, x0 + size); if (v > u) out.push([u, j * GRID, v, (j + 1) * GRID, lake.y]); }
    // Rows that are the same as the one before make one piece with it.
    return out.reduce<number[][]>((l, q) => { const e = l.find((o) => o[3] === q[1] && o[0] === q[0] && o[2] === q[2]); if (e) e[3] = q[3]; else l.push(q); return l; }, []);
  });
}
let corners: Set<string> | undefined;
/** Whether a piece of water on the map is the shore of one of these lakes: what is painted there is the bank a little over the water, and not water. */
export function shore(p: readonly number[]): boolean {
  corners ??= new Set(LAKES.flatMap((l) => l.p.flatMap((x, i) => (i % 2 ? [] : [`${Math.round(x)},${Math.round(l.p[i + 1])}`]))));
  for (let i = 0; i < p.length; i += 2) if (corners.has(`${Math.round(p[i])},${Math.round(p[i + 1])}`)) return true;
  return false;
}
/** Metres: how far the wall that keeps people and cars off the water reaches down and up from it. */
const DOWN = 4, UP = 1.1, LONG = 40;
/** The shore as walls, nobody sees them: triangles, in pieces of so many sides that only those near by are looked at. */
export const shores = (): number[][] => LAKES.flatMap(({ y, p }) => {
  const out: number[][] = [];
  for (let k = 0; k < p.length; k += 2) {
    if (!((k / 2) % LONG)) out.push([]);
    const m = (k + 2) % p.length, [ax, az, bx, bz] = [p[k], p[k + 1], p[m], p[m + 1]], lo = y - DOWN, hi = y + UP;
    out[out.length - 1].push(ax, lo, az, bx, lo, bz, bx, hi, bz, ax, lo, az, bx, hi, bz, ax, hi, az);
  }
  return out;
});
