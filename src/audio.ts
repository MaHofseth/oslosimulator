import { CarSound, type CarHeard } from './car/sound';
import { RideSound, type RideHeard } from './ride/sound';
import { ShopMusic } from './shop/music';
import { MX3000 } from './sim/drives';
import type { Tram, Weather } from './sim/tram';
import type { Drive } from './sim/tram';
import { MetroSound } from './vehicle/mx3000/sound';
import { voiceOf, type Beep, type Partial } from './vehicle/voice';
import { voiceFile } from './voicefile';

/** Everything is synthesised here except the stop announcements, which are recorded by tools/voice.mjs. */
export class Sound {
  private ctx?: AudioContext;
  private out!: GainNode;
  private hum!: { osc: OscillatorNode[]; gain: GainNode; soft: BiquadFilterNode };
  /** What older motors add to the hum, silent in the SL18: see vehicle/voice.ts. */
  private whine!: { osc: OscillatorNode; gain: GainNode };
  private growl!: { filter: BiquadFilterNode; gain: GainNode };
  private roll!: { filter: BiquadFilterNode; gain: GainNode };
  private squeal!: { osc: OscillatorNode; gain: GainNode };
  /** The discs at the end of a stop. */
  private grind!: { filter: BiquadFilterNode; gain: GainNode };
  /** The type of tram last driven, whose bell the B key rings; and how fast it went a frame ago, to hear it come to a stand. */
  private driven?: Drive;
  private was = 0;
  /** An old bell's button is held: when it pings next. */
  private pinging = false;
  private pingAt = 0;
  private braked = false;
  private rain!: GainNode;
  private noise?: AudioBuffer;
  /** Everything that sounds all the time, of the tram and of the fagleder's car. Only one of them is let through. */
  private train!: GainNode;
  /** The walls of a tunnel answer what goes in here: nothing is let in outside one. */
  private echo!: GainNode;
  private van!: CarSound;
  private bike!: RideSound;
  private music!: ShopMusic;
  /** The MX3000 has sounds of its own instead of the hum, whine, gears and discs of the trams. */
  private metro!: MetroSound;
  private hooter!: GainNode;
  /** Its two tones, retuned for a train that has a horn of its own. */
  private hornTones: OscillatorNode[] = [];
  /** The metro's horn on the bell's button: when it began, and whether the button is still held; `short` for one quick blast. */
  private blast?: { at: number; held: boolean; short: boolean };
  private sand!: GainNode;
  /** Another tram going by. */
  private passing!: { filter: BiquadFilterNode; gain: GainNode; osc: OscillatorNode };
  private hooting = false;
  /** When the next beep at the doors, and the next stroke of the bell during farebrems, may sound. */
  private beepAt = 0;
  private ringAt = 0;
  /** Since when there has been nothing to hear; a while later the whole audio clock stops. */
  private quietSince?: number;
  private asleep = false;
  muted = false;
  private speech?: AudioBufferSourceNode;
  private turn = 0;

  /** Browsers only allow audio after a click or key press, so this runs from the start button. */
  start(): void {
    // What was being said when the last shift was left must not go on in this one.
    this.turn++;
    this.speech?.stop(); this.speech = undefined;
    if (this.ctx) { this.van.engine.reset(); this.sleep(false); return; }
    const ctx = (this.ctx = new AudioContext());
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.6;
    this.out.connect(ctx.destination);
    const gain = (to: AudioNode) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(to); return g; };

    // Two delays of unequal length that feed each other, duller each time round.
    this.echo = ctx.createGain(); this.echo.gain.value = 0;
    this.train = gain(this.echo); this.train.connect(this.out);
    const dull = ctx.createBiquadFilter(), back = ctx.createGain(), walls = [0.043, 0.071].map((s) => { const d = ctx.createDelay(0.1); d.delayTime.value = s; return d; });
    dull.type = 'lowpass'; dull.frequency.value = 1500; back.gain.value = 0.62;
    this.echo.connect(walls[0]); walls[0].connect(walls[1]).connect(dull).connect(back).connect(walls[0]);
    for (const w of walls) w.connect(this.out);

    const humGain = gain(this.train);
    const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 900; soft.connect(humGain);
    const osc = [1, 2.01, 3.98].map((_, i) => { const o = ctx.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.connect(soft); o.start(); return o; });
    this.hum = { osc, gain: humGain, soft };
    const whineGain = gain(this.train), wo = ctx.createOscillator(); wo.type = 'triangle'; wo.connect(whineGain); wo.start(); this.whine = { osc: wo, gain: whineGain };

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = noise;
    const loop = (type: BiquadFilterType, f: number, to: AudioNode) => {
      const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = f;
      src.connect(filter).connect(to); src.start(); return filter;
    };
    const rollGain = gain(this.train);
    this.roll = { filter: loop('lowpass', 200, rollGain), gain: rollGain };
    const growlGain = gain(this.train), gears = loop('bandpass', 300, growlGain); gears.Q.value = 2.5; this.growl = { filter: gears, gain: growlGain };
    this.rain = gain(this.out);
    loop('highpass', 2500, this.rain);

    const sg = gain(this.train), so = ctx.createOscillator();
    so.type = 'sawtooth'; so.frequency.value = 1900; so.connect(sg); so.start();
    this.squeal = { osc: so, gain: sg };
    const gg = gain(this.train), discs = loop('bandpass', 300, gg); discs.Q.value = 6; this.grind = { filter: discs, gain: gg };

    const horn = (to: AudioNode, tones: number[], cut: number, keep?: OscillatorNode[]) => {
      const g = gain(to), soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = cut; soft.connect(g);
      for (const f of tones) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(soft); o.start(); keep?.push(o); }
      return g;
    };
    const by = gain(this.out), song = ctx.createOscillator(), low = ctx.createGain();
    song.type = 'triangle'; low.gain.value = 0.22; song.connect(low).connect(by); song.start();
    this.passing = { filter: loop('lowpass', 260, by), gain: by, osc: song };
    this.hooter = horn(this.train, [294, 370], 1800, this.hornTones);
    this.sand = gain(this.train);
    loop('highpass', 4200, this.sand);

    this.van = new CarSound(ctx, this.out, noise, (level) => this.burst(260, 50, 0.55 * level, 0.22));
    this.bike = new RideSound(ctx, this.out, noise, (level) => this.burst(7500, 4200, 0.05 * level, 0.018));
    this.music = new ShopMusic(ctx, this.out, noise);
    this.metro = new MetroSound(ctx, this.train, this.out, noise, import.meta.env.BASE_URL);
    // Nothing is drawn in a hidden tab, so update() would never get to silence it.
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.sleep(true); });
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
    this.train.gain.setTargetAtTime(to === 'train' ? 1 : 0, t, 0.03);
    this.van.bus.gain.setTargetAtTime(to === 'car' && !quiet ? 1 : 0, t, 0.03);
    if (to !== 'train') this.echo.gain.setTargetAtTime(0, t, 0.03);
    if (to !== 'foot') { this.music.update(0, 0); this.bike.bus.gain.setTargetAtTime(0, t, 0.03); }
    if (to !== 'train' || quiet) this.hooting = false; // a key let go of elsewhere is never heard of here
    if (!quiet) this.quietSince = undefined;
    else if (t - (this.quietSince ??= t) > 1.5) { this.sleep(true); return false; } // bells have rung out by now
    return true;
  }

  /** In the fagleder's car, every frame instead of update(). */
  drive(car: CarHeard, weather: Weather, quiet: boolean): void {
    if (!this.listen('car', quiet)) return;
    const t = this.ctx!.currentTime;
    this.rain.gain.setTargetAtTime(weather === 'rain' && !quiet ? 0.035 : 0, t, 0.06);
    if (quiet) return;
    this.van.update(car, weather);
    if (car.v < -0.3 && t >= this.beepAt) { this.strike([1250], 0.05, 0.4); this.beepAt = t + 0.9; }
  }

  /** On foot, every frame instead of update(). `shop`: metres to the record shop's door, less than 0 inside. `own`: the tram left standing. */
  walk(shop: number, weather: Weather, quiet: boolean, own?: { tram: Tram; inside: boolean; near: boolean }): void {
    if (!this.listen('foot', quiet)) return;
    const inside = shop < 0 || !!own?.inside, t = this.ctx!.currentTime;
    // In the saloon, the hum of a tram at rest.
    this.train.gain.setTargetAtTime(own?.inside ? 1 : 0, t, 0.1);
    const metro = own?.tram.type === MX3000;
    this.metro.bus.gain.setTargetAtTime(metro && !quiet ? 1 : 0, t, 0.1);
    this.metro.signals.gain.setTargetAtTime(own?.inside ? 1 : own?.near ? 0.6 : 0, t, 0.1);
    if (own && metro) this.metro.update(this.heard(own.tram, false, 0, weather === 'rain'), quiet);
    if (own) for (const [p, v] of [[this.hum.gain.gain, metro ? 0 : voiceOf(own.tram.type).level[0]], [this.whine.gain.gain, 0], [this.growl.gain.gain, metro ? 0 : voiceOf(own.tram.type).growl?.(0, 0)[1] ?? 0], [this.roll.gain.gain, 0], [this.squeal.gain.gain, 0], [this.sand.gain, 0]] as const) p.setTargetAtTime(quiet ? 0 : v, t, 0.1);
    if (own?.near && !quiet) this.beeps(own.tram);
    this.rain.gain.setTargetAtTime(weather === 'rain' && !quiet ? (inside ? 0.006 : 0.035) : 0, t, 0.1);
    this.music.update(quiet || shop > 30 || own?.inside ? 0 : inside ? 0.5 : 0.4 / (1 + shop * 0.25), inside ? 1 : 0.25 / (1 + shop * 0.3));
  }
  /** On a bicycle or a scooter, every frame after walk(); without one it is quiet. */
  ride(what: RideHeard | undefined, weather: Weather, quiet: boolean): void {
    if (!this.ctx || this.asleep) return;
    this.bike.bus.gain.setTargetAtTime(what && !quiet ? 1 : 0, this.ctx.currentTime, 0.05);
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
  update(tram: Tram, curvature: number, raining: boolean, quiet: boolean, loose = false, within = 0, third = true): void {
    if (!this.listen('train', quiet)) return;
    const t = this.ctx!.currentTime, set = (p: AudioParam, v: number) => p.setTargetAtTime(quiet ? 0 : v, t, 0.08);
    const metro = tram.type === MX3000, mute = (v: number) => (metro ? 0 : v);
    this.metro.bus.gain.setTargetAtTime(metro && !quiet ? 1 : 0, t, 0.05);
    this.metro.signals.gain.setTargetAtTime(1, t, 0.05);
    if (metro) this.metro.update(this.heard(tram, third, within, raining, loose), quiet);
    const speed = Math.min(1, tram.v / 14), work = Math.min(1, Math.abs(tram.effort) / 1.2);
    const { hum, tones, dull, level, whine, growl, stop } = voiceOf(tram.type);
    this.driven = tram.type;
    this.hum.soft.frequency.value = dull;
    this.hum.osc.forEach((o, i) => o.frequency.setTargetAtTime((hum[0] + tram.v * hum[1]) * tones[i], t, 0.05));
    set(this.hum.gain.gain, mute(tram.v > 0.1 ? level[1] + work * level[2] : level[0]));
    const [pitch, loud] = whine?.(tram.v, work) ?? [400, 0], [gear, rough] = growl?.(tram.v, work) ?? [300, 0];
    this.whine.osc.frequency.setTargetAtTime(pitch, t, 0.02); set(this.whine.gain.gain, mute(loud));
    this.growl.filter.frequency.setTargetAtTime(gear, t, 0.08); set(this.growl.gain.gain, mute(rough));
    this.roll.filter.frequency.setTargetAtTime(loose ? 320 + speed * 1500 : 140 + speed * 700, t, 0.1);
    set(this.roll.gain.gain, metro && !loose ? 0 : speed * 0.5);
    const tight = Math.max(0, Math.abs(curvature) - 1 / 70) * 40;
    this.squeal.osc.frequency.setTargetAtTime(1700 + tram.v * 50 + Math.sin(t * 9) * 60, t, 0.05);
    set(this.squeal.gain.gain, raining ? 0 : Math.min(0.02, tight * speed * 0.05)); // wet rails are quiet rails
    // Below about 15 km/h the motors can no longer brake much, and the discs take over: they groan, lower as it slows.
    const discs = tram.effort < 0 && tram.v > 0.05 ? Math.min(1, -tram.effort / 1.2) * Math.max(0, 1 - tram.v / 4) : 0;
    this.grind.filter.frequency.setTargetAtTime(stop.groan * (0.7 + tram.v * 0.15), t, 0.05);
    set(this.grind.gain.gain, loose || metro ? 0 : 0.05 * discs);
    // Standing: the last jolt, and on the older ones the air of the brakes letting go.
    if (this.was > 0.15 && this.braked && tram.v <= 0.02 && !quiet && !loose && !metro) { this.burst(320, 60, 0.12, 0.25); if (stop.hiss) this.burst(9000, 2600, stop.hiss, 0.7, 0.35); }
    this.was = tram.v; this.braked = tram.effort < 0;
    set(this.rain.gain, raining ? 0.035 * (1 - within) : 0);
    set(this.echo.gain, 0.5 * within);
    set(this.sand.gain, tram.sanding ? 0.05 : 0);
    // A horn of its own: the button of the bell sounds its two tones in turn, high and low, at least once and for as long as it is held.
    const own = voiceOf(tram.type).horn, b = this.blast, beat = b?.short ? 0.22 : 0.45, k = b ? Math.floor((t - b.at) / beat) : 0;
    if (b && !b.held && k >= 2) this.blast = undefined;
    const blown = own ? (this.blast ? [own[k % 2], own[k % 2] * 1.003] : own) : [294, 370];
    this.hornTones.forEach((o, i) => o.frequency.setTargetAtTime(blown[i], t, 0.01));
    this.hooter.gain.setTargetAtTime(this.hooting || this.blast ? 0.22 : 0, t, 0.02);
    if (quiet) return;
    this.beeps(tram);
    if (tram.farebrems && tram.v > 0 && t >= this.ringAt && !own) { this.bell(true); this.ringAt = t + 0.6; } // a horn is not sounded by itself
    const { bell } = voiceOf(tram.type);
    if (this.pinging && bell.held && t >= this.pingAt - 0.01) { this.stroke(bell.partials, 0.4, 1, 0, true); this.pingAt = t + bell.gap; }
  }

  /** The MX3000 as its sounds need it. */
  private heard(tram: Tram, third: boolean, within: number, wet: boolean, loose = false) {
    return { v: tram.v, s: tram.s, work: tram.effort / tram.type.maxAccel, doors: tram.doors, doorsOpen: tram.doorsOpen, emergency: tram.emergency, third, within, wet, loose };
  }

  /** The doors say that they move. */
  private beeps(tram: Tram): void {
    if (tram.type === MX3000) return; // its own, in vehicle/mx3000/sound.ts
    const t = this.ctx!.currentTime, opening = tram.doorsOpen && tram.doors < 1, closing = !tram.doorsOpen && tram.doors > 0;
    if ((opening || closing) && t >= this.beepAt) { const beep = voiceOf(tram.type).beeps[closing ? 'close' : 'open']; this.tone(beep); this.beepAt = t + beep.every - 0.01; }
  }

  /** The nearest of the other trams: how far from the ear, and how fast, and whether walls dull it. Every frame, or it stays as it was. */
  passes(away: number, v: number, quiet: boolean, inside = false): void {
    if (!this.ctx || this.asleep) return;
    const t = this.ctx.currentTime, speed = Math.min(1, v / 14);
    this.passing.gain.gain.setTargetAtTime(quiet || v < 0.2 ? 0 : ((inside ? 0.4 : 1) * (0.1 + speed * 0.5)) / (1 + (away / 14) ** 2), t, 0.1);
    this.passing.filter.frequency.setTargetAtTime(150 + speed * (inside ? 250 : 700), t, 0.1);
    this.passing.osc.frequency.setTargetAtTime(70 + v * 34, t, 0.08);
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
  /** The door motors; update() adds the beeps. */
  doors(): void { this.burst(1100, 260, 0.16, 0.5); }
  /** Somebody on board wants to get off. */
  request(): void { this.strike([1318, 2637], 0.1, 0.5); }
  points(): void { this.strike([240, 610], 0.2, 0.12); this.strike([190, 520], 0.25, 0.15, 0.09); }
  chime(): void { this.strike([523], 0.16, 0.7); this.strike([784], 0.16, 0.9, 0.22); }

  /** Plays the chime, then the recorded announcement. Without a recording there is only the chime. */
  async announce(stop: string, last: boolean): Promise<void> {
    this.chime();
    await this.say(voiceFile(stop, last), 0.9);
  }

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
      source.connect(gain).connect(this.out); source.start(Math.max(at, ctx.currentTime));
    } catch (e) { console.warn(`No recording ${file}:`, e); }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.ctx) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.6, this.ctx.currentTime, 0.02);
    return this.muted;
  }
}
