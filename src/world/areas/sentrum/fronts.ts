import { GLASS } from '../karljohansgate/textures';
import { turret } from '../karljohansgate/houses';
import { PLAIN, face, type Hole, type Works } from '../karljohan/kit';
import type { Cell, Face, Point } from '../../landmarks/builder';
import { bays, layerOf, shelf, surround, type Built, type House, type Town, type Wall } from '../lokka/houses';
import { TRAMS, street } from './line';
import { DECAL, SIGN, type Name } from './textures';

/**
 * Windows of one floor, a letter for every floor from the first up, and the last one goes on to the eaves: single, double, triple and
 * wide ones, the same with round heads (a, p for a pair, A for a wide one), small ones under the eaves (o), bands of glass round the
 * whole house (b), the same with upright fins (f), nothing but glass (g), or a wall without windows (-).
 */
export type Rows = string;
type GableKind = 'point' | 'curl' | 'step' | 'round';
/** A house in the streets of the centre: one like those in Grünerløkka, and what those do not have. */
export interface Home extends Omit<House<Name>, 'tower'> {
  rows: Rows;
  /** Set back from the street: walls this far from the middle of one still count as fronts. */
  open?: number;
  /** Colours of the floors from the first up, where they differ from `css`; '' is the same. */
  tones?: string[];
  /** Ground floor: glass all along under one board, arched openings in the wall, or a wall alone. */
  base?: 'glass' | 'arcade' | 'blank';
  /** Lines of another colour across the walls; pilasters between the windows; little blinds over them. */
  stripes?: string; piers?: string; cloth?: string;
  /** Gables over the eaves: how far along, half their width, how high, and on which front: the one to the tram, or 1 the next one. */
  gables?: [t: number, half: number, high: number, kind: GableKind, front?: 1][];
  /** Round tower on the corner from the first floor up: radius, height over the eaves, height and colour of its spire. */
  turret?: [r: number, over: number, spire: number, css: string];
  /** Bay windows from the first floor to the eaves: how far along, width, depth and colour. */
  bows?: [t: number, w: number, d: number, css: string][];
  /** A part that stands out and up: how far along, width, height over the eaves. */
  risalit?: [t: number, w: number, over: number];
  /** A roof of glass or a balcony over the ground floor, all along the streets: how far out, and its colour. */
  canopy?: [out: number, css: string, balcony?: true];
  /** Old doorways with a round window over them, how far along, and their colour. */
  doors?: [t: number, css: string][];
  /** Where a rounded corner goes up over the rest: how high, in so many bands. */
  drum?: [over: number, bands: number, top: string];
}

/** The fronts other than the one to the tram, longest first. */
const others = (at: Built): Wall[] => at.walls.filter((w) => w.kind === 'front' && w !== at.main && w !== at.corner).sort((a, b) => b.f.len - a.f.len);

/** The openings of one floor; `y` is its floor and `storey` its height. */
export function openings(kind: string, n: number, bay: number, y: number, storey: number): Hole[] {
  const out: Hole[] = [], add = (x: number, w: number, a: number, c: number, rise?: number): void => { out.push({ x, w, y0: y + a, y1: y + storey - c, depth: 0.2, rise }); };
  for (let i = 0; i < n; i++) {
    const x = 0.35 + (i + 0.5) * bay, one = Math.min(1.5, bay * 0.46);
    if (kind === 's') add(x, one, 0.85, 0.6);
    else if (kind === 'd') for (const s of [-1, 1]) add(x + s * bay * 0.2, bay * 0.32, 0.85, 0.55);
    else if (kind === 't') for (const s of [-1, 0, 1]) add(x + s * bay * 0.27, bay * 0.22, 0.85, 0.55);
    else if (kind === 'w') add(x, bay * 0.74, 0.75, 0.5);
    else if (kind === 'a') add(x, one, 0.8, 0.5, one / 2);
    else if (kind === 'p') for (const s of [-1, 1]) add(x + s * bay * 0.19, bay * 0.3, 0.85, 0.55, bay * 0.15);
    else if (kind === 'A') { const w = bay * 0.76; add(x, w, 0.45, 0.4, Math.min(w / 2, 1.1)); }
    else if (kind === 'o') add(x, Math.min(1.1, bay * 0.4), Math.max(0.5, storey / 2 - 0.5), Math.max(0.4, storey / 2 - 0.6));
  }
  return out;
}

/** A floor of glass all along, in pieces so short that rounded corners may have it too. */
function band(b: Works, h: Home, f: Face, kind: string, y0: number, y1: number, css: string, fine: boolean): void {
  const layer = layerOf(h), glass = GLASS[h.pane ?? 'ribbon'], [a, c] = kind === 'g' ? [0.28, 0] : kind === 'f' ? [0.55, 0.4] : [0.95, 0.6], lo = y0 + a, hi = y1 - c, wide = h.pane && h.pane !== 'ribbon' ? 1.5 : 3;
  b.panel(layer, f, 0, f.len, y0, lo, 0, css); if (c) b.panel(layer, f, 0, f.len, hi, y1, 0, css);
  b.bays(f, 0, f.len, lo, hi, wide, glass, -0.04);
  if (!fine) return;
  if (kind === 'g') { b.bar(f, 0, f.len, y0, lo, 0, 0.1, h.trim); return; }
  b.bar(f, 0, f.len, lo - 0.1, lo, -0.04, 0.1, h.trim); b.bar(f, 0, f.len, hi, hi + 0.1, -0.04, 0.08, h.trim);
  if (kind === 'f') { const n = Math.max(1, Math.round(f.len / 1.5)); for (let i = 0; i < n; i++) { const x = ((i + 0.5) * f.len) / n; b.bar(f, x - 0.07, x + 0.07, y0, y1, 0, 0.32, h.trim); } }
}

function upper(b: Works, h: Home, w: Wall, base: number, top: number, fine: boolean): void {
  const { f } = w, storey = h.storey ?? 3.6, layer = layerOf(h), n = bays(h, f.len), bay = (f.len - 0.7) / n, style = h.style ?? 'frames', short = f.len < 1.6;
  for (let k = 0; k < h.floors; k++) {
    const kind = h.rows[Math.min(k, h.rows.length - 1)], y = base + k * storey, end = k === h.floors - 1 ? top : y + storey, own = h.tones?.[k] || h.css;
    if ('bgf'.includes(kind)) { band(b, h, f, kind, y, end, own, fine); continue; }
    const holes = short ? [] : openings(kind, n, bay, y, storey).map((o, i): Hole => ({ ...o, fill: GLASS[!h.pane && (i * 5 + k * 3 + h.id) % 11 === 0 ? 'blind' : h.pane ?? 'white'] }));
    const cuts: [number, number, string][] = []; let from = 0;
    for (const [t, css] of h.parts && f.len > 20 ? h.parts : [[1, own] as [number, string]]) { const to = t >= 1 ? f.len : 0.35 + Math.round(t * n) * bay; cuts.push([from, to, css]); from = to; }
    for (const [x0, x1, css] of cuts) if (fine) b.pierce(layer, f, x0, x1, y, end, css, holes.filter((o) => o.x > x0 && o.x < x1)); else b.panel(layer, f, x0, x1, y, end, 0, css);
    if (h.stripes) lines(b, f, fine ? holes : [], y, end, h.stripes);
    if (!fine) { for (const o of holes) b.panel('glass', f, o.x - o.w / 2, o.x + o.w / 2, o.y0, o.y1 - (o.rise ?? 0) * 0.3, 0.03, '#ffffff', 0.92, o.fill as Cell); continue; }
    for (const [i, o] of holes.entries()) {
      const rich = style === 'hoods' && k < 2 && kind === 's';
      if (o.rise) { shelf(b, f, o.x - o.w / 2 - 0.12, o.x + o.w / 2 + 0.12, o.y0, 0.12, h.trim); if (style !== 'bare') b.hood('stone', f, o, 0.16, 0.06, h.trim, kind === 'p' ? undefined : o.y0); }
      else if (style === 'bare') shelf(b, f, o.x - o.w / 2 - 0.08, o.x + o.w / 2 + 0.08, o.y0, 0.1, h.trim);
      else if ('dtwo'.includes(kind)) { shelf(b, f, o.x - o.w / 2 - 0.1, o.x + o.w / 2 + 0.1, o.y0, 0.12, h.trim); b.panel('stone', f, o.x - o.w / 2 - 0.1, o.x + o.w / 2 + 0.1, o.y1, o.y1 + 0.18, 0.06, h.trim, 1, PLAIN); }
      else surround(b, f, o, h.trim, rich ? (k === 0 && i % 2 === 0 && h.floors > 2 ? 2 : 1) : 0);
      if (h.cloth) blind(b, f, o, h.cloth);
      if (h.balcony && k && i % 3 === 1 && kind === 's') { b.bar(f, o.x - 1.1, o.x + 1.1, o.y0 - 0.5, o.y0 - 0.36, 0, 0.75, h.trim); b.panel('decal', f, o.x - 1.1, o.x + 1.1, o.y0 - 0.36, o.y0 + 0.6, 0.74, '#ffffff', 1, DECAL.bars); }
    }
    if (style !== 'bare' && k) b.panel('stone', f, 0, f.len, y - 0.05, y + 0.14, 0.06, h.trim, 1, PLAIN);
  }
  if (!fine) { b.bar(f, 0, f.len, top - (h.sharp ? 0.2 : 0.6), top, 0, h.sharp ? 0.08 : 0.4, h.trim); return; }
  if (short) return;
  if (h.piers) for (let i = 0; i <= n; i++) { const x = Math.max(0.24, Math.min(f.len - 0.24, 0.35 + i * bay)); b.bar(f, x - 0.18, x + 0.18, base + 0.16, top - 0.5, 0, 0.16, h.piers); }
  if (h.quoins) for (const x of [0, f.len - 0.6]) for (let y = base + 0.2; y < top - 0.8; y += 0.8) b.panel('stone', f, x, x + 0.6, y, y + 0.55, 0.05, h.trim, 1, PLAIN);
  if (f.len > 7) pipe(b, f, f.len - 0.16, Math.max(w.y0, w.y1), top, h.trim);
}

/** Lines across a wall, broken off at its openings. */
function lines(b: Works, f: Face, holes: Hole[], y0: number, y1: number, css: string): void {
  for (let y = y0 + 0.1; y < y1 - 0.4; y += 0.86) {
    let x = 0; const cuts = holes.filter((o) => o.y0 < y + 0.36 && o.y1 > y).sort((p, q) => p.x - q.x);
    for (const o of cuts) { b.panel('stone', f, x, o.x - o.w / 2 - 0.1, y, y + 0.36, 0.015, css, 1, PLAIN); x = o.x + o.w / 2 + 0.1; }
    b.panel('stone', f, x, f.len, y, y + 0.36, 0.015, css, 1, PLAIN);
  }
}

/** Cloth over one window. */
function blind(b: Works, f: Face, o: Hole, css: string): void {
  const p = (x: number, y: number, out: number): Point => b.at(f, x, y, out), a = o.x - o.w / 2 - 0.06, c = o.x + o.w / 2 + 0.06, t = o.y1 + 0.05, out = 0.62;
  b.quad('stone', p(a, t - 0.6, out), p(c, t - 0.6, out), p(c, t, 0.06), p(a, t, 0.06), css, PLAIN); b.quad('stone', p(a, t - 0.82, out), p(c, t - 0.82, out), p(c, t - 0.6, out), p(a, t - 0.6, out), css, PLAIN, 0.85);
}

/** Downpipe at the end of a front. */
const pipe = (b: Works, f: Face, x: number, y0: number, y1: number, css: string): void => b.bar(f, x - 0.06, x + 0.06, y0 + 0.2, y1 - 0.3, 0.04, 0.17, css, 0.72);

function foot(b: Works, h: Home, w: Wall, base: number, at: Built, fine: boolean): boolean {
  if (!h.base) return false;
  const { f } = w, low = Math.min(w.y0, w.y1) - 0.8, g = Math.max(w.y0, w.y1), css = h.front ?? h.css, show = h.show ?? ['slab'], layer = h.front ? 'stone' : layerOf(h), tone = layer === 'stone' && h.wall !== 'stone' ? PLAIN : undefined;
  if (h.base === 'blank') { b.panel(layerOf(h), f, 0, f.len, low, base, 0, h.css); return true; }
  if (h.base === 'glass') {
    const head = base - 0.95, n = Math.max(1, Math.round(f.len / 3)), tall = head - g > 5.4 ? g + 3.9 : 0;
    b.panel(layer, f, 0, f.len, low, g + 0.35, 0, css, 0.8, tone); b.panel(layer, f, 0, f.len, head, base, 0, css, 1, tone);
    for (let i = 0; i < n; i++) { // a door here and there, and goods in the rest
      const a = (i * f.len) / n, c = ((i + 1) * f.len) / n, cell = n > 2 && i % 4 === 1 ? GLASS.door : GLASS[show[(i + h.id) % show.length]], mid = tall || head;
      if (cell === GLASS.door && fine) { const m = (a + c) / 2; b.panel('glass', f, a, m - 0.8, g + 0.35, mid, 0, '#ffffff', 1, GLASS.slab); b.panel('glass', f, m - 0.8, m + 0.8, g, mid, 0.02, '#ffffff', 1, cell); b.panel('glass', f, m + 0.8, c, g + 0.35, mid, 0, '#ffffff', 1, GLASS.slab); } else b.panel('glass', f, a, c, g + 0.35, mid, 0, '#ffffff', 1, cell === GLASS.door ? GLASS.slab : cell);
      if (tall) b.panel('glass', f, a, c, tall, head, 0, '#ffffff', 1, GLASS[show[(i + h.id + 1) % show.length]]);
      if (fine) b.bar(f, Math.max(0, a - 0.07), a + 0.07, g, head, 0, 0.12, css, 0.9);
    }
    if (fine) { if (tall) b.bar(f, 0, f.len, tall - 0.2, tall + 0.2, 0, 0.14, h.band ?? css); b.bar(f, 0, f.len, head, base - 0.1, 0, 0.1, h.band ?? css); }
    return true;
  }
  // Arched openings, every fourth one a door.
  const n = bays({ ...h, bay: h.bay && h.bay > 2.9 ? h.bay : 3.2 }, f.len), bay = (f.len - 0.7) / n, wide = Math.min(2.1, bay * 0.62), head = base - (h.names && h.floors ? 1.05 : 0.6), rise = wide / 2;
  const holes: Hole[] = f.len < 2 ? [] : Array.from({ length: n }, (_, i) => { const door = i % 4 === (n > 2 ? 2 : 1); return { x: 0.35 + (i + 0.5) * bay, w: wide, y0: door ? g - 0.1 : g + 0.75, y1: head, depth: 0.34, rise, fill: GLASS[door ? 'door' : show[(i + h.id) % show.length]] }; });
  const cuts: [number, number, string][] = []; let from = 0;
  for (const [t, c] of h.parts && f.len > 20 ? h.parts : [[1, css] as [number, string]]) { const to = t >= 1 ? f.len : 0.35 + Math.round(t * n) * bay; cuts.push([from, to, c]); from = to; }
  for (const [x0, x1, c] of cuts) if (fine) b.pierce(layer, f, x0, x1, low, base, c, holes.filter((o) => o.x > x0 && o.x < x1)); else b.panel(layer, f, x0, x1, low, base, 0, c);
  for (const o of holes) if (fine) b.hood('stone', f, o, 0.2, 0.08, h.trim, o.y0 + 0.02); else b.panel('glass', f, o.x - o.w / 2, o.x + o.w / 2, o.y0, o.y1 - 0.3, 0.03, '#ffffff', 1, o.fill as Cell);
  if (fine) { // a plinth, with steps up to the doors
    let x = 0; for (const o of [...holes.filter((q) => q.y0 < g), undefined]) { const to = o ? o.x - o.w / 2 - 0.2 : f.len; if (to > x) b.bar(f, x, to, low, g + 0.5, 0, 0.07, css, 0.75); if (o) { x = o.x + o.w / 2 + 0.2; b.bar(f, to, x, low, g - 0.02, 0, 0.3, '#8d8b86'); } }
    if (h.band && w === at.main) b.bar(f, f.len * 0.2, f.len * 0.8, base - 0.95, base - 0.25, 0.02, 0.1, h.band); }
  return true;
}

export const TOWN: Town<Home> = { street, trams: TRAMS, sign: SIGN, foot, upper };
/** The same for one house, which may be set back. */
export const town = (h: Home): Town<Home> => (h.open ? { ...TOWN, street: (x, z, nx, nz) => street(x, z, nx, nz, h.open) } : TOWN);

const SHAPES: Record<GableKind, readonly [half: number, y: number][]> = {
  point: [[1, 0], [1, 0.3], [0, 1]], curl: [[1, 0], [1, 0.28], [0.8, 0.4], [0.72, 0.62], [0.42, 0.72], [0.36, 0.88], [0, 1]],
  step: [[1, 0], [1, 0.3], [0.72, 0.3], [0.72, 0.58], [0.44, 0.58], [0.44, 0.82], [0.18, 0.82], [0.18, 1]], round: [[1, 0], [1, 0.3], [0.94, 0.56], [0.74, 0.8], [0.42, 0.95], [0, 1]],
};
function gable(b: Works, h: Home, f: Face, t: number, half: number, high: number, kind: GableKind, y: number, fine: boolean): void {
  const x = Math.max(half + 0.1, Math.min(f.len - half - 0.1, t * f.len)), list = SHAPES[kind], layer = layerOf(h), p = (u: number, v: number, o: number): Point => b.at(f, x + u * half, y + v * high, o), deep = -0.5;
  for (let i = 1; i < list.length; i++) {
    const [w0, a] = list[i - 1], [w1, c] = list[i];
    if (c > a) { b.shape(layer, f, w1 ? [[x - w0 * half, y + a * high], [x + w0 * half, y + a * high], [x + w1 * half, y + c * high], [x - w1 * half, y + c * high]] : [[x - w0 * half, y + a * high], [x + w0 * half, y + a * high], [x, y + c * high]], 0.08, h.css);
      b.quad(layer, p(w0, a, deep), p(-w0, a, deep), p(-w1, c, deep), p(w1, c, deep), h.css, PLAIN, 0.8); }
    b.quad(c - a > 0.25 ? 'stone' : 'top', p(w0, a, 0.16), p(w0, a, deep), p(w1, c, deep), p(w1, c, 0.16), h.trim, PLAIN); b.quad(c - a > 0.25 ? 'stone' : 'top', p(-w0, a, deep), p(-w0, a, 0.16), p(-w1, c, 0.16), p(-w1, c, deep), h.trim, PLAIN);
  }
  const roof = h.slate ?? '#55585b'; // a ridge from the gable back into the roof
  for (const s of [-1, 1]) { const q = [p(s * 0.95, 0.12, deep), p(0, 0.86, deep), p(0, 0.86, deep - 4.5), p(s * 0.95, 0.12, deep - 4.5)]; if (s > 0) b.quad('top', q[0], q[3], q[2], q[1], roof, PLAIN); else b.quad('top', q[3], q[0], q[1], q[2], roof, PLAIN); }
  if (!fine && half < 2) return;
  const w = Math.min(0.9, half * 0.42), lo = y + high * 0.1, hi = y + high * (kind === 'point' ? 0.48 : 0.62);
  b.panel('glass', f, x - w, x + w, lo, hi, 0.1, '#ffffff', 1, GLASS[h.pane && h.pane !== 'ribbon' ? h.pane : 'white']); if (fine) b.bar(f, x - w - 0.15, x + w + 0.15, hi, hi + 0.16, 0.08, 0.22, h.trim);
}

/** Where the front to the tram meets that of another street, or the middle of the cut-off corner between them, for a tower of radius `r`. */
export function edge({ walls, corner, main }: Built, r: number): [u: number, v: number] | undefined {
  const inward = (u: number, v: number, nu: number, nv: number): [number, number] => { const l = Math.hypot(nu, nv); return [u - (nu / l) * r * 0.45, v - (nv / l) * r * 0.45]; };
  if (corner) { const { f } = corner; return inward(f.u + (f.du * f.len) / 2, f.v + (f.dv * f.len) / 2, f.dv, -f.du); }
  const n = walls.length, at = walls.indexOf(main);
  for (const way of [-1, 1]) { // past the short walls between them, and those that go on the same way
    let last = main;
    for (let i = 1; i < Math.min(n, 12); i++) {
      const w = walls[(at + way * i + n * 12) % n], turn = (main.f.du * w.f.dv - main.f.dv * w.f.du) * way;
      if (w.kind === 'party') break;
      if (Math.abs(turn) < 0.3) { if (w.f.len > 1.5) last = w; continue; }
      if (w.f.len < 5) continue;
      if (w.kind !== 'front' || turn < 0) break;
      const [a, c] = way > 0 ? [last.f, w.f] : [w.f, last.f];
      return inward((a.u + a.du * a.len + c.u) / 2, (a.v + a.dv * a.len + c.v) / 2, a.dv + c.dv, -a.du - c.du);
    }
  }
  return undefined;
}

/** The circle that a rounded corner lies on: through the first, the middle and the last of its short walls. */
export function bend({ walls }: Built): { u: number; v: number; r: number } | undefined {
  let run: Wall[] = [], best: Wall[] = [];
  for (const w of [...walls, ...walls]) { if (w.kind === 'front' && w.f.len < 7) { if (!run.includes(w)) run.push(w); } else { if (run.length > best.length) best = run; run = []; } }
  if (run.length > best.length) best = run;
  if (best.length < 3) return undefined;
  const end = best.at(-1)!.f, m = best[Math.floor(best.length / 2)].f, [ax, ay, bx, by, cx, cy] = [best[0].f.u, best[0].f.v, m.u, m.v, end.u + end.du * end.len, end.v + end.dv * end.len];
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)), A = ax * ax + ay * ay, B = bx * bx + by * by, C = cx * cx + cy * cy, u = (A * (by - cy) + B * (cy - ay) + C * (ay - by)) / d, v = (A * (cx - bx) + B * (ax - cx) + C * (bx - ax)) / d;
  return { u, v, r: Math.hypot(ax - u, ay - v) };
}

/** What stands out from the walls or up over the eaves, near and far alike, and near by the signs and doorways too. */
export function crown(b: Works, h: Home, at: Built, fine: boolean): void {
  const { base, top, body } = at, lid = top + 0.1, m = at.main.f, storey = h.storey ?? 3.6, layer = layerOf(h);
  for (const [t, half, high, kind, front] of h.gables ?? []) { const w = front ? others(at)[0] : at.main; if (w) gable(b, h, w.f, t, half, high, kind, lid, fine); }
  if (h.turret) {
    const [r, over, spire, css] = h.turret, p = edge(at, r);
    if (p && fine) turret(b, { ...h, names: undefined, style: undefined, ground: undefined, wall: h.wall === 'buff' || !h.wall ? 'yellow' : h.wall } as unknown as Parameters<typeof turret>[1], [p[0], -p[1], r, over, spire, css], base, top);
    else if (p) { b.lathe(layer, p, [[r, base - 0.1], [r, top + over]], h.css, 8); b.lathe('top', p, [[r + 0.3, top + over], [r * 0.75, top + over + spire * 0.4], [0.02, top + over + spire]], css, 8); }
  }
  for (const [t, w, d, css] of h.bows ?? []) {
    const x = t * m.len, q = (u: number, o: number): [number, number] => { const p = b.at(m, x + u * w / 2, 0, o); return [p[0], p[2]]; }, pts = [q(-1, 0), q(-0.62, d), q(0.62, d), q(1, 0)], y0 = base + 0.1, y1 = top + 0.5;
    for (let i = 0; i < 3; i++) {
      const g = face(pts[i], pts[i + 1]); b.panel('stone', g, 0, g.len, y0, y1, 0, css, 1, PLAIN);
      for (let k = 0; k < h.floors; k++) b.panel('glass', g, 0.1, g.len - 0.1, base + k * storey + 0.9, base + (k + 1) * storey - 0.35, 0.03, '#ffffff', 1, GLASS[i === 1 ? 'cross' : 'tall']);
    }
    const lidded = pts.map(([u, v]): Point => [u, y1, v]), under = pts.map(([u, v]): Point => [u, y0, v]);
    b.quad('top', lidded[0], lidded[1], lidded[2], lidded[3], h.slate ?? css, PLAIN); b.quad('stone', under[3], under[2], under[1], under[0], css, PLAIN, 0.6);
  }
  if (h.risalit) {
    const [t, w, over] = h.risalit, x = t * m.len, a = x - w / 2, c = x + w / 2, y1 = top + over, n = Math.max(1, Math.round(w / 2.6));
    b.bar(m, a, c, Math.min(at.main.y0, at.main.y1) - 0.8, y1, -4, 0.45, h.css);
    for (let k = 0; k <= h.floors + (over > 2 ? 1 : 0); k++) for (let i = 0; i < n; i++) { const u = a + ((i + 0.5) * w) / n, y = k ? base + (k - 1) * storey + 0.9 : at.main.y0 + 1, o = { x: u, w: 1.3, y1: (k ? y + storey - 1.4 : base - 0.8), rise: 0.65 }; if (o.y1 > y1 - 0.3) continue; b.panel('glass', m, u - 0.65, u + 0.65, y, o.y1 - 0.2, 0.47, '#ffffff', 1, GLASS[k || i !== n >> 1 ? h.pane ?? 'white' : 'oak']); if (fine) b.hood('stone', m, o, 0.2, 0.55, h.trim, y); }
    b.bar(m, a - 0.3, c + 0.3, y1, y1 + 0.3, -4.2, 0.8, h.trim); b.bar(m, a - 0.1, c + 0.1, y1 + 0.3, y1 + 0.7, -3.8, 0.5, h.slate ?? h.trim);
  }
  const open = new Set(at.walls.filter((w) => w.kind === 'front').map((w) => w.f)), front = (f: Face): boolean => [...open].some((o) => Math.hypot(o.u - f.u, o.v - f.v) < 0.05);
  if (h.canopy) {
    const [out, css, balcony] = h.canopy; b.belt(body, base - (balcony ? 0.2 : 0.98), base - (balcony ? 0 : 0.84), out, css, 1, front);
    if (balcony) for (const f of at.walls.filter((w) => w.kind === 'front' && w.f.len > 1).map((w) => w.f)) { const n = Math.max(1, Math.round(f.len / 3.4)); for (let i = 0; i < n; i++) b.panel('decal', f, (i * f.len) / n, ((i + 1) * f.len) / n, base, base + 0.95, out - 0.08, '#ffffff', 1, DECAL.balusters); }
  }
  if (h.drum) { // the rounded corner goes on upwards, band by band
    const c = bend(at), [over, n, css] = h.drum;
    if (c) {
      const p: [number, number] = [c.u, c.v], s = over / n, y = top + 0.15, seg = fine ? 24 : 12;
      for (let k = 0; k < n; k++) { b.lathe(layer, p, [[c.r, y + k * s], [c.r, y + k * s + s * 0.42]], h.css, seg); b.lathe('stone', p, [[c.r - 0.12, y + k * s + s * 0.42], [c.r - 0.12, y + (k + 1) * s]], '#2b3238', seg); }
      b.lathe('stone', p, [[c.r + 0.25, y + over], [c.r + 0.25, y + over + 0.3]], h.trim, seg); b.lathe('top', p, [[c.r + 0.25, y + over + 0.3], [c.r - 0.8, y + over + 0.32], [c.r - 0.9, y + over + 1], [0.01, y + over + 1.3]], css, seg);
    }
  }
  if (!fine) return;
  for (const [t, css] of h.doors ?? []) {
    const x = t * m.len, y = at.main.y0 + (at.main.y1 - at.main.y0) * t;
    b.bar(m, x - 1.15, x + 1.15, y - 0.6, y + 2.9, 0.02, 0.16, css); b.shape('stone', m, [[x - 1.25, y + 2.9], [x + 1.25, y + 2.9], [x + 0.8, y + 3.45], [x, y + 3.65], [x - 0.8, y + 3.45]], 0.17, css);
    b.panel('glass', m, x - 0.75, x + 0.75, y, y + 2.75, 0.18, '#ffffff', 1, GLASS.oak);
  }
  blades(b, h, at);
}

/** Signs that stand out from the wall, with the same names as on the house: plates of different shape and colour. */
function blades(b: Works, h: Home, { main: { f }, base }: Built): void {
  const colours = ['#1f2a33', '#7a2327', '#e9e6dc', '#2c5a44', '#c98a24', '#2a4f86'];
  for (const [i, [name, t]] of (h.names ?? []).entries()) {
    const { cell, wide } = SIGN[name]; if (wide > 5 || t > 1 || f.len < 8) continue;
    const css = colours[(h.id + i * 5) % 6], x = Math.max(0.5, Math.min(f.len - 0.5, t * f.len + ((h.id + i) % 2 ? 2 : -2))), w = 0.78, high = wide < 2.6 ? 0.5 : 0.34, y = base + 0.35, p = (u: number, v: number, o: number): Point => b.at(f, x + u, v, o), ink = css === '#e9e6dc' ? '#20242a' : '#ffffff';
    b.bar(f, x - 0.05, x + 0.05, y, y + high + 0.16, 0.14, 0.14 + w, css); b.bar(f, x - 0.03, x + 0.03, y + high + 0.16, y + high + 0.22, 0, 0.2 + w, '#2a2d2f');
    const k = Math.min(high, (w - 0.1) / wide) / 2, mid = y + 0.08 + high / 2, half = (k * wide), [a0, c0, a1, c1] = [0.14 + w / 2 - half, mid - k, 0.14 + w / 2 + half, mid + k];
    b.quad('decal', p(-0.06, c0, a0), p(-0.06, c0, a1), p(-0.06, c1, a1), p(-0.06, c1, a0), ink, cell); b.quad('decal', p(0.06, c0, a1), p(0.06, c0, a0), p(0.06, c1, a0), p(0.06, c1, a1), ink, cell);
  }
}
