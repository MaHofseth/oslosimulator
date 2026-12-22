import { existsSync, statSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Sound } from '../src/audio';
import { MX3000 } from '../src/sim/drives';
import { Tram } from '../src/sim/tram';
import type { RailView } from '../src/sim/types';
import { AXLES, ASYNC_UNTIL, BEEP, CARRIER, COMPRESSOR, ELECTRIC_DOWN_TO, gaps, joints, MetroSound, motors, SHOES, WORDS, type MetroHeard } from '../src/vehicle/mx3000/sound';

/** Just enough of Web Audio to count what is started and follow what the gains are told. */
class Param { value = 0; setValueAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} cancelScheduledValues() {} setTargetAtTime(v: number) { this.value = v; } }
class FakeNode {
  gain = new Param(); frequency = new Param(); Q = new Param(); playbackRate = new Param(); delayTime = new Param(); type = ''; buffer: unknown; loop = false; from = -1; to = Infinity;
  connect(to: FakeNode): FakeNode { return to; }
  start(t = 0) { this.from = t; }
  stop(t = 0) { this.to = t; }
}
class FakeContext {
  currentTime = 0; sampleRate = 100; state = 'running'; destination = new FakeNode(); sources: FakeNode[] = [];
  createGain() { return new FakeNode(); }
  createBiquadFilter() { return new FakeNode(); }
  createDelay() { return new FakeNode(); }
  createOscillator() { const n = new FakeNode(); this.sources.push(n); return n; }
  createBufferSource() { return this.createOscillator(); }
  createBuffer(_: number, n: number) { return { getChannelData: () => new Float32Array(n) }; }
  decodeAudioData() { return Promise.resolve({}); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  resume() { this.state = 'running'; return Promise.resolve(); }
}
const flat: RailView = { pose: (s) => ({ x: s, y: 0, z: 0, dx: 1, dz: 0 }), height: () => 0, grade: () => 0, curvature: () => 0, limit: () => 50, limitOver: () => 50, nextLimit: () => undefined, end: 5000 };
const kmh = (k: number) => k / 3.6;

describe('the MX3000’s motors', () => {
  it('whine higher the faster it goes, to about 2 kHz at 70 km/h, and only while there is current', () => {
    let before = 0;
    for (let k = 5; k <= 70; k += 5) { const { whine } = motors(kmh(k), 1); expect(whine.pitch).toBeGreaterThan(before); before = whine.pitch; }
    expect(before).toBeGreaterThan(1700); expect(before).toBeLessThan(2400);
    expect(motors(kmh(50), 1).whine.level).toBeGreaterThan(motors(kmh(50), 0).whine.level * 4); // coasting, the inverters are off
    expect(motors(kmh(50), 0).carrier.level + motors(kmh(50), 0).step.level).toBe(0);
  });
  it('start on a steady carrier whose side tones open out, then switch in step, the tone falling back at every change', () => {
    const slow = motors(kmh(3), 1), less = motors(kmh(12), 1);
    expect(slow.carrier.pitch).toBe(CARRIER); expect(slow.carrier.level).toBeGreaterThan(0); expect(slow.step.level).toBe(0);
    expect(less.carrier.sides[1] - less.carrier.sides[0]).toBeGreaterThan(slow.carrier.sides[1] - slow.carrier.sides[0]);
    const tones: number[] = [];
    for (let v = 0.5; v < kmh(70); v += 0.05) { const m = motors(v, 1); if (m.field > ASYNC_UNTIL) { expect(m.carrier.level).toBe(0); expect(m.step.level).toBeGreaterThan(0); tones.push(m.step.pitch); } }
    expect(Math.min(...tones)).toBeGreaterThan(500); expect(Math.max(...tones)).toBeLessThan(1500);
    const drops = tones.filter((f, i) => i && f < tones[i - 1] - 50).length;
    expect(drops).toBe(3);
    // Every tone is heard, and none too loud.
    for (let v = 0; v < 20; v += 0.5) for (const w of [-1, 0, 1]) { const m = motors(v, w); for (const l of [m.carrier.level, m.step.level, m.whine.level]) { expect(l).toBeGreaterThanOrEqual(0); expect(l).toBeLessThan(0.03); } }
  });
  it('brake electrically down to a walk, and then on the blocks', () => {
    expect(motors(kmh(40), -1).live).toBe(1); expect(motors(kmh(40), -1).blocks).toBe(0);
    expect(motors(ELECTRIC_DOWN_TO * 0.5, -1).live).toBe(0); expect(motors(ELECTRIC_DOWN_TO * 0.5, -1).blocks).toBe(1);
    expect(motors(kmh(40), 1).blocks).toBe(0);
  });
});

describe('the MX3000’s track', () => {
  it('has joints about every 80 m and a gap in the third rail every few hundred, always in the same places', () => {
    const js = joints(0, 20_000), gs = gaps(0, 20_000).filter(([a]) => a > 0 && a < 20_000);
    expect(js).toEqual(joints(0, 20_000));
    const inside = js.filter((p) => p > 0 && p <= 20_000);
    expect(20_000 / inside.length).toBeGreaterThan(55); expect(20_000 / inside.length).toBeLessThan(120);
    expect(20_000 / gs.length).toBeGreaterThan(300); expect(20_000 / gs.length).toBeLessThan(700);
    for (const [a, b] of gs) { expect(b - a).toBeGreaterThan(8); expect(b - a).toBeLessThan(16); }
    expect(AXLES).toHaveLength(12); expect(SHOES).toHaveLength(6);
    expect(Math.max(...AXLES.map(([o]) => o))).toBeLessThan(MX3000.length);
  });
});

describe('the MX3000 as heard', () => {
  let ctx: FakeContext, metro: MetroSound, h: MetroHeard;
  const noise = {} as AudioBuffer;
  /** So many seconds at 60 frames a second; `drive` is called first each time. */
  const play = (seconds: number, drive = () => {}, quiet = false) => { for (let i = 0; i < seconds * 60; i++) { drive(); ctx.currentTime += 1 / 60; h.s += h.v / 60; metro.update(h, quiet); } };
  beforeEach(() => {
    ctx = new FakeContext();
    metro = new MetroSound(ctx as unknown as BaseAudioContext, new FakeNode() as unknown as AudioNode, new FakeNode() as unknown as AudioNode, noise);
    h = { v: 0, s: 1000, work: 0, doors: 0, doorsOpen: false, emergency: false, third: true, within: 0, wet: false };
  });

  it('knocks once for every axle over every joint, and only where it goes', () => {
    h.v = 15; const from = h.s; play(20);
    const passed = AXLES.reduce((n, [o]) => n + joints(from - o, h.s - o).filter((p) => p > from - o && p <= h.s - o).length, 0);
    expect(passed).toBeGreaterThan(30);
    expect(metro.heard.joints).toBe(passed);
    // Back the way it came, the same joints again.
    h.v = -15; const before = metro.heard.joints; play(20);
    expect(metro.heard.joints - before).toBe(passed);
    h.v = 0; const still = metro.heard.joints; play(5); expect(metro.heard.joints).toBe(still);
  });
  it('sparks at the gaps of the third rail only while drawing current, and not at all off it', () => {
    h.v = 18; play(60);
    expect(metro.heard.ramps).toBeGreaterThan(10); expect(metro.heard.sparks).toBe(0);
    h.work = 0.8; play(60);
    expect(metro.heard.sparks).toBeGreaterThan(3); expect(metro.heard.sparks * 2).toBeLessThanOrEqual(metro.heard.ramps);
    const { ramps, sparks } = metro.heard; h.third = false; play(60);
    expect([metro.heard.ramps, metro.heard.sparks]).toEqual([ramps, sparks]);
  });
  it('chimes as the doors open, says “Dørene lukkes” as they shut, beeps until they are shut, and is then still', () => {
    play(1);
    h.doorsOpen = true; play(4, () => { h.doors = Math.min(1, h.doors + 1 / 180); });
    expect(metro.heard.chimes).toBe(1); expect(metro.heard.words).toBe(0); expect(metro.heard.beeps).toBe(0);
    h.doorsOpen = false; play(4, () => { h.doors = Math.max(0, h.doors - 1 / 180); });
    expect(metro.heard.words).toBe(1);
    const beeps = Math.round((3 - WORDS) / BEEP.every);
    expect(metro.heard.beeps).toBeGreaterThanOrEqual(beeps - 1); expect(metro.heard.beeps).toBeLessThanOrEqual(beeps + 1);
    const was = metro.heard.beeps; play(3); expect(metro.heard.beeps).toBe(was);
  });
  it('lets the air out of its brakes, and runs its compressor now and then', () => {
    h.v = 3; h.work = -0.6; const before = metro.heard.hisses;
    play(4, () => { h.v = Math.max(0, h.v - 0.75 / 60); });
    expect(metro.heard.hisses - before).toBeGreaterThanOrEqual(2); // the blocks go on, and the stop
    const held = metro.heard.hisses; h.work = 0.3; play(0.2);
    expect(metro.heard.hisses).toBeGreaterThan(held); // and let go
    h.work = 0; h.v = 0;
    let on = 0; play(COMPRESSOR.every * 2, () => { if (metro['compressor'].gain.gain.value > 0) on++; });
    expect(on / 60).toBeGreaterThan(COMPRESSOR.runs * 1.5); expect(on / 60).toBeLessThan(COMPRESSOR.runs * 2.5);
  });
  it('is louder in a tunnel, and goes quiet when told to', () => {
    h.v = 15; h.work = 0.5; play(1);
    const open = metro['roll'].gain.gain.value; h.within = 1; play(1);
    expect(metro['roll'].gain.gain.value).toBeGreaterThan(open * 1.4); expect(metro['rumble'].gain.gain.value).toBeGreaterThan(0);
    const n = ctx.sources.length; play(2, () => {}, true);
    expect(metro['roll'].gain.gain.value + metro['whine'].gain.gain.value + metro['fans'].gain.gain.value).toBe(0);
    expect(ctx.sources.length).toBe(n); // nothing new
  });
});

describe('the MX3000 in the game’s sound', () => {
  let ctx: FakeContext, sound: Sound;
  beforeEach(() => {
    vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
    vi.stubGlobal('AudioContext', class { constructor() { return (ctx = new FakeContext()); } });
    sound = new Sound(); sound.start();
  });
  afterEach(() => vi.unstubAllGlobals());
  const play = (tram: Tram, seconds: number, quiet = false) => { for (let i = 0; i < seconds * 60; i++) { ctx.currentTime += 1 / 60; tram.s += tram.v / 60; sound.update(tram, 0, false, quiet); } };

  it('sounds instead of the trams’ hum and whine, and only for the MX3000', () => {
    const mx = new Tram(flat, 'clear', MX3000), tram = new Tram(flat);
    mx.v = tram.v = 12; mx.effort = tram.effort = 1;
    play(mx, 1);
    const bus = () => sound['metro'].bus.gain.value, hum = () => sound['hum'].gain.gain.value + sound['whine'].gain.gain.value + sound['growl'].gain.gain.value + sound['roll'].gain.gain.value;
    expect(bus()).toBe(1); expect(hum()).toBe(0);
    play(tram, 1);
    expect(bus()).toBe(0); expect(hum()).toBeGreaterThan(0);
    play(mx, 1); play(mx, 2, true);
    expect(bus()).toBe(0);
  });
});

it('has the recorded door warning', () => {
  expect(existsSync('public/sounds/dorene-lukkes.m4a')).toBe(true);
  expect(statSync('public/sounds/dorene-lukkes.m4a').size).toBeLessThan(40_000);
});
