/** What the player sees of their own ride: the bar with both hands on it, the legs, and from behind the whole of it; and where the camera is. */
import * as THREE from 'three';
import type { TramView } from '../world/traffic/drivers';
import type { Walker } from '../car/walker';
import { WALK } from '../car/walker';
import { UNIFORM } from '../world/traffic';
import { Grip } from './grip';
import { Herd, seat, sit } from './model';
import type { Make, Ride } from './physics';

/** The eyes, up and back from the middle of it on the ground; where they look by themselves; and the field of view, degrees. */
const EYES: Record<Make, { y: number; z: number }> = { bike: { y: 1.63, z: 0.34 }, scooter: { y: 1.66, z: 0.34 } };
export const GAZE = -0.2, FOV = 74;
const STEP_ON = 0.45; // seconds
const ease = (t: number) => t * t * (3 - 2 * t), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface Seen { /** With their own eyes, not from behind. */ eyes: boolean; /** The right hand has something to do. */ busy: boolean; /** It waves. */ waves: boolean; color: readonly number[]; city: boolean; since: number }

export class RideView {
  readonly group = new THREE.Group();
  private readonly herds = { bike: new Herd('bike', 1), scooter: new Herd('scooter', 1), rider: new Herd('rider', 1) };
  private readonly grip = new Grip();
  private readonly seat = seat();
  private off = 0; private still = 1; private up = 0; private time = 0;
  /** How far the camera stays behind, and when the player last turned it by hand. */
  dist = 4.4; turned = -Infinity;
  /** Where the eyes were before getting on. */
  private readonly from = new THREE.Vector3(); private started = -1;
  constructor() { this.group.add(this.grip.group, ...Object.values(this.herds).map((h) => h.mesh)); this.group.visible = false; }
  hide(): void { this.group.visible = false; this.started = -1; }

  update(dt: number, ride: Ride, { eyes, busy, waves, color, city }: Seen): void {
    const { herds, grip, group } = this, { make } = ride;
    this.time += dt; group.visible = true;
    this.off = Math.max(0, Math.min(1, this.off + (busy ? dt : -dt) * 5)); this.up = Math.max(0, Math.min(1, this.up + (waves ? dt : -dt) * 4));
    this.still += ((ride.speed < 0.5 && !ride.pedalling ? 1 : 0) - this.still) * (1 - Math.exp(-dt * 9));
    // Set down by the mesh's own place, and not by its copy's: the numbers in a shader are too coarse 10 km from the middle of the map.
    const tip = Math.max(0, this.still - 0.2) * 0.05 * (make === 'bike' ? 1 : 0.5);
    TURN.set(ride.pitch, ride.yaw + ride.tail * 0.8, -ride.lean + tip, 'YXZ');
    for (const h of Object.values(herds)) { h.begin(); h.mesh.position.set(ride.x, ride.y, ride.z); }
    AT.makeRotationFromEuler(TURN);
    POSE[0] = ride.steer; POSE[1] = (ride.rolled / (make === 'bike' ? 0.34 : 0.12)) % (Math.PI * 2); POSE[2] = ride.crank % (Math.PI * 2); POSE[3] = city ? 1 : 0;
    herds[make].add(AT, POSE, color);
    sit(this.seat, { make, steer: ride.steer, crank: ride.crank, still: ease(this.still), hard: ride.work, wave: ease(this.up), wag: Math.sin(this.time * 9), own: eyes, jolt: -ride.jolt * 0.6 });
    herds.rider.add(AT, this.seat.hip, this.seat.feet, this.seat.left, this.seat.right, UNIFORM);
    for (const h of Object.values(herds)) h.end();
    grip.group.visible = eyes;
    if (eyes) { grip.group.position.set(ride.x, ride.y, ride.z); grip.group.quaternion.setFromEuler(TURN); grip.update(make, ride.steer, ease(this.off), ride.braking && ride.speed > 0.3); }
  }

  /** The view comes back to the road ahead when nobody has turned it for a while. */
  private look(dt: number, w: Walker, ride: Ride, eyes: boolean): void {
    const first = this.started >= 0 && this.started < 0.8, gone = performance.now() - this.turned;
    if (!first && (gone < 2200 || ride.speed < 1)) return;
    const k = 1 - Math.exp(-dt * (first ? 9 : 2.2)), way = ride.v < -0.5 && !eyes ? 0 : wrap(ride.yaw - w.yaw);
    w.yaw += way * k; w.pitch += ((eyes ? GAZE : -0.04) - w.pitch) * k;
  }

  camera(dt: number, camera: THREE.PerspectiveCamera, w: Walker, ride: Ride, eyes: boolean, clear: (ax: number, az: number, bx: number, bz: number, y: number) => number): void {
    if (this.started < 0) { this.started = 0; this.from.copy(camera.position); if (this.from.distanceTo(V.set(ride.x, ride.y + WALK.eye, ride.z)) > 4) this.started = STEP_ON; }
    this.started += dt;
    this.look(dt, w, ride, eyes);
    const { y, z } = EYES[ride.make], s = Math.sin(ride.yaw), c = Math.cos(ride.yaw), out = Math.sin(ride.lean) * y * 0.75, bob = ride.pedalling ? Math.sin(ride.crank * 2) * 0.006 : 0;
    // Round the bar rather than the neck: looking back, one sees over the shoulder.
    V.set(ride.x + s * z + c * out, ride.y + y + ride.jolt * 0.55 + bob - (1 - Math.cos(ride.lean)) * y * 0.5 - Math.sin(ride.pitch) * z, ride.z + c * z - s * out);
    if (eyes) {
      const t = ease(Math.min(1, this.started / STEP_ON));
      camera.position.lerpVectors(this.from, V, t);
      camera.rotation.set(w.pitch + ride.pitch * 0.6, w.yaw, -ride.lean * 0.42 * t * Math.cos(w.yaw - ride.yaw), 'YXZ');
    } else {
      const up = 0.24 - w.pitch, far = Math.cos(up) * this.dist, a = w.yaw;
      V.set(ride.x, ride.y + 1.25, ride.z);
      const way = Math.max(0.2, clear(V.x, V.z, V.x + Math.sin(a) * far, V.z + Math.cos(a) * far, V.y + 0.5) * 0.94 - 0.03);
      camera.position.set(V.x + Math.sin(a) * far * way, V.y + 0.15 + Math.sin(up) * this.dist * way, V.z + Math.cos(a) * far * way);
      camera.lookAt(V);
    }
  }
}
/** How far one sees from a to b before a tram is in the way, 0 to 1: trams are no walls, but nobody wants to look at one from within. */
export function past(trams: readonly TramView[], ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  let best = 1;
  for (const t of trams) for (const p of t.body) {
    const x = p.x - ax, z = p.z - az, k = (x * dx + z * dz) / l2, off = x * x + z * z - k * k * l2, r = 1.75 * 1.75;
    if (k > 0 && off < r && x * x + z * z > r) best = Math.min(best, Math.max(0, k - Math.sqrt((r - off) / l2)));
  }
  return best;
}
const AT = new THREE.Matrix4(), TURN = new THREE.Euler(), V = new THREE.Vector3(), POSE = [0, 0, 0, 0];
