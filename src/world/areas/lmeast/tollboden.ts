import type { Face, Point } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ahead, disc } from '../stortorvet/kit';
import { TOLLBODEN } from './plan';
import { MARK, PANE } from './textures';

const BRICK = '#e3907f', STONE = '#cdba9c', ROUGH = '#b39c93', FOOT = '#b39c88', ROOF = '#6c7072', IRON = '#232426', BRONZE = '#3e5348';
const [U0, V0, U1, V1] = [-18.5, -17.7, 27.4, 8.8];

/**
 * Tollboden (the custom house of 1896): dark red brick between toothed corners and window frames of pale stone, over a ground floor of rough
 * stone on a foot of large blocks, and a heavy cornice on brackets. The two narrow sides have five bays; the long ones have six narrow bays
 * between two wide ones, and a bay of their own at either end. The side to the north is hardly seen, and is made like the one to the south.
 */
export function tollboden(): Church {
  const m = new Church(), G = TOLLBODEN.ground, H = (h: number): number => G + h, DEEP = G - 3, P: Plan = [[U0, V0], [U1, V0], [U1, V1], [U0, V1]];
  const BASE = H(1.7), BELT = H(5.7), TOP = H(17.2), EAVES = H(18.9);

  /** Blocks up both sides of an opening, long and short in turn. */
  const teeth = (f: Face, x: number, w: number, y0: number, y1: number, out = 0.1): void => {
    const n = Math.max(3, Math.round((y1 - y0) / 0.55)), h = (y1 - y0) / n;
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const long = i % 2 ? 0.26 : 0.46, a = x + (s * w) / 2, b = a + s * long; m.slab('stone', f, Math.min(a, b), Math.max(a, b), y0 + i * h, y0 + (i + 1) * h - 0.03, 0, out, STONE, 0.94 + (i % 3) * 0.04, false); }
  };
  /** A toothed strip of the same stone from the belt to the cornice, with its joints. */
  const quoin = (f: Face, x: number, side: 0 | 1 | -1, y0 = BELT + 0.6): void => {
    const n = Math.round((TOP - y0) / 0.62), h = (TOP - y0) / n;
    for (let i = 0; i < n; i++) { const w = i % 2 ? 0.62 : 0.98; m.slab('stone', f, side > 0 ? x : x - w, side < 0 ? x : x + w, y0 + i * h, y0 + (i + 1) * h - 0.035, 0, 0.13, STONE, 0.92 + ((i * 5) % 4) * 0.035, false); }
  };
  const lintel = (f: Face, x: number, w: number, y: number, h: number, out: number, k = 1): void => m.slab('stone', f, x - w / 2, x + w / 2, y, y + h, 0, out, STONE, k);

  /** The two upper windows of a bay and the one below: `w` is how wide they are. */
  const bay = (f: Face, x: number, w: number, door = false): { x: number; w: number; y0: number; y1: number; depth: number; fill: typeof PANE.toll }[] => {
    const pane = w > 1.8 ? PANE.wide : PANE.toll, list = [{ x, w, y0: H(6.9), y1: H(10.5), depth: 0.3, fill: w > 1.8 ? PANE.wide : PANE.panel }, { x, w, y0: H(12.5), y1: H(15.6), depth: 0.3, fill: pane }];
    teeth(f, x, w, H(6.75), H(10.5)); lintel(f, x, w + 0.9, H(10.5), 0.42, 0.12); lintel(f, x, w + 1.35, H(11), 0.26, 0.34); lintel(f, x, w + 1.1, H(10.88), 0.13, 0.22, 0.85); lintel(f, x, w + 1.1, H(6.55), 0.24, 0.2);
    teeth(f, x, w, H(12.45), H(15.6)); lintel(f, x, w + 1.05, H(15.6), 0.38, 0.12); lintel(f, x, w + 1.2, H(12.2), 0.26, 0.2); m.shape('brick', ahead(f, 0.05), [[x - w / 2 - 0.4, H(15.98)], [x + w / 2 + 0.4, H(15.98)], [x + w / 4, H(16.32)], [x - w / 4, H(16.32)]], 0, BRICK, 0.8);
    if (!door) list.push({ x, w: Math.min(w, 2.2), y0: H(2.05), y1: H(4.75), depth: 0.34, fill: pane });
    return list;
  };
  const wall = (f: Face, xs: readonly (readonly [x: number, w: number])[], door?: number): void => {
    const holes = xs.flatMap(([x, w]) => bay(f, x, w, x === door)), low = holes.filter((o) => o.y1 < BELT), high = holes.filter((o) => o.y0 > BELT);
    m.wall('brick', f, 0, f.len, BELT + 0.6, TOP, BRICK, high);
    const p = 1.15; // half the way in
    if (door === undefined) { m.wall('yellow', f, 0, f.len, BASE, BELT, ROUGH, low); m.slab('stone', f, 0, f.len, DEEP, BASE, 0, 0.2, FOOT); }
    else { m.wall('yellow', f, 0, door - p, BASE, BELT, ROUGH, low.filter((o) => o.x < door)); m.wall('yellow', f, door + p, f.len, BASE, BELT, ROUGH, low.filter((o) => o.x > door)); m.slab('stone', f, 0, door - p, DEEP, BASE, 0, 0.2, FOOT); m.slab('stone', f, door + p, f.len, DEEP, BASE, 0, 0.2, FOOT); }
    m.slab('stone', f, 0, f.len, H(0.75), H(0.8), 0.2, 0.215, '#8d7b6b', 1, false); // the joint between the two courses of blocks
    for (const o of low) { teeth(f, o.x, o.w, BASE, o.y1, 0.14); lintel(f, o.x, o.w + 1.1, o.y1, 0.5, 0.14); }
    m.slab('stone', f, 0, f.len, BELT - 0.35, BELT + 0.35, 0, 0.16, STONE); m.slab('stone', f, -0.2, f.len + 0.2, BELT + 0.35, BELT + 0.6, 0, 0.34, STONE);
    // The cornice: a plain band, a row of brackets and the moulding they carry.
    m.slab('stone', f, 0, f.len, TOP - 0.25, TOP + 0.45, 0, 0.16, STONE); m.panel('stone', f, 0, f.len, TOP, EAVES, 0, STONE, 0.8);
    const n = Math.round(f.len / 0.92); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * f.len; m.slab('stone', f, x - 0.17, x + 0.17, TOP + 0.5, TOP + 1.12, 0, 0.78, STONE, 0.95, false); }
    quoin(f, 0, 1); quoin(f, f.len, -1);
    for (const [x, s] of [[0, 1], [f.len, -1]] as const) for (let i = 0; i < 6; i++) { const w = i % 2 ? 0.7 : 1.1, y = BASE + i * 0.61; m.slab('stone', f, s > 0 ? 0 : x - w, s > 0 ? w : x, y, y + 0.57, 0, 0.16, STONE, 0.95, false); }
  };

  const [south, front, north, west] = walls(P), five = (f: Face): [number, number][] => [0.135, 0.32, 0.5, 0.68, 0.865].map((k) => [k * f.len, 1.5]);
  wall(front, five(front), 0.5 * front.len); wall(west, five(west));
  for (const f of [south, north]) {
    const e = 5.3, n = 8, w = (f.len - 2 * e) / n, xs: [number, number][] = [[e / 2 + 0.1, 1.45], [f.len - e / 2 - 0.1, 1.45]];
    for (let i = 0; i < n; i++) xs.push([e + (i + 0.5) * w, i === 0 || i === n - 1 ? 2.5 : 1.35]);
    wall(f, xs); quoin(f, e, -1); quoin(f, f.len - e, 1);
  }
  m.belt(P, TOP + 1.12, TOP + 1.42, 0.92, STONE); m.belt(P, TOP + 1.42, EAVES, 1.08, STONE, 0.96);

  // The way in: a deep recess with a stair, between two obelisks of dark stone, and the name over it.
  const c = front.len / 2, back = ahead(front, -1.9), black = '#4a4541';
  for (const s of [-1, 1]) {
    const x = c + s * 1.15, side = s < 0 ? face([U1, V0 + x], [U1 - 1.9, V0 + x]) : face([U1 - 1.9, V0 + x], [U1, V0 + x]); m.panel('stone', side, 0, side.len, DEEP, BELT, 0, STONE, 0.7);
    m.slab('stone', front, Math.min(x, x + s * 0.62), Math.max(x, x + s * 0.62), H(0.1), H(4.3), 0, 0.3, STONE); const o = m.at(front, c + s * 2.35, 0, 0.75);
    const ring = (r: number): Plan => [[o[0] - r, o[2] - r], [o[0] + r, o[2] - r], [o[0] + r, o[2] + r], [o[0] - r, o[2] + r]];
    m.crate('stone', front, c + s * 2.35 - 0.52, c + s * 2.35 + 0.52, DEEP, H(1.5), 0.2, 1.27, FOOT); m.loft(ring(0.36), H(1.5), ring(0.19), H(4.1), black, false); m.loft(ring(0.19), H(4.1), ring(0.01), H(4.5), black, false);
  }
  m.panel('glass', back, c - 1.15, c + 1.15, H(1.1), H(4.5), 0.02, '#ffffff', 0.85, PANE.oak); m.panel('stone', back, c - 1.15, c + 1.15, H(4.5), BELT, 0, STONE, 0.7);
  m.quad('stone', m.at(back, c - 1.15, H(4.5), 0), m.at(back, c + 1.15, H(4.5), 0), m.at(front, c + 1.15, H(4.5), 0), m.at(front, c - 1.15, H(4.5), 0), STONE, [0, 0, 0.5, 0.4], 0.5);
  m.panel('yellow', front, c - 1.15, c + 1.15, H(4.5), BELT, 0, ROUGH); m.slab('stone', front, c - 1.8, c + 1.8, H(4.3), H(5), 0, 0.3, STONE); m.panel('decal', front, c - 2, c + 2, BELT - 0.27, BELT + 0.23, 0.18, '#ffffff', 1, MARK.name);
  for (let i = 0; i < 6; i++) m.bar(front, c - 1.6 + (i < 3 ? 0.45 : 0), c + 1.6 - (i < 3 ? 0.45 : 0), DEEP, H(1.1 - i * 0.18), -1.9 + i * 0.1, -0.6 + i * 0.36, '#a89686', 1 - i * 0.02);
  // Over it a shield in bronze and the clock, and a balcony on two brackets before the window at the top.
  const clock = front.len / 2; m.shape('stone', front, disc(clock, H(9.75), 0.62, 20), 0.02, IRON); m.panel('decal', front, clock - 0.56, clock + 0.56, H(9.19), H(10.31), 0.04, '#ffffff', 1, MARK.dial);
  m.shape('stone', front, [[clock, H(6.4)], [clock + 0.62, H(7)], [clock + 0.62, H(7.9)], [clock - 0.62, H(7.9)], [clock - 0.62, H(7)]], 0.36, BRONZE); m.egg(m.at(front, clock, H(8.15), 0.25), [0.42, 0.34, 0.3], BRONZE); m.slab('stone', front, clock - 0.62, clock + 0.62, H(7), H(7.9), 0, 0.35, BRONZE);
  m.slab('stone', front, clock - 1.75, clock + 1.75, H(12), H(12.28), 0, 1.25, STONE); for (const s of [-1, 1]) { m.slab('stone', front, clock + s * 1.15 - 0.2, clock + s * 1.15 + 0.2, H(10.95), H(11.5), 0, 0.55, STONE); m.slab('stone', front, clock + s * 1.15 - 0.2, clock + s * 1.15 + 0.2, H(11.5), H(12), 0, 1, STONE); m.crate('stone', front, clock + s * 1.6 - 0.15, clock + s * 1.6 + 0.15, H(12.28), H(13.5), 0.9, 1.2, STONE); }
  const rail = ahead(front, 1.12); m.panel('decal', rail, clock - 1.45, clock + 1.45, H(12.3), H(13.35), 0, '#ffffff', 1, MARK.rail); m.slab('stone', rail, clock - 1.5, clock + 1.5, H(13.3), H(13.37), -0.03, 0.03, IRON);
  for (const s of [-1, 1]) { const a = m.at(front, clock + s * 1.65, 0, 0), b = m.at(front, clock + s * 1.65, 0, 1.1); m.panel('decal', face([a[0], a[2]], [b[0], b[2]]), 0, 1.1, H(12.3), H(13.35), 0, '#ffffff', 1, MARK.rail); }

  // A low hipped roof behind the cornice, a taller one with skylights in the middle, a thin rail round the edge, and chimneys.
  const out = grow(P, 1.02), hip = grow(P, -5.2), Y = H(21), slope = (a: Plan, y0: number, b: Plan, y1: number): void => a.forEach((p, i) => { const j = (i + 1) % a.length, up = (q: readonly [number, number], y: number): Point => [q[0], y, q[1]]; m.slope(up(p, y0), up(a[j], y0), up(b[j], y1), up(b[i], y1), ROOF, 0.93 + (i % 2) * 0.07); });
  slope(out, EAVES, hip, Y); m.cap(hip, Y, ROOF);
  const L: Plan = [[-4.5, -9.5], [16, -9.5], [16, -0.5], [-4.5, -0.5]], K: Plan = [[-0.5, -5.1], [12, -5.1], [12, -4.9], [-0.5, -4.9]]; for (const f of walls(L)) { m.panel('stone', f, 0, f.len, Y - 0.6, H(21.9), 0, '#7d7c78'); m.bays(f, 0.6, f.len - 0.6, H(21.1), H(21.75), 1.6, PANE.sky, 0.03); }
  slope(grow(L, 0.3), H(21.9), K, H(24.1)); m.cap(K, H(24.1), ROOF);
  for (const f of walls(grow(P, 0.7))) { for (const y of [0.45, 0.9]) m.slab('stone', f, 0, f.len, EAVES + y, EAVES + y + 0.04, -0.02, 0.02, IRON, 1, false); const n = Math.round(f.len / 2.6); for (let i = 0; i < n; i++) m.slab('stone', f, (i / n) * f.len, (i / n) * f.len + 0.05, EAVES, EAVES + 0.94, -0.025, 0.025, IRON, 1, false); }
  for (const [u, v] of [[-12, -13], [20, -13], [-12, 4], [20, 4]] as const) m.crate('brick', face([u, v], [u + 1.6, v]), 0, 1.6, H(19.5), H(22.6), -1, 0, BRICK);
  m.block([U0, V0, U1, V1], DEEP, H(21));
  return m;
}
