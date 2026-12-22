/**
 * The MX3000 as it sounds from its cab: Siemens IGBT inverters and their motors, the gears, the fans and the compressor, steel wheels
 * over rail joints, the collector shoes on the third rail and the sparks at its gaps, the electric brake handing over to the air brake,
 * and the doors with their chime, the recorded "Dørene lukkes" and the beeps while they shut. All synthesised, but for that one
 * recording (public/sounds/dorene-lukkes.m4a, said by the stop announcements' Piper voice, see tools/voice.mjs). No recording of the
 * train could be measured, so the numbers are guessed from what such drives do, from the wheel, gear and motor sizes below.
 */

/** Wheel across, m; motor turns to one of the wheel; pairs of poles; bars in a rotor; teeth on the big gear. Guessed for a 140 kW motor. */
export const WHEEL = 0.84, GEAR = 6.9, POLE_PAIRS = 2, BARS = 40, TEETH = 85;
/** The inverter switches at a steady carrier until the field is this many Hz, and then in step with it, so many pulses a turn. */
export const CARRIER = 1050, ASYNC_UNTIL = 35;
const PULSES: readonly (readonly [below: number, pulses: number])[] = [[45, 27], [60, 21], [80, 15], [Infinity, 9]];
/** The motors brake down to about walking pace, and the air brake takes over below it, m/s. */
export const ELECTRIC_DOWN_TO = 1.4;
/** How far behind the front its axles and its collector shoes are, m, and how loud each is heard from the front cab. Three cars of 18.1 m. */
const CAR = 54.34 / 3;
export const AXLES: readonly (readonly [behind: number, level: number])[] = [0, 1, 2].flatMap((c) => [1.55, 3.65, 14.45, 16.55].map((o, i) => [c * CAR + o, [1, 0.45, 0.2][c] * (i < 2 ? 1 : 0.6)] as const));
export const SHOES: readonly (readonly [behind: number, level: number])[] = [0, 1, 2].flatMap((c) => [2.6, 15.5].map((o, i) => [c * CAR + o, [1, 0.45, 0.2][c] * (i ? 0.6 : 1)] as const));
/** The compressor runs so long, once every so many seconds; the beeps while the doors shut begin after the words. */
export const COMPRESSOR = { every: 80, runs: 22 }, WORDS = 1.5, BEEP = { tone: 1660, on: 0.1, every: 0.25 };
/** Events are played this late, so that each can be put where it happened within a frame. */
const LAG = 0.05;

/** What the motors sound like at a speed, m/s, with `work` from -1 (full electric brake) to 1 (full power). Pitches in Hz. */
export function motors(v: number, work: number) {
  const turns = Math.abs(v) / (Math.PI * WHEEL), rotor = turns * GEAR;
  // How hard the inverters work: all of the pulling, and the braking until the air brake takes over.
  const fade = Math.max(0, Math.min(1, (Math.abs(v) - ELECTRIC_DOWN_TO * 0.6) / (ELECTRIC_DOWN_TO * 0.8)));
  const live = work > 0 ? Math.min(1, work) : Math.min(1, -work) * fade;
  const field = rotor * POLE_PAIRS + (live > 0 ? (work > 0 ? 1 : -1) * 1.5 * live : 0);
  const f1 = Math.abs(field), sync = f1 >= ASYNC_UNTIL, n = PULSES.find(([below]) => f1 < below)![1];
  return {
    live, field: f1,
    /** The steady carrier with its two side tones, which open out as the field quickens; until it switches in step. */
    carrier: { pitch: CARRIER, sides: [CARRIER - 2 * f1, CARRIER + 2 * f1] as const, level: sync ? 0 : 0.012 * live },
    /** In step: the pitch climbs with the speed and falls back at every change of pulses, quieter at speed. */
    step: { pitch: n * f1, level: sync ? 0.014 * live * (n === 9 ? 0.6 : 1) : 0 },
    /** The rotor's bars passing the poles: the whine that rises with the speed, to about 2 kHz at 70 km/h, loud while there is current. */
    whine: { pitch: Math.max(30, BARS * rotor), level: rotor > 0.2 ? 0.004 + 0.024 * live : 0 },
    /** The teeth of the gears meshing. */
    mesh: { pitch: Math.max(30, TEETH * turns), level: Math.min(1, v / 15) * (0.6 + 0.4 * live) },
    /** Electric brake handed over to the air: how much of the braking the blocks do. */
    blocks: work < 0 ? Math.min(1, -work) * (1 - fade) : 0,
  };
}

/** Joints in the rails between two places along the track, m: about one in 80 m, always at the same places. */
export const joints = (a: number, b: number): number[] => scatter(a, b, 36, 0.45, 1).map(([p]) => p);
/** Gaps in the third rail, as first and last metre: one in about 450 m, at points and crossings. */
export const gaps = (a: number, b: number): (readonly [number, number])[] => scatter(a, b, 220, 0.5, 2).map(([p, k]) => [p, p + 9 + k * 6] as const);
function scatter(a: number, b: number, cell: number, share: number, salt: number): [number, number][] {
  const out: [number, number][] = [], lo = Math.min(a, b), hi = Math.max(a, b);
  for (let c = Math.floor(lo / cell) - 1; c <= Math.floor(hi / cell); c++) {
    if (hash(c, salt) >= share) continue;
    const p = (c + hash(c, salt + 10)) * cell;
    out.push([p, hash(c, salt + 20)]);
  }
  return out;
}
function hash(n: number, k: number): number {
  let h = (Math.imul(n, 0x9e3779b1) + Math.imul(k + 1, 0x85ebca77)) | 0;
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** What the train is doing, as heard. */
export interface MetroHeard {
  /** Speed, m/s, and where its front is along the track, m. */ v: number; s: number;
  /** -1 for full brake to 1 for full power. */ work: number;
  doors: number; doorsOpen: boolean; emergency: boolean;
  /** On the metro's own track, with a third rail: its shoes run on it. */ third: boolean;
  /** How much of it is in a tunnel, 0 to 1. */ within: number;
  wet: boolean;
  /** Off the rails: no joints, no shoes, no brakes of its own to hear. */ loose?: boolean;
}

type Hum = { osc: OscillatorNode; gain: GainNode };
type Air = { filter: BiquadFilterNode; gain: GainNode };

export class MetroSound {
  /** All that sounds of the train itself. Opened and shut by whoever mixes this with other sounds. */
  readonly bus: GainNode;
  /** The chime, the words and the beeps of the doors, which are heard outside the train too. */
  readonly signals: GainNode;
  private readonly carrier: { osc: OscillatorNode[]; gain: GainNode };
  private readonly step: Hum;
  private readonly whine: { osc: OscillatorNode[]; gain: GainNode };
  private readonly mesh: Air & { osc: OscillatorNode };
  private readonly fans: Air; private readonly whistle: Hum;
  private readonly compressor: { osc: OscillatorNode; gain: GainNode; air: BiquadFilterNode };
  private readonly roll: Air; private readonly rumble: Air; private readonly shoe: Air;
  private readonly groan: Air; private readonly squeal: Hum;
  private warning?: AudioBuffer;
  private last?: { t: number; s: number; work: number; doors: number; doorsOpen: boolean; emergency: boolean; v: number };
  /** Seconds heard, for the compressor's turns, and whether it is running. */
  private clock = 0; private pumping = false;
  private closingAt = -1; private beepAt = 0;
  /** It has been rolling under the brake since it last stood. */
  private braking = false;
  /** Counted for tests: joints, shoes on ramps, sparks, words, beeps. */
  readonly heard = { joints: 0, ramps: 0, sparks: 0, words: 0, beeps: 0, chimes: 0, hisses: 0 };

  constructor(private readonly ctx: BaseAudioContext, to: AudioNode, signals: AudioNode, private readonly noise: AudioBuffer, base = '/') {
    const gain = (next: AudioNode, value = 0) => { const g = ctx.createGain(); g.gain.value = value; g.connect(next); return g; };
    const filter = (type: BiquadFilterType, f: number, next: AudioNode, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(next); return b; };
    const tone = (type: OscillatorType, f: number, next: AudioNode) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(next); o.start(); return o; };
    const air = (type: BiquadFilterType, f: number, q = 0.7): Air => {
      const g = gain(this.bus), b = filter(type, f, g, q), s = ctx.createBufferSource();
      s.buffer = noise; s.loop = true; s.connect(b); s.start(0, Math.random()); return { filter: b, gain: g };
    };
    this.bus = gain(to);
    this.signals = gain(signals, 1);

    // The inverters: a carrier and its two side tones, the tone in step, and over it the motors' whine; all a little dulled by the floor.
    const floor = filter('lowpass', 4200, this.bus);
    const cg = gain(floor), sides = gain(cg, 0.55);
    this.carrier = { gain: cg, osc: [tone('sine', CARRIER, cg), tone('sine', CARRIER, sides), tone('sine', CARRIER, sides)] };
    const sg = gain(floor); this.step = { osc: tone('triangle', 400, sg), gain: sg };
    const wg = gain(floor), over = gain(wg, 0.3);
    this.whine = { gain: wg, osc: [tone('sine', 100, wg), tone('sine', 200, over)] };
    const mesh = air('bandpass', 300, 10), hum = gain(mesh.gain, 0.012);
    this.mesh = { ...mesh, osc: tone('triangle', 300, hum) };
    // Under the floor, and on all the time: the fans that cool the inverters, and the auxiliary converter's thin whistle.
    this.fans = air('lowpass', 750);
    const wh = gain(this.bus); this.whistle = { osc: tone('sine', 2950, wh), gain: wh };
    const cp = gain(this.bus), drone = filter('lowpass', 520, cp), hiss = filter('bandpass', 640, cp, 1.2);
    const pump = ctx.createBufferSource(); pump.buffer = noise; pump.loop = true; pump.connect(hiss); pump.start(0, Math.random());
    this.compressor = { osc: tone('sawtooth', 98, drone), gain: cp, air: hiss };
    // Steel on steel, and in a tunnel the walls give back a deep roar; the shoes hiss along the third rail.
    this.roll = air('lowpass', 200);
    this.rumble = air('lowpass', 110);
    this.shoe = air('bandpass', 3800, 0.7);
    // The brake blocks in the last metres.
    this.groan = air('bandpass', 260, 6);
    const sq = gain(this.bus); this.squeal = { osc: tone('sine', 3300, sq), gain: sq };
    if (typeof fetch === 'function') {
      void fetch(`${base}sounds/dorene-lukkes.m4a`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then((b) => ctx.decodeAudioData(b)).then((w) => { this.warning = w; }).catch(() => {});
    }
  }

  /** Once a frame while it is heard; `quiet` lets everything die away. */
  update(h: MetroHeard, quiet = false): void {
    const t = this.ctx.currentTime, last = this.last, dt = last ? Math.max(0, Math.min(0.1, t - last.t)) : 0;
    const to = (p: AudioParam, v: number, soon = 0.06) => p.setTargetAtTime(quiet ? 0 : v, t, soon);
    const v = Math.abs(h.v), m = motors(v, h.loose ? 0 : h.work), sp = Math.min(1.2, v / 16), w = h.loose ? 0 : h.within;
    const deep = 1 + 0.4 * w;
    this.carrier.osc.forEach((o, i) => o.frequency.setTargetAtTime(i ? m.carrier.sides[i - 1] : m.carrier.pitch, t, 0.03));
    to(this.carrier.gain.gain, m.carrier.level * deep);
    this.step.osc.frequency.setTargetAtTime(m.step.pitch || 400, t, 0.02);
    to(this.step.gain.gain, m.step.level * deep);
    this.whine.osc.forEach((o, i) => o.frequency.setTargetAtTime(m.whine.pitch * (i + 1), t, 0.03));
    to(this.whine.gain.gain, m.whine.level * deep);
    this.mesh.filter.frequency.setTargetAtTime(m.mesh.pitch, t, 0.05); this.mesh.osc.frequency.setTargetAtTime(m.mesh.pitch, t, 0.05);
    to(this.mesh.gain.gain, 0.35 * m.mesh.level);
    to(this.fans.gain.gain, 0.14 + 0.12 * m.live);
    to(this.whistle.gain.gain, 0.0025);
    this.roll.filter.frequency.setTargetAtTime((160 + sp * 700) * (1 - 0.25 * w), t, 0.1);
    to(this.roll.gain.gain, h.loose ? 0 : 0.4 * sp * (1 + 0.6 * w));
    to(this.rumble.gain.gain, 0.6 * w * sp);
    to(this.shoe.gain.gain, h.third && !h.loose ? 0.03 * sp * (1 + 0.6 * w) : 0);
    // The blocks groan lower as it slows, and on a dry rail squeal just before it stands.
    this.groan.filter.frequency.setTargetAtTime(240 * (0.7 + v * 0.3), t, 0.05);
    to(this.groan.gain.gain, v > 0.03 ? 0.06 * m.blocks : 0);
    this.squeal.osc.frequency.setTargetAtTime(3300 + Math.sin(t * 11) * 70, t, 0.03);
    to(this.squeal.gain.gain, h.wet || v < 0.05 ? 0 : 0.007 * m.blocks * Math.max(0, 1 - Math.abs(v - 0.6) / 0.6), 0.04);

    // The compressor fills the reservoirs now and then, and when it stops the dryer blows out.
    if (!quiet) this.clock += dt;
    const pumping = (this.clock + 62) % COMPRESSOR.every < COMPRESSOR.runs;
    if (this.pumping && !pumping && !quiet) this.hiss(5200, 1800, 0.05, 0.7, t);
    this.pumping = pumping;
    this.compressor.osc.frequency.setTargetAtTime(98 + Math.sin(t * 3.1) * 1.5, t, 0.05);
    to(this.compressor.gain.gain, pumping ? 0.05 : 0, 0.4);

    if (last && !quiet) this.events(h, last, t, w);
    this.last = { t, s: h.s, work: h.work, doors: h.doors, doorsOpen: h.doorsOpen, emergency: h.emergency, v };
  }

  /** Joints, shoes on ramps and the brake's air: what happened since the frame before. */
  private events(h: MetroHeard, last: NonNullable<MetroSound['last']>, t: number, w: number): void {
    const v = Math.abs(h.v), moved = h.s - last.s, at = (p: number, o: number) => t + LAG - (h.s - o - p) / (moved || 1) * (t - last.t);
    if (!h.loose && Math.abs(moved) > 1e-4 && Math.abs(moved) < 30) {
      const hard = Math.min(1, v / 10) ** 0.8 * (1 + 0.5 * w);
      for (const [o, l] of AXLES) for (const p of joints(last.s - o, h.s - o)) {
        if (!between(p, last.s - o, h.s - o)) continue;
        this.heard.joints++; this.tock(0.12 * l * hard, Math.max(t, at(p, o)));
      }
      if (h.third) for (const [o, l] of SHOES) for (const [a, b] of gaps(last.s - o, h.s - o)) for (const edge of [a, b]) {
        if (!between(edge, last.s - o, h.s - o)) continue;
        const when = Math.max(t, at(edge, o)), leaving = (edge === a) === moved > 0;
        this.heard.ramps++; this.hiss(2600, 700, 0.05 * l * Math.min(1, v / 6), 0.05, when);
        // A shoe that leaves the rail while current flows draws a spark.
        if (leaving && Math.abs(h.work) > 0.1 && v > 0.5) { this.heard.sparks++; this.spark(l * Math.min(1, Math.abs(h.work)), when); }
      }
    }
    // The air brake: blocks put on, let go after a stand, all the air out for an emergency stop, and the last jolt.
    const blocks = (work: number, speed: number) => work < 0 && speed < ELECTRIC_DOWN_TO;
    if (!h.loose && blocks(h.work, v) && !blocks(last.work, last.v) && v > 0.05) this.hiss(7000, 2400, 0.02, 0.3, t);
    if (!h.loose && last.work < 0 && h.work >= 0 && v < 0.3) this.hiss(8000, 2200, 0.05, 0.6, t);
    if (h.emergency && !last.emergency) this.hiss(9000, 1500, 0.09, 1.6, t);
    if (v > 0.15) this.braking = h.work < 0;
    if (!h.loose && this.braking && v <= 0.02) { this.braking = false; this.hiss(320, 60, 0.12, 0.25, t); this.thud(70, 0.1, 0.2, t); }
    this.doors(h, last, t);
  }

  /** The doors: a chime as they open, and the words and then the beeps as they shut; the motors, and the thud at either end. */
  private doors(h: MetroHeard, last: NonNullable<MetroSound['last']>, t: number): void {
    if (h.doorsOpen && !last.doorsOpen && h.doors < 1) {
      this.heard.chimes++; this.closingAt = -1;
      this.bong(1318, 0.07, 0.9, t); this.bong(1046, 0.07, 1.2, t + 0.32);
      this.thud(140, 0.05, 0.08, t); this.motor(t);
    }
    if (!h.doorsOpen && last.doorsOpen && h.doors > 0) { this.closingAt = t; this.beepAt = t + WORDS; this.say(t); this.motor(t + 0.2); }
    if (!h.doorsOpen && h.doors > 0 && this.closingAt >= 0 && t >= this.beepAt - 0.01) { this.heard.beeps++; this.beep(t); this.beepAt = t + BEEP.every; }
    if (h.doors >= 1 && last.doors < 1) this.thud(110, 0.06, 0.12, t);
    if (h.doors <= 0 && last.doors > 0) { this.closingAt = -1; this.thud(90, 0.12, 0.18, t); this.hiss(2400, 500, 0.06, 0.08, t + 0.03); }
  }

  private say(t: number): void {
    this.heard.words++;
    if (!this.warning) return;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = this.warning; g.gain.value = 1.2;
    src.connect(g).connect(this.signals); src.start(t); src.stop(t + this.warning.duration + 0.05);
  }
  private beep(t: number): void {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), { tone, on } = BEEP;
    o.type = 'triangle'; o.frequency.value = tone;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.006); g.gain.setValueAtTime(0.05, t + on - 0.01); g.gain.linearRampToValueAtTime(0, t + on);
    o.connect(g).connect(this.signals); o.start(t); o.stop(t + on + 0.01);
  }
  /** One soft stroke of the chime. */
  private bong(f: number, level: number, decay: number, t: number): void {
    for (const [k, l] of [[1, 1], [2.76, 0.2]] as const) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level * l, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + decay / k);
      o.connect(g).connect(this.signals); o.start(t); o.stop(t + decay);
    }
  }
  /** The door motors whirr down as the leaves run. */
  private motor(t: number): void {
    const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 600;
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(90, t + 2.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.025, t + 0.15); g.gain.setValueAtTime(0.025, t + 2.3); g.gain.linearRampToValueAtTime(0, t + 2.7);
    o.connect(f).connect(g).connect(this.bus); o.start(t); o.stop(t + 2.8);
  }
  /** Wheels over a joint: a knock and the thump of the wheel set. */
  private tock(level: number, t: number): void { this.hiss(2400, 300, level, 0.07, t); this.thud(75, level * 0.8, 0.09, t); }
  /** A crackle of sparks, a few bursts close together. */
  private spark(level: number, t: number): void { for (const d of [0, 0.013, 0.031, 0.047, 0.07]) this.hiss(11000, 4000, 0.07 * level * (1 - d * 6), 0.018, t + d); }
  private thud(f: number, level: number, decay: number, t: number): void {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(this.bus); o.start(t); o.stop(t + decay);
  }
  /** Noise that closes down from one pitch to another. */
  private hiss(from: number, toward: number, level: number, decay: number, t: number): void {
    if (level <= 0) return;
    this.heard.hisses++;
    const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise; src.loop = true; f.type = 'lowpass';
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(toward, t + decay);
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(f).connect(g).connect(this.bus); src.start(t, Math.random()); src.stop(t + decay);
  }
}

/** Whether a place lies between two others, the first left out and the last counted, whichever way they go. */
const between = (p: number, a: number, b: number) => (a < b ? p > a && p <= b : p >= b && p < a);
