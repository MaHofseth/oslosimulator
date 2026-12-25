import * as THREE from 'three';
import type { ChunkData } from '../../map';
import type { Mesher, RGB, Vec } from '../mesh';
import { rgb } from '../mesh';

type P = THREE.Vector2;
type House = ChunkData['buildings'][number];
const ROOF = 4, PLAIN = 3;

/** The ring moved out by so many metres (in, if below 0); nothing if it would turn over or fold. */
export function grown(ring: P[], by: number): P[] | undefined {
  const n = ring.length, out = ring.map((p, i) => {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], u = p.clone().sub(a).normalize(), v = b.clone().sub(p).normalize();
    const nu = new THREE.Vector2(u.y, -u.x), nv = new THREE.Vector2(v.y, -v.x), k = Math.max(0.35, 1 + nu.dot(nv)); // sharp corners are cut short
    return p.clone().addScaledVector(nu.add(nv), by / k);
  });
  if (by < 0) {
    if (THREE.ShapeUtils.area(out) < THREE.ShapeUtils.area(ring) * 0.02) return undefined;
    for (let i = 0; i < n; i++) { const e = ring[(i + 1) % n].clone().sub(ring[i]), g = out[(i + 1) % n].clone().sub(out[i]); if (e.length() > 0.3 && e.dot(g) < -0.01) return undefined; }
  }
  return out;
}

/**
 * Rounded corners are drawn on the map as a row of walls too short for a window each: those that bend only a little share the windows that the row
 * as a whole has room for. By wall: how many bays it gets, part of one mostly, and how far into the picture it begins.
 */
export function bends(ring: P[], bay: number, short: number): Map<number, [bays: number, shift: number]> | undefined {
  const n = ring.length, long = ring.map((p, i) => p.distanceTo(ring[(i + 1) % n])), start = long.findIndex((l) => l >= short); if (start < 0 || !long.some((l) => l < short)) return undefined;
  const out = new Map<number, [number, number]>(), turn = (i: number, j: number): number => { const [a, b, c, d] = [ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n]]; return ((b.x - a.x) * (d.x - c.x) + (b.y - a.y) * (d.y - c.y)) / (long[i] * long[j] || 1); };
  for (let k = 1; k < n; ) {
    let m = 0, all = 0; for (; k + m < n; m++) { const i = (start + k + m) % n; if (long[i] >= short || (m && turn((i + n - 1) % n, i) < 0.8)) break; all += long[i]; }
    if (m > 1 && all > 2) { const bays = Math.max(1, Math.round(all / bay)); let left = all; for (let j = 0; j < m; j++) { const i = (start + k + j) % n; left -= long[i]; out.set(i, [(bays * long[i]) / all, (bays * left) / all / 4]); } } // the picture runs from the end of a wall to its beginning
    k += Math.max(1, m);
  }
  return out;
}

const way = (p: P, q: P): [number, number] => { const l = p.distanceTo(q) || 1; return [(q.y - p.y) / l, (p.x - q.x) / l]; }; // out of the wall from p to q

/** Slopes all round with a flat top, as deep as the house has room for. Tells whether there was room for any. */
export function hipped(out: Mesher, ring: P[], y: number, rise: number, roof: RGB): boolean {
  const low = grown(ring, 0.35)!;
  for (const deep of [rise * 1.5, rise, rise * 0.6]) {
    const high = grown(ring, -deep); if (!high) continue;
    ring.forEach((_, i) => { const j = (i + 1) % ring.length, a = low[i], b = low[j], c = high[j], d = high[i]; out.quad([b.x, y - 0.1, b.y], [a.x, y - 0.1, a.y], [d.x, y + rise, d.y], [c.x, y + rise, c.y], roof, ROOF); });
    const first = out.count; for (const p of high) out.vertex(p.x, y + rise, p.y, 0, 1, 0, roof, ROOF);
    for (const [a, c, d] of THREE.ShapeUtils.triangulateShape(high, [])) { const up = (high[c].x - high[a].x) * (high[d].y - high[a].y) - (high[c].y - high[a].y) * (high[d].x - high[a].x) < 0; out.idx.push(first + a, first + (up ? c : d), first + (up ? d : c)); }
    return true;
  }
  return false;
}

/** A moulding round the house under its eaves. */
export function cornice(out: Mesher, ring: P[], y: number, high: number, wide: number, c: RGB, far = grown(ring, wide)!, skip: (wall: number) => boolean = () => false): void {
  ring.forEach((p, i) => {
    if (skip(i)) return;
    const j = (i + 1) % ring.length, q = ring[j], a = far[i], b = far[j]; if (p.distanceTo(q) < 0.3) return;
    out.quad([b.x, y - high, b.y], [a.x, y - high, a.y], [a.x, y, a.y], [b.x, y, b.y], c, PLAIN);
    out.quad([b.x, y, b.y], [a.x, y, a.y], [p.x, y, p.y], [q.x, y, q.y], c, ROOF);
    out.quad([p.x, y - high, p.y], [a.x, y - high, a.y], [b.x, y - high, b.y], [q.x, y - high, q.y], c, PLAIN);
  });
}

/** Balconies on the long walls that look the way `b` says: at every nth bay of every floor over the ground floor. */
export function balconies(out: Mesher, ring: P[], b: NonNullable<House['b']>, bay: number, from: number, floor: number, floors: number): void {
  const [each, css, deg] = b, c = rgb(css), dark = rgb(css, 0.6), dx = deg === undefined ? 0 : Math.sin((deg * Math.PI) / 180), dz = deg === undefined ? 0 : -Math.cos((deg * Math.PI) / 180);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], len = p.distanceTo(q), [nx, nz] = way(p, q); if (len < 7 || (deg !== undefined && nx * dx + nz * dz < 0.7)) return;
    const n = Math.max(1, Math.round(len / bay)), w = len / n, ux = (q.x - p.x) / len, uz = (q.y - p.y) / len, at = (s: number, y: number, o: number): Vec => [p.x + ux * s + nx * o, y, p.y + uz * s + nz * o];
    for (let k = Math.min(1, n - 1); k < n; k += each) for (let f = 0; f < floors; f++) {
      const s0 = (k + 0.05) * w, s1 = (k + 0.95) * w, y = from + f * floor, t = y + 1, d = 1.05;
      out.quad(at(s1, y, d), at(s0, y, d), at(s0, t, d), at(s1, t, d), c, PLAIN); out.quad(at(s0, y, d), at(s0, y, 0), at(s0, t, 0), at(s0, t, d), c, PLAIN); out.quad(at(s1, y, 0), at(s1, y, d), at(s1, t, d), at(s1, t, 0), c, PLAIN);
      out.quad(at(s1, y, 0), at(s0, y, 0), at(s0, y, d), at(s1, y, d), dark, PLAIN);
    }
  });
}

/** A bay window over the pavement (kind 5 of `t`), with the picture of the wall behind it. `y` is where the eaves are, `floor` how high its storeys. */
export function bay(out: Mesher, y: number, [, x, z, wide, high, , deg = 0, from = 0]: NonNullable<House['t']>[number], c: RGB, side: RGB, layer: number, floor: number): void {
  const y0 = y + from, a = (deg * Math.PI) / 180, [sx, sz, nx, nz] = [Math.cos(a), Math.sin(a), Math.sin(a), -Math.cos(a)], at = (s: number, up: number, n: number): Vec => [x + sx * s + nx * n, y0 + up, z + sz * s + nz * n], w = wide / 2, f = w - 0.45, d = 0.9, v = Math.max(1, Math.round(high / floor));
  out.quad(at(f, 0, d), at(-f, 0, d), at(-f, high, d), at(f, high, d), c, layer, [0.25, 0, 0, v]);
  out.quad(at(-f, 0, d), at(-w, 0, 0), at(-w, high, 0), at(-f, high, d), side, PLAIN); out.quad(at(w, 0, 0), at(f, 0, d), at(f, high, d), at(w, high, 0), side, PLAIN);
  out.quad(at(w, -0.6, 0), at(-w, -0.6, 0), at(-f, 0, d), at(f, 0, d), side, PLAIN); out.quad(at(f + 0.1, high, d + 0.1), at(-f - 0.1, high, d + 0.1), at(-w, high + 0.45, 0), at(w, high + 0.45, 0), rgb('#55585a'), ROOF);
}

/** Towers, chimneys and gables on a house whose eaves are at `y`, see `t` in src/map.ts. */
export function topped(out: Mesher, y: number, list: NonNullable<House['t']>): void {
  for (const [kind, x, z, wide, high, css, deg = 0, from = 0] of list) {
    if (kind === 5) continue; // see bay()
    const c = rgb(css), y0 = y + from, a = (deg * Math.PI) / 180, [sx, sz, nx, nz] = [Math.cos(a), Math.sin(a), Math.sin(a), -Math.cos(a)], at = (s: number, up: number, n: number): Vec => [x + sx * s + nx * n, y0 + up, z + sz * s + nz * n];
    const block = (s0: number, s1: number, lo: number, hi: number, deep: number): void => {
      out.quad(at(s1, lo, deep), at(s0, lo, deep), at(s0, hi, deep), at(s1, hi, deep), c, PLAIN); out.quad(at(s0, lo, -deep), at(s1, lo, -deep), at(s1, hi, -deep), at(s0, hi, -deep), c, PLAIN);
      out.quad(at(s0, lo, deep), at(s0, lo, -deep), at(s0, hi, -deep), at(s0, hi, deep), c, PLAIN); out.quad(at(s1, lo, -deep), at(s1, lo, deep), at(s1, hi, deep), at(s1, hi, -deep), c, PLAIN);
      out.quad(at(s1, hi, deep), at(s0, hi, deep), at(s0, hi, -deep), at(s1, hi, -deep), c, ROOF);
    };
    if (kind === 3) block(-wide / 2, wide / 2, 0, high, wide / 2);
    else if (kind === 4) for (let i = 0; i < 4; i++) block((-wide / 2) * (1 - i / 4), (wide / 2) * (1 - i / 4), i ? (high * i) / 4 : -0.3, (high * (i + 1)) / 4, 0.35);
    else {
      // rings from the foot to the top, as [radius, height] in shares of the whole
      const rings: readonly (readonly [number, number])[] = kind === 1 ? [[1, 0], [1, 0.3], [1.14, 0.33], [1.02, 0.5], [0.72, 0.72], [0.3, 0.84], [0.07, 0.88], [0.03, 1]] : [[1.1, 0], [0.62, 0.14], [0.02, 1]], n = 8;
      for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) {
        const p = (j: number, m: number): Vec => { const q = ((m + 0.5) / n) * 2 * Math.PI + a, [r, h] = rings[j]; return [x + Math.cos(q) * r * wide, y0 + h * high, z + Math.sin(q) * r * wide]; };
        out.quad(p(i - 1, k + 1), p(i - 1, k), p(i, k), p(i, k + 1), c, kind === 1 && i > 1 ? ROOF : PLAIN); // no snow stays on a spire
      }
    }
  }
}
