/**
 * A tram or a metro train as it is heard: its recorded rolling and rest, the tones of its motors, its wheels over switches and joints, the
 * cry of the flanges in a curve, and the groan of its discs. What it consists of is in vehicle/voice.ts, what its wheels meet in
 * wheels.ts. Heard from the cab, from the saloon, or from outside, where another recording plays and it fades with the distance.
 */
import { isMX, SL79 } from '../sim/drives';
import type { Drive } from '../sim/tram';
import { MOST_TONES, voiceOf } from '../vehicle/voice';
import { Bed, type Name, type Shelf } from './shelf';
import { axlesOf, crying, rolling, type Ground } from './wheels';

/** Where one listens: in the cab, in the saloon, or outside, so many metres from the nearest part of the train and so far to its right, -1 to 1. */
export interface Ear { place: 'cab' | 'saloon' | 'out'; away?: number; side?: number }
export interface Heard {
  type: Drive; v: number; s: number;
  /** -1 for full brake to 1 for full power. */ work: number;
  curvature: number; wet: boolean; snow: boolean;
  /** Off its rails: the wheels grind along the street. */ loose: boolean;
  /** How much of it is in a tunnel, 0 to 1. */ within: number;
  ground: Ground; ear: Ear;
  /** Places on the odometer where the rails have a gap: Switches in wheels.ts. */ gaps: readonly number[];
}
/** Events are played this late, so that each can be put where it happened within a frame. */
const LAG = 0.05;
/** One knock of four in the recording is so long, seconds. */
const KNOCK = 0.24;
/** Rolling and motors next to all the rest there is to hear. */
const LOUD = 1.65;
/** The speed of sound, m/s, for the pitch of what comes nearer and goes away. */
const SOUND = 340;
/** How loud something is from so far: a long thing fades slower than a small one, and close by it grows no more. */
export const fading = (away: number): number => 1 / (1 + (Math.max(0, away - 3) / 16) ** 1.35);
/** How much higher it sounds coming at so many m/s, and lower going. */
export const shifted = (closing: number): number => SOUND / (SOUND - Math.max(-60, Math.min(60, closing)));

/** How fast a distance shrinks, m/s, evened out; a jump of the camera does not count. */
export class Closing {
  private last?: { away: number; t: number };
  value = 0;
  step(away: number, t: number, most: number): number {
    const { last } = this, dt = last ? t - last.t : 0;
    if (last && dt > 0 && dt < 0.2) { const c = (last.away - away) / dt; if (Math.abs(c) <= most * 1.2 + 3) this.value += (Math.max(-most, Math.min(most, c)) - this.value) * Math.min(1, dt * 7); }
    else if (dt >= 0.2) this.value = 0;
    this.last = { away, t };
    return this.value;
  }
}

export class RailSound {
  /** Into the train's body, for what is of the train itself: the metro's doors, air and shoes go in here too. */
  readonly body: GainNode;
  readonly rest: Bed; readonly roll: Bed; readonly deep: Bed; readonly outer: Bed; readonly cry: Bed;
  readonly tones: { osc: OscillatorNode; gain: GainNode; drift: number }[];
  private readonly hull: BiquadFilterNode; private readonly floor: BiquadFilterNode;
  /** What of the body's sound is heard on board, and what outside. */
  private readonly aboard: GainNode; private readonly open: GainNode; private readonly pan: StereoPannerNode;
  private readonly grind: { filter: BiquadFilterNode; gain: GainNode };
  private readonly scrape: { filter: BiquadFilterNode; gain: GainNode };
  private readonly closing = new Closing();
  private last?: { s: number; t: number; type: Drive };
  /** How wild the flanges are just now: they cry in fits. */
  private fit = 0; private fitTo = 0;
  private needed?: Drive;
  /** Counted for tests. */
  readonly heard = { knocks: 0 };

  constructor(private readonly ctx: BaseAudioContext, to: AudioNode, private readonly shelf: Shelf, private readonly noise: AudioBuffer) {
    const gain = (next: AudioNode, value = 0) => { const g = ctx.createGain(); g.gain.value = value; g.connect(next); return g; };
    const filter = (type: BiquadFilterType, f: number, next: AudioNode, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(next); return b; };
    const rough = (type: BiquadFilterType, f: number, q: number) => { const g = gain(this.body), b = filter(type, f, g, q), s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(b); s.start(); return { filter: b, gain: g }; };
    this.pan = ctx.createStereoPanner(); this.pan.connect(to);
    this.open = gain(this.pan);
    this.aboard = gain(this.pan);
    this.hull = filter('lowpass', 9000, this.aboard);
    this.floor = filter('lowshelf', 150, this.hull);
    this.body = ctx.createGain(); this.body.gain.value = 1; this.body.connect(this.open); this.body.connect(this.floor);
    this.rest = new Bed(ctx, shelf, this.body);
    this.roll = new Bed(ctx, shelf, this.floor); this.deep = new Bed(ctx, shelf, this.floor);
    this.outer = new Bed(ctx, shelf, this.open);
    this.cry = new Bed(ctx, shelf, this.body);
    this.tones = Array.from({ length: MOST_TONES }, () => { const g = gain(this.body), osc = ctx.createOscillator(); osc.type = 'sine'; osc.connect(g); osc.start(); return { osc, gain: g, drift: 0 }; });
    this.grind = rough('bandpass', 300, 5);
    this.scrape = rough('lowpass', 800, 0.7);
  }

  /** Sends for the recordings a train needs. */
  need(type: Drive): Promise<unknown> {
    const { rest, roll, deep } = voiceOf(type), names: Name[] = [rest.name, roll.name, 'outRoll', 'squeal', 'knocks', 'doorOpen', 'doorClose'];
    if (deep) names.push(deep.name);
    if (isMX(type) || type === SL79) names.push('air');
    this.needed = type;
    return Promise.all(names.map((n) => this.shelf.load(n)));
  }

  /** Every frame while it may be heard. */
  update(h: Heard, quiet: boolean): void {
    const { ctx } = this, t = ctx.currentTime, set = (p: AudioParam, v: number, soon = 0.08) => p.setTargetAtTime(quiet ? 0 : v, t, soon);
    if (this.needed !== h.type) void this.need(h.type);
    const voice = voiceOf(h.type), v = Math.abs(h.v), out = h.ear.place === 'out', away = h.ear.away ?? 0, last = this.last?.type === h.type ? this.last : undefined, dt = last ? Math.max(0, Math.min(0.1, t - last.t)) : 0;
    const bend = out ? shifted(this.closing.step(away, t, v + 2)) : 1;

    // Where one listens. The cab is the best shut off from the train behind it, the saloon less, and outside nothing is.
    set(this.aboard.gain, out ? 0 : 1); set(this.open.gain, out ? fading(away) : 0);
    this.hull.frequency.setTargetAtTime(h.ear.place === 'cab' ? 4200 : 9000, t, 0.08);
    this.pan.pan.setTargetAtTime(out ? Math.max(-0.8, Math.min(0.8, h.ear.side ?? 0)) : 0, t, 0.05);
    // The hollow of a bridge booms, ballast swallows, and the slab under the street gives the deep tones back.
    this.floor.gain.setTargetAtTime(h.ground === 'bridge' ? 7 : h.ground === 'street' ? 1.5 : h.ground === 'tunnel' ? 2 : 0, t, 0.15);

    // Steel on steel. The recordings are played faster and slower with the speed, within reason: the ripples of the rail come faster just so.
    const loud = h.loose ? 0 : LOUD * rolling(v) * (h.snow ? 0.7 : 1), pace = (at: number) => Math.max(0.5, Math.min(1.5, 0.25 + 0.75 * (v / at)));
    const deep = voice.deep ? h.within : 0, some = (x: number) => (quiet ? 0 : x);
    this.rest.play(voice.rest.name, some(voice.rest.level * (out ? 0.8 : 1)));
    this.roll.play(voice.roll.name, some(voice.roll.level * loud * Math.sqrt(1 - deep) * (1 + 0.35 * h.within)), pace(voice.roll.at));
    this.deep.play(voice.deep?.name ?? voice.roll.name, some((voice.deep?.level ?? 0) * loud * Math.sqrt(deep)), pace(voice.deep?.at ?? 14));
    this.outer.play('outRoll', some(out ? 1.15 * loud : 0), Math.max(0.5, Math.min(1.6, 0.45 + v / 16)) * bend);

    // The motors. No machine holds a tone quite still: each wavers a little in pitch and in strength.
    const tones = voice.tones(v, h.loose ? h.work * 0.6 : h.work);
    this.tones.forEach((o, i) => {
      const [hz, level] = tones[i] ?? [0, 0];
      o.drift += (Math.random() * 2 - 1) * Math.sqrt(dt) * 1.4 - o.drift * Math.min(1, dt * 3);
      if (hz > 20 && hz < 12000) o.osc.frequency.setTargetAtTime(hz * bend * (1 + 0.0016 * o.drift), t, 0.03);
      set(o.gain.gain, hz > 20 && hz < 12000 ? LOUD * level * (1 + 0.35 * Math.max(-1, Math.min(1, o.drift))) : 0, 0.05);
    });

    // The flanges cry in fits, for as long as the curve is tight.
    if ((this.fitTo -= dt) <= 0) { this.fit = Math.random() < 0.3 ? 0.12 : 0.45 + Math.random() * 0.55; this.fitTo = 0.25 + Math.random() * 0.9; }
    const cry = h.loose || h.snow ? 0 : crying(h.curvature, v, h.wet);
    this.cry.play('squeal', some((out ? 1 : 0.7) * cry * this.fit), (0.94 + Math.min(0.1, v / 120)) * bend, 0.16);
    this.scrape.filter.frequency.setTargetAtTime(320 + v * 105, t, 0.1); set(this.scrape.gain.gain, h.loose ? Math.min(0.42, v / 30) : 0);
    // Below about 15 km/h the motors can no longer brake much, and the discs take over: they groan, lower as it slows. The metro's blocks are its own.
    const discs = h.work < 0 && v > 0.05 && !h.loose && !isMX(h.type) ? Math.min(1, -h.work) * Math.max(0, 1 - v / 4) : 0;
    this.grind.filter.frequency.setTargetAtTime(voice.stop.groan * (0.7 + v * 0.15), t, 0.05); set(this.grind.gain.gain, 0.05 * discs);

    if (last && !quiet && !h.loose) this.over(h, last, t);
    this.last = { s: h.s, t, type: h.type };
  }

  /** Each wheel set in turn over the gaps of a switch, at the train's own rhythm. */
  private over(h: Heard, last: { s: number; t: number }, t: number): void {
    const moved = h.s - last.s, v = Math.abs(h.v);
    if (!h.gaps.length || Math.abs(moved) < 1e-4 || Math.abs(moved) > 30) return;
    for (const [o, level] of axlesOf(h.type)) for (const p of h.gaps) {
      const a = last.s - o, b = h.s - o;
      if (!(moved > 0 ? p > a && p <= b : p >= b && p < a)) continue;
      this.heard.knocks++; this.knock((h.ear.place === 'out' ? 0.5 : level) * 0.55 * Math.min(1.1, 0.2 + v / 11), Math.max(t, t + LAG - ((b - p) / moved) * (t - last.t)));
    }
  }

  /** One wheel set over a gap: one of four recorded, never quite the same twice. */
  readonly knock = (level: number, t: number): void => {
    const { ctx } = this, buffer = this.shelf.get('knocks'), src = ctx.createBufferSource(), g = ctx.createGain();
    if (buffer) {
      const rate = 0.9 + Math.random() * 0.25;
      src.buffer = buffer; src.playbackRate.value = rate; g.gain.value = level * (0.8 + Math.random() * 0.4);
      src.connect(g).connect(this.body); src.start(t, Math.floor(Math.random() * 4) * KNOCK, KNOCK / rate); src.stop(t + KNOCK / rate + 0.01);
    } else {
      const f = ctx.createBiquadFilter(); src.buffer = this.noise; src.loop = true; f.type = 'lowpass';
      f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(120, t + 0.09);
      g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      src.connect(f).connect(g).connect(this.body); src.start(t, Math.random()); src.stop(t + 0.1);
    }
  };

  /** The air of the brakes let go, after a while. False, as below, while there is no recording. */
  air(level: number, after: number): boolean { return this.once('air', level, after); }
  /** The doors of a tram, opening or closing. False while there is no recording of them to play. */
  doors(open: boolean, level = 0.34): boolean { return this.once(open ? 'doorOpen' : 'doorClose', level); }
  private once(name: Name, level: number, after = 0): boolean {
    const { ctx } = this, buffer = this.shelf.get(name);
    if (!buffer) return false;
    const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + after;
    src.buffer = buffer; g.gain.value = level; src.connect(g).connect(this.body); src.start(t); src.stop(t + buffer.duration + 0.05);
    return true;
  }
}
