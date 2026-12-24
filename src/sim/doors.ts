/**
 * The door switch of the SL79: a small lever on the desk with three positions. Up, the doors are switched off and none opens.
 * In the middle, the driver releases them and passengers open each door themselves at its button, so only the doors somebody
 * wants open, and they close by themselves once nobody uses them. Down, all doors on the platform side open.
 */
import { SL79 } from './drives';
import type { Drive } from './tram';

export type DoorMode = 'off' | 'asked' | 'all';
/** From the top position to the bottom one. */
export const DOOR_MODES: readonly DoorMode[] = ['off', 'asked', 'all'];
/** The SL79's doors, all on its right (vehicle/sl79/plan.ts). */
export const SL79_DOORS = 4;
/** Seconds from the release until the first at a door has pressed its button, and a door stays open after the last has gone through. */
export const PRESS = 1.5, LINGER = 2;

export class DoorSwitch {
  mode: DoorMode = 'asked';
  /** Seconds each door is still wanted for: while above nought it opens, or stays open. Only counts while the doors are released. */
  readonly calls: number[];
  constructor(readonly count: number) { this.calls = Array.from({ length: count }, () => 0); }

  /**
   * `people` go through the doors at a stop, spread evenly over them from a door picked by `random`, and each takes `each`
   * seconds at a door. Says how long the busiest door is wanted, the time the stop then takes: 0 if nobody comes.
   */
  ask(people: number, each: number, random: () => number): number {
    if (people <= 0) return 0;
    const n = this.count, base = Math.floor(people / n), from = Math.floor(random() * n) % n;
    let longest = 0;
    for (let k = 0; k < n; k++) {
      const i = (from + k) % n, here = base + (k < people - base * n ? 1 : 0);
      if (!here) continue;
      this.calls[i] = Math.max(this.calls[i], PRESS + here * each + LINGER);
      longest = Math.max(longest, this.calls[i]);
    }
    return longest;
  }
  /** Somebody stands at a door, or walks out through it: it opens, or stays open a moment longer. */
  hold(door: number, s = 1): void { if (this.mode === 'asked' && door >= 0 && door < this.count) this.calls[door] = Math.max(this.calls[door], s); }
  /** The calls run out while the doors are released, and are forgotten once they close. */
  step(dt: number, released: boolean): void { for (let i = 0; i < this.count; i++) this.calls[i] = released ? Math.max(0, this.calls[i] - dt) : 0; }
  /** Whether a door is to be open now. */
  open(door: number, released: boolean): boolean { return released && (this.mode === 'all' || (this.mode === 'asked' && this.calls[door] > 0)); }
  /** Any door is to be open. */
  any(released: boolean): boolean { return this.calls.some((_, i) => this.open(i, released)); }
}

/** The trams that have a door switch: only the SL79. */
export const switchFor = (d: Drive): DoorSwitch | undefined => (d === SL79 ? new DoorSwitch(SL79_DOORS) : undefined);
