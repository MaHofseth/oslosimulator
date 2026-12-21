/** What the MX3000 is like inside, close up. Colours from photographs, places of the small things guessed. */
import type { Fittings } from '../old/saloon';
import { CAB, CEILING, HALF, LENGTH, MX3000, SECTIONS } from './plan';

export const MX3000_INSIDE: Fittings = {
  plan: MX3000, ceiling: CEILING, wall: HALF - 0.06, screens: SECTIONS.map(({ centre }, i) => [i, centre + (i === 1 ? 0 : (1 - i) * 2.75), CEILING - 0.3] as const),
  colours: { cloth: '#3a404c', thread: '#4a72c4', aisle: '#62666a', mat: '#585c60', button: '#2a8a4a', rail: '#f0b81c', strap: '#24282b', notice: '#c8281c' },
  extra(m, i, z) {
    // The red emergency handle by each door, and on the back of the cab a notice and the box with the fire extinguisher.
    for (const s of [1, -1]) for (const { section, d, leaf } of MX3000.doors) if (section === i) m.box(0.01, 0.2, 0.08, '#c8281c', s * (HALF - 0.1), 2.35, z(d + leaf + 0.12));
    if (i !== 1) { const d = i ? LENGTH - CAB : CAB, w = i ? -1 : 1; m.box(0.3, 0.22, 0.016, '#f3f4ef', -0.9, 2.2, z(d) + w * 0.035).box(0.16, 0.3, 0.1, '#c8322b', 0.9, 1.7, z(d) + w * 0.08); }
  },
};
