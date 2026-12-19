import { PLAIN, Town, box4, ground, grow, wallAt, walls, type Place, type Plan } from './kit';
import { noise } from '../../landmarks/builder';
import { DECAL, PANE } from './textures';

const CINEMA = 114727813, RENDER = '#f1f0ea', GREEN = '#8c9a78', DARK = '#6d7a5e', BASE = '#8a8078', EAVES = 13;
/** Raised beds in the turning loop, between the rails on all sides. */
export const BEDS: readonly (readonly [x: number, z: number, turn: number])[] = [[73, -2452.5, 0.2], [73, -2448, 0.1], [73.5, -2443.5, -0.1], [78.5, -2455, 0.3], [79, -2450.5, 0.1], [79, -2446, 0], [80, -2441.5, -0.2], [85.5, -2453, 0.1], [86, -2448.5, 0.1], [86.5, -2444, 0]];

/**
 * John Colletts plass: the old Ullevål cinema, now a lecture hall of the university, with its loggia of green columns over a row of shops, and the
 * kitchen garden in the turning loop. After photographs; the letters on the roof are a newspaper's there, and the name of the cinema here.
 */
export const COLLETTS: Place = {
  name: 'John Colletts plass', at: [66, -2463], r: 34, tall: { [CINEMA]: EAVES },
  *big({ plan, y }) {
    const b = new Town(), p = plan(CINEMA), [low, high] = ground(p, y), g = high, f = wallAt(p, 64, -2468.7), L = f.len, top = g + EAVES, shop = g + 4.6;
    const x0 = 9.8, x1 = L - 9.8, bay = (x1 - x0) / 5, tall = { w: 1.5, h: 3, y: g + 5.7 }, small = { w: 1.35, h: 1.2, y: g + 10.4 };
    // The loggia is one deep opening; what is in it stands on the wall behind.
    const flank = [x0 * 0.28, x0 * 0.72, L - x0 * 0.72, L - x0 * 0.28], wins = flank.flatMap((x) => [{ x, w: tall.w, y0: tall.y, y1: tall.y + tall.h, depth: 0.2, fill: PANE.kino }, { x, w: small.w, y0: small.y, y1: small.y + small.h, depth: 0.2, fill: PANE.small }]);
    b.wall('yellow', f, 0, L, shop, top, RENDER, [...wins, { x: L / 2, w: x1 - x0, y0: shop + 0.4, y1: top - 1.3, depth: 1.7 }]);
    for (const o of wins) { b.trim(f, o, 0.2, GREEN); if (o.w === tall.w) { b.bar(f, o.x - 1.05, o.x + 1.05, o.y1 + 0.2, o.y1 + 0.75, 0, 0.1, GREEN); b.bar(f, o.x - 1.2, o.x + 1.2, o.y1 + 0.75, o.y1 + 0.92, 0, 0.24, DARK); b.bar(f, o.x - 0.8, o.x + 0.8, o.y0 - 0.75, o.y0 - 0.22, 0, 0.08, GREEN); } }
    b.panel('yellow', f, x0, x1, shop + 0.4, top - 1.3, -1.69, '#e9e8e1');
    for (let i = 0; i < 5; i++) {
      const c = x0 + (i + 0.5) * bay, n = { x: c, w: 1.25, y0: g + 10, y1: g + 11.2, depth: 0 };
      b.panel('glass', f, c - 0.62, c + 0.62, n.y0, n.y1, -1.64, '#ffffff', 0.9, PANE.small); for (const [a, e, r, t] of [[-0.85, 0.85, n.y1, n.y1 + 0.2], [-0.85, 0.85, n.y0 - 0.2, n.y0], [-0.85, -0.62, n.y0, n.y1], [0.62, 0.85, n.y0, n.y1]]) b.panel('stone', f, c + a, c + e, r, t, -1.62, GREEN, 1, PLAIN);
      b.panel('stone', f, c - 0.95, c + 0.95, g + 5.1, g + 8.2, -1.64, '#dfe0d5', 1, PLAIN);
      b.panel('decal', f, c - bay / 2 + 0.5, c + bay / 2 - 0.5, shop + 0.4, shop + 1.45, -0.12, '#ffffff', 1, DECAL.balusters); b.bar(f, c - bay / 2, c + bay / 2, shop + 1.42, shop + 1.58, -0.3, 0.02, '#eceee4');
    }
    // Columns in pairs, single ones at the ends.
    for (let i = 0; i <= 5; i++) for (const d of i % 5 ? [-0.5, 0.5] : [i ? -0.35 : 0.35]) { const [u, , v] = b.at(f, x0 + i * bay + d, 0, -0.42); b.lathe('stone', [u, v], [[0.42, shop + 0.4], [0.42, shop + 0.75], [0.33, shop + 0.8], [0.29, top - 1.95], [0.42, top - 1.85], [0.44, top - 1.55]], GREEN, 10); b.box('stone', [u - 0.42, v - 0.42, u + 0.42, v + 0.42], top - 1.55, top - 1.3, DARK); }
    b.bar(f, x0 - 0.5, x1 + 0.5, shop + 0.12, shop + 0.42, 0, 0.18, GREEN);
    b.word(f, 'UNIVERSITETET I OSLO', L / 2 - 4.6, top - 1.12, 0.5, '#4d5a43', 0.04); b.word(f, 'Ragnar Frischs auditorium', L / 2 + 4.4, top - 1.12, 0.5, '#4d5a43', 0.04);
    yield;
    // Shops along the pavement; some have their shutters down.
    const n = 9, w = (L - 1) / n, shows = [PANE.shop, PANE.cafe, PANE.shutter, PANE.shop, PANE.cafe, PANE.shop, PANE.shutter, PANE.shop, PANE.cafe];
    b.wall('stone', f, 0, L, low - 0.8, shop, BASE, shows.map((fill, i) => ({ x: 0.5 + (i + 0.5) * w, w: 3.5, y0: g + 0.35, y1: g + 3.2, depth: 0.35, fill })));
    b.belt(p, shop - 0.1, shop + 0.12, 0.14, '#a49b90');
    for (const [i, css] of [[1, '#3f6a45'], [4, '#3f6a45']] as const) { const x = 0.5 + (i + 0.5) * w; b.quad('stone', b.at(f, x - 1.9, g + 2.75, 1.2), b.at(f, x + 1.9, g + 2.75, 1.2), b.at(f, x + 1.9, g + 3.4, 0.02), b.at(f, x - 1.9, g + 3.4, 0.02), css, PLAIN); b.quad('stone', b.at(f, x + 1.9, g + 2.74, 1.2), b.at(f, x - 1.9, g + 2.74, 1.2), b.at(f, x - 1.9, g + 3.39, 0.02), b.at(f, x + 1.9, g + 3.39, 0.02), css, PLAIN, 0.6); b.panel('stone', f, x - 1.9, x + 1.9, g + 2.5, g + 2.76, 1.2, css, 0.9, PLAIN); }
    for (const [i, word, css] of [[0, 'APOTEK', '#2f7a4a'], [1, 'CAFÉ', '#f0ead8'], [3, 'BLOMSTER', '#f0ead8'], [5, 'KIOSK', '#f2c230'], [7, 'FRISØR', '#f0ead8'], [8, 'BAKERI', '#f0ead8']] as const) b.word(f, word, 0.5 + (i + 0.5) * w, g + 3.62, 0.5, css, 0.05);
    // The other walls: the same windows, plain below.
    for (const q of walls(p)) {
      if (q.u === f.u && q.v === f.v) continue;
      b.panel('stone', q, 0, q.len, low - 0.8, shop, 0, BASE);
      if (q.len < 4) { b.panel('yellow', q, 0, q.len, shop, top, 0, RENDER); continue; }
      for (const o of b.rows('yellow', q, shop, top, RENDER, [{ ...tall, pitch: 4.4, cell: PANE.kino }, { ...small, pitch: 4.4, cell: PANE.small }], 0.2, 1)) b.trim(q, o, 0.2, GREEN);
      for (let x = 3; x < q.len - 1.5; x += 5) b.panel('glass', q, x - 0.8, x + 0.8, g + 1, g + 3, 0.04, '#ffffff', 0.9, PANE.small);
    }
    yield;
    b.cornice(p, top - 0.45, [[0.2, 0.12], [0.25, 0.3], [0.2, 0.5]], '#c9cdbd'); b.cap(p, top + 0.15, '#80837f');
    b.ridge(f, 14.2, top + 0.25, 2.5, 7, '#8f979a', RENDER, 0.6);
    for (const [x, d, r] of [[8, 7, 1], [30, 8, 1.3], [35, 7, 1.6], [38.5, 8, 1.1]]) { const t = b.at(f, x, 0, -d); b.mass(box4(t[0], -t[2], [f.du, -f.dv], r * 1.5, r), top + 1.8, top + 2.9 + r, '#7c8385'); }
    // Letters on a light frame, to be read from both sides.
    const s = { x: 17.5, y: top + 1.35, h: 1.9 }; b.word(f, 'ULLEVÅL KINO', s.x, s.y, s.h, '#2b5fa8', -2.6);
    for (let i = -3; i <= 3; i++) { b.rod(b.at(f, s.x + i * 1.9, top + 0.5, -2.7), b.at(f, s.x + i * 1.9, s.y + 1.6, -2.7), 0.04, '#5a6064'); } for (const h of [0.25, 1.4]) b.rod(b.at(f, s.x - 6, s.y + h, -2.7), b.at(f, s.x + 6, s.y + h, -2.7), 0.035, '#5a6064');
    yield b;
  },
  *small({ y }) {
    const b = new Town('plaster', true), plants = new Town('plaster', true); plants.summer = true;
    // Beds of vegetables and flowers in frames of orange-brown wood, with benches between them.
    BEDS.forEach(([x, z, t], i) => {
      const p = box4(x, z, [Math.cos(t), Math.sin(t)], 3, 1.25), g = y(x, z), [lo] = ground(p, y);
      for (const f of walls(p)) { b.panel('stone', f, 0, f.len, lo - 0.2, g + 0.5, 0, '#b9713c', 1, PLAIN); b.panel('stone', f, 0, f.len, g + 0.24, g + 0.27, 0.01, '#7e4a26', 1, PLAIN); } b.cap(p, g + 0.5, '#a8683a'); const q = grow(p, -0.09); b.cap(q, g + 0.51, '#4a3a28', 1, 'stone');
      for (let k = 0; k < 9; k++) { const a = noise(i * 9 + k) - 0.5, c = noise(i * 9 + k + 0.5) - 0.5; plants.egg([x + Math.cos(t) * a * 2.6, g + 0.56 + noise(k + i) * 0.12, -(z + Math.sin(t) * a * 2.6 + c * 0.8)], [0.28, 0.22 + noise(k + i * 3) * 0.2, 0.26], ['#4f7a33', '#6d9340', '#3f6a2c', '#86a44c'][(k + i) % 4], k, 6); plants.egg([x + Math.cos(t) * a * 2.2 + 0.1, g + 0.84 + noise(k + i) * 0.1, -(z + Math.sin(t) * a * 2.2 + c * 0.7)], [0.07, 0.06, 0.07], ['#e39a2e', '#d8662b', '#f0e2a0', '#8f6aa0'][(k * 3 + i) % 4], 0, 4); }
      b.prism(p, g - 0.2, g + 0.5);
    });
    for (const [x, z, t] of [[76, -2449.5, 1.57], [82.7, -2449, 1.57]]) { const p = box4(x, z, [Math.cos(t), Math.sin(t)], 1.9, 0.45), g = y(x, z); b.plate(p, g + 0.4, g + 0.47, '#9a6b42'); for (const e of [-0.75, 0.75]) b.mass(box4(x + Math.cos(t) * e, z + Math.sin(t) * e, [Math.cos(t), Math.sin(t)], 0.08, 0.4), g - 0.1, g + 0.4, '#33383a'); b.prism(p, g, g + 0.47); }
    yield b; yield plants;
  },
};
/** For the tests: the outline of a bed. */
export const bed = ([x, z, t]: readonly [number, number, number]): Plan => box4(x, z, [Math.cos(t), Math.sin(t)], 3, 1.25);
