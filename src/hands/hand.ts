/** One right hand in a uniform sleeve, closed round whatever it holds. All of it is smooth tubes through rings, in one mesh. */
import * as THREE from 'three';

type Ring = [x: number, y: number, z: number, across: number, up: number, color: string];
const SKIN = '#d9a98a', CREASE = '#c08467', TIP = '#e0a084', NAIL = '#e9bda8', CLOTH = '#1c2533', FOLD = '#141b26', BRAID = '#94783c', SHIRT = '#dfe3e6';
/** The skin over a bent joint, and in the fold of a straight one. */
const KNUCKLE = '#d39e80', FOLDED = '#cb9274';
const UP = new THREE.Vector3(0, 1, 0);

/** Collects the tubes. */
class Skin {
  private readonly pos: number[] = []; private readonly col: number[] = []; private readonly index: number[] = [];
  /**
   * `steps` rings from one to the next. `dark` shades where a finger lies against its neighbour: above and below, or, with `side`,
   * to the sides. `round` ends are domes, others flat. `side` is what stays sideways however the tube bends; else that is level.
   */
  tube(rings: Ring[], sides: number, steps = 2, dark = 0, round = true, side?: THREE.Vector3): this {
    const { pos, col, index } = this, p = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3(), c = new THREE.Color(), d = new THREE.Color();
    const curve = new THREE.CatmullRomCurve3(rings.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal'), n = (rings.length - 1) * steps, first = pos.length / 3;
    const along = Array.from({ length: n + 1 }, (_, i) => [i / n, 1, 0]);
    if (round) { along.unshift([0, 0.4, -0.9], [0, 0.8, -0.55]); along.push([1, 0.8, 0.55], [1, 0.4, 0.9]); if (side) along.push([1, 0.12, 1]); }
    for (const [at, size, out] of along) {
      const i = Math.min(rings.length - 2, Math.floor(at * (rings.length - 1) + 1e-6)), w = at * (rings.length - 1) - i, a = rings[i], b = rings[i + 1];
      const across = a[3] + (b[3] - a[3]) * w, up = a[4] + (b[4] - a[4]) * w;
      curve.getPoint(at, p); curve.getTangent(at, t);
      if (side) s.copy(side).addScaledVector(t, -side.dot(t)).normalize(); else s.crossVectors(UP, t).normalize();
      u.crossVectors(t, s);
      p.addScaledVector(t, out * Math.min(across, up)); c.set(a[5]).lerp(d.set(b[5]), w);
      for (let j = 0; j < sides; j++) {
        const q = Math.cos((j / sides) * Math.PI * 2), x = q * across * size, y = Math.sin((j / sides) * Math.PI * 2), h = y * up * size, shade = 1 - dark * (side ? q : y) ** 4;
        pos.push(p.x + s.x * x + u.x * h, p.y + s.y * x + u.y * h, p.z + s.z * x + u.z * h); col.push(c.r * shade, c.g * shade, c.b * shade);
      }
    }
    const last = first + (along.length - 1) * sides;
    for (let k = first; k < last; k += sides) for (let j = 0; j < sides; j++) { const l = (j + 1) % sides; index.push(k + j, k + l, k + sides + j, k + l, k + sides + l, k + sides + j); }
    for (let j = 1; j < sides - 1; j++) index.push(first, first + j + 1, first + j, last, last + j, last + j + 1);
    return this;
  }
  /** From the wrist out along the arm: skin, the edge of a shirt, and cloth with a line of braid. */
  sleeve(from: THREE.Vector3, arm: THREE.Vector3): this {
    const part = (rings: [along: number, r: number, color: string][]) => this.tube(rings.map(([l, r, color]) => [from.x + arm.x * l, from.y + arm.y * l, from.z + arm.z * l, r * 0.86, r, color]), 16, 1, 0, false);
    part([[0, 0.033, SHIRT], [0.016, 0.0335, SHIRT]]);
    part([[0.01, 0.035, FOLD], [0.0105, 0.039, CLOTH], [0.048, 0.04, CLOTH], [0.05, 0.0375, FOLD], [0.07, 0.041, CLOTH], [0.095, 0.0415, FOLD], [0.12, 0.0445, CLOTH], [0.16, 0.0455, FOLD], [0.23, 0.05, CLOTH]]);
    return part([[0.035, 0.0405, BRAID], [0.039, 0.0406, BRAID]]);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.index); g.computeVertexNormals();
    return g;
  }
}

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
/** Where each finger begins, how thick it is, and how long its three parts are. */
const FINGERS: readonly (readonly [x: number, z: number, r: number, number, number, number])[] = [
  [-0.0285, -0.094, 0.0093, 0.042, 0.025, 0.021], [-0.0085, -0.099, 0.0096, 0.047, 0.029, 0.022], [0.0115, -0.094, 0.0091, 0.043, 0.027, 0.021], [0.029, -0.083, 0.008, 0.034, 0.02, 0.019],
];
/**
 * A hand lying flat, palm down: the wrist in the origin, the fingers ahead along -z and the thumb to the left, with every
 * joint bent by as much as the pose says.
 */
export function hand({ fingers, thumb, arm }: Pose): THREE.BufferGeometry {
  const skin = new Skin(), level = new THREE.Vector3(-1, 0, 0), reach = new THREE.Vector3(...arm).normalize();
  skin.tube([[reach.x * 0.03, reach.y * 0.03, reach.z * 0.03, 0.026, 0.021, SKIN], [0, 0, 0, 0.0265, 0.0195, SKIN], [0, 0.001, -0.03, 0.034, 0.0185, SKIN], [0, 0.002, -0.06, 0.039, 0.0165, SKIN], [0, 0.001, -0.084, 0.0395, 0.0135, SKIN], [0, -0.001, -0.098, 0.035, 0.009, SKIN]], 18, 2, 0, true, level); // palm
  skin.tube([[0.019, -0.008, -0.008, 0.012, 0.011, SKIN], [0.026, -0.009, -0.04, 0.0125, 0.012, SKIN], [0.027, -0.006, -0.07, 0.01, 0.01, SKIN]], 10, 2, 0, true, level); // its heel
  FINGERS.forEach(([x, z, r, ...parts], i) => {
    const [knuckle, middle, end, aside = 0] = fingers[i], turn = (aside * Math.PI) / 180, side = level.clone().applyAxisAngle(UP, turn);
    const at = new THREE.Vector3(x, 0.001, z), rings: Ring[] = [], way = new THREE.Vector3();
    const ring = (by: number, k: number, color: string, lift = 0) => { const n = OUT.crossVectors(side, way); rings.push([at.x + way.x * by + n.x * lift, at.y + way.y * by + n.y * lift, at.z + way.z * by + n.z * lift, r * k, r * k, color]); };
    way.set(0, 0, -1).applyAxisAngle(UP, turn); ring(-0.03, 0.75, SKIN, -0.003); ring(-0.008, 1.08, SKIN); // under the skin of the hand
    let bent = 0;
    [knuckle, middle, end].forEach((b, k) => {
      bent += (b * Math.PI) / 180;
      way.set(0, -Math.sin(bent), -Math.cos(bent)).applyAxisAngle(UP, turn);
      const l = parts[k], tip = k === 2, sharp = b > 40;
      if (k === 0) ring(l * 0.22, 1.06, SKIN); else ring(sharp ? 0.004 : 0.003, 1.01 - k * 0.07, SKIN);
      ring(l * 0.5, 0.98 - k * 0.06, SKIN);
      if (!tip) { ring(l - 0.004, 1 - k * 0.06, SKIN); at.addScaledVector(way, l); ring(0, 1 - k * 0.06, sharp ? KNUCKLE : FOLDED, sharp ? -0.001 : 0); } else {
        ring(l * 0.72, 0.84, TIP); ring(l - r * 0.6, 0.66, TIP);
        // The nail lies on the back of the last part.
        const back = OUT.crossVectors(side, way).clone(), nail = ([[0.4, 0.84, 0.46], [0.58, 0.82, 0.56], [0.78, 0.74, 0.42]] as const).map(([f, off, wide]): Ring => { const by = 0.0005 - r * off; return [at.x + way.x * l * f + back.x * by, at.y + way.y * l * f + back.y * by, at.z + way.z * l * f + back.z * by, r * wide, 0.0009, NAIL]; });
        skin.tube(nail, 8, 2, 0, true, side);
      }
    });
    skin.tube(rings, 12, 2, 0.3, true, side);
  });
  const [joint, bend, tip] = thumb, out = new THREE.Vector3(tip[0] - joint[0], tip[1] - joint[1], tip[2] - joint[2]), flat = new THREE.Vector3().crossVectors(new THREE.Vector3(bend[0] - joint[0], bend[1] - joint[1], bend[2] - joint[2]), out);
  if (flat.lengthSq() < 1e-9) flat.set(0, 1, 0);
  flat.normalize();
  const mix = (a: readonly number[], b: readonly number[], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  skin.tube([[-0.006, -0.008, -0.006, 0.013, 0.013, SKIN], [...mix([-0.012, -0.01, -0.012], joint, 0.5), 0.0155, 0.0165, SKIN], [...joint, 0.0125, 0.0125, SKIN], [...mix(joint, bend, 0.55), 0.0105, 0.0105, SKIN], [...bend, 0.0108, 0.0108, CREASE], [...mix(bend, tip, 0.5), 0.0105, 0.0102, SKIN], [...mix(bend, tip, 0.85), 0.0088, 0.0084, TIP]], 12, 3, 0, true, flat);
  skin.tube([[-0.02, -0.004, -0.028, 0.008, 0.014, SKIN], [...mix(joint, [-0.028, 0, -0.075], 0.5), 0.0075, 0.013, SKIN], [-0.026, -0.002, -0.08, 0.007, 0.011, SKIN]], 10, 2, 0, true, level); // the web between thumb and hand
  return skin.sleeve(reach.clone().multiplyScalar(0.02), reach).build();
}
const OUT = new THREE.Vector3();
