import type { Works } from '../../decks/model';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { fan } from './model';
import { DOWN, RAILS } from './rails';

/**
 * The houses that frame the junction: Storogården, the shopping centre, the office block at the bend of Vitaminveien, and the petrol station.
 * Outlines are the map's and heights Kartverket's; fronts follow photographs, simplified. `glass` takes the panes, which light up at night.
 */
export interface Set { wall: Mesher; glass: Mesher; signs: Signs }
type Spot = readonly [x: number, z: number];
/** One side of an outline: from `a` to `b`, seen from outside from left to right, and the way it looks. */
interface Side { a: Spot; b: Spot; long: number; nx: number; nz: number; i: number }

const turned = (p: readonly Spot[]): readonly Spot[] => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s > 0 ? [...p].reverse() : p; };
const sides = (p: readonly Spot[]): Side[] => turned(p).flatMap((a, i, l) => { const b = l[(i + 1) % l.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]); return long < 0.05 ? [] : [{ a, b, long, i, nx: -(b[1] - a[1]) / long, nz: (b[0] - a[0]) / long }]; });
/** A spot on a side: metres along it, height, and metres out. */
const on = (s: Side, t: number, y: number, out = 0): Vec => [s.a[0] + ((s.b[0] - s.a[0]) * t) / s.long + s.nx * out, y, s.a[1] + ((s.b[1] - s.a[1]) * t) / s.long + s.nz * out];
const flat = (to: Mesher, s: Side, t0: number, t1: number, y0: number, y1: number, c: RGB, out = 0): void => to.quad(on(s, t0, y0, out), on(s, t1, y0, out), on(s, t1, y1, out), on(s, t0, y1, out), c);
/** Something square that stands out from a side: a fin, a frame, a band. */
const bar = (to: Mesher, s: Side, t0: number, t1: number, y0: number, y1: number, out: number, c: RGB): void => {
  flat(to, s, t0, t1, y0, y1, c, out); const p = (t: number, y: number, o: number): Vec => on(s, t, y, o);
  to.quad(p(t0, y0, 0), p(t0, y0, out), p(t0, y1, out), p(t0, y1, 0), c); to.quad(p(t1, y0, out), p(t1, y0, 0), p(t1, y1, 0), p(t1, y1, out), c); to.quad(p(t0, y1, out), p(t1, y1, out), p(t1, y1, 0), p(t0, y1, 0), c);
};
/** The first two stay dark at night, and behind the others there is light: see `LIT`. */
const PANES = ['#465e73', '#4c647a', '#5b7488', '#637c8e'].map((c) => rgb(c));
/** Shader code for `rooms()`: how much of a pane is lit, told by how light it is. So light ends at the edge of a window. */
export const LIT = 'step(.091, diffuseColor.r)';
/** A number from 0 to 1 for a room, always the same. */
const dice = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Panes side by side. Those of one room, two or three beside each other, are lit together. */
const panes = (to: Set, s: Side, t0: number, t1: number, y0: number, y1: number, wide: number, tint?: readonly RGB[]): void => { const n = Math.max(1, Math.round((t1 - t0) / wide)), l = tint ?? PANES; for (let k = 0; k < n; k++) flat(to.glass, s, t0 + ((t1 - t0) * k) / n, t0 + ((t1 - t0) * (k + 1)) / n, y0, y1, l[l.length === 4 ? (dice(Math.floor(k / 3) + s.i * 17, Math.round(y0)) < 0.55 ? 2 : 0) + (k % 2) : (k * 7 + s.i * 3) % l.length]); };
const lid = (to: Mesher, p: readonly Spot[], y: number | ((x: number, z: number) => number), c: RGB, down = false): void => { const h = typeof y === 'number' ? () => y : y; for (const [a, b, d] of fan(turned(p))) { const [A, B, D] = [a, b, d].map(([x, z]): Vec => [x, h(x, z), z]); if (down) to.quad(D, B, A, A, c); else to.quad(A, B, D, D, c); } };
/** Storeys with a long window from end to end in each. */
const ribbons = (to: Set, s: Side, y0: number, floors: number, high: number, wall: RGB, sill = 1, head = 0.75, wide = 2.4): void => {
  const edge = Math.min(0.5, s.long * 0.12);
  flat(to.wall, s, 0, edge, y0, y0 + floors * high, wall); flat(to.wall, s, s.long - edge, s.long, y0, y0 + floors * high, wall);
  for (let f = 0; f < floors; f++) { const y = y0 + f * high; flat(to.wall, s, edge, s.long - edge, y, y + sill, wall); flat(to.wall, s, edge, s.long - edge, y + high - head, y + high, wall); panes(to, s, edge, s.long - edge, y + sill, y + high - head, wide); }
};

/** A plinth from `foot` up to `base`. Over the tubes of the Ring it stops above their lids, as the land there lies higher still. */
const LID = 116.7, over = (x: number, z: number): boolean => (z < -3045 && x > 2778) || Object.values({ ...RAILS, ...DOWN }).some((l) => l.some((b, i) => { if (!i) return false; const a = l[i - 1], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.max(a[2], b[2]) < 113 && a[1] < -3003 && Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z) < 6; }));
const plinth = (to: Mesher, s: Side, foot: number, base: number, c: RGB): void => {
  const n = Math.max(1, Math.ceil(s.long)), low = Array.from({ length: n }, (_, k) => { const [x0, , z0] = on(s, (s.long * k) / n, 0), [x1, , z1] = on(s, (s.long * (k + 1)) / n, 0); return over(x0, z0) || over(x1, z1) ? Math.max(foot, Math.min(LID, base)) : foot; });
  for (let k = 0, from = 0; k < n; k++) if (k === n - 1 || low[k + 1] !== low[k]) { if (low[k] < base) flat(to, s, (s.long * from) / n, (s.long * (k + 1)) / n, low[k], base, c); from = k + 1; }
};

const PLUM = rgb('#4d4146'), COAL = rgb('#3b393d'), LIME = ['#9fb04a', '#b3c25a', '#8fa244'].map((c) => rgb(c)), ROOF = rgb('#55565a'), PALE = rgb('#c9ccce');
/** Storogården (2006), of dark slabs with long windows. Its wing towards the junction gets lower to the east and stands over the railway. */
export function* storogarden(to: Set): Generator<void> {
  const G = 119, west: Spot[] = [[2758, -3017.3], [2769.8, -3003.4], [2771.3, -3002.2], [2773.5, -3001.8], [2796, -3006.8], [2795.2, -3023.6], [2792.6, -3034.5], [2776.2, -3033.2], [2778.6, -3022.1], [2775.2, -3021.2], [2774.4, -3024.9], [2768.8, -3020.8], [2768.9, -3019.7], [2761.4, -3017.9]];
  const wing: Spot[] = [[2796, -3006.8], [2816.9, -3011.6], [2827.6, -3014], [2823.8, -3030.2], [2795.2, -3023.6]], north: Spot[] = [[2775.6, -3033.1], [2792.6, -3034.5], [2791.9, -3036.8], [2793.4, -3037.1], [2783.5, -3080], [2782, -3079.7], [2780.4, -3086.7], [2764.1, -3082.9]], attic: Spot[] = [[2776.2, -3033.1], [2792, -3034.5], [2788.6, -3050.6], [2772.8, -3047]];
  const block = (p: readonly Spot[], foot: number, base: number, floors: number, top: number | ((x: number, z: number) => number), hidden: (s: Side) => boolean): void => {
    for (const s of sides(p)) {
      if (hidden(s)) continue;
      const h = (x: Spot): number => (typeof top === 'number' ? top : top(x[0], x[1])), A = h(s.a), B = h(s.b), t = Math.min(A, B), n = Math.max(1, Math.min(floors, Math.floor((t - base - 0.4) / 3.4)));
      if (foot < base) plinth(to.wall, s, foot, base, COAL);
      if (s.long < 2) flat(to.wall, s, 0, s.long, base, base + n * 3.4, PLUM); else ribbons(to, s, base, n, 3.4, s.i % 3 ? PLUM : COAL);
      to.wall.quad(on(s, 0, base + n * 3.4), on(s, s.long, base + n * 3.4), on(s, s.long, B), on(s, 0, A), PLUM);
      to.wall.quad(on(s, 0, A, 0.12), on(s, s.long, B, 0.12), on(s, s.long, B + 0.25, 0.12), on(s, 0, A + 0.25, 0.12), COAL);
    }
    lid(to.wall, p, typeof top === 'number' ? top + 0.2 : (x, z) => top(x, z) + 0.2, ROOF);
  };
  // Along the street the ground floor is glass, yellow and green.
  for (const s of sides(west)) if (s.nz > 0.5 && s.long > 8) { panes(to, s, 0.3, s.long - 0.3, G + 0.3, G + 4.1, 1.8, LIME); bar(to.wall, s, 0, s.long, G + 4.1, G + 4.5, 0.5, COAL); flat(to.wall, s, 0, s.long, G - 2, G + 0.3, COAL); }
  const front = (s: Side): boolean => s.nz > 0.5 && s.long > 8;
  block(west, 112, G, 9, 150, (s) => front(s) || (s.a[0] > 2791 && s.b[0] > 2791)); yield;
  for (const s of sides(west)) if (front(s)) { ribbons(to, s, G + 4.5, 7, 3.4, PLUM); flat(to.wall, s, 0, s.long, G + 28.3, 150.2, PLUM); } else if (s.a[0] > 2791 && s.b[0] > 2791 && s.long > 12) flat(to.wall, s, 0, s.long, 140, 150.2, PLUM);
  const fall = (x: number): number => 146.4 - Math.max(0, x - 2800) * 0.165;
  block(wing, 121.4, 121.9, 7, (x) => fall(x), (s) => s.a[0] < 2797 && s.b[0] < 2797); lid(to.wall, wing, 121.4, COAL, true); yield;
  // Under the wing the ground floor stands back, and columns carry its end beyond the tracks.
  const under: Spot[] = [[2796, -3008.5], [2806.4, -3010.9], [2803.2, -3024.2], [2795.2, -3023.6]];
  for (const s of sides(under)) { panes(to, s, 0.2, s.long - 0.2, G + 0.2, 121.4, 1.8, LIME); flat(to.wall, s, 0, s.long, G - 1.5, G + 0.2, COAL); }
  for (const [x, z, y] of [[2826.6, -3014.8, 112], [2823.4, -3028.9, 112], [2812.6, -3012, 118], [2809.3, -3025.9, 118]]) to.wall.post(x, y, z, 0.4, 121.5 - y, PALE, 10);
  block(north, 112, 119.6, 8, 147.2, (s) => s.a[1] > -3035 && s.b[1] > -3035); block(attic, 147.2, 147.3, 1, 150, () => false); yield;
  // A stair of glass where the wings meet.
  const tower: Spot[] = [[2792.2, -3024], [2797.6, -3025], [2796.2, -3031], [2791, -3030]];
  for (const s of sides(tower)) { for (let y = G; y < 151; y += 3.4) { panes(to, s, 0.1, s.long - 0.1, y + 0.15, Math.min(152, y + 3.4), 1.5); bar(to.wall, s, 0, s.long, y, y + 0.15, 0.06, PALE); } plinth(to.wall, s, 113, G, COAL); }
  lid(to.wall, tower, 152.2, ROOF);
  const s = sides(west).find(front)!; to.signs.along('storogarden', [on(s, s.long - 13, 0, 0.2), on(s, s.long - 1.2, 0, 0.2)].map(([x, , z]): Spot => [x, z]), 148.1, 1.25);
}

const BRICK = rgb('#77716a'), BRICK2 = rgb('#67625c'), COLUMN = rgb('#d9dad6'), FRAME = rgb('#3c4246'), RED = rgb('#b3202a'), BLUE = ['#3f6f97', '#4c7fa6', '#5c8fb4', '#6b9cbd'].map((c) => rgb(c));
/** Storo storsenter (2010): grey brick with a round corner towards the crossroads, two strips of blue glass, and a ground floor of glass behind light columns. */
export function* centre(to: Set, p: readonly Spot[], ground: (x: number, z: number) => number): Generator<void> {
  const l = sides(p), TOP = 123, round = (s: Side): boolean => s.a[0] > 2690 && s.b[0] > 2690 && s.a[1] < -3174 && s.b[1] < -3174;
  for (const s of l) {
    const y = Math.max(ground(...s.a), ground(...s.b)), low = Math.min(ground(...s.a), ground(...s.b)) - 1, top = round(s) ? 125.2 : TOP, shop = y + 4.2, c = s.i % 5 === 2 ? BRICK2 : BRICK;
    const glazed = s.long > 4 || round(s);
    flat(to.wall, s, 0, s.long, low, y + 0.3, FRAME);
    if (glazed) { panes(to, s, 0, s.long, y + 0.3, shop, 2.2, BLUE); for (let t = 1.2; t < s.long; t += 5) { const [x, , z] = on(s, t, y, 0.9); to.wall.post(x, low, z, 0.17, shop - low, COLUMN, 8); } } else flat(to.wall, s, 0, s.long, y + 0.3, shop, c);
    bar(to.wall, s, 0, s.long, shop, shop + 0.5, 1.2, COLUMN);
    if (round(s) || (glazed && s.a[0] > 2660 && s.long > 12)) {
      const a = shop + 1.6, b = a + 1.5, d = b + 1.9; let at = shop + 0.5;
      for (const [lo, hi] of [[a, b], [d, Math.min(d + 1.5, top - 1)]]) { flat(to.wall, s, 0, s.long, at, lo, c); panes(to, s, 0, s.long, lo, hi, 1.6, BLUE); at = hi; }
      flat(to.wall, s, 0, s.long, at, top, c);
    } else flat(to.wall, s, 0, s.long, shop + 0.5, top, c);
    bar(to.wall, s, 0, s.long, top, top + 0.35, 0.1, FRAME);
    // Banners by the corner.
    if (s.long > 20 && s.a[0] > 2640) for (let t = 6; t < s.long - 4; t += 14) bar(to.wall, s, t, t + 1.4, shop + 1.2, top - 1, 0.14, RED);
  }
  yield;
  lid(to.wall, p, TOP, ROOF);
  const corner: Spot[] = l.filter(round).map((s) => s.a); if (corner.length > 2) lid(to.wall, corner, 125.2, ROOF);
  for (const s of l.filter(round)) to.wall.quad(on(s, s.long, TOP), on(s, 0, TOP), on(s, 0, 125.2), on(s, s.long, 125.2), BRICK2);
  // Plant on the roof.
  for (const [x, z, w, d, h] of [[2640, -3180, 16, 9, 3], [2600, -3200, 12, 12, 3.4], [2655, -3215, 9, 14, 2.6], [2590, -3165, 14, 8, 2.8]]) to.wall.box(x, TOP - 0.2, z, 0.5, -0.87, w, h, d, PALE);
  const seen = l.filter((s) => round(s) && s.nx * 0.8 + s.nz * 0.6 > 0.35), wide = seen.reduce((n, s) => n + s.long, 0); if (seen.length) to.signs.along('centre', seen.flatMap((s, i) => (i ? [s.b] : [s.a, s.b])), 123.1, Math.min(1.75, wide / 9.85), 0.25);
  yield;
}

/** The office block at the bend of Vitaminveien: dark, with light fins from top to bottom. */
export function* offices(to: Set, p: readonly Spot[], ground: (x: number, z: number) => number): Generator<void> {
  const TOP = 140.5, SLATE = rgb('#34373b'), FIN = rgb('#c8c4b8');
  for (const s of sides(p)) {
    const y = Math.max(ground(...s.a), ground(...s.b)), low = Math.min(ground(...s.a), ground(...s.b)) - 1, high = (TOP - 0.6 - y - 4.3) / 6;
    flat(to.wall, s, 0, s.long, low, y + 0.3, SLATE); panes(to, s, 0, s.long, y + 0.3, y + 3.9, 2); flat(to.wall, s, 0, s.long, y + 3.9, y + 4.3, SLATE);
    for (let f = 0; f < 6; f++) { const b = y + 4.3 + f * high; panes(to, s, 0, s.long, b, b + high - 0.9, 1.5); flat(to.wall, s, 0, s.long, b + high - 0.9, b + high, SLATE); }
    flat(to.wall, s, 0, s.long, TOP - 0.6, TOP, SLATE);
    const n = Math.max(1, Math.round(s.long / 1.5)); for (let k = 0; k <= n; k++) { const t = Math.min(s.long - 0.06, Math.max(0.06, (s.long * k) / n)); bar(to.wall, s, t - 0.06, t + 0.06, y + 4.3, TOP, 0.28, FIN); }
  }
  yield; lid(to.wall, p, TOP, ROOF); to.wall.box(2668, TOP - 0.1, -3012, 0.7, 0.7, 9, 3, 16, SLATE); yield;
}

/** The roof of the petrol station, with a red edge, on columns, and its pumps. Nobody's name is on it. */
export function petrol(to: Set, steel: Works, ground: (x: number, z: number) => number): void {
  const p: Spot[] = [[2739.9, -3047.9], [2750.1, -3061.3], [2721.5, -3083], [2711.2, -3069.5]], y = 117.4;
  for (const s of sides(p)) { flat(to.wall, s, 0, s.long, y, y + 0.9, COLUMN); bar(to.wall, s, 0, s.long, y + 0.2, y + 0.65, 0.05, RED); }
  lid(to.wall, p, y + 0.9, PALE); lid(to.wall, p, y, COLUMN, true);
  for (const t of [0.2, 0.5, 0.8]) for (const u of [0.28, 0.72]) {
    const x = 2739.9 + (2711.2 - 2739.9) * t + 10.2 * u, z = -3047.9 - 21.6 * t - 13.4 * u, g = ground(x, z); steel.steel.box(x, g - 0.3, z, 0.8, 0.6, 0.4, y - g + 0.3, 0.4, COLUMN);
    for (const o of [-2.2, 2.2]) { const a = x - 0.8 * o, b = z - 0.6 * o; steel.stone.box(a, ground(a, b) - 0.2, b, 0.8, 0.6, 1.1, 0.35, 2.6, PALE); steel.steel.box(a, ground(a, b) + 0.1, b, 0.8, 0.6, 0.55, 1.75, 1, o > 0 ? RED : COLUMN); }
    steel.lamp.box(x - 1.8, y - 0.06, z - 1.4, 0.8, 0.6, 0.7, 0.05, 1.6, [1, 1, 1]);
  }
}

/** The words on the houses and on the signs over the road, as rows of one picture. */
export const WORDS = {
  storogarden: { text: 'STOROGÅRDEN', ink: '#f2f2ee', back: '' }, centre: { text: 'STORO STORSENTER', ink: '#d81f2c', back: '' },
  smestad: { text: 'Ring 3  Smestad', ink: '#111111', back: '#f2c200' }, grefsen: { text: 'Grefsen  Kjelsås', ink: '#111111', back: '#f2c200' }, sinsen: { text: 'Ring 3  Sinsen', ink: '#111111', back: '#f2c200' },
} as const;
export class Signs {
  readonly pos: number[] = []; readonly uv: number[] = []; readonly nor: number[] = [];
  private static readonly ROWS = Object.keys(WORDS);
  /** Words along a line, seen from its right-hand side when one looks from its first point to its last: from left to right, `high` metres high. */
  along(key: keyof typeof WORDS, p: readonly Spot[], y: number, high: number, out = 0): void {
    const n = Signs.ROWS.length, r = Signs.ROWS.indexOf(key), v1 = 1 - r / n, v0 = 1 - (r + 1) / n, at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], l = at[i] - at[i - 1]; if (l < 0.01) continue;
      const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, u0 = at[i - 1] / at[at.length - 1], u1 = at[i] / at[at.length - 1], q = (s: Spot, h: number): Vec => [s[0] + nx * out, y + h, s[1] + nz * out];
      for (const [v, u, w] of [[q(a, 0), u0, v0], [q(b, 0), u1, v0], [q(b, high), u1, v1], [q(a, 0), u0, v0], [q(b, high), u1, v1], [q(a, high), u0, v1]] as const) { this.pos.push(...v); this.uv.push(u, w); this.nor.push(nx, 0, nz); }
    }
  }
}
export type { Spot };
