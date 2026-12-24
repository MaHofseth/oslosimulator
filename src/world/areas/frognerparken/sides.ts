import { lamps } from '../../../shade/lamps';
import type { ChunkData } from '../../../map';
import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import { bar, block as slab, dice, flat, lid, on, panes, prism, sides as edges, type Set } from '../gronland/kit';
import { patch } from '../gravlund/yard';
import { at, drum, floor, four, out, roof, side, spire, spot, type Frame } from '../sthanshaugen/kit';
import { row } from '../sthanshaugen/buildings';
import { lathe, solid, table } from '../youngstorget/kit';
import { DARK, GLASS, GRANITE, IRON, PALE, type Ground, type Works } from './kit';
import { local, onBridge, type Spot } from './plan';
import { CAFE, CASTLE, COURT_FENCE, COURTS, DECKS, FARM, HUTS, MASTS, PAVILION, PLANKS, POOLS, SEATS, SHED, SLIDE, STAND, TOWER, TURF, WAYS, WINGS, YARD, type Wing } from './places';
import { BENCHES, LAMPS } from './survey';
import { standing } from './walks';

const c = (...l: string[]): RGB[] => l.map((v) => rgb(v));
const [OCHRE, CREAM, TIMBER, SLATE, WHITE, TILE, BLIND, FRAME, COPPER] = c('#dcc793', '#ece3c8', '#4b3a2e', '#2e333a', '#e9e5da', '#a9583a', '#e6e6de', '#cfd9dc', '#5f8276');
const [TAUPE, ROOF, WOOD, CLAY, ASPHALT, LINE, TURFS, BLUE, CONCRETE, WATER, RED, YELLOW, GREY] = c('#b5ab9c', '#8d9aa3', '#8a6b4a', '#b4603f', '#6c7a72', '#efeee8', '#4f7f45', '#2f5f97', '#c6c2b8', '#6fb9cd', '#a8463f', '#d3a03c', '#7d8a8f');
const frame = (w: Wing): Frame => ({ o: w.o, ux: w.ux, uz: w.uz });
const low = (g: Ground, p: readonly Spot[]): number => Math.min(...p.map(([x, z]) => g(x, z))), corners = (w: Wing): Spot[] => { const f = frame(w); return [spot(f, w.s[0], w.d[0]), spot(f, w.s[1], w.d[0]), spot(f, w.s[1], w.d[1]), spot(f, w.s[0], w.d[1])]; };

/** A plain house with a pitched roof and a row of windows for each floor. */
function house(w: Works, to: Set, h: Wing, g: Ground, wall: RGB, tiles: RGB, trim = PALE): void {
  const f = frame(h), p = corners(h), foot = low(g, p) - 0.6;
  for (const s of four(f, h.s[0], h.s[1], h.d[0], h.d[1])) {
    flat(to.wall, s, 0, s.long, foot, h.eaves, wall); flat(to.wall, s, 0, s.long, foot, low(g, p) + 0.45, DARK, 0.04);
    for (const y of h.rows) for (const t of row(s, 1.1, 2, 1.2)) { const z = on(s, t, 0, 0.3); if (g(z[0], z[2]) > y - 0.5) continue; flat(to.wall, s, t - 0.65, t + 0.65, y - 0.1, y + 1.45, trim, 0.03); panes(to, s, t - 0.52, t + 0.52, y, y + 1.35, 0.52, 0.05); }
  }
  roof(to.wall, f, h.s[0], h.s[1], h.d[0], h.d[1], h.eaves, h.ridge - h.eaves, tiles, { gable: wall, across: h.across, eave: 0.45 }); prism(w.hard, p, foot, h.eaves);
}

/** The main house of the farm: plastered in ochre towards the garden, timber-framed with a glazed walk towards the yard, a gable in the middle of both, and a turret. */
function* farm(w: Works, to: Set, g: Ground): Generator<void> {
  const h = FARM.main, f = frame(h), y = FARM.ground, mid = 43.3, [s0, s1] = h.s, [d0, d1] = h.d, p = corners(h), foot = low(g, p) - 0.6;
  const garden = side(f, [s0, d0], [s1, d0], 0, 0), yard = side(f, [s0, d1], [s1, d1], 0, 0), ends = [side(f, [s0, d0], [s0, d1], 0, 0), side(f, [s1, d0], [s1, d1], 0, 0)];
  for (const s of [garden, ...ends]) {
    flat(to.wall, s, 0, s.long, foot, y + 0.35, GRANITE, 0.05); flat(to.wall, s, 0, s.long, foot, h.eaves, OCHRE); flat(to.wall, s, 0, s.long, h.eaves - 0.25, h.eaves, TIMBER, 0.06);
    for (const t of row(s, 1.1, 1.75, 1.4)) { bar(to.wall, s, t - 0.6, t + 0.6, y + 1, y + 2.5, 0.06, BLIND); flat(to.wall, s, t - 0.62, t + 0.62, mid + 0.5, mid + 2.25, FRAME, 0.03); panes(to, s, t - 0.5, t + 0.5, mid + 0.62, mid + 2.13, 0.5, 0.05); }
  }
  yield;
  flat(to.wall, yard, 0, yard.long, foot, h.eaves, CREAM); const posts = Math.round(yard.long / 1.75), step = yard.long / posts;
  for (const b of [mid - 0.1, mid + 0.6, h.eaves - 0.5, h.eaves - 0.18]) flat(to.wall, yard, 0, yard.long, b, b + 0.18, TIMBER, 0.05);
  for (let k = 0; k <= posts; k++) { flat(to.wall, yard, Math.max(0, k * step - 0.1), Math.min(yard.long, k * step + 0.1), mid, h.eaves, TIMBER, 0.05); if (k < posts) { flat(to.wall, yard, (k + 0.18) * step, (k + 0.82) * step, mid + 0.8, mid + 2.45, FRAME, 0.03); panes(to, yard, (k + 0.24) * step, (k + 0.76) * step, mid + 0.9, mid + 2.35, 0.46, 0.05); } }
  // The glazed walk along the yard under its own lean-to roof.
  const o = d1 + 2.3, walk = side(f, [s0 + 3, o], [s1 - 3, o], 0, 0); flat(to.wall, walk, 0, walk.long, foot, y + 0.8, TIMBER); panes(to, walk, 0, walk.long, y + 0.8, y + 2.5, 0.8); flat(to.wall, walk, 0, walk.long, y + 2.5, y + 2.75, CREAM, 0.03);
  for (let t = 0; t <= walk.long; t += 2.4) flat(to.wall, walk, Math.max(0, t - 0.08), Math.min(walk.long, t + 0.08), y, y + 2.6, CREAM, 0.05);
  for (const s of [s0 + 3, s1 - 3]) flat(to.wall, side(f, [s, d1], [s, o], 0, 0), 0, 2.3, foot, y + 2.75, CREAM);
  out(to.wall, at(f, s0 + 2.8, o + 0.25, y + 2.7), at(f, s1 - 2.8, o + 0.25, y + 2.7), at(f, s1 - 2.8, d1, mid + 0.4), at(f, s0 + 2.8, d1, mid + 0.4), at(f, 0, 0, y), SLATE); yield;
  roof(to.wall, f, s0, s1, d0, d1, h.eaves, h.ridge - h.eaves, SLATE, { eave: 0.45 });
  // The gables in the middle, and the turret astride the ridge.
  for (const [d, wall] of [[d0 - 0.25, OCHRE], [d1 + 0.25, CREAM]] as const) {
    const s = side(f, [-5.4, d], [5.4, d], 0, 0), top = h.eaves + 1.5, peak = h.ridge + 0.5, M = at(f, 0, d, peak);
    flat(to.wall, s, 0, s.long, foot, top, wall); out(to.wall, at(f, -5.4, d, top), at(f, 5.4, d, top), M, M, at(f, 0, 0, top), wall);
    for (const [e, q] of [[-5.9, 1], [5.9, -1]] as const) { out(to.wall, at(f, e, d + Math.sign(d) * 0.4, top - 0.3), at(f, e, 0, top - 0.3), at(f, 0, 0, peak + 0.12), at(f, 0, d + Math.sign(d) * 0.4, peak + 0.12), at(f, 0, d / 2, y), SLATE); void q; }
    for (const e of [-5.4, 5.4]) out(to.wall, at(f, e, d, h.eaves - 0.2), at(f, e, 0, h.eaves - 0.2), at(f, e, 0, top), at(f, e, d, top), at(f, 0, d / 2, y), wall);
    for (const t of [1.9, 4.2, 6.6, 8.9]) { flat(to.wall, s, t - 0.62, t + 0.62, mid + 0.5, mid + 2.25, FRAME, 0.03); panes(to, s, t - 0.5, t + 0.5, mid + 0.62, mid + 2.13, 0.5, 0.05); } for (const t of [4.3, 6.5]) panes(to, s, t - 0.45, t + 0.45, mid + 3.3, mid + 4.6, 0.45, 0.05);
    if (wall === CREAM) for (const b of [mid - 0.1, mid + 2.7, mid + 3.1]) flat(to.wall, s, 0, s.long, b, b + 0.18, TIMBER, 0.06);
  }
  const T = h.ridge; slab(to.wall, f.o, f.ux, f.uz, -1.9, 1.9, -1.9, 1.9, T - 1.6, T + 1.7, CREAM); slab(to.wall, f.o, f.ux, f.uz, -2.2, 2.2, -2.2, 2.2, T + 1.7, T + 1.9, WHITE);
  for (const s of four(f, -2.1, 2.1, -2.1, 2.1)) { flat(to.wall, s, 0, s.long, T + 2.6, T + 2.72, WHITE); for (let t = 0.1; t < s.long; t += 0.42) flat(to.wall, s, t, t + 0.08, T + 1.9, T + 2.6, WHITE); }
  const turn = Math.atan2(f.uz, f.ux) + Math.PI / 8; drum(to.wall, f.o[0], f.o[1], 1.25, T + 1.9, T + 4.4, CREAM, 8, turn); drum(to.glass, f.o[0], f.o[1], 1.28, T + 2.6, T + 3.8, rgb('#465a6b'), 8, turn); drum(to.wall, f.o[0], f.o[1], 1.5, T + 4.2, T + 4.5, WHITE, 8, turn);
  spire(to.wall, f.o[0], f.o[1], 1.6, T + 4.5, T + 6, COPPER, 8, turn); spire(to.wall, f.o[0], f.o[1], 0.75, T + 5, FARM.turret, COPPER, 8, turn); lathe(to.wall, f.o[0], f.o[1], [[0.05, FARM.turret - 0.6], [0.04, FARM.turret + 1.1], [0, FARM.turret + 1.2]], IRON, 5);
  prism(w.hard, [spot(f, s0, d0), spot(f, s1, d0), spot(f, s1, o), spot(f, s0, o)], foot, h.eaves); yield;
  for (const q of WINGS) { house(w, to, q, g, WHITE, TILE); yield; }
  // The yard: a round bed with a small fountain in it.
  const [x, z] = YARD, r = g(x, z); patch(w.flat, ring(YARD, 2.7), g, rgb('#59713a'), 0.03, 1.4); lathe(w.stone, x, z, [[1, r - 0.2], [1, r + 0.4], [0.8, r + 0.45], [0.8, r + 0.3], [0, r + 0.3]], GRANITE, 10); lathe(w.stone, x, z, [[0.16, r + 0.3], [0.12, r + 1.1], [0.5, r + 1.3], [0.4, r + 1.35], [0, r + 1.32]], PALE, 8);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, X = x + Math.cos(a) * 1.8, Z = z + Math.sin(a) * 1.8; lathe(w.bloom, X, Z, [[0.28, g(X, Z)], [0.22, g(X, Z) + 0.3], [0, g(X, Z) + 0.36]], k % 2 ? RED : YELLOW, 5); } solid(w.hard, x, z, 1, 0, 2, 2, r - 0.5, r + 1);
}
const ring = ([x, z]: Spot, r: number, n = 20): Spot[] => Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; });

/** The pavilion on the hill: a room with eight sides within a ring of paired columns, under a low roof with a lantern. */
function pavilion(w: Works, to: Set, g: Ground): void {
  const { at: [x, z], room, ring: r } = PAVILION, T = Math.PI / 8, y = Math.max(...ring([x, z], r + 1).map(([a, b]) => g(a, b)), g(x, z)) + 0.42, foot = low(g, ring([x, z], r + 1.2)) - 0.5;
  for (const [q, h] of [[r + 1.1, y - 0.3], [r + 0.75, y - 0.15], [r + 0.4, y]] as const) { drum(w.stone, x, z, q, foot, h, DARK); floor(w.stone, ring8(x, z, q), h, GRANITE); }
  drum(to.wall, x, z, room, y, y + 3.5, TAUPE); drum(to.wall, x, z, room + 0.06, y, y + 0.3, rgb('#a59b8c'));
  for (let k = 0; k < 8; k++) {
    const a = T + (k / 8) * Math.PI * 2, b = T + ((k + 0.5) / 8) * Math.PI * 2, [cx, cz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    for (const s of [-0.33, 0.33]) lathe(to.wall, cx - Math.sin(a) * s, cz + Math.cos(a) * s, [[0.24, y], [0.24, y + 0.12], [0.18, y + 0.2], [0.15, y + 3], [0.24, y + 3.1], [0.24, y + 3.22]], TAUPE, 7);
    solid(w.hard, cx, cz, -Math.sin(a), Math.cos(a), 1, 0.4, y - 0.5, y + 3.2); const q = room * Math.cos(Math.PI / 8) + 0.03, m: Vec = [x + Math.cos(b) * q, 0, z + Math.sin(b) * q], t: Spot = [-Math.sin(b), Math.cos(b)];
    out(to.wall, [m[0] - t[0] * 0.55, y + (k % 4 ? 1 : 0.05), m[2] - t[1] * 0.55], [m[0] + t[0] * 0.55, y + (k % 4 ? 1 : 0.05), m[2] + t[1] * 0.55], [m[0] + t[0] * 0.55, y + 2.4, m[2] + t[1] * 0.55], [m[0] - t[0] * 0.55, y + 2.4, m[2] - t[1] * 0.55], [x, y + 1, z], k % 4 ? rgb('#c9c0b1') : rgb('#8f8577'));
  }
  drum(to.wall, x, z, r + 0.35, y + 3.2, y + 3.9, TAUPE); drum(to.wall, x, z, r + 0.65, y + 3.85, y + 4.05, WHITE); lid(to.wall, ring8(x, z, r + 0.35), y + 3.2, WHITE, true); lid(to.wall, ring8(x, z, r + 0.65), y + 3.85, WHITE, true);
  spire(to.wall, x, z, r + 0.65, y + 4.05, y + 5.7, ROOF); drum(to.wall, x, z, 1.75, y + 4.4, y + 5.2, TAUPE); drum(to.glass, x, z, 1.72, y + 5.2, y + 5.8, rgb('#56697a')); drum(to.wall, x, z, 1.95, y + 5.75, y + 5.95, WHITE); lid(to.wall, ring8(x, z, 1.95), y + 5.75, WHITE, true); spire(to.wall, x, z, 1.95, y + 5.95, y + 6.5, ROOF);
  prism(w.hard, ring8(x, z, room), foot, y + 3.5); w.landings.push({ y, p: ring8(x, z, r + 0.4).flat() });
}
const ring8 = (x: number, z: number, r: number): Spot[] => Array.from({ length: 8 }, (_, k) => { const a = Math.PI / 8 + (k / 8) * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; });
/** A beam from one point to another, `wide` across and `high` deep under them. */
function beam(to: Mesher, a: Vec, b: Vec, wide: number, high: number, col: RGB): void {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * (wide / 2), nz = (dx / l) * (wide / 2), P = (p: Vec, s: number, h: number): Vec => [p[0] + nx * s, p[1] - h, p[2] + nz * s], mid: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - high / 2, (a[2] + b[2]) / 2];
  out(to, P(a, -1, 0), P(b, -1, 0), P(b, 1, 0), P(a, 1, 0), mid, col); out(to, P(a, -1, high), P(b, -1, high), P(b, 1, high), P(a, 1, high), mid, col); for (const s of [-1, 1]) out(to, P(a, s, high), P(b, s, high), P(b, s, 0), P(a, s, 0), mid, col);
}

/** The playground that looks like a castle: towers on yellow posts under pointed roofs, with gangways between them, and a slide. */
function castle(w: Works, g: Ground): void {
  const to = w.metal, floors = CASTLE.map((t) => g(...t.at) + 2);
  CASTLE.forEach((t, i) => {
    const [x, z] = t.at, y = g(x, z), n = t.r > 1 ? 8 : 4, turn = Math.PI / n;
    for (let k = 0; k < n; k++) { const a = turn + (k / n) * Math.PI * 2; to.post(x + Math.cos(a) * t.r, y - 0.2, z + Math.sin(a) * t.r, 0.06, t.h * 0.58, YELLOW, 4); }
    drum(to, x, z, t.r - 0.02, floors[i] - 0.12, floors[i] + 0.8, i % 2 ? RED : GREY, n, turn); floor(to, Array.from({ length: n }, (_, k): Spot => { const a = turn + (k / n) * Math.PI * 2; return [x + Math.cos(a) * t.r, z + Math.sin(a) * t.r]; }), floors[i], WOOD);
    spire(to, x, z, t.r + 0.35, y + t.h * 0.56, y + t.h, RED, n, turn); lathe(to, x, z, [[0, y + t.h - 0.1], [0.12, y + t.h + 0.05], [0, y + t.h + 0.2]], YELLOW, 5); solid(w.hard, x, z, 1, 0, t.r * 1.7, t.r * 1.7, y - 0.5, y + t.h * 0.56);
  });
  for (const [a, b] of WAYS) {
    const p = CASTLE[a].at, q = CASTLE[b].at, l = Math.hypot(q[0] - p[0], q[1] - p[1]), d: Spot = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], A = CASTLE[a].r, B = l - CASTLE[b].r, P = (t: number, s: number, h: number): Vec => [p[0] + d[0] * t - d[1] * s, floors[a] + ((floors[b] - floors[a]) * t) / l + h, p[1] + d[1] * t + d[0] * s];
    beam(to, P(A, 0, 0), P(B, 0, 0), 1, 0.12, WOOD); for (const s of [-0.5, 0.5]) { beam(to, P(A, s, 0.85), P(B, s, 0.85), 0.07, 0.07, YELLOW); for (let t = A + 0.5; t < B; t += 1.4) beam(to, P(t, s, 0.75), P(Math.min(B, t + 0.9), s, 0.75), 0.05, 0.6, dice(a, t) > 0.5 ? RED : GREY); }
    for (let t = A + 1.5; t < B - 1; t += 3) for (const s of [-0.45, 0.45]) { const v = P(t, s, 0); to.post(v[0], g(v[0], v[2]) - 0.2, v[2], 0.06, v[1] - g(v[0], v[2]) + 0.2, YELLOW, 4); }
  }
  const s = CASTLE[2], [x, z] = s.at, e: Spot = [x + 1.4, z + 5.2]; beam(to, [x, floors[2] + 0.1, z + 1.2], [e[0], g(...e) + 0.35, e[1]], 0.7, 0.08, YELLOW); for (const k of [-0.35, 0.35]) beam(to, [x + k, floors[2] + 0.35, z + 1.2], [e[0] + k, g(...e) + 0.55, e[1]], 0.06, 0.25, RED);
}

/** A fence of wire on posts along a line, and what one bumps into. */
function wire(w: Works, line: readonly Spot[], g: Ground, high: number, closed = false): void {
  const l = closed ? [...line, line[0]] : line;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 3)), dx = (b[0] - a[0]) / long, dz = (b[1] - a[1]) / long, P = (t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let k = 0; k < n; k++) { const p = P(k / n), q = P((k + 1) / n), [y0, y1] = [g(...p), g(...q)]; w.wire.post(p[0], y0 - 0.2, p[1], 0.035, high + 0.2, GREY, 4); for (const h of [0.15, high * 0.5, high - 0.02]) beam(w.wire, [p[0], y0 + h, p[1]], [q[0], y1 + h, q[1]], 0.035, 0.035, GREY); const m = P((k + 0.5) / n); solid(w.hard, m[0], m[1], dx, dz, long / n, 0.1, Math.min(y0, y1) - 0.5, Math.max(y0, y1) + high); }
  }
}
/** A shape without dents laid on the land, triangle by triangle as the land is drawn, so that none of it comes through. */
function* drape(to: Mesher, p: readonly Spot[], g: Ground, col: RGB, lift = 0.05, S = 5): Generator<void> {
  let done = 0;
  const X = p.map((q) => q[0]), Z = p.map((q) => q[1]), way = Math.sign(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0));
  for (let x = Math.floor(Math.min(...X) / S) * S; x < Math.max(...X); x += S, ++done % 6 || (yield)) for (let z = Math.floor(Math.min(...Z) / S) * S; z < Math.max(...Z); z += S) for (const t of [[[x, z], [x + S, z], [x, z + S]], [[x + S, z], [x + S, z + S], [x, z + S]]] as Spot[][]) {
    let l = t; for (let i = 0; i < p.length && l.length; i++) { const a = p[i], b = p[(i + 1) % p.length], side = (q: Spot): number => way * ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])); l = l.flatMap((q, k) => { const r = l[(k + 1) % l.length], s = side(q), e = side(r), o: Spot[] = s >= 0 ? [q] : []; if ((s > 0 && e < 0) || (s < 0 && e > 0)) o.push(mix(q, r, s / (s - e))); return o; }); }
    // The heights of the triangle's own corners, so that a cut piece lies in its plane.
    const [h0, h1, h2] = t.map((q) => g(...q)), Y = (q: Spot): number => { const [A, B, C] = t, d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]), u = ((q[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (q[1] - A[1])) / d, v = ((B[0] - A[0]) * (q[1] - A[1]) - (q[0] - A[0]) * (B[1] - A[1])) / d; return h0 + (h1 - h0) * u + (h2 - h0) * v + lift; };
    for (let k = 2; k < l.length; k += 2) { const v = [l[0], l[k - 1], l[k], l[k + 1] ?? l[k]].map((q): Vec => [q[0], Y(q), q[1]]); out(to, v[0], v[1], v[2], v[3], [v[0][0], v[0][1] - 9, v[0][2]], col); }
  }
}
/** The outline round all of these points, without dents. */
function hull(p: readonly Spot[]): Spot[] {
  const l = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (q: readonly Spot[]): Spot[] => { const o: Spot[] = []; for (const r of q) { while (o.length > 1) { const [a, b] = o.slice(-2); if ((b[0] - a[0]) * (r[1] - a[1]) - (b[1] - a[1]) * (r[0] - a[0]) > 0) break; o.pop(); } o.push(r); } return o.slice(0, -1); };
  return [...half(l), ...half([...l].reverse())];
}
/** A stripe on the ground, in lengths short enough to follow it. */
function stripe(to: Mesher, a: Spot, b: Spot, wide: number, y: (x: number, z: number) => number, col: RGB, most = 5): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / most), nx = (-(b[1] - a[1]) / l) * (wide / 2), nz = ((b[0] - a[0]) / l) * (wide / 2);
  for (let k = 0; k < n; k++) { const P = (t: number, s: number): Vec => { const x = a[0] + (b[0] - a[0]) * t + nx * s, z = a[1] + (b[1] - a[1]) * t + nz * s; return [x, y(x, z), z]; }, p = P(k / n, 0); out(to, P(k / n, -1), P((k + 1) / n, -1), P((k + 1) / n, 1), P(k / n, 1), [p[0], p[1] - 9, p[2]], col); }
}
const mix = (a: Spot, b: Spot, t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** The open-air baths: two floors of concrete with four basins, the diving tower, the seats up the slope and the slides. */
function* baths(w: Works, g: Ground): Generator<void> {
  for (const d of DECKS) { floor(w.paving, d.p, d.y, CONCRETE); w.landings.push({ y: d.y, p: d.p.flat() }); for (const s of edges(d.p)) flat(w.stone, s, 0, s.long, Math.min(d.y, ...DECKS.map((q) => q.y)) - 3, d.y, CONCRETE); } yield;
  for (const q of POOLS) {
    floor(w.flat, q.p, q.y + 0.02, WATER); for (const s of edges(q.p)) bar(w.stone, s, 0, s.long, q.y - 0.1, q.y + 0.12, 0.35, WHITE);
    const [a, b, d, e] = q.p; if (q.lanes) for (let k = 1; k < q.lanes; k++) stripe(w.flat, mix(a, b, k / q.lanes), mix(e, d, k / q.lanes), 0.16, () => q.y + 0.03, k % 2 ? BLUE : LINE, 60);
    if (q.lanes) for (let k = 0; k < q.lanes; k++) { const [x, z] = mix(a, b, (k + 0.5) / q.lanes); w.stone.box(x, q.y + 0.1, z, 1, 0, 0.5, 0.55, 0.5, WHITE); }
  }
  yield;
  // The tower: a shaft of stairs with platforms that reach out over the basin at three heights.
  const t = TOWER, l = Math.hypot(t.to[0] - t.at[0], t.to[1] - t.at[1]), f: Frame = { o: t.at, ux: (t.to[0] - t.at[0]) / l, uz: (t.to[1] - t.at[1]) / l };
  slab(w.stone, f.o, f.ux, f.uz, -1.6, -0.9, -2.6, 2.6, t.y - 1, t.y + t.h + 1.1, CONCRETE); for (const d of [-2.4, 2.4]) slab(w.stone, f.o, f.ux, f.uz, -0.9, 0.6, d - 0.15, d + 0.15, t.y - 1, t.y + t.h, CONCRETE);
  for (const [h, far] of [[3, 5.6], [5, 5.9], [7.5, 6.2], [10, 6.6]]) { slab(w.stone, f.o, f.ux, f.uz, -1.2, h === 10 || h === 5 ? far : far - 0.8, h === 10 || h === 5 ? -2.2 : -1.2, h === 10 || h === 5 ? 2.2 : 1.2, t.y + h - 0.22, t.y + h, CONCRETE); lid(w.stone, [spot(f, -1.2, -1.2), spot(f, far - 0.8, -1.2), spot(f, far - 0.8, 1.2), spot(f, -1.2, 1.2)], t.y + h - 0.22, DARK, true); for (const d of [-1.15, 1.15]) beam(w.metal, at(f, -1, d, t.y + h + 1), at(f, far - 2.6, d, t.y + h + 1), 0.05, 0.05, BLUE); }
  prism(w.hard, [spot(f, -1.6, -2.6), spot(f, 0.6, -2.6), spot(f, 0.6, 2.6), spot(f, -1.6, 2.6)], t.y - 1, t.y + t.h); yield;
  const k0 = Math.hypot(SEATS.b[0] - SEATS.a[0], SEATS.b[1] - SEATS.a[1]), e: Frame = { o: SEATS.a, ux: (SEATS.b[0] - SEATS.a[0]) / k0, uz: (SEATS.b[1] - SEATS.a[1]) / k0 }, wide = SEATS.wide / SEATS.rows;
  for (let k = 0, h = SEATS.y; k < SEATS.rows; k++) { h += SEATS.up; for (let s = 0; s <= k0; s += 5) for (const d of [k, k + 1]) h = Math.max(h, g(...spot(e, Math.min(s, k0), -d * wide)) + 0.1); slab(w.stone, e.o, e.ux, e.uz, 0, k0, -(k + 1) * wide, -k * wide, SEATS.y - 1, h, k % 2 ? CONCRETE : PALE); } prism(w.hard, [spot(e, 0, 0), spot(e, k0, 0), spot(e, k0, -SEATS.wide), spot(e, 0, -SEATS.wide)], SEATS.y - 1, SEATS.y + 2);
  // The slides: channels of blue plastic on posts, down from their tower.
  const [x, z] = SLIDE.at, y = g(x, z); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) w.metal.post(x + a * 1.1, y - 0.2, z + b * 1.1, 0.09, SLIDE.h + 1.2, GREY, 5); for (const h of [2.6, 5.4, SLIDE.h]) w.metal.box(x, y + h - 0.12, z, 1, 0, 2.6, 0.12, 2.6, WOOD); spire(w.metal, x, z, 2, y + SLIDE.h + 2.2, y + SLIDE.h + 3.6, BLUE, 4, Math.PI / 4); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) w.metal.post(x + a * 1.1, y + SLIDE.h, z + b * 1.1, 0.07, 2.4, GREY, 4); solid(w.hard, x, z, 1, 0, 2.6, 2.6, y - 0.5, y + SLIDE.h);
  const way = SLIDE.way, long = way.slice(1).map((p, i) => Math.hypot(p[0] - way[i][0], p[1] - way[i][1])), all = long.reduce((a, b) => a + b, 0); let s = 0;
  way.slice(1).forEach((p, i) => { const a = way[i], h = (v: number): number => y + 0.5 + (SLIDE.h - 0.5) * (1 - v / all), h0 = h(s), h1 = h(s + long[i]); s += long[i]; beam(w.metal, [a[0], h0, a[1]], [p[0], h1, p[1]], 1.15, 0.12, i % 2 ? BLUE : rgb('#3a6fae')); for (const o of [-0.55, 0.55]) { const nx = (-(p[1] - a[1]) / long[i]) * o, nz = ((p[0] - a[0]) / long[i]) * o; beam(w.metal, [a[0] + nx, h0 + 0.45, a[1] + nz], [p[0] + nx, h1 + 0.45, p[1] + nz], 0.08, 0.5, BLUE); } if (i % 2 === 0) w.metal.post(p[0], g(...p) - 0.2, p[1], 0.1, h1 - g(...p) + 0.1, GREY, 5); });
  wire(w, [[-1211.4, -985], [-1155.6, -981.6], [-1147, -976], [-1153, -916], [-1168, -891], [-1212.6, -895]], g, 2, true); yield;
}

/** The stadium: its turf with lines and a board round it, the stand round the western end, and the floodlights. */
function* stadium(w: Works, to: Set, g: Ground): Generator<void> {
  yield* drape(w.flat, hull(TURF), g, TURFS); const u: Spot = [0.8072, 0.5903], v: Spot = [-0.5903, 0.8072], F = (a: number, b: number): Spot => [-1025.2 + u[0] * a + v[0] * b, -961.2 + u[1] * a + v[1] * b], y = (x: number, z: number): number => g(x, z) + 0.1;
  for (const [a, b] of [[[-52, -32], [52, -32]], [[52, -32], [52, 32]], [[52, 32], [-52, 32]], [[-52, 32], [-52, -32]], [[0, -32], [0, 32]], ...[-1, 1].flatMap((s) => [[[s * 52, -20], [s * 36, -20]], [[s * 36, -20], [s * 36, 20]], [[s * 36, 20], [s * 52, 20]]])]) stripe(w.flat, F(a[0], a[1]), F(b[0], b[1]), 0.14, y, LINE, 4);
  for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2, b = ((k + 1) / 20) * Math.PI * 2; stripe(w.flat, F(Math.cos(a) * 9.15, Math.sin(a) * 9.15), F(Math.cos(b) * 9.15, Math.sin(b) * 9.15), 0.14, y, LINE); }
  for (const s of [-1, 1]) { const P = (b: number, h: number, o = 0): Vec => { const [x, z] = F(s * (52 + o), b); return [x, g(x, z) + h, z]; }; for (const b of [-3.66, 3.66]) { const [x, , z] = P(b, 0); w.metal.post(x, g(x, z), z, 0.06, 2.44, LINE, 5); beam(w.metal, P(b, 2.44), P(b, 0.1, 1.8), 0.05, 0.05, LINE); } beam(w.metal, P(-3.66, 2.5), P(3.66, 2.5), 0.12, 0.12, LINE); }
  yield;
  for (const s of edges(TURF)) { const n = Math.max(1, Math.round(s.long / 6)); for (let k = 0; k < n; k++) { const a = on(s, (s.long * k) / n, 0), b = on(s, (s.long * (k + 1)) / n, 0), h = Math.max(g(a[0], a[2]), g(b[0], b[2])); beam(w.metal, [a[0], h + 1.05, a[2]], [b[0], h + 1.05, b[2]], 0.08, 0.9, (k + s.i) % 3 ? BLUE : WHITE); solid(w.hard, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, (b[0] - a[0]) * (n / s.long), (b[2] - a[2]) * (n / s.long), s.long / n, 0.1, h - 1, h + 1.05); } }
  yield;
  const foot = low(g, STAND.p), top = 43.4 + STAND.h; for (const s of edges(STAND.p)) { flat(to.wall, s, 0, s.long, foot - 0.6, top, OCHRE); flat(to.wall, s, 0, s.long, top - 0.5, top + 0.15, WHITE, 0.12); if (s.long > 3) for (const r of [44.6, 48]) for (const t of row(s, 1.3, 1.4, 0.7)) { const p = on(s, t, 0, 0.3); if (g(p[0], p[2]) < r - 0.6) panes(to, s, t - 0.65, t + 0.65, r, r + 1.5, 0.65, 0.04); } }
  lid(to.wall, STAND.p, top, SLATE); prism(w.hard, STAND.p, foot - 0.6, top); yield;
  for (const h of HUTS) { const y0 = low(g, h.p), y1 = Math.max(...h.p.map(([x, z]) => g(x, z))) + h.h; for (const s of edges(h.p)) { flat(to.wall, s, 0, s.long, y0 - 0.5, y1, WHITE); flat(to.wall, s, 0, s.long, y1 - 0.3, y1 + 0.1, SLATE, 0.1); if (s.long > 5) for (const t of row(s, 1.2, 2.6, 1.2)) { const p = on(s, t, 0, 0.3), q = g(p[0], p[2]) + 1; if (q + 1.4 < y1) panes(to, s, t - 0.6, t + 0.6, q, q + 1.2, 0.6, 0.04); } } lid(to.wall, h.p, y1, SLATE); prism(w.hard, h.p, y0 - 0.5, y1); }
  for (const [x, z] of MASTS) { const h = g(x, z), a = Math.atan2(-961 - z, -1025 - x), d: Spot = [-Math.sin(a), Math.cos(a)]; lathe(w.metal, x, z, [[0.32, h - 0.3], [0.16, h + 26]], GREY, 6); for (const r of [0, 1.1]) for (const s of [-1.6, -0.8, 0, 0.8, 1.6]) w.metal.box(x + d[0] * s, h + 24.6 + r, z + d[1] * s, d[0], d[1], 0.3, 0.7, 0.65, PALE); solid(w.hard, x, z, 1, 0, 0.7, 0.7, h - 0.5, h + 6); }
}

function* tennis(w: Works, g: Ground): Generator<void> {
  for (const [i, q] of COURTS.entries()) {
    yield* drape(w.flat, q.p, g, q.clay ? CLAY : ASPHALT); const [a, b, d, e] = q.p, wide = Math.hypot(b[0] - a[0], b[1] - a[1]), long = Math.hypot(d[0] - b[0], d[1] - b[1]), P = (s: number, t: number): Spot => mix(mix(a, b, 0.5 + s / wide), mix(e, d, 0.5 + s / wide), 0.5 + t / long), y = (x: number, z: number): number => g(x, z) + 0.1;
    for (const [m, n] of [[[-5.49, -11.89], [5.49, -11.89]], [[-5.49, 11.89], [5.49, 11.89]], [[-4.11, -6.4], [4.11, -6.4]], [[-4.11, 6.4], [4.11, 6.4]], [[0, -6.4], [0, 6.4]], ...[-5.49, -4.11, 4.11, 5.49].map((s) => [[s, -11.89], [s, 11.89]])]) stripe(w.flat, P(m[0], m[1]), P(n[0], n[1]), 0.08, y, LINE, 3);
    const [n0, n1] = [P(-6.4, 0), P(6.4, 0)]; for (const p of [n0, n1]) w.metal.post(p[0], g(...p) - 0.1, p[1], 0.05, 1.15, IRON, 5); beam(w.metal, [n0[0], g(...n0) + 1.02, n0[1]], [n1[0], g(...n1) + 1.02, n1[1]], 0.04, 0.1, LINE); beam(w.metal, [n0[0], g(...n0) + 0.92, n0[1]], [n1[0], g(...n1) + 0.92, n1[1]], 0.02, 0.8, rgb('#30383a')); if (i % 3 === 2) yield;
  }
  wire(w, COURT_FENCE, g, 3);
}

/** The wooden bridge over the water between the ponds. */
function planks(w: Works, g: Ground): void {
  const { a, b, wide } = PLANKS, l = Math.hypot(b[0] - a[0], b[1] - a[1]), f: Frame = { o: a, ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l }, y0 = g(...a) + 0.06, y1 = g(...b) + 0.06, r = wide / 2, Y = (s: number): number => y0 + ((y1 - y0) * s) / l;
  for (let s = 0; s < l; s += 1) beam(w.metal, at(f, s + 0.03, 0, Y(s)), at(f, Math.min(l, s + 0.97), 0, Y(s + 1)), wide, 0.1, dice(s, 3) > 0.5 ? WOOD : rgb('#7c6043'));
  for (const d of [-r + 0.1, r - 0.1]) { beam(w.metal, at(f, 0, d, y0 - 0.1), at(f, l, d, y1 - 0.1), 0.3, 0.45, IRON); for (const h of [0.55, 1.05]) beam(w.metal, at(f, 0, d, y0 + h), at(f, l, d, y1 + h), 0.08, 0.1, WOOD); for (let s = 0; s <= l; s += 1.9) { const p = spot(f, s, d); w.metal.post(p[0], Y(s) - 0.1, p[1], 0.05, 1.15, WOOD, 4); } const m = spot(f, l / 2, d); solid(w.hard, m[0], m[1], f.ux, f.uz, l, 0.12, Math.min(y0, y1) - 0.5, Math.max(y0, y1) + 1.1); }
  w.flights.push({ foot: [spot(f, 0, -r), spot(f, 0, r)], head: [spot(f, l, -r), spot(f, l, r)], y0, y1, n: Math.max(2, Math.ceil(Math.abs(y1 - y0) / 0.03)) });
}

/** How far a place is outside the nearest of the paths and streets: below 0 it lies on one. */
export function clearOf(roads: ChunkData['roads']): (x: number, z: number) => number {
  const cells = new Map<string, [number, number, number, number, number][]>(), S = 20;
  for (const r of roads) for (let i = 2; i < r.p.length; i += 2) { const q: [number, number, number, number, number] = [r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1], r.w / 2]; for (let a = Math.floor((Math.min(q[0], q[2]) - 8) / S); a <= Math.floor((Math.max(q[0], q[2]) + 8) / S); a++) for (let b = Math.floor((Math.min(q[1], q[3]) - 8) / S); b <= Math.floor((Math.max(q[1], q[3]) + 8) / S); b++) { const k = `${a}_${b}`; if (!cells.has(k)) cells.set(k, []); cells.get(k)!.push(q); } }
  return (x, z) => { let m = 8; for (const [a, b, d, e, w] of cells.get(`${Math.floor(x / S)}_${Math.floor(z / S)}`) ?? []) { const X = d - a, Z = e - b, t = Math.max(0, Math.min(1, ((x - a) * X + (z - b) * Z) / (X * X + Z * Z || 1))); m = Math.min(m, Math.hypot(x - a - X * t, z - b - Z * t) - w); } return m; };
}
/** Where the benches stand: as in the survey, but moved off the paths, with which way one looks from each. */
export function benches(roads: ChunkData['roads'], clear = clearOf(roads)): { x: number; z: number; dx: number; dz: number }[] {
  const l: { x: number; z: number; dx: number; dz: number }[] = [];
  for (let i = 0; i < BENCHES.length; i += 3) { const a = (BENCHES[i + 2] / 32) * Math.PI * 2, fx = Math.cos(a), fz = Math.sin(a); let k = 0; const at = (t: number): Spot => [BENCHES[i] - fx * t, BENCHES[i + 1] - fz * t]; while (k < 2 && clear(...at(k)) < 0.45) k += 0.25; if (clear(...at(k)) < 0.4) continue; const [x, z] = at(k); l.push({ x, z, dx: fz, dz: -fx }); }
  return l;
}
/** Where the lamps stand that are not the bridge's own. */
export function posts(roads: ChunkData['roads'], clear = clearOf(roads)): Spot[] { const l: Spot[] = []; for (let i = 0; i < LAMPS.length; i += 2) if (!onBridge(...local(LAMPS[i], LAMPS[i + 1]), 1) && clear(LAMPS[i], LAMPS[i + 1]) > 0.2) l.push([LAMPS[i], LAMPS[i + 1]]); return l; }

/** What lies about the park beside its axis. */
export function* sides(w: Works, to: Set, g: Ground, roads: ChunkData['roads']): Generator<void> {
  yield* farm(w, to, g); yield; pavilion(w, to, g); yield; castle(w, g); yield; yield* baths(w, g); yield; yield* stadium(w, to, g); yield; yield* tennis(w, g); yield; planks(w, g);
  house(w, to, CAFE, g, WHITE, SLATE); house(w, to, SHED, g, WHITE, SLATE); yield;
  const f = frame(CAFE); for (let k = 0; k < 8; k++) { const [x, z] = spot(f, 1 + (k % 4) * 3.4, k < 4 ? 11.2 : 14.4); table(w.metal, x, z, g(x, z), f.ux, f.uz, k % 2 ? RED : LINE); } yield;
  const y = standing(g), clear = clearOf(roads); yield; const seats = benches(roads, clear); yield; let n = 0; for (const b of seats) { w.seats.push(b.x, y(b.x, b.z), b.z, b.dx, b.dz, 1); solid(w.hard, b.x, b.z, b.dx, b.dz, 1.8, 0.5, y(b.x, b.z) - 0.3, y(b.x, b.z) + 0.9); if (++n % 40 === 0) yield; }
  const lights = posts(roads, clear); yield; for (const [x, z] of lights) { if (++n % 20 === 0) yield; const h = y(x, z); w.posts.push(x, h, z, 1, 0, 1); lathe(w.glow, x, z, [[0.09, h + 4], [0.25, h + 4.22], [0.22, h + 4.5], [0, h + 4.62]], GLASS, 7); lamps.add(x, h + 4.1, z); solid(w.hard, x, z, 1, 0, 0.24, 0.24, h - 0.3, h + 4); }
}
