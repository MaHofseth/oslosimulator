/** The fagleder's van as it sounds: engine, turbo, tyres, wind, skids and horn. Synthesised; what is heard follows engine.ts. */
import type { Weather } from '../sim/tram';
import { Engine, IDLE_RPM, TOP_RPM, type Drive } from './engine';
import { glide } from '../sound/glide';

export interface CarHeard extends Drive {
  /** Up and down, m/s, for thumps over kerbs. */ vy: number;
  airborne: boolean;
  /** Heard from the driver's seat. */ inside: boolean;
  horn: boolean;
}

/** The firing loop is drawn for this speed, and played faster or slower for others. */
const DRAWN = 1000, FIRINGS = 64, GAP = 60 / DRAWN / 2;
/** No two cylinders are quite alike; that is the uneven beat of a diesel at idle. */
const CYLINDERS = [1, 0.8, 0.93, 0.74];

export class CarSound {
  readonly engine = new Engine();
  /** Opened and shut by whoever mixes this with other sounds. */
  readonly bus: GainNode;
  readonly horn: GainNode;
  private readonly shell: BiquadFilterNode;
  private readonly firing: AudioBufferSourceNode[];
  private readonly body: { tone: BiquadFilterNode; gain: GainNode };
  private readonly knock: GainNode;
  private readonly intake: { filter: BiquadFilterNode; gain: GainNode };
  private readonly turbo: { osc: OscillatorNode; gain: GainNode };
  private readonly sigh: GainNode;
  private readonly starter: { osc: OscillatorNode; gain: GainNode };
  private readonly tyres: { filter: BiquadFilterNode; gain: GainNode };
  private readonly spray: GainNode;
  private readonly wind: { filter: BiquadFilterNode; gain: GainNode };
  private readonly scrub: { filter: BiquadFilterNode; gain: GainNode };
  private readonly squeal: { osc: OscillatorNode[]; gain: GainNode };
  private last?: number;
  private vy = 0;
  private thumpAt = 0;

  /** `thump` plays a single dull knock, of a strength from 0 to 1. */
  constructor(private readonly ctx: BaseAudioContext, to: AudioNode, noise: AudioBuffer, private readonly thump: (level: number) => void = () => {}) {
    const gain = (next: AudioNode, value = 0) => { const g = ctx.createGain(); g.gain.value = value; g.connect(next); return g; };
    const filter = (type: BiquadFilterType, f: number, next: AudioNode, q = 0.7, db = 0) => {
      const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; b.connect(next); return b;
    };
    const loop = (buffer: AudioBuffer, next: AudioNode) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(next); s.start(); return s; };
    const tone = (type: OscillatorType, f: number, next: AudioNode) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(next); o.start(); return o; };
    /** Noise of a certain colour. */
    const air = (type: BiquadFilterType, f: number, q = 0.7) => { const g = gain(this.shell), b = filter(type, f, g, q); loop(noise, b); return { filter: b, gain: g }; };

    this.bus = gain(to);
    this.shell = filter('lowpass', 9000, this.bus);

    // The firings, through what does not change with the speed: the pipe, the engine bay and the floor.
    const beat = gain(this.shell), open = filter('lowpass', 700, beat);
    const pipe = filter('highpass', 38, filter('peaking', 105, filter('peaking', 250, filter('peaking', 640, open, 1.6, 5), 1.4, 7), 1.1, 6));
    this.body = { tone: open, gain: beat };
    this.knock = gain(this.shell);
    const [thud, clatter] = firings(ctx);
    this.firing = [loop(thud, pipe), loop(clatter, filter('bandpass', 2300, this.knock, 0.6))];
    this.intake = air('bandpass', 500, 0.8);

    const whistle = gain(this.shell);
    this.turbo = { osc: tone('sine', 3000, whistle), gain: whistle };
    this.sigh = air('bandpass', 1900, 0.9).gain;
    const whirr = gain(this.shell);
    this.starter = { osc: tone('sawtooth', 170, filter('bandpass', 620, whirr, 0.9)), gain: whirr };

    this.tyres = air('lowpass', 300);
    this.spray = air('highpass', 3200).gain;
    this.wind = air('bandpass', 500, 0.5);
    this.scrub = air('bandpass', 1100, 2);
    const cry = gain(this.shell), rubber = filter('bandpass', 1050, cry, 2.2);
    this.squeal = { osc: [1, 1.07].map((k) => tone('sawtooth', 820 * k, rubber)), gain: cry };

    this.horn = gain(this.shell);
    const soft = filter('lowpass', 2600, this.horn);
    for (const f of [405, 505]) tone('sawtooth', f, soft);
  }

  /** Once a frame while it is heard. */
  update(car: CarHeard, weather: Weather): void {
    const { engine } = this, t = this.ctx.currentTime, dt = Math.max(0, Math.min(0.1, t - (this.last ?? t)));
    this.last = t;
    const before = engine.load;
    for (let left = dt; left > 1e-6; left -= 0.02) engine.step(Math.min(0.02, left), car);
    const to = (p: AudioParam, v: number, soon = 0.05) => glide(p, v, t, soon);

    const { rpm, load, turbo } = engine, cranking = engine.crank > 0;
    const revs = Math.max(0, Math.min(1, (rpm - IDLE_RPM) / (TOP_RPM - IDLE_RPM))), v = Math.abs(car.v), speed = Math.min(1, v / 30);
    for (const s of this.firing) to(s.playbackRate, Math.max(0.2, rpm / DRAWN), 0.025);
    to(this.body.gain.gain, cranking ? 0.08 : 0.3 + load * 0.34 + revs * 0.1, 0.04);
    to(this.body.tone.frequency, 420 + load * 1300 + revs * 900, 0.04);
    to(this.knock.gain, cranking ? 0.02 : 0.1 + load * 0.16 + revs * 0.05);
    to(this.intake.filter.frequency, 260 + rpm * 0.28);
    to(this.intake.gain.gain, cranking ? 0 : 0.012 + revs * (0.05 + load * 0.1));
    to(this.turbo.osc.frequency, 2400 + turbo * 5200, 0.08);
    to(this.turbo.gain.gain, turbo * turbo * 0.011);
    // Off the gas, or between gears, the turbo lets out its breath.
    to(this.sigh.gain, before - load > 0.004 && turbo > 0.35 ? turbo * 0.13 : 0, before - load > 0.004 ? 0.02 : 0.12);
    to(this.starter.osc.frequency, 165 + Math.sin(t * 46) * 22, 0.01);
    to(this.starter.gain.gain, cranking ? 0.2 + Math.sin(t * 46) * 0.07 : 0, 0.015);

    const down = car.airborne ? 0 : 1, wet = weather === 'rain', snow = weather === 'snow';
    to(this.tyres.filter.frequency, (snow ? 150 : 190) + speed * (snow ? 420 : 800), 0.1);
    to(this.tyres.gain.gain, down * Math.pow(speed, 0.8) * (snow ? 0.5 : 0.4));
    to(this.spray.gain, down * speed * (wet ? 0.1 : snow ? 0.035 : 0.012));
    to(this.wind.filter.frequency, 350 + speed * 700, 0.1);
    to(this.wind.gain.gain, speed * speed * 0.3, 0.1);
    const slide = down * car.slide * Math.min(1, v / 4);
    to(this.scrub.filter.frequency, snow ? 480 : wet ? 1500 : 1000 + speed * 400);
    to(this.scrub.gain.gain, slide * (snow ? 0.4 : wet ? 0.22 : 0.16), 0.04);
    this.squeal.osc.forEach((o, i) => to(o.frequency, (760 + speed * 240 + slide * 90 + Math.sin(t * (17 + i * 6)) * 22) * [1, 1.07][i], 0.03));
    to(this.squeal.gain.gain, wet || snow ? 0 : Math.max(0, slide - 0.15) * 0.16, 0.04);

    to(this.shell.frequency, car.inside ? 1500 : 9000, 0.06);
    to(this.horn.gain, car.horn ? 0.2 : 0, 0.015);
    const jolt = Math.abs(car.vy - this.vy);
    this.vy = car.vy;
    if (jolt > 0.9 && v > 1 && t > this.thumpAt) { this.thumpAt = t + 0.12; this.thump(Math.min(1, jolt / 5)); }
  }
}

/** Sixteen rounds of the engine, for each cylinder a thud and the clatter that goes with it. Runs on into itself. */
function firings(ctx: BaseAudioContext): [AudioBuffer, AudioBuffer] {
  const n = Math.round(FIRINGS * GAP * ctx.sampleRate), buffers = [0, 1].map(() => ctx.createBuffer(1, n, ctx.sampleRate)) as [AudioBuffer, AudioBuffer];
  const [thud, clatter] = buffers.map((b) => b.getChannelData(0)), tail = Math.min(n, Math.round(0.045 * ctx.sampleRate));
  for (let i = 0; i < FIRINGS; i++) {
    const from = Math.round((i * GAP + (Math.random() - 0.5) * 0.0012) * ctx.sampleRate), hard = CYLINDERS[i % 4] * (0.94 + Math.random() * 0.12), tick = hard * (0.6 + Math.random() * 0.4);
    for (let j = 0; j < tail; j++) {
      const x = j / ctx.sampleRate, at = (from + j + n) % n;
      thud[at] += hard * (Math.exp(-x / 0.008) * Math.sin(2 * Math.PI * 72 * x) + 0.45 * Math.exp(-x / 0.0035) * Math.sin(2 * Math.PI * 290 * x));
      clatter[at] += tick * (Math.random() * 2 - 1) * (Math.exp(-x / 0.0022) + (x > 0.005 ? 0.35 * Math.exp(-(x - 0.005) / 0.003) : 0));
    }
  }
  return buffers;
}
