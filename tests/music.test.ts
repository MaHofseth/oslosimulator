import { describe, expect, it } from 'vitest';
import { BARS, BPM, FILLS, PARTS } from '../src/shop/music';

describe('the music in the shop', () => {
  it('is written in whole bars, with no note held over from the one before', () => {
    for (const p of PARTS) {
      for (const riff of [...p.riff, ...(p.lead ?? []), ...(p.end ? [p.end] : [])]) expect(riff, p.name).toMatch(/^[a-mA-M.][a-mA-M.-]{15}$/);
      for (const lane of [p.kick, p.snare, p.hat, p.crash]) if (lane !== undefined) expect(lane, p.name).toMatch(/^[Xx.]{16}$/);
    }
    for (const fill of FILLS) expect(fill).toMatch(/^[Xx123.]{16}$/);
  });
  it('is fast, and goes on for more than a minute before it comes round, with other fills the next time', () => {
    expect(BPM).toBeGreaterThan(180);
    expect(BARS.length * 4 * 60 / BPM).toBeGreaterThan(60);
    expect(BARS.length % FILLS.length).not.toBe(0);
  });
  it('plays no part twice, and halves the beat in the breakdown', () => {
    expect(new Set(PARTS.map((p) => [p.riff, p.lead, p.kick, p.snare].join())).size).toBe(PARTS.length);
    const snares = (name: string) => PARTS.find((p) => p.name === name)!.snare!.replace(/\./g, '').length;
    expect(snares('breakdown') * 2).toBe(snares('verse'));
  });
});
