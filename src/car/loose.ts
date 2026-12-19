/**
 * The tram off its rails. One end is driven like a car, the front when going ahead and the rear when backing. Nothing real
 * about that, but the rest is: five stiff sections with hinges between them, wheels under three, and those only roll the way
 * they point. So it bends through corners, and never stretches or comes apart whatever it runs into. No graphics here.
 */
import { TRAM, type Weather } from '../sim/tram';
import type { Pose } from '../sim/types';
import { GRIP, type Contact, type Controls, type Ground } from './physics';

const G = 9.81, STEP = 0.25, LENGTH = TRAM.length;
/** Metres behind the nose: nose, hinges and tail, and the middle of each bogie. The same as in vehicle/sl18.ts. */
export const JOINTS = [0, 7.595, 14.72, 19.446, 26.571, LENGTH], AXLES = [5.27, 17.083, 28.896];
export const LOOSE = { accel: 4.2, power: 72, top: 120 / 3.6, reverse: 30 / 3.6, radius: 11, /** Most a hinge bends. */ hinge: 0.85 };
const HALF = 1.3, NOSE = 1.2, SHORE = 0.25; // metres: half its width, how far in from an end it touches things, and where the fjord begins
const HOP = 0.55; // seconds in the air on leaving the rails, one section after the other
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));
const lean = (from: number, to: number) => from + clamp(turned(to - from), LOOSE.hinge);
interface Bogie { x: number; z: number; /** Of the section on it, forwards. */ yaw: number }

export class Loose {
  /** Forwards, m/s. */
  v: number;
  /** Which way the driven end turns, 1/m, positive to the right. */
  bend = 0;
  /** How fast the far end is sliding sideways, m/s to the right. */
  slide = 0;
  /** Seconds in the water. */
  wet = 0;
  /** Ran into something, at so many m/s. */
  onBump: (speed: number) => void = () => {};
  private bogies: Bogie[];
  /** At each of JOINTS. */
  private x: number[]; private y: number[]; private z: number[];
  private age = 0;

  /** `from` is the tram on its rails, by metres behind the nose. */
  constructor(private readonly ground: Ground, from: (back: number) => Pose, v: number, public weather: Weather = 'clear') {
    const at = JOINTS.map((d) => { const { x, y, z } = from(d); return { x, y, z }; });
    this.x = at.map((p) => p.x); this.y = at.map((p) => p.y); this.z = at.map((p) => p.z);
    this.bogies = AXLES.map((d, i) => { const a = at[i * 2], b = at[i * 2 + 1], f = (d - JOINTS[i * 2]) / (JOINTS[i * 2 + 1] - JOINTS[i * 2]); return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; });
    this.v = v;
    this.follow(1, 0); // in a curve the track is a little longer than the tram
    this.lie();
  }

  /** A place on the tram by metres behind its nose, or ahead of it if negative. */
  pose(back: number): Pose {
    let i = 0;
    while (i < 4 && back > JOINTS[i + 1]) i++;
    const { x, z } = this, f = (back - JOINTS[i]) / (JOINTS[i + 1] - JOINTS[i]), dx = x[i] - x[i + 1], dz = z[i] - z[i + 1], l = Math.hypot(dx, dz) || 1, up = this.high(i);
    return { x: x[i] - dx * f, y: up + (this.high(i + 1) - up) * f, z: z[i] - dz * f, dx: dx / l, dz: dz / l };
  }
  private high(i: number): number { const t = (this.age - JOINTS[i] * 0.012) / HOP; return this.y[i] + (t > 0 && t < 1 ? Math.sin(t * Math.PI) * 0.7 : 0); }

  step(dt: number, c: Readonly<Controls>): void {
    this.age += dt;
    const n = Math.max(1, Math.ceil(dt * 60), Math.ceil((Math.abs(this.v) * dt) / STEP));
    for (let i = 0; i < n; i++) this.move(dt / n, c);
    this.wet = this.y[this.v < 0 ? 5 : 0] < SHORE ? this.wet + dt : 0;
  }

  private move(dt: number, c: Readonly<Controls>): void {
    const { v, y } = this, grip = GRIP[this.weather] * G, fast = Math.abs(v), slope = (y[0] - y[5]) / LENGTH;
    const brakes = c.handbrake || (c.gas < 0 && v > 0.3) || (c.gas > 0 && v < -0.3);
    let pull = 0, hold = 0.15 + 0.012 * fast + 0.0006 * v * v;
    if (c.gas > 0 && v >= -0.3) pull = v < LOOSE.top ? c.gas * Math.min(LOOSE.accel, grip * 0.55, LOOSE.power / Math.max(1, fast)) : 0;
    else if (c.gas < 0 && v <= 0.3) pull = v > -LOOSE.reverse ? c.gas * Math.min(2.5, grip * 0.45) : 0;
    if (brakes) { pull = 0; hold += grip * (c.handbrake ? 0.45 : 0.75); }
    if (c.boost && c.gas < 0) hold += v > 0.3 ? TRAM.superBrake : 0;
    else if (c.boost && v < TRAM.boostTop) { pull += TRAM.boostAccel; hold = 0; }
    if (!pull && fast < 0.6) hold += 4; // it holds itself on hills
    // No hill is too steep to get away from: on the gas, the motors make up for it.
    const next = v + (pull - (pull * slope > 0 ? 0 : G * slope)) * dt;
    this.v = Math.abs(next) <= hold * dt ? 0 : next - Math.sign(next) * hold * dt;

    // It only turns as sharply as the grip allows, and a good deal more with the handbrake on, when the far end slides out.
    const most = Math.min(1 / LOOSE.radius, (grip * (c.handbrake ? 1.9 : 1.1)) / Math.max(1, v * v)), want = clamp(c.turn, 1) * most, rate = (dt * (want * this.bend < 0 || !want ? 4 : 2.5)) / LOOSE.radius;
    this.bend += clamp(want - this.bend, rate);
    const pulls = (v * v * this.bend) / grip, over = Math.max(0, Math.abs(pulls) - (c.handbrake ? 0.25 : 0.9));
    this.slide += (-Math.sign(pulls) * Math.min(1, over) * (c.handbrake ? 7 : 2) - this.slide) * Math.min(1, dt * 4);
    if (this.v) this.drive(this.v * dt, dt);
  }

  /** Moves the driven end, and lets the rest follow. */
  private drive(ds: number, dt: number): void {
    const way = ds < 0 ? -1 : 1, lead = this.bogies[way > 0 ? 0 : 2], was = this.bogies.map((b) => ({ ...b })), end = way > 0 ? 0 : 5;
    lead.yaw -= this.bend * ds;
    lead.x -= Math.sin(lead.yaw) * ds; lead.z -= Math.cos(lead.yaw) * ds;
    this.steerClear(lead, way, Math.abs(ds));
    this.follow(way, Math.abs(ds), this.slide * dt);
    const { x, z } = this, old = [x, z] as const;
    this.lie();
    if (this.ground.height(this.x[end], this.z[end], this.y[end]) === undefined) { // no way on
      this.bogies = was; [this.x, this.z] = old;
      const hard = Math.abs(this.v);
      this.v *= -0.25;
      if (hard > 1) this.onBump(hard);
      return;
    }
    const most = 0.02 + Math.abs(ds) * 0.5;
    this.y = this.y.map((y, i) => y + clamp((this.ground.height(this.x[i], this.z[i], y) ?? y) - y, most));
  }

  /** How long a piece of the tram is seen from above, on a hill. */
  private flat(i: number): number { const l = JOINTS[i + 1] - JOINTS[i]; return Math.sqrt(Math.max(0.5, 1 - ((this.y[i] - this.y[i + 1]) / l) ** 2)); }
  /** From the middle of a bogie to its hinge, or its end: the front one, or the rear one. */
  private arm(i: number, way: number): number { return (way > 0 ? AXLES[i] - JOINTS[i * 2] : JOINTS[i * 2 + 1] - AXLES[i]) * this.flat(i * 2); }

  /** Pulls the sections along by their hinges, from the driven end on. `slip` is how far the last one slides sideways. */
  private follow(way: 1 | -1, ds: number, slip = 0): void {
    for (const i of way > 0 ? [1, 2] : [1, 0]) {
      const ahead = this.bogies[i - way], b = this.bogies[i], back = this.arm(i - way, -way) * way, near = this.arm(i, way) * way, hung = (way > 0 ? i * 2 - 1 : i * 2 + 1), l = (JOINTS[hung + 1] - JOINTS[hung]) * this.flat(hung) * way;
      const hx = ahead.x + Math.sin(ahead.yaw) * back, hz = ahead.z + Math.cos(ahead.yaw) * back;
      // The piece without wheels hangs between two hinges: it only needs to reach.
      let nx = b.x - Math.sin(b.yaw) * near, nz = b.z - Math.cos(b.yaw) * near;
      const push = ds && this.wall((hx + nx) / 2, (hz + nz) / 2, i, ds);
      if (push) { nx += push.nx * push.depth * 2; nz += push.nz * push.depth * 2; }
      const yaw = lean(ahead.yaw, Math.atan2((nx - hx) * way, (nz - hz) * way));
      nx = hx + Math.sin(yaw) * l; nz = hz + Math.cos(yaw) * l;
      // And the wheels roll towards where that hinge now is, if they do not slide.
      const far = i === 1 ? 0.35 : 1;
      let x = b.x + Math.cos(b.yaw) * slip * far, z = b.z - Math.sin(b.yaw) * slip * far;
      if (ds) for (const r of [0, 1]) { // its wheels, and its far end
        const reach = r * (this.arm(i, -way) - (i === 1 ? 0 : NOSE)) * way, hit = this.wall(x + Math.sin(b.yaw) * reach, z + Math.cos(b.yaw) * reach, i, ds);
        if (hit) { x += hit.nx * hit.depth; z += hit.nz * hit.depth; }
      }
      b.yaw = lean(yaw, Math.atan2((x - nx) * way, (z - nz) * way));
      b.x = nx + Math.sin(b.yaw) * near; b.z = nz + Math.cos(b.yaw) * near;
    }
  }
  /** Where that puts the nose, the hinges and the tail. */
  private lie(): void {
    const at = this.bogies.flatMap((b, i) => [this.arm(i, 1), -this.arm(i, -1)].map((d) => ({ x: b.x - Math.sin(b.yaw) * d, z: b.z - Math.cos(b.yaw) * d })));
    this.x = at.map((p) => p.x); this.z = at.map((p) => p.z);
  }

  /** A wall beside one of the sections, and the way out: only little by little, or it would jump. */
  private wall(x: number, z: number, i: number, ds: number): Contact | undefined {
    const y = (this.y[i * 2] + this.y[i * 2 + 1]) / 2, hit = this.ground.touch(x, z, HALF, y + 0.6, y + 3.2);
    return hit && { ...hit, depth: Math.min(hit.depth + 1e-3, 0.05 + ds * 1.5) };
  }
  /** Walls stop the driven end head on, and turn it along them otherwise. */
  private steerClear(b: Bogie, way: 1 | -1, ds: number): void {
    const i = way > 0 ? 0 : 2, reach = this.arm(i, way) - NOSE;
    for (const at of [reach, reach, 0]) {
      const hx = -Math.sin(b.yaw) * way, hz = -Math.cos(b.yaw) * way, hit = this.wall(b.x + hx * at, b.z + hz * at, i, ds);
      if (!hit) continue;
      b.x += hit.nx * hit.depth; b.z += hit.nz * hit.depth;
      const into = -(hx * hit.nx + hz * hit.nz);
      if (into <= 0 || !at) continue;
      const hard = Math.abs(this.v) * into;
      if (hard > 1) this.onBump(hard);
      if (into > 0.6) { this.v *= hard > 3 ? -0.15 : 0; return; }
      b.yaw += Math.sign(hz * hit.nx - hx * hit.nz) * Math.min(Math.asin(into) * 0.5, 0.02 + ds * 0.25); // to the side with open air
      this.v *= 1 - into * 0.1;
    }
  }
}
