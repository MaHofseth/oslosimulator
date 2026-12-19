/** One right hand in a uniform sleeve, closed round whatever it holds. All of it is smooth tubes through rings, in one mesh. */
import * as THREE from 'three';
import { ARM, BENDS, FINGERS, joints, LONG, type Motion } from './waves';

type Ring = [x: number, y: number, z: number, across: number, up: number, color: string];
const SKIN = '#d9a98a', CREASE = '#c08467', TIP = '#e0a084', NAIL = '#e9bda8', CLOTH = '#1c2533', FOLD = '#141b26', BRAID = '#94783c', SHIRT = '#dfe3e6';
/** The skin over a bent joint, and in the fold of a straight one. */
const KNUCKLE = '#d39e80', FOLDED = '#cb9274';
const UP = new THREE.Vector3(0, 1, 0);
const tones = new Map<string, readonly number[]>();
const tone = (color: string) => { let c = tones.get(color); if (!c) tones.set(color, c = new THREE.Color(color).toArray()); return c; };

/** Collects the tubes. The same tubes can be made again in other places, into the same memory, so that a hand can move. */
class Skin {
  private pos = new Float32Array(24000); private nor = new Float32Array(24000); private col = new Float32Array(24000);
  private readonly index: number[] = [];
  private n = 0; private fresh = true;
  /** The rings of the tube being made: x, y, z, across, up, and the colour. */
  private readonly rings = new Float64Array(32 * 8); private m = 0;
  ring(x: number, y: number, z: number, across: number, up: number, color: string): this {
    const { rings } = this, at = this.m++ * 8, c = tone(color);
    rings[at] = x; rings[at + 1] = y; rings[at + 2] = z; rings[at + 3] = across; rings[at + 4] = up; rings[at + 5] = c[0]; rings[at + 6] = c[1]; rings[at + 7] = c[2];
    return this;
  }
  tube(rings: Ring[], sides: number, steps = 2, dark = 0, round = true, side?: THREE.Vector3): this { for (const r of rings) this.ring(...r); return this.join(sides, steps, dark, round, side); }
  /**
   * A tube through the rings given, `steps` from one to the next. `dark` shades where a finger lies against its neighbour: above and below, or, with
   * `side`, to the sides. `round` ends are domes, others flat. `side` is what stays sideways however the tube bends; else that is level.
   */
  join(sides: number, steps = 2, dark = 0, round = true, side?: THREE.Vector3): this {
    const { rings, m, pos, nor, col, index } = this, n = (m - 1) * steps, first = this.n, before = round ? 2 : 0, after = round ? (side ? 3 : 2) : 0, all = before + n + 1 + after;
    for (let row = 0; row < all; row++) {
      const end = row < before ? START[row] : row > before + n ? END[row - before - n - 1] : undefined, size = end ? end[0] : 1, out = end ? end[1] : 0;
      const at = Math.max(0, Math.min(n, row - before)) / steps, i = Math.min(m - 2, Math.floor(at + 1e-6)), w = at - i, a = i * 8, b = a + 8;
      for (let k = 0; k < 3; k++) { // a centripetal spline through the rings
        const p1 = rings[a + k], p2 = rings[b + k], p0 = i ? rings[a - 8 + k] : 2 * p1 - p2, p3 = i < m - 2 ? rings[b + 8 + k] : 2 * p2 - p1;
        if (!k) { D1 = gap(rings, a, b) || 1; D0 = (i && gap(rings, a - 8, a)) || D1; D2 = (i < m - 2 && gap(rings, b, b + 8)) || D1; }
        const t1 = ((p1 - p0) / D0 - (p2 - p0) / (D0 + D1) + (p2 - p1) / D1) * D1, t2 = ((p2 - p1) / D1 - (p3 - p1) / (D1 + D2) + (p3 - p2) / D2) * D1, c2 = 3 * (p2 - p1) - 2 * t1 - t2, c3 = 2 * (p1 - p2) + t1 + t2;
        O.setComponent(k, p1 + w * (t1 + w * (c2 + w * c3))); T.setComponent(k, t1 + w * (2 * c2 + w * 3 * c3));
      }
      T.normalize();
      if (side) S.copy(side).addScaledVector(T, -side.dot(T)).normalize(); else S.crossVectors(UP, T).normalize();
      U.crossVectors(T, S);
      const across = rings[a + 3] + (rings[b + 3] - rings[a + 3]) * w, up = rings[a + 4] + (rings[b + 4] - rings[a + 4]) * w;
      O.addScaledVector(T, out * Math.min(across, up));
      for (let j = 0; j < sides; j++) {
        const angle = (j / sides) * Math.PI * 2, q = Math.cos(angle), y = Math.sin(angle), x = q * across * size, h = y * up * size, shade = 1 - dark * (side ? q : y) ** 4, v = this.n++ * 3;
        // Which way the skin faces: straight out of the ring, and at a round end more and more along the tube.
        const nx = q * up * size, ny = y * across * size, nt = out * Math.min(across, up) * 1.1, l = Math.hypot(nx, ny, nt) || 1;
        for (let k = 0; k < 3; k++) {
          const s = S.getComponent(k), u = U.getComponent(k);
          pos[v + k] = O.getComponent(k) + s * x + u * h; nor[v + k] = (s * nx + u * ny + T.getComponent(k) * nt) / l;
          col[v + k] = (rings[a + 5 + k] + (rings[b + 5 + k] - rings[a + 5 + k]) * w) * shade;
        }
      }
    }
    if (this.fresh) {
      const last = first + (all - 1) * sides;
      for (let k = first; k < last; k += sides) for (let j = 0; j < sides; j++) { const l = (j + 1) % sides; index.push(k + j, k + l, k + sides + j, k + l, k + sides + l, k + sides + j); }
      for (let j = 1; j < sides - 1; j++) index.push(first, first + j + 1, first + j, last, last + j, last + j + 1);
    }
    this.m = 0;
    return this;
  }
  /** From the wrist out along the arm: skin, the edge of a shirt, and cloth with a line of braid, `long` metres of it, as no end of it may be seen. */
  sleeve(from: Readonly<THREE.Vector3>, arm: Readonly<THREE.Vector3>, long = LONG): this {
    for (const part of SLEEVE) {
      for (const [l, r, color] of part) { const d = l === 0.23 ? long : l; this.ring(from.x + arm.x * d, from.y + arm.y * d, from.z + arm.z * d, r * 0.86, r, color); }
      this.join(16, 1, 0, false);
    }
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), size = this.n * 3;
    this.pos = this.pos.slice(0, size); this.nor = this.nor.slice(0, size); this.col = this.col.slice(0, size);
    for (const [name, a] of [['position', this.pos], ['normal', this.nor], ['color', this.col]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, 3));
    g.setIndex(this.index);
    return g;
  }
  /** Makes it all again: the same tubes, in the same order, go where the first ones are. */
  again(): this { this.n = 0; this.fresh = false; return this; }
}
const gap = (r: Float64Array, a: number, b: number) => Math.sqrt(Math.hypot(r[a] - r[b], r[a + 1] - r[b + 1], r[a + 2] - r[b + 2]));
let D0 = 0, D1 = 0, D2 = 0;
const O = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3();
/** The rings of a dome: how wide, and how far out. */
const START = [[0.4, -0.9], [0.8, -0.55]], END = [[0.8, 0.55], [0.4, 0.9], [0.12, 1]];
const SLEEVE: readonly (readonly (readonly [along: number, r: number, color: string])[])[] = [
  [[0, 0.033, SHIRT], [0.016, 0.0335, SHIRT]],
  [[0.01, 0.035, FOLD], [0.0105, 0.039, CLOTH], [0.048, 0.04, CLOTH], [0.05, 0.0375, FOLD], [0.07, 0.041, CLOTH], [0.095, 0.0415, FOLD], [0.12, 0.0445, CLOTH], [0.16, 0.0455, FOLD], [0.23, 0.05, CLOTH]],
  [[0.035, 0.0405, BRAID], [0.039, 0.0406, BRAID]],
];

/** Round the grip of a pistol that points ahead, with the forefinger on the guard. */
export function pistolGrip(): THREE.BufferGeometry {
  const skin = new Skin(), tube = skin.tube.bind(skin);
  const nail = (x: number, y: number, z0: number, z1: number, h: number) => tube([[x + 0.001, y, z0, 0.0008, h * 0.6, NAIL], [x, y, z0 * 0.7 + z1 * 0.3, 0.0012, h, NAIL], [x + 0.001, y, z1, 0.001, h * 0.8, NAIL]], 6, 1, 0, false);
  tube([[0.026, -0.052, 0.104, 0.021, 0.026, SKIN], [0.02, -0.046, 0.08, 0.018, 0.034, SKIN], [0.022, -0.046, 0.045, 0.016, 0.038, SKIN], [0.026, -0.046, 0.016, 0.012, 0.035, CREASE]], 12); // back of the hand
  for (const [y, r, back] of [[-0.043, 0.0098, 0], [-0.0605, 0.0095, -0.001], [-0.0765, 0.0082, -0.005]]) { // three fingers round the front of the grip, which leans
    const z = 0.218 * (y + 0.042);
    tube([[0.03, y, 0.02 + z, r, r, SKIN], [0.029, y, 0.002 + z, r, r, CREASE], [0.018, y, -0.0085 + z, r, r, SKIN], [-0.008, y, -0.0095 + z, r, r, SKIN], [-0.0215, y, 0.001 + z, r, r, CREASE], [-0.0215, y, 0.013 + z + back, r * 0.88, r * 0.9, TIP]], 10, 2, 0.35);
    nail(-0.0213 - r * 0.88, y + 0.001, 0.0185 + z + back, 0.0095 + z + back, r * 0.5);
  }
  tube([[0.028, -0.024, 0.025, 0.009, 0.0105, SKIN], [0.027, -0.014, 0.004, 0.0095, 0.0098, CREASE], [0.022, -0.011, -0.018, 0.0085, 0.009, SKIN], [0.018, -0.015, -0.036, 0.0078, 0.0084, CREASE], [0.008, -0.021, -0.05, 0.0072, 0.008, SKIN], [-0.002, -0.023, -0.053, 0.006, 0.007, TIP]], 10, 2, 0.15); // forefinger, on the guard
  tube([[0.016, -0.056, 0.09, 0.018, 0.026, SKIN], [0.003, -0.044, 0.066, 0.018, 0.029, SKIN], [-0.0135, -0.021, 0.042, 0.0115, 0.017, SKIN], [-0.0215, -0.0085, 0.018, 0.0095, 0.0105, CREASE], [-0.0215, -0.0055, -0.003, 0.009, 0.0098, SKIN], [-0.0205, -0.005, -0.012, 0.0078, 0.0088, TIP]], 10, 2); // thumb, along the frame
  tube([[-0.012, -0.027, 0.045, 0.01, 0.017, SKIN], [0, -0.03, 0.058, 0.012, 0.02, SKIN], [0.014, -0.031, 0.058, 0.013, 0.022, SKIN], [0.025, -0.034, 0.036, 0.011, 0.022, SKIN]], 12, 2); // the web between them, behind the grip
  nail(-0.0292, -0.0015, 0.001, -0.0125, 0.0052);
  // The arm goes out to the right more than down, so that the sleeve leaves the picture at the corner.
  return skin.sleeve(new THREE.Vector3(0.018, -0.052, 0.094), new THREE.Vector3(0.66, -0.14, 0.74)).build();
}

type Bend = readonly [knuckle: number, middle: number, end: number, /** Out to the side, towards the thumb. */ aside?: number]; // degrees
export interface Pose {
  /** From the forefinger to the little one. */
  fingers: readonly [Bend, Bend, Bend, Bend];
  /** The two joints of the thumb and its tip. */
  thumb: readonly [x: number, y: number, z: number][];
  /** Which way the arm goes from the wrist. */
  arm: readonly [x: number, y: number, z: number];
}
/** A hand that keeps still, with every joint bent by as much as the pose says. */
export function hand({ fingers, thumb, arm }: Pose): THREE.BufferGeometry {
  const bends = fingers.flatMap(([k, m, e, aside = 0]) => [k, m, e, aside]), [a, b, c] = thumb;
  const flat = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
  if (flat.lengthSq() < 1e-9) flat.set(0, 1, 0);
  return flesh(new Skin(), bends, thumb.flat(), flat.normalize(), new THREE.Vector3(...arm).normalize()).build();
}
/** A hand whose joints go as a `Motion` says. */
export class Moving {
  private readonly skin = new Skin();
  readonly geometry: THREE.BufferGeometry;
  constructor(m: Motion) { this.geometry = this.lay(m).build(); this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); }
  /** Puts every joint where the motion has it now. */
  shape(m: Motion): void {
    this.skin.again(); this.lay(m);
    for (const name of ['position', 'normal', 'color']) this.geometry.attributes[name].needsUpdate = true;
  }
  private lay({ pose, turn }: Motion): Skin {
    joints(pose, BONES);
    for (let i = 0; i < 9; i++) THUMB[i] = BONES[4 * 4 * 3 + 3 + i];
    FLAT.set(BONES[60], BONES[61], BONES[62]);
    for (let i = 0; i < 16; i++) BENT[i] = pose[BENDS + i];
    // Down the arm, as the hand sees it.
    REACH.set(pose[ARM], pose[ARM + 1], pose[ARM + 2]).normalize().applyQuaternion(I.copy(turn).invert());
    return flesh(this.skin, BENT, THUMB, FLAT, REACH);
  }
}
const BONES = new Float64Array(63), THUMB = new Float64Array(9), BENT = new Float64Array(16), FLAT = new THREE.Vector3(), REACH = new THREE.Vector3(), I = new THREE.Quaternion();

const LEVEL = new THREE.Vector3(-1, 0, 0), N = new THREE.Vector3(), AT = new THREE.Vector3(), WAY = new THREE.Vector3(), SIDE = new THREE.Vector3();
const NAILS = [[0.4, 0.84, 0.46], [0.58, 0.82, 0.56], [0.78, 0.74, 0.42]];
/**
 * A hand lying flat, palm down: the wrist in the origin, the fingers ahead along -z and the thumb to the left. `bends` has four numbers
 * for each finger, `thumb` the places of its two joints and its tip, and `flat` is square to the plane it bends in.
 */
function flesh(skin: Skin, bends: ArrayLike<number>, thumb: ArrayLike<number>, flat: THREE.Vector3, reach: THREE.Vector3): Skin {
  skin.ring(reach.x * 0.03, reach.y * 0.03, reach.z * 0.03, 0.026, 0.021, SKIN).ring(0, 0, 0, 0.0265, 0.0195, SKIN).ring(0, 0.001, -0.03, 0.034, 0.0185, SKIN).ring(0, 0.002, -0.06, 0.039, 0.0165, SKIN).ring(0, 0.001, -0.084, 0.0395, 0.0135, SKIN).ring(0, -0.001, -0.098, 0.035, 0.009, SKIN).join(18, 2, 0, true, LEVEL); // palm
  skin.ring(0.019, -0.008, -0.008, 0.012, 0.011, SKIN).ring(0.026, -0.009, -0.04, 0.0125, 0.012, SKIN).ring(0.027, -0.006, -0.07, 0.01, 0.01, SKIN).join(10, 2, 0, true, LEVEL); // its heel
  for (let i = 0; i < 4; i++) {
    const [x, z, r] = FINGERS[i], turn = (bends[i * 4 + 3] * Math.PI) / 180;
    SIDE.copy(LEVEL).applyAxisAngle(UP, turn); AT.set(x, 0.001, z);
    const ring = (by: number, k: number, color: string, lift = 0) => { N.crossVectors(SIDE, WAY); skin.ring(AT.x + WAY.x * by + N.x * lift, AT.y + WAY.y * by + N.y * lift, AT.z + WAY.z * by + N.z * lift, r * k, r * k, color); };
    WAY.set(0, 0, -1).applyAxisAngle(UP, turn); ring(-0.03, 0.75, SKIN, -0.003); ring(-0.008, 1.08, SKIN); // under the skin of the hand
    let bent = 0;
    for (let k = 0; k < 3; k++) {
      const b = bends[i * 4 + k], l = FINGERS[i][3 + k], sharp = b > 40;
      bent += (b * Math.PI) / 180;
      WAY.set(0, -Math.sin(bent), -Math.cos(bent)).applyAxisAngle(UP, turn);
      if (k === 0) ring(l * 0.22, 1.06, SKIN); else ring(sharp ? 0.004 : 0.003, 1.01 - k * 0.07, SKIN);
      ring(l * 0.5, 0.98 - k * 0.06, SKIN);
      if (k < 2) { ring(l - 0.004, 1 - k * 0.06, SKIN); AT.addScaledVector(WAY, l); ring(0, 1 - k * 0.06, sharp ? KNUCKLE : FOLDED, sharp ? -0.001 : 0); } else { ring(l * 0.72, 0.84, TIP); ring(l - r * 0.6, 0.66, TIP); }
    }
    skin.join(12, 2, 0.3, true, SIDE);
    // The nail lies on the back of the last part.
    const l = FINGERS[i][5]; N.crossVectors(SIDE, WAY);
    for (const [f, off, wide] of NAILS) { const by = 0.0005 - r * off; skin.ring(AT.x + WAY.x * l * f + N.x * by, AT.y + WAY.y * l * f + N.y * by, AT.z + WAY.z * l * f + N.z * by, r * wide, 0.0009, NAIL); }
    skin.join(8, 2, 0, true, SIDE);
  }
  const jx = thumb[0], jy = thumb[1], jz = thumb[2], bx = thumb[3], by = thumb[4], bz = thumb[5], tx = thumb[6], ty = thumb[7], tz = thumb[8], mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const between = (ax: number, ay: number, az: number, cx: number, cy: number, cz: number, t: number, across: number, up: number, color: string) => skin.ring(mix(ax, cx, t), mix(ay, cy, t), mix(az, cz, t), across, up, color);
  skin.ring(-0.006, -0.008, -0.006, 0.013, 0.013, SKIN); between(-0.012, -0.01, -0.012, jx, jy, jz, 0.5, 0.0155, 0.0165, SKIN); skin.ring(jx, jy, jz, 0.0125, 0.0125, SKIN); between(jx, jy, jz, bx, by, bz, 0.55, 0.0105, 0.0105, SKIN);
  skin.ring(bx, by, bz, 0.0108, 0.0108, CREASE); between(bx, by, bz, tx, ty, tz, 0.5, 0.0105, 0.0102, SKIN); between(bx, by, bz, tx, ty, tz, 0.85, 0.0088, 0.0084, TIP).join(12, 3, 0, true, flat);
  skin.ring(-0.02, -0.004, -0.028, 0.008, 0.014, SKIN); between(jx, jy, jz, -0.028, 0, -0.075, 0.5, 0.0075, 0.013, SKIN).ring(-0.026, -0.002, -0.08, 0.007, 0.011, SKIN).join(10, 2, 0, true, LEVEL); // the web between thumb and hand
  return skin.sleeve(WAY.copy(reach).multiplyScalar(0.02), reach);
}
