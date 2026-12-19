import type { Face, Opening, Point } from '../../landmarks/builder';
import { PLAIN, face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Model, ngon } from './kit';
import { DECAL, WINDOW } from './textures';

/**
 * Glasmagasinet on Stortorvet (the middle part 1899). Frame from the OSM footprint: v = 0 is the front towards the square,
 * u = 0 the corner by Møllergata. Three houses in a row: yellow brick with stone, all stone with a tower, and grey concrete
 * slabs under a metal roof. Heights are measured off photographs, with the 5 m bays of the side as a scale.
 */
const G = 10.9, DEEP = 7;
const GREY = '#a9a198', STONE = '#b5aa9a', SLAB = '#a39c92', YELLOW = '#dcb88c', NAVY = '#26304f', SLATE = '#5d6166', METAL = '#8d989b', DARK = '#3a3c40';

interface Style { layer: 'yellow' | 'stone'; css: string; bays: number; windows: number; rows: [number, number][]; top: number; arched: boolean }
const OLD: [number, number][] = [[9, 11.2], [12.2, 14.2], [15.2, 16.9]], NEW: [number, number][] = [[8.9, 11], [12.2, 14.3]];

export function glasmagasinet(): Model {
  const m = new Model();
  const old: Plan = [[0.8, 4.4], [5.5, 0], [36.1, 1.2], [36.1, 24], [0, 25.4]], mid: Plan = [[36.1, 0.4], [53.1, 1.4], [53.1, 24], [36.1, 24]], slab: Plan = [[53.1, 2.3], [69.4, 2.8], [67.8, 46.9], [53.1, 46.9]];
  const rest: Plan = [[0, 25.4], [64, 25.4], [63.6, 55], [50.2, 56.2], [6.4, 58.9], [2, 55.2]];

  // Yellow brick: the corner, the front and the side towards Møllergata.
  const y: Style = { layer: 'yellow', css: YELLOW, bays: 7, windows: 2, rows: OLD, top: 17.6, arched: true };
  const [corner, front, , , side] = walls(old);
  facade(m, front, y); facade(m, corner, { ...y, bays: 1 }); facade(m, side, { ...y, bays: 5 });
  for (const f of [corner, front, side]) for (let i = 0; i <= (f === corner ? 1 : f === side ? 5 : 7); i++) { const x = (i / (f === corner ? 1 : f === side ? 5 : 7)) * f.len; m.slab('stone', f, Math.max(0, x - 0.28), Math.min(f.len, x + 0.28), G + 8.4, G + 17.3, 0, 0.12, STONE, 1, false); }
  mansard(m, old, 17.6, 22.8, SLATE, [true, true, false, false, true]);
  // Turret over the cut corner.
  const t = corner.len / 2, gx0 = t - 2.1, gx1 = t + 2.1;
  m.wall('yellow', corner, gx0, gx1, G + 17.6, G + 20.8, YELLOW, m.row([t], 1.3, G + 18.2, G + 20.4, WINDOW.sash, true)); m.gable('stone', corner, gx0, gx1, G + 20.8, 2.4, STONE, STONE, false);
  const hub = m.at(corner, t, 0, -2.2); m.loft(ngon(hub[0], hub[2], 2.7, 8), G + 19.5, ngon(hub[0], hub[2], 2.2, 8), G + 23.4, SLATE); m.spire(ngon(hub[0], hub[2], 2.5, 8), G + 23.4, G + 27.6, SLATE); m.post(hub[0], hub[2], G + 27.4, G + 29, 0.06, DARK, 4);

  // The stone front with its gable, party walls and lantern.
  const s: Style = { layer: 'stone', css: STONE, bays: 5, windows: 2, rows: OLD, top: 17.6, arched: true }, f = walls(mid)[0], c = f.len / 2;
  facade(m, f, s); mansard(m, mid, 17.6, 23, SLATE, [true, false, false, false]);
  m.wall('stone', f, c - 2.3, c + 2.3, G + 17.6, G + 21.6, STONE, m.row([c - 0.95, c + 0.95], 1.2, G + 18.4, G + 20.6)); m.gable('stone', f, c - 2.3, c + 2.3, G + 21.6, 1.9, STONE, STONE, false);
  for (const x of [c - 2.3, c + 2.3]) { m.slab('stone', f, x - 0.35, x + 0.35, G + 8, G + 21.8, 0, 0.35, STONE); const q = m.at(f, x, 0, 0); m.pinnacle(q[0], q[2], G + 21.8, 0.3, 0.8, 2, STONE, STONE); }
  for (const x of [0.3, f.len - 0.3]) for (const [o, h] of [[0, 19.6], [-1.8, 22], [-3.6, 24.4]]) { m.crate('stone', f, x - 0.35, x + 0.35, G + 16, G + h, o - 1.8, o, STONE); const q = m.at(f, x, 0, o - 0.5); m.pinnacle(q[0], q[2], G + h, 0.27, 0.6, 1.5, STONE, STONE); }
  const l = m.at(f, c, 0, -5), ring = ngon(l[0], l[2], 1.7, 8); m.loft(ngon(l[0], l[2], 3.6, 8), G + 22, ring, G + 26, SLATE); m.loft(ring, G + 26, ngon(l[0], l[2], 1.5, 8), G + 28.4, METAL); m.cap(ngon(l[0], l[2], 1.9, 8), G + 28.4, METAL);
  for (const w of walls(ngon(l[0], l[2], 1.85, 8))) m.panel('decal', w, 0, w.len, G + 28.4, G + 29.3, 0, '#ffffff', 1, DECAL.fence); m.post(l[0], l[2], G + 28.4, G + 33.5, 0.07, '#d5d7d6', 5);
  // Main entrance: columns, an arch of carving and the doors.
  m.panel('glass', f, c - 1.15, c + 1.15, G, G + 3.6, 0.1, '#ffffff', 1, WINDOW.entrance);
  for (const e of [-1, 1]) { const q = m.at(f, c + e * 1.5, 0, 0.45); m.tube([{ p: [q[0], G - 2, q[2]], r: 0.3 }, { p: [q[0], G + 4, q[2]], r: 0.25 }], STONE, 8); }
  m.slab('stone', f, c - 2, c + 2, G + 4, G + 4.8, 0, 0.85, STONE); m.archivolt('stone', f, c, G + 4.8, 1.2, 0.5, 0.6, STONE);

  // Grey slabs, with the long side towards the cathedral.
  const b: Style = { layer: 'stone', css: SLAB, bays: 3, windows: 2, rows: NEW, top: 15.3, arched: false }, [bf, bs] = walls(slab);
  facade(m, bf, b); facade(m, bs, { ...b, bays: 8, windows: 3 }); mansard(m, slab, 15.3, 19.9, METAL, [true, true, false, false]);
  m.panel('stone', { ...bf, u: 53.1, v: 22, du: 0, dv: -1, len: 20 }, 0, 20, G + 15, G + 20, 0, SLAB);
  // Everything behind: plain fronts with rows of windows and a flat roof.
  for (const w of walls(rest).slice(1)) {
    const n = Math.max(1, Math.round(w.len / 3.4)), xs = Array.from({ length: n }, (_, i) => ((i + 0.5) / n) * w.len), o: Opening[] = [];
    if (w.len > 3) for (const [a, z] of [[0.6, 3.2], [4.6, 6.8], [8.6, 10.6], [12.2, 14.2]]) o.push(...m.row(xs, 1.7, G + a, G + z, a < 1 ? WINDOW.shop : WINDOW.sash));
    m.wall('stone', w, 0, w.len, DEEP, G + 16.4, GREY, o); m.slab('stone', w, 0, w.len, G + 16, G + 16.4, 0, 0.3, GREY);
  }
  m.cap(rest, G + 16.3, '#77787a'); m.cap(old, G + 17.55, '#77787a'); m.cap(mid, G + 17.55, '#77787a');
  m.crate('stone', face([20, 34], [44, 34]), 0, 24, G + 16, G + 19.4, -12, 0, '#8f9294');

  sign(m, front, 13.5, 26, G + 18.3, 1.2, 0.95); sign(m, bf, 1.6, 14.6, G + 16.4, 0.8, 0.7); sign(m, bs, 24, 41, G + 16.4, 0.8, 0.7);
  for (const [w, x, z] of [[front, 18, 23], [bf, 12, 22]] as [Face, number, number][]) { const q = m.at(w, x, 0, -3.4); m.post(q[0], q[2], G + 18, G + z + 5, 0.07, '#e4e4e0', 5); }
  m.prism(old, DEEP, G + 20); m.prism(mid, DEEP, G + 20); m.prism(slab, DEEP, G + 17); m.prism(rest, DEEP, G + 16);
  return m;
}

/** Shop windows below, tall lights with blue awnings over them, then the upper floors. */
function facade(m: Model, f: Face, s: Style): void {
  const w = f.len / s.bays, o: Opening[] = [], upper: Opening[] = [], split = G + 8.2, wide = w - (s.arched ? 1.05 : 0.95);
  for (let i = 0; i < s.bays; i++) {
    const x = (i + 0.5) * w;
    o.push({ x, w: wide, y0: G + 0.45, y1: G + 3.5, depth: 0.45, fill: WINDOW.shop }, { x, w: wide, y0: G + 4.4, y1: s.arched ? G + 6.2 : G + 7, depth: 0.45, fill: WINDOW.mezzanine });
    awning(m, f, x, wide + 0.1, G + 3.6, 0.95, 0.75);
    if (s.arched) { // a shallow arch with its own awning, and a carved keystone
      awning(m, f, x, wide + 0.1, G + 7, 0.85, 1.05); m.slab('stone', f, x - 0.25, x + 0.25, G + 7, G + 7.8, 0, 0.35, s.css); m.slab('stone', f, x - wide / 2 - 0.1, x + wide / 2 + 0.1, G + 7.05, G + 7.35, 0, 0.18, s.css, 1.05);
    } else m.slab('stone', f, x - wide / 2, x + wide / 2, G + 7, G + 7.35, 0, 0.3, NAVY);
    const gap = s.arched ? Math.min(1.65, w * 0.44) : Math.min(1.75, w * 0.33), ww = s.arched ? Math.min(1.1, gap * 0.7) : gap * 0.72;
    for (let j = 0; j < s.windows; j++) {
      const q = x + (j - (s.windows - 1) / 2) * gap;
      for (const [a, b] of s.rows) {
        upper.push({ x: q, w: ww, y0: G + a, y1: G + b, depth: 0.28, fill: WINDOW.sash });
        m.slab('stone', f, q - ww / 2 - 0.14, q + ww / 2 + 0.14, G + a - 0.2, G + a, 0, 0.16, STONE); if (s.arched) m.slab('stone', f, q - ww / 2 - 0.14, q + ww / 2 + 0.14, G + b, G + b + 0.3, 0, 0.1, STONE, 1.04);
      }
    }
    if (s.arched && s.layer === 'yellow') for (const e of [-1, 1]) m.slab('stone', f, x + e * (gap / 2 + ww / 2 + 0.16) - 0.13, x + e * (gap / 2 + ww / 2 + 0.16) + 0.13, G + 8.6, G + 17, 0, 0.06, STONE, 1, false);
  }
  m.wall('stone', f, 0, f.len, DEEP, split, s.arched ? STONE : s.css, o);
  m.wall(s.layer, f, 0, f.len, split, G + s.top, s.css, upper);
  for (let i = 0; i <= s.bays; i++) { const x = i * w; m.slab('stone', f, Math.max(0, x - 0.36), Math.min(f.len, x + 0.36), DEEP, s.arched ? split - 0.2 : G + s.top - 0.5, 0, 0.16, s.arched ? STONE : s.css, 0.97, false); }
  m.slab('stone', f, 0, f.len, split - 0.25, split + 0.1, 0, 0.32, STONE); m.slab('stone', f, 0, f.len, G + s.top - 0.35, G + s.top, 0, s.arched ? 0.6 : 0.35, STONE);
  if (s.arched) { const n = Math.round(f.len / 0.7); for (let i = 0; i < n; i++) m.slab('stone', f, ((i + 0.3) * f.len) / n, ((i + 0.7) * f.len) / n, G + s.top - 0.65, G + s.top - 0.35, 0, 0.4, STONE, 0.92, false); }
}

function awning(m: Model, f: Face, x: number, w: number, y: number, out: number, drop: number): void {
  const a = x - w / 2, b = x + w / 2, p = (h: number, u: number, o: number): Point => m.at(f, u, h, o);
  m.quad('stone', p(y - drop, a, out), p(y - drop, b, out), p(y, b, 0.05), p(y, a, 0.05), NAVY, PLAIN, 1.15); m.panel('stone', f, a, b, y - drop - 0.22, y - drop, out, NAVY, 0.9, PLAIN);
  m.quad('stone', p(y - drop, a, 0), p(y - drop, a, out), p(y, a, 0.05), p(y, a, 0.05), NAVY, PLAIN, 0.8); m.quad('stone', p(y - drop, b, out), p(y - drop, b, 0), p(y, b, 0.05), p(y, b, 0.05), NAVY, PLAIN, 0.8);
}

/** Steep roof up to a flat top, with skylights or dormers on the sides that are seen. */
function mansard(m: Model, p: Plan, y: number, top: number, css: string, seen: boolean[]): void {
  const q = grow(p, -3), o = grow(p, 0.3);
  walls(p).forEach((f, i) => {
    const j = (i + 1) % p.length, a = o[i], b = o[j], c = q[j], d = q[i];
    m.slope([a[0], G + y, a[1]], [b[0], G + y, b[1]], [c[0], G + top, c[1]], [d[0], G + top, d[1]], css);
    if (!seen[i]) return;
    const n = Math.round(f.len / 2.6), rise = (top - y) / 3.3;
    for (let k = 0; k < n; k++) { // skylights lying in the slope
      const x = ((k + 0.5) / n) * f.len; if (x < 1.5 || x > f.len - 1.5) continue;
      const g = (h: number, s: number): Point => m.at(f, x + s, G + y + h, 0.3 - h / rise + 0.07);
      m.quad('glass', g(1, -0.5), g(1, 0.5), g(2.2, 0.5), g(2.2, -0.5), '#ffffff', WINDOW.skylight); if (k % 2) m.quad('glass', g(3, -0.45), g(3, 0.45), g(3.9, 0.45), g(3.9, -0.45), '#ffffff', WINDOW.skylight);
    }
  });
  m.cap(q, G + top, css, 0.9);
}

/** Letters standing in front of the roof on a thin frame. */
function sign(m: Model, f: Face, x0: number, x1: number, y: number, out: number, k: number): void {
  const h = ((x1 - x0) * 160) / 1024 * 1.15;
  m.panel('decal', f, x0, x1, y, y + h, out - 1.0 * k, '#ffffff', 1, DECAL.glas);
  for (const e of [0.1, 0.9]) m.panel('stone', f, x0, x1, y + h * e - 0.03, y + h * e + 0.03, out - 1.06 * k, DARK, 1, PLAIN);
}
