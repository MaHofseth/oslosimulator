/**
 * How a bicycle and an electric scooter go. Made for fun: they lean and turn at a touch, keep steady when it goes fast, and never throw
 * anybody off by themselves. No graphics here, and nothing of the city but what `Ground` and `Rails` answer.
 */
import type { Contact, Ground } from '../car/physics';
import type { NetworkData } from '../map';
import type { Weather } from '../sim/tram';

export type Make = 'scooter' | 'bike';
interface Build {
  /** From the middle to the wheels, metres ahead. */ front: number; rear: number;
  /** m/s: by itself, with Shift, and pushed backwards with a foot. */ top: number; fast: number; back: number;
  /** Seconds to lean into a bend, at rest and for each m/s. */ calm: number; calmer: number;
}
export const MAKES: Record<Make, Build> = {
  scooter: { front: 0.5, rear: -0.45, top: 20 / 3.6, fast: 36 / 3.6, back: 1.1, calm: 0.09, calmer: 0.016 },
  bike: { front: 0.58, rear: -0.5, top: 25 / 3.6, fast: 36 / 3.6, back: 1.1, calm: 0.12, calmer: 0.018 },
};
/** The scooter's motor, m/s2. What legs give, W for each kg, alone and with Shift, and how hard they can push at most. */
const MOTOR = { pull: 2.7, kick: 4.6 }, LEGS = { watt: 3.0, hard: 9.2, push: 1.9, shove: 3.4 };
/** Rolling and wind, for the bicycle: both chosen so that the legs keep it at its top speed. */
const ROLL = 0.06, WIND = 0.0077;
/** What tyres hold, m/s2: into a bend, and when braking. */
const BEND: Record<Weather, number> = { clear: 4.8, rain: 3.5, snow: 2.4 }, BRAKE: Record<Weather, number> = { clear: 6, rain: 4.2, snow: 2.7 };
/** How far the tail gets out, at most, radians. */
const SKID: Record<Weather, number> = { clear: 0.1, rain: 0.26, snow: 0.36 };
const G = 9.81, RADIUS = 1.2, SPIN = 2.5; // metres of the tightest bend, and the quickest turn, rad/s
/** Round each wheel and the rider, for bumping into things. Lower ones than `KNEE` are ridden over, a step of at most `TALL` is climbed. */
export const BODY = { r: 0.3, knee: 0.42, high: 1.75 };
export const TALL = 0.4;
const SHORE = 0.25, RAIL = 1.435 / 2, FLAT = 0.6; // the fjord begins, half the gauge, and a rail crossed at less than this many radians gets hold of a wheel

export interface Wants { /** -1 brake, 1 go. */ go: number; /** -1 left, 1 right. */ turn: number; /** Hard on the rear brake. */ brake: boolean; boost: boolean }
export const COAST: Readonly<Wants> = { go: 0, turn: 0, brake: false, boost: false };
/** Where the rails are: `cross` says how squarely a wheel goes over one between two places, 0 along it to 1 square across, or nothing. */
export interface Tracks { cross(ax: number, az: number, bx: number, bz: number): number | undefined }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (dt: number, quick: number) => 1 - Math.exp(-dt * quick);

export class Ride {
  x = 0; y = 0; z = 0;
  /** As for everything here: atan2(-dx, -dz). Pitch is up at the front, lean is to the right. */
  yaw = 0; pitch = 0; lean = 0;
  /** Along the way it goes, m/s, less than 0 backwards. */
  v = 0;
  /** Of the handlebar, radians, positive to the right. */
  steer = 0;
  /** Metres rolled, and turns of the cranks in radians. */
  rolled = 0; crank = 0;
  pedalling = false; braking = false; airborne = false;
  /** 0 to 1: how much the tyres slide, and how much a rail has shaken the bar. */
  slide = 0; wobble = 0;
  /** The rear wheel steps out by so much, radians. */
  tail = 0;
  /** What kerbs and cobbles do to whoever sits on it, metres up. */
  jolt = 0;
  /** How rough the street is, 0 to 1: setts between the rails. */
  rough = 0;
  /** The motor or the legs at work, 0 to 1. */
  work = 0;
  /** Ran into something that does not give way, at so many m/s; rolled over a kerb, metres high; over a rail too flat, 0 to 1. */
  onBump: (speed: number) => void = () => {};
  onKerb: (height: number) => void = () => {};
  onRail: (how: number) => void = () => {};
  private rate = 0; private way = 0; private vy = 0; private shake = 0; private hop = 0; private rest = 0;
  private front = 0; private rear = 0;

  constructor(readonly make: Make, private readonly ground: Ground, private readonly rails: Tracks | undefined = undefined, public weather: Weather = 'clear') {}

  get dx(): number { return -Math.sin(this.yaw); }
  get dz(): number { return -Math.cos(this.yaw); }
  get vx(): number { return -Math.sin(this.way) * this.v; }
  get vz(): number { return -Math.cos(this.way) * this.v; }
  get speed(): number { return Math.abs(this.v); }
  get kmh(): number { return this.speed * 3.6; }

  place(x: number, y: number, z: number, yaw: number): void {
    Object.assign(this, { x, z, yaw, way: yaw, v: 0, steer: 0, lean: 0, rate: 0, vy: 0, shake: 0, hop: 0, jolt: 0, wobble: 0, slide: 0, tail: 0, airborne: false, braking: false, work: 0 });
    this.front = this.rear = this.y = y;
    const { front: a, rear: b } = MAKES[this.make];
    this.front = this.height(x + this.dx * a, z + this.dz * a, y) ?? y; this.rear = this.height(x + this.dx * b, z + this.dz * b, y) ?? y;
    this.y = (this.front + this.rear) / 2; this.pitch = Math.atan2(this.front - this.rear, a - b);
  }
  /** Room for it here, pointing this way? */
  free(x: number, z: number, yaw: number, y: number): boolean {
    const { front, rear } = MAKES[this.make];
    return [front, 0, rear].every((f) => {
      const px = x - Math.sin(yaw) * f, pz = z - Math.cos(yaw) * f, h = this.height(px, pz, y);
      return h !== undefined && Math.abs(h - y) < 0.5 && !this.ground.touch(px, pz, BODY.r + 0.04, h + BODY.knee, h + BODY.high);
    });
  }
  private height(x: number, z: number, y: number): number | undefined { const h = this.ground.height(x, z, y); return h === undefined || h < SHORE ? undefined : h; }

  /** Any length of time, in steps so short that no wall and no rail is jumped over. */
  step(dt: number, c: Readonly<Wants>): void {
    const n = Math.max(1, Math.ceil(dt * 60 - 1e-6), Math.ceil((this.speed * dt) / 0.14));
    for (let i = 0; i < n; i++) this.move(dt / n, c);
  }

  private move(dt: number, c: Readonly<Wants>): void {
    const make = MAKES[this.make], { weather } = this, bike = this.make === 'bike', fast = this.speed;
    this.pedalling = this.braking = false;
    let work = 0;
    if (!this.airborne) {
      // ---- ahead ----
      const hill = G * Math.sin(this.pitch), stop = c.brake || (c.go < 0 && this.v > 0.05);
      let pull = 0, hold = bike ? ROLL + WIND * fast * fast : 0.3 + 0.012 * fast * fast;
      if (stop) { hold += BRAKE[weather] * (c.brake ? 1.2 : 1); this.braking = fast > 0.2; }
      else if (c.go > 0 || c.boost) {
        if (bike) { // legs: as strong at any speed, and no use at all once the pedals go round too fast
          const top = c.boost ? make.fast * 1.08 : make.top * 1.12;
          pull = fast < top ? Math.min(c.boost ? LEGS.shove : LEGS.push, (c.boost ? LEGS.hard : LEGS.watt) / Math.max(0.5, fast)) : 0;
          this.pedalling = pull > 0; work = pull ? (c.boost ? 1 : 0.5) : 0;
        } else { const top = c.boost ? make.fast : make.top; pull = Math.max(0, Math.min(c.boost ? MOTOR.kick : MOTOR.pull, (top - this.v) * 4 + (fast < top ? hill + hold : 0))); work = Math.min(1, pull / MOTOR.kick + fast / 22); }
      } else if (c.go < 0) { this.rest += dt; if (this.rest > 0.3) { pull = this.v > -make.back ? -2.2 - Math.max(0, -hill) : 0; /* a foot pushes as hard as the slope needs: it has to come away from a wall below one */ hold = this.v > -make.back ? 0 : 3; } }
      else if (this.v < 0.5) hold += 4; // a foot down, also on hills
      if (c.go >= 0 || this.v > 0.05) this.rest = 0;
      if (!bike && this.v > (c.boost ? make.fast : make.top)) hold += Math.min(2.2, (this.v - (c.boost ? make.fast : make.top)) * 1.5); // the motor brakes: it is not allowed to go faster
      const next = this.v + (pull - hill) * dt;
      this.v = Math.abs(next) <= hold * dt ? 0 : next - Math.sign(next) * hold * dt;

      // ---- round bends: as tight as the tyres can hold, and the faster it goes, the longer it takes to lean over ----
      const want = Math.max(-1, Math.min(1, c.turn)), most = Math.min(SPIN, fast / RADIUS, BEND[weather] / Math.max(0.5, fast));
      this.rate += (want * most - this.rate) * toward(dt, 1 / (make.calm + make.calmer * fast));
      this.rate = Math.max(-fast / RADIUS, Math.min(fast / RADIUS, this.rate));
      const bar = want * Math.max(0.6 / (1 + fast * 0.8), 0.05) * Math.min(1, 0.4 + fast), swing = Math.sin(this.rolled * 2.6 + this.shake) * this.wobble;
      this.steer += ((fast > 1 ? Math.atan((this.rate * 1.05) / fast) * 1.25 : bar) + swing * 0.2 - this.steer) * toward(dt, 16);
      this.shake += dt * 15;

      // ---- slippery: hard on the brake or into a bend the tail steps out, and comes back by itself ----
      const hard = Math.abs(this.rate * fast) / BEND[weather], out = fast < 1.5 ? 0 : Math.max(0, (hard - 0.8) * 3 * (weather === 'clear' ? 0.25 : 1), c.brake ? Math.min(1, fast / 5) : c.go < 0 && weather !== 'clear' ? 0.35 : 0);
      this.slide += (Math.min(1, out) - this.slide) * toward(dt, out > this.slide ? 5 : 9);
      const aside = Math.abs(this.rate) > 0.15 ? Math.sign(this.rate) : Math.sin(this.shake * 0.21) > 0 ? 1 : -1;
      this.tail += (aside * this.slide * SKID[weather] - this.tail) * toward(dt, 7);

      this.yaw += (-this.rate * Math.sign(this.v || 1) + swing * 0.5 * Math.min(1, fast / 3)) * dt;
      this.way += wrap(this.yaw - this.way) * toward(dt, 30 - 24 * this.slide * (weather === 'clear' ? 0.4 : 1));
    }
    if (this.rough && !this.airborne && fast > 0.5) this.hop += (Math.sin(this.rolled * 21) + Math.sin(this.rolled * 34)) * this.rough * Math.min(1, fast / 4) * (bike ? 2.4 : 5) * dt;
    this.work += (work - this.work) * toward(dt, 8);
    this.wobble *= Math.exp(-dt * 1.9);
    this.lean += (Math.atan((this.rate * this.v) / G) * 1.05 - swayed(this.wobble, this.shake) - this.lean) * toward(dt, 13);
    if (this.pedalling) this.crank += Math.max(3.4, (fast / (2.5 + fast * 0.42)) * Math.PI * 2 * (c.boost ? 1.12 : 1)) * dt;

    // ---- there ----
    const { x, z, yaw } = this, fx = x + this.dx * make.front, fz = z + this.dz * make.front;
    this.x += this.vx * dt; this.z += this.vz * dt; this.rolled += this.v * dt;
    if (!this.walls() || !this.wheels()) { // wedged in, at the shore, or where the city has not been loaded
      const hit = this.speed;
      this.x = x; this.z = z; this.yaw = this.way = yaw; this.v = 0; this.rate = 0; this.wheels();
      if (hit > 1) this.bumped(hit);
      else if (c.go < 0 || c.turn) this.ashore(dt);
    }
    const over = this.rails?.cross(fx, fz, this.x + this.dx * make.front, this.z + this.dz * make.front);
    if (over !== undefined && !this.airborne && fast > 0.6) {
      this.hop += 0.12;
      const flat = 1 - Math.asin(Math.min(1, over)) / FLAT, how = flat * Math.min(1, fast / 4) * (weather === 'clear' ? 0.85 : 1);
      if (how > 0.12) { this.wobble = Math.max(this.wobble, Math.min(1, how)); this.v *= 1 - 0.18 * how; this.onRail(how); }
    }
    this.fall(dt);
  }

  /** Along the water's edge either wheel may be held by the fjord, whichever way it turns: a foot pushes the whole of it up the shore. */
  private ashore(dt: number): void {
    const { x, z, y } = this, h = (a: number, b: number) => this.ground.height(x + a, z + b, y) ?? 0, gx = h(1, 0) - h(-1, 0), gz = h(0, 1) - h(0, -1), l = Math.hypot(gx, gz);
    if (Math.min(h(1, 0), h(-1, 0), h(0, 1), h(0, -1)) >= SHORE || l < 0.02) return;
    this.x += (gx / l) * dt * 0.7; this.z += (gz / l) * dt * 0.7;
    if (!this.walls()) { this.x = x; this.z = z; return; }
    if (this.wheels()) return;
    const { front: a, rear: b } = MAKES[this.make], at = (f: number) => this.ground.height(this.x + this.dx * f, this.z + this.dz * f, y) ?? y; // a wheel is in the water still
    this.front = at(a); this.rear = at(b); this.y = (this.front + this.rear) / 2;
  }

  /** Both wheels on the ground. False where there is none. */
  private wheels(): boolean {
    const { front: a, rear: b } = MAKES[this.make], { dx, dz } = this;
    const f = this.height(this.x + dx * a, this.z + dz * a, this.front), r = this.height(this.x + dx * b, this.z + dz * b, this.rear);
    if (f === undefined || r === undefined || (!this.airborne && (f - this.front > TALL || r - this.rear > TALL))) return false;
    for (const rise of [f - this.front, r - this.rear]) if (Math.abs(rise) > 0.022 && !this.airborne) { // more than any slope in so short a step
      this.hop += Math.max(-0.5, Math.min(0.5, rise * 5)); this.v *= 1 - Math.min(0.25, Math.max(0, rise) * 0.9);
      if (Math.abs(rise) > 0.035) this.onKerb(Math.abs(rise));
    }
    this.front = f; this.rear = r;
    return true;
  }

  private fall(dt: number): void {
    const { front: a, rear: b } = MAKES[this.make], road = (this.front + this.rear) / 2, before = this.y;
    this.vy -= G * dt;
    this.y += this.vy * dt;
    if (this.y <= road + 0.004) {
      if (this.vy < -2.6 && this.airborne) { this.hop += this.vy * 0.16; this.onKerb(Math.min(0.4, -this.vy * 0.05)); }
      this.y = Math.min(road, Math.max(this.y, before + (road - before) * toward(dt, 34))); // the tyres and knees take the edge off it
      this.vy = Math.max(-12, Math.min(1.6, ((this.y - before) / dt) * 0.8));
      this.airborne = false;
    } else if (this.y > road + 0.07) this.airborne = true;
    if (this.airborne && Math.abs(this.front - this.y) > 0.3) { this.front = this.rear = Math.max(road, this.y - 0.3); } // the next ground is looked for from here
    this.pitch += (Math.atan2(this.front - this.rear, a - b) - this.pitch) * toward(dt, this.airborne ? 2 : 18);
    // Knees and elbows are a spring.
    this.hop += (-this.jolt * 260 - this.hop * 17) * dt; this.jolt = Math.max(-0.07, Math.min(0.07, this.jolt + this.hop * dt));
  }

  /** Out of whatever is in the way. False if there is no way out. */
  private walls(): boolean {
    const { front, rear } = MAKES[this.make], { x, z } = this;
    let hard = 0;
    for (let again = 0; again < 6; again++) {
      let deep: Contact | undefined, at = 0;
      for (const f of [front, 0, rear]) {
        const hit = this.ground.touch(this.x + this.dx * f, this.z + this.dz * f, BODY.r, this.y + BODY.knee, this.y + BODY.high);
        if (hit && (!deep || hit.depth > deep.depth)) { deep = hit; at = f; }
      }
      if (!deep) { if (hard > 1) this.bumped(hard); return Math.hypot(this.x - x, this.z - z) < 0.6; }
      hard = Math.max(hard, this.shove(deep, at));
    }
    return false;
  }
  private bumped(hard: number): void { this.hop -= Math.min(0.5, hard * 0.07); this.onBump(hard); }

  /** Pushed out of something that itself moves at (vx, vz); `at` is how far ahead of the middle it was met. Returns how hard that was, m/s. */
  shove({ nx, nz, depth }: Contact, at = 0, vx = 0, vz = 0): number {
    this.x += nx * (depth + 1e-3); this.z += nz * (depth + 1e-3);
    const ux = -Math.sin(this.way), uz = -Math.cos(this.way), into = -((ux * this.v - vx) * nx + (uz * this.v - vz) * nz);
    if (into <= 0) return 0;
    // Only what goes along the wall is left, and the front wheel turns that way.
    const square = Math.abs(ux * nx + uz * nz);
    this.v = square > 0.93 ? 0 : this.v * Math.sqrt(1 - square * square);
    if (at > 0 && square < 0.97) { const side = Math.sign(this.dx * nz - this.dz * nx) || 1; const turn = Math.min(0.12, 0.02 + depth * 0.8) * -side; this.yaw += turn; this.way += turn; }
    return into;
  }
  /** Slows down to `v` at most, as hard as the brakes can. */
  ease(v: number, dt: number): void { if (this.v > v) { this.v = Math.max(v, this.v - 9 * dt); this.braking = true; } }
}
const swayed = (wobble: number, shake: number) => wobble * 0.13 * Math.sin(shake * 0.83 + 1);

/** All rails in the streets, to be asked about a wheel. */
export class Rails implements Tracks {
  private readonly cells = new Map<number, number[]>(); // ax, az, dx, dz, length of each piece of track
  constructor(net: Pick<NetworkData, 'edges'>) {
    for (const { p, tunnel } of net.edges) if (!tunnel) for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], az = p[i - 1], l = Math.hypot(p[i] - ax, p[i + 1] - az);
      if (l < 1e-6) continue;
      for (const k of new Set([-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [key(ax + a, az + b), key(p[i] + a, p[i + 1] + b)])))) { const list = this.cells.get(k), piece = [ax, az, (p[i] - ax) / l, (p[i + 1] - az) / l, l]; if (list) list.push(...piece); else this.cells.set(k, piece); }
    }
  }
  cross(ax: number, az: number, bx: number, bz: number): number | undefined {
    const list = this.cells.get(key(bx, bz)), go = Math.hypot(bx - ax, bz - az);
    if (!list || go < 1e-5) return undefined;
    for (let i = 0; i < list.length; i += 5) {
      const dx = list[i + 2], dz = list[i + 3], t = (bx - list[i]) * dx + (bz - list[i + 1]) * dz;
      if (t < 0 || t > list[i + 4]) continue;
      const a = (az - list[i + 1]) * dx - (ax - list[i]) * dz, b = (bz - list[i + 1]) * dx - (bx - list[i]) * dz;
      for (const rail of [-RAIL, RAIL]) if ((a - rail) * (b - rail) <= 0 && a !== b) return Math.abs(b - a) / go;
    }
    return undefined;
  }
  /** Metres to the middle of the nearest track, if that is within 4 m. */
  away(x: number, z: number): number {
    let best = Infinity;
    for (const a of [-CELL, 0, CELL]) for (const b of [-CELL, 0, CELL]) {
      const list = this.cells.get(key(x + a, z + b)) ?? [];
      for (let i = 0; i < list.length; i += 5) { const t = Math.max(0, Math.min(list[i + 4], (x - list[i]) * list[i + 2] + (z - list[i + 1]) * list[i + 3])); best = Math.min(best, Math.hypot(list[i] + list[i + 2] * t - x, list[i + 1] + list[i + 3] * t - z)); }
    }
    return best;
  }
}
const CELL = 4, key = (x: number, z: number) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
