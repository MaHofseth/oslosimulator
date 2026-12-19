import { drum, type Face, type Opening, type Point } from '../../landmarks/builder';
import { PLAIN, face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Model, ahead, disc, ngon, type P2 } from './kit';
import { DECAL, WINDOW } from './textures';

/**
 * Oslo domkirke (1697, tower and gables by Chateauneuf 1848-50). Frame from the OSM footprint: v = 0 is the front of the
 * tower towards Stortorvet, u = 0 the north transept towards the tracks. Plan from OSM way 33204291; heights are worked out
 * from photographs to about a metre, as no published ones were found.
 */
const G = 10.5, DEEP = 5;                       // the churchyard; the ground falls to 8.7 by the north transept
const EAVES = G + 10.4, RIDGE = G + 19.6, TOWER = G + 35.2;
const BRICK = '#cbbcbe', STONE = '#bfb9ad', PLINTH = '#b99a8c', TILES = '#5a5f68', COPPER = '#8a7a70', DARK = '#5a4f49', GILT = '#c79a3c', GREEN = '#7fae98';

export function domkirken(): Model {
  const m = new Model();
  const side = (a: P2, b: P2, xs: number[]) => long(m, face(a, b), xs);
  side([14.4, 25.4], [14.4, 11.2], [2.6, 7.1, 11.6]); side([29.9, 11.2], [29.9, 25.4], [2.6, 7.1]);
  side([0, 25.4], [14.4, 25.4], [2.8, 7.2, 11.6]); side([29.9, 25.4], [44.7, 25.4], [6.6, 11]);
  side([44.7, 41], [30.2, 41], [2.6]); side([14.4, 41], [0, 41], [11.6]);
  side([30.2, 41], [30.2, 59.4], [12.6, 16]); side([14.4, 59.4], [14.4, 41], [2.6, 7]);
  gable(m, face([0, 41], [0, 25.4]), true); gable(m, face([44.7, 25.4], [44.7, 41]), true); gable(m, face([30.2, 59.4], [14.4, 59.4]), false);

  // The corners of the nave on both sides of the tower.
  for (const [a, b] of [[14.4, 15.6], [28.7, 29.9]]) { const f = face([a, 11.2], [b, 11.2]); m.panel('yellow', f, 0, f.len, DEEP, EAVES + 1.4, 0, BRICK); base(m, f); m.pinnacle((a + b) / 2, 11.5, EAVES + 1.2, 0.45, 1.7, 3.6, STONE, STONE); }

  // Roofs of black glazed tiles: the nave and choir run through, the transepts butt against them.
  const o = 0.55, e = EAVES + 0.05, c = 22.2, t = 33.2;
  m.slope([14.4 - o, e, 59.6], [14.4 - o, e, 11.2], [c, RIDGE, 11.2], [c, RIDGE, 59.6], TILES); m.slope([29.9 + o, e, 11.2], [29.9 + o, e, 59.6], [c, RIDGE, 59.6], [c, RIDGE, 11.2], TILES);
  m.slope([-0.2, e, 25.4 - o], [44.9, e, 25.4 - o], [44.9, RIDGE, t], [-0.2, RIDGE, t], TILES); m.slope([44.9, e, 41 + o], [-0.2, e, 41 + o], [-0.2, RIDGE, t], [44.9, RIDGE, t], TILES);

  tower(m);
  fleche(m, c, t);
  annexes(m);
  m.block([15.5, 0, 28.8, 11.2], DEEP, TOWER); m.block([14.4, 11.2, 30, 59.4], DEEP, EAVES + 3); m.block([0, 25.4, 44.7, 41], DEEP, EAVES + 3); m.block([32, 41, 44, 55], DEEP, G + 6);
  return m;
}

/** Side walls: tall round-headed windows over a plinth of reddish granite. */
function long(m: Model, f: Face, xs: number[]): void {
  m.wall('yellow', f, 0, f.len, DEEP, EAVES, BRICK, m.row(xs, 1.55, G + 2.7, G + 8.9, WINDOW.lead, true, 0.35));
  for (const x of xs) { m.archivolt('yellow', f, x, G + 8.9 - 0.775, 0.8, 0.24, 0.07, BRICK, 1.08); m.slab('stone', f, x - 1, x + 1, G + 2.45, G + 2.7, 0, 0.14, STONE); }
  base(m, f);
  m.slab('yellow', f, 0, f.len, EAVES - 0.75, EAVES - 0.4, 0, 0.14, BRICK, 1, false); m.slab('stone', f, 0, f.len, EAVES - 0.4, EAVES, 0, 0.45, DARK);
}
const base = (m: Model, f: Face) => { m.slab('stone', f, -0.12, f.len + 0.12, DEEP, G + 1.25, 0, 0.16, PLINTH); m.slab('stone', f, -0.16, f.len + 0.16, G + 1.25, G + 1.4, 0, 0.2, STONE); };

/** Gables of the transepts and the choir: two rows of windows, a portal, and pinnacles on the corners and the top. */
function gable(m: Model, f: Face, portal: boolean): void {
  const c = f.len / 2, open: Opening[] = [...m.row([c - 4.4, c + 4.4], 1.6, G + 2.7, G + 8.9, WINDOW.lead, true, 0.35), ...m.row([c], 1.5, portal ? G + 5.9 : G + 2.7, G + 8.9, WINDOW.lead, true, 0.35)];
  const sill = f.u < 1 ? G - 0.9 : G;
  if (portal) open.push({ x: c, w: 1.9, y0: sill, y1: G + 3.5, depth: 0.7, arch: true, fill: WINDOW.black, shade: 0.6 });
  m.wall('yellow', f, 0, f.len, DEEP, EAVES, BRICK, open);
  for (const x of [c - 4.4, c, c + 4.4]) { m.archivolt('yellow', f, x, G + 8.1, 0.83, 0.24, 0.07, BRICK, 1.08); m.blind('yellow', f, x, 1.25, G + 10.9, G + 13.3, WINDOW.lead, BRICK, 0.2); }
  base(m, f);
  m.slab('stone', f, 0, f.len, G + 9.95, G + 10.15, 0, 0.12, STONE);
  m.gable('yellow', f, 0, f.len, EAVES, RIDGE - EAVES + 0.5, BRICK, STONE, false);
  m.panel('decal', f, c - 0.6, c + 0.6, G + 14.6, G + 16.1, 0.05, '#ffffff', 1, DECAL.monogram);
  for (const x of [0.35, f.len - 0.35, c - 2.6, c, c + 2.6]) {
    const end = x < 1 || x > f.len - 1, y = end ? EAVES - 1 : EAVES + (RIDGE - EAVES + 0.5) * (1 - Math.abs(x - c) / c) - 1.4, p = m.at(f, x, 0, 0.1);
    if (end) m.slab('yellow', f, x - 0.45, x + 0.45, G + 1.4, y, 0, 0.3, BRICK, 1, false); else m.slab('yellow', f, x - 0.2, x + 0.2, G + 13.6 - (x === c ? -2.6 : 0), y, 0, 0.16, BRICK, 1.05, false);
    m.pinnacle(p[0], p[2], y, end ? 0.45 : 0.34, 1.9, 3.9, STONE, STONE);
  }
  if (!portal) return;
  // Stone portal: stepped rings under a small gable, with steps down to the street on the lower side.
  const spring = G + 3.5 - 0.95;
  for (const [r, w, d] of [[0.97, 0.3, 0.3], [1.27, 0.3, 0.42]]) m.archivolt('stone', f, c, spring, r, w, d, STONE, r > 1.1 ? 0.94 : 1);
  for (const s of [-1, 1]) m.slab('stone', f, c + s * 1.27 - 0.3, c + s * 1.27 + 0.3, DEEP, spring, 0, 0.42, STONE);
  m.shape('stone', f, [[c - 1.75, spring + 1], [c + 1.75, spring + 1], [c, G + 5.6]], 0.2, STONE, 0.95);
  m.rake('stone', f, [c - 1.9, spring + 0.9], [c, G + 5.5], 0.2, 0, 0.5, STONE); m.rake('stone', f, [c, G + 5.5], [c + 1.9, spring + 0.9], 0.2, 0, 0.5, STONE);
  const low = sill - 0.9, n = 5;
  for (let i = 0; i < n; i++) m.bar(f, c - 1.6 - i * 0.12, c + 1.6 + i * 0.12, low - 1, sill - (i * (sill - low)) / n, 0, 0.9 + i * 0.32, '#a39a92', 1 - i * 0.02);
}

/** The west tower: four plain walls that live off their portal, belfry openings, clocks and the zigzag of red brick. */
function tower(m: Model): void {
  const p: Plan = [[15.5, 0], [28.75, 0], [28.75, 11.3], [15.5, 11.3]], h = TOWER;
  walls(p).forEach((f, i) => {
    const c = f.len / 2, d = 2.55, front = i === 0, low = i === 2 ? EAVES + 4 : DEEP, open: Opening[] = [...m.row([c - d, c + d], 1.5, G + 20, G + 23.4, WINDOW.louvre, true, 0.5), ...m.row([c - d, c + d], 0.42, G + 16.4, G + 17.9, WINDOW.dark), ...m.row([c - 3, c + 3], 0.4, G + 30.6, G + 32, WINDOW.dark)];
    if (front) open.push({ x: c, w: 3, y0: G, y1: G + 5.9, depth: 1.2, arch: true, fill: WINDOW.black, shade: 0.6 });
    else if (i !== 2) open.push(...m.row([c - d, c + d], 1.4, G + 2.7, G + 8.6, WINDOW.lead, true, 0.35));
    m.wall('yellow', f, 0, f.len, low, h - 0.5, BRICK, open);
    for (const s of [-d, d]) { m.archivolt('yellow', f, c + s, G + 22.65, 0.78, 0.26, 0.08, BRICK, 1.06); m.shape('stone', f, disc(c + s, G + 24.6, 0.62), 0.05, '#a08b72'); m.shape('stone', f, disc(c + s, G + 24.6, 0.42), 0.07, '#4b433c'); m.slab('stone', f, c + s - 0.95, c + s + 0.95, G + 19.75, G + 20, 0, 0.18, STONE); }
    for (let k = 0; k < 3; k++) m.panel('decal', f, (k * f.len) / 3, ((k + 1) * f.len) / 3, G + 25.5, G + 29, 0.03, '#ffffff', 1, DECAL.diaper);
    m.slab('yellow', f, 0, f.len, G + 29.1, G + 29.35, 0, 0.12, BRICK);
    m.panel('decal', f, c - 1.75, c + 1.75, G + 29.7, G + 33.2, 0.06, '#ffffff', 1, DECAL.clock);
    for (let k = 0; k < 2; k++) m.panel('decal', f, (k * f.len) / 2, ((k + 1) * f.len) / 2, h - 1.9, h - 0.55, 0.04, '#ffffff', 1, DECAL.frieze);
    const n = 11; for (let k = 0; k < n; k++) m.slab('yellow', f, ((k + 0.5) * f.len) / n - 0.16, ((k + 0.5) * f.len) / n + 0.16, h - 1.15, h - 0.5, 0, 0.3, BRICK, 1, false);
    if (i !== 2) base(m, f);
  });
  m.belt(p, h - 0.5, h - 0.1, 0.4, BRICK); m.belt(grow(p, 0.3), h - 0.1, h + 0.35, 0.45, DARK);
  portal(m, walls(p)[0]);

  // Spire of dark copper: a skirt from the square to a swelling dome, then two open lanterns, each with a cornice and a cap.
  const cu = 22.1, cv = 5.65, at = (r: number): Plan => ngon(cu, cv, r, 16, Math.PI / 16), y = h + 0.35;
  const square: Plan = at(1).map(([u, v]): P2 => { const x = u - cu, z = v - cv, k = 7.2 / Math.max(Math.abs(x) * (7.2 / 7.35), Math.abs(z) * (7.2 / 6.4)); return [cu + x * k, cv + z * k]; });
  const rings: [Plan, number][] = [[square, y], [at(5.7), y + 0.9], [at(5), y + 2], [at(4.75), y + 3.6], [at(4.4), y + 5.1], [at(3.75), y + 6.7], [at(2.95), y + 8], [at(2.75), y + 8.6]];
  rings.slice(1).forEach(([q, top], i) => m.loft(rings[i][0], rings[i][1], q, top, COPPER, true, 0.92 + (i % 3) * 0.05));
  for (let i = 0; i < 8; i++) { // dormers with pointed hoods round the dome
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, g = drum(cu, cv, 4.9, a - 0.14, a + 0.14), w = g.len, q = m.at(g, w / 2, 0, -0.1);
    m.panel('glass', g, 0, w, y + 3.1, y + 4.6, 0.25, '#ffffff', 1, WINDOW.louvre);
    for (const x of [0, w]) m.quad('stone', m.at(g, x, y + 2.6, -0.8), m.at(g, x, y + 2.6, 0.25), m.at(g, x, y + 4.6, 0.25), m.at(g, x, y + 4.6, -0.8), DARK, PLAIN);
    m.tube([{ p: [q[0], y + 4.5, q[2]], r: 0.95 }, { p: [q[0], y + 4.7, q[2]], r: 0.8 }, { p: [q[0], y + 6.9, q[2]], r: 0.03 }], COPPER, 6);
  }
  const lantern = (y0: number, y1: number, r: number, foot: number) => {
    m.loft(ngon(cu, cv, r + 0.12, 8), y0, ngon(cu, cv, r, 8), y0 + foot, DARK, false, 1.1);
    walls(ngon(cu, cv, r, 8)).forEach((f) => {
      m.wall('stone', f, 0, f.len, y0 + foot, y1, COPPER, [{ x: f.len / 2, w: f.len * 0.56, y0: y0 + foot + 0.01, y1: y1 - 0.5, depth: 0.22, arch: true }]);
      const [u, , v] = m.at(f, 0, 0, 0.05); m.tube([{ p: [u, y0, v], r: r * 0.08 }, { p: [u, y1, v], r: r * 0.08 }], DARK, 5);
    });
    m.cap(ngon(cu, cv, r, 8), y0 + foot, DARK, 0.8, 'stone'); m.cap([...ngon(cu, cv, r, 8)].reverse(), y1 - 0.05, DARK, 0.6, 'stone');
    m.belt(ngon(cu, cv, r, 8), y1, y1 + 0.28, 0.5, DARK);
  };
  lantern(y + 8.6, y + 15.4, 2.6, 1.2);
  const cap = (list: [number, number][]) => list.slice(1).forEach(([r, h1], i) => m.loft(ngon(cu, cv, list[i][0], 8), list[i][1], ngon(cu, cv, r, 8), h1, COPPER, true, 0.95 + (i % 2) * 0.06));
  cap([[3, y + 15.68], [2.5, y + 16.5], [1.75, y + 18.3], [1.5, y + 19]]);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; m.pinnacle(cu + Math.cos(a) * 2.75, cv + Math.sin(a) * 2.75, y + 15.6, 0.16, 0.5, 2, DARK, COPPER); }
  lantern(y + 19, y + 23.1, 1.4, 0.5);
  cap([[1.75, y + 23.38], [1.45, y + 24.3], [0.7, y + 25.6], [0.42, y + 26.4], [0.1, y + 30.4]]);
  m.egg([cu, y + 30.6, cv], [0.3, 0.3, 0.3], GILT); m.post(cu, cv, y + 30.6, y + 34, 0.05, DARK, 4);
  const vane = face([cu, cv], [cu + 1.5, cv - 0.7]); m.crate('stone', vane, -0.2, vane.len, y + 33.2, y + 33.8, -0.02, 0.02, GILT); m.egg([cu, y + 31.9, cv], [0.34, 0.1, 0.34], DARK);
}

/** Neo-Gothic stone frame round the west door, with a round window in its pointed gable. */
function portal(m: Model, f: Face): void {
  const c = f.len / 2, spring = G + 5.9 - 1.5;
  for (const [r, w, d] of [[1.52, 0.32, 0.25], [1.84, 0.36, 0.42], [2.2, 0.3, 0.55]]) m.archivolt('stone', f, c, spring, r, w, d, STONE, 1.05 - r * 0.05);
  for (const s of [-1, 1]) {
    for (const [x, w, d] of [[1.68, 0.32, 0.25], [2.02, 0.36, 0.42], [2.35, 0.3, 0.55]]) m.slab('stone', f, c + s * x - w / 2, c + s * x + w / 2, G - 2, spring, 0, d, STONE, 1 - x * 0.04);
    m.slab('stone', f, c + s * 2.95 - 0.32, c + s * 2.95 + 0.32, G - 2, G + 8.6, 0, 0.75, STONE);
    const p = m.at(f, c + s * 2.95, 0, 0.4); m.pinnacle(p[0], p[2], G + 8.6, 0.34, 1.1, 3.6, STONE, STONE);
    // The gable swings inwards like an ogee.
    const q: [number, number][] = [[2.75, 6.6], [2.35, 8.6], [1.75, 10.4], [0.95, 11.7], [0, 13.6]];
    for (let i = 1; i < q.length; i++) { const a: [number, number] = [c + s * q[i - 1][0], G + q[i - 1][1]], b: [number, number] = [c + s * q[i][0], G + q[i][1]]; m.rake('stone', f, s < 0 ? a : b, s < 0 ? b : a, 0.35, 0, 0.5, STONE); }
  }
  m.shape('stone', ahead(f, 0.16), [[c - 2.75, G + 6.5], [c + 2.75, G + 6.5], [c + 2.35, G + 8.6], [c + 1.75, G + 10.4], [c + 0.95, G + 11.7], [c, G + 13.5], [c - 0.95, G + 11.7], [c - 1.75, G + 10.4], [c - 2.35, G + 8.6]], 0, STONE, 0.92);
  m.shape('stone', f, disc(c, G + 9.3, 1.05, 18), 0.3, STONE, 1.08); m.shape('stone', f, disc(c, G + 9.3, 0.76, 18), 0.34, '#2d343a');
  const top = m.at(f, c, 0, 0.25); m.pinnacle(top[0], top[2], G + 13.5, 0.16, 0.4, 1.5, STONE, STONE);
  for (let i = 0; i < 3; i++) m.bar(f, c - 2.7 - i * 0.3, c + 2.7 + i * 0.3, G - 1.5, G + 0.3 - i * 0.13, 0, 1 + i * 0.35, '#a39a92');
}

/** Ridge turret over the crossing. */
function fleche(m: Model, u: number, v: number): void {
  const y = RIDGE + 1.1;
  m.loft(ngon(u, v, 1.3, 8), RIDGE - 1.2, ngon(u, v, 1.05, 8), y, TILES, true, 1.1);
  for (const q of ngon(u, v, 0.9, 8)) m.post(q[0], q[1], y, y + 2.3, 0.12, COPPER, 5);
  m.cap([...ngon(u, v, 1.05, 8)].reverse(), y + 2.2, DARK, 0.7, 'stone'); m.belt(ngon(u, v, 0.95, 8), y + 2.2, y + 2.45, 0.3, DARK);
  const list: [number, number][] = [[1.2, 2.45], [1, 3.3], [0.5, 4.1], [0.28, 4.5], [0.03, 7.4]];
  list.slice(1).forEach(([r, h], i) => m.loft(ngon(u, v, list[i][0], 8), y + list[i][1], ngon(u, v, r, 8), y + h, i < 2 ? COPPER : GREEN));
}

/** Stair turret by the south transept, the sacristy to the north-east, and the eight-sided chapel with its chimney to the south-east. */
function annexes(m: Model): void {
  const stair = ngon(31.9, 23.4, 2.35, 8, Math.PI / 8), y = EAVES + 0.3;
  for (const f of walls(stair)) { const c = f.len / 2; m.wall('yellow', f, 0, f.len, DEEP, y, BRICK, m.row([c], 0.7, G + 5.4, G + 7.4, WINDOW.lead, true)); base(m, f); m.slab('stone', f, 0, f.len, y - 0.3, y, 0, 0.3, STONE); }
  const list: [number, number][] = [[2.75, 0], [2.55, 0.9], [1.9, 1.9], [0.9, 2.6], [0.25, 3]];
  list.slice(1).forEach(([r, h], i) => m.loft(ngon(31.9, 23.4, list[i][0], 8, Math.PI / 8), y + list[i][1], ngon(31.9, 23.4, r, 8, Math.PI / 8), y + h, COPPER));
  m.post(31.9, 23.4, y + 2.9, y + 4.4, 0.08, DARK, 4);

  const room: Plan = [[14.5, 47.3], [6.5, 47.3], [6.5, 41], [14.5, 41]], low = G + 3.6, roof = G + 6.6;
  for (const f of walls(room).slice(0, 2)) { m.wall('yellow', f, 0, f.len, DEEP, low, BRICK, m.row(f.len > 7 ? [2.4, 5.6] : [3.1], 1, G + 0.7, G + 2.7, WINDOW.lead, true)); m.slab('stone', f, 0, f.len, low - 0.25, low, 0, 0.25, STONE); }
  m.slope([14.5, low, 47.6], [6.2, low, 47.6], [6.2, roof, 41], [14.5, roof, 41], TILES);
  m.shape('yellow', face([6.5, 47.3], [6.5, 41]), [[0, low], [6.3, low], [6.3, roof]], 0, BRICK);

  const chapel: Plan = [[30.2, 41.1], [40.6, 41.1], [40.6, 43.5], [44.2, 46.9], [44.1, 51.5], [40.9, 54.9], [36.2, 54.9], [32.9, 51.7], [30.2, 51.1]], e = G + 5.2;
  for (const f of walls(chapel).slice(1, 8)) { m.wall('yellow', f, 0, f.len, DEEP, e, BRICK, f.len > 3 ? m.row([f.len / 2], 1.3, G + 1.5, G + 4.3, WINDOW.lead, true) : []); m.slab('stone', f, 0, f.len, e - 0.3, e, 0, 0.35, DARK); }
  const over = grow(chapel, 0.35), hub: Point = [37.6, G + 9.4, 48];
  for (let i = 1; i < 9; i++) { const a = over[i], b = over[(i + 1) % 9]; m.slope([a[0], e, a[1]], [b[0], e, b[1]], hub, hub, TILES, 0.95 + (i % 2) * 0.07); }
  const stack = face([39, 41.6], [40.5, 41.6]); m.crate('yellow', stack, 0, 1.5, DEEP, G + 16, -1.5, 0, BRICK); m.crate('yellow', stack, -0.12, 1.62, G + 15.2, G + 15.6, -1.62, 0.12, BRICK, 1.05);
}
