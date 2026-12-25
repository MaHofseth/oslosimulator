/**
 * Sommerro at Solli plass, built for the city's electricity company (Bjercke and Eliassen, 1931) and a hotel since 2022. By photographs:
 * twenty bays along a front that bends gently inwards, of red brick over a tall glazed ground floor between piers of pale stone and brick,
 * two bays of stairs marked off by toothed strips of stone, small arched windows under a deep roof on brackets edged with copper, and the
 * way in through three open bays up some steps. On the roof the new storey set back from the street, with its round roof like a saucer.
 * Heights are counted off the photographs, good to some 0.3 m; the back is plain, and what stands there is a guess.
 */
import { lamps } from '../../../shade/lamps';
import { walls } from '../../jernbanetorget/kit';
import type { Face, Point } from '../../landmarks/builder';
import { PLAIN, face, type Works } from '../karljohan/kit';
import type { Height } from '../karljohansgate/houses';
import { GLASS } from '../karljohansgate/textures';
import { SIGN } from './textures';

export const ID = 88639599;
const STONE = '#d6cbb4', SHADE = '#c3b699', BRICK = '#a4938b', BLACK = '#1c1f21', DARK = '#3a403e', COPPER = '#5c9c84', GOLD = '#b98a3c', WHITE = '#dad8d0';
/** Bays from the left, seen from the street: those of the stairs, and the open ones with the way in. */
export const BAYS = 20, STAIRS: readonly number[] = [3, 15], OPEN: readonly number[] = [8, 9, 10];
/** Heights over the street before the door: the beam over the ground floor, each storey, and up to the roof. */
const BEAM = 5.1, FIRST = 5.7, STOREY = 3.6, FLOORS = 4, EAVES = FIRST + FLOORS * STOREY + 1.9, HALL = 0.66, DEEP = 3.2;

/** The front in plan, u to the east and v to the north: the ends and the middle of the map's outline, and a smooth bend through them. */
export function bend(n = BAYS): [u: number, v: number][] {
  const a = [-496.3, -375], m = [-465.7, -365.35], d = [-433.5, -358.4], c = [0, 1].map((k) => 2 * m[k] - (a[k] + d[k]) / 2);
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = (k: number): number => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * d[k]; return [p(0), p(1)]; });
}

/** Draws it. `d` gets what is too small to see from far away. */
export function* sommerro(b: Works, d: Works, p: number[], y: Height): Generator<void, { base: number; top: number }> {
  const line = bend(), bays = line.slice(1).map((q, i) => face(line[i], q)), g = Math.max(...[7, 9, 11, 13].map((i) => y(line[i][0], -line[i][1]))), top = g + EAVES;
  const street = (f: Face, x: number): number => { const q = b.at(f, x, 0, 0.8); return y(q[0], -q[2]); };
  for (const [i, f] of bays.entries()) { bay(b, d, f, i, g, Math.min(street(f, 0), street(f, f.len)) - 0.6); if (i % 4 === 3) yield; }
  teeth(b, bays, g); eaves(b, bays, top); yield;
  door(b, d, bays, g, street); yield;
  // The rest of the outline: brick at either end, and a pale back with windows.
  const own = (f: Face): boolean => bays.some((q) => Math.hypot(q.u - f.u, q.v - f.v) < 0.05), rest: [number, number][] = [];
  for (let i = 0; i < p.length; i += 2) if (!(p[i + 1] > 357.5 && p[i] > -497)) rest.push([p[i], -p[i + 1]]);
  if (Math.hypot(rest[0][0] - rest.at(-1)![0], rest[0][1] - rest.at(-1)![1]) < 0.05) rest.pop();
  // From the front's right end round the back to its left one, whichever way the map's outline goes.
  const start = rest.reduce((best, q, i) => (Math.hypot(q[0] - line[BAYS][0], q[1] - line[BAYS][1]) < Math.hypot(rest[best][0] - line[BAYS][0], rest[best][1] - line[BAYS][1]) ? i : best), 0);
  const round = [...rest.slice(start), ...rest.slice(0, start)], far = (q: [number, number]): number => Math.hypot(q[0] - line[0][0], q[1] - line[0][1]);
  if (round.length > 1 && far(round[1]) < far(round.at(-1)!)) round.push(...round.splice(1).reverse());
  const body = [...line, ...round];
  for (const f of walls(body)) {
    if (own(f) || f.len < 0.05) continue;
    const low = Math.min(street(f, 0), street(f, f.len)) - 0.6, end = f.u > -436 || f.u < -494;
    b.panel(end ? 'brick' : 'stone', f, 0, f.len, low, top + 0.2, 0, end ? BRICK : WHITE, 0.95, end ? undefined : PLAIN);
    if (f.len > 3) for (let k = 0; k < FLOORS; k++) {
      const y0 = g + FIRST + k * STOREY + 0.75, n = Math.max(1, Math.round((f.len - 1) / 3.4)), w = f.len / n;
      if (end && f.u < -494) continue; // it leans on the house next to it
      for (let i = 0; i < n; i++) b.panel('glass', f, (i + 0.5) * w - 0.75, (i + 0.5) * w + 0.75, y0, y0 + 2.2, 0.03, '#ffffff', 0.9, GLASS.slab);
    }
  }
  b.cap(body, top + 0.2, '#6d706e'); yield;
  roof(b, d, top + 0.2);
  return { base: g + FIRST, top };
}

/** One bay from the street to the roof. */
function bay(b: Works, d: Works, f: Face, i: number, g: number, low: number): void {
  const mid = f.len / 2, stairs = STAIRS.includes(i), open = OPEN.includes(i), holes = [];
  for (let k = 0; k < FLOORS; k++) holes.push({ x: mid, w: 1.45, y0: g + FIRST + k * STOREY + 0.62, y1: g + FIRST + k * STOREY + 2.92, depth: 0.2, fill: GLASS.slab });
  const small = g + FIRST + FLOORS * STOREY + 0.45;
  b.wall('brick', f, 0, f.len, g + FIRST, g + EAVES, BRICK, [...holes, { x: mid, w: 0.36, y0: small, y1: small + 0.78, depth: 0.2, arch: true, fill: GLASS.night }]);
  // Frames of stone, a little out from the brick, and the black bars of the windows: three panes across and five up.
  for (const { y0, y1 } of holes) {
    const a = mid - 0.725, c = mid + 0.725;
    b.bar(f, a - 0.13, a, y0 - 0.13, y1 + 0.13, 0, 0.07, STONE); b.bar(f, c, c + 0.13, y0 - 0.13, y1 + 0.13, 0, 0.07, STONE);
    b.bar(f, a, c, y1, y1 + 0.13, 0, 0.07, STONE); b.bar(f, a, c, y0 - 0.13, y0, 0, 0.1, STONE);
    grid(d, f, a, c, y0, y1, 3, 5, -0.17);
  }
  b.bar(f, mid - 0.3, mid - 0.18, small - 0.1, small + 0.92, 0, 0.05, STONE); b.bar(f, mid + 0.18, mid + 0.3, small - 0.1, small + 0.92, 0, 0.05, STONE);
  b.bar(f, mid - 0.18, mid + 0.18, small + 0.78, small + 0.92, 0, 0.05, STONE); b.bar(f, mid - 0.18, mid + 0.18, small - 0.1, small, 0, 0.05, STONE);
  // The beam over the ground floor, in two steps, and the pier at either side: half of it, the other half is the next bay's.
  b.bar(f, 0, f.len, g + BEAM, g + FIRST - 0.22, -0.3, 0.1, SHADE); b.bar(f, 0, f.len, g + FIRST - 0.22, g + FIRST + 0.05, -0.1, 0.26, STONE);
  for (const [x0, x1, e] of [[0, 0.4, 0], [f.len - 0.4, f.len, f.len]] as const) {
    b.bar(f, x0, x1, low, g + BEAM, open ? -0.75 : -0.3, 0.06, STONE);
    for (let k = 0; k < 5; k++) { const y0 = g + 0.55 + k * 0.92, m = e ? [e - 0.17, e] : [0, 0.17]; b.panel('brick', f, m[0], m[1], y0, y0 + 0.62, 0.075, BRICK, 0.95); }
  }
  if (open) return;
  const a = 0.4, c = f.len - 0.4, back = -0.26;
  if (stairs) { // a wall of stone with a door in it
    b.panel('stone', f, a, c, low, g + BEAM, back, SHADE); b.panel('glass', f, mid - 0.7, mid + 0.7, g + 0.1, g + 3.1, back + 0.02, '#ffffff', 0.7, GLASS.door);
    b.bar(f, mid - 0.95, mid - 0.7, low, g + 3.35, back, back + 0.12, STONE); b.bar(f, mid + 0.7, mid + 0.95, low, g + 3.35, back, back + 0.12, STONE); b.bar(f, mid - 1.05, mid + 1.05, g + 3.1, g + 3.5, back, back + 0.2, STONE);
    return;
  }
  b.panel('stone', f, a, c, low, g + 0.5, back, DARK, 0.9, PLAIN); b.panel('glass', f, a, c, g + 0.5, g + BEAM - 0.42, back, '#ffffff', 1, GLASS.cafe);
  b.bar(f, a, c, g + BEAM - 0.42, g + BEAM, back, 0.02, '#6f7c73'); // the box of the awning
  grid(d, f, a, c, g + 0.5, g + BEAM - 0.42, 4, 5, back + 0.03, 0.05);
}
/** Black bars before a pane, and round it. */
function grid(d: Works, f: Face, x0: number, x1: number, y0: number, y1: number, across: number, up: number, out: number, thick = 0.035): void {
  for (let i = 0; i <= across; i++) { const x = x0 + ((x1 - x0) * i) / across, w = i && i < across ? thick / 2 : thick; d.panel('stone', f, Math.max(x0, x - w), Math.min(x1, x + w), y0, y1, out, BLACK, 1, PLAIN); }
  for (let i = 0; i <= up; i++) { const y = y0 + ((y1 - y0) * i) / up, w = i && i < up ? thick / 2 : thick; d.panel('stone', f, x0, x1, Math.max(y0, y - w), Math.min(y1, y + w), out + 0.002, BLACK, 1, PLAIN); }
}
/** The toothed strips of stone at the two ends and either side of the stairs, their teeth away from them. */
function teeth(b: Works, bays: Face[], g: number): void {
  const y0 = g + FIRST, y1 = g + EAVES - 0.35, strip = (f: Face, x: number, away: 1 | -1): void => {
    b.bar(f, x - 0.12, x + 0.12, y0, y1, 0, 0.06, STONE);
    for (let y = y0 + 0.1, k = 0; y < y1 - 0.3; y += 0.36, k++) if (k % 2 === 0) { const [p, q] = away > 0 ? [x + 0.12, x + 0.5] : [x - 0.5, x - 0.12]; b.bar(f, p, q, y, y + 0.36, 0, 0.06, STONE); }
  };
  strip(bays[0], 0.12, 1); strip(bays[BAYS - 1], bays[BAYS - 1].len - 0.12, -1);
  for (const i of STAIRS) { strip(bays[i - 1], bays[i - 1].len - 0.14, -1); strip(bays[i + 1], 0.14, 1); }
}
/** The band under the roof, the brackets, and the roof out over them with its edge of copper. */
function eaves(b: Works, bays: Face[], top: number): void {
  for (const f of bays) {
    b.bar(f, 0, f.len, top - 0.35, top - 0.05, 0, 0.14, STONE);
    for (const x of [0.25, 0.75]) b.bar(f, x * f.len - 0.12, x * f.len + 0.12, top - 0.38, top, 0.1, 1.35, DARK);
    b.bar(f, -0.02, f.len + 0.02, top, top + 0.26, -0.4, 1.6, DARK); b.bar(f, -0.02, f.len + 0.02, top + 0.2, top + 0.42, 1.5, 1.68, COPPER);
  }
}
/** The way in: three open bays with bronze doors at the back, steps before them, two white pots with round bushes, and the name above. */
function door(b: Works, d: Works, bays: Face[], g: number, street: (f: Face, x: number) => number): void {
  const first = bays[OPEN[0]], last = bays[OPEN.at(-1)!], a = b.at(first, 0, 0), e = b.at(last, last.len, 0), f = face([a[0], a[2]], [e[0], e[2]]), floor = g + HALL, roofed = g + BEAM;
  const p = (x: number, y: number, out: number): Point => b.at(f, x, y, out), L = f.len;
  b.quad('top', p(0, floor, 0.3), p(L, floor, 0.3), p(L, floor, -DEEP), p(0, floor, -DEEP), '#cfc7b8', PLAIN);
  b.quad('stone', p(0, roofed, -DEEP), p(L, roofed, -DEEP), p(L, roofed, 0), p(0, roofed, 0), '#8c8170', PLAIN, 0.9);
  b.panel('stone', f, 0, L, floor, roofed, -DEEP, '#cbbfa6', 0.85);
  b.quad('stone', p(0, floor, 0), p(0, floor, -DEEP), p(0, roofed, -DEEP), p(0, roofed, 0), '#cbbfa6', PLAIN, 0.75); b.quad('stone', p(L, floor, -DEEP), p(L, floor, 0), p(L, roofed, 0), p(L, roofed, -DEEP), '#cbbfa6', PLAIN, 0.75);
  for (let i = 0; i < 3; i++) {
    const m = ((i + 0.5) * L) / 3, w = 1.1, back = -DEEP + 0.02;
    b.panel('glass', f, m - w, m + w, floor + 0.05, floor + 3.5, back, '#ffffff', 1, GLASS.bronze);
    for (const x of [m - w - 0.14, m - 0.07, m + w]) b.bar(f, x, x + 0.14, floor, floor + 3.64, -DEEP, -DEEP + 0.12, GOLD);
    for (const y of [floor + 2.45, floor + 3.5]) b.bar(f, m - w, m + w, y, y + 0.14, -DEEP, -DEEP + 0.12, GOLD);
    for (const x of [m - 0.16, m + 0.12]) d.bar(f, x, x + 0.04, floor + 0.9, floor + 1.6, -DEEP + 0.12, -DEEP + 0.18, '#e0bb6a');
    lamps.add(p(m, 0, 0)[0] - f.dv * DEEP * 0.5, roofed - 0.25, -(p(m, 0, 0)[2] + f.du * DEEP * 0.5), { power: 0.9, reach: 1 });
    for (let k = 0; k < 8; k++) d.box('stone', [p(m, 0, 0)[0] - 1 + k * 0.28, p(m, 0, -DEEP * 0.4)[2] - 0.04, p(m, 0, 0)[0] - 0.92 + k * 0.28, p(m, 0, -DEEP * 0.4)[2] + 0.04], roofed - 0.05, roofed - 0.01, '#fff1cf', 1.2);
  }
  // Carved blocks up the inner sides of the piers: plain figures, too small to tell what they do.
  for (const x of [L / 3, (2 * L) / 3]) for (const s of [-1, 1] as const) for (let k = 0; k < 4; k++) {
    const y0 = floor + 0.3 + k * 1.02, at = x + s * 0.4, q = (o: number, y: number, out: number): Point => p(at + s * o, y, out), quad = (o: number, u0: number, u1: number, v0: number, v1: number, css: string): void => { const c = [q(o, v0, u0), q(o, v0, u1), q(o, v1, u1), q(o, v1, u0)] as const; if (s > 0) d.quad('stone', c[1], c[0], c[3], c[2], css, PLAIN, 0.95); else d.quad('stone', c[0], c[1], c[2], c[3], css, PLAIN, 0.95); };
    quad(0.01, -0.6, -0.1, y0, y0 + 0.8, '#a99c84'); quad(0.03, -0.42, -0.28, y0 + 0.08, y0 + 0.5, '#ddd3bd'); quad(0.035, -0.39, -0.31, y0 + 0.52, y0 + 0.66, '#ddd3bd');
  }
  const low = Math.min(street(f, 0), street(f, L)) - 0.02;
  b.steps(f, -3, L + 0.35, Math.min(low, floor - 0.3), floor, 0.06, 2.2, '#cfcabd');
  for (const x of [L / 3, (2 * L) / 3]) {
    const [u, , v] = p(x, 0, 0.75); b.lathe('stone', [u, v], [[0.24, floor], [0.4, floor + 0.35], [0.43, floor + 0.65], [0.34, floor + 1], [0.31, floor + 1.02]], '#eeece4', 14, undefined, undefined, true);
    b.post(u, v, floor + 1, floor + 1.3, 0.04, '#5b4a34'); b.egg([u, floor + 1.62, v], [0.4, 0.4, 0.4], '#5c7a3a', 0, 10);
    const rail = [p(x - 1.6, floor + 0.95, 0.5), p(x - 1.6, floor + 0.95, 0.9), p(x - 1.6, low + 1, 2.3)]; d.tube(rail.map((q) => ({ p: q, r: 0.022 })), BLACK, 6);
    for (const [q, foot] of [[rail[1], floor], [rail[2], low]] as const) d.post(q[0], q[2], foot, q[1], 0.02, BLACK);
  }
  // The name, black on a long white stone between the two lowest rows of windows.
  const y0 = g + FIRST + STOREY - 0.42, { cell, wide } = SIGN.SOMMERRO, high = 0.52, half = high * wide * 0.72;
  b.bar(f, 0.5, L - 0.5, y0, y0 + 0.72, -0.2, 0.36, '#e9e5da');
  b.panel('decal', f, L / 2 - half, L / 2 + half, y0 + 0.1, y0 + 0.1 + high, 0.375, '#23211d', 1, cell);
}
/** The new storey, set back from the street, the round roof on its drum of glass, the lifts, and the glass round the terrace. */
function roof(b: Works, d: Works, y: number): void {
  const line = bend(), inwards = (i: number, by: number): [number, number] => { const a = line[Math.max(0, i - 1)], c = line[Math.min(BAYS, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [line[i][0] - ((c[1] - a[1]) / l) * by, line[i][1] + ((c[0] - a[0]) / l) * by]; };
  const at = [4, 8, 12, 16, 19], ring = [...at.map((i) => inwards(i, 3.6)), ...[...at].reverse().map((i) => inwards(i, 10.5))];
  for (const f of walls(ring)) { b.panel('stone', f, 0, f.len, y, y + 3.3, 0, WHITE, 1, PLAIN); if (f.len > 4) b.bays(f, 0.4, f.len - 0.4, y + 0.5, y + 2.8, 2.2, GLASS.slab, 0.03); }
  b.cap(ring, y + 3.3, '#7b7e7c'); b.belt(ring, y + 3.15, y + 3.45, 0.25, '#a9aaa4');
  const [u, v] = inwards(6, 8.4);
  b.lathe('glass', [u, v], [[4.6, y + 3.2], [4.6, y + 5.6]], '#cfd9dc', 24, undefined, undefined, true); b.lathe('stone', [u, v], [[4.7, y + 5.5], [6.6, y + 5.75], [6.7, y + 5.95], [6.2, y + 6.1], [0, y + 6.35]], '#c9cac4', 32, undefined, undefined, true);
  const [s, t] = inwards(2, 9); b.box('stone', [s - 2.2, t - 2.2, s + 2.2, t + 2.2], y, y + 5, WHITE, 1, false); b.box('stone', [s - 1.2, t - 1.2, s + 1.2, t + 1.2], y + 5, y + 6.6, WHITE, 1, false);
  for (let i = 0; i < 3; i++) { const f = face(inwards(i, 1.6), inwards(i + 1, 1.6)); d.panel('glass', f, 0, f.len, y, y + 1.1, 0, '#dfeaec', 1, GLASS.slab); d.bar(f, 0, f.len, y + 1.1, y + 1.15, -0.02, 0.02, '#9aa0a2'); }
}
