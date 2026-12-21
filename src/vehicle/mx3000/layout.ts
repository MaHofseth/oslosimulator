/**
 * Where things stand in the MX3000's cab, and how the light falls in it. In the cab's frame: x to the right, y up from the rail,
 * z back, with the driver's eye at (0, 2.2, 0). Judged from photographs of the real cab: a narrow room in light grey with the
 * seat in the middle, a console in dark petrol blue on either side of the windscreen, and a sill with notices between them.
 */
import * as THREE from 'three';
import { at } from '../mesh';
import type { Plate } from '../old/desk';
import { CAB, CEILING, FLOOR, MX3000 } from './plan';

/** The share of the sun that gets into the cab: the game's sun has no roof to stop it, and would light the floor as if out of doors. */
export const SUN = 0.3;
/** The wall behind the seat, and the ceiling, in the cab's frame. */
export const BACK = CAB - MX3000.eye[1] - 0.02, TOP = CEILING - 0.03;
/** A console's own frame: on the floor at x, z, turned by `yaw` to face the seat, which is then towards +z. */
const stand = (x: number, z: number, yaw: number): THREE.Matrix4 => at(x, 0, z, 0, yaw);
/** A panel in such a frame: its middle at (x, y, z) there, leaning back by `back` from upright, and its place on the printed page. */
const panel = (f: THREE.Matrix4, [x, y, z]: readonly number[], back: number, w: number, h: number, art: Plate['art']): Plate => ({ m: f.clone().multiply(at(x, y, z, -back)), w, h, art });
/** The upper and lower edge of a panel in its frame, as (z, y). */
export const edges = (y: number, z: number, back: number, h: number): [[number, number], [number, number]] => [[z - (h / 2) * Math.sin(back), y + (h / 2) * Math.cos(back)], [z + (h / 2) * Math.sin(back), y - (h / 2) * Math.cos(back)]];

/** The left console, ahead to the left: a panel turned in to the driver, with an instrument and rows of round lamps and buttons. */
export const LEFT_AT = stand(-0.62, -0.72, 0.71), LEFT = { y: 1.86, back: 0.95, w: 0.42, h: 0.34, deep: 0.5, wide: 0.46 };
/** The raised right console: the big screen and a block of push buttons on a steep face, a strip of buttons below it, a lid above. */
export const RIGHT_AT = stand(0.64, -0.8, -0.675), RIGHT = { y: 1.9, back: 0.55, w: 0.58, h: 0.26, deep: 0.5, wide: 0.64, top: 2.07 };
export const STRIP = { back: 1.25, h: 0.1 };
const [, foot] = edges(RIGHT.y, 0, RIGHT.back, RIGHT.h);
/** The pedestal at the driver's left hand with the joystick, and the small box of buttons at the right hand. */
export const SHELF = { x: -0.38, y: 1.715, z: -0.16, tilt: 0.12, w: 0.11, h: 0.3 }, BOX_AT = stand(0.4, -0.2, -0.3), BOX = { y: 1.73, back: 1.05, w: 0.2, h: 0.15 };
/** Two monitors one above the other in a pale housing, high in the front right corner, turned to the seat. */
export const MONITORS = at(1.27, 2.6, -1.0, 0, -0.9), HOUSING = { w: 0.36, h: 0.56, deep: 0.07 }, PICTURE = { w: 0.27, h: 0.2, apart: 0.135 };

export const FACES: Record<string, Plate> = {
  left: panel(LEFT_AT, [0, LEFT.y, 0], LEFT.back, LEFT.w, LEFT.h, [0, 0, 336, 272]),
  right: panel(RIGHT_AT, [0, RIGHT.y, 0], RIGHT.back, RIGHT.w, RIGHT.h, [344, 0, 464, 208]),
  /** Below the screen, sloping to the driver: a row of buttons and the red mushroom. */
  sill: panel(RIGHT_AT, [0, foot[1] - (STRIP.h / 2) * Math.cos(STRIP.back), foot[0] + (STRIP.h / 2) * Math.sin(STRIP.back)], STRIP.back, RIGHT.w, STRIP.h, [344, 216, 464, 80]),
  shelf: panel(at(SHELF.x, 0, SHELF.z), [0, SHELF.y, 0], Math.PI / 2 - SHELF.tilt, SHELF.w, SHELF.h, [816, 0, 88, 240]),
  box: panel(BOX_AT, [0, BOX.y, 0], BOX.back, BOX.w, BOX.h, [0, 280, 160, 120]),
  /** Under the middle of the windscreen, upright: notices for the driver. */
  notes: panel(new THREE.Matrix4(), [0, 1.37, -1.175], 0, 0.6, 0.34, [344, 304, 360, 204]),
};

/** Big things that stand close to others, for the shadows in their corners: middle, and half their size. */
const SOLIDS = [
  [LEFT_AT.clone().multiply(at(0, (FLOOR + 1.96) / 2, -0.15)), [LEFT.wide / 2, (1.96 - FLOOR) / 2, 0.35]],
  [RIGHT_AT.clone().multiply(at(0, (FLOOR + RIGHT.top) / 2, -0.16)), [RIGHT.wide / 2, (RIGHT.top - FLOOR) / 2, 0.34]],
  [at(SHELF.x, (FLOOR + 1.7) / 2, SHELF.z), [0.065, (1.7 - FLOOR) / 2, 0.155]],
  [BOX_AT.clone().multiply(at(0, (FLOOR + 1.7) / 2, 0)), [0.05, (1.7 - FLOOR) / 2, 0.05]],
  [at(0, 1.47, 0.2), [0.25, 0.07, 0.24]], [at(0, 1.27, 0.2), [0.09, 0.15, 0.09]], [at(0, 1.9, 0.5), [0.25, 0.33, 0.06]],
  [at(0, (FLOOR + 1.56) / 2, -1.29), [0.4, (1.56 - FLOOR) / 2, 0.11]],
  [at(1.12, (FLOOR + 2.95) / 2, BACK - 0.16), [0.37, (2.95 - FLOOR) / 2, 0.16]], [at(-1.15, (FLOOR + 1.9) / 2, BACK - 0.13), [0.35, (1.9 - FLOOR) / 2, 0.13]],
  [MONITORS.clone().multiply(at(0, 0, -HOUSING.deep / 2)), [HOUSING.w / 2, HOUSING.h / 2, HOUSING.deep / 2]],
].map(([m, h]) => ({ back: (m as THREE.Matrix4).clone().invert(), half: new THREE.Vector3(...(h as number[])) }));

const q = new THREE.Vector3(), e = new THREE.Vector3(), d3 = new THREE.Vector3();
const near = (d: number, r: number) => 1 - THREE.MathUtils.smoothstep(d, 0, r);
/**
 * Light that gets to a place in the cab, baked into its colours: the day comes in through the windscreen and the side windows,
 * so it is darker low down, towards the back and in the corners, and close to anything big. How much of the sun gets in is
 * up to the materials (SUN).
 */
export function light(p: THREE.Vector3, n: THREE.Vector3): number {
  let k = (0.42 + 0.58 * THREE.MathUtils.smoothstep(p.y, FLOOR - 0.05, FLOOR + 1.25)) * (n.y > 0.6 ? 0.9 : n.y < -0.6 ? 0.9 : 0.94);
  k *= 0.72 + 0.28 * THREE.MathUtils.smoothstep(-p.z, -BACK, 1.2);
  const side = near(MX3000.half - 0.06 - Math.abs(p.x), 0.32), up = near(TOP - p.y, 0.32), low = near(p.y - FLOOR, 0.22), rear = near(BACK - p.z, 0.45);
  k *= 1 - 0.3 * Math.max(side * up, rear * up, side * rear, side * low, rear * low);
  for (const { back, half } of SOLIDS) {
    q.copy(p).applyMatrix4(back);
    e.set(THREE.MathUtils.clamp(q.x, -half.x, half.x), THREE.MathUtils.clamp(q.y, -half.y, half.y), THREE.MathUtils.clamp(q.z, -half.z, half.z)).sub(q);
    const d = e.length();
    if (d < 0.008 || d > 0.28) continue; // its own surface, or far away
    k *= 1 - 0.6 * (1 - d / 0.28) ** 2 * Math.max(0, 0.4 + 0.6 * d3.copy(n).transformDirection(back).dot(e.divideScalar(d)));
  }
  return k;
}
