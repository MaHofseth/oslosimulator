/** The other trams and trains going by: the nearest few, each from its own side, higher as it comes and lower as it goes, and dulled by the walls one sits behind. */
import type { Drive } from '../sim/tram';
import { voiceOf } from '../vehicle/voice';
import { Closing, fading, shifted } from './rail';
import { Bed, type Shelf } from './shelf';
import { rolling } from './wheels';

export interface Passer { /** The same one from frame to frame. */ id: object; type: Drive; v: number; work: number; /** Metres to the nearest part of it, and how far to the right that is, -1 to 1. */ away: number; side: number }
/** How many are heard at once, and from how far. */
export const MOST = 2, REACH = 160;
const TONES = 4;

class Voice {
  who?: object;
  private readonly closing = new Closing(); private readonly tones: { osc: OscillatorNode; gain: GainNode }[];
  private readonly out: GainNode; private readonly wall: BiquadFilterNode; private readonly pan: StereoPannerNode; readonly roll: Bed;
  constructor(private readonly ctx: BaseAudioContext, shelf: Shelf, to: readonly AudioNode[]) {
    this.pan = ctx.createStereoPanner(); for (const n of to) this.pan.connect(n);
    this.wall = ctx.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.connect(this.pan);
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(this.wall);
    this.roll = new Bed(ctx, shelf, this.out);
    this.tones = Array.from({ length: TONES }, () => { const osc = ctx.createOscillator(), gain = ctx.createGain(); gain.gain.value = 0; osc.connect(gain).connect(this.out); osc.start(); return { osc, gain }; });
  }
  update(p: Passer | undefined, inside: boolean): void {
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(p ? fading(p.away) * (inside ? 0.4 : 1) : 0, t, 0.09);
    if (!p) return;
    const bend = shifted(this.closing.step(p.away, t, p.v + 25));
    this.wall.frequency.setTargetAtTime(inside ? 900 : 1500 + 9000 * fading(p.away), t, 0.09); // the far high tones are lost on the way
    this.pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, p.side)), t, 0.06);
    this.roll.play('outRoll', 1.05 * rolling(p.v), Math.max(0.5, Math.min(1.6, 0.45 + p.v / 16)) * bend);
    const loudest = [...voiceOf(p.type).tones(p.v, p.work)].sort((a, b) => b[1] - a[1]);
    this.tones.forEach(({ osc, gain }, i) => { const [hz, level] = loudest[i] ?? [0, 0]; if (hz > 20) osc.frequency.setTargetAtTime(hz * bend, t, 0.03); gain.gain.setTargetAtTime(hz > 20 ? level * 0.9 : 0, t, 0.06); });
  }
}

export class Passing {
  readonly voices: Voice[];
  constructor(ctx: BaseAudioContext, shelf: Shelf, to: readonly AudioNode[]) { this.voices = Array.from({ length: MOST }, () => new Voice(ctx, shelf, to)); }
  /** Every frame. Whoever is heard keeps its voice for as long as it is among the nearest. */
  update(all: readonly Passer[], inside: boolean): void {
    const near = all.filter((p) => p.away < REACH && (p.v > 0.2 || p.away < 40)).sort((a, b) => a.away - b.away).slice(0, MOST), left = near.filter((p) => !this.voices.some((v) => v.who === p.id));
    for (const v of this.voices) {
      const p = near.find((q) => q.id === v.who) ?? left.shift();
      v.who = p?.id; v.update(p, inside);
    }
  }
}
