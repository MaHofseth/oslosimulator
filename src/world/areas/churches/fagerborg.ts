import type { Face, Point } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { ahead, ngon, type P2 } from '../stortorvet/kit';
import { WINDOW } from '../stortorvet/textures';
import { Church } from './kit';
import { FAGERBORG } from './plan';

const ROCK = '#b9b0a2', TRIM = '#d2cabb', FOOT = '#a39a8c', TILE = '#a86f58', CAP = '#665553', CONE = '#7b6d62', COPPER = '#8cc4aa', ZINC = '#cdd4d7', WOOD = '#4a3a33', IRON = '#2a2826';

/**
 * Fagerborg kirke (Hagbarth Schytte-Berg, 1903): rough grey granite with paler dressed stone round every opening, a tower to the left of the front
 * under a hollow-sided copper spire with a collar, a great window over three portals with gables of their own, and a round turret on the right.
 */
export function fagerborg(): Church {
  const m = new Church(), G = FAGERBORG.ground, DEEP = G - 4, H = (h: number): number => G + h, up = (u: number, y: number, v: number): Point => [u, y, v];
  const W = 10.2, FRONT = 1.2, END = 29.7, EAVES = H(9.7), RIDGE = H(20.8), C = 5.9, EAST = 39, CE = H(10), CR = H(16.6);
  const wall = (f: Face, y0: number, y1: number): void => m.panel('yellow', f, 0, f.len, y0, y1, 0, ROCK);
  const foot = (f: Face, x0 = 0, x1 = f.len): void => m.slab('stone', f, x0, x1, DEEP, H(1), 0, 0.16, FOOT);
  const eaves = (f: Face, y: number): void => m.slab('stone', f, 0, f.len, y - 0.4, y, 0, 0.28, TRIM, 1, false);
  /** A pointed window in a broad frame of dressed stone, with longer stones here and there at its sides. */
  const light = (f: Face, x: number, w: number, y0: number, top: number, rim = 0.36, cell = WINDOW.lead): void => {
    m.lancet(f, x, w, y0, top, cell); m.hood('stone', f, x, w, y0, top, rim, 0.12, TRIM); m.slab('stone', f, x - w / 2 - rim - 0.1, x + w / 2 + rim + 0.1, y0 - 0.35, y0, 0, 0.2, TRIM);
    for (let y = y0 + 0.5, k = 0; y < top - w * 0.87 - 0.4; y += 0.75, k++) if (k % 2) for (const s of [-1, 1]) { const e = x + s * (w / 2 + rim + 0.12); m.slab('stone', f, e - 0.14, e + 0.14, y, y + 0.4, 0, 0.1, TRIM, 0.97, false); }
    if (w > 1.3) for (let i = 1; i < 3; i++) { const a = x + (i / 3 - 0.5) * w; m.slab('stone', f, a - 0.05, a + 0.05, y0, top - w * 0.3, 0, 0.08, TRIM, 0.9, false); }
  };
  /** Doors under a pointed arch in steps. */
  const portal = (f: Face, x: number, w: number, y0: number, top: number, rings: number): void => {
    m.lancet(f, x, w, y0, top, WINDOW.oak, 0.03, 0.9); m.slab('stone', f, x - w / 2, x + w / 2, top - w * 0.95, top - w * 0.95 + 0.14, 0, 0.07, WOOD); m.slab('stone', f, x - 0.03, x + 0.03, y0, top - w * 0.95, 0, 0.06, IRON);
    for (let k = 0; k < rings; k++) m.hood('stone', f, x, w + k * 0.5, y0, top + k * 0.43, 0.26, 0.12 + k * 0.14, k % 2 ? FOOT : TRIM);
  };
  const quoins = (f: Face, y0: number, y1: number): void => { for (let y = y0, k = 0; y < y1 - 0.2; y += 0.8, k++) for (const e of [0, 1]) { const w = k % 2 ? 0.4 : 0.72; m.slab('stone', f, e ? f.len - w : 0, e ? f.len : w, y, Math.min(y1, y + 0.8), 0, 0.04, TRIM, 0.94 + 0.06 * (k % 2), false); } };
  const slits = (f: Face, x: number, y0: number, y1: number): void => { m.slab('stone', f, x - 0.75, x + 0.75, y0 - 0.2, y1 + 0.2, 0, 0.05, TRIM, 1, false); for (const s of [-0.45, 0, 0.45]) m.panel('stone', f, x + s - 0.09, x + s + 0.09, y0, y1, 0.07, IRON); };

  // The nave: three tall windows a side, and under the gables of front and back the roof of brown tiles.
  const north = face([END, W], [6.4, W]), south = face([4, -W], [END, -W]);
  wall(north, DEEP, EAVES); foot(north); eaves(north, EAVES); m.slab('stone', north, 0, north.len, H(2.1), H(2.35), 0, 0.1, TRIM); for (const u of [10.4, 17.4, 24.4]) light(north, END - u, 1.7, H(2.7), H(8.3));
  wall(south, DEEP, EAVES); foot(south); eaves(south, EAVES); m.slab('stone', south, 0, south.len, H(2.1), H(2.35), 0, 0.1, TRIM); for (const u of [8.4, 13.4, 18.4]) light(south, u - 4, 1.7, H(2.7), H(8.3));
  m.slope(up(FRONT, EAVES, -W - 0.3), up(END, EAVES, -W - 0.3), up(END, RIDGE, 0), up(FRONT, RIDGE, 0), TILE); m.slope(up(END, EAVES, W + 0.3), up(FRONT, EAVES, W + 0.3), up(FRONT, RIDGE, 0), up(END, RIDGE, 0), TILE, 0.95);
  const west = face([FRONT, W], [FRONT, -W]), east = face([END, -W], [END, W]);
  for (const [f, css] of [[west, TRIM], [east, ZINC]] as const) {
    wall(f, DEEP, EAVES); m.shape('yellow', f, [[0, EAVES], [f.len, EAVES], [W, RIDGE + 0.6]], 0, ROCK); m.shape('yellow', ahead(face([f.u, -f.v], [f.u, f.v]), 0.5), [[0, EAVES], [f.len, EAVES], [W, RIDGE + 0.6]], 0, ROCK);
    // The coping climbs in steps.
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = i / 9, b = (i + 1) / 9, x = (t: number): number => W + s * W * (1 - t), y = (t: number): number => EAVES + (RIDGE + 0.6 - EAVES) * t; m.crate('stone', f, Math.min(x(a), x(b)), Math.max(x(a), x(b)), y(a) - 0.1, y(b) + 0.12, -0.55, 0.14, css, 0.96 + 0.05 * (i % 2)); }
  }
  // On the front a cross of stone, at the back an open bell cote.
  { const f = ahead(west, -0.2), y = RIDGE + 1; m.crate('stone', f, W - 0.6, W + 0.6, y - 0.4, y + 0.3, -0.3, 0.3, TRIM); m.crate('stone', f, W - 0.17, W + 0.17, y + 0.3, y + 2, -0.15, 0.15, TRIM); m.crate('stone', f, W - 0.65, W + 0.65, y + 1.05, y + 1.4, -0.15, 0.15, TRIM); }
  { const f = ahead(east, -0.2), y = RIDGE + 0.8; m.crate('stone', f, W - 1.1, W + 1.1, y - 0.5, y, -0.45, 0.45, TRIM); for (const x of [-0.8, 0, 0.8]) m.crate('stone', f, W + x - 0.16, W + x + 0.16, y, y + 1.3, -0.35, 0.35, FOOT); m.crate('stone', f, W - 1.05, W + 1.05, y + 1.3, y + 1.6, -0.45, 0.45, TRIM); m.crate('stone', f, W - 0.55, W + 0.55, y + 1.6, y + 2, -0.4, 0.4, TRIM); }

  // The front: the great window of five lights, a band across the gable with slits above it.
  const mid = W - 0.2, big = 4.5, sill = H(6.7), tip = H(14.2);
  m.lancet(west, mid, big, sill, tip, WINDOW.lead); m.hood('stone', west, mid, big, sill, tip, 0.55, 0.28, TRIM); m.hood('stone', west, mid, big + 1.1, sill, tip + 0.95, 0.3, 0.1, TRIM, 0.93);
  for (const x of [-1.35, -0.45, 0.45, 1.35]) m.slab('stone', west, mid + x - 0.09, mid + x + 0.09, sill, tip - 0.55 - Math.abs(x) * 0.75, 0, 0.14, TRIM, 0.95, false);
  for (let k = 1; k < 6; k++) m.slab('stone', west, mid - big / 2, mid + big / 2, sill + k * 0.92 - 0.03, sill + k * 0.92 + 0.03, 0, 0.06, IRON, 1, false);
  { const y = H(17.1), half = ((RIDGE + 0.6 - y) / (RIDGE + 0.6 - EAVES)) * W; m.slab('stone', west, W - half, W + half, y, y + 0.45, 0, 0.07, TRIM, 1, false); slits(west, W, H(17.9), H(19)); }

  // The porch across it: three portals, each under a little gable, with copper between and behind them.
  const P0 = 0.2, V = -10.9, porch = face([P0, 4.9], [P0, V]), PE = H(5.6), PT = H(7);
  wall(porch, DEEP, PE); m.slab('stone', porch, 11.6, porch.len, PE - 0.35, PE, 0, 0.2, TRIM); m.slope(up(P0 - 0.2, PE, 4.9), up(P0 - 0.2, PE, V - 0.2), up(FRONT, PT, V - 0.2), up(FRONT, PT, 4.9), COPPER);
  const doors: [number, number, number, number, number][] = [[1.75, 1.7, 4.3, 1.55, 7.5], [5.5, 2.1, 4.9, 1.95, 8.9], [9.25, 1.7, 4.3, 1.55, 7.5]]; let from = 0;
  for (const [x, w, top, half, peak] of doors) {
    m.shape('yellow', porch, [[x - half, PE - 0.8], [x + half, PE - 0.8], [x, H(peak)]], 0.03, ROCK); portal(porch, x, w, H(0.45), H(top), 3);
    for (const s of [-1, 1]) { const lo: [number, number] = [x + s * half, PE - 0.8], hi: [number, number] = [x, H(peak) + 0.05]; m.rake('stone', porch, s < 0 ? lo : hi, s < 0 ? hi : lo, 0.24, -0.1, 0.12, TRIM); }
    const e = (o: number, y: number, deep: number): Point => m.at(porch, x + o, y, deep), back = -1; m.slope(e(-half - 0.1, PE - 0.75, back), e(-half - 0.1, PE - 0.75, 0.05), e(0, H(peak) + 0.22, 0.05), e(0, H(peak) + 0.22, back), COPPER); m.slope(e(half + 0.1, PE - 0.75, 0.05), e(half + 0.1, PE - 0.75, back), e(0, H(peak) + 0.22, back), e(0, H(peak) + 0.22, 0.05), COPPER);
    foot(porch, from, x - w / 2 - 0.8); from = x + w / 2 + 0.8; for (let k = 0; k < 3; k++) m.bar(porch, x - w / 2 - 0.5 - k * 0.1, x + w / 2 + 0.5 + k * 0.1, DEEP, H(0.45 - k * 0.15), 0.1, 0.7 + k * 0.35, FOOT);
  }
  foot(porch, from); m.panel('stone', porch, 13, 13.3, H(2.2), H(3.6), 0.05, IRON); m.panel('stone', porch, 13.6, 13.9, H(2.2), H(3.6), 0.05, IRON);
  for (const x of [3.65, 7.35, 11.1]) { m.crate('stone', porch, x - 0.05, x + 0.05, H(3.5), H(3.6), 0, 0.5, IRON); m.crate('stone', porch, x - 0.16, x + 0.16, H(2.9), H(3.5), 0.3, 0.62, '#c9c2a4'); }
  { const f = face([P0, V], [4.6, V]), g = face([4.6, V], [4.6, -W]); for (const q of [f, g]) { wall(q, DEEP, PE); foot(q); } m.slope(up(P0, PE, V - 0.2), up(4.8, PE, V - 0.2), up(4.8, H(6.4), -W), up(P0, H(6.4), -W), COPPER); }

  // The round turret on the right, under a slim cone with a skirt of copper.
  const t: P2 = [2.1, -9.1], ring = ngon(t[0], t[1], 1.85, 18), TE = H(15.6);
  for (const [i, f] of walls(ring).entries()) { wall(f, H(5), TE); m.slab('stone', f, 0, f.len, TE - 0.5, TE, 0, 0.12, TRIM, 1, false); m.slab('stone', f, 0, f.len, H(6.6), H(7), 0, 0.1, TRIM, 1, false); if (i % 5 === 1) { m.slab('stone', f, f.len / 2 - 0.3, f.len / 2 + 0.3, H(8.8), H(11.2), 0, 0.06, TRIM, 1, false); m.panel('stone', f, f.len / 2 - 0.12, f.len / 2 + 0.12, H(9.1), H(10.9), 0.08, IRON); } }
  m.loft(grow(ring, 0.32), TE, ngon(t[0], t[1], 1.35, 18), TE + 1.7, COPPER); m.loft(ngon(t[0], t[1], 1.35, 18), TE + 1.7, ngon(t[0], t[1], 0.14, 18), H(24.6), CONE);
  m.post(t[0], t[1], H(24.4), H(28.4), 0.05, IRON, 5); m.egg([t[0], H(25), t[1]], [0.24, 0.5, 0.24], COPPER); m.egg([t[0], H(26.2), t[1]], [0.17, 0.17, 0.17], COPPER);

  // The tower.
  const T: Plan = [[0, 4.9], [6.4, 4.9], [6.4, 11.4], [0, 11.4]], c: P2 = [3.2, 8.15], TOP = H(26);
  walls(T).forEach((f, i) => {
    const x = f.len / 2, low = i === 0 ? H(5) : DEEP; wall(f, low, TOP); quoins(f, H(i === 0 ? 11 : 1), TOP - 0.4); m.slab('stone', f, 0, f.len, TOP - 0.4, TOP, 0, 0.16, TRIM, 1, false); m.slab('stone', f, 0, f.len, H(12.2), H(12.9), 0, 0.09, TRIM, 1, false);
    // Two tall openings for the bells, close together, and three small ones over them.
    for (const s of [-0.78, 0.78]) { m.shutter(f, x + s, 0.92, H(15.6), H(20.8), WOOD); m.hood('stone', f, x + s, 0.92, H(15.6), H(20.8), 0.32, 0.14, TRIM); } m.slab('stone', f, x - 1.6, x + 1.6, H(15.2), H(15.6), 0, 0.22, TRIM);
    for (const s of [-0.8, 0, 0.8]) { m.shutter(f, x + s, 0.44, H(22.3), H(24), WOOD); m.hood('stone', f, x + s, 0.44, H(22.3), H(24), 0.18, 0.08, TRIM); }
    if (i === 2 || i === 3) foot(f);
    if (i === 2) { // the side of the street: a door between broad buttresses with caps of slabs
      for (const e of [0.75, f.len - 0.75]) m.buttress('yellow', f, e, 1.3, DEEP, H(5), H(10.6), 1.9, 1, ROCK, CAP);
      portal(f, x, 1.6, H(0.6), H(4.6), 3); for (let k = 0; k < 4; k++) m.bar(f, x - 1.3, x + 1.3, DEEP, H(0.6 - k * 0.15), 0.1, 0.8 + k * 0.35, FOOT); light(f, x, 0.62, H(7), H(8.7), 0.26); slits(f, x, H(10.6), H(11.9));
    }
    if (i !== 3) return;
    // To the front its wall ends in a gable that stands up into the spire, and a round stair leans against its foot.
    m.shape('yellow', f, [[x - 2.3, TOP - 1.6], [x + 2.3, TOP - 1.6], [x, H(30)]], 0.17, ROCK); m.rake('stone', f, [x - 2.5, TOP - 1.8], [x, H(30.2)], 0.36, -1, 0.26, TRIM); m.rake('stone', f, [x, H(30.2)], [x + 2.5, TOP - 1.8], 0.36, -1, 0.26, TRIM);
    for (const s of [-0.8, 0, 0.8]) { m.shutter(ahead(f, 0.17), x + s, 0.44, H(22.3), H(24), WOOD); }
  });
  const stair = ngon(-0.25, 7.4, 1.75, 16);
  for (const [i, f] of walls(stair).entries()) { if (f.u > 0.6) continue; wall(f, DEEP, H(9)); foot(f); m.slab('stone', f, 0, f.len, H(8.6), H(9), 0, 0.12, TRIM, 1, false); if (i === 10 || i === 6) light(f, f.len / 2, 0.3, H(4.6), H(7.2), 0.14); }
  m.spire(grow(stair, 0.18), H(9), H(12.6), CAP); m.egg([-0.25, H(12.75), 7.4], [0.2, 0.26, 0.2], CAP);
  // Its spire: four hollow sides up to a collar, and a slimmer one on that.
  const sq = (r: number): Plan => [[c[0] - r, c[1] - r], [c[0] + r, c[1] - r], [c[0] + r, c[1] + r], [c[0] - r, c[1] + r]], line: [number, number][] = [[3.75, 26], [3.05, 27.4], [2.5, 29.2], [2.05, 31.6], [1.15, 38]];
  m.belt(sq(3.75), TOP - 0.12, TOP + 0.04, 0.04, IRON); line.slice(1).forEach(([r, y], i) => m.loft(sq(line[i][0]), H(line[i][1]), sq(r), H(y), COPPER));
  m.belt(sq(1.36), H(37.9), H(38.08), 0.03, CONE); m.loft(sq(1.38), H(38), sq(0.8), H(40), COPPER); m.loft(sq(0.8), H(40), sq(0.12), H(45), COPPER);
  m.post(c[0], c[1], H(44.8), H(48.8), 0.06, IRON, 5); m.egg([c[0], H(45.4), c[1]], [0.3, 0.42, 0.3], COPPER); m.egg([c[0], H(46.3), c[1]], [0.2, 0.2, 0.2], COPPER); m.crate('stone', face([c[0], c[1] + 0.6], [c[0], c[1] - 0.6]), 0, 1.2, H(47.5), H(47.62), -0.03, 0.03, IRON);

  // The choir, and across it the gables of the side rooms: one to the north, and a broader and lower one to the south-east, towards the trams.
  for (const f of [face([END, -C], [EAST, -C]), face([EAST, C], [END, C])]) { wall(f, DEEP, CE); eaves(f, CE); }
  m.slope(up(END, CE, -C - 0.3), up(EAST, CE, -C - 0.3), up(EAST, CR, 0), up(END, CR, 0), TILE); m.slope(up(EAST, CE, C + 0.3), up(END, CE, C + 0.3), up(END, CR, 0), up(EAST, CR, 0), TILE, 0.95);
  const gable = (f: Face, y: number, top: number, css: string): void => {
    const x = f.len / 2; wall(f, DEEP, y); foot(f); m.shape('yellow', f, [[0, y], [f.len, y], [x, top + 0.45]], 0, ROCK); m.shape('yellow', ahead(face([f.u + f.du * f.len, f.v + f.dv * f.len], [f.u, f.v]), 0.45), [[0, y], [f.len, y], [x, top + 0.45]], 0, ROCK);
    m.rake('stone', f, [-0.1, y], [x, top + 0.55], 0.3, -0.5, 0.14, css); m.rake('stone', f, [x, top + 0.55], [f.len + 0.1, y], 0.3, -0.5, 0.14, css); m.crate('stone', f, x - 0.35, x + 0.35, top + 0.3, top + 1, -0.45, 0.15, TRIM);
  };
  const back = face([EAST, -C], [EAST, C]); gable(back, CE, CR, ZINC); light(back, C, 2.2, H(7.4), H(12.4));
  { const N0 = END, N1 = 38.3, V1 = 11.2, y = H(9), r = H(12.7), c0 = (N0 + N1) / 2, f = face([N1, V1], [N0, V1]);
    gable(f, y, r, ZINC); light(f, f.len / 2, 2, H(2.7), H(8.4)); for (const g of [face([N1, C], [N1, V1]), face([N0, V1], [N0, W])]) { wall(g, DEEP, y); foot(g); eaves(g, y); }
    m.slope(up(N0 - 0.3, y, V1), up(N0 - 0.3, y, 3), up(c0, r, 3), up(c0, r, V1), TILE); m.slope(up(N1 + 0.3, y, 3), up(N1 + 0.3, y, V1), up(c0, r, V1), up(c0, r, 3), TILE, 0.95); }
  { const S0 = 21.9, S1 = 33.2, V1 = -14.3, y = H(6.4), r = H(12.6), c0 = (S0 + S1) / 2, f = face([S0, V1], [S1, V1]), x = f.len / 2;
    gable(f, y, r, TRIM); light(f, x, 1.5, H(3), H(8.6)); for (const s of [-2.9, 2.9]) light(f, x + s, 1.1, H(3), H(6.6), 0.3);
    for (const g of [face([S0, -W], [S0, V1]), face([S1, V1], [S1, -C])]) { wall(g, DEEP, y); foot(g); eaves(g, y); }
    m.slope(up(S0 - 0.3, y, -5), up(S0 - 0.3, y, V1), up(c0, r, V1), up(c0, r, -5), TILE); m.slope(up(S1 + 0.3, y, V1), up(S1 + 0.3, y, -5), up(c0, r, -5), up(c0, r, V1), TILE, 0.95); }
  const vestry: Plan = [[EAST, -4.8], [42.7, -4.8], [42.7, 3.1], [EAST, 3.1]];
  walls(vestry).forEach((f, i) => { if (i === 3) return; wall(f, DEEP, H(5)); foot(f); eaves(f, H(5)); for (const x of i === 1 ? [2, 3.95, 5.9] : [1.85]) light(f, x, 0.8, H(1.9), H(4), 0.26); });
  m.spire(grow(vestry, 0.3), H(5), H(6.6), TILE, [40, -0.85]);
  const bump = ngon(38.4, 11.2, 1.4, 12); for (const f of walls(bump)) { wall(f, DEEP, H(7)); foot(f); eaves(f, H(7)); } m.spire(grow(bump, 0.25), H(7), H(9.8), CAP);

  m.block([0, 4.9, 6.4, 11.4], DEEP, H(34)); m.block([FRONT, -W, END, W], DEEP, H(14)); m.block([P0, V, 4.6, 4.9], DEEP, H(5.6)); m.prism(ring, DEEP, H(18)); m.prism(stair, DEEP, H(10)); m.block([END, -C, EAST, C], DEEP, H(12)); m.block([END, C, 38.3, 11.2], DEEP, H(9)); m.block([21.9, -14.3, 33.2, -C], DEEP, H(7)); m.prism(vestry, DEEP, H(5)); m.prism(bump, DEEP, H(7));
  return m;
}
