/**
 * The driver in another tram's cab: one draw call, and one more for the moment the headlights flash. What they are up to is
 * decided in driver/greet.ts, how they look in driver/cast.ts and figure.ts; here hands and head are put where they should be.
 */
import * as THREE from 'three';
import { CAST } from './driver/cast';
import { BONE, EYES, FORE, GRIP, HAND, LOW, PLACE, POINT, POINT2, REST, REST2, SHOULDER, THUMB, UP, UPPER, bones, making } from './driver/figure';
import { Greeter } from './driver/greet';
import { nose } from './lights';
import { EYE } from './sl18';
import type { TramKind } from './kinds';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
/** Where a hand is and what it does: the wrist, where the fingers point, which way the palm faces, where the elbow goes, and how bent the two pairs of fingers and the thumb are. */
interface Pose { wrist: THREE.Vector3; way: THREE.Vector3; palm: THREE.Vector3; elbow: THREE.Vector3; point: number; rest: number; thumb: number }
const pose = (wrist: THREE.Vector3, way: THREE.Vector3, palm: THREE.Vector3, elbow: THREE.Vector3, point = 0, rest = 0, thumb = 0): Pose => ({ wrist, way, palm, elbow, point, rest, thumb });
/** At work: the left hand on the controller, the right one by the bell and the door buttons, or in the lap at a stop. */
const LEVER = pose(GRIP.clone().add(V(0.005, 0.055, -0.095)), V(0, -0.28, 0.96), V(0, -0.96, -0.28), V(0.5, -1, -0.3), 0.75, 0.85, 0.5);
const SHELF = pose(V(-0.34, 1.765, 0.47), V(0.12, -0.3, 0.95), V(0.2, -0.95, -0.3), V(-0.5, -1, -0.3), 0.3, 0.4, 0.2), LAP = pose(V(-0.15, 1.715, 0.22), V(0.45, -0.25, 0.85), V(0.1, -0.95, -0.2), V(-0.7, -0.7, -0.4), 0.25, 0.3, 0.1);

/** The geometry of those seen so far. Somebody new is made a little at a time. */
const made = new Map<number, THREE.BufferGeometry>();
let work: { person: number; steps: Generator<void, THREE.BufferGeometry> } | undefined, worked = 0;
function body(person: number): THREE.BufferGeometry | undefined {
  const there = made.get(person), now = performance.now();
  if (there || now - worked < 5) return there; // one step a frame, whoever asks
  work ??= { person, steps: making(CAST[person]) };
  const { done, value } = work.steps.next();
  worked = performance.now();
  if (!done) return undefined;
  made.set(work.person, value); work = undefined;
  return made.get(person);
}
/** Makes everybody at once, for a bench where nobody minds waiting. */
export function hire(): void { CAST.forEach((_, i) => { while (!made.has(i)) { worked = 0; body(i); } }); }

let cloth: THREE.MeshStandardMaterial | undefined, beam: THREE.InstancedMesh | undefined;
/** As the cab around them, with some light of their own: the glass in front takes half of it away. */
const material = () => (cloth ??= Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), {
  onBeforeCompile: (s: { fragmentShader: string }) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.95;'); },
}));

export class Driver {
  readonly group = new THREE.Group();
  greeter: Greeter;
  private person = -1;
  private readonly mesh: THREE.SkinnedMesh;
  private readonly root: THREE.Bone;
  private readonly all: THREE.Bone[];
  private lamps?: THREE.InstancedMesh;
  private clock = Math.random() * 100;
  private blink = 1;
  private yaw = 0;
  private pitch = 0;
  private lever = 0;
  private lap = 0;
  private joy = 0;
  private shown = false;

  /** `of` is the tram with the headlights to flash, if it is not an SL18. */
  constructor(private readonly of?: Pick<TramKind, 'flash' | 'plan'>) {
    const { root, all } = bones();
    this.root = root; this.all = all;
    this.mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), material());
    this.mesh.bindMode = THREE.DetachedBindMode; // the bones stay in the figure's own frame
    this.mesh.bind(new THREE.Skeleton(all), new THREE.Matrix4());
    this.mesh.boundingSphere = new THREE.Sphere(V(0, 1.8, 0.2), 1);
    this.mesh.position.copy(PLACE); this.mesh.rotation.y = Math.PI;
    this.group.add(this.mesh);
    this.greeter = new Greeter(CAST[0]);
    this.group.visible = false;
  }

  /** Somebody else takes over. */
  relieve(person: number): void { if (person !== this.person) { this.person = person; this.greeter = new Greeter(CAST[person]); this.shown = false; } }
  hide(): void { this.group.visible = false; }

  /** One frame, for a tram near enough. `notch` is how much power or braking is asked for, from 5 to -5. */
  update(dt: number, notch: number, standing: boolean): void {
    if (!this.shown) {
      const g = body(this.person);
      if (!g) { this.group.visible = false; return; }
      this.mesh.geometry = g; this.shown = true;
    }
    this.group.visible = true;
    const { all, greeter: g } = this, { act, t } = g, who = CAST[this.person], on = act ? smooth(t, 0, 0.45) * (1 - smooth(t, g.long - 0.5, g.long)) : 0;
    this.clock += dt;
    const { clock } = this, quick = Math.min(1, dt * (act ? 7 : 4.5));
    // Head and trunk: the eyes go first, the head follows, and the shoulders a little.
    this.yaw += (g.yaw - this.yaw) * quick; this.pitch += (g.pitch - this.pitch) * quick;
    let nod = 0, turn = 0, lean = 0, brows = 0, jaw = 0;
    if (act === 'nod' || act === 'busy') { const u = act === 'nod' ? t - 0.15 : t; if (u > 0 && u < 0.95) nod = Math.sin((u / 0.95) * Math.PI) ** 2 * 0.36 - Math.sin(Math.min(1, u / 0.2) * Math.PI) * 0.06; }
    else if (act === 'eager' || act === 'raise') nod = Math.sin(smooth(t, 0.2, 0.9) * Math.PI) * 0.1;
    else if (act === 'shake') { turn = Math.sin(t * 8.6) * 0.3 * on; brows = -0.5 * on; }
    else if (act === 'brows') { brows = on; nod = -0.07 * on; turn = 0.08 * on; }
    else if (act === 'surprise') { brows = 1.15 * on; jaw = on; nod = -0.2 * on; lean = -0.13 * on; }
    const smile = g.greeting ? 0.6 + 0.4 * g.joy : act === 'busy' ? 0.45 : 0;
    this.joy += ((act === 'shake' ? -0.35 : smile) * Math.max(on, act && t >= 0 ? 0.3 : 0) - this.joy) * Math.min(1, dt * 6);
    const chest = all[BONE.chest], head = all[BONE.head], shoulders = this.yaw * 0.28, breath = Math.sin(clock * 1.5);
    chest.position.set(0, 1.6 + who.tall * 0.6 + breath * 0.0015, 0.01);
    chest.rotation.set(0.12 + lean - nod * 0.12 + breath * 0.004, -shoulders, Math.sin(clock * 0.43) * 0.012 - this.yaw * 0.03);
    head.position.y = 0.5 + who.tall * 0.4;
    head.rotation.set(-0.12 - this.pitch * 0.8 + nod + Math.sin(clock * 0.9) * 0.01, -(this.yaw - shoulders) * 0.86 + turn, Math.sin(clock * 0.31) * 0.02 + (act === 'brows' ? 0.12 * on : 0), 'YXZ');
    // The face.
    if ((this.blink -= dt) <= 0) this.blink = 1.5 + Math.random() * 4.5;
    const lid = Math.max(this.blink < 0.14 ? Math.sin((this.blink / 0.14) * Math.PI) : 0, this.joy > 0 ? this.joy * 0.16 : 0, -this.pitch * 0.3) - Math.max(0, brows) * 0.16;
    face(all[BONE.lids], 0, -0.0125 * lid, 0.0004); face(all[BONE.brows], 0, brows * 0.0075 + this.joy * 0.0015, -0.001 * Math.max(0, brows));
    face(all[BONE.eyes], THREE.MathUtils.clamp((g.yaw - this.yaw) * -0.012, -0.0055, 0.0055), THREE.MathUtils.clamp((g.pitch - this.pitch) * 0.01, -0.003, 0.003), 0);
    face(all[BONE.smile], 0, this.joy * 0.0065, -0.0025 * this.joy); face(all[BONE.jaw], 0, -0.011 * jaw - Math.max(0, this.joy - 0.45) * 0.0075, -0.001);
    // The controller, with the hand on it unless that one waves.
    this.lever += (notch * 0.028 - this.lever) * Math.min(1, dt * 3);
    all[BONE.lever].rotation.x = this.lever;
    this.lap += ((standing && act === undefined ? 1 : 0) - this.lap) * Math.min(1, dt * 2);
    this.root.updateMatrixWorld(true);
    blend(R, SHELF, LAP, smooth(this.lap, 0, 1)); blend(L, LEVER, LEVER, 0);
    L.wrist.y -= Math.abs(this.lever) * 0.02; L.wrist.z += Math.sin(this.lever) * 0.12; R.wrist.y += breath * 0.001;
    if (act && g.greeting && on > 0) { this.wave(act, on, t); blend(g.hand > 0 ? R : L, g.hand > 0 ? R : L, W, on); }
    this.arm(0, R); this.arm(1, L);
    for (const b of this.root.children) if ((b as THREE.Bone).isBone) b.updateMatrixWorld();
    this.flash(g.flash);
  }

  /** The raised hand at its best, `t` seconds on, as `W`. The figure's left is +x, so the right hand's side is -1. */
  private wave(act: string, on: number, t: number): void {
    const { greeter: g } = this, s = g.hand > 0 ? -1 : 1, near = -g.yaw * s; // above 0 when the player is on this hand's side
    const pace = act === 'eager' ? 15 : act === 'raise' ? 8.5 : 10.5, much = act === 'eager' ? 0.4 + 0.12 * g.joy : act === 'raise' ? 0.13 + 0.14 * g.joy : 0.24, sway = Math.sin((t - 0.35) * pace) * much * smooth(t, 0.3, 0.6) * (1 - smooth(t, g.long - 0.75, g.long - 0.35));
    // The palm goes where they look, as far as a wrist can turn. For whoever is alongside it is held out and back, clear of the face and of the pillar ahead.
    const to = THREE.MathUtils.clamp(-g.yaw, s > 0 ? -0.5 : -1.35, s > 0 ? 1.35 : 0.5), out = THREE.MathUtils.clamp(near, 0, 1.3);
    AHEAD.set(Math.sin(to), 0, Math.cos(to)); ASIDE.set(AHEAD.z, 0, -AHEAD.x); // to the figure's left of where they look
    if (act === 'fingers' && s > 0) {
      W.wrist.copy(GRIP).add(T.set(0.15 + sway * 0.06, 0.2, -0.22)); W.way.set(sway * 0.8 - 0.05, 0.93, 0.28); W.palm.copy(AHEAD); W.palm.y = -0.25;
      W.elbow.set(0.8, -1, -0.2); W.point = 0.05; W.rest = 1.55; W.thumb = 0.9;
      return;
    }
    const high = act === 'eager' ? 2.235 : act === 'raise' ? 2.14 : act === 'fingers' ? 2.08 : 2.07;
    W.wrist.set(s * (0.3 + out * 0.08), high + 0.03 * g.joy - out * 0.05, 0.25 - out * 0.21).addScaledVector(ASIDE, sway * 0.2);
    W.way.set(s * 0.1, 1, 0.1).addScaledVector(ASIDE, sway * 1.15); W.palm.copy(AHEAD); W.palm.y = 0.08;
    W.elbow.set(s * 0.75, -1, -0.15);
    W.point = act === 'eager' ? 0.04 : 0.1 + 0.05 * on; W.rest = act === 'fingers' ? 1.5 : W.point + 0.06; W.thumb = act === 'fingers' ? 0.9 : -0.1;
  }

  /** Shoulder, elbow, wrist and fingers, for a hand that is to be at a place. */
  private arm(i: 0 | 1, p: Pose): void {
    const s = i ? 1 : -1, A = BONE.arm[i], { all } = this, chest = all[BONE.chest];
    S.set(s * SHOULDER.x * (1 + (CAST[this.person].wide - 1) * 0.5), SHOULDER.y - 1.6, SHOULDER.z - 0.01);
    const lift = smooth(p.wrist.y, 1.85, 2.2); S.y += lift * 0.018; // the shoulder goes up with the hand
    S.applyMatrix4(chest.matrixWorld);
    T.copy(p.wrist).sub(S);
    const far = Math.min(T.length(), (UP + LOW) * 0.995); T.normalize();
    const along = (UP * UP - LOW * LOW + far * far) / (2 * far), off = Math.sqrt(Math.max(0, UP * UP - along * along));
    E.copy(p.elbow).addScaledVector(T, -p.elbow.dot(T)).normalize();
    N.crossVectors(T, E); // the axis the elbow bends about
    E.multiplyScalar(off).addScaledVector(T, along); // from the shoulder to the elbow
    F.copy(T).multiplyScalar(far).sub(E); // and on to the wrist
    const upper = all[A + UPPER], fore = all[A + FORE], hand = all[A + HAND];
    upper.position.copy(S); limb(upper, E, N);
    fore.position.copy(S).add(E); limb(fore, F, N);
    hand.position.copy(fore.position).add(F);
    // The hand: fingers down its own -y, and the palm along +z.
    Y.copy(p.way).normalize().negate(); Z.copy(p.palm).addScaledVector(Y, -p.palm.dot(Y)).normalize(); X.crossVectors(Y, Z);
    hand.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    all[A + POINT].rotation.x = -p.point; all[A + POINT2].rotation.x = -p.point * 1.1;
    all[A + REST].rotation.x = -p.rest; all[A + REST2].rotation.x = -p.rest * 1.1;
    all[A + THUMB].rotation.set(-p.thumb * 0.8, 0, -s * p.thumb * 0.7);
  }

  private flash(on: boolean): void {
    if (!on && !this.lamps) return;
    if (!this.lamps) {
      if (!beam) {
        beam = new THREE.InstancedMesh(new THREE.CircleGeometry(0.21, 20), new THREE.MeshBasicMaterial({ color: '#fffbe8', transparent: true, depthWrite: false, toneMapped: false, map: halo() }), 2);
        beam.setMatrixAt(0, nose(-0.8, 0.04)); beam.setMatrixAt(1, nose(0.8, 0.04));
      }
      this.lamps = new THREE.InstancedMesh(beam.geometry, beam.material, 2);
      const { flash, plan } = this.of ?? {};
      if (flash) flash().forEach((m, i) => this.lamps!.setMatrixAt(i, m)); else this.lamps.instanceMatrix = beam.instanceMatrix;
      this.lamps.position.set(flash ? -plan!.eye[0] : 0, 0, flash ? -plan!.eye[1] : -EYE); this.lamps.renderOrder = 3; this.lamps.frustumCulled = false;
      this.group.add(this.lamps);
    }
    this.lamps.visible = on;
  }
}

/** A bright disc that fades at the rim. */
function halo(): THREE.DataTexture {
  const n = 32, px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const r = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 15.5; px.set([255, 255, 255, 255 * (1 - smooth(r, 0.45, 1))], i * 4); }
  const t = new THREE.DataTexture(px, n, n); t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
/** Moves a part of the face from where it is at rest, which is where the head's chin is. */
const REST_AT = V(0, 0.022, 0.02);
function face(b: THREE.Bone, x: number, y: number, z: number): void { b.position.set(REST_AT.x + x, REST_AT.y + y, REST_AT.z + z); }
/** Turns a bone that hangs straight down so that it points along `way`, and bends about `axis`. */
function limb(b: THREE.Bone, way: THREE.Vector3, axis: THREE.Vector3): void {
  Y.copy(way).normalize().negate(); X.copy(axis).addScaledVector(Y, -axis.dot(Y)).normalize(); Z.crossVectors(X, Y);
  b.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}
function blend(to: Pose, a: Pose, b: Pose, k: number): void {
  to.wrist.lerpVectors(a.wrist, b.wrist, k); to.way.lerpVectors(a.way, b.way, k); to.palm.lerpVectors(a.palm, b.palm, k); to.elbow.lerpVectors(a.elbow, b.elbow, k);
  to.point = lerp(a.point, b.point, k); to.rest = lerp(a.rest, b.rest, k); to.thumb = lerp(a.thumb, b.thumb, k);
}
const W = pose(V(), V(), V(), V()), R = pose(V(), V(), V(), V()), L = pose(V(), V(), V(), V());
const S = V(), T = V(), E = V(), F = V(), N = V(), X = V(), Y = V(), Z = V(), AHEAD = V(), ASIDE = V(), M = new THREE.Matrix4();
/** Height of the eyes and how far they are ahead of the seat, in the cab's frame: where the driver sees from. */
export const SIGHT = V(PLACE.x, EYES.y, PLACE.z - EYES.z);
