import { glide } from '../sound/glide';
/** What they play in the shop: a hardcore band, made up here note by note. Outside it is only a thump through a wall. */
export const BPM = 190;
const STEP = 60 / BPM / 4, LOW = 38; // a sixteenth; the lowest string, a D
const LOUD = 0.14; // measured, not guessed: in the room it has to stay some 20 dB under the assistant's voice
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/**
 * One character is a sixteenth, one string a bar. Riffs: a letter is a power chord so many half tones up (a is the open string),
 * small for a muted chug, capital for ringing on through every `-` after it. Drums: X hard, x softer; no `kick` of its own means one with every stroke of the guitar.
 */
export interface Part { name: string; bars: number; riff: string[]; lead?: string[]; kick?: string; snare?: string; hat?: string; crash?: string; end?: string }
export const PARTS: Part[] = [
  { name: 'intro', bars: 4, riff: ['A-----a.aaB-a.a.', 'E-----D---a.aaB-'], kick: 'X...............', hat: 'x...x...x...x...' },
  { name: 'verse', bars: 8, riff: ['a.a.a.D-a.a.F-D-', 'a.a.a.B-a.a.a.B-', 'a.a.a.D-a.a.F-D-', 'I---H---a.aaE-D-'], kick: 'X..x..x.X..x..x.', snare: '....X.......X...', hat: 'X.x.X.x.X.x.X.x.' },
  { name: 'chorus', bars: 8, riff: ['A---A-A-A-A-A-D-', 'I---I-I-I-I-H---', 'F---F-F-F-F-F-I-', 'B---B-B-B-D-E---'], lead: ['H-----I-H---D---', 'E-----D-B-------', 'F-----I-K---I---', 'H---G---E---B---'], kick: 'X.....x.X.x.....', snare: '....X.......X...', crash: 'X...x...x...x...' },
  { name: 'skank', bars: 8, riff: ['a.a.a.a.G-F-a.a.', 'a.a.a.a.D-E-a.a.', 'a.a.a.a.G-F-a.a.', 'B-B-a.a.L-K-I-F-'], kick: 'X...X...X...X...', snare: '..X...X...X...X.', hat: 'x...x...x...x...' },
  { name: 'chug', bars: 8, riff: ['aa.aaa.aa.aaB-a.', 'aa.aaa.aE-B-a.aa', 'aa.aaa.aa.aaB-a.', 'F-ffG-ggI---H---'], snare: '....X.......X...', hat: 'X...x...X...x...', end: 'A---....B-B-....' },
  { name: 'breakdown', bars: 8, riff: ['A-----a.a.a.B---', 'A---a.a...a.G---', 'A-----a.a.a.B---', 'D-----aaa.a.aaaa'], snare: '........X.......', crash: 'X...x...X...x...' },
  { name: 'blast', bars: 4, riff: ['AAAAAAAAAAAADDDD', 'BBBBBBBBBBBBAAAA', 'GGGGGGGGGGGGFFFF', 'IIIIIIIIHHHHEEEE'], kick: 'X.x.X.x.X.x.X.x.', snare: '.x.x.x.x.x.x.x.x', crash: 'X.......x.......' },
  { name: 'last chorus', bars: 8, riff: ['A---A-A-A-A-A-D-', 'I---I-I-I-I-H---', 'F---F-F-F-F-F-I-', 'B---B-B-B-D-E---'], lead: ['M---K---I-H-----', 'L-----K-I---H---', 'M---I---K---F---', 'G-----H-G-E-B---'], kick: 'xxxxxxxxxxxxxxxx', snare: '....X.......X...', crash: 'X...X...X...X...', end: 'A---B---A-------' },
];
/** The last bar of every part, x for the snare and 1 to 3 for the toms, high to low. Five, so that the next time round they fall elsewhere. */
export const FILLS = ['X.xxX.xx11112233', '1.1x2.2x3.3xX.X.', 'X.X.xxxx1122X.xX', 'X..X..X.xxxx1133', '112233x.112233X.'];
export const BARS = PARTS.flatMap((part) => Array.from({ length: part.bars }, (_, n) => ({ part, n, last: n === part.bars - 1 })));

const RING = [3170, 4210, 5273, 6390, 7421, 8513]; // pitches that have nothing to do with each other: metal
type Drum = 'kick' | 'snare' | 'tom' | 'hat' | 'crash';
/** Each drum is drawn once as a wave: how long, how loud, and its height at a time t given noise n and only the hiss of it, h. */
const DRUMS: Record<Drum, [number, number, (t: number, n: number, h: number) => number]> = {
  kick: [0.2, 0.95, (t, n) => Math.tanh(2.2 * swept(t, 49, 170, 0.016) * Math.exp(-t / 0.05) + (n * 0.6 + Math.sin(2e4 * t)) * Math.exp(-t / 0.004))],
  snare: [0.26, 0.8, (t, n, h) => Math.tanh(1.3 * (swept(t, 186, 90, 0.01) + 0.5 * Math.sin(2080 * t)) * Math.exp(-t / 0.04) + (n + h * 0.5) * 0.75 * Math.exp(-t / 0.055) + h * 1.5 * Math.exp(-t / 0.004))],
  tom: [0.3, 0.8, (t, n) => Math.tanh(1.8 * swept(t, 105, 90, 0.03) * Math.exp(-t / 0.08) + n * 0.5 * Math.exp(-t / 0.006))],
  hat: [0.09, 0.18, (t, _, h) => (h * 0.6 + ring(t) * 0.5) * Math.exp(-t / 0.02)],
  crash: [1.5, 0.23, (t, _, h) => (h * 0.6 + ring(t) * 0.4) * (0.6 * Math.exp(-t / 0.4) + 0.4 * Math.exp(-t / 0.05))],
};
const swept = (t: number, f: number, more: number, fall: number) => Math.sin(2 * Math.PI * (f * t + more * fall * (1 - Math.exp(-t / fall))));
const ring = (t: number) => RING.reduce((sum, f) => sum + Math.sign(Math.sin(2 * Math.PI * f * t)), 0) / RING.length;

interface Strings { osc: OscillatorNode[]; chord: number[]; pick: GainNode; tone: BiquadFilterNode; bright: number; late: number }

export class ShopMusic {
  private band?: Band;
  private readonly kit = new Map<Drum, AudioBuffer>();
  private next = 0;
  private step = 0;
  private quietAt = 0;

  constructor(private readonly ctx: AudioContext, private readonly to: AudioNode, private readonly noise: AudioBuffer) {}

  /** Every frame. `level` 0 to 1; `open` 0 behind the wall, 1 in the room. The band exists only while somebody can hear it. */
  update(level: number, open: number): void {
    const { ctx } = this, t = ctx.currentTime;
    if (level < 0.01) {
      if (this.band && this.quietAt < 0) { this.quietAt = t + 2; this.band.hear(0, open); }
      else if (this.band && t > this.quietAt) { this.band.stop(); this.band = undefined; }
      return;
    }
    if (!this.band) { this.draw(); this.band = new Band(ctx, this.to, this.kit); this.step -= this.step % 16; }
    this.quietAt = -1;
    this.band.hear(level, open);
    if (this.next < t) this.next = t + 0.05;
    while (this.next < t + 0.25) { this.band.play(this.next, this.step++); this.next += STEP; }
  }

  private draw(): void {
    if (this.kit.size) return;
    const { sampleRate } = this.ctx, noise = this.noise.getChannelData(0);
    for (const [name, [long, level, wave]] of Object.entries(DRUMS) as [Drum, typeof DRUMS[Drum]][]) {
      const buffer = this.ctx.createBuffer(1, Math.ceil(long * sampleRate), sampleRate), data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const n = noise[(i + 1) % noise.length];
        data[i] = level * wave(i / sampleRate, n, n - noise[i % noise.length]) * (1 - i / data.length); // down to nothing, or it clicks
      }
      this.kit.set(name, buffer);
    }
  }
}

class Band {
  private readonly mix: DynamicsCompressorNode;
  private readonly wall: BiquadFilterNode[];
  private readonly amps: GainNode;
  private readonly out: GainNode;
  private readonly guitars: Strings[];
  private readonly bass: Strings;

  constructor(private readonly ctx: AudioContext, to: AudioNode, private readonly kit: Map<Drum, AudioBuffer>) {
    this.mix = ctx.createDynamicsCompressor();
    this.mix.threshold.value = -16; this.mix.ratio.value = 5; this.mix.attack.value = 0.004; this.mix.release.value = 0.09;
    this.out = ctx.createGain(); this.out.gain.value = 0;
    this.wall = [this.filter('lowpass', 150), this.filter('lowpass', 150)];
    // The bent curve ends just below LOUD, so nothing gets past it however hard they all hit at once.
    this.mix.connect(this.bend(1.5, LOUD)).connect(this.wall[0]).connect(this.wall[1]).connect(this.out).connect(to);
    this.amps = ctx.createGain(); this.amps.connect(this.mix);

    // The loudspeaker: no deep bass, a hole in the middle where people talk, some bite, and nothing above.
    const cabinet = [this.filter('highpass', 85), this.filter('peaking', 130, 3), this.filter('peaking', 650, -7), this.filter('peaking', 2700, 3), this.filter('lowpass', 4800), this.filter('lowpass', 5600)];
    cabinet.reduce((a, b) => { a.connect(b); return b; }).connect(this.amps);
    this.guitars = [-1, 1].map((side) => {
      const pan = ctx.createStereoPanner(); pan.pan.value = side * 0.85; pan.connect(cabinet[0]);
      return this.strings([1, 1.498, 2.003], side * 5, 9, 0.2, 6000, 0.004 + side * 0.004, pan);
    });
    const deep = this.filter('highpass', 65); deep.connect(this.amps); // 37 Hz is only lost power in a small room
    this.bass = this.strings([1, 1.004], 0, 4, 0.34, 1100, 0.002, deep);
  }
  private filter(type: BiquadFilterType, f: number, gain = 0): BiquadFilterNode {
    const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gain; return b;
  }
  /** Bends a wave round towards `level`, the harder the more `drive`: distortion. */
  private bend(drive: number, level: number): WaveShaperNode {
    const w = this.ctx.createWaveShaper(); w.oversample = '2x';
    w.curve = Float32Array.from({ length: 2049 }, (_, i) => level * Math.tanh(drive * (i / 1024 - 1)));
    return w;
  }
  private strings(chord: number[], cents: number, drive: number, level: number, bright: number, late: number, to: AudioNode): Strings {
    const { ctx } = this, pick = ctx.createGain(), tone = this.filter('lowpass', bright); pick.gain.value = 0;
    pick.connect(this.bend(drive, level)).connect(tone).connect(to);
    const osc = chord.map(() => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = cents; o.connect(pick); o.start(); return o; });
    return { osc, chord, pick, tone, bright, late };
  }
  /** To be called once every drum has rung out. A source cut off before it has ended would never end, so the plug goes last. */
  stop(): void {
    this.bass.osc[0].onended = () => this.out.disconnect();
    for (const s of [...this.guitars, this.bass]) for (const o of s.osc) o.stop();
  }

  hear(level: number, open: number): void {
    const t = this.ctx.currentTime;
    glide(this.out.gain, level * 0.5, t, 0.15);
    glide(this.amps.gain, 0.25 + 0.75 * open, t, 0.15); // the wall lets the drums through best
    for (const w of this.wall) glide(w.frequency, 150 * 110 ** (open * open ** 0.5), t, 0.15);
  }

  /** One sixteenth. */
  play(t: number, step: number): void {
    const i = step % 16, bar = Math.floor(step / 16), { part, n, last } = BARS[bar % BARS.length];
    const riff = last && part.end || part.riff[n % part.riff.length], lead = last ? undefined : part.lead?.[n % part.lead.length];
    this.pluck(this.bass, riff, i, t, -12);
    this.pluck(this.guitars[0], riff, i, t, 0);
    this.pluck(this.guitars[1], lead ?? riff, i, t, lead ? 24 : 0);
    const loud = (lane: string | undefined) => ({ X: 1, x: 0.7 })[lane?.[i] ?? '.'] ?? 0;
    if (last) {
      const hit = FILLS[bar % FILLS.length][i], tom = Number(hit);
      if (tom) this.hit('tom', 0.9, t, 1.75 - tom * 0.35); else this.hit('snare', loud(FILLS[bar % FILLS.length]), t);
      if (i % 4 === 0) this.hit('kick', 0.8, t);
      return;
    }
    this.hit('kick', part.kick ? loud(part.kick) : /[a-z]/i.test(riff[i]) ? 0.9 : 0, t);
    this.hit('snare', loud(part.snare), t);
    this.hit('hat', loud(part.hat), t);
    this.hit('crash', n || i ? loud(part.crash) : 1.2, t);
  }

  private pluck(s: Strings, riff: string, i: number, t: number, up: number): void {
    const c = riff[i];
    if (c === '.' || c === '-') return;
    const muted = c >= 'a', f = hz(LOW + up + c.toLowerCase().charCodeAt(0) - 97);
    let long = 1; while (riff[i + long] === '-') long++;
    t += s.late;
    const chord = up > 12 ? [1, 1.006, 2] : s.chord; // a tune needs no fifth in it
    s.osc.forEach((o, k) => o.frequency.setValueAtTime(f * chord[k], t));
    // The level into the bend is the string itself: a hand on it lets go of the distortion too.
    s.pick.gain.setTargetAtTime(1, t, 0.0015);
    s.pick.gain.setTargetAtTime(0, muted ? t + 0.014 : t + long * STEP - 0.018, muted ? 0.013 : 0.005);
    s.tone.frequency.setValueAtTime(s.bright, t);
    if (muted) s.tone.frequency.setTargetAtTime(s.bright / 7, t, 0.015);
  }
  private hit(drum: Drum, level: number, t: number, rate = 1): void {
    if (!level) return;
    const { ctx } = this, s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = this.kit.get(drum)!; s.playbackRate.value = rate * (0.98 + Math.random() * 0.04); // no two hits alike
    g.gain.value = level * (0.9 + Math.random() * 0.2);
    s.connect(g).connect(this.mix); s.start(t + Math.random() * 0.003);
  }
}
