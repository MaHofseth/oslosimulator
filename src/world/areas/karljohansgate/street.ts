import { lamps } from '../../../shade/lamps';
import { Works, face, type Plan } from '../karljohan/kit';
import type { Cell, Face, Layer, Point } from '../../landmarks/builder';
import type { Height } from './houses';
import { CLEAR, CROSS, TRAMS, along } from './line';
import { STRETCHES, WALK } from './paving';
import { DECAL, GLASS } from './textures';

/** Things on the pavement. `always` is there all year, `summer` only in dry weather, `warm` whenever there is no snow, and `winter` in snow. */
export interface Sets { always: Works; warm: Works; summer: Works; winter: Works }
export const sets = (): Sets => ({ always: new Works('plaster', true), warm: new Works('plaster', true), summer: new Works('plaster', true), winter: new Works('plaster', true) });

const IRON = '#262a2b', GRANITE = '#a9a59d', WOOD = '#7a5a3c', BLOOM = ['#c8343c', '#e0a83a', '#d9578c', '#f0ead8', '#8d4fa6'], HEATHER = ['#8d5a72', '#6f7a4a', '#b9a79a', '#7a4560'];

/** Rows of lamps and planters along the street: metres along it and to the side. Shared with the test. */
export interface Thing { kind: 'lamp' | 'planter' | 'bench' | 'bin' | 'sign'; s: number; d: number }
export function furniture(): Thing[] {
  const out: Thing[] = [];
  for (const [a, b] of STRETCHES) {
    const walk = a >= WALK, n = Math.max(1, Math.round((b - a) / 24));
    for (let i = 0; i < n; i++) {
      const s = a + ((i + 0.5) * (b - a)) / n, side = i % 2 ? 1 : -1, d = side < 0 ? (walk ? -4 : -4.8) : walk ? 2.8 : 4.8;
      out.push({ kind: 'lamp', s, d });
      if (!walk) { if (s > CROSS.university + 10 && side < 0) out.push({ kind: 'planter', s: s + 8, d: -5 }); continue; }
      out.push({ kind: 'planter', s: s + 5, d }, { kind: 'bench', s: s + 8, d }, { kind: 'planter', s: s - 6, d: side < 0 ? 2.8 : -4 }, { kind: 'bin', s: s + 1.6, d });
    }
    if (walk && a > WALK) out.push({ kind: 'sign', s: a + 0.4, d: 4 });
  }
  return out.filter((t) => TRAMS.every((r) => Math.abs(t.s - r) > CLEAR - 0.1) && STRETCHES.some(([a, b]) => t.s > a && t.s < b));
}

/** Tall dark lamp with its lantern hanging from a curl, as along the whole street. `tx`, `tz` points the way it leans. */
function lamp(b: Works, x: number, z: number, g: number, tx: number, tz: number): void {
  const p = (o: number, h: number): Point => [x + tx * o, g + h, -(z + tz * o)];
  b.lathe('stone', [x, -z], [[0.26, g - 0.3], [0.26, g + 0.3], [0.17, g + 0.5], [0.15, g + 1.1], [0.09, g + 1.3], [0.065, g + 6.6]], IRON, 7);
  b.tube([{ p: p(0, 6.5), r: 0.06 }, { p: p(0.15, 7.3), r: 0.05 }, { p: p(0.6, 7.7), r: 0.045 }, { p: p(1.15, 7.5), r: 0.045 }, { p: p(1.3, 7.05), r: 0.04 }], IRON, 5);
  const [u, , v] = p(1.3, 0); b.lathe('stone', [u, v], [[0.05, g + 7.1], [0.3, g + 6.85], [0.34, g + 6.7]], IRON, 8); b.lathe('stone', [u, v], [[0.04, g + 6.35], [0.2, g + 6.45], [0.26, g + 6.72]], '#f6efda', 8);
  b.block([x - 0.15, -z - 0.15, x + 0.15, -z + 0.15], g - 0.5, g + 5); lamps.add(x + tx * 1.3, g + 6.5, z + tz * 1.3, { power: 1.15, reach: 1.6 });
}

/** A wide dark bowl: flowers in summer, heather in winter. */
function planter(o: Sets, x: number, z: number, g: number): void {
  o.always.lathe('stone', [x, -z], [[0.45, g - 0.2], [0.4, g + 0.12], [0.85, g + 0.72], [0.9, g + 0.78], [0.78, g + 0.74]], '#383c3d', 10);
  o.always.block([x - 0.6, -z - 0.6, x + 0.6, -z + 0.6], g - 0.5, g + 0.9);
  for (const [b, list, high] of [[o.warm, BLOOM, 1], [o.winter, HEATHER, 0.6]] as const) for (let i = 0; i < 8; i++) { const t = i * 2.4, r = i ? 0.5 : 0; b.egg([x + Math.cos(t) * r, g + 0.8 + (i ? 0 : 0.22 * high), -z + Math.sin(t) * r], [0.3, 0.24 * high, 0.3], i % 3 === 1 ? '#4f7a35' : list[(i + Math.floor(x)) % list.length], i, 6); }
}

/** Seat of wooden slats on two feet, `turn` in radians from east towards south. */
export function bench(b: Works, x: number, z: number, g: number, turn: number, back = false): void {
  const c = Math.cos(turn), s = Math.sin(turn), f: Face = { u: x - c * 1.1, v: -z + s * 1.1, du: c, dv: -s, len: 2.2 };
  for (const d of [0.25, 1.7]) b.bar(f, d, d + 0.25, g - 0.2, g + 0.4, -0.22, 0.22, '#4b4e50');
  b.bar(f, 0, 2.2, g + 0.4, g + 0.48, -0.26, 0.26, WOOD); if (back) b.bar(f, 0, 2.2, g + 0.62, g + 0.95, -0.34, -0.27, WOOD);
}

const bin = (b: Works, x: number, z: number, g: number): void => { b.lathe('stone', [x, -z], [[0.26, g - 0.1], [0.28, g + 0.95], [0.2, g + 1.1], [0.01, g + 1.12]], '#2f4a3c', 8); };

/** Flat ring or disc lying on something, with a picture from an atlas stretched over it. */
export function disc(b: Works, layer: Layer, u: number, v: number, y: number, r: number, cell: Cell, css = '#ffffff', n = 10): void {
  const [a, c, d, e] = cell, at = (i: number): Point => [u + Math.cos((i / n) * Math.PI * 2) * r, y, v + Math.sin((i / n) * Math.PI * 2) * r], uv = (p: Point): [number, number] => [a + (d - a) * (0.5 + (p[0] - u) / r / 2), c + (e - c) * (0.5 + (p[2] - v) / r / 2)];
  // Two triangles of the fan share a quad whose picture is right at opposite corners, which is close enough for flowers.
  for (let i = 0; i < n; i += 2) { const p = at(i), q = at(i + 1), s = at(i + 2), [x0, y0] = uv([u, y, v]), [x1, y1] = uv(q); b.quad(layer, [u, y, v], p, q, s, css, [x0, y0, x1, y1]); }
}

/** Tables under parasols: where, how many along the house, and the colour of the cloth. */
const CAFES: readonly [x: number, z: number, n: number, css: string][] = [[566, 494.5, 3, '#2d3133'], [548, 485.2, 3, '#6b2430'], [626, 528.3, 4, '#6d1f2a'], [705, 562, 4, '#e9dfb0'], [757, 611.3, 2, '#f0ece0'], [465.5, 464.5, 3, '#efe6d2'], [1052, 748.2, 3, '#e7dcc0'], [1072, 757, 3, '#2e4034'], [1041, 731.5, 2, '#f0ece0'], [1199, 803.5, 2, '#8f2c27']];
function cafe(o: Sets, [x0, z0, n, css]: (typeof CAFES)[number], y: Height): void {
  const a = alongAt(x0, z0);
  for (let i = 0; i < n; i++) {
    const k = (i - (n - 1) / 2) * 3, x = x0 + a.dx * k, z = z0 + a.dz * k, g = y(x, z), b = o.summer;
    b.lathe('stone', [x, -z], [[0.03, g], [0.03, g + 2.3]], '#b9b6ae', 4); b.lathe('stone', [x, -z], [[1.35, g + 2.1], [1.3, g + 2.22], [0.02, g + 2.75]], css, 8);
    b.lathe('stone', [x, -z], [[0.42, g + 0.72], [0.42, g + 0.76], [0.01, g + 0.765]], '#8b6b48', 8);
    for (let c = 0; c < 4; c++) { const t = c * 1.571 + 0.5, u = x + Math.cos(t) * 0.8, v = -z + Math.sin(t) * 0.8, f: Face = { u: u - Math.sin(t) * -0.2, v: v + Math.cos(t) * -0.2, du: -Math.sin(t), dv: Math.cos(t), len: 0.4 }; b.bar(f, 0, 0.4, g + 0.02, g + 0.46, -0.2, 0.2, '#3d4143', 0.9); b.bar(f, 0, 0.4, g + 0.46, g + 0.86, 0.15, 0.2, '#3d4143'); }
  }
}
/** Direction of the street at a place on the map. */
const alongAt = (x: number, z: number): { dx: number; dz: number } => { let best = along(0), d = Infinity; for (let s = 0; s < 1038; s += 20) { const q = along(s), e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; best = q; } } return best; };

/** Stairs to Stortinget station on Egertorget: a low wall with a railing on three sides, the steps between, and the blue T on a pole. */
function station(b: Works, y: Height): void {
  const [x0, z0, x1, z1] = [771.6, 633.6, 779.4, 637.5], l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, w = 1.7, at = (a: number, d: number): [number, number] => [x0 + dx * a - dz * d, -(z0 + dz * a + dx * d)];
  const g = y(x0, z0) + 0.05, p = [at(0, w), at(l, w), at(l, -w), at(0, -w)];
  const [s0, t0, s1, t1] = GLASS.stairs; b.quad('glass', [p[3][0], g + 0.01, p[3][1]], [p[0][0], g + 0.01, p[0][1]], [p[1][0], g + 0.01, p[1][1]], [p[2][0], g + 0.01, p[2][1]], '#ffffff', [s0, t0, s1, t1]);
  for (const [i, j] of [[0, 1], [1, 2], [2, 3]]) { const f = face(p[i], p[j]); b.bar(f, -0.15, f.len + 0.15, g - 0.6, g + 0.55, -0.15, 0.15, GRANITE); b.strip(f, 0, f.len, g + 0.55, g + 1.25, 0, DECAL.rail, 2.8); b.block([Math.min(p[i][0], p[j][0]), Math.min(p[i][1], p[j][1]), Math.max(p[i][0], p[j][0]) + 0.1, Math.max(p[i][1], p[j][1]) + 0.1], g - 0.5, g + 1.3); }
  const [u, v] = at(-0.4, -w - 0.6); b.post(u, v, g - 0.2, g + 3.6, 0.06, '#c9ccce', 6);
  for (const s of [0, 1]) { const f: Face = s ? { u: u + 0.45 * dx, v: v - 0.45 * dz, du: -dx, dv: dz, len: 0.9 } : { u: u - 0.45 * dx, v: v + 0.45 * dz, du: dx, dv: -dz, len: 0.9 }; b.panel('decal', f, 0, 0.9, g + 3.1, g + 4, 0.07, '#ffffff', 1.2, DECAL.tee); }
}

/** Strings of lights across the pedestrian street in the cold months. */
function strings(b: Works, y: Height): void {
  const across: number[] = []; for (const [a, c] of STRETCHES) if (a >= WALK) for (let s = a + 8; s < c - 4; s += 17) across.push(s);
  for (const s of across) {
    const n = 8, p = (i: number, h: number): Point => { const t = i / n, d = -7.6 + t * 12.6, q = along(s, d); return [q.x, y(along(s).x, along(s).z) + 8.2 - Math.sin(t * Math.PI) * 1.5 + h, -q.z]; };
    for (let i = 0; i < n; i++) {
      b.quad('decal', p(i, 0.14), p(i, -0.14), p(i + 1, -0.14), p(i + 1, 0.14), '#ffffff', DECAL.lights, 2.4);
      const m = p(i + 0.5, 0), drop = 0.5 + (i % 3) * 0.35, q = along(s), w = 0.11; // a short string hanging from the middle of each piece
      b.quad('decal', [m[0] + q.dz * -w, m[1] - drop, m[2] - q.dx * w], [m[0] + q.dz * w, m[1] - drop, m[2] + q.dx * w], [m[0] + q.dz * w, m[1], m[2] + q.dx * w], [m[0] - q.dz * w, m[1], m[2] - q.dx * w], '#ffffff', DECAL.lights, 2.2);
    }
  }
}

/** Wooden hut with a red roof and a counter, open towards `turn`. */
export function hut(b: Works, x: number, z: number, g: number, turn: number, roof: string): void {
  const c = Math.cos(turn), s = Math.sin(turn), at = (a: number, d: number): [number, number] => [x + c * a - s * d, -(z + s * a + c * d)], p: Plan = [at(-1.3, 1), at(1.3, 1), at(1.3, -1), at(-1.3, -1)], f = p.map((q, i) => face(q, p[(i + 1) % 4]));
  for (const [i, w] of f.entries()) { b.panel('stone', w, 0, w.len, g - 0.3, g + (i ? 2.3 : 1), 0, '#8a5f3c', 1, [0.3, 0.4, 0.3, 0.4]); if (!i) { b.panel('glass', w, 0.1, w.len - 0.1, g + 1, g + 2.15, -0.25, '#ffffff', 1.3, GLASS.kiosk); b.bar(w, 0, w.len, g + 0.95, g + 1.05, 0, 0.35, WOOD); } }
  b.prism([p[3], p[2], p[1], p[0]], g - 0.5, g + 2.3);
  const e = (a: number, d: number, h: number): Point => { const q = at(a, d); return [q[0], g + h, q[1]]; };
  b.quad('stone', e(-1.5, 1.4, 2.15), e(1.5, 1.4, 2.15), e(1.5, 0, 3), e(-1.5, 0, 3), roof, [0.3, 0.4, 0.3, 0.4]); b.quad('stone', e(1.5, -1.4, 2.15), e(-1.5, -1.4, 2.15), e(-1.5, 0, 3), e(1.5, 0, 3), roof, [0.3, 0.4, 0.3, 0.4]);
  for (const m of [-1, 1]) b.quad('stone', e(m * 1.3, 1, 2.2), e(m * 1.3, 0, 3), e(m * 1.3, -1, 2.2), e(m * 1.3, -1, 2.2), '#8a5f3c', [0.3, 0.4, 0.3, 0.4]);
}

/** All of the street's own furniture; the pieces of one call end up in the same meshes. */
export function dressStreet(o: Sets, y: Height, from: number, to: number): void {
  const b = o.always, here = (x: number, z: number): boolean => { const s = alongS(x, z); return s >= from && s < to; };
  for (const t of furniture()) {
    if (t.s < from || t.s >= to) continue;
    const { x, z, dx, dz } = along(t.s, t.d), g = y(x, z), m = t.d < 0 ? 1 : -1;
    if (t.kind === 'lamp') lamp(b, x, z, g, -dz * m, dx * m); else if (t.kind === 'planter') planter(o, x, z, g); else if (t.kind === 'bench') bench(b, x, z, g, Math.atan2(dz, dx)); else if (t.kind === 'bin') bin(b, x, z, g);
    else { b.post(x, -z, g - 0.2, g + 2.9, 0.04, '#8b9092', 5); const f: Face = { u: x + dz * 0.3, v: -z + dx * 0.3, du: -dz, dv: -dx, len: 0.6 }; b.bar(f, 0, 0.6, g + 2.2, g + 2.8, -0.03, 0.03, '#2359a8'); }
  }
  for (const c of CAFES) if (here(c[0], c[1])) cafe(o, c, y);
  if (here(775, 635)) {
    station(b, y);
    // Iron bollards where the cars must turn off.
    for (const [x, z] of [[731.1, 612.9], [736.2, 615.6], [738, 616.5], [741.9, 618.6]]) b.lathe('stone', [x, -z], [[0.1, y(x, z) - 0.2], [0.09, y(x, z) + 0.8], [0.12, y(x, z) + 0.95], [0.01, y(x, z) + 1]], IRON, 6);
  }
  if (here(1022, 722)) hut(b, 1026, 722.6, y(1026, 722.6), Math.atan2(0.414, 0.91), '#a8322c'); // waffles by Basarene
  strings({ quad: (...a: Parameters<Works['quad']>) => { if (here(a[1][0], -a[1][2])) o.winter.quad(...a); } } as Works, y);
}
const alongS = (x: number, z: number): number => { let best = 0, d = Infinity; for (let s = 0; s <= 1038; s += 4) { const q = along(s), e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; best = s; } } return best; };
export { alongS };
