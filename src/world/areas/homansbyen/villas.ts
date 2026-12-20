import type { Cell, Face, Point, Spot } from '../../landmarks/builder';
import { grow, walls } from '../../jernbanetorget/kit';
import { PLAIN, face, type Hole, type Plan, type Works } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import { bays, layerOf, shelf, surround, type Built, type Town, type Wall } from '../lokka/houses';
import { TOWN, openings, type Home } from '../sentrum/fronts';
import { DECAL } from '../sentrum/textures';
import { MAIN, street } from './line';
import { SIGN, type Name } from './textures';

/** A part of a villa that stands out from its front, with a roof of its own. Places are shares of the front, as for all that follows. */
export interface Wing {
  t: number; w: number; out: number;
  /** A letter for every floor from the ground up, as in sentrum/fronts.ts, and one for the gable: o a round window, a one with a round head, s a plain one, - none. */
  rows: string;
  /** Gable: pointed, with steps, a low one, or a flat top. How high, and how far its walls go over the eaves before it starts. */
  kind: 'point' | 'step' | 'low' | 'flat'; high: number; over?: number;
  /** How far back its roof goes, its colour, and small pinnacles on its corners. */
  deep?: number; css?: string; slate?: string; pins?: boolean; door?: string;
}
/** Iron or walled balconies over each other: from floor `from` up to `to`, the first over the ground being 0. */
export interface Deck { t: number; w: number; from?: number; to?: number; out?: number; /** Colour of the walls round it; iron bars if left out. */ css?: string; round?: boolean }
/** A porch or veranda: so many floors of posts, of glass between them, or of arches. A railing on top if `rail`. */
export interface Porch { t: number; w: number; out: number; floors: number; css: string; kind: 'posts' | 'glass' | 'arches'; rail?: boolean; lid?: string }
/** Tower from the ground up: radius, height over the eaves, height and colour of its spire, and how many sides. */
export interface Tower { t: number; r: number; over: number; spire: number; css: string; sides: number; wall?: string }

/** A house in Josefines gate or Thereses gate: one like those in the centre, and what the villas have besides. */
export interface Villa extends Omit<Home, 'names'> {
  names?: [Name, number][];
  /** Plinth with small windows, how high and its colour. The ground floor is over it, with windows as by the letter `low`. */
  cellar?: [high: number, css: string]; low?: string;
  /** Front door: how far along, and its colour. With steps up to it. */
  door?: [t: number, css: string];
  wings?: Wing[]; decks?: Deck[]; porches?: Porch[]; towers?: Tower[];
  /** Low gable over the middle of the front: how far along, half its width, how high. */
  pediment?: [t: number, half: number, high: number];
  /** Battlements on top. */
  teeth?: boolean;
}
const IRON = '#25292b', STEP = '#8d8b86', glass = (h: Villa): Cell => GLASS[h.pane ?? 'white'];

/** Where the ground floor of a villa is: over the highest ground at its walls, so that downhill it stands on a tall cellar. */
const ground = (h: Villa, base: number): number => base - (h.shop ?? 4.4) + (h.cellar?.[0] ?? 0.45);

/** The ground floor of a villa, over its plinth. Everything else is as in the centre. */
function foot(b: Works, h: Villa, w: Wall, base: number, at: Built, fine: boolean): boolean {
  if (!h.cellar) return TOWN.foot!(b, h as unknown as Home, w, base, at, fine);
  const { f } = w, css = h.cellar[1], low = Math.min(w.y0, w.y1) - 0.8, g = Math.max(w.y0, w.y1), y = ground(h, base), high = y - g, layer = layerOf(h), n = bays(h, f.len), bay = (f.len - 0.7) / n, wall = h.front ?? h.css, door = w === at.main && h.door ? h.door[0] * f.len : -9;
  b.bar(f, 0, f.len, low, y, 0, 0.09, css);
  const holes = f.len < 1.6 ? [] : openings(h.low ?? 's', n, bay, y, base - y).filter((o) => Math.abs(o.x - door) > 1.2).map((o): Hole => ({ ...o, fill: glass(h) }));
  if (!fine) { b.panel(layer, f, 0, f.len, y, base, 0, wall); for (const o of holes) b.panel('glass', f, o.x - o.w / 2, o.x + o.w / 2, o.y0, o.y1, 0.03, '#ffffff', 0.92, o.fill as Cell); return true; }
  b.pierce(layer, f, 0, f.len, y, base, wall, holes);
  frames(b, f, holes, h.trim);
  if (high > 0.9 && f.len > 2.4) for (let i = 0; i < n; i++) { const x = 0.35 + (i + 0.5) * bay; if (Math.abs(x - door) < 1.4) continue; if (high > 2) b.panel('glass', f, x - 0.5, x + 0.5, g + 0.9, y - 0.4, 0.11, '#ffffff', 0.85, glass(h)); else b.panel('glass', f, x - 0.4, x + 0.4, g + 0.3, y - 0.22, 0.11, '#ffffff', 0.75, GLASS.loft); }
  if (h.door && w === at.main) entry(b, f, door, w.y0 + ((w.y1 - w.y0) * door) / f.len, y, h.door[1], h.trim, 0.09);
  return true;
}
/** Mouldings round the openings of a floor, whatever their heads. */
function frames(b: Works, f: Face, holes: Hole[], css: string): void {
  for (const o of holes) if (o.rise) { shelf(b, f, o.x - o.w / 2 - 0.12, o.x + o.w / 2 + 0.12, o.y0, 0.12, css); b.hood('stone', f, o, 0.16, 0.06, css, o.y0); } else if (o.w < 1) { shelf(b, f, o.x - o.w / 2 - 0.1, o.x + o.w / 2 + 0.1, o.y0, 0.12, css); b.panel('stone', f, o.x - o.w / 2 - 0.1, o.x + o.w / 2 + 0.1, o.y1, o.y1 + 0.18, 0.06, css, 1, PLAIN); } else surround(b, f, o, css, 0);
}
/** A door with a small roof, and the steps up to it. `g` is the ground and `y` the floor, or the cellar is entered where that is far up. */
function entry(b: Works, f: Face, x: number, g: number, y: number, css: string, trim: string, out: number): void {
  if (y - g > 2) y = g + 0.34;
  b.bar(f, x - 0.95, x + 0.95, g - 0.6, y + 2.75, out - 0.05, out + 0.06, trim); b.panel('glass', f, x - 0.68, x + 0.68, y, y + 2.5, out + 0.09, '#ffffff', 1, GLASS.oak);
  b.bar(f, x - 0.68, x + 0.68, y - 0.06, y, out, out + 0.1, css); b.bar(f, x - 1.2, x + 1.2, y + 2.85, y + 3.02, 0, out + 0.75, trim);
  const n = Math.max(1, Math.round((y - g) / 0.17)), run = n * 0.3 + 0.5;
  b.steps(f, x - 1.05, x + 1.05, g, y, 0, out + run, STEP);
}

/** One part that stands out, from the ground to its gable. */
function wing(b: Works, h: Villa, { main: { f, y0, y1 }, base, top }: Built, q: Wing, fine: boolean): void {
  const x = Math.max(q.w / 2, Math.min(f.len - q.w / 2, q.t * f.len)), p = (u: number, o: number): [number, number] => { const s = b.at(f, x + u, 0, o); return [s[0], s[2]]; }, half = q.w / 2, css = q.css ?? h.css, layer = layerOf(h), storey = h.storey ?? 3.6, low = Math.min(y0, y1) - 0.8, g = Math.max(y0, y1), eave = top + (q.over ?? 0) + 0.2;
  const front = face(p(-half, q.out), p(half, q.out)), sides = [face(p(-half, -0.2), p(-half, q.out)), face(p(half, q.out), p(half, -0.2))], plinth = ground(h, base) - g, n = Math.max(1, Math.round(q.w / 3)), bay = (q.w - 0.7) / n, door = q.door ? n >> 1 : -1;
  b.bar(front, 0, q.w, low, g + plinth, -q.out - 0.1, 0.09, h.cellar?.[1] ?? STEP); b.prism([p(-half, -0.2), p(-half, q.out), p(half, q.out), p(half, -0.2)], low - 1, eave);
  for (const s of sides) b.panel(layer, s, 0, s.len, g + plinth, eave, 0, css, 0.93);
  for (let k = 0; k <= h.floors; k++) {
    const y = k ? base + (k - 1) * storey : g + plinth, end = k === h.floors ? eave : base + k * storey, kind = q.rows[Math.min(k, q.rows.length - 2)], tall = (k === h.floors ? top : end) - y;
    const holes = kind === '-' ? [] : openings(kind, n, bay, y, tall).filter((_, i) => k || i !== door || q.rows[0] !== 's' && q.rows[0] !== 'a').map((o): Hole => ({ ...o, fill: glass(h) }));
    if (fine) { b.pierce(layer, front, 0, q.w, y, end, css, holes); frames(b, front, holes, h.trim); } else { b.panel(layer, front, 0, q.w, y, end, 0, css); for (const o of holes) b.panel('glass', front, o.x - o.w / 2, o.x + o.w / 2, o.y0, o.y1 - (o.rise ?? 0) * 0.3, 0.03, '#ffffff', 0.92, o.fill as Cell); }
    if (fine && k) b.bar(front, 0, q.w, y - 0.1, y + 0.1, 0, 0.1, h.trim);
    if (fine && q.out > 1.4 && k) for (const s of sides) b.panel('glass', s, s.len / 2 - 0.4, s.len / 2 + 0.4, y + 0.9, y + tall - 0.7, 0.03, '#ffffff', 0.85, GLASS.tall);
  }
  if (q.door && fine) entry(b, front, q.w / 2, g, g + plinth, q.door, h.trim, 0.09);
  const deep = q.deep ?? 5, slate = q.slate ?? h.slate ?? '#55585b', at = (u: number, y: number, o: number): Point => b.at(front, half + u, y, o), back = -q.out - deep;
  if (q.over) { for (const s of [-1, 1]) { const c = [at(s * half, top, back), at(s * half, top, 0), at(s * half, eave, 0), at(s * half, eave, back)]; if (s > 0) b.quad(layer, c[1], c[0], c[3], c[2], css, PLAIN, 0.9); else b.quad(layer, c[0], c[1], c[2], c[3], css, PLAIN, 0.9); } b.quad(layer, at(half, top, back), at(-half, top, back), at(-half, eave, back), at(half, eave, back), css, PLAIN, 0.85); }
  if (q.kind === 'flat') { b.bar(front, -0.2, q.w + 0.2, eave - 0.35, eave, back, 0.3, h.trim); b.bar(front, 0.05, q.w - 0.05, eave, eave + q.high, back + 0.1, 0.02, css, 0.96); if (q.slate && fine) b.bar(front, -0.1, q.w + 0.1, eave + q.high, eave + q.high + 0.12, back, 0.12, q.slate); }
  else {
    const ridge = eave + q.high, over = q.kind === 'step' ? -0.3 : 0.32, e = half + (q.kind === 'step' ? -0.1 : 0.35), drop = (q.high * (e - half)) / half, under = q.kind === 'step' ? 0.25 : 0; // the roof comes out over the gable, or lies behind its steps
    b.shape(layer, front, [[0, eave], [q.w, eave], [half, ridge]], 0, css); b.quad(layer, at(half, eave, back), at(-half, eave, back), at(0, ridge, back), at(0, ridge, back), css, PLAIN, 0.85);
    for (const s of [-1, 1]) { const c = [at(s * e, eave - drop, over), at(0, ridge + 0.08 - under, over), at(0, ridge + 0.08 - under, back), at(s * e, eave - drop, back)]; if (s > 0) b.quad('top', c[0], c[3], c[2], c[1], slate, PLAIN); else b.quad('top', c[0], c[1], c[2], c[3], slate, PLAIN); }
    if (q.kind === 'step') { const list: Spot[] = [[1, 0.24], [0.74, 0.48], [0.48, 0.72], [0.24, 1.06]]; for (const [w, t] of list) b.bar(front, half - w * half, half + w * half, eave - 0.1, eave + t * q.high, -0.35, 0.03, css); if (fine) for (const [w, t] of list) for (const s of [-1, 1]) b.bar(front, half + s * w * half - (s > 0 ? 0.5 : 0), half + s * w * half + (s > 0 ? 0 : 0.5), eave + t * q.high, eave + t * q.high + 0.1, -0.4, 0.1, h.trim); }
    else for (const s of [-1, 1]) b.rake('stone', front, s > 0 ? [half, ridge - 0.22] : [half - e, eave - drop - 0.22], s > 0 ? [half + e, eave - drop - 0.22] : [half, ridge - 0.22], 0.26, 0, 0.34, h.trim);
    const top1 = q.rows.at(-1)!, z = eave + q.high * 0.28;
    if (top1 === 'o') { b.shape('stone', front, ring(half, z + 0.35, 0.62), 0.04, h.trim); b.shape('glass', front, ring(half, z + 0.35, 0.46), 0.06, '#5d6b75'); }
    else if (top1 !== '-') { const w = Math.min(1.1, q.w * 0.2), o: Hole = { x: half, w, y0: z - 0.5, y1: Math.min(z + 1.5, ridge - q.high * 0.28), depth: 0.1, rise: w / 2 }; b.panel('glass', front, half - w / 2, half + w / 2, o.y0, o.y1 - 0.12, 0.04, '#ffffff', 1, glass(h)); if (fine) b.hood('stone', front, top1 === 'a' ? o : { ...o, rise: 0.05 }, 0.14, 0.08, h.trim, o.y0); }
    if (q.pins && fine) for (const s of [0, q.w]) { const c = b.at(front, s, 0, 0.1); b.lathe('stone', [c[0], c[2]], [[0.26, eave - 1.2], [0.26, eave + 0.7], [0.36, eave + 0.8], [0.02, eave + 2]], h.trim, 8); }
    if (fine) { const c = at(0, 0, over); b.post(c[0], c[2], ridge, ridge + 0.9, 0.05, IRON, 4); }
  }
}
const ring = (x: number, y: number, r: number): Spot[] => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

/** Balconies: a slab with bars or low walls round it on every floor. */
function deck(b: Works, h: Villa, { main: { f }, base }: Built, { t, w, from = 0, to = h.floors, out = 1.1, css, round }: Deck, fine: boolean): void {
  const x = Math.max(w / 2 + 0.1, Math.min(f.len - w / 2 - 0.1, t * f.len)), a = x - w / 2, c = x + w / 2, p = (u: number, o: number): [number, number] => { const s = b.at(f, u, 0, o); return [s[0], s[2]]; };
  const pts = round ? [p(a, 0), p(a, out * 0.55), p(a + out * 0.45, out), p(c - out * 0.45, out), p(c, out * 0.55), p(c, 0)] : [p(a, 0), p(a, out), p(c, out), p(c, 0)];
  for (let k = from; k < to; k++) {
    const y = base + k * (h.storey ?? 3.6) + 0.08;
    if (css) b.bar(f, a, c, y - 0.2, y, 0, out - 0.02, css, 0.9); else b.bar(f, a, c, y - 0.14, y, 0, out - (round ? out * 0.3 : 0), h.trim);
    for (let i = 1; i < pts.length; i++) { // seen from inside too, or a wall would vanish from above
      const g = face(pts[i - 1], pts[i]);
      if (css) b.bar(g, 0, g.len, y - 0.2, y + 0.95, -0.1, 0, css); else { const n = Math.max(1, Math.round(g.len / 2.2)); for (let j = 0; j < n; j++) b.panel('decal', g, (j * g.len) / n, ((j + 1) * g.len) / n, y, y + 1, 0, '#ffffff', 1, DECAL.bars); if (fine) b.bar(g, 0, g.len, y + 0.98, y + 1.04, -0.05, 0.01, IRON); }
    }
    if (css) b.panel('glass', f, a + 0.3, c - 0.3, y + 0.1, y + 2.35, 0.04, '#ffffff', 1, GLASS.cross);
  }
}

function porch(b: Works, h: Villa, { main: { f, y0, y1 }, base }: Built, q: Porch, fine: boolean): void {
  const x = Math.max(q.w / 2 + 0.1, Math.min(f.len - q.w / 2 - 0.1, q.t * f.len)), a = x - q.w / 2, c = x + q.w / 2, low = Math.min(y0, y1) - 0.8, foot = ground(h, base), storey = h.storey ?? 3.6, n = Math.max(1, Math.round(q.w / 1.7)), p = (u: number, o: number): [number, number] => { const s = b.at(f, u, 0, o); return [s[0], s[2]]; };
  const sides = [face(p(a, 0), p(a, q.out)), face(p(a, q.out), p(c, q.out)), face(p(c, q.out), p(c, 0))];
  b.bar(f, a, c, low, foot, 0, q.out, h.cellar?.[1] ?? STEP); b.prism([p(a, 0), p(a, q.out), p(c, q.out), p(c, 0)], low - 1, base);
  for (let k = 0; k < q.floors; k++) {
    const y = k ? base + (k - 1) * storey + 0.15 : foot, end = base + k * storey - 0.25;
    for (const s of sides) {
      const m = s === sides[1] ? n : 1, w = s.len / m;
      if (q.kind === 'glass') { b.bays(s, 0, s.len, y + 0.75, end, 0.9, GLASS.tall, -0.06); b.bar(s, 0, s.len, y, y + 0.8, -0.1, 0, q.css); }
      else if (q.kind === 'arches') { const holes = Array.from({ length: m }, (_, i): Hole => ({ x: (i + 0.5) * w, w: w * 0.7, y0: y + 0.02, y1: end - 0.3, depth: 0.25, rise: w * 0.35 })); b.pierce('stone', s, 0, s.len, y, end, q.css, holes); if (fine) for (const o of holes) b.hood('stone', s, o, 0.14, 0.05, h.trim); }
      else if (k) for (let i = 0; i < m; i++) b.panel('decal', s, i * w, (i + 1) * w, y, y + 1, -0.06, '#ffffff', 1, DECAL.bars);
      if (q.kind !== 'arches') for (let i = 0; i <= m; i++) { const u = Math.max(0.08, Math.min(s.len - 0.08, i * w)); b.bar(s, u - 0.08, u + 0.08, y, end, -0.16, 0, q.css); }
    }
    b.bar(f, a - 0.12, c + 0.12, end, end + 0.28, 0, q.out + 0.15, q.css);
  }
  const t = base + (q.floors - 1) * storey + 0.03;
  if (q.rail) for (const s of sides) { const m = Math.max(1, Math.round(s.len / 2.2)); for (let i = 0; i < m; i++) b.panel('decal', s, (i * s.len) / m, ((i + 1) * s.len) / m, t, t + 1, -0.05, '#ffffff', 1, DECAL.bars); }
  else { const r = [b.at(f, a - 0.2, t, q.out + 0.25), b.at(f, c + 0.2, t, q.out + 0.25), b.at(f, c - 0.2, t + 0.8, 0), b.at(f, a + 0.2, t + 0.8, 0)]; b.quad('top', r[0], r[1], r[2], r[3], q.lid ?? h.slate ?? '#55585b', PLAIN); b.quad('top', r[0], r[3], b.at(f, a - 0.2, t, 0), b.at(f, a - 0.2, t, 0), q.lid ?? h.slate ?? '#55585b', PLAIN); b.quad('top', r[2], r[1], b.at(f, c + 0.2, t, 0), b.at(f, c + 0.2, t, 0), q.lid ?? h.slate ?? '#55585b', PLAIN); }
}

function tower(b: Works, h: Villa, { main: { f, y0, y1 }, base, top }: Built, q: Tower, fine: boolean): void {
  const c = b.at(f, q.t * f.len, 0, -q.r * 0.35), at: Spot = [c[0], c[2]], low = Math.min(y0, y1) - 0.8, end = top + q.over, floor = ground(h, base), storey = h.storey ?? 3.6, css = q.wall ?? h.css, flat = q.r * Math.cos(Math.PI / q.sides), step = q.sides > 9 ? 2 : 1, half = Math.PI / q.sides * (q.sides > 9 ? 0.75 : 0.5);
  b.lathe('stone', at, [[q.r + 0.1, low], [q.r + 0.1, floor]], h.cellar?.[1] ?? STEP, q.sides); b.lathe(layerOf(h), at, [[q.r, low], [q.r, end]], css, q.sides);
  for (let k = 0; k <= h.floors + (q.over > 2.4 ? 1 : 0); k++) for (let i = 0; i < q.sides; i += step) {
    const a = ((i + 0.5) / q.sides) * Math.PI * 2 - Math.PI; if (Math.cos(a) * f.dv - Math.sin(a) * f.du < -0.1) continue;
    const r = (flat + 0.05) / Math.cos(half), p = (s: number): [number, number] => [at[0] + Math.cos(a + s * half) * r, at[1] + Math.sin(a + s * half) * r], y = k ? base + (k - 1) * storey : floor;
    const w = face(p(-1), p(1)), hi = k ? y + storey - 0.6 : base - 0.5; if (hi > end - 0.2) continue;
    b.panel('glass', w, 0, w.len, y + 0.9, hi, 0, '#ffffff', 1, glass(h)); if (fine) b.bar(w, -0.1, w.len + 0.1, y + 0.75, y + 0.9, -0.1, 0.1, h.trim);
  }
  for (let k = 0; fine && k <= h.floors; k++) { const y = base + k * storey; if (y < end - 1) b.lathe('stone', at, [[q.r, y - 0.1], [q.r + 0.1, y], [q.r, y + 0.1]], h.trim, q.sides); }
  b.lathe('stone', at, [[q.r, end - 0.35], [q.r + 0.28, end - 0.05], [q.r + 0.28, end + 0.05]], h.trim, q.sides);
  if (q.spire) { b.lathe('top', at, [[q.r + 0.35, end], [q.r * 0.72, end + q.spire * 0.3], [0.02, end + q.spire]], q.css, q.sides); if (fine) b.post(at[0], at[1], end + q.spire - 0.2, end + q.spire + 1.1, 0.04, IRON, 4); }
  else { b.lathe('stone', at, [[q.r + 0.1, end], [q.r + 0.1, end + 0.6]], h.trim, q.sides); b.lathe('top', at, [[q.r + 0.1, end + 0.6], [0.01, end + 0.62]], q.css, q.sides); }
}

/** All that a villa has besides its walls and roof. */
export function dress(b: Works, h: Villa, at: Built, fine: boolean): void {
  const { f } = at.main, lid = at.top + 0.2;
  if (h.cellar) for (const w of at.walls) if (w.kind === 'side') {
    const floor = ground(h, at.base), g = Math.max(w.y0, w.y1), n = Math.floor(w.f.len / 3); b.bar(w.f, 0, w.f.len, Math.min(w.y0, w.y1) - 0.8, floor, 0, 0.06, h.cellar[1]);
    if (floor - g > 1.6) for (let i = 0; i < n; i++) { const x = ((i + 0.5) * w.f.len) / n; b.panel('glass', w.f, x - 0.45, x + 0.45, floor - 1.35, floor - 0.35, 0.08, '#ffffff', 0.85, glass(h)); }
  }
  for (const q of h.wings ?? []) wing(b, h, at, q, fine);
  for (const q of h.porches ?? []) porch(b, h, at, q, fine);
  for (const q of h.decks ?? []) deck(b, h, at, q, fine);
  for (const q of h.towers ?? []) tower(b, h, at, q, fine);
  if (h.pediment) { const [t, half, high] = h.pediment, x = Math.max(half, Math.min(f.len - half, t * f.len)); b.pediment(layerOf(h), f, x - half, x + half, lid + 0.02, high, 1.6, h.css, h.trim, 0.3); b.shape('stone', f, [[x + half, lid], [x - half, lid], [x, lid + high]].map(([u, y]): Spot => [u, y]), -1.6, h.css); if (fine) b.shape('glass', f, ring(x, lid + high * 0.4, Math.min(0.5, high * 0.24)), -0.3, '#5d6b75'); }
  if (h.teeth) for (const w of at.walls) { const n = Math.max(1, Math.round(w.f.len / 1.3)), s = w.f.len / n; for (let i = 0; i < n; i++) b.bar(w.f, i * s, i * s + s * 0.55, lid, lid + 1, -0.35, 0.04, h.css); }
}

/** The same house with a roof whose slopes go no further in than its outline allows: past its smallest jogs they would turn inside out. */
export function fitted(h: Villa, body: Plan): Villa {
  if (!h.slate) return h;
  const rise = h.rise ?? 1.8, from = walls(body), want = h.deep ?? (h.steep ? Math.min(1.5, rise * 0.5) : Math.min(2.6, rise * 1.35)), ok = (d: number): boolean => walls(grow(body, -d)).every((w, i) => w.len > 0.02 && w.du * from[i].du + w.dv * from[i].dv > 0);
  let deep = want; while (deep > 0.3 && !ok(deep)) deep -= 0.1;
  return { ...h, deep };
}

/** The hooks for the house kit, for a house that may be set back behind a garden. */
export const town = (h: Villa): Town<Villa> => ({ street: h.open ? (x, z, nx, nz) => street(x, z, nx, nz, h.open) : street, trams: MAIN, sign: SIGN, foot, upper: (b, v, w, base, top, fine) => TOWN.upper!(b, v as unknown as Home, w, base, top, fine) });
