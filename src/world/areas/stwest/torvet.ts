import type { Face } from '../../landmarks/builder';
import { PLAIN, face, walls, type Plan } from '../../jernbanetorget/kit';
import { Model } from '../stortorvet/kit';
import { WINDOW } from './textures';

const METAL = '#98a1a9', FRAME = '#5c666f', BASE = '#9a9993', SIGNS = '#41464b', BRICK = '#8f4d3a', ROOF = '#66686a', RENDER = '#a7a59e';
/** Above the sea: the foot of the walls, the first of four floors of offices over the shops, and a floor. */
const FOOT = 85.5, FIRST = 91.4, FLOOR = 2.92, TOP = FIRST + 4 * FLOOR;

/** Vinderentorvet: offices in louvred metal with bands of windows, half of them behind dark blinds, over a row of shops by the platform. The side to the line is from a photograph, the low part behind is a plain likeness. */
export function vinderentorvet(): Model {
  const m = new Model(), high: Plan = [[-3, -0.7], [1.9, -0.7], [1.9, 0], [48.7, 0], [48.7, 15.4], [-3.2, 15.4], [-3.2, 6.3], [-5.5, 5.7], [-5.4, 1.6]];
  for (const f of walls(high)) {
    const end = f.du === 0 && f.len > 9; // the short ends are of brick
    m.panel('stone', f, 0, f.len, FOOT, FIRST, 0, BASE, 1, PLAIN);
    if (end) { m.panel('stone', f, 0, f.len, FIRST, TOP + 0.6, 0, BRICK, 1, PLAIN); for (let k = 0; k < 4; k++) for (const x of [f.len * 0.3, f.len * 0.7]) m.panel('glass', f, x - 0.8, x + 0.8, FIRST + k * FLOOR + 1.1, FIRST + k * FLOOR + 2.5, 0.03, '#ffffff', 1, WINDOW.office); }
    else offices(f);
    if (f.len > 9) m.slab('stone', f, 0, f.len, TOP + 0.45, TOP + 0.65, -0.3, 0.06, FRAME);
  }
  m.cap(high, TOP + 0.3, ROOF);
  // The shops: small panes high up in the wall, wider ones between, and a dark band for their names.
  const front = face([1.9, 0], [48.7, 0]);
  m.slab('stone', front, 0, 46.8, FIRST - 0.95, FIRST - 0.08, 0, 0.14, SIGNS);
  for (let x = 1.2, k = 0; x < 45; x += 3.9, k++) { const wide = k % 3 === 1; m.panel('glass', front, x, x + (wide ? 2.7 : 1.9), FIRST - (wide ? 3.1 : 1.9), FIRST - 1.05, 0.03, '#ffffff', 1, wide ? WINDOW.band : WINDOW.grille); }
  for (const x of [9.5, 25.2, 37]) m.panel('glass', front, x, x + 1.05, FIRST - 3.2, FIRST - 1.05, 0.04, '#ffffff', 1, WINDOW.door);
  // The plant on the roof, and the low part behind.
  mass([[13.5, 6.3], [37.5, 6.3], [37.5, 12.2], [13.5, 12.2]], TOP, 106, METAL, 'yellow');
  mass([[0, 15.4], [27.1, 15.4], [27.1, 38.3], [23.9, 38.3], [23.9, 42], [3.6, 41.2], [3.6, 39.3], [1.4, 37.3], [0, 37.1]], FOOT, 91.2, RENDER, 'stone'); mass([[27.1, 15.4], [39.5, 15.4], [39.5, 43.7], [27.1, 43.7]], FOOT, 94.2, RENDER, 'stone');
  m.prism(high, FOOT, TOP);
  return m;

  function offices(f: Face): void {
    const n = Math.max(1, Math.round(f.len / 1.56)), w = f.len / n;
    for (let k = 0; k < 4; k++) {
      const y = FIRST + k * FLOOR;
      m.panel('yellow', f, 0, f.len, y, y + 1.18, 0.02, METAL); m.panel('stone', f, 0, f.len, y + 1.18, y + FLOOR, 0, FRAME, 1, PLAIN); if (f.len < 3) continue;
      // Panes in threes, more of them behind blinds the higher up.
      for (let i = 0; i < n; i++) { if (i % 6 === 5) continue; m.panel('glass', f, i * w + 0.08, (i + 1) * w - 0.02, y + 1.24, y + FLOOR - 0.12, 0.03, '#ffffff', 1, (i * 7 + k * 5) % 11 < 2 + k * 2.4 ? WINDOW.dusk : WINDOW.office); }
      m.slab('stone', f, 0, f.len, y + 1.12, y + 1.22, 0, 0.09, FRAME, 1); m.slab('stone', f, 0, f.len, y + FLOOR - 0.1, y + FLOOR + 0.02, 0, 0.07, FRAME, 0.9, false);
    }
    m.panel('yellow', f, 0, f.len, TOP, TOP + 0.6, 0.02, METAL);
    for (let i = 0; i <= n; i += 6) m.slab('stone', f, Math.max(0, i * w - 0.05), Math.min(f.len, i * w + 0.05), FIRST, TOP + 0.5, 0, 0.06, FRAME, 1, false);
  }
  function mass(p: Plan, y0: number, y1: number, css: string, layer: 'yellow' | 'stone'): void {
    for (const f of walls(p)) { m.panel(layer, f, 0, f.len, y0, y1, 0, css, 1, layer === 'stone' ? PLAIN : undefined); if (y0 === FOOT && f.len > 5 && f.v > 15.5) for (let x = 1.2; x < f.len - 2; x += 3.6) m.panel('glass', f, x, x + 2.2, 88.4, 90.3, 0.03, '#ffffff', 1, WINDOW.office); m.slab('stone', f, 0, f.len, y1 - 0.05, y1 + 0.3, -0.25, 0.05, FRAME); }
    m.cap(p, y1, ROOF); m.prism(p, y0, y1);
  }
}
