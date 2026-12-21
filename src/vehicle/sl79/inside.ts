/** What the SL79 is like inside, close up. Colours from photographs, places of the small things guessed. */
import type { Fittings } from '../old/saloon';
import { CEILING, FLOOR, HALF, LENGTH, SL79 } from './plan';

export const SL79_INSIDE: Fittings = {
  plan: SL79, ceiling: CEILING, wall: HALF - 0.04, screens: [[0, 5.85, 2.72], [1, 16.1, 2.72]],
  colours: { cloth: '#46618a', thread: '#c98a52', aisle: '#7c8779', mat: '#62685f', button: '#d33a2c', rail: '#f2c21c', strap: '#2a2d2f', notice: '#2c5fae' },
  extra(m, i, z) {
    for (const s of [1, -1]) for (const d of i ? [12.9, 14.6, 17, 18.9] : [3, 4.8, 7.2, 8.9]) { // heaters along the foot of the walls, and catches on the panes that open
      if (s > 0 && SL79.doors.some((q) => q.section === i && Math.abs(q.d - d) < q.leaf + 0.6)) continue;
      m.box(0.08, 0.14, 0.9, '#9ea3a0', s * (HALF - 0.08), FLOOR + 0.12, z(d)).box(0.02, 0.03, 0.12, '#1b1e20', s * (HALF - 0.05), 2.53, z(d));
    }
    if (i) m.box(1.38, 0.03, 0.2, '#2c5fae', -0.26, FLOOR + 1.12, z(LENGTH - 0.3)); // along the last bench, up to the desk in the corner
    else m.box(0.3, 0.22, 0.02, '#f3f4ef', -0.8, 1.95, z(2.19)).box(0.24, 0.06, 0.022, '#c8322b', -0.8, 2.0, z(2.19)).box(0.1, 0.42, 0.1, '#c8322b', 0.02, FLOOR + 0.35, z(2.25));
  },
};
