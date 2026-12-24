/**
 * How the fagleder's van moves. Built for fun and not for accuracy: it grips hard, slides when asked to, and always
 * lets itself be caught again. No graphics here, and nothing of the city but what `Ground` answers.
 */
import type { Weather } from '../sim/tram';

export const CAR = {
  length: 4.95, width: 1.94, height: 1.98, wheelbase: 3.0, track: 1.62,
  accel: 5.2, power: 200, // m/s2, and W per kg: where speed starts to eat the acceleration
  top: 240 / 3.6, reverse: 30 / 3.6,
  boostAccel: 14, boostTop: 350 / 3.6, // the same joke as the tram's, but faster
  superBrake: 20, // boost and brake at once
  /** The handbrake bites harder the faster it goes, up to so many m/s, and then with this much of what holds it in a bend. */
  yankAt: 40, yank: 0.7,
  lock: 0.62, // front wheels at full lock, radians
};
/** Tyres on the road, with winter tyres in snow. */
export const GRIP: Record<Weather, number> = { clear: 1.0, rain: 0.7, snow: 0.32 };
/** What holds it sideways in a bend, as a share of gravity: far more than any van has, as in an arcade game, and the weather takes less of it than of the brakes. */
export const CORNER: Record<Weather, number> = { clear: 2.1, rain: 1.7, snow: 1.0 };
const G = 9.81;
/** The van as three circles along its length, for bumping into things. */
export const HULL = { r: 0.97, at: [-1.48, 0, 1.48] } as const;
/** Bumps start this far above the road, so kerbs and steps are driven over. */
const BUMPER = 0.4;

export interface Contact { /** Out of the wall, unit length. */ nx: number; nz: number; depth: number }
export interface Ground {
  /** The road under a place for something now at height y, or nothing if there is no way to be there. */
  height(x: number, z: number, y: number): number | undefined;
  /** The deepest wall in a circle, between two heights. */
  touch(x: number, z: number, r: number, low: number, high: number): Contact | undefined;
}
export interface Controls { /** -1 brake or reverse, 1 gas. */ gas: number; /** -1 left, 1 right. */ turn: number; handbrake: boolean; /** With the brake on, it brakes as hard instead. */ boost: boolean }
export const IDLE: Readonly<Controls> = { gas: 0, turn: 0, handbrake: false, boost: false };

export class Car {
  x = 0; y = 0; z = 0;
  /** As for everything else here: atan2(-dx, -dz). Pitch is up at the front, roll is down at the right. */
  yaw = 0; pitch = 0; roll = 0;
  vx = 0; vy = 0; vz = 0;
  spin = 0;
  /** Angle of the front wheels, positive to the right. */
  steer = 0;
  /** Distance rolled, for the wheels. */
  rolled = 0;
  /** Acceleration along and to the right, for leaning. */
  ax = 0; ay = 0;
  /** How hard the tyres are sliding, 0 to 1. */
  slide = 0;
  airborne = false;
  reversing = false;
  braking = false;
  /** Hit something, at so many m/s. */
  onBump: (speed: number) => void = () => {};

  constructor(private readonly ground: Ground, public weather: Weather = 'clear') {}

  get dx(): number { return -Math.sin(this.yaw); }
  get dz(): number { return -Math.cos(this.yaw); }
  /** Forwards, m/s. */
  get along(): number { return this.vx * this.dx + this.vz * this.dz; }
  get speed(): number { return Math.hypot(this.vx, this.vz); }
  get kmh(): number { return this.speed * 3.6; }

  /** Puts it down at rest. */
  place(x: number, y: number, z: number, yaw: number): void {
    Object.assign(this, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, spin: 0, steer: 0, pitch: 0, roll: 0, ax: 0, ay: 0, slide: 0, airborne: false, reversing: false, braking: false });
    this.y = this.settle(1);
  }

  /** Any length of time; fast driving is cut into short steps so that no wall is ever jumped over. */
  step(dt: number, c: Readonly<Controls>): void {
    const n = Math.max(1, Math.ceil(dt * 60), Math.ceil((this.speed * dt) / 0.35));
    for (let i = 0; i < n; i++) this.move(dt / n, c);
  }

  private move(dt: number, c: Readonly<Controls>): void {
    const { dx, dz } = this;
    const u = this.vx * dx + this.vz * dz, w = -this.vx * dz + this.vz * dx, grip = GRIP[this.weather] * G, corner = CORNER[this.weather] * G, fast = Math.abs(u), yank = c.handbrake ? Math.min(1, fast / CAR.yankAt) : 0;

    // The wheels never turn further than the tyres hold, so that steering alone never makes it slide, at any speed. The handbrake does.
    const lock = Math.min(CAR.lock, Math.atan((CAR.wheelbase * (c.handbrake ? grip * 2.2 + corner * yank * 0.8 : corner * 0.95)) / Math.max(1, u * u)));
    const want = Math.max(-1, Math.min(1, c.turn)) * lock, back = want === 0 || want * this.steer < 0;
    const rate = Math.min(back ? 3.4 : 1.9, lock / (back ? 0.1 : 0.18)) * dt; // at speed the little there is of it still takes a moment, or it would twitch
    this.steer += Math.max(-rate, Math.min(rate, want - this.steer));

    if (this.airborne) { this.ax = this.ay = 0; this.braking = false; }
    else {
      const brakes = c.handbrake || (c.gas < 0 && u > 0.4) || (c.gas > 0 && u < -0.4);
      let pull = 0, hold = 0.12 + 0.018 * fast + 0.0006 * u * u; // rolling, the motor and the wind
      if (c.gas > 0 && u >= -0.4) pull = u < CAR.top ? c.gas * Math.min(CAR.accel, grip * 0.62, CAR.power / Math.max(1, fast)) : 0;
      else if (c.gas < 0 && u <= 0.4) pull = u > -CAR.reverse ? c.gas * Math.min(3, grip * 0.5) - (u > -2 ? Math.max(0, -G * Math.sin(this.pitch)) : 0) : 0; // slowly it gets up any slope, or it would be stuck nose down against a wall
      if (brakes) { hold += c.handbrake && c.gas >= 0 ? grip * 0.55 : grip * 0.92; hold += corner * CAR.yank * yank * (1 - 0.6 * Math.min(1, Math.abs(c.turn))); pull = 0; } // in a turn less of it, as there it throws the tail out
      if (c.boost && c.gas < 0) hold += u > 0.4 ? CAR.superBrake : 0;
      else if (c.boost && u < CAR.boostTop) { pull += CAR.boostAccel; hold = 0; }
      if (!pull && !brakes && fast < 0.6) hold += 4; // it holds itself on hills
      this.braking = brakes && fast > 0.2; this.reversing = u < -0.3 || (c.gas < 0 && u < 0.4);
      // Friction stops it, but never sends it the other way.
      let next = u + (pull - G * Math.sin(this.pitch)) * dt;
      next = Math.abs(next) <= hold * dt ? 0 : next - Math.sign(next) * hold * dt;

      // Sideways the tyres hold until they cannot: then it slides, and the more so with the handbrake on.
      const side = (c.handbrake && fast > 3 ? grip * 0.42 : corner * (brakes ? 0.9 : 1)) * dt, keep = Math.abs(w) <= side ? 0 : w - Math.sign(w) * side;
      this.slide += (Math.min(1, Math.abs(keep) / 3) - this.slide) * Math.min(1, dt * 10);
      this.ax = (next - u) / dt; this.ay = Math.max(-grip, Math.min(grip, -u * this.spin)); // it leans as before, or it would look about to tip over
      const turn = -(next * Math.tan(this.steer)) / CAR.wheelbase * (c.handbrake && fast > 5 ? 1.5 + 0.7 * yank : 1);
      const tail = -Math.atan2(w, Math.max(4, fast)) * Math.sign(u || 1) * (c.handbrake ? 0.6 : 2.4); // the tail falls in behind
      this.spin += (turn + tail - this.spin) * Math.min(1, dt * (c.handbrake ? 5 : 14));
      if (next === 0 && keep === 0) this.spin = 0;
      this.vx = dx * next - dz * keep; this.vz = dz * next + dx * keep;
      this.rolled += next * dt;
    }
    this.yaw += this.spin * dt;

    const px = this.x, pz = this.z, py = this.y;
    this.x += this.vx * dt; this.z += this.vz * dt;
    if (this.ground.height(this.x, this.z, this.y) === undefined) { // an edge with no way on
      const hard = this.speed;
      this.x = px; this.z = pz;
      this.vx *= -0.25; this.vz *= -0.25; this.spin *= 0.5;
      if (hard > 1) this.onBump(hard);
    }
    this.bump();

    // Down: along with the road, or falling if that drops away.
    const road = this.settle(Math.min(1, dt * 14));
    this.vy -= G * dt;
    this.y += this.vy * dt;
    if (this.y <= road + 0.01) {
      if (this.airborne && this.vy < -4) this.onBump(-this.vy * 0.6);
      this.airborne = false;
      this.y = road; this.vy = Math.max(-12, Math.min(9, (road - py) / dt));
    } else this.airborne = this.y > road + 0.12;
  }

  /** Turns the body to lie on the road under its wheels. Returns the height there. */
  private settle(k: number): number {
    const { dx, dz } = this, a = CAR.wheelbase / 2, b = CAR.track / 2;
    const at = (f: number, r: number) => this.ground.height(this.x + dx * f - dz * r, this.z + dz * f + dx * r, this.y) ?? this.y;
    const front = at(a, 0), rear = at(-a, 0), left = at(0, -b), right = at(0, b);
    if (!this.airborne) {
      this.pitch += (Math.atan2(front - rear, CAR.wheelbase) - this.pitch) * k;
      this.roll += (Math.atan2(left - right, CAR.track) - this.roll) * k;
    }
    return (front + rear + left + right) / 4;
  }

  private bump(): void {
    for (let again = 0; again < 2; again++) for (const f of HULL.at) {
      const hit = this.ground.touch(this.x + this.dx * f, this.z + this.dz * f, HULL.r, this.y + BUMPER, this.y + CAR.height);
      if (hit) this.shove(hit, f);
    }
  }

  /**
   * Pushed out of something that itself moves at (vx, vz), with `share` of the blow. `at` is how far ahead of the
   * middle it was hit. Returns how hard.
   */
  shove({ nx, nz, depth }: Contact, at: number, vx = 0, vz = 0, share = 1): number {
    this.x += nx * depth; this.z += nz * depth;
    const into = -((this.vx - vx) * nx + (this.vz - vz) * nz);
    if (into <= 0) return 0;
    const k = into * 1.2 * share;
    this.vx += nx * k; this.vz += nz * k;
    // Scraping along a wall costs some speed, and being hit off the middle turns it.
    const tx = -nz, tz = nx, slip = (this.vx - vx) * tx + (this.vz - vz) * tz, rub = Math.sign(slip) * Math.min(Math.abs(slip), into * 0.25 * share);
    this.vx -= tx * rub; this.vz -= tz * rub;
    this.spin += Math.max(-2.5, Math.min(2.5, (this.dz * nx - this.dx * nz) * at * into * 0.12 * share));
    this.onBump(into);
    return into;
  }
}
