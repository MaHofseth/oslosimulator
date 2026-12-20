/**
 * The body of another tram's driver, seated, in one skinned mesh: seen from 2 to 4 m in passing, so with a real face and
 * real fingers, but in plain colours and without textures. Frame of the figure: +z is where they look, +x their left, y up
 * from the rail. Every person has the same bones in the same places, so they can change clothes without being bound again.
 */
import * as THREE from 'three';
import { ball, clamp, join, lerp, merge, random, smooth, surface, type Weight } from '../../world/areas/bigdipper/clerkFace';
import { FACES, SCREENS } from '../cab/layout';
import type { Person } from './cast';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Where the figure's frame stands in the cab's, turned round. */
export const PLACE = V(0.02, 0, 0.06);
/** A place in the cab as the figure has it. */
export const seated = (p: THREE.Vector3): THREE.Vector3 => V(PLACE.x - p.x, p.y, PLACE.z - p.z);

/** Bones: the trunk, what moves in the face, the controller, and eight for each arm, the right one first. */
export const BONE = { hips: 0, chest: 1, head: 2, brows: 3, lids: 4, eyes: 5, smile: 6, jaw: 7, lever: 8, arm: [9, 17] } as const;
/** Within an arm: the fingers go in two pairs, each with a knuckle and a middle joint. */
export const UPPER = 0, FORE = 1, HAND = 2, POINT = 3, POINT2 = 4, REST = 5, REST2 = 6, THUMB = 7;
const WAIST = V(0, 1.6, 0.01), NECK = V(0, 2.1, -0.008), CHIN = V(0, 2.122, 0.012);
export const SHOULDER = V(0.178, 2.008, -0.005), UP = 0.285, LOW = 0.262, PALM = 0.088, JOINT = 0.04;
/** The controller, set back a little from where the real one is, to be in reach. */
export const GRIP = seated(V(-0.332, 1.785, -0.5)), HINGE = seated(V(-0.332, 1.665, -0.5));
/** The eyes, for looking at somebody. */
export const EYES = V(0, 2.235, 0.08);

/** Where each bone is at rest, and what it hangs on: the trunk hangs together, while hands and arms are put where they should be. */
export function bones(): { root: THREE.Bone; all: THREE.Bone[] } {
  const all = Array.from({ length: 25 }, () => new THREE.Bone()), root = all[0];
  const hang = (i: number, on: number, at: THREE.Vector3, from = V()) => { all[on].add(all[i]); all[i].position.copy(at).sub(from); };
  hang(BONE.chest, 0, WAIST); hang(BONE.head, BONE.chest, NECK, WAIST); hang(BONE.lever, 0, HINGE);
  for (const b of [BONE.brows, BONE.lids, BONE.eyes, BONE.smile, BONE.jaw]) hang(b, BONE.head, CHIN, NECK);
  BONE.arm.forEach((a, i) => {
    const s = i ? 1 : -1, at = V(s * SHOULDER.x, SHOULDER.y, SHOULDER.z), elbow = at.clone().setY(at.y - UP), wrist = elbow.clone().setY(elbow.y - LOW);
    hang(a + UPPER, 0, at); hang(a + FORE, 0, elbow); hang(a + HAND, 0, wrist);
    const knuckle = V(0, -PALM, 0);
    for (const [k, x] of [[POINT, 0.019], [REST, -0.017]]) { hang(a + k, a + HAND, knuckle.clone().setX(s * x)); hang(a + k + 1, a + k, V(0, -JOINT, 0)); }
    hang(a + THUMB, a + HAND, V(s * 0.03, -0.03, 0.006));
  });
  root.updateMatrixWorld(true);
  return { root, all };
}

const NAVY = '#1f2531', DARK = '#1b2230', TROUSERS = '#1b1f27', GREY = '#c9d0d3', SHIRT = '#e9edf1', TIE = '#4f6977', TIE_DOT = '#a9bcc4', BADGE = '#2f9fb0', MARK = '#f08a24', BLACK = '#141518';
type Paint = THREE.Color | ((s: number, t: number, p: THREE.Vector3, out: THREE.Color) => void);
const hue = (hex: string, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const TURN = Math.PI * 2;

/** Half an outline of the trunk from the hips up: height, half the width, how deep in front, and behind. */
const TRUNK: [number, number, number, number][] = [
  [1.49, 0.185, 0.13, 0.125], [1.56, 0.182, 0.13, 0.118], [1.64, 0.168, 0.12, 0.105], [1.73, 0.168, 0.118, 0.105], [1.83, 0.18, 0.126, 0.115], [1.92, 0.19, 0.122, 0.118], [1.98, 0.186, 0.108, 0.112],
  [2.03, 0.163, 0.088, 0.096], [2.062, 0.114, 0.068, 0.08], [2.085, 0.072, 0.056, 0.066], [2.1, 0.062, 0.054, 0.062],
];

/** Comes in along a line until it is within a fifth of a millimetre of the surface. */
function meet(f: (p: THREE.Vector3) => number, from: THREE.Vector3, dir: THREE.Vector3, far: number, out: THREE.Vector3): void {
  for (let i = 0, t = far; i < 24; i++) { const d = f(out.copy(from).addScaledVector(dir, t)); if (Math.abs(d) < 2e-4) return; t -= d * 0.92; }
}

/** Everything of one person, some 9 000 triangles, in steps of a few milliseconds: they are made while their tram is still far off. */
export function* making(who: Person): Generator<void, THREE.BufferGeometry> {
  const parts: THREE.BufferGeometry[] = [], r = random(Math.round(who.tall * 1000) + who.age * 977 + 13), { woman = false } = who, broad = who.wide, old = smooth(who.age, 40, 65);
  const on = (bone: number): (() => Weight) => () => [bone, bone, 0];
  const skin = hue(who.skin), warm = skin.clone().multiply(new THREE.Color(1.06, 0.8, 0.78)), hairC = hue(who.hair);
  /** A round thing along a line: middle, radius sideways and radius forward at each step. */
  const tube = (rows: number, cols: number, f: (s: number, o: { x: number; y: number; z: number; a: number; b: number }) => void, color: Paint, weight: (p: THREE.Vector3, s: number, t: number) => Weight) => {
    const o = { x: 0, y: 0, z: 0, a: 0, b: 0 };
    parts.push(surface(rows, cols, (s, t, out) => { f(s, o); out.set(o.x + Math.sin(t * TURN) * o.a, o.y, o.z + Math.cos(t * TURN) * o.b); }, { closed: true, color, weight }));
  };
  const solid = (g: THREE.BufferGeometry, color: THREE.Color, bone: number, m?: THREE.Matrix4) => {
    const p = g.index ? g : g, n = p.attributes.position.count;
    if (m) p.applyMatrix4(m);
    p.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    p.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => color.toArray()[i % 3]), 3));
    p.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : bone)), 4));
    p.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    if (!p.index) p.setIndex(Array.from({ length: n }, (_, i) => i));
    parts.push(p);
  };
  const blob = (x: number, y: number, z: number, a: number, b: number, c: number, color: Paint, bone: number, rows = 6, cols = 10) =>
    parts.push(surface(rows, cols, (s, t, out) => { const u = s * Math.PI, v = t * TURN; out.set(x + Math.sin(u) * Math.sin(v) * a, y + Math.cos(u) * b, z + Math.sin(u) * Math.cos(v) * c); }, { closed: true, color, weight: on(bone) }));

  // ---- The trunk and what is worn on it ----
  const belly = Math.max(0, broad - 0.98) * 0.5, trunkW = (p: THREE.Vector3): Weight => [BONE.hips, BONE.chest, smooth(p.y, 1.54, 1.7)];
  const trunk = (y: number, a: number, off: number, out: THREE.Vector3) => {
    let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] < y) i++;
    const p = TRUNK[i - 1], q = TRUNK[i], k = clamp((y - p[0]) / (q[0] - p[0]), 0, 1), at = (j: number) => lerp(p[j], q[j], k), low = 1 - smooth(y, 1.9, 2.06);
    const x = Math.sin(a), z = Math.cos(a), w = at(1) * (1 + (broad - 1) * (0.4 + 0.6 * low)) * (woman ? 0.94 : 1) + off;
    let d = z > 0 ? at(2) + belly * Math.exp(-(((y - 1.64) / 0.12) ** 2)) * z : at(3);
    if (woman && z > 0) d += 0.026 * Math.exp(-(((y - 1.87) / 0.055) ** 2)) * z;
    const n = 2 / 2.5; // a rounded box rather than an ellipse
    return out.set(Math.sign(x) * Math.abs(x) ** n * w, y, Math.sign(z) * Math.abs(z) ** n * (d * lerp(1, broad, 0.5) + off) - 0.004);
  };
  const cloth = hue(NAVY), white = hue(SHIRT), dark = hue(BLACK), bare = who.wear === 'shirt';
  const weave = (base: THREE.Color): Paint => (_s, t, p, c) => { c.copy(base).multiplyScalar(0.84 + 0.16 * smooth(p.y, 1.5, 1.95) + Math.sin(t * 40 + p.y * 30) * 0.02); };
  parts.push(surface(16, 22, (s, t, out) => { trunk(lerp(2.1, 1.49, s), t * TURN, 0, out); }, { closed: true, weight: trunkW, color: weave(white) }));
  /** A sheet that lies on the trunk: between two heights, from one angle round to another, which may differ with the height. */
  const patch = (y0: number, y1: number, a0: (y: number) => number, a1: (y: number) => number, off: number, color: Paint, rows = 2, cols = 12) =>
    parts.push(surface(rows, cols, (s, t, out) => { const y = lerp(y1, y0, s); trunk(y, lerp(a0(y), a1(y), t), off, out); }, { weight: trunkW, color }));
  // The tie: grey blue with small light dots, narrow at the knot and widest low down.
  const half = (y: number) => 0.048 + 0.075 * smooth(2.04 - y, 0, 0.36);
  patch(who.wear === 'closed' ? 1.965 : 1.6, 2.045, (y) => -half(y), half, 0.004, (s, t, _p, c) => { c.set(Math.round(s * 24) % 3 === 0 && Math.round(t * 6) % 3 === (Math.round(s * 8) % 2 ? 1 : 2) ? TIE_DOT : TIE); }, 24, 6);
  blob(0, 2.05, 0.077, 0.0165, 0.019, 0.011, hue(TIE, 0.9), BONE.chest, 5, 8);
  /** A collar folded down: up from the neck, over, and out on to the shoulders. It leaves a gap of `gap` to each side of the middle. */
  const collar = (gap: number, out: number, color: THREE.Color) => parts.push(surface(5, 22, (s, t, o) => {
    const a = lerp(gap, TURN - gap, t), k = Math.max(0, (s - 0.3) / 0.7), tip = Math.max(0, Math.cos(a)) * 0.012; // a little longer in front
    const y = s < 0.3 ? lerp(2.092, 2.13, s / 0.3) : lerp(2.13, 2.062 - tip, k);
    o.set(Math.sin(a) * (0.069 + (0.052 + out) * k ** 1.3), y, Math.cos(a) * (0.067 + (0.024 + out) * k) - 0.006);
  }, { weight: on(BONE.chest), color }));
  // Trousers and belt over the hem of the shirt.
  patch(1.485, 1.585, () => 0, () => TURN, 0.006, hue(TROUSERS), 2, 22); patch(1.568, 1.592, () => 0, () => TURN, 0.008, dark, 1, 22);
  const shut = who.wear === 'closed';
  if (bare) collar(0.16, 0, white);
  else {
    tube(2, 14, (s, o) => { o.x = 0; o.y = lerp(2.126, 2.075, s); o.z = -0.006; o.a = lerp(0.063, 0.076, s); o.b = lerp(0.062, 0.073, s); }, white, on(BONE.chest));
    // Closed up to the top of the chest, or hanging open, further apart towards the hem.
    const edge = (y: number) => (shut ? 0.002 + 0.3 * smooth(y, 1.955, 2.05) : 0.36 + 0.3 * smooth(1.95 - y, 0, 0.42));
    patch(1.492, 2.068, edge, (y) => TURN - edge(y), 0.0095, weave(cloth), 10, 24);
    for (const s of shut ? [1] : [1, -1]) patch(1.5, shut ? 1.955 : 2.03, (y) => s * edge(y) - 0.016, (y) => s * edge(y) + 0.016, 0.0115, dark, 10, 1); // the zip
    collar(shut ? 0.3 : 0.5, 0.013, cloth.clone().multiplyScalar(1.22));
  }
  // On the left of the chest the mark on the jacket, and a badge without a name below it.
  const tag = (w: number, h: number, y: number, a: number, off: number, color: THREE.Color) => solid(new THREE.BoxGeometry(w, h, 0.003), color, BONE.chest, new THREE.Matrix4().makeRotationY(a * 0.72).setPosition(trunk(y, a, off, V())));
  if (!bare) { tag(0.012, 0.018, 1.925, 0.6, 0.0115, hue(MARK)); tag(0.04, 0.007, 1.925, 0.83, 0.0125, hue(GREY)); }
  tag(0.062, 0.018, 1.885, 0.7, bare ? 0.004 : 0.0125, hue('#e7e9e6')); tag(0.056, 0.012, 1.885, 0.7, bare ? 0.0055 : 0.014, hue(BADGE));
  tube(4, 12, (s, o) => { o.x = 0; o.y = lerp(2.2, 2.06, s); o.z = lerp(-0.004, -0.008, s); o.a = lerp(0.049, 0.054, s) * (woman ? 0.9 : lerp(1, broad, 0.8)); o.b = o.a * 1.02; }, skin.clone().multiplyScalar(0.8), (p) => [BONE.chest, BONE.head, smooth(p.y, 2.06, 2.15)]);

  yield;
  // ---- Arms and hands. The right arm is at -x ----
  for (const s of [-1, 1]) {
    const A = BONE.arm[s < 0 ? 0 : 1], x = s * SHOULDER.x, top = SHOULDER.y, elbow = top - UP, wrist = elbow - LOW, k = woman ? 0.9 : lerp(1, broad, 0.6);
    const sleeve = (p: THREE.Vector3): Weight => [A + UPPER, A + FORE, smooth(-p.y, -elbow - 0.045, -elbow + 0.045)];
    const thick = (y: number) => (y > elbow ? lerp(0.047, 0.057, (y - elbow) / UP) : lerp(0.034, 0.047, (y - wrist) / LOW)) * k;
    tube(17, 12, (u, o) => {
      o.y = lerp(top + 0.05, wrist - 0.004, u); o.x = x; o.z = SHOULDER.z; o.a = o.b = o.y > top ? Math.sqrt(Math.max(0, 1 - ((o.y - top) / 0.05) ** 2)) * 0.057 * k : thick(o.y);
    }, (_u, t, p, c) => { c.copy(bare ? (p.y > elbow + 0.08 ? white : skin) : cloth).multiplyScalar((p.y > top - 0.06 ? 1 : 0.94) + Math.sin(p.y * 90 + t * 9) * (bare ? 0.015 : 0.045)); }, sleeve);
    const cuff = (y0: number, y1: number, off: number, color: Paint) => tube(1, 12, (u, o) => { o.y = lerp(y1, y0, u); o.x = x; o.z = SHOULDER.z; o.a = o.b = thick(o.y) + off; }, color, sleeve);
    blob(x, wrist, SHOULDER.z, 0.0315 * k, 0.03, 0.0315 * k, skin, A + FORE, 5, 10); // the wrist, seen when the hand is bent
    if (bare) {
      // A short, wide sleeve with its hem, a dark badge with two light stripes on the outside of it, and a watch on the left.
      tube(7, 12, (u, o) => { o.y = lerp(top + 0.053, elbow + 0.065, u); o.x = x; o.z = SHOULDER.z; o.a = o.b = o.y > top ? Math.sqrt(Math.max(0, 1 - ((o.y - top) / 0.053) ** 2)) * 0.06 * k : thick(o.y) + lerp(0.003, 0.012, u); }, weave(white), sleeve);
      cuff(elbow + 0.065, elbow + 0.083, 0.0135, white.clone().multiplyScalar(0.9));
      const stripe = (y0: number, y1: number, off: number, color: THREE.Color) => parts.push(surface(1, 6, (u, t, o) => { const y = lerp(y1, y0, u), a = s * Math.PI / 2 + lerp(-0.55, 0.55, t), w = thick(y) + off; o.set(x + Math.sin(a) * w, y, SHOULDER.z + Math.cos(a) * w); }, { weight: sleeve, color }));
      stripe(top - 0.155, top - 0.11, 0.0115, cloth); for (const y of [top - 0.145, top - 0.128]) stripe(y, y + 0.007, 0.0125, white);
      cuff(wrist - 0.008, wrist + 0.012, 0.0025, skin);
      if (s > 0) cuff(wrist + 0.016, wrist + 0.036, 0.0035, dark);
    } else {
      cuff(wrist - 0.014, wrist + 0.004, 0.0035, white); // a little of the shirt
      cuff(wrist, wrist + 0.055, 0.0065, cloth.clone().multiplyScalar(1.22)); // turned up
    }
    yield;
    const g = woman ? 0.9 : 1, palmSkin = skin.clone().lerp(hue('#e9b49c'), who.age && skin.r < 0.35 ? 0.35 : 0.08);
    // The palm: flat, wider at the knuckles, lighter inside than on the back.
    tube(7, 12, (u, o) => { o.y = lerp(wrist + 0.015, wrist - PALM - 0.008, u); o.x = x; o.z = SHOULDER.z; o.a = lerp(0.024, 0.041, smooth(u, 0.1, 0.65)) * g * (u > 0.9 ? 0.93 : 1); o.b = lerp(0.02, 0.0145, smooth(u, 0.05, 0.5)) * g * (u > 0.9 ? 0.8 : 1); },
      (_u, t, _p, c) => { c.copy(skin).lerp(palmSkin, Math.max(0, Math.cos(t * TURN))); }, (p) => [A + FORE, A + HAND, smooth(-p.y, -wrist - 0.02, -wrist + 0.012)]);
    for (const [bone, dx, long, rad] of [[POINT, 0.0295, 0.07, 0.0093], [POINT, 0.0095, 0.078, 0.0096], [REST, -0.0105, 0.072, 0.0093], [REST, -0.0295, 0.057, 0.0083]]) {
      const base = wrist - PALM + 0.004, X = x + s * dx * g;
      tube(7, 7, (u, o) => { const l = u * (long + 0.004); o.y = base - l; o.x = X + s * dx * u * 0.12; o.z = SHOULDER.z; const tip = long + 0.004 - l; o.a = o.b = (tip < rad ? Math.sqrt(Math.max(0, 1 - (1 - tip / rad) ** 2)) : 1) * rad * g * (1 - 0.16 * u); },
        (u, t, _p, c) => { c.copy(skin).lerp(palmSkin, Math.max(0, Math.cos(t * TURN))).multiplyScalar(u > 0.82 && Math.cos(t * TURN) < -0.4 ? 1.12 : Math.abs(u - 0.5) < 0.08 ? 0.9 : 1); },
        (p) => { const l = base - p.y; return l < 0.02 ? [A + HAND, A + bone, smooth(l, -0.004, 0.012)] : [A + bone, A + bone + 1, smooth(l, JOINT - 0.006, JOINT + 0.008)]; });
    }
    parts.push(surface(6, 7, (u, t, out) => { // the thumb, out to the side
      const l = u * 0.064, tip = 0.064 - l, rad = (tip < 0.0105 ? Math.sqrt(Math.max(0, 1 - (1 - tip / 0.0105) ** 2)) : 1) * 0.0105 * g, a = t * TURN;
      out.set(Math.sin(a) * rad, -l, Math.cos(a) * rad).applyAxisAngle(Z, s * 0.62); out.x += x + s * 0.026 * g; out.y += wrist - 0.028; out.z += SHOULDER.z + 0.004;
    }, { closed: true, color: skin, weight: on(A + THUMB) }));
  }

  yield;
  // ---- Legs, the controller and the faces of the desk, which hardly move ----
  for (const s of [-1, 1]) {
    tube(8, 10, (u, o) => { o.x = 0; o.y = 0; o.z = 0; o.a = lerp(0.088, 0.062, u) * lerp(1, broad, 0.7); o.b = o.a * 0.92; }, hue(TROUSERS), on(0));
    const thigh = parts.at(-1)!, p = thigh.attributes.position, n = thigh.attributes.normal, w = 11;
    for (let i = 0; i < p.count; i++) { const u = Math.floor(i / w) / 8, b = ((i % w) / 10) * TURN; p.setXYZ(i, s * lerp(0.075, 0.1, u) + p.getX(i), 1.575 + p.getZ(i) * -1, u * 0.44); n.setXYZ(i, Math.sin(b), -Math.cos(b), 0.1); }
    tube(6, 10, (u, o) => { o.x = s * 0.1; o.y = lerp(1.63, 1.03, u); o.z = lerp(0.435, 0.42, u); o.a = o.b = lerp(0.066, 0.045, u) * (u ? 1 : 0.6); }, hue(TROUSERS, 0.9), on(0));
    solid(new THREE.BoxGeometry(0.09, 0.07, 0.26), hue(BLACK), 0, new THREE.Matrix4().makeTranslation(s * 0.1, 0.995, 0.47));
  }
  solid(new THREE.CylinderGeometry(0.0095, 0.0095, 0.1, 8), hue('#aab0b0'), BONE.lever, new THREE.Matrix4().makeTranslation(HINGE.x, HINGE.y + 0.06, HINGE.z));
  solid(new THREE.SphereGeometry(0.024, 10, 8), hue(BLACK), BONE.lever, new THREE.Matrix4().makeTranslation(HINGE.x, HINGE.y + 0.125, HINGE.z));
  const frame = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(PLACE).invert(), plate = (m: THREE.Matrix4, w: number, h: number, hex: string) => solid(new THREE.PlaneGeometry(w, h), hue(hex), 0, frame.clone().multiply(m));
  for (const n of ['centre', 'left', 'right', 'shelf', 'radio', 'desk'] as const) plate(FACES[n].m, FACES[n].w * 0.94, FACES[n].h * 0.94, '#24282b');
  const lift = new THREE.Matrix4().makeTranslation(0, 0, 0.004);
  for (const [k, hex] of [['hmi', '#3f6f93'], ['dial', '#5b6a72'], ['mirror', '#8798a0'], ['times', '#7fa0b4'], ['tetra', '#4b7a5e']] as const) plate(SCREENS[k].m.clone().multiply(lift), SCREENS[k].w, SCREENS[k].h, hex);

  yield;
  // ---- The head. y = 0 is the chin ----
  const size = woman ? 0.975 : 1.035, j = woman ? 0 : 1, full = clamp((broad - 0.95) * 3, 0, 0.6), nose = 0.5 + r() * (woman ? 0.4 : 0.8), eyeY = 0.1085, eyeX = 0.0325, q = V();
  const skull = (p: THREE.Vector3) => join(ball(p, 0, 0.137, -0.016, 0.0735, 0.0885, 0.0935), ball(p, 0, 0.088, 0.021, 0.059 + full * 0.006, 0.0805, 0.0635), 0.03);
  const face = (p: THREE.Vector3): number => {
    q.set(Math.abs(p.x), p.y, p.z);
    let d = skull(q);
    d = join(d, ball(q, 0.025 + j * 0.006, 0.047, 0.022, 0.021 + j * 0.005, 0.027, 0.042), 0.024);
    d = join(d, ball(q, 0, 0.0175, 0.0585, 0.0165 + j * 0.0055, 0.0185, 0.0235), 0.03);
    d = join(d, ball(q, 0.035, 0.066, 0.052, 0.021 + full * 0.01, 0.021 + full * 0.01, 0.02 + full * 0.004), 0.02);
    d = -join(-d, ball(q, 0.034, 0.1105, 0.0915, 0.021, 0.0125, 0.012), 0.016);
    d = join(d, ball(q, 0.026, 0.1315, 0.0675 + j * 0.0025, 0.025, 0.0075, 0.0115), 0.016);
    const Y = clamp((q.y - 0.116) / (0.081 - 0.116), 0, 1); // the bridge of the nose, and its tip
    d = join(d, Math.hypot(q.x, q.y - lerp(0.116, 0.081, Y), q.z - lerp(0.0735, 0.092 + nose * 0.004, Y)) - lerp(0.0055, 0.0075, Y), 0.013);
    d = join(d, ball(q, 0.005, 0.0765, 0.0925 + nose * 0.005, 0.0105 + nose * 0.002, 0.0078, 0.0095), 0.008);
    return join(d, ball(q, 0, 0.0495, 0.077, 0.022, 0.0145, 0.0085), 0.014);
  };
  const dir = V(), mid = V(0, 0.1, 0), away = V(0, 0, 1), from = V();
  const heading = (lon: number, lat: number) => dir.set(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
  const put = (out: THREE.Vector3) => out.multiplyScalar(size).add(CHIN);
  /** A place on the face seen straight from the front, `off` outside the skin. */
  const front = (x: number, y: number, off: number, out: THREE.Vector3) => { meet(face, from.set(x, y, 0), away, 0.13, out); out.z += off; return put(out); };
  const bend = (t: number, k: number) => k * t + (1 - k) * t ** 3;
  // Once round the face: where it is, kept for the beard as well.
  const ROWS = 30, COLS = 34, lons = (t: number) => bend(2 * t - 1, 0.42) * 2.0, lats = (s: number) => lerp(-0.14, s < 0.5 ? 1.05 : -1.36, Math.abs(bend(2 * s - 1, 0.5)));
  const net: THREE.Vector3[] = [];
  const stub = who.beard === 'stubble' ? 0.42 : 0, jawline = (x: number, y: number, z: number) => smooth(0.061 + 0.008 * smooth(0.026 - Math.abs(x), 0, 0.01) - y + Math.max(0, 0.057 - z) * 1.1, 0, 0.012) * (1 - smooth(0.012 - Math.hypot(x * 0.5, (y - 0.0485) * 1.3), 0, 0.004) * smooth(z, 0.05, 0.07));
  parts.push(surface(ROWS, COLS, (s, t, out) => { heading(lons(t), lats(s)); meet(face, mid, dir, 0.17, out); net.push(out.clone()); put(out); }, {
    weight: on(BONE.head), color: (s, t, _p, c) => {
      const p = net[Math.round(s * ROWS) * (COLS + 1) + Math.round(t * COLS)], X = Math.abs(p.x), spot = (x: number, y: number, w: number, h: number) => Math.exp(-(((X - x) / w) ** 2) - ((p.y - y) / h) ** 2) * smooth(p.z, 0.02, 0.05);
      c.copy(skin).lerp(warm, Math.min(1, spot(0.04, 0.072, 0.018, 0.015) * 0.55 + spot(0, 0.079, 0.012, 0.01) * 0.5));
      c.multiplyScalar(1 - 0.3 * spot(eyeX, 0.112, 0.021, 0.011) - 0.12 * spot(0.033, 0.094, 0.015, 0.004) * (1 + old) - 0.22 * spot(0, 0.0345, 0.016, 0.005) - 0.28 * spot(0.0055, 0.0695, 0.007, 0.003) - 0.34 * smooth(0.012 - p.y, 0, 0.03)
        - old * 0.2 * (spot(0.031, 0.061, 0.004, 0.013) + spot(0, 0.157, 0.04, 0.0022) + spot(0, 0.167, 0.034, 0.0022)) - 0.16 * spot(0.0165, 0.077, 0.003, 0.009));
      if (stub) c.lerp(hue(who.hair, 0.8), stub * jawline(p.x, p.y, p.z));
      if (who.style === 'crop' || who.style === 'bald' || who.style === 'ring') c.lerp(hairC, (who.style === 'bald' ? 0.22 : 0.3) * smooth(p.y - 0.168 + Math.max(0, 0.045 - p.z) * 0.55, 0, 0.01));
    },
  }));
  yield;
  /** A shell over the head, `thick` where the mask says so and inside the skin elsewhere. */
  const shell = (rows: number, cols: number, low: number, mask: (lon: number, y: number, z: number) => number, thick: number | ((lon: number, y: number) => number), color: THREE.Color, rough = 0.02) =>
    parts.push(surface(rows, cols, (s, t, out) => {
      const lon = t * TURN - Math.PI; heading(lon, lerp(Math.PI / 2, low, s)); meet(skull, mid, dir, 0.2, out);
      const k = mask(lon, out.y, out.z), h = typeof thick === 'number' ? thick : thick(lon, out.y);
      out.addScaledVector(dir, lerp(-0.01, h + Math.sin(lon * 23 + s * 9) * rough * h, k)); put(out);
    }, { closed: true, weight: on(BONE.head), color: (s, t, _p, c) => { c.copy(color).multiplyScalar(0.92 + 0.1 * Math.sin(t * 67 + Math.sin(s * 14)) * (rough ? 1 : 0)); } }));
  /** Where hair grows: above a line that comes down in front of the ears and lower at the back. */
  const line = (lon: number, high = 0) => { const a = Math.abs(lon); return a < 0.62 ? 0.168 + high + 0.0035 * Math.sin(lon * 4.4 + who.age) : a < 1.2 ? lerp(0.168 + high + 0.0035 * Math.sin(Math.sign(lon) * 2.73 + who.age), 0.1, smooth(a, 0.62, 1.2)) : a < 1.75 ? lerp(0.1, 0.128, smooth(a, 1.3, 1.75)) : lerp(0.128, 0.05, smooth(a, 1.8, 2.3)); };
  const grows = (high = 0) => (lon: number, y: number) => smooth(y - line(lon, high), -0.004, 0.006);
  const scarf = who.hat === 'scarf', cap = who.hat === 'cap', { style } = who;
  if (!scarf) {
    if (style === 'crop') shell(16, 30, -0.5, grows(0.004), 0.005, hairC, 0.1);
    if (style === 'short') shell(18, 32, -0.5, grows(), (lon, y) => 0.0085 + (cap ? 0 : 0.011) * smooth(y, 0.17, 0.215) * (1 + 0.25 * Math.sin(lon * 2 + 0.8)), hairC, 0.08);
    if (style === 'ring' || style === 'bald') shell(10, 30, 0.2, () => 1, 0.0006, skin.clone().lerp(hairC, style === 'bald' ? 0.2 : 0.06), 0);
    if (style === 'ring') shell(16, 30, -0.5, (lon, y) => grows()(lon, y) * (1 - smooth(y, 0.16, 0.172)) * smooth(Math.abs(lon), 1.2, 1.4), 0.008, hairC, 0.08);
    if (style === 'curls') shell(18, 34, -0.75, (lon, y) => smooth(y - line(lon, 0.002) + (Math.abs(lon) > 1.3 ? 0.06 : 0), -0.004, 0.006), (lon, y) => 0.034 + 0.005 * Math.sin(lon * 11) * Math.sin(y * 190), hairC, 0.12);
    if (style === 'tail' || style === 'bun') shell(18, 32, -0.5, grows(-0.002), 0.0085, hairC, 0.06);
    if (style === 'tail') parts.push(surface(10, 9, (s, t, out) => { const a = t * TURN, w = 0.026 * Math.sin(Math.min(1, s * 5 + 0.25) * 1.57) * (1 - 0.72 * s * s); out.set(Math.sin(a) * w, 0.165 + 0.02 * Math.sin(s * 3) - s * 0.2, -0.108 - 0.052 * Math.sin(Math.min(1, s * 1.6) * 1.9) + Math.cos(a) * w * 0.8); put(out); }, { closed: true, color: hairC, weight: (p) => [BONE.head, BONE.chest, smooth(-p.y, -2.24, -2.08) * 0.6] }));
    if (style === 'bun') blob(0, CHIN.y + 0.17, CHIN.z - 0.118, 0.034, 0.032, 0.03, hairC, BONE.head);
    if (style === 'bob') {
      shell(18, 32, -0.5, grows(), 0.012, hairC, 0.05);
      parts.push(surface(9, 26, (s, t, out) => { // down to the jaw at the sides and behind, open in front
        const a = lerp(1.02, TURN - 1.02, t), y = lerp(0.15, 0.018 - 0.012 * Math.cos(a), s), k = Math.sin(s * 2.6) * 0.008;
        out.set(Math.sin(a) * (0.085 + k), y, Math.cos(a) * (0.092 + k) - 0.014); put(out);
      }, { color: (_s, t, _p, c) => { c.copy(hairC).multiplyScalar(0.94 + 0.1 * Math.sin(t * 90)); }, weight: on(BONE.head) }));
      parts.push(surface(9, 26, (s, t, out) => { const a = lerp(1.02, TURN - 1.02, t), y = lerp(0.15, 0.018 - 0.012 * Math.cos(a), s); out.set(Math.sin(a) * 0.08, y, Math.cos(a) * 0.087 - 0.014); put(out); }, { color: hairC.clone().multiplyScalar(0.6), weight: on(BONE.head), flip: true }));
    }
  } else {
    const c = hue(who.hatColour!);
    shell(22, 34, -1.25, (lon, y, z) => 1 - smooth(1 - Math.hypot(lon / 0.93, (y - 0.083) / 0.079), 0, 0.16) * smooth(z, -0.02, 0.01), (lon) => 0.013 + 0.004 * smooth(Math.abs(lon), 1.2, 2.4), c, 0.05);
    tube(8, 20, (s, o) => { o.x = 0; o.y = lerp(2.165, 2.0, s); o.z = lerp(0.006, 0.012, s); o.a = lerp(0.062, 0.135, smooth(s, 0.1, 1)); o.b = lerp(0.066, 0.112, smooth(s, 0, 0.9)); }, (s, t, _p, o) => { o.copy(c).multiplyScalar(0.86 + 0.1 * Math.sin(s * 19 + Math.cos(t * TURN) * 5)); }, (p) => [BONE.chest, BONE.head, smooth(p.y, 2.06, 2.16)]);
  }
  if (cap) {
    shell(8, 26, 0.5, (_l, y) => smooth(y, 0.155, 0.16), 0.017, hue(DARK), 0);
    tube(1, 26, (s, o) => { o.x = 0; o.y = CHIN.y + lerp(0.181, 0.163, s) * size; o.z = CHIN.z - 0.013; o.a = 0.0895 * size; o.b = 0.107 * size; }, hue(NAVY, 1.3), on(BONE.head));
    for (const flip of [false, true]) parts.push(surface(4, 14, (s, t, out) => { const a = lerp(-1.02, 1.02, t), b = s * 0.072 * Math.cos(a * 0.8) ** 0.6; out.set(Math.sin(a) * (0.086 + b * 0.25), 0.166 - s * 0.018 - Math.abs(Math.sin(a)) * 0.01, Math.cos(a) * 0.094 - 0.012 + b); put(out); }, { flip, color: hue(DARK, flip ? 0.6 : 1.1), weight: on(BONE.head) }));
  }
  yield;
  if (who.beard === 'full' || who.beard === 'moustache') {
    const chinC = hairC.clone().lerp(hue('#8f8a86'), old * 0.5);
    if (who.beard === 'full') parts.push(surface(ROWS, COLS, (s, t, out) => {
      const p = net[Math.round(s * ROWS) * (COLS + 1) + Math.round(t * COLS)], k = jawline(p.x, p.y, p.z);
      heading(lons(t), lats(s)); out.copy(p).addScaledVector(dir, lerp(-0.006, 0.009 + 0.007 * smooth(0.03 - p.y, 0, 0.03), k)); put(out);
    }, { weight: on(BONE.head), color: (s, t, _p, c) => { c.copy(chinC).multiplyScalar(0.9 + 0.14 * Math.sin(t * 71 + s * 37)); } }));
    parts.push(surface(3, 12, (s, t, out) => { const x = (t - 0.5) * 0.05; front(x, lerp(0.0655, 0.0555 - Math.abs(x) * 0.2, s), 0.0015 + 0.005 * Math.sin(s * Math.PI) * (1 - (t * 2 - 1) ** 2), out); }, { color: chinC, weight: on(BONE.head) }));
  }
  yield;
  // Ears, unless they are covered.
  if (!scarf && style !== 'bob') for (const s of [-1, 1]) {
    const o = put(V(s * 0.077, 0.096, -0.012));
    parts.push(surface(6, 10, (u, t, out) => { const a = u * Math.PI, b = t * TURN, k = 1 - 0.35 * smooth(Math.cos(a), -0.2, -0.9); out.set(o.x + Math.cos(a * 0.5) * 0, 0, 0); out.set(o.x + Math.sin(a) * Math.sin(b) * 0.0085, o.y + Math.cos(a) * 0.0305, o.z + Math.sin(a) * Math.cos(b) * 0.0175 * k - Math.cos(a) * 0.005); }, { closed: true, color: (_u, t, _p, c) => { c.copy(skin).lerp(warm, 0.35).multiplyScalar(Math.sin(t * TURN) * s > 0.3 ? 0.86 : 1); }, weight: on(BONE.head) }));
  }
  // Eyes: the white, an iris that moves, a lid that comes down over it, and the brow.
  const iris = hue(skin.r > 0.6 && who.age % 3 ? '#4f6f86' : '#3a2416'), lash = hue('#1c1210');
  for (const s of [-1, 1]) {
    const flip = s < 0, X = (t: number) => s * (eyeX + lerp(-0.0145, 0.0155, t)), open = (t: number) => Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.75;
    parts.push(surface(4, 10, (u, t, out) => { const h = open(t); front(X(t), eyeY + lerp(0.0078 * h, -0.0062 * h, u) - 0.001 + t * 0.0015, 0.0012, out); }, { flip, color: (u, _t, _p, c) => { c.set('#e9e4df').multiplyScalar(u < 0.3 ? 0.72 : 1); }, weight: on(BONE.head) }));
    for (const [rad, off, c] of [[0.0064, 0.002, iris], [0.0031, 0.0025, hue('#080606')]] as const) parts.push(surface(1, 12, (u, t, out) => { const a = t * TURN; front(s * (eyeX + 0.0004), eyeY + 0.0005, off, out); out.x += Math.sin(a) * rad * u * size; out.y += Math.cos(a) * rad * u * size; }, { closed: true, flip: true, color: c, weight: on(BONE.eyes) }));
    blob(0, 0, 0, 0.0013, 0.0013, 0.0006, hue('#ffffff', 1.4), BONE.eyes, 3, 5);
    { const g = parts.at(-1)!, o = front(s * eyeX + 0.0022, eyeY + 0.0026, 0.0031, V()); g.translate(o.x, o.y, o.z); }
    parts.push(surface(5, 10, (u, t, out) => { const h = open(t), w = lerp(-0.0165, 0.0175, t); front(s * (eyeX + w), eyeY + lerp(0.0145, 0.0068 * h - 0.0005, u) + t * 0.0014, lerp(0.0002, 0.0034, u), out); }, { flip, color: (u, _t, _p, c) => { if (u > 0.85) c.copy(lash); else c.copy(skin).multiplyScalar(lerp(0.96, 0.78, u)); }, weight: (p) => [BONE.head, BONE.lids, smooth(-p.y, -(CHIN.y + (eyeY + 0.0135) * size), -(CHIN.y + (eyeY + 0.008) * size))] }));
    const brow = hue(who.hair, style === 'bald' || scarf ? 1 : 0.8).lerp(skin, woman ? 0.25 : 0.1);
    parts.push(surface(2, 10, (u, t, out) => { const w = (woman ? 0.0026 : 0.0042) * Math.min(1, t * 5 + 0.4) * (1 - t * 0.6), y = 0.1275 + 0.0055 * Math.sin(Math.min(1, t * 1.3) * 1.8) - 0.012 * Math.max(0, t - 0.55) ** 1.4; front(s * lerp(0.0115, 0.052, t), y + lerp(w, -w, u), 0.0014, out); }, { flip, color: brow, weight: on(BONE.brows) }));
  }
  yield;
  // Mouth: what is behind the lips, the teeth, and the lips. The corners go up in a smile; the lower lip goes with the jaw.
  const lip = skin.clone().multiply(woman ? new THREE.Color(0.95, 0.52, 0.52) : new THREE.Color(0.88, 0.62, 0.6)), wide = woman ? 0.0225 : 0.0245, corner = (x: number, b: number): Weight => [b, BONE.smile, smooth(Math.abs(x), wide * 0.25, wide) * 0.9];
  const strip = (y0: (x: number) => number, y1: (x: number) => number, off: number, color: Paint, bone: number, w = wide, bulge = 0) =>
    parts.push(surface(3, 12, (u, t, out) => { const x = lerp(-w, w, t); front(x, 0.0485 + lerp(y0(x / w), y1(x / w), u), off + bulge * Math.sin(u * Math.PI), out); }, { color, weight: (p) => corner(p.x, bone) }));
  const arch = (k: number) => Math.sqrt(Math.max(0, 1 - k * k));
  strip((k) => 0.002 * arch(k), (k) => -0.0035 * arch(k), 0.0004, hue('#3c1214'), BONE.head); // stretched open by the jaw, below
  strip((k) => 0.0015 * arch(k), (k) => -0.0032 * arch(k), 0.0008, hue('#ece4d8'), BONE.head, wide * 0.8);
  strip((k) => (0.0058 - 0.0012 * Math.exp(-((k * 5) ** 2))) * arch(k) ** 0.8, () => 0, 0.0011, (u, _t, _p, c) => { c.copy(lip).multiplyScalar(u > 0.9 ? 0.45 : 0.92); }, BONE.head, wide, 0.0012);
  strip(() => 0, (k) => -0.0068 * arch(k) ** 0.8, 0.0012, (u, _t, _p, c) => { c.copy(lip).multiplyScalar(u < 0.1 ? 0.45 : 1.06); }, BONE.jaw, wide, 0.0018);
  if (who.glasses) {
    const metal = hue(who.age % 2 ? '#23262a' : '#6b4a35');
    for (const s of [-1, 1]) {
      const o = front(s * 0.034, eyeY - 0.001, 0.0085, V());
      solid(new THREE.TorusGeometry(0.0205, 0.0014, 5, 22).scale(1.08, 0.86, 1), metal, BONE.head, new THREE.Matrix4().makeRotationY(s * 0.14).setPosition(o));
      const a = V(o.x + s * 0.0225, o.y + 0.004, o.z - 0.003), b = put(V(s * 0.079, 0.108, -0.01)), l = a.distanceTo(b);
      solid(new THREE.BoxGeometry(0.002, 0.004, l), metal, BONE.head, new THREE.Matrix4().lookAt(a, b, V(0, 1, 0)).setPosition(a.clone().add(b).multiplyScalar(0.5)));
    }
    const o = front(0, eyeY, 0.004, V()); solid(new THREE.BoxGeometry(0.022, 0.0026, 0.0026), metal, BONE.head, new THREE.Matrix4().makeTranslation(o.x, o.y + 0.002, o.z));
  }
  yield;
  const g = merge(parts);
  g.deleteAttribute('uv');
  return g;
}
const Z = new THREE.Vector3(0, 0, 1);
