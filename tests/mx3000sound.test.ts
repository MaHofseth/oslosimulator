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
  createStereoPanner() { return Object.assign(new FakeNode(), { pan: new Param() }); }
  createConvolver() { return new FakeNode(); }
  createWaveShaper() { return new FakeNode(); }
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
  // Measured from recordings on board and on a platform: src/sound/shelf.ts has them.
  it('sing at 1100 Hz as it pulls away, twice the switching, with a pair round 2750 Hz that opens out', () => {
    expect(CARRIER).toBe(1100);
    const slow = motors(kmh(3), 1), less = motors(kmh(12), 1);
    for (const m of [slow, less]) { expect(m.carrier.pitch).toBe(CARRIER); expect(m.carrier.level).toBeGreaterThan(0.02); for (const [, l] of m.step.tones) expect(l).toBe(0); }
    expect(less.carrier.sides[1] - less.carrier.sides[0]).toBeGreaterThan(slow.carrier.sides[1] - slow.carrier.sides[0]);
    const { fifth } = less.carrier; expect((fifth[0] + fifth[1]) / 2).toBeCloseTo(2750, 0); expect(fifth[1] - fifth[0]).toBeGreaterThan(slow.carrier.fifth[1] - slow.carrier.fifth[0]);
    // The same again, braking into the platform.
    expect(motors(kmh(8), -1).carrier.level).toBeGreaterThan(0.02); expect(motors(kmh(8), 0).carrier.level).toBe(0);
  });
  it('switch in step from 17 to 21 km/h, where the tones fall and then climb with the speed, the 6th and the 15th of the field the strongest', () => {
    let at = 0; while (motors(kmh(at), 1).field < ASYNC_UNTIL) at += 0.1;
    expect(at).toBeGreaterThan(17); expect(at).toBeLessThan(21);
    const { step, carrier } = motors(13, 1), strong = [...step.tones].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([f]) => f);
    expect(carrier.level).toBe(0); expect(Math.abs(strong[0] - 390)).toBeLessThan(25); expect(Math.abs(strong[1] - 975)).toBeLessThan(60);
    let before = 0;
    for (let k = 22; k <= 70; k += 4) { const [f] = motors(kmh(k), 1).step.tones[1]; expect(f).toBeGreaterThan(before); before = f; }
    expect(before).toBeGreaterThan(1300); expect(before).toBeLessThan(1600);
    expect(motors(kmh(50), 1).step.tones[0][1]).toBeGreaterThan(motors(kmh(50), 0).step.tones[0][1] * 3); // coasting, hardly any current
    // Every tone is heard, and none too loud.
    for (let v = 0; v < 20; v += 0.5) for (const w of [-1, 0, 1]) { const m = motors(v, w); for (const l of [m.carrier.level, m.mesh.level, ...m.step.tones.map(([, l]) => l)]) { expect(l).toBeGreaterThanOrEqual(0); expect(l).toBeLessThan(0.04); } }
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
  it('goes quiet when told to', () => {
    h.v = 15; h.work = 0.5; play(1); expect(metro['shoe'].gain.gain.value).toBeGreaterThan(0);
    const n = ctx.sources.length; play(2, () => {}, true);
    expect(metro['shoe'].gain.gain.value + metro['compressor'].gain.gain.value + metro['groan'].gain.gain.value).toBe(0);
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

  it('has its shoes, doors and air only for the MX3000, and tones of its own', () => {
    const mx = new Tram(flat, 'clear', MX3000), tram = new Tram(flat);
    mx.v = tram.v = 12; mx.effort = tram.effort = 1;
    const bus = () => sound['metro'].bus.gain.value, tones = () => sound['ridden'].tones.filter((o) => o.gain.gain.value > 0).map((o) => Math.round(o.osc.frequency.value / 20));
    play(mx, 1); const his = tones(); expect(bus()).toBe(1); expect(his.length).toBeGreaterThan(4);
    play(tram, 1); const hers = tones(); expect(bus()).toBe(0); expect(hers.length).toBeGreaterThan(1); expect(hers).not.toEqual(his);
    play(mx, 1); play(mx, 2, true);
    expect(bus()).toBe(0); expect(tones()).toEqual([]);
  });
  it('rolls louder in a tunnel, and on the recording made in one', () => {
    const mx = new Tram(flat, 'clear', MX3000), { roll, deep } = sound['ridden'], go = (within: number) => { for (let i = 0; i < 60; i++) { ctx.currentTime += 1 / 60; mx.s += mx.v / 60; sound.update(mx, 0, false, false, false, within); } };
    mx.v = 15; go(0); const open = roll.gain.gain.value; expect(open).toBeGreaterThan(0); expect(deep.gain.gain.value).toBe(0);
    go(1); expect(roll.gain.gain.value).toBe(0); expect(deep.gain.gain.value).toBeGreaterThan(open * 1.1);
  });
});

it('has the recorded door warning', () => {
  expect(existsSync('public/sounds/dorene-lukkes.m4a')).toBe(true);
  expect(statSync('public/sounds/dorene-lukkes.m4a').size).toBeLessThan(40_000);
});
