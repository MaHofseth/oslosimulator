import { lamps } from '../../../shade/lamps';
import type { Deck } from '../../decks';
import { out as beside } from '../../decks';
import { drawDeck, type Works as Steel } from '../../decks/model';
import { rgb } from '../../mesh';
import { Boards, name, roundel } from '../../metro/furniture';
import { line, track as rail } from '../../metro/track';
import { Works, type Plan } from '../karljohan/kit';
import { face, walls as sides } from '../../jernbanetorget/kit';
import { GLASS as PANE } from '../karljohansgate/textures';
import { railY, type Height } from './ground';
import { BACK, EDGE, END, FROM, KERB, STATION, STEPS, STONES, TO, TUNNEL, at, floor, rails, track, yard } from './plan';

/*
 * The underground station behind Majorstuhuset, in its own frame: u is metres along the tracks from the portals, v to the left of the
 * middle, so that v is -d (see plan.ts). Platforms, portals and walls are of concrete, the roofs of red painted steel.
 */
const CONCRETE = '#b5b1a8', DARK = '#8f8b83', RED = '#9c3527', WHITE = '#e9e9e5', GREEN = '#2f5a48', IRON = '#34383a', STEEL = '#9aa0a2', WOOD = '#9b7450', SEDUM = '#8b9a5b', BRICK = '#a5523f', SLATE = '#45474a', PANEL = '#f2efe6';
/** Where its frame stands in the world. */
export const FRAME = { x: STATION.x, z: STATION.z, turn: Math.atan2(STATION.nx, STATION.nz) };

/** The shapes of the station, with boxes written as [s, d]. */
export class Yard extends Works {
  constructor(readonly land: Height) { super(); }
  /** Height of the ground, but just inside a wall if `by` leads there. */
  g(s: number, d: number): number { return yard(s, d, this.land(...at(s, d))); }
  street(s: number, d: number): number { return this.land(...at(s, d)) + KERB; }
  cube(s0: number, d0: number, s1: number, d1: number, y0: number, y1: number, css: string, k = 1): void { this.box('stone', [Math.min(s0, s1), -Math.max(d0, d1), Math.max(s0, s1), -Math.min(d0, d1)], y0, y1, css, k); }
  /** The same along the tracks, with its top and underside following two lines. */
  beam(s0: number, s1: number, d0: number, d1: number, low: (s: number) => number, high: (s: number) => number, css: string, step = 8, layer: 'stone' | 'top' = 'stone', k = 1): void {
    const n = Math.max(1, Math.ceil((s1 - s0) / step)), q = (i: number, d: number, y: (s: number) => number): [number, number, number] => { const s = s0 + ((s1 - s0) * i) / n; return [s, y(s), -d]; };
    for (let i = 0; i < n; i++) {
      const j = i + 1, t = [0, 0, (s1 - s0) / n / 4, (d1 - d0) / 4] as const;
      this.quad(layer, q(i, d1, high), q(j, d1, high), q(j, d0, high), q(i, d0, high), css, t, k);
      this.quad('stone', q(i, d0, low), q(j, d0, low), q(j, d1, low), q(i, d1, low), css, t, k * 0.7);
      this.quad('stone', q(i, d1, low), q(j, d1, low), q(j, d1, high), q(i, d1, high), css, t, k); this.quad('stone', q(j, d0, low), q(i, d0, low), q(i, d0, high), q(j, d0, high), css, t, k);
    }
    const a = s0, b = s1; this.quad('stone', [a, low(a), -d0], [a, low(a), -d1], [a, high(a), -d1], [a, high(a), -d0], css, [0, 0, 1, 1], k); this.quad('stone', [b, low(b), -d1], [b, low(b), -d0], [b, high(b), -d0], [b, high(b), -d1], css, [0, 0, 1, 1], k);
  }
  /** Posts and bars along a line of [s, d], standing on `y`. */
  fence(p: readonly (readonly [s: number, d: number])[], y: (s: number, d: number) => number, high: number, css: string, gap = 0.16): void {
    for (let i = 1; i < p.length; i++) {
      const [a, b] = p[i - 1], [c, e] = p[i], l = Math.hypot(c - a, e - b), n = Math.max(1, Math.round(l / 2)), q = (t: number, up: number): [number, number, number] => { const s = a + (c - a) * t, d = b + (e - b) * t; return [s, y(s, d) + up, -d]; };
      for (let k = 0; k < n; k++) {
        this.rod(q(k / n, -0.1), q(k / n, high + 0.04), 0.03, css); for (const up of [high, 0.14]) this.rod(q(k / n, up), q((k + 1) / n, up), 0.022, css);
        const m = Math.max(1, Math.round(l / n / gap)); for (let j = 1; j < m; j++) { const t = (k + j / m) / n, [u, y0, v] = q(t, 0.14), [, y1] = q(t, high), f = face([u - ((c - a) / l) * 0.008, v + ((e - b) / l) * 0.008], [u + ((c - a) / l) * 0.008, v - ((e - b) / l) * 0.008]); this.panel('stone', f, 0, f.len, y0, y1, 0, css); this.panel('stone', { ...f, u: f.u + f.du * f.len, v: f.v + f.dv * f.len, du: -f.du, dv: -f.dv }, 0, f.len, y0, y1, 0, css); }
      }
      this.rod(q(1, -0.1), q(1, high + 0.04), 0.03, css);
      this.stop(a, b, c, e, Math.min(y(a, b), y(c, e)) - 1, Math.max(y(a, b), y(c, e)) + high);
    }
  }
  /** A thin wall for whoever runs into it. */
  stop(s0: number, d0: number, s1: number, d1: number, y0: number, y1: number, half = 0.06): void { const l = Math.hypot(s1 - s0, d1 - d0) || 1, x = ((s1 - s0) / l) * half, z = ((d1 - d0) / l) * half, p: Plan = [[s0 - x + z, -(d0 - z - x)], [s0 - x - z, -(d0 - z + x)], [s1 + x - z, -(d1 + z + x)], [s1 + x + z, -(d1 + z - x)]]; this.prism(p, y0, y1); }
}

/** The two roofs over each platform, as [from, till, from the edge, to the back]. The middle of the western one is wider. */
export const ROOFS: readonly (readonly [s0: number, s1: number, d0: number, d1: number])[] = [[46, 80.6, -14.2, -9], [96.3, 154.9, -14.3, -9], [102, 131.2, -15.6, -14.3], [46.1, 154.8, 10.5, 14.6]];
const UP = 3.15, THICK = 0.34;

/** Walls, portals and stairs. */
export function walls(b: Yard): void {
  const bed = (s: number): number => rails(s) - STONES - 0.1;
  // The portals under Majorstuhuset, and the tunnel behind them under the square as far as the map's own begins (TUNNEL): low, its roof
  // just under the square, but high enough for a train (3.9 m over the rails at the portal), and its walls clear of its sides.
  const top = floor(0), west = EDGE.west - 0.35, east = EDGE.east + 0.35, sill = rails(0) - 0.3, lid = top - 0.08, jamb = EDGE.west - 0.12;
  b.cube(-0.5, west, 0, jamb, sill, top + 0.5, CONCRETE); b.cube(-0.5, 6, 0, east, sill, top + 0.5, CONCRETE); b.cube(-0.5, -0.6, 0, 0.9, sill, lid, CONCRETE); b.cube(-0.5, jamb, 0, 6, lid, top + 0.5, CONCRETE); b.cube(-0.6, west, 0.06, east, top + 0.5, top + 0.62, DARK);
  b.cube(TUNNEL.s, jamb, -0.5, 6.45, lid - 0.04, lid + 0.05, '#3a3836', 0.7); // CLEAN2: no lower than the portal, as the rails rise to it
  for (const d of [jamb - 0.15, 6.3]) b.beam(TUNNEL.s, -0.5, d, d + 0.15, (s) => rails(s) - 0.6, () => lid, '#4a4744', 8, 'stone', 0.6); // its walls down to its floor; the track out of town bends away from the middle
  // Where it meets the map's tunnel, higher and with its walls at other places: a frame closes what lies between the two.
  const [l, r] = TUNNEL.walls, edge = TUNNEL.s;
  b.cube(edge - 0.3, jamb - 0.15, edge, r + 0.2, lid - 0.1, TUNNEL.roof, '#3a3836', 0.7); b.cube(edge - 0.3, jamb - 0.15, edge, l + 0.1, rails(edge) - 0.6, TUNNEL.roof, '#4a4744', 0.6); b.cube(edge - 0.3, 6.3, edge, r + 0.2, rails(edge) - 0.6, TUNNEL.roof, '#4a4744', 0.6);
  b.beam(TUNNEL.s - 0.3, 0, jamb - 0.15, 6.45, (s) => rails(s) - 0.6, (s) => rails(s) - 0.21, '#5f5a52', 8); // its floor
  b.stop(-0.3, west, -0.3, east, lid, top + 1.3); b.fence([[-0.25, west], [-0.25, east]], () => top + 0.6, 0.9, RED);
  // The open cutting between them and the platforms, its western wall a little back from the edge of the platform, clear of the trains.
  for (const [d0, d1] of [[west, jamb], [EDGE.east, east]]) { b.beam(0, FROM, d0, d1, bed, (s) => floor(s) + 0.35, CONCRETE, 4); const d = (d0 + d1) / 2; b.fence([[0, d], [12, d], [24, d], [FROM, d]], (s) => floor(s) + 0.35, 0.95, RED); }
  // The sides of the platforms, set back a little under their edges.
  b.beam(FROM, TO, EDGE.west - 0.3, EDGE.west - 0.06, bed, (s) => floor(s) - 0.03, DARK, 24); b.beam(FROM, TO, EDGE.east + 0.06, EDGE.east + 0.3, bed, (s) => floor(s) - 0.03, DARK, 24);
  for (const [d, e] of [[EDGE.west - 0.3, EDGE.west], [EDGE.east, EDGE.east + 0.3]]) b.beam(FROM, TO, d, e, (s) => floor(s) - 0.2, (s) => floor(s) - 0.012, CONCRETE, 24);
  for (const [d, e] of [[-9.7, EDGE.west - 0.06], [EDGE.east + 0.06, 10.6]]) b.beam(TO - 0.02, TO + 0.3, d, e, bed, (s) => floor(s) - 0.02, DARK, 1);
  // The wall up to Slemdalsveien behind the platform, with the steps in it.
  const high = (s: number): number => b.street(s, BACK.east + 0.2) + 0.16, low = (s: number): number => floor(s) - 0.3;
  for (const [s0, s1] of [[24, STEPS.s0], [STEPS.s1, TO + 0.5]]) { b.beam(s0, s1, BACK.east - 0.02, BACK.east + 0.28, low, high, CONCRETE, 5); const p: [number, number][] = []; const n = Math.ceil((s1 - s0) / 12); for (let i = 0; i <= n; i++) p.push([s0 + ((s1 - s0) * i) / n, BACK.east + 0.13]); b.fence(p.filter(([s]) => s < 119 || s > 156.2), high, 1, GREEN); b.stop(s0, BACK.east + 0.13, s1, BACK.east + 0.13, low(s0) - 1, high(s1) + 0.3, 0.14); }
  const n = 8, y0 = floor(STEPS.s0 + 1.3), y1 = b.street((STEPS.s0 + STEPS.s1) / 2, STEPS.d1), deep = (STEPS.d1 - STEPS.d0) / n;
  for (let i = 0; i < n; i++) { const y = y0 + ((y1 - y0) * (i + 1)) / n, d = STEPS.d0 + i * deep; b.cube(STEPS.s0, d, STEPS.s1, STEPS.d1 + 0.01, y0 - 0.4, y, '#c9c5bb'); b.cube(STEPS.s0, d - 0.01, STEPS.s1, d + 0.04, y - 0.03, y + 0.003, '#f1efe8'); }
  for (const s of [STEPS.s0 - 0.14, STEPS.s1]) { b.cube(s, STEPS.d0, s + 0.14, STEPS.d1, y0 - 0.3, y1 + 0.12, CONCRETE); for (const f of [0, 0.9]) b.rod([s + 0.07, y0 + 0.95 + f * (y1 - y0), -(STEPS.d0 + f * 2.2)], [s + 0.07, y0 + (f ? y1 - y0 : 0) - 0.2, -(STEPS.d0 + f * 2.2)], 0.03, GREEN); b.rod([s + 0.07, y0 + 0.95, -STEPS.d0], [s + 0.07, y1 + 0.95, -STEPS.d1], 0.03, GREEN); b.stop(s + 0.07, STEPS.d0, s + 0.07, STEPS.d1, y0 - 1, y1 + 1); }
}

/** Roofs, lamps, benches and all that stands under them. */
export function roofs(b: Yard, fine: boolean): void {
  for (const [s0, s1, d0, d1] of ROOFS) {
    const y = (s: number): number => floor(s) + UP, m = (s0 + s1) / 2, wing = d1 === -14.3;
    b.beam(s0 + 0.25, s1 - 0.25, d0 + 0.2, d1 - 0.2, (s) => y(s) + THICK - 0.06, (s) => y(s) + THICK + 0.05, SEDUM, 16, 'top');
    for (const d of wing ? [d0] : [d0, d1 - 0.16]) b.beam(s0, s1, d, d + 0.16, y, (s) => y(s) + THICK + 0.1, RED, 16);
    for (const s of [s0, s1 - 0.16]) b.cube(s, d0, s + 0.16, d1, y(s), y(s) + THICK + 0.1, RED);
    b.beam(s0 + 0.16, s1 - 0.16, d0 + 0.16, d1 - 0.16, (s) => y(s) + 0.1, (s) => y(s) + 0.2, PANEL, 16);
    if (wing) continue;
    const posts = Math.round((s1 - s0) / 7.2), back = d0 < 0 ? d0 + 0.9 : d1 - 0.75, edge = d0 < 0 ? d1 - 1.1 : d0 + 1.1;
    for (let i = 0; i <= posts; i++) {
      const s = s0 + 1 + ((s1 - s0 - 2) * i) / posts, y0 = floor(s);
      for (const d of [back, edge]) { b.cube(s - 0.08, d - 0.08, s + 0.08, d + 0.08, y0, y0 + UP + 0.1, RED); b.block([s - 0.12, -d - 0.12, s + 0.12, -d + 0.12], y0 - 0.5, y0 + UP); }
      b.cube(s - 0.07, d0 + 0.16, s + 0.07, d1 - 0.16, y0 + UP - 0.14, y0 + UP + 0.1, RED);
      if (fine) { b.rod([s, y0 + UP - 0.7, -edge], [s + 0.7, y0 + UP, -edge], 0.035, RED); b.rod([s, y0 + UP - 0.7, -edge], [s - 0.7, y0 + UP, -edge], 0.035, RED); }
      if (i === posts) continue;
      const mid = s + 3.5, l = (d0 + d1) / 2; b.cube(mid - 1.2, l - 0.09, mid + 1.2, l + 0.09, floor(mid) + UP + 0.02, floor(mid) + UP + 0.1, '#fffbe8', 1.3);
      if (i % 2 === 0) { const [x, z] = at(mid, l); lamps.add(x, floor(mid) + UP - 0.1, z, { power: 0.8, reach: 1.5 }); }
    }
    for (let i = 0; i < posts; i++) { // glass against the wind and a bench before it, in every other bay
      if (i % 3 === 2 || (s0 > 90 && i === 1)) continue;
      const s = s0 + 1 + ((s1 - s0 - 2) * i) / posts, e = s + (s1 - s0 - 2) / posts, y0 = floor(m) + (s - m) * 0.0124, f = face([s + 0.2, -back], [e - 0.2, -back]), g = face([e - 0.2, -back], [s + 0.2, -back]);
      for (const w of [f, g]) b.panel('glass', w, 0, w.len, y0 + 0.35, y0 + 2.3, 0.01, '#ffffff', 1, PANE.slab); b.cube(s + 0.2, back - 0.03, e - 0.2, back + 0.03, y0 + 2.3, y0 + 2.36, RED); b.cube(s + 0.2, back - 0.03, e - 0.2, back + 0.03, y0 + 0.28, y0 + 0.35, RED); b.stop(s, back, e, back, y0 - 0.5, y0 + 2.3);
      const c = (s + e) / 2, d = back + (d0 < 0 ? 0.55 : -0.55); b.cube(c - 1.1, d - 0.22, c + 1.1, d + 0.22, y0 + 0.43, y0 + 0.48, WOOD); for (const k of [-0.8, 0.8]) b.cube(c + k - 0.04, d - 0.18, c + k + 0.04, d + 0.18, y0 - 0.05, y0 + 0.43, IRON); b.block([c - 1.1, -d - 0.22, c + 1.1, -d + 0.22], y0 - 0.5, y0 + 0.48);
    }
    // Machines for tickets, a board with the trains, and bins.
    const s = s0 + (s1 - s0) * 0.22, d = d0 < 0 ? d0 + 1.2 : d1 - 1, y0 = floor(s); for (const o of [0, 1.1]) { b.cube(s + o, d - 0.3, s + o + 0.75, d + 0.3, y0, y0 + 1.75, '#2f6f9e'); b.cube(s + o + 0.12, d - 0.32, s + o + 0.63, d + 0.32, y0 + 1.05, y0 + 1.45, '#101a24'); b.block([s + o, -d - 0.3, s + o + 0.75, -d + 0.3], y0 - 0.5, y0 + 1.75); }
    for (const k of [0.4, 0.8]) { const q = s0 + (s1 - s0) * k, y = floor(q), l = (d0 + d1) / 2; b.cube(q - 0.06, l - 0.75, q + 0.06, l + 0.75, y + UP - 0.62, y + UP - 0.1, '#15181b'); for (const f of [-1, 1]) b.cube(q + f * 0.065 - 0.005, l - 0.66, q + f * 0.065 + 0.005, l + 0.66, y + UP - 0.5, y + UP - 0.22, '#f0b431', 1.2); b.lathe('stone', [q + 3, -(d0 < 0 ? d0 + 1.7 : d1 - 1.6)], [[0.23, floor(q + 3)], [0.23, floor(q + 3) + 0.85], [0.17, floor(q + 3) + 0.9], [0, floor(q + 3) + 0.9]], STEEL, 8); }
  }
  // The white fence between the tracks.
  for (let s = FROM + 1; s < TO - 1; s += 4) { const e = Math.min(TO - 1, s + 4), y = (q: number): number => rails(q) - STONES; b.beam(s + 0.08, e, 0.13, 0.17, (q) => y(q) + 0.55, (q) => y(q) + 1.75, WHITE, 8, 'stone', 0.95); b.cube(s, 0.09, s + 0.08, 0.21, y(s), y(s) + 1.85, STEEL); if (fine) for (const q of [0.35, 0.75]) b.beam(s + 0.1, e - 0.02, 0.125, 0.175, (p) => y(p) + 0.55 + q * 1.2, (p) => y(p) + 0.6 + q * 1.2, '#b9bab7', 8); }
}

/** The shops in the long low house between the platform and Slemdalsveien, the hall for old trams, and the sheds. */
export function houses(b: Yard): void {
  const shop = (s0: number, s1: number, d0: number, d1: number, high: number, css: string, signs: string): void => {
    const y = Math.min(b.street(s0, d1), b.street(s1, d1)), top = Math.max(b.street(s0, d1), b.street(s1, d1)) + high, walls = sides([[s0, -d1], [s1, -d1], [s1, -d0], [s0, -d0]]);
    for (const [i, f] of walls.entries()) {
      const n = Math.max(1, Math.round(f.len / 3.4)), w = f.len / n; b.panel('yellow', f, 0, f.len, top - 0.75, top, 0, css); b.panel('stone', f, 0, f.len, y - 1.2, y + 0.3, 0.02, DARK);
      for (let k = 0; k < n; k++) { b.panel('glass', f, k * w + 0.16, (k + 1) * w - 0.16, y + 0.3, top - 0.75, -0.05, '#ffffff', 1, i !== 2 ? [PANE.cafe, PANE.books, PANE.slab][(k + i) % 3] : PANE.blind); }
      for (let k = 0; k <= n; k++) b.slab('stone', f, Math.max(0, k * w - 0.16), Math.min(f.len, k * w + 0.16), y - 0.2, top - 0.7, -0.08, 0.03, css, 0.9, false);
      if (!i) b.slab('stone', f, 0.3, f.len - 0.3, top - 0.68, top - 0.18, 0, 0.12, signs);
    }
    b.beam(s0 - 0.35, s1 + 0.35, d0 - 0.1, d1 + 0.7, () => top, () => top + 0.22, RED, 40, 'top'); b.block([s0, -d1, s1, -d0], y - 2, top + 0.2);
  };
  shop(119.4, 128.9, 15.15, 19, 3.3, WHITE, '#1d4f8c'); shop(129.1, 155.8, 15.15, 19, 3.3, WHITE, '#2a6b46');
  // Vognhall 3, the museum of old trams, in red brick under a flat dark gable.
  const y = b.street(150, -20), s0 = 111.2, s1 = 185.8, d0 = -33.9, d1 = -18.9, wallTop = y + 6.2, ridge = y + 8.6;
  for (const [i, f] of sides([[s0, -d1], [s1, -d1], [s1, -d0], [s0, -d0]]).entries()) {
    if (i % 2) { // the ends, with the gates at the far one
      b.wall('brick', f, 0, f.len, y - 1.6, wallTop, BRICK, [2.1, 5.6, 9.2, 12.8].map((x) => ({ x, w: 2.9, y0: y + (i === 1 ? -0.1 : 1.2), y1: y + 4.7, depth: 0.3, fill: i === 1 ? PANE.oak : PANE.stairs })));
      b.shape('brick', f, [[0, wallTop], [f.len, wallTop], [f.len / 2, ridge]], 0, BRICK); b.slab('stone', f, f.len / 2 - 0.9, f.len / 2 + 0.9, wallTop + 0.3, wallTop + 1.3, 0, 0.06, '#d9d4c8'); continue;
    }
    const n = 15, w = f.len / n; b.wall('brick', f, 0, f.len, y - 1.6, wallTop, BRICK, Array.from({ length: n }, (_, k) => ({ x: (k + 0.5) * w, w: 2.6, y0: y + 1.5, y1: y + 4.9, depth: 0.22, fill: PANE.stairs })));
    for (let k = 0; k <= n; k++) b.slab('brick', f, Math.max(0, k * w - 0.3), Math.min(f.len, k * w + 0.3), y - 1.6, wallTop - 0.2, 0, 0.16, BRICK, 0.93, false); b.slab('stone', f, -0.3, f.len + 0.3, wallTop, wallTop + 0.22, -0.1, 0.45, SLATE);
  }
  b.saddle([s0 - 0.35, -d1 - 0.5, s1 + 0.35, -d0 + 0.5], wallTop + 0.2, ridge + 0.25, 'u', SLATE); for (let s = 122; s < 180; s += 14) b.cube(s, -27.4, s + 5, -25.4, ridge - 0.4, ridge + 0.75, '#5a5d60'); b.block([s0, -d1, s1, -d0], y - 2, ridge);
  // The flat red shop beside the bicycles.
  const g = b.street(74, -38), P: Plan = [[67, 50.6], [67, 47], [71, 46.9], [70.8, 37.5], [80.6, 37.2], [80.7, 39.2], [82.8, 39.2], [82.8, 47.5], [81, 47.6], [81, 50.6]];
  for (const f of sides(P)) { const n = Math.round(f.len / 2.6); b.wall('brick', f, 0, f.len, g - 1.5, g + 4.6, BRICK, f.len > 5 ? Array.from({ length: n }, (_, k) => ({ x: ((k + 0.5) * f.len) / n, w: 1.9, y0: g + 0.5, y1: g + 3.3, depth: 0.16, fill: k % 2 ? PANE.books : PANE.cafe })) : []); }
  b.cap(P, g + 4.6, SLATE); b.belt(P, g + 4.5, g + 4.85, 0.14, '#3b3d3f'); b.prism(P, g - 2, g + 4.8);
}

/** Tracks and the footbridge, in world coordinates. */
export function tracks(land: Height): Deck[] { return [0, 1].map((n) => { const s: number[] = []; for (let q = -40; q < END; q += 8) s.push(q); s.push(END); return line(`Majorstuen ${n}`, s.map((q) => [...at(q, track(n as 0 | 1, q)), railY(q, n as 0 | 1, land)])); }); }
export function lay(to: Steel, decks: readonly Deck[]): void { decks.forEach((d, n) => rail(to, d, { third: (s) => (s - 40 > FROM - 3 && s - 40 < TO + 3 ? (n ? -1 : 1) : n ? 1 : -1), bank: 0, half: 0.1 })); }

/** The bridge and its stairs, with treads on the two that are steep. */
export function bridge(to: Steel, decks: readonly Deck[], ground: Height): void {
  const tread = rgb('#b4b1aa'), nose = rgb('#e9e7df');
  for (const d of decks) {
    drawDeck(to, d, ground); if (!/stairs/.test(d.plan.name)) continue;
    const n = Math.round((d.length - 3) / 0.62);
    for (let i = 0; i < n; i++) { const q = d.at(1.6 + i * 0.62), [x, y, z] = beside(q, 0); to.stone.box(x, y - 0.1, z, q.dx, q.dz, 2.16, 0.17, 0.34, tread); to.paint.box(x - q.dx * 0.17, y + 0.05, z - q.dz * 0.17, q.dx, q.dz, 2.16, 0.025, 0.05, nose); }
  }
}

/** Signs with the name of the station and the round T. */
export function signs(to: Steel, platforms: readonly Deck[]): Boards {
  const b = new Boards(['Majorstuen', 'T'], STATION.x, STATION.z);
  platforms.forEach((d, i) => { const side = i ? 1 : -1; for (const s of [26, 62, 98]) name(to, b, 'Majorstuen', d.at(s), side * 4.2); roundel(to, b, d.at(4), side * 5.4); });
  return b;
}
/** The middle of the edge zone of each platform, for signs and for people waiting. */
export const platforms = (): Deck[] => ([EDGE.west, EDGE.east] as const).map((d, i) => line(`platform ${i}`, [FROM, 80, 120, TO].map((s) => [...at(s, d), floor(s)])));
