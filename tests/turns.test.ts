import { afterEach, describe, expect, it, vi } from 'vitest';
import { share, Turns } from '../src/world/turns';

/** A place that has so many ms of building left and asks for `wish` of them at a time, on a clock of our own. */
class Site { got: number[] = []; constructor(public left: number, public wish: number) {} }
let now = 0;
const work = (s: Site) => { if (s.left <= 0) return; const ms = Math.min(s.left, share(s.wish)); s.got.push(ms); s.left -= ms; now += ms; };
afterEach(() => vi.restoreAllMocks());

describe('whose turn it is to build', () => {
  it('lets a place on its own have what it asks for', () => { expect(share(30)).toBe(30); });
  it('gives all places together no more than there is, and gets all of them done', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const sites = [new Site(40, 30), new Site(12, 4), new Site(25, 45), new Site(0, 30)], turns = new Turns(sites);
    let pictures = 0;
    do { const from = now; turns.take(4, work); expect(now - from).toBeLessThanOrEqual(4); pictures++; } while (turns.busy && pictures < 100);
    expect(sites.map((s) => s.left)).toEqual([0, 0, 0, 0]);
    expect(pictures).toBeLessThan(25); // 77 ms of work
    expect(share(30)).toBe(30); // and nothing is held back afterwards
  });
  it('begins with whoever asks for most, as that one is nearest', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const [far, near] = [new Site(100, 2), new Site(8, 45)], turns = new Turns([far, near]);
    turns.take(4, work); turns.take(4, work); turns.take(4, work);
    expect(near.left).toBe(0);
  });
  it('holds nothing back after a place has failed', () => {
    expect(() => new Turns([{}]).take(4, () => { throw new Error('x'); })).toThrow(); expect(share(9)).toBe(9);
  });
});
