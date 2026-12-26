import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error: a tool of the map's, in plain JavaScript
import { bekkestuaRails } from '../tools/bekkestua.mjs';
// @ts-expect-error: a tool of the map's, in plain JavaScript
import { inParts, keepAlong, keepGrid, measure, sample } from '../tools/heights1m.mjs';
// @ts-expect-error: a tool of the map's, in plain JavaScript
import { roabanen } from '../tools/roabanen.mjs';

// How the map's tools ask for heights and keep them. The service is made up here: it gives each place a height of its own (`own`), or what `odd` makes of that.
type P = [number, number];
let odd: (n: number, own: number) => number | null, short = false, asked: { kind: string; n: number; signal: unknown }[] = [], dir = '';
const line = (n: number, z = 0): P[] => Array.from({ length: n }, (_, k) => [k * 10, z]);

beforeEach(() => {
  odd = (_, own) => own; short = false; asked = []; dir = mkdtempSync(join(tmpdir(), 'heights-'));
  vi.useFakeTimers({ toFake: ['setTimeout'] }); vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (url: string, init?: { signal?: unknown }) => {
    const u = new URL(url), pts = JSON.parse(u.searchParams.get('punkter')!) as P[];
    asked.push({ kind: u.pathname.split('/').at(-2)!, n: pts.length, signal: init?.signal });
    return { json: async () => ({ punkter: pts.slice(short ? 1 : 0).map(([a, b], n) => ({ z: odd(n, a * 1000 + b) })) }) };
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); rmSync(dir, { recursive: true }); });
/** What a promise comes to, with every wait in it passed at once. */
const settled = async <T>(p: Promise<T>): Promise<T | Error> => { const q = p.catch((e: Error) => e); await vi.runAllTimersAsync(); return q; };

describe('asking for heights', () => {
  it('gives up a request that hangs', async () => {
    await sample('dtm1', line(3));
    expect(asked[0].signal).toBeInstanceOf(AbortSignal);
  });

  it('takes no answer with fewer heights than points', async () => {
    short = true;
    expect(await settled(sample('dtm1', line(3)))).toEqual(new Error('2 heights for 3 points'));
  });

  it('asks again for an unknown height, and names the place if it stays unknown', async () => {
    let first = true;
    odd = (n, own) => (n === 1 && first ? ((first = false), null) : own);
    expect((await measure('dtm1', line(3))).every(Number.isFinite)).toBe(true);
    expect(asked.map((a) => a.n)).toEqual([3, 1]);
    const gone = (await sample('dtm1', [[10, 0]]))[0];
    odd = (_, own) => (own === gone ? null : own);
    await expect(measure('dtm1', line(3))).rejects.toThrow('1 heights missing: dtm1 at 10,0');
  });
});

describe('long lists in parts', () => {
  it('goes on where it was cut off, but not with other points', async () => {
    const part = join(dir, 'x.part'), whole = await inParts([['dtm1', line(2100)], ['dom1', line(5)]], join(dir, 'y.part'));
    expect(whole).toEqual([...await sample('dtm1', line(2100)), ...await sample('dom1', line(5))]);
    // Cut off after the first 2000.
    odd = (_, own) => { if (asked.reduce((s, a) => s + a.n, 0) > 2000) throw new Error('cut'); return own; }; asked = [];
    expect(await settled(inParts([['dtm1', line(2100)], ['dom1', line(5)]], part))).toEqual(new Error('cut'));
    expect(JSON.parse(readFileSync(part, 'utf8')).got).toHaveLength(2000);
    odd = (_, own) => own; asked = [];
    expect(await inParts([['dtm1', line(2100)], ['dom1', line(5)]], part)).toEqual(whole);
    expect(asked.map((a) => [a.kind, a.n])).toEqual([['dtm1', 50], ['dtm1', 50], ['dom1', 5]]);
    // As many points, but others; and the heights alone, as the file once was.
    const other = await sample('dtm1', line(2105, 500));
    expect(await inParts([['dtm1', line(2105, 500)]], part)).toEqual(other);
    writeFileSync(part, JSON.stringify(whole));
    expect(await inParts([['dtm1', line(2105, 500)]], part)).toEqual(other);
  });

  it('asks again only for what was unknown', async () => {
    const part = join(dir, 'x.part'), want = await sample('dtm1', line(60));
    odd = (_, own) => (own === want[7] ? null : own);
    await expect(inParts([['dtm1', line(60)]], part)).rejects.toThrow('1 heights missing: dtm1 at 70,0');
    odd = (_, own) => own; asked = [];
    expect(await inParts([['dtm1', line(60)]], part)).toEqual(want);
    expect(asked.map((a) => a.n)).toEqual([1]);
  });
});

describe('heights kept in a file', () => {
  const real = async (pts: P[]) => pts.map(() => 5), guess = async (pts: P[]) => Object.assign(pts.map(() => 4), { estimate: true });

  it('asks for estimates and unknown heights again, and for nothing else', async () => {
    const have: { grid?: number[]; along?: Record<string, number | null>; estimates?: unknown } = {};
    expect(await keepGrid(have, line(4), guess) + await keepAlong(have, 'along', line(2), real) + await keepAlong(have, 'along', line(3), guess)).toBe(7);
    expect(JSON.parse(JSON.stringify(have))).toEqual({ grid: [4, 4, 4, 4], along: { '0,0': 5, '10,0': 5, '20,0': 4 }, estimates: { grid: true, along: ['20,0'] } });
    expect(await keepAlong(have, 'along', line(3), real)).toBe(1);
    expect(have.estimates).toEqual({ grid: true });
    expect(await keepGrid(have, line(4), real)).toBe(4);
    expect(JSON.parse(JSON.stringify(have))).toEqual({ grid: [5, 5, 5, 5], along: { '0,0': 5, '10,0': 5, '20,0': 5 } });
    have.along!['10,0'] = null;
    expect(await keepAlong(have, 'along', line(3), real)).toBe(1);
    expect(await keepGrid(have, line(4), guess) + await keepAlong(have, 'along', line(3), guess)).toBe(0);
  });
});

describe('a file that is missing or half made', () => {
  it('stops the build with the command that makes it', () => {
    expect(existsSync(join(dir, 'none.json'))).toBe(false);
    expect(() => bekkestuaRails(join(dir, 'none.json'))).toThrow('node tools/bekkestua.mjs');
    expect(() => roabanen({ mid: [], tracks: [] })).toThrow('node tools/roabanen.mjs dom');
    expect(() => roabanen({ mid: [], tracks: [], dom: {} })).toThrow('node tools/roabanen.mjs cross');
  });
});
