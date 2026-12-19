import { walls } from '../../jernbanetorget/kit';
import { frame, type Face, type Point, type Spot } from '../../landmarks/builder';
import { PLAIN, face, type Plan, type Works } from '../karljohan/kit';
import { corners, type Height } from '../karljohansgate/houses';
import { nearest } from '../karljohansgate/line';
import { GLASS, type Pane } from '../karljohansgate/textures';
import type { Home } from './houses';
import { ROUTE, beside, street } from './line';
import { DECAL, SIGN } from './textures';

export type Crown = 'gable' | 'round' | 'dome' | 'spire' | 'crest' | 'tower' | 'flat';
export type GableKind = 'plain' | 'curved' | 'stepped' | 'round';
export interface Levels { base: number; top: number }
const IRON = '#2b2f31', SLATE = '#666b70', WOOD = '#5b3a26';

/** The house's own frame: u along its front as seen from the tram, v into it. */
export interface Site { width: number; depth: number; at(u: number, v: number): [number, number] }
export function site(p: number[]): Site {
  const n = p.length / 2, x = p.reduce((a, q, i) => (i % 2 ? a : a + q / n), 0), z = p.reduce((a, q, i) => (i % 2 ? a + q / n : a), 0), q = beside(nearest(ROUTE, x, z).s, 0);
  const f = frame(p, (Math.atan2(q.x - x, z - q.z) * 180) / Math.PI), c = Math.cos(f.turn), s = Math.sin(f.turn);
  return { width: f.width, depth: f.depth, at: (u, v) => [f.x + c * u - s * v, -(f.z - s * u - c * v)] };
}

/** The wall seen from the street that is nearest to a place on the map, and how far along it that is. */
function spot(b: Works, faces: Face[], x: number, z: number): { f: Face; c: number } {
  let best = { f: faces[0], c: 0 }, least = Infinity;
  for (const f of faces) {
    const t = (x - f.u) * f.du + (-z - f.v) * f.dv, c = Math.max(0, Math.min(f.len, t)), q = b.at(f, c, 0), d = Math.hypot(q[0] - x, q[2] + z) + (f.len < 1.5 ? 3 : 0);
    if (d < least) { least = d; best = { f, c }; }
  }
  return best;
}

/** Outline of a gable, from its left foot over the top to the right one, as [across, up] in parts of its size. */
const GABLE: Record<GableKind, readonly Spot[]> = {
  plain: [[-0.5, 0], [0, 1], [0.5, 0]],
  round: [[-0.5, 0], [-0.5, 0.35], [-0.43, 0.62], [-0.3, 0.84], [-0.12, 0.98], [0.12, 0.98], [0.3, 0.84], [0.43, 0.62], [0.5, 0.35], [0.5, 0]],
  curved: [[-0.5, 0], [-0.5, 0.18], [-0.38, 0.24], [-0.31, 0.42], [-0.27, 0.62], [-0.16, 0.66], [-0.11, 0.86], [0, 1], [0.11, 0.86], [0.16, 0.66], [0.27, 0.62], [0.31, 0.42], [0.38, 0.24], [0.5, 0.18], [0.5, 0]],
  stepped: [[-0.5, 0], [-0.5, 0.28], [-0.36, 0.28], [-0.36, 0.52], [-0.22, 0.52], [-0.22, 0.76], [-0.09, 0.76], [-0.09, 1], [0.09, 1], [0.09, 0.76], [0.22, 0.76], [0.22, 0.52], [0.36, 0.52], [0.36, 0.28], [0.5, 0.28], [0.5, 0]],
};

/** A gable standing on the edge of the roof, with a roof of its own going back into the big one. `out` is how far it is in front of the wall. */
export function gable(b: Works, f: Face, c: number, w: number, y: number, h: number, kind: GableKind, css: string, trim: string, slate: string, out: number, plain = false, pane: Pane = 'white', layer: 'yellow' | 'stone' | 'brick' = 'yellow'): void {
  const line = GABLE[kind].map(([a, t]): Spot => [c + a * w, y + t * h]), deep = -Math.min(5, h + 1), p = (q: Spot, o: number): Point => b.at(f, q[0], q[1], o);
  for (let i = 1; i < line.length; i++) {
    const [q, r] = [line[i - 1], line[i]];
    if (r[0] - q[0] > 0.01) b.shape(layer, f, [[q[0], y - 0.5], [r[0], y - 0.5], r, q], out, css);
    b.quad('top', p(q, out + 0.12), p(r, out + 0.12), p(r, deep), p(q, deep), kind === 'plain' ? slate : trim, PLAIN, 0.95);
    if (plain) continue;
    const l = Math.hypot(r[0] - q[0], r[1] - q[1]), nx = ((q[1] - r[1]) / l) * 0.2, ny = ((r[0] - q[0]) / l) * 0.2; // a moulding along the edge
    b.shape('stone', f, [[q[0] - nx, q[1] - ny], [r[0] - nx, r[1] - ny], r, q], out + 0.12, trim);
  }
  if (w > 3 && h > 2) for (const x of w > 5.5 ? [-0.9, 0.9] : [0]) b.panel('glass', f, c + x - 0.5, c + x + 0.5, y + 0.3, y + Math.min(2.1, h * 0.55), out + 0.03, '#ffffff', 1, GLASS[pane]);
  if (!plain && kind !== 'plain') b.lathe('stone', [p([c, 0], out - 0.2)[0], p([c, 0], out - 0.2)[2]], [[0.2, y + h - 0.1], [0.12, y + h + 0.3], [0.24, y + h + 0.55], [0.02, y + h + 1.1]], trim, 6);
}

/** Bay window from the first floor up, with whatever crowns it. */
function bow(b: Works, h: Home, { base, top }: Levels, f: Face, c: number, w: number, kind: Crown, over: number, css: string, plain: boolean): void {
  const out = 0.75, a = c - w / 2, e = c + w / 2, y1 = top + 0.22 + over, storey = h.storey ?? 3.5, body = kind === 'dome' || kind === 'spire' || kind === 'crest' || kind === 'flat' && !h.css ? h.css : css, trim = h.trim, pane = GLASS[h.pane ?? 'white'], first = h.home && h.floors > 1 && h.skin !== 'wood' ? 1 : 0, foot = base + first * storey; // over people's heads
  b.bar(f, a, e, foot + 0.15, y1, -0.5, out, body);
  if (over > 0) { for (const x of [a, e]) b.quad('stone', b.at(f, x, top - 0.2, -w), b.at(f, x, top - 0.2, -0.5), b.at(f, x, y1, -0.5), b.at(f, x, y1, -w), body, PLAIN, 0.95); b.panel('stone', f, a, e, top - 0.2, y1, -w, body, 0.9, PLAIN); b.quad('top', b.at(f, a, y1, out), b.at(f, e, y1, out), b.at(f, e, y1, -w), b.at(f, a, y1, -w), SLATE, PLAIN); }
  if (!plain) {
    b.bar(f, a + 0.35, e - 0.35, foot - 0.25, foot + 0.15, 0, out - 0.3, trim, 0.95);
    const n = w > 3.1 ? 3 : 2, pitch = (w - 0.5) / n, sides = ([[e, 1], [a, -1]] as const).map(([x, s]) => { const p = b.at(f, x, 0, s > 0 ? out : -0.1), q = b.at(f, x, 0, s > 0 ? -0.1 : out); return face([p[0], p[2]], [q[0], q[2]]); });
    for (let k = first; k < h.floors + (over > 1.9 ? 1 : 0); k++) {
      const y = base + k * storey + (k === h.floors ? 0.25 : 0), hi = Math.min(y + storey - 0.6, y1 - 0.35);
      for (let i = 0; i < n; i++) { const x = a + 0.25 + (i + 0.5) * pitch, m = pitch * 0.36; b.panel('glass', f, x - m, x + m, y + 0.95, hi, out + 0.03, '#ffffff', 0.95, pane); }
      for (const s of sides) b.panel('glass', s, 0.16, s.len - 0.16, y + 0.95, hi, 0.03, '#ffffff', 0.85, pane);
      b.bar(f, a - 0.06, e + 0.06, y + 0.72, y + 0.88, -0.1, out + 0.1, trim); b.bar(f, a - 0.06, e + 0.06, hi + 0.08, hi + 0.24, -0.1, out + 0.08, trim);
    }
  }
  b.bar(f, a - 0.18, e + 0.18, y1 - 0.22, y1 + 0.06, -0.5, out + 0.22, trim);
  const m = b.at(f, c, 0, (out - Math.min(w, 2.6)) / 2 + 0.1), r = w * 0.5, at: Spot = [m[0], m[2]];
  if (kind === 'gable') gable(b, f, c, w + 0.3, y1, w * 0.75, 'plain', body, trim, h.slate ?? h.tile ?? SLATE, out, plain);
  else if (kind === 'round') gable(b, f, c, w + 0.3, y1, w * 0.72, 'round', body, trim, SLATE, out, plain);
  else if (kind === 'dome') {
    b.lathe('stone', at, [[r, y1], [r, y1 + 0.5], [r + 0.16, y1 + 0.6]], trim, 8, Math.PI / 8 - Math.PI, Math.PI / 8 + Math.PI);
    b.lathe('top', at, [[r + 0.22, y1 + 0.58], [r * 1.06, y1 + 0.6 + r * 0.35], [r * 0.98, y1 + 0.6 + r * 0.75], [r * 0.68, y1 + 0.6 + r * 1.2], [r * 0.3, y1 + 0.6 + r * 1.5], [r * 0.16, y1 + 0.6 + r * 1.9], [0.03, y1 + 0.6 + r * 2.6]], css, 12, -Math.PI, Math.PI, true); b.post(at[0], at[1], y1 + r * 2.8, y1 + r * 2.8 + 1.2, 0.04, IRON, 4);
  } else if (kind === 'spire') { b.lathe('stone', at, [[r, y1], [r, y1 + 0.35]], trim, 8); b.lathe('stone', at, [[r + 0.28, y1 + 0.3], [r * 0.72, y1 + 1.2], [r * 0.4, y1 + r * 1.9], [0.03, y1 + r * 3.8]], css, 8); b.post(at[0], at[1], y1 + r * 3.7, y1 + r * 3.7 + 1, 0.04, IRON, 4); }
  else if (kind === 'tower') { // square, under a low pointed roof
    const t = ([[a - 0.3, out + 0.3], [e + 0.3, out + 0.3], [e + 0.3, -w - 0.2], [a - 0.3, -w - 0.2]] as const).map(([x, o]) => b.at(f, x, y1 + 0.06, o)), tip: Point = b.at(f, c, y1 + w * 0.62, (out - w) / 2);
    t.forEach((q, i) => { const s = t[(i + 1) % 4]; b.quad('top', q, s, tip, tip, h.slate ?? h.tile ?? SLATE, [0, 0, 1, 1]); }); b.post(tip[0], tip[2], tip[1] - 0.1, tip[1] + 1.1, 0.05, IRON, 4);
  } else if (!plain) b.strip(f, a - 0.1, e + 0.1, y1 + 0.06, y1 + 0.85, out + 0.1, DECAL.rail, 2.4); // a little balcony on top
}

/** One balcony on every upper floor. */
function decks(b: Works, h: Home, base: number, f: Face, c: number, w: number, css?: string, round?: boolean): void {
  const storey = h.storey ?? 3.5, a = Math.max(0.1, c - w / 2), e = Math.min(f.len - 0.1, c + w / 2), o = w > 5 ? 1.15 : 0.95;
  for (let k = h.home ? 1 : h.style === 'smooth' ? 0 : 1; k < h.floors; k++) {
    const y = base + k * storey + 0.12;
    if (round) {
      const m = b.at(f, c, y), t = Math.atan2(-f.du, f.dv), r = w / 2, n = 8, rim = (i: number): Point => { const q = t - Math.PI / 2 + (Math.PI * i) / n; return [m[0] + Math.cos(q) * r, y, m[2] + Math.sin(q) * r]; };
      b.lathe('stone', [m[0], m[2]], [[r, y - 0.2], [r, y + 0.95]], css!, 10, t - Math.PI / 2, t + Math.PI / 2);
      for (let i = 0; i < n; i++) { b.quad('top', [m[0], y, m[2]], rim(i), rim(i + 1), rim(i + 1), css!, PLAIN, 0.8); b.quad('stone', [m[0], y - 0.2, m[2]], ...([rim(i + 1), rim(i), rim(i)].map((q): Point => [q[0], y - 0.2, q[2]]) as [Point, Point, Point]), css!, PLAIN, 0.6); }
      continue;
    }
    b.bar(f, a, e, y - 0.18, y, 0, o, css ?? h.trim);
    if (css) { b.bar(f, a, e, y, y + 0.92, o - 0.07, o, css); for (const x of [a, e - 0.07]) b.bar(f, x, x + 0.07, y, y + 0.92, 0, o - 0.07, css); }
    else { b.strip(f, a, e, y, y + 0.95, o - 0.02, DECAL.rail, 2.6); for (const x of [a, e]) { const q = b.at(f, x, y, 0), r = b.at(f, x, y, o); b.quad('decal', q, r, [r[0], y + 0.95, r[2]], [q[0], y + 0.95, q[2]], '#ffffff', DECAL.rail); } }
  }
}

/** Front door in a frame with a little roof, up two steps at most, as the pavement is narrow in places. */
function door(b: Works, h: Home, base: number, f: Face, c: number, y: Height): void {
  const q = b.at(f, c, 0, 0.8), g = y(q[0], -q[2]), x = Math.max(1.2, Math.min(f.len - 1.2, c)), foot = Math.min(g + 0.34, Math.max(g, base - 1.5)), head = foot + 2.75;
  b.bar(f, x - 1.05, x + 1.05, g - 0.4, head + 0.25, 0, 0.24, h.trim); b.panel('glass', f, x - 0.75, x + 0.75, foot + 0.02, head - 0.05, 0.26, '#ffffff', 1, GLASS.oak); b.bar(f, x - 1.3, x + 1.3, head + 0.25, head + 0.45, 0, 0.5, h.trim);
  for (let i = Math.ceil((foot - g) / 0.17); i > 0; i--) b.bar(f, x - 1.15, x + 1.15, g - 0.4, foot - (i - 1) * 0.17, 0.2, 0.28 + i * 0.28, '#a5a29a');
}

/** Two slopes and the gables at their ends, over part of the house. */
function saddle(b: Works, h: Home, s: Site, y: number, [u0, v0, u1, v1, rise, ridge]: NonNullable<Home['roofs']>[number], plain: boolean): void {
  const inward = ridge === 'in', o = 0.55, w = inward ? u1 - u0 : v1 - v0, over = 0.5, drop = (over * rise) / (w / 2), tile = h.tile ?? SLATE, P = (a: number, l: number, t: number): Point => { const [u, v] = inward ? s.at(u0 + a, v0 + l) : s.at(u0 + l, v1 - a); return [u, t, v]; };
  const long = inward ? v1 - v0 : u1 - u0, uv = [0, 0, long / 4, 1.5] as const;
  b.quad('top', P(-over, long + o, y - drop), P(-over, -o, y - drop), P(w / 2, -o, y + rise), P(w / 2, long + o, y + rise), tile, uv); b.quad('top', P(w + over, -o, y - drop), P(w + over, long + o, y - drop), P(w / 2, long + o, y + rise), P(w / 2, -o, y + rise), tile, uv);
  for (const back of [false, true]) {
    const A = back ? P(w, long, 0) : P(0, 0, 0), B = back ? P(0, long, 0) : P(w, 0, 0), f = face([A[0], A[2]], [B[0], B[2]]);
    b.shape('yellow', f, [[0, y - 0.3], [w, y - 0.3], [w, y], [w / 2, y + rise], [0, y]], 0.01, h.css);
    if (plain) continue;
    for (const [x0, x1] of [[-over, w / 2], [w + over, w / 2]]) { const l: Spot = x0 < x1 ? [x0, y - drop - 0.22] : [x1, y + rise - 0.22], r: Spot = x0 < x1 ? [x1, y + rise - 0.22] : [x0, y - drop - 0.22]; b.rake('stone', f, l, r, 0.26, o - 0.1, o + 0.02, h.trim); }
    if (rise > 3) { b.panel('glass', f, w / 2 - 0.5, w / 2 + 0.5, y + 0.6, y + 2.1, 0.05, '#ffffff', 1, GLASS.cross); for (const [a, c, lo, hi] of [[-0.64, -0.5, 0.5, 2.24], [0.5, 0.64, 0.5, 2.24], [-0.5, 0.5, 2.1, 2.24], [-0.64, 0.64, 0.4, 0.5]]) b.panel('stone', f, w / 2 + a, w / 2 + c, y + lo, y + hi, 0.07, h.trim, 1, PLAIN); }
    const tip = b.at(f, w / 2, y + rise - 0.4, o); b.post(tip[0], tip[2], y + rise - 0.7, y + rise + 1, 0.06, h.trim, 5); // the point at the top
  }
}

/** Roof with four slopes, wider than the house. */
function hip(b: Works, h: Home, s: Site, y: number): void {
  const o = 0.5, [w, d, r] = [s.width + o, s.depth + o, h.hip!], k = Math.min(w + o, d + o) / 2, P = (u: number, v: number, t: number): Point => { const [a, c] = s.at(u, v); return [a, t, c]; }, long = w > d;
  const e = [P(-o, -o, y), P(w, -o, y), P(w, d, y), P(-o, d, y)], a = P(-o + k, -o + k, y + r), c = long ? P(w - k, -o + k, y + r) : P(-o + k, d - k, y + r), top = long ? [[a, c], [c, c], [c, a], [a, a]] : [[a, a], [a, c], [c, c], [c, a]];
  e.forEach((q, i) => b.quad('top', q, e[(i + 1) % 4], top[i][1], top[i][0], h.tile ?? SLATE, [0, 0, 3, 1.5]));
  for (const [u, v] of [[0.3, 0.45], [0.68, 0.5]]) { const [x, z] = s.at(s.width * u, s.depth * v); b.box('stone', [x - 0.45, z - 0.45, x + 0.45, z + 0.45], y + r * 0.3, y + r + 0.9, '#8c5a48'); }
}

/** Everything that tells this house from its neighbours. `plain` is for the far view: only what changes its outline. */
export function dress(b: Works, h: Home, p: number[], y: Height, at: Levels, plain: boolean): void {
  const faces = walls(corners(p)), seen = faces.filter((f) => h.round || street(b, f)), fronts = seen.length ? seen : faces, find = (x: number, z: number) => spot(b, fronts, x, z), { base, top } = at, eaves = top + 0.2;
  const own = h.hip || h.roofs || h.gables ? site(p) : undefined;
  if (h.hip) hip(b, h, own!, eaves);
  for (const r of h.roofs ?? []) saddle(b, h, own!, eaves, r, plain);
  for (const [x, z, kind, over, css] of h.corners ?? []) { const { f, c } = find(x, z); bow(b, h, at, f, f.len < 7 ? f.len / 2 : c, Math.max(2.8, Math.min(f.len < 7 ? f.len + 0.5 : 3.6, 4.8)), kind, over, css, plain); }
  for (const [x, z, w, kind, over, css] of h.bows ?? []) { const { f, c } = find(x, z); bow(b, h, at, f, Math.max(w / 2 + 0.1, Math.min(f.len - w / 2 - 0.1, c)), Math.min(w, f.len), kind, over, css, plain); }
  for (const [x, z, w, high, kind] of h.gables ?? []) { const { f, c } = find(x, z), wide = Math.min(w, f.len); gable(b, f, Math.max(wide / 2, Math.min(f.len - wide / 2, c)), wide, eaves, high, kind ?? 'plain', h.css, h.trim, h.slate ?? h.tile ?? SLATE, 0.1, plain, h.pane, h.wall ?? 'yellow'); }
  if (plain) return;
  for (const [x, z, w, css, round] of h.decks ?? []) { const { f, c } = find(x, z); decks(b, h, base, f, f.len < w ? f.len / 2 : Math.max(w / 2, Math.min(f.len - w / 2, c)), w, css, round); }
  for (const [x, z] of h.doors ?? []) { const { f, c } = find(x, z); door(b, h, base, f, c, y); }
  for (const [name, x, z] of h.signs ?? []) {
    const { f, c } = find(x, z), { cell, wide } = SIGN[name], high = Math.min(0.62, (f.len - 0.6) / wide), half = (high * wide) / 2, m = Math.max(half + 0.3, Math.min(f.len - half - 0.3, c));
    b.panel('decal', f, m - half, m + half, base - 0.58 - high / 2, base - 0.58 + high / 2, 0.13, h.letters ?? '#ffffff', 1, cell);
  }
  // White boards on the corners of wooden houses, and one between the floors.
  if (h.skin === 'wood') for (const f of faces) if (f.len > 1) { for (const [a, c] of [[0, 0.16], [f.len - 0.16, f.len]]) b.panel('stone', f, a, c, base, top - 0.5, 0.04, h.trim, 1, PLAIN); if (h.floors > 1) b.panel('stone', f, 0, f.len, base + (h.storey ?? 3.5) + 0.02, base + (h.storey ?? 3.5) + 0.22, 0.05, h.trim, 1, PLAIN); }
}

/** Corners of a rectangle in a house's frame, as a plan on the map. */
export const block = (s: Site, u0: number, v0: number, u1: number, v1: number): Plan => [s.at(u0, v0), s.at(u1, v0), s.at(u1, v1), s.at(u0, v1)];
export { IRON, WOOD };
