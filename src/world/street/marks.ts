/**
 * What lies on the streets besides the asphalt: zebra crossings, lines and arrows, the strip round the rails with its grooves, and
 * the traces of years of road works. Worked out from the map for one chunk at a time, each piece in the chunk that its middle
 * lies in. No graphics in here: look.ts draws them.
 */
import { carried } from '../decks';
import { sunk } from '../land';
import { inBox } from '../areas/sinsen/land';
import { KERB, type Laid, type Town } from '../sidewalks';
import { bare } from '../sidewalks/places';
import { letters } from './letters';
import type { Tracks } from '../tracks';
import { kerbed } from './roads';
import { area, without, type Ring } from './shape';

/** In the order they are drawn, so paint lies on patches. The shader in look.ts knows these numbers, too. */
export const enum Kind { setts = -2, red = -1, gutter, bed, patch, seam, groove, lid, drain, zebra, white, yellow, edge, dash }
/** A shape with a frame of its own: u runs along (ux, uz) from the middle, v to the right of that. Its edges are `hu` and `hv` away. */
export interface Mark {
  kind: Kind; x: number; z: number; ux: number; uz: number; hu: number; hv: number;
  /** Metres along at its middle, for what goes on from piece to piece. */
  at: number;
  /** Chance, 0 to 1: no two are worn alike. */
  own: number;
  /** What is drawn of it, with a little more all round for soft edges. */
  ring: Ring;
}

/** From the middle of the track to the middle of a rail, half the width of the strip round the rails, and what is kept free of paint round a rail: outside, and inside where the groove is. */
export const RAIL = 0.7175, BED = 1.25, OUTER = 0.12, INNER = 0.14;
/** How far into the street the gutter is dark. */
export const GUTTER = 1.1;
/** Half as wide as the stones along a street without sidewalks. */
export const STONE = 0.15;
/** Stripes of a zebra crossing, half of their width and length. */
export const STRIPE = 0.25, DEEP = 1.5;
/** So much wider than the paint itself are the shapes that carry it. */
export const SOFT = 0.06;
const ENDLESS = 1e3;

export const chance = (x: number, z: number, salt = 0): number => { const v = Math.sin(Math.round(x * 20) * 0.129898 + Math.round(z * 20) * 0.78233 + salt * 3.7) * 43758.5453; return v - Math.floor(v); };

export function block(kind: Kind, x: number, z: number, ux: number, uz: number, hu: number, hv: number): Mark {
  const a = hu + SOFT, b = hv + SOFT, at = (u: number, v: number): [number, number] => [x + ux * u - uz * v, z + uz * u + ux * v];
  return { kind, x, z, ux, uz, hu, hv, at: 0, own: chance(x, z), ring: [...at(-a, -b), ...at(a, -b), ...at(a, b), ...at(-a, b)] };
}
const line = (kind: Kind, ax: number, az: number, bx: number, bz: number, wide: number): Mark => { const l = Math.hypot(bx - ax, bz - az) || 1; return block(kind, (ax + bx) / 2, (az + bz) / 2, (bx - ax) / l, (bz - az) / l, l / 2, wide / 2); };

/** Pieces of a band that follows a line, from `lo` to `hi` metres to the right of it. v is measured from `zero`. */
function band(out: Mark[], kind: Kind, p: readonly number[], lo: number, hi: number, zero: number, hv: number, flip = false): void {
  const n = p.length / 2, way = (i: number): [number, number] => { const l = Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]) || 1; return [(p[i * 2 + 2] - p[i * 2]) / l, (p[i * 2 + 3] - p[i * 2 + 1]) / l]; };
  // To the right at a point, so long that both bands that meet there are as wide as they should be.
  const right = (i: number): [number, number] => { const a = way(Math.max(0, i - 1)), b = way(Math.min(n - 2, i)), k = 1 + a[0] * b[0] + a[1] * b[1]; return [-(a[1] + b[1]) / k, (a[0] + b[0]) / k]; };
  let s = 0;
  for (let i = 0; i + 1 < n; i++) {
    const [ax, az, bx, bz] = [p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3]], l = Math.hypot(bx - ax, bz - az); if (l < 0.01) continue;
    const [ux, uz] = way(i), [ex, ez] = right(i), [fx, fz] = right(i + 1), f = flip ? -1 : 1;
    if ([lo, hi].some((v) => l + ((fx - ex) * ux + (fz - ez) * uz) * v < 0)) { s += l; continue; } // a bend so tight that the piece would fold over itself
    out.push({ kind, x: (ax + bx) / 2 - uz * zero, z: (az + bz) / 2 + ux * zero, ux: ux * f, uz: uz * f, hu: ENDLESS, hv, at: s + l / 2, own: chance(ax, az), ring: [ax + ex * lo, az + ez * lo, bx + fx * lo, bz + fz * lo, bx + fx * hi, bz + fz * hi, ax + ex * hi, az + ez * hi] });
    s += l;
  }
}

/** Leaves out the points of a line that are closer than `by` to the straight way past them. */
function straight(p: readonly number[], by: number): number[] {
  const out = [p[0], p[1]], n = p.length / 2; let from = 0;
  for (let i = 1; i < n; i++) {
    let ok = i - from < 7 && i < n - 1;
    const [ax, az] = [p[from * 2], p[from * 2 + 1]], [bx, bz] = [p[i * 2 + 2], p[i * 2 + 3]], l = Math.hypot(bx - ax, bz - az) || 1;
    for (let k = from + 1; ok && k <= i; k++) ok = Math.abs((p[k * 2] - ax) * (bz - az) - (p[k * 2 + 1] - az) * (bx - ax)) / l < by;
    if (!ok) { out.push(p[i * 2], p[i * 2 + 1]); from = i; }
  }
  return out;
}

type Seg = [ax: number, az: number, bx: number, bz: number, half: number];
const away = ([ax, az, bx, bz]: Seg, x: number, z: number): number => { const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(ax + ux * t - x, az + uz * t - z); };

/** Crossings that go on where another ends are one. */
function joined(runs: readonly number[][]): number[][] {
  const out = runs.map((r) => r.slice()), dir = (p: number[], end: boolean): [number, number] => { const i = end ? p.length - 4 : 0, l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) || 1; return [(p[i + 2] - p[i]) / l, (p[i + 3] - p[i + 1]) / l]; };
  const turn = (p: number[]): number[] => { const q: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], p[i + 1]); return q; };
  for (let again = true; again;) {
    again = false;
    find: for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) for (const a of [out[i], turn(out[i])]) for (const b of [out[j], turn(out[j])]) {
      if (Math.hypot(a[a.length - 2] - b[0], a[a.length - 1] - b[1]) > 0.06) continue;
      const u = dir(a, true), v = dir(b, false); if (u[0] * v[0] + u[1] * v[1] < 0.85) continue;
      out[i] = [...a, ...b.slice(2)]; out.splice(j, 1); again = true; break find;
    }
  }
  return out;
}

export interface Place extends Pick<Town, 'size' | 'cells' | 'lines' | 'height'> { tracks: Pick<Tracks, 'distance'>; laid: Laid; /** The strips of asphalt or concrete that rails lie in: lines of x, z pairs. */ beds: readonly number[][] }

export function marks(key: string, t: Place): Mark[] {
  const [ci, cj] = key.split('_').map(Number), { size, laid } = t, x0 = ci * size, z0 = cj * size, out: Mark[] = [], streets: Seg[] = [];
  const mine = (x: number, z: number): boolean => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size;
  const data = t.cells.get(key)?.data;
  if (!data) return out;
  for (const r of data.roads) if (r.t === 'r') for (let i = 3; i < r.p.length; i += 2) streets.push([r.p[i - 3], r.p[i - 2], r.p[i - 1], r.p[i], r.w / 2]);
  const rails = t.lines.filter(([ax, az, bx, bz]) => Math.max(ax, bx) > x0 - 20 && Math.min(ax, bx) < x0 + size + 20 && Math.max(az, bz) > z0 - 20 && Math.min(az, bz) < z0 + size + 20);
  /** Ground that others draw, or a street up on a bridge. */
  const others = (x: number, z: number, lines = false): boolean => inBox(x, z) || sunk(x, z) || bare(x, z, t.height, lines) || carried(x - 0.5, z, x + 0.5, z) || carried(x, z - 0.5, x, z + 0.5);
  const track = (x: number, z: number): number => t.tracks.distance(x, z, t.height(x, z));
  // Streets by the squares of 20 m they reach into, with half a metre more.
  const near = new Map<number, Seg[]>(), square = (i: number, j: number): number => i * 4096 + j, cell = (v: number): number => Math.floor(v / 20);
  for (const g of streets) { const r = g[4] + 0.5; for (let i = cell(Math.min(g[0], g[2]) - r); i <= cell(Math.max(g[0], g[2]) + r); i++) for (let j = cell(Math.min(g[1], g[3]) - r); j <= cell(Math.max(g[1], g[3]) + r); j++) { const k = square(i, j), l = near.get(k); if (l) l.push(g); else near.set(k, [g]); } }
  /** On a street or a track, at least so far inside its edge. A negative distance, up to half a metre, reaches past it. */
  const on = (x: number, z: number, by = 0): boolean => (near.get(square(cell(x), cell(z))) ?? []).some((g) => away(g, x, z) < g[4] - by) || track(x, z) < 2.2 - by;

  // ---------- kerbs ----------
  // The picture on the ground is too coarse for the edge of the asphalt, so a strip of it runs along every kerb.
  for (const k of laid.kerbs) { const p: number[] = []; for (let i = 0; i < k.length; i += 3) p.push(k[i], k[i + 1]); for (const q of pieces(p, (x, z) => mine(x, z) && !others(x, z))) band(out, Kind.gutter, straight(q, 0.015), -0.03, GUTTER, 0, GUTTER); }

  // Where no sidewalk is, as towards tracks of their own or grass, a row of stones level with the ground ends the street.
  const walks = new Set<string>(), by = (x: number, z: number, d = 0, e = 0): string => `${Math.floor(x / 4) + d}_${Math.floor(z / 4) + e}`;
  for (const k of laid.kerbs) for (let i = 3; i < k.length; i += 3) { const l = Math.hypot(k[i] - k[i - 3], k[i + 1] - k[i - 2]), n = Math.max(1, Math.ceil(l / 2)); for (let j = 0; j <= n; j++) walks.add(by(k[i - 3] + ((k[i] - k[i - 3]) * j) / n, k[i - 2] + ((k[i + 1] - k[i - 2]) * j) / n)); }
  const walked = (x: number, z: number): boolean => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (walks.has(by(x, z, a, b))) return true; return false; };
  const filled = (x: number, z: number): boolean => laid.seams.some(([a, b]) => Math.abs(a - x) < 1.7 && Math.abs(b - z) < 1.7); // asphalt goes on to the street beside
  for (const r of data.roads) if (r.t === 'r') for (const side of [-1, 1]) {
    const p = beside(r.p, side * (r.w / 2 + STONE - 0.05));
    for (const q of pieces(p, (x, z) => mine(x, z) && !walked(x, z) && !on(x, z, 0.05) && on(x, z, -0.25) && !others(x, z) && !filled(x, z))) band(out, Kind.edge, straight(q, 0.02), -STONE - SOFT, STONE + SOFT, 0, STONE, side < 0);
  }

  // ---------- setts ----------
  // Over the gutter's asphalt, and up to where a street of asphalt crosses.
  const tar = data.roads.filter((r) => kerbed(r) && !r.q).flatMap((r): Seg[] => Array.from({ length: r.p.length / 2 - 1 }, (_, i) => [r.p[i * 2], r.p[i * 2 + 1], r.p[i * 2 + 2], r.p[i * 2 + 3], r.w / 2]));
  for (const r of data.roads) if (r.q) {
    const b = r.p.reduce((v, c, i) => { const k = i % 2; v[k] = Math.min(v[k], c); v[k + 2] = Math.max(v[k + 2], c); return v; }, [Infinity, Infinity, -Infinity, -Infinity]);
    const by = tar.filter((g) => Math.min(g[0], g[2]) - g[4] < b[2] && Math.max(g[0], g[2]) + g[4] > b[0] && Math.min(g[1], g[3]) - g[4] < b[3] && Math.max(g[1], g[3]) + g[4] > b[1]);
    for (const q of pieces(beside(r.p, 0), (x, z) => mine(x, z) && !others(x, z) && !by.some((g) => away(g, x, z) < g[4] + 0.5))) band(out, Kind.setts, straight(q, 0.02), -r.w / 2 - 0.05, r.w / 2 + 0.05, 0, r.w / 2 + 0.05);
  }

  // ---------- rails ----------
  for (const whole of t.beds) for (const p of pieces(whole, (x, z) => mine(x, z) && !others(x, z))) {
    const q = straight(p, 0.012); if (q.length < 4) continue;
    band(out, Kind.bed, q, -BED - SOFT, BED + SOFT, 0, BED);
    band(out, Kind.groove, q, -RAIL - 0.09, -RAIL + 0.12, -RAIL, 1);
    band(out, Kind.groove, q, RAIL - 0.12, RAIL + 0.09, RAIL, 1, true);
  }

  // ---------- paint ----------
  /** Leaves free where the rails run, and keeps no slivers. */
  const paint = (m: Mark): void => {
    let list = [m.ring]; const r = Math.hypot(m.hu, m.hv) + 1;
    for (const g of rails) if (away(g as unknown as Seg, m.x, m.z) < r + 1) { const [ax, az, bx, bz] = g; list = without(list, ax, az, bx, bz, -RAIL - OUTER, -RAIL + INNER); list = without(list, ax, az, bx, bz, RAIL - INNER, RAIL + OUTER); }
    if (list.length === 1 && list[0] === m.ring) { out.push(m); return; }
    for (const ring of list) {
      let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
      for (let i = 0; i < ring.length; i += 2) { const dx = ring[i] - m.x, dz = ring[i + 1] - m.z, u = dx * m.ux + dz * m.uz, v = dz * m.ux - dx * m.uz; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v); }
      const wide = Math.min(b, m.hu) - Math.max(a, -m.hu), deep = Math.min(d, m.hv) - Math.max(c, -m.hv); // of the paint on it
      if (wide > 0.12 && deep > 0.12 && area(ring) > 0.05) out.push({ ...m, ring });
    }
  };
  const zebras: [number, number][] = [];
  for (const run of joined(laid.zebra)) for (const m of zebra(run)) if (mine(m.x, m.z) && !others(m.x, m.z)) { zebras.push([m.x, m.z]); paint(m); }

  /** Stripes along the direction of driving, beginning and ending equally far from the two kerbs. */
  function zebra(p: number[]): Mark[] {
    const n = p.length, ax = p[0], az = p[1], cx = p[n - 2] - ax, cz = p[n - 1] - az, l = Math.hypot(cx, cz), mx = ax + cx / 2, mz = az + cz / 2;
    if (n < 4 || l < 2.2) return [];
    let best: Seg | undefined, near = Infinity;
    for (const g of streets) {
      const gx = g[2] - g[0], gz = g[3] - g[1], k = Math.hypot(gx, gz) || 1, sin = Math.abs(gx * cz - gz * cx) / (k * l), d = away(g, mx, mz) - g[4] + (1 - sin) * 6;
      if (sin > 0.6 && d < near) { near = d; best = g; }
    }
    if (!best || near > 4) return [];
    // d: the way of driving. n: square to it, over the street.
    const k = Math.hypot(best[2] - best[0], best[3] - best[1]), dx = (best[2] - best[0]) / k, dz = (best[3] - best[1]) / k, s = -dz * cx + dx * cz < 0 ? -1 : 1, nx = -dz * s, nz = dx * s, wide = cx * nx + cz * nz, count = Math.floor(wide - 1.1) + 1, list: Mark[] = [];
    let first = -1, last = -1; // stripes of this street, where a crossing goes on over another that runs otherwise
    for (let i = 0; i < count; i++) {
      const q = (wide - count + 1) / 2 + i; let j = 0; // where the line people walk along is that far over the street
      while (j + 4 < n && (p[j + 2] - ax) * nx + (p[j + 3] - az) * nz < q) j += 2;
      const a = (p[j] - ax) * nx + (p[j + 1] - az) * nz, b = (p[j + 2] - ax) * nx + (p[j + 3] - az) * nz, f = b - a > 1e-6 ? Math.max(0, Math.min(1, (q - a) / (b - a))) : 0, x = p[j] + (p[j + 2] - p[j]) * f, z = p[j + 1] + (p[j + 3] - p[j + 1]) * f;
      if (away(best, x, z) > best[4] + 6) continue;
      if (first < 0) first = q; last = q;
      const m = block(Kind.zebra, x, z, nx, nz, STRIPE, DEEP); let sound = true;
      for (const u of [-STRIPE, STRIPE]) for (const v of [-DEEP, DEEP]) sound &&= on(x + nx * u - nz * v, z + nz * u + nx * v, -0.1);
      if (sound) list.push(m);
    }
    if (first < 0) return list;
    if (first > 3) list.push(...zebra(between(p, 0, first - 1))); if (last < wide - 3) list.push(...zebra(between(p, last + 1, wide)));
    return list;

    /** The part of the line that is so far over the street. */
    function between(p: number[], from: number, to: number): number[] {
      const out: number[] = [];
      for (let i = 0; i + 3 < n; i += 2) {
        const a = (p[i] - ax) * nx + (p[i + 1] - az) * nz, b = (p[i + 2] - ax) * nx + (p[i + 3] - az) * nz; if (b <= a || b < from || a > to) continue;
        const at = (q: number): [number, number] => [p[i] + ((p[i + 2] - p[i]) * (q - a)) / (b - a), p[i + 1] + ((p[i + 3] - p[i + 1]) * (q - a)) / (b - a)];
        if (!out.length) out.push(...at(Math.max(a, from))); out.push(...at(Math.min(b, to)));
      }
      return out;
    }
  }

  const drawn = data.marks ?? {}, clear = (m: Mark, by: number): boolean => [-1, 0, 1].every((f) => track(m.x + m.ux * m.hu * f, m.z + m.uz * m.hu * f) > by);
  for (const [kind, list] of [[Kind.white, drawn.white], [Kind.yellow, drawn.yellow]] as const) for (let i = 0; list && i < list.length; i += 4) { const m = line(kind, list[i], list[i + 1], list[i + 2], list[i + 3], 0.12); if (!others(m.x, m.z, true) && clear(m, BED + 0.15)) out.push(m); }
  // Bike lanes: red where they are, and short strokes along the cars. Both give way to the rails.
  for (let i = 0, l = drawn.bikes; l && i < l.length; i += 6) {
    const p = l.slice(i, i + 4), [deep, side] = [l[i + 4], l[i + 5]], x = (p[0] + p[2]) / 2, z = (p[1] + p[3]) / 2; if (others(x, z, true)) continue;
    const list: Mark[] = []; band(list, Kind.dash, p, -0.06 - SOFT, 0.06 + SOFT, 0, 0.06);
    if (deep > 0) band(list, Kind.red, p, side > 0 ? 0.06 : -deep, side > 0 ? deep : -0.06, (side * deep) / 2, deep / 2);
    for (const m of list) if (clear({ ...m, hu: Math.hypot(p[2] - p[0], p[3] - p[1]) / 2 }, BED + (m.kind === Kind.red ? deep / 2 : 0.15))) out.push(m);
  }
  for (let i = 0, l = drawn.stops; l && i < l.length; i += 4) { const m = line(Kind.white, l[i], l[i + 1], l[i + 2], l[i + 3], 0.4); if (!others(m.x, m.z, true)) paint(m); }
  for (let i = 0, l = drawn.arrows; l && i < l.length; i += 5) { const [x, z, ax, az, way] = l.slice(i, i + 5), a = Math.hypot(ax, az), dx = ax / a, dz = az / a; if (!others(x, z, true) && [-2.4, 0, 2.4].every((s) => track(x + dx * s, z + dz * s) > BED + 0.7)) out.push(...arrow(x, z, dx, dz, way)); }
  for (const [x, z, ax, az, text] of drawn.letters ?? []) {
    const a = Math.hypot(ax, az), all = letters(text).map((p) => shape(x, z, ax / a, az / a, p)); // the whole word, or none of it where the rails are in its way
    if (!others(x, z, true) && all.every(({ ring }) => ring.every((_, i) => i % 2 || track(ring[i], ring[i + 1]) > BED))) out.push(...all);
  }
  // Parking bays: a short line from the kerb at each end of a car, with a bar along the street. None where the kerb reaches out, as by a tram stop.
  for (let i = 0, l = drawn.bays; l && i < l.length; i += 5) {
    const [x, z, ax, az, deep] = l.slice(i, i + 5), a = Math.hypot(ax, az), dx = ax / a, dz = az / a, at = (o: number): [number, number] => [x - dz * o, z + dx * o], mid = at(deep / 2); // from the side towards the traffic to the kerb
    if (others(x, z, true) || !on(...at(deep * 0.95), 0.1) || track(x, z) < BED + 0.4 || track(...mid) < BED + 0.4) continue;
    out.push(line(Kind.white, ...at(0), ...at(deep * 0.95), 0.1), block(Kind.white, x, z, dx, dz, 0.4, 0.05));
  }

  // ---------- road works ----------
  const free = (m: Mark, half: number, g: Seg): boolean => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, 1], [0, -1]].every(([a, b]) => { const x = m.x + m.ux * m.hu * a - m.uz * m.hv * b, z = m.z + m.uz * m.hu * a + m.ux * m.hv * b; return mine(x, z) && away(g, x, z) < half && track(x, z) > BED + 0.12; }) && !others(m.x, m.z);
  for (const r of data.roads) if (kerbed(r)) for (let i = 3; i < r.p.length; i += 2) {
    const g: Seg = [r.p[i - 3], r.p[i - 2], r.p[i - 1], r.p[i], r.w / 2], l = Math.hypot(g[2] - g[0], g[3] - g[1]); if (l < 1) continue;
    const ux = (g[2] - g[0]) / l, uz = (g[3] - g[1]) / l, half = g[4], at = (s: number, side: number): [number, number] => [g[0] + ux * s - uz * side, g[1] + uz * s + ux * side];
    // The joint between the two halves the street was laid in.
    for (let s = r.q ? l : 0; s < l - 0.2; s += 9) { const [ax, az] = at(s, 0), [bx, bz] = at(Math.min(l, s + 9), 0), m = { ...line(Kind.seam, ax, az, bx, bz, 0.035), hu: ENDLESS, at: s }; if (mine(m.x, m.z) && !others(m.x, m.z) && clear({ ...m, hu: 4.5 }, BED + 0.3)) out.push(m); }
    for (let s = chance(g[0], g[1]) * 5; s < l; s += 5) {
      const [x, z] = at(s, 0), c = chance(x, z, 1), a = chance(x, z, 2), b = chance(x, z, 3), side = a < 0.5 ? -1 : 1;
      let m: Mark | undefined;
      if (r.q && c < 0.16) continue; // where a trench has been dug the stones are laid again
      if (c < 0.1) { const hv = 0.4 + b * 0.75, hu = 0.8 + a * 2.6, [px, pz] = at(s, side * Math.min(half - hv - 0.35, half * (0.25 + b * 0.6))); m = block(Kind.patch, px, pz, ux, uz, hu, hv); } // over a pipe or a cable
      else if (c < 0.16) { const hu = half * (b < 0.4 ? 0.96 : 0.48), [px, pz] = at(s, b < 0.4 ? 0 : side * (half * 0.98 - hu)); m = block(Kind.patch, px, pz, -uz, ux, hu, 0.25 + a * 0.35); } // a trench from a house
      else if (c < 0.29) { const [px, pz] = at(s, side * half * (b < 0.5 ? 0.12 : 0.5)); m = block(Kind.lid, px, pz, ux, uz, 0.33, 0.33); if (zebras.some(([zx, zz]) => Math.hypot(zx - px, zz - pz) < 2.2)) m = undefined; }
      if (m && free(m, half, g)) out.push(m);
    }
  }
  // Drains in the gutter, every twenty metres or so, but not where the kerb is lowered for a crossing.
  for (const k of laid.kerbs) for (let i = 3, since = 9; i < k.length; i += 3) {
    const l = Math.hypot(k[i] - k[i - 3], k[i + 1] - k[i - 2]); since += l;
    if (since < 22 || l < 0.9 || k[i + 2] < KERB - 0.01 || k[i - 1] < KERB - 0.01) continue;
    const ux = (k[i] - k[i - 3]) / l, uz = (k[i + 1] - k[i - 2]) / l, x = (k[i] + k[i - 3]) / 2 - uz * 0.22, z = (k[i + 1] + k[i - 2]) / 2 + ux * 0.22; // the street is to the right, with z to the south
    if (!mine(x, z) || track(x, z) < BED + 0.5 || others(x, z)) continue;
    out.push(block(Kind.drain, x, z, ux, uz, 0.26, 0.18)); since = chance(x, z) * 9;
  }
  const rank = (m: Mark): number => (m.kind === Kind.setts ? 0.5 : m.kind);
  return out.sort((a, b) => rank(a) - rank(b));
}

/** A line so far to the right of another, with a point every two metres. */
function beside(p: readonly number[], by: number): number[] {
  const out: number[] = [], n = p.length / 2, way = (i: number): [number, number] => { const l = Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]) || 1; return [(p[i * 2 + 2] - p[i * 2]) / l, (p[i * 2 + 3] - p[i * 2 + 1]) / l]; };
  const at = (i: number): [number, number] => { const a = way(Math.max(0, i - 1)), b = way(Math.min(n - 2, i)), k = Math.max(0.6, 1 + a[0] * b[0] + a[1] * b[1]); return [p[i * 2] - ((a[1] + b[1]) / k) * by, p[i * 2 + 1] + ((a[0] + b[0]) / k) * by]; };
  for (let i = 0; i + 1 < n; i++) { const [ax, az] = at(i), [bx, bz] = at(i + 1), m = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2)); for (let j = i ? 1 : 0; j <= m; j++) out.push(ax + ((bx - ax) * j) / m, az + ((bz - az) * j) / m); }
  return out;
}

/** The parts of a line whose pieces `keep` wants, asked at the middle of each. */
function pieces(p: readonly number[], keep: (x: number, z: number) => boolean): number[][] {
  const out: number[][] = []; let run: number[] | undefined;
  for (let i = 3; i < p.length; i += 2) if (keep((p[i - 3] + p[i - 1]) / 2, (p[i - 2] + p[i]) / 2)) { if (!run) out.push(run = [p[i - 3], p[i - 2]]); run.push(p[i - 1], p[i]); } else run = undefined;
  return out;
}

/** Any shape without dents in white, from metres ahead and to the right of a place. */
const shape = (x: number, z: number, dx: number, dz: number, p: readonly (readonly [u: number, v: number])[]): Mark => ({ kind: Kind.white, x, z, ux: dx, uz: dz, hu: ENDLESS, hv: ENDLESS, at: 0, own: chance(x, z), ring: p.flatMap(([u, v]) => [x + dx * u - dz * v, z + dz * u + dx * v]) });
/** An arrow five metres long, of shapes without dents: a shaft, and a head for each way it points. */
function arrow(x: number, z: number, dx: number, dz: number, way: number): Mark[] {
  const out: Mark[] = [], put = (p: readonly (readonly [number, number])[]): void => void out.push(shape(x, z, dx, dz, p)), ahead = way & 2, low = -2.5, bend = ahead ? -0.6 : 0.6;
  put([[low, -0.08], [ahead ? 1.1 : bend + 0.08, -0.08], [ahead ? 1.1 : bend + 0.08, 0.08], [low, 0.08]]);
  if (ahead) put([[1.1, -0.36], [2.5, 0], [1.1, 0.36]]);
  for (const side of [-1, 1]) if (way & (side < 0 ? 1 : 4)) {
    const turn = (p: [number, number][]): [number, number][] => (side > 0 ? p : p.map(([u, v]): [number, number] => [u, -v]).reverse());
    put(turn([[bend - 0.12, 0.08], [bend + 0.08, 0.08], [bend + 0.42, 0.42], [bend + 0.22, 0.42]])); put(turn([[bend - 0.12, 0.42], [bend + 0.76, 0.42], [bend + 0.44, 1.05]]));
  }
  return out;
}
