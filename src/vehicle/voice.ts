/**
 * What the motors of each type of tram sound like, in the numbers src/audio.ts plays them with. All of it is guessed from
 * what such motors do: the SL79's choppers hum at one pitch while there is current and its gears whine, the SL95's
 * inverters climb and drop back in steps, its fans never stop, and it is loud from about 30 km/h. Where a free recording
 * could be measured, the numbers come from it, and the comments say so.
 */
import { MX3000, SL79, SL95 } from '../sim/drives';
import type { Drive } from '../sim/tram';

export interface Voice {
  /** The hum: pitch standing still and for each m/s, the tones over it, how dull it is, and how loud at rest, rolling and with the motors at work. */
  hum: readonly [still: number, rise: number]; tones: readonly number[]; dull: number; level: readonly [rest: number, roll: number, work: number];
  /** A whine on top: its pitch at a speed and with that much work, and how loud. */
  whine?: (v: number, work: number) => readonly [pitch: number, level: number];
  /** Gears and fans: noise round a pitch, and how loud. */
  growl?: (v: number, work: number) => readonly [pitch: number, level: number];
  /** The bell: what one stroke is made of, and the time between the two strokes; or, for a bell that pings for as long as its button is held, the time between pings. */
  bell: { partials: readonly Partial[]; gap: number; held?: boolean };
  /** The beeps while the doors open and while they close. */
  beeps: { open: Beep; close: Beep };
  /** The last metres of a stop, when the discs take over from the motors: the pitch they groan at, and how loud the air lets go after. */
  stop: { groan: number; hiss: number };
  /** A train with a horn and no bell: the two tones that the bell's button sounds in turn, for as long as it is held, and that the horn sounds together. */
  horn?: readonly [high: number, low: number];
}
/** One tone of a bell: its pitch, how loud next to the first, and in how many seconds it has died away. */
export type Partial = readonly [hz: number, level: number, ring: number];
/** Tones sounded together, for so many seconds, once every so many. */
export interface Beep { tones: readonly number[]; on: number; every: number }

// Measured from a recording of a tram of the SL18's family (CAF Urbos) in Sydney: the strongest tone is low, the second is two
// tones 18 Hz apart, which is what makes the bell throb, and the top ones are gone in well under a second.
const URBOS_BELL: Voice['bell'] = { partials: [[591, 1, 5], [1448, 0.8, 2.2], [1466, 0.8, 2.2], [2470, 0.24, 1.4], [3714, 0.05, 1], [3729, 0.05, 1], [5250, 0.04, 1.5]], gap: 0.58 };
// The SL79 and the SL95 have a bell of the old kind, a hammer on a dome: one ping a stroke, and pings for as long as the button is
// held. No recording of one was found, so its tones are guessed.
const GONG: Voice['bell'] = { partials: [[1050, 1, 0.9], [2470, 0.5, 0.65], [3890, 0.33, 0.5], [5670, 0.25, 0.4]], gap: 0.13, held: true };
const CHIRPS: Voice['beeps'] = { open: { tones: [1750], on: 0.09, every: 0.5 }, close: { tones: [2100], on: 0.09, every: 1 / 6 } };
const SL18_VOICE: Voice = {
  hum: [70, 34], tones: [1, 2.01, 3.98], dull: 900, level: [0.012, 0.05, 0.13], bell: URBOS_BELL,
  // Measured from an SL18 at a stop in Oslo: two tones together twice a second, then one quick one as the doors shut.
  beeps: { open: { tones: [1764, 2204], on: 0.27, every: 0.5 }, close: { tones: [1904], on: 0.1, every: 1 / 6 } },
  stop: { groan: 260, hiss: 0 },
};
/** How many pulses the inverter gives for each turn of the field: fewer the faster it goes, so the pitch falls back at every change. */
const PULSES: readonly (readonly [below: number, pulses: number])[] = [[4.5, 21], [7.5, 15], [11, 9], [16, 7], [Infinity, 5]];
const VOICES = new Map<Drive, Voice>([
  [SL95, {
    hum: [58, 41], tones: [1, 1.5, 3.02], dull: 1100, level: [0.016, 0.055, 0.12],
    whine: (v, work) => [v < 2.4 ? 260 : v * 5.2 * PULSES.find(([below]) => v < below)![1], v > 0.1 ? 0.006 + 0.022 * work : 0],
    growl: (v, work) => [320 + v * 42, 0.02 + 0.1 * Math.max(0, Math.min(1, (v - 5) / 6)) + 0.03 * work * Math.min(1, v / 5)],
     bell: GONG, beeps: CHIRPS, stop: { groan: 330, hiss: 0.05 },
  }],
  [SL79, {
    hum: [86, 52], tones: [1, 2.02, 5.03], dull: 1500, level: [0.014, 0.06, 0.12],
    // An older tram recorded inside in Oslo whines at about 612 Hz while it pulls and brakes, whatever its speed: a chopper's pitch.
    whine: (_, work) => [612, 0.026 * work],
    growl: (v, work) => [240 + v * 68, (0.03 + 0.05 * work) * Math.min(1, v / 9)],
    bell: GONG, beeps: CHIRPS, stop: { groan: 380, hiss: 0.07 },
  }],
  // The MX3000's Siemens IGBT inverters: a steady carrier while it starts, then a whine that rises with the speed, smoothly, up to about
  // 1.3 kHz at 70 km/h; under it the fans that cool them, all the time, and louder when the motors work. Guessed from what such
  // inverters do, as no recording could be measured. Its regenerative brake whines as it pulls, down to a walk; then the discs.
  [MX3000, {
    hum: [52, 30], tones: [1, 2, 3.5], dull: 800, level: [0.02, 0.045, 0.1],
    whine: (v, work) => [v < 1.4 ? 740 : 180 + v * 58, v > 0.1 ? 0.004 + 0.03 * work : 0],
    growl: (v, work) => [520 + v * 12, 0.03 + 0.03 * work + 0.02 * Math.min(1, v / 12)],
    // No bell, so its sound is a stand-in for the unused one; the B button sounds the horn instead (see `horn`).
    bell: GONG, horn: [660, 524], beeps: { open: { tones: [1320], on: 0.12, every: 0.6 }, close: { tones: [1580], on: 0.08, every: 0.25 } }, stop: { groan: 300, hiss: 0.06 },
  }],
]);
export const voiceOf = (drive?: Drive): Voice => (drive && VOICES.get(drive)) || SL18_VOICE;
