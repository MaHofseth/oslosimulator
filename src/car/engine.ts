/** What the van's engine and automatic gearbox are doing, for the sound only: the physics in physics.ts know no gears. */
export interface Drive {
  /** Forwards, m/s. */ v: number;
  /** The pedals: above 0 gas, below 0 brake, or gas in reverse. */ work: number;
  braking: boolean;
  /** How hard the tyres are sliding, 0 to 1. */ slide: number;
}

export const IDLE_RPM = 820, TOP_RPM = 4200;
const ROUND = 60 / (2 * Math.PI * 0.335); // turns of a wheel per minute, at 1 m/s
const GEARS = [15, 9, 6, 4.4, 3.4, 2.7, 2.2, 1.75, 1.4], REVERSE = 14;
const CRANK = 0.75, SHIFT = 0.2, REST = 0.45; // seconds: the starter, a change of gear, and the least time between two

export class Engine {
  rpm = 0;
  /** 1 to 9, or -1 in reverse. */
  gear = 1;
  /** How hard it pulls, 0 to 1. */
  load = 0;
  /** How fast the turbo spins, 0 to 1. */
  turbo = 0;
  /** Seconds the starter still has to turn. */
  crank = CRANK;
  private since = 9;

  /** Off, with the key about to be turned. */
  reset(): void { Object.assign(this, { rpm: 0, gear: 1, load: 0, turbo: 0, crank: CRANK, since: 9 }); }
  get changing(): boolean { return this.since < SHIFT; }

  step(dt: number, { v, work, braking, slide }: Drive): void {
    const want = Math.min(1, work > 0 ? work : braking ? 0 : -work);
    if (this.crank > 0) {
      this.crank = want > 0.3 ? 0 : this.crank - dt; // in a hurry it starts at once
      this.rpm = this.crank > 0 ? 230 : 1350; // it catches with a little flare
      return;
    }
    const speed = Math.abs(v), at = (gear: number) => speed * ROUND * (gear < 0 ? REVERSE : GEARS[gear - 1]);
    this.since += dt;
    if (v < -0.3) this.gear = -1;
    else if (this.gear < 0) this.gear = 1;
    else if (this.since > REST) {
      const up = 1900 + want * 1800, down = 1050 + want * 650;
      let to = this.gear;
      if (at(to) > up && to < GEARS.length) to++;
      else while (to > 1 && at(to) < down && at(to - 1) < up - 250) to--;
      if (to !== this.gear) { this.gear = to; this.since = 0; }
    }
    const pull = this.changing ? want * 0.15 : want;
    this.load += (pull - this.load) * Math.min(1, dt * (pull > this.load ? 9 : 16));
    this.turbo += (this.load * Math.min(1, this.rpm / 2600) - this.turbo) * Math.min(1, dt * (this.load > this.turbo ? 1.8 : 3.5));
    // In the lowest gears the clutch slips, so it revs up before the van does. Spinning wheels let it run on.
    const slips = this.gear === 1 || this.gear < 0 ? IDLE_RPM + this.load * 950 : IDLE_RPM;
    const to = Math.min(TOP_RPM, Math.max(at(this.gear), slips) + slide * this.load * 700);
    this.rpm += (to - this.rpm) * Math.min(1, dt * (this.changing ? 14 : 10));
  }
}
