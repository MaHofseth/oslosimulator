import type { Face, Point } from '../../landmarks/builder';
import { face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Church } from '../churches/kit';
import { ahead, type P2 } from '../stortorvet/kit';
import { HOYESTERETT } from './plan';
import { PANE } from './textures';

const BRICK = '#ffb7a2', ROUGH = '#e9e7e2', RING = '#a9a49b', STONE = '#c9c2b6', SHADE = '#b5ada1', ROOF = '#74797a', IRON = '#2a2c2e', WOOD = '#6a3a22';
/** The front looks to +v: the long wall, the ends that stand out from it, and the middle, in two steps. */
const FRONT = 8.6, BACK = -3.2, E0 = -53.6, E1 = 56;
type Hole = { x: number; w: number; y0: number; y1: number; depth: number; arch?: boolean; fill: typeof PANE.brown };

/**
 * The house of the supreme court (Hans Jacob Sparre, 1903): red brick between bands of pale granite over a ground floor of rough blocks, nine bays of
 * round-headed windows on either side of a middle with half-columns before three great arches, and a pavilion at each end. The end to the west has
 * photographs; the one to the east is made like it. The back, against its neighbours, is plain and a guess.
 */
export function hoyesterett(): Church {
  const m = new Church(), G = HOYESTERETT.ground, H = (h: number): number => G + h, DEEP = G - 5;
  const LOW = H(8.8), SILL = H(13.7), TOP = H(17), EDGE = H(19.3);
  const arched = (x: number, y0: number, y1: number, w = 1.65): Hole => ({ x, w, y0: H(y0), y1: H(y1), depth: 0.42, arch: true, fill: PANE.brown }), square = (x: number, y0: number, y1: number, w = 1.6): Hole => ({ x, w, y0: H(y0), y1: H(y1), depth: 0.36, fill: PANE.brown });
  /** Stones round the head of an opening, with one that reaches out further, and two in the walls of brick. */
  const crown = (f: Face, o: Hole, wide: number, css: string, layer: 'stone' | 'yellow' = 'stone', out = 0.12): void => {
    const y = o.y1 - o.w / 2, r = o.w / 2; m.archivolt('stone', f, o.x, y, r, wide, out, layer === 'stone' ? css : RING); m.slab('stone', f, o.x - 0.24, o.x + 0.24, o.y1 - 0.05, o.y1 + wide + 0.3, 0, out + 0.12, STONE);
    if (layer === 'stone') for (const s of [-1, 1]) m.shape(layer, f, (s < 0 ? [[-0.92, 0.62], [-0.55, 0.98], [-0.95, 1.6], [-1.5, 1.05]] : [[0.55, 0.98], [0.92, 0.62], [1.5, 1.05], [0.95, 1.6]]).map(([a, b]): [number, number] => [o.x + a * r * 1.1, y + b * r * 1.1]), out + 0.02, css);
  };
  /** The foot and the ground floor, of rough granite: small windows to the cellar and round-headed ones over them. */
  const ground = (f: Face, xs: number[]): void => {
    const holes = xs.map((x) => arched(x, 4.3, 7.2)); m.wall('yellow', f, 0, f.len, H(3.2), LOW, ROUGH, holes); for (const o of holes) crown(f, o, 0.62, ROUGH, 'yellow', 0.08);
    m.wall('yellow', f, 0, f.len, DEEP, H(3.2), ROUGH, xs.map((x) => ({ x, w: 1.5, y0: H(1.4), y1: H(2.55), depth: 0.4, fill: PANE.dark }))); m.slab('stone', f, 0, f.len, DEEP, H(f.u + f.du * f.len / 2 > 40 ? -1.4 : 0.6), 0, 0.22, SHADE, 1); m.slab('stone', f, 0, f.len, H(3), H(3.35), 0, 0.2, STONE);
    m.slab('stone', f, 0, f.len, LOW - 0.3, LOW + 0.35, 0, 0.16, STONE); m.slab('stone', f, -0.1, f.len + 0.1, LOW + 0.35, LOW + 0.55, 0, 0.32, STONE);
  };
  const cornice = (f: Face, y: number, k = 1): void => { // three bands, each further out than the one below, with teeth under the last
    m.slab('stone', f, 0, f.len, y, y + 0.9 * k, 0, 0.14, STONE); m.slab('stone', f, -0.35, f.len + 0.35, y + 0.9 * k, y + 1.3 * k, 0, 0.42, SHADE); m.slab('stone', f, -0.8, f.len + 0.8, y + 1.55 * k, y + 1.95 * k, 0, 0.92, STONE); m.panel('stone', f, 0, f.len, y + 1.2 * k, y + 1.6 * k, 0.35, SHADE, 0.75);
    const n = Math.round(f.len / 0.55); for (let i = 0; i < n; i++) m.slab('stone', f, (i / n) * f.len + 0.1, (i / n) * f.len + 0.36, y + 1.3 * k, y + 1.56 * k, 0.3, 0.66, STONE, 0.95, false);
  };
  const rail = (f: Face, y: number): void => { m.slab('stone', f, 0, f.len, y + 0.4, y + 0.46, -0.04, 0.02, IRON, 1, false); const n = Math.round(f.len / 1.1); for (let i = 0; i <= n; i++) { const x = (i / n) * (f.len - 0.06); m.slab('stone', f, x, x + 0.06, y, y + 0.6, -0.04, 0.02, IRON, 1, false); } };
  const wall = (f: Face, holes: Hole[], y1 = TOP): void => { m.wall('brick', f, 0, f.len, LOW + 0.55, y1, BRICK, holes); m.slab('stone', f, 0, f.len, SILL - 0.25, SILL + 0.1, 0, 0.12, STONE); };

  // The two long wings.
  for (const [a, b] of [[42.6, 11.6], [-8.9, -39.9]]) {
    const f = face([a, FRONT], [b, FRONT]), n = 9, w = f.len / n, xs = Array.from({ length: n }, (_, i) => (i + 0.5) * w); ground(f, xs);
    const one = xs.map((x) => arched(x, 9.75, 12.4)), two = xs.map((x) => square(x, 13.8, 16.4)); wall(f, [...one, ...two]);
    for (const o of one) { crown(f, o, 0.42, STONE); m.slab('stone', f, o.x - 1.05, o.x + 1.05, o.y0 - 0.28, o.y0, 0, 0.2, STONE); for (const s of [-1, 1]) m.slab('stone', f, o.x + s * 1.06 - 0.23, o.x + s * 1.06 + 0.23, o.y1 - 1.2, o.y1 - 0.8, 0, 0.14, STONE); }
    for (const o of two) m.slab('stone', f, o.x - 0.8, o.x + 0.8, o.y1, TOP, 0, 0.06, STONE, 1, false); cornice(f, TOP); m.slab('stone', f, 0, f.len, H(18.9), EDGE, 0, 0.1, STONE); rail(ahead(f, 0.4), H(18.95));
  }

  // The pavilions at the ends, taller and without a slope to be seen.
  for (const e of [-1, 1] as const) {
    const [a, b] = e < 0 ? [-39.9, -51.2] : [53.8, 42.6], OUT = 11, f = face([a, OUT], [b, OUT]), mid = f.len / 2, HIGH = H(18), CREST = H(21.6);
    ground(f, [mid - 2.35, mid + 2.35]); const arch = [mid - 2.35, mid + 2.35].map((x) => arched(x, 9.75, 12.7, 1.9));
    wall(f, [...arch, ...[-1.75, 0, 1.75].map((d) => square(mid + d, 14.6, 17.4, 1.35))], HIGH); for (const o of arch) { crown(f, o, 0.55, STONE); m.slab('stone', f, o.x - 1.2, o.x + 1.2, o.y0 - 0.28, o.y0, 0, 0.2, STONE); }
    for (const d of [-2.65, -0.88, 0.88, 2.65]) { const p = m.at(f, mid + d, 0, 0.12); m.tube([{ p: [p[0], H(14.5), p[2]], r: 0.36 }, { p: [p[0], H(17.3), p[2]], r: 0.3 }], STONE, 10); m.slab('stone', f, mid + d - 0.42, mid + d + 0.42, H(17.3), H(17.6), 0, 0.55, STONE); m.slab('stone', f, mid + d - 0.42, mid + d + 0.42, H(14.3), H(14.55), 0, 0.55, STONE); }
    m.slab('stone', f, mid - 3.2, mid + 3.2, H(13.95), H(14.3), 0, 0.5, STONE); m.slab('stone', f, mid - 3.1, mid + 3.1, H(17.6), HIGH, 0, 0.4, STONE); m.shape('stone', f, [[mid, H(12.2)], [mid + 0.6, H(12.8)], [mid + 0.6, H(13.8)], [mid - 0.6, H(13.8)], [mid - 0.6, H(12.8)]], 0.22, STONE); m.slab('stone', f, mid - 0.6, mid + 0.6, H(12.8), H(13.8), 0, 0.21, STONE);
    // Its narrow sides next to the wing and to the end, and the step in the corner between it and the end.
    const step = e < 0 ? [face([b, FRONT + 0.2], [E0, FRONT + 0.2])] : [face([E1, FRONT - 0.7], [a, FRONT - 0.7])];
    for (const s of [face([b, OUT], [b, FRONT]), face([a, FRONT - (e > 0 ? 0.7 : 0)], [a, OUT]), ...step]) { m.panel('yellow', s, 0, s.len, DEEP, LOW, 0, ROUGH); m.panel('brick', s, 0, s.len, LOW, HIGH, 0, BRICK); for (const y of [[3, 3.35], [8.5, 9.35], [13.45, 13.8]]) m.slab('stone', s, 0, s.len, H(y[0]), H(y[1]), 0, 0.16, STONE); cornice(s, HIGH); }
    cornice(f, HIGH);

    // The end itself: three bays between flat pillars that go up through two storeys, and a narrow one of brick on each side.
    const u = e < 0 ? E0 : E1, back = e < 0 ? -8.2 : -10.6, g = e < 0 ? face([u, FRONT + 0.2], [u, back]) : face([u, back], [u, FRONT - 0.7]), c = g.len / 2, bays = [c - 3.3, c, c + 3.3];
    ground(g, bays); const up1 = bays.map((x) => arched(x, 9.75, 12.7, 1.75)), up2 = bays.map((x) => square(x, 13.9, 17.3, 1.75)), small = [c - 6.7, c + 6.7].map((x) => square(x, 10, 11.7, 0.9));
    m.wall('stone', g, c - 5.1, c + 5.1, LOW + 0.55, HIGH, STONE, [...up1, ...up2]); m.wall('brick', g, 0, c - 5.1, H(12.6), HIGH, BRICK); m.wall('brick', g, c + 5.1, g.len, H(12.6), HIGH, BRICK);
    m.wall('stone', g, 0, c - 5.1, LOW + 0.55, H(12.6), STONE, small.slice(0, 1)); m.wall('stone', g, c + 5.1, g.len, LOW + 0.55, H(12.6), STONE, small.slice(1)); m.slab('stone', g, 0, g.len, H(12.6), H(12.95), 0, 0.14, STONE);
    for (const x of [c - 4.95, c - 1.65, c + 1.65, c + 4.95]) { m.slab('stone', g, x - 0.5, x + 0.5, LOW + 0.55, H(17.2), 0, 0.3, STONE); m.slab('stone', g, x - 0.68, x + 0.68, H(17.2), HIGH, 0, 0.42, STONE); }
    for (const o of small) { m.slab('stone', g, o.x - 0.75, o.x + 0.75, o.y1, o.y1 + 0.3, 0, 0.3, STONE); m.shape('stone', g, [[o.x - 0.8, o.y1 + 0.3], [o.x + 0.8, o.y1 + 0.3], [o.x, o.y1 + 0.85]], 0.28, STONE); m.rake('stone', g, [o.x - 0.9, o.y1 + 0.25], [o.x, o.y1 + 0.85], 0.16, 0, 0.42, STONE); m.rake('stone', g, [o.x, o.y1 + 0.85], [o.x + 0.9, o.y1 + 0.25], 0.16, 0, 0.42, STONE); }
    cornice(g, HIGH);
    // Over the cornice a low storey of brick with a coping, and blocks of stone on its edge.
    const P: Plan = e < 0 ? [[E0 + 0.3, back + 1], [-39.9, back + 1], [-39.9, OUT - 0.4], [-51.2, OUT - 0.4], [-51.2, FRONT], [E0 + 0.3, FRONT]] : [[43.5, back + 1], [E1 - 0.3, back + 1], [E1 - 0.3, FRONT - 0.7], [53.8, FRONT - 0.7], [53.8, OUT - 0.4], [43.5, OUT - 0.4]];
    for (const s of walls(P)) { m.panel('brick', s, 0, s.len, H(17), CREST - 0.5, 0, BRICK); for (const x of s.len > 6 ? [0.5, s.len / 2 - 1.8, s.len / 2 + 1.8, s.len - 0.5] : [0.5]) m.slab('stone', s, x - 0.45, x + 0.45, CREST - 0.4, CREST + 0.3, -0.5, 0.35, STONE); rail(ahead(s, 0.1), CREST); }
    m.belt(P, CREST - 0.5, CREST, 0.25, STONE); m.cap(grow(P, 0.25), CREST, ROOF);
    // The part behind, down to the neighbours.
    const q: Plan = e < 0 ? [[E0, back], [-33.9, back], [-33.9, BACK], [-39.9, BACK]] : [[36.6, BACK], [43.5, BACK], [43.5, back], [E1, back]]; for (let i = 0; i + 1 < q.length; i++) rear(face(q[i], q[i + 1]), e < 0 && i === 0 ? EDGE : HIGH + 1.5);
    if (e < 0) m.cap([[-39.9, back], [-33.9, back], [-33.9, BACK], [-39.9, BACK]], EDGE, ROOF);
    m.block([Math.min(a, b, u), back, Math.max(a, b, u), OUT], DEEP, H(21));
  }

  // The middle: a block of brick, and on it the three bays with their half-columns.
  const M0 = -8.9, M1 = 11.6, A = 11.5, P0 = -6.5, P1 = 9.3, B = 12.4, HIGH = H(18.4), CREST = H(23.6);
  for (const f of [face([M1, FRONT], [M1, A]), face([M1, A], [P1, A]), face([P0, A], [M0, A]), face([M0, A], [M0, FRONT])]) { m.panel('yellow', f, 0, f.len, DEEP, LOW, 0, ROUGH); m.panel('brick', f, 0, f.len, LOW, HIGH, 0, BRICK); for (const y of [[3, 3.35], [8.5, 9.35], [13.45, 13.8]]) m.slab('stone', f, 0, f.len, H(y[0]), H(y[1]), 0, 0.16, STONE); cornice(f, HIGH, 1.15); }
  for (const f of [face([P1, A], [P1, B]), face([P0, B], [P0, A])]) { m.panel('yellow', f, 0, f.len, DEEP, LOW, 0, ROUGH); m.panel('stone', f, 0, f.len, LOW, HIGH, 0, STONE); cornice(f, HIGH, 1.15); }
  const f = face([P1, B], [P0, B]), c = f.len / 2, bays = [c - 4.55, c, c + 4.55], gate = bays.map((x) => ({ ...arched(x, x === c ? 0.7 : 3.5, 7.9, 2.7), depth: 0.7, ...(x === c && { fill: PANE.gate }) }));
  m.wall('yellow', f, 0, f.len, DEEP, LOW, ROUGH, gate); for (const o of gate) crown(f, o, 0.85, ROUGH, 'yellow', 0.12); m.slab('stone', f, 0, c - 1.9, DEEP, H(1.2), 0, 0.3, STONE); m.slab('stone', f, c + 1.9, f.len, DEEP, H(1.2), 0, 0.3, STONE); m.slab('stone', f, -0.1, f.len + 0.1, LOW - 0.3, LOW + 0.55, 0, 0.34, STONE);
  const great = bays.map((x) => ({ ...arched(x, 11, 16.8, 2.75), depth: 0.6 })); m.wall('stone', f, 0, f.len, LOW + 0.55, HIGH, STONE, great); for (const o of great) { m.archivolt('stone', f, o.x, o.y1 - o.w / 2, o.w / 2, 0.45, 0.14, STONE); m.slab('stone', f, o.x - 1.75, o.x + 1.75, o.y0 - 0.35, o.y0, 0, 0.3, STONE); m.crate('stone', f, o.x - 0.6, o.x + 0.6, H(9.4), H(11), 0, 0.45, SHADE); m.egg(m.at(f, o.x, H(11.1), 0.3), [0.45, 0.5, 0.3], SHADE); for (const y of [13.2, 15.3]) m.slab('stone', f, o.x - 1.35, o.x + 1.35, H(y), H(y) + 0.14, -0.6, -0.48, WOOD, 1, false); }
  for (const x of [c - 7, c + 7]) { m.slab('stone', f, x - 0.75, x + 0.75, LOW + 0.55, H(17.7), 0, 0.42, STONE); m.slab('stone', f, x - 0.9, x + 0.9, H(17.7), HIGH, 0, 0.56, STONE); m.slab('stone', f, x - 0.9, x + 0.9, LOW + 0.55, H(10.1), 0, 0.56, STONE); }
  for (const x of [c - 2.28, c + 2.28]) { const p = m.at(f, x, 0, 0.18); m.tube([{ p: [p[0], H(9.9), p[2]], r: 0.72 }, { p: [p[0], H(13), p[2]], r: 0.7 }, { p: [p[0], H(17.5), p[2]], r: 0.6 }], STONE, 14); m.tube([{ p: [p[0], H(17.3), p[2]], r: 0.62 }, { p: [p[0], H(17.7), p[2]], r: 0.8 }], SHADE, 14); m.slab('stone', f, x - 0.85, x + 0.85, H(17.7), HIGH, 0, 1, STONE); m.slab('stone', f, x - 0.85, x + 0.85, LOW + 0.55, H(9.9), 0, 1, STONE); }
  cornice(f, HIGH, 1.15);
  // The low storey over it, with small windows and ornaments on the cornice before them, and the pole for the flag.
  const over: Plan = [[M0 + 0.3, BACK - 5], [M1 - 0.3, BACK - 5], [M1 - 0.3, A - 0.4], [M0 + 0.3, A - 0.4]], attic = face([M1 - 0.3, A - 0.4], [M0 + 0.3, A - 0.4]);
  for (const s of walls(over)) { const at = s.v > 10 && s.du < 0; if (at) m.wall('brick', s, 0, s.len, H(18), CREST - 0.5, BRICK, Array.from({ length: 6 }, (_, i) => square(attic.len / 2 + (i - 2.5) * 1.75, 21.3, 22.6, 1))); else m.panel('brick', s, 0, s.len, H(18), CREST - 0.5, 0, BRICK); rail(ahead(s, 0.1), CREST); for (const x of s.len > 6 ? [0.6, s.len / 3, (s.len * 2) / 3, s.len - 0.6] : [0.6]) m.slab('stone', s, x - 0.5, x + 0.5, CREST - 0.4, CREST + 0.3, -0.5, 0.4, STONE); }
  m.belt(over, CREST - 0.5, CREST, 0.3, STONE); m.cap(grow(over, 0.3), CREST, ROOF); m.post((M0 + M1) / 2, 8, CREST, H(33), 0.09, '#6f8f7f', 8); m.egg([(M0 + M1) / 2, H(33.1), 8], [0.16, 0.16, 0.16], '#b08c3c');
  for (const [x, h] of [[c - 7, 1.6], [c - 2.28, 1], [c + 2.28, 1], [c + 7, 1.6]]) { const p = m.at(f, x, 0, 0.1), y = H(20.65); m.crate('stone', f, x - 0.5, x + 0.5, y, y + 0.5, -0.5, 0.6, STONE); m.tube([{ p: [p[0], y + 0.5, p[2]], r: 0.42 }, { p: [p[0], y + 0.5 + h * 0.5, p[2]], r: 0.34 }, { p: [p[0], y + 0.5 + h, p[2]], r: 0.05 }], STONE, 8); }
  // Steps up to the door, and on each side of it a pillar with lamps.
  for (let k = 0; k < 4; k++) m.bar(f, c - 5.2 - k * 0.1, c + 5.2 + k * 0.1, DEEP, H(0.7 - k * 0.17), 0, 1 + k * 0.38, '#a9a299', 1 - k * 0.015);
  for (const s of [-1, 1]) { const x = c + s * 2.3; m.crate('stone', f, x - 0.75, x + 0.75, DEEP, H(1.7), 0.7, 2.2, STONE); m.crate('stone', f, x - 0.5, x + 0.5, H(1.7), H(3), 0.95, 1.95, STONE); const p = m.at(f, x, 0, 1.45); m.tube([{ p: [p[0], H(3), p[2]], r: 0.42 }, { p: [p[0], H(5.6), p[2]], r: 0.34 }, { p: [p[0], H(6.6), p[2]], r: 0.08 }], ROUGH, 10); for (const d of [-1, 1]) { const a = m.at(f, x + d * 0.42, H(4.5), 1.45), b = m.at(f, x + d * 0.85, H(4.6), 1.45); m.rod(a, b, 0.05, '#4c6a5c'); m.egg([b[0], H(5), b[2]], [0.2, 0.32, 0.2], '#e9e4d4'); } }

  // The back and the roofs: a low slope behind the edge of the wings, and the higher part behind the middle.
  function rear(s: Face, y: number): void {
    if (s.len < 0.3) return; m.panel('brick', s, 0, s.len, DEEP, y, 0, BRICK, 0.92); const n = Math.floor(s.len / 3.4); for (let i = 0; i < n; i++) for (const h of [4.2, 9.6, 13.9]) m.panel('glass', s, ((i + 0.5) / n) * s.len - 0.7, ((i + 0.5) / n) * s.len + 0.7, H(h), H(h + 2.3), 0.04, '#ffffff', 0.9, PANE.brown);
  }
  rear(face([-33.9, BACK], [-8.6, BACK]), EDGE); rear(face([10.8, BACK], [36.6, BACK]), EDGE); rear(face([-8.6, BACK], [-8.6, -8.3]), H(19)); rear(face([-8.6, -8.3], [10.8, -8.3]), H(19)); rear(face([10.8, -8.3], [10.8, BACK]), H(19));
  const pt = (u: number, y: number, v: number): Point => [u, y, v];
  for (const [a, b] of [[-39.9, M0], [M1, 43.5]] as P2[]) { const mid = (FRONT + BACK) / 2, y = H(20.9); m.slope(pt(b, H(18.95), FRONT + 0.6), pt(a, H(18.95), FRONT + 0.6), pt(a, y, mid), pt(b, y, mid), ROOF); m.slope(pt(a, EDGE, BACK - 0.3), pt(b, EDGE, BACK - 0.3), pt(b, y, mid), pt(a, y, mid), ROOF, 0.95); m.block([a, BACK, b, FRONT], DEEP, H(20)); }
  const K: Plan = [[-6.5, -7], [9, -7], [9, 1], [-6.5, 1]]; for (const s of walls(K)) m.panel('stone', s, 0, s.len, CREST, H(25), 0, '#8b8d8c'); m.loft(grow(K, 0.3), H(25), grow(K, -3.6), H(26.8), ROOF); m.cap(grow(K, -3.6), H(26.8), ROOF);
  m.block([M0, -8.3, M1, B], DEEP, H(24));
  return m;
}
