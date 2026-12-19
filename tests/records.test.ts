import { describe, expect, it } from 'vitest';
import { GENRES, RECORDS, sleeveUv } from '../src/world/areas/bigdipper/records';

describe('records at Big Dipper', () => {
  it('are 48, each with its own id, artist and title', () => {
    expect(RECORDS.map((r) => r.id)).toEqual(Array.from({ length: 48 }, (_, i) => i));
    expect(new Set(RECORDS.map((r) => r.artist)).size).toBe(48);
    expect(new Set(RECORDS.map((r) => r.title)).size).toBe(48);
  });
  it('are six of each genre', () => {
    expect(GENRES.map((g) => RECORDS.filter((r) => r.genre === g).length)).toEqual(Array(8).fill(6));
  });
  it('cost 149 to 449 kroner, and something and nine', () => {
    for (const { price } of RECORDS) { expect(price).toBeGreaterThanOrEqual(149); expect(price).toBeLessThanOrEqual(449); expect(price % 10).toBe(9); }
  });
  it('keep their sleeve inside their own cell of the atlas', () => {
    for (const { id } of RECORDS) {
      const [u0, v0, u1, v1] = sleeveUv(id), col = id % 8, row = Math.floor(id / 8);
      expect(u0).toBeGreaterThan(col / 8); expect(u1).toBeLessThan((col + 1) / 8); expect(u1 - u0).toBeGreaterThan(0.95 / 8);
      expect(v1).toBeLessThan(1 - row / 6); expect(v0).toBeGreaterThan(1 - (row + 1) / 6); expect(v1 - v0).toBeGreaterThan(0.95 / 6);
    }
  });
});
