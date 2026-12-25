import type { DoorSwitch } from './doors';
import type { RailView } from './types';

/**
 * Longitudinal dynamics of one tram. Length, mass and powered axles are the SL18's (Norwegian Safety
 * Investigation Authority, report 2025/02). Power, acceleration and braking are tuned for feel instead:
 * the real tram has 560 kW and a top speed of 70 km/h.
 */
export const TRAM = {
  length: 34.166,
  emptyMass: 43_000,
  paxMass: 75,
  capacity: 220,
  maxPower: 800_000, // W at the wheel
  maxAccel: 1.5, // m/s2 at full throttle
  maxBrake: 1.8, // m/s2 at full service braking
  emergencyWheel: 2.1, // m/s2 through the wheels in an emergency stop
  farebremsWheel: 2.3, // the same for the far end of the controller, where the motors help the discs
  magneticBrake: 1.2, // m/s2 from track brakes, which press on the rail and so need no wheel grip
  jerk: 2.6, // m/s3: how fast effort may change in normal driving
  boostAccel: 14, // m/s2 in a super boost, about 1.4 g. Nothing real about it
  boostTop: 200 / 3.6,
  superBrake: 20, // m/s2, just as unreal: 2 g
  topSpeed: 70 / 3.6, // traction is cut 1 km/h above this, until the tram is back below
  doorTime: 3, // seconds the doors take to open, and to close
  boardTime: 0.25, // seconds a stop takes for each who gets on or off, through all its doors
  drivenShare: 2 / 3, // share of weight on powered wheels: 4 of 6 axles
};
/** The same numbers for any type of tram. The SL18 above is the one used when nothing else is said; the older ones are in drives.ts. */
export type Drive = Readonly<typeof TRAM>;

export type Weather = 'clear' | 'rain' | 'snow';
/**
 * Wheel-rail friction. Once wheels slip, grip falls further, though slide protection limits the loss.
 * Rain here is steady rain, which washes the rail clean; it is dew and the first drops on dirt that make it slippery.
 */
export const ADHESION: Record<Weather, number> = { clear: 0.28, rain: 0.24, snow: 0.095 };
/** The same with sand under the wheels. The faster the tram, the more of it blows away, down to half the help at SCATTERED. */
const SANDED: Record<Weather, number> = { clear: 0.3, rain: 0.27, snow: 0.15 };
const SLIP_LOSS = 0.9, SETTLED = 15 / 3.6, SCATTERED = 50 / 3.6;
/** Sand comes by itself when the wheels are about to slip. By button it runs for SAND_TIME, and at a standstill must then rest. */
const SAND_TIME = 3, SAND_REST = 20, SAND_RAMP = 0.2;
const G = 9.81;
const NOTCHES = 5;
/** Holding its speed, the tram makes good what it has lost or gained with this much per m/s, and never more than HOLD_MOST, m/s2. */
const HOLD_GAIN = 0.8, HOLD_MOST = 0.6;
/** From the small desk at the back of a tram with one cab it only shunts: traction is cut above this. */
export const SHUNTING = 15 / 3.6;

/** Friction with `sand` from 0 (none) to 1 (all there is). */
const friction = (weather: Weather, v: number, sand: number): number =>
  ADHESION[weather] + (SANDED[weather] - ADHESION[weather]) * sand * (1 - 0.5 * Math.max(0, Math.min(1, (v - SETTLED) / (SCATTERED - SETTLED))));
/** The most the driven wheels can pull with once sand is down, m/s2. */
export const traction = (weather: Weather, v: number, type: Drive = TRAM): number => friction(weather, v, 1) * G * type.drivenShare;

export class Tram {
  /** Front of the tram, metres on the odometer. */
  s = 0;
  v = 0;
  /** Acceleration felt on board. */
  a = 0;
  /** Controller: +5 full power ... 0 coast ... -5 full service brake. It asks for an acceleration, the same on any slope. The first notch of power is cruise control: it keeps the speed there is, and standing still it stays so. */
  notch = -NOTCHES;
  /** The speed the first notch holds, m/s. There is none until the pull or the brake from before has died away, so that it holds what the tram has then. */
  cruise?: number;
  /** The first notch pulls a little instead, as the autopilot needs it to creep up to a marker. */
  private pulls = false;
  /** The far end of the controller: every brake there is, and sand. Lets go when the controller does. */
  farebrems = false;
  /** The red mushroom: held down until it is pulled back up, or the controller moves at a standstill. */
  emergency = false;
  /** Super boost: shoves the tram forward whatever the controller, the power and the grip say. */
  boost = false;
  /** Super brake: the same joke the other way. Wins over the boost. */
  superbrake = false;
  /** Driven from the small desk at the back, where a tram with one cab has one. Its front on the track is then its rear end. */
  rear = false;
  doorsOpen = false;
  /** How far open the doors are, 0 to 1. No traction until they are shut. */
  doors = 0;
  /** The door switch, on a tram that has one (doors.ts). `doorsOpen` is then the doors released, and the switch says which open. */
  doorSwitch?: DoorSwitch;
  passengers = 0;
  /** Wheels are spinning or sliding. */
  slipping = false;
  /** Sand is running, by itself or by button. */
  sanding = false;
  /** Effort actually applied through the wheels, m/s2; lags the controller because of the jerk limit. */
  effort = 0;
  private sandLevel = 0;
  private sandLeft = 0;
  private sandRest = 0;
  private overspeed = false;

  constructor(readonly track: RailView, public weather: Weather = 'clear', readonly type: Drive = TRAM) {}

  get mass(): number { return this.type.emptyMass + this.passengers * this.type.paxMass; }
  get kmh(): number { return this.v * 3.6; }
  /** At a standstill the holding brake comes on by itself, until there is power. */
  get holding(): boolean { return this.v === 0; }

  /** `pulls`: the first notch of power is a gentle pull, not cruise control. */
  setNotch(n: number, pulls = false): void {
    this.pulls = pulls;
    this.notch = Math.max(-NOTCHES, Math.min(NOTCHES, Math.round(n)));
    if (this.notch > -NOTCHES) this.farebrems = false;
  }

  /** Puts the tram somewhere else, standing still with the doors shut and nothing left of how it was driven. */
  park(s: number): void {
    this.s = s;
    this.v = this.a = this.effort = this.doors = this.sandLevel = this.sandLeft = this.sandRest = 0;
    this.notch = -NOTCHES; this.cruise = undefined; this.pulls = false;
    this.farebrems = this.emergency = this.boost = this.superbrake = this.doorsOpen = this.slipping = this.sanding = this.overspeed = this.rear = false;
  }

  /** The sanding button. Says whether any sand came. */
  sand(): boolean {
    if (this.sandLeft > 0 || (this.v === 0 && this.sandRest > 0)) return false;
    this.sandLeft = SAND_TIME;
    this.sandRest = SAND_TIME + SAND_REST;
    return true;
  }

  /** The doors take their time. */
  moveDoors(dt: number): void { this.doors = this.doorsOpen ? Math.min(1, this.doors + dt / this.type.doorTime) : Math.max(0, this.doors - dt / this.type.doorTime); this.doorSwitch?.step(dt, this.doorsOpen); }

  step(dt: number): void {
    const { type } = this;
    this.moveDoors(dt);
    this.sandLeft = Math.max(0, this.sandLeft - dt);
    this.sandRest = Math.max(0, this.sandRest - dt);
    // Interlock: no traction until the doors are shut, and the brake is held on.
    const shut = !this.doorsOpen && this.doors === 0, danger = this.emergency || this.farebrems;
    const boost = this.boost && !this.superbrake && shut && this.v < type.boostTop;
    const top = this.rear ? Math.min(type.topSpeed, SHUNTING) : type.topSpeed;
    this.overspeed = this.v > top + (this.overspeed ? 0 : 1 / 3.6);
    // Too fast there is no more power, but cruise control goes on holding the speed there is, also one that only the super boost reached.
    const notch = !shut ? Math.min(this.notch, -2) : this.overspeed && !this.boost && (this.notch !== 1 || this.pulls) ? Math.min(this.notch, 0) : this.notch;

    const mid = this.s - type.length / 2, slope = -G * this.track.grade(mid);
    const drag = 0.015 + 0.0006 * this.v + 0.00012 * this.v * this.v + 6 * Math.abs(this.track.curvature(mid)) * 0.1;
    const first = notch === 1 && !this.pulls, hold = first && this.v > 0 && !danger;
    if (!hold || boost || this.superbrake) this.cruise = undefined;
    // The controller asks for an acceleration, and the wheels make up for the slope. In neutral the tram just rolls.
    const ask = first ? (this.cruise === undefined ? 0 : Math.max(-HOLD_MOST, Math.min(HOLD_MOST, (this.cruise - this.v) * HOLD_GAIN))) : notch > 0 ? (notch / NOTCHES) * type.maxAccel : (notch / NOTCHES) * type.maxBrake;
    let want = hold ? ask + drag - slope : notch === 0 || first ? 0 : notch < 0 && this.v === 0 ? ask : ask - slope;
    if (want > 0) want = Math.min(want, type.maxPower / (this.mass * Math.max(this.v, 0.5)));
    if (danger) want = this.farebrems ? -type.farebremsWheel : -type.emergencyWheel;

    const ramp = (danger ? 6 : type.jerk) * dt;
    this.effort += Math.max(-ramp, Math.min(ramp, want - this.effort));
    if (hold && !boost && !this.superbrake && this.cruise === undefined && this.effort === want) this.cruise = this.rear ? Math.min(this.v, top) : this.v;

    // The rail can only transmit so much; asking for more makes the wheels slip and lose grip. Sand helps, but not under
    // the mushroom, which works without the electronics. The slope's share alone never makes them slip.
    const share = this.effort > 0 ? G * type.drivenShare : G, turning = this.v > 0.3 || this.effort > 0;
    const auto = this.farebrems ? this.v > 0 : !this.emergency && turning && Math.abs(this.effort) > 0.85 * friction(this.weather, this.v, 0) * share;
    this.sanding = auto || this.sandLeft > 0;
    this.sandLevel = Math.max(0, Math.min(1, this.sandLevel + (this.sanding ? dt : -dt) / SAND_RAMP));
    const grip = friction(this.weather, this.v, this.sandLevel) * share;
    const over = Math.abs(this.effort) > grip;
    this.slipping = over && turning && (danger || Math.abs(ask) > grip);
    const wheel = over ? Math.sign(this.effort) * grip * (this.slipping ? SLIP_LOSS : 1) : this.effort;

    const brake = (wheel < 0 ? -wheel : 0) + (danger ? type.magneticBrake : 0) + (this.superbrake ? type.superBrake : 0) + drag;
    // Faster than the motors can go by themselves, what they lack for holding the speed comes from the boost.
    const lift = hold && this.v > top && !this.rear && !this.superbrake ? Math.max(0, Math.min(type.boostAccel, ask + drag - slope - wheel)) : 0;
    const drive = Math.max(0, wheel) + slope + (boost ? type.boostAccel : lift);

    const before = this.v;
    if (this.v === 0 && (drive <= brake || !(boost || (notch > 0 && !first && !danger)))) { // the holding brake
      this.a = 0;
      return;
    }
    // Forward only: the route is one-way, so a tram that would roll back is held by its brakes.
    this.v = Math.max(0, this.v + (drive - brake) * dt);
    this.s = Math.min(this.track.end, this.s + ((before + this.v) / 2) * dt);
    const stopped = this.s >= this.track.end;
    if (stopped) this.v = 0;
    this.a = stopped && before < 1 ? 0 : (this.v - before) / dt; // up against the buffers at a crawl is no bump
  }
}
