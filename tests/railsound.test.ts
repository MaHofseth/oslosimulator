import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { MX3000, MX6, SL79, SL95 } from '../src/sim/drives';
import { TRAM } from '../src/sim/tram';
import { Halls, nearest, townAt } from '../src/sound/ear';
import { Passing, type Passer } from '../src/sound/passing';
import { Closing, fading, RailSound, shifted, type Heard } from '../src/sound/rail';
import { RECORDINGS, Shelf, type Name } from '../src/sound/shelf';
import { answer, HALL, TUBE } from '../src/sound/space';
import { axlesOf, crying, groundOf, rolling, Switches } from '../src/sound/wheels';
import { MOST_TONES, voiceOf } from '../src/vehicle/voice';

const TYPES = [TRAM, SL95, SL79, MX3000, MX6], dir = 'public/sounds/rail';
const db = (x: number) => 20 * Math.log10(x);

/** Enough of Web Audio to see what is told to the gains and when things start. */
class Param { value = 0; steps: number[] = []; setValueAtTime(v: number) { this.value = v; } linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} setTargetAtTime(v: number) { this.steps.push(Math.abs(v - this.value)); this.value = v; } }
class Node { gain = new Param(); frequency = new Param(); Q = new Param(); pan = new Param(); playbackRate = new Param(); type = ''; buffer: unknown; loop = false; loopStart = 0; loopEnd = 0; from = -1; to = Infinity; connect(n: Node) { return n; } start(t = 0) { this.from = t; } stop(t = 0) { this.to = t; } }
class Context {
  currentTime = 0; sampleRate = 100; sources: Node[] = [];
  createGain = () => new Node(); createBiquadFilter = () => new Node(); createStereoPanner = () => new Node();
  createOscillator = () => { const n = new Node(); this.sources.push(n); return n; }; createBufferSource = () => this.createOscillator();
}
const shelf = (names: readonly Name[] = Object.keys(RECORDINGS) as Name[]) => ({ get: (n: Name) => (names.includes(n) ? ({ name: n, duration: 4 } as unknown as AudioBuffer) : undefined), load: async () => {}, span: () => [0.12, 4] as const }) as unknown as Shelf;
const rail = (from = shelf()) => { const ctx = new Context(); return { ctx, sound: new RailSound(ctx as unknown as BaseAudioContext, new Node() as unknown as AudioNode, from, {} as AudioBuffer) }; };
const heard = (h: Partial<Heard> = {}): Heard => ({ type: TRAM, v: 10, s: 1000, work: 0, curvature: 0, wet: false, snow: false, loose: false, within: 0, ground: 'street', ear: { place: 'cab' }, gaps: [], ...h });
const run = (r: ReturnType<typeof rail>, seconds: number, h: Heard, quiet = false) => { for (let i = 0; i < seconds * 60; i++) { r.ctx.currentTime += 1 / 60; h.s += h.v / 60; r.sound.update(h, quiet); } };

describe('the recordings', () => {
  it('are all there, are all used, and are small', () => {
    const files = Object.values(RECORDINGS).map((r) => r.file).sort();
    expect(readdirSync(dir).filter((f) => !f.startsWith('.')).sort()).toEqual(files);
    expect(files.reduce((n, f) => n + statSync(`${dir}/${f}`).size, 0)).toBeLessThan(1_000_000);
  });
  it('are free to use, and those that ask to be named are, with their licence', () => {
    const readme = readFileSync('README.md', 'utf8'), page = readFileSync('index.html', 'utf8');
    for (const r of Object.values(RECORDINGS)) {
      const [id, by, licence] = r.from; expect(['CC0', 'CC BY 4.0', 'CC BY 3.0']).toContain(licence);
      expect(readme, r.file).toContain(by);
      if (licence !== 'CC0') { expect(readme).toContain(`freesound.org/s/${id}`); expect(page, r.file).toContain(by); expect(page).toContain(licence); }
    }
  });
  it('are fetched once, when asked for, and a loop that is missing gives way to the spare one', async () => {
    const asked: string[] = [], old = globalThis.fetch;
    globalThis.fetch = (async (url: string) => { asked.push(url); return { ok: !url.includes('mx-roll') && !url.includes('air'), status: 404, arrayBuffer: async () => new ArrayBuffer(1) }; }) as unknown as typeof fetch;
    try {
      const spare = { duration: 2 } as AudioBuffer, real = { duration: 6 } as AudioBuffer, s = new Shelf({ decodeAudioData: async () => real } as unknown as BaseAudioContext, spare, '/x/');
      expect(s.get('mxIdle')).toBeUndefined(); s.get('mxIdle'); await s.load('mxIdle'); await s.load('mxRoll'); await s.load('air');
      expect(asked).toEqual(['/x/sounds/rail/mx-idle.m4a', '/x/sounds/rail/mx-roll.m4a', '/x/sounds/rail/air.m4a']);
      expect([s.get('mxIdle'), s.get('mxRoll'), s.get('air')]).toEqual([real, spare, undefined]);
      expect(s.span('mxRoll', spare)).toEqual([0, 2]); expect(s.span('mxIdle', real)[1]).toBeCloseTo(5.67);
    } finally { globalThis.fetch = old; }
  });
  it('are only those of the vehicle that is ridden', () => {
    const asked: Name[] = [], s = { ...shelf(), load: async (n: Name) => { asked.push(n); } } as unknown as Shelf, { sound } = rail(s);
    void sound.need(TRAM); expect(asked.some((n) => n.startsWith('mx') || n.startsWith('sl79') || n === 'air')).toBe(false);
    asked.length = 0; void sound.need(MX3000); expect(asked).toContain('mxTunnel'); expect(asked.some((n) => n.startsWith('tram') || n.startsWith('sl79'))).toBe(false);
  });
});

describe('wheels', () => {
  it('stand under their trams, two by two', () => {
    expect(TYPES.map((t) => axlesOf(t).length)).toEqual([6, 8, 6, 12, 24]);
    for (const t of TYPES) { const at = axlesOf(t).map(([o]) => o); expect(Math.min(...at)).toBeGreaterThan(1); expect(Math.max(...at)).toBeLessThan(t.length - 1); expect(at).toEqual([...at].sort((a, b) => a - b)); }
  });
  it('roll 9 dB louder at twice the speed', () => {
    for (const v of [4, 7, 10]) expect(db(rolling(2 * v) / rolling(v))).toBeCloseTo(9, 0);
    expect(rolling(0)).toBe(0); expect(rolling(13.9)).toBeCloseTo(1, 2);
  });
  it('cry in tight curves only, on dry rails, and not at a crawl', () => {
    expect(crying(1 / 25, 5, false)).toBe(1); expect(crying(-1 / 25, 5, false)).toBe(1);
    expect(crying(1 / 100, 10, false)).toBe(0); expect(crying(1 / 25, 5, true)).toBe(0); expect(crying(1 / 25, 0.5, false)).toBe(0);
    expect(crying(1 / 50, 5, false)).toBeGreaterThan(0); expect(crying(1 / 50, 5, false)).toBeLessThan(crying(1 / 30, 5, false));
  });
  it('know what they roll on', () => { expect([groundOf({}), groundOf({ third: true }), groundOf({ third: true, tunnel: true }), groundOf({ bridge: true }), groundOf(undefined)]).toEqual(['street', 'ballast', 'tunnel', 'bridge', 'street']); });

  // Three edges of 50 m in a row, and a branch where the first two meet.
  const net = { edges: [{ a: 0, b: 1, length: 50 }, { a: 1, b: 2, length: 50 }, { a: 2, b: 3, length: 50 }, { a: 1, b: 4, length: 50 }] } as unknown as NetworkData;
  const way = { locate: (s: number) => ({ edge: Math.min(2, Math.max(0, Math.floor(s / 50))), dir: 1 as const, s: ((s % 50) + 50) % 50 }) };
  it('find the switches they have passed, and forget them once the whole train is over', () => {
    for (const step of [0.2, -0.2]) {
      const switches = new Switches(net); let gaps: readonly number[] = []; const seen: number[] = [];
      for (let s = step > 0 ? 40 : 60; s > 0 && s < 130; s += step) { gaps = switches.passed(way, s, 30); for (const g of gaps) if (!seen.some((p) => Math.abs(p - g) < 1)) seen.push(g); if (step > 0 && s > 90) expect(gaps).toEqual([]); }
      expect(seen).toHaveLength(1); expect(seen[0]).toBeCloseTo(50, 5); // and not where the second and the third meet
    }
  });
  it('knock over a gap one after the other, in the rhythm of the axles', () => {
    for (const type of TYPES) {
      const r = rail(), h = heard({ type, v: 10, s: 1000, gaps: [1005] });
      run(r, 14, h); expect(r.sound.heard.knocks).toBe(axlesOf(type).length);
      const at = r.ctx.sources.filter((s) => s.to < Infinity && (s.buffer as { name?: string })?.name === 'knocks').map((s) => s.from).sort((a, b) => a - b), o = axlesOf(type).map(([x]) => x);
      at.slice(1).forEach((t, i) => expect(t - at[i]).toBeCloseTo((o[i + 1] - o[i]) / 10, 1));
      run(r, 5, { ...h, v: 0 }); expect(r.sound.heard.knocks).toBe(o.length);
    }
  });
});

describe('a tram as heard', () => {
  it('has tones that climb with the speed, never too many, and always in the same places', () => {
    for (const t of TYPES) { const n = voiceOf(t).tones(0, 0).length; expect(n).toBeLessThanOrEqual(MOST_TONES); for (let v = 0; v < 24; v += 0.7) for (const w of [-1, 0, 1]) expect(voiceOf(t).tones(v, w)).toHaveLength(n); }
    // As measured: the SL79's choppers at 250 Hz whatever the speed, and its gears at some 660 Hz at 47 km/h.
    const [slow, fast] = [3, 9].map((v) => voiceOf(SL79).tones(v, -1)); expect(slow[0][0]).toBe(fast[0][0]); expect(Math.abs(slow[0][0] - 250)).toBeLessThan(2);
    expect(Math.abs(voiceOf(SL79).tones(13.2, 0)[5][0] - 660)).toBeLessThan(10); expect(voiceOf(SL79).tones(9, 0)[0][1]).toBe(0);
  });
  it('never jumps in loudness while it speeds up and slows down', () => {
    for (const type of TYPES) {
      const r = rail(), h = heard({ type, v: 0 }); run(r, 1, h);
      const sum = () => Math.hypot(r.sound.rest.gain.gain.value, r.sound.roll.gain.gain.value); let was = sum();
      for (let i = 0; i < 1200; i++) { h.v = i < 600 ? i / 30 : (1200 - i) / 30; h.work = i < 600 ? 1 : -1; run(r, 1 / 60, h); expect(Math.abs(db(sum() / was))).toBeLessThan(1); was = sum(); }
    }
  });
  it('is dull in the cab, open outside, and fades with the distance', () => {
    const r = rail(), hull = () => r.sound['hull'].frequency.value, open = () => r.sound['open'].gain.value;
    run(r, 0.2, heard()); const cab = hull(); expect(open()).toBe(0);
    run(r, 0.2, heard({ ear: { place: 'saloon' } })); expect(hull()).toBeGreaterThan(cab);
    run(r, 0.2, heard({ ear: { place: 'out', away: 5 } })); const near = open(); expect(r.sound['aboard'].gain.value).toBe(0); expect(r.sound.outer.gain.gain.value).toBeGreaterThan(0);
    run(r, 0.2, heard({ ear: { place: 'out', away: 60 } })); expect(open()).toBeLessThan(near / 3); expect(open()).toBeGreaterThan(0);
  });
  it('says nothing when told to, or on a wet curve, and rolls softer in snow', () => {
    const r = rail(), roll = () => r.sound.roll.gain.gain.value; run(r, 1, heard({ curvature: 0.04, v: 6 })); const dry = roll(); expect(r.sound.cry.gain.gain.value).toBeGreaterThan(0);
    run(r, 1, heard({ curvature: 0.04, v: 6, wet: true })); expect(r.sound.cry.gain.gain.value).toBe(0);
    run(r, 1, heard({ curvature: 0.04, v: 6, snow: true })); expect(roll()).toBeLessThan(dry);
    run(r, 1, heard({ curvature: 0.04, v: 6 }), true); for (const b of [r.sound.rest, r.sound.roll, r.sound.outer, r.sound.cry]) expect(b.gain.gain.value).toBe(0);
  });
  it('keeps one source a loop however long it runs, and changes them without leaving any behind', () => {
    const r = rail(), alive = () => r.ctx.sources.filter((s) => s.from >= 0 && s.to > r.ctx.currentTime).length;
    run(r, 2, heard({ v: 8, type: TRAM })); const n = alive(); run(r, 20, heard({ v: 8, type: TRAM })); expect(alive()).toBe(n);
    run(r, 2, heard({ v: 8, type: SL79 })); expect(alive()).toBe(n);
  });
  it('makes do without the recordings', () => { const r = rail(shelf([])); run(r, 3, heard({ gaps: [1010] })); expect(r.sound.heard.knocks).toBeGreaterThan(0); expect(r.sound.doors(true)).toBe(false); expect(r.sound.air(0.1, 0)).toBe(false); });
});

describe('those that go by', () => {
  const nodes = () => { const ctx = new Context(); return { ctx, all: new Passing(ctx as unknown as BaseAudioContext, shelf(), [new Node() as unknown as AudioNode]) }; };
  const one = (away: number, v = 12): Passer => ({ id: {}, type: TRAM, v, work: 0, away, side: 0.5 });
  it('sound higher coming than going', () => {
    expect(shifted(14)).toBeGreaterThan(1.03); expect(shifted(14)).toBeLessThan(1.06); expect(shifted(-14)).toBeLessThan(0.97); expect(shifted(0)).toBe(1);
    const c = new Closing(); let x = -60, up = 0, down = 0;
    for (let i = 0; i < 600; i++) { x += 0.2; const k = c.step(Math.hypot(x, 4), i / 60, 14); if (i === 200) up = k; if (i === 500) down = k; }
    expect(up).toBeCloseTo(12, 0); expect(down).toBeCloseTo(-12, 0);
    c.step(500, 10.02, 14); expect(Math.abs(c.value)).toBeLessThanOrEqual(14); // a camera that jumps is no train
  });
  it('are two at most, the nearest, and each keeps its voice', () => {
    const { ctx, all } = nodes(), [a, b, c] = [one(10), one(20), one(30)], step = (l: Passer[]) => { ctx.currentTime += 1 / 60; all.update(l, false); }, who = () => all.voices.map((v) => v.who);
    step([c, b, a]); expect(new Set(who())).toEqual(new Set([a.id, b.id])); const first = who();
    a.away = 25; step([a, b, c]); expect(who()).toEqual(first);
    a.away = 90; step([a, b, c]); expect(new Set(who())).toEqual(new Set([b.id, c.id])); expect(who()[first.indexOf(b.id)]).toBe(b.id);
    step([]); expect(who()).toEqual([undefined, undefined]);
  });
  it('fade evenly', () => { for (let d = 0; d < 150; d++) { expect(fading(d + 1)).toBeLessThanOrEqual(fading(d)); expect(fading(d) - fading(d + 1)).toBeLessThan(0.05); } expect(fading(0)).toBe(1); expect(fading(150)).toBeLessThan(0.06); });
});

describe('the place around', () => {
  it('has walls that die away in their own time, with as much energy each', () => {
    let seed = 1; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, energy = (x: Float32Array) => x.reduce((s, v) => s + v * v, 0);
    for (const room of [TUBE, HALL]) { const a = answer(room, 8000, random), n = a.length / 4; expect(energy(a)).toBeCloseTo(1, 3); const parts = [0, 1, 2, 3].map((k) => energy(a.slice(k * n, (k + 1) * n))); for (let k = 1; k < 4; k++) expect(parts[k]).toBeLessThan(parts[k - 1] / 5); }
    expect(HALL.rings).toBeGreaterThan(TUBE.rings);
  });
  it('finds the nearest part of a train and its side', () => {
    const body = [0, 10, 20, 30].map((z) => ({ x: 5, y: 0, z })), right = { x: 1, z: 0 };
    const at = nearest(body, { x: 0, y: 0, z: 14 }, right); expect(at.away).toBeCloseTo(5); expect(at.side).toBeGreaterThan(0.7);
    expect(nearest(body, { x: 45, y: 0, z: 50 }, right).side).toBeLessThan(-0.8); expect(nearest(body, { x: 5, y: 0, z: 50 }, right).away).toBeCloseTo(20);
    expect(townAt(700, 500)).toBe(1); expect(townAt(9000, -9000)).toBe(0.25);
  });
  it.skipIf(!existsSync('public/map/network.json'))('has halls at the stations underground, and none in the street or in between', () => {
    const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), halls = new Halls(net); let deep = 0;
    for (const s of net.stops) {
      const e = net.edges[s.edge], i = Math.round((Math.max(0, Math.min(e.length, (s.from + s.to) / 2)) / e.length) * (e.p.length / 2 - 1)), p = { x: e.p[i * 2], y: e.y[Math.round((i / (e.p.length / 2 - 1)) * (e.y.length - 1))], z: e.p[i * 2 + 1] };
      if (e.tunnel) { deep++; expect(halls.at(p), s.name).toBeGreaterThan(0.9); expect(halls.at({ ...p, y: p.y + 30 }), s.name).toBe(0); }
    }
    expect(deep).toBeGreaterThan(10); expect(halls.at({ x: 20_000, y: 0, z: 0 })).toBe(0);
  });
});
