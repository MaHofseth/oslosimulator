/**
 * The tram off its rails. One end is driven like a car in an arcade game, the front when going ahead and the rear when
 * backing: quick, glued to the street and easy to drift. Nothing real about that, but the rest is: stiff sections with hinges between them, wheels under some, and those only roll the way they
 * point. So it bends through corners, and never stretches or comes apart whatever it runs into. No graphics here.
 */
import { TRAM, type Weather } from '../sim/tram';
import type { Pose } from '../sim/types';
import { SL18, type Plan } from '../vehicle/plan';
import { type Contact, type Controls, type Ground } from './physics';

const G = 9.81, STEP = 0.25;
/** Metres behind the nose: nose, hinges and tail of an SL18, and the middle of each bogie. */
export const JOINTS = [0, ...SL18.pivots, SL18.length], AXLES = SL18.axles.map(([, d]) => d);
export const LOOSE = { accel: 8, power: 160, top: 150 / 3.6, reverse: 50 / 3.6, brake: 15, /** Sideways in a bend, m/s2: about 2.4 g. */ side: 24, radius: 10, /** Most a hinge bends. */ hinge: 0.85 };
/** What the weather leaves of that. Enough to notice, never enough to be stuck or helpless. */
export const HOLD: Record<Weather, number> = { clear: 1, rain: 0.88, snow: 0.72 };
const HALF = 1.3, NOSE = 1.2, SHORE = 0.25; // metres: half its width, how far in from an end it touches things, and where the fjord begins
const HOP = 0.55; // seconds in the air on leaving the rails, one section after the other
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));
const lean = (from: number, to: number) => from + clamp(turned(to - from), LOOSE.hinge);
/** The directions of the sections, rearwards, from their hinges and ends. */
const turns = (x: readonly number[], z: readonly number[]) => x.slice(1).map((v, i) => Math.atan2(v - x[i], z[i + 1] - z[i]));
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
  /** The nose, the hinges and the tail, and the last of them; the section each bogie carries; and the bogie under each section, or -1 where it hangs. */
  private readonly joints: readonly number[]; private readonly tail: number;
  private readonly axles: readonly number[]; private readonly under: readonly number[]; private readonly over: readonly number[];
  private readonly length: number;
  /** At each of the joints. */
  private x: number[]; private y: number[]; private z: number[];
  private age = 0;
  private steer = 0;
  /** Seconds on the gas without getting anywhere, and the hop that frees it. */
  private idle = 0;
  private hop?: { t: number; x: number; z: number; yaws: number[]; toX: number; toZ: number; yaw: number };

  /** `from` is the tram on its rails, by metres behind the nose. */
  constructor(private readonly ground: Ground, from: (back: number) => Pose, v: number, public weather: Weather = 'clear', plan: Plan = SL18) {
    this.length = plan.length; this.joints = [0, ...plan.pivots, plan.length]; this.tail = plan.pivots.length + 1;
    this.axles = plan.axles.map(([, d]) => d); this.under = plan.axles.map(([i]) => i); this.over = plan.sections.map((_, i) => this.under.indexOf(i));
    const { joints: J, under } = this, at = J.map((d) => { const { x, y, z } = from(d); return { x, y, z }; });
    this.x = at.map((p) => p.x); this.y = at.map((p) => p.y); this.z = at.map((p) => p.z);
    this.bogies = this.axles.map((d, k) => { const i = under[k], a = at[i], b = at[i + 1], f = (d - J[i]) / (J[i + 1] - J[i]); return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; });
    this.v = v;
    this.follow(1, 0); // in a curve the track is a little longer than the tram
    this.lie();
  }

  /** A place on the tram by metres behind its nose, or ahead of it if negative. */
  pose(back: number): Pose {
    const { x, z, joints: J } = this;
    let i = 0;
    while (i < this.tail - 1 && back > J[i + 1]) i++;
    const f = (back - J[i]) / (J[i + 1] - J[i]), dx = x[i] - x[i + 1], dz = z[i] - z[i + 1], l = Math.hypot(dx, dz) || 1, up = this.high(i);
    return { x: x[i] - dx * f, y: up + (this.high(i + 1) - up) * f, z: z[i] - dz * f, dx: dx / l, dz: dz / l };
  }
  private high(i: number): number { const t = (this.age - this.joints[i] * 0.012) / HOP; return this.y[i] + (this.hop ? Math.sin(this.hop.t * Math.PI) * 3 : 0) + (t > 0 && t < 1 ? Math.sin(t * Math.PI) * 0.7 : 0); }

  /** The joint nearest the middle. */
  private get mid(): number { return this.tail >> 1; }
  /** How near a wall a hinge may come, and by how much it may lean on it. The ends are round, so there it is the middle of that round that counts: `f` of the way to the `next` hinge. */
  private corner(i: number) { const { joints: J, tail } = this, round = i === 0 || i === tail, next = i === 0 ? 1 : tail - 1; return { next, f: round ? NOSE / Math.abs(J[i] - J[next]) : 0, r: round ? HALF - 0.1 : 0.6, slack: round ? 0.12 : 0.42 }; }

  /** In the air, on its way out of a corner it was wedged in. */
  get hopping(): boolean { return !!this.hop; }

  step(dt: number, c: Readonly<Controls>): void {
    this.age += dt;
    if (this.hop) return this.fly(dt);
    const { x, z } = this;
    const n = Math.max(1, Math.ceil(dt * 60), Math.ceil((Math.abs(this.v) * dt) / STEP));
    for (let i = 0; i < n; i++) this.move(dt / n, c);
    this.wet = this.y[this.v < 0 ? this.tail : 0] < SHORE ? this.wet + dt : 0;
    // Folded up between two walls there may be no way out but up. Straight on against one, it can still back away.
    this.idle = c.gas && Math.hypot(this.x[this.mid] - x[this.mid], this.z[this.mid] - z[this.mid]) < dt ? this.idle + dt : Math.max(0, this.idle - dt * 2);
    const yaws = turns(this.x, this.z);
    if (this.idle > (yaws.some((a, i) => i && Math.abs(turned(a - yaws[i - 1])) > 0.4) ? 1 : 3)) { this.idle = 0; this.free(yaws); }
  }

  /** Looks for the nearest place to lie stretched out, and hops there. */
  private free(yaws: number[]): void {
    const { x, z, y, tail, mid, length: LENGTH } = this, mx = (x[mid] + x[tail - mid]) / 2, mz = (z[mid] + z[tail - mid]) / 2, along = Math.atan2(x[tail] - x[0], z[tail] - z[0]), h = y[mid];
    const open = (px: number, pz: number, r: number) => !this.ground.touch(px, pz, r, h + 0.6, h + 3.2) && this.ground.height(px, pz, h) !== undefined;
    for (let away = 0; away <= 16; away++) for (let k = 0; k < (away ? 12 : 1); k++) {
      const a = (k * Math.PI) / 6, cx = mx + Math.sin(a) * away, cz = mz + Math.cos(a) * away;
      if (!open(cx, cz, HALF)) continue;
      let through = false; // never to the far side of a wall
      for (let d = 0.2; d < away && !through; d += 0.2) through = !open(mx + Math.sin(a) * d, mz + Math.cos(a) * d, 0.12);
      if (through) continue;
      for (let n = 0; n < 24; n++) {
        const yaw = along + Math.ceil(n / 2) * (n % 2 ? 1 : -1) * (Math.PI / 24), at = (d: number) => [cx + Math.sin(yaw) * d, cz + Math.cos(yaw) * d] as const;
        let room = true;
        for (let d = -LENGTH / 2; d <= LENGTH / 2 && room; d += LENGTH / 24) room = open(...at(d), HALF + 0.1);
        if (!room) continue;
        const [toX, toZ] = at(-LENGTH / 2);
        this.hop = { t: 0, x: x[0], z: z[0], yaws, toX, toZ, yaw };
        this.v = this.bend = this.slide = 0;
        return;
      }
    }
  }
  private fly(dt: number): void {
    const h = this.hop!, t = (h.t = Math.min(1, h.t + dt / 0.8)), k = t * t * (3 - 2 * t);
    this.lay(h.yaws.map((a) => a + turned(h.yaw - a) * k), 0, h.x + (h.toX - h.x) * k, h.z + (h.toZ - h.z) * k);
    this.y = this.y.map((y, i) => this.ground.height(this.x[i], this.z[i], y) ?? y);
    if (t === 1) this.hop = undefined;
  }

  private move(dt: number, c: Readonly<Controls>): void {
    const { v, y } = this, hold = HOLD[this.weather], fast = Math.abs(v), slope = (y[0] - y[this.tail]) / this.length;
    // With the wheels straight the handbrake stops it. In a turn it throws the tail out instead, and hardly costs any speed.
    this.steer = clamp(c.turn, 1);
    const drifts = c.handbrake && !!c.turn && fast > 4, brakes = (c.handbrake && !drifts) || (c.gas < 0 && v > 0.3) || (c.gas > 0 && v < -0.3);
    let pull = 0, drag = c.gas && !brakes ? 0.2 : 1.5 + 0.05 * fast;
    if (c.gas > 0 && v >= -0.3) pull = v < LOOSE.top ? c.gas * Math.min(LOOSE.accel, LOOSE.power / Math.max(1, fast)) * (drifts ? 0.5 : 1) : 0;
    else if (c.gas < 0 && v <= 0.3) pull = v > -LOOSE.reverse ? c.gas * LOOSE.accel * 0.7 : 0;
    if (brakes) { pull = 0; drag = LOOSE.brake * hold; } else if (drifts) drag = 1.5;
    if (c.boost && c.gas < 0) drag += v > 0.3 ? TRAM.superBrake : 0;
    else if (c.boost && v < TRAM.boostTop) { pull += TRAM.boostAccel; drag = 0; }
    if (!pull && fast < 0.6) drag += 4; // it holds itself on hills
    // Hills are only felt when rolling: on the gas, the motors make up for them.
    const next = v + (pull - (pull * slope > 0 ? 0 : G * 0.5 * slope)) * dt;
    this.v = Math.abs(next) <= drag * dt ? 0 : next - Math.sign(next) * drag * dt;

    // It sticks to the street far better than any wheels could, and the steering answers at once.
    const most = Math.min(1 / LOOSE.radius, (LOOSE.side * hold * (drifts ? 1.4 : 1)) / Math.max(1, v * v)), want = this.steer * most;
    this.bend += clamp(want - this.bend, (dt * (want * this.bend < 0 || !want ? 9 : 5)) / LOOSE.radius);
    this.slide += (-Math.sign(this.bend) * Math.min(1, Math.abs(this.bend) / most) * (drifts ? 9 : fast > 4 ? (1 - hold) * 2.5 : 0) - this.slide) * Math.min(1, dt * 6);
    if (this.v) this.drive(this.v * dt, dt);
  }

  /** Moves the driven end, and lets the rest follow. If that would put any of it in a wall, it goes less wildly, or not at all. */
  private drive(ds: number, dt: number): void {
    const was = this.bogies, { x, z, v } = this, slip = this.slide * dt, end = ds < 0 ? this.tail : 0;
    for (const [bend, slide] of [[this.bend, slip], [this.bend, 0], [0, 0], [-this.bend, 0], [1 / LOOSE.radius, 0], [-1 / LOOSE.radius, 0]]) {
      this.bogies = was.map((b) => ({ ...b })); this.v = v;
      this.pull(ds, bend, slide);
      const far = Math.max(...this.x.map((_, i) => Math.hypot(this.x[i] - x[i], this.z[i] - z[i]))), most = 0.03 + Math.abs(ds) * 2.5;
      if (far > most) this.ease(ds, most / far, x, z);
      if (this.ground.height(this.x[end], this.z[end], this.y[end]) !== undefined && !this.x.some((_, i) => this.jammed(i, x, z))) {
        const most = 0.02 + Math.abs(ds) * 0.5;
        this.y = this.y.map((y, i) => y + clamp((this.ground.height(this.x[i], this.z[i], y) ?? y) - y, most));
        return;
      }
      this.slide = 0;
    }
    this.bogies = was; this.x = x; this.z = z;
    this.v = v * -0.25;
    if (Math.abs(v) > 1) this.onBump(Math.abs(v));
  }
  private pull(ds: number, bend: number, slip: number): void {
    const way = ds < 0 ? -1 : 1, lead = this.bogies[way > 0 ? 0 : this.bogies.length - 1];
    lead.yaw -= bend * ds;
    lead.x -= Math.sin(lead.yaw) * ds; lead.z -= Math.cos(lead.yaw) * ds;
    this.steerClear(lead, way, Math.abs(ds));
    this.follow(way, Math.abs(ds), slip);
    this.lie();
  }
  /** A small push from a wall can swing the far end of a section a long way. This does only a part of the turning, so that it takes a moment. */
  private ease(ds: number, part: number, wasX: readonly number[], wasZ: readonly number[]): void {
    const now = turns(this.x, this.z), end = ds < 0 ? this.tail : 0, rear = this.bogies.length - 1;
    const yaws = turns(wasX, wasZ).map((a, i) => a + turned(now[i] - a) * part), b = this.bogies[ds < 0 ? rear : 0], off = ds < 0 ? this.arm(rear, -1) : -this.arm(0, 1);
    const a = yaws[ds < 0 ? this.tail - 1 : 0];
    this.lay(yaws, end, b.x + Math.sin(a) * off, b.z + Math.cos(a) * off); // the driven end stays where it got to
  }
  /** Puts the stiff sections down one after the other from an end, 0 for the nose or the last for the tail, each in its own direction. */
  private lay(yaws: number[], end: number, x: number, z: number): void {
    const n = yaws.length, { joints: J } = this;
    if (end) for (let k = n - 2; k >= 0; k--) yaws[k] = lean(yaws[k + 1], yaws[k]); else for (let k = 1; k < n; k++) yaws[k] = lean(yaws[k - 1], yaws[k]);
    const steps = yaws.map((a, i) => { const l = (J[i + 1] - J[i]) * this.flat(i); return { x: Math.sin(a) * l, z: Math.cos(a) * l }; });
    if (end) for (const s of steps) { x -= s.x; z -= s.z; }
    yaws.forEach((yaw, i) => {
      const k = this.over[i];
      if (k >= 0) { const front = this.arm(k, 1); this.bogies[k] = { x: x + Math.sin(yaw) * front, z: z + Math.cos(yaw) * front, yaw }; }
      x += steps[i].x; z += steps[i].z;
    });
    this.lie();
  }
  /** Whether a hinge or an end is getting into a wall or through it. It may lean on one a little, or it would wedge itself, and coming out is always allowed. */
  private jammed(i: number, wasX: readonly number[], wasZ: readonly number[]): boolean {
    const { f, r, slack, next } = this.corner(i), y = this.y[i];
    const ax = wasX[i] + (wasX[next] - wasX[i]) * f, az = wasZ[i] + (wasZ[next] - wasZ[i]) * f, dx = this.x[i] + (this.x[next] - this.x[i]) * f - ax, dz = this.z[i] + (this.z[next] - this.z[i]) * f - az;
    let before = Infinity;
    for (let k = 0, n = Math.ceil((Math.hypot(dx, dz) / r) * 4); k <= n; k++) {
      const now = this.ground.touch(ax + (n && (dx * k) / n), az + (n && (dz * k) / n), r, y + 0.6, y + 3.2)?.depth ?? 0;
      if (now > slack && now > before + 1e-6) return true;
      before = now;
    }
    return false;
  }

  /** How long a piece of the tram is seen from above, on a hill. */
  private flat(i: number): number { const l = this.joints[i + 1] - this.joints[i]; return Math.sqrt(Math.max(0.5, 1 - ((this.y[i] - this.y[i + 1]) / l) ** 2)); }
  /** From the middle of a bogie to its hinge, or its end: the front one, or the rear one. */
  private arm(k: number, way: number): number { const { axles, joints: J } = this, i = this.under[k]; return (way > 0 ? axles[k] - J[i] : J[i + 1] - axles[k]) * this.flat(i); }

  /** Pulls the sections along by their hinges, from the driven end on. `slip` is how far the last one slides sideways. */
  private follow(way: 1 | -1, ds: number, slip = 0): void {
    const { joints: J, under } = this, n = this.bogies.length;
    for (let i = way > 0 ? 1 : n - 2; i >= 0 && i < n; i += way) {
      // Between two that have wheels there may hang one that has none, or they share a hinge.
      const ahead = this.bogies[i - way], b = this.bogies[i], back = this.arm(i - way, -way) * way, near = this.arm(i, way) * way, hung = under[i] - way, l = this.over[hung] < 0 ? (J[hung + 1] - J[hung]) * this.flat(hung) * way : 0, middle = i > 0 && i < n - 1;
      const hx = ahead.x + Math.sin(ahead.yaw) * back, hz = ahead.z + Math.cos(ahead.yaw) * back;
      // The piece without wheels hangs between two hinges: it only needs to reach.
      let nx = b.x - Math.sin(b.yaw) * near, nz = b.z - Math.cos(b.yaw) * near;
      const push = ds && l && this.wall((hx + nx) / 2, (hz + nz) / 2, i, ds);
      if (push) { nx += push.nx * push.depth * 2; nz += push.nz * push.depth * 2; }
      const yaw = l ? lean(ahead.yaw, Math.atan2((nx - hx) * way, (nz - hz) * way)) : ahead.yaw;
      nx = hx + Math.sin(yaw) * l; nz = hz + Math.cos(yaw) * l;
      // And the wheels roll towards where that hinge now is, if they do not slide.
      const far = middle ? 0.35 : 1;
      let x = b.x + Math.cos(b.yaw) * slip * far, z = b.z - Math.sin(b.yaw) * slip * far;
      if (ds) for (const r of [0, 1]) { // its wheels, and its far end
        const reach = r * (this.arm(i, -way) - (middle ? 0 : NOSE)) * way, hit = this.wall(x + Math.sin(b.yaw) * reach, z + Math.cos(b.yaw) * reach, i, ds);
        if (hit) { x += hit.nx * hit.depth; z += hit.nz * hit.depth; }
      }
      b.yaw = lean(yaw, Math.atan2((x - nx) * way, (z - nz) * way));
      b.x = nx + Math.sin(b.yaw) * near; b.z = nz + Math.cos(b.yaw) * near;
    }
  }
  /** Where that puts the nose, the hinges and the tail. */
  private lie(): void {
    const x: number[] = [], z: number[] = [];
    this.bogies.forEach((b, k) => {
      const i = this.under[k], front = this.arm(k, 1), rear = -this.arm(k, -1);
      x[i] = b.x - Math.sin(b.yaw) * front; z[i] = b.z - Math.cos(b.yaw) * front;
      x[i + 1] = b.x - Math.sin(b.yaw) * rear; z[i + 1] = b.z - Math.cos(b.yaw) * rear;
    });
    this.x = x; this.z = z;
  }

  /** A wall beside one of the sections, and the way out: only little by little, or it would jump. */
  private wall(x: number, z: number, i: number, ds: number): Contact | undefined {
    const k = this.under[i], y = (this.y[k] + this.y[k + 1]) / 2, hit = this.ground.touch(x, z, HALF, y + 0.6, y + 3.2);
    return hit && { ...hit, depth: Math.min(hit.depth + 1e-3, 0.05 + ds * 1.5) };
  }
  /** Walls stop the driven end head on, and turn it along them otherwise. */
  private steerClear(b: Bogie, way: 1 | -1, ds: number): void {
    const i = way > 0 ? 0 : this.bogies.length - 1, reach = this.arm(i, way) - NOSE;
    for (const at of [reach, reach, 0]) {
      const hx = -Math.sin(b.yaw) * way, hz = -Math.cos(b.yaw) * way, hit = this.wall(b.x + hx * at, b.z + hz * at, i, ds);
      if (!hit) continue;
      b.x += hit.nx * hit.depth; b.z += hit.nz * hit.depth;
      const into = -(hx * hit.nx + hz * hit.nz);
      if (into <= 0 || !at) continue;
      const hard = Math.abs(this.v) * into;
      if (hard > 1) this.onBump(hard);
      if (into > 0.93 && !this.steer) { this.v *= hard > 3 ? -0.3 : 0; return; } // straight on: it bounces off
      // Otherwise it swings along the wall and goes on, to the side with open air, or the one steered to if there is nothing in it.
      b.yaw += (into > 0.93 ? -Math.sign(this.steer) * way : Math.sign(hz * hit.nx - hx * hit.nz)) * Math.min(Math.asin(Math.min(1, into)) * 0.5, 0.03 + ds * 0.4);
      this.v *= 1 - into * Math.min(0.08, ds * 0.3);
    }
  }
}
