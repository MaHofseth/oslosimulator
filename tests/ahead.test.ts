import { describe, expect, it } from 'vitest';
import { aheadOf } from '../src/sim/ahead';
import type { Service } from '../src/sim/service';

/** A service as far as the screen looks at it. */
const at = (toStop: number, more: { doors?: number; open?: boolean; boarding?: number; atStop?: boolean; stop?: string | null; free?: boolean; asked?: boolean } = {}): Service => ({
  tram: { doorsOpen: !!more.open, doors: more.doors ?? (more.open ? 1 : 0) }, toStop, atStop: !!more.atStop, boarding: more.boarding ?? 0, stopRequested: !!more.asked,
  mode: { kind: more.free ? 'free' : 'line' }, current: more.stop === null ? undefined : { site: { name: more.stop ?? 'Sandaker senter' } },
}) as unknown as Service;

describe('the next stop on the driver\'s own screen', () => {
  it('says the name and how far it is, finer the closer it gets', () => {
    expect(aheadOf(at(1234))).toEqual({ name: 'Sandaker senter', info: '1230 m', here: false });
    expect(aheadOf(at(63)).info).toBe('65 m'); expect(aheadOf(at(12.3)).info).toBe('12,5 m'); expect(aheadOf(at(-7)).info).toBe('7 m forbi stoppet');
  });
  it('says what to do at the stop', () => {
    expect(aheadOf(at(0.2, { atStop: true }))).toMatchObject({ info: 'Åpne dørene', here: true });
    expect(aheadOf(at(0.2, { open: true, boarding: 3.2 }))).toMatchObject({ info: 'Påstigning, 4 s', here: false });
    expect(aheadOf(at(0.2, { open: true }))).toMatchObject({ info: 'Klar: lukk dørene', here: true });
    expect(aheadOf(at(0.2, { doors: 0.5 })).info).toBe('Dørene lukkes');
  });
  it('says when there is none, when the game is paused, and who has asked for what', () => {
    expect(aheadOf(at(0, { stop: null, free: true }))).toEqual({ name: 'Fri kjøring', info: 'Ingen stopp videre på sporet', here: false });
    expect(aheadOf(at(0, { stop: null })).name).toBe('Endeholdeplass');
    expect(aheadOf(at(300, { asked: true }), true).info).toBe('300 m · Stoppsignal · Autopilot');
    expect(aheadOf(at(0.2, { atStop: true }), false, true)).toMatchObject({ info: 'Pause', here: false });
  });
});
