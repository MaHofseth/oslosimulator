/**
 * What the motors of each type of tram sound like, in the numbers src/audio.ts plays them with. All of it is guessed from
 * what such motors do: the SL79's choppers hum at one pitch while there is current and its gears whine, the SL95's
 * inverters climb and drop back in steps, its fans never stop, and it is loud from about 30 km/h.
 */
import { SL79, SL95 } from '../sim/drives';
import type { Drive } from '../sim/tram';

export interface Voice {
  /** The hum: pitch standing still and for each m/s, the tones over it, how dull it is, and how loud at rest, rolling and with the motors at work. */
  hum: readonly [still: number, rise: number]; tones: readonly number[]; dull: number; level: readonly [rest: number, roll: number, work: number];
  /** A whine on top: its pitch at a speed and with that much work, and how loud. */
  whine?: (v: number, work: number) => readonly [pitch: number, level: number];
  /** Gears and fans: noise round a pitch, and how loud. */
  growl?: (v: number, work: number) => readonly [pitch: number, level: number];
}
const SL18_VOICE: Voice = { hum: [70, 34], tones: [1, 2.01, 3.98], dull: 900, level: [0.012, 0.05, 0.13] };
/** How many pulses the inverter gives for each turn of the field: fewer the faster it goes, so the pitch falls back at every change. */
const PULSES: readonly (readonly [below: number, pulses: number])[] = [[4.5, 21], [7.5, 15], [11, 9], [16, 7], [Infinity, 5]];
const VOICES = new Map<Drive, Voice>([
  [SL95, {
    hum: [58, 41], tones: [1, 1.5, 3.02], dull: 1100, level: [0.016, 0.055, 0.12],
    whine: (v, work) => [v < 2.4 ? 260 : v * 5.2 * PULSES.find(([below]) => v < below)![1], v > 0.1 ? 0.006 + 0.022 * work : 0],
    growl: (v, work) => [320 + v * 42, 0.02 + 0.1 * Math.max(0, Math.min(1, (v - 5) / 6)) + 0.03 * work * Math.min(1, v / 5)],
  }],
  [SL79, {
    hum: [86, 52], tones: [1, 2.02, 5.03], dull: 1500, level: [0.014, 0.06, 0.12],
    whine: (_, work) => [400, 0.026 * work],
    growl: (v, work) => [240 + v * 68, (0.03 + 0.05 * work) * Math.min(1, v / 9)],
  }],
]);
export const voiceOf = (drive: Drive): Voice => VOICES.get(drive) ?? SL18_VOICE;
