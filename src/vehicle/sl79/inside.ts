/** What the SL79 is like inside, close up. Colours from photographs, places of the small things guessed. */
import type { Fittings } from '../old/saloon';
import { bell } from './buttons';
import { ROOM } from './model';
import { BOARDS, CEILING, FLOOR, HALF, LENGTH, SL79 } from './plan';

/** The map on the board, in strokes: size, colour, and place from its middle. No real map, only what one looks like from some way off. */
const LINES: readonly (readonly [w: number, h: number, hex: string, dx: number, up: number])[] = [
  [0.3, 0.01, '#d9532c', 0, 0.02], [0.01, 0.36, '#e08a2e', 0.06, 0.01], [0.22, 0.01, '#7a4fa0', -0.07, -0.05], [0.01, 0.2, '#3f9a5a', -0.15, 0.09], [0.01, 0.16, '#3a78b8', 0.14, -0.1], [0.16, 0.01, '#3f9a5a', -0.07, 0.19], [0.14, 0.01, '#3a78b8', 0.07, -0.18], [0.1, 0.03, '#27466f', -0.14, 0.225],
];
/** As in 1982, when there were no card readers. No photograph from then has been found, so the rest is as in later ones. */
export const SL79_FIRST_INSIDE: Fittings = {
  plan: SL79, ceiling: CEILING, wall: HALF - 0.04, room: ROOM, screens: [[0, 5.85, 2.72], [1, 16.1, 2.72]],
  colours: { cloth: '#46618a', shell: '#2c5fae', thread: '#c98a52', aisle: '#7c8779', mat: '#62685f', button: '#d33a2c', rail: '#f2c21c', strap: '#2a2d2f', notice: '#2c5fae' },
  press(m, { x }, z) { if (x < 0.5) return false; bell(m, x, z); return true; }, // by the steps, with the sign that a door opens
  extra(m, i, z) {
    for (const s of [1, -1]) for (const d of i ? [12.9, 14.6, 17, 18.9] : [3, 4.8, 7.2, 8.9]) { // heaters along the foot of the walls, and catches on the panes that open
      if (s > 0 && SL79.doors.some((q) => q.section === i && Math.abs(q.d - d) < q.leaf + 0.6)) continue;
      m.box(0.08, 0.14, 0.9, '#9ea3a0', s * (HALF - 0.08), FLOOR + 0.12, z(d)).box(0.02, 0.03, 0.12, '#1b1e20', s * (HALF - 0.05), 2.53, z(d));
    }
    // A grip on each single seat, as the others have.
    for (const s of SL79.seats) if (s.section === i && !s.tip && !SL79.seats.some((o) => o !== s && o.section === i && o.z === s.z && o.x * s.x > 0)) {
      const [a, b] = [s.x + 0.17, s.x - 0.17], h = FLOOR + 1.14, q = s.z + 0.275; m.rod([a, h - 0.08, q], [a, h, q], 0.012, '#f2c21c', 6).rod([a, h, q], [b, h, q], 0.012, '#f2c21c', 6).rod([b, h - 0.08, q], [b, h, q], 0.012, '#f2c21c', 6);
    }
    // The board between the window and its pole: a map of the lines, notices, a rack for leaflets and a bin, all towards the open floor.
    for (const { section, d, to } of BOARDS) if (section === i) {
      const x = -0.72, y = (h: number) => FLOOR + h, f = z(d) + to * 0.045, on = (w: number, h: number, hex: string, dx: number, up: number, out = 0) => m.box(w, h, 0.012, hex, x + dx * to, y(up), f + to * out);
      m.box(0.5, 1.55, 0.08, '#1f3576', x, y(1.13), z(d)).rod([HALF * -1 + 0.06, y(1.96), z(d)], [-0.4, y(1.96), z(d)], 0.016, '#f2c21c', 6).rod([HALF * -1 + 0.06, y(0.3), z(d)], [-0.4, y(0.3), z(d)], 0.016, '#f2c21c', 6);
      on(0.44, 0.5, '#f3f4ef', 0, 1.62); for (const [w, h, hex, dx, up] of LINES) on(w, h, hex, dx, 1.62 + up, 0.004);
      for (const dx of [-0.112, 0.112]) { on(0.21, 0.2, '#f3f4ef', dx, 1.25); on(0.18, 0.03, '#27466f', dx, 1.32, 0.004); for (let k = 0; k < 4; k++) on(0.16 - k * 0.02, 0.008, '#7f8588', dx, 1.28 - k * 0.024, 0.004); }
      on(0.46, 0.22, '#2f9a6a', 0, 1.02, 0.02); on(0.42, 0.05, '#1f7a52', 0, 1.1, 0.03);
      on(0.46, 0.46, '#e6d22e', 0, 0.64, 0.02); on(0.36, 0.09, '#8f8420', 0, 0.8, 0.026); on(0.025, 0.025, '#6b7173', 0.17, 0.62, 0.028);
    }
    if (i) m.box(1.38, 0.03, 0.2, '#2c5fae', -0.26, FLOOR + 1.12, z(LENGTH - 0.3)); // along the last bench, up to the desk in the corner
    else m.box(0.3, 0.22, 0.02, '#f3f4ef', -0.8, 1.72, z(2.19)).box(0.24, 0.06, 0.022, '#c8322b', -0.8, 1.77, z(2.19)).box(0.1, 0.42, 0.1, '#c8322b', 0.02, FLOOR + 0.35, z(2.25));
  },
};
/** As it is now: with what tickets are held up to, on the poles by the open floor. */
export const SL79_INSIDE: Fittings = { ...SL79_FIRST_INSIDE, extra(m, i, z) {
  SL79_FIRST_INSIDE.extra?.(m, i, z);
  for (const [at0, d] of [[0, 5.76], [1, 16.3]] as const) if (at0 === i) m.box(0.1, 0.24, 0.07, '#1b1e20', -0.36, FLOOR + 1.28, z(d)).box(0.07, 0.1, 0.074, '#3c4448', -0.36, FLOOR + 1.32, z(d));
} };
