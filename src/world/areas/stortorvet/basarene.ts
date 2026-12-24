import { figure, type Face, type Opening, type Point, type Spot } from '../../landmarks/builder';
import { PLAIN, face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Model, dist, mix, ngon, spread, type P2 } from './kit';
import { DECAL, WINDOW } from './textures';
import { lay, placed, type Flight, type Landing, type Spot2 } from '../../steps';

/**
 * Basarene, also called Kirkeristen (Christian Heinrich Grosch, 1840-58), and the tower of the fire station beside them.
 * The frame is map directions around ORIGIN: u = east, v = north. Plan from OSM; heights are measured off photographs with
 * the arches as a scale, and fitted to the game's ground, which is smoother than the real one.
 */
export const ORIGIN = { x: 1080, z: 690 };
const at = (x: number, z: number): P2 => [x - ORIGIN.x, ORIGIN.z - z];
const line = (...c: number[]): Plan => Array.from({ length: c.length / 2 }, (_, i) => at(c[i * 2], c[i * 2 + 1]));

const DEEP = 2;                                  // foundations, under any ground around them
const BRICK = '#ffe9dc', PINK = '#bd9684', CAP = '#c2a08c', TILES = '#7a766c', ZINC = '#b4babb', WARM = '#8d7660', GREEN = '#76b394', PAVING = '#9a8f86';

/** A stretch with the same section all along. Outlines run counter-clockwise: the street side from left to right as seen from the street. */
interface Run {
  street: Plan; yard: Plan; bays: number;
  /** Arcade floor, and the top of the wall over it. */
  floor: number; eaves: number; tall?: number;
  /** The lean-to roof along the street and the wall with small windows above it, if any: metres in, height, height above. */
  lean?: [inn: number, y: number, top: number];
  ridge: [inn: number, y: number];
  yardFloor: number; yardEaves: number;
  /** Arches towards the churchyard too. */
  yardArches?: boolean;
  ends?: [left: boolean, right: boolean];
}

export function basarene(): Model {
  const m = new Model();
  const curve = line(1122.9, 678, 1124.1, 674.4, 1124.8, 670.3, 1124.8, 666.9, 1124.5, 663.7, 1123.7, 660.5, 1122.3, 656.9, 1120.8, 654.1, 1119, 651.8, 1116.6, 649.1, 1113.4, 646.9, 1107.9, 643.6);
  const inner = line(1112.3, 673.5, 1113.1, 670.5, 1113.2, 668, 1113.1, 666.1, 1112.4, 663.4, 1111.2, 660.9, 1110.3, 659.4, 1108.8, 657.6, 1105.7, 655.6, 1103.5, 650.5);
  run(m, { street: curve, yard: inner, bays: 17, floor: 7.15, eaves: 11.5, lean: [3.5, 12.9, 14.1], ridge: [6.9, 15.7], yardFloor: 7.4, yardEaves: 12, yardArches: true, ends: [true, true] });

  // Along the street the floor follows the ground in three steps under one roof.
  const a = at(1098.6, 730.3), b = at(1122.9, 678), c = at(1091.2, 727.3), d = at(1112.3, 673.5), k = [0, 0.22, 0.66, 1], floors = [7.6, 8.15, 6.7];
  for (let i = 0; i < 3; i++) run(m, { street: [mix(a, b, k[i]), mix(a, b, k[i + 1])], yard: [mix(c, d, k[i]), mix(c, d, k[i + 1])], bays: [5, 11, 8][i], floor: floors[i], tall: i === 2 ? 0.75 : 0, eaves: 12.5, lean: [3.5, 13.8, 15], ridge: [7.4, 17], yardFloor: 10.1, yardEaves: 14.1, yardArches: i === 2, ends: [i === 0, i === 2] });

  run(m, { street: line(1067.2, 723.5, 1071, 725.6, 1073.4, 726.1, 1079.4, 727.2, 1085.1, 726.8, 1087.6, 725.9, 1091.2, 727.3), yard: line(1071.4, 715.4, 1075.3, 717.4, 1078, 718.8, 1081, 719, 1084.3, 718.6, 1087.6, 717.5, 1090.6, 715.9, 1093.6, 713.3), bays: 9, floor: 9.4, eaves: 13.2, ridge: [4.4, 15.6], yardFloor: 9.5, yardEaves: 13.2, yardArches: true, ends: [true, false] });
  run(m, { street: line(1057.2, 739.1, 1067.5, 744.1, 1074.1, 745.4, 1079.5, 745.3, 1084.5, 744.2, 1087.6, 742.3, 1089.6, 741.2, 1092.9, 738.5, 1096, 735.1, 1098.6, 730.3), yard: line(1060.8, 731.8, 1071, 736.8, 1075.4, 737.3, 1081.1, 736.3, 1085.7, 734.1, 1089.8, 729.8, 1091.2, 727.3), bays: 20, floor: 7.5, eaves: 11.7, ridge: [5.2, 14.6], yardFloor: 7.6, yardEaves: 12.4, ends: [true, true] });

  pavilion(m);
  front(m);
  stairs(m);
  tower(m);
  for (const [x, z] of [[1122.9, 678], [1107.9, 643.6], [1098.6, 730.3]]) post(m, at(x, z), z < 650 ? 13.6 : 12.8, 5.5);
  return m;
}

/** An eight-sided buttress with a zinc point, where two parts meet. */
function post(m: Model, [u, v]: P2, y: number, foot: number): void {
  m.loft(ngon(u, v, 0.62, 8, Math.PI / 8), foot - 3, ngon(u, v, 0.58, 8, Math.PI / 8), y, PINK, false);
  m.pinnacle(u, v, y, 0.42, 1.3, 3.2, PINK, ZINC);
}

/**
 * Arcade along one wall: an arch with stone capitals and a raised ring in each bay, a paved walk behind it and glazed shops at
 * the back. `back` is the inner line of the walk, `iron` draws a railing, and `tall` lengthens the piers. The narrow piers towards
 * the churchyard, which no tram passes, go without the finer stones.
 */
function bay(m: Model, f: Face, back: Face, floor: number, eaves: number, iron: boolean, green: boolean, css = BRICK, pier = 0.6, tall = 0): void {
  const c = f.len / 2, w = f.len - pier, r = w / 2, spring = Math.min(floor + 2.05 + tall, eaves - r - 0.75), ceiling = spring + r + 0.25;
  m.wall('brick', f, 0, f.len, floor, eaves, css, [{ x: c, w, y0: floor, y1: spring + r, depth: 0.5, arch: true, shade: 0.8 }]);
  m.archivolt('brick', f, c, spring, r + 0.03, 0.26, 0.07, css, 1.12);
  for (const [a, b, s] of [[0, pier / 2, 1], [f.len - pier / 2, f.len, -1]]) {
    m.slab('stone', f, a, b, spring - 0.34, spring - 0.1, -0.02, 0.1, CAP, 0.94, false); m.slab('stone', f, a, b, spring - 0.1, spring, -0.02, 0.17, CAP);
    if (pier < 0.55) continue;
    const x = s > 0 ? b : a; m.crate('stone', f, Math.min(x, x + s * 0.06), Math.max(x, x + s * 0.06), spring - 0.34, spring, -0.5, 0.1, CAP); // the capital turns the corner into the arch
    m.slab('stone', f, a, b, floor, floor + 0.3, 0, 0.07, CAP, 0.95);
  }
  // Walk, ceiling and the shop behind.
  const p = (g: Face, x: number, y: number, o: number): Point => m.at(g, x, y, o);
  m.quad('stone', p(f, 0, floor, 0), p(f, f.len, floor, 0), p(back, back.len, floor, 0), p(back, 0, floor, 0), PAVING, [0, 0, f.len / 4, 0.7], 0.8);
  m.quad('stone', p(back, 0, ceiling, 0), p(back, back.len, ceiling, 0), p(f, f.len, ceiling, -0.45), p(f, 0, ceiling, -0.45), WARM, PLAIN, 0.62);
  const q = back.len / 2, o: Opening = { x: q, w: Math.min(back.len - 0.45, 1.7), y0: floor, y1: spring + 0.65, depth: 0.16, arch: true, fill: green ? WINDOW.green : WINDOW.arcade };
  m.wall('stone', back, 0, back.len, floor, ceiling, WARM, [o]);
  if (iron) m.panel('decal', f, pier / 2, f.len - pier / 2, floor + 0.05, floor + 0.95, -0.22, '#ffffff', 1, DECAL.rail);
}

function run(m: Model, r: Run): void {
  const n = r.bays, s = spread(r.street, n), y = spread(r.yard, n), inn = (i: number, d: number): P2 => mix(s[i], y[i], d / dist(s[i], y[i])), over = (i: number, d: number): P2 => inn(i, -d);
  const p = ([u, v]: P2, h: number): Point => [u, h, v], steep = r.lean ?? [0, r.eaves, r.eaves], hip = (i: number) => dist(s[i], y[i]);
  for (let i = 0; i < n; i++) {
    const f = face(s[i], s[i + 1]), g = face(y[i + 1], y[i]), k = 0.95 + ((i * 5) % 3) * 0.04;
    bay(m, f, face(inn(i, 2.7), inn(i + 1, 2.7)), r.floor, r.eaves, i % 5 !== 2, i % 5 === 2, BRICK, 0.6, r.tall);
    // Rendered plinth up to the floor, and the eaves: corbels, then a moulding in the shade of the roof.
    m.slab('stone', f, 0, f.len, DEEP, r.floor, 0, 0.12, PINK);
    m.panel('decal', f, 0, f.len, r.eaves - 0.62, r.eaves - 0.14, 0.04, '#ffffff', 1, DECAL.frieze);
    m.slab('brick', f, 0, f.len, r.eaves - 0.14, r.eaves + 0.06, 0, 0.2, BRICK, 1, false);
    if (r.lean) {
      m.slope(p(over(i, 0.45), r.eaves), p(over(i + 1, 0.45), r.eaves), p(inn(i + 1, steep[0]), steep[1]), p(inn(i, steep[0]), steep[1]), TILES, k);
      const w = face(inn(i, steep[0]), inn(i + 1, steep[0]));
      m.panel('brick', w, 0, w.len, steep[1] - 0.2, steep[2], 0, BRICK, 0.95);
      m.panel('glass', w, 0.22, w.len - 0.22, steep[1] + 0.35, steep[2] - 0.3, 0.03, '#ffffff', 1, WINDOW.clere);
    }
    const [d, top] = r.ridge;
    m.slope(p(inn(i, steep[0] - 0.4), steep[2]), p(inn(i + 1, steep[0] - 0.4), steep[2]), p(inn(i + 1, d), top), p(inn(i, d), top), TILES, 1.02 - (i % 3) * 0.03);
    m.slope(p(inn(i + 1, hip(i + 1) + 0.4), r.yardEaves), p(inn(i, hip(i) + 0.4), r.yardEaves), p(inn(i, d), top), p(inn(i + 1, d), top), TILES, k);
    m.slab('brick', g, 0, g.len, r.yardEaves - 0.2, r.yardEaves, 0, 0.2, BRICK, 1, false);
    if (r.yardArches) { bay(m, g, face(inn(i + 1, hip(i + 1) - 2.6), inn(i, hip(i) - 2.6)), r.yardFloor, r.yardEaves - 0.2, false, i % 3 === 1, BRICK, 0.5); m.slab('stone', g, 0, g.len, DEEP, r.yardFloor, 0, 0.1, PINK); }
    else m.wall('brick', g, 0, g.len, DEEP, r.yardEaves, BRICK, i % 2 ? m.row([g.len / 2], Math.min(1, g.len * 0.5), r.yardFloor + 0.9, r.yardFloor + 2.5, WINDOW.arcade, true) : []);
    if (i % 3 === 1 && r.bays > 4) { const c = face(inn(i, d), inn(i + 1, d)); m.crate('brick', c, 0.1, 0.95, top - 0.6, top + 1.05, -0.4, 0.4, BRICK, 0.8); m.crate('brick', c, 0.02, 1.03, top + 0.8, top + 0.95, -0.48, 0.48, BRICK, 0.9); }
    m.prism([s[i], s[i + 1], y[i + 1], y[i]], DEEP, r.ridge[1] - 1);
  }
  (r.ends ?? [false, false]).forEach((on, e) => {
    if (!on) return;
    const i = e ? n : 0, f = e ? face(s[i], y[i]) : face(y[i], s[i]), L = f.len, X = (d: number) => (e ? d : L - d);
    const poly = (...q: Spot[]) => m.shape('brick', f, e ? q : q.reverse(), 0, BRICK, 0.96);
    const low = steep[0];
    if (low) poly([X(0), DEEP], [X(low), DEEP], [X(low), steep[1]], [X(0), r.eaves]);
    poly([X(low), DEEP], [X(L), DEEP], [X(L), r.yardEaves], [X(r.ridge[0]), r.ridge[1]], [X(low), steep[2]]);
  });
}

/** Gabled house on the side of the churchyard: twin doors under one large arch. */
function pavilion(m: Model): void {
  const p = line(1105.1, 688.2, 1101.3, 686.6, 1097, 696.2, 1100.9, 698), y = 14.2, floor = 10;
  walls(p).slice(0, 3).forEach((f, i) => {
    const c = f.len / 2;
    if (i !== 1) { m.wall('brick', f, 0, f.len, DEEP, y, BRICK); return; }
    m.wall('brick', f, 0, f.len, DEEP, y, BRICK, [...m.row([c - 1.05, c + 1.05], 1.5, floor, floor + 2.7, WINDOW.green, true, 0.35), ...m.row([c - 3.9, c + 3.9], 1.1, floor + 0.9, floor + 2.6, WINDOW.lead, true)]);
    m.archivolt('brick', f, c, floor + 1.95, 2, 0.35, 0.12, BRICK, 1.12);
    m.gable('brick', f, 0, f.len, y, 3, BRICK, CAP);
    for (const s of [-0.9, 0, 0.9]) m.blind('brick', f, c + s, 0.6, y - 0.2, y + 1.2, WINDOW.lead, CAP, 0.1);
    for (const x of [0.3, f.len - 0.3]) { const q = m.at(f, x, 0, 0); post(m, [q[0], q[2]], y - 0.3, 8); }
    const a = m.at(f, -0.3, y, 0.2), b = m.at(f, f.len + 0.3, y, 0.2), top = m.at(f, c, y + 3, 0.2), end = m.at(f, c, y + 2.6, -9), a2 = m.at(f, -0.3, y, -4.2), b2 = m.at(f, f.len + 0.3, y, -4.2);
    m.slope(b, b2, end, top, TILES); m.slope(a2, a, top, end, TILES);
  });
}

/**
 * The part along the tracks, nearest the cathedral: eleven arches on a rendered plinth, with a gable over the three in the middle
 * and stone buttresses ending in zinc points.
 */
function front(m: Model): void {
  const E = at(1107.9, 643.6), W = at(1082, 628.7), f = face(E, W), inE = at(1103.5, 650.5), inW = at(1078.5, 636.2), floor = 8.5, eaves = 13.2, ridge = 15.9, deep = 8.2;
  const back: Face = { ...f, u: f.u - f.dv * 2.7, v: f.v + f.du * 2.7 }, L = f.len, joints = [0.5, 11.2, 19.6, L - 0.5];
  const arcade = (x0: number, x1: number, n: number) => {
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const a: Face = { ...f, u: f.u + f.du * (x0 + i * w), v: f.v + f.dv * (x0 + i * w), len: w }, b: Face = { ...back, u: back.u + f.du * (x0 + i * w), v: back.v + f.dv * (x0 + i * w), len: w }, door = n === 3 && i === 1;
      bay(m, a, b, floor, eaves, !door, door, BRICK, 0.58);
      // Here the piers and the rings of the arches are of reddish stone.
      const r = (w - 0.58) / 2, spring = floor + 2.05;
      m.archivolt('stone', a, w / 2, spring, r + 0.01, 0.3, 0.1, PINK, 1.1);
      for (const [p, q] of [[0, 0.29], [w - 0.29, w]]) m.slab('stone', a, p, q, floor, spring - 0.3, 0, 0.06, PINK, 1, false);
      m.panel('decal', a, 0, w, eaves - 0.62, eaves - 0.14, 0.04, '#ffffff', 1, DECAL.frieze);
    }
  };
  arcade(joints[0], joints[1], 4); arcade(joints[1], joints[2], 3); arcade(joints[2], joints[3], 4);
  for (const [a, b] of [[0, 0.5], [L - 0.5, L]]) m.panel('brick', f, a, b, floor, eaves, 0, BRICK);
  m.slab('stone', f, 0, L, DEEP, floor, 0, 0.14, PINK); m.slab('stone', f, 0, L, floor - 0.12, floor + 0.04, 0, 0.2, PINK, 1.06);
  m.slab('brick', f, 0, L, eaves - 0.14, eaves + 0.06, 0, 0.2, BRICK, 1, false);

  // Gable in the middle, with two figures on brackets between its arches.
  const [, g0, g1] = joints, gm = (g0 + g1) / 2, rise = 3.3;
  m.gable('brick', f, g0, g1, eaves, rise, BRICK, PINK); flashing(m, f, g0, g1, eaves, rise);
  for (const s of [-1, 1]) { const x = gm + s * 1.42, q = m.at(f, x, 0, 0.32); m.slab('stone', f, x - 0.3, x + 0.3, floor + 2.75, floor + 3.0, 0, 0.6, PINK); m.slab('stone', f, x - 0.34, x + 0.34, floor - 0.2, floor + 2.05, 0, 0.28, PINK); figure(m, [q[0], floor + 3, q[2]], 1.65, '#5d4c40', 2); }
  for (const x of joints) {
    const q = m.at(f, x, 0, 0.12), tall = x > 1 && x < L - 1 ? eaves + 0.2 : eaves - 0.2;
    m.slab('stone', f, x - 0.42, x + 0.42, DEEP, floor + 0.2, 0, 0.6, PINK); m.slab('stone', f, x - 0.34, x + 0.34, floor + 0.2, tall, 0, 0.42, PINK);
    m.pinnacle(q[0], q[2], tall, 0.4, 1.35, 3.1, PINK, ZINC);
  }
  const peak = m.at(f, gm, 0, 0.1); m.tube([{ p: [peak[0], eaves + rise - 1.9, peak[2]], r: 0.12 }, { p: [peak[0], eaves + rise - 1.3, peak[2]], r: 0.34 }], PINK, 8); m.pinnacle(peak[0], peak[2], eaves + rise - 1.3, 0.34, 2, 3.5, PINK, ZINC);
  // Steps to the door.
  for (let i = 0; i < 6; i++) m.bar(f, gm - 1.15 - i * 0.04, gm + 1.15 + i * 0.04, 6, floor - i * 0.17, 0.1, 0.45 + i * 0.22, '#9b8b82', 1 - i * 0.015);

  // Roof: one ridge, crossed by the gable.
  const p = (x: number, y: number, o: number): Point => m.at(f, x, y, o), mid = -deep / 2;
  m.slope(p(-0.2, eaves, 0.45), p(L + 0.1, eaves, 0.45), p(L + 0.1, ridge, mid), p(-0.2, ridge, mid), TILES); m.slope(p(L + 0.1, eaves, -deep - 0.4), p(-0.2, eaves, -deep - 0.4), p(-0.2, ridge, mid), p(L + 0.1, ridge, mid), TILES);
  const tip = p(gm, eaves + rise + 0.05, 0), meet = p(gm, ridge + 0.1, mid - 0.4);
  m.slope(p(g0 - 0.15, eaves, 0), tip, meet, meet, TILES, 1.05); m.slope(tip, p(g1 + 0.15, eaves, 0), meet, meet, TILES, 0.95);
  for (const x of [5, 25]) { const c = { ...f, u: p(x, 0, mid)[0], v: p(x, 0, mid)[2] }; m.crate('brick', c, 0, 0.9, ridge - 0.6, ridge + 1.1, -0.4, 0.4, BRICK, 0.8); }

  // The end towards the cathedral: two wide arches with a narrow one between them, and a round window.
  const g = face(W, inW), w = g.len;
  m.wall('brick', g, 0, w, floor, eaves, BRICK, [{ x: 2, w: 2.2, y0: floor, y1: floor + 3.1, depth: 0.5, arch: true }, { x: 4.25, w: 1.15, y0: floor, y1: floor + 2.6, depth: 0.5, arch: true, fill: WINDOW.arcade }, { x: 6.4, w: 2, y0: floor, y1: floor + 3, depth: 0.5, arch: true, fill: WINDOW.arcade }]);
  for (const [x, r, s] of [[2, 1.12, 2], [4.25, 0.59, 2.02], [6.4, 1.02, 2]]) { m.archivolt('stone', g, x, floor + s, r, 0.24, 0.1, PINK, 1.1); for (const e of [-1, 1]) m.slab('stone', g, x + e * (r + 0.12) - 0.13, x + e * (r + 0.12) + 0.13, floor + s - 0.32, floor + s, 0, 0.14, CAP); }
  m.slab('stone', g, 0, w, DEEP, floor, 0, 0.12, PINK);
  m.gable('brick', g, 0, w, eaves, ridge - eaves + 0.35, BRICK, PINK); flashing(m, g, 0, w, eaves, ridge - eaves + 0.35);
  m.archivolt('stone', g, w / 2, eaves + 0.75, 0.62, 0.18, 0.1, PINK); m.panel('glass', g, w / 2 - 0.62, w / 2 + 0.62, eaves + 0.13, eaves + 1.37, 0.04, '#ffffff', 1, WINDOW.rose);
  for (const x of [w - 0.2, w / 2]) { const q = m.at(g, x, 0, 0.08), mid = x === w / 2, y = mid ? ridge - 0.4 : eaves - 0.2; if (!mid) m.slab('stone', g, x - 0.34, x + 0.34, DEEP, y, 0, 0.35, PINK); m.pinnacle(q[0], q[2], y, 0.36, 1.35, 3.1, PINK, ZINC); }
  // Towards the churchyard.
  const h = face(inW, inE); m.wall('brick', h, 0, h.len, DEEP, eaves, BRICK, m.row([3, 6.5, 10, 13.5, 17, 20.5, 24], 1.5, floor + 0.2, floor + 2.9, WINDOW.arcade, true)); m.panel('decal', h, 0, h.len, eaves - 0.62, eaves - 0.14, 0.04, '#ffffff', 1, DECAL.frieze);
  const e = face(inE, E); m.shape('brick', e, [[0, DEEP], [e.len, DEEP], [e.len, eaves], [e.len / 2, ridge], [0, eaves]], 0, BRICK);
  m.prism([E, W, inW, inE], DEEP, ridge - 1);
}

/** Pale sheet metal on top of a gable. */
function flashing(m: Model, f: Face, x0: number, x1: number, y: number, rise: number): void {
  const c = (x0 + x1) / 2;
  m.rake('stone', f, [x0 - 0.1, y + 0.1], [c, y + rise + 0.1], 0.08, -0.4, 0.34, '#d5dadb'); m.rake('stone', f, [c, y + rise + 0.1], [x1 + 0.1, y + 0.1], 0.08, -0.4, 0.34, '#d5dadb');
}

/** The double flight of steps on the curve towards Karl Johans gate, with a niche under the landing. */
function stairs(m: Model): void {
  const s = line(1084.5, 744.2, 1087.6, 742.3), f0 = face(s[0], s[1]), f: Face = { ...f0, u: f0.u - f0.du * 3.4 + f0.dv * 0.12, v: f0.v - f0.dv * 3.4 - f0.du * 0.12, len: 10.4 }, c = 5.2, top = 7.5, n = 12, foot = 5.55;
  m.slab('stone', f, c - 1.5, c + 1.5, 3, top, -0.3, 1.9, PINK); m.quad('stone', m.at(f, c - 1.5, top + 0.02, 1.9), m.at(f, c + 1.5, top + 0.02, 1.9), m.at(f, c + 1.5, top + 0.02, -0.3), m.at(f, c - 1.5, top + 0.02, -0.3), PAVING, PLAIN);
  m.shape('stone', f, [[c - 0.6, foot - 0.3], [c + 0.6, foot - 0.3], [c + 0.6, foot + 0.6], [c + 0.35, foot + 1], [c - 0.35, foot + 1], [c - 0.6, foot + 0.6]], 1.93, '#4c3d37');
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) { const x = c + s * (1.5 + (i + 0.5) * 0.3); m.slab('stone', f, x - 0.15, x + 0.15, 3, top - ((i + 1) * (top - foot)) / n, 0, 1.75, '#b3a79e', 1 - (i % 2) * 0.04); }
    const a: Spot = [c + s * 1.5, top], b: Spot = [c + s * (1.5 + n * 0.3), foot + 0.1], [l, q] = s < 0 ? [b, a] : [a, b];
    const p = (t: Spot, y: number): Point => m.at(f, t[0], t[1] + y, 1.82);
    m.quad('stone', m.at(f, l[0], 3, 1.8), m.at(f, q[0], 3, 1.8), p(q, 0), p(l, 0), PINK, PLAIN);
    m.quad('decal', p(l, 0), p(q, 0), p(q, 0.95), p(l, 0.95), '#ffffff', DECAL.rail);
  }
  m.panel('decal', f, c - 1.5, c + 1.5, top, top + 0.95, 1.88, '#ffffff', 1, DECAL.rail);
  // CLEAN2: to stand on, step by step, and the landing between the flights.
  const q = (x: number, o: number): Spot2 => { const [u, , v] = m.at(f, x, 0, o); return [u, v]; }, rise = (top - foot) / n;
  const flights = [-1, 1].map((s): Flight => ({ foot: [q(c + s * (1.5 + n * 0.3), 0), q(c + s * (1.5 + n * 0.3), 1.75)], head: [q(c + s * 1.5, 0), q(c + s * 1.5, 1.75)], y0: foot - rise, y1: top - rise, n }));
  const landing: Landing = { p: [q(c - 1.5, -0.3), q(c + 1.5, -0.3), q(c + 1.5, 1.9), q(c - 1.5, 1.9)].flat(), y: top };
  const at = placed({ ...ORIGIN, turn: 0 }, flights, [landing]); lay(at.flights, at.landings);
}

/** Watch tower of the fire station (Brannvakten, 1856) by Karl Johans gate. It wraps the plain block the map has in its place. */
function tower(m: Model): void {
  const p = grow(line(1045, 733.2, 1050.1, 735.7, 1052.6, 730.6, 1047.4, 728.1), 0.14), top = 27.6;
  for (const f of walls(p)) {
    const c = f.len / 2;
    for (const [y, h] of [[14.2, 2.6], [19, 3.1]]) {
      m.slab('brick', f, 0, f.len, y - 0.9, y - 0.65, 0, 0.12, BRICK);
      for (const s of [-0.7, 0.7]) m.blind('brick', f, c + s, 0.85, y, y + h, WINDOW.lead, BRICK, 0.22);
    }
    m.panel('brick', f, 0, f.len, DEEP, top, 0, BRICK); m.slab('stone', f, -0.1, f.len + 0.1, DEEP, 9, 0, 0.14, '#a3978c');
    for (const x of [0.4, f.len - 0.4]) m.slab('brick', f, x - 0.4, x + 0.4, 9, top - 1.4, 0, 0.14, BRICK, 1, false);
    m.panel('decal', f, 0, f.len, top - 1.5, top - 0.5, 0.2, '#ffffff', 1, DECAL.frieze);
    for (let i = 0; i < 9; i++) m.slab('brick', f, (i + 0.25) * (f.len / 9), (i + 0.75) * (f.len / 9), top - 1, top - 0.2, 0, 0.35, BRICK, 1, false);
  }
  m.belt(p, top - 0.2, top + 0.25, 0.5, CAP); m.cap(grow(p, 0.5), top + 0.25, GREEN);
  const u = p.reduce((s, q) => s + q[0], 0) / 4, v = p.reduce((s, q) => s + q[1], 0) / 4, inset = grow(p, -0.9);
  m.loft(grow(p, 0.1), top + 0.25, inset, top + 1.5, GREEN); m.spire(inset, top + 1.5, top + 6, GREEN);
  for (const q of p) m.pinnacle(mix(q, [u, v], 0.1)[0], mix(q, [u, v], 0.1)[1], top + 0.2, 0.36, 0.8, 2.9, GREEN, GREEN);
  m.post(u, v, top + 5.8, top + 7.6, 0.05, GREEN, 4);
}
