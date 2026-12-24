/** What the SL95 is like inside, close up. Colours from photographs, places of the small things guessed. */
import type { Fittings } from '../old/saloon';
import { ROOM } from './model';
import { CEILING, HALF, HIGH, LENGTH, SL95 } from './plan';

export const SL95_INSIDE: Fittings = {
  plan: SL95, ceiling: CEILING, wall: HALF - 0.05, room: ROOM, screens: [[0, 8.9, 2.4], [1, 16.56, 2.42], [2, LENGTH - 8.9, 2.4]],
  colours: { cloth: '#4a5f88', thread: '#8fa6c8', aisle: '#6f6a64', mat: '#575350', button: '#2d78d6', rail: '#f2c21c', strap: '#24282b', notice: '#2c5fae' },
  extra(m, i, z) {
    const { from, to } = SL95.sections[i];
    for (const s of [1, -1]) for (let d = Math.max(from + 0.6, 2.9); d < Math.min(to - 0.5, LENGTH - 2.9); d += 1.3) if (!SL95.doors.some((q) => Math.abs(q.d - d) < q.leaf + 0.7 && (!q.side || q.side === s))) m.box(0.07, 0.12, 1, '#54595c', s * (HALF - 0.09), SL95.floor(0, d) + 0.1, z(d));
    for (const e of i === 1 ? [] : [i ? LENGTH - 2.5 : 2.5]) { const w = i ? -1 : 1; // the wall of the cab from behind
      m.box(0.6, 0.8, 0.014, '#1b262c', w * -0.42, 2.0, z(e) + w * 0.03).box(0.03, 0.18, 0.03, '#a9aeb0', w * 0.0, 1.5, z(e) + w * 0.04).box(0.3, 0.22, 0.016, '#f3f4ef', w * -1.0, 1.9, z(e) + w * 0.03).box(0.1, 0.44, 0.1, '#c8322b', w * -1.12, HIGH + 0.35, z(e) + w * 0.09); }
  },
};
