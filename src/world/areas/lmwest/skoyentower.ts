import type { Cell, Face, Point } from '../../landmarks/builder';
import { PLAIN, face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Landmark } from './kit';
import { TOWER } from './plan';

/**
 * The tower of sixteen storeys beside Skøyen station (Drammensveien 149, from 2019), with a lower wing to the west. White bands round every floor
 * and between them dark and light panels in turn, each floor shifted against the next; the higher up, the wider the panels. Two storeys are cut out of
 * the south-western corner at the top, and the curved south side has narrow slits. West and south are from photographs, outline and heights from
 * the map and the survey; the north and the east side are taken to be like the west one.
 */
const G = TOWER.ground, DEEP = G - 2.5, TOP = 69.6, WHITE = '#eef0f1', GREY = '#c0c6ca', JOINT = '#a6adb2', DARK = '#6a727e', RIB = '#6f757b', RAIL = '#cbd6db', ROOF = '#8d9092', PANE: Cell = [0.65, 0.775, 0.73, 0.9];
const FLOOR = 3.75, FIRST = 65.2, NORTH = -1.3; // the sill of the topmost storey, and how much further south the lower ones begin
type P2 = readonly [number, number];
/** The west side is straight, the south side bends a little outwards. */
const NW: P2 = [0, 0], SW: P2 = [6.2, -40.3], SOUTH: readonly P2[] = [SW, [11.1, -39.7], [16.1, -39], [20.8, -38.1], [26.9, -36.8]], NE: P2 = [27, 0];
/** The corner that is cut out: from the west side inwards, and back to the south side. */
const A: P2 = [4.95, -32.2], B: P2 = [11.1, -32.2], C = SOUTH[1];
const WING: Plan = [[2.3, -14.4], [-13.3, -14.3], [-32.1, -18.6], [-40.7, -20.7], [-44.4, -36], [-39.9, -37.1], [-35.6, -38], [-31.9, -38.8], [-27.1, -39.5], [-17, -40.4], [-10.8, -40.8], [-4.4, -40.9], [6.2, -40.3]];
const HIGH: Plan = [[-32.1, -18.6], [-27.1, -39.5], [-17, -40.4], [-10.8, -40.8], [-4.4, -40.9], [6.2, -40.3], [2.3, -14.4], [-13.3, -14.3]];

const f2 = (a: P2, b: P2): Face => face([a[0], a[1]], [b[0], b[1]]);
/** One storey of panels, dark and light in turn, from x0 to x1: `shift` parts of a step along. */
function panels(m: Landmark, f: Face, y0: number, y1: number, step: number, shift: number, x0 = 0.2, x1 = f.len - 0.2): void {
  m.panel('stone', f, x0, x1, y0, y1, 0.02, GREY, 1, PLAIN); const w = step * 0.48;
  for (let k = -1, x = x0 + shift * step - step; x < x1; k++, x = x0 + shift * step + k * step) {
    const a = Math.max(x0, x), b = Math.min(x1, x + w); if (b - a > 0.25) m.panel('glass', f, a, b, y0, y1, 0.06, DARK, 0.9 + 0.1 * (((k * 7 + Math.round(y0)) % 3) / 2), PANE);
    const j = x + (w + step) / 2; if (j > x0 && j < x1) m.panel('stone', f, j - 0.02, j + 0.02, y0, y1, 0.03, JOINT, 1, PLAIN);
  }
}
/** One storey of narrow upright slits. */
function slits(m: Landmark, f: Face, y0: number, y1: number, step = 1.35): void { const n = Math.max(1, Math.round(f.len / step)); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * f.len; m.panel('glass', f, x - 0.23, x + 0.23, y0 + 0.12, y1 - 0.1, 0.03, DARK, 0.95, PANE); m.panel('stone', f, x + 0.23, x + 0.4, y0 + 0.12, y1 - 0.1, 0.02, GREY, 0.85, PLAIN); } }

export function skoyentower(): Landmark {
  const m = new Landmark(), band = (f: Face, y0: number, y1: number): void => m.bar(f, -0.1, f.len + 0.1, y0, y1, 0, 0.13, WHITE), step = (n: number): number => (n < 3 ? 4.6 : n < 6 ? 3.45 : 2.3);
  const cut = FIRST - FLOOR - 0.45, out = FIRST - 4 * FLOOR - 0.45; // the floor of the cut corner, and the underside of the five upper storeys, which stand out to the north
  for (let n = 0; n < 15; n++) {
    const y0 = FIRST - n * FLOOR, y1 = y0 + FLOOR - 0.45, low = y0 - 0.45, v = n < 5 ? 0 : NORTH, nw: P2 = [n < 5 ? 0 : 0.2, v], ne: P2 = [27, v], s = (n % 2) / 2;
    // The west side: short beside the cut corner, and low down only as far as the wing.
    const west = f2(nw, n < 2 ? A : SW), end = y0 < 30 ? 13.2 : west.len, all: Face[] = [west, f2(ne, nw), f2(SOUTH[4], ne), ...SOUTH.slice(n < 2 ? 1 : 0, 4).map((p, i) => f2(p, SOUTH[(n < 2 ? 1 : 0) + i + 1]))];
    for (const f of all) m.panel('stone', f, 0, f.len, low, n ? y1 : TOP, 0, WHITE, 1, PLAIN);
    for (const f of all) band(f, low, y0);
    panels(m, west, y0, y1, step(n), s, 0.2, Math.min(west.len - (n < 2 ? 1.1 : 0.2), end)); panels(m, all[1], y0, y1, step(n), 0.5 - s); panels(m, all[2], y0, y1, step(n), s);
    for (const f of all.slice(3)) if (y0 > 32 || y0 < 21) slits(m, f, y0, y1); else m.panel('stone', f, 0.1, f.len, y0, y1 + 0.45, 0.03, RIB, 1, PLAIN);
    if (!n) for (const f of all) m.bar(f, -0.1, f.len + 0.1, TOP - 0.12, TOP, -0.35, 0.13, WHITE);
  }
  // The foot, of dark glass, two storeys high.
  const foot = FIRST - 14 * FLOOR - 0.45, T: Plan = [[0.2, NORTH], [6.2, -40.3], ...SOUTH.slice(1).map((p): [number, number] => [p[0], p[1]]), [27, NORTH]]; glazed(m, grow(T, -0.35), foot);
  m.quad('stone', [0, out, 0], [27, out, 0], [27, out, NORTH], [0.2, out, NORTH], WHITE, PLAIN, 0.8);
  // The cut corner: a terrace with a glass rail, and glass all the way up behind it. The south wall ends in a white edge.
  const a = f2(A, B), b = f2(B, C); m.panel('stone', a, 0, a.len, cut, TOP, 0, WHITE, 0.95, PLAIN); m.panel('stone', b, 0, b.len, cut, TOP, 0, WHITE, 1, PLAIN);
  for (const f of [a, b]) for (let i = 0, n = Math.round((f.len - 1.1) / 1.15); i < n; i++) { const w = (f.len - 1.1) / n; for (const [y0, y1] of [[cut + 0.5, cut + 3.9], [cut + 4.1, TOP - 1.2]]) m.panel('glass', f, 0.1 + i * w, i * w + w, y0, y1, 0.04, '#a9c3d2', 0.95, PANE); }
  m.cap([[...A], [...SW], [...C], [...B]], cut + 0.42, ROOF); for (const f of [f2(A, SW), f2(SW, C)]) { m.panel('stone', f, 0, f.len, cut + 0.45, cut + 1.5, 0, RAIL, 1, PLAIN); m.bar(f, 0, f.len, cut + 1.5, cut + 1.56, -0.04, 0.04, JOINT); }
  m.cap([[...NW], [...A], [...B], [26.95, -32.2], [...NE]], TOP - 0.5, ROOF); m.cap([[...B], [...C], [16.1, -39], [20.8, -38.1], [26.9, -36.8], [26.95, -32.2]], TOP - 0.5, ROOF);
  const room: Plan = [[11, -23.5], [20, -23.5], [20, -16.5], [11, -16.5]]; for (const f of walls(room)) m.panel('stone', f, 0, f.len, TOP - 0.5, 70.5, 0, GREY, 0.9, PLAIN); m.cap(room, 70.5, ROOF);
  wing(m);
  m.prism([[...NW], [...SW], ...SOUTH.slice(1).map((p): [number, number] => [p[0], p[1]]), [...NE]], DEEP, 61.5); m.prism([[...NW], [...A], [...B], [26.95, -32.2], [...NE]], 61, TOP);
  return m;
}

/** Tall panes in dark frames round a ground floor. */
function glazed(m: Landmark, p: Plan, top: number): void {
  for (const f of walls(p)) { m.panel('stone', f, 0, f.len, DEEP, top, 0, '#33373c', 1, PLAIN); const n = Math.max(1, Math.round(f.len / 1.7)), w = f.len / n; for (let i = 0; i < n; i++) for (const [a, b] of [[G + 0.25, G + 3.3], [G + 3.45, top - 0.15]]) m.panel('glass', f, i * w + 0.06, i * w + w - 0.06, a, b, 0.03, '#8d99a5', 0.9 + 0.1 * (i % 2), PANE); }
}

/** Three storeys that hang out over the ground floor, a terrace on them at the western end, and one more storey over a row of glass. */
function wing(m: Landmark): void {
  const UNDER = 10.8, REST = 22.4, south = (f: Face): boolean => f.du > 0.9, sides = walls(WING).slice(0, 12);
  glazed(m, grow(WING, -1.9), UNDER); { const mid: P2 = [-18, -28]; sides.forEach((f) => { const p: Point = [f.u, UNDER, f.v], q: Point = [f.u + f.du * f.len, UNDER, f.v + f.dv * f.len], c: Point = [mid[0], UNDER, mid[1]]; m.quad('stone', q, p, c, c, WHITE, PLAIN, 0.85); }); }
  for (const f of sides) {
    const terrace = Math.max(f.u, f.u + f.du * f.len) < -27; m.panel('stone', f, 0, f.len, UNDER, terrace ? 23.6 : REST, 0, WHITE, 1, PLAIN); if (terrace) m.bar(f, -0.05, f.len + 0.05, 23.5, 23.62, -0.3, 0.1, WHITE);
    for (const [i, y] of [11.6, 15.05, 18.5].entries()) { m.bar(f, -0.05, f.len + 0.05, y - (i ? 0.35 : 0.8), y, 0, 0.12, WHITE); if (south(f)) slits(m, f, y, y + 3.1); else panels(m, f, y, y + 3.1, 1.75, (i % 2) / 2); }
    if (terrace) { for (let x = 0.2; x < f.len; x += 1.3) m.bar(f, x, x + 0.04, 23.6, 24.6, -0.25, -0.21, RIB); m.bar(f, 0, f.len, 24.6, 24.66, -0.27, -0.19, RIB); }
  }
  m.cap([[-32.1, -18.6], [-40.7, -20.7], [-44.4, -36], [-39.9, -37.1], [-35.6, -38], [-31.9, -38.8], [-27.1, -39.5]], 23, ROOF);
  for (const f of walls(HIGH)) {
    if (f.u > 2 && f.dv > 0.5) continue; // against the tower
    const side = south(f); m.panel('stone', f, 0, f.len, REST, 25.7, side ? 0 : -0.7, side ? RIB : '#33373c', 1, PLAIN); m.panel('stone', f, 0, f.len, 25.2, 31.6, 0, WHITE, 1, PLAIN); m.quad('stone', m.at(f, 0, 25.2, -0.75), m.at(f, f.len, 25.2, -0.75), m.at(f, f.len, 25.2, 0), m.at(f, 0, 25.2, 0), WHITE, PLAIN, 0.75);
    if (side) { for (let x = 0.3; x < f.len; x += 0.45) m.panel('stone', f, x, x + 0.06, REST, 25.2, 0.02, '#54595f', 1, PLAIN); slits(m, f, 26.2, 30.2); }
    else { const n = Math.max(1, Math.round(f.len / 1.6)), w = f.len / n; for (let i = 0; i < n; i++) m.panel('glass', f, i * w + 0.05, i * w + w - 0.05, REST + 0.6, 25.1, -0.66, '#9fb9cb', 0.95, PANE); panels(m, f, 26.2, 30.2, 2.4, 0.25); }
    m.bar(f, -0.05, f.len + 0.05, 25.2, 26.2, 0, 0.1, WHITE); m.bar(f, -0.05, f.len + 0.05, 31.5, 31.62, -0.3, 0.1, WHITE);
  }
  m.cap(HIGH, 31.1, ROOF); { const p: Plan = [[-13, -32], [-4, -32], [-4, -24], [-13, -24]]; for (const f of walls(p)) m.panel('stone', f, 0, f.len, 31, 33.9, 0, GREY, 0.9, PLAIN); m.cap(p, 33.9, ROOF); }
  for (const f of [f2([-25, -20.5], [-22, -36.5]), f2([-22, -36.5], [-3, -37.4])]) { m.panel('stone', f, 0, f.len, 31.1, 32.7, 0, RAIL, 1, PLAIN); m.bar(f, 0, f.len, 32.7, 32.76, -0.04, 0.04, JOINT); }
  m.prism(grow(WING, -1.9), DEEP, UNDER); m.prism(WING, UNDER, 23); m.prism(HIGH, 23, 31.6);
}
