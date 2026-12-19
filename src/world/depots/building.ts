import * as THREE from 'three';
import { cut, fan, inside, pieces, rgb, type Kit, type RGB, type Ring, type Vec3 } from './kit';
import type { Rails } from './rails';

/** Openings, posts and props stay at least this far from the middle of a track. */
export const CLEAR = 2.15;
const THICK = 0.35, DOOR = 5.85; // the contact wire hangs at 5.6

export interface HallStyle {
  wall: 'brick' | 'plain'; color: string; trim: string; plinth: string;
  roof: 'flat' | 'gable'; roofColor: string;
  /** Lowest point of the roof structure above the rails; never under 6.9. */
  eave: number;
  door: 'roll' | 'fold'; doorColor: string;
  /** Pane in the window atlas, width, height, sill, and gap between windows; `group` windows stand close together. */
  window: { pane: number; w: number; h: number; sill: number; gap: number; group: number };
  /** Concrete surround on the widest door. */
  portal?: string;
  inner: { wall: string; dado: string; floor: string; steel: string };
}

export interface Opening { x: number; y: number; z: number; /** Unit vector along the wall, and out of it. */ ux: number; uz: number; nx: number; nz: number; width: number; top: number; wallTop: number }

interface Wall { p: THREE.Vector2; len: number; dx: number; dz: number; nx: number; nz: number; /** Extra length inside at inward corners. */ a: number; b: number }

function walls(ring: Ring): Wall[] {
  const turn = (i: number) => {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[i], c = ring[(i + 1) % ring.length];
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) < 0 ? THICK : 0;
  };
  return ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length], len = p.distanceTo(q), dx = (q.x - p.x) / len, dz = (q.y - p.y) / len;
    return { p, len, dx, dz, nx: dz, nz: -dx, a: turn(i), b: turn((i + 1) % ring.length) };
  });
}
const on = (w: Wall, t: number, y: number, out = 0): Vec3 => [w.p.x + w.dx * t + w.nx * out, y, w.p.y + w.dz * t + w.nz * out];
/** A rectangle on a wall seen from outside (or from inside), with its own top at each end. */
function panel(kit: Kit, mat: string, w: Wall, t0: number, t1: number, y0: number, top: number | [number, number], out: number, color: RGB, uv?: [number, number, number, number], outside = true): void {
  const [ya, yb] = typeof top === 'number' ? [top, top] : top;
  if (t1 - t0 < 0.01 || Math.max(ya, yb) - y0 < 0.01) return;
  if (outside) kit.quad(mat, on(w, t1, y0, out), on(w, t0, y0, out), on(w, t0, ya, out), on(w, t1, yb, out), color, uv);
  else kit.quad(mat, on(w, t0, y0, out), on(w, t1, y0, out), on(w, t1, yb, out), on(w, t0, ya, out), color, uv);
}
/** A slab fixed to the outside of a wall. */
function slab(kit: Kit, mat: string, w: Wall, t0: number, t1: number, y0: number, y1: number, out: number, color: RGB, base = true): void {
  const [x, , z] = on(w, (t0 + t1) / 2, 0, out / 2);
  kit.box(mat, x, y0, z, w.dx, w.dz, out, y1 - y0, t1 - t0, color, base);
}
const paneUv = (i: number): [number, number, number, number] => [i / 4 + 0.002, 0, (i + 1) / 4 - 0.002, 1];

/** The frame of a hall: along the tracks (u) and across them (v), and how high the roof is. */
class Roof {
  readonly ux: number; readonly uz: number; readonly u: [number, number]; readonly v: [number, number];
  readonly mid: number; readonly half: number;
  constructor(readonly ring: Ring, readonly eave: number, readonly slope: number) {
    const long = walls(ring).reduce((a, b) => (b.len > a.len ? b : a));
    this.ux = long.dx; this.uz = long.dz;
    const us = ring.map((p) => this.along(p.x, p.y)), vs = ring.map((p) => this.across(p.x, p.y));
    this.u = [Math.min(...us), Math.max(...us)]; this.v = [Math.min(...vs), Math.max(...vs)];
    // The gable spans the part that runs the full length of the hall; annexes get a flat roof at eaves height.
    const runs: [number, number][] = [];
    for (let v = this.v[0] + 0.25; v < this.v[1]; v += 0.5) runs.push([v, this.spans(v, true).reduce((a, [p, q]) => Math.max(a, q - p), 0)]);
    const most = Math.max(...runs.map((r) => r[1])), full = runs.filter((r) => r[1] > most * 0.7).map((r) => r[0]);
    this.mid = (full[0] + full[full.length - 1]) / 2;
    this.half = (full[full.length - 1] - full[0]) / 2 + 0.25;
  }
  along(x: number, z: number): number { return x * this.ux + z * this.uz; }
  across(x: number, z: number): number { return -x * this.uz + z * this.ux; }
  at(u: number, v: number): [number, number] { return [u * this.ux - v * this.uz, u * this.uz + v * this.ux]; }
  height(x: number, z: number): number { return this.eave + Math.max(0, this.half - Math.abs(this.across(x, z) - this.mid)) * this.slope; }
  /** Where the line of constant v (or u) runs inside the ring. */
  spans(at: number, lengthwise: boolean): [number, number][] {
    const hits: number[] = [], key = (p: THREE.Vector2) => (lengthwise ? this.across(p.x, p.y) : this.along(p.x, p.y)), other = (p: THREE.Vector2) => (lengthwise ? this.along(p.x, p.y) : this.across(p.x, p.y));
    this.ring.forEach((a, i) => {
      const b = this.ring[(i + 1) % this.ring.length], ka = key(a), kb = key(b);
      if (ka > at !== kb > at) hits.push(other(a) + ((other(b) - other(a)) * (at - ka)) / (kb - ka));
    });
    hits.sort((a, b) => a - b);
    return hits.flatMap((h, i): [number, number][] => (i % 2 ? [[hits[i - 1], h]] : []));
  }
  /** Parts of the ring that each have a flat or evenly sloping roof. */
  parts(): Ring[] {
    if (!this.slope) return THREE.ShapeUtils.triangulateShape(this.ring, []).map((t) => t.map((i) => this.ring[i]));
    const cuts = [this.mid - this.half, this.mid, this.mid + this.half], [nx, nz] = [-this.uz, this.ux], out: Ring[] = [];
    for (const t of THREE.ShapeUtils.triangulateShape(this.ring, [])) for (let k = 0; k <= 3; k++) {
      let piece: Ring = t.map((i) => this.ring[i]);
      if (k > 0) piece = cut(piece, -nx, -nz, -cuts[k - 1]);
      if (k < 3) piece = cut(piece, nx, nz, cuts[k]);
      if (piece.length > 2) out.push(piece);
    }
    return out;
  }
}

/** A depot hall that tracks run into: shell, doors where the tracks really pass, and a lit interior. */
export function hall(out: Kit, inner: Kit, solid: Kit, rails: Rails, ring: Ring, style: HallStyle): { openings: Opening[]; floor: number; roof: number } {
  const own = (_: number, depot: boolean) => depot;
  let floor = -Infinity, low = Infinity;
  for (const p of ring) low = Math.min(low, rails.height(p.x, p.y));
  for (const id of rails.depot.tracks) {
    const e = rails.net.edges[id];
    for (let i = 0; i < e.y.length; i++) if (inside(ring, e.p[i * 2], e.p[i * 2 + 1])) floor = Math.max(floor, e.y[i]);
  }
  if (floor === -Infinity) floor = Math.max(...ring.map((p) => rails.height(p.x, p.y)));
  const eave = floor + Math.max(6.9, style.eave), gable = style.roof === 'gable';
  const roof = new Roof(ring, eave, gable ? 0.4 : 0), parapet = gable ? 0 : 0.55;
  const color = rgb(style.color), plinth = rgb(style.plinth), trim = rgb(style.trim), concrete = rgb(style.portal ?? style.plinth);
  const bright = rgb(style.inner.wall, 0.78), dado = rgb(style.inner.dado, 0.62), steel = rgb(style.inner.steel, 0.6);
  const openings: Opening[] = [];
  const scale = style.wall === 'brick' ? 0.5 : 0;

  for (const w of walls(ring)) {
    // Doorways: every part of the wall that a tram would touch.
    const gaps: [number, number][] = [];
    for (let t = 0.05; t < w.len; t += 0.1) {
      const hit = [0.15, -THICK].some((o) => { const [x, , z] = on(w, t, 0, o); return rails.distance(x, z, 3, own) < CLEAR; });
      if (!hit) continue;
      const last = gaps[gaps.length - 1];
      if (last && t - last[1] < (style.portal ? 2.5 : 0.9)) last[1] = t + 0.05; else gaps.push([Math.max(0, t - 0.05), t + 0.05]);
    }
    for (const g of gaps) { if (g[0] < 0.5) g[0] = 0; if (w.len - g[1] < 0.5) g[1] = w.len; }
    const top = (t: number) => { const [x, , z] = on(w, t, 0, 0); return roof.height(x, z) + parapet; };
    const under = (t: number) => { const [x, , z] = on(w, t, 0, -THICK); return Math.min(roof.height(x, z), top(t) - parapet) - 0.06; }; // inner face, below the roof
    const marks = [0, w.len, ...gaps.flat()];
    if (gable) { // the wall top bends where the roof does
      const va = roof.across(w.p.x, w.p.y) - roof.mid, vb = roof.across(w.p.x + w.dx * w.len, w.p.y + w.dz * w.len) - roof.mid;
      for (const v of [-roof.half, 0, roof.half]) if (va > v !== vb > v) marks.push((w.len * (v - va)) / (vb - va));
    }
    marks.sort((a, b) => a - b);

    for (let k = 1; k < marks.length; k++) {
      const [a, b] = [marks[k - 1], marks[k]], gap = gaps.find((g) => a >= g[0] - 1e-6 && b <= g[1] + 1e-6);
      if (b - a < 0.01) continue;
      const tops: [number, number] = [top(a), top(b)], ia = a === 0 ? -w.a : a, ib = b === w.len ? w.len + w.b : b;
      const [x, , z] = on(w, (a + b) / 2, 0), ground = rails.height(x, z);
      const from = gap ? ground + DOOR : low - 2;
      if (!gap) panel(out, 'plain', w, a, b, from, ground + 0.55, 0.04, plinth);
      panel(solid, 'solid', w, a, b, from, tops, 0, color);
      const face = (y0: number, y1: [number, number]) => panel(out, style.wall, w, a, b, y0, y1, 0, color, [b * scale, y0 * scale, a * scale, ((y1[0] + y1[1]) / 2) * scale]);
      face(from, tops);
      if (parapet) panel(out, 'roof', w, ia, ib, eave - 0.05, tops, -THICK, rgb(style.roofColor), undefined, false);
      panel(inner, 'inner', w, ia, ib, gap ? from : ground + 1.5, [under(ia), under(ib)], -THICK, bright, undefined, false);
      if (!gap) panel(inner, 'inner', w, ia, ib, ground - 0.1, ground + 1.5, -THICK, dado, undefined, false);
      // Coping or fascia.
      const lip = gable ? 0.45 : 0.1, drop = gable ? 0.28 : 0.18;
      out.quad('plain', on(w, b, tops[1] - drop, lip), on(w, a, tops[0] - drop, lip), on(w, a, tops[0] + 0.04, lip), on(w, b, tops[1] + 0.04, lip), trim);
      out.quad('roof', on(w, b, tops[1] + 0.04, lip), on(w, a, tops[0] + 0.04, lip), on(w, a, tops[0] + 0.04, -THICK), on(w, b, tops[1] + 0.04, -THICK), gable ? rgb(style.roofColor) : trim);
      out.quad('plain', on(w, a, tops[0] - drop, lip), on(w, b, tops[1] - drop, lip), on(w, b, tops[1] - drop, 0), on(w, a, tops[0] - drop, 0), trim);
      if (gap) out.quad('plain', on(w, a, from, 0), on(w, b, from, 0), on(w, b, from, -THICK), on(w, a, from, -THICK), concrete);
      else windows(out, inner, w, a, b, ground, Math.min(...tops) - parapet, style, gaps);
    }

    for (const [a, b] of gaps) {
      const [x, , z] = on(w, (a + b) / 2, 0), y = rails.height(x, z), head = y + DOOR, wide = b - a;
      if (a > 0) out.quad('plain', on(w, a, y - 1, 0), on(w, a, y - 1, -THICK), on(w, a, head, -THICK), on(w, a, head, 0), concrete);
      if (b < w.len) out.quad('plain', on(w, b, y - 1, -THICK), on(w, b, y - 1, 0), on(w, b, head, 0), on(w, b, head, -THICK), concrete);
      openings.push({ x, y, z, ux: w.dx, uz: w.dz, nx: w.nx, nz: w.nz, width: wide, top: head, wallTop: Math.min(top(a), top(b)) });
      const clear = (t: number, off: number) => { const [px, , pz] = on(w, t, 0, off); return rails.distance(px, pz, 4) >= CLEAR; };
      if (style.portal) {
        for (const [from, to] of [[a - 0.7, a], [b, b + 0.7]]) if (from > -0.3 && to < w.len + 0.3 && clear(from, 0.4) && clear(to, 0.4)) slab(out, 'plain', w, from, to, y - 1, head + 0.9, 0.4, concrete);
        slab(out, 'plain', w, Math.max(0, a - 0.7), Math.min(w.len, b + 0.7), head, head + 0.9, 0.4, concrete);
      }
      if (style.door === 'roll') {
        // The shutters are up: their boxes sit inside, over the doorway, with the last slats showing.
        const n = Math.max(1, Math.round(wide / 4.4));
        for (let k = 0; k < n; k++) {
          const t0 = a + (wide * k) / n + 0.12, t1 = a + (wide * (k + 1)) / n - 0.12, [bx, , bz] = on(w, (t0 + t1) / 2, 0, -0.12);
          out.box('plain', bx, head - 0.16, bz, w.dx, w.dz, 0.08, 0.3, t1 - t0, rgb(style.doorColor), true);
          const [cx, , cz] = on(w, (t0 + t1) / 2, 0, -THICK - 0.3);
          inner.box('inner', cx, head + 0.05, cz, w.dx, w.dz, 0.55, 0.55, t1 - t0, rgb(style.doorColor, 0.6), true);
        }
      } else {
        // Folding doors stand open, flat against the wall beside the doorway.
        for (const side of [-1, 1]) {
          const edge = side < 0 ? a : b, room = side < 0 ? a : w.len - b;
          let leaves = 0;
          while (leaves < 3 && (leaves + 1) * 1.15 <= room && clear(edge + side * (leaves + 1) * 1.15, 0.3)) leaves++;
          for (let k = 0; k < leaves; k++) {
            const t0 = edge + side * (k * 1.15 + 0.05), t1 = edge + side * (k * 1.15 + 1.1), [lo, hi] = [Math.min(t0, t1), Math.max(t0, t1)];
            slab(out, 'plain', w, lo, hi, y + 0.08, head - 0.1, 0.12, rgb(style.doorColor, 1 - (k % 2) * 0.12));
            panel(out, 'glass', w, lo + 0.18, hi - 0.18, y + 3.4, y + 4.9, 0.13, [1, 1, 1], paneUv(0));
            panel(out, 'plain', w, lo + 0.14, hi - 0.14, y + 0.5, y + 2.9, 0.135, rgb(style.doorColor, 0.82));
          }
        }
        slab(out, 'plain', w, a - 0.1, b + 0.1, head, head + 0.22, 0.2, rgb(style.doorColor, 0.75));
      }
    }
  }

  // Roof and ceiling.
  for (const part of roof.parts()) {
    const y = (x: number, z: number) => roof.height(x, z);
    fan(out, 'roof', part, y, rgb(style.roofColor));
    fan(solid, 'solid', part, (x, z) => y(x, z) - 0.28, rgb(style.roofColor));
    fan(inner, 'inner', part, (x, z) => y(x, z) - 0.28, rgb(style.inner.wall, 0.5), false);
  }
  const deep = rgb(style.inner.floor, 0.62);
  pieces(ring, 5, (piece, cx, cz) => {
    const k = 0.985 + 0.03 * Math.abs(Math.sin(cx * 12.9 + cz * 78.2));
    fan(inner, 'inner', piece, (x, z) => rails.height(x, z) + 0.05, [deep[0] * k, deep[1] * k, deep[2] * k]);
  });

  structure(out, inner, rails, roof, eave, floor, steel, gable);
  return { openings, floor, roof: eave };
}

/** Evenly spaced windows on a stretch of wall, dark outside and bright inside. */
function windows(out: Kit, inner: Kit, w: Wall, from: number, to: number, ground: number, top: number, style: HallStyle, gaps: [number, number][]): void {
  const s = style.window, unit = s.group * s.w + (s.group - 1) * 0.25;
  // Keep clear of folded doors.
  const a = from + (gaps.some((g) => Math.abs(g[1] - from) < 0.1) ? (style.door === 'fold' ? 3.9 : 1.1) : 0.7);
  const b = to - (gaps.some((g) => Math.abs(g[0] - to) < 0.1) ? (style.door === 'fold' ? 3.9 : 1.1) : 0.7);
  const n = Math.floor((b - a + s.gap) / (unit + s.gap));
  if (n < 1 || ground + s.sill + s.h > top) return;
  const pitch = (b - a) / n, day = rgb('#cfe0ea', 0.95);
  for (let k = 0; k < n; k++) for (let g = 0; g < s.group; g++) {
    const t0 = a + pitch * (k + 0.5) - unit / 2 + g * (s.w + 0.25), y0 = ground + s.sill;
    panel(out, 'glass', w, t0, t0 + s.w, y0, y0 + s.h, 0.02, [1, 1, 1], paneUv(s.pane));
    if (g === 0) slab(out, 'plain', w, t0 - 0.08, t0 + unit + 0.08, y0 - 0.12, y0, 0.12, rgb(style.trim));
    panel(inner, 'glow', w, t0, t0 + s.w, y0, y0 + s.h, -THICK - 0.02, day, undefined, false);
  }
}

/** Beams, columns where there is room for them, lamps and rooflights. */
function structure(out: Kit, inner: Kit, rails: Rails, roof: Roof, eave: number, floor: number, steel: RGB, gable: boolean): void {
  const bay = 7.5, n = Math.max(1, Math.round((roof.u[1] - roof.u[0]) / bay)), step = (roof.u[1] - roof.u[0]) / n;
  const lamp = rgb('#fff6dd', 1.15), under = Math.max(floor + 6.15, eave - 0.75);
  for (let k = 0; k <= n; k++) {
    const u = roof.u[0] + k * step;
    if (k > 0 && k < n) for (const [a, b] of roof.spans(u, false)) {
      const [x, z] = roof.at(u, (a + b) / 2);
      // Boxes are laid along v, the direction (-uz, ux).
      inner.box('inner', x, under, z, -roof.uz, roof.ux, 0.2, gable ? 0.25 : eave - under - 0.28, b - a - 0.6, steel, true);
      if (gable) for (let v = Math.ceil((a + 1) / 3) * 3; v < b - 1; v += 3) {
        const [px, pz] = roof.at(u, v), up = roof.height(px, pz) - 0.3;
        if (up - under > 0.6) inner.box('inner', px, under + 0.25, pz, roof.ux, roof.uz, 0.1, up - under - 0.25, 0.1, steel);
      }
      for (let v = a + 2.5, last = a; v < b - 2.5; v += 0.5) {
        const [px, pz] = roof.at(u, v);
        if (v - last < 7 || rails.distance(px, pz, 4) < 2.4) continue;
        last = v;
        const y = rails.height(px, pz);
        inner.box('inner', px, y, pz, roof.ux, roof.uz, 0.3, under - y, 0.3, steel);
        inner.box('inner', px, y, pz, roof.ux, roof.uz, 0.34, 1.2, 0.34, rgb('#d8b02c', 0.7));
      }
    }
    if (k === n) break;
    for (let v = roof.v[0] + 2.2; v < roof.v[1] - 1.5; v += 4.6) {
      const [x, z] = roof.at(u + step / 2, v);
      if (!inside(roof.ring, x, z)) continue;
      const l = step * 0.28, [dx, dz] = [roof.ux, roof.uz], y = under + 0.1;
      inner.quad('glow', [x - dx * l - dz * 0.13, y, z - dz * l + dx * 0.13], [x - dx * l + dz * 0.13, y, z - dz * l - dx * 0.13], [x + dx * l + dz * 0.13, y, z + dz * l - dx * 0.13], [x + dx * l - dz * 0.13, y, z + dz * l + dx * 0.13], lamp);
    }
    if (!gable && k % 2 === 0) for (let v = roof.v[0] + 5; v < roof.v[1] - 4; v += 9) {
      const [x, z] = roof.at(u + step / 2, v), y = roof.height(x, z);
      if (![[2, 2], [-2, 2], [2, -2], [-2, -2]].every(([a, b]) => { const [cx, cz] = roof.at(u + step / 2 + a, v + b); return inside(roof.ring, cx, cz); })) continue;
      out.box('plain', x, y, z, roof.ux, roof.uz, 1.7, 0.45, 3.2, rgb('#dfe3e4'));
      const r: Vec3[] = [[-1.5, -0.8], [1.5, -0.8], [1.5, 0.8], [-1.5, 0.8]].map(([a, b]) => { const [cx, cz] = roof.at(u + step / 2 + a, v + b); return [cx, y - 0.3, cz]; });
      inner.quad('glow', r[0], r[1], r[2], r[3], rgb('#dbe8ef', 1));
    }
  }
}

/** A block of offices: rows of windows, a flat roof and a door. */
export function office(out: Kit, solid: Kit, rails: Rails, ring: Ring, height: number, color: string): { x: number; y: number; z: number; nx: number; nz: number; width: number } {
  const ys = ring.map((p) => rails.height(p.x, p.y)), base = ys.reduce((a, b) => a + b, 0) / ys.length, floors = Math.max(1, Math.round(height / 3.4)), top = base + Math.max(height, 3.2);
  const all = walls(ring), wall = rgb(color), dark = rgb('#3d444a'), step = (top - base - 0.5) / floors;
  for (const w of all) {
    panel(out, 'plain', w, 0, w.len, Math.min(...ys) - 3, base + 0.6, 0.05, rgb('#7d7c78'));
    panel(out, 'plain', w, 0, w.len, base + 0.6, top, 0, wall);
    panel(solid, 'solid', w, 0, w.len, base - 3, top, 0, wall);
    slab(out, 'plain', w, -0.1, w.len + 0.1, top - 0.22, top + 0.1, 0.14, dark);
    panel(out, 'plain', w, 0, w.len, top - 0.4, top, -0.3, dark, undefined, false);
    const n = Math.floor((w.len - 0.8) / 2.6), pitch = w.len / Math.max(1, n);
    for (let f = 0; f < floors; f++) for (let k = 0; k < n; k++) {
      const t = pitch * (k + 0.5) - 0.75, y = base + 0.5 + f * step + step * 0.28;
      panel(out, 'glass', w, t, t + 1.5, y, y + step * 0.48, 0.02, [1, 1, 1], paneUv(2));
      slab(out, 'plain', w, t - 0.06, t + 1.56, y - 0.1, y, 0.1, rgb('#8c9093'));
    }
  }
  for (const t of THREE.ShapeUtils.triangulateShape(ring, [])) fan(out, 'roof', t.map((i) => ring[i]), () => top - 0.3, rgb('#5d5f5e'));
  // Plant room on the roof, over the middle of the longest wall.
  const long = all.reduce((a, b) => (b.len > a.len ? b : a)), [px, , pz] = on(long, long.len / 2, 0, -3.2);
  if (floors > 2 && inside(ring, px, pz)) out.box('plain', px, top - 0.3, pz, long.dx, long.dz, 4, 2.6, Math.min(9, long.len * 0.4), rgb('#a9aca9'));
  // The door goes on the wall nearest the tracks.
  const reach = (w: Wall) => { const [x, , z] = on(w, w.len / 2, 0); return rails.distance(x, z, 40) - w.len * 0.3; };
  const front = all.filter((w) => w.len > 5).reduce((a, b) => (reach(b) < reach(a) ? b : a), long), mid = front.len / 2;
  slab(out, 'plain', front, mid - 0.9, mid + 0.9, base - 0.1, base + 2.4, 0.06, rgb('#31424c'));
  slab(out, 'plain', front, mid - 1.6, mid + 1.6, base + 2.6, base + 2.78, 1.3, dark);
  const [x, , z] = on(front, mid, 0, 0.16);
  return { x, y: top - 0.95, z, nx: front.nx, nz: front.nz, width: front.len };
}

/** A low wooden house: board walls, small-paned windows and a hipped roof. */
export function cottage(out: Kit, solid: Kit, rails: Rails, ring: Ring, height: number, paint: string, roof: string): void {
  const ys = ring.map((p) => rails.height(p.x, p.y)), base = ys.reduce((a, b) => a + b, 0) / ys.length, eave = base + Math.min(3.3, Math.max(2.9, height));
  const red = rgb(paint), dark = rgb(paint, 0.72), cream = rgb('#eadfb8'), tile = rgb(roof);
  const all = walls(ring);
  for (const w of all) {
    panel(out, 'plain', w, 0, w.len, Math.min(...ys) - 3, base + 0.35, 0.03, rgb('#8b8a86'));
    panel(out, 'plain', w, 0, w.len, base + 0.35, eave, 0, red);
    panel(solid, 'solid', w, 0, w.len, base - 3, eave, 0, red);
    for (let t = 0.3; t < w.len; t += 0.6) panel(out, 'plain', w, t, t + 0.07, base + 0.35, eave, 0.03, dark);
    const n = Math.floor(w.len / 3.2);
    for (let k = 0; k < n; k++) {
      const t = (w.len * (k + 0.5)) / n - 0.65;
      slab(out, 'plain', w, t - 0.12, t + 1.42, base + 1.0, base + 2.5, 0.06, cream);
      panel(out, 'glass', w, t, t + 1.3, base + 1.1, base + 2.4, 0.08, [1, 1, 1], paneUv(3));
    }
  }
  // A hipped roof: the eaves ring, then the same ring pulled in and raised.
  const shift = (by: number, y: number): Vec3[] => ring.map((p, i) => {
    const a = all[(i + ring.length - 1) % ring.length], b = all[i], k = Math.max(0.35, 1 + a.nx * b.nx + a.nz * b.nz);
    return [p.x + ((a.nx + b.nx) * by) / k, y, p.y + ((a.nz + b.nz) * by) / k];
  });
  const rings = [shift(0.6, eave - 0.12), shift(-1.7, eave + 1.5)];
  ring.forEach((_, i) => {
    const j = (i + 1) % ring.length, [lo, hi] = rings, under: Vec3 = [ring[i].x, eave, ring[i].y], next: Vec3 = [ring[j].x, eave, ring[j].y];
    out.quad('roof', lo[j], lo[i], hi[i], hi[j], tile);
    out.quad('plain', lo[i], lo[j], next, under, cream);
  });
  const cap = rings[1].map((p) => new THREE.Vector2(p[0], p[2]));
  for (const t of THREE.ShapeUtils.triangulateShape(cap, [])) fan(out, 'roof', t.map((i) => cap[i]), () => eave + 1.5, rgb(roof, 0.85));
}
