/**
 * What each type of tram, and the metro, sounds like, in the numbers src/audio.ts and src/sound/ play them with: the recorded loops of its
 * rolling and of its rest, and the tones of its motors, which are made here as they follow speed and load. The pitches of the SL79 and
 * the MX3000 are measured from free recordings made on board in Oslo, those of the SL95 from one of a street in Oslo that such a tram
 * brakes along. Speeds are not told in any of them, so they are judged from the ratios of the tones and from how far it is
 * between stops, good to a tenth or so. No free recording of an SL18 was found but its bell and its beeps: its tones are those of
 * a like tram in Leipzig.
 */
import { MX3000, MX6, SL79, SL95 } from '../sim/drives';
import type { Drive } from '../sim/tram';
import type { Name } from '../sound/shelf';
import { motors } from './mx3000/sound';

export interface Voice {
  /** Standing: fans, converter and whatever else never stops. */
  rest: { name: Name; level: number };
  /** Rolling, as heard on board: the recording, how fast the train went in it, m/s, and how loud at 50 km/h. */
  roll: { name: Name; at: number; level: number };
  /** The same in a tunnel, where there is a recording of it. */
  deep?: { name: Name; at: number; level: number };
  /** The tones of motors and gears at a speed, with that much work, from -1 for full electric brake to 1 for full power: always as many, in the same order. */
  tones: (v: number, work: number) => readonly Tone[];
  /** The bell: what one stroke is made of, and the time between the two strokes; or, for a bell that pings for as long as its button is held, the time between pings. */
  bell: { partials: readonly Partial[]; gap: number; held?: boolean };
  /** The beeps while the doors open and while they close. */
  beeps: { open: Beep; close: Beep };
  /** The last metres of a stop, when the discs take over from the motors: the pitch they groan at, and how loud the air lets go after. */
  stop: { groan: number; hiss: number };
  /** A train with a horn and no bell: the two tones that the bell's button sounds in turn, for as long as it is held, and that the horn sounds together. */
  horn?: readonly [high: number, low: number];
  /** How high the loudspeakers in its ceiling reach, Hz: the older, the duller. Guessed. */
  speaker: number;
}
/** A pitch in Hz, and how loud, next to rolling at 50 km/h which is about 0.07. */
export type Tone = readonly [hz: number, level: number];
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
/** 1 while there is current through the motors, by how much; 0 at a crawl under the brake, where the discs have taken over. */
const current = (v: number, work: number, crawl: number): number => Math.min(1, Math.abs(work)) * (work < 0 ? Math.max(0, Math.min(1, (v - crawl * 0.5) / crawl)) : 1);
/** Between 0 below `from` and 1 above `to`. */
const over = (x: number, from: number, to: number): number => Math.max(0, Math.min(1, (x - from) / (to - from)));

const SL18_VOICE: Voice = {
  rest: { name: 'tramIdle', level: 0.24 }, roll: { name: 'tramRoll', at: 13.9, level: 0.72 },
  tones: (v, work) => {
    const live = current(v, work, 1.2), turning = over(v, 0.3, 2), start = 1 - over(v, 4, 6);
    return [
      // The gears: one clean tone that climbs with the speed, 62 Hz for each m/s, with one below it and its octave.
      [62 * v, turning * (0.008 + 0.018 * live)], [23.7 * v, turning * (0.007 + 0.012 * live)], [124 * v, turning * (0.002 + 0.004 * live)],
      // The inverters while it starts and stops: a steady carrier, high and faint, its side tones opening out. Guessed.
      [2000, 0.006 * live * start], [2000 - 11 * v, 0.004 * live * start], [2000 + 11 * v, 0.004 * live * start], [1000, 0.004 * live * start],
    ];
  },
  bell: URBOS_BELL,
  // Measured from an SL18 at a stop in Oslo: two tones together twice a second, then one quick one as the doors shut.
  speaker: 6200, beeps: { open: { tones: [1764, 2204], on: 0.27, every: 0.5 }, close: { tones: [1904], on: 0.1, every: 1 / 6 } },
  stop: { groan: 260, hiss: 0 },
};
const VOICES = new Map<Drive, Voice>([
  [SL95, {
    rest: { name: 'tramIdle', level: 0.29 }, roll: { name: 'tramLow', at: 11, level: 0.95 },
    tones: (v, work) => {
      const live = current(v, work, 1), turning = over(v, 0.3, 2), start = 1 - over(v, 4, 4.6), climb = over(v, 3.8, 4.6), high = 1 - 0.85 * over(v, 9, 12), loud = 0.35 + 0.65 * live;
      return [
        // Steady at 560 Hz up to about 15 km/h, with a pair round 1790 Hz that opens out; then tones that climb with the speed, each twice the one below.
        // They were heard up to 1250 Hz; that the upper two give way to the lowest above that is guessed.
        [560, 0.034 * live * start], [1120, 0.012 * live * start], [1790 - 11 * v, 0.014 * live * start], [1790 + 11 * v, 0.014 * live * start],
        [75 * v, 0.026 * loud * climb], [150 * v, 0.03 * loud * climb * high], [300 * v, 0.008 * loud * climb * high],
        // Its gears are heard all the time.
        [38 * v, 0.02 * turning], [51 * v, 0.012 * turning * loud],
      ];
    },
    speaker: 4800, bell: GONG, beeps: CHIRPS, stop: { groan: 330, hiss: 0.05 },
  }],
  [SL79, {
    rest: { name: 'sl79Idle', level: 0.27 }, roll: { name: 'sl79Roll', at: 13.2, level: 0.85 },
    tones: (v, work) => {
      const live = current(v, work, 1), chop = live * (work > 0 ? 1 - 0.7 * over(v, 7, 11) : 1), turning = over(v, 0.5, 3) * (0.5 + 0.5 * live);
      return [
        // The choppers cut the current 250 times a second whatever the speed, and are heard at every multiple of it, while there is current only.
        [249.3, 0.026 * chop], [498.6, 0.022 * chop], [747.9, 0.011 * chop], [997.2, 0.008 * chop], [1994.4, 0.004 * chop],
        // The teeth of the gears, 18 and 12 to a turn of the motor, and the motor's turns either side of the first.
        [50 * v, 0.02 * turning], [44.6 * v, 0.009 * turning], [36.4 * v, 0.007 * turning], [33.5 * v, 0.015 * turning], [16.8 * v, 0.01 * turning],
      ];
    },
    speaker: 3900, bell: GONG, beeps: CHIRPS, stop: { groan: 380, hiss: 0.07 },
  }],
  // The MX3000's Siemens inverters: see motors() in mx3000/sound.ts, where the tones are measured.
  [MX3000, {
    rest: { name: 'mxIdle', level: 0.34 }, roll: { name: 'mxRoll', at: 13, level: 0.72 }, deep: { name: 'mxTunnel', at: 18.5, level: 0.85 },
    tones: (v, work) => {
      const { carrier, step, mesh } = motors(v, work);
      return [[carrier.pitch, carrier.level], [carrier.sides[0], carrier.level * 0.45], [carrier.sides[1], carrier.level * 0.45], [carrier.pitch * 2, carrier.level * 0.2], [carrier.fifth[0], carrier.level * 0.16], [carrier.fifth[1], carrier.level * 0.16],
        ...step.tones, [mesh.pitch, mesh.level]];
    },
    // No bell, so its sound is a stand-in for the unused one; the B button sounds the horn instead (see `horn`).
    speaker: 5600, bell: GONG, horn: [660, 524], beeps: { open: { tones: [1320], on: 0.12, every: 0.6 }, close: { tones: [1580], on: 0.08, every: 0.25 } }, stop: { groan: 300, hiss: 0.06 },
  }],
]);
/** The most tones any of them has. */
export const MOST_TONES = 12;
VOICES.set(MX6, VOICES.get(MX3000)!); // two units sound as one, from its cab
export const voiceOf = (drive?: Drive): Voice => (drive && VOICES.get(drive)) || SL18_VOICE;
