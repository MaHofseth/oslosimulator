import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error a tool without types
import { along, fromUtm, toUtm } from '../tools/hedges.mjs';

type Hedge = { p: number[]; h: number };
/** A row 1 m wide along z = 0.8 from x = 5 to 25, `h` high, with a gate at 14 to 16 and a tree over 18 to 22. */
const land = (h: number, wide = 1) => (x: number, z: number): number | undefined => (x > 18 && x < 22 && Math.abs(z) < 4 ? 8 : x > 5 && x < 25 && Math.abs(z - 0.8) < wide / 2 && !(x > 14 && x < 16) ? h : 0.1);

describe('hedges between gardens', () => {
  it('are found beside the line, as high as they are, on through a small opening and under a tree', () => {
    const found: Hedge[] = along([[0, 0], [30, 0]], land(1.6)); expect(found).toHaveLength(1);
    const [{ p, h }] = found; expect(h).toBeCloseTo(1.6, 1);
    expect(p[0]).toBeGreaterThan(4); expect(p[0]).toBeLessThan(7); expect(p[p.length - 2]).toBeGreaterThan(23); expect(p[p.length - 2]).toBeLessThan(26);
    for (let i = 1; i < p.length; i += 2) expect(Math.abs(p[i] - 0.8)).toBeLessThan(0.6);
  });
  it('are not lawns, sheds, trees, houses or cars', () => {
    const line = [[0, 0], [30, 0]];
    expect(along(line, () => 0.2)).toEqual([]); expect(along(line, land(1.6, 8))).toEqual([]); expect(along(line, () => 7)).toEqual([]); expect(along(line, () => undefined)).toEqual([]);
    expect(along(line, (x: number, z: number) => (x > 5 && x < 9.5 && Math.abs(z) < 0.9 ? 1.5 : 0))).toEqual([]);
  });
  it('are not bushes, each of its own height and place', () => {
    expect(along([[0, 0], [30, 0]], (x: number, z: number) => (Math.floor(x) % 3 === 0 && Math.abs(z - (Math.floor(x / 3) % 2 ? 1.4 : -1.4)) < 0.6 ? 0.9 + (Math.floor(x / 3) % 3) * 0.9 : 0))).toEqual([]);
  });
  it('are asked for at the right place: UTM and back', () => {
    const [e, n] = toUtm(59.9185, 10.728); expect(e).toBeCloseTo(596613.5, 0); expect(n).toBeCloseTo(6643595.6, 0);
    const [lat, lon] = fromUtm(e, n); expect(lat).toBeCloseTo(59.9185, 7); expect(lon).toBeCloseTo(10.728, 7);
  });
  it('stand in the gardens of Frogner', () => {
    const dir = 'public/map/chunks/', length = (p: number[]) => { let m = 0; for (let i = 2; i < p.length; i += 2) m += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return m; };
    const metres = readdirSync(dir).filter((f) => /^-[23]_(-1|0)\.json$/.test(f)).map((f) => (JSON.parse(readFileSync(dir + f, 'utf8')) as { hedges?: (Hedge & { k?: number })[] }).hedges?.filter((g) => !g.k).reduce((s, g) => s + length(g.p), 0) ?? 0);
    expect(metres).toHaveLength(4); for (const m of metres) expect(m).toBeGreaterThan(700);
  });
});
