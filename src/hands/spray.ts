/** Water in the air and on the ground, and smoke. The way of the water is worked out without graphics. */
import * as THREE from 'three';

export const SPEED = 9.5, FALL = 9.81;
interface Spot { x: number; y: number; z: number }
/** What water meets between two points close together: how far along, 0 to 1, and what it is. */
export interface Meets { at: number; what: 'ground' | 'wall' | 'car' | 'person' }
export type Meet = (a: Readonly<Spot>, b: Readonly<Spot>) => Meets | undefined;
export interface Landing extends Spot { /** Seconds after it left. */ time: number; what?: Meets['what'] }

const STEP = 0.04, LONGEST = 2.4;
/** Where something is that left `from` at speed `v`, `t` seconds later. */
export function flight(from: Readonly<Spot>, v: Readonly<Spot>, t: number, to: Spot): Spot { to.x = from.x + v.x * t; to.y = from.y + v.y * t - (FALL / 2) * t * t; to.z = from.z + v.z * t; return to; }
/** Follows a drop until it meets something. */
export function land(from: Readonly<Spot>, v: Readonly<Spot>, meet: Meet, out: Landing): Landing {
  flight(from, v, 0, A);
  for (let t = STEP; t <= LONGEST; t += STEP) {
    flight(from, v, t, B);
    const hit = meet(A, B);
    if (hit) { out.time = t - STEP * (1 - hit.at); out.what = hit.what; flight(from, v, out.time, out); return out; }
    A.x = B.x; A.y = B.y; A.z = B.z;
  }
  out.time = LONGEST; out.what = undefined; flight(from, v, LONGEST, out);
  return out;
}
const A: Spot = { x: 0, y: 0, z: 0 }, B: Spot = { x: 0, y: 0, z: 0 };

const RATE = 210; // drops a second
const DROPS = 700, SPOTS = 48, PUFFS = 90, DRY = 24; // the most of each, and seconds for the ground to dry
interface Drop extends Spot { ox: number; oy: number; oz: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; /** Splashes when it lands. */ main: boolean; what?: Meets['what']; alive: boolean }
interface Wet extends Spot { nx: number; ny: number; nz: number; size: number; wet: number; turn: number }
interface Puff extends Spot { vx: number; vy: number; vz: number; age: number; life: number; from: number; to: number; thick: number; turn: number; alive: boolean }

/** Soft round patches: `much` is how strong one is, and a number that makes it unlike the others. */
const soft = (head: string, fragment: string, more: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, ...more,
  vertexShader: 'attribute vec2 much; varying vec2 vAt, vMuch; void main() { vAt = uv * 2. - 1.; vMuch = much; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vAt, vMuch; ${head}
float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1, 0)), f.x), mix(rnd(i + vec2(0, 1)), rnd(i + vec2(1, 1)), f.x), f.y); }
void main() { ${fragment} }`,
});

export class Spray {
  readonly group = new THREE.Group();
  /** The colour of the smoke in this daylight. */
  readonly light = { value: new THREE.Color(0.82, 0.84, 0.86) };
  /** Where the water comes down at the moment, and on what. */
  readonly target: Landing = { x: 0, y: 0, z: 0, time: 0 };
  private readonly drops: Drop[] = []; private readonly wets: Wet[] = []; private readonly puffs: Puff[] = [];
  private readonly water: THREE.InstancedMesh; private readonly damp: THREE.InstancedMesh; private readonly smoke: THREE.InstancedMesh;
  private nextDrop = 0; private nextPuff = 0; private nextWet = 0; private owed = 0;

  /** `lean` gives which way the ground faces somewhere. */
  constructor(private readonly lean: (x: number, y: number, z: number, n: THREE.Vector3) => void = (_x, _y, _z, n) => { n.set(0, 1, 0); }) {
    const many = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, order: number) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.renderOrder = order; this.group.add(m); return m; };
    this.water = many(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#b9e4fb', emissive: '#4f93bd', emissiveIntensity: 0.6, roughness: 0.08, transparent: true, opacity: 0.78, depthWrite: false }), DROPS, 5);
    // Darkens what lies under it, so that it suits any ground.
    this.damp = many(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), soft('', 'float a = atan(vAt.y, vAt.x), r = length(vAt) / (.62 + .3 * cloud(vec2(cos(a), sin(a)) * 2.1 + vMuch.y * 9.)), k = (1. - smoothstep(.72, 1., r)) * vMuch.x; gl_FragColor = vec4(mix(vec3(1.), vec3(.42, .45, .49), k), 1.);', { blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), SPOTS, 1);
    this.smoke = many(new THREE.PlaneGeometry(2, 2), soft('uniform vec3 uLight;', 'float r = length(vAt), k = cloud(vAt * 1.7 + vMuch.y * 17.) * .7 + cloud(vAt * 4. + vMuch.y * 31.) * .3; gl_FragColor = vec4(uLight, smoothstep(1., .15, r + (k - .5) * 1.3) * (1. - smoothstep(.8, 1., r)) * vMuch.x);', { uniforms: { uLight: this.light } }), PUFFS, 6);
    for (const [m, n] of [[this.damp, SPOTS], [this.smoke, PUFFS]] as const) m.geometry.setAttribute('much', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage));
  }

  /** The smoke is gone. */
  air(): void { for (const p of this.puffs) p.alive = false; }
  /** Nothing is left of any of it. */
  clear(): void { for (const d of this.drops) d.alive = false; for (const p of this.puffs) p.alive = false; this.wets.length = this.nextWet = 0; }

  /** Water out of a nozzle, for a while. `meet` says what it comes down on, and `carry` is how fast the vehicle goes that one sits in, as water goes along with it. */
  squirt(dt: number, from: Readonly<THREE.Vector3>, dir: Readonly<THREE.Vector3>, meet: Meet, carry: Readonly<Spot> = STILL): Landing {
    const { target } = this, vx = dir.x * SPEED + carry.x, vy = dir.y * SPEED + carry.y, vz = dir.z * SPEED + carry.z;
    land(from, V.set(vx, vy, vz), meet, target);
    for (this.owed += dt * RATE; this.owed >= 1; this.owed--) {
      const wild = Math.random() < 0.25 ? 0.5 : 0.1;
      const d = this.drop(from.x, from.y, from.z, vx + spread(wild), vy + spread(wild), vz + spread(wild), target.time, 0.0055 + Math.random() * 0.005);
      d.main = true; d.what = target.what; d.age = (this.owed - 1) / RATE - dt; // one after the other, or they would come in bunches
      const ago = (this.owed - 1) / RATE; d.ox -= carry.x * ago; d.oy -= carry.y * ago; d.oz -= carry.z * ago; // the nozzle was further back then
    }
    return target;
  }
  private drop(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number): Drop {
    const i = this.nextDrop++ % DROPS;
    return Object.assign((this.drops[i] ??= {} as Drop), { x, y, z, ox: x, oy: y, oz: z, vx, vy, vz, age: 0, life, size, main: false, what: undefined, alive: true });
  }
  private splash({ x, y, z, vx, vz, what }: Drop): void {
    for (let i = 0; i < 2; i++) this.drop(x, y + 0.015, z, spread(1.1) + vx * 0.06, 0.5 + Math.random() * 1.5, spread(1.1) + vz * 0.06, 0.18 + Math.random() * 0.22, 0.0028 + Math.random() * 0.0035);
    if (what === 'ground') this.wet(x, y, z);
  }
  /** Makes the ground wet here: a spot close by grows, or there is a new one. */
  private wet(x: number, y: number, z: number): void {
    for (const w of this.wets) if (Math.hypot(w.x - x, w.y - y, w.z - z) < Math.max(0.14, w.size * 0.6)) { w.wet = Math.min(1, w.wet + 0.035); w.size = Math.min(0.62, w.size + 0.0035); return; }
    this.lean(x, y, z, N);
    this.wets[this.nextWet++ % SPOTS] = { x, y, z, nx: N.x, ny: N.y, nz: N.z, size: 0.1 + Math.random() * 0.05, wet: 0.35, turn: Math.random() * 6 };
  }
  puff(at: Readonly<Spot>, vx: number, vy: number, vz: number, life: number, from: number, to: number, thick: number): void {
    const i = this.nextPuff++ % PUFFS;
    Object.assign((this.puffs[i] ??= {} as Puff), { x: at.x, y: at.y, z: at.z, vx, vy, vz, age: 0, life, from, to, thick, turn: Math.random() * 6, alive: true });
  }

  /** Smoke in a vehicle goes along at the speed of `carry`. */
  update(dt: number, camera: THREE.Camera, carry: Readonly<Spot> = STILL): void {
    let n = 0;
    for (const d of this.drops) {
      if (!d.alive) continue;
      d.age += dt;
      flight(O.set(d.ox, d.oy, d.oz), V.set(d.vx, d.vy, d.vz), Math.min(d.age, d.life), d);
      if (d.age >= d.life) { d.alive = false; if (d.main && d.what && Math.random() < 0.35) this.splash(d); continue; }
      V.y -= FALL * d.age;
      const long = d.main ? 2 + 4 * (1 - Math.min(1, d.age * 2)) : 1.3; // close to the nozzle they still hang together
      const size = d.main ? d.size * (1 + d.age) : d.size; // or the far end would be too fine to see
      M.compose(O.set(d.x, d.y, d.z), Q.setFromUnitVectors(Y, V.normalize()), S.set(size, size * long, size));
      this.water.setMatrixAt(n++, M);
    }
    show(this.water, n);

    n = 0;
    const damp = this.damp.geometry.attributes.much as THREE.BufferAttribute;
    for (const w of this.wets) {
      w.wet = Math.max(0, w.wet - dt / DRY);
      if (!w.wet) continue;
      M.compose(O.set(w.x, w.y + 0.006, w.z), Q.setFromUnitVectors(Y, V.set(w.nx, w.ny, w.nz)), S.setScalar(w.size * 1.5));
      damp.setXY(n, Math.min(1, w.wet * 1.6), w.turn); this.damp.setMatrixAt(n++, M);
    }
    show(this.damp, n); if (n) damp.needsUpdate = true;

    n = 0;
    const thick = this.smoke.geometry.attributes.much as THREE.BufferAttribute, slow = Math.exp(-dt * 1.9);
    for (const p of this.puffs) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) { p.alive = false; continue; }
      const f = p.age / p.life;
      p.vx *= slow; p.vz *= slow; p.vy += (0.16 - p.vy) * (1 - slow);
      p.x += (p.vx + carry.x + Math.sin(p.age * 3 + p.turn) * 0.02) * dt; p.y += (p.vy + carry.y) * dt; p.z += (p.vz + carry.z + Math.cos(p.age * 2.6 + p.turn) * 0.02) * dt;
      M.compose(O.set(p.x, p.y, p.z), Q.copy(camera.quaternion).multiply(R.setFromAxisAngle(Z, p.turn + p.age * 0.3)), S.setScalar(p.from + (p.to - p.from) * Math.sqrt(f)));
      thick.setXY(n, p.thick * Math.min(1, f * 8) * (1 - f) ** 1.4, p.turn); this.smoke.setMatrixAt(n++, M);
    }
    show(this.smoke, n); if (n) thick.needsUpdate = true;
  }
}
function show(m: THREE.InstancedMesh, n: number): void { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
const STILL: Spot = { x: 0, y: 0, z: 0 };
const spread = (v: number) => (Math.random() - 0.5) * 2 * v;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), O = new THREE.Vector3(), V = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
