import * as THREE from 'three';
import { ShapeUtils, Vector2 } from 'three';
import { Kit } from '../../jernbanetorget/kit';
import { noise, turned, type Layer, type Point } from '../../landmarks/builder';
import { Site, type Skin as Common } from '../ekeberg/kit';
import { face, Leaves, PLAIN, Works, type Plan } from '../karljohan/kit';
import { CLIFF, ZONES, covers, height, type Kind, type Spot2, type Zone } from './ground';

/** On top of what the gardens of Ekeberg are made of: brick, cobbles, and paths and roads that lie on the ground. */
export type Skin = Common | 'red' | 'setts' | 'path' | 'lead' | 'crown' | 'asphalt';
export const STONE = '#c4bdb0', GRASS = '#6f8a4c', EARTH = '#a99f8d', ASPHALT = '#6b6c6d', SETT = '#cfcac2', TILE = '#c98a6c', CAP = '#a8705a';
const TINT: Record<Kind, string> = { grass: GRASS, gravel: EARTH, asphalt: ASPHALT, cobble: SETT, rock: '#9a968d' };
const DOWN = -0.7;

/** Part of a convex outline left of the line from a to b. */
function half(p: readonly Spot2[], ax: number, az: number, bx: number, bz: number): Spot2[] {
  const out: Spot2[] = [], side = (q: Spot2): number => (bx - ax) * (q[1] - az) - (bz - az) * (q[0] - ax);
  for (let i = 0; i < p.length; i++) {
    const q = p[i], r = p[(i + 1) % p.length], d = side(q), e = side(r);
    if (d >= 0) out.push(q);
    if (d * e < 0) { const t = d / (d - e); out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); }
  }
  return out;
}
const size = (p: readonly Spot2[]): number => Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;

const middle = (p: readonly Spot2[]): Spot2 => { let x = 0, z = 0; for (const q of p) { x += q[0] / p.length; z += q[1] / p.length; } return [x, z]; };
/** The parts of a convex piece where a zone is the ground one sees. At the edge of the zone it is cut up small, so that what its neighbours draw of the same piece, along triangles of their own, leaves no gap. */
function upper(o: Zone, p: readonly Spot2[], deep = 0): (readonly Spot2[])[] {
  const m = middle(p), pts = [m, ...p.map(([x, z]): Spot2 => [x + (m[0] - x) * 0.02, z + (m[1] - z) * 0.02])], on = pts.map((q) => covers(o, q[0], q[1]));
  if (!on.includes(true)) return [];
  const rest = ZONES.filter((q) => q !== o && pts.some((a) => covers(q, a[0], a[1])));
  if (!on.includes(false) && !rest.length) return [p];
  // How much higher the ground is there than this zone has it.
  const above = pts.map(([x, z], i) => { const y = o.at(x, z); let h = on[i] ? 0 : -99; for (const q of rest) if (covers(q, x, z)) h = Math.max(h, q.at(x, z) - y); return h; });
  if (above.every((d, i) => Math.abs(d) < 0.04 || (on[i] && d < 0))) return [p]; // all of it, or the neighbour lies as high: both may draw it
  if (!above.some((d, i) => on[i] && d <= 0.02)) return [];
  if (deep > 6 || size(p) < 0.12) return above[0] <= 0.05 ? [p] : [];
  // Halved across its longest side.
  let a = p[0], b = p[1], long = 0;
  for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]); if (l > long) { long = l; a = q; b = r; } }
  const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, dx = -(b[1] - a[1]), dz = b[0] - a[0];
  return [half(p, x, z, x + dx, z + dz), half(p, x + dx, z + dz, x, z)].flatMap((q) => (q.length > 2 && size(q) > 1e-4 ? upper(o, q, deep + 1) : []));
}

/** Ground: the light runs smoothly over it, though it is made of triangles. */
class Turf extends Kit {
  override geometry(name: Layer): THREE.BufferGeometry {
    const g = super.geometry(name), p = g.attributes.position, n = g.attributes.normal, sums = new Map<number, [number, number, number]>(), key = (i: number): number => Math.round(p.getX(i) * 20) * 4e5 + Math.round(p.getZ(i) * 20) + Math.round(p.getY(i)) * 1e-3;
    for (const last of [false, true]) for (let i = 0; i < p.count; i++) {
      if (n.getY(i) < 0.4) continue;
      const k = key(i), q = sums.get(k);
      if (last) { const l = Math.hypot(...q!); n.setXYZ(i, q![0] / l, q![1] / l, q![2] / l); } else if (q) { q[0] += n.getX(i); q[1] += n.getY(i); q[2] += n.getZ(i); } else sums.set(k, [n.getX(i), n.getY(i), n.getZ(i)]);
    }
    return g;
  }
}
const corner = new Map<Zone, Map<number, number>>();
/** The zone's height at a corner of its squares, remembered, as paths ask again. */
function knot(o: Zone, x: number, z: number): number {
  let m = corner.get(o); if (!m) corner.set(o, (m = new Map()));
  const k = x * 8192 + z; let h = m.get(k); if (h === undefined) m.set(k, (h = o.at(x, z)));
  return h;
}
export const STEP: Record<string, number> = { plass: 10, terrace: 4, upper: 3, strand: 8, park: 5, north: 5, ward: 6, gate: 6 };

/** Leaves out triangles without a surface, which come of drawing three corners as four. */
function slim(g: THREE.BufferGeometry): void {
  const p = g.attributes.position.array, idx = g.index!.array, out: number[] = [], same = (a: number, b: number): boolean => p[a * 3] === p[b * 3] && p[a * 3 + 1] === p[b * 3 + 1] && p[a * 3 + 2] === p[b * 3 + 2];
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]]; if (!same(a, b) && !same(b, c) && !same(c, a)) out.push(a, b, c); }
  if (out.length < idx.length) g.setIndex(out);
}

/** Houses, walls and ground of the fortress in map directions: u = east, v = north. */
export class Fort extends Site {
  override readonly floor = new Turf();
  readonly sett = new Turf();
  readonly path = new Turf();
  readonly tar = new Turf();
  readonly lead = new Kit();
  readonly red = new Works();
  /** Crowns of trees. */
  readonly crown = new Leaves();

  override pieces(): [Common, THREE.BufferGeometry][] {
    const out = super.pieces() as [Skin, THREE.BufferGeometry][];
    for (const l of ['brick', 'yellow', 'stone', 'glass', 'top'] as const) if (this.red.has(l)) out.push([l === 'brick' ? 'red' : l === 'yellow' ? 'plaster' : l, this.red.geometry(l)]);
    for (const [b, s] of [[this.sett, 'setts'], [this.path, 'path'], [this.tar, 'asphalt'], [this.lead, 'lead']] as const) if (b.has('top')) out.push([s, b.geometry('top')]);
    for (const [, g] of out) slim(g);
    const c = this.crown.geometry(); if (c.attributes.position.count) out.push(['crown', c]);
    return out as [Common, THREE.BufferGeometry][];
  }

  /** A flat piece with three or more corners, seen from above. */
  private patch(to: Kit, p: readonly Spot2[], y: (x: number, z: number) => number, css: string, k: number, up = 0): void {
    const pts = p.filter((q, i) => { const r = p[(i + 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 0.01; });
    if (pts.length < 3 || size(pts) < 0.004) return;
    const v = pts.map(([x, z]) => new Vector2(x, -z));
    if (ShapeUtils.isClockWise(v)) { v.reverse(); pts.reverse(); }
    for (const t of ShapeUtils.triangulateShape(v, [])) {
      const [a, b, c] = t.map((i): Point => [pts[i][0], y(pts[i][0], pts[i][1]) + up, -pts[i][1]]);
      to.quad('top', a, b, c, c, css, PLAIN, k);
    }
  }

  /** Draws what lies inside an outline on a zone's surface, following its triangles. `whole` outlines are convex. */
  private lay(o: Zone, p: readonly Spot2[], to: Kit, css: string, over: boolean, up = 0, from = -Infinity, until = Infinity): void {
    const s = STEP[o.name] ?? 2.5, x0 = Math.max(Math.round(from / s), Math.floor(Math.min(...p.map((q) => q[0])) / s)), x1 = Math.min(Math.round(until / s), Math.ceil(Math.max(...p.map((q) => q[0])) / s)), z0 = Math.floor(Math.min(...p.map((q) => q[1])) / s), z1 = Math.ceil(Math.max(...p.map((q) => q[1])) / s);
    for (let i = x0; i < x1; i++) {
      const x = i * s, strip = half(half(p, x, 1e4, x, 0), x + s, 0, x + s, 1e4); if (strip.length < 3) continue;
      for (let j = z0; j < z1; j++) {
        const z = j * s, cell = half(half(strip, 0, z, 1e4, z), 1e4, z + s, 0, z + s); if (cell.length < 3 || size(cell) < 0.01) continue;
        const a = knot(o, x, z), b = knot(o, x + s, z), c = knot(o, x + s, z + s), d = knot(o, x, z + s), k = over ? 1 : 0.95 + 0.1 * noise(i * 1.7 + j * 3.3);
        // Two triangles: north-east of the diagonal and south-west of it.
        for (const north of [true, false]) {
          const piece = north ? half(cell, x + s, z + s, x, z) : half(cell, x, z, x + s, z + s);
          if (piece.length < 3) continue;
          const y = (px: number, pz: number): number => { const u = (px - x) / s, w = (pz - z) / s; return north ? a + (b - a) * u + (c - b) * w : a + (d - a) * w + (c - d) * u; };
          if (over) for (const part of upper(o, piece)) this.patch(to, part, y, css, k, up); else this.patch(to, piece, y, css, k, up);
        }
      }
    }
  }

  /** The surface of one zone, or of the part of it between two lines north to south. */
  ground(o: Zone, from?: number, to?: number, css = TINT[o.kind]): void {
    for (const p of o.hole ? around(o) : [o.p]) this.lay(o, p, o.kind === 'cobble' ? this.sett : this.floor, css, false, 0, from, to);
  }

  /** A path, street or square drawn onto whatever ground there is: along a line, `wide` metres. */
  way(line: readonly Spot2[], wide: number, kind: 'cobble' | 'gravel' | 'asphalt' | 'paint', css = kind === 'paint' ? '#e9e7e0' : TINT[kind]): void {
    const w = wide / 2, side = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[i], c = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1; let x = (b[1] - a[1]) / l + (c[1] - b[1]) / m, z = -(b[0] - a[0]) / l - (c[0] - b[0]) / m; const n = Math.hypot(x, z) || 1; x /= n; z /= n; const k = i && i < line.length - 1 ? Math.min(1.4, 2 / n) : 1; return [x * w * k, z * w * k] as const; });
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], [p, q] = [side[i - 1], side[i]];
      this.square([[a[0] - p[0], a[1] - p[1]], [b[0] - q[0], b[1] - q[1]], [b[0] + q[0], b[1] + q[1]], [a[0] + p[0], a[1] + p[1]]], kind, css);
    }
    // Footpaths end round, so that where two begin at the same place no wedge of grass is left between them.
    if (kind === 'gravel' || kind === 'cobble') for (const [c, o] of [[line[0], side[0]], [line[line.length - 1], side[line.length - 1]]] as const) this.square(Array.from({ length: 10 }, (_, i): Spot2 => { const t = (i / 10) * 2 * Math.PI, u = Math.cos(t), v = Math.sin(t); return [c[0] + o[0] * u - o[1] * v, c[1] + o[1] * u + o[0] * v]; }), kind, css);
  }
  /** The same for a convex outline. */
  square(p: Spot2[], kind: 'cobble' | 'gravel' | 'asphalt' | 'paint', css = TINT[kind === 'paint' ? 'cobble' : kind]): void {
    const [x0, x1, z0, z1] = [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))];
    for (const o of ZONES) if (o.box[0] < x1 && o.box[2] > x0 && o.box[1] < z1 && o.box[3] > z0) this.lay(o, p, kind === 'cobble' ? this.sett : kind === 'gravel' ? this.path : this.tar, css, true, kind === 'paint' ? 0.045 : 0.02);
  }

  /** Closes the edge of a zone where the ground outside is lower: masonry where it is a wall, turf where it is a step. */
  rim(o: Zone, css = STONE): void {
    const n = o.p.length, turn = o.p.reduce((s, q, i) => { const r = o.p[(i + 1) % n]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const [a, b] = turn > 0 ? [o.p[(i + 1) % n], o.p[i]] : [o.p[i], o.p[(i + 1) % n]], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.05) continue;
      const m = Math.max(1, Math.ceil(len / 2.5)), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, nx = -dz, nz = dx; // outwards
      const f = face([a[0], -a[1]], [b[0], -b[1]]);
      let last: [number, number] | undefined;
      for (let k = 0; k <= m; k++) {
        const t = (k / m) * len, e = Math.max(0.05, Math.min(len - 0.05, t)), x = a[0] + dx * e, z = a[1] + dz * e, y = o.at(x, z), best = height(x - nx * 0.06, z - nz * 0.06) ?? -99, low = height(x + nx * 0.25, z + nz * 0.25) ?? (o.name === 'strand' && z > 1379 ? -0.3 : y - 0.4);
        const now: [number, number] | undefined = best > y + 0.3 || low > y - 0.06 ? undefined : [y, low < 3.2 && y > 10 && x < 480 ? y - 12 : low + DOWN];
        if (now && last) {
          const t0 = ((k - 1) / m) * len, high = Math.max(now[0] - now[1], last[0] - last[1]) + DOWN > 0.75;
          const p = (d: number, h: number): Point => this.at(f, d, h, 0);
          if (high) this.quad('brick', p(t0, last[1]), p(t, now[1]), p(t, now[0]), p(t0, last[0]), css, [t0 / 4.4, last[1] / 4.4, t / 4.4, now[0] / 4.4]);
          else this.floor.quad('top', p(t0, last[1]), p(t, now[1]), p(t, now[0]), p(t0, last[0]), TINT[o.kind === 'cobble' ? 'gravel' : o.kind], [t0 / 5, 0, t / 5, 0.2], 0.85);
        }
        last = now;
      }
    }
  }

  /**
   * A wall along points with the height of its top, standing on the ground on both sides. The lower side leans a little (`batter`).
   * `turf` walls are ramparts: a bank of grass behind a stone face, on the left of the line going along it.
   */
  wall3(s: string, o: { thick?: number; cap?: 'tile' | 'stone' | 'turf' | 'none'; css?: string; batter?: number; solid?: boolean; teeth?: number; /** No deeper than this below its top, where there is masonry underneath. */ deep?: number } = {}): void {
    const pts = s.trim().split(/\s+/).map((q) => q.split(',').map(Number)), { thick = 0.9, cap = 'stone', css = STONE, batter = 0.06, solid = true, teeth = 0, deep = Infinity } = o, t = thick / 2;
    const dense: number[][] = [];
    pts.forEach((b, i) => { const a = pts[i - 1]; if (!a) { dense.push(b); return; } const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let k = 1; k <= n; k++) dense.push(b.map((v, j) => a[j] + ((v - a[j]) * k) / n)); });
    const shut = Math.hypot(pts[0][0] - pts.at(-1)![0], pts[0][1] - pts.at(-1)![1]) < 0.01, n = dense.length;
    const way = dense.map((q, i) => { // to the right, mitred
      const a = dense[i ? i - 1 : shut ? n - 2 : 0], c = dense[i < n - 1 ? i + 1 : shut ? 1 : n - 1], l = Math.hypot(q[0] - a[0], q[1] - a[1]), m = Math.hypot(c[0] - q[0], c[1] - q[1]);
      const u = l ? [-(q[1] - a[1]) / l, (q[0] - a[0]) / l] : [0, 0], v = m ? [-(c[1] - q[1]) / m, (c[0] - q[0]) / m] : u, x = (l ? u[0] : v[0]) + v[0], z = (l ? u[1] : v[1]) + v[1], k = 2 / Math.max(0.8, x * x + z * z);
      return [x * k, z * k];
    });
    const foot = dense.map((q, i) => [1, -1].map((s) => { const h = height(q[0] + way[i][0] * s * (t + 0.5), q[1] + way[i][1] * s * (t + 0.5)); return Math.max(q[2] - deep, (h === undefined ? (height(q[0], q[1]) ?? q[2] - 2) - 0.5 : h) + DOWN); }));
    const p = (i: number, side: number, y: number): Point => { const lean = t + Math.max(0, dense[i][2] - y) * batter * (foot[i][side > 0 ? 0 : 1] <= foot[i][side > 0 ? 1 : 0] ? 1 : 0); return [dense[i][0] + way[i][0] * side * lean, y, -(dense[i][1] + way[i][1] * side * lean)]; };
    let run = 0;
    for (let i = 1; i < n; i++) {
      const len = Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]), a = run / 4.4, b = (run + len) / 4.4, [y0, y1] = [dense[i - 1][2], dense[i][2]];
      run += len;
      for (const s of [1, -1]) {
        const k = s > 0 ? 0 : 1, [g, h] = s > 0 ? [i, i - 1] : [i - 1, i], [yg, yh] = [dense[g][2], dense[h][2]];
        this.quad('brick', p(g, s, foot[g][k]), p(h, s, foot[h][k]), p(h, s, yh), p(g, s, yg), css, [s > 0 ? -b : a, foot[g][k] / 4.4, s > 0 ? -a : b, yg / 4.4]);
      }
      const lid = (s: number, o: number, y: number, j: number): Point => [dense[j][0] + way[j][0] * s * (t + o), dense[j][2] + y, -(dense[j][1] + way[j][1] * s * (t + o))];
      const over = (to: 'tiles' | 'top' | 'floor' | 'brick', out: number, rise: number, c: string): void => {
        for (const s of [1, -1]) {
          const [g, h] = s > 0 ? [i, i - 1] : [i - 1, i], mid = (j: number): Point => lid(0, 0, rise, j), uv = [0, 0, len / 2, 0.5] as const;
          const b2 = to === 'tiles' ? this.tiles : to === 'floor' ? this.floor : this, layer = to === 'brick' ? 'brick' : 'top';
          b2.quad(layer, lid(s, out, 0, g), lid(s, out, 0, h), mid(h), mid(g), c, [...uv], s > 0 ? 1 : 0.93);
          if (out) this.quad('stone', lid(s, out, -0.14, g), lid(s, out, -0.14, h), lid(s, out, 0, h), lid(s, out, 0, g), c, PLAIN, 0.7);
        }
      };
      if (cap === 'tile') over('tiles', 0.12, 0.28 + thick * 0.14, CAP); else if (cap === 'stone') over('top', 0.06, 0.07, css); else if (cap === 'turf') over('floor', 0, Math.min(0.35, thick * 0.12), GRASS);
      if (teeth && i % 2) { // merlons with a little roof
        const q = (j: number, s: number, y: number): Point => lid(s, 0, y, j), ring: [number, number][] = [[i, 1], [i - 1, 1], [i - 1, -1], [i, -1]];
        ring.forEach(([g, s], m) => { const [h, r] = ring[(m + 1) % 4]; this.quad('brick', q(g, s, -0.05), q(h, r, -0.05), q(h, r, teeth), q(g, s, teeth), css, [0, 0, m % 2 ? thick / 4.4 : len / 4.4, teeth / 4.4]); });
        for (const s of [1, -1]) { const [g, h] = s > 0 ? [i, i - 1] : [i - 1, i]; this.tiles.quad('top', lid(s, 0.12, teeth, g), lid(s, 0.12, teeth, h), lid(0, 0, teeth + 0.4, h), lid(0, 0, teeth + 0.4, g), CAP, [0, 0, len / 2, 0.4]); }
      }
      if (solid) { const c = [p(i - 1, 1, y0), p(i, 1, y1), p(i, -1, y1), p(i - 1, -1, y0)], lo = Math.min(...foot[i], ...foot[i - 1]), hi = Math.min(y0, y1) + teeth; this.prism(c.map((q): [number, number] => [q[0], q[2]]), lo, hi); }
    }
    if (!shut) for (const [i, s] of [[0, 1], [n - 1, -1]] as const) { const lo = Math.min(...foot[i]); this.quad('brick', p(i, -s, lo), p(i, s, lo), p(i, s, dense[i][2]), p(i, -s, dense[i][2]), css, [0, lo / 4.4, thick / 4.4, dense[i][2] / 4.4], 0.9); }
  }

  /** A piece of wall with a round-headed way through it, from a to b, both faces and the vault. `y` is the ground in it. */
  gate(a: Spot2, b: Spot2, thick: number, y: number, top: number, w: number, h: number, o: { css?: string; cap?: boolean; trim?: string; at?: number; red?: boolean } = {}): void {
    const { css = STONE, cap = true, trim = '#d8d2c4', red = false } = o, f = face([a[0], -a[1]], [b[0], -b[1]]), back = turned(f, thick), x = o.at ?? f.len / 2, to: Works = red ? this.red : this, rise = Math.min(w / 2, h * 0.5);
    for (const [g, at, depth] of [[f, x, thick], [back, f.len - x, 0.02]] as const) {
      const hole = { x: at, w, y0: y - 0.4, y1: y + h, depth, rise, shade: 0.7 };
      to.pierce('brick', g, 0, f.len, y + DOWN, top, css, [hole]);
      this.hood('stone', g, hole, 0.28, 0.1, trim, y - 0.3);
    }
    for (const [s, e] of [[0, x - w / 2], [x + w / 2, f.len]]) if (e - s > 0.02) this.prism([this.at(f, s, 0, 0), this.at(f, e, 0, 0), this.at(f, e, 0, -thick), this.at(f, s, 0, -thick)].map((q): [number, number] => [q[0], q[2]]), y + DOWN, top);
    this.prism([this.at(f, 0, 0, 0), this.at(f, f.len, 0, 0), this.at(f, f.len, 0, -thick), this.at(f, 0, 0, -thick)].map((q): [number, number] => [q[0], q[2]]), y + h, top);
    for (const g of [f, back]) for (const e of g === f ? [0, f.len] : []) { const p = (o: number, h2: number): Point => this.at(g, e, h2, o); if (e) to.quad('brick', p(0, y + DOWN), p(-thick, y + DOWN), p(-thick, top), p(0, top), css, [0, 0, thick / 4.4, (top - y) / 4.4], 0.9); else to.quad('brick', p(-thick, y + DOWN), p(0, y + DOWN), p(0, top), p(-thick, top), css, [0, 0, thick / 4.4, (top - y) / 4.4], 0.9); }
    if (cap) { const p = (e: number, o2: number, h2: number): Point => this.at(f, e, top + h2, o2), m = -thick / 2, r = 0.35 + thick * 0.16; this.tiles.quad('top', p(-0.1, 0.15, 0), p(f.len + 0.1, 0.15, 0), p(f.len + 0.1, m, r), p(-0.1, m, r), CAP, [0, 0, f.len / 2, 0.6]); this.tiles.quad('top', p(f.len + 0.1, -thick - 0.15, 0), p(-0.1, -thick - 0.15, 0), p(-0.1, m, r), p(f.len + 0.1, m, r), CAP, [0, 0, f.len / 2, 0.6]); }
  }
  /** The wall on top of the rock, from one station to another, `up` metres over the ground behind it. */
  edge(from: number, to: number, up: number): void {
    this.wall3(CLIFF.slice(from, to + 1).map(([fx, fz, tx, tz, y]) => { const l = Math.hypot(tx - fx, tz - fz) || 1; return `${tx + ((tx - fx) / l) * 0.3},${tz + ((tz - fz) / l) * 0.3},${y + up}`; }).join(' '), { thick: 0.7, deep: up + 0.8 });
  }

  /** The rock below the walls on the side of the fjord, with the masonry that stands on it. From one station to another. */
  cliff(from: number, to: number): void {
    const rows = 7, sub = 4, at = (k: number): number[] => { const i = Math.min(CLIFF.length - 2, Math.floor(k / sub)), t = k / sub - i; return CLIFF[i].map((v, j) => v + (CLIFF[i + 1][j] - v) * t); };
    const p = (k: number, r: number): Point => {
      const [fx, fz, tx, tz, y, wall] = at(k), rock = Math.max(0.1, y - wall - 1.9), l = Math.hypot(tx - fx, tz - fz) || 1, s = r / rows, built = rock < 2.2;
      // Blocks a few metres wide, each with its own ledges, lean back towards the wall.
      const block = noise(Math.floor(k / 3) * 3.7 + r * 11.3) - 0.5, fine = noise(k * 1.9 + r * 5.1) - 0.5, inner = r > 0 && r < rows && !built ? 1 : 0;
      const out = l * (1 - s ** (built ? 1 : 1.3)) - inner * Math.max(0, 0.5 + block * 1.5 + fine * 0.6) * Math.min(1, l / 4) + 0.2, h = 1.9 + rock * Math.min(1, s + inner * (block * 0.09 + fine * 0.06));
      return [tx + ((fx - tx) / l) * out, h, -(tz + ((fz - tz) / l) * out)];
    };
    for (let k = from * sub; k < to * sub; k++) {
      const [tx, tz, y, wall] = at(k).slice(2), [ux, uz, v] = at(k + 1).slice(2), len = Math.hypot(ux - tx, uz - tz), built = y - wall < 4.4, run = k * (5 / sub);
      if (!built) for (let r = 0; r < rows; r++) {
        const [a, b, c, d] = [p(k + 1, r), p(k, r), p(k, r + 1), p(k + 1, r + 1)], tone = noise(Math.floor(k / 5) * 1.3 + r * 3.3);
        this.rock.quad('top', a, b, c, d, tone > 0.66 ? '#969087' : tone > 0.33 ? '#8c8983' : '#85827e', [run / 5, (r * 1.6) / 5, (run + 1.25) / 5, ((r + 1) * 1.6) / 5], (0.84 + r * 0.02) * (0.94 + 0.12 * noise(k * 2.7 + r)));
        // Bushes and creepers hold on to the ledges, more of them the higher up.
        const g = noise(k * 2.3 + r * 7.7); if (g > 0.9 - r * 0.05) { const z = 0.7 + noise(k * 5.9 + r) ** 2 * 1.9; this.bush([b[0], b[1] - z * 0.5, b[2]], z, z * 1.15, noise(k * 0.21) > 0.8 ? '#8d6a45' : g > 0.95 ? '#5f7a3c' : '#70884a', z > 1.7 ? 7 : 5, 0.1); }
      }
      if (wall > 0.5) {
        const a = p(k + 1, built ? 0 : rows), b = p(k, built ? 0 : rows), t1 = p(k + 1, rows), t0 = p(k, rows), down = built ? 1.6 : Math.min(a[1], b[1]) - 0.8, o = (q: Point, h: number): Point => [q[0], h, q[2]];
        this.quad('brick', o(a, down), o(b, down), o(t0, y), o(t1, v), STONE, [-(run + len) / 4.4, down / 4.4, -run / 4.4, y / 4.4]);
        this.solidQuad(o(a, down), o(b, down), o(t0, y), o(t1, v));
      }
      this.solidQuad(p(k + 1, 0), p(k, 0), p(k, rows), p(k + 1, rows));
    }
  }
  private solidQuad(a: Point, b: Point, c: Point, d: Point): void { for (const [u, y, v] of [a, b, c, a, c, d]) this.solid.push(u, y, -v); }
}
/** The outline of a zone with a hole, as outlines without: cut across at the hole, whose ends run east and west. */
function around(o: Zone): Spot2[][] {
  const [nw, ne, e, se, sw, w] = o.hole!, mid = half(half(o.p, 0, nw[1], 1e4, nw[1]), 1e4, sw[1], 0, sw[1]);
  return [half(o.p, 1e4, nw[1], 0, nw[1]), half(o.p, 0, sw[1], 1e4, sw[1]), ...split(mid, [nw, w, sw], true), ...split(mid, [ne, e, se], false)].filter((p) => p.length > 2);
}
/** What of an outline lies west or east of a bent line from north to south. */
function split(p: readonly Spot2[], bend: readonly Spot2[], west: boolean): Spot2[][] {
  const out: Spot2[][] = [];
  for (let i = 1; i < bend.length; i++) {
    const [a, b] = [bend[i - 1], bend[i]], belt = half(half(p, 0, a[1], 1e4, a[1]), 1e4, b[1], 0, b[1]);
    out.push(west ? half(belt, a[0], a[1], b[0], b[1]) : half(belt, b[0], b[1], a[0], a[1]));
  }
  return out;
}
export const plan3 = (s: string): Plan => s.trim().split(/\s+/).map((q) => { const [x, z] = q.split(',').map(Number); return [x, -z]; });
