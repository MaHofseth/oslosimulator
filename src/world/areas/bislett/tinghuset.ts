import { PLAIN, grow, outline, walls, wallAt, face, Town, type Place, type Plan, type Row } from './kit';
import { PANE } from './textures';

const GRANITE = '#e2ddd2', PALE = '#eceae4', IRON = '#34383a', BLUE = '#3f5f80';
const HOUSE = 32448520, FRONT = face([744.7, -304.3], [752.7, -339.4]), MIDDLE = FRONT.len / 2, EAVES = 31.5;
/** The house without its bays and notches, for the roof. */
const BODY: Plan = outline([744.9, 304.3], [752.8, 339.3], [757, 345.5], [775, 342.5], [786, 345.5], [812.2, 304.5], [807.2, 285.7], [751, 298.8], [749, 303.4]);
const CORNER: Plan = outline([753.4, 339.3], [756.4, 338.6], [757.6, 344], [758.2, 345.4], [760.6, 346.4], [775.6, 342.9], [774, 336]);
/** Level ground in front of the doors. */
const GROUND = 12.8;

/**
 * Oslo tinghus, the court house (Østgaard Arkitekter, 1994), after photographs: pale granite, a base of pillars with slatted screens, a blue
 * bay of glass over the doors, and a glass floor under a thin roof. Heights are counted in floors from the photographs; its back is guessed.
 */
export const TINGHUSET: Place = {
  name: 'Tinghuset', at: [775, 318], r: 48, tall: { [HOUSE]: EAVES },
  paved: [{ p: [[734.5, 303.6], [744.2, 303.6], [752.2, 339], [741.5, 338.5]], css: '#ffffff' }],
  *big({ plan }) {
    const b = new Town(), g = GROUND, p = plan(HOUSE), f = FRONT, front = wallAt(p, 748.7, 321.8), top = g + EAVES;
    // The front: a base of pillars two floors high, then a blank wall with a column of windows on either side of the bay.
    const bays = [-1, 1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => MIDDLE + s * (4.95 + 2.82 * i))), base = g + 9;
    b.wall('stone', f, 0, f.len, g - 1, base, GRANITE, [...bays.map((x) => ({ x, w: 1.95, y0: g + 0.15, y1: g + 8.3, depth: 0.8 })), { x: MIDDLE, w: 7, y0: g + 0.6, y1: g + 8.5, depth: 1.5, fill: PANE.entrance }]);
    for (const x of bays) {
      b.panel('stone', f, x - 1, x + 1, g, g + 4.75, -0.75, PALE, 0.95); b.panel('glass', f, x - 0.09, x + 0.09, g + 0.5, g + 4.1, -0.72, '#ffffff', 1, PANE.black);
      b.bar(f, x - 0.98, x + 0.98, g + 4.65, g + 4.85, -0.75, -0.3, IRON); b.panel('glass', f, x - 0.98, x + 0.98, g + 4.85, g + 8.3, -0.4, '#ffffff', 1, PANE.lattice); b.panel('stone', f, x - 0.98, x + 0.98, g + 8.1, g + 8.32, -0.36, '#4d3426', 1, PLAIN);
    }
    b.word(f, 'OSLO TINGHUS', MIDDLE, g + 5.95, 0.5, '#f3ead2', -1.42);
    b.wall('stone', f, 0, f.len, base, top, GRANITE, [
      ...bays.filter((_, i) => i % 5).map((x) => ({ x, w: 0.42, y0: base + 1.1, y1: base + 3.7, depth: 0.4, fill: PANE.black })),
      ...[0, 1, 2, 3, 4].flatMap((j) => [-1, 1].map((s) => ({ x: MIDDLE + s * 4.3, w: 4.3, y0: g + 13.9 + j * 3.45, y1: g + 16 + j * 3.45, depth: 0.35, fill: PANE.wide }))),
      ...[-1, 1].map((s) => ({ x: MIDDLE + s * 4.3, w: 4.3, y0: base + 1.3, y1: base + 3.4, depth: 0.5, fill: PANE.band })),
    ]);
    for (const x of bays.filter((_, i) => i % 5)) b.bar(f, x - 0.1, x + 0.1, base + 3.9, base + 4.2, 0, 0.16, '#f4e3b8');
    for (const s of [-1, 1]) for (const d of [9.3, 13.4]) for (let j = 0; j < 5; j++) b.bar(f, MIDDLE + s * d - 0.11, MIDDLE + s * d + 0.11, g + 14.4 + j * 3.45, g + 14.62 + j * 3.45, 0, 0.14, '#fbfaf6');
    yield;
    // The bay of blue glass, the round balcony under it and the flagpole.
    b.slab('stone', f, MIDDLE - 1.35, MIDDLE + 1.35, g + 11.2, g + 31.9, 0, 1.1, BLUE);
    for (let j = 0; j < 6; j++) { const y = g + 11.3 + j * 3.45; b.panel('glass', f, MIDDLE - 1.3, MIDDLE + 1.3, y, y + 3.35, 1.14, '#ffffff', 1, PANE.bay); for (const s of [-1, 1]) { const x = MIDDLE + s * 1.4, q = s < 0 ? [0, 1.1] : [1.1, 0]; b.quad('glass', b.at(f, x, y, q[0]), b.at(f, x, y, q[1]), b.at(f, x, y + 3.35, q[1]), b.at(f, x, y + 3.35, q[0]), '#ffffff', PANE.bay, 0.9); } }
    const out = Math.atan2(-f.du, f.dv), [cu, , cv] = b.at(f, MIDDLE, 0), R = 4.6, deck = g + 8.75;
    b.lathe('stone', [cu, cv], [[0, deck], [R, deck], [R + 0.1, deck + 0.35], [0, deck + 0.36]], '#dcdad3', 18, out - Math.PI / 2, out + Math.PI / 2);
    const ring = (y: number, r: number): { p: readonly [number, number, number]; r: number }[] => Array.from({ length: 17 }, (_, i) => { const a = out - Math.PI / 2 + (Math.PI * i) / 16; return { p: [cu + Math.cos(a) * (R - 0.1), y, cv + Math.sin(a) * (R - 0.1)], r }; });
    for (const [h, r] of [[0.62, 0.025], [0.84, 0.025], [1.06, 0.025], [1.35, 0.05]]) b.tube(ring(deck + h, r), '#c9cccd', 4);
    for (const { p: [u, , v] } of ring(0, 0).filter((_, i) => i % 2 === 0)) b.post(u, v, deck + 0.3, deck + 1.35, 0.035, '#c9cccd', 4);
    b.tube([{ p: b.at(f, MIDDLE, deck, 2.4), r: 0.1 }, { p: b.at(f, MIDDLE, g + 39, 2.4), r: 0.05 }], '#eef0ef', 6);
    yield;
    // The other sides: floors of windows in granite, ribbons round the south corner, and the blank stair tower on the north corner.
    for (const w of walls(p)) {
      if (w.u === front.u && w.v === front.v) continue;
      const x = w.u + (w.du * w.len) / 2, z = -w.v - (w.dv * w.len) / 2, round = x > 753 && x < 762 && z > 338, stair = x < 749 && z < 304;
      if (stair) b.panel('stone', w, 0, w.len, g - 1, top, 0, w.len < 0.95 && x > 748 ? '#3a444c' : GRANITE, 1, PLAIN);
      else if (round || w.len < 3) {
        b.panel('stone', w, 0, w.len, g - 1, top, 0, GRANITE, 1, round ? PLAIN : undefined);
        if (round && w.len > 0.6) for (let j = 0; j < 7; j++) b.panel('glass', w, w.len > 3 ? 1.2 : 0, w.len, g + 6.6 + j * 3.45, g + 8.5 + j * 3.45, 0.05, '#ffffff', 0.95, w.len > 3 ? PANE.wide : PANE.strip);
      } else {
        const rows: Row[] = [{ y: g + 4.3, h: 3.2, w: 1.9, pitch: 3.6, cell: PANE.lattice }]; for (let j = 0; j < 6; j++) rows.push({ y: g + 10.4 + j * 3.45, h: 1.9, w: 2.4, pitch: 3.6, cell: PANE.wide });
        b.rows('stone', w, g - 1, top, GRANITE, rows, 0.3, 1);
      }
      yield;
    }
    b.belt(p, top - 0.35, top, 0.06, '#efece4'); b.cap(p, top, '#8e8c88');
    b.mass(outline([745.8, 299.9], [746.3, 301.9], [747.5, 302.9], [748.3, 302.7], [751.8, 302], [751.2, 298.7]), top, top + 1.6, GRANITE);
    // The top floor: glass, set back, under a thin roof that reaches far out.
    const glass = grow(BODY, -2.6); for (const w of walls(glass)) b.bays(w, 0, w.len, top, top + 3.3, 6.5, PANE.band, 0, 0.95);
    b.plate(grow(BODY, 0.7), top + 3.3, top + 3.65, '#62686b', '#eef0ef'); b.plate(grow(CORNER, 1), top + 0.1, top + 0.42, '#62686b', '#eef0ef');
    for (let i = 0; i < 9; i++) { const x = 1 + (i * (f.len - 2)) / 8; b.rod(b.at(f, x, top, -1.9), b.at(f, x, top + 3.4, 0.3), 0.06, '#d7dad9'); }
    yield b;
  },
  *small({ y }) {
    const b = new Town('plaster', true), f = FRONT, g = GROUND, ground = (x: number, out: number): number => { const q = b.at(f, x, 0, out); return y(q[0], -q[2]); };
    // Four steps up to the doors, with rails, then low blocks of granite, bollards and lamps towards the rails.
    b.bar(f, 7, f.len - 7, g - 0.6, g + 0.6, 0, 3, '#c9c5bb'); b.steps(f, 7, f.len - 7, g, g + 0.45, 3, 4.35, '#c9c5bb');
    for (const x of [11, f.len - 11]) { for (const h of [0.5, 0.95]) b.rod(b.at(f, x, g + 0.6 + h, 2.6), b.at(f, x, g + h, 4.5), 0.028, '#b9bdbe'); for (const [o, t] of [[2.6, 0.6], [4.5, 0]]) b.rod(b.at(f, x, g + t - 0.1, o), b.at(f, x, g + t + 0.95, o), 0.03, '#b9bdbe'); }
    for (const x of [3.5, 9.5, 26.5, 32.5]) { const q = ground(x, 7.4); b.bar(f, x - 1.5, x + 1.5, q - 0.3, q + 0.42, 7.1, 7.75, '#bdb8ae'); b.prism(outline(...[[x - 1.5, 7.1], [x + 1.5, 7.1], [x + 1.5, 7.75], [x - 1.5, 7.75]].map(([a, o]) => { const t = b.at(f, a, 0, o); return [t[0], -t[2]] as const; })), q - 0.3, q + 0.42); }
    for (let i = 0; i < 5; i++) { const [u, , v] = b.at(f, MIDDLE - 5 + i * 2.5, 0, 7.6), q = y(u, -v); b.lathe('stone', [u, v], [[0.14, q - 0.2], [0.14, q + 0.85], [0.1, q + 0.93], [0, q + 0.95]], '#9a968e', 8); }
    for (const x of [0.5, f.len - 1.5]) { const [u, , v] = b.at(f, x, 0, 8.6); b.lamp(u, -v, y(u, -v), 6.8, -1.1, 0.25, '#27423a'); }
    for (const x of [10, f.len - 10]) { const q = b.at(f, x, g + 0.6, 1.1); b.lathe('stone', [q[0], q[2]], [[0.42, q[1]], [0.5, q[1] + 0.7], [0.42, q[1] + 0.72]], IRON, 8); b.egg([q[0], q[1] + 1.05, q[2]], [0.5, 0.48, 0.5], '#3f5f38', 0, 8); }
    yield b;
  },
};
