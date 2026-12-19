import { both, cabin, fender, GLASS, gaffMast, hull, lifebuoy, panes, railing, rails, squareMast, wallOf, walls, type Hull, type P3 } from './hull';
import { Lines, Shape } from './shape';

/**
 * The boats of Pipervika, after what lies there: the Nesodden ferries (about 50 by 12 m, pointed at both ends, black below and white above),
 * the electric island boats (35 by 8 m), old sailing ships that take guests out, fishing boats, and what people keep in the marina.
 * Names and company marks are left out, and the colours of the island boats are a guess.
 */
export interface Model { shape: Shape; lines: Lines; len: number; beam: number; /** How it rolls: seconds for one swing, and how far in radians. */ roll: readonly [number, number]; /** Where ropes to the quay are made fast, from the bow aft, on the starboard side. */ cleats: readonly P3[]; tall: number }
const WHITE = '#eeece6', BLACK = '#17191b', TEAK = '#a5825a', DECK = '#7d8580', VARNISH = '#8a4f24', STEEL = '#c9ccce', RED = '#a5281f', CREAM = '#efe4c8';
const cleats = (h: Hull, ...ts: number[]): P3[] => ts.map((t) => h.rail(t, 1, 0.05, -0.02));
type Bands = [(side: number) => number, string][];
const bottom = (css: string): [(side: number) => number, string] => [() => -0.5, css];

/** Two benches back to back, for an open deck. */
const bench = (s: Shape, x: number, y: number, z: number, l: number, css = '#8d6a45'): void => { s.box(x - 0.45, y + 0.4, z - l / 2, x + 0.45, y + 0.46, z + l / 2, css); s.box(x - 0.03, y + 0.46, z - l / 2, x + 0.03, y + 0.9, z + l / 2, css); for (const k of [-1, 1]) s.box(x - 0.3, y, z + (k * l) / 2.4 - 0.04, x + 0.3, y + 0.4, z + (k * l) / 2.4 + 0.04, STEEL); };
/** White barrels with the rafts in. */
const raft = (s: Shape, x: number, y: number, z: number): void => { s.bar([x, y + 0.42, z - 0.6], [x, y + 0.42, z + 0.6], 0.32, WHITE, 0.32, 8, true).bar([x, y + 0.42, z + 0.6], [x, y + 0.42, z - 0.6], 0.32, WHITE, 0.32, 8, true); s.box(x - 0.3, y, z - 0.4, x + 0.3, y + 0.14, z + 0.4, STEEL); };
/** A bent mast with a radar, lamps and aerials. */
const radar = (s: Shape, x: number, y: number, z: number, h: number, css = WHITE): void => { s.bar([x, y, z], [x, y + h, z], 0.11, css, 0.05, 5); s.box(x - 0.7, y + h * 0.62, z - 0.05, x + 0.7, y + h * 0.62 + 0.08, z + 0.05, css); s.box(x - 0.85, y + h * 0.42, z - 0.35, x + 0.85, y + h * 0.42 + 0.14, z - 0.2, '#f6f6f4'); s.bar([x + 0.6, y + h * 0.62, z], [x + 0.6, y + h * 1.1, z], 0.015, '#ddd', 0.015, 3); s.bar([x - 0.6, y + h * 0.62, z], [x - 0.6, y + h * 0.95, z], 0.015, '#ddd', 0.015, 3); s.box(x - 0.08, y + h, z - 0.08, x + 0.08, y + h + 0.16, z + 0.08, '#f4efd8'); };
const stairs = (s: Shape, x: number, y0: number, z0: number, y1: number, z1: number, w: number): void => { const n = 9; for (let i = 0; i < n; i++) { const t = (i + 1) / (n + 1), y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t, d = Math.abs(z1 - z0) / n / 2; s.box(x - w / 2, y - 0.05, z - d, x + w / 2, y, z + d, DECK); } for (const k of [-1, 1]) { s.bar([x + (k * w) / 2, y0, z0], [x + (k * w) / 2, y1, z1], 0.06, STEEL, 0.06, 4); s.bar([x + (k * w) / 2, y0 + 0.95, z0], [x + (k * w) / 2, y1 + 0.95, z1], 0.03, STEEL, 0.03, 3); } };

export function nesodden(): Model {
  const s = new Shape(), w = new Lines(), L = 49.8;
  const h = hull(s, { len: L, beam: 12.2, free: 2.35, bow: 1.25, stern: 1.25, rake: 2.6, aft: 2.6, fine: 0.3, run: 0.3, transom: 0.12, flare: 0.9, deck: DECK, bulwark: 1, n: 20, inner: WHITE, cap: WHITE, paint: [bottom('#7c2a22'), [() => 0.12, BLACK], [(y) => y - 1.0, WHITE]] });
  // The fender all round, where the side turns white.
  for (const k of [1, -1] as const) for (let i = 2; i < 18; i++) { const a = h.rail(i / 20, k, -1, -0.04), b = h.rail((i + 1) / 20, k, -1, -0.04); s.bar(a, b, 0.11, '#24272a', 0.11, 4); }
  const D = 1.42, U = 4.35, T = 7.05, low = both([[2.6, -18.6], [4.6, -17.2], [5.72, -14.5], [5.82, -6], [5.82, 6], [5.72, 14.5], [4.6, 17.2], [2.6, 18.6]]), high = both([[2.4, -13.6], [4.1, -12.6], [5.1, -10.2], [5.1, 10.2], [4.1, 12.6], [2.4, 13.6]]), house = both([[1.2, -3.1], [2.1, -2.5], [2.5, -1.2], [2.5, 1.2], [2.1, 2.5], [1.2, 3.1]]);
  s.prism(low, D, U, WHITE, DECK); s.prism(both([[2.8, -19.6], [5, -18], [6.05, -14.6], [6.1, 0], [6.05, 14.6], [5, 18], [2.8, 19.6]]), U, U + 0.16, WHITE, '#8b918c');
  for (const q of walls(low)) {
    if (Math.abs(q.uz) > 0.98 && q.l > 11) panes(s, q, { y0: 1.75, y1: 3.95, w: 0.95, gap: 0.55, round: true, frame: '#d4d6d4' }); // the tall ones amidships
    else panes(s, q, { y0: 2.5, y1: 3.45, w: 1.5, gap: 0.5, round: true, frame: '#d4d6d4' });
  }
  s.prism(high, U + 0.16, T, WHITE, '#8b918c'); s.prism(both([[2.6, -14.6], [4.5, -13.3], [5.5, -10.6], [5.5, 10.6], [4.5, 13.3], [2.6, 14.6]]), T, T + 0.14, WHITE, '#9aa09c');
  for (const q of walls(high)) panes(s, q, { y0: 5.25, y1: 6.35, w: 1.7, gap: 0.35, round: true, frame: '#d4d6d4' });
  // The wheelhouse looks both ways, as the boat never turns round.
  s.prism(house, T + 0.14, T + 1.05, WHITE, null); s.prism(house, T + 1.05, T + 2.25, GLASS, null, -0.22); s.prism(both([[1.5, -3.7], [2.6, -2.9], [3.05, -1.2], [3.05, 1.2], [2.6, 2.9], [1.5, 3.7]]), T + 2.25, T + 2.45, WHITE);
  for (const q of walls(house)) for (const t of [0, q.l / 2]) { const a: P3 = [q.x + q.ux * t, T + 1.05, q.z + q.uz * t]; s.bar(a, [a[0] * 1.09, T + 2.25, a[2] * 1.07], 0.05, WHITE, 0.05, 4); }
  s.bar([0, T + 2.4, 0], [0, T + 8.2, 0], 0.2, WHITE, 0.1, 7, true); s.box(-1.5, T + 5.6, -0.06, 1.5, T + 5.72, 0.06, WHITE); s.box(-1, T + 4.3, -0.5, 1, T + 4.46, -0.34, '#f6f6f4'); s.box(-1, T + 4.3, 0.34, 1, T + 4.46, 0.5, '#f6f6f4');
  for (const k of [-1, 1]) {
    s.bar([0, T + 0.1, k * 9], [0, T + 3.6, k * 9], 0.1, WHITE, 0.06, 5, true); w.line([0, T + 3.5, k * 9], [0, T + 8, 0]);
    raft(s, 3.6, T + 0.14, k * 5.5); raft(s, -3.6, T + 0.14, k * 5.5); raft(s, 3.6, T + 0.14, k * 7.5); raft(s, -3.6, T + 0.14, k * 7.5);
    s.box(-1.1, T + 0.14, k * 6.2 - 0.9, 1.1, T + 1.1, k * 6.2 + 0.9, WHITE, '#b9beba'); // ventilation
    stairs(s, 1.7, D, k * 21.6, U + 0.1, k * 18.6, 1.1); stairs(s, -1.7, D, k * 21.6, U + 0.1, k * 18.6, 1.1);
    const end: P3[] = ([[5.3, 11.6], [5.6, 14.6], [4.7, 17.8], [2.7, 19.3], [0.9, 19.4]] as const).map(([x, z]) => [x, U + 0.16, z * k]);
    railing(s, end, 1.05, WHITE, 3); railing(s, end.map(([x, y, z]): P3 => [-x, y, z]), 1.05, WHITE, 3); s.sheet([-0.9, U + 0.25, k * 19.4], [0.9, U + 0.25, k * 19.4], [0.9, U + 1.2, k * 19.4], [-0.9, U + 1.2, k * 19.4], RED);
    bench(s, 3, U + 0.16, k * 15.6, 2); bench(s, -3, U + 0.16, k * 15.6, 2);
    const g: P3[] = [[2.4, T + 0.14, k * 13.9], [4.2, T + 0.14, k * 12.8], [5.2, T + 0.14, k * 10.3], [5.2, T + 0.14, 0]]; railing(s, g, 1, WHITE, 2); railing(s, g.map(([x, y, z]): P3 => [-x, y, z]), 1, WHITE, 2);
    for (const x of [1, -1] as const) { lifebuoy(s, x * 5.94, 3.2, k * 15.4, 'x'); s.box(x * 3.6 - 0.2, D, k * 20.6 - 0.2, x * 3.6 + 0.2, D + 0.5, k * 20.6 + 0.2, BLACK); }
  }
  return { shape: s, lines: w, len: L, beam: 12.6, roll: [7.5, 0.006], cleats: cleats(h, 0.09, 0.2, 0.8, 0.91), tall: T + 8 };
}

export function island(): Model {
  const s = new Shape(), w = new Lines(), L = 35;
  const h = hull(s, { len: L, beam: 8, free: 1.7, bow: 1, stern: 1, rake: 2.2, aft: 2.2, fine: 0.26, run: 0.26, transom: 0.2, flare: 0.92, deck: DECK, bulwark: 0.7, n: 16, inner: WHITE, cap: '#20343f', paint: [bottom('#1d2b33'), [() => 0.1, '#20343f'], [(y) => y - 0.75, WHITE]] });
  const D = 1.02, U = 3.75, T = 6.2, low = both([[2, -12.6], [3.2, -11.7], [3.75, -9.5], [3.75, 9.5], [3.2, 11.7], [2, 12.6]]), high = both([[1.7, -8.8], [2.9, -7.8], [3.4, -5.8], [3.4, 5.8], [2.9, 7.8], [1.7, 8.8]]), house = both([[1, -1.9], [1.75, -1.2], [1.75, 1.2], [1, 1.9]]);
  s.prism(low, D, U, WHITE, DECK); s.prism(both([[2.2, -13.6], [3.6, -12.4], [4, -9.6], [4, 9.6], [3.6, 12.4], [2.2, 13.6]]), U, U + 0.14, '#20343f', '#8b918c');
  for (const q of walls(low)) panes(s, q, { y0: 1.75, y1: 3.15, w: 1.75, gap: 0.14 });
  s.prism(high, U + 0.14, T, WHITE, null); for (const q of walls(high)) panes(s, q, { y0: 4.6, y1: 5.75, w: 1.75, gap: 0.14 });
  s.prism(both([[1.9, -9.5], [3.2, -8.2], [3.75, -5.9], [3.75, 5.9], [3.2, 8.2], [1.9, 9.5]]), T, T + 0.14, '#20343f', '#33424a');
  for (let i = -4; i <= 4; i++) if (Math.abs(i) > 1) for (const k of [-1, 1]) s.box(k * 1.7 - 1.25, T + 0.16, i * 1.18 - 0.5, k * 1.7 + 1.25, T + 0.22, i * 1.18 + 0.5, '#1c2c44'); // solar panels
  s.prism(house, T + 0.14, T + 0.85, WHITE, null); s.prism(house, T + 0.85, T + 1.95, GLASS, null, -0.16); s.prism(both([[1.2, -2.4], [2.2, -1.4], [2.2, 1.4], [1.2, 2.4]]), T + 1.95, T + 2.1, '#20343f');
  radar(s, 0, T + 2.1, 0, 3.2);
  for (const k of [-1, 1]) {
    const end: P3[] = ([[3.55, 8.2], [3.85, 9.8], [3.4, 12.3], [2.1, 13.4], [-2.1, 13.4], [-3.4, 12.3], [-3.85, 9.8], [-3.55, 8.2]] as const).map(([x, z]) => [x, U + 0.14, z * k]); railing(s, end, 1.05, WHITE, 3);
    bench(s, 1.2, U + 0.14, k * 11.2, 2.2); bench(s, -1.2, U + 0.14, k * 11.2, 2.2); raft(s, 0, T + 0.14, k * 7.4);
    for (const x of [1, -1] as const) { lifebuoy(s, x * 3.84, 2.6, k * 10.6, 'x'); s.box(x * 2.2 - 0.16, D, k * 14.4 - 0.16, x * 2.2 + 0.16, D + 0.45, k * 14.4 + 0.16, BLACK); for (const t of [0.3, 0.42, 0.58, 0.7]) fender(s, h, t, x, '#1e2124'); }
  }
  return { shape: s, lines: w, len: L, beam: 8.5, roll: [5.6, 0.009], cleats: cleats(h, 0.1, 0.24, 0.76, 0.9), tall: 12 };
}

/** A full-rigged ship or bark: hull, bowsprit and three masts with yards. */
function tallShip(o: { len: number; beam: number; free: number; hull: Bands; masts: readonly (readonly [number, number, readonly (readonly [number, number])[]])[]; sprit: number; wood: string; yard: string; figure: string; spanker?: boolean; houses: string }): Model {
  const s = new Shape(), w = new Lines(), { len, beam } = o;
  const h = hull(s, { len, beam, free: o.free, bow: o.free * 0.55, stern: o.free * 0.35, rake: len * 0.085, aft: len * 0.05, fine: 0.34, run: 0.26, transom: 0.52, flare: 0.8, deck: TEAK, bulwark: 1, n: 22, inner: WHITE, cap: VARNISH, paint: o.hull });
  const bow = h.rail(0, 1), y = bow[1] - 0.35, tip: P3 = [0, y + o.sprit * 0.3, bow[2] - o.sprit], D = o.free - 1;
  s.bar([0, y - 0.3, bow[2] + 2.6], [0, y + o.sprit * 0.17, bow[2] - o.sprit * 0.55], 0.25, o.wood, 0.18, 7); s.bar([0, y + o.sprit * 0.12, bow[2] - o.sprit * 0.4], tip, 0.14, o.yard, 0.05, 6, true);
  s.bar([0, y - 0.6, bow[2] + 0.35], [0, y + 0.15, bow[2] - 0.75], 0.16, o.figure, 0.22, 6, true); // the figurehead
  for (const [z, top, yards] of o.masts) squareMast(s, w, h, z, top, yards, { wood: o.wood, yard: o.yard, sail: '#e8e0cc' });
  const [fore, main, mizzen] = o.masts;
  for (const [z, u] of [[0.35, 0.45], [0.62, 0.62], [1, 0.95]] as const) w.line([0, y + (tip[1] - y) * z, bow[2] - o.sprit * z], [0, D + (fore[1] - D) * u, fore[0] - 0.3]);
  for (const [a, b] of [[fore, main], [main, mizzen]]) for (const u of [0.42, 0.72, 0.97]) w.line([0, D + (b[1] - D) * u, b[0] - 0.3], [0, D + (a[1] - D) * Math.max(0.05, u - 0.36), a[0]]);
  for (const k of [1, -1] as const) { w.line(tip, h.rail(0.06, k)); w.line([0, y + o.sprit * 0.17, bow[2] - o.sprit * 0.55], h.rail(0.035, k, -0.8)); }
  if (o.spanker) { const e = len / 2 + 1; s.bar([0, D + 2.6, mizzen[0] + 0.2], [0, D + 3.1, e], 0.11, o.yard, 0.07, 6, true); s.bar([0, D + 3.1, mizzen[0] + 0.3], [0, D + 3.5, e - 1], 0.26, '#e8e0cc', 0.1, 7, true); s.bar([0, D + (mizzen[1] - D) * 0.4, mizzen[0]], [0, D + (mizzen[1] - D) * 0.55, e - 1.6], 0.1, o.yard, 0.06, 5, true); w.line([0, D + (mizzen[1] - D) * 0.55, e - 1.6], [0, D + 3.1, e]); }
  // Deckhouses, hatches, boats on chocks, the wheel, and the quarterdeck's railing.
  const house = (z0: number, z1: number, x: number, up: number): void => { cabin(s, [[-x, z0], [x, z0], [x, z1], [-x, z1]], h.side(h.t((z0 + z1) / 2)) - 1.05, h.side(h.t((z0 + z1) / 2)) - 1.05 + up, o.houses, { y0: h.side(h.t((z0 + z1) / 2)) + 0.1, y1: h.side(h.t((z0 + z1) / 2)) + 0.65, w: 0.5, gap: 0.6, round: true, frame: '#b8893f' }, '#c9b48a', 0.2); };
  house(fore[0] + 2.2, fore[0] + 2.2 + len * 0.09, beam * 0.24, 2.1); house(main[0] + 2, main[0] + 2 + len * 0.07, beam * 0.2, 2); house(len * 0.36, len * 0.42, beam * 0.22, 1.9);
  for (const k of [1, -1] as const) {
    s.place(k * beam * 0.27, o.free + 0.75, main[0] - len * 0.07, 0, () => hull(s, { len: 5.6, beam: 1.7, free: 0.5, bow: 0.35, stern: 0.25, rake: 0.3, fine: 0.5, run: 0.35, transom: 0.4, deck: '#d8cdb0', n: 6, paint: [[() => -0.5, WHITE], [(q) => q - 0.16, VARNISH]] }));
    for (const z of [-1.6, 1.6]) s.bar([k * beam * 0.27, D, main[0] - len * 0.07 + z], [k * beam * 0.27, o.free + 0.35, main[0] - len * 0.07 + z], 0.06, WHITE, 0.06, 4);
    lifebuoy(s, k * (h.half(0.93, h.side(0.93)) - 0.16), h.side(0.93) + 0.2, h.z(0.93, h.side(0.93)), 'x'); railing(s, rails(h, 0.8, 0.995, k, 5), 0.75, '#b8893f', 2);
    s.bar(h.rail(0.07, k, -0.9, -0.1), h.rail(0.07, k, -1.9, -0.22), 0.07, BLACK, 0.16, 5, true); // the anchor
    for (const t of [0.3, 0.45, 0.6, 0.74]) fender(s, h, t, k, '#1d2022', 1.5);
  }
  s.hoop([0, h.side(0.92) - 0.05, h.z(0.92, 3)], 'z', 0.55, 0.05, VARNISH, VARNISH, 12); s.box(-0.12, h.side(0.92) - 1, h.z(0.92, 3) + 0.05, 0.12, h.side(0.92) + 0.1, h.z(0.92, 3) + 0.3, VARNISH);
  s.bar([0, h.side(1), len / 2 - 0.1], [0, h.side(1) + 2.6, len / 2 + 0.7], 0.035, WHITE, 0.025, 4); flag(s, 0, h.side(1) + 1.4, len / 2 + 0.45, 1.1);
  return { shape: s, lines: w, len: len, beam: beam + 0.5, roll: [8.5, 0.008], cleats: cleats(h, 0.06, 0.16, 0.8, 0.95), tall: Math.max(...o.masts.map((q) => q[1])) };
}
/** The flag at the stern, hanging in little wind. */
function flag(s: Shape, x: number, y: number, z: number, k: number): void {
  const q = (a: number, b: number, c: number, d: number, css: string, o: number): void => { const p = (u: number, v: number): P3 => [x + Math.sin(u * 3.2) * 0.12 * k + o, y + (v * 0.72 - u * 0.28) * k, z + u * 0.9 * k]; s.sheet(p(a, c), p(b, c), p(b, d), p(a, d), css); };
  q(0, 1, 0, 1, '#b4202c', 0); for (const o of [0.006, -0.006]) { q(0.26, 0.48, 0, 1, '#f3f2ee', o); q(0, 1, 0.38, 0.62, '#f3f2ee', o * 1.2); } for (const o of [0.012, -0.012]) { q(0.32, 0.42, 0, 1, '#1c2f5c', o); q(0, 1, 0.44, 0.56, '#1c2f5c', o * 1.2); }
}

/** Black with ochre stripes: one of the old ships that lie at Rådhusbryggene. */
export const trader = (): Model => tallShip({ len: 40, beam: 8.2, free: 2.7, sprit: 11, wood: '#b5803f', yard: '#8f5d2c', figure: '#d8b04a', houses: '#8a5a30', spanker: true, hull: [bottom('#6d2a20'), [() => 0.15, BLACK], [(y) => y - 1.5, '#c1913c'], [(y) => y - 1.32, BLACK], [(y) => y - 0.62, '#c1913c'], [(y) => y - 0.45, BLACK]],
  masts: [[-10.6, 27, [[9.2, 6.6], [13.6, 5.6], [17.4, 4.5], [21, 3.4]]], [-0.6, 30.5, [[9.8, 7], [14.6, 6], [18.8, 4.9], [23, 3.7]]], [10, 25, [[12.6, 4.6], [16.4, 3.7]]]] });
/** After Christian Radich: white, full-rigged, 62.5 m long and 9.7 m wide, with masts of 37.7 m. She lies below the fortress when at home. */
export const fullRigger = (): Model => tallShip({ len: 62.5, beam: 9.7, free: 3.7, sprit: 10.6, wood: '#d9b878', yard: '#d8b471', figure: '#e4c55a', houses: WHITE, spanker: true, hull: [bottom('#3c5c4a'), [() => 0.2, WHITE], [(y) => y - 1.15, '#c9a648'], [(y) => y - 1.02, WHITE]],
  masts: [[-18.6, 36, [[10.6, 9.4], [15.4, 8.2], [19.4, 7], [24, 5.6], [28.6, 4.3]]], [-2.2, 37.7, [[10.8, 9.8], [15.8, 8.6], [20, 7.3], [24.8, 5.8], [29.8, 4.4]]], [13.8, 32, [[10.2, 7.6], [14.2, 6.6], [17.8, 5.5], [21.8, 4.4], [25.8, 3.3]]]] });

export function ketch(body: string, trim: string, sail: string): Model {
  const s = new Shape(), w = new Lines(), L = 22;
  const h = hull(s, { len: L, beam: 6, free: 1.75, bow: 1.35, stern: 0.7, rake: 1.6, aft: 1, fine: 0.42, run: 0.4, transom: 0, flare: 0.78, deck: TEAK, bulwark: 0.6, n: 16, inner: CREAM, cap: VARNISH, paint: [bottom('#5d2a22'), [() => 0.12, body], [(y) => y - 0.55, trim], [(y) => y - 0.42, body]] });
  const bow = h.rail(0, 1), D = 1.15, tip: P3 = [0, bow[1] + 1.3, bow[2] - 6.2];
  s.bar([0, bow[1] - 0.25, bow[2] + 1.8], tip, 0.16, VARNISH, 0.07, 6, true);
  gaffMast(s, w, h, -3.6, 21, 7.6, { wood: '#b9793a', sail }); gaffMast(s, w, h, 6, 16.5, 5.4, { wood: '#b9793a', sail, r: 0.13 });
  for (const [k, u] of [[1, 0.98], [0.62, 0.78], [0.12, 0.7]]) w.line([0, bow[1] + 1.5 * k - 0.2, bow[2] - 6.2 * k], [0, 21 * u, -3.75]);
  s.bar([0, bow[1] + 0.35, bow[2] - 0.4], [0, bow[1] + 0.9, bow[2] - 3.4], 0.17, sail, 0.1, 6, true); // the jib, let down on the bowsprit
  w.line([0, 21, -3.8], [0, 16.5, 5.8]); for (const k of [1, -1] as const) w.line(tip, h.rail(0.08, k));
  const win = { y0: D + 0.45, y1: D + 0.8, w: 0.42, gap: 0.45, round: true, frame: '#b8893f' };
  cabin(s, both([[1.1, -1.6], [1.35, 1.4], [1.35, 3.4]]), D - 0.1, D + 1.05, VARNISH, win, CREAM, 0.1); cabin(s, both([[0.95, 6.9], [1.1, 8.1]]), D, D + 1.9, VARNISH, { y0: D + 1.05, y1: D + 1.6, w: 0.45, gap: 0.25 }, CREAM, 0.16); s.box(-0.5, D, -7, 0.5, D + 0.4, -5.8, VARNISH, '#caa066');
  for (const k of [1, -1] as const) { railing(s, rails(h, 0.62, 0.97, k, 5), 0.55, '#d9d6cc', 2); for (const t of [0.34, 0.5, 0.66]) fender(s, h, t, k, '#e9e7e0', 1.2); }
  lifebuoy(s, 0, D + 1.2, 8.22, 'z'); s.bar([0, h.side(1), L / 2 - 0.2], [0, h.side(1) + 1.8, L / 2 + 0.4], 0.03, WHITE, 0.02, 4); flag(s, 0, h.side(1) + 0.9, L / 2 + 0.2, 0.8);
  return { shape: s, lines: w, len: L, beam: 6.3, roll: [5.2, 0.016], cleats: cleats(h, 0.08, 0.2, 0.75, 0.92), tall: 21 };
}

/** A wooden fishing boat with the wheelhouse aft, of the kind that sells shrimps from the deck. */
export function cutter(body: string, band: string): Model {
  const s = new Shape(), w = new Lines(), L = 13.5;
  const h = hull(s, { len: L, beam: 4.5, free: 1.25, bow: 1.35, stern: 0.6, rake: 1, aft: 0.5, fine: 0.45, run: 0.4, transom: 0, flare: 0.82, deck: '#8c7a5c', bulwark: 0.55, n: 12, inner: '#4f7d8c', cap: VARNISH, paint: [bottom('#7a2a20'), [() => 0.1, body], [(y) => y - 0.4, band]] });
  const D = 0.75;
  s.prism([[-1.05, 1.6], [1.05, 1.6], [1.05, 4.2], [-1.05, 4.2]], D, D + 1.35, WHITE, null); cabin(s, [[-1.05, 1.6], [1.05, 1.6], [1.05, 4.2], [-1.05, 4.2]], D + 1.3, D + 2.45, WHITE, { y0: D + 1.45, y1: D + 2.15, w: 0.56, gap: 0.12 }, band, 0.2);
  panes(s, wallOf([1.05, 4.2], [1.05, 1.6]), { y0: D + 0.15, y1: D + 2.15, w: 0.75, gap: 9, css: VARNISH, from: 0.1, to: 0.9 });
  s.bar([0, D, -2.2], [0, 8.6, -2.2], 0.12, '#b9793a', 0.06, 6, true); s.bar([0, 2.4, -2], [0, 4.6, 1.2], 0.07, '#b9793a', 0.05, 5, true); s.bar([0, D + 2.4, 3.2], [0, 6.6, 3.2], 0.08, '#b9793a', 0.05, 5, true);
  w.line([0, 8.4, -2.2], h.rail(0, 1)); w.line([0, 8.4, -2.2], [0, 6.5, 3.2]); w.line([0, 8.4, -2.2], [0, 4.6, 1.2]); for (const k of [1, -1] as const) { w.line([0, 8.2, -2.2], h.rail(0.42, k)); w.line([0, 8.2, -2.2], h.rail(0.5, k)); w.line([0, 6.4, 3.2], h.rail(0.84, k)); for (const t of [0.35, 0.55, 0.72]) fender(s, h, t, k, t > 0.5 ? '#e2571e' : '#1d2022', 0.9); }
  s.bar([-0.7, D + 0.5, -4], [0.7, D + 0.5, -4], 0.32, '#5b6164', 0.32, 8, true); // the winch
  s.box(-0.8, D, -0.8, 0.8, D + 0.35, 0.7, '#8c7a5c', '#a08d6b'); for (const [x, z, c] of [[-1.2, -0.4, '#2f6fa8'], [-1.2, 0.3, '#2f6fa8'], [1.25, -0.2, '#d98a2b']] as const) s.box(x - 0.3, D, z - 0.28, x + 0.3, D + 0.32, z + 0.28, c, '#e8e6e0');
  lifebuoy(s, 1.14, D + 1.75, 2.1, 'x'); s.bar([0, 1.9, L / 2 - 0.3], [0, 3.3, L / 2], 0.025, WHITE, 0.02, 4); flag(s, 0, 2.6, L / 2 - 0.1, 0.6);
  return { shape: s, lines: w, len: L, beam: 4.9, roll: [3.9, 0.022], cleats: cleats(h, 0.1, 0.85), tall: 8.6 };
}

/** An old passenger boat of the fjord: white with a varnished wheelhouse, a funnel and an awning aft. */
export function veteran(): Model {
  const s = new Shape(), w = new Lines(), L = 25;
  const h = hull(s, { len: L, beam: 5.4, free: 1.5, bow: 1.2, stern: 0.45, rake: 0.5, aft: 0.9, fine: 0.38, run: 0.3, transom: 0.3, flare: 0.86, deck: TEAK, bulwark: 0.5, n: 15, inner: WHITE, cap: VARNISH, paint: [bottom('#8d2b22'), [() => 0.15, WHITE], [(y) => y - 0.5, RED], [(y) => y - 0.4, WHITE]] });
  const D = 1, salon = both([[1.7, -5], [2.05, -3.5], [2.05, 7.2]]);
  cabin(s, salon, D, D + 2.1, WHITE, { y0: D + 0.85, y1: D + 1.7, w: 0.85, gap: 0.28, frame: VARNISH }, '#b9b4a6', 0.35);
  cabin(s, both([[0.9, -4.4], [1.2, -3.6], [1.2, -1.7]]), D + 2.2, D + 4.2, VARNISH, { y0: D + 3.1, y1: D + 3.85, w: 0.55, gap: 0.12 }, WHITE, 0.25);
  s.bar([0, D + 2.2, 0.6], [0, D + 5.3, 0.9], 0.5, '#d9a33a', 0.48, 10); s.bar([0, D + 5.3, 0.9], [0, D + 5.9, 0.96], 0.5, BLACK, 0.5, 10, true);
  s.bar([0, 1.6, -8], [0, 9.2, -7.7], 0.1, VARNISH, 0.05, 5, true); w.line([0, 9, -7.7], h.rail(0, 1)); w.line([0, 9, -7.7], [0, D + 5.5, 0.9], [0, 3.6, L / 2]);
  for (const k of [1, -1] as const) { railing(s, [[2.3 * k, D + 2.2, -1.2], [2.3 * k, D + 2.2, 7.4], [0, D + 2.2, 7.4]], 0.9, WHITE, 2); railing(s, rails(h, 0.04, 0.3, k, 4), 0.5, WHITE, 2); for (const t of [0.35, 0.5, 0.68]) fender(s, h, t, k, WHITE, 1.1); for (const z of [2.6, 4.6]) bench(s, k * 1.1, D + 2.2, z, 1.6); lifebuoy(s, k * 2.4, D + 2.7, 6.2, 'x'); s.bar([k * 2.1, D, 10.4], [k * 2.1, D + 2.1, 10.4], 0.04, WHITE, 0.04, 4); s.bar([k * 2.3, D, 7.6], [k * 2.3, D + 2.2, 7.6], 0.04, WHITE, 0.04, 4); }
  s.sheet([-2.2, D + 2.1, 10.6], [2.2, D + 2.1, 10.6], [2.4, D + 2.25, 7.5], [-2.4, D + 2.25, 7.5], CREAM);
  s.bar([0, 1.9, L / 2 - 0.2], [0, 3.9, L / 2 + 0.3], 0.03, WHITE, 0.02, 4); flag(s, 0, 2.9, L / 2 + 0.1, 0.9);
  return { shape: s, lines: w, len: L, beam: 5.8, roll: [4.6, 0.014], cleats: cleats(h, 0.08, 0.25, 0.75, 0.93), tall: 9 };
}

/** Number on the bow from straight strokes; only what is needed. */
const STROKES: Record<string, readonly (readonly [number, number, number, number])[]> = { M: [[0, 0, 0, 1], [0, 1, 0.3, 0.45], [0.3, 0.45, 0.6, 1], [0.6, 1, 0.6, 0]], 3: [[0, 1, 0.6, 1], [0.6, 1, 0.6, 0], [0.6, 0, 0, 0], [0.12, 0.5, 0.6, 0.5]], 1: [[0.3, 0, 0.3, 1]], 4: [[0, 1, 0, 0.45], [0, 0.45, 0.6, 0.45], [0.6, 1, 0.6, 0]] };
/** After the museum ship Alta, a minesweeper built of wood. */
export function alta(): Model {
  const s = new Shape(), w = new Lines(), L = 43, G = '#8f979b', H = '#7f888d';
  const h = hull(s, { len: L, beam: 8.4, free: 2.2, bow: 2, stern: 0.1, rake: 3, aft: 0.5, fine: 0.4, run: 0.25, transom: 0.7, flare: 0.8, deck: '#6f7477', n: 18, paint: [bottom('#5f2a24'), [() => 0.1, '#1f2224'], [() => 0.35, G]] });
  const D = 2.2;
  cabin(s, both([[1.6, -8.4], [2.7, -7.2], [2.7, 6.8]]), D, D + 2.3, G, { y0: D + 1.2, y1: D + 1.6, w: 0.4, gap: 1.3, round: true, frame: H }, H, 0.1);
  cabin(s, both([[1.5, -7.6], [2.3, -6.6], [2.3, -2.6]]), D + 2.4, D + 4.7, G, { y0: D + 3.5, y1: D + 4.2, w: 0.6, gap: 0.16 }, H, 0.15); railing(s, [[-2.3, D + 4.8, -6.4], [-1.4, D + 4.8, -7.5], [1.4, D + 4.8, -7.5], [2.3, D + 4.8, -6.4], [2.3, D + 4.8, -2.7], [-2.3, D + 4.8, -2.7], [-2.3, D + 4.8, -6.4]], 1, G, 2);
  s.prism([[-0.9, 1], [0.9, 1], [1.1, 3.6], [-1.1, 3.6]], D + 2.3, D + 5.2, G, BLACK, 0.2); s.bar([0, D + 4.7, -1.6], [0, 17.5, -1.2], 0.2, G, 0.07, 6, true); for (const y of [10.5, 13]) s.bar([-1.6, y, -1.5], [1.6, y, -1.5], 0.06, G, 0.06, 4); s.box(-1, 11.3, -2.1, 1, 11.5, -1.9, '#d9dcdd');
  for (const k of [1, -1] as const) { w.line([0, 17, -1.2], h.rail(0.62, k)); w.line([1.5 * k, 13, -1.5], [0, 4, 20]); railing(s, rails(h, 0.02, 0.985, k, 12), 0.95, H, 2, 0.018); for (const t of [0.3, 0.5, 0.7]) fender(s, h, t, k, BLACK, 1.6); raft(s, k * 2, D + 2.4, 5.2); }
  // The gun on the foredeck, the winch and the floats aft.
  s.bar([0, D + 0.5, -13.5], [0, D + 1.5, -13.5], 0.6, H, 0.5, 8, true); s.prism([[-0.7, -14.2], [0.7, -14.2], [0.9, -12.9], [-0.9, -12.9]], D + 1.2, D + 2.4, G, G, 0.2); s.bar([0, D + 1.9, -14], [0, D + 2.3, -16.6], 0.07, BLACK, 0.05, 6, true);
  s.bar([-1.4, D + 0.9, 9.6], [1.4, D + 0.9, 9.6], 0.75, '#5a5f5c', 0.75, 10, true); for (const k of [-1, 1]) { s.bar([k * 2.2, D + 0.5, 13], [k * 2.2, D + 0.5, 16.4], 0.42, '#d98a2b', 0.3, 7, true); s.bar([k * 2.9, D, 18.8], [k * 2.4, D + 3.2, 20.4], 0.1, G, 0.08, 5, true); }
  for (const k of [1, -1] as const) [...'M314'].forEach((c, i) => { for (const [a, b, d, e] of STROKES[c]) { const p = (u: number, v: number): P3 => { const along = (i * 0.95 + u) * 1.15, z = k > 0 ? -12.4 - along : -16.8 + along, y = 1.15 + v * 1.25, t = h.t(z); return [k * (h.half(t, y) + 0.06), y, z]; }; s.bar(p(a, b), p(d, e), 0.09, '#eef0f0', 0.09, 4); } });
  s.bar([0, D, L / 2 - 0.4], [0, D + 2.6, L / 2], 0.03, WHITE, 0.02, 4); flag(s, 0, D + 1.5, L / 2 - 0.1, 1);
  return { shape: s, lines: w, len: L, beam: 8.8, roll: [7, 0.007], cleats: cleats(h, 0.08, 0.22, 0.8, 0.96), tall: 17.5 };
}

// ---- What people keep in the marina. Drawn many times, so kept simple, and `plain` without wires and railings from afar; white where each has its own colour.
const fenders = (s: Shape, h: Hull): void => { for (const k of [1, -1] as const) for (const t of [0.42, 0.66]) { const y = h.side(t) * 0.45, x = k * (h.half(t, y) + 0.1); s.bar([x, y - 0.28, h.z(t, y)], [x, y + 0.28, h.z(t, y)], 0.1, '#e9e7e0', 0.1, 5, true); } };
export function yacht(plain = false): Model {
  const s = new Shape(), L = 10.6, h = hull(s, { len: L, beam: 3.3, free: 1.05, bow: 0.3, stern: 0.05, rake: 0.9, aft: -0.35, fine: 0.62, run: 0.3, transom: 0.72, flare: 0.78, deck: '#dcd9ce', n: 9, paint: [bottom('#5b2320'), [() => 0.1, '#f2f1ec'], [(y) => y - 0.2, '#e8e6df']] }, 0);
  s.dye = 1; for (const k of [1, -1] as const) for (let i = 1; i < 8; i++) { const a = h.rail(i / 9, k, -0.3, -0.02), b = h.rail((i + 1) / 9, k, -0.3, -0.02); s.quad(...(k > 0 ? [b, a] as const : [a, b] as const), ...(k > 0 ? [[a[0], a[1] + 0.12, a[2]], [b[0], b[1] + 0.12, b[2]]] as [P3, P3] : [[b[0], b[1] + 0.12, b[2]], [a[0], a[1] + 0.12, a[2]]] as [P3, P3]), '#fff'); }
  s.bar([0, 2.05, -1.1], [0, 2.1, 2.9], 0.16, '#fff', 0.12, 6, true); s.dye = 0;
  s.prism(both([[0.35, -2.7], [0.95, -1.4], [1.15, 1]]), 1, 1.5, '#e4e2da', '#f0efe9', 0.12); for (const k of [1, -1]) s.quad([k * 1.1, 1.12, k > 0 ? 0.6 : -1.1], [k * (k > 0 ? 1.02 : 1.1), 1.12, k > 0 ? -1.1 : 0.6], [k * (k > 0 ? 0.98 : 1.04), 1.36, k > 0 ? -1.1 : 0.6], [k * 1.04, 1.36, k > 0 ? 0.6 : -1.1], GLASS);
  s.box(-0.75, 1.065, 1.4, 0.75, 1.07, 4.4, '#8e8168'); s.prism([[-0.85, 1], [0.85, 1], [0.85, 1.6], [-0.85, 1.6]], 1.4, 2, '#3a4a5a', '#3a4a5a', 0.15); s.hoop([0, 1.65, 3.6], 'z', 0.42, 0.02, STEEL, STEEL, 8);
  s.bar([0, 1, -1.3], [0, 14.2, -1.2], 0.085, '#d6d9da', 0.05, 5); s.bar([0, 1.9, -1.2], [0, 1.95, 3], 0.05, '#d6d9da', 0.05, 4); for (const y of [5.4, 9.6]) s.bar([-0.8, y, -1.2], [0.8, y, -1.2], 0.025, '#d6d9da', 0.025, 3);
  const wire = (a: P3, b: P3): void => { if (!plain) s.bar(a, b, 0.014, '#9aa0a3', 0.014, 3); };
  s.bar(h.rail(0.02, 1, 0.1), [0, 13.6, -1.25], 0.05, '#e6e4dc', 0.02, 4); wire([0, 14.1, -1.2], h.rail(1, 1, 0, h.half(1, 1.1))); for (const k of [1, -1] as const) { wire([0, 14, -1.2], [k * 0.8, 9.6, -1.2]); wire([k * 0.8, 9.6, -1.2], h.rail(0.42, k)); wire([0, 9.4, -1.2], h.rail(0.45, k)); for (const t of plain ? [] : [0.04, 0.3, 0.55, 0.8, 0.98]) s.bar(h.rail(t, k), h.rail(t, k, 0.6), 0.014, STEEL, 0.014, 3); for (const [a, b] of [[0.04, 0.3], [0.3, 0.55], [0.55, 0.8], [0.8, 0.98]]) wire(h.rail(a, k, 0.6), h.rail(b, k, 0.6)); }
  s.bar(h.rail(0.04, 1, 0.6), h.rail(0.04, -1, 0.6), 0.016, STEEL, 0.016, 3); if (!plain) fenders(s, h);
  return { shape: s, lines: new Lines(), len: L, beam: 3.6, roll: [3.1, 0.03], cleats: [], tall: 14 };
}
export function cruiser(plain = false): Model {
  const s = new Shape(), L = 9.4, h = hull(s, { len: L, beam: 3.2, free: 1.05, bow: 0.5, stern: 0, rake: 1.5, aft: -0.3, fine: 0.5, run: 0.1, transom: 0.94, flare: 0.82, deck: '#e6e4dc', n: 9, paint: [bottom('#20262c'), [() => 0.12, '#f2f1ec']] });
  s.dye = 1; const band = (u: number, v: number): void => { for (const k of [1, -1] as const) for (let i = 0; i < 8; i++) { const a = h.rail(0.06 + i * 0.115, k, u, -0.025), b = h.rail(0.06 + (i + 1) * 0.115, k, u, -0.025), c: P3 = [b[0], b[1] + v, b[2]], d: P3 = [a[0], a[1] + v, a[2]]; if (k > 0) s.quad(b, a, d, c, '#fff'); else s.quad(a, b, c, d, '#fff'); } }; band(-0.42, 0.24); s.dye = 0;
  s.prism(both([[0.4, -2.9], [1.15, -1.5], [1.3, -0.2], [1.3, 1.9]]), 1.02, 1.5, '#eceae3', '#eceae3', 0.05); s.prism(both([[0.75, -1.7], [1.18, -0.6], [1.24, 1.8]]), 1.5, 2.25, GLASS, null, 0.2); s.prism(both([[0.5, -1], [1.02, -0.3], [1.12, 2.5]]), 2.22, 2.36, '#f2f1ec');
  for (const k of [1, -1]) { s.bar([k * 1.12, 1.45, 0.5], [k * 1, 2.28, 0.6], 0.045, '#f2f1ec', 0.045, 4); s.bar([k * 1.15, 1.45, 1.85], [k * 1.05, 2.28, 2.35], 0.05, '#f2f1ec', 0.05, 4); }
  s.box(-1.1, 1.055, 2, 1.1, 1.06, 4.3, '#9c8460'); s.box(-1.15, 1.05, 3.9, 1.15, 1.55, 4.45, '#d8d4c8', '#cfc7b4'); s.box(-1.1, 0.25, 4.6, 1.1, 0.33, 5.2, '#9c8460'); radar(s, 0, 2.36, 1.6, 1.3, '#f2f1ec');
  const g = (t: number, k: 1 | -1) => h.rail(t, k, 0.5); if (!plain) for (const k of [1, -1] as const) { for (const [a, b] of [[0.02, 0.15], [0.15, 0.3], [0.3, 0.46]]) s.bar(g(a, k), g(b, k), 0.018, STEEL, 0.018, 3); for (const t of [0.02, 0.15, 0.3, 0.46]) s.bar(h.rail(t, k), g(t, k), 0.016, STEEL, 0.016, 3); } if (!plain) fenders(s, h);
  return { shape: s, lines: new Lines(), len: L + 0.6, beam: 3.5, roll: [2.6, 0.026], cleats: [], tall: 4 };
}
/** A snekke: the wooden motor boat of the Oslofjord, pointed at both ends and varnished. */
export function snekke(): Model {
  const s = new Shape(), L = 7.2, h = hull(s, { len: L, beam: 2.4, free: 0.68, bow: 0.42, stern: 0.25, rake: 0.5, aft: 0.35, fine: 0.5, run: 0.45, transom: 0, flare: 0.82, deck: '#b98a52', n: 9, paint: [bottom('#4c2a20'), [() => 0.08, '#8f5526'], [(y) => y - 0.14, '#b5763a']] });
  cabin(s, both([[0.4, -1.9], [0.8, -1.1], [0.85, 0.4]]), 0.64, 1.35, '#9a5f2c', { y0: 0.88, y1: 1.16, w: 0.34, gap: 0.16 }, '#e7dcc0', 0.05); s.prism([[-0.75, 0.3], [0.75, 0.3], [0.75, 0.5], [-0.75, 0.5]], 1.4, 1.85, GLASS, null, 0.02);
  s.dye = 1; s.prism(both([[0.86, 0.5], [0.88, 1.6], [0.6, 2.7]]), 0.66, 1.28, '#fff', '#fff', 0.22); s.dye = 0; s.bar([0, 0.9, 3.3], [0, 2, 3.65], 0.018, WHITE, 0.018, 3); flag(s, 0, 1.5, 3.5, 0.42); fenders(s, h);
  return { shape: s, lines: new Lines(), len: L, beam: 2.7, roll: [2.2, 0.035], cleats: [], tall: 2 };
}
/** An open boat with an outboard motor. */
export function skiff(): Model {
  const s = new Shape(), L = 5.6, h = hull(s, { len: L, beam: 2.1, free: 0.62, bow: 0.28, stern: 0, rake: 0.8, fine: 0.5, run: 0.1, transom: 0.92, flare: 0.8, deck: '#c9c6bc', bulwark: 0.32, inner: '#e6e4dc', cap: '#d0cdc4', n: 8, paint: [bottom('#f0efea'), [(y) => y - 0.3, '#f0efea']] });
  s.dye = 1; for (const k of [1, -1] as const) for (let i = 0; i < 7; i++) { const a = h.rail(0.05 + i * 0.13, k, -0.02, -0.04), b = h.rail(0.05 + (i + 1) * 0.13, k, -0.02, -0.04); s.bar(a, b, 0.055, '#fff', 0.055, 4); } s.dye = 0;
  s.box(-0.28, 0.3, -0.3, 0.28, 1, 0.1, '#e6e4dc'); s.prism([[-0.4, -0.45], [0.4, -0.45], [0.34, -0.35], [-0.34, -0.35]], 1, 1.35, GLASS, null); s.box(-0.35, 0.3, 0.7, 0.35, 0.72, 1.15, '#4a5560', '#5a6570'); s.box(-0.8, 0.3, 1.9, 0.8, 0.6, 2.3, '#e6e4dc', '#4a5560');
  s.box(-0.2, 0.55, 2.8, 0.2, 1.15, 3.2, '#1b1d20'); s.box(-0.07, -0.4, 2.9, 0.07, 0.55, 3.1, '#2b2e32');
  return { shape: s, lines: new Lines(), len: L + 0.5, beam: 2.4, roll: [1.9, 0.04], cleats: [], tall: 1.4 };
}
