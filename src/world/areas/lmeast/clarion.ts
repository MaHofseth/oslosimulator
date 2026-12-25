import { noise } from '../../landmarks/builder';
import { face, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { CLARION } from './plan';
import { PANE } from './textures';

const CLAD = '#e6e6e1', JOINT = '#c9cac5', SLATE = '#5b6064', RUST = '#7a4536', FRAME = '#33383b', GREY = '#8d9296', ROOF = '#7b7e80', PLANT = '#50565a', STEEL = '#aeb4b6', WHITE = '#ffffff', LIT = '#fff0d0', PLAIN = [0.3, 0.4, 0.3, 0.4] as const;
type F = ReturnType<typeof face>;

/**
 * Clarion Hotel Oslo in Bjørvika, on the side of the block towards the trams: pale slabs of stone with narrow windows in pairs, joined from floor to floor, two
 * strips of rusty red up the long front, a glazed foot of two floors and a storey of dark glass set back on the roof. It has no name on it here, and the eastern end
 * and the side to the yard are guesses.
 */
export function clarion(): Church {
  const m = new Church(true), G = CLARION.ground, H = (h: number): number => G + h, DEEP = G - 3, FOOT = 8.7, FLOOR = 2.86, N = 6, TOP = FOOT + N * FLOOR;
  /** The foot: glass between posts of stone, with a band where the floor is. */
  const foot = (f: F, y1 = FOOT): void => {
    m.panel('stone', f, 0, f.len, DEEP, H(y1), 0, FRAME, 1, PLAIN); const n = Math.max(1, Math.round(f.len / 3.67)), w = f.len / n;
    for (let i = 0; i < n; i++) { m.panel('glass', f, i * w + 0.25, (i + 1) * w - 0.25, H(0.2), H(4.1), 0.04, noise(i * 3 + f.len) > 0.7 ? LIT : WHITE, 0.95, PANE.front); m.panel('glass', f, i * w + 0.25, (i + 1) * w - 0.25, H(5), H(y1 - 0.9), 0.04, noise(i * 7 + f.len) > 0.6 ? LIT : WHITE, 0.95, PANE.front); }
    for (let i = 0; i <= n; i++) m.slab('stone', f, Math.max(0, i * w - 0.2), Math.min(f.len, i * w + 0.2), DEEP, H(y1), 0, 0.18, CLAD); m.slab('stone', f, 0, f.len, H(4.2), H(4.9), 0, 0.22, CLAD); m.slab('stone', f, 0, f.len, H(y1 - 0.75), H(y1 + 0.05), 0, 0.26, CLAD);
  };
  /** The front above it. A bay is 3.67 m wide; `red` are the bays with a strip of steel plates in place of the windows. */
  const front = (f: F, red: readonly number[] = []): void => {
    m.panel('stone', f, 0, f.len, H(FOOT), H(TOP + 0.9), 0, CLAD, 1, PLAIN); const n = Math.max(1, Math.round(f.len / 3.67)), w = f.len / n;
    for (let j = 1; j <= N; j++) m.panel('stone', f, 0, f.len, H(FOOT + j * FLOOR - 0.02), H(FOOT + j * FLOOR + 0.02), 0.01, JOINT, 1, PLAIN);
    for (let i = 0; i < n; i++) {
      if (red.includes(i)) { m.panel('stone', f, (i + 0.28) * w, (i + 0.72) * w, H(FOOT), H(TOP + 0.4), 0.04, RUST, 1, PLAIN); for (let j = 1; j < N * 2; j++) m.panel('stone', f, (i + 0.28) * w, (i + 0.72) * w, H(FOOT + (j * FLOOR) / 2), H(FOOT + (j * FLOOR) / 2 + 0.05), 0.05, '#5c3328', 1, PLAIN); continue; }
      // Two or three floors to a strip, and the strips of neighbours begin at different heights.
      const cut = (i * 2 + (f.len > 40 ? 1 : 0)) % 3; for (const s of [-1, 1]) {
        const x = (i + 0.5) * w + s * 0.62; for (let j = 0; j < N; j++) { const y = FOOT + j * FLOOR, over = (j + cut) % 3 !== 2 && j < N - 1; m.panel('stone', f, x - 0.42, x + 0.42, H(y + 0.45), H(over ? y + FLOOR + 0.45 : y + 2.6), 0.03, SLATE, 1, PLAIN); m.panel('glass', f, x - 0.36, x + 0.36, H(y + 0.5), H(y + 2.5), 0.05, noise(i * 5 + j * 11 + s) > 0.88 ? LIT : WHITE, 0.95, PANE.sky); }
      }
    }
    m.slab('stone', f, 0, f.len, H(TOP + 0.75), H(TOP + 1), -0.3, 0.06, CLAD); for (let y = 0; y < 2; y++) m.slab('stone', f, 0, f.len, H(TOP + 1.3 + y * 0.45), H(TOP + 1.34 + y * 0.45), -0.32, -0.28, STEEL, 1, false);
  };

  // The long house along the street, and the leg into the yard at the eastern end.
  const A: Plan = [[-38.6, -0.8], [32.3, -0.8], [32.3, 15.3], [-41.2, 15.3]], L: Plan = [[16.9, -10.9], [30.3, -10.9], [30.3, -0.7], [16.9, -0.7]], [yard, east, street, west] = walls(A);
  for (const f of [yard, east, street, west]) foot(f); front(street, [5, 14]); front(west); front(east); front(yard); m.cap(A, H(TOP + 0.5), ROOF);
  const leg = walls(L); for (const f of [leg[0], leg[1], leg[3]]) { foot(f); front(f); } m.cap(L, H(TOP + 0.5), ROOF);
  // The storey on the roof.
  for (const p of [[[-34.6, 0.4], [28.6, 0.4], [28.6, 11.8], [-35.6, 11.8]], [[17.8, -9.6], [27.6, -9.6], [27.6, 0.5], [17.8, 0.5]]] as Plan[]) { for (const f of walls(p)) { m.panel('stone', f, 0, f.len, H(TOP), H(29.2), 0, PLANT, 1, PLAIN); const n = Math.round(f.len / 2.1); for (let i = 0; i < n; i++) m.panel('glass', f, ((i + 0.08) / n) * f.len, ((i + 0.92) / n) * f.len, H(TOP + 0.8), H(28.8), 0.04, WHITE, 0.85, PANE.sky); m.slab('stone', f, 0, f.len, H(29), H(29.4), -0.3, 0.2, GREY); } m.cap(p, H(29.25), ROOF); }
  for (const [u, v] of [[-20, 6], [2, 7], [20, 5]] as const) m.crate('stone', face([u, v - 1.4], [u + 5, v - 1.4]), 0, 5, H(29.2), H(30.6), -2.8, 0, GREY);
  // The low part between the hotel and the flats, with a terrace on it.
  const P: Plan = [[-37.6, -9.1], [16.9, -9.1], [16.9, -0.8], [-38.6, -0.8]]; m.cap(P, H(FOOT), '#a7a59d'); foot(walls(P)[3]); m.panel('stone', walls(P)[0], 0, walls(P)[0].len, DEEP, H(FOOT), 0, CLAD, 0.9, PLAIN); { const f = walls(P)[3]; for (const y of [0.6, 1.1]) m.slab('stone', f, 0, f.len, H(FOOT + y), H(FOOT + y + 0.04), 0.1, 0.14, STEEL, 1, false); }
  m.block([-39.8, -0.8, 32.3, 15.3], DEEP, H(TOP + 0.5)); m.block([16.9, -10.9, 30.3, -0.7], DEEP, H(TOP + 0.5)); m.block([-37.6, -9.1, 16.9, -0.8], DEEP, H(FOOT)); m.block([-34.6, 0.4, 28.6, 11.8], H(TOP), H(29.2));
  return m;
}
