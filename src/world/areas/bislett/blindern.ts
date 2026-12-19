import { PLAIN, Town, facing, ground, outline, walls, type Place, type Plan, type Site, type Work } from './kit';
import { PANE } from './textures';

const SUNDT = 5012016, MUNCH = 5012028, TRESCHOW = 5012029, WERGELAND = 69214589, DAHL = 94984893, STOREY = 3.45;
/** The tower of Eilert Sundts hus stands across the end of the long low part. */
const TOWER: Plan = outline([-194.8, -2497.5], [-180.1, -2486.1], [-153.9, -2519.5], [-168.6, -2530.9]);
const LOW: Plan = outline([-127.9, -2507.1], [-115.4, -2523.6], [-196.2, -2588.1], [-209.6, -2571.1]);

/** A block of the 1960s: red brick at the ends, ribbons of windows over dark panels along the sides, and a dark edge under a flat roof. */
function* block(b: Town, p: Plan, floors: number, y: Site['y'], long = 18): Work {
  const [low, g] = ground(p, y), top = g + floors * STOREY + 0.6;
  for (const f of walls(p)) {
    if (f.len < long) { b.panel('brick', f, 0, f.len, low - 1, top - 0.5, 0, '#ffffff'); continue; }
    b.panel('brick', f, 0, f.len, low - 1, g + 0.5, 0, '#ffffff', 0.8);
    for (const x of [0, f.len - 1.1]) b.panel('brick', f, x, x + 1.1, g + 0.5, top - 0.5, 0, '#ffffff');
    for (let j = 0; j < floors; j++) b.bays(f, 1.1, f.len - 1.1, g + 0.5 + j * STOREY, g + 0.5 + (j + 1) * STOREY, 7, PANE.ribbon, -0.08);
    for (let j = 1; j < floors; j++) b.bar(f, 1.1, f.len - 1.1, g + 0.42 + j * STOREY, g + 0.58 + j * STOREY, -0.08, 0.1, '#5c5f5c');
    yield;
  }
  b.belt(p, top - 0.5, top + 0.25, 0.12, '#2b2e2f'); b.cap(p, top, '#6e6d69');
  yield;
}

/**
 * The university at Blindern, behind its trees: Eilert Sundts hus (Leif Olav Moen, 1967) and its neighbours of red brick and dark metal. Floors are counted from the map, their height is guessed.
 */
export const BLINDERN: Place = {
  name: 'Blindern', at: [-225, -2585], r: 130, tall: { [SUNDT]: 14.4, [MUNCH]: 14.4, [TRESCHOW]: 42, [WERGELAND]: 21 },
  *big(s) {
    const b = new Town();
    yield* block(b, LOW, 4, s.y); yield* block(b, TOWER, 12, s.y);
    const gable = facing(LOW, 0.8, 0.6); b.word(gable, 'EILERT SUNDTS HUS', gable.len / 2, ground(LOW, s.y)[1] + 4, 0.7, '#f3efe4', 0.05);
    yield* block(b, s.plan(MUNCH, 0.5), 4, s.y, 13); yield* block(b, s.plan(TRESCHOW, 1), 12, s.y); yield* block(b, s.plan(WERGELAND, 3), 6, s.y);
    yield b;
  },
};

/** Ole-Johan Dahls hus, from the air: ten floors next to the rails, the long low part, and two halls of red brick by the pond. */
const HIGH: Plan = outline([-478.3, -2862.9], [-491.4, -2873.5], [-494.3, -2870.2], [-499.9, -2874.6], [-519.2, -2849.6], [-500.2, -2834.7]);
const BAR: Plan = outline([-500.2, -2834.7], [-519.2, -2849.6], [-542.3, -2817.9], [-570.5, -2781.3], [-577.3, -2773.1], [-581.4, -2776.1], [-585, -2771.7], [-580.8, -2768.5], [-605.6, -2736.6], [-587, -2723], [-576.9, -2736.5], [-538.9, -2785.2]);
const HALLS: readonly (readonly [Plan, high: number])[] = [[outline([-554.2, -2765.6], [-553.8, -2765.1], [-545, -2762], [-541, -2760.6], [-534.7, -2777.8], [-533.4, -2781.3], [-538.9, -2785.2]), 6], [outline([-576.9, -2736.5], [-574.5, -2739.4], [-570, -2735.9], [-563.5, -2730.9], [-551.1, -2746.6], [-562.2, -2755.2]), 5]];

/** Dark metal with narrow windows that are never in line, over a floor of glass behind pale columns; white concrete where the ground falls away. */
function* slate(b: Town, p: Plan, floor: number, rows: number, y: Site['y']): Work {
  const base = floor + 4.2, top = base + rows * 6.4, low = ground(p, y)[0] - 0.8;
  for (const f of walls(p)) {
    b.panel('stone', f, 0, f.len, low, floor + 0.1, -0.9, '#dedcd4', 1, PLAIN); b.bays(f, 0, f.len, floor + 0.1, base, 6.4, PANE.hall, -0.9);
    for (let x = 0.4; x < f.len; x += 5.2) { const [u, , v] = b.at(f, x, 0, -0.35); b.post(u, v, low, base, 0.24, '#e3e2dc', 8); }
    const n = Math.max(1, Math.round(f.len / 8)), w = f.len / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) b.panel('glass', f, i * w, (i + 1) * w, base + j * 6.4, base + (j + 1) * 6.4, 0, '#ffffff', 0.95 + ((i * 3 + j) % 4) * 0.04, (i + j + Math.round(f.len)) % 2 ? [PANE.slate[2], PANE.slate[1], PANE.slate[0], PANE.slate[3]] : PANE.slate);
    yield;
  }
  b.soffit(p, base, '#6a6f70'); b.belt(p, top - 0.1, top + 0.25, 0.06, '#3a4044'); b.cap(p, top, '#5a5c5c');
  yield;
}
export const INFORMATICS: Place = {
  name: 'Ole-Johan Dahls hus', at: [-545, -2800], r: 95, tall: { [DAHL]: 20 },
  *big(s) {
    const b = new Town();
    yield* slate(b, HIGH, 90, 5, s.y); yield* slate(b, BAR, 87.4, 2, s.y);
    for (const [p, high] of HALLS) { const [low, g] = ground(p, s.y); b.mass(p, low - 0.8, g + high, '#ffffff', 'brick', '#77756f'); for (const f of walls(p)) if (f.len > 8) b.bays(f, 1, f.len - 1, g + 0.8, g + 2.2, 3, PANE.band, 0.03); b.belt(p, g + high - 0.2, g + high + 0.1, 0.06, '#54595b'); }
    b.word(facing(HIGH, 0.8, 0.6), 'OLE-JOHAN DAHLS HUS', 12, 94.35, 0.75, '#eef0ee', 0.12);
    yield b;
  },
};
