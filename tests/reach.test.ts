import { describe, expect, it } from 'vitest';
import { afar, distances, fogOf, REACH_UNIFORM, REACHES, reachNow, reachOf, SCALE, setReach } from '../src/reach';
import { airAt } from '../src/shade/air';
import type { Weather } from '../src/sim/tram';
import { FINE, READY, World } from '../src/world/world';

const WEATHERS: Weather[] = ['clear', 'rain', 'snow'], TIMES = [0, 0.25, 0.5, 0.75, 1];

describe('draw distance', () => {
  it('is saved with the rest of the choice and comes back the same', () => {
    for (const [r] of REACHES) expect(reachOf((JSON.parse(JSON.stringify({ weather: 'rain', fov: 72, reach: r })) as { reach: unknown }).reach)).toBe(r);
    for (const bad of [undefined, null, 3, 'very far', '', {}]) expect(reachOf(bad)).toBe('medium'); // never saved, or from before
  });

  it('is by default what it always was', () => {
    expect(distances('medium')).toEqual({ scale: 1, fog: 900, load: 1100, drop: 1400, forget: 2900, dome: 2000, far: 2500 });
    for (const w of WEATHERS) for (const t of TIMES) expect(fogOf('medium', w, t)).toEqual(airAt(w, t).fog);
    expect(reachOf(undefined)).toBe('medium');
    setReach('medium'); expect(afar(900)).toBe(900); expect(REACH_UNIFORM.value).toBe(1);
  });

  it('gives each step its own streaming radius, far plane and fog, further at each', () => {
    expect(REACHES.map(([r]) => r)).toEqual(['near', 'medium', 'far', 'farthest']);
    for (let i = 1; i < REACHES.length; i++) {
      const was = REACHES[i - 1][0], r = REACHES[i][0], a = distances(was), d = distances(r);
      for (const k of ['scale', 'fog', 'load', 'drop', 'forget'] as const) expect(d[k]).toBeGreaterThan(a[k]);
      for (const k of ['dome', 'far'] as const) if (i > 1) expect(d[k]).toBeGreaterThan(a[k]); else expect(d[k]).toBe(a[k]); // never nearer than they always were
      for (const w of WEATHERS) for (const end of [0, 1]) expect(fogOf(r, w, 0)[end]).toBeGreaterThan(fogOf(was, w, 0)[end]);
    }
  });

  it('hides where the drawn world ends with fog, in every weather at every time', () => {
    for (const [r] of REACHES) for (const w of WEATHERS) {
      const d = distances(r, w);
      expect(d.drop).toBeGreaterThan(d.load); expect(d.forget).toBeGreaterThan(d.drop); // let go of only well beyond where it is wanted
      expect(d.far).toBeGreaterThan(d.dome); // the sky is inside what the camera sees
      expect(d.dome).toBeGreaterThan(d.drop); // and beyond the town
      expect(d.fog).toBe(fogOf(r, w, 0)[1]);
      for (const t of TIMES) {
        const [from, to] = fogOf(r, w, t), clear = fogOf(r, 'clear', t)[1];
        expect(from).toBeLessThan(to);
        // The fog ends just inside the chunks loaded: nothing is left by the time they end, and it never cuts in close.
        expect(to).toBeLessThanOrEqual(d.load - 150); expect(to).toBeGreaterThanOrEqual(d.load - 250);
        expect(to / clear).toBeCloseTo(airAt(w, t).fog[1] / airAt('clear', t).fog[1], 9); // rain and snow as much foggier as ever
        expect(from / to).toBeCloseTo(airAt(w, t).fog[0] / airAt(w, t).fog[1], 9);
      }
    }
  });

  it('loads less in rain and snow, at every step, and clear weather as before', () => {
    expect(distances('medium', 'clear')).toEqual(distances('medium'));
    expect(distances('medium', 'rain')).toMatchObject({ load: 680, drop: 980, forget: 2480 });
    expect(distances('medium', 'snow')).toMatchObject({ load: 530, drop: 830, forget: 2330 });
    for (const [r] of REACHES) {
      const clear = distances(r, 'clear'), rain = distances(r, 'rain'), snow = distances(r, 'snow');
      for (const k of ['load', 'drop', 'forget', 'dome', 'far'] as const) { expect(rain[k]).toBeLessThan(clear[k]); expect(snow[k]).toBeLessThan(rain[k]); }
      expect(clear.load).toBe(SCALE[r] * 900 + 200); // as it was before the weather counted
    }
  });

  it('paints only chunks further off than Medium ever keeps coarser, and waits for no more than Far at the start', () => {
    expect(distances('medium').drop).toBeLessThanOrEqual(FINE); // so Medium's ground is as sharp as ever
    expect(distances('farthest').load).toBeGreaterThan(FINE + 300); // and the largest has something to save
    expect(READY).toBeGreaterThanOrEqual(distances('far').load); // up to Far the start waits for all the fog does not hide, as at Medium
  });

  it('paints the ground of far chunks coarser, and sharp again when they come near', () => {
    /** As in lost.test.ts: streaming only, no worker and no graphics. One chunk under the camera painted coarse, one 1750 m off painted sharp. */
    const w = Object.create(World.prototype) as { wanted(n: number): [string, string][]; resOf(key: string): number; setReach(r: string): void };
    Object.assign(w, {
      size: 500, weather: 'clear', reach: 'farthest', focus: [{ x: 250, z: 250 }], anchor: undefined, asked: new Map(), failed: new Map(), known: new Set(['0_0', '4_0']),
      nearTrack: new Set(), elsewhere: new Set(), tiles: new Map(), chunks: new Map([['0_0', { weather: 'clear', res: 256 }], ['4_0', { weather: 'clear', res: 1024 }]]),
    });
    const paints = () => w.wanted(500).filter(([kind]) => kind === 'paint');
    expect(paints()).toEqual([['paint', '0_0'], ['paint', '4_0']]); // the near one first
    expect([w.resOf('0_0'), w.resOf('4_0'), w.resOf('9_9')]).toEqual([1024, 256, 1024]); // what is not on the map is plain anyway
    Object.assign(w, { reach: 'medium', limits: undefined });
    expect(paints()).toEqual([['paint', '0_0']]); // beyond where Medium loads, nothing
    Object.assign(w, { reach: 'farthest', weather: 'snow', limits: undefined });
    expect(paints().map(([, key]) => key)).toEqual(['0_0']); // nor beyond where it loads in snow: 1750 m is past 2400 * 330 / 900 + 200
  });

  it('stretches what is lost in the fog as far as the fog, and back', () => {
    for (const [r] of REACHES) {
      setReach(r);
      expect(reachNow()).toBe(r);
      expect(afar(900)).toBeCloseTo(distances(r).fog, 9);
      expect(afar(480)).toBeCloseTo(fogOf(r, 'rain', 0)[1], 9);
      expect(REACH_UNIFORM.value).toBe(SCALE[r]);
    }
    setReach('medium');
    expect(afar(330)).toBe(330);
  });
});
