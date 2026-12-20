import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { airAt, CLOUDS, isSmall, Pace, RIPPLES, within } from '../src/shade/air';
import { FIELDS, PATCHES, patch, SKY } from '../src/shade/chunks';
import { weatherMap } from '../src/shade/noise';
import { Roofs, SPAN } from '../src/shade/roofs';
import type { Weather } from '../src/sim/tram';

const ALL: Weather[] = ['clear', 'rain', 'snow'], TIMES = [0, 0.2, 0.5, 0.62, 0.75, 0.9, 1];
const light = (c: string) => [1, 3, 5].reduce((sum, i) => sum + parseInt(c.slice(i, i + 2), 16), 0) / 765;

describe('changes to the shaders of three.js', () => {
  const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
  // After a new version of three.js one of these may fail: the piece has changed, and all effects would stay off without a word in the game.
  it.each(PATCHES.map((p) => [p.chunk, p] as const))('%s is still as expected', (chunk, { from, has }) => {
    for (const h of has ?? [from!]) expect(chunks[chunk].split(h).length).toBe(2);
  });
  it('applies all of them, or none', () => {
    const copy = { ...chunks };
    expect(patch(copy)).toEqual([]);
    expect(copy.lights_fragment_begin).toContain('airLight()'); expect(copy.lights_fragment_begin).toContain('airSide('); expect(copy.lights_fragment_begin).toContain('airBeam(');
    expect(copy.fog_fragment).toContain('airSky(');
    const odd = { ...chunks, fog_vertex: 'something new' }, before = { ...odd };
    expect(patch(odd)).toHaveLength(1);
    expect(odd).toEqual(before);
  });
  it('reads no number that is not there', () => {
    for (const [, i] of (SKY + PATCHES.map((p) => p.to).join()).matchAll(/\bair\[(\d+)\]/g)) expect(Number(i)).toBeLessThanOrEqual(FIELDS);
  });
  it('is as long in every shader that declares it, or whatever uses that one is not drawn', () => {
    const files = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(50);
    for (const [name, code] of Object.entries(files)) expect(code, name).not.toMatch(/vec4 air\[\d/);
  });
  it('is used by all materials with fog', () => {
    for (const { fragmentShader } of [THREE.ShaderLib.standard, THREE.ShaderLib.lambert, THREE.ShaderLib.basic]) expect(fragmentShader).toContain('#include <fog_pars_fragment>');
  });
});

describe('air', () => {
  it('is complete in every weather at every time', () => {
    for (const w of ALL) {
      const keys = Object.keys(airAt('clear', 0)).sort();
      for (const t of TIMES) {
        const a = airAt(w, t);
        expect(Object.keys(a).sort()).toEqual(keys);
        for (const v of Object.values(a).flat()) if (typeof v === 'string') expect(v).toMatch(/^#[0-9a-f]{6}$/); else expect(Number.isFinite(v)).toBe(true);
        expect(a.fog[0]).toBeLessThan(a.fog[1]); expect(a.fog[1]).toBeLessThanOrEqual(900); // the town is loaded no further out
        expect(a.from[1]).toBeGreaterThan(40); expect(Math.hypot(...a.from)).toBeGreaterThan(150);
      }
      expect(airAt(w, 0).wet).toBe(w === 'rain' ? 1 : 0);
    }
  });
  it('gets darker towards the night, without a jump', () => {
    for (const w of ALL) {
      const at = (t: number) => { const a = airAt(w, t); return { sky: light(a.haze) + light(a.zenith), sun: a.sun, fill: a.fill }; };
      expect(at(1).sky).toBeLessThan(at(0.5).sky); expect(at(0.5).sky).toBeLessThan(at(0).sky);
      for (let t = 0; t < 1; t += 0.01) { const a = at(t), b = at(t + 0.01); expect(Math.abs(a.sky - b.sky)).toBeLessThan(0.05); expect(Math.abs(a.sun - b.sun)).toBeLessThan(0.12); expect(Math.abs(a.fill - b.fill)).toBeLessThan(0.05); }
      // When the light changes from the sun to the moon there is none.
      expect(airAt(w, 0.75).sun).toBeLessThan(0.01);
    }
  });
  it('keeps places far out small enough for a shader', () => {
    for (const v of [-12345.6, -0.001, 0, 9999.9]) for (const tile of [CLOUDS, RIPPLES]) { const p = within(v, tile); expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1); expect((((p * tile - v) / tile) % 1 + 1.5) % 1).toBeCloseTo(0.5, 6); }
  });
});

describe('the simple version', () => {
  it('is for phones from the start', () => {
    expect(isSmall(390, 844, true)).toBe(true); expect(isSmall(1024, 768, true)).toBe(true); expect(isSmall(800, 400, false)).toBe(true); expect(isSmall(1440, 900, false)).toBe(false);
  });
  const run = (pace: Pace, dts: number[]) => dts.filter((dt) => pace.tick(dt)).length;
  it('takes over once when pictures stay slow, and only then', () => {
    expect(run(new Pace(), Array(5000).fill(1 / 60))).toBe(0);
    expect(run(new Pace(), Array.from({ length: 5000 }, (_, i) => (i % 5 ? 1 / 60 : 0.05)))).toBe(0); // a stutter now and then
    expect(run(new Pace(), Array(5000).fill(0.2))).toBe(0); // the window was out of sight
    const slow = new Pace();
    expect(run(slow, Array(5000).fill(0.04))).toBe(1);
    expect(run(slow, Array(5000).fill(0.04))).toBe(0);
  });
});

describe('the picture of the weather', () => {
  const size = 64, m = weatherMap(size), at = (x: number, y: number, c: number) => m[(((y + size) % size) * size + ((x + size) % size)) * 4 + c];
  it('repeats without a seam', () => {
    for (const c of [0, 1]) {
      let seam = 0, inside = 0;
      for (let i = 0; i < size; i++) { seam += Math.abs(at(0, i, c) - at(-1, i, c)) + Math.abs(at(i, 0, c) - at(i, -1, c)); inside += Math.abs(at(20, i, c) - at(19, i, c)) + Math.abs(at(i, 31, c) - at(i, 30, c)); }
      expect(seam).toBeLessThan(inside * 1.8);
    }
  });
  it('has as many clouds as asked for, and waves that lean no way more than another', () => {
    let over = 0; const lean = [0, 0];
    for (let i = 0; i < size * size; i++) { if (m[i * 4] > 0.6 * 255) over++; lean[0] += m[i * 4 + 2] - 127.5; lean[1] += m[i * 4 + 3] - 127.5; }
    expect(over / size / size).toBeCloseTo(0.4, 1);
    for (const l of lean) expect(Math.abs(l / size / size)).toBeLessThan(2);
  });
});

describe('the picture of what is under a roof', () => {
  const bridge = (x: number, z: number) => (Math.abs(x - 3000) < 8 && Math.abs(z + 2000) < 40 ? 110 : undefined);
  const read = (r: Roofs, x: number, z: number) => { const n = SPAN / 2, m = (v: number) => ((Math.floor(v / 2) % n) + n) % n, k = (m(z) * n + m(x)) * 2, d = r.texture.image.data as Uint16Array; return [THREE.DataUtils.fromHalfFloat(d[k]), THREE.DataUtils.fromHalfFloat(d[k + 1])]; };
  it('follows the eye, and forgets what is left behind', () => {
    const r = new Roofs(bridge);
    r.update(0, 0, 1e6); expect(r.any).toBe(false);
    r.update(2950, -2000, 1e6); expect(r.any).toBe(true);
    expect(read(r, 3001, -1999)).toEqual([1, 110]); expect(read(r, 3013, -1999)).toEqual([0, 0]);
    r.update(3000 + SPAN, -2000, 1e6); expect(r.any).toBe(false); expect(read(r, 3001, -1999)).toEqual([0, 0]);
  });
  it('looks up only so much at a time, and gets there', () => {
    let asked = 0; const r = new Roofs((x, z) => { asked++; return bridge(x, z); });
    r.update(2950, -2000, 500); expect(asked).toBe(500);
    for (let i = 0; i < 40; i++) r.update(2950 + i * 0.4, -2000, 500);
    expect(read(r, 3001, -1999)).toEqual([1, 110]);
    const before = asked; r.update(2950 + 39 * 0.4, -2000, 500); expect(asked).toBe(before);
  });
});
