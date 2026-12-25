/**
 * The ground where the car roads lie at their own heights (bed.ts). The map's 10 m grid is drawn as it is, its corners where the roads put
 * them, but for the squares where its two triangles would miss the roads by more than TOL (LOOSE down their banks): those are cut into flat
 * pieces, first along the lines where the land bends (the edges of a road's shoulders and the foot of a high bank, Bed.creases) and then
 * across, until none misses by more. The points on an edge of the grid are the same for the squares on either side, and any point a cut makes
 * on an edge another piece has goes into that piece too, so no crack opens. No graphics: the worker that makes the ground uses it.
 */
import { FINE_STEP } from '../cuts/site';
import { roadbed } from '../land';
import { CLEAR, bedAt, type Bed } from './bed';

/** Metres a road must cut or fill the land by before the edges of its shoulders are lines to cut the ground along. */
export const LEAST = 0.04;
const E = 1e-7;
/** Metres within which points where lines cross the grid count as one, and below which a cut would leave a sliver. */
const NEAR = 0.05;
/** Metres the roads may move the land at a corner of the grid and still count as leaving it be. */
const STILL = 0.005;
/** Metres one corner of a square may lie off the plane of the other three before a square by a track keeps the grid's own fold. */
const FOLD = 0.1;
/** Metres the ground drawn may be off the roads' heights before a square or a piece of one is cut further. */
export const TOL = 0.04;
/** The same off the roads and their shoulders, down their banks. */
export const LOOSE = 0.25;
/** How many times an edge of the grid is halved, at most, to follow the roads. */
const DEPTH = 3;
/** How many times a piece of a square may be cut, and every how many metres it is looked at. */
const CUTS = 6, LOOK = 10 / 3;
/** STOPS: a piece still so many metres off may be cut on, as many times again: where a wall holds a road up behind a platform (stops/shelf.ts). */
const GROSS = 0.5;
/** Metres beside an edge of the grid within which rails hold it down. */
const SIDE = 0.5;
/** Twice the area in square metres under which a triangle is let be. */
const THIN = 0.4;
/** How many times more ground drawn over a rail counts than ground a little off elsewhere. */
const BURIED = 6;

type P = [x: number, z: number, y: number];
export interface Finer {
  readonly size: number;
  /** Whether the square of the grid with its corner nearest the origin at (x, z) is cut along the roads. */
  moved(x: number, z: number): boolean;
  /** The height of a corner of the grid as drawn. */
  corner(x: number, z: number): number;
  /** The ground as drawn, for what lies on it; undefined in the squares drawn by a place with land of its own. */
  drawn(x: number, z: number): number | undefined;
  /** Cuts a shape lying within one square (x, z flat) where the ground there is cut, for marks laid on it. */
  split(p: number[], put: (p: number[]) => void): void;
  /** The pieces a square is drawn as: each a convex outline, its corners at their own heights, drawn as fan() has it. */
  pieces(x: number, z: number): P[][];
  /** The height of a point on an edge of the grid, as the squares on either side draw it. */
  rim(x: number, z: number): number;
  /** The land without the roads. */
  land(x: number, z: number): number;
  /** Whether the square of the grid a place is in is drawn as the grid's, not by a place with land of its own. */
  open(x: number, z: number): boolean;
  /** The points the squares have on a line of the grid between (ax, az) and (bx, bz), from a to b, ends left out. */
  between(ax: number, az: number, bx: number, bz: number): [number, number][];
}

/**
 * For squares of `size` metres. `grid(x, z)` is the height of the land as the grid draws it; `own(x, z)` says whether the square at (x, z) is
 * drawn by somebody else (land.ts's places with finer land).
 */
export function finer(size: number, grid: (x: number, z: number) => number | undefined, own: (x: number, z: number) => boolean): Finer {
  const g = (x: number, z: number): number => grid(x, z) ?? 0, key = (x: number, z: number): number => (Math.round(x * 64) + 2e7) * 4e7 + Math.round(z * 64) + 2e7;
  const knives = new Map<number, number[]>(), corners = new Map<number, number>(), edges = new Map<number, number[]>(), lines = new Map<number, number[]>(), cut = new Map<number, P[][]>();
  let inside = false;
  /** The land with the roads in it. */
  const bed = (x: number, z: number): number => { const h = roadbed(x, z, g(x, z)); inside = !!bedAt(x, z)?.inside; return h; };
  /** How far off the ground may be drawn at the place bed() was last asked about. */
  const slack = (): number => (inside ? TOL : LOOSE);
  /** The same at a corner of the grid, kept. */
  const corner = (x: number, z: number): number => {
    const i = Math.round(x / size), j = Math.round(z / size), k = (i + 1e5) * 2e5 + j + 1e5; let h = corners.get(k);
    if (h === undefined) corners.set(k, h = bed(i * size, j * size));
    return h;
  };
  const floor = (v: number): number => Math.floor(v / size + 1e-9) * size;
  /** The lines that cross a box, from the bed of the chunk its middle is in. */
  const creases = (x0: number, z0: number, x1: number, z1: number): number[] => bedAt((x0 + x1) / 2, (z0 + z1) / 2)?.creases(x0, z0, x1, z1, g, LEAST) ?? [];
  const across = (x: number, z: number): number[] => { const k = key(x, z); let l = lines.get(k); if (!l) lines.set(k, l = own(x, z) ? [] : creases(x, z, x + size, z + size)); return l; };
  /**
   * The points along an edge of the grid, from (x, z) along x (dir 0) or z (dir 1), as distances along it with their heights, its ends included:
   * as few as keep it within TOL of the roads (LOOSE off them), first where lines cross it, then halfway between. The same for the squares on
   * either side, which draw it so.
   */
  const edge = (x: number, z: number, dir: 0 | 1): number[] => {
    const k = key(x, z) * 2 + dir; let e = edges.get(k);
    if (!e) {
      const bx = dir ? x : x + size, bz = dir ? z + size : z, at: number[] = [];
      const h = (s: number): number => bed(dir ? x : x + s, dir ? z + s : z);
      e = [0, corner(x, z), size, corner(bx, bz)];
      const mid = bedAt((x + bx) / 2, (z + bz) / 2); if (mid && (mid.reaches((x + bx) / 2, (z + bz) / 2) || mid.track(x, z, bx, bz))) {
        // The lines across the square it is an edge of touch it, and those beside the rails, which count only where it would miss the land there.
        const l = [...across(x, z), ...(bedAt((x + bx) / 2, (z + bz) / 2)?.flanks(x, z, bx, bz) ?? [])];
        for (let i = 0; i < l.length; i += 4) {
          const [ax, az, cx, cz] = [l[i], l[i + 1], l[i + 2], l[i + 3]], d = dir ? cx - ax : cz - az; // across the edge
          if (Math.abs(d) < 1e-12) continue;
          const u = ((dir ? x : z) - (dir ? ax : az)) / d; if (u < -E || u > 1 + E) continue;
          const s = (dir ? az + (cz - az) * u : ax + (cx - ax) * u) - (dir ? z : x);
          if (s > NEAR && s < size - NEAR) at.push(s);
        }
        const line = (s: number): number => { let i = 2; while (i < e!.length - 2 && e![i] < s) i += 2; return e![i - 1] + ((e![i + 1] - e![i - 1]) * (s - e![i - 2])) / (e![i] - e![i - 2]); };
        const put = (s: number, y: number): void => { let i = 0; while (e![i] < s) i += 2; e!.splice(i, 0, s, y); };
        // Where no line crosses it and the roads move neither end, they leave it be.
        if (!at.length && Math.abs(e[1] - g(x, z)) < STILL && Math.abs(e[3] - g(bx, bz)) < STILL) { edges.set(k, e); return e; }
        const ys = at.map((s) => [h(s), slack()]);
        for (;;) {
          let best = -1, most = 0;
          at.forEach((s, i) => { const miss = Math.abs(ys[i][0] - line(s)) - ys[i][1]; if (miss > most && e!.every((q, j) => j % 2 || Math.abs(q - s) > NEAR)) { most = miss; best = i; } });
          if (best < 0) break;
          put(at[best], ys[best][0]);
        }
        const fill = (s0: number, h0: number, s1: number, h1: number, d: number, out: number[]): void => {
          if (d >= DEPTH || s1 - s0 < 4 * NEAR) return;
          const m = (s0 + s1) / 2, hm = h(m); if (Math.abs(hm - (h0 + h1) / 2) <= slack()) return;
          fill(s0, h0, m, hm, d + 1, out); out.push(m, hm); fill(m, hm, s1, h1, d + 1, out);
        };
        const out = [e[0], e[1]];
        for (let i = 2; i < e.length; i += 2) { fill(e[i - 2], e[i - 1], e[i], e[i + 1], 0, out); out.push(e[i], e[i + 1]); }
        e = out;
        // And where rails cross it, or lie right beside it, it goes no higher than they allow, however little it is off there.
        const r = rails(Math.min(x, bx) - SIDE, Math.min(z, bz) - SIDE, Math.max(x, bx) + SIDE, Math.max(z, bz) + SIDE, g);
        for (let i = 0; i < r.length; i += 6) {
          const s = bx === x ? r[i + 1] - z : r[i] - x; if (s < NEAR || s > size - NEAR || line(s) <= r[i + 2] || e.some((q, j) => j % 2 === 0 && Math.abs(q - s) < 2 * NEAR)) continue;
          const y = h(s); if (y < line(s)) put(s, y);
        }
      }
      edges.set(k, e);
    }
    return e;
  };
  /** The height of a point on an edge of the grid, as both squares beside it draw it. */
  const along = (x: number, z: number): number => {
    const onX = Math.abs(x / size - Math.round(x / size)) < 1e-9, onZ = Math.abs(z / size - Math.round(z / size)) < 1e-9;
    if (onX && onZ) return corner(x, z);
    const e = onX ? edge(Math.round(x / size) * size, floor(z), 1) : edge(floor(x), Math.round(z / size) * size, 0), s = onX ? z - floor(z) : x - floor(x);
    let i = 2; while (i < e.length - 2 && e[i] < s) i += 2;
    const u = (s - e[i - 2]) / (e[i] - e[i - 2] || 1);
    return e[i - 1] + (e[i + 1] - e[i - 1]) * Math.max(0, Math.min(1, u));
  };
  const off = new Map<number, boolean>();
  const moved = (x: number, z: number): boolean => {
    x = floor(x); z = floor(z);
    const k = key(x, z); let m = off.get(k);
    if (m !== undefined) return m;
    m = false;
    const mid = own(x, z) ? undefined : bedAt(x + size / 2, z + size / 2), track = !!mid?.track(x, z, x + size, z + size);
    if (mid && (track || mid.reaches(x + size / 2, z + size / 2))) {
      const l = across(x, z), c00 = corner(x, z) - g(x, z), c10 = corner(x + size, z) - g(x + size, z), c01 = corner(x, z + size) - g(x, z + size), c11 = corner(x + size, z + size) - g(x + size, z + size);
      // Where no line crosses it and the roads move none of its corners, they leave it be (as edge() does).
      if (track || l.length || Math.abs(c00) >= STILL || Math.abs(c10) >= STILL || Math.abs(c01) >= STILL || Math.abs(c11) >= STILL) {
        m = edge(x, z, 0).length > 4 || edge(x, z, 1).length > 4 || edge(x + size, z, 1).length > 4 || edge(x, z + size, 0).length > 4;
        // Or the roads bend it within, where the grid's two triangles would miss them: looked for along the lines across it, and in its middle.
        const test: number[] = l.length ? [x + size / 3, z + size / 3, x + (size * 2) / 3, z + (size * 2) / 3, x + size / 2, z + size / 2] : [];
        for (let i = 0; i < l.length; i += 4) clip(l, i, x, z, x + size, z + size, 4, (px, pz) => test.push(px, pz));
        for (let i = 0; i < test.length && !m; i += 2) {
          const px = test[i], pz = test[i + 1], d = bed(px, pz) - g(px, pz), t = slack(), u = (px - x) / size, v = (pz - z) / size;
          m = Math.abs(d - (u + v < 1 ? c00 + (c10 - c00) * u + (c01 - c00) * v : c11 + (c01 - c11) * (1 - u) + (c10 - c11) * (1 - v))) > t;
        }
        // Or over the rails of a track.
        if (!m) { const r = rails(x, z, x + size, z + size, g), h = (a: number, b: number): number => corner(x + a * size, z + b * size); for (let i = 0; i < r.length && !m; i += 6) { const u = (r[i] - x) / size, v = (r[i + 1] - z) / size; m = (u + v < 1 ? h(0, 0) * (1 - u - v) + h(1, 0) * u + h(0, 1) * v : h(1, 1) * (u + v - 1) + h(0, 1) * (1 - u) + h(1, 0) * (1 - v)) > r[i + 2]; } }
      }
    }
    off.set(k, m);
    return m;
  };
  const pieces = (x: number, z: number): P[][] => {
    x = floor(x); z = floor(z);
    const k = key(x, z); let out = cut.get(k);
    if (!out) {
      // The outline, with the points where lines cross its edges, then cut along every line.
      const ring: P[] = [], side = (e: number[], put: (s: number, y: number) => P, back: boolean): void => {
        const n = e.length / 2; for (let i = 0; i < n - 1; i++) { const q = back ? n - 1 - i : i; ring.push(put(e[q * 2], e[q * 2 + 1])); }
      };
      side(edge(x, z, 0), (s, y) => [x + s, z, y], false);
      side(edge(x + size, z, 1), (s, y) => [x + size, z + s, y], false);
      side(edge(x, z + size, 0), (s, y) => [x + s, z + size, y], true);
      side(edge(x, z, 1), (s, y) => [x, z + s, y], true);
      const height = (p: P[]): void => { for (const v of p) if (Number.isNaN(v[2])) v[2] = v[0] <= x + E || v[0] >= x + size - E || v[1] <= z + E || v[1] >= z + size - E ? along(v[0], v[1]) : bed(v[0], v[1]); };
      const knife: number[] = [];
      // STOPS: beside a platform by the heights themselves: the map's land under the square is two planes, and a piece may lie on both.
      const close = !!bedAt(x + size / 2, z + size / 2)?.station(x + size / 2, z + size / 2), under = close ? (): number => 0 : g;
      // By a track first from corner to corner, where the map's two triangles meet at an angle there: a piece on both would leave a hole beside the
      // track where a bank falls away in one of them.
      const fold = !close && Math.abs(g(x, z) + g(x + size, z + size) - g(x + size, z) - g(x, z + size)) > FOLD && !!bedAt(x + size / 2, z + size / 2)?.track(x, z, x + size, z + size);
      out = refine(ring, across(x, z), [x, z, x + size, z + size], height, under, (px, pz) => [bed(px, pz) - under(px, pz), slack()], knife, close, rails(x, z, x + size, z + size, g), fold);
      knives.set(k, knife);
      cut.set(k, out);
    }
    return out;
  };
  const drawn = (x: number, z: number): number | undefined => {
    const sx = floor(x), sz = floor(z);
    if (own(sx, sz)) return undefined;
    if (!moved(sx, sz)) {
      const u = (x - sx) / size, v = (z - sz) / size, c = (a: number, b: number): number => corner(sx + a * size, sz + b * size);
      return u + v < 1 ? c(0, 0) + (c(1, 0) - c(0, 0)) * u + (c(0, 1) - c(0, 0)) * v : c(1, 1) + (c(0, 1) - c(1, 1)) * (1 - u) + (c(1, 0) - c(1, 1)) * (1 - v);
    }
    for (const p of pieces(sx, sz)) { const t = fan(p), q = t.includes(p.length) ? [...p, middle(p)] : p; for (let i = 0; i < t.length; i += 3) { const y = within(q[t[i]], q[t[i + 1]], q[t[i + 2]], x, z); if (y !== undefined) return y; } }
    return bed(x, z);
  };
  const split = (p: number[], put: (p: number[]) => void): void => {
    let mx = 0, mz = 0; for (let i = 0; i < p.length; i += 2) { mx += (p[i] * 2) / p.length; mz += (p[i + 1] * 2) / p.length; }
    const sx = floor(mx), sz = floor(mz);
    if (!moved(sx, sz)) return put(p);
    let parts: P[][] = [[]]; for (let i = 0; i < p.length; i += 2) parts[0].push([p[i], p[i + 1], 0]);
    pieces(sx, sz); const l = knives.get(key(sx, sz)) ?? []; // along the cuts the ground there was cut along
    for (let i = 0; i < l.length; i += 4) parts = parts.flatMap((q) => halve(q, l[i], l[i + 1], l[i + 2], l[i + 3]));
    for (const q of parts) if (q.length > 2) put(q.flatMap((v) => [v[0], v[1]]));
  };
  const between = (ax: number, az: number, bx: number, bz: number): [number, number][] => {
    const dir: 0 | 1 = Math.abs(ax - bx) < 1e-6 ? 1 : 0, lo = dir ? Math.min(az, bz) : Math.min(ax, bx), hi = dir ? Math.max(az, bz) : Math.max(ax, bx), out: [number, number][] = [];
    for (let s = floor(lo); s < hi - 1e-9; s += size) {
      const e = dir ? edge(Math.round(ax / size) * size, s, 1) : edge(s, Math.round(az / size) * size, 0);
      for (let i = 2; i < e.length - 2; i += 2) { const v = s + e[i]; if (v > lo + 1e-6 && v < hi - 1e-6) out.push(dir ? [ax, v] : [v, az]); }
      if (s + size > lo + 1e-6 && s + size < hi - 1e-6) out.push(dir ? [ax, s + size] : [s + size, az]); // a corner of the grid
    }
    return (dir ? az > bz : ax > bx) ? out.reverse() : out;
  };
  return { size, moved, corner, drawn, split, pieces, rim: along, land: g, between, open: (x, z) => !own(floor(x), floor(z)) };
}

/** The places along the rails in a box (Bed.tops) but those where the road itself lies over them, as where it crosses. `land` is the land under the roads. */
const rails = (x0: number, z0: number, x1: number, z1: number, land: (x: number, z: number) => number): number[] => {
  const l = bedAt((x0 + x1) / 2, (z0 + z1) / 2)?.tops(x0, z0, x1, z1) ?? [], out: number[] = [];
  for (let i = 0; i < l.length; i += 6) if (roadbed(l[i], l[i + 1], land(l[i], l[i + 1])) < l[i + 2]) out.push(l[i], l[i + 1], l[i + 2], l[i + 3], l[i + 4], l[i + 5]);
  return out;
};

/**
 * Places along the part of the segment at l[i] (ax, az, bx, bz) within the box x0, z0, x1, z1: n of them evenly between its ends there, or
 * as many as leave LOOK metres between them if n is 0.
 */
function clip(l: number[], i: number, x0: number, z0: number, x1: number, z1: number, n: number, put: (x: number, z: number) => void, look = LOOK): void {
  const ax = l[i], az = l[i + 1], dx = l[i + 2] - ax, dz = l[i + 3] - az; let t0 = 0, t1 = 1;
  const side = (p: number, q: number): void => { if (Math.abs(p) < 1e-12) { if (q < 0) t1 = -1; return; } const t = q / p; if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); };
  side(-dx, ax - x0); side(dx, x1 - ax); side(-dz, az - z0); side(dz, z1 - az);
  if (t1 <= t0) return;
  const m = n || Math.max(2, Math.ceil((Math.hypot(dx, dz) * (t1 - t0)) / look));
  for (let q = 1; q < m; q++) { const t = t0 + ((t1 - t0) * q) / m; put(ax + dx * t, az + dz * t); }
}

/**
 * The triangles of a flat, convex outline, as their corners: fanned from one corner whose triangles all have some size (not one beside points
 * in line on an edge, whose triangles would cut across them), or else from its middle.
 */
function fan(p: P[]): number[] {
  const n = p.length, area = (a: P, b: P, c: P): number => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]), out: number[] = [];
  for (let i = 0; i < n; i++) {
    let ok = true; for (let j = 1; j < n - 1 && ok; j++) ok = Math.abs(area(p[i], p[(i + j) % n], p[(i + j + 1) % n])) > 1e-6;
    if (ok) { for (let j = 1; j < n - 1; j++) out.push(i, (i + j) % n, (i + j + 1) % n); return out; }
  }
  // From its middle, a point more at index n (middle()).
  const m = middle(p);
  for (let j = 0; j < n; j++) if (Math.abs(area(m, p[j], p[(j + 1) % n])) > 1e-9) out.push(n, j, (j + 1) % n);
  return out;
}
const middle = (p: P[]): P => { const m: P = [0, 0, 0]; for (const q of p) { m[0] += q[0] / p.length; m[1] += q[1] / p.length; m[2] += q[2] / p.length; } return m; };

/**
 * Cuts a flat, convex outline lying in the box x0, z0, x1, z1 where it misses the land with the roads in it by more than it may: along the
 * line of `l` (ax, az, bx, bz, …) through the place it misses most, or else across it there, and again. `height` puts heights on the corners
 * of a piece; `base` is the land under the roads, and `probe(x, z)` how far the roads lift it at a place and how far off that may be drawn.
 * The lines it was cut along go in `knife`.
 */
function refine(ring: P[], l: number[], box: readonly number[], height: (p: P[]) => void, base: (x: number, z: number) => number, probe: (x: number, z: number) => readonly [number, number], knife: number[] = [], /** STOPS: looked at more closely, beside a platform. */ close = false, /** Places along rails it must stay under (Bed.tops). */ tops: readonly number[] = [], /** Cut from corner to corner first, as the grid is. */ fold = false): P[][] {
  // Where to look: along the lines, every few metres, and over a grid.
  const test: number[] = [], dev: number[] = [], slack: number[] = [], [x0, z0, x1, z1] = box;
  for (let i = 0; i < l.length; i += 4) clip(l, i, x0, z0, x1, z1, 0, (px, pz) => test.push(px, pz, i), close ? LOOK / 6 : LOOK);
  const nx = Math.max(1, Math.round((x1 - x0) / LOOK)), nz = Math.max(1, Math.round((z1 - z0) / LOOK));
  for (let a = 0.5; a < nx; a++) for (let b = 0.5; b < nz; b++) test.push(x0 + ((x1 - x0) * a) / nx, z0 + ((z1 - z0) * b) / nz, -1);
  for (let i = 0; i < test.length; i += 3) { const [d, t] = probe(test[i], test[i + 1]); dev.push(d); slack.push(t); }
  const first = test.length; for (let i = 0; i < tops.length; i += 6) { test.push(tops[i], tops[i + 1], -2); dev.push(tops[i + 2]); slack.push(0); }
  const land = (i: number): boolean => test[i + 2] !== -2; // a place on the land, not along rails
  // The pieces so far, and those to look at. Where a cut makes a point on an edge that another piece has too, that piece gets it as well, at
  // its own height, so none of them meet at a point the other does not have.
  const all: P[][] = [ring], work: [P[], number, number[]][] = [[ring, 0, test.map((_, i) => i).filter((i) => i % 3 === 0)]];
  height(ring);
  if (fold) {
    const two = halve(ring, x1, z0, x0, z1, x0, z0, x1, z1);
    if (two.length > 1) { knife.push(x1, z0, x0, z1); all.splice(0, 1, ...two); const [, d, look] = work.pop()!; for (const q of two) work.push([q, d, look]); }
  }
  /** STOPS: the pieces found good, with what they were looked at with: a point put on the edge of one turns its triangles, so it is looked at again. */
  const good = new Map<P[], [number, number[]]>();
  while (work.length) {
    const [p, d, look] = work.pop()!;
    if (d >= CUTS * 2) continue;
    const f = fan(p), v = p.map((q) => [q[0], q[1], q[2] - base(q[0], q[1])] as P); if (f.includes(p.length)) v.push(middle(v));
    const w = f.includes(p.length) ? [...p, middle(p)] : p; // as drawn, for the rails: the land under a piece may be two planes
    let worst = -1, most = 0, bend = -1, sharp = 0, lx = Infinity, lz = Infinity, hx = -Infinity, hz = -Infinity;
    for (const q of p) { lx = Math.min(lx, q[0]); lz = Math.min(lz, q[1]); hx = Math.max(hx, q[0]); hz = Math.max(hz, q[1]); }
    const mine: number[] = []; // the places within it, for its pieces
    for (const i of look) {
      const px = test[i], pz = test[i + 1]; if (px < lx || px > hx || pz < lz || pz > hz) continue;
      for (let q = 0; q < f.length; q += 3) { const y = within(...(land(i) ? [v[f[q]], v[f[q + 1]], v[f[q + 2]]] : [w[f[q]], w[f[q + 1]], w[f[q + 2]]]) as [P, P, P], px, pz); if (y === undefined) continue; mine.push(i); const miss = land(i) ? Math.abs(dev[i / 3] - y) - slack[i / 3] : (y - dev[i / 3]) * BURIED; if (miss > most) { most = miss; worst = i; } if (test[i + 2] >= 0 && miss > sharp) { sharp = miss; bend = i; } break; }
    }
    // Along a line where the land bends before any cut across, or the pieces end in teeth along it; but the rails come first.
    if (bend >= 0 && land(worst)) worst = bend;
    // A triangle can be so thin that it slips between those places, and hang down across a whole street (Voksenlia): each is looked at in its middle too.
    if (worst < 0) for (let q = 0; q < f.length; q += 3) {
      const [a, b, c] = [v[f[q]], v[f[q + 1]], v[f[q + 2]]]; if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) < THIN) continue;
      const m = middle([a, b, c]), [lift, may] = probe(m[0], m[1]), miss = Math.abs(lift - m[2]) - may; if (miss <= Math.max(most, LOOSE)) continue;
      most = miss; worst = test.length; test.push(m[0], m[1], -1); dev.push(lift); slack.push(may); mine.push(worst);
    }
    if (worst < 0 || (d >= CUTS && most < GROSS && land(worst))) { if (close || tops.length) good.set(p, [d, mine]); continue; }
    const at = test[worst + 2], px = test[worst], pz = test[worst + 1], made: [P, P, P][] = [];
    let two = at === -2 ? strip(p, tops, (worst - first) * 2, [x0, z0, x1, z1], knife, made) : at >= 0 ? halve(p, l[at], l[at + 1], l[at + 2], l[at + 3], x0, z0, x1, z1, made) : [p];
    if (two.length > 1) { if (at >= 0) knife.push(l[at], l[at + 1], l[at + 2], l[at + 3]); }
    else {
      // Across its longest way, through there.
      let a = p[0], b = p[1], far = 0;
      for (const q of p) for (const r of p) { const e = (q[0] - r[0]) ** 2 + (q[1] - r[1]) ** 2; if (e > far) { far = e; a = q; b = r; } }
      two = halve(p, px, pz, px - (b[1] - a[1]), pz + (b[0] - a[0]), x0, z0, x1, z1, made);
      if (two.length > 1) knife.push(px, pz, px - (b[1] - a[1]), pz + (b[0] - a[0]));
    }
    if (two.length < 2) { if ((close || at === -2) && mine.length > 1) work.push([p, d, mine.filter((i) => i !== worst)]); continue; } // STOPS: a sliver there, but maybe not at the next place
    for (const q of two) height(q);
    all.splice(all.indexOf(p), 1, ...two);
    for (const [q, r, m] of made) for (const o of all) {
      if (o === two[0] || o === two[1]) continue;
      for (let i = 0; i < o.length; i++) if (o[i] === r && o[(i + 1) % o.length] === q) { o.splice(i + 1, 0, m); const g = good.get(o); if (g) { good.delete(o); work.push([o, ...g]); } break; }
    }
    for (const q of two) work.push([q, d + 1, mine]);
  }
  return all;
}

/** Metres from the middle of a track, just past its sleepers. */
const BESIDE = 1.4;
/** Cuts a piece along the line CLEAR metres to one side of a track, or the other, or just past its sleepers, or else across the track, where it lies over the rail at tops[i]. */
function strip(p: P[], tops: readonly number[], i: number, [x0, z0, x1, z1]: readonly number[], knife: number[], made: [P, P, P][]): P[][] {
  const [x, z, , ux, uz, o] = tops.slice(i, i + 6);
  for (const out of [CLEAR, -CLEAR, BESIDE]) { const by = out * Math.sign(o) - o;
    const ax = x - uz * by, az = z + ux * by, two = halve(p, ax, az, ax + ux, az + uz, x0, z0, x1, z1, made); if (two.length > 1) { knife.push(ax, az, ax + ux, az + uz); return two; }
  }
  const two = halve(p, x, z, x - uz, z + ux, x0, z0, x1, z1, made); if (two.length > 1) knife.push(x, z, x - uz, z + ux);
  return two;
}

/** The height at (x, z) on the triangle a, b, c, if it lies on it. */
function within(a: P, b: P, c: P, x: number, z: number): number | undefined {
  const d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(d) < 1e-12) return undefined;
  const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (z - a[1])) / d, v = ((b[0] - a[0]) * (z - a[1]) - (x - a[0]) * (b[1] - a[1])) / d;
  return u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6 ? a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v : undefined;
}

/**
 * A convex outline cut along the line through (ax, az) and (bx, bz): the pieces on either side that are not slivers, the points made on its
 * edges put in `made` with the ends of the edge each is on (the pieces share them). Points made on an edge of
 * the box x0, z0, x1, z1 are put exactly on it.
 */
function halve(p: P[], ax: number, az: number, bx: number, bz: number, x0 = NaN, z0 = NaN, x1 = NaN, z1 = NaN, made?: [P, P, P][]): P[][] {
  const mid: [P, P, P][] = [];
  const nx = az - bz, nz = bx - ax, l = Math.hypot(nx, nz), side = (q: P): number => ((q[0] - ax) * nx + (q[1] - az) * nz) / l;
  const lo: P[] = [], hi: P[] = [];
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length], s = side(q), t = side(r);
    if (s <= 1e-6) lo.push(q); if (s >= -1e-6) hi.push(q);
    if ((s < -1e-6 && t > 1e-6) || (s > 1e-6 && t < -1e-6)) {
      const u = s / (s - t), m: P = [q[0] + (r[0] - q[0]) * u, q[1] + (r[1] - q[1]) * u, NaN]; // its height to come
      for (const [k, v] of [[0, x0], [0, x1], [1, z0], [1, z1]] as const) if (Math.abs(q[k] - v) < 1e-7 && Math.abs(r[k] - v) < 1e-7) m[k] = v;
      lo.push(m); hi.push(m); mid.push([q, r, m]);
    }
  });
  // Not into slivers.
  let a = 0, b = 0; for (const q of p) { const d = side(q); a = Math.max(a, -d); b = Math.max(b, d); }
  if (!(a > NEAR && b > NEAR)) return [p];
  made?.push(...mid);
  return [lo, hi];
}

/** Whether a place lies in a convex outline, whichever way that is turned. */
function holds(p: readonly P[], x: number, z: number): boolean { let a = false, b = false; p.forEach((q, i) => { const r = p[(i + 1) % p.length], s = (r[0] - q[0]) * (z - q[1]) - (r[1] - q[1]) * (x - q[0]); if (s > E) a = true; if (s < -E) b = true; }); return !(a && b); }

/** The height at t on a line given as distances and heights in turn. */
function bent(e: readonly number[], t: number): number { let i = 2; while (i < e.length - 2 && e[i] < t) i += 2; return e[i - 1] + ((e[i + 1] - e[i - 1]) * (t - e[i - 2])) / (e[i] - e[i - 2]); }

/** Where the geometry of the ground goes: positions relative to (cx, cz), normals as bytes, and uv over the patch. */
export interface Mesh { pos: number[]; nor: number[]; uv: number[]; idx: number[] }

/** Adds the flat pieces of an outline to `out`, facing up. (cx, cz) is the chunk's corner, (x0, z0) and span the patch's, for uv. */
function lay(out: Mesh, p: P[], cx: number, cz: number, x0: number, z0: number, span: number): void {
  // Its slope, from the whole outline (Newell's method), the same for all its points.
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; nx += (a[2] - b[2]) * (a[1] + b[1]); ny += (a[1] - b[1]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[2] + b[2]); }
  if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
  let turn = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; turn += q[0] * r[1] - r[0] * q[1]; }
  const l = Math.hypot(nx, ny, nz) / 127 || 1, t = fan(p), first = out.pos.length / 3, a = Math.round(nx / l), b = Math.round(ny / l), c = Math.round(nz / l);
  for (const [x, z, y] of t.includes(p.length) ? [...p, middle(p)] : p) { out.pos.push(x - cx, y, z - cz); out.nor.push(a, b, c, 0); out.uv.push((x - x0) / span, (z - z0) / span); }
  for (let i = 0; i < t.length; i += 3) if (turn > 0) out.idx.push(first + t[i], first + t[i + 2], first + t[i + 1]); else out.idx.push(first + t[i], first + t[i + 1], first + t[i + 2]);
}

/** Adds a square of the grid cut along the roads, its corner nearest the origin at (x, z). */
export function square(out: Mesh, x: number, z: number, f: Finer, cx: number, cz: number, x0: number, z0: number, span: number): void {
  for (const p of f.pieces(x, z)) lay(out, p, cx, cz, x0, z0, span);
}

/**
 * STOPS: the points where the land bends beside a platform on the edge from q to r of a shape, in order. The same for the shape on its other
 * side, so that the two meet there, however either is cut.
 */
function bends(q: P, r: P, b: Bed): [number, number][] {
  const turned = q[0] > r[0] || (q[0] === r[0] && q[1] > r[1]), [s, t] = turned ? [r, q] : [q, r], dx = t[0] - s[0], dz = t[1] - s[1], long = Math.hypot(dx, dz), at: number[] = [];
  const l = b.shelf(Math.min(s[0], t[0]), Math.min(s[1], t[1]), Math.max(s[0], t[0]), Math.max(s[1], t[1]));
  for (let i = 0; i < l.length; i += 4) {
    const ux = l[i + 2] - l[i], uz = l[i + 3] - l[i + 1], d = dx * uz - dz * ux; if (Math.abs(d) < 1e-9) continue;
    const ox = l[i] - s[0], oz = l[i + 1] - s[1], a = (ox * uz - oz * ux) / d, c = (ox * dz - oz * dx) / d; if (c >= 0 && c <= 1) at.push(a * long);
  }
  at.sort((a, c) => a - c);
  const out: [number, number][] = []; let last = 0;
  for (const a of at) if (a - last > NEAR && long - a > NEAR) { out.push([s[0] + (dx * a) / long, s[1] + (dz * a) / long]); last = a; }
  return turned ? out.reverse() : out;
}

/** The bent lines of the places' own grids (seam in piece), kept for as long as the chunk's. */
const lined = new WeakMap<Finer, Map<string, number[]>>();

/**
 * A shape of a place's own land (cuts/site.ts), cut along the roads that cut or fill it there, if any: then it is added to `out` and true comes
 * back. Its corners on the edges of the grid follow the squares beside it.
 */
export function piece(out: Mesh, p: readonly P[], box: readonly number[], f: Finer, cx: number, cz: number, x0: number, z0: number, span: number): boolean {
  let lx = Infinity, lz = Infinity, hx = -Infinity, hz = -Infinity;
  for (const [x, z] of p) { lx = Math.min(lx, x); lz = Math.min(lz, z); hx = Math.max(hx, x); hz = Math.max(hz, z); }
  const b = bedAt((lx + hx) / 2, (lz + hz) / 2);
  if (!b) return false;
  const near = [[lx, lz], [hx, lz], [lx, hz], [hx, hz]].some(([x, z]) => b.reaches(x, z)); if (!near && !b.track(lx, lz, hx, hz)) return false;
  // The plane the shape lies in, the land of the place without the roads.
  const [a, c, e] = p, ux = c[0] - a[0], uy = c[2] - a[2], uz = c[1] - a[1], vx = e[0] - a[0], vy = e[2] - a[2], vz = e[1] - a[1], d = ux * vz - uz * vx;
  const plane = (x: number, z: number): number => (Math.abs(d) < 1e-9 ? a[2] : a[2] + (((x - a[0]) * vz - (z - a[1]) * vx) * uy + ((z - a[1]) * ux - (x - a[0]) * uz) * vy) / d);
  // Its edges on the edge of the place, where the grid's squares meet them, with the points those squares have on them.
  const grid = (v: number): boolean => Math.abs(v / f.size - Math.round(v / f.size)) < 1e-9, h = f.size / 2;
  const on = (v: P): boolean =>
    grid(v[0]) && ((Math.abs(v[0] - box[0]) < 1e-6 && f.open(v[0] - h, v[1])) || (Math.abs(v[0] - box[2]) < 1e-6 && f.open(v[0] + h, v[1]))) ||
    (grid(v[1]) && ((Math.abs(v[1] - box[1]) < 1e-6 && f.open(v[0], v[1] - h)) || (Math.abs(v[1] - box[3]) < 1e-6 && f.open(v[0], v[1] + h))));
  // Its corners lie where the roads put them, but those on a line of the place's own grid (FINE_STEP, its squares cut corner to corner as
  // site.ts does) on the line between its ends there, and so any point made on its edges: as the shapes beside it draw them. Where a road's
  // bank or the rails of a track bend the land that line bends too, for the shapes on both sides of it alike (seam).
  const at = (x: number, z: number): number => roadbed(x, z, plane(x, z));
  const X = (k: number): number => box[0] + k * FINE_STEP, Z = (k: number): number => box[1] + k * FINE_STEP, e6 = 1e-6;
  /** The line of that grid a place is on, by its ends, and how far along it. */
  const lineAt = (v: P): readonly [ax: number, az: number, bx: number, bz: number, t: number] | undefined => {
    const fx = (v[0] - box[0]) / FINE_STEP, fz = (v[1] - box[1]) / FINE_STEP, i = Math.floor(fx + 1e-9), j = Math.floor(fz + 1e-9), u = fx - i, w = fz - j;
    if (u < e6 && w < e6) return undefined; // a corner of the grid
    if (u < e6) return [X(i), Z(j), X(i), Z(j + 1), w];
    if (w < e6) return [X(i), Z(j), X(i + 1), Z(j), u];
    return Math.abs(u + w - 1) < e6 ? [X(i + 1), Z(j), X(i), Z(j + 1), w] : undefined;
  };
  let seams = lined.get(f); if (!seams) lined.set(f, seams = new Map());
  /**
   * Such a line as distances along it, from 0 to 1, with their heights: its ends, and between them as few points as keep it within TOL of the
   * roads (LOOSE off them), first where the land bends beside roads and rails, then halfway between, as an edge of the map's grid (finer).
   */
  const seam = (ax: number, az: number, bx: number, bz: number): number[] => {
    const k = `${box[0]},${box[1]} ${ax},${az},${bx},${bz}`; let e = seams!.get(k);
    if (!e) {
      const dx = bx - ax, dz = bz - az, bed = bedAt((ax + bx) / 2, (az + bz) / 2), lo: [number, number] = [Math.min(ax, bx), Math.min(az, bz)], hi: [number, number] = [Math.max(ax, bx), Math.max(az, bz)], put: [number, number, number][] = [];
      const l = bed ? [...bed.creases(...lo, ...hi, f.land, LEAST), ...bed.flanks(...lo, ...hi)] : [];
      const look = (t: number): [t: number, y: number, slack: number] => { const x = ax + dx * t, z = az + dz * t, y = at(x, z); return [t, y, bedAt(x, z)?.inside ? TOL : LOOSE]; };
      e = [0, at(ax, az), 1, at(bx, bz)];
      for (let i = 0; i < l.length; i += 4) {
        const cx = l[i + 2] - l[i], cz = l[i + 3] - l[i + 1], n = dx * cz - dz * cx; if (Math.abs(n) < 1e-9) continue;
        const t = ((l[i] - ax) * cz - (l[i + 1] - az) * cx) / n, u = ((l[i] - ax) * dz - (l[i + 1] - az) * dx) / n;
        if (u > -E && u < 1 + E && t * FINE_STEP > NEAR && (1 - t) * FINE_STEP > NEAR) put.push(look(t));
      }
      for (;;) {
        let best = -1, most = 0;
        put.forEach(([t, y, slack], i) => { const miss = Math.abs(y - bent(e!, t)) - slack; if (miss > most && e!.every((q, j) => j % 2 || Math.abs(q - t) * FINE_STEP > NEAR)) { most = miss; best = i; } });
        if (best < 0) break;
        let i = 0; while (e[i] < put[best][0]) i += 2; e.splice(i, 0, put[best][0], put[best][1]);
      }
      const out = [e[0], e[1]], fill = (t0: number, h0: number, t1: number, h1: number, d: number): void => {
        if (d >= DEPTH - 1 || (t1 - t0) * FINE_STEP < 4 * NEAR) return;
        const [m, y, slack] = look((t0 + t1) / 2); if (Math.abs(y - (h0 + h1) / 2) <= slack) return;
        fill(t0, h0, m, y, d + 1); out.push(m, y); fill(m, y, t1, h1, d + 1);
      };
      for (let i = 2; i < e.length; i += 2) { fill(e[i - 2], e[i - 1], e[i], e[i + 1], 0); out.push(e[i], e[i + 1]); }
      seams!.set(k, e = out);
    }
    return e;
  };
  // By the rails alone it is cut only where they keep the land down: at a corner, along a line of the grid, or within.
  if (!near && p.every((q, i) => {
    const r = p[(i + 1) % p.length], m = lineAt([(q[0] + r[0]) / 2, (q[1] + r[1]) / 2, 0]);
    return Math.abs(at(q[0], q[1]) - q[2]) < STILL && (!m || seam(m[0], m[1], m[2], m[3]).length <= 4);
  })) { const l = b.tops(lx, lz, hx, hz); let over = false; for (let i = 0; i < l.length && !over; i += 6) over = plane(l[i], l[i + 1]) > l[i + 2] && holds(p, l[i], l[i + 1]); if (!over) return false; }
  const line = (v: P): number | undefined => { const l = lineAt(v); return l && bent(seam(l[0], l[1], l[2], l[3]), l[4]); };
  const ring: P[] = [];
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length]; ring.push([q[0], q[1], NaN]);
    if (on(q) && on(r) && (Math.abs(q[0] - r[0]) < 1e-6 || Math.abs(q[1] - r[1]) < 1e-6)) { for (const [x, z] of f.between(q[0], q[1], r[0], r[1])) ring.push([x, z, NaN]); return; }
    const put: P[] = bends(q, r, b).map(([x, z]) => [x, z, roadbed(x, z, plane(x, z))]), far = (v: P): number => Math.hypot(v[0] - q[0], v[1] - q[1]);
    const m = lineAt([(q[0] + r[0]) / 2, (q[1] + r[1]) / 2, 0]);
    if (m) {
      const [ax, az, cx, cz] = m, dx = cx - ax, dz = cz - az, t = (v: P): number => ((v[0] - ax) * dx + (v[1] - az) * dz) / (dx * dx + dz * dz), off = (v: P): number => Math.abs((v[0] - ax) * dz - (v[1] - az) * dx), t0 = Math.min(t(q), t(r)), t1 = Math.max(t(q), t(r));
      if (off(q) < 1e-5 && off(r) < 1e-5) { const l = seam(ax, az, cx, cz); for (let k = 2; k < l.length - 2; k += 2) { const v: P = [ax + dx * l[k], az + dz * l[k], NaN]; if (l[k] > t0 + 1e-3 && l[k] < t1 - 1e-3 && put.every((o) => Math.hypot(o[0] - v[0], o[1] - v[1]) > NEAR)) put.push(v); } }
    }
    ring.push(...put.sort((v, w) => far(v) - far(w)));
  });
  /** STOPS: beside a metro platform the land has its own height all along, not that of the line between two corners. */
  const sheer = (v: P): number | undefined => { const y = at(v[0], v[1]); return bedAt(v[0], v[1])?.sheer ? y : undefined; };
  const own = (v: P): number => (on(v) ? f.rim(v[0], v[1]) : sheer(v) ?? line(v) ?? at(v[0], v[1]));
  for (const v of ring) if (Number.isNaN(v[2])) v[2] = own(v);
  const height = (q: P[]): void => {
    for (const v of q) {
      if (!Number.isNaN(v[2])) continue;
      if (on(v)) { v[2] = f.rim(v[0], v[1]); continue; }
      for (let i = 0; i < ring.length && Number.isNaN(v[2]); i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dz) / (l2 || 1);
        if (t > 0 && t < 1 && Math.abs((v[0] - a[0]) * dz - (v[1] - a[1]) * dx) < 1e-6 * Math.sqrt(l2)) v[2] = a[2] + (b[2] - a[2]) * t;
      }
      if (Number.isNaN(v[2])) v[2] = sheer(v) ?? line(v) ?? at(v[0], v[1]);
    }
  };
  const probe = (x: number, z: number): [number, number] => { const h = roadbed(x, z, plane(x, z)); return [h - plane(x, z), bedAt(x, z)?.inside ? TOL : LOOSE]; };
  for (const q of refine(ring, b.creases(lx, lz, hx, hz, f.land, LEAST), [lx, lz, hx, hz], height, plane, probe, [], b.station((lx + hx) / 2, (lz + hz) / 2), rails(lx, lz, hx, hz, plane))) lay(out, q, cx, cz, x0, z0, span);
  return true;
}
