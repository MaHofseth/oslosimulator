/**
 * A train of cars off its rails, as the metro's: only the first car is driven, and the others follow in its track, coupling after coupling,
 * as if it laid rails behind it. So nothing that the cars behind come near can stop the train or throw the first one about: where it got
 * through, they do too, and if one of them would still cut a corner, the track is moved out a little for it.
 *
 * Backing, the train goes back the way it came, the first car along with the rest, and steering swings its nose round, as for turning in
 * several goes. Once it is back where it left the rails, it goes on as its last car points. No graphics here.
 */
import { TRAM, type Weather } from '../sim/tram';
import type { Pose } from '../sim/types';
import type { Plan } from '../vehicle/plan';
import { HOLD, Loose } from './loose';
import type { Contact, Controls, Ground } from './physics';

export const TRAIN = {
  accel: 7, power: 150, top: 130 / 3.6, reverse: 40 / 3.6, brake: 14,
  /** Sideways in a bend, m/s2, and the tightest one its rear wheels take, metres: any tighter and the cars would be folded into each other. */
  side: 16, radius: 17,
  /** Most the first car may stand askew to the second. */
  fold: 1.05,
  /** Metres of its track that it remembers behind its last car. */
  memory: 600,
};
/** Half the width that a wall is felt at, how far in from the nose its round front is, and where the fjord begins. */
const HALF = 1.35, NOSE = 1.3, SHORE = 0.25;
/** The track is kept as a point every so many metres; the longest step; and seconds in the air on leaving the rails. */
const EVERY = 0.4, STEP = 0.25, HOP = 0.55;
const G = 9.81;
const turned = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, most: number): number => Math.max(-most, Math.min(most, v));

/** Where the coupling behind the first car has been, with which way that car pointed there. */
interface Spot { x: number; z: number; yaw: number }
/** The same in the track that the cars behind follow: `x` and `z`, moved out by `ox` and `oz` where one of them would else have met a wall. */
interface Mark extends Spot { ox: number; oz: number }
const mark = (s: Spot): Mark => ({ x: s.x, z: s.z, yaw: s.yaw, ox: 0, oz: 0 });

/** Whether a vehicle is cars coupled together, each on its own wheels, and not one tram with joints. */
export const isTrain = (plan: Plan): boolean => plan.sections.length > 2 && plan.sections.every((s) => s.rests.every((r) => !plan.pivots.includes(r)));
/** Off the rails: a tram that bends (loose.ts), or a train that follows its first car. */
export type OffRails = Loose | Train;
export const offRails = (ground: Ground, from: (back: number) => Pose, v: number, weather: Weather, plan: Plan): OffRails => (isTrain(plan) ? new Train(ground, from, v, weather, plan) : new Loose(ground, from, v, weather, plan));

export class Train {
  /** Forwards, m/s. */
  v: number;
  /** Which way the first car turns, 1/m, positive to the right, and how fast its rear is sliding that way, m/s. */
  bend = 0;
  slide = 0;
  /** Seconds in the water. */
  wet = 0;
  /** Ran into something, at so many m/s. */
  onBump: (speed: number) => void = () => {};
  /** It always finds a way back, so it never has to hop out of a corner. */
  readonly hopping = false;
  /** Metres behind the nose: the nose, the couplings and the tail; the rear wheels of the first car, and the coupling behind them. */
  private readonly joints: readonly number[]; private readonly wheels: number; private readonly hook: number;
  /** The first car: the coupling behind it, and which way it points. Yaw is as everywhere here: 0 is towards -z. */
  private lead: Spot;
  /** The track of that coupling, the oldest first. The last mark is no further on than where the coupling is now. */
  private marks: Mark[] = [];
  /** At each of the joints, and the mark each lies by. */
  private x: number[] = []; private y: number[] = []; private z: number[] = []; private by: number[] = [];
  /** The mark just behind the last car, and how many of the oldest marks lie where it has not been, laid as it backs on past its own track. */
  private last = 0; private fresh = 0;
  /** Backing: how far the first car is swung out from the way it stood there. */
  private swing = 0;
  private age = 0; private bumped = -1;

  /** `from` is the train on its rails, by metres behind the nose. */
  constructor(private readonly ground: Ground, from: (back: number) => Pose, v: number, public weather: Weather, plan: Plan) {
    this.joints = [0, ...plan.pivots, plan.length]; this.hook = this.joints[1]; this.wheels = plan.sections[0].rests[1];
    this.feelers = Array.from({ length: 8 }, (_, i) => this.hook - NOSE - (i * (this.hook - NOSE - 1.5)) / 7);
    const { hook, joints: J } = this, at = (back: number): Spot => { const a = from(back - hook), b = from(back); return { x: b.x, z: b.z, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; };
    this.lead = at(hook);
    for (let d = plan.length; d > hook; d -= EVERY) this.marks.push(mark(at(d)));
    this.v = v;
    this.y = J.map((d) => from(d).y);
    this.settle();
  }

  /** A place on the train by metres behind its nose, or ahead of it if negative. */
  pose(back: number): Pose {
    const { x, z, joints: J } = this;
    let i = 0;
    while (i < J.length - 2 && back > J[i + 1]) i++;
    const f = (back - J[i]) / (J[i + 1] - J[i]), dx = x[i] - x[i + 1], dz = z[i] - z[i + 1], l = Math.hypot(dx, dz) || 1, up = this.high(i);
    return { x: x[i] - dx * f, y: up + (this.high(i + 1) - up) * f, z: z[i] - dz * f, dx: dx / l, dz: dz / l };
  }
  /** Car after car hops off the rails. */
  private high(i: number): number { const t = (this.age - this.joints[i] * 0.008) / HOP; return this.y[i] + (t > 0 && t < 1 ? Math.sin(t * Math.PI) * 0.6 : 0); }

  step(dt: number, c: Readonly<Controls>): void {
    this.age += dt;
    const n = Math.max(1, Math.ceil(dt * 60), Math.ceil((Math.abs(this.v) * dt) / STEP)), was = this.lead;
    for (let i = 0; i < n; i++) this.move(dt / n, c);
    const far = Math.hypot(this.lead.x - was.x, this.lead.z - was.z);
    if (far > 1e-4) this.widen(far);
    this.wet = this.y[this.v < 0 ? this.y.length - 1 : 0] < SHORE ? this.wet + dt : 0;
  }

  private move(dt: number, c: Readonly<Controls>): void {
    const { v, y } = this, hold = HOLD[this.weather], fast = Math.abs(v), turn = clamp(c.turn, 1), slope = (y[0] - y[y.length - 1]) / this.joints[this.joints.length - 1];
    // With the wheels straight the handbrake stops it. In a turn it throws the rear of the first car out instead.
    const drifts = c.handbrake && !!turn && v > 4, brakes = (c.handbrake && !drifts) || (c.gas < 0 && v > 0.3) || (c.gas > 0 && v < -0.3);
    let pull = 0, drag = c.gas && !brakes ? 0.2 : 1.5 + 0.05 * fast;
    if (c.gas > 0 && v >= -0.3) pull = v < TRAIN.top ? c.gas * Math.min(TRAIN.accel, TRAIN.power / Math.max(1, fast)) * (drifts ? 0.5 : 1) : 0;
    else if (c.gas < 0 && v <= 0.3) pull = v > -TRAIN.reverse ? c.gas * TRAIN.accel * 0.6 : 0;
    if (brakes) { pull = 0; drag = TRAIN.brake * hold; } else if (drifts) drag = 1.5;
    if (c.boost && c.gas < 0) drag += v > 0.3 ? TRAM.superBrake : 0;
    else if (c.boost && v < TRAM.boostTop) { pull += TRAM.boostAccel; drag = 0; }
    if (!pull && fast < 0.6) drag += 4; // it holds itself on hills
    const next = v + (pull - (pull * slope > 0 ? 0 : G * 0.5 * slope)) * dt; // the motors make up for the hills
    this.v = Math.abs(next) <= drag * dt ? 0 : next - Math.sign(next) * drag * dt;

    const most = Math.min(1 / TRAIN.radius, (TRAIN.side * hold * (drifts ? 1.4 : 1)) / Math.max(1, v * v)), want = turn * most;
    this.bend += clamp(want - this.bend, (dt * (want * this.bend < 0 || !want ? 7 : 4)) / TRAIN.radius);
    this.slide += ((drifts ? -Math.sign(this.bend) * Math.min(1, Math.abs(this.bend) / most) * 5 : 0) - this.slide) * Math.min(1, dt * 6);
    if (this.v > 0) this.ahead(this.v * dt, dt, turn); else if (this.v < 0) this.back(-this.v * dt);
  }

  // ---------- going ahead ----------

  /** The first car goes on as it is steered, or as the walls turn it. If it can't, it stops: it can always go back the way it came. */
  private ahead(ds: number, dt: number, turn: number): void {
    const was = this.lead, before = this.depths(was), least = 1 / TRAIN.radius;
    for (const [bend, slide] of [[this.bend, this.slide], [this.bend, 0], [0, 0], [-this.bend, 0], [least, 0], [-least, 0]]) {
      const to = this.clear(this.roll(was, bend, ds, slide * dt), ds, turn);
      if (!to || !this.room(to, before)) { this.slide = 0; continue; }
      this.lead = to; this.swing = 0;
      this.settle(ds);
      return;
    }
    const hard = this.v;
    this.v = hard > 3 ? hard * -0.15 : 0; this.bend = 0;
    if (hard > 1) this.onBump(hard);
  }
  /** The first car `ds` further on: its rear wheels roll the way it points, and its coupling comes along behind them. */
  private roll(m: Spot, bend: number, ds: number, slip: number): Spot {
    const over = this.hook - this.wheels, yaw = this.unfolded(m.yaw - bend * ds);
    const px = m.x - Math.sin(m.yaw) * over, pz = m.z - Math.cos(m.yaw) * over;
    return { x: px - Math.sin(yaw) * (ds - over) + Math.cos(yaw) * slip, z: pz - Math.cos(yaw) * (ds - over) - Math.sin(yaw) * slip, yaw };
  }
  /** No further askew to the second car than the gangway between them takes. */
  private unfolded(yaw: number): number { const { x, z } = this, a = Math.atan2(x[2] - x[1], z[2] - z[1]); return a + clamp(turned(yaw - a), TRAIN.fold); }

  /** Places along the first car where walls are felt, metres ahead of its coupling: the nose first. */
  private readonly feelers: readonly number[];
  private feel(m: Spot, at: number): Contact | undefined { const h = (this.y[0] + this.y[1]) / 2; return this.ground.touch(m.x - Math.sin(m.yaw) * at, m.z - Math.cos(m.yaw) * at, HALF, h + 0.7, h + 3.2); }
  private depths(m: Spot): number[] { return this.feelers.map((at) => this.feel(m, at)?.depth ?? 0); }

  /** Off the walls beside it, turned along the one ahead of it. Nothing if it runs straight into that. */
  private clear(m: Spot, ds: number, turn: number): Spot | undefined {
    const pivot = this.hook - this.wheels;
    let { x, z, yaw } = m;
    for (let round = 0; round < 2; round++) for (const [i, at] of this.feelers.entries()) {
      const hit = this.feel({ x, z, yaw }, at);
      if (!hit) continue;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), into = -(fx * hit.nx + fz * hit.nz), depth = Math.min(hit.depth + 1e-3, 0.05 + ds * 1.5);
      if (i === 0 && into > 0.9 && !turn) return undefined; // head on
      // To the right of it is (-fz, fx). A push there turns it round its rear wheels, the more the nearer the nose; what is left moves it.
      const side = hit.nx * -fz + hit.nz * fx, arm = at - pivot;
      if (arm > 3) {
        const way = i === 0 && into > 0.9 ? Math.sign(turn) : Math.sign(side) || 1;
        yaw = this.unfolded(yaw - way * (Math.max(depth * Math.abs(side), i === 0 ? depth * Math.max(0, into) : 0) / arm));
        if (i === 0 && into > 0) {
          if (this.v * into > 3 && this.age - this.bumped > 0.4) { this.bumped = this.age; this.onBump(this.v * into); }
          this.v *= 1 - into * Math.min(0.08, ds * 0.25);
        }
        x += hit.nx * depth * 0.35; z += hit.nz * depth * 0.35;
      } else { x += hit.nx * depth; z += hit.nz * depth; }
    }
    return { x, z, yaw: this.eased(m.yaw, yaw, ds) };
  }
  /** From one way of pointing towards another, the nose moving no faster sideways than a train looks right doing. */
  private eased(from: number, to: number, ds: number): number { return from + clamp(turned(to - from), (0.06 + ds * 1.5) / this.hook); }
  /** Whether the first car can be there: not off the edge of the world, and no deeper in a wall than it was, but for leaning on one. */
  private room(m: Spot, before: readonly number[]): boolean {
    const nose = this.hook, h = this.y[0];
    if (this.ground.height(m.x - Math.sin(m.yaw) * nose, m.z - Math.cos(m.yaw) * nose, h) === undefined) return false;
    return this.depths(m).every((d, i) => d <= 0.12 || d <= before[i] + 1e-6);
  }

  // ---------- going back ----------

  /** The coupling behind the first car goes back along its track, and the car as it stood there, but for where it is steered. */
  private back(ds: number): void {
    const { marks, lead: was, swing: swung } = this;
    if (this.last * EVERY < ds + 1) this.reach(ds + 2);
    const { x: X, z: Z } = this, tail = X.length - 1;
    let left = ds, at: Spot = was;
    const stood = turned(was.yaw - this.swing); // as it stood here on the way out
    let yaw = stood;
    while (left > 0 && marks.length > 1) {
      const o = marks[marks.length - 1], m = { x: o.x - o.ox, z: o.z - o.oz, yaw: o.yaw }, d = Math.hypot(at.x - m.x, at.z - m.z); // where that car itself was
      if (d <= left) { left -= d; at = m; yaw = m.yaw; marks.pop(); continue; }
      const f = left / d; yaw += turned(m.yaw - yaw) * f; at = { x: at.x + (m.x - at.x) * f, z: at.z + (m.z - at.z) * f, yaw }; left = 0;
    }
    // Pushed back it swings in behind the others by itself, if it is not steered.
    const old = this.swing * (this.bend ? 1 : Math.exp(-ds / 14)), want = clamp(old + this.bend * ds, TRAIN.fold * 0.6), before = this.depths(was);
    // Swung out it may meet a wall that it did not on the way out: that turns it back in, and if it can't, nothing moves.
    let held = true;
    for (let swing of want === old ? [old] : [want, old]) {
      for (let round = 0; round < 3; round++) for (const arm of this.feelers) {
        const a = yaw + swing, hit = swing && arm > 3 ? this.feel({ x: at.x, z: at.z, yaw: a }, arm) : undefined;
        if (hit) swing = clamp(swing - (Math.min(hit.depth + 1e-3, 0.05 + ds) * (hit.nx * Math.cos(a) - hit.nz * Math.sin(a))) / arm, TRAIN.fold * 0.6);
      }
      swing = turned(this.eased(was.yaw, yaw + swing, ds) - yaw);
      const to = { x: at.x, z: at.z, yaw: turned(yaw + swing) };
      if (swing && !this.depths(to).every((d, i) => d <= 0.12 || d <= before[i] + 1e-6)) continue;
      this.swing = swing; this.lead = to; held = false;
      break;
    }
    if (held) { marks.push(mark({ x: at.x, z: at.z, yaw })); this.v = 0; return; }
    const wx = X[tail], wz = Z[tail];
    this.settle(ds);
    // Where its last car has not been before, there may be a wall behind it.
    const h = this.y[tail], bx = this.x[tail], bz = this.z[tail], a = Math.atan2(bx - this.x[tail - 1], bz - this.z[tail - 1]);
    const touch = (px: number, pz: number): number => this.ground.touch(px - Math.sin(a) * NOSE, pz - Math.cos(a) * NOSE, HALF, h + 0.7, h + 3.2)?.depth ?? 0;
    const now = this.last < this.fresh ? touch(bx, bz) : 0;
    if ((now > 0.15 && now > touch(wx, wz) + 1e-4) || this.ground.height(bx, bz, h) === undefined) {
      marks.push(mark({ x: at.x, z: at.z, yaw })); this.lead = was; this.swing = swung; this.settle(ds);
      if (this.last > 1) { const cut = Math.min(this.last - 1, this.fresh); marks.splice(0, cut); this.fresh -= cut; this.last -= cut; } // to be laid anew, another way
      if (this.v < -1) this.onBump(-this.v);
      this.v = 0;
    }
  }
  /** Lays `more` metres of track behind the oldest, straight on from it, or bent a little the way it is steered. */
  private reach(more: number): void {
    const { marks } = this, laid: Mark[] = [], a = marks[0], b = marks[Math.min(marks.length - 1, 4)];
    let { x, z } = a, yaw = Math.atan2(a.x - b.x, a.z - b.z);
    for (let d = 0; d < more; d += EVERY) { yaw += this.bend * 0.5 * EVERY; x += Math.sin(yaw) * EVERY; z += Math.cos(yaw) * EVERY; laid.unshift(mark({ x, z, yaw })); }
    marks.unshift(...laid); this.fresh += laid.length; this.last += laid.length;
  }

  // ---------- the cars behind ----------

  /** How long a car is seen from above, on a hill. */
  private flat(i: number): number { const l = this.joints[i + 1] - this.joints[i]; return Math.sqrt(Math.max(l * l * 0.5, l * l - (this.y[i] - this.y[i + 1]) ** 2)); }

  /** Marks where the first car is, and hangs the others on its track: each coupling where the track is a car's length from the one before it. */
  private settle(ds = 0): void {
    const { marks, lead } = this, X: number[] = [], Z: number[] = [], front = this.flat(0);
    const last = marks[marks.length - 1];
    if (!last || Math.hypot(lead.x - last.x, lead.z - last.z) >= EVERY) if (this.v >= 0) marks.push(mark(lead));
    X[0] = lead.x - Math.sin(lead.yaw) * front; Z[0] = lead.z - Math.cos(lead.yaw) * front; X[1] = lead.x; Z[1] = lead.z;
    // By the first car the track is where that car runs, moved out or not.
    for (let j = marks.length - 1; j >= 0; j--) {
      const m = marks[j], far = Math.hypot(m.x - m.ox - lead.x, m.z - m.oz - lead.z), out = Math.hypot(m.ox, m.oz), most = far * 0.3; if (far > 12) break;
      if (out > most) { const f = most / out; m.x -= m.ox * (1 - f); m.z -= m.oz * (1 - f); m.ox *= f; m.oz *= f; }
    }
    const by = [0, marks.length - 1];
    let k = marks.length - 1, ax = lead.x, az = lead.z; // on the piece of track from a to mark k
    for (let i = 2; i < this.joints.length; i++) {
      const cx = X[i - 1], cz = Z[i - 1], l = this.flat(i - 1);
      while (k > 0 && Math.hypot(marks[k].x - cx, marks[k].z - cz) < l) { ax = marks[k].x; az = marks[k].z; k--; }
      const m = marks[k], ux = m.x - ax, uz = m.z - az, wx = ax - cx, wz = az - cz, A = ux * ux + uz * uz, B = wx * ux + wz * uz, C = wx * wx + wz * wz - l * l;
      // Past the end of the track it lies straight on.
      const t = A > 1e-9 ? (-B + Math.sqrt(Math.max(0, B * B - A * C))) / A : 0;
      ax += ux * t; az += uz * t; by[i] = k;
      // Where the track doubles back on itself, after going back and forth, that place may lie far off all at once: it gets there a little at a time.
      let px = ax, pz = az; const ox = this.x[i], oz = this.z[i], far = ds ? Math.hypot(ax - ox, az - oz) : 0, most = 0.02 + ds * 1.7;
      if (far > most) { px = ox + ((ax - ox) * most) / far; pz = oz + ((az - oz) * most) / far; const d = Math.hypot(px - cx, pz - cz) || 1; px = cx + ((px - cx) * l) / d; pz = cz + ((pz - cz) * l) / d; }
      X[i] = px; Z[i] = pz;
    }
    const old = k - Math.floor(TRAIN.memory / EVERY);
    if (old > 0) { marks.splice(0, old); k -= old; for (let i = 1; i < by.length; i++) by[i] -= old; this.fresh = Math.max(0, this.fresh - old); }
    this.last = k; this.fresh = Math.min(this.fresh, marks.length);
    this.x = X; this.z = Z; this.by = by;
    if (ds) { const most = 0.02 + ds * 0.5; this.y = this.y.map((h, i) => h + clamp((this.ground.height(X[i], Z[i], h) ?? h) - h, most)); }
  }

  /** Where one of the cars behind would cut through a corner or scrape along a wall, its track is moved out from it, a little at a time. */
  private widen(far: number): void {
    const { x: X, z: Z, y: Y, marks, by } = this, most = 0.02 + far * 0.8;
    for (let i = 1; i < X.length - 1; i++) {
      const h = (Y[i] + Y[i + 1]) / 2, mx = (X[i] + X[i + 1]) / 2, mz = (Z[i] + Z[i + 1]) / 2, half = Math.hypot(X[i] - mx, Z[i] - mz);
      let worst: Contact | undefined;
      for (const f of [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.92]) {
        // From the track, which is clear, in to the side of the car: the first wall on that way is the one to stay on this side of.
        const m = marks[Math.max(0, Math.round(by[i] + (by[i + 1] - by[i]) * f))], x = X[i] + (X[i + 1] - X[i]) * f, z = Z[i] + (Z[i + 1] - Z[i]) * f, ux = x - m.x, uz = z - m.z, n = Math.ceil(Math.hypot(ux, uz) / 0.4);
        for (let k = 0; k <= n; k++) {
          const t = n ? k / n : 1, hit = this.ground.touch(m.x + ux * t, m.z + uz * t, HALF, h + 0.7, h + 3.2);
          if (!hit || hit.depth < 0.02) continue;
          const depth = hit.depth - (1 - t) * (ux * hit.nx + uz * hit.nz);
          if (depth > (worst?.depth ?? 0.02)) worst = { ...hit, depth };
          if (k) break;
        }
      }
      if (!worst) continue;
      const out = Math.min(worst.depth, most);
      // Along the whole car, and fading out within a few metres of its ends, but not by the first car's own coupling.
      for (let j = Math.max(0, by[i + 1] - 30); j < Math.min(marks.length, by[i] + 30); j++) {
        const m = marks[j], d = Math.hypot(m.x - mx, m.z - mz); if (d > half + 9) continue;
        const w = Math.min(1, Math.hypot(m.x - X[1], m.z - Z[1]) / 6) * (d < half ? 1 : 0.5 * (1 + Math.cos((Math.PI * (d - half)) / 9))), dx = worst.nx * out * w, dz = worst.nz * out * w;
        if ((this.ground.touch(m.x + dx, m.z + dz, 1, h + 0.7, h + 3.2)?.depth ?? 0) > 0.05) continue; // not into the wall across the street
        m.x += dx; m.z += dz; m.ox += dx; m.oz += dz;
      }
    }
  }
}
