import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Sound } from '../src/audio';
import { Engine, IDLE_RPM, TOP_RPM } from '../src/car/engine';
import type { NetworkData } from '../src/map';
import { METRO_PLAN } from '../src/sim/metroplan';
import { Tram } from '../src/sim/tram';
import { KINDS } from '../src/vehicle/kinds';
import type { RailView } from '../src/sim/types';
import { nextStop } from '../src/sim/calls';
import { lineVoice, PHRASES, UNRECORDED, voiceFile } from '../src/voicefile';

/** Just enough of Web Audio to follow which sources run, and what the gains are told. */
class Param { value = 0; setValueAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} cancelScheduledValues() {} setTargetAtTime(v: number) { this.value = v; } }
class FakeNode {
  gain = new Param(); frequency = new Param(); Q = new Param(); playbackRate = new Param(); next?: FakeNode; type = ''; buffer: unknown; loop = false; from = -1; to = Infinity;
  connect(to: FakeNode): FakeNode { return (this.next = to); }
  /** What is left of this sound where it leaves the computer. */
  level(): number { return this.next ? this.next.level() * (this.next.amp ? this.next.gain.value : 1) : 1; }
  amp = false;
  start(t = 0) { this.from = t; }
  stop(t = 0) { this.to = t; }
}
class FakeContext {
  currentTime = 0; sampleRate = 100; state = 'running'; destination = new FakeNode(); sources: FakeNode[] = [];
  createGain() { const n = new FakeNode(); n.amp = true; return n; }
  createBiquadFilter() { return new FakeNode(); }
  delays: (FakeNode & { delayTime: Param })[] = [];
  createDelay() { const n = Object.assign(new FakeNode(), { delayTime: new Param() }); this.delays.push(n); return n; }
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

describe('sound', () => {
  let ctx: FakeContext, hide: () => void, sound: Sound, tram: Tram;
  const page = { hidden: false, addEventListener: (_: string, f: () => void) => { hide = f; } };
  /** Runs the sound for a while, 60 times a second like the game; `drive` is called first each time. */
  const play = (seconds: number, quiet = false, drive = () => {}) => { for (let i = 0; i < seconds * 60; i++) { drive(); if (ctx.state === 'running') ctx.currentTime += 1 / 60; sound.update(tram, 0, false, quiet); } };
  const running = () => ctx.sources.filter((s) => s.from >= 0 && s.to > ctx.currentTime).length;
  const loud = () => Math.max(...ctx.sources.filter((s) => s.to === Infinity).map((s) => s.level()));
  const started = (drive: () => void) => { const n = ctx.sources.length; drive(); return ctx.sources.length - n; };
  // A beep may be a chord, several tones begun at the same moment: that is one beep.
  const struck = (drive: () => void) => { const n = ctx.sources.length; drive(); return new Set(ctx.sources.slice(n).map((o) => o.from)).size; };
  beforeEach(() => {
    page.hidden = false;
    vi.stubGlobal('document', page);
    vi.stubGlobal('AudioContext', class { constructor() { return (ctx = new FakeContext()); } });
    sound = new Sound(); tram = new Tram(flat); sound.start();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('leaves no source running but the steady ones', () => {
    const steady = running();
    for (const f of [() => sound.bell(), () => sound.bell(true), () => sound.doors(), () => sound.points(), () => sound.crash(1), () => sound.boom(1), () => sound.request()]) { f(); play(0.5); }
    play(3);
    expect(running()).toBe(steady);
  });
  it('lets the horn go when nobody is in the seat any more', () => {
    const horn = () => (sound as unknown as { hooter: { gain: { value: number } } }).hooter.gain.value;
    const own = { tram, inside: true, near: true }, walk = () => { for (let i = 0; i < 60; i++) { ctx.currentTime += 1 / 60; sound.walk(50, 'clear', false, own); } };
    for (const blow of [() => sound.horn(true), () => { (sound as unknown as { blast: unknown }).blast = { at: ctx.currentTime, held: true, short: false }; }]) { play(0.2); blow(); play(0.5, false, blow); expect(horn()).toBeGreaterThan(0.1); walk(); expect(horn()).toBeLessThan(0.01); play(0.3); expect(horn()).toBeLessThan(0.01); }
  });
  it('beeps twice a second while doors open, six times while they shut, and then is still', () => {
    const run = (s: number) => struck(() => play(s, false, () => tram.step(1 / 60)));
    expect(run(2)).toBe(0);
    tram.doorsOpen = true;
    const opening = run(5);
    expect(opening).toBeGreaterThanOrEqual(6); expect(opening).toBeLessThanOrEqual(7);
    tram.doorsOpen = false;
    const closing = run(5);
    expect(closing).toBeGreaterThanOrEqual(16); expect(closing).toBeLessThanOrEqual(19);
  });
  it('pings an old tram’s bell for as long as its button is held, and rings the SL18’s twice a press', () => {
    play(0.1); expect(struck(() => { sound.bell(); play(2); })).toBe(2); // the SL18
    tram = new Tram(flat, 'clear', KINDS.sl79.drive); play(0.1);
    expect(struck(() => { sound.bell(); play(2); })).toBe(1); // a tap, one ping
    const held = struck(() => { sound.bell(false, 1, true); play(2); });
    expect(held).toBeGreaterThan(10); expect(held).toBeLessThan(20);
    expect(struck(() => { sound.pling(false); play(2); })).toBe(0);
    sound.bell(false, 1, true); play(0.5); play(2, true); // paused: it lets go
    expect(struck(() => play(2))).toBe(0);
  });
  it('rings by itself during farebrems, until the tram stands', () => {
    tram.v = 10; tram.farebrems = true;
    expect(started(() => play(1))).toBeGreaterThan(8);
    tram.v = 0;
    expect(started(() => play(1))).toBe(0);
  });
  it('lets go of the horn and stops the clock when paused, and goes on afterwards', () => {
    sound.horn(true); play(0.5);
    expect(loud()).toBeGreaterThan(0.1);
    play(2, true);
    expect([loud(), ctx.state]).toEqual([0, 'suspended']);
    play(0.5);
    expect(ctx.state).toBe('running');
    expect(loud()).toBeLessThan(0.05); // the horn does not come back by itself
  });
  it('swaps the tram for the car and back, without leaving either sounding', () => {
    const tones = () => ctx.sources.filter((s) => s.to === Infinity).map((s) => s.level() > 0.001);
    const car = (v: number, horn: boolean, quiet = false) => { for (let i = 0; i < 120; i++) { if (ctx.state === 'running') ctx.currentTime += 1 / 60; sound.drive({ v, vy: 0, work: 1, slide: 1, braking: false, airborne: false, inside: false, horn }, 'clear', quiet); } };
    tram.v = 10; tram.effort = 1; sound.horn(true); play(1);
    const byTram = tones();
    car(15, true);
    const byCar = tones();
    expect([byTram, byCar].every((l) => l.filter(Boolean).length >= 4)).toBe(true);
    expect(byTram.some((on, i) => on && byCar[i])).toBe(false);
    expect(started(() => car(-2, false))).toBe(3); // reversing beeps
    expect(started(() => car(2, false))).toBe(0);
    car(15, true, true);
    expect([loud(), ctx.state]).toEqual([0, 'suspended']);
    play(1);
    expect(tones().some((on, i) => on && byCar[i])).toBe(false);
  });
  it('rings in a tunnel, and nowhere else', () => {
    const walls = () => sound['echo'].gain.value, go = (within: number, quiet = false) => sound.update(tram, 0, false, quiet, false, within);
    tram.v = 10;
    go(0); expect(walls()).toBe(0);
    go(1 / 3); const part = walls(); go(1);
    expect(part).toBeGreaterThan(0); expect(walls()).toBeGreaterThan(part);
    go(1, true); expect(walls()).toBe(0);
    go(1); sound.walk(50, 'clear', false); expect(walls()).toBe(0);
    expect(ctx.delays).toHaveLength(2); expect(ctx.delays.every((d) => d.delayTime.value > 0.01 && d.delayTime.value < 0.1)).toBe(true);
  });
  it('starts the engine, changes up through the gears and back down, and never hunts between two', () => {
    const engine = new Engine(), seen: number[] = [];
    let v = 0, changes = 0;
    const go = (seconds: number, accel: number, work: number) => {
      for (let i = 0; i < seconds * 60; i++) {
        const { gear } = engine;
        v = Math.max(0, v + accel / 60);
        engine.step(1 / 60, { v, work, braking: work < 0 && v > 0.2, slide: 0 });
        if (engine.gear !== gear) { changes++; seen.push(engine.gear); }
        if (!(engine.crank > 0)) { expect(engine.rpm).toBeGreaterThan(780); expect(engine.rpm).toBeLessThanOrEqual(TOP_RPM); }
      }
    };
    go(0.5, 0, 0);
    expect(engine.crank).toBeGreaterThan(0);
    go(2, 0, 0);
    expect(engine.rpm).toBeCloseTo(IDLE_RPM, -1);
    go(9, 4, 1);
    expect(seen).toEqual([2, 3, 4, 5]);
    for (const speed of [4, 8, 12, 17, 23, 30, 40]) for (const work of [0.1, 0.5, 1]) {
      v = speed; go(4, 0, work); changes = 0; go(10, 0, work);
      expect(changes, `${speed} m/s at ${work}`).toBe(0);
    }
    go(12, -5, -1);
    expect([v, engine.gear]).toEqual([0, 1]);
    engine.step(1 / 60, { v: -2, work: -1, braking: false, slide: 0 });
    expect(engine.gear).toBe(-1);
  });
  it('falls silent at once in a hidden tab, where nothing is drawn', () => {
    page.hidden = true; hide();
    expect(ctx.state).toBe('suspended');
  });
  it('does not carry an announcement over into the next shift', async () => {
    const reply = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }));
    vi.stubGlobal('fetch', reply);
    const before = ctx.sources.length, waiting = sound.call({ where: 'inside', chime: true, pieces: nextStop('Solli') });
    const chime = ctx.sources.length - before;
    sound.start(); await waiting;
    expect(ctx.sources.length - before).toBe(chime);
    await sound.call({ where: 'inside', chime: true, pieces: nextStop('Solli') });
    const said = ctx.sources.at(-1)!;
    sound.start();
    expect(said.to).toBe(0);
  });
  it('stops the clock in a pause also when nothing is drawn any more', () => {
    play(1); play(1.1, true); // the picture is drawn for a second after the last key
    expect(ctx.state).toBe('running');
    for (let i = 0; i < 60; i++) { if (ctx.state === 'running') ctx.currentTime += 1 / 60; sound.rest(); }
    expect(ctx.state).toBe('suspended');
    play(0.1); expect(ctx.state).toBe('running');
    play(1.1, true); play(0.1); for (let i = 0; i < 60; i++) { ctx.currentTime += 1 / 60; sound.rest(); }
    expect(ctx.state).toBe('running'); // the time is counted anew in each pause
  });
  it('silences the assistant in the shop in a pause, and for good when the player is moved', async () => {
    let answer = (): void => {};
    const reply = () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
    vi.stubGlobal('fetch', vi.fn(async () => reply()));
    const foot = (quiet: boolean) => { ctx.currentTime += 1 / 60; sound.walk(50, 'clear', quiet); };
    foot(false); await sound.say('hei.m4a');
    const said = ctx.sources.at(-1)!;
    expect(said.level()).toBeGreaterThan(0.5);
    foot(true); expect(said.level()).toBe(0);
    foot(false); expect(said.level()).toBeGreaterThan(0.5);
    expect(said.to).toBe(Infinity); sound.hush(); expect(said.to).toBe(0);
    // One that is still on its way is not said either.
    vi.stubGlobal('fetch', vi.fn(() => new Promise((done) => { answer = () => done(reply()); })));
    const n = ctx.sources.length, late = sound.say('takk.m4a');
    sound.hush(); answer(); await late;
    expect(ctx.sources.length).toBe(n);
  });
});

it.skipIf(!existsSync('public/map/network.json'))('has a recording for every stop, every line and every other word of the loudspeakers', () => {
  const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
  const files = [...net.stops.map((s) => voiceFile(s.name)), ...net.lines.flatMap((l) => l.dirs.map((d) => voiceFile(d.to))), ...[...net.lines, ...METRO_PLAN].map((l) => lineVoice(l.id)), ...Object.keys(PHRASES)];
  expect([...new Set(files)].filter((f) => !existsSync(`public/voice/${f}`) && !UNRECORDED.includes(f))).toEqual([]);
  // The list of stops still waiting for a recording holds only stops, and none recorded since.
  for (const f of UNRECORDED) { expect(files, f).toContain(f); expect(existsSync(`public/voice/${f}`), f).toBe(false); }
});
