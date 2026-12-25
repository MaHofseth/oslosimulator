/**
 * Geometry of the SL79. The published sizes and the plan are in plan.ts; heights of windows, doors and bands, the shape of
 * the ends and all colours are judged from photographs. The left side has no doors: this tram always turned round in loops.
 *
 * It comes in two coats of paint: the light blue it ended in, and the one the first 25 had when new in 1982, with a dark strip
 * round the windows between cream bands, square headlamps, and blinds for signs.
 */
import * as THREE from 'three';
import type { Model } from '../kinds';
import type { Lamps } from '../lights';
import { Mesher, at } from '../mesh';
import { SIGN } from '../signs';
import { bellows, bogie, decal, dot, face, finish, saloonOf, leaf, model, parts, poles, seat, stick, tipUp, wall, weathered, widthAt, type Inside, type Parts, type Skin } from '../old/body';
import { emblem } from '../old/emblem';
import { partition, shell } from '../old/shell';
import { buttons } from './buttons';
import { GAP, guard } from './guard';
import { BOGIES, CEILING, DOORS, FLOOR, HALF, HINGE, LENGTH, OUTER, SECTIONS, SL79, STEP, TAPER, TOP_STEP, sideAt } from './plan';
import { DESK, PARTITION } from './desk';
import { BAND, BESIDE, CAB, HEAD, HOPPER, MIRROR, NAVY, NOSE, PANE, RAIL, ROWS, SCREEN, SILL } from './nose';

const LATE = {
  first: false, arm: '#e2e6e9', roofs: '#a3a9ab', strip: '#5fa3da',
  blue: '#5fa3da', skirt: '#4f93cc', white: '#e2e6e9', navy: '#173a86', door: '#23417e', black: '#101315', rubber: '#16191b', roof: '#a3a9ab', grid: '#6b7173', bumper: '#dfe2e1', lamp: '#fffbea', chrome: '#b9bec0',
  amber: '#f08a1f', red: '#d0281c', tail: '#ff2a1c', low: '#c9ccc6', wall: '#e6e4da', post: '#6d5a48', ceiling: '#efede4', floor: '#8f9a8c', tread: '#6f776c', edge: '#e9c32a', cloth: '#51688c', shell: '#2c5fae', stripe: '#c46a57', cabinet: '#a9adab',
};
type Coat = typeof LATE;
const FIRST: Coat = { ...LATE, first: true, arm: '#2b2f33', blue: '#3a8fd6', skirt: '#414a57', white: '#ece8d8', door: '#3a8fd6', strip: '#3a4350', roofs: '#3a8fd6', bumper: '#ece8d8' };
/** The cream line under the windows of the first coat. */
export const LINE = [1.56, 1.7] as const;
/** The old emblem on the later coat: only on the side with the doors, on a piece of the band between two windows. The left was plain. */
export const EMBLEM = { at: [3.775, 18.275], y: 1.34, r: 0.16 } as const;
/** Its headlamps, and the same with red in them at the back. */
const SQUARE = { s: 0.6, y: 1.12, w: 0.3, h: 0.17 };
const CORNER = NOSE.round(TAPER.to), END = NOSE.reach.at(-1)!;

const inside = (v: number, [a, b]: readonly [number, number], by = 0) => v > a - by && v < b + by;
/** The front, or with `tail` the rear; there the door is on the other side, seen from behind. */
function end(p: Parts, on: THREE.Matrix4, tail: boolean, C: Coat): void {
  const door = tail ? DOORS[3] : DOORS[0], e = tail ? LENGTH - door.d : door.d, side = tail ? -1 : 1, hole = [NOSE.round(e - door.leaf), NOSE.round(e + door.leaf)] as const;
  const quarter = [NOSE.round(0.35), NOSE.round(0.66)] as const, screen = C.first && tail ? [LINE[1], SCREEN.y[1]] as const : SCREEN.y;
  const colour = (s: number, y: number): Skin => {
    const a = Math.abs(s), there = s * side > 0;
    if ((a < GAP.s && y < GAP.top) || (a < CORNER && y < GAP.foot)) return 'hole'; // open below the bumper, down between the corners
    if (a < SCREEN.s && inside(y, screen)) return 'glass';
    if (a < SCREEN.s + 0.05 && inside(y, screen, 0.04)) return C.rubber;
    if (there && inside(a, hole) && inside(y, [SILL, HEAD])) return 'hole';
    if (there && inside(a, hole, 0.05) && y < HEAD + 0.09 && y > 0.24) return C.rubber;
    const pane = !there && !tail ? BESIDE.s : tail && there ? quarter : undefined;
    if (pane && inside(a, pane) && inside(y, PANE)) return 'glass';
    if (pane && inside(a, pane, 0.04) && inside(y, PANE, 0.05)) return C.rubber;
    if (C.first && !tail && a < CORNER && inside(y, LINE)) return C.strip; // it ends where the front begins
    return outside(C, there ? 1 : -1, y, a > hole[1] || (tail && a > CORNER + 0.1 && a < hole[0]));
  };
  const half = [0, 0.22, 0.45, 0.66, GAP.s, SCREEN.s, SCREEN.s + 0.05, NOSE.reach[3], NOSE.reach[4], CORNER, CORNER + 0.1, NOSE.round(TAPER.from), hole[0] - 0.05, ...hole, hole[1] + 0.05, ...(tail ? quarter : BESIDE.s).flatMap((v) => [v - 0.04, v, v + 0.04]), END].filter((s) => s <= END);
  face(p, NOSE, on, [...half, ...half.map((s) => -s)], colour, (_, y) => (tail && y > FLOOR && y < CEILING ? (y < 1.7 ? C.low : C.wall) : undefined));
  // Bumper with its two small lamps, and what is under it. The first one is hardly more than a band.
  for (let k = -4; k < 4; k++) { const s = (k + 0.5) * 0.235; stick(p.paint, NOSE, on, s, C.first ? 0.82 : 0.8, [0.245, C.first ? 0.17 : 0.15, 0.09], C.bumper, C.first ? -0.015 : 0.035); }
  if (!C.first) for (const s of [-0.72, 0.72]) { stick(p.paint, NOSE, on, s, 0.8, [0.2, 0.085, 0.02], C.black, 0.085); dot(p.lit, NOSE, on, s - 0.04, 0.8, 0.026, tail ? C.red : '#9fb0bb', 0.097); }
  guard(p.paint, on, tail, C.skirt);
  // The round-cornered black box of the display above the glass.
  for (const [w, h, out] of [[1.44, 0.28, 0.02], [1.36, 0.35, 0.018]] as const) p.paint.add(new THREE.BoxGeometry(w, h, 0.1), C.black, on.clone().multiply(at(0, 3.05, 0.25 - out + 0.02)));
  p.signs.face(1.3, 0.27, on.clone().multiply(at(0, 3.05, 0.197, 0, Math.PI)), SIGN.front);
  decal(p.signs, NOSE, on, C.first ? [-0.29, 0.29] : [-0.64, -0.06], C.first ? [1.17, 1.44] : [1.24, 1.51], SIGN.fleet);
  if (C.first) for (const e of [-1, 1]) {
    const { s, y, w, h } = SQUARE, far = e * (s + w / 2 - 0.035);
    stick(p.paint, NOSE, on, e * s, y, [w + 0.05, h + 0.05, 0.03], C.chrome, 0.012); stick(p.paint, NOSE, on, e * s, y, [w + 0.01, h + 0.01, 0.012], C.black, 0.024);
    stick(p.lit, NOSE, on, e * s, y, [w, h, 0.004], tail ? '#b7bdc0' : '#dfe6ea', 0.032);
    stick(p.paint, NOSE, on, far, y, [0.07, h, 0.006], tail ? C.red : C.amber, 0.033);
  } else if (!tail) {
    stick(p.paint, NOSE, on, 0, 1.09, [1.5, 0.22, 0.02], C.black, 0.004);
    for (const s of [-0.58, -0.3, 0.3, 0.58]) { stick(p.paint, NOSE, on, s, 1.09, [0.24, 0.16, 0.03], C.chrome, 0.015); stick(p.lit, NOSE, on, s, 1.09, [0.2, 0.12, 0.004], Math.abs(s) > 0.5 ? C.lamp : '#dfe6ea', 0.033); }
    for (const s of [-0.79, 0.79]) stick(p.paint, NOSE, on, s, 1.28, [0.11, 0.12, 0.05], C.amber, 0.02);
  } else for (const s of [-0.8, 0.8]) {
    stick(p.paint, NOSE, on, s, 1.18, [0.17, 0.46, 0.02], C.black, 0.006);
    for (const [y, hex] of [[1.33, C.amber], [1.18, C.red], [1.03, C.red]] as const) stick(p.paint, NOSE, on, s, y, [0.12, 0.12, 0.04], hex, 0.02);
    stick(p.lit, NOSE, on, s, 1.18, [0.1, 0.1, 0.005], C.tail, 0.043);
  }
  // Wipers at rest, hinged at the foot of the glass. The cab has its own that move.
  for (const [a, b] of tail ? [[0.05, 0.62]] : [[0, -0.7], [0.75, 0.05]]) {
    const v = (s: number, y: number, out: number) => NOSE.skin(s, y, out).applyMatrix4(on).toArray() as [number, number, number];
    p.paint.rod(v(a, 1.54, 0.04), v((a + b) / 2, 1.6, 0.05), 0.011, C.black, 5).rod(v((a + b) / 2, 1.6, 0.05), v(b, 1.7, 0.04), 0.011, C.black, 5);
  }
}
const outside = (C: Coat, side: number, y: number, along = true): string =>
  C.first ? (y < 0.34 ? C.rubber : y < RAIL[0] ? C.skirt : inside(y, RAIL) || inside(y, LINE) || (y > BAND && y < 3.2) ? C.white : y < LINE[0] || y > 3.2 ? C.blue : C.strip)
  : y < 0.34 ? C.rubber : inside(y, RAIL) ? C.white : y > BAND && y < 3.2 ? C.white : y > 3.2 ? (y > 3.31 ? C.roofs : C.blue) : side > 0 && along && inside(y, NAVY) ? C.navy : y < RAIL[0] ? C.skirt : C.blue;

/** The windows along each side of a section. */
const WINDOWS: Record<number, { right: [number, number][]; left: [number, number][] }> = {
  0: { right: [[2.3, 3.65], [3.9, 5.6], [8.0, 9.8]], left: [[2.3, 3.9], [4.15, 5.85], [6.1, 7.8], [8.05, 9.75]] },
  1: { right: [[12.05, 13.95], [16.35, 18.1], [18.45, 20.1]], left: [[12.05, 13.75], [14.0, 15.7], [15.95, 17.65], [17.9, 19.6]] },
};
function section(i: 0 | 1, C: Coat): Parts {
  const p = parts(), { from, to, centre } = SECTIONS[i], z = (d: number) => d - centre, w = WINDOWS[i], door = DOORS[i + 1];
  const a = i ? from : CAB, b = i ? LENGTH - CAB : to, on = i ? at(0, 0, z(LENGTH), 0, Math.PI) : at(0, 0, z(0));
  const hole = [door.d - door.leaf, door.d + door.leaf] as const;
  wall(p, {
    rows: ROWS, half: HALF, z, from: a, to: b, caps: [i ? from : to],
    marks: (side) => [...(side > 0 ? w.right : w.left).flatMap(([c, d]) => [c - 0.04, c, d, d + 0.04]), ...(side > 0 ? [hole[0] - 0.05, ...hole, hole[1] + 0.05] : [])],
    colour: (side, d, y) => {
      const panes = side > 0 ? w.right : w.left;
      if (side > 0 && inside(d, hole) && inside(y, [SILL, HEAD])) return 'hole';
      if (side > 0 && inside(d, hole, 0.05) && y > 0.26 && y < HEAD + 0.09) return C.rubber;
      if (panes.some((q) => inside(d, q)) && inside(y, PANE)) return inside(y, [HOPPER - 0.02, HOPPER + 0.02]) ? C.rubber : 'glass';
      if (panes.some((q) => inside(d, q, 0.04)) && inside(y, PANE, 0.04)) return C.rubber;
      return outside(C, side, y);
    },
    lining: (_, y) => (y < FLOOR || y > CEILING ? undefined : y < 1.7 ? C.low : inside(y, PANE) ? C.post : C.wall),
  });
  end(p, on, i === 1, C);

  // Inside: floor, ceiling with its two lines of light, the steps and the walls beside them.
  const first = i ? from : 2.15, last = i ? LENGTH - 0.3 : to;
  const doors = DOORS.filter((d) => d.section === i), end0 = i ? from : 0.36, cuts = [...new Set([end0, first, last, ...[0.7, 1.2, 1.85].map((e) => (i ? LENGTH - e : e)), ...doors.flatMap(({ d, leaf }) => [d - leaf - 0.1, d + leaf + 0.1])])].filter((d) => d >= end0 && d <= last).sort((x, y) => x - y);
  for (let k = 1; k < cuts.length; k++) {
    const c = cuts[k - 1], d = cuts[k], well = doors.some((q) => Math.abs(q.d - (c + d) / 2) < q.leaf), side = sideAt(Math.min(c, LENGTH - d)) - 0.05, right = well ? Math.min(side, TOP_STEP) : side, left = !i && c < 2.1 ? 0.14 : -side;
    p.lit.box(right - left, 0.03, d - c, C.floor, (right + left) / 2, FLOOR - 0.015, z((c + d) / 2)).box(side * 2, 0.03, d - c, C.ceiling, 0, CEILING + 0.015, z((c + d) / 2));
  }
  for (const { d, leaf, skew } of doors) {
    const out = skew ? sideAt(0.36) - 0.05 : OUTER, // straight steps stay clear of the side where it leans in
       wide = (out - TOP_STEP) / 3, long = leaf * 2 + 0.16;
    for (let k = 0; k < 3; k++) {
      const y = FLOOR - ((k + 1) * (FLOOR - STEP)) / 3, x = TOP_STEP + (k + 0.5) * wide, deep = 0.18;
      p.lit.box(wide, 0.03, long, C.tread, x, y - 0.015, z(d)).box(0.03, deep, long, C.low, TOP_STEP + k * wide, y + deep / 2 - 0.01, z(d)).box(0.03, 0.006, long, C.edge, x + wide / 2 - 0.02, y + 0.004, z(d));
    }
    if (skew) p.lit.box(0.14, 0.03, long, C.tread, skew.x - 0.085, STEP - 0.015, z(d), 0, skew.yaw);
    for (const e of [-1, 1]) {
      {
        const far = skew && (i ? e > 0 : e < 0) ? out - 0.1 : out + 0.02; // Less far out at the bottom, where the side goes in: its end stood out through it there.
        for (const [y0, y1, x] of [[0.3, 0.64, Math.min(far, OUTER - 0.04)], [0.64, FLOOR, far]] as const) p.lit.box(x - TOP_STEP + 0.02, y1 - y0, 0.03, C.low, (x + TOP_STEP - 0.02) / 2, (y0 + y1) / 2, z(d + e * (leaf + 0.09)));
      }
      if (skew && (i ? e > 0 : e < 0)) continue; // there the end of the body closes it
      p.lit.box(0.56, 0.86, 0.04, C.shell, 0.92, FLOOR + 0.45, z(d + e * (leaf + 0.11))).rod([0.64, FLOOR + 0.95, z(d + e * (leaf + 0.11))], [1.18, FLOOR + 0.95, z(d + e * (leaf + 0.11))], 0.018, C.edge, 6);
    }
    // The yellow rail by the steps that one sees from the platform.
    p.lit.rod([TOP_STEP + 0.06, FLOOR, z(d + (i ? -1 : 1) * leaf * 0.72)], [out - 0.1, 1.55, z(d + (i ? -1 : 1) * leaf * 0.72)], 0.018, C.edge, 6).rod([out - 0.1, 0.5, z(d + (i ? -1 : 1) * leaf * 0.72)], [out - 0.1, 1.55, z(d + (i ? -1 : 1) * leaf * 0.72)], 0.018, C.edge, 6);
  }
  const mid = z((first + last) / 2), long = last - first;
  for (const s of [1, -1]) p.lit.box(0.16, 0.03, long - 0.4, '#ffffff', s * 0.5, CEILING - 0.015, mid).rod([s * 0.3, 2.72, z(first + 0.5)], [s * 0.3, 2.72, z(last - 0.6)], 0.016, C.edge, 6);
  for (const s of SL79.seats) if (s.section === i) (s.tip ? tipUp : seat)(p.lit, s, FLOOR, C.cloth, C.shell, C.stripe);
  poles(p.lit, SL79, i, CEILING);
  // The wall behind the driver, grey below and glass above, whose shine only those in the saloon see.
  if (!i) partition(p.lit, { ...PARTITION, hex: C.cabinet }, [-1.19, 0.15], [FLOOR, CEILING], z(2.156), 0.05);
  if (!i) for (const [a, b] of PARTITION.panes) p.glass.face(b - a, PARTITION.top - PARTITION.sill, at((a + b) / 2, (PARTITION.top + PARTITION.sill) / 2, z(2.15)));
  if (!i) p.lit.box(0.05, 2.08, 0.05, C.low, 0.13, FLOOR + 1.04, z(2.15));

  // Underneath and on the roof: resistors in their grids, and cables over the joint.
  const under = [i ? from + 0.8 : 4.9, i ? 17.3 : to - 0.8] as const;
  p.paint.box(1.66, 0.5, under[1] - under[0], C.rubber, -0.27, 0.56, z((under[0] + under[1]) / 2)).box(1.6, 0.14, to - from - 0.9, C.rubber, -0.24, 0.78, z((from + to) / 2));
  bogie(p.paint, z(BOGIES[i * 2]));
  if (!i) bogie(p.paint, z(HINGE));
  for (const [c, d, h] of i ? [[12.1, 15.2, 0.16], [15.5, 17.2, 0.12]] : [[5.0, 8.2, 0.17], [8.5, 10.3, 0.14]]) {
    p.paint.box(1.3, h, d - c, C.grid, 0, 3.38 + h / 2 - 0.02, z((c + d) / 2));
    for (let k = 0; k < (d - c) / 0.28; k++) p.paint.box(1.34, 0.012, 0.05, C.roof, 0, 3.38 + h - 0.012, z(c + 0.14 + k * 0.28));
  }
  for (const s of [1, -1]) p.paint.rod([s * 0.5, 3.4, z(i ? from + 0.5 : to - 0.5)], [s * 0.42, 3.5, z(HINGE)], 0.025, C.black, 6);
  if (!i) { // what the pantograph stands on, the numbers above the doors, and the mirrors on their white arms
    p.paint.box(1.0, 0.07, 1.1, C.grid, 0, 3.41, z(3.3));
    for (const x of [-0.4, 0.4]) for (const d of [2.9, 3.7]) p.paint.add(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 8), '#7b3b2c', at(x, 3.39, z(d)));
    p.signs.face(0.95, 0.155, at(HALF * widthAt(ROWS, 3.05) + 0.012, 3.05, z(2.6), 0, Math.PI / 2), SIGN.side);
    mirrors(p.paint, on, C);
  } else p.signs.face(0.95, 0.155, at(-HALF * widthAt(ROWS, 3.05) - 0.012, 3.05, z(13), 0, -Math.PI / 2), SIGN.side);
  buttons(p.paint, i, z, C.first);
  if (C.first) extras(p, i, z, C);
  else {
    const d = EMBLEM.at[i], on = (dx: number, out: number) => at(HALF + out, EMBLEM.y, z(d) - dx, 0, Math.PI / 2);
    emblem(p.paint, on(0, 0.006), EMBLEM.r, C.navy);
    for (const e of [-1, 1]) p.paint.face(0.03, NAVY[1] - NAVY[0], on(e * 0.21, 0.004), undefined, C.blue); // it has a panel to itself
  }
  for (const s of [1, -1]) for (const d of i ? [12, 19.9] : [2, 10.2]) p.paint.box(0.03, 0.12, 0.07, d < 5 || d > 15 ? C.amber : C.red, s * (HALF + 0.01), 1.9, z(d));
  return p;
}
/** Side and metres back, by section. */
export const FIRST_EMBLEM = [[[1, 4.6], [-1, 8.9]], [[1, 17.6], [-1, 16.8]]] as const;
/** What else the first coat had on its sides: the company's round emblem on both sides, the number behind the joint, and an air intake below the driver's window. */
function extras(p: Parts, i: 0 | 1, z: (d: number) => number, C: Coat): void {
  for (const [side, d] of FIRST_EMBLEM[i]) emblem(p.paint, at(side * (HALF + 0.006), 1.22, z(d), 0, side * (Math.PI / 2)), 0.21, '#2b72b8', C.white);
  if (i) p.signs.face(0.3, 0.19, at(-HALF * widthAt(ROWS, 2.3) - 0.008, 2.3, z(11.76), 0, -Math.PI / 2), SIGN.fleet);
  else for (let k = 0; k < 7; k++) p.paint.box(0.012, 0.016, 0.42, C.strip, -HALF - 0.002, 1.04 + k * 0.045, z(2.75));
}
function mirrors(to: Mesher, on: THREE.Matrix4, C: Coat): void {
  const v = (x: number, y: number, d: number) => new THREE.Vector3(x, y, d).applyMatrix4(on).toArray() as [number, number, number];
  for (const { x, y, d, w, h } of MIRROR) {
    const s = Math.sign(x);
    to.rod(v(s * 0.94, 3.0, 0.3), v(x, y + h / 2 + 0.12, d - 0.02), 0.022, C.arm, 8).rod(v(x, y + h / 2 + 0.13, d - 0.02), v(x, y, d - 0.02), 0.022, C.arm, 8);
    to.add(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.07), C.black, on.clone().multiply(at(x, y, d - 0.03)));
  }
}

/** Lamps that go on and off, by section, in metres back from the nose. */
const FRONT = new THREE.Matrix4(), REAR = at(0, 0, LENGTH, 0, Math.PI);
const beams = (hex: string, all: boolean) => (m: Mesher) => { for (const s of [-0.58, -0.3, 0.3, 0.58]) if (all || Math.abs(s) > 0.5) stick(m, NOSE, FRONT, s, 1.09, [0.2, 0.12, 0.004], hex, 0.037); };
const amber = '#ffa21f', side = (s: number, d: number) => (m: Mesher) => void m.box(0.02, 0.13, 0.08, amber, s * (HALF + 0.022), 1.9, d);
export const LAMPS: Lamps = {
  low: [[0, beams('#fff3cf', false)]], high: [[0, beams('#ffffff', true)]],
  brake: [[1, (m) => { for (const s of [-0.8, 0.8]) for (const y of [1.18, 1.03]) stick(m, NOSE, REAR, s, y, [0.125, 0.125, 0.005], '#ff3a22', 0.047); }]],
  turn: ([-1, 1] as const).map((s) => [
    [0, (m: Mesher) => { stick(m, NOSE, FRONT, s * 0.79, 1.28, [0.115, 0.125, 0.004], amber, 0.047); side(s, 2)(m); }],
    [1, (m: Mesher) => { stick(m, NOSE, REAR, -s * 0.8, 1.33, [0.125, 0.125, 0.004], amber, 0.047); side(s, 19.9)(m); }],
  ] as const) as unknown as Lamps['turn'],
};
const square = (m: Mesher, on: THREE.Matrix4, s: number, hex: string, out: number, narrow?: number) => stick(m, NOSE, on, s, SQUARE.y, [narrow ?? SQUARE.w - 0.07, SQUARE.h, 0.004], hex, out);
const outer = SQUARE.s + SQUARE.w / 2 - 0.035, both = (on: THREE.Matrix4, s: number, hex: string, narrow?: number) => (m: Mesher) => { for (const e of [-s, s]) square(m, on, e, hex, 0.037, narrow); };
export const FIRST_LAMPS: Lamps = {
  low: [[0, both(FRONT, SQUARE.s - 0.035, '#fff3cf', 0.15)]], high: [[0, both(FRONT, SQUARE.s - 0.035, '#ffffff')]], brake: [[1, both(REAR, outer, '#ff3a22', 0.07)]],
  turn: ([-1, 1] as const).map((s) => [
    [0, (m: Mesher) => { square(m, FRONT, s * outer, amber, 0.04, 0.07); side(s, 2)(m); }],
    [1, (m: Mesher) => { square(m, REAR, -s * (SQUARE.s - 0.12), amber, 0.04, 0.06); side(s, 19.9)(m); }],
  ] as const) as unknown as Lamps['turn'],
};
export const firstFlash = (): THREE.Matrix4[] => [-SQUARE.s, SQUARE.s].map((s) => NOSE.frame(s, SQUARE.y, 0.05));
export const flash = (): THREE.Matrix4[] => [-0.58, 0.58].map((s) => NOSE.frame(s, 1.09, 0.05));

/** For the light in its saloon. The room begins behind the nose, as one gets on beside the driver. */
const LEAF = { pane: [1.24, 2.7], rim: 0.14 } as const; // one tall pane to a leaf, by the photographs
export const ROOM: Inside = { ceiling: CEILING, wall: HALF - 0.04, lamp: 0.5, door: LEAF, entry: 0.35 };
const made = new Map<Coat, Model>();
function paint(C: Coat): Model {
  let m = made.get(C);
  if (m) return m;
  const door = { sill: SILL + 0.02, head: HEAD, ...LEAF, hex: C.door, edge: C.rubber, inner: C.door, seal: C.rubber };
  made.set(C, m = model([finish(section(0, C), (z) => z < CAB - SECTIONS[0].centre, weathered, saloonOf(SL79, 0, ROOM)), finish(section(1, C), undefined, weathered, saloonOf(SL79, 1, ROOM))], bellows(SL79, ROWS, CEILING, { fold: '#4a5054', groove: '#15181a', floor: C.floor }, 11),
    [leaf(-1, ROWS, HALF, door), leaf(1, ROWS, HALF, door)], shell(DESK), weathered, DESK));
  return m;
}
export const build = (): Model => paint(LATE);
/** As it was when new. */
export const buildFirst = (): Model => paint(FIRST);
