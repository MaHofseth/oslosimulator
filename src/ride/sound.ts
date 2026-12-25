/** A bicycle and a scooter as they sound to whoever rides them: tyres, wind, the ticking of the hub, a motor's whine, brakes and a bell. Synthesised. */
import type { Weather } from '../sim/tram';
import type { Make } from './physics';
import { glide } from '../sound/glide';

export interface RideHeard { make: Make; v: number; work: number; pedalling: boolean; braking: boolean; airborne: boolean; slide: number; /** Cobbles, 0 to 1. */ rough: number }

export class RideSound {
  readonly bus: GainNode;
  private readonly tyres: { filter: BiquadFilterNode; gain: GainNode }; private readonly wind: { filter: BiquadFilterNode; gain: GainNode }; private readonly wet: GainNode; private readonly scrub: GainNode;
  private readonly motor: { osc: OscillatorNode[]; gain: GainNode };
  private tickAt = 0;
  constructor(private readonly ctx: BaseAudioContext, to: AudioNode, noise: AudioBuffer, private readonly tick: (level: number) => void) {
    const gain = (next: AudioNode) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(next); return g; };
    this.bus = gain(to);
    const air = (type: BiquadFilterType, f: number, q: number) => { const g = gain(this.bus), b = ctx.createBiquadFilter(), s = ctx.createBufferSource(); b.type = type; b.frequency.value = f; b.Q.value = q; s.buffer = noise; s.loop = true; s.connect(b).connect(g); s.start(0, Math.random()); return { filter: b, gain: g }; };
    this.tyres = air('lowpass', 400, 0.7); this.wind = air('bandpass', 500, 0.5); this.wet = air('highpass', 3000, 0.7).gain; this.scrub = air('bandpass', 1400, 3).gain;
    const hum = gain(this.bus), soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600; soft.connect(hum);
    this.motor = { gain: hum, osc: ([['triangle', 1], ['sine', 2.02], ['sawtooth', 6]] as const).map(([type, k]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = 100 * k; g.gain.value = k > 5 ? 0.08 : 1 / k; o.connect(g).connect(soft); o.start(); return o; }) };
  }
  /** Once a frame while somebody rides. */
  update(r: RideHeard, weather: Weather): void {
    const t = this.ctx.currentTime, v = Math.abs(r.v), fast = Math.min(1, v / 10), ground = r.airborne ? 0 : 1, scooter = r.make === 'scooter', to = (p: AudioParam, x: number, soon = 0.06) => glide(p, x, t, soon);
    to(this.tyres.filter.frequency, (scooter ? 320 : 260) + v * (scooter ? 130 : 90) + r.rough * 300);
    to(this.tyres.gain.gain, ground * fast * (scooter ? 0.2 : 0.11) * (1 + r.rough * 1.6) * (weather === 'snow' ? 0.5 : 1));
    to(this.wind.filter.frequency, 300 + v * 60); to(this.wind.gain.gain, fast * fast * 0.1);
    to(this.wet.gain, weather === 'rain' ? fast * 0.035 * ground : 0); to(this.scrub.gain, ground * (r.slide * fast * 0.09 + (r.braking && v > 0.6 ? 0.012 : 0)), 0.04);
    const turns = 60 + v * 62;
    this.motor.osc.forEach((o, i) => to(o.frequency, turns * [1, 2.02, 6][i], 0.04)); to(this.motor.gain.gain, scooter && v > 0.15 ? 0.012 + r.work * 0.05 : 0, 0.08);
    // A bicycle that is not pedalled ticks, a little quicker than the wheel turns.
    if (!scooter && !r.pedalling && v > 0.8 && t >= this.tickAt) { this.tick(0.3 + fast * 0.5); this.tickAt = t + 0.42 / Math.max(2, v); }
  }
}
