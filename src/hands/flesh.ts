/**
 * The skin of a hand: one piece, from the wrist to the nails. It is made once, as the surface round a hand with its fingers apart, where everything that
 * lies close flows together as skin does. After that every bit of it goes with the joint it is nearest to (`Flesh.lay`), whichever way the hand is held.
 * Palm down, fingers along -z, thumb to the left, the wrist in the origin.
 */
import * as THREE from 'three';
import { BENDS, FINGERS, joints, PARTS, ROOT, SIZE, THUMB } from './waves';

const RAD = Math.PI / 180;
/** The hand it is made round: how far each finger is out to the side, and the thumb. Apart, or the fingers would grow together. */
const APART = [17, 5, -8, -22], STRAIGHT = [54, 10, 0, 0, 28];
const STEP = 0.0028, FROM = [-0.104, -0.05, -0.216], TO = [0.09, 0.034, 0.052];

const near = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** To a bone from `a` to `b`, with so much flesh on it at either end. */
function bone(x: number, y: number, z: number, ax: number, ay: number, az: number, ar: number, bx: number, by: number, bz: number, br: number): number {
  const dx = bx - ax, dy = by - ay, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - ar - (br - ar) * t;
}

/** How thick a finger or the thumb is on its way out: metres from its first joint, half its width, how flat it is, and how far it hangs towards the pads. */
type Girth = readonly (readonly [at: number, wide: number, flat: number, hang: number])[];
interface Digit {
  /** Its three joints and its tip, and which way each part points, as the hand lies while it is made. The part before the first joint comes first. */
  joint: THREE.Vector3[]; turn: THREE.Quaternion[];
  /** Metres along it to each of those. */
  along: number[]; girth: Girth; end: number;
  /** Which side the nail is on, as the part sees it: up on a finger, down on the thumb, which bends the other way. */
  nail: 1 | -1;
}
const girthOf = (g: Girth, t: number, out: Float64Array): void => {
  let i = 0; while (i < g.length - 2 && t > g[i + 1][0]) i++;
  const w = smooth(g[i][0], g[i + 1][0], t);
  for (let k = 0; k < 3; k++) out[k] = g[i][k + 1] + (g[i + 1][k + 1] - g[i][k + 1]) * w;
};
const G = new Float64Array(3), V = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0);

/** The way a part of the thumb points, which bends about `flat`. */
function along(from: ArrayLike<number>, a: number, b: number, flat: THREE.Vector3, out: THREE.Quaternion): number {
  Z.set(from[a] - from[b], from[a + 1] - from[b + 1], from[a + 2] - from[b + 2]); const l = Z.length() || 1; Z.divideScalar(l);
  X.copy(flat).addScaledVector(Z, -flat.dot(Z)).normalize(); Y.crossVectors(Z, X);
  out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  return l;
}

const DIGITS: readonly Digit[] = (() => {
  const pose = new Float64Array(SIZE), at = new Float64Array(63);
  APART.forEach((a, i) => { pose[BENDS + i * 4 + 3] = a; }); STRAIGHT.forEach((a, i) => { pose[THUMB + i] = a; });
  joints(pose, at);
  const place = (i: number) => new THREE.Vector3(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]);
  const fingers = FINGERS.map(([, , r, a, b, c], i): Digit => {
    const turn = new THREE.Quaternion().setFromAxisAngle(UP, APART[i] * RAD), all = a + b + c;
    return { joint: [0, 1, 2, 3].map((k) => place(i * 4 + k)), turn: [new THREE.Quaternion(), turn, turn, turn], along: [0, a, a + b, all], nail: 1, end: all - r * 0.8, girth: [
      [-0.016, r * 1.06, 0.95, 0.001], [0.001, r * 1.17, 1, -0.0002], [a * 0.42, r * 1.1, 1, 0.0008], [a * 0.72, r * 1.01, 0.98, 0.0006], [a, r * 1.05, 0.95, -0.0001],
      [a + b * 0.5, r * 0.96, 0.95, 0.0006], [a + b, r * 0.95, 0.9, 0], [a + b + c * 0.45, r * 0.94, 0.88, 0.0004], [all - r * 0.8, r * 0.8, 0.84, 0.0002]] };
  });
  const flat = new THREE.Vector3(at[60], at[61], at[62]), t0 = new THREE.Quaternion(), [a, b, c] = PARTS, all = a + b + c;
  along(at, 48, 51, flat, t0);
  return [...fingers, { joint: [place(16), place(17), place(18), place(19)], turn: [t0, t0, t0, t0], along: [0, a, a + b, all], nail: -1, end: all - 0.0086, girth: [
    [0, 0.0135, 1, 0], [a * 0.5, 0.0148, 1, 0.001], [a, 0.0126, 1, 0], [a + b * 0.5, 0.0107, 0.98, 0.0004], [a + b, 0.0113, 0.92, 0], [a + b + c * 0.42, 0.0113, 0.82, 0.0006], [all - 0.0086, 0.0088, 0.76, 0.0004]] }];
})();
/** The joint the parts of the hand's `i`th digit are measured from. For the thumb that is the root, by the wrist. */
const start = (i: number) => DIGITS[i].joint[0];

/** Where a point is as the digit sees it: across, up, and out along it. */
function seen(i: number, x: number, y: number, z: number): THREE.Vector3 {
  const d = DIGITS[i], o = start(i); V.set(x - o.x, y - o.y, z - o.z).applyQuaternion(Q.copy(d.turn[1]).conjugate()); V.z = -V.z; return V;
}
/** Metres from a finger or the thumb. */
function digit(i: number, x: number, y: number, z: number): number {
  const d = DIGITS[i], p = seen(i, x, y, z), low = d.girth[0][0], t = Math.max(low, Math.min(d.end, p.z));
  girthOf(d.girth, t, G);
  return (Math.hypot(p.x, (p.y + G[2] * d.nail) / G[1], p.z - t) - G[0]) * (0.5 + 0.5 * G[1]);
}
const at = (i: number, t: number) => new THREE.Vector3(0, 0, -t).applyQuaternion(DIGITS[i].turn[1]).add(start(i));
const WEB = [at(4, PARTS[0] * 0.55), at(4, PARTS[0] * 0.95)];
const WRIST = [-0.0125, -0.0045, 0.0045, 0.0125], THICK = [0.0116, 0.0122, 0.0116, 0.0106];

/** Metres from the hand without fingers and thumb. */
function palm(x: number, y: number, z: number): number {
  let d = Infinity;
  for (let i = 0; i < 4; i++) d = near(d, bone(x, y, z, WRIST[i], 0, -0.006, 0.0128, FINGERS[i][0], -0.0006, FINGERS[i][1] + 0.004, THICK[i]), i ? 0.012 : 1e-9);
  d = near(d, bone(x, y, z, 0.0185, -0.0075, -0.014, 0.0118, 0.0255, -0.006, -0.062, 0.0108), 0.014); // the heel, below the little finger
  d = near(d, bone(x, y, z, -0.022, -0.0085, -0.086, 0.0072, 0.022, -0.0085, -0.082, 0.007), 0.012); // the pads below the fingers
  for (const s of [-0.0085, 0.0085]) d = near(d, bone(x, y, z, s, 0.0002, -0.012, 0.0172, s, 0.0002, 0.044, 0.0178), 0.016); // the wrist
  return d;
}
/** The skin between the thumb and the forefinger. */
const web = (x: number, y: number, z: number) => near(bone(x, y, z, WEB[0].x, WEB[0].y, WEB[0].z, 0.009, -0.024, -0.003, -0.056, 0.008), bone(x, y, z, WEB[1].x, WEB[1].y, WEB[1].z, 0.0042, -0.028, -0.002, -0.08, 0.0052), 0.012);
/** Metres from the skin, less than nothing inside it. */
function field(x: number, y: number, z: number): number {
  let fingers = Infinity;
  for (let i = 0; i < 4; i++) { const d = digit(i, x, y, z); fingers = near(fingers, d, i ? 0.0012 + 0.0085 * (1 - smooth(0.008, 0.024, seen(i, x, y, z).z)) : 1e-9); }
  const hand = near(palm(x, y, z), fingers, 0.014);
  return near(near(hand, web(x, y, z), 0.012), digit(4, x, y, z), 0.011);
}
const slope = (x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 => { const e = 0.0006; return out.set(field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)).divideScalar(2 * e); };

/** The skin, and what each bit of it goes with. */
interface Body {
  count: number; index: number[]; pos: Float32Array; nor: Float32Array; col: Float32Array;
  /** For two digits each: which one, which of its joints, how far past it (0 to 1), and how much of the bit goes with it. */
  digit: Uint8Array; joint: Uint8Array; past: Float32Array; share: Float32Array;
  /** Where it is from that joint, and which way it faces, as it would be with that joint straight. */
  off: Float32Array; face: Float32Array;
  /** How much of it goes with the arm. */
  arm: Float32Array;
}

const SKIN = new THREE.Color('#d79f7f'), PALM = new THREE.Color('#e0a88e'), RED = new THREE.Color('#c97f65'), TIP = new THREE.Color('#dc9479'), FOLD = new THREE.Color('#b87559'), NAIL = new THREE.Color('#e8ab99'), EDGE = new THREE.Color('#ecd0c1'), MOON = new THREE.Color('#ecc6b6');
const hill = (v: number, wide: number) => Math.exp(-(v * v) / (wide * wide));

function make(): Body {
  // A grid of distances, then one point in every cell the skin goes through (surface nets), each pulled onto it.
  const n = FROM.map((f, k) => Math.ceil((TO[k] - f) / STEP) + 1), [nx, ny, nz] = n, grid = new Float32Array(nx * ny * nz), cell = new Int32Array(nx * ny * nz).fill(-1);
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k), points: number[] = [], index: number[] = [];
  const COARSE = 4, reach = STEP * COARSE;
  for (let k = 0; k < nz; k += COARSE) for (let j = 0; j < ny; j += COARSE) for (let i = 0; i < nx; i += COARSE) {
    const half = (COARSE - 1) / 2, d = field(FROM[0] + (i + half) * STEP, FROM[1] + (j + half) * STEP, FROM[2] + (k + half) * STEP), far = Math.abs(d) > reach * 1.3; // nothing of the skin in here
    for (let c = k; c < Math.min(nz, k + COARSE); c++) for (let b = j; b < Math.min(ny, j + COARSE); b++) for (let a = i; a < Math.min(nx, i + COARSE); a++) grid[id(a, b, c)] = far ? d : field(FROM[0] + a * STEP, FROM[1] + b * STEP, FROM[2] + c * STEP);
  }
  const N = new THREE.Vector3();
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let e = 0; e < 12; e++) {
      const axis = e >> 2, u = e & 1, v = (e >> 1) & 1, a = axis === 0 ? [0, u, v] : axis === 1 ? [u, 0, v] : [u, v, 0], b = [...a]; b[axis] = 1;
      const da = grid[id(i + a[0], j + a[1], k + a[2])], db = grid[id(i + b[0], j + b[1], k + b[2])];
      if (da < 0 === db < 0) continue;
      const t = da / (da - db); sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; m++;
    }
    if (!m) continue;
    let x = FROM[0] + (i + sx / m) * STEP, y = FROM[1] + (j + sy / m) * STEP, z = FROM[2] + (k + sz / m) * STEP;
    for (let r = 0; r < 3; r++) { const d = field(x, y, z), l = slope(x, y, z, N).lengthSq() || 1; x -= (N.x * d) / l; y -= (N.y * d) / l; z -= (N.z * d) / l; }
    cell[id(i, j, k)] = points.length / 3; points.push(x, y, z);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) for (let axis = 0; axis < 3; axis++) {
    const da = grid[id(i, j, k)] < 0, db = grid[id(i + Number(axis === 0), j + Number(axis === 1), k + Number(axis === 2))] < 0;
    if (da === db) continue;
    const c = axis === 0 ? [[0, -1, -1], [0, 0, -1], [0, 0, 0], [0, -1, 0]] : axis === 1 ? [[-1, 0, -1], [-1, 0, 0], [0, 0, 0], [0, 0, -1]] : [[-1, -1, 0], [0, -1, 0], [0, 0, 0], [-1, 0, 0]];
    const [p, q, r, s] = c.map(([a, b, d]) => cell[id(i + a, j + b, k + d)]);
    if (da) index.push(p, q, r, p, r, s); else index.push(p, r, q, p, s, r);
  }
  const skin = points.length / 3;

  // The nails, a little above the skin and bent like it, tucked into it along the edges.
  const nails: { digit: number; u: number; v: number }[] = [], ACROSS = 8, LONG = 6;
  DIGITS.forEach((d, i) => {
    const first = points.length / 3, long = i === 4 ? 0.0145 : 0.0118 * (FINGERS[i][2] / 0.0093), to = d.along[3] - 0.0009;
    for (let b = 0; b <= LONG; b++) for (let a = 0; a <= ACROSS; a++) {
      const u = (a / ACROSS) * 2 - 1, v = b / LONG, corner = 1 - 0.3 * (1 - v) ** 2 * Math.abs(u) ** 3; // rounder where it grows out
      const t = to - long * (1 - v) * corner - 0.0034 * u * u * v, body = Math.min(t, d.end); girthOf(d.girth, body, G);
      const angle = u * 0.92, edge = Math.max(Math.abs(u) ** 6, (1 - v) ** 8), lift = 0.00055 - 0.0009 * edge, r = G[0] * 0.97 + (v > 0.8 ? 0.0002 : 0);
      const drop = t > d.end ? Math.sqrt(Math.max(0.25, 1 - ((t - d.end) / G[0]) ** 2 * 0.75)) : 1;
      V.set(Math.sin(angle) * (r + lift) * 0.92, d.nail * ((Math.cos(angle) * r * drop) * G[1] - G[2] + lift), -t).applyQuaternion(d.turn[1]).add(start(i));
      points.push(V.x, V.y, V.z); nails.push({ digit: i, u, v });
    }
    for (let b = 0; b < LONG; b++) for (let a = 0; a < ACROSS; a++) {
      const p = first + b * (ACROSS + 1) + a, q = p + 1, r = p + ACROSS + 1, s = r + 1;
      if (d.nail === 1) index.push(p, q, r, q, s, r); else index.push(p, r, q, q, r, s);
    }
  });

  const count = points.length / 3, body: Body = { count, index, pos: new Float32Array(points), nor: new Float32Array(count * 3), col: new Float32Array(count * 3), digit: new Uint8Array(count * 2), joint: new Uint8Array(count * 2), past: new Float32Array(count * 2), share: new Float32Array(count * 2), off: new Float32Array(count * 6), face: new Float32Array(count * 6), arm: new Float32Array(count) };
  const c = new THREE.Color(), dist = [0, 0, 0, 0];
  // Nails face as they are bent.
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(body.pos, 3)); g.setIndex(index); g.computeVertexNormals(); const flat = g.attributes.normal;
  for (let i = 0; i < count; i++) {
    const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2], nail = i >= skin ? nails[i - skin] : undefined;
    if (nail) N.set(flat.getX(i), flat.getY(i), flat.getZ(i)); else slope(x, y, z, N).normalize();
    N.toArray(body.nor, i * 3);

    // What it goes with: the two fingers nearest to it, or a finger and the thumb.
    for (let f = 0; f < 4; f++) dist[f] = digit(f, x, y, z);
    const thumb = nail ? Number(nail.digit === 4) : Math.max(smooth(-0.009, 0.013, Math.min(palm(x, y, z), Math.min(...dist)) - digit(4, x, y, z)), smooth(PARTS[0] * 0.86, PARTS[0] * 1.1, seen(4, x, y, z).z) * Number(digit(4, x, y, z) < 0.003));
    const order = [0, 1, 2, 3].sort((a, b) => dist[a] - dist[b]), one = nail && nail.digit < 4 ? nail.digit : order[0], two = order[1], own = nail ? 1 : Math.min(1, 0.5 + (dist[two] - dist[one]) / 0.012);
    const goes: [number, number][] = thumb > 0.001 ? [[4, thumb], [one, 1 - thumb]] : [[one, own], [two, 1 - own]];
    goes.forEach(([d, share], k) => {
      const { joint, turn, along: far, girth } = DIGITS[d], t = seen(d, x, y, z).z, w = i * 2 + k, first = d === 4 ? 1 : 0;
      let j = first; for (let q = first + 1; q < 3; q++) if (t > (far[q - 1] + far[q]) / 2) j = q;
      girthOf(girth, far[j], G);
      const past = d < 4 && !j ? smooth(-0.012, 0.015, t) : smooth(-G[0] * 0.95, G[0] * 0.95, t - far[j]);
      body.digit[w] = d; body.joint[w] = j; body.past[w] = past; body.share[w] = share;
      const here = blend(turn[d === 4 ? 0 : j], turn[1], past, new THREE.Quaternion()).conjugate();
      new THREE.Vector3(x, y, z).sub(joint[j]).applyQuaternion(here).toArray(body.off, w * 3);
      N.clone().applyQuaternion(here).toArray(body.face, w * 3);
    });
    body.arm[i] = nail ? 0 : smooth(-0.014, 0.02, z);

    // Its colour: paler and pinker in the palm, red over the joints, darker in the folds and where little light gets in.
    if (nail) { c.copy(NAIL).lerp(MOON, 0.8 * hill(nail.v - 0.05, 0.16) * (1 - nail.u * nail.u)).lerp(EDGE, smooth(0.88, 0.96, nail.v)).multiplyScalar(1 - 0.22 * Math.abs(nail.u) ** 5); } else {
      const d = thumb > 0.5 ? 4 : one, { along: far, end, nail: way } = DIGITS[d], p = seen(d, x, y, z).clone(), on = smooth(0.004, 0.018, d === 4 ? p.z - PARTS[0] * 0.75 : p.z), back = Z.copy(N).applyQuaternion(Q.copy(DIGITS[d].turn[1]).conjugate()).y * way;
      c.copy(SKIN).lerp(PALM, smooth(0.1, 0.8, -back));
      for (let j = d === 4 ? 1 : 0; j < 3; j++) { const by = p.z - far[j]; if (back > 0) c.lerp(RED, 0.42 * back * hill(by, j ? 0.0052 : 0.0085) * (j ? on : 0.45)); else if (j) c.lerp(FOLD, 0.5 * Math.min(1, -back * 1.6) * on * hill(by, 0.0026)); }
      if (d < 4 && back < 0) c.lerp(FOLD, 0.4 * -back * hill(p.z - 0.0165, 0.0026)); // where the finger leaves the palm
      c.lerp(TIP, 0.75 * smooth(end - 0.012, end + 0.004, p.z));
      const open = Math.max(0, Math.min(1, field(x + N.x * 0.009, y + N.y * 0.009, z + N.z * 0.009) / 0.009));
      c.multiplyScalar(0.7 + 0.3 * open);
    }
    c.toArray(body.col, i * 3);
  }
  return body;
}
let body: Body | undefined;

/** Between two ways to be turned. A straight mix, put right, is near enough for a joint. */
function blend(a: THREE.Quaternion, b: THREE.Quaternion, w: number, out: THREE.Quaternion): THREE.Quaternion {
  const s = a.dot(b) < 0 ? -w : w, k = 1 - w;
  return out.set(a.x * k + b.x * s, a.y * k + b.y * s, a.z * k + b.z * s, a.w * k + b.w * s).normalize();
}

/** Which way every part of the hand is turned now, and where the joints are: for each finger what is before its first joint and its three parts, and the same for the thumb. */
const TURN = Array.from({ length: 20 }, () => new THREE.Quaternion()), JOINT = new Float64Array(5 * 3 * 3), STRETCH = new Float64Array(5 * 4).fill(1);
const R = new THREE.Quaternion(), ELBOW = new THREE.Quaternion(), ONE = new THREE.Quaternion(), BONE = new Float64Array(12);

/**
 * Puts the skin where the joints are, into `pos` and `nor` from `at` on. `bends` has four angles for each finger, `thumb` the places of the thumb's two
 * joints and its tip, `flat` is square to the plane it bends in, and `reach` is the way down the arm. How many bits there are is `size()`.
 */
export const Flesh = {
  size(): number { return (body ??= make()).count; },
  get index(): readonly number[] { return (body ??= make()).index; },
  get colors(): Float32Array { return (body ??= make()).col; },
  lay(pos: Float32Array, nor: Float32Array, at: number, bends: ArrayLike<number>, thumb: ArrayLike<number>, flat: THREE.Vector3, reach: THREE.Vector3): void {
    const b = (body ??= make());
    for (let i = 0; i < 4; i++) {
      const [x, z] = FINGERS[i], aside = bends[i * 4 + 3] * RAD; let bent = 0, o = i * 9;
      R.setFromAxisAngle(UP, aside); TURN[i * 4].identity();
      V.set(x, 0.001, z);
      for (let k = 0; k < 3; k++) {
        JOINT[o++] = V.x; JOINT[o++] = V.y; JOINT[o++] = V.z;
        bent += bends[i * 4 + k] * RAD;
        const q = TURN[i * 4 + 1 + k].copy(R).multiply(Q.setFromAxisAngle(SIDE, -bent));
        V.add(X.set(0, 0, -FINGERS[i][3 + k]).applyQuaternion(q));
      }
    }
    for (let k = 0; k < 3; k++) { BONE[k] = ROOT[k]; for (let j = 0; j < 3; j++) BONE[3 + j * 3 + k] = thumb[j * 3 + k]; }
    for (let k = 0; k < 3; k++) STRETCH[17 + k] = along(BONE, k * 3, k * 3 + 3, flat, TURN[17 + k]) / PARTS[k];
    for (let k = 0; k < 9; k++) JOINT[36 + k] = BONE[k];
    ELBOW.setFromUnitVectors(Z.set(0, 0, 1), V.copy(reach).normalize());
    for (let i = 0; i < b.count; i++) {
      let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      const out = (at + i) * 3;
      for (let k = 0; k < 2; k++) {
        const w = i * 2 + k, share = b.share[w];
        if (share < 1e-4) continue;
        const d = b.digit[w], j = b.joint[w], from = d * 4 + j, past = b.past[w], q = past <= 0 ? TURN[from] : past >= 1 ? TURN[from + 1] : blend(TURN[from], TURN[from + 1], past, R), o = d * 9 + j * 3, v = w * 3;
        const x = b.off[v], y = b.off[v + 1], z = b.off[v + 2] * (d < 4 ? 1 : STRETCH[from + Number(b.off[v + 2] < 0)]), fx = b.face[v], fy = b.face[v + 1], fz = b.face[v + 2];
        turned(q, x, y, z); px += (T[0] + JOINT[o]) * share; py += (T[1] + JOINT[o + 1]) * share; pz += (T[2] + JOINT[o + 2]) * share;
        turned(q, fx, fy, fz); nx += T[0] * share; ny += T[1] * share; nz += T[2] * share;
      }
      const arm = b.arm[i];
      if (arm > 0) { const q = arm >= 1 ? ELBOW : blend(ONE, ELBOW, arm, R); turned(q, px, py, pz); px = T[0]; py = T[1]; pz = T[2]; turned(q, nx, ny, nz); nx = T[0]; ny = T[1]; nz = T[2]; }
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      pos[out] = px; pos[out + 1] = py; pos[out + 2] = pz; nor[out] = nx / l; nor[out + 1] = ny / l; nor[out + 2] = nz / l;
    }
  },
};
const T = new Float64Array(3);
function turned(q: THREE.Quaternion, x: number, y: number, z: number): void {
  const { x: a, y: b, z: c, w } = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  T[0] = x + w * tx + b * tz - c * ty; T[1] = y + w * ty + c * tx - a * tz; T[2] = z + w * tz + a * ty - b * tx;
}
