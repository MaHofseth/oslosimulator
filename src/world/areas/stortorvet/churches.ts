import type { Face, Opening, Point } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Model, ahead, disc, ngon, type P2 } from './kit';
import { DECAL, WINDOW } from './textures';

/**
 * Paulus kirke by Birkelunden (Henrik Bull, 1892): neo-Gothic in red brick, with the tower towards Thorvald Meyers gate.
 * Frame from the OSM footprint: v = 0 is the tower front, u = 0 the south side. The tower is 68 m (lokalhistoriewiki.no);
 * the other heights are measured off a photograph with that as the scale.
 */
export function paulus(): Model {
  const m = new Model(), G = 29.4, DEEP = 25, EAVES = G + 13, RIDGE = G + 22.4;
  const BRICK = '#ffe4da', RED = '#96523f', TRIM = '#a5705c', SLATE = '#949d9b', SPIRE = '#9c9788', STONE = '#a89a8e';
  const base = (f: Face) => { m.slab('stone', f, 0, f.len, DEEP, G + 1, 0, 0.14, STONE); m.slab('brick', f, 0, f.len, G + 3.2, G + 3.45, 0, 0.12, BRICK); };
  const eaves = (f: Face) => { m.panel('decal', f, 0, f.len, EAVES - 1, EAVES - 0.35, 0.03, '#ffffff', 1, DECAL.frieze); m.slab('brick', f, 0, f.len, EAVES - 0.35, EAVES, 0, 0.25, BRICK, 1, false); };
  const buttress = (f: Face, x: number, top = G + 10.5) => { m.slab('brick', f, x - 0.45, x + 0.45, DEEP, G + 5.5, 0, 1.05, BRICK); m.slab('brick', f, x - 0.38, x + 0.38, G + 5.5, top, 0, 0.6, BRICK); };
  const wall = (a: P2, b: P2, xs: number[], w = 1.7) => { const f = face(a, b); m.wall('brick', f, 0, f.len, DEEP, EAVES, BRICK, m.row(xs, w, G + 4.6, G + 10.6, WINDOW.gothic, true, 0.35)); for (const x of xs) m.archivolt('brick', f, x, G + 10.6 - w / 2, w / 2 + 0.03, 0.3, 0.1, BRICK, 1.12); base(f); eaves(f); return f; };

  /** A side door under a steep gable with a slate roof, and a short window over it. */
  const bay = (f: Face, x: number) => {
    const p = ahead(f, 1.3), w = 1.75, y = G + 3.6, t = G + 7.2, q = (s: number, h: number, o: number): Point => m.at(f, s, h, o);
    m.crate('brick', f, x - w, x + w, DEEP, y, 0, 1.3, BRICK); m.gable('brick', p, x - w, x + w, y, t - y, BRICK, TRIM, false); m.blind('brick', p, x, 1.5, G + 0.2, G + 3.5, WINDOW.oak, TRIM, 0.22); m.shape('stone', p, disc(x, G + 4.9, 0.5, 12), 0.05, TRIM, 0.6);
    m.slope(q(x - w - 0.2, y, 0), q(x - w - 0.2, y, 1.3), q(x, t, 1.3), q(x, t, 0), SLATE); m.slope(q(x + w + 0.2, y, 1.3), q(x + w + 0.2, y, 0), q(x, t, 0), q(x, t, 1.3), SLATE);
    m.blind('brick', f, x, 1.4, G + 7.9, G + 11.2, WINDOW.gothic, TRIM, 0.18);
  };
  // Nave: a cross-gabled front part, three bays, and wide transepts.
  for (const [a, b] of [[[3, 22], [3, 3.8]], [[20, 3.8], [20, 22]]] as [P2, P2][]) { const left = a[1] > b[1], s = (v: number) => (left ? 22 - v : v - 3.8), f = wall(a, b, [s(15.9), s(20.3)], 1.6); bay(f, s(6.4)); m.archivolt('brick', f, s(11.4), G + 9.8, 0.83, 0.3, 0.1, BRICK, 1.12); m.blind('brick', f, s(11.4), 1.5, G + 4.6, G + 10.5, WINDOW.gothic, TRIM, 0.16); for (const v of [9.1, 13.6, 18.4]) buttress(f, Math.abs(v - a[1])); }
  for (const [a, b] of [[[1.1, 35.4], [1.1, 22]], [[21.9, 22], [21.9, 35.4]]] as [P2, P2][]) {
    const f = wall(a, b, [3.4, 10], 1.6), c = f.len / 2;
    m.gable('brick', f, 0, f.len, EAVES, RIDGE - EAVES, BRICK, TRIM); m.shape('stone', f, disc(c, G + 9.2, 1.55, 18), 0.06, TRIM); m.panel('glass', f, c - 1.3, c + 1.3, G + 7.9, G + 10.5, 0.1, '#ffffff', 1, WINDOW.rose); m.blind('brick', f, c, 1.1, EAVES + 1.5, EAVES + 4.6, WINDOW.gothic, TRIM, 0.2);
    for (const x of [0.5, 6.7, f.len - 0.5]) buttress(f, x);
    for (const x of [0.5, f.len - 0.5]) { const q = m.at(f, x, 0, 0.1); m.pinnacle(q[0], q[2], EAVES - 0.5, 0.55, 2.2, 4.2, RED, TRIM); }
  }
  for (const [a, b] of [[[1.1, 22], [3, 22]], [[20, 22], [21.9, 22]], [[21.9, 35.4], [18.5, 35.4]], [[4.5, 35.4], [1.1, 35.4]]] as [P2, P2][]) wall(a, b, []);
  // Front part towards the street: its roof falls forwards, between gables at the sides.
  const front = face([3, 3.8], [20, 3.8]);
  m.wall('brick', front, 0, 17, DEEP, EAVES, BRICK, m.row([2.4, 14.6], 1.3, G + 5.4, G + 10.4, WINDOW.gothic, true, 0.3)); base(front); eaves(front);
  for (const x of [2.4, 14.6]) { m.archivolt('brick', front, x, G + 9.75, 0.68, 0.28, 0.1, BRICK, 1.12); m.blind('brick', front, x, 1.3, G + 0.1, G + 2.9, WINDOW.oak, TRIM, 0.2); }
  for (const x of [0.4, 16.6]) { buttress(front, x); const q = m.at(front, x, 0, 0); m.pinnacle(q[0], q[2], EAVES - 1, 0.6, 2.6, 4.8, RED, TRIM); }
  for (const [f, x0, x1] of [[face([3, 10.6], [3, 3.8]), 0, 6.8], [face([20, 3.8], [20, 10.6]), 0, 6.8]] as [Face, number, number][]) m.shape('brick', f, f.u < 10 ? [[x0, EAVES], [x1, EAVES], [x0, RIDGE]] : [[x0, EAVES], [x1, EAVES], [x1, RIDGE]], 0, BRICK);
  const c = 11.5, o = 0.4, up = (u: number, y: number, v: number): Point => [u, y, v];
  m.slope(up(2.8, EAVES, 3.8 - o), up(20.2, EAVES, 3.8 - o), up(20.2, RIDGE + 0.3, 10.8), up(2.8, RIDGE + 0.3, 10.8), SLATE);
  m.slope(up(3 - o, EAVES, 35.4), up(3 - o, EAVES, 10.4), up(c, RIDGE, 10.4), up(c, RIDGE, 35.4), SLATE); m.slope(up(20 + o, EAVES, 10.4), up(20 + o, EAVES, 35.4), up(c, RIDGE, 35.4), up(c, RIDGE, 10.4), SLATE, 0.95);
  m.slope(up(0.9, EAVES, 22 - o), up(22.1, EAVES, 22 - o), up(22.1, RIDGE, 28.7), up(0.9, RIDGE, 28.7), SLATE, 1.05); m.slope(up(22.1, EAVES, 35.4 + o), up(0.9, EAVES, 35.4 + o), up(0.9, RIDGE, 28.7), up(22.1, RIDGE, 28.7), SLATE);
  m.shape('brick', face([20, 10.6], [3, 10.6]), [[0, EAVES], [17, EAVES], [8.5, RIDGE]], 0, BRICK); m.gable('brick', face([20, 35.4], [3, 35.4]), 0, 17, EAVES, RIDGE - EAVES + 0.5, BRICK, TRIM);

  for (const v of [13.5, 18.4]) for (const s of [-1, 1]) { // small dormers
    const y = EAVES + 3.4, u = c + s * 5.6, f = s < 0 ? face([u, v + 0.6], [u, v - 0.6]) : face([u, v - 0.6], [u, v + 0.6]), q = (x: number, h: number, o: number): Point => m.at(f, x, h, o);
    m.crate('stone', f, 0, 1.2, y - 0.6, y + 0.6, -1.6, 0, TRIM); m.gable('stone', f, -0.1, 1.3, y + 0.6, 0.9, TRIM, TRIM, false); m.panel('glass', f, 0.25, 0.95, y - 0.4, y + 0.6, 0.03, '#ffffff', 1, WINDOW.lead);
    m.slope(q(-0.2, y + 0.6, -2.4), q(-0.2, y + 0.6, 0.15), q(0.6, y + 1.55, 0.15), q(0.6, y + 1.55, -2.4), SLATE); m.slope(q(1.4, y + 0.6, 0.15), q(1.4, y + 0.6, -2.4), q(0.6, y + 1.55, -2.4), q(0.6, y + 1.55, 0.15), SLATE);
  }

  // Choir: an eight-sided apse with lower rooms around it.
  const apse: Plan = [[5.4, 35.4], [17.6, 35.4], [17.6, 38.4], [14.6, 43.2], [8.5, 43.2], [5.4, 38.4]], high = G + 12;
  for (const f of walls(apse).slice(1)) { const n = f.len / 2; m.wall('brick', f, 0, f.len, DEEP, high, BRICK, m.row([n], 1.7, G + 5, G + 10.4, WINDOW.gothic, true, 0.35)); m.archivolt('brick', f, n, G + 9.55, 0.88, 0.3, 0.1, BRICK, 1.12); m.panel('decal', f, 0, f.len, high - 0.9, high - 0.3, 0.03, '#ffffff', 1, DECAL.frieze); m.slab('brick', f, 0, f.len, high - 0.3, high, 0, 0.25, BRICK); buttress(f, 0.4, G + 9); }
  m.spire(grow(apse, 0.4), high, RIDGE - 1, SLATE, [11.5, 37.6]);
  const vestry: Plan = [[14.2, 42.6], [14.2, 50.9], [8.9, 50.9], [8.9, 42.6]], low = G + 5;
  for (const f of walls(vestry).slice(0, 3)) { m.wall('brick', f, 0, f.len, DEEP, low, BRICK, m.row(f.len > 6 ? [2, 4.3, 6.6] : [1.5, 3.8], 0.9, G + 1.6, G + 3.7, WINDOW.lead, true)); m.slab('stone', f, 0, f.len, DEEP, G + 1, 0, 0.12, STONE); m.slab('brick', f, 0, f.len, low - 0.25, low, 0, 0.2, BRICK); }
  m.gable('brick', walls(vestry)[1], 0, 5.3, low, 3, BRICK, TRIM); m.slope(up(8.6, low, 51), up(8.6, low, 42), up(11.55, low + 3, 42), up(11.55, low + 3, 51), SLATE); m.slope(up(14.5, low, 42), up(14.5, low, 51), up(11.55, low + 3, 51), up(11.55, low + 3, 42), SLATE);
  for (const u of [6.6, 16.6]) { const p = ngon(u, 40.2, 2.1, 8, Math.PI / 8); for (const f of walls(p)) { m.panel('brick', f, 0, f.len, DEEP, G + 4.6, 0, BRICK); m.slab('brick', f, 0, f.len, G + 4.3, G + 4.6, 0, 0.2, BRICK); m.blind('brick', f, f.len / 2, 0.6, G + 1.8, G + 3.6, WINDOW.lead, TRIM, 0.1); } m.spire(grow(p, 0.25), G + 4.6, G + 8.4, SLATE); }

  // Tower: a square shaft with buttresses, an eight-sided bell stage between four turrets, and the spire.
  const T: Plan = [[7.8, 0.4], [15.3, 0.4], [15.3, 8], [7.8, 8]], shaft = G + 28.3;
  walls(T).forEach((f, i) => {
    const x = f.len / 2, open: Opening[] = [...m.row([x - 0.75, x + 0.75], 0.95, G + 16.4, G + 21.2, WINDOW.louvre, true, 0.45)];
    if (i === 0) open.push({ x, w: 2.3, y0: G + 0.5, y1: G + 4.4, depth: 0.9, arch: true, fill: WINDOW.oak, shade: 0.6 });
    m.wall('brick', f, 0, f.len, i === 2 ? EAVES : DEEP, shaft, BRICK, open);
    for (const s of [-0.75, 0.75]) m.archivolt('brick', f, x + s, G + 20.72, 0.5, 0.24, 0.1, BRICK, 1.12);
    for (const y of [12.6, 15.4, 22.2, 27.2]) m.slab(y > 27 ? 'stone' : 'brick', f, 0, f.len, G + y, G + y + 0.35, 0, 0.2, y > 27 ? TRIM : BRICK);
    for (const y of [13, 26.2]) m.panel('decal', f, 0, f.len, G + y, G + y + 0.95, 0.04, '#ffffff', 1, DECAL.frieze);
    m.panel('decal', f, x - 1.15, x + 1.15, G + 23.1, G + 25.4, 0.06, '#ffffff', 1, DECAL.dial);
    if (i !== 2) for (const s of [0.45, f.len - 0.45]) { m.slab('brick', f, s - 0.5, s + 0.5, DEEP, G + 9, 0, 0.95, BRICK); m.slab('brick', f, s - 0.45, s + 0.45, G + 9, G + 15.4, 0, 0.5, BRICK); }
    if (i) return;
    m.slab('stone', f, 0, f.len, DEEP, G + 1, 0, 0.14, STONE);
    for (const [r, d] of [[1.18, 0.5], [1.5, 0.7]]) m.archivolt('brick', f, x, G + 3.25, r, 0.32, d, BRICK, 1.1);
    for (const s of [-1.5, 1.5]) m.slab('brick', f, x + s - 0.34, x + s + 0.34, DEEP, G + 3.25, 0, 0.7, BRICK);
    m.shape('brick', f, [[x - 2, G + 4.2], [x + 2, G + 4.2], [x, G + 7]], 0.5, BRICK); m.rake('stone', f, [x - 2.1, G + 4.1], [x, G + 7], 0.25, 0, 0.8, TRIM); m.rake('stone', f, [x, G + 7], [x + 2.1, G + 4.1], 0.25, 0, 0.8, TRIM);
    m.shape('stone', f, disc(x, G + 9, 1.35, 18), 0.06, TRIM); m.panel('glass', f, x - 1.15, x + 1.15, G + 7.85, G + 10.15, 0.1, '#ffffff', 1, WINDOW.rose);
    for (let k = 0; k < 3; k++) m.bar(f, x - 1.6 - k * 0.3, x + 1.6 + k * 0.3, G - 1, G + 0.5 - k * 0.17, 0, 1.1 + k * 0.35, STONE);
  });
  const cu = 11.55, cv = 4.2, oct = (r: number) => ngon(cu, cv, r, 8, Math.PI / 8), stage = G + 37.6;
  m.cap(grow(T, 0.15), shaft, TRIM);
  walls(oct(3.55)).forEach((f, i) => { // the gabled sides face the four directions
    const w = f.len, main = i % 2 === 1;
    m.wall('brick', f, 0, w, shaft, stage, BRICK, main ? m.row([w / 2], 1.3, shaft + 1.2, stage - 1, WINDOW.louvre, true, 0.4) : []);
    if (main) { m.archivolt('brick', f, w / 2, stage - 1.65, 0.68, 0.28, 0.12, BRICK, 1.12); m.gable('brick', f, -0.1, w + 0.1, stage, 3.6, BRICK, TRIM, false); }
  });
  for (const [u, v] of grow(T, -0.8)) { m.loft(ngon(u, v, 0.98, 8), shaft, ngon(u, v, 0.92, 8), G + 31.2, RED, false); m.belt(ngon(u, v, 0.92, 8), G + 31.2, G + 31.5, 0.16, TRIM); m.spire(ngon(u, v, 1.06, 8), G + 31.5, G + 40, SPIRE); }
  m.loft(oct(3.7), stage, oct(2.75), G + 46, SPIRE); m.loft(oct(2.75), G + 46, oct(0.12), G + 66.2, SPIRE);
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, u = cu + Math.cos(a) * 2.35, v = cv + Math.sin(a) * 2.35, p = ngon(u, v, 0.6, 4, a); m.loft(p, G + 45.6, p, G + 47, SPIRE); m.spire(ngon(u, v, 0.75, 4, a), G + 47, G + 49.2, SPIRE); }
  m.egg([cu, G + 66.4, cv], [0.25, 0.25, 0.25], '#c79a3c'); m.post(cu, cv, G + 66.2, G + 68.6, 0.06, '#3b3430', 4); m.crate('stone', face([cu - 0.5, cv], [cu + 0.5, cv]), 0, 1, G + 67.5, G + 67.65, -0.05, 0.05, '#3b3430');
  m.block([3, 3.8, 20, 35.4], DEEP, G + 17); m.block([1.1, 22, 21.9, 35.4], DEEP, G + 16); m.block([7.8, 0.4, 15.3, 8], DEEP, G + 45); m.block([5.4, 35.4, 17.6, 51], DEEP, G + 8);
  return m;
}

/**
 * Gamlebyen kirke, the church of Oslo hospital (1796): white plaster, a square tower with a swung metal roof and a steep tiled roof.
 * Frame from the OSM footprint: v = 0 is the tower front in the east, the wall with the portal is on the right, towards the street.
 * Heights are measured off photographs, with the 6.7 m wide tower as the scale.
 */
export function gamlebyen(): Model {
  const m = new Model(true), G = 14.3, DEEP = 9, EAVES = G + 5.9, RIDGE = G + 13.2;
  const WHITE = '#e4e8ea', OCHRE = '#dcc490', TILE = '#93806c', ZINC = '#d3dadd', SAND = '#ccae7a', GREY = '#9aa0a2';
  const T: Plan = [[8, 0], [14.75, 0], [14.75, 6.6], [8, 6.6]], top = G + 18.2;
  walls(T).forEach((f, i) => {
    const x = f.len / 2, open = m.row([x], 1.3, G + 14.6, G + 17, WINDOW.blue);
    if (i !== 2) open.push(...m.row([x], 1.3, G + 10, G + 12.8, WINDOW.blue), ...m.row([x], 1.3, G + 5.6, G + 8.4, WINDOW.blue));
    if (i === 0) open.push({ x, w: 1.5, y0: G + 0.1, y1: G + 3.1, depth: 0.35, arch: true, fill: WINDOW.black });
    m.wall('stone', f, 0, f.len, i === 2 ? EAVES : DEEP, top, WHITE, open);
    for (const y of [4.6, 9.2, 13.8]) m.slab('stone', f, -0.12, f.len + 0.12, G + y, G + y + 0.28, 0, 0.18, WHITE, 1.02);
    for (const e of [0.3, f.len - 0.3]) m.slab('stone', f, e - 0.3, e + 0.3, i === 2 ? EAVES : DEEP, top, 0, 0.07, WHITE, 0.97, false);
    m.slab('stone', f, -0.3, f.len + 0.3, top - 0.35, top, 0, 0.35, WHITE); m.slab('stone', f, 0, f.len, DEEP, G + 0.5, 0, 0.1, GREY);
  });
  const rings: [number, number][] = [[0.5, 0], [-0.7, 0.9], [-1.9, 2.3], [-2.9, 4.2]]; rings.slice(1).forEach(([d, h], i) => m.loft(grow(T, rings[i][0]), top + rings[i][1], grow(T, d), top + h, ZINC));
  m.spire(grow(T, -2.9), top + 4.2, top + 5, ZINC); m.post(11.4, 3.3, top + 4.7, top + 7.4, 0.05, '#3a3c3e', 4); m.egg([11.4, top + 5.4, 3.3], [0.18, 0.18, 0.18], '#c79a3c'); m.crate('stone', face([10.9, 3.3], [11.9, 3.3]), 0, 1, top + 6.6, top + 6.72, -0.04, 0.04, '#3a3c3e');

  // Nave: steep roof, gables with raised edges, tall windows, and the portal of yellow sandstone in the long wall.
  const N: Plan = [[4.7, 6.5], [18.8, 6.5], [19.4, 31.6], [4.5, 31.6]], [east, north, west, south] = walls(N), c = 11.7;
  for (const f of [north, south]) {
    const door = f === north, mid = f.len / 2, xs = door ? [3, mid - 3.6, mid + 3.6, f.len - 3] : [3, 8, 13, 18, 22.5];
    m.wall('stone', f, 0, f.len, DEEP, EAVES, WHITE, m.row(xs, 1.4, G + 0.9, G + 5, WINDOW.blue, false, 0.35)); m.slab('stone', f, 0, f.len, EAVES - 0.3, EAVES, 0, 0.3, WHITE); m.slab('stone', f, 0, f.len, DEEP, G + 0.2, 0, 0.1, GREY);
    for (const x of door ? [0.5, 6.4, f.len - 6.4, f.len - 0.5] : [0.5, f.len - 0.5]) { m.slab('stone', f, x - 0.5, x + 0.5, DEEP, EAVES - 0.8, 0, 0.6, WHITE); m.slab('stone', f, x - 0.5, x + 0.5, EAVES - 0.8, EAVES - 0.5, 0, 0.35, GREY); }
    if (!door) continue;
    m.slab('stone', f, mid - 1.6, mid + 1.6, DEEP, G + 3.9, 0, 0.35, SAND); m.slab('stone', f, mid - 1.9, mid + 1.9, G + 3.9, G + 4.2, 0, 0.5, SAND); m.slab('stone', f, mid - 1.35, mid + 1.35, G + 4.2, EAVES - 0.35, 0, 0.3, SAND, 0.97); m.panel('decal', f, mid - 1.05, mid + 1.05, G + 4.4, EAVES - 0.5, 0.33, '#ffffff', 1, DECAL.tablet);
    for (let k = 0; k < 8; k++) for (const s of [-1, 1]) m.slab('stone', f, mid + s * 1.2 - 0.36, mid + s * 1.2 + 0.36, G - 0.3 + k * 0.5, G + 0.12 + k * 0.5, 0.35, 0.42, SAND, 1.06);
    m.blind('stone', { ...f, u: f.u + f.dv * 0.36, v: f.v - f.du * 0.36 }, mid, 1.35, G - 0.2, G + 2.8, WINDOW.oak, SAND, 0.14); m.bar(f, mid - 1.5, mid + 1.5, G - 2, G - 0.15, 0.3, 1, GREY);
  }
  m.wall('stone', east, 0, east.len, DEEP, EAVES, WHITE); m.gable('stone', east, 0, east.len, EAVES, RIDGE - EAVES + 0.4, WHITE, WHITE, false);
  m.panel('stone', west, 0, west.len, DEEP, EAVES, 0, WHITE); m.shape('stone', west, [[0, EAVES], [west.len, EAVES], [west.len / 2, RIDGE + 1.1]], 0, WHITE); m.rake('stone', west, [-0.2, EAVES - 0.1], [west.len / 2, RIDGE + 1], 0.3, -0.7, 0.1, WHITE); m.rake('stone', west, [west.len / 2, RIDGE + 1], [west.len + 0.2, EAVES - 0.1], 0.3, -0.7, 0.1, WHITE);
  m.slope([4.1, EAVES, 31.3], [4.3, EAVES, 6.6], [c, RIDGE, 6.6], [c, RIDGE, 31.3], TILE); m.slope([19.2, EAVES, 6.6], [19.8, EAVES, 31.3], [c, RIDGE, 31.3], [c, RIDGE, 6.6], TILE, 1.05);

  // Low ochre rooms on both sides of the tower.
  for (const q of [[[0, 0.5], [8, 0.5], [8, 8], [0, 8]], [[14.75, 0.6], [18.6, 0.6], [18.6, 6.6], [14.75, 6.6]]] as Plan[]) {
    const y = G + 3.4, [a, b, , d] = q;
    for (const f of walls(q)) { m.wall('stone', f, 0, f.len, DEEP, y, OCHRE, f.len > 3 ? m.row([f.len / 2], 1.1, G + 1, G + 2.5, WINDOW.dark) : []); m.slab('stone', f, -0.2, f.len + 0.2, y - 0.2, y, 0, 0.3, WHITE); }
    const r = a[0] < 8 ? [b, q[2]] : [a, d], l = a[0] < 8 ? [a, d] : [b, q[2]]; // the roofs lean against the tower
    if (a[0] < 8) m.slope([l[1][0] - 0.3, y, l[1][1] + 0.3], [l[0][0] - 0.3, y, l[0][1] - 0.3], [r[0][0], y + 1.1, r[0][1] - 0.3], [r[1][0], y + 1.1, r[1][1] + 0.3], ZINC); else m.slope([l[0][0] + 0.3, y, l[0][1] - 0.3], [l[1][0] + 0.3, y, l[1][1] + 0.3], [r[1][0], y + 1.1, r[1][1] + 0.3], [r[0][0], y + 1.1, r[0][1] - 0.3], ZINC);
    const e = walls(q)[0]; m.shape('stone', e, a[0] < 8 ? [[0, y], [e.len, y], [e.len, y + 1.1]] : [[0, y], [e.len, y], [0, y + 1.1]], 0, OCHRE);
  }
  m.block([8, 0, 14.75, 6.6], DEEP, top + 2); m.block([4.6, 6.5, 19.2, 31.6], DEEP, G + 8.5); m.block([0, 0.5, 8, 8], DEEP, G + 4);
  return m;
}

/**
 * Vestre Aker kirke on its hill above Kirkeveien, which is named after it (Heinrich Ernst Schirmer, 1855): neo-Gothic in red brick
 * with granite on buttresses and gables, a slate roof and a tower clad in copper (lokalhistoriewiki.no).
 * Frame from the OSM footprint: v = 0 is the tower front in the west, u = 0 the north side. The heights are guessed from its proportions.
 */
export function vestreAker(): Model {
  const m = new Model(), G = 96.4, DEEP = 92, EAVES = G + 8.5, RIDGE = G + 18.5, TOP = G + 22;
  const BRICK = '#ffe0d4', TRIM = '#a89a8e', SLATE = '#7d8588', COPPER = '#8fb5a2', STONE = '#a7a199';
  const N: Plan = [[3.7, 8.8], [22.2, 8.8], [22.2, 36.8], [3.7, 36.8]], C: Plan = [[0.8, 36.8], [24.6, 36.8], [24.6, 44.8], [0.8, 44.8]], T: Plan = [[9, 0.8], [17.1, 0.8], [17.1, 8.9], [9, 8.9]], c = 12.95;
  const foot = (f: Face) => { m.slab('stone', f, 0, f.len, DEEP, G + 0.8, 0, 0.14, STONE); m.slab('brick', f, 0, f.len, EAVES - 0.35, EAVES, 0, 0.25, BRICK, 1, false); };
  const [west, south, , north] = walls(N);
  for (const f of [south, north]) {
    const at = (v: number) => (f === south ? v - 8.8 : 36.8 - v), xs = [11.3, 16.6, 23.1, 29.6, 34.6].map(at);
    m.wall('brick', f, 0, f.len, DEEP, EAVES, BRICK, m.row(xs, 1.7, G + 2.6, G + 7.4, WINDOW.gothic, true, 0.35)); foot(f);
    for (const x of xs) m.archivolt('brick', f, x, G + 6.55, 0.88, 0.28, 0.1, BRICK, 1.12);
    for (const v of [14.2, 19, 27.2, 32]) { m.slab('brick', f, at(v) - 0.45, at(v) + 0.45, DEEP, G + 4.6, 0, 1.15, BRICK); m.slab('stone', f, at(v) - 0.5, at(v) + 0.5, G + 4.6, G + 4.85, 0, 1.2, STONE); m.slab('brick', f, at(v) - 0.4, at(v) + 0.4, G + 4.85, G + 7.3, 0, 0.6, BRICK); }
  }
  m.wall('brick', west, 0, west.len, DEEP, EAVES, BRICK, m.row([2.6, west.len - 2.6], 1.1, G + 2.6, G + 6.4, WINDOW.gothic, true, 0.3)); foot(west);
  m.gable('brick', west, 0, west.len, EAVES, RIDGE - EAVES, BRICK, TRIM);
  m.slope([3.3, EAVES, 37], [3.3, EAVES, 8.8], [c, RIDGE, 8.8], [c, RIDGE, 37], SLATE); m.slope([22.6, EAVES, 8.8], [22.6, EAVES, 37], [c, RIDGE, 37], [c, RIDGE, 8.8], SLATE, 0.95);
  // Transepts, and the choir behind them.
  const arm = G + 16.5;
  for (const [i, f] of walls(C).entries()) {
    const side = i % 2 === 1, x = f.len / 2;
    m.wall('brick', f, 0, f.len, DEEP, EAVES, BRICK, m.row(side ? [x] : [3, f.len - 3], side ? 2.4 : 1.2, G + 2.4, G + 7.6, WINDOW.gothic, true, 0.35)); foot(f);
    if (side) { m.gable('brick', f, 0, f.len, EAVES, arm - EAVES, BRICK, TRIM); m.blind('brick', f, x, 0.9, EAVES + 1.2, EAVES + 3.6, WINDOW.gothic, TRIM, 0.16); for (const e of [0.4, f.len - 0.4]) m.slab('brick', f, e - 0.4, e + 0.4, DEEP, EAVES - 1, 0, 0.8, BRICK); }
  }
  m.slope([25, EAVES, 36.5], [0.4, EAVES, 36.5], [0.4, arm, 40.8], [25, arm, 40.8], SLATE, 1.04); m.slope([0.4, EAVES, 45.1], [25, EAVES, 45.1], [25, arm, 40.8], [0.4, arm, 40.8], SLATE);
  const apse: Plan = [[7.8, 44.7], [17.8, 44.7], [17.8, 47.8], [7.8, 47.8]];
  for (const f of walls(apse).slice(1)) { m.wall('brick', f, 0, f.len, DEEP, G + 7, BRICK, f.len > 5 ? m.row([2.6, 5, 7.4], 1.1, G + 2.6, G + 6, WINDOW.gothic, true, 0.3) : []); m.slab('stone', f, 0, f.len, DEEP, G + 0.8, 0, 0.14, STONE); }
  m.slope([7.5, G + 7, 48.1], [18.1, G + 7, 48.1], [18.1, G + 10, 44.6], [7.5, G + 10, 44.6], SLATE);
  // Tower: a square shaft with corner buttresses, louvres all round under four gables, and the copper spire.
  for (const [i, f] of walls(T).entries()) {
    const x = f.len / 2, open: Opening[] = [...m.row([x - 1.2, x + 1.2], 1.25, G + 15, G + 19.6, WINDOW.louvre, true, 0.4)];
    if (i === 0) open.push({ x, w: 2.2, y0: G + 0.3, y1: G + 4.4, depth: 0.8, arch: true, fill: WINDOW.oak, shade: 0.6 }, ...m.row([x], 1.8, G + 7, G + 12, WINDOW.gothic, true, 0.35));
    m.wall('brick', f, 0, f.len, i === 2 ? EAVES : DEEP, TOP, BRICK, open);
    for (const y of [5.6, 13.4, 21.6]) m.slab('stone', f, 0, f.len, G + y, G + y + 0.3, 0, 0.2, TRIM);
    if (i !== 2) { m.slab('stone', f, 0, f.len, DEEP, G + 0.8, 0, 0.14, STONE); for (const s of [0.4, f.len - 0.4]) { m.slab('brick', f, s - 0.5, s + 0.5, DEEP, G + 9, 0, 0.8, BRICK); m.slab('brick', f, s - 0.45, s + 0.45, G + 9, G + 13.4, 0, 0.45, BRICK); } }
    m.gable('brick', f, 0.4, f.len - 0.4, TOP, 4.2, BRICK, TRIM, false);
  }
  const oct = (r: number) => ngon(13.05, 4.85, r, 8, Math.PI / 8);
  for (const [u, v] of grow(T, -0.5)) m.pinnacle(u, v, TOP - 0.2, 0.5, 1.6, 3, COPPER, COPPER);
  m.loft(grow(T, 0.1), TOP, oct(3.6), TOP + 3, COPPER); m.loft(oct(3.6), TOP + 3, oct(0.12), G + 43, COPPER);
  m.post(13.05, 4.85, G + 42.6, G + 45, 0.06, '#3b3430', 4); m.crate('stone', face([12.55, 4.85], [13.55, 4.85]), 0, 1, G + 44, G + 44.15, -0.05, 0.05, '#3b3430');
  m.block([3.7, 8.8, 22.2, 36.8], DEEP, G + 13); m.block([0.8, 36.8, 24.6, 47.8], DEEP, G + 12); m.block([9, 0.8, 17.1, 8.9], DEEP, G + 30);
  return m;
}
