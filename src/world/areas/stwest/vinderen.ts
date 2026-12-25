import type { Face, Spot } from '../../landmarks/builder';
import { PLAIN, face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { Model } from '../stortorvet/kit';
import { WINDOW } from './textures';

const YELLOW = '#e3c983', RED = '#b24a31', LEAD = '#4a4d51', DARK = '#35383c', AWNING = '#d9c79a', GREY = '#6d6a66';
/** Above the sea: the pavement, the cornice, where the steep part of the roof ends, and its top. */
const G = 86.9, CORNICE = 94.1, BREAK = 96.7, TOP = 98.5;

/** The yellow house at the crossing at Vinderen, from about 1910: brick trim, a shaped gable, a roof with a steep lower part and small gables in it. The front to the line is from a photograph, the other sides are guesses. */
export function vinderen(): Model {
  const m = new Model(), W = 15.4, D = 17.7;
  const p: Plan = [[0, 0], [W, 0], [W, D], [0.3, D], [0.3, 12.1], [7.2, 12.1], [7.2, 8.4], [0, 8.4]], all = walls(p), [front, south, east] = all, yard = all.slice(3);
  for (const f of all) {
    m.panel('stone', f, 0, f.len, G - 2, G + 0.5, 0.05, GREY, 1, PLAIN); m.panel('stone', f, 0, f.len, G + 0.5, CORNICE, 0, YELLOW, 1, PLAIN);
    if (f.len > 6) { quoins(f, 0.24); quoins(f, f.len - 0.24); }
  }
  // The roof: steep and dark up to the break, then low.
  const a = grow(p, 0.12), b = grow(p, -0.75), c = grow(p, -2.55);
  m.loft(a, CORNICE + 0.18, b, BREAK, DARK); m.loft(b, BREAK, c, TOP, LEAD); m.cap(c, TOP, LEAD);
  m.belt(b, BREAK - 0.06, BREAK + 0.05, 0.08, LEAD);
  // The cornice stops beside the tall window of the stairs, and runs into the bay.
  const rest = (f: Face): boolean => f.v !== 0 || f.du <= 0;
  m.belt(p, CORNICE - 0.1, CORNICE + 0.18, 0.24, RED, 1, rest); m.belt(p, CORNICE - 0.32, CORNICE - 0.1, 0.12, RED, 0.92, rest);
  for (const [x0, x1] of [[-0.2, 1.78], [3.82, 5.35], [9.6, W + 0.2]]) { m.slab('stone', front, x0, x1, CORNICE - 0.1, CORNICE + 0.18, 0, 0.24, RED); m.slab('stone', front, x0, x1, CORNICE - 0.32, CORNICE - 0.1, 0, 0.12, RED, 0.92); }

  // The front: windows in rows, one tall and round-headed on the stairs, small gables over the cornice, and the bay with its shaped gable.
  for (const [x, y] of [[1.1, G + 4.2], [4.5, G + 4.2], [12.4, G + 4.2], [1.1, G + 1.1], [4.5, G + 1.1], [12.4, G + 1.1], [14.4, G + 1.1]]) sash(front, x, y, 1, 1.9, (x * 10 + y) % 3 < 1.4);
  m.blind('stone', front, 2.8, 1, G + 5.3, G + 8.1, WINDOW.green, RED, 0.18); sash(front, 2.8, G + 1.6, 1, 1.9, false);
  arc(front, 2.8, CORNICE + 0.05, 1.05, 1.35);
  for (const x of [1.1, 4.5, 12.4]) dormer(front, x);
  const bay = face([5.35, -1], [9.6, -1]); shaped(bay, 3); sash(bay, 2.12, G + 1.1, 1.2, 1.9, false); sash(bay, 2.12, G + 4.2, 1.1, 1.95, true); sash(bay, 2.12, G + 7.6, 1.1, 1.5, true);
  // The side to the shops, with a second gable of the same kind.
  for (const x of [1.6, 4.4, 7.2, 10]) { sash(south, x, G + 4.2, 1, 1.9, false); dormer(south, x); }
  for (const [x0, x1] of [[0.8, 3.6], [4.4, 7.4], [8.2, 11]]) shop(south, x0, x1);
  const side = face([W + 0.5, 12.2], [W + 0.5, 16.6]); shaped(side, 2); sash(side, 2.2, G + 4.2, 1.1, 1.95, false); sash(side, 2.2, G + 7.6, 1.1, 1.5, false); shop(side, 0.7, 3.7);
  for (const x of [2.2, 5.2, 8.6, 12]) for (const y of [G + 1.1, G + 4.2]) sash(east, x, y, 1, 1.9, false); for (const x of [3.6, 10.6]) dormer(east, x);
  for (const f of yard) for (let x = 1.5; x < f.len - 0.8; x += 2.6) for (const y of [G + 1.1, G + 4.2]) sash(f, x, y, 1, 1.8, false);
  for (const [u, v] of [[2.6, 4.2], [5.6, 4.6], [11.6, 5], [12.4, 14.4]]) { m.box('stone', [u - 0.55, v - 0.35, u + 0.55, v + 0.35], TOP - 1, TOP + 1.05, GREY, 1, false); m.box('stone', [u - 0.62, v - 0.42, u + 0.62, v + 0.42], TOP + 1.05, TOP + 1.18, '#55524f'); }
  m.block([0, 0, W, 8.4], G - 2, BREAK); m.block([7.2, 8.4, W, 12.1], G - 2, BREAK); m.block([0.3, 12.1, W, D], G - 2, BREAK); m.block([5.35, -1, 9.6, 0], G - 2, BREAK);
  return m;

  function quoins(f: Face, x: number): void { for (let y = G + 0.7, k = 0; y < CORNICE - 0.6; y += 0.62, k++) m.slab('stone', f, x - (k % 2 ? 0.24 : 0.16), x + (k % 2 ? 0.24 : 0.16), y, y + 0.22, 0, 0.035, RED); }
  /** A green casement under a flat arch of brick, with a sill and perhaps an awning. */
  function sash(f: Face, x: number, y: number, w: number, h: number, shaded: boolean): void {
    m.panel('glass', f, x - w / 2, x + w / 2, y, y + h, 0.02, '#ffffff', 1, WINDOW.green);
    m.shape('stone', f, [[x - w / 2 - 0.06, y + h], [x + w / 2 + 0.06, y + h], [x + w / 2 + 0.2, y + h + 0.32], [x - w / 2 - 0.2, y + h + 0.32]], 0.04, RED); m.slab('stone', f, x - w / 2 - 0.12, x + w / 2 + 0.12, y - 0.14, y, 0, 0.12, RED);
    if (!shaded) return;
    const at = (d: number, up: number, out: number) => m.at(f, x + d, y + up, out), r = w / 2 + 0.12;
    m.quad('stone', at(-r, h - 0.62, 0.62), at(r, h - 0.62, 0.62), at(r, h + 0.04, 0.05), at(-r, h + 0.04, 0.05), AWNING, PLAIN); m.quad('stone', at(-r, h - 0.8, 0.62), at(r, h - 0.8, 0.62), at(r, h - 0.62, 0.62), at(-r, h - 0.62, 0.62), AWNING, PLAIN, 0.88);
    for (const s of [-1, 1]) m.quad('stone', at(s * r, h - 0.62, 0.05), at(s * r, h - 0.62, 0.62), at(s * r, h + 0.04, 0.05), at(s * r, h + 0.04, 0.05), AWNING, PLAIN, 0.8);
  }
  function shop(f: Face, x0: number, x1: number): void {
    m.panel('glass', f, x0, x1, G + 0.6, G + 2.9, 0.03, '#ffffff', 1, WINDOW.band); m.slab('stone', f, x0 - 0.1, x1 + 0.1, G + 2.9, G + 3.25, 0, 0.1, RED); for (const x of [x0, x1]) m.slab('stone', f, x - 0.08, x + 0.08, G + 0.5, G + 2.9, 0, 0.07, '#3f5a4c', 1, false);
  }
  /** A low curve of brick over a window that breaks the cornice. */
  function arc(f: Face, x: number, y: number, r: number, h: number): void {
    const n = 8, at = (i: number): Spot => [x + ((i / n) * 2 - 1) * r, y + Math.sin((i / n) * Math.PI) * h];
    m.shape('stone', f, [...Array.from({ length: n + 1 }, (_, i) => at(i))].reverse(), 0.03, YELLOW); for (let i = 0; i < n; i++) m.rake('stone', f, at(i), at(i + 1), 0.16, 0, 0.26, RED);
  }
  /** A small gable in the steep part of the roof, flush with the wall. */
  function dormer(f: Face, x: number): void {
    const w = 0.78, y1 = BREAK - 0.1, at = (d: number, y: number, out: number) => m.at(f, x + d, y, out);
    m.panel('stone', f, x - w, x + w, CORNICE, y1, 0.06, YELLOW, 1, PLAIN); m.shape('stone', f, [[x - w, y1], [x + w, y1], [x, y1 + 0.62]], 0.06, YELLOW);
    m.rake('stone', f, [x - w - 0.1, y1 - 0.02], [x, y1 + 0.66], 0.15, -0.1, 0.16, RED); m.rake('stone', f, [x, y1 + 0.66], [x + w + 0.1, y1 - 0.02], 0.15, -0.1, 0.16, RED);
    for (const s of [-1, 1]) { m.quad('stone', at(s * w, CORNICE, 0.06), at(s * w, CORNICE, -1.4), at(s * w, y1, -1.4), at(s * w, y1, 0.06), YELLOW, PLAIN, 0.85); m.slope(at(s * (w + 0.1), y1 + 0.02, 0.12), at(s * (w + 0.1), y1 + 0.02, -1.8), at(0, y1 + 0.7, -1.8), at(0, y1 + 0.7, 0.12), DARK); }
    m.panel('glass', f, x - 0.45, x + 0.45, CORNICE + 0.42, CORNICE + 1.75, 0.08, '#ffffff', 1, WINDOW.green); arc2(f, x, CORNICE + 1.75);
  }
  function arc2(f: Face, x: number, y: number): void { m.shape('stone', f, [[x - 0.56, y], [x + 0.56, y], [x + 0.42, y + 0.24], [x, y + 0.34], [x - 0.42, y + 0.24]], 0.1, RED); }
  /** A bay whose wall goes up past the roof in curves, with caps of brick on its shoulders and its head. */
  function shaped(f: Face, deep: number): void {
    const l = f.len, mid = l / 2, up = BREAK + 0.35, steps: Spot[] = [[l / 2, up], [l * 0.37, up + 0.12], [l * 0.27, up + 0.55], [l * 0.2, up + 1.1], [l * 0.165, up + 1.6], [l * 0.165, up + 2.05]];
    m.panel('stone', f, 0, l, G - 2, G + 0.5, 0.05, GREY, 1, PLAIN); m.panel('stone', f, 0, l, G + 0.5, up, 0, YELLOW, 1, PLAIN);
    for (const [x, s] of [[0, -1], [l, 1]] as const) { const at = (y: number, out: number) => m.at(f, x, y, out); if (s < 0) m.quad('stone', at(G - 2, -deep), at(G - 2, 0), at(up, 0), at(up, -deep), YELLOW, PLAIN, 0.92); else m.quad('stone', at(G - 2, 0), at(G - 2, -deep), at(up, -deep), at(up, 0), YELLOW, PLAIN, 0.92); }
    for (const out of [0, -0.35]) for (let i = 1; i < steps.length; i++) { const [a, y0] = steps[i - 1], [b, y1] = steps[i]; m.shape('stone', f, [[mid - a, y0], [mid + a, y0], [mid + b, y1], [mid - b, y1]], out, YELLOW, out ? 0.85 : 1); }
    for (const s of [-1, 1]) for (let i = 1; i < steps.length; i++) { const [a, y0] = steps[i - 1], [b, y1] = steps[i], q = [m.at(f, mid + s * a, y0, 0.05), m.at(f, mid + s * a, y0, -0.4), m.at(f, mid + s * b, y1, -0.4), m.at(f, mid + s * b, y1, 0.05)] as const; m.quad('stone', q[0], q[1], q[2], q[3], i < 3 ? RED : YELLOW, PLAIN, 0.96); }
    // Caps: a low arch on each shoulder and one on the head, and a round window under it.
    const cap = (x: number, y: number, r: number): void => { for (let i = 0; i < 6; i++) { const at = (k: number): Spot => [x + ((k / 6) * 2 - 1) * r, y + Math.sin((k / 6) * Math.PI) * r * 0.42]; m.rake('stone', f, at(i), at(i + 1), 0.16, -0.42, 0.12, RED); } m.shape('stone', f, Array.from({ length: 7 }, (_, k): Spot => [x + ((k / 6) * 2 - 1) * r, y + Math.sin((k / 6) * Math.PI) * r * 0.42]).reverse(), 0.02, YELLOW); };
    cap(l * 0.09, up, l * 0.1); cap(l * 0.91, up, l * 0.1); cap(mid, up + 2.05, l * 0.2);
    const ring = (r: number): Spot[] => Array.from({ length: 12 }, (_, i): Spot => [mid + Math.cos((i / 12) * Math.PI * 2) * r, up + 0.95 + Math.sin((i / 12) * Math.PI * 2) * r]); m.shape('stone', f, ring(0.42), 0.04, RED); m.shape('stone', f, ring(0.27), 0.06, '#3c454b');
    m.quad('top', m.at(f, 0, up, 0), m.at(f, l, up, 0), m.at(f, l, up, -deep), m.at(f, 0, up, -deep), DARK, PLAIN);
    m.slab('stone', f, 0, l, G + 3.55, G + 3.75, 0, 0.08, RED);
  }
}
