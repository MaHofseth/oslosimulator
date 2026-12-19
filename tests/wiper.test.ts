import { describe, expect, it } from 'vitest';
import { ARM, DOWN, HINGE, REST, SWING, UP, passes, tip } from '../src/vehicle/cab/wiper';

describe('The wiper of an SL18', () => {
  it('is hinged in the middle and swings equally far to both sides', () => {
    expect(tip(0)).toEqual([0, HINGE + ARM]);
    expect(tip(SWING)[0]).toBeCloseTo(-tip(-SWING)[0], 9);
    expect(tip(REST)[0]).toBeLessThan(-0.8); // at rest on the driver's left
  });
  it('wipes the windscreen from edge to edge and up to the sign', () => {
    let wiped = 0, all = 0;
    for (let s = -0.96; s <= 0.96; s += 0.02) for (let y = 1.27; y <= 2.6; y += 0.02) { all++; if (passes(s, y) !== null) wiped++; }
    expect(wiped / all).toBeGreaterThan(0.85);
    for (let s = -0.96; s <= 0.96; s += 0.04) for (let y = 1.7; y <= 2.48; y += 0.04) expect(passes(s, y), `${s.toFixed(2)}, ${y.toFixed(2)}`).not.toBeNull();
  });
  it('stays on the black of the front all the way', () => {
    for (let a = -SWING; a <= SWING; a += SWING / 20) { const y = tip(a)[1]; expect(y - DOWN).toBeGreaterThan(1.14); expect(y + UP).toBeLessThan(2.97); }
  });
});
