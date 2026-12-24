/**
 * The shell of the MX3000's cab, as also seen from outside: walls, floor and ceiling, the two consoles, the sill with the notices,
 * the seat, the pedestal with the joystick, the monitors in the corner, the side doors and the wall behind. In the cab's frame.
 * The finer parts that only the driver sees are made by old/shell.ts from the plan in desk.ts.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Mesher, at } from '../mesh';
import type { DeskPlan } from '../old/desk';
import { past, walls, within } from '../old/shell';
import { BACK, BOX, BOX_AT, HOUSING, LEFT, LEFT_AT, MONITORS, PICTURE, RIGHT, RIGHT_AT, SHELF, STRIP, TOP, edges, light } from './layout';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = { top: '#2b3135', sill: '#979c9c', housing: '#c3c7c6', bezel: '#101214', seam: '#5b6164', door: '#aeb3b3', cabinet: '#a4a9a9', dark: '#303539', rubber: '#16181a', glass: '#2a3640', red: '#b8261d' };

/** A block whose side, as (z, y) in the frame `m`, is the given outline, `width` across. */
function slab(to: Mesher, outline: readonly (readonly [number, number])[], width: number, hex: string, m: THREE.Matrix4): void {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(-z, y)));
  to.add(new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2).rotateY(Math.PI / 2), hex, m);
}
/** A block standing on the floor, whose outline seen from above is the given (x, z), from y0 up to y1. */
function prism(to: Mesher, outline: readonly THREE.Vector3[], y0: number, y1: number, hex: string): void {
  const shape = new THREE.Shape(outline.map((v) => new THREE.Vector2(v.x, -v.z)));
  to.add(new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2), hex, at(0, y0, 0));
}
/** A flat grid, so that the light baked into it can change across it: rows from `a` towards `b`, columns from `a` towards `c`. */
function grid(to: Mesher, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, rows: number, columns: number, hex: string, squeeze?: (v: THREE.Vector3) => void): void {
  const pts = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: columns + 1 }, (_, j) => { const v = a.clone().addScaledVector(b.clone().sub(a), i / rows).addScaledVector(c.clone().sub(a), j / columns); squeeze?.(v); return v; }));
  to.sheet(pts, hex);
}

export function cabShell(p: DeskPlan): Mesher {
  const to = new Mesher(), { colours: c, floor: F, eye, nose } = p;
  // The lining of the body, with more places along the sides for the shade to change at.
  walls(to, p, [0.45, 0.7, 1.2, 1.6, 2.0].flatMap((d) => [nose.round(d), -nose.round(d)]));
  // Floor and ceiling follow the rounded corners of the front; the wall behind has a door to the saloon.
  const front = (y: number) => within(p, 0, y, 0.035).z, wide = (z: number, y: number) => Math.abs(within(p, nose.round(Math.min(p.back, z + eye[1])), y, 0.035).x);
  const squeeze = (y: number) => (v: THREE.Vector3) => { v.x = (v.x / 1.52) * Math.min(1.52, wide(v.z, y)); };
  grid(to, V(-1.52, F, front(F + 0.02)), V(-1.52, F, BACK), V(1.52, F, front(F + 0.02)), 11, 10, c.floor, squeeze(F + 0.02));
  grid(to, V(-1.52, TOP, BACK), V(-1.52, TOP, front(TOP - 0.02)), V(1.52, TOP, BACK), 9, 8, c.ceiling, squeeze(TOP - 0.02));
  grid(to, V(-1.52, F, BACK), V(-1.52, TOP, BACK), V(1.52, F, BACK), 6, 8, c.lining);
  to.box(0.66, 1.96, 0.03, C.door, 0, F + 0.98, BACK - 0.012).box(0.34, 0.4, 0.008, C.glass, 0, F + 1.5, BACK - 0.03).box(0.03, 0.14, 0.04, C.dark, 0.26, F + 1.05, BACK - 0.04);
  for (const x of [-0.335, 0.335]) to.box(0.012, 1.98, 0.035, C.seam, x, F + 0.99, BACK - 0.012);
  // A tall cabinet of switches behind to the right, a locker to the left with the fire extinguisher on it.
  to.box(0.74, 2.95 - F, 0.32, C.cabinet, 1.12, (F + 2.95) / 2, BACK - 0.16).box(0.5, 0.55, 0.01, C.dark, 1.08, 2.45, BACK - 0.325);
  for (const [i, j] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) to.box(0.05, 0.05, 0.02, '#c9cdcc', 0.94 + i * 0.13, 2.62 - j * 0.15, BACK - 0.33);
  to.box(0.004, 2.9 - F, 0.01, C.seam, 1.12, (F + 2.9) / 2, BACK - 0.325);
  to.box(0.7, 1.9 - F, 0.26, C.cabinet, -1.15, (F + 1.9) / 2, BACK - 0.13).box(0.14, 0.4, 0.14, C.red, -1.12, 2.12, BACK - 0.12);
  // The doors in the sides, round the windows there: their edges, and a handle on each.
  for (const s of [-1, 1]) {
    const x = s * (Math.abs(within(p, nose.round(1.2), 2, 0.035).x) - 0.006), [z0, z1] = [0.82, 1.74].map((d) => d - eye[1]);
    to.box(0.01, 3.0 - F, 0.014, C.seam, x, (F + 3.0) / 2, z0).box(0.01, 1.88 - F, 0.014, C.seam, x, (F + 1.88) / 2, z1); // the window goes on past the door
    to.box(0.01, 0.014, z1 - z0, C.seam, x, 3.0, (z0 + z1) / 2).box(0.03, 0.03, 0.16, C.dark, x - s * 0.02, 2.05, z1 - 0.12);
  }

  // The left console: a blue body under a dark panel, and a block filling the corner beside it.
  const [lt, lb] = edges(LEFT.y, 0, LEFT.back, LEFT.h), ln = [Math.cos(LEFT.back), Math.sin(LEFT.back)];
  const inL = (zy: [number, number]): [number, number] => [zy[0] - 0.003 * ln[0], zy[1] - 0.003 * ln[1]];
  slab(to, [[0.2, F], [0.2, lb[1] - 0.02], inL(lb), inL(lt), [lt[0] - 0.05, lt[1] + 0.004], [-LEFT.deep, lt[1] + 0.004], [-LEFT.deep, F]], LEFT.wide, c.plastic, LEFT_AT);
  slab(to, [[lt[0] - 0.05, lt[1] + 0.004], [-LEFT.deep, lt[1] + 0.004], [-LEFT.deep, lt[1] + 0.012], [lt[0] - 0.045, lt[1] + 0.012]], LEFT.wide + 0.01, C.top, LEFT_AT);
  const skin = (from: number, to0: number) => Array.from({ length: 7 }, (_, i) => within(p, from + ((to0 - from) * i) / 6, 1.4, 0.04));
  prism(to, [...skin(-0.5, -nose.round(0.68)), V(-1.02, 0, -0.74), V(-0.62, 0, -1.2)], F, 1.62, c.plastic);
  // The right console: the steep face with the screen, the strip below it, a lid over both; the corner beside it filled.
  const [rt, rb] = edges(RIGHT.y, 0, RIGHT.back, RIGHT.h), rn = [Math.cos(RIGHT.back), Math.sin(RIGHT.back)], strip = [rb[0] + STRIP.h * Math.sin(STRIP.back), rb[1] - STRIP.h * Math.cos(STRIP.back)];
  const inR = (zy: readonly number[], k = rn): [number, number] => [zy[0] - 0.003 * k[0], zy[1] - 0.003 * k[1]], sn = [Math.cos(STRIP.back), Math.sin(STRIP.back)];
  slab(to, [[strip[0] + 0.015, F], [strip[0] + 0.015, strip[1] - 0.012], inR(strip, sn), inR(rb), inR(rt), [rt[0] + 0.025, RIGHT.top - 0.025], [rt[0] + 0.025, RIGHT.top], [-RIGHT.deep, RIGHT.top], [-RIGHT.deep, F]], RIGHT.wide, c.plastic, RIGHT_AT);
  slab(to, [[rt[0] + 0.03, RIGHT.top], [-RIGHT.deep, RIGHT.top], [-RIGHT.deep, RIGHT.top + 0.01], [rt[0] + 0.03, RIGHT.top + 0.01]], RIGHT.wide + 0.01, C.top, RIGHT_AT);
  prism(to, [V(0.62, 0, -1.25), V(1.0, 0, -0.8), ...skin(nose.round(0.65), 0.5)], F, 1.62, c.plastic);
  // The screen's black bezel, standing proud of the face.
  if (p.added) to.add(new RoundedBoxGeometry(p.added.w + 0.034, p.added.h + 0.034, 0.024, 2, 0.006), C.bezel, p.added.m.clone().multiply(at(0, 0, -0.0125)));
  // The sill under the middle of the windscreen, and the block below it that the notices are on.
  to.box(0.8, 1.555 - F, 0.22, c.low, 0, (F + 1.555) / 2, -1.29).box(1.0, 0.04, 0.26, C.sill, 0, 1.575, -1.27).box(0.16, 0.045, 0.1, '#6b7174', 0.24, 1.617, -1.3).box(0.1, 0.012, 0.004, '#3fb46a', 0.24, 1.625, -1.248);
  // The pedestal at the left hand, and the box at the right on its column.
  const sh = edges(SHELF.y, 0, Math.PI / 2 - SHELF.tilt, SHELF.h);
  slab(to, [[sh[1][0], F], [sh[1][0], sh[1][1] - 0.003], [sh[0][0], sh[0][1] - 0.003], [sh[0][0], F]], 0.13, c.plastic, at(SHELF.x, 0, SHELF.z));
  const [bt, bb] = edges(BOX.y, 0, BOX.back, BOX.h), bn = [Math.cos(BOX.back), Math.sin(BOX.back)];
  slab(to, [[bb[0] + 0.01, 1.62], [bb[0] + 0.01, bb[1] - 0.01], inR(bb, bn), inR(bt, bn), [bt[0] - 0.03, bt[1]], [bt[0] - 0.03, 1.62]], BOX.w + 0.02, C.top, BOX_AT);
  to.add(new THREE.BoxGeometry(0.09, 1.63 - F, 0.09), c.plastic, BOX_AT.clone().multiply(at(0, (1.63 + F) / 2, 0)));
  // The monitors' housing; the pictures are on it in old/shell.ts.
  to.add(new RoundedBoxGeometry(HOUSING.w, HOUSING.h, HOUSING.deep, 2, 0.012), C.housing, MONITORS.clone().multiply(at(0, 0, -HOUSING.deep / 2)));
  for (const e of [1, -1]) to.add(new THREE.BoxGeometry(PICTURE.w + 0.02, PICTURE.h + 0.02, 0.008), C.bezel, MONITORS.clone().multiply(at(0, e * PICTURE.apart, 0)));
  // The seat: grey cloth, a high back and a headrest, on a column.
  const pad = (w: number, h: number, d: number, r: number, x: number, y: number, z: number, hex: string, rx = 0) => to.add(new RoundedBoxGeometry(w, h, d, 2, r), hex, at(x, y, z, rx));
  pad(0.5, 0.1, 0.48, 0.04, 0, 1.5, 0.2, c.cushion); pad(0.5, 0.68, 0.12, 0.05, 0, 1.9, 0.5, c.cushion, 0.12); pad(0.52, 0.7, 0.05, 0.03, 0, 1.9, 0.56, c.seat, 0.12); pad(0.3, 0.2, 0.1, 0.04, 0, 2.36, 0.58, c.cushion, 0.1);
  for (const x of [-0.27, 0.27]) pad(0.05, 0.14, 0.42, 0.02, x, 1.52, 0.22, c.seat);
  to.add(new THREE.CylinderGeometry(0.07, 0.11, 1.45 - F, 10), C.rubber, at(0, (1.45 + F) / 2, 0.22)).add(new THREE.CylinderGeometry(0.24, 0.26, 0.03, 12), C.rubber, at(0, F + 0.015, 0.22));
  // Nothing square may stick out through the sides where the body narrows towards the front.
  return to.bend((v) => { const over = past(p, v); if (over > 0.004) v.x -= Math.sign(v.x + eye[0]) * (over + 0.03); }).fine(0.4, 0.05).shade(light);
}
