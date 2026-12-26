import { CarSound, type CarHeard } from './car/sound';
import { RideSound, type RideHeard } from './ride/sound';
import { ShopMusic } from './shop/music';
import { carsOf, isMX } from './sim/drives';
import type { Drive, Tram, Weather } from './sim/tram';
import { Passing, type Passer } from './sound/passing';
import { fading, RailSound, type Ear } from './sound/rail';
import { Bed, Shelf, type Name } from './sound/shelf';
import { HALL, room, TUBE } from './sound/space';
import { Speakers, spoken, type Message } from './sound/speaker';
import type { Ground } from './sound/wheels';
import { MetroSound } from './vehicle/mx3000/sound';
import { voiceOf, type Beep, type Partial } from './vehicle/voice';
import { glide } from './sound/glide';

/** Where the train is and where one listens, as far as main.ts knows: all of it may be left out. */
export interface Place {
  ear?: Ear; ground?: Ground; /** Gaps in the rails: Switches in sound/wheels.ts. */ gaps?: readonly number[]; snow?: boolean;
  /** How much of a station hall underground, and how much of a town, there is around the ear, 0 to 1. */ hall?: number; town?: number; /** The ground is overhead: neither street nor rain is heard. */ under?: boolean;
}

/**
 * All that is heard. The trams, the metro, the street, the platforms and the rain are recordings with the motors' tones made on top of them
 * (src/sound/), what the loudspeakers say is made by tools/voice.mjs, and the rest is synthesised here.
 */
export class Sound {
  private ctx?: AudioContext;
  private out!: GainNode;
  /** Whichever tram or train is ridden, and the others going by. */
  private ridden!: RailSound;
  private passing!: Passing;
  private shelf!: Shelf;
  /** The street, the platforms, and the rain on the ground and on a roof. */
  private around!: Record<'city' | 'station' | 'rain' | 'rainRoof', Bed>;
  /** The type of tram last driven, whose bell the B key rings; and how fast it went a frame ago, to hear it come to a stand. */
  private driven?: Drive;
  private was = 0;
  /** An old bell's button is held: when it pings next. */
  private pinging = false;
  private pingAt = 0;
  private braked = false;
  private noise?: AudioBuffer;
  /** Everything that sounds all the time, of the tram and of the fagleder's car. Only one of them is let through. */
  private train!: GainNode;
  /** The walls of a tunnel answer what goes in here: nothing is let in outside one. */
  private echo!: GainNode;
  /** What answers in a tube, and in a hall; made when one first comes to such a place. */
  private rooms?: { tube: GainNode; hall: GainNode };
  private van!: CarSound;
  private bike!: RideSound;
  private music!: ShopMusic;
  /** The MX3000 has sounds of its own on top of its rolling and its tones: shoes, compressor, doors, air. */
  private metro!: MetroSound;
  /** The loudspeakers on board and on the platforms: one message at a time. */
  private speakers?: Speakers;
  private hooter!: GainNode;
  /** Its two tones, retuned for a train that has a horn of its own. */
  private hornTones: OscillatorNode[] = [];
  /** The metro's horn on the bell's button: when it began, and whether the button is still held; `short` for one quick blast. */
  private blast?: { at: number; held: boolean; short: boolean };
  private sand!: GainNode;
  private hooting = false;
  /** When the next beep at the doors, and the next stroke of the bell during farebrems, may sound. */
  private beepAt = 0;
  private ringAt = 0;
  /** Since when there has been nothing to hear; a while later the whole audio clock stops. */
  private quietSince?: number;
  private asleep = false;
  muted = false;
  private speech?: AudioBufferSourceNode;
  /** What say() plays goes through here, so that a pause silences it too. */
  private talk!: GainNode;
  private turn = 0;

  /** Browsers only allow audio after a click or key press, so this runs from the start button. */
  start(): void {
    // What was being said when the last shift was left must not go on in this one.
    this.hush();
    if (this.ctx) { this.van.engine.reset(); this.sleep(false); return; }
    const ctx = (this.ctx = new AudioContext());
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.6;
    // When much sounds at once it is rounded off softly before it is clipped: straight up to 0.7, and bent over to 0.93 at 1.
    const soften = ctx.createWaveShaper(); soften.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = (i - 512) / 512, a = Math.abs(x); return a <= 0.7 ? x : Math.sign(x) * (0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3)); });
    this.out.connect(soften).connect(ctx.destination);
    const gain = (to: AudioNode) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(to); return g; };

    // The nearest walls: two delays of unequal length that feed each other, duller each time round. The tail comes from rooms().
    this.echo = ctx.createGain(); this.echo.gain.value = 0;
    this.train = gain(this.echo); this.train.connect(this.out);
    const dull = ctx.createBiquadFilter(), back = ctx.createGain(), first = ctx.createGain(), walls = [0.043, 0.071].map((s) => { const d = ctx.createDelay(0.1); d.delayTime.value = s; return d; });
    dull.type = 'lowpass'; dull.frequency.value = 1500; back.gain.value = 0.4; first.gain.value = 0.35; first.connect(this.out);
    this.echo.connect(walls[0]); walls[0].connect(walls[1]).connect(dull).connect(back).connect(walls[0]);
    for (const w of walls) w.connect(first);
    this.rooms = undefined;

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = noise;
    // Played for a loop that could not be fetched: a soft rumble, as loud as the recordings are.
    const spare = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), soft = spare.getChannelData(0);
    for (let i = 0, y = 0; i < soft.length; i++) soft[i] = (y = y * 0.96 + data[i] * 0.04) * 1.2;
    this.shelf = new Shelf(ctx, spare, import.meta.env.BASE_URL);
    this.ridden = new RailSound(ctx, this.train, this.shelf, noise);
    this.passing = new Passing(ctx, this.shelf, [this.echo, this.out]);
    const bed = () => new Bed(ctx, this.shelf, this.out); this.around = { city: bed(), station: bed(), rain: bed(), rainRoof: bed() };
    const loop = (type: BiquadFilterType, f: number, to: AudioNode) => {
      const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = f;
      src.connect(filter).connect(to); src.start(); return filter;
    };
    const horn = (to: AudioNode, tones: number[], cut: number, keep?: OscillatorNode[]) => {
      const g = gain(to), soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = cut; soft.connect(g);
      for (const f of tones) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(soft); o.start(); keep?.push(o); }
      return g;
    };
    this.hooter = horn(this.train, [294, 370], 1800, this.hornTones);
    this.sand = gain(this.train);
    loop('highpass', 4200, this.sand);

    this.van = new CarSound(ctx, this.out, noise, (level) => this.burst(260, 50, 0.55 * level, 0.22));
    this.bike = new RideSound(ctx, this.out, noise, (level) => this.burst(7500, 4200, 0.05 * level, 0.018));
    this.music = new ShopMusic(ctx, this.out, noise);
    this.talk = gain(this.out);
    this.speakers = new Speakers(ctx, this.out, this.echo, import.meta.env.BASE_URL);
    this.metro = new MetroSound(ctx, this.ridden.body, this.out, noise, import.meta.env.BASE_URL, this.shelf, this.ridden.knock, this.speakers.ceiling);
    // Nothing is drawn in a hidden tab, so update() would never get to silence it.
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.sleep(true); });
  }

  /** Fetches what a type of tram needs, and `more` with it. Nothing has to wait for it: what is not there yet is not heard yet. */
  async ready(type: Drive, more: readonly Name[] = []): Promise<void> { if (this.ctx) await Promise.all([this.ridden.need(type), ...more.map((n) => this.shelf.load(n))]); }

  /** The walls around: how much of a tube and how much of a hall, 0 to 1. */
  private walls(tube: number, hall: number, quiet: boolean): void {
    const ctx = this.ctx!, t = ctx.currentTime, any = quiet ? 0 : Math.max(tube, hall);
    glide(this.echo.gain, 0.5 * any, t, 0.08);
    if (any > 0 && !this.rooms) { this.rooms = { tube: room(ctx, TUBE, this.out).in, hall: room(ctx, HALL, this.out).in }; this.echo.connect(this.rooms.tube); this.echo.connect(this.rooms.hall); }
    glide(this.rooms?.tube.gain, 1 - hall, t, 0.4); glide(this.rooms?.hall.gain, hall, t, 0.4);
  }
  /** The street, the platforms and the rain, each so loud; what is left out dies away. */
  private air(quiet: boolean, level: { city?: number; station?: number; rain?: number; rainRoof?: number }): void {
    for (const k of ['city', 'station', 'rain', 'rainRoof'] as const) this.around[k].play(k, quiet ? 0 : level[k] ?? 0, 1, 0.3);
  }

  /** Stops the audio clock and everything on it, or lets it go on where it was. */
  private sleep(on: boolean): void {
    if (!this.ctx) return;
    this.quietSince = undefined;
    if (on) { this.hooting = this.pinging = false; this.blast = undefined; for (const { gain } of [this.hooter, this.van.horn]) { gain.cancelScheduledValues(0); gain.value = 0; } }
    if (on === this.asleep) return;
    this.asleep = on;
    void (on ? this.ctx.suspend() : this.ctx.resume());
  }

  /** Opens the way for the tram or the car, and minds the clock. False when there is nothing more to do. */
  private listen(to: 'train' | 'car' | 'foot', quiet: boolean): boolean {
    if (!this.ctx) return false;
    if (this.asleep) { if (quiet || document.hidden) return false; this.sleep(false); }
    const t = this.ctx.currentTime;
    glide(this.train.gain, to === 'train' ? 1 : 0, t, 0.03);
    glide(this.van.bus.gain, to === 'car' && !quiet ? 1 : 0, t, 0.03);
    glide(this.talk.gain, quiet ? 0 : 1, t, 0.03);
    if (to !== 'train') { this.blast = undefined; glide(this.echo.gain, 0, t, 0.03); glide(this.hooter.gain, 0, t, 0.03); } // nobody is left to let go of the horn
    if (to !== 'foot') { this.music.update(0, 0); glide(this.bike.bus.gain, 0, t, 0.03); }
    if (to !== 'train' || quiet) this.hooting = false; // a key let go of elsewhere is never heard of here
    if (!quiet) this.quietSince = undefined;
    else { this.rest(); return !this.asleep; }
    return true;
  }
  /** Every frame of a pause, also when nothing is drawn any more: the clock stops once the bells have rung out. */
  rest(): void {
    if (!this.ctx || this.asleep) return;
    const t = this.ctx.currentTime;
    if (t - (this.quietSince ??= t) > 1.5) this.sleep(true);
  }

  /** In the fagleder's car, every frame instead of update(). */
  drive(car: CarHeard, weather: Weather, quiet: boolean): void {
    if (!this.listen('car', quiet)) return;
    const t = this.ctx!.currentTime;
    this.speakers!.update({ place: 'out', near: 0, open: 0 }, quiet);
    this.air(quiet, weather === 'rain' ? (car.inside ? { rainRoof: 0.3 } : { rain: 0.32 }) : {});
    if (quiet) return;
    this.van.update(car, weather);
    if (car.v < -0.3 && t >= this.beepAt) { this.strike([1250], 0.05, 0.4); this.beepAt = t + 0.9; }
  }

  /** On foot, every frame instead of update(). `shop`: metres to the record shop's door, less than 0 inside. `own`: the tram left standing. */
  walk(shop: number, weather: Weather, quiet: boolean, own?: { tram: Tram; inside: boolean; near: boolean }, at: Place = {}): void {
    if (!this.listen('foot', quiet)) return;
    const inside = shop < 0 || !!own?.inside, t = this.ctx!.currentTime, { hall = 0, town = 0 } = at, wet = weather === 'rain' && !at.under;
    // The tram that waits is heard humming, in the saloon and beside it.
    const by = own && (own.inside || own.near) ? own : undefined, metro = !!by && isMX(by.tram.type);
    glide(this.train.gain, by ? 1 : 0, t, 0.1);
    glide(this.metro.bus.gain, metro && !quiet ? 1 : 0, t, 0.1);
    glide(this.metro.signals.gain, own?.inside ? 1 : own?.near ? 0.6 : 0, t, 0.1);
    if (by) {
      this.driven = by.tram.type;
      if (metro) this.metro.update(this.heard(by.tram, false, 0, wet), quiet);
      this.ridden.update({ ...this.moving(by.tram), curvature: 0, wet, snow: false, loose: false, within: 0, ground: at.ground ?? 'street', gaps: [], ear: by.inside ? { place: 'saloon' } : at.ear ?? { place: 'out', away: 10 } }, quiet);
      if (!quiet) this.beeps(by.tram);
    }
    this.speakers!.update({ place: own?.inside ? 'saloon' : 'out', near: by ? fading(at.ear?.away ?? 10) : 0, open: own?.tram.doors ?? 0 }, quiet, metro && this.metro.saying, own && voiceOf(own.tram.type).speaker, spoken(own?.tram.v ?? 0, at.under ? 1 : 0));
    glide(this.sand.gain, 0, t, 0.1);
    this.walls(own?.inside ? 0 : hall, hall, quiet);
    this.air(quiet, { city: (inside ? 0.05 : 0.34) * (at.under ? 0 : town), station: (inside ? 0.12 : 0.5) * hall, rain: wet && !inside ? 0.35 : 0, rainRoof: wet && inside ? (own?.inside ? 0.28 : 0.08) : 0 });
    this.music.update(quiet || shop > 30 || own?.inside ? 0 : inside ? 0.5 : 0.4 / (1 + shop * 0.25), inside ? 1 : 0.25 / (1 + shop * 0.3));
  }
  /** On a bicycle or a scooter, every frame after walk(); without one it is quiet. */
  ride(what: RideHeard | undefined, weather: Weather, quiet: boolean): void {
    if (!this.ctx || this.asleep) return;
    glide(this.bike.bus.gain, what && !quiet ? 1 : 0, this.ctx.currentTime, 0.05);
    if (what && !quiet) this.bike.update(what, weather);
  }
  /** The bell on the bar; wheels over a kerb so high; a wheel in the groove of a rail. */
  ring(): void { for (const d of [0, 0.13]) this.strike([2210, 3340, 5480], 0.16, d ? 0.9 : 0.3, d); }
  thump(height: number): void { const k = Math.min(1, height / 0.14); this.burst(300, 60, 0.3 * k, 0.12); this.burst(2600, 900, 0.05 * k, 0.05); }
  rail(how: number): void { this.strike([880, 1730], 0.05 * how, 0.14); this.burst(1600, 300, 0.12 * how, 0.1); }
  footstep(soft: boolean): void { this.burst(soft ? 700 : 1500, 110, soft ? 0.09 : 0.13, 0.09); }
  /** Cardboard against cardboard. */
  pick(): void { this.burst(5200, 900, 0.12, 0.12); }
  /** A door nobody has oiled. */
  hinge(): void { this.burst(1800, 700, 0.07, 0.5); this.strike([620, 655], 0.03, 0.4, 0.05); this.burst(420, 120, 0.12, 0.12); }
  scan(): void { this.strike([1980], 0.1, 0.09); }
  paid(): void { this.strike([1320], 0.12, 0.14); this.strike([1760], 0.14, 0.3, 0.13); }
  /** What the hands do: water out of a toy, water landing, a mouthful, a lighter, breath through a cigarette, and a glass being filled. */
  squirt(): void { this.burst(6200, 3100, 0.045, 0.16); }
  splash(): void { this.burst(3200, 900, 0.035, 0.12); }
  sip(): void { for (const d of [0.62, 0.95]) { this.burst(1500, 420, 0.06, 0.2, d); this.strike([190, 260], 0.05, 0.12, d + 0.14); } }
  lighter(): void { this.burst(9000, 3500, 0.12, 0.05); this.burst(9000, 3500, 0.1, 0.05, 0.16); this.burst(900, 260, 0.07, 0.5, 0.2); }
  puff(): void { this.burst(3800, 2600, 0.03, 0.55, 0.45); this.burst(1700, 500, 0.055, 0.9, 1.45); }
  pour(): void { for (let i = 0; i < 6; i++) { this.burst(1100 + i * 190, 500 + i * 120, 0.045, 0.2, i * 0.11); this.strike([300 + i * 55], 0.02, 0.1, i * 0.11); } }
  alarm(): void { for (const d of [0, 0.24, 0.48]) this.strike([2350, 2810], 0.14, 0.2, d); }

  /**
   * `loose`: off its rails, where the wheels grind along the street. `within`: how much of the tram is in a tunnel, 0 to 1.
   * `third`: the MX3000 is on the metro's own track, where its shoes run on the third rail; taken to be so unless said.
   */
  update(tram: Tram, curvature: number, raining: boolean, quiet: boolean, loose = false, within = 0, third = true, at: Place = {}): void {
    if (!this.listen('train', quiet)) return;
    const t = this.ctx!.currentTime, metro = isMX(tram.type), { ear = { place: 'cab' }, hall = 0, town = 0 } = at, out = ear.place === 'out', near = out ? fading(ear.away ?? 0) : 1;
    glide(this.metro.bus.gain, metro && !quiet ? 1 : 0, t, 0.05);
    glide(this.metro.signals.gain, near, t, 0.05);
    if (metro) this.metro.update(this.heard(tram, third, within, raining, loose), quiet);
    this.speakers!.update({ place: ear.place, near, open: tram.doors }, quiet, metro && this.metro.saying, voiceOf(tram.type).speaker, spoken(tram.v, within));
    this.driven = tram.type;
    this.ridden.update({ ...this.moving(tram), curvature, wet: raining, snow: !!at.snow, loose, within, ground: at.ground ?? (within > 0.5 ? 'tunnel' : 'street'), gaps: at.gaps ?? [], ear }, quiet);
    // Standing: the last jolt, and on the older ones the air of the brakes letting go.
    const { stop } = voiceOf(tram.type);
    if (this.was > 0.15 && this.braked && tram.v <= 0.02 && !quiet && !loose && !metro) { this.burst(320, 60, 0.12 * near, 0.25); if (stop.hiss && !this.ridden.air(stop.hiss * 1.6, 0.35)) this.burst(9000, 2600, stop.hiss * near, 0.7, 0.35); }
    this.was = tram.v; this.braked = tram.effort < 0;
    const open = tram.doors > 0.3 ? 1 : 0, wet = raining && !at.under ? 1 - within : 0;
    this.air(quiet, { city: (out ? 0.24 : open * 0.12) * (at.under ? 0 : town * (1 - within)), station: (out ? 0.34 : 0.04 + open * 0.2) * hall, rain: wet * (out ? 0.33 : 0.03 + open * 0.08), rainRoof: out ? 0 : wet * 0.28 });
    this.walls(within * (out ? 1 : 0.5), hall * (out ? 1 : 0.5), quiet);
    glide(this.sand.gain, tram.sanding && !quiet ? 0.05 * near : 0, t, 0.08);
    // A horn of its own: the button of the bell sounds its two tones in turn, high and low, at least once and for as long as it is held.
    const own = voiceOf(tram.type).horn, b = this.blast, beat = b?.short ? 0.22 : 0.45, k = b ? Math.floor((t - b.at) / beat) : 0;
    if (b && !b.held && k >= 2) this.blast = undefined;
    const blown = own ? (this.blast ? [own[k % 2], own[k % 2] * 1.003] : own) : [294, 370];
    this.hornTones.forEach((o, i) => glide(o.frequency, blown[i], t, 0.01));
    glide(this.hooter.gain, this.hooting || this.blast ? 0.22 : 0, t, 0.02);
    if (quiet) return;
    this.beeps(tram);
    if (tram.farebrems && tram.v > 0 && t >= this.ringAt && !own) { this.bell(true); this.ringAt = t + 0.6; } // a horn is not sounded by itself
    const { bell } = voiceOf(tram.type);
    if (this.pinging && bell.held && t >= this.pingAt - 0.01) { this.stroke(bell.partials, 0.4, 1, 0, true); this.pingAt = t + bell.gap; }
  }

  /** What a tram does just now, as its wheels and motors sound. */
  private moving(tram: Tram) { return { type: tram.type, v: tram.v, s: tram.s, work: Math.max(-1, Math.min(1, tram.effort / tram.type.maxAccel)) }; }
  /** The MX3000 as its sounds need it. */
  private heard(tram: Tram, third: boolean, within: number, wet: boolean, loose = false) {
    return { v: tram.v, s: tram.s, work: tram.effort / tram.type.maxAccel, doors: tram.doors, doorsOpen: tram.doorsOpen, emergency: tram.emergency, third, within, wet, loose, cars: carsOf(tram.type) };
  }

  /** The doors say that they move. */
  private beeps(tram: Tram): void {
    if (isMX(tram.type)) return; // its own, in vehicle/mx3000/sound.ts
    const t = this.ctx!.currentTime, opening = tram.doorsOpen && tram.doors < 1, closing = !tram.doorsOpen && tram.doors > 0;
    if ((opening || closing) && t >= this.beepAt) { const beep = voiceOf(tram.type).beeps[closing ? 'close' : 'open']; this.tone(beep); this.beepAt = t + beep.every - 0.01; }
  }

  /** The other trams and trains, of which the nearest are heard; `inside`, walls dull them. Every frame, or they stay as they were. */
  passes(others: readonly Passer[], quiet: boolean, inside = false): void {
    if (!this.ctx || this.asleep) return;
    this.passing.update(quiet ? [] : others, inside);
  }

  private rungAt = 0;
  /** The bell of a level crossing that is closing, so far from the ear. Every frame. */
  crossing(away: number, quiet: boolean, inside: boolean): void {
    if (!this.ctx || this.asleep || quiet || away > 130 || this.ctx.currentTime < this.rungAt) return;
    this.rungAt = this.ctx.currentTime + 0.42; this.strike([1480, 2960, 4270], ((inside ? 0.35 : 1) * 0.16) / (1 + (away / 25) ** 2), 0.4);
  }

  private strike(freqs: number[], level: number, decay: number, delay = 0, rings = false): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    freqs.forEach((f, i) => {
      const o = this.ctx!.createOscillator(), g = this.ctx!.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level / (i + 1), t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay / (1 + i * 0.4));
      if (rings) g.connect(this.echo);
      o.connect(g).connect(this.out); o.start(t); o.stop(t + decay);
    });
  }

  /** A steady beep, its tones together, with soft edges so it does not click. */
  private tone({ tones, on }: Beep): void {
    const t = this.ctx!.currentTime;
    for (const f of tones) {
      const o = this.ctx!.createOscillator(), g = this.ctx!.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06 / tones.length, t + 0.008); g.gain.setValueAtTime(0.06 / tones.length, t + on - 0.012); g.gain.linearRampToValueAtTime(0, t + on);
      o.connect(g).connect(this.out); o.start(t); o.stop(t + on + 0.01);
    }
  }

  /** One stroke of a bell: each tone dies away in its own time. */
  private stroke(partials: readonly Partial[], level: number, short: number, delay: number, rings: boolean): void {
    const t = this.ctx!.currentTime + delay, sum = partials.reduce((s, [, l]) => s + l, 0);
    for (const [f, l, d] of partials) {
      const o = this.ctx!.createOscillator(), g = this.ctx!.createGain(), end = t + d * short;
      o.frequency.value = f; g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime((level * l * 2) / sum, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, end);
      if (rings) g.connect(this.echo);
      o.connect(g).connect(this.out); o.start(t); o.stop(end);
    }
  }

  /** A burst of noise that closes down from one pitch to another. */
  private burst(from: number, to: number, level: number, decay: number, delay = 0): void {
    if (!this.ctx || !this.noise) return;
    const t = this.ctx.currentTime + delay, src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise; src.loop = true; f.type = 'lowpass';
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + decay);
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(f).connect(g).connect(this.out); src.start(t, Math.random()); src.stop(t + decay);
  }
  /** Sheet metal, and then what comes of it. `level` falls with distance. */
  crash(level: number): void { this.burst(5000, 400, 0.7 * level, 0.35); this.strike([310, 742, 1270], 0.25 * level, 0.4); }
  shot(): void { this.burst(7000, 130, 0.75, 0.32); this.strike([96, 61], 0.4, 0.16); }
  boom(level: number): void { this.burst(1400, 45, 1.3 * level, 1.5); this.strike([52, 41], 0.8 * level, 0.9); }

  // Bell overtones are deliberately not whole multiples; that is what makes metal sound like metal.
  /**
   * Two strokes, or `fast` for a run of short ones. `level` is less than 1 for another tram's, which rings the SL18's bell.
   * `held`: the button stays down, and an old tram's bell pings on until pling(false).
   */
  bell(fast = false, level = 1, held = false): void {
    if (!this.ctx) return;
    const { bell: { partials, gap, held: pings }, horn } = voiceOf(level === 1 ? this.driven : undefined);
    if (horn) { this.blast = { at: this.ctx.currentTime, held: held && !fast, short: fast }; return; }
    if (pings && !fast && level === 1) { this.stroke(partials, 0.4, 1, 0, true); this.pinging = held; this.pingAt = this.ctx.currentTime + gap; return; }
    for (const d of fast ? [0, 0.12, 0.24, 0.36, 0.48] : [0, gap]) this.stroke(partials, (fast ? 0.3 : 0.4) * level, fast ? 0.45 : 1, d, level === 1);
  }
  /** The bell's button is let go. */
  pling(on: boolean): void { this.pinging &&= on; if (!on && this.blast) this.blast.held = false; }
  /** Sounds from true until false, or until the game is paused or left. */
  horn(on: boolean): void { this.hooting = on; }
  /** The doors of the tram as they open or shut, to which update() adds the beeps; or, without `open`, some other door: a van's, a cab's. */
  doors(open?: boolean): void {
    if (open !== undefined && this.ctx && this.driven) { if (isMX(this.driven) || this.ridden.doors(open)) return; } // the metro's see to themselves
    this.burst(1100, 260, 0.16, 0.5);
  }
  /** Somebody on board wants to get off. */
  request(): void { this.strike([1318, 2637], 0.1, 0.5); }
  points(): void { this.strike([240, 610], 0.2, 0.12); this.strike([190, 520], 0.25, 0.15, 0.09); }

  /** Over the loudspeakers, on board or to the platform. Without a recording there is only the chime. */
  async call(m: Message): Promise<void> { await this.speakers?.call(m); }
  /** Not another word, over the loudspeakers or in the shop: whoever listened has been moved. */
  hush(): void { this.turn++; this.speech?.stop(); this.speech = undefined; this.speakers?.hush(); }

  /** Plays a recording from public/voice. It cuts short the one before it. */
  async say(file: string, delay = 0): Promise<void> {
    const { ctx } = this, turn = ++this.turn;
    if (!ctx) return;
    const at = ctx.currentTime + delay;
    try {
      const reply = await fetch(`${import.meta.env.BASE_URL}voice/${file}`);
      if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
      const buffer = await ctx.decodeAudioData(await reply.arrayBuffer());
      if (turn !== this.turn) return; // a newer announcement has taken over
      this.speech?.stop();
      const source = (this.speech = ctx.createBufferSource()), gain = ctx.createGain();
      source.buffer = buffer; gain.gain.value = 1.5;
      source.connect(gain).connect(this.talk); source.start(Math.max(at, ctx.currentTime));
    } catch (e) { console.warn(`No recording ${file}:`, e); }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.ctx) glide(this.out.gain, this.muted ? 0 : 0.6, this.ctx.currentTime, 0.02);
    return this.muted;
  }
}
