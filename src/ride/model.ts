/**
 * How bicycles, e-scooters, their racks and whoever rides them look. Each kind is one mesh with many copies: wheels, cranks, bars and knees
 * are bent in the shader, by a few numbers for each copy, so a street full of them costs one draw call for each kind.
 */
import * as THREE from 'three';
import { around, indexed } from '../lean';
import { MAKES, type Make } from './physics';

type P3 = readonly [x: number, y: number, z: number];
interface Frame {
  /** Where the wheels turn, and how big they are. */ front: P3; rear: P3; r: number;
  /** The bar turns about a line through `head`, which leans back by `tilt`. */ head: P3; tilt: number;
  /** Where the pedals go round, and how far out. */ crank: P3; arm: number;
  /** The middle of the right grip, and which way it points, outwards. */ grip: P3; along: P3;
}
export const FRAMES: Record<Make, Frame> = {
  bike: { front: [0, 0.34, -MAKES.bike.front], rear: [0, 0.34, -MAKES.bike.rear], r: 0.34, head: [0, 0.95, -0.396], tilt: 0.3, crank: [0, 0.29, 0.07], arm: 0.17, grip: [0.275, 1.1, -0.28], along: [0.925, 0, 0.38] },
  scooter: { front: [0, 0.12, -MAKES.scooter.front - 0.03], rear: [0, 0.12, -MAKES.scooter.rear], r: 0.12, head: [0, 1, -0.375], tilt: 0.19, crank: [0, 0.12, 0], arm: 0, grip: [0.205, 1.125, -0.335], along: [1, 0, 0] },
};
/** How high the deck of the scooter is, for feet. */
export const DECK = 0.19;

/** What a part does, and on which of them it is. */
const enum Move { still, steer, front, rear, crank, left, right }
const enum Only { all, city, own }
const PAINT = '#ffffff', BLACK = '#17191c', RUBBER = '#1c1d1f', STEEL = '#9aa1a5', GREY = '#4a5054', CREAM = '#e4ded0', LAMP = '#fff4d6', TAIL = '#d01a10';
const TAU = Math.PI * 2;

/** Collects the parts. `PAINT` takes the colour of each copy. */
class Works {
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly col: number[] = []; private readonly part: number[] = [];
  private move: number = Move.still; private only: number = Only.all;
  on(move: Move, only: Only = Only.all): this { this.move = move; this.only = only; return this; }
  add(geo: THREE.BufferGeometry, color: string, glow = 0): this {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.getAttribute('position'), n = g.getAttribute('normal'), c = new THREE.Color(color);
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.col.push(c.r, c.g, c.b); this.part.push(this.move, this.only, glow, color === PAINT ? 1 : 0); }
    return this;
  }
  /** Open at its ends, unless they are to be seen. */
  rod(a: P3, b: P3, r: number, color: string, sides = 6, end = r, shut = false): this {
    const from = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(from), l = d.length();
    return this.add(new THREE.CylinderGeometry(end, r, l, sides, 1, !shut).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l))).translate(...a), color);
  }
  /** The same on both sides. */
  both(f: (s: 1 | -1) => void): this { f(1); f(-1); return this; }
  box(w: number, h: number, d: number, color: string, [x, y, z]: P3, tip = 0, glow = 0): this { return this.add(new THREE.BoxGeometry(w, h, d).rotateX(tip).translate(x, y, z), color, glow); }
  /** A ring round the axis of a wheel, or a part of one from `from` over `arc` radians, counted from straight ahead, upwards. */
  ring([x, y, z]: P3, r: number, tube: number, color: string, sides = 5, steps = 18, from = 0, arc = TAU, wide = 1): this {
    return this.add(new THREE.TorusGeometry(r, tube, sides, steps, arc).rotateZ(from).rotateY(Math.PI / 2).scale(wide, 1, 1).translate(x, y, z), color);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 4));
    return indexed(g);
  }
}

/** A city bike and a private one in the same mesh: what only one of them has is folded away on the other. */
function bike(): THREE.BufferGeometry {
  const w = new Works(), { front, rear, r, crank, arm, grip, along } = FRAMES.bike;
  for (const [move, c] of [[Move.front, front], [Move.rear, rear]] as const) {
    w.on(move).ring(c, r - 0.019, 0.019, RUBBER, 5, 20).ring(c, r - 0.046, 0.01, STEEL, 3, 16);
    w.rod([-0.045, c[1], c[2]], [0.045, c[1], c[2]], 0.022, STEEL, 8, 0.022, true);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, s = i % 2 ? 0.02 : -0.02; w.rod([s, c[1], c[2]], [0, c[1] + Math.sin(a) * (r - 0.05), c[2] + Math.cos(a) * (r - 0.05)], 0.0022, STEEL, 3); }
  }
  const stays = (tube: number, seat: P3, color: string) => w.both((s) => { w.rod([s * 0.03, crank[1], crank[2]], [s * 0.055, rear[1], rear[2]], tube, color, 5); w.rod([s * 0.02, seat[1], seat[2]], [s * 0.055, rear[1], rear[2]], tube * 0.9, color, 5); });
  // Private: a diamond of thin tubes. City: one thick tube, low enough to step through.
  w.on(Move.still, Only.own).rod([0, 0.7, -0.473], [0, 0.93, -0.402], 0.022, PAINT, 8).rod([0, 0.88, -0.415], [0, 0.82, 0.262], 0.016, PAINT).rod([0, 0.73, -0.46], crank, 0.02, PAINT).rod(crank, [0, 0.87, 0.28], 0.017, PAINT);
  stays(0.011, [0, 0.8, 0.258], PAINT);
  w.on(Move.still, Only.city).rod([0, 0.68, -0.48], [0, 0.93, -0.402], 0.032, PAINT, 8).rod([0, 0.75, -0.452], [0, 0.44, -0.17], 0.036, PAINT, 8, 0.038).rod([0, 0.45, -0.18], crank, 0.038, PAINT, 8, 0.04).rod(crank, [0, 0.82, 0.265], 0.026, PAINT, 8);
  stays(0.017, [0, 0.68, 0.22], PAINT);
  w.ring(rear, r + 0.028, 0.012, CREAM, 4, 14, 0.15, 2.95, 2.6);
  w.both((s) => w.add(new THREE.RingGeometry(0.13, r + 0.02, 10, 1, s > 0 ? 0.1 : Math.PI - 1.95, 1.85).rotateY((s * Math.PI) / 2).translate(s * 0.052, rear[1], rear[2]), PAINT));
  w.on(Move.still).add(new THREE.SphereGeometry(0.078, 10, 6).scale(1, 0.42, 0.95).translate(0, 0.95, 0.355), BLACK).rod([0, 0.95, 0.31], [0, 0.955, 0.17], 0.035, BLACK, 6, 0.018).rod([0, 0.8, 0.258], [0, 0.94, 0.305], 0.013, STEEL);
  w.both((s) => w.rod([s * 0.035, 0.945, 0.35], [s * 0.012, 0.94, 0.2], 0.016, BLACK, 5)).box(0.05, 0.035, 0.02, TAIL, [0, 0.82, 0.3], 0.3, 1);
  // The chain, as two lines, round a wheel that turns.
  w.rod([0.048, crank[1] + 0.085, crank[2]], [0.048, rear[1] + 0.035, rear[2]], 0.005, GREY, 4).rod([0.048, crank[1] - 0.085, crank[2]], [0.048, rear[1] - 0.035, rear[2]], 0.005, GREY, 4);
  w.on(Move.crank).ring([0.048, crank[1], crank[2]], 0.085, 0.007, GREY, 4, 14).rod([-0.07, crank[1], crank[2]], [0.07, crank[1], crank[2]], 0.02, GREY);
  for (const s of [1, -1]) {
    w.on(Move.crank).rod([s * 0.068, crank[1], crank[2]], [s * 0.078, crank[1] + s * arm, crank[2]], 0.011, GREY, 5);
    if (s > 0) w.rod([0.048, crank[1] - 0.085, crank[2]], [0.048, crank[1] + 0.085, crank[2]], 0.008, GREY, 4).rod([0.048, crank[1], crank[2] - 0.085], [0.048, crank[1], crank[2] + 0.085], 0.008, GREY, 4);
    w.on(s > 0 ? Move.right : Move.left).box(0.095, 0.022, 0.085, BLACK, [s * 0.133, crank[1] + s * arm, crank[2]]);
  }
  // What turns with the bar.
  w.on(Move.steer).rod([0, 0.71, -0.47], [0, 1.1, -0.35], 0.014, STEEL, 7).box(0.1, 0.035, 0.05, PAINT, [0, 0.7, -0.473]);
  w.both((s) => w.rod([s * 0.045, 0.71, -0.472], [s * 0.05, front[1], front[2]], 0.015, PAINT, 6, 0.011));
  w.both((s) => {
    const at = (k: number, up = 0): P3 => [s * (grip[0] + along[0] * k), grip[1] + up, grip[2] + along[2] * k];
    w.rod([0, 1.1, -0.352], [s * 0.11, 1.112, -0.362], 0.0115, STEEL, 7).rod([s * 0.11, 1.112, -0.362], [s * 0.185, 1.106, -0.325], 0.0115, STEEL, 7).rod([s * 0.185, 1.106, -0.325], at(-0.065), 0.0115, STEEL, 7);
    w.rod(at(-0.068), at(0.065), 0.0155, BLACK, 8, 0.0155, true).rod(at(0.062), at(0.07), 0.019, BLACK, 8, 0.019, true);
    const [lx, ly, lz] = at(-0.085); w.rod([lx, ly - 0.004, lz], [lx + s * 0.02, ly - 0.02, lz - 0.05], 0.007, STEEL, 4).rod([lx + s * 0.02, ly - 0.02, lz - 0.05], [s * (grip[0] + 0.055), ly - 0.032, lz - 0.018], 0.0055, STEEL, 4);
  });
  w.add(new THREE.SphereGeometry(0.026, 8, 4, 0, TAU, 0, 1.6).translate(-0.13, 1.12, -0.357), STEEL).box(0.05, 0.05, 0.035, GREY, [0, 1.0, -0.415]).box(0.042, 0.042, 0.012, LAMP, [0, 1.0, -0.438], 0, 1);
  w.on(Move.steer, Only.city).ring(front, r + 0.028, 0.012, CREAM, 4, 12, 0.35, 2.3, 2.6).rod([0, 0.93, -0.42], [0, 0.93, -0.5], 0.012, GREY);
  // A basket of thin bars, so that the way ahead is seen through it.
  for (const [y, x, z0, z1] of [[0.88, 0.14, -0.7, -0.46], [0.97, 0.155, -0.715, -0.455], [1.05, 0.165, -0.725, -0.45]]) { w.box(x * 2, 0.012, 0.01, GREY, [0, y, z0]).box(x * 2, 0.012, 0.01, GREY, [0, y, z1]).both((s) => w.box(0.01, 0.012, z1 - z0, GREY, [s * x, y, (z0 + z1) / 2])); }
  for (let i = -2; i <= 2; i++) { w.rod([i * 0.066, 0.88, -0.7], [i * 0.078, 1.05, -0.725], 0.004, GREY, 3).rod([i * 0.066, 0.88, -0.46], [i * 0.078, 1.05, -0.45], 0.004, GREY, 3); if (i < 2) w.both((s) => w.rod([s * 0.14, 0.88, -0.64 + (i + 2) * 0.045], [s * 0.165, 1.05, -0.645 + (i + 2) * 0.047], 0.004, GREY, 3)); }
  w.box(0.28, 0.01, 0.24, GREY, [0, 0.88, -0.58]).box(0.2, 0.075, 0.008, PAINT, [0, 0.97, -0.724], -0.09);
  return w.build();
}

function scooter(): THREE.BufferGeometry {
  const w = new Works(), { front, rear, r, grip } = FRAMES.scooter;
  for (const [move, c] of [[Move.front, front], [Move.rear, rear]] as const) {
    w.on(move).ring(c, r - 0.028, 0.028, RUBBER, 7, 16).add(new THREE.CylinderGeometry(r - 0.04, r - 0.04, 0.042, 12).rotateZ(Math.PI / 2).translate(...c), GREY);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; w.box(0.046, 0.018, 0.018, STEEL, [0, c[1] + Math.sin(a) * 0.05, c[2] + Math.cos(a) * 0.05], a); }
  }
  w.on(Move.still).box(0.17, 0.045, 0.66, PAINT, [0, 0.148, 0.03]).box(0.15, 0.014, 0.6, BLACK, [0, DECK - 0.007, 0.03]).box(0.1, 0.04, 0.14, PAINT, [0, 0.165, -0.35], 0.6).rod([0, 0.15, -0.36], [0, 0.35, -0.505], 0.028, PAINT, 8);
  w.both((s) => w.box(0.018, 0.04, 0.16, GREY, [s * 0.042, 0.13, 0.42])).ring(rear, r + 0.02, 0.01, BLACK, 4, 8, 0.1, 2, 3.6).box(0.06, 0.035, 0.014, TAIL, [0, 0.22, 0.555], 0.35, 1);
  w.on(Move.steer).rod([0, 0.22, -0.522], [0, 1.1, -0.355], 0.026, PAINT, 8, 0.022).box(0.1, 0.03, 0.06, GREY, [0, 0.245, -0.522]);
  w.both((s) => w.rod([s * 0.042, 0.25, -0.522], [s * 0.044, front[1], front[2]], 0.014, GREY, 5)).ring(front, r + 0.02, 0.01, PAINT, 4, 8, 0.4, 2, 3.6);
  w.rod([-0.262, grip[1], grip[2]], [0.262, grip[1], grip[2]], 0.0125, BLACK, 8).box(0.085, 0.05, 0.05, BLACK, [0, 1.118, -0.345]).box(0.055, 0.004, 0.034, '#8fe8c8', [0, 1.1445, -0.342], 0, 0.5);
  w.both((s) => {
    w.rod([s * 0.145, grip[1], grip[2]], [s * 0.266, grip[1], grip[2]], 0.0165, RUBBER, 8, 0.0165, true);
    if (s < 0) w.rod([-0.135, grip[1], grip[2] - 0.004], [-0.13, grip[1] - 0.016, grip[2] - 0.05], 0.006, STEEL, 4).rod([-0.13, grip[1] - 0.016, grip[2] - 0.05], [-0.25, grip[1] - 0.026, grip[2] - 0.06], 0.005, STEEL, 4).add(new THREE.SphereGeometry(0.02, 8, 4, 0, TAU, 0, 1.6).translate(-0.095, 1.135, -0.338), STEEL);
    else w.box(0.028, 0.034, 0.018, '#2fae8c', [0.122, grip[1] - 0.008, grip[2] + 0.02], -0.5); // the thumb's lever for the motor
  });
  w.box(0.05, 0.06, 0.05, PAINT, [0, 1.03, -0.385]).box(0.036, 0.036, 0.012, LAMP, [0, 1.035, -0.414], 0, 1);
  return w.build();
}

/** A row of docks: posts on a plate, and a totem with a wheel on it that belongs to nobody. Its middle is in the origin, the row along x, the bikes ahead. */
function rack(docks: number, pitch: number): THREE.BufferGeometry {
  const w = new Works(), long = docks * pitch;
  w.box(long, 0.03, 0.34, GREY, [0, 0.015, 0]);
  for (let i = 0; i < docks; i++) {
    const x = (i + 0.5 - docks / 2) * pitch;
    w.add(new THREE.CylinderGeometry(0.06, 0.075, 0.66, 8).translate(x, 0.35, 0.05), GREY).add(new THREE.CylinderGeometry(0.066, 0.066, 0.07, 8).translate(x, 0.7, 0.05), '#1f8f86').box(0.03, 0.012, 0.03, '#6dffb0', [x, 0.741, 0.05], 0, 0.8);
    w.both((s) => w.box(0.012, 0.22, 0.16, STEEL, [x + s * 0.035, 0.37, 0.1]));
  }
  const x = -long / 2 - 0.32;
  w.box(0.34, 1.9, 0.09, '#1f8f86', [x, 0.95, 0.02]).box(0.35, 0.08, 0.1, CREAM, [x, 1.72, 0.02]).box(0.22, 0.3, 0.1, '#10343a', [x, 1.2, 0.02]);
  for (const z of [-0.028, 0.068]) w.add(new THREE.TorusGeometry(0.085, 0.014, 4, 16).translate(x, 1.52, z), CREAM);
  return w.build();
}

// ---------- in the shader ----------

const n = (v: number) => v.toFixed(5), v3 = ([x, y, z]: P3) => `vec3(${n(x)},${n(y)},${n(z)})`;
const ABOUT = /* glsl */`vec3 aboutX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }`;
/** `iPose`: how the bar stands, how far the wheels and the cranks have turned, and 1 for a city bike. */
const works = ({ front, rear, head, tilt, crank, arm }: Frame) => /* glsl */`
  attribute vec3 aColor; attribute vec4 aPart; attribute vec4 iPose; attribute vec3 iPaint; varying vec3 vPaint; varying float vGlow;
  ${ABOUT}
  vec3 barred(vec3 v) { vec3 u = vec3(0., ${n(Math.cos(tilt))}, ${n(Math.sin(tilt))}); float c = cos(iPose.x), s = -sin(iPose.x); return v * c + cross(u, v) * s + u * dot(u, v) * (1. - c); }
  void pose(inout vec3 p, inout vec3 m) {
    float move = aPart.x;
    if ((aPart.y > .5 && aPart.y < 1.5 && iPose.w < .5) || (aPart.y > 1.5 && iPose.w > .5)) { p = vec3(0.); return; }
    if (move > 1.5 && move < 3.5) { vec3 c = move < 2.5 ? ${v3(front)} : ${v3(rear)}; p = aboutX(p - c, -iPose.y) + c; m = aboutX(m, -iPose.y); }
    else if (move > 3.5 && move < 4.5) { p = aboutX(p - ${v3(crank)}, -iPose.z) + ${v3(crank)}; m = aboutX(m, -iPose.z); }
    else if (move > 4.5) { float k = move > 5.5 ? ${n(arm)} : ${n(-arm)}; p += vec3(0., (cos(iPose.z) - 1.) * k, -sin(iPose.z) * k); }
    if (move > .5 && move < 2.5) { p = barred(p - ${v3(head)}) + ${v3(head)}; m = barred(m); }
  }`;

/** Lengths of somebody: thigh, shin, upper arm, forearm, and from the hips to the shoulders. */
const BODY = { thigh: 0.45, shin: 0.45, upper: 0.29, fore: 0.27, back: 0.5 };
/** Bones: 0 the trunk, 1 the head, then left and right of the thigh, the shin, the foot, the upper arm and the forearm. Each lies along y from its joint. */
const figure = /* glsl */`
  attribute vec3 aColor; attribute vec4 aPart; attribute vec4 iHip; attribute vec4 iFeet; attribute vec3 iLeft; attribute vec3 iRight; attribute vec3 iCoat; varying vec3 vPaint; varying float vGlow;
  #define iPaint iCoat
  vec3 joint(vec3 a, inout vec3 b, float l1, float l2, vec3 pole) {
    vec3 d = b - a; float l = min(length(d), (l1 + l2) * .998); d = normalize(d); b = a + d * l;
    float t = (l1 * l1 - l2 * l2 + l * l) / (2. * l), h = sqrt(max(0., l1 * l1 - t * t));
    return a + d * t + normalize(pole - d * dot(pole, d)) * h;
  }
  void pose(inout vec3 p, inout vec3 m) {
    float b = aPart.x, s = mod(b, 2.) < .5 ? -1. : 1.;
    vec3 hip = vec3(0., iHip.x, iHip.y), up = vec3(0., cos(iHip.z), -sin(iHip.z)), from = hip, to = hip + up, side = vec3(1., 0., 0.);
    #ifndef SHADOW_ONLY
    if (iHip.w > .5 && (b < 1.5 || b > 7.5)) { p = vec3(0., -9., 0.); return; } // the player's own eyes are in that head
    #endif
    if (b > .5 && b < 1.5) { from = hip + up * ${n(BODY.back)}; to = from + normalize(vec3(0., 1., -.12 - iHip.z * .25)); }
    else if (b > 1.5 && b < 7.5) {
      vec3 h = hip + vec3(s * .085, 0., 0.), foot = s < 0. ? vec3(-.11, iFeet.xy) : vec3(.11, iFeet.zw), ankle = foot + vec3(0., .085, .035);
      vec3 k = joint(h, ankle, ${n(BODY.thigh)}, ${n(BODY.shin)}, vec3(s * .12, .25, -1.));
      if (b < 3.5) { from = h; to = k; } else if (b < 5.5) { from = k; to = ankle; } else { from = ankle; to = ankle + vec3(0., -.35, -1.); }
    } else if (b > 7.5) {
      vec3 a = hip + up * ${n(BODY.back - 0.05)} + vec3(s * .175, 0., 0.), hand = s < 0. ? iLeft : iRight;
      vec3 e = joint(a, hand, ${n(BODY.upper)}, ${n(BODY.fore)}, vec3(s * .75, -1., .25));
      if (b < 9.5) { from = a; to = e; } else { from = e; to = hand; }
    }
    vec3 y = normalize(to - from), z = normalize(cross(side, y)), x = cross(y, z);
    p = from + x * p.x + y * p.y + z * p.z; m = x * m.x + y * m.y + z * m.z;
  }`;

/** Somebody to sit or stand on them, in pieces that lie along their bones, with the front towards -z where the bone stands up. */
function person(): THREE.BufferGeometry {
  const w = new Works(), TROUSERS = '#2b3340', SKIN = '#d9a783', SHOE = '#e8e8e4', at = (b: number) => w.on(b as Move);
  const limb = (b: number, l: number, r: number, end: number, color: string) => at(b).add(new THREE.CapsuleGeometry(r, l, 3, 8).translate(0, l / 2, 0).applyMatrix4(taper(r, end, l)), color);
  // The trunk: hips, waist and shoulders, rounder than a box and cheaper than a person.
  at(0).add(ringed([[-0.1, 0.1, 0.09], [-0.02, 0.155, 0.11], [0.16, 0.14, 0.1], [0.36, 0.185, 0.115], [0.47, 0.175, 0.1], [0.53, 0.07, 0.07]]), PAINT).add(ringed([[0.5, 0.055, 0.055], [0.6, 0.05, 0.05]]), SKIN);
  at(1).add(new THREE.SphereGeometry(0.1, 10, 7).scale(0.92, 1.18, 1.04).translate(0, 0.16, -0.015), SKIN).add(new THREE.SphereGeometry(0.128, 10, 5, 0, TAU, 0, 1.55).scale(0.93, 0.95, 1.15).translate(0, 0.19, 0), '#262a2f').box(0.02, 0.02, 0.17, CREAM, [0.045, 0.302, 0], 0).box(0.02, 0.02, 0.17, CREAM, [-0.045, 0.302, 0], 0).box(0.022, 0.03, 0.03, SKIN, [0, 0.145, -0.118]);
  for (const s of [0, 1]) {
    limb(2 + s, BODY.thigh, 0.078, 0.056, TROUSERS); limb(4 + s, BODY.shin, 0.055, 0.042, TROUSERS);
    at(6 + s).add(new THREE.CapsuleGeometry(0.042, 0.15, 3, 8).scale(1, 1, 0.82).translate(0, 0.065, 0.012), SHOE);
    limb(8 + s, BODY.upper, 0.052, 0.044, PAINT); limb(10 + s, BODY.fore - 0.06, 0.044, 0.034, PAINT);
    at(10 + s).add(new THREE.SphereGeometry(0.042, 8, 5).scale(0.85, 1.15, 0.85).translate(0, BODY.fore - 0.015, 0), SKIN);
  }
  return w.build();
}
/** Thinner towards the far end. */
function taper(r: number, end: number, l: number): THREE.Matrix4 { const k = (r - end) / r / l; return new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(1 - (k * l) / 2, 1, 1 - (k * l) / 2)); }
/** A closed, smooth tube through ovals at some heights: how high, how wide to each side, and how deep. */
function ringed(rings: readonly (readonly [number, number, number])[]): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], N = 10;
  for (const [y, a, b] of rings) for (let i = 0; i < N; i++) { const t = (i / N) * TAU; pos.push(Math.cos(t) * a, y, Math.sin(t) * b); }
  for (let r = 1; r < rings.length; r++) for (let i = 0; i < N; i++) { const a = (r - 1) * N + i, b = (r - 1) * N + ((i + 1) % N); idx.push(a, a + N, b, b, a + N, b + N); }
  for (let i = 1; i < N - 1; i++) { const t = (rings.length - 1) * N; idx.push(0, i, i + 1, t, t + i + 1, t + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** How bright their lamps are: a little by day, so that they look like lamps, and much more in rain, snow and dark. */
export const LIT = { value: 0.25 };
const KINDS = { bike: works(FRAMES.bike), scooter: works(FRAMES.scooter), rider: figure, rack: works(FRAMES.scooter) };
const ROWS = { bike: { iPose: 4, iPaint: 3 }, scooter: { iPose: 4, iPaint: 3 }, rack: { iPose: 4, iPaint: 3 }, rider: { iHip: 4, iFeet: 4, iLeft: 3, iRight: 3, iCoat: 3 } } as const;
type Kind = keyof typeof KINDS;
const shapes: Partial<Record<Kind, THREE.BufferGeometry>> = {}, looks: Partial<Record<Kind, [THREE.Material, THREE.Material]>> = {};
let docks: [number, number] = [6, 0.72];

function look(kind: Kind): [THREE.Material, THREE.Material] {
  const patch = (shadow: boolean) => (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${shadow ? '#define SHADOW_ONLY\n' : ''}${KINDS[kind]}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal, posed = position; pose(posed, objectNormal);')
      .replace('#include <begin_vertex>', shadow ? 'vec3 posed = position, unused = vec3(0., 1., 0.); pose(posed, unused); vec3 transformed = posed;' : 'vec3 transformed = posed; vPaint = aPart.w > .5 ? iPaint : aColor; vGlow = aPart.z;');
    if (shadow) return;
    s.uniforms.uLit = LIT;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPaint; varying float vGlow; uniform float uLit;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vPaint;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat lit = uLit;\n#ifdef airNight\nlit += airNight * 1.2;\n#endif\ntotalEmissiveRadiance += vPaint * vGlow * lit;');
  };
  const seen = new THREE.MeshStandardMaterial({ roughness: kind === 'rider' ? 0.85 : 0.5, metalness: kind === 'rider' ? 0 : 0.1 }), dark = new THREE.MeshDepthMaterial();
  seen.onBeforeCompile = patch(false); seen.customProgramCacheKey = () => `ride-${kind}`;
  dark.onBeforeCompile = patch(true); dark.customProgramCacheKey = () => `ride-${kind}-shadow`;
  return [seen, dark];
}

/** Many of one kind, set out anew every frame: `begin`, `add` for each, `end`. */
export class Herd {
  readonly mesh: THREE.InstancedMesh;
  private readonly rows: THREE.InstancedBufferAttribute[] = [];
  private n = 0;
  constructor(kind: Kind, readonly most: number, at?: typeof docks) {
    if (at) docks = at;
    const base = shapes[kind] ??= { bike, scooter, rider: person, rack: () => rack(...docks) }[kind](), [seen, dark] = looks[kind] ??= look(kind), geo = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'aColor', 'aPart']) geo.setAttribute(name, base.getAttribute(name));
    geo.setIndex(base.index);
    for (const [name, size] of Object.entries(ROWS[kind])) { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); this.rows.push(a); }
    this.mesh = around(new THREE.InstancedMesh(geo, seen, most), 4);
    this.mesh.customDepthMaterial = dark; this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  begin(): void { this.n = 0; }
  /** The place of one, and its numbers, row after row as in `ROWS`. */
  add(at: THREE.Matrix4, ...rows: readonly ArrayLike<number>[]): void {
    if (this.n >= this.most) return;
    this.mesh.setMatrixAt(this.n, at);
    for (let i = 0; i < this.rows.length; i++) this.rows[i].set(rows[i], this.n * this.rows[i].itemSize);
    this.n++;
  }
  end(): void {
    const { mesh, n: count } = this;
    mesh.count = count; mesh.visible = count > 0;
    if (!count) return;
    for (const a of [mesh.instanceMatrix, ...this.rows]) { a.clearUpdateRanges(); a.addUpdateRange(0, count * a.itemSize); a.needsUpdate = true; }
  }
}

// ---------- how they sit ----------

/** The numbers for the shader of somebody in the saddle or on the deck. */
export interface Seat { hip: number[]; feet: number[]; left: number[]; right: number[] }
export const seat = (): Seat => ({ hip: [0, 0, 0, 0], feet: [0, 0, 0, 0], left: [0, 0, 0], right: [0, 0, 0] });
export interface Sits { make: Make; steer: number; crank: number; /** 1 while it stands, with a foot on the ground. */ still: number; /** 0 to 1, leaning on it. */ hard: number; /** A hand up, 0 to 1, and how it goes to and fro. */ wave?: number; wag?: number; /** Only the legs are seen: the rest is the player. */ own?: boolean; jolt?: number }
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function sit(to: Seat, { make, steer, crank, still, hard, wave = 0, wag = 0, own = false, jolt = 0 }: Sits): Seat {
  const f = FRAMES[make], { hip, feet } = to;
  if (make === 'bike') {
    hip[0] = mix(1.0 + hard * 0.015, 0.95, still) + jolt; hip[1] = mix(0.31 - hard * 0.03, 0.2, still); hip[2] = mix(0.3 + hard * 0.16, 0.14, still);
    // On the pedals, the left one half a turn behind; at rest the left foot is on the ground.
    const y = Math.cos(crank) * f.arm, z = Math.sin(crank) * f.arm;
    feet[0] = mix(f.crank[1] - y + 0.012, 0, still); feet[1] = mix(f.crank[2] + z + 0.03, 0.06, still); feet[2] = f.crank[1] + y + 0.012; feet[3] = f.crank[2] - z + 0.03;
  } else {
    hip[0] = mix(1.06 - hard * 0.02, 1.0, still) + jolt; hip[1] = 0.14 + hard * 0.05; hip[2] = 0.1 + hard * 0.12;
    feet[0] = mix(DECK, 0, still); feet[1] = mix(0.24, 0.12, still); feet[2] = DECK; feet[3] = -0.06;
  }
  hip[3] = own ? 1 : 0;
  held(make, steer, -1, to.left); held(make, steer, 1, to.right);
  if (wave > 0) { to.right[0] = mix(to.right[0], 0.4 + wag * 0.1, wave); to.right[1] = mix(to.right[1], hip[0] + 0.78, wave); to.right[2] = mix(to.right[2], hip[1] - 0.3, wave); }
  return to;
}
/** Somebody on their feet, or under a parachute with the hands on its lines. */
export function stand(to: Seat, hanging: number): Seat {
  to.hip[0] = 0.96; to.hip[1] = 0; to.hip[2] = 0.04; to.hip[3] = 0;
  to.feet[0] = to.feet[2] = 0; to.feet[1] = mix(0.02, 0.1, hanging); to.feet[3] = mix(-0.04, -0.12, hanging);
  for (const [h, s] of [[to.left, -1], [to.right, 1]] as const) { h[0] = s * 0.24; h[1] = mix(0.86, 1.9, hanging); h[2] = -0.08; }
  return to;
}

const AXIS = { bike: axis('bike'), scooter: axis('scooter') }, HEAD = { bike: new THREE.Vector3(...FRAMES.bike.head), scooter: new THREE.Vector3(...FRAMES.scooter.head) };
function axis(make: Make): THREE.Vector3 { const { tilt } = FRAMES[make]; return new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt)); }
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Vector3();
/** Where a hand holds the bar, as it stands now. */
export function held(make: Make, steer: number, side: 1 | -1, to: number[]): number[] {
  const { grip } = FRAMES[make];
  V.set(grip[0] * side, grip[1] + 0.02, grip[2]).sub(HEAD[make]).applyAxisAngle(AXIS[make], -steer).add(HEAD[make]);
  to[0] = V.x; to[1] = V.y; to[2] = V.z;
  return to;
}
/** What is fixed to the bar goes here. */
export function turned(make: Make, steer: number, to: THREE.Matrix4): THREE.Matrix4 {
  Q.setFromAxisAngle(AXIS[make], -steer); T.copy(HEAD[make]).applyQuaternion(Q);
  return to.makeRotationFromQuaternion(Q).setPosition(V.copy(HEAD[make]).sub(T));
}
