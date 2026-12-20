import type { Paving } from '../vestbanen/stone';
import { Sheet, type Sheets } from '../vestbanen/quay';
import { facets, part, type Ring } from '../../street/shape';
import { BACK, BANK, bedside, CUT, EDGE, END, FROM, KERB, LAWNS, LAWN_HIGH, PATH, RAMP, SQUARES, STATION, STONES, TO, YARD, at, floor, rails, rise, ringOf, shrink, toStation, track, within, yard, type Spot, type Square } from './plan';

/*
 * The ground at Majorstuen: granite on the squares, with kerbs and lawns, and asphalt, red paving and ballast at the station. Everything
 * is cut along the triangles of the map's ground (see street/shape.ts), and finer where it slopes by itself, so that it lies where
 * plan.ts says. Grass and stones are the same material as the paving, in other colours.
 */
export type Height = (x: number, z: number) => number;
/** Directions of the courses. */
const unit = (x: number, z: number): Spot => { const l = Math.hypot(x, z); return [x / l, z / l]; };
const KIRKE = unit(0.79, -0.613), RAIL = [STATION.ux, STATION.uz] as const;
/** Nobody lays boards here, so grass goes by their name: the area gives it a material of its own. */
export const LAWN: Paving = 'boards';
export const GRASS = '#9dbf62', PALE = '#f3f0ea', RED = '#e08f78', TAR = '#e2e2e2', BALLAST = '#fff0de';

/** Triangles of an outline that may have dents and holes. Without three.js, as the outlines are small. */
export function ears(p: readonly Spot[]): Ring[] {
  const way = p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0) > 0 ? 1 : -1, left = [...p], out: Ring[] = [];
  const turn = (a: Spot, b: Spot, c: Spot): number => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * way;
  while (left.length > 3) {
    const n = left.length; let best = -1, most = -1;
    for (let i = 0; i < n; i++) {
      const a = left[(i + n - 1) % n], b = left[i], c = left[(i + 1) % n], size = turn(a, b, c); if (size < 1e-9) { if (size > -1e-9) { best = i; most = 9; break; } continue; }
      if (left.some((q) => q !== a && q !== b && q !== c && turn(a, b, q) >= 0 && turn(b, c, q) >= 0 && turn(c, a, q) >= 0)) continue;
      const fat = size / (Math.hypot(c[0] - a[0], c[1] - a[1]) ** 2 + 1e-6); if (fat > most) { most = fat; best = i; }
    }
    if (best < 0) break;
    const [a, b, c] = [left[(best + n - 1) % n], left[best], left[(best + 1) % n]]; if (turn(a, b, c) > 1e-9) out.push([...a, ...b, ...c]); left.splice(best, 1);
  }
  if (left.length === 3) out.push(left.flat()); return out;
}

/** What a piece of ground is made of, and which way its courses run. */
export interface Skin { kind: Paving; css: string; dir: Spot }
/** Lays shapes without dents on the ground: `grid` is how finely they are cut, half of the next finer one or a tenth of the map's 10 m. */
export function lay(out: Sheets, shapes: readonly Ring[], { kind, css, dir: [dx, dz] }: Skin, y: Height, grid: number | ((x: number, z: number) => number) = 10): void {
  const s = (out[kind] ??= new Sheet()), put = (p: Ring): void => {
    const q: [number, number, number][] = []; for (let i = 0; i < p.length; i += 2) q.push([p[i], y(p[i], p[i + 1]), p[i + 1]]);
    const [a, b] = q; let c = q[2], most = 0; for (const k of q.slice(2)) { const l = Math.abs((b[0] - a[0]) * (k[2] - a[2]) - (b[2] - a[2]) * (k[0] - a[0])); if (l > most) { most = l; c = k; } }
    if (most < 1e-6) return;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) * Math.sign(ny);
    s.piece(q, q.map(([x, , z]) => [(x - STATION.x) * dx + (z - STATION.z) * dz, (z - STATION.z) * dx - (x - STATION.x) * dz]), [nx / l, ny / l, nz / l], css);
  };
  for (const r of shapes) facets(r, 10, (p) => { const g = typeof grid === 'number' ? grid : grid((p[0] + p[2] + p[4]) / 3, (p[1] + p[3] + p[5]) / 3); if (g >= 10) put(p); else facets(p, g, put); });
}
/** A strip between two lines with as many corners. */
const band = (a: readonly Spot[], b: readonly Spot[], closed: boolean): Ring[] => a.flatMap((p, i) => { const j = i + 1; if (j === a.length && !closed) return []; const k = j % a.length; return [[...p, ...a[k], ...b[k], ...b[i]]]; });

/** Upright face along a line, from `low` to `high`, seen from the left of it (looking along) if `left`. */
export function upright(out: Sheets, p: readonly Spot[], low: Height, high: Height, css: string, left: boolean, kind: Paving = 'large', step = 2.5): void {
  const s = (out[kind] ??= new Sheet()); let u = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / step)), nx = ((bz - az) / l) * (left ? 1 : -1), nz = (-(bx - ax) / l) * (left ? 1 : -1);
    for (let k = 0; k < n; k++) {
      const e = (t: number): Spot => [ax + (bx - ax) * t, az + (bz - az) * t], [x0, z0] = e(k / n), [x1, z1] = e((k + 1) / n), u0 = u + (l * k) / n, u1 = u + (l * (k + 1)) / n, a = low(x0, z0), b = low(x1, z1), c = high(x1, z1), d = high(x0, z0);
      if (c - b < 0.005 && d - a < 0.005) continue;
      s.piece([[x0, a, z0], [x1, b, z1], [x1, c, z1], [x0, d, z0]], [[u0, a], [u1, b], [u1, c], [u0, d]], [nx, 0, nz], css);
    }
    u += l;
  }
}

/** The lawns of Valkyrie plass lie in granite edges. */
const EDGES = { high: LAWN_HIGH, wide: 0.22 };

/** Fine pieces where the kerb is let down, as the ground bends there. */
const near = (q: Square) => (x: number, z: number): number => (q.dips.some(([a, b, c, e]) => Math.hypot((a + c) / 2 - x, (b + e) / 2 - z) < RAMP + 9) ? 1.25 : 10);
const PAVING: Record<Square['name'], Skin> = {
  front: { kind: 'middle', css: '#d9d6cf', dir: KIRKE }, vinkel: { kind: 'large', css: '#fffaf0', dir: KIRKE }, valkyrie: { kind: 'small', css: '#ddd8cc', dir: unit(0.853, 0.522) }, bear: { kind: 'setts', css: '#e8e4da', dir: KIRKE },
};
/** The raised squares. `land` is the map's ground as drawn. */
export function* squares(out: Sheets, land: Height): Generator<void> {
  for (const q of SQUARES) {
    const ring = ringOf(q), y: Height = (x, z) => land(x, z) + rise(q, x, z), closed = !q.back.length, inner = shrink(ring, 0.3), fine = near(q), k = q.kerb.length, kerb = closed ? [...q.kerb, q.kerb[0]] : q.kerb;
    const stone = { kind: 'large', css: PALE, dir: KIRKE } as const, in2 = ring.map((p, i) => (i < k ? inner[i] : p));
    let shapes = ears(in2);
    if (q.name === 'valkyrie') { // the lawns are cut out of the paving
      const cuts = LAWNS.flatMap((p) => ears(p)); shapes = shapes.flatMap((s) => cuts.reduce<Ring[]>((list, c) => list.flatMap((p) => outside(p, c)), [s])); yield;
      for (const p of LAWNS) {
        const bed: Height = (x, z) => y(x, z) + EDGES.high, inside = shrink(p, EDGES.wide), all = [...p, p[0]], left = within(p, ...beside(p, 0.02));
        lay(out, ears(inside), { kind: LAWN, css: GRASS, dir: KIRKE }, (x, z) => bed(x, z) - 0.015, fine); lay(out, band(p, inside, true), stone, bed, fine); upright(out, all, (x, z) => y(x, z) - 0.02, bed, PALE, left, 'large', 5); yield;
      }
    }
    lay(out, shapes, PAVING[q.name], y, fine); yield;
    lay(out, band(q.kerb, in2.slice(0, k), closed), stone, (x, z) => y(x, z) + 0.004, fine);
    upright(out, kerb, (x, z) => land(x, z) - 0.15, (x, z) => y(x, z) + 0.004, PALE, !within(ring, ...beside(q.kerb, 0.05)), 'large', 1.25); yield;
  }
}
/** A place a little to the left of the first stretch of a line, where `upright` would look from. */
const beside = (p: readonly Spot[], d: number): Spot => { const [[a, b], [c, e]] = p, l = Math.hypot(c - a, e - b); return [(a + c) / 2 + ((e - b) / l) * d, (b + e) / 2 - ((c - a) / l) * d]; };
/** What is left of one shape without dents beyond another. */
function outside(p: Ring, by: Ring): Ring[] {
  const out: Ring[] = [], n = by.length, way = by.reduce((s, _, i) => (i % 2 ? s : s + by[i] * by[(i + 3) % n] - by[(i + 2) % n] * by[i + 1]), 0) > 0 ? 1 : -1; let left = p;
  for (let i = 0; i < n && left.length; i += 2) { const a = (by[(i + 3) % n] - by[i + 1]) * way, b = -(by[(i + 2) % n] - by[i]) * way, l = Math.hypot(a, b), [low, high] = part(left, a / l, b / l, (a * by[i] + b * by[i + 1]) / l); if (high.length) out.push(high); left = low; }
  return left.length ? out : [p];
}

const st = (...p: Spot[]): Ring => p.flatMap(([s, d]) => at(s, d));
const box = (s0: number, d0: number, s1: number, d1: number): Ring => st([s0, d0], [s1, d0], [s1, d1], [s0, d1]);
/** What lies where at the station, in its own frame. Nothing overlaps. */
export function* station(out: Sheets, land: Height): Generator<void> {
  const y: Height = (x, z) => { const [s, d] = toStation(x, z); return yard(s, d, land(x, z)); }, low: Height = (x, z) => rails(toStation(x, z)[0]) - STONES;
  const tar: Skin = { kind: 'asphalt', css: TAR, dir: RAIL }, brick: Skin = { kind: 'setts', css: RED, dir: RAIL }, pale: Skin = { kind: 'large', css: PALE, dir: RAIL }, red = (s0: number, d0: number, s1: number, d1: number): void => lay(out, [box(s0, d0, s1, d1)], brick, y, 1.25);
  // Heights are asked for a hair inside of each piece, as they jump at walls and at the edges of platforms.
  const inner = (s0: number, d0: number, s1: number, d1: number): Height => (x, z) => { const [s, d] = toStation(x, z), e = 0.004; return yard(Math.max(s0 + e, Math.min(s1 - e, s)), Math.max(d0 + e, Math.min(d1 - e, d)), land(x, z)); };
  const put = (s0: number, d0: number, s1: number, d1: number, skin: Skin, grid = 5): void => lay(out, [box(s0, d0, s1, d1)], skin, inner(s0, d0, s1, d1), grid);
  // Before the platforms: asphalt with pale lines across, down from the square.
  const rows = [-11.4, 0, 12, 24, FROM], LINE = 0.35;
  for (let i = 1; i < rows.length; i++) { const [a, b] = [rows[i - 1], rows[i]]; put(a, -15, b - LINE, EDGE.west - 0.35, tar); put(b - LINE, -15, b, EDGE.west - 0.35, pale); }
  put(-11.4, EDGE.west - 0.35, 0, EDGE.east + 0.35, tar); yield; // over the tunnels
  for (const [a, b] of [[-11.4, 0], [0, 12], [12, 24]]) { put(a, EDGE.east + 0.35, b - LINE, BACK.east, tar, 2.5); put(b - LINE, EDGE.east + 0.35, b, BACK.east, pale, 2.5); }
  put(24, EDGE.east + 0.35, FROM, BACK.east, tar, 1.25); yield;
  // The platforms: a pale edge with a yellow line, and a thin pale line halfway back.
  for (const [edge, back, way] of [[EDGE.west, -15, -1], [EDGE.east, BACK.east, 1]] as const) for (let s = FROM; s < TO; s += 24.1) {
    const e = Math.min(TO, s + 24.1), piece = (a: number, b: number, skin: Skin): void => { const [d0, d1] = way > 0 ? [edge + a, edge + b] : [edge - b, edge - a]; put(s, d0, e, d1, skin, 10); };
    piece(0, 0.82, pale); piece(0.82, 0.96, { kind: 'asphalt', css: '#ffce2e', dir: RAIL }); piece(0.96, 1.5, { kind: 'small', css: '#efece4', dir: RAIL }); piece(1.5, 4.1, tar); piece(4.1, 4.28, pale); piece(4.28, Math.abs(back - edge), tar); yield;
  }
  // Red paving and asphalt behind the platform towards Sørkedalsveien.
  red(-8.5, -27.7, 20, -15); red(20, -27.7, 46, -15); red(4, -37.7, 20, -27.7); red(20, -37.7, 46, -27.7); red(46, -37.7, 70.5, -15); lay(out, [st([-8.5, -27.7], [4, -27.7], [4, -37.7], [-8.4, -38.5])], brick, y, 5); put(-11.4, -27.7, -8.5, -15, brick); yield;
  put(70.5, -36.6, 111.2, -15, tar); put(111.2, -18.9, TO, -15, tar); yield;
  // The edge of Slemdalsveien above the platform.
  const top = YARD.slice(0, 19).map(([s, d]): Spot => [s, d]), upTo = (s0: number, s1: number): Ring[] => { const cuts = [s0, ...top.filter(([s]) => s > s0 && s < s1).map(([s]) => s), s1], e = (s: number): number => { for (let i = 1; i < top.length; i++) if (s <= top[i][0] + 1e-6) { const [a, b] = top[i - 1], [c, f] = top[i]; return b + ((f - b) * (s - a)) / (c - a); } return top[top.length - 1][1]; }; return cuts.slice(1).map((s, i) => st([cuts[i], BACK.east], [s, BACK.east], [s, e(s)], [cuts[i], e(cuts[i])])); };
  const street: Height = (x, z) => land(x, z) + KERB;
  for (const [a, b] of [[-11.4, 24], [24, 62], [62, 101.8], [104.4, 130], [130, 162.1]]) { lay(out, upTo(a, b), tar, street, 10); yield; }
  lay(out, upTo(101.8, 104.4).map((r) => part(r, STATION.nx, STATION.nz, STATION.x * STATION.nx + STATION.z * STATION.nz + 17)[1]).filter((r) => r.length), tar, street); // the steps begin at its edge
  yield;
  // Out of town: ballast between two paths, and grass on the banks.
  const S = [TO, 173, 183, 192, 201, 210, 225, 237, 250, CUT], line = (f: (s: number) => number): Spot[] => S.map((s) => at(s, f(Math.max(s, 162.01)))), w = (s: number): number => bedside(s)[0], e = (s: number): number => bedside(s)[1], strip = (a: (s: number) => number, b: (s: number) => number): Ring[] => band(line(a), line(b), false);
  const path: Height = (x, z) => floor(toStation(x, z)[0]), verge = (side: -1 | 1): Height => (x, z) => { const [s, d] = toStation(x, z), k = Math.max(162.01, s), edge = side < 0 ? w(k) - PATH - 0.004 : e(k) + PATH + 0.004; return yard(k, side < 0 ? Math.min(d, edge) : Math.max(d, edge), land(x, z)); };
  lay(out, strip((s) => w(s) - PATH, w), tar, path, 5); lay(out, strip(e, (s) => e(s) + PATH), tar, path, 5); yield;
  const lawn: Skin = { kind: LAWN, css: GRASS, dir: RAIL };
  // The banks: level with the land for their last bit, as the map's ground reaches in under them there.
  const flat = PATH + BANK - 0.6; for (const [a, b] of [[PATH, flat], [flat, PATH + BANK]]) { lay(out, strip((s) => w(s) - b, (s) => w(s) - a), lawn, verge(-1), 1.25); lay(out, strip((s) => e(s) + a, (s) => e(s) + b), lawn, verge(1), 1.25); } yield;
  // Ballast, as far as the tracks are drawn.
  const stones: Skin = { kind: 'asphalt', css: BALLAST, dir: RAIL };
  [-8, 4, 22, 41, 61, 81, 101, 121, 141, TO].forEach((s, i, all) => { if (i) lay(out, [box(all[i - 1], EDGE.west - 0.02, s, EDGE.east + 0.02)], stones, low); }); yield;
  lay(out, strip(w, e), stones, low, 5);
  for (const [f, left] of [[w, false], [e, true]] as const) upright(out, line(f), (x, z) => low(x, z) - 0.1, path, '#c9c4ba', left); yield; // the edges of the cutting
  for (const n of [0, 1] as const) {
    const cuts: number[] = []; for (let s = CUT; s < END; s += 8) cuts.push(s); cuts.push(END);
    const side = (o: number): Spot[] => cuts.map((s) => at(s, track(n, s) + o)), bed: Height = (x, z) => land(x, z) + 0.1, foot: Height = (x, z) => { const [s, d] = toStation(x, z); return Math.abs(d - track(n, s)) > 2 ? land(x, z) - 0.06 : bed(x, z); };
    lay(out, band(side(-1.7), side(1.7), false), stones, bed); lay(out, band(side(-2.4), side(-1.7), false), stones, foot); lay(out, band(side(1.7), side(2.4), false), stones, foot); yield;
  }
}
/** Top of the rails anywhere along them. Outside the cutting they lie on the land. */
export const railY = (s: number, n: 0 | 1, land: Height): number => { if (s <= CUT - 12) return rails(s); const q = land(...at(s, track(n, s))) + 0.1 + STONES, t = Math.min(1, (s - CUT + 12) / 24); return s < CUT + 12 ? rails(Math.min(s, CUT)) * (1 - t) + q * t : q; };
