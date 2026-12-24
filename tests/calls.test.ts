/** What the loudspeakers say and when, on whole lines driven by the autopilot; and that they never talk over each other. */
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NetworkData } from '../src/map';
// @ts-expect-error: plain JavaScript, no types
import { SAID } from '../tools/pronounce.mjs';
import { autopilot } from '../src/sim/autopilot';
import { BEFORE_BRAKES, BRAKES, due, METRO, TRAM, nextStop, thisIs, wideGaps } from '../src/sim/calls';
import { Caller } from '../src/sim/caller';
import { MX3000, SL79 } from '../src/sim/drives';
import { withMetro } from '../src/sim/metrolines';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import type { Drive } from '../src/sim/tram';
import { heardAt, Speakers, type Message } from '../src/sound/speaker';
import { voiceFile } from '../src/voicefile';

const files = (m: { pieces: readonly { file: string }[] }) => m.pieces.map((p) => p.file.replace('.m4a', ''));

describe('what is said', () => {
  it('on board is the name alone, and more only at the last stop and where the gap is wide', () => {
    expect(files({ pieces: nextStop('Majorstuen') })).toEqual(['majorstuen']);
    expect(files({ pieces: nextStop('Ljabru', { last: true }) })).toEqual(['ljabru', 'siste-holdeplass']);
    expect(files({ pieces: nextStop('Frognerseteren', { last: true, metro: true, gap: true }) })).toEqual(['frognerseteren', 'siste-stasjon', 'avstand']);
    expect(files({ pieces: thisIs('2', 'Østerås') })).toEqual(['linje-2', 'osteras']);
  });
  it('comes some seconds before the stop, sooner the faster it goes and before the brakes go on, and not for a stop run past', () => {
    /** Metres before the stop where it is called, holding a speed. */
    const from = (v: number, metro: boolean) => { let d = 900; while (d > 0 && !due(d, v, metro)) d -= 0.5; return d; };
    const seconds = (v: number, metro: boolean) => from(v, metro) / v + v / 2 / BRAKES;
    for (const [kmh, metro] of [[20, false], [35, false], [50, false], [40, true], [70, true]] as const) expect(seconds(kmh / 3.6, metro), `${kmh} km/h`).toBeCloseTo(metro ? METRO : TRAM, -1);
    for (const v of [6, 14, 20, 27]) for (const metro of [false, true]) expect(from(v, metro) - (v * v) / 2 / BRAKES, `${v} m/s`).toBeGreaterThanOrEqual(BEFORE_BRAKES * v - 0.6);
    expect(due(20, 14, false)).toBe(false); // at 50 km/h, 20 m before it: nobody stops there any more
    expect([due(-3, 5, false), due(40, 0, false), due(3, 1, true)]).toEqual([false, false, true]);
  });
});

describe.skipIf(!existsSync('public/map/network.json'))('on the map', () => {
  const raw: NetworkData = withMetro(JSON.parse(readFileSync('public/map/network.json', 'utf8'))), network = new Network(raw);
  /** Drives a line to its end and writes down what is said, where the train was then, and how it went on. */
  function ride(line: string, type?: Drive, doing: (s: Service) => void = () => {}) {
    const said: { m: Message; at: string; toStop: number; time: number }[] = [], service = new Service(network, { kind: 'line', line, dir: 0 }, 'clear', undefined, type);
    const caller = new Caller(raw, (m) => said.push({ m, at: service.current?.site.name ?? '', toStop: service.toStop, time: service.time }));
    service.onDoors = (open) => caller.doors(service, open);
    caller.begin(service);
    for (let i = 0; i < 60 * 60 * 90 && !service.finished; i++) { autopilot(service); doing(service); service.step(1 / 60); caller.step(service); }
    expect(service.finished).toBe(true);
    return { said, stops: service.route.map((r) => r.site.name) };
  }
  it('every stop of a tram line but the first is called once, in order, before the tram is there', () => {
    const { said, stops } = ride('19'), inside = said.filter((s) => s.m.where === 'inside');
    expect(inside.map((s) => files(s.m)[0])).toEqual(stops.slice(1).map((n) => voiceFile(n).replace('.m4a', '')));
    for (const s of inside) { expect(s.toStop, s.at).toBeGreaterThan(8); expect(s.toStop, s.at).toBeLessThan(260); expect(s.m.chime).toBe(true); }
    expect(inside.filter((s) => files(s.m).includes('siste-holdeplass')).map((s) => s.at)).toEqual([stops.at(-1)]);
    expect(inside.flatMap((s) => files(s.m))).not.toContain('avstand');
    // The platforms hear line and end at every stop where one gets on, but not from the old trams.
    const outside = said.filter((s) => s.m.where === 'platform');
    expect(outside.length).toBeGreaterThanOrEqual(stops.length - 2);
    expect(new Set(outside.map((s) => files(s.m).join(' ')))).toEqual(new Set([`linje-19 ${voiceFile(raw.lines.find((l) => l.id === '19')!.dirs[0].to).replace('.m4a', '')}`]));
  }, 120_000);
  it('an old tram says nothing to the platform', () => { expect(ride('19', SL79).said.filter((s) => s.m.where === 'platform')).toEqual([]); }, 120_000);
  it('line 1 has every station called, warns of the gap in the hills, and says “siste stasjon” at its end', () => {
    const { said, stops } = ride('1', MX3000), inside = said.filter((s) => s.m.where === 'inside'), gap = inside.filter((s) => files(s.m).includes('avstand')).map((s) => s.at);
    expect(inside.map((s) => s.at)).toEqual(stops.slice(1));
    expect(gap).toEqual(expect.arrayContaining(['Midtstuen', 'Gulleråsen', 'Vettakollen', 'Nationaltheatret']));
    expect(gap).not.toContain('Stortinget'); expect(gap.length).toBeLessThan(stops.length * 0.6);
    expect(files(inside.at(-1)!.m)).toContain('siste-stasjon');
  }, 120_000);
  it('the gap is wide at some stations of the metro and at no tram stop', () => {
    const wide = wideGaps(raw);
    expect(wide.size).toBeGreaterThan(20); expect(wide.size).toBeLessThan(80);
    for (const s of raw.stops) if (wide.has(s.id)) expect(raw.edges[s.edge].third, s.name).toBe(true);
  });
  it('the pronunciations are of stops there are, in signs the voice knows', () => {
    const names = new Set(raw.stops.map((s) => s.name));
    for (const [name, said] of Object.entries(SAID as Record<string, string>)) {
      expect(names.has(name), name).toBe(true);
      expect(said, name).toMatch(/^[ˈˌːʲ abdefhijklmnoprstuvxyøŋœɑɔəɛɡɪʃʉʊ]+$/);
      // One main stress to a word, and none without.
      for (const word of said.split(' ')) expect(word.match(/ˈ/g), `${name}: ${word}`).toHaveLength(1);
    }
  });
});

describe('the loudspeakers', () => {
  /** Just enough of Web Audio to see what is said when. */
  class Param { value = 0; setValueAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} setTargetAtTime(v: number) { this.value = v; } }
  let ctx: { currentTime: number }, heard: { from: number; to: number; file: string }[], speakers: Speakers;
  const LONG = 1, node = () => ({ gain: new Param(), frequency: new Param(), Q: new Param(), connect: (n: unknown) => n });
  const pass = async (seconds: number, busy = () => false, quiet = false) => { for (let i = 0; i < seconds * 30; i++) { ctx.currentTime += 1 / 30; speakers.update({ place: 'saloon', near: 1, open: 0 }, quiet, busy()); await Promise.resolve(); if (i % 5 === 0) await new Promise((r) => setTimeout(r)); } };
  beforeEach(() => {
    heard = [];
    vi.stubGlobal('fetch', async (url: string) => ({ ok: !url.includes('nowhere'), status: 404, arrayBuffer: async () => url }));
    const source = () => { const s = { ...node(), buffer: undefined as { duration: number; file: string } | undefined, start: (t: number) => { if (s.buffer) heard.push(s.it = { from: t, to: t + s.buffer.duration, file: s.buffer.file }); }, stop: (t?: number) => { if (s.it && t === undefined) s.it.to = Math.min(s.it.to, ctx.currentTime); }, it: undefined as undefined | (typeof heard)[number] }; return s; };
    ctx = Object.assign({ currentTime: 0 }, {
      sampleRate: 100, createGain: node, createBiquadFilter: node, createConvolver: node, createOscillator: () => ({ ...node(), start() {}, stop() {} }), createBufferSource: source,
      createBuffer: (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) }), decodeAudioData: async (url: unknown) => ({ duration: LONG, file: String(url).split('/').at(-1)!.replace('.m4a', '') }),
    });
    speakers = new Speakers(ctx as unknown as BaseAudioContext, node() as unknown as AudioNode, node() as unknown as AudioNode);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('say one message at a time, the next when the one before is over', async () => {
    void speakers.call({ where: 'inside', chime: true, pieces: nextStop('Ljabru', { last: true }) });
    void speakers.call({ where: 'platform', pieces: thisIs('19', 'Ljabru') });
    await pass(12);
    expect(heard.map((h) => h.file)).toEqual(['ljabru', 'siste-holdeplass', 'linje-19', 'ljabru']);
    heard.slice(1).forEach((h, i) => expect(h.from).toBeGreaterThan(heard[i].to));
    expect(heard[0].from).toBeGreaterThan(1); // after the chime
  });
  it('drop what has come to be of no use, and keep only the newest that waits', async () => {
    let there = true;
    void speakers.call({ where: 'inside', chime: true, pieces: nextStop('Solli') });
    void speakers.call({ where: 'inside', chime: true, pieces: nextStop('Skillebekk') });
    void speakers.call({ where: 'inside', chime: true, pieces: nextStop('Skarpsno'), still: () => there });
    there = false;
    await pass(8);
    expect(heard.map((h) => h.file)).toEqual(['solli']);
  });
  it('are silent while the doors’ own words are said, and stop talking to the platform then', async () => {
    void speakers.call({ where: 'platform', pieces: thisIs('2', 'Østerås') });
    await pass(2);
    const shut = ctx.currentTime;
    void speakers.call({ where: 'inside', chime: true, pieces: nextStop('Røa') });
    await pass(1.5, () => true);
    for (const h of heard) expect(h.to).toBeLessThanOrEqual(shut + 0.1);
    void speakers.call({ where: 'inside', chime: true, pieces: nextStop('Røa') });
    await pass(6);
    expect(heard.at(-1)!.file).toBe('roa'); expect(heard.at(-1)!.from).toBeGreaterThan(shut + 1.5);
  });
  it('go on after a recording that is missing, and are still at once when hushed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    void speakers.call({ where: 'inside', chime: true, pieces: [{ file: 'nowhere.m4a', gap: 0 }] });
    await pass(4);
    void speakers.call({ where: 'inside', chime: true, pieces: nextStop('Jar') });
    await pass(1.5); speakers.hush(); const now = ctx.currentTime; await pass(4);
    expect(heard.map((h) => h.file)).toEqual(['jar']); expect(heard[0].to).toBeLessThanOrEqual(now);
  });
  it('are clear in the saloon, softer in the cab, and muffled outside, less so with the doors open', () => {
    const at = (place: 'cab' | 'saloon' | 'out', open = 0, near = 1) => heardAt('inside', { place, near, open }), out = heardAt('platform', { place: 'out', near: 1, open: 1 });
    for (const k of ['level', 'cut'] as const) { expect(at('saloon')[k]).toBeGreaterThan(at('cab')[k]); expect(at('cab')[k]).toBeGreaterThan(at('out', 1)[k]); expect(at('out', 1)[k]).toBeGreaterThan(at('out')[k]); }
    expect(at('out', 1, 0.2).level).toBeLessThan(at('out', 1).level);
    expect(out.level).toBe(1); expect(heardAt('platform', { place: 'saloon', near: 1, open: 0 }).level).toBeLessThan(0.1);
  });
});
