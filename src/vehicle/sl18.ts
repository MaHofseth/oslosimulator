/**
 * Geometry of the SL18 (CAF Urbos 100), Oslo's tram class 401-487.
 *
 * `D` below is the distance in metres back from the nose. The positions along the tram are measured off
 * the general arrangement drawing in the accident investigation report NSIA 2025/02 (figure 6), scaled to
 * the published length of 34.166 m. Published: width 2.65, height 3.65, floor 0.356 m, axles Bo'+0'+2'+0'+Bo'.
 * Heights other than those, the wheelbase, the wheels and all colours are judged from photographs.
 */
import * as THREE from 'three';
import { TRAM } from '../sim/tram';
import { Mesher, at, cell, loft } from './mesh';
import { cabShell } from './cab/model';
import { SIGN } from './signs';

const REAL_LENGTH = 34.166;
export const TOTAL = REAL_LENGTH;
/** Stretches the drawing to the simulated length. */
export const K = TRAM.length / REAL_LENGTH;
export const HALF = 2.65 / 2;
const FLOOR = 0.356, CEILING = 2.55, SILL = 0.3, HEAD = 2.56;

/** Sections front to back. The second and fourth have no wheels: they hang between their neighbours. */
export const SECTIONS = [
  { from: 0, to: 7.23, centre: 5.27, bogie: true },
  { from: 7.96, to: 14.356, centre: 11.158, bogie: false },
  { from: 15.085, to: 19.081, centre: 17.083, bogie: true },
  { from: 19.81, to: 26.206, centre: 23.008, bogie: false },
  { from: 26.936, to: REAL_LENGTH, centre: 28.896, bogie: true },
];
/** Articulation points, in the middle of each pair of bellows. */
export const PIVOTS = [7.595, 14.72, 19.446, 26.571];
export const HALF_WHEELBASE = 0.92;
/** The driver's eye. */
export const EYE = 1.6;
export const CAB_END = 2.34;

/** Doors by centre, with the width of one leaf. The same on both sides, as the tram has no fixed front. */
export const DOORS = [
  { section: 0, d: 3.11, leaf: 0.65 }, { section: 1, d: 9.245, leaf: 0.8 }, { section: 1, d: 13.071, leaf: 0.8 },
  { section: 3, d: 21.095, leaf: 0.8 }, { section: 3, d: 24.921, leaf: 0.8 }, { section: 4, d: 31.056, leaf: 0.65 },
];

const C = {
  blue: '#1c98ee', black: '#0e1113', skirt: '#565e63', seam: '#15191c', yellow: '#f5b51d', roof: '#3c4246', plate: '#7d868b',
  under: '#1b1e20', wheel: '#4c5154', amber: '#e8822a', panel: '#d9dbd8', ceiling: '#f0f0ec', floor: '#a9aaa6', seat: '#23242b', frame: '#8b9093',
  strip: '#ffffff', info: '#63b4ea', trim: '#2a2f33', desk: '#1d2124', edge: '#a3a9ac', lamp: '#fffdf4', tail: '#ff2a1c', rib: '#7f868a',
};

/** Rows of the body surface: height, share of full width, how far the nose is set back, and rise towards the front. */
export const ROWS: [number, number, number, number][] = [
  [0.16, 0.9, 0.34, 0], [0.24, 0.945, 0.17, 0], [SILL, 0.96, 0.11, 0], [0.4, 0.975, 0.05, 0], [0.655, 0.991, 0, 0], [0.667, 0.991, 0, 0],
  [0.86, 1, 0.02, 0], [1.14, 1, 0.1, 0], [1.25, 1, 0.155, 0], [1.5, 1, 0.26, 0], [1.8, 1, 0.39, 0], [2.15, 0.998, 0.54, 0], [2.5, 0.993, 0.69, 0], [HEAD, 0.991, 0.72, 0], [2.62, 0.99, 0.75, 0],
  [2.97, 0.972, 0.93, 0.1], [3.08, 0.945, 1.0, 0.1], [3.2, 0.885, 1.11, 0.08], [3.3, 0.79, 1.26, 0.05], [3.37, 0.68, 1.44, 0.03], [3.4, 0.6, 1.58, 0.02],
];
export const DOME: [number, number, number, number][] = [[3.42, 0.35, 1.74, 0.01], [3.43, 0, 1.85, 0]];

export function across(rows: [number, number, number, number][], y: number): [number, number, number] {
  let i = 1;
  while (i < rows.length - 1 && rows[i][0] < y) i++;
  const a = rows[i - 1], b = rows[i], t = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return [1, 2, 3].map((k) => a[k] + t * (b[k] - a[k])) as [number, number, number];
}

/** The cab seen from above: half of its outline from the middle of the nose to where the sides are parallel. */
const PLAN: [x: number, z: number][] = [[0, 0], [0.3, 0.02], [0.58, 0.085], [0.8, 0.22], [0.94, 0.42], [1.03, 0.69], [1.2, 1.33], [1.325, CAB_END]];
export const REACH = PLAN.reduce<number[]>((s, p, i) => [...s, i ? s[i - 1] + Math.hypot(p[0] - PLAN[i - 1][0], p[1] - PLAN[i - 1][1]) : 0], []);
const outline = new THREE.CatmullRomCurve3([...PLAN.slice(1).reverse().map(([x, z]) => [-x, z]), ...PLAN, [1.325, 3.3]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');

/** Point on the cab skin, `s` metres round the outline from the middle (positive to the right), in (x, height, D). */
export function skin(s: number, y: number, out = 0): THREE.Vector3 {
  const raw = (s: number, y: number) => {
    const a = Math.min(Math.abs(s), REACH.at(-1)!);
    let i = 1;
    while (REACH[i] < a) i++;
    const at = i - 1 + (a - REACH[i - 1]) / (REACH[i] - REACH[i - 1]);
    const p = outline.getPoint((PLAN.length - 1 + at) / (PLAN.length * 2 - 1));
    const [w, nose, lift] = across([...ROWS, ...DOME], y), back = p.z / CAB_END;
    return new THREE.Vector3(Math.sign(s) * p.x * w, y + lift * Math.max(0, 1 - back) ** 1.5, nose + back * (CAB_END - nose));
  };
  const p = raw(s, y);
  if (out) {
    const e = 0.02, up = raw(s, y + e).sub(raw(s, y - e)), along = raw(s + e, y).sub(raw(s - e, y));
    p.addScaledVector(up.cross(along).normalize(), out);
  }
  return p;
}
export function skinNormal(s: number, y: number): THREE.Vector3 { return skin(s, y, 1).sub(skin(s, y)).normalize(); }

/** A textured patch lying on the cab front. */
function decal(to: Mesher, z: (d: number) => number, s: number, y0: number, y1: number, uv: readonly number[]): void {
  const grid = [y0, (y0 + y1) / 2, y1].map((y) => Array.from({ length: 13 }, (_, j) => { const v = skin(s * (j / 6 - 1) || 1e-6, y, 0.006); v.z = z(v.z); return v; }));
  loft(grid, (i, j, normals) => {
    for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]])
      to.vertex(grid[a][b], normals[a][b], '#fff', uv[2] - (b / 12) * (uv[2] - uv[0]), uv[1] + (a / 2) * (uv[3] - uv[1]));
  });
}

interface Parts { paint: Mesher; glass: Mesher; lit: Mesher; signs: Mesher }
const parts = (): Parts => ({ paint: new Mesher(), glass: new Mesher(), lit: new Mesher(true), signs: new Mesher() });

/** The parallel-sided body between two distances, with its doors, windows and wheel covers. */
function hull(p: Parts, z: (d: number) => number, from: number, to: number, o: { doors: { d: number; leaf: number }[]; windows: [number, number][]; cover?: number; caps: number[] }): void {
  const holes = o.doors.map(({ d, leaf }) => [d - leaf, d + leaf]);
  const marks = new Set([from, to, ...o.windows.flat(), ...holes.flatMap(([a, b]) => [a - 0.05, a, b, b + 0.05])]);
  if (o.cover) for (const k of [-1.56, 1.56]) { marks.add(o.cover + k - 0.007); marks.add(o.cover + k + 0.007); }
  const ds = [...marks].filter((d) => d >= from && d <= to).sort((a, b) => a - b);
  const within = (d: number, spans: number[][], by = 0) => spans.some(([a, b]) => d > a - by && d < b + by);
  const colourAt = (d: number, y: number): string | 'glass' | 'hole' => {
    if (within(d, holes) && y > SILL && y < HEAD) return 'hole';
    if (within(d, o.windows) && y > 1.25 && y < 2.5) return 'glass';
    if (within(d, holes, 0.05) && y > 0.24 && y < 2.62) return C.black;
    if (o.cover && y < 0.667 && Math.abs(d - o.cover) < 1.567 && (y > 0.655 || Math.abs(d - o.cover) > 1.553)) return C.seam;
    return y < 0.4 ? C.skirt : y < 1.14 ? C.blue : y < 2.97 ? C.black : C.blue;
  };
  for (const side of [1, -1]) {
    const line = side > 0 ? ds : [...ds].reverse();
    const grid = ROWS.map(([y, w]) => line.map((d) => new THREE.Vector3(side * w * HALF, y, z(d))));
    loft(grid, (i, j, normals) => {
      const y = (ROWS[i][0] + ROWS[i + 1][0]) / 2, c = colourAt((line[j] + line[j + 1]) / 2, y);
      if (c === 'hole') return;
      cell(c === 'glass' ? p.glass : p.paint, grid, normals, i, j, c === 'glass' ? '#fff' : c);
      if (c !== 'glass' && y > FLOOR && y < CEILING) cell(p.lit, grid, normals, i, j, C.panel, 0.03);
    });
    // Black collars closing the body towards the bellows.
    for (const d of o.caps) {
      const n = new THREE.Vector3(0, 0, d === from ? -1 : 1), v = (i: number, k: number) => new THREE.Vector3(side * ROWS[i][1] * HALF * k, 1.7 + (ROWS[i][0] - 1.7) * k, z(d));
      for (let i = 0; i < ROWS.length - 1; i++) {
        const ring = [v(i, 1), v(i, 0.86), v(i + 1, 0.86), v(i, 1), v(i + 1, 0.86), v(i + 1, 1)];
        if (side * n.z > 0) ring.reverse();
        for (const q of ring) p.paint.vertex(q, n, C.under);
      }
    }
    for (const { d, leaf } of o.doors) {
      p.paint.box(0.03, 0.03, leaf * 2 + 0.06, C.yellow, side * 1.318, 2.6, z(d));
      p.paint.box(0.09, 0.03, leaf * 2, C.yellow, side * 1.255, SILL - 0.015, z(d));
    }
    if (o.cover) p.paint.box(0.02, 0.05, 0.11, C.amber, side * 1.325, 0.93, z(o.cover));
  }
  // Roof deck between the blue edges, floor and ceiling.
  const mid = z((from + to) / 2), long = z(to) - z(from);
  p.paint.box(1.6, 0.04, long, C.under, 0, 3.23, mid);
  for (const s of [1, -1]) p.paint.box(0.02, 0.17, long, C.under, s * 0.79, 3.31, mid);
  p.lit.box(2.4, 0.03, long, C.floor, 0, FLOOR - 0.015, mid);
  p.lit.box(2.56, 0.03, long, C.ceiling, 0, CEILING + 0.015, mid);
  for (const s of [1, -1]) p.lit.box(0.14, 0.02, long - 0.2, C.strip, s * 0.62, CEILING - 0.01, mid);
  // Underframe.
  p.paint.box(2.24, 0.16, long - 0.1, C.under, 0, 0.25, mid);
  if (o.cover) for (const a of [-HALF_WHEELBASE, HALF_WHEELBASE]) {
    for (const s of [1, -1]) {
      p.paint.add(new THREE.CylinderGeometry(0.295, 0.295, 0.11, 20), C.wheel, at(s * 0.735, 0.295, z(o.cover + a), 0, 0, Math.PI / 2));
      p.paint.add(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 20), C.wheel, at(s * 0.675, 0.295, z(o.cover + a), 0, 0, Math.PI / 2));
      p.paint.box(0.14, 0.16, 0.75, C.under, s * 0.95, 0.17, z(o.cover + a));
    }
  }
}

/** `facing` is -1 towards the front, 1 towards the back. */
function seat(lit: Mesher, x: number, z: number, facing: number, y = FLOOR): void {
  lit.box(0.45, 0.07, 0.42, C.seat, x, y + 0.45, z);
  lit.box(0.45, 0.6, 0.06, C.seat, x, y + 0.78, z - facing * 0.22, -facing * 0.12);
  lit.box(0.4, 0.42, 0.3, C.frame, x, y + 0.21, z - facing * 0.04);
}
const pole = (lit: Mesher, x: number, z: number) => lit.rod([x, FLOOR, z], [x, CEILING, z], 0.02, C.yellow, 6);
/** Four seats each way round both wheels, as the drawing shows: aisle seats back to back, window seats at the ends. */
function bogieSeats(lit: Mesher, z: (d: number) => number, c: number): void {
  for (const s of [1, -1]) {
    for (const [a, f] of [[-1.31, -1], [-0.5, 1], [0.5, -1], [1.31, 1]]) {
      seat(lit, s * 0.52, z(c + a), f);
      if (Math.abs(a) > 1) seat(lit, s * 1.0, z(c + a), f);
    }
    lit.box(0.48, 0.5, 1.95, C.panel, s * 1.02, FLOOR + 0.25, z(c));
    for (const a of [-0.92, 0.92]) pole(lit, s * 0.3, z(c + a));
    lit.rod([s * 0.5, 2.15, z(c - 1.7)], [s * 0.5, 2.15, z(c + 1.7)], 0.016, C.yellow, 6);
  }
}
const infoScreen = (lit: Mesher, x: number, z: number, ry = 0) => { lit.box(0.06, 0.36, 0.6, C.frame, x, 2.2, z, 0, ry); lit.box(0.07, 0.3, 0.54, C.info, x, 2.2, z, 0, ry); };

/** Disc, ring of light and lens of one headlight; the same unit shows red at the rear. */
function lamp(p: Parts, z: (d: number) => number, s: number, colour: string): void {
  const spot = skin(s, 0.9), n = skinNormal(s, 0.9), right = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  const turn = new THREE.Matrix4().makeBasis(right, n.clone().cross(right), n);
  const on = (off: number) => turn.clone().setPosition(spot.x + n.x * off, spot.y + n.y * off, z(spot.z) + n.z * off);
  const flat = on(0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  p.paint.add(new THREE.CylinderGeometry(0.16, 0.175, 0.05, 28), C.black, flat);
  p.lit.add(new THREE.RingGeometry(0.122, 0.15, 28), colour, on(0.027));
  p.lit.add(new THREE.CircleGeometry(0.045, 16), colour, on(0.028));
}

/** An end section. `lead` is the end showing white lights. */
function endSection(lead: boolean): Parts {
  const p = parts(), o = SECTIONS[0].centre, z = (d: number) => (d - o) * K;
  const half = [0.13, 0.28, 0.44, 0.58, 0.72, 0.86, 1.0, 1.09, 1.105, 1.25, 1.42, 1.62, 1.84, 2.05, 2.12, 2.42, 2.72, REACH.at(-1)!];
  const ss = [...half.map((s) => -s).reverse(), ...half], rows = [...ROWS, ...DOME];
  const grid = rows.map(([y]) => ss.map((s) => { const v = skin(s, y); v.z = z(v.z); return v; }));
  loft(grid, (i, j, normals) => {
    const s = Math.abs(ss[j] + ss[j + 1]) / 2, y = (rows[i][0] + rows[i + 1][0]) / 2, c = cabColour(s, y);
    cell(c === 'glass' ? p.glass : p.paint, grid, normals, i, j, c === 'glass' ? '#fff' : c);
  });
  hull(p, z, CAB_END, SECTIONS[0].to, { doors: [DOORS[0]], windows: [[3.92, 5.3], [5.42, 6.8]], cover: o, caps: [SECTIONS[0].to] });
  p.paint.slab([[z(0.75), 0.17], [z(0.75), 0.33], [z(2.4), 0.33], [z(2.4), 0.17]], 1.7, C.under);
  for (const s of [-0.8, 0.8]) lamp(p, z, s, lead ? C.lamp : C.tail);
  if (!lead) for (const s of [-0.12, 0, 0.12]) { const v = skin(s || 1e-6, 2.94, 0.01); p.lit.box(0.11, 0.035, 0.012, C.tail, v.x, v.y, z(v.z), 0.4); }
  // Cameras in place of mirrors, and side repeaters.
  for (const s of [1, -1]) {
    p.paint.add(new THREE.SphereGeometry(0.08, 12, 8).scale(0.8, 1, 1.1), C.black, at(s * 1.3, 2.99, z(2.2)));
    const v = skin(s * 2.2, 0.93); p.paint.box(0.02, 0.05, 0.11, C.amber, v.x, v.y, z(v.z), 0, s * 0.1);
  }
  // Wiper, parked upright on the right. The cab has its own that moves.
  { const wiper = (s: number, y: number, o: number): [number, number, number] => { const v = skin(s, y, o); return [v.x, v.y, z(v.z)]; };
    for (let i = 0; i < 4; i++) p.paint.rod(wiper(0.985, 1.5 + i * 0.275, 0.035), wiper(0.985, 1.775 + i * 0.275, 0.035), 0.009, C.black, 5);
    p.paint.rod(wiper(0.97, 1.2, 0.03), wiper(0.985, 1.95, 0.05), 0.012, C.black, 6); }
  // Roof equipment.
  p.paint.slab([[z(1.75), 3.25], [z(1.75), 3.42], [z(2.5), 3.6], [z(7.1), 3.6], [z(7.1), 3.25]], 1.5, C.roof);
  for (const [a, b] of [[2.55, 3.7], [3.78, 5.3], [5.38, 7.05]]) p.paint.box(1.3, 0.05, (b - a) * K, C.plate, 0, 3.625, z((a + b) / 2));
  // Saloon.
  p.lit.box(2.5, 2.2, 0.04, C.panel, 0, 1.45, z(CAB_END + 0.03));
  p.lit.box(0.75, 1.95, 0.05, '#39424a', 0.1, 1.34, z(CAB_END + 0.035));
  bogieSeats(p.lit, z, o);
  for (const s of [1, -1]) { pole(p.lit, s * 0.95, z(2.5)); pole(p.lit, s * 0.95, z(3.72)); infoScreen(p.lit, s * 1.1, z(6.98), 0); }
  // Displays.
  decal(p.signs, z, 0.62, 2.65, 2.9, SIGN.front);
  decal(p.signs, z, 0.24, 0.82, 0.98, SIGN.fleet);
  for (const s of [1, -1]) p.signs.face(1.02, 0.17, at(s * 1.322, 2.4, z(4.61), 0, (s * Math.PI) / 2), SIGN.side);
  return p;
}

export function cabColour(s: number, y: number): string | 'glass' {
  if (y > 1.25 && y < 2.62 && s < 1) return 'glass';
  if (y > 1.25 && y < 2.5 && ((s > 1.42 && s < 2.05) || (s > 2.12 && s < 2.42))) return 'glass';
  if (y < 1.14 && y > 0.4 && s > 1.09 && s < 1.105) return C.seam;
  if (y > 0.655 && y < 0.667 && s < 1.1) return C.seam;
  return y < 0.4 ? C.skirt : y < 1.14 ? C.blue : y < 2.97 ? C.black : C.blue;
}

/** One of the two sections without wheels: two wide doors a side and open floor. */
function hungSection(): Parts {
  const p = parts(), { from, to, centre: o } = SECTIONS[1], z = (d: number) => (d - o) * K;
  hull(p, z, from, to, { doors: [DOORS[1], DOORS[2]], windows: [[10.2, 12.116]], caps: [from, to] });
  for (const [a, b, h] of [[8.3, 8.8, 3.45], [9.1, 11.05, 3.46], [11.2, 13.8, 3.5]]) {
    p.paint.box(1.4, h - 3.24, (b - a) * K, C.roof, 0, (h + 3.24) / 2, z((a + b) / 2));
    p.paint.box(1.2, 0.03, (b - a) * K - 0.16, C.plate, 0, h + 0.01, z((a + b) / 2));
  }
  for (const s of [1, -1]) {
    for (const [a, f] of [[10.45, 1], [11.86, -1]]) seat(p.lit, s * 1.0, z(a), f);
    for (const d of [8.4, 10.12, 12.2, 13.92]) pole(p.lit, s * 0.98, z(d));
    p.lit.rod([s * 0.6, 2.15, z(8.4)], [s * 0.6, 2.15, z(13.9)], 0.016, C.yellow, 6);
    infoScreen(p.lit, s * 1.1, z(8.16));
  }
  for (const d of [9.245, 13.071]) pole(p.lit, 0, z(d));
  return p;
}

/** The short middle section, over the unpowered bogie and under the pantograph. */
function middleSection(): Parts {
  const p = parts(), { from, to, centre: o } = SECTIONS[2], z = (d: number) => (d - o) * K;
  hull(p, z, from, to, { doors: [], windows: [[15.53, 17.02], [17.146, 18.636]], cover: o, caps: [from, to] });
  bogieSeats(p.lit, z, o);
  for (const s of [1, -1]) p.signs.face(1.02, 0.17, at(s * 1.322, 2.4, z(16.275), 0, (s * Math.PI) / 2), SIGN.side);
  p.paint.box(1.3, 0.2, 1.1, C.roof, 0, 3.34, z(15.85));
  // Pantograph: one arm, elbow to the rear, with the head under the contact wire at 5.6 m.
  const grey = '#30363a', [hinge, elbow, head] = [z(18.25), z(18.75), z(17.45)], top = 5.46;
  p.paint.box(1.1, 0.08, 1.2, C.roof, 0, 3.42, z(17.95));
  for (const x of [-0.45, 0.45]) for (const d of [17.5, 18.4]) p.paint.add(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 8), '#7b3b2c', at(x, 3.32, z(d)));
  p.paint.rod([0, 3.48, hinge], [0, 4.5, elbow], 0.055, grey, 10).rod([0.12, 3.48, hinge - 0.18], [0.12, 4.42, elbow - 0.1], 0.018, grey, 6);
  for (const x of [-0.42, 0.42]) p.paint.rod([x * 0.25, 4.5, elbow], [x, top - 0.07, head], 0.022, grey, 6);
  p.paint.rod([-0.3, 4.5, elbow], [0.3, 4.5, elbow], 0.035, grey).rod([-0.5, top - 0.07, head], [0.5, top - 0.07, head], 0.022, grey, 6);
  for (const s of [-0.16, 0.16]) {
    p.paint.box(1.05, 0.035, 0.04, grey, 0, top, head + s);
    for (const x of [1, -1]) p.paint.rod([x * 0.52, top, head + s], [x * 0.75, top - 0.06, head + s], 0.016, grey, 6).rod([x * 0.75, top - 0.06, head + s], [x * 0.86, top - 0.2, head + s], 0.016, grey, 6);
  }
  return p;
}

/**
 * Half a door, from the meeting edge at z = 0 outwards along z in direction `dir`, for the right-hand side.
 * Built 0.8 m wide; narrower doors are scaled.
 */
export const LEAF = 0.8;
function leaf(dir: number): { paint: Mesher; glass: Mesher } {
  const paint = new Mesher(), glass = new Mesher();
  const ys = [SILL, 0.335, 0.43, 0.66, 0.86, 1.09, 1.15, 1.5, 1.8, 2.15, 2.47, HEAD], zs = [0, 0.035, 0.1, 0.72, LEAF].map((v) => v * dir);
  if (dir < 0) zs.reverse();
  const grid = ys.map((y) => zs.map((v) => new THREE.Vector3(across(ROWS, y)[0] * HALF + 0.004, y, v)));
  loft(grid, (i, j, normals) => {
    const a = Math.abs(zs[j] + zs[j + 1]) / 2, y = (ys[i] + ys[i + 1]) / 2;
    if (a > 0.1 && a < 0.72 && y > 0.43 && y < 2.47 && (y < 1.09 || y > 1.15)) return cell(glass, grid, normals, i, j, '#fff');
    const c = a < 0.035 ? C.yellow : C.black;
    cell(paint, grid, normals, i, j, c);
    cell(paint, grid, normals, i, j, c, 0.035);
  });
  // Edges, seen when the door stands open, and the push button.
  for (const [v, c] of [[0.002, C.yellow], [LEAF - 0.002, C.black]] as const) paint.box(0.035, HEAD - 0.44, 0.004, c, HALF - 0.016, (HEAD + 0.44) / 2, v * dir);
  if (dir > 0) paint.add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), C.yellow, at(HALF + 0.01, 1.3, 0.068, 0, 0, Math.PI / 2));
  return { paint, glass };
}

/** All four bellows, laid out on a straight tram from the nose back and skinned to the section on either side. */
function bellows(): THREE.BufferGeometry {
  const m = new Mesher(), joints: number[] = [], weights: number[] = [], RINGS = 17;
  const loop = [...ROWS.filter(([y]) => y !== 0.667 && y !== HEAD && y !== 0.3).map(([y, w]) => [w, y]), [0, 3.36]];
  for (let k = 0; k < 4; k++) {
    const a = SECTIONS[k].to - 0.03, b = SECTIONS[k + 1].from + 0.03;
    const skinned = (n: number, t: number) => { for (let i = 0; i < n; i++) { joints.push(k, k + 1, 0, 0); weights.push(1 - t, t, 0, 0); } };
    const point = (side: number, i: number, r: number) => {
      const fold = r % 2 ? 0.965 : 0.915;
      return new THREE.Vector3(side * loop[i][0] * HALF * fold, 1.7 + (loop[i][1] - 1.7) * (r % 2 ? 0.985 : 0.955), (a + ((b - a) * r) / (RINGS - 1)) * K);
    };
    for (const side of [1, -1]) for (let r = 0; r < RINGS - 1; r++) for (let i = 0; i < loop.length - 1; i++) {
      const q = [point(side, i, r), point(side, i + 1, r), point(side, i + 1, r + 1), point(side, i, r + 1)];
      const n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).multiplyScalar(side).normalize();
      const order = side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const v of order) {
        const ring = v > 1 ? r + 1 : r, y = loop[v === 1 || v === 2 ? i + 1 : i][1];
        m.vertex(q[v], n, ring % 2 && y > 0.3 && y < 2.65 ? C.rib : '#1c2023');
        skinned(1, ring / (RINGS - 1));
      }
    }
    // Gangway floor and ceiling.
    for (const [y, n, c] of [[FLOOR, 1, C.floor], [2.4, -1, C.panel]] as const) {
      const v = (x: number, t: number) => { m.vertex(new THREE.Vector3(x, y, (a + (b - a) * t) * K), new THREE.Vector3(0, n, 0), c); skinned(1, t); };
      for (const [x, t] of n > 0 ? [[-1, 0], [-1, 1], [1, 1], [-1, 0], [1, 1], [1, 0]] : [[-1, 0], [1, 1], [-1, 1], [-1, 0], [1, 0], [1, 1]]) v(x, t);
    }
  }
  const g = m.build();
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  return g;
}

function materials() {
  // A plain sky to reflect, for this tram only: the scene has none, and glass without one is just dark.
  const sky = new Uint8Array(32 * 16 * 4);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 32; i++) {
    const up = j / 15, k = up > 0.5 ? 150 + 70 * Math.min(1, (1 - up) * 4) : 70 + 30 * up;
    sky.set([k * 0.95, k, k * 1.05, 255], (j * 32 + i) * 4);
  }
  const envMap = new THREE.DataTexture(sky, 32, 16);
  envMap.mapping = THREE.EquirectangularReflectionMapping;
  envMap.colorSpace = THREE.SRGBColorSpace;
  envMap.magFilter = envMap.minFilter = THREE.LinearFilter;
  envMap.needsUpdate = true;
  return {
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.05, envMap, envMapIntensity: 0.2 }),
    bellows: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    glass: new THREE.MeshStandardMaterial({ color: '#0d1418', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false, envMap, envMapIntensity: 1.6 }),
    lit: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
}

function build() {
  const front = endSection(true), rear = endSection(false), hung = hungSection(), middle = middleSection();
  const done = (p: Parts) => ({ paint: p.paint.build(), glass: p.glass.build(), lit: p.lit.build(), signs: p.signs.triangles ? p.signs.build() : undefined });
  const ahead = leaf(-1), behind = leaf(1);
  return {
    front: done(front), rear: done(rear), hung: done(hung), middle: done(middle), bellows: bellows(),
    // In the order of `dir`: the leaf ahead of the meeting edge, then the one behind it.
    leaves: [ahead, behind].map((l) => ({ paint: l.paint.build(), glass: l.glass.build() })),
    trim: cabShell().build(), material: materials(),
  };
}

let model: ReturnType<typeof build> | undefined;
/** Built once and shared by every tram. */
export const sl18 = () => (model ??= build());
