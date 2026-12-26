/** Squares are painted in a colour that nothing else has, from which the shader reads how their slabs lie: see `slabs` in palette.ts. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData } from '../src/map';
import { lie } from '../src/world/ground';
// @ts-expect-error: plain JavaScript
import { lie as mapped } from '../tools/world.mjs';
import { asphalt, LIES, PALETTES, slabs } from '../src/world/palette';

const light = (c: number): number => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const linear = (css: string): number[] => (css.startsWith('#') ? [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)) : css.match(/\d+/g)!.map(Number)).map(light);
/** As the shader does it. */
const read = ([r, g, b]: number[]): number => Math.floor(Math.max(0, Math.min(1, ((g - r) / (b - r) - 0.2) / 0.75)) * LIES + 0.5);

describe('the slabs of a square', () => {
  it('lie as they were painted, also where half of a dot is something grey', () => {
    for (let k = 0; k < LIES; k++) {
      const c = linear(slabs(k)); expect(read(c)).toBe(k);
      expect(read(c.map((v) => v * 0.6 + 0.3 * 0.4))).toBe(k);
    }
  });
  it('are not taken for anything else on the ground', () => {
    for (const [w, p] of Object.entries(PALETTES)) for (const [name, css] of Object.entries({ ...p, road: asphalt(p.road), wheel: asphalt(p.wheel) })) {
      const [r, , b] = linear(css); if (r > 0.2 && w === 'snow') continue; // pale snow is left alone in the shader
      expect(Math.max(0, b - r) / 0.8, `${name} in ${w}`).toBeLessThan(0.15);
    }
  });
  it('lie along the longest sides', () => {
    const turned = (a: number): number[] => [[0, 0], [40, 0], [40, 12], [0, 12]].flatMap(([x, z]) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]);
    for (const k of [0, 3, 9]) { const l = lie(turned((k * Math.PI) / LIES)); expect(Math.min((l - k + LIES) % (LIES / 2), (k - l + LIES) % (LIES / 2))).toBe(0); }
  });
  it('lie as the map says that they do, where it has seen the whole square', () => {
    const DIR = 'public/map', size = 500; let cut = 0;
    for (let k = 0; k < 400; k++) { const p = Array.from({ length: 10 }, (_, i) => Math.sin(k * 12.9 + i * 78.2) * 60); expect(mapped(p)).toBe(lie(p)); }
    // A corner that two chunks share is a corner of the same square, and its slabs lie the same way on both sides.
    const seen = new Map<string, { l: number; key: string }[]>(), bad: string[] = [];
    for (const f of readdirSync(`${DIR}/chunks`)) {
      const key = f.replace('.json', ''), [i, j] = key.split('_').map(Number), on = (v: number, c: number): boolean => Math.abs(v - (c * size - 15)) < 0.15 || Math.abs(v - ((c + 1) * size + 15)) < 0.15;
      for (const a of (JSON.parse(readFileSync(`${DIR}/chunks/${f}`, 'utf8')) as ChunkData).areas) if (a.t === 'p') {
        if (a.l !== undefined) cut++;
        const l = a.l ?? lie(a.p); for (let n = 0; n < a.p.length; n += 2) if (!on(a.p[n], i) && !on(a.p[n + 1], j)) { const at = `${a.p[n]} ${a.p[n + 1]}`; seen.set(at, [...(seen.get(at) ?? []), { l, key }]); }
      }
    }
    for (const [at, l] of seen) for (const p of l) if (p.key !== l[0].key && !l.some((q) => q.key === l[0].key && q.l === p.l)) bad.push(`${at}: ${l.map((q) => `${q.key} ${q.l}`).join(', ')}`);
    expect(bad).toEqual([]); expect(cut).toBeGreaterThan(50);
  });
});
