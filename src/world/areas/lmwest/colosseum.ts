import type { Cell, Face } from '../../landmarks/builder';
import { PLAIN, face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { ngon } from '../stortorvet/kit';
import { WINDOW } from '../stortorvet/textures';
import { Landmark, SEAMS, SIGN } from './kit';
import { COLOSSEUM } from './plan';

/**
 * Colosseum kino: a dome of dark metal 46 m across on a round wall of pale plaster, with low aisles around it and, towards the street, a tall
 * narrow front over a wide canopy that carries a lit pillar at each end. The laser gives the curve of the dome and every height; bays, windows
 * and doors are from photographs. The pictures on the screen and in the cases are made up.
 */
const G = COLOSSEUM.ground, PLASTER = '#d8ccb2', TRIM = '#e2d8c2', METAL = '#3b3936', COPPER = '#4d5a55', DARK = '#1d1f22', PANE: Cell = [0.65, 0.775, 0.73, 0.9];
/** The dome: how far from the middle, and how high over the street. */
const DOME = [[23.15, 12.6], [22.75, 14], [22, 15.8], [21, 17.6], [19.7, 19.7], [18, 22], [15.8, 24.6], [13.2, 27.1], [10.2, 29.4], [7, 30.8], [3.6, 31.5], [0, 31.8]] as const;
/** The low part all round it. */
const LOW: Plan = [[15.1, 20], [15.9, 23], [15.6, 29.9], [8.7, 30.3], [-9.7, 30.6], [-9.7, 19.8], [-17, 21.2], [-26.5, 10.7], [-27, 7.3], [-11.3, -26.8], [11.4, -26.8], [26.2, 7.9]];
const FRONT = -33.75;

export function colosseum(): Landmark {
  const m = new Landmark();
  aisles(m); dome(m); lantern(m); behind(m); front(m); canopy(m); doors(m);
  return m;
}

function aisles(m: Landmark): void {
  const top = G + 4.35;
  walls(LOW).forEach((f, i) => {
    if (i === 9) return; // behind the front
    if (f.len < 9) { m.panel('stone', f, 0, f.len, G - 1.2, top, 0, PLASTER, 0.96, PLAIN); return; }
    // Pilasters with a dark window in each bay between them.
    const n = Math.round(f.len / 3.1), w = f.len / n;
    m.wall('stone', f, 0, f.len, G - 1.2, top, PLASTER, Array.from({ length: n }, (_, k) => ({ x: (k + 0.5) * w, w: w - 1.1, y0: G + (k % 4 === 2 ? 0.05 : 0.95), y1: G + 3.45, depth: 0.42, fill: k % 4 === 2 ? WINDOW.black : WINDOW.sash })));
    for (let k = 0; k <= n; k++) m.bar(f, Math.max(0, k * w - 0.34), Math.min(f.len, k * w + 0.34), G - 1, top - 0.45, 0, 0.14, TRIM);
  });
  m.belt(LOW, top - 0.45, top - 0.12, 0.2, TRIM); m.belt(LOW, top - 0.12, top + 0.1, 0.42, COPPER);
  m.cap(LOW, top + 0.02, '#565d5b'); m.prism(LOW, G - 1, top);
}

function dome(m: Landmark): void {
  const n = 72, top = G + DOME[0][1];
  m.lathe('stone', [0, 0], [[22.9, G + 4], [22.9, top]], PLASTER, n); m.lathe('stone', [0, 0], [[22.9, top - 1.1], [23.05, top - 1.05], [23.05, top - 0.75], [22.9, top - 0.7]], TRIM, n);
  m.lathe('stone', [0, 0], [[22.9, top - 0.28], [23.5, top - 0.22], [23.5, top], [23.1, top + 0.06]], COPPER, n);
  const at = (r: number, y: number, a: number): [number, number, number] => [Math.cos(a) * r, G + y, Math.sin(a) * r];
  let v = 0;
  for (let j = 1; j < DOME.length; j++) {
    const [r0, y0] = DOME[j - 1], [r1, y1] = DOME[j], long = Math.hypot(r1 - r0, y1 - y0) / SEAMS, turns = r0 > 14 ? 24 : r0 > 7.5 ? 12 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
      m.tiles.quad('top', at(r0, y0, a), at(r0, y0, b), at(r1, y1, b), at(r1, y1, a), METAL, [(i / n) * turns, v, ((i + 1) / n) * turns, v + long], 1);
    }
    v += long;
  }
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; m.tube(DOME.slice(0, -1).map(([r, y]) => ({ p: at(r + 0.02, y + 0.02, a), r: 0.17 })), '#2f2e2c', 5); }
  const round = ngon(0, 0, 22.9, 24); m.prism(round, G, top);
}

/** The vent on the crown: eight fins around slatted sides. */
function lantern(m: Landmark): void {
  const y0 = G + 31.1, y1 = G + 37, p = ngon(0, 0, 2.15, 8, Math.PI / 8);
  for (const f of walls(p)) { m.panel('glass', f, 0, f.len, y0, y1 - 0.5, 0, '#d9d2bd', 1, WINDOW.louvre); m.panel('stone', f, 0, f.len, y1 - 0.5, y1, 0.02, COPPER, 1, PLAIN); }
  m.cap(p, y1, COPPER);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f: Face = { u: c * 1.7 + s * 0.09, v: s * 1.7 - c * 0.09, du: c, dv: s, len: 1.6 };
    m.crate('stone', f, 0, 1.55, y0 - 0.5, y1 + 0.35, -0.18, 0, COPPER);
  }
}

/** The tall house at the back, with the smaller halls. */
function behind(m: Landmark): void {
  const p: Plan = [[-9.7, 16], [8.7, 16], [8.7, 30.9], [-9.7, 30.9]], top = G + 11.5, w = walls(p);
  w.forEach((f, i) => {
    if (i === 0) return; const n = i === 2 ? 5 : 3;
    m.wall('stone', f, 0, f.len, G - 1.2, top, PLASTER, Array.from({ length: n }, (_, k) => ({ x: ((k + 0.5) / n) * f.len, w: 1.1, y0: G + 6.6, y1: G + 8.4, depth: 0.25, fill: WINDOW.sash })));
  });
  m.belt(p, top - 0.35, top + 0.1, 0.3, COPPER); m.cap(p, top, '#565d5b'); m.prism(p, G, top);
}

function front(m: Landmark): void {
  // The shoulders between the front and the round wall.
  const y = G + 10.2, side: Plan = [[-10.9, -16], [-10.9, -22.4], [-6.4, -27.6], [6.4, -27.6], [10.9, -22.4], [10.9, -16]];
  walls(side).forEach((f, i) => {
    if (i > 4) return; const open = i === 1 || i === 3 ? [{ x: f.len * 0.36, w: 0.75, y0: G + 5.4, y1: G + 6.7, depth: 0.2, fill: WINDOW.black }] : [];
    m.wall('stone', f, 0, f.len, G, y, PLASTER, open);
  });
  m.belt(side, y - 0.75, y - 0.4, 0.14, TRIM); m.belt(side, y - 0.3, y + 0.05, 0.4, COPPER); m.cap(side, y, '#565d5b');
  // The front itself, a low gable on top.
  const a: [number, number] = [-5.25, FRONT], b: [number, number] = [5.25, FRONT], eaves = G + 10.75, ridge = G + 11.55, plan: Plan = [a, b, [5.25, -20], [-5.25, -20]], w = walls(plan), f = w[0];
  m.panel('stone', f, 0, f.len, G, eaves, 0, PLASTER, 1, PLAIN); m.shape('stone', f, [[0, eaves], [f.len, eaves], [f.len / 2, ridge]], 0, PLASTER);
  for (const q of [w[1], w[3]]) m.wall('stone', q, 0, q.len, G, eaves, PLASTER, [5.6, 8.3].map((h) => ({ x: q === w[1] ? 2 : q.len - 2, w: 0.8, y0: G + h, y1: G + h + 1.15, depth: 0.2, fill: WINDOW.black })));
  for (const s of [-1, 1]) m.quad('top', [s * 5.25, eaves, s < 0 ? -20 : FRONT], [s * 5.25, eaves, s < 0 ? FRONT : -20], [0, ridge, s < 0 ? FRONT : -20], [0, ridge, s < 0 ? -20 : FRONT], '#565d5b', PLAIN);
  // Its mouldings: a thin dark edge, a smooth band and a row of hanging blocks.
  for (const [x0, y0, x1, y1] of [[-0.35, eaves - 0.05, f.len / 2, ridge], [f.len / 2, ridge, f.len + 0.35, eaves - 0.05]]) { m.rake('stone', f, [x0, y0], [x1, y1], 0.2, -0.3, 0.46, COPPER); m.rake('stone', f, [x0, y0 - 0.4], [x1, y1 - 0.4], 0.4, -0.1, 0.28, TRIM); }
  for (let i = 0; i < 12; i++) { const x = 0.45 + i * ((f.len - 0.9) / 11); m.bar(f, x - 0.17, x + 0.17, G + 9.5, G + 10.3, 0, 0.17, PLASTER, 0.95); }
  m.bar(f, 0, f.len, G + 10.28, G + 10.42, 0, 0.2, TRIM);
  for (const s of [w[1], w[3]]) { m.bar(s, 0, s.len, eaves - 0.45, eaves - 0.05, 0, 0.28, TRIM); m.bar(s, 0, s.len, eaves - 0.05, eaves + 0.15, 0, 0.46, COPPER); }
  for (const x of [1.95, f.len / 2, f.len - 1.95]) { // round windows
    const ring = (r: number): [number, number][] => Array.from({ length: 16 }, (_, i) => [x + Math.cos((i / 16) * Math.PI * 2) * r, G + 8.45 + Math.sin((i / 16) * Math.PI * 2) * r]);
    m.shape('stone', f, ring(0.58), 0.05, TRIM); m.shape('stone', f, ring(0.44), 0.07, '#2c3940'); m.panel('stone', f, x - 0.03, x + 0.03, G + 8.02, G + 8.88, 0.09, TRIM, 1, PLAIN); m.panel('stone', f, x - 0.43, x + 0.43, G + 8.42, G + 8.48, 0.09, TRIM, 1, PLAIN);
  }
  // The screen, and the name on the roof.
  m.bar(f, 1.2, f.len - 1.2, G + 4.55, G + 7.95, 0, 0.3, DARK); m.panel('decal', f, 1.32, f.len - 1.32, G + 4.68, G + 7.83, 0.32, '#ffffff', 1, SIGN.screen);
  for (const x of [0.75, f.len - 0.75]) m.bar(f, x - 0.17, x + 0.17, G + 6.2, G + 7, 0, 0.35, '#2c2f33');
  m.panel('decal', f, 0.2, 8.4, ridge + 0.12, ridge + 1.32, -0.35, '#ffffff', 1, SIGN.colosseum);
  for (let i = 0; i < 10; i++) m.rod(m.at(f, 0.35 + i * 0.88, eaves, -0.42), m.at(f, 0.35 + i * 0.88, ridge + 0.5, -0.42), 0.035, DARK);
  m.rod(m.at(f, 0.1, ridge + 0.16, -0.42), m.at(f, 8.5, ridge + 0.16, -0.42), 0.04, DARK);
  m.prism(plan, G, eaves); m.prism(side, G, y);
}

/** The canopy with its rounded corners, the two piers, and the lit pillars that stand on it over them. */
function canopy(m: Landmark): void {
  const r = 2.6, x = 13, v0 = -38.6, v1 = -26, y = G + 3.9, p: Plan = [[x, v1], [-x, v1]];
  for (const s of [-1, 1]) for (let i = 0; i <= 6; i++) { const a = (s < 0 ? Math.PI : Math.PI * 1.5) + (i / 6) * (Math.PI / 2); p.push([s * (x - r) + Math.cos(a) * r, v0 + r + Math.sin(a) * r]); }
  for (const f of walls(p)) { m.panel('stone', f, 0, f.len, y, y + 0.3, 0, COPPER, 1, PLAIN); m.panel('stone', f, 0, f.len, y - 0.28, y, -0.16, '#8c8676', 1, PLAIN); }
  m.cap(p, y - 0.28, '#b9ae97', 0.8, 'stone'); m.belt(p, y + 0.22, y + 0.34, 0.12, COPPER);
  const inner = grow(p, -3.4); m.loft(p, y + 0.34, inner, y + 0.75, COPPER); m.cap(inner, y + 0.75, '#53605b');
  for (const s of [-1, 1]) {
    const u = s * 8.35, v = -36.4; m.box('stone', [u - 0.62, v - 0.55, u + 0.62, v + 0.55], G - 1, y - 0.28, PLASTER); m.box('stone', [u - 0.66, v - 0.59, u + 0.66, v + 0.59], G - 1, G + 0.55, '#8d9094'); m.block([u - 0.65, v - 0.6, u + 0.65, v + 0.6], G - 1, y);
    m.tube([{ p: [u, y + 0.3, v], r: 0.72 }, { p: [u, y + 0.85, v], r: 0.62 }], '#2d3133', 12);
    const lo = ngon(u, v, 0.6, 4, Math.PI / 4), hi = ngon(u, v, 0.47, 4, Math.PI / 4), y0 = y + 0.85, y1 = G + 10.35;
    lo.forEach((a, i) => { const b = lo[(i + 1) % 4], c = hi[(i + 1) % 4], d = hi[i]; m.quad('brick', [a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], '#e9ece2', PLAIN); m.rod([a[0], y0, a[1]], [d[0], y1, d[1]], 0.075, '#26292b'); });
    for (let j = 1; j < 6; j++) { const t = j / 6, q = ngon(u, v, 0.615 - 0.13 * t, 4, Math.PI / 4), h = y0 + (y1 - y0) * t; m.loft(q, h - 0.045, q, h + 0.045, '#26292b', false); }
    m.tube([{ p: [u, y1, v], r: 0.5 }, { p: [u, y1 + 0.16, v], r: 0.62 }, { p: [u, y1 + 0.42, v], r: 0.62 }], '#26292b', 14);
  }
}

/** What is under the canopy: glass doors in a dark frame, picture cases beside them, tall windows further out. */
function doors(m: Landmark): void {
  const f = face([-5.25, FRONT], [5.25, FRONT]), mid = f.len / 2;
  m.bar(f, mid - 3.4, mid + 3.4, G - 0.2, G + 3.6, 0, 0.55, '#191b1e'); for (let i = 0; i < 6; i++) m.panel('glass', f, mid - 3.2 + i * 1.07, mid - 2.2 + i * 1.07, G + 0.06, G + 2.6, 0.57, '#ffffff', 1, i === 2 || i === 3 ? [0.51, 0.03, 0.57, 0.24] : PANE);
  m.panel('decal', f, mid - 1.7, mid + 1.7, G + 2.82, G + 3.32, 0.58, '#f3ead2', 1, SIGN.colosseum);
  const wide = face([-11.2, -26.85], [11.2, -26.85]);
  for (const [x, s] of [[1.75, 1], [wide.len - 1.75, -1]] as const) { m.panel('glass', wide, x - 1.05, x + 1.05, G + 0.3, G + 3.1, 0.04, '#ffffff', 0.95, WINDOW.sash); m.bar(wide, x + s * 2.4 - 0.5, x + s * 2.4 + 0.5, G, G + 2.5, 0, 0.08, '#4a3526'); }
  m.panel('stone', wide, 0, wide.len, G - 1, G + 4.2, 0, PLASTER, 0.96, PLAIN);
  for (const s of [-1, 1]) { const x = mid + s * 4.35; m.bar(f, x - 0.8, x + 0.8, G + 0.85, G + 2.75, 0, 0.18, '#202327'); m.panel('decal', f, x - 0.7, x + 0.0, G + 1, G + 2.6, 0.2, '#ffffff', 1, SIGN.poster); m.panel('decal', f, x + 0.04, x + 0.74, G + 1, G + 2.6, 0.2, '#ffffff', 1, SIGN.poster2); }
  for (const [a, b] of [[[-5.25, -26.85], [-5.25, FRONT]], [[5.25, FRONT], [5.25, -26.85]]] as [[number, number], [number, number]][]) { const q = face(a, b); m.panel('glass', q, 2.2, 4.6, G + 0.3, G + 3.1, 0.04, '#ffffff', 0.95, WINDOW.sash); }
}
