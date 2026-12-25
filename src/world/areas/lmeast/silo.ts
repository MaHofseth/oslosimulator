import { drum, noise, type Face } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { SILO } from './plan';
import { PANE } from './textures';

const GREY = '#8a9197', DARK = '#737a7f', METAL = '#a7adb1', ROOF = '#7b7e80', IRON = '#3a3d40';
/** The colours of the panels under the windows. */
const PANELS = ['#77658a', '#5f78a8', '#5d9391', '#86a069', '#b5a960', '#a98463', '#9494b8', '#6f9c7b', '#a3b4c9', '#5a6694'];
const PITCH = 5.2, FLOORS = 15, STOREY = 2.62;

/**
 * The grain silo of 1953 at Nedre Foss, homes for students since 2001: three rows of seven round silos, grey, each with one window a floor over
 * a panel in a colour of its own, and at the northern end the square tower with the lifts. The order of the colours is a guess.
 */
export function silo(): Church {
  const m = new Church(true), G = SILO.ground, H = (h: number): number => G + h, DEEP = G - 9, TOP = H(43.2);
  const U0 = -7.45, U1 = 6.95, V0 = -16.2, V1 = 20.2, core: Plan = [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], wide = (U1 - U0) / 3;
  /** One round silo that stands out from the wall `f` between `x0` and `x0 + wide`. */
  const round = (f: Face, x0: number, wide: number, seed: number): void => {
    const sag = 1.25, r = ((wide / 2) ** 2 + sag * sag) / (2 * sag), half = Math.asin(wide / 2 / r), mid = m.at(f, x0 + wide / 2, 0, sag - r), a = Math.atan2(-f.du, f.dv), d = drum(mid[0], mid[2], r, a - half, a + half), n = 10, c = d.len / 2;
    for (let i = 0; i < n; i++) m.panel('stone', d, (i / n) * d.len, ((i + 1) / n) * d.len, DEEP, TOP, 0, GREY, 0.97 + noise(seed) * 0.06, [0.3, 0.4, 0.3, 0.4]);
    m.lathe('stone', [mid[0], mid[2]], [[r + 0.05, TOP - 0.35], [r + 0.32, TOP - 0.2], [r + 0.32, TOP + 0.3], [r - 0.2, TOP + 0.3]], DARK, 10, a - half, a + half);
    m.cap(Array.from({ length: n + 1 }, (_, i): [number, number] => { const q = m.at(d, (i / n) * d.len, 0, 0.1); return [q[0], q[2]]; }), TOP + 0.25, ROOF);
    for (let k = 0; k < FLOORS; k++) {
      const y = H(1.1 + k * STOREY), css = PANELS[Math.floor(noise(seed * 3.7 + k * 1.31) * PANELS.length)];
      m.panel('glass', d, c - 0.78, c + 0.78, y + 0.62, y + 1.98, 0.07, '#ffffff', 1, PANE.room); m.slab('stone', d, c - 0.8, c + 0.8, y, y + 0.6, 0, 0.16, css, 1, false); m.slab('stone', d, c - 0.86, c + 0.86, y + 0.6, y + 0.66, 0, 0.2, METAL, 1, false); m.slab('stone', d, c - 0.86, c + 0.86, y - 0.06, y, 0, 0.2, IRON, 1, false);
      for (const s of [-1.28, 1.28]) if ((k + (s > 0 ? 1 : 0)) % 2 || k > 1) for (const e of [0, 0.3]) m.slab('stone', d, c + s + e * Math.sign(s) - 0.09, c + s + e * Math.sign(s) + 0.09, y + 1.5, y + 1.6, 0, 0.12, '#c3c8ca', 1, false); // the vents
    }
    for (const s of [-1.35, -0.45, 0.45, 1.35]) m.panel('glass', d, c + s - 0.24, c + s + 0.24, H(40.6), H(42.5), 0.05, '#ffffff', 0.9, PANE.slit);
  };
  const [south, east, , west] = walls(core); for (const f of [east, west]) for (let i = 0; i < 7; i++) round(f, i * PITCH, PITCH, i + (f === east ? 0 : 20)); for (let i = 0; i < 3; i++) round(south, i * wide, wide, 40 + i);
  // The roof, with a rail and the low houses of the fans on it.
  m.cap(core, TOP + 0.25, ROOF); for (const f of walls(grow(core, 0.4)).filter((f) => Math.abs(f.dv) > 0.5 || f.v < 0)) { for (const y of [0.6, 1.1]) m.slab('stone', f, 0, f.len, TOP + 0.25 + y, TOP + 0.3 + y, -0.02, 0.02, METAL, 1, false); const n = Math.round(f.len / 2); for (let i = 0; i <= n; i++) { const x = (i / n) * (f.len - 0.05); m.slab('stone', f, x, x + 0.05, TOP + 0.2, TOP + 1.35, -0.025, 0.025, METAL, 1, false); } }
  for (const [u, v, a, b, h] of [[-4.6, -14.9, 6.2, 5.4, 2.2], [-3.4, -13.3, 3.6, 3.2, 4], [-1, -3, 3, 4, 1.1], [-1.2, 7, 2.6, 5, 1.3]] as const) m.crate('stone', face([u, v], [u + a, v]), 0, a, TOP, TOP + h, -b, 0, DARK);

  // The tower with the lifts: flat walls with pairs of small windows, and a glazed storey at the top that stands out a little.
  const T: Plan = [[-7.1, V1], [6, V1], [6, 28.7], [-7.1, 28.7]], CROWN = H(47.6), Y = H(51.2);
  for (const f of walls(T)) {
    m.panel('stone', f, 0, f.len, DEEP, CROWN, 0, GREY, 1.02, [0.3, 0.4, 0.3, 0.4]); if (f.v < V1 + 0.1 && f.du > 0) { m.panel('stone', f, 0, f.len, CROWN, Y, 0, GREY, 1, [0.3, 0.4, 0.3, 0.4]); m.panel('glass', f, 4.8, 8.2, H(48.2), H(50.4), 0.04, '#ffffff', 0.9, PANE.slit); continue; }
    const n = Math.round(f.len / 4), w = f.len / n; for (let k = 0; k < 17; k++) for (let i = 0; i < n; i++) m.panel('glass', f, (i + 0.5) * w - 0.85, (i + 0.5) * w + 0.85, H(1.7 + k * 2.68), H(2.75 + k * 2.68), 0.04, '#ffffff', 0.95, PANE.room);
    m.slab('stone', f, -0.12, f.len + 0.12, CROWN, Y, 0, 0.14, GREY, 1.04); const q = Math.round(f.len / 1.15); for (let i = 0; i < q; i++) m.panel('glass', f, ((i + 0.5) / q) * f.len - 0.3, ((i + 0.5) / q) * f.len + 0.3, CROWN + 0.8, CROWN + 2.7, 0.17, '#ffffff', 0.95, PANE.slit);
  }
  m.belt(T, Y, Y + 0.35, 0.4, DARK); m.cap(grow(T, 0.4), Y + 0.35, ROOF); m.crate('stone', face([-3.6, 21.8], [2.4, 21.8]), 0, 6, Y, Y + 1.5, -5, 0, DARK); m.post(6.25, V1 + 0.6, H(2), H(54), 0.16, METAL, 8); // the flue up the corner
  m.block([U0 - 1.2, V0 - 1.2, U1 + 1.2, V1], DEEP, H(44)); m.block([-7.1, V1, 6, 28.7], DEEP, H(51));
  return m;
}
