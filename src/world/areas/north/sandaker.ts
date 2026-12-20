import { PLAIN, type Hole } from '../karljohan/kit';
import type { Point } from '../../landmarks/builder';
import { GLASS } from '../karljohansgate/textures';
import { block, fence, ground, hipped, holes, part, pierced, saddle, stepped, wall, type Build } from './kit';
import { SIGN } from './textures';

/** The front of Sandaker senter towards the trams, from its northern end to its southern. */
export const FRONT = wall(2304.1, -2307.6, 2210.6, -2113);
const RED = '#dcb3a4', GREY = '#c9c9c4', GATES = [64, 168], PAINT = ['#d9772f', '#4f9a58', '#3f78b0'];

/** Sandaker senter: a long low shopping centre. Brick piers with shops between them, a row of windows over them, a raised skylight along the middle, and glass barrels over the two ways in. */
export const senter: Build = function* ({ b, y }) {
  const f = FRONT, L = f.len, top = 86.5, n = 36, w = L / n, floor = (x: number): number => { const q = b.at(f, x, 0, 1); return y(q[0], -q[2]); };
  for (let i = 0; i < n; i++) {
    const x0 = i * w, x1 = x0 + w, g = Math.min(floor(x0), floor(x1)), gate = GATES.some((x) => Math.abs(x - (x0 + x1) / 2) < 3.5), mid = Math.max(g + 3, top - 2.5);
    b.slab('brick', f, x0 - 0.4, x0 + 0.4, g - 1, top, -0.3, 0.12, RED);
    b.panel('glass', f, x0 + 0.4, x1 - 0.4, g + (gate ? 0 : 0.45), mid, -0.3, '#ffffff', 1, gate ? GLASS.door : [GLASS.dim, GLASS.books, GLASS.fashion, GLASS.dim, GLASS.cafe][(i * 7) % 5]);
    if (!gate) b.bar(f, x0 + 0.4, x1 - 0.4, g - 1, g + 0.45, -0.3, -0.05, '#6d5a53');
    b.panel('brick', f, x0 + 0.4, x1 - 0.4, mid, top, 0, RED); b.quad('stone', b.at(f, x0, mid, -0.3), b.at(f, x1, mid, -0.3), b.at(f, x1, mid), b.at(f, x0, mid), '#4d4643', PLAIN, 0.7);
    if (top - mid > 2) { if (i % 6 === 3) b.panel('stone', f, x0 + 0.7, x1 - 0.7, mid + 0.6, top - 0.35, 0.05, PAINT[Math.floor(i / 6) % 3], 1, PLAIN); else b.panel('glass', f, x0 + 0.7, x1 - 0.7, mid + 0.75, top - 0.45, 0.03, '#ffffff', 1, GLASS.ribbon); }
    if (i % 4 === 1) b.panel('decal', part(f, x0 - 0.45, x0 + 0.45), 0, 0.9, g + 2.6, g + 4.65, 0.2, '#ffffff', 1, SIGN.banner.cell);
    if (i % 12 === 11) yield;
  }
  b.bar(f, -0.1, L + 0.1, top, top + 0.25, -0.4, 0.2, '#5e6265'); // the edge of the roof
  yield;
  const flat = (a: number, c: number, d0: number, d1: number, t: number, css: string): void => b.cap(ground(part(f, a, c, -d0), d1 - d0), t, css);
  const rise = (a: number, c: number, d0: number, d1: number, y0: number, y1: number, css: string, glass = false): void => { for (const s of block(part(f, a, c, -d0), d1 - d0)) { b.panel('stone', s, 0, s.len, y0, y1, 0, css, 1, PLAIN); if (glass && s.len > 20) b.bays(s, 0.4, s.len - 0.4, y0 + (y1 - y0) * 0.35, y1 - 0.2, 3.2, GLASS.ribbon, 0.03); } flat(a, c, d0, d1, y1, '#84868a'); };
  flat(0, L, 0, 4, top, '#84868a'); rise(0, L, 4, 18, top - 1, 87.9, GREY); rise(3, L - 18, 11.5, 17, 87.9, 89.5, '#a9b4b6', true);
  rise(0, L, 18, 28.5, 75, 85, '#b9b4aa'); // the deck behind, where the cars stand
  for (const [g, d] of [[part(f, L, L + 0.01), 18], [part(f, 0, 0.01), 18]] as const) b.panel('brick', block(g, d)[g.u === f.u ? 3 : 1], 0, d, 78, top, 0.02, RED);
  const low = part(f, -13, 0, -5.4); for (const s of block(low, 22)) b.panel('brick', s, 0, s.len, 80, 85.4, 0, RED); b.bays(low, 0.5, 12.5, floor(0) + 0.3, 85, 3, GLASS.dim, 0.04); b.cap(ground(low, 22), 85.4, '#84868a');
  yield;
  for (const x of GATES) { // half a barrel of greenish glass on thin white ribs, out over the pavement
    const g = floor(x) + 3.1, r = 3.1, k = 8, p = (i: number, d: number, q = r): Point => { const a = Math.PI * (1 - i / k); return b.at(f, x + Math.cos(a) * q, g + Math.sin(a) * q, d); };
    for (let i = 0; i < k; i++) b.quad('stone', p(i, 2.6), p(i + 1, 2.6), p(i + 1, -4), p(i, -4), i % 2 ? '#8fbcb9' : '#a5cfca', PLAIN);
    for (const d of [2.6, 0.2]) for (let i = 0; i < k; i++) b.rod(p(i, d), p(i + 1, d), 0.07, '#eef1ef');
    b.shape('stone', f, Array.from({ length: k + 1 }, (_, i) => { const a = (Math.PI * i) / k; return [x + Math.cos(a) * r, g + Math.sin(a) * r] as const; }), 0.15, '#7fa9ab');
    for (const s of [-1, 1]) { const q = b.at(f, x + s * r, 0, 2.5); b.post(q[0], q[2], g - 4, g, 0.09, '#eef1ef', 6); }
    const h = 0.8, long = h * SIGN.senter.wide, name = part(f, x + 4.2, x + 4.9 + long); b.bar(name, 0, name.len, top + 0.2, top + 0.5 + h, -0.15, 0.1, '#2c7a45'); b.panel('decal', name, 0.35, 0.35 + long, top + 0.35, top + 0.35 + h, 0.13, '#ffffff', 1, SIGN.senter.cell);
  }
};

const PLASTER = '#e2bd68', TILE = '#a5523d', WHITE = '#efeadd';
/** The old fire station of 1914 in yellow plaster under red tiles, two houses round a yard: the long one with the engines, and the one with the tower where the hoses hung to dry. */
export const station: Build = function* ({ b, y }) {
  const house = (f: ReturnType<typeof wall>, deep: number, high: number, ridge: number, floors: number): number => {
    const g = Math.min(...ground(f, deep).map(([u, v]) => y(u, -v))), storey = (high - 1) / floors;
    for (const s of block(f, deep)) { pierced(b, 'yellow', s, g - 1, g + high, PLASTER, holes(s.len, g + 0.6, { w: 1.15, h: Math.min(1.8, storey - 1.2), sill: 0.8, storey, floors, bay: 3.1, cell: GLASS.white }, 0.15)); b.bar(s, 0, s.len, g - 1, g + 0.55, 0, 0.08, '#8b857b'); b.bar(s, 0, s.len, g + 0.6 + storey, g + 0.8 + storey, 0, 0.08, WHITE); }
    hipped(b, f, deep, g + high, g + ridge, TILE); return g;
  };
  // The long house, its ridge along the street, and the low hall with the red gates.
  const g = house(wall(2221.1, -2257.2, 2203.6, -2221.2), 13.4, 9, 12.6, 3), hall = wall(2226, -2223.6, 2232.9, -2237.8);
  for (const s of block(hall, 6)) b.panel('yellow', s, 0, s.len, g - 1, g + 5, 0, PLASTER);
  b.cap(ground(hall, 6), g + 5, TILE); b.bar(hall, -0.1, hall.len + 0.1, g + 4.85, g + 5.1, -0.1, 0.2, WHITE);
  for (let i = 0; i < 3; i++) { const x = 2.8 + i * 5; b.bar(hall, x - 1.9, x + 1.9, g - 1, g + 3.9, 0, 0.06, WHITE); b.panel('stone', hall, x - 1.6, x + 1.6, g - 1, g + 3.6, 0.1, '#a2332b', 1, PLAIN); b.panel('glass', hall, x - 1.3, x + 1.3, g + 2.2, g + 3.3, 0.13, '#ffffff', 1, GLASS.ribbon); }
  yield;
  house(wall(2223.8, -2266.2, 2246.2, -2255.4), 14.5, 11.6, 16.4, 3); yield;
  const tower = wall(2232.4, -2285.3, 2229.6, -2278.8), t = y(2234, -2281);
  for (const s of block(tower, 6)) { const tall: Hole[] = [3.2, 7.4, 11.4].map((h) => ({ x: s.len / 2, w: 0.9, y0: t + h, y1: t + h + 1.7, depth: 0.2, rise: 0.45, fill: GLASS.white })); for (const e of [-0.95, 0, 0.95]) tall.push({ x: s.len / 2 + e * 1.35, w: 0.85, y0: t + 14.6, y1: t + 16.6, depth: 0.25, rise: 0.42, fill: GLASS.dark }); pierced(b, 'yellow', s, t - 1, t + 17.6, PLASTER, tall); b.bar(s, -0.1, s.len + 0.1, t + 13.8, t + 14.05, 0, 0.14, WHITE); }
  hipped(b, tower, 6, t + 17.6, t + 20.4, TILE, 0.6);
};

/** The yellow wall of the mill along the street north of it. */
export const YELLOW = [[2341.5, -2424], [2350.5, -2441], [2360.5, -2461], [2364.5, -2480], [2365.5, -2494]] as const;
const DARK = '#c39b8d';
/** Bjølsen Valsemølle, the flour mill by the Akerselva: dark brick in tall blind arches with rows of round-headed windows, and a stepped gable at each end. */
export const mill: Build = function* ({ b, y }) {
  const f = wall(2299.6, -2350, 2332.8, -2408.4), deep = 22.8, eaves = 97.3, ridge = 102.4, [east, north, west, south] = block(f, deep);
  for (const s of [east, west]) {
    const n = 13, w = s.len / n, g = (x: number): number => { const q = b.at(s, x, 0, 1); return y(q[0], -q[2]); }, foot = Math.min(g(0), g(s.len));
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w, list: Hole[] = [];
      for (const [t, h] of [[84.4, 2.1], [88, 2.2], [91.7, 2.3]]) if (t > Math.max(g(x - 1), g(x + 1)) + 0.2) list.push({ x: w / 2, w: 1.6, y0: t, y1: t + h, depth: 0.25, rise: t > 91 ? 0.8 : 0.3, fill: GLASS.dark });
      // The wall of each bay lies a hand's breadth back from the piers, under an arch.
      pierced(b, 'brick', part(s, x - w / 2, x + w / 2, -0.3), foot - 1, 95.2, DARK, list, s === east);
      b.pierce('brick', part(s, x - w / 2, x + w / 2), 0, w, foot - 1, eaves, DARK, [{ x: w / 2, w: w - 1.3, y0: foot - 0.6, y1: 95, depth: 0.3, rise: (w - 1.3) / 2 }]);
      if (i % 5 === 4) yield;
    }
    b.bar(s, 0, s.len, eaves - 0.45, eaves, 0, 0.3, '#6d4a40');
  }
  yield;
  for (const s of [south, north]) {
    const g = Math.min(...[2, 11, 20].map((x) => { const q = b.at(s, x, 0, 1); return y(q[0], -q[2]); })), list = holes(s.len, 80.6, { w: 1.6, h: 2.1, sill: 0.2, storey: 3.7, floors: 4, bay: 4.4, cell: GLASS.dark, rise: 0.4, skip: (_, k) => 80.8 + k * 3.7 < g + 0.2 });
    pierced(b, 'brick', s, g - 1, eaves, DARK, list); for (const x of [0.35, s.len - 0.35]) b.slab('brick', s, x - 0.6, x + 0.6, g - 1, eaves, 0, 0.35, DARK);
    stepped(b, s, 0, s.len, eaves, ridge + 1.1, 5, DARK, '#5a4640'); const eye = { x: s.len / 2, w: 2.2, y1: eaves + 3.4, rise: 1.1 }; b.hood('brick', s, eye, 0.3, 0.12, '#d8b5a8', eaves + 0.9); b.panel('glass', s, eye.x - 0.8, eye.x + 0.8, eaves + 1, eaves + 3, 0.04, '#ffffff', 0.9, GLASS.dark);
  }
  saddle(b, f, deep, eaves, ridge, '#55555a', 0.3, -0.4); yield;
  fence(b, y, YELLOW, 2.2, '#d8b469', '#4c4a49');
};
