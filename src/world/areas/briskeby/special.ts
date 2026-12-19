import { grow, walls } from '../../jernbanetorget/kit';
import type { Face, Opening, Point } from '../../landmarks/builder';
import { PLAIN, type Works } from '../karljohan/kit';
import { corners } from '../karljohansgate/houses';
import { GLASS } from '../karljohansgate/textures';
import { block, site, type Levels } from './parts';
import { SIGN } from './textures';

/** What only one house has, by number in OpenStreetMap. Built in the far view as well, so it is kept simple. */
export const SPECIAL: Record<number, (b: Works, p: number[], at: Levels) => void> = {
  /** Uranienborg skole: both ends and the middle are a floor higher, with round-arched windows and roofs of their own. */
  129376625: (b, p, { top }) => {
    const s = site(p), css = '#e3bd62', trim = '#f6f1e2', y = top + 0.2, high = y + 4.4;
    for (const [u0, v0, u1, v1] of [[0.5, 0.1, 10.5, 21.8], [28.5, 0, 38.3, 21.7], [56.2, 0.1, 66.2, 22.5]] as const) {
      const q = block(s, u0, v0, u1, v1);
      for (const f of walls(q)) { const n = Math.round(f.len / 3.1), w = f.len / n; b.wall('yellow', f, 0, f.len, y - 0.4, high, css, Array.from({ length: n }, (_, i): Opening => ({ x: (i + 0.5) * w, w: 1.5, y0: y + 0.9, y1: y + 3.6, depth: 0.25, arch: true, fill: GLASS.cross }))); for (let i = 0; i <= n; i++) { const x = Math.max(0.3, Math.min(f.len - 0.3, i * w)); b.bar(f, x - 0.28, x + 0.28, y, high - 0.4, 0, 0.14, trim); } b.bar(f, 0, f.len, y + 0.6, y + 0.85, 0, 0.18, trim); }
      b.cornice(q, high - 0.4, [[0.3, 0.2], [0.3, 0.45], [0.2, 0.7]], trim);
      const r = grow(q, 0.7), tip = [s.at((u0 + u1) / 2, v0 + 5), s.at((u0 + u1) / 2, v1 - 5)].map(([a, c]): Point => [a, high + 3.4, c]), e = r.map(([a, c]): Point => [a, high + 0.4, c]);
      b.quad('top', e[0], e[1], tip[0], tip[0], '#696e72', [0, 0, 3, 1.5]); b.quad('top', e[1], e[2], tip[1], tip[0], '#696e72', [0, 0, 5, 1.5]); b.quad('top', e[2], e[3], tip[1], tip[1], '#696e72', [0, 0, 3, 1.5]); b.quad('top', e[3], e[0], tip[0], tip[1], '#696e72', [0, 0, 5, 1.5]);
    }
  },
  /** The green kiosk on Valkyrie plass, under a steep roof. */
  415270740: (b, p, { base }) => {
    const q = grow(corners(p), 0.75), n = q.length, u = q.reduce((a, c) => a + c[0] / n, 0), v = q.reduce((a, c) => a + c[1] / n, 0), tip: Point = [u, base + 3.4, v];
    q.forEach((c, i) => { const d = q[(i + 1) % n]; b.quad('top', [c[0], base + 0.31, c[1]], [d[0], base + 0.31, d[1]], tip, tip, '#3f6f52', [0, 0, 2, 1]); });
    b.lathe('stone', [u, v], [[0.3, base + 3.1], [0.34, base + 3.7], [0.05, base + 4.6]], '#2f533b', 6);
  },
  /** Vestside: the tower of green glass with the lifts, over the way in. */
  129247161: (b, p, { base, top }) => {
    const f: Face | undefined = walls(corners(p)).filter((w) => w.len > 15 && w.len < 24).sort((a, c) => Math.hypot(b.at(a, a.len / 2, 0)[0] + 430, b.at(a, a.len / 2, 0)[2] - 921) - Math.hypot(b.at(c, c.len / 2, 0)[0] + 430, b.at(c, c.len / 2, 0)[2] - 921))[0]; if (!f) return;
    const a = f.len * 0.5 - 2.6, c = a + 5.2, high = top + 3; b.bar(f, a, c, base - 0.2, high, -3, 1.1, '#3f5a50');
    for (let y = base + 0.1; y < high - 1; y += 2.35) for (let i = 0; i < 3; i++) b.panel('glass', f, a + 0.12 + i * 1.66, a + 1.64 + i * 1.66, y, Math.min(high - 0.3, y + 2.2), 1.13, '#a9dcc0', 1, GLASS.slab);
    b.quad('top', b.at(f, a - 0.2, high, 1.3), b.at(f, c + 0.2, high, 1.3), b.at(f, (a + c) / 2, high + 2.4, -1), b.at(f, (a + c) / 2, high + 2.4, -1), '#6ba58a', PLAIN); for (const x of [a - 0.2, c + 0.2]) b.quad('top', b.at(f, x, high, -3), b.at(f, x, high, 1.3), b.at(f, (a + c) / 2, high + 2.4, -1), b.at(f, (a + c) / 2, high + 2.4, -1), '#6ba58a', PLAIN);
    const { cell, wide } = SIGN.VESTSIDE, w = 0.75 * wide; b.panel('decal', f, (a + c) / 2 - w / 2, (a + c) / 2 + w / 2, base + 0.15, base + 0.9, 1.2, '#ffffff', 1.1, cell);
  },
};
