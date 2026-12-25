/** All the ways to wave: how each of them goes, which one comes next, and how a hand follows. No graphics here. */
import * as THREE from 'three';

/**
 * A pose is a row of numbers. Where the wrist is, in metres from where the hand rests, as the player sees it; which way the hand is turned (an axis times
 * an angle); how far it nods ahead, turns about its own length, and tilts to the left; the way from the wrist to the elbow; four angles for each finger;
 * and the thumb. Angles are in degrees, but for the axis.
 */
export const AT = 0, FACE = 3, NOD = 6, TURN = 7, TILT = 8, ARM = 9, BENDS = 12, THUMB = 28, SIZE = 33;
export type Row = Float64Array;
/** Metres from the wrist to the elbow, and how much of a sleeve there is, as no end of it may be seen. */
export const ELBOW = 0.27, LONG = 0.62;

/** Where each finger begins, how thick it is, and how long its three parts are. */
export const FINGERS: readonly (readonly [x: number, z: number, r: number, number, number, number])[] = [
  [-0.0285, -0.094, 0.0093, 0.042, 0.025, 0.021], [-0.0085, -0.099, 0.0096, 0.047, 0.029, 0.022], [0.0115, -0.094, 0.0091, 0.043, 0.027, 0.021], [0.029, -0.083, 0.008, 0.034, 0.02, 0.019],
];
/** Where the thumb begins, and how long its three parts are. */
export const ROOT = [-0.014, -0.009, -0.014], PARTS = [0.045, 0.034, 0.0305];
const RAD = Math.PI / 180;
/**
 * Where all joints are in a pose, as the hand sees it: palm down, fingers along -z, thumb to the left. Four places for each finger and four for the
 * thumb, and then what is square to the plane the thumb bends in.
 */
export function joints(p: ArrayLike<number>, out: Float64Array): void {
  let n = 0;
  for (let i = 0; i < 4; i++) {
    const [x, z] = FINGERS[i], b = BENDS + i * 4, aside = p[b + 3] * RAD, s = Math.sin(aside), c = Math.cos(aside);
    let px = x, py = 0.001, pz = z, bent = 0;
    for (let k = 0; ; k++) {
      out[n++] = px; out[n++] = py; out[n++] = pz;
      if (k === 3) break;
      bent += p[b + k] * RAD;
      const l = FINGERS[i][3 + k], flat = Math.cos(bent) * l;
      px -= s * flat; py -= Math.sin(bent) * l; pz -= c * flat;
    }
  }
  const out0 = p[THUMB] * RAD, drop = p[THUMB + 1] * RAD, roll = p[THUMB + 4] * RAD;
  const dx = -Math.sin(out0) * Math.cos(drop), dy = -Math.sin(drop), dz = -Math.cos(out0) * Math.cos(drop); // the bone in the ball of the thumb
  let wx = Math.cos(roll), wy = -Math.sin(roll), wz = 0; // towards what it bends
  const k = wx * dx + wy * dy; wx -= dx * k; wy -= dy * k; wz -= dz * k;
  const l = Math.hypot(wx, wy, wz) || 1; wx /= l; wy /= l; wz /= l;
  let [x, y, z] = ROOT, a = 0;
  for (let i = 0; i < 4; i++) {
    out[n++] = x; out[n++] = y; out[n++] = z;
    if (i === 3) break;
    if (i) a += p[THUMB + 1 + i] * RAD;
    const c = Math.cos(a) * PARTS[i], s = Math.sin(a) * PARTS[i];
    x += dx * c + wx * s; y += dy * c + wy * s; z += dz * c + wz * s;
  }
  out[n++] = dy * wz - dz * wy; out[n++] = dz * wx - dx * wz; out[n++] = dx * wy - dy * wx;
}

// ---------- shapes of the hand ----------

type Finger = readonly [knuckle: number, middle: number, aside?: number];
/** Out from the palm, down from it, how the two joints bend, and towards what: 0 the fingers, 90 the palm. */
type Thumb = readonly [out: number, drop: number, first: number, second: number, roll: number];
/** The last joint of a finger goes with the middle one, as it does in life. */
const shape = (thumb: Thumb, ...fingers: readonly Finger[]): readonly number[] => [...fingers.flatMap(([k, m, aside = 0]) => [k, m, m * 0.6, aside]), ...thumb];
/** On top of the bent fingers: of the first two, and, when those are up, of the third. */
const FOLDED: Thumb = [33, 37, 24, 57, -10], OVER: Thumb = [22, 36, 41, 28, -8];
export const SHAPE = {
  relaxed: shape([38, 16, 14, 16, 40], [16, 24, 3], [20, 28, 0], [25, 32, -2], [30, 34, -5]),
  open: shape([50, 8, 2, 4, 30], [1, 6, 7], [-1, 6, 1], [0, 7, -5], [2, 9, -12]),
  flat: shape([27, 10, 4, 8, 20], [1, 4, 1.5], [0, 4, 0], [0, 4, -0.8], [1, 5, -2.5]),
  spread: shape([64, 0, -6, -8, 20], [-5, 2, 14], [-7, 1, 3], [-6, 2, -8], [-4, 3, -19]),
  cup: shape([28, 16, 12, 14, 40], [12, 15, 1.5], [12, 15, 0], [13, 16, -0.8], [16, 18, -2.5]),
  limp: shape([36, 20, 14, 16, 45], [30, 22, 2], [34, 24, 0], [38, 26, -1.5], [42, 28, -4]),
  lever: shape([44, 24, 20, 22, 35], [40, 44, 2], [42, 46, 0], [44, 48, -1], [46, 50, -3]),
  lifted: shape([44, 24, 22, 24, 35], [-12, 9, 3.5], [-10, 9, -1.5], [46, 52, -1], [48, 54, -3]),
  fist: shape(FOLDED, [80, 101, 0], [80, 102, 0], [78, 102, 0], [76, 98, 0]),
  two: shape(OVER, [1, 5, 0.6], [0, 5, -0.4], [76, 100, 0], [74, 98, 0]),
  v: shape(OVER, [0, 4, 13], [-2, 4, -9], [76, 100, 0], [74, 98, 0]),
  shaka: shape([70, 2, -6, -10, 20], [76, 101, 0], [78, 102, 0], [76, 101, 0], [2, 7, -17]),
  thumb: shape([74, -10, -6, -14, 10], [80, 101, 0], [80, 102, 0], [78, 102, 0], [76, 98, 0]),
  point: shape([21, 34, 11, 38, -3], [0, 5, 0], [72, 99, 0], [75, 101, 0], [74, 98, 0]),
  offer: shape([54, 2, 2, 4, 20], [4, 9, 4], [8, 12, 0.5], [12, 15, -2.5], [16, 18, -7]),
} as const;

/** The way a hand lies whose fingers point along `fingers` and whose palm faces `palm`, as seen by the player. */
export function facing(fingers: readonly [number, number, number], palm: readonly [number, number, number]): THREE.Quaternion {
  const z = new THREE.Vector3(...fingers).normalize().negate(), y = new THREE.Vector3(...palm).negate(); y.addScaledVector(z, -y.dot(z)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
}
type Three = readonly [number, number, number];
/** The same as an axis times an angle. Half a turn or less, so that the way from one to another is never round the back. */
function face(fingers: Three, palm: Three): Three {
  const q = facing(fingers, palm), s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z), a = (2 * Math.atan2(l, q.w * s) * s) / (l || 1);
  return [q.x * a, q.y * a, q.z * a];
}
const FACES = {
  rest: face([-0.3, 0.86, -0.5], [-0.62, -0.42, -0.66]), up: face([-0.05, 1, -0.06], [-0.04, -0.05, -1]), ahead: face([-0.14, 0.12, -1], [-0.12, -1, -0.1]), thumb: face([-0.5, 0.06, -0.9], [-0.9, 0, 0.5]),
  brow: face([-0.74, 0.62, -0.3], [-0.3, -0.4, -0.85]), off: face([-0.12, 0.96, -0.36], [-0.5, -0.35, -0.8]), point: face([-0.3, 0.42, -0.86], [-0.5, -0.8, -0.2]), fist: face([-0.16, 0.08, -1], [-0.3, -0.95, 0]),
  offer: face([-0.72, 0.2, -0.66], [-0.46, 0.8, 0.36]), past: face([0.16, 0.42, -0.88], [-0.6, 0.72, 0.2]),
};
/** Which way the elbow is from the wrist: below when the hand is raised, behind when it reaches ahead. */
const ARMS = { low: [0.36, -0.82, 0.44], up: [0.3, -0.9, 0.3], ahead: [0.42, -0.66, 0.6], brow: [0.62, -0.76, 0.18], across: [0.6, -0.6, 0.55] } as const;

// ---------- the waves ----------

interface Key { t: number; shape?: keyof typeof SHAPE; at?: Three; face?: keyof typeof FACES; arm?: keyof typeof ARMS; nod?: number; turn?: number; tilt?: number }
export interface Gesture {
  name: string;
  /** Seconds. */
  long: number;
  /** The pose at `t` seconds. */
  at(t: number, out: Row): void;
}
const HOME: Key = { t: 0, shape: 'relaxed', at: [0, 0, 0], face: 'rest', arm: 'low', nod: 0, turn: 0, tilt: 0 };
const smooth = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Up from 0 to 1 between a and b, and down again between c and d. */
const between = (t: number, a: number, b: number, c: number, d: number) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
const beat = (t: number, hz: number) => Math.sin(t * hz * Math.PI * 2);

/** From pose to pose without a corner anywhere, and without going further than any of them. It starts and ends at rest; what a key does not say stays as it was. */
function gesture(name: string, long: number, keys: readonly Key[], more?: (t: number, out: Row) => void): Gesture {
  const all = [HOME, ...keys, { ...HOME, t: long }], rows: number[][] = [];
  let now: Key = HOME;
  for (const k of all) {
    now = { ...now, ...k };
    rows.push([...now.at!, ...FACES[now.face!], now.nod!, now.turn!, now.tilt!, ...ARMS[now.arm!], ...SHAPE[now.shape!]]);
  }
  const step = (i: number, c: number) => (rows[i + 1][c] - rows[i][c]) / (all[i + 1].t - all[i].t);
  const slope = rows.map((r, i) => r.map((_, c) => { if (!i || i === rows.length - 1) return 0; const a = step(i - 1, c), b = step(i, c); return a * b > 0 ? (2 * a * b) / (a + b) : 0; }));
  return { name, long, at(t, out) {
    t = Math.max(0, Math.min(long, t));
    let i = 0; while (i < all.length - 2 && t > all[i + 1].t) i++;
    const h = all[i + 1].t - all[i].t, w = (t - all[i].t) / h, a = rows[i], b = rows[i + 1], s = slope[i], e = slope[i + 1], w2 = w * w, w3 = w2 * w;
    for (let c = 0; c < SIZE; c++) out[c] = a[c] * (2 * w3 - 3 * w2 + 1) + s[c] * h * (w3 - 2 * w2 + w) + b[c] * (3 * w2 - 2 * w3) + e[c] * h * (w3 - w2);
    more?.(t, out);
  } };
}
/** Swings the whole forearm about the elbow, in degrees to the left, and the hand goes along. */
function lean(out: Row, degrees: number): void {
  const a = degrees * RAD, c = Math.cos(a), s = Math.sin(a), x = out[ARM], y = out[ARM + 1], l = ELBOW / Math.hypot(x, y, out[ARM + 2]);
  out[ARM] = x * c - y * s; out[ARM + 1] = x * s + y * c;
  out[AT] += (x - out[ARM]) * l; out[AT + 1] += (y - out[ARM + 1]) * l; out[TILT] += degrees;
}
/** Bends the fingers some more: knuckles by `k` degrees, the middle joints by `m` and the last ones by two thirds of that. */
function curl(out: Row, i: number, k: number, m: number): void { const b = BENDS + i * 4; out[b] += k; out[b + 1] += m; out[b + 2] += m * 0.6; }

export const WAVES: readonly Gesture[] = [
  gesture('Big wave', 2.2, [{ t: 0.16, at: [0.012, -0.018, 0.01] }, { t: 0.46, shape: 'open', at: [-0.03, 0.15, -0.01], face: 'up', arm: 'up' }, { t: 1.72 }],
    (t, out) => { const a = between(t, 0.26, 0.5, 1.5, 1.86) * beat(t - 0.36, 1.65); lean(out, a * 17); out[TILT] += a * 13; }),
  gesture('Little finger wave', 2, [{ t: 0.14, at: [0.006, -0.012, 0.006] }, { t: 0.42, shape: 'flat', at: [-0.03, 0.13, -0.01], face: 'up', arm: 'up', tilt: 4 }, { t: 1.58 }],
    (t, out) => { for (let i = 0; i < 4; i++) { const u = t - 0.44 - i * 0.055, c = between(u, 0, 0.08, 1.02, 1.14) * (0.5 - 0.5 * Math.cos(u * 1.8 * Math.PI * 2)); curl(out, i, c * 58, c * 34); } }),
  gesture('Tram driver’s greeting', 1.3, [{ t: 0.1, at: [0.004, -0.01, 0.004] }, { t: 0.38, shape: 'flat', at: [-0.025, 0.12, -0.005], face: 'up', arm: 'up', nod: -9 }, { t: 0.56, nod: 17 }, { t: 0.74, nod: -3 }, { t: 0.92, nod: 1 }]),
  gesture('Two fingers off the controller', 1.35, [{ t: 0.3, shape: 'lever', at: [-0.05, 0.075, -0.05], face: 'ahead', arm: 'ahead', nod: 6 }, { t: 0.52, shape: 'lifted', at: [-0.05, 0.088, -0.05], nod: -8 }, { t: 0.86 }, { t: 1.04, shape: 'lever', at: [-0.045, 0.07, -0.045], nod: 4 }]),
  gesture('Two-finger salute', 1.7, [{ t: 0.12, at: [0.008, -0.014, 0.008] }, { t: 0.5, shape: 'two', at: [-0.1, 0.2, 0.07], face: 'brow', arm: 'brow' }, { t: 0.72, at: [-0.106, 0.205, 0.075] }, { t: 0.9, at: [-0.03, 0.185, -0.05], face: 'off', arm: 'up', nod: 12 }, { t: 1.02, nod: 4 }, { t: 1.24 }]),
  gesture('Thumbs up', 1.7, [{ t: 0.12, shape: 'fist', at: [0.006, -0.014, 0.012] }, { t: 0.4, shape: 'thumb', at: [-0.055, 0.1, -0.045], face: 'thumb', arm: 'ahead', tilt: 3 }, { t: 0.52, at: [-0.052, 0.085, -0.04], tilt: -2 }, { t: 0.68, at: [-0.055, 0.1, -0.05], tilt: 2 }, { t: 0.82, at: [-0.053, 0.094, -0.045], tilt: 0 }, { t: 1.28 }]),
  gesture('V sign', 1.7, [{ t: 0.12, at: [0.006, -0.014, 0.006] }, { t: 0.42, shape: 'v', at: [-0.03, 0.13, -0.02], face: 'up', arm: 'up', tilt: 6 }, { t: 0.66, tilt: -5 }, { t: 0.9, tilt: 3 }, { t: 1.26, tilt: 2 }]),
  gesture('Shaka', 1.9, [{ t: 0.12, shape: 'fist', at: [0.006, -0.012, 0.006] }, { t: 0.42, shape: 'shaka', at: [-0.03, 0.12, -0.02], face: 'up', arm: 'up' }, { t: 1.5 }],
    (t, out) => { const a = between(t, 0.38, 0.5, 1.26, 1.5); out[TURN] += a * 24 * beat(t - 0.42, 3.1); out[TILT] += a * 6 * beat(t - 0.5, 3.1); }),
  gesture('Royal wave', 2.5, [{ t: 0.16, at: [0.004, -0.01, 0.004] }, { t: 0.55, shape: 'cup', at: [-0.025, 0.14, -0.005], face: 'up', arm: 'up', tilt: 3 }, { t: 2.02 }],
    (t, out) => { const a = between(t, 0.45, 0.75, 1.8, 2.1) * beat(t - 0.55, 1.25); out[TURN] += a * 33; lean(out, a * 2.5); }),
  gesture('Eager wave', 1.6, [{ t: 0.08, at: [0.01, -0.012, 0.01] }, { t: 0.3, shape: 'spread', at: [-0.035, 0.165, -0.01], face: 'up', arm: 'up' }, { t: 1.22 }],
    (t, out) => { const a = between(t, 0.2, 0.34, 1.06, 1.3) * beat(t - 0.26, 4.1); lean(out, a * 8); out[TILT] += a * 12; out[AT + 1] += 0.004 * Math.abs(a); }),
  gesture('Lazy wave', 2.5, [{ t: 0.5, shape: 'limp', at: [-0.02, 0.085, -0.005], face: 'up', arm: 'up', nod: 16, tilt: -5 }, { t: 2 }],
    (t, out) => { const on = between(t, 0.35, 0.7, 1.75, 2.1), a = on * beat(t - 0.55, 1.05); out[NOD] -= 22 * a; for (let i = 0; i < 4; i++) { const b = on * beat(t - 0.7 - i * 0.03, 1.05); curl(out, i, -16 * b, -8 * b); } }),
  gesture('You there!', 1.6, [{ t: 0.22, shape: 'fist', at: [0.016, 0.03, 0.04], arm: 'ahead' }, { t: 0.46, shape: 'point', at: [-0.07, 0.105, -0.07], face: 'point', nod: -3 }, { t: 0.6, at: [-0.064, 0.1, -0.05], nod: -8 }, { t: 0.76, at: [-0.072, 0.106, -0.076], nod: 4 }, { t: 0.92, at: [-0.068, 0.103, -0.064], nod: 0 }, { t: 1.2 }]),
  gesture('Fist bump', 1.9, [{ t: 0.28, shape: 'fist', at: [0.016, 0.04, 0.045], face: 'fist', arm: 'ahead' }, { t: 0.5, at: [-0.085, 0.1, -0.13], nod: -4 }, { t: 0.6, at: [-0.08, 0.1, -0.11] }, { t: 0.74, at: [-0.076, 0.104, -0.1] }, { t: 0.98, shape: 'spread', at: [-0.05, 0.135, -0.05], face: 'up', arm: 'up', nod: -8 }, { t: 1.42, at: [-0.045, 0.145, -0.04], nod: -4 }],
    (t, out) => { const a = between(t, 0.8, 0.98, 1.25, 1.45); for (let i = 0; i < 4; i++) curl(out, i, a * 7 * beat(t - i * 0.06, 3.4), a * 4 * beat(t - i * 0.06, 3.4)); }),
  gesture('High five', 1.4, [{ t: 0.3, shape: 'open', at: [0.02, 0.13, 0.055], face: 'up', arm: 'up', nod: -16 }, { t: 0.5, at: [-0.05, 0.155, -0.1], nod: 7 }, { t: 0.62, at: [-0.044, 0.15, -0.075], nod: -2 }, { t: 0.86 }]),
  gesture('Jazz hand', 1.7, [{ t: 0.1, shape: 'fist', at: [0.006, -0.012, 0.006] }, { t: 0.36, shape: 'spread', at: [-0.03, 0.14, -0.015], face: 'up', arm: 'up' }, { t: 1.32 }],
    (t, out) => { const a = between(t, 0.3, 0.46, 1.12, 1.4); out[TURN] += a * 34 * beat(t - 0.34, 4); for (let i = 0; i < 4; i++) curl(out, i, a * 4 * beat(t - i * 0.05, 4.2), 0); }),
  gesture('After you', 2, [{ t: 0.44, shape: 'offer', at: [-0.1, 0.09, -0.03], face: 'offer', arm: 'across' }, { t: 0.6, at: [-0.108, 0.094, -0.03] }, { t: 1.08, at: [0.01, 0.105, -0.07], face: 'past', arm: 'ahead' }, { t: 1.46, at: [0.018, 0.1, -0.072] }]),
];

/** Which wave comes next. */
export class Waves {
  /** The one that was picked, or nothing for another one each time. */
  chosen?: number;
  /** The one that goes on now, or the last one. */
  now = -1;
  /** Seconds into it. */
  t = Infinity;
  private bag: number[] = [];
  constructor(private readonly random: () => number = Math.random) {}

  get busy(): boolean { return this.now >= 0 && this.t < WAVES[this.now].long; }
  /** Seconds until it is over. */
  get left(): number { return this.busy ? WAVES[this.now].long - this.t : 0; }
  get name(): string { return this.chosen === undefined ? 'A different wave each time' : WAVES[this.chosen].name; }
  /** Starts the picked one, or one that has not been seen for longest: all of them come round before any comes back, and never one twice in a row. */
  start(): void {
    if (this.chosen !== undefined) this.now = this.chosen; else {
      if (!this.bag.length) this.bag = WAVES.map((_, i) => i);
      const free = this.bag.filter((i) => i !== this.now), next = (free.length ? free : WAVES.map((_, i) => i).filter((i) => i !== this.now))[Math.floor(this.random() * 0.9999 * (free.length || WAVES.length - 1))];
      this.bag = this.bag.filter((i) => i !== next); this.now = next;
    }
    this.t = 0;
  }
  /** To the next or the one before, with a different one each time after the last. Says whether there is something to show. */
  turn(by: number): boolean {
    const n = WAVES.length + 1, i = (((this.chosen ?? WAVES.length) + by) % n + n) % n;
    this.chosen = i === WAVES.length ? undefined : i;
    if (this.chosen === undefined) return false;
    this.now = this.chosen; this.t = 0;
    return true;
  }
  /** Keeps to the one that goes on now. */
  keep(): void { if (this.now >= 0) this.chosen = this.now; }
  step(dt: number): void { this.t += dt; }
}

const REST: Row = (() => { const r = new Float64Array(SIZE); WAVES[0].at(0, r); return r; })();
/** How fast each number follows, and how much it swings past: the hand first, then the fingers, the little one last. */
const SPEED = Float64Array.from({ length: SIZE }, (_, c) => (c >= FACE && c < NOD ? 30 : c < BENDS ? 42 : c < THUMB ? 34 - Math.floor((c - BENDS) / 4) * 3 : 36)), DAMP = Float64Array.from({ length: SIZE }, (_, c) => (c < BENDS ? 0.9 : 0.66));
const FINE = 1 / 120; // of a second

/** A hand with some weight to it: it follows a wave instead of jumping from one to the next, and the fingers trail behind. */
export class Motion {
  readonly pose: Row = REST.slice();
  /** Which way the hand is turned, all in all, and where the wrist is. */
  readonly turn = new THREE.Quaternion();
  readonly at = new THREE.Vector3();
  private readonly v = new Float64Array(SIZE); private readonly aim: Row = REST.slice();
  private time = 0; private left = 0;
  constructor() { this.settle(); }

  step(dt: number, waves: Waves): void {
    const { pose, v, aim } = this;
    if (waves.busy) WAVES[waves.now].at(waves.t, aim); else aim.set(REST);
    this.time += dt;
    for (let i = 0; i < 4; i++) curl(aim, i, Math.sin(this.time * 0.9 + i * 0.7) * 1.6, Math.sin(this.time * 0.7 + i) * 1.8); // never quite still
    // The thumb keeps out of the way while the forefinger closes or opens, and lies down on it afterwards.
    const busy = Math.min(1, Math.abs(aim[BENDS + 1] - pose[BENDS + 1]) / 40, pose[BENDS + 1] / 40);
    aim[THUMB] += (58 - aim[THUMB]) * busy; for (let c = THUMB + 1; c < THUMB + 4; c++) aim[c] *= 1 - busy;
    for (this.left = Math.min(this.left + dt, 0.1); this.left >= FINE; this.left -= FINE) {
      for (let c = 0; c < SIZE; c++) {
        let to = aim[c];
        // Fingers are held back by the air when the hand swings, and go on when it stops.
        if (c >= BENDS && c < THUMB) { const k = (c - BENDS) % 4; if (k < 2) to -= clamp(v[NOD] * 0.02, 12); else if (k === 3) to -= clamp(v[TILT] * 0.008, 3); }
        v[c] += ((to - pose[c]) * SPEED[c] - 2 * DAMP[c] * v[c]) * SPEED[c] * FINE;
        pose[c] += v[c] * FINE;
      }
    }
    this.settle();
  }
  /** At rest at once. */
  rest(): void { this.pose.set(REST); this.v.fill(0); this.settle(); }
  private settle(): void {
    const { pose: p } = this, l = Math.hypot(p[FACE], p[FACE + 1], p[FACE + 2]);
    this.turn.setFromAxisAngle(AXIS.set(p[FACE], p[FACE + 1], p[FACE + 2]).divideScalar(l || 1), l);
    this.turn.premultiply(Q.setFromAxisAngle(X, -p[NOD] * RAD)).premultiply(Q.setFromAxisAngle(Z, p[TILT] * RAD)).multiply(Q.setFromAxisAngle(Z, p[TURN] * RAD));
    this.at.set(p[AT], p[AT + 1], p[AT + 2]);
  }
}
const clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));
const AXIS = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion();
