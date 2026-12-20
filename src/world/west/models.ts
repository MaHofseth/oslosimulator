import type { ChunkData, NetworkData } from '../../map';
import { BESIDE } from './beside';
import type { Brush, P, Spot } from './brush';
import { at, facing, middle, on, ring, rounded, side, sides } from './brush';

/**
 * What one knows line 13 by west of Solli, and the map alone cannot say: the embassies and villas along Drammensveien, the Thune works, the towers
 * of Skøyen and its railway on the bank, the old factory at Hoff, the corner house at Furulund and the station of Lilleaker. Outlines are the
 * map's and heights Kartverket's (tools/west.json); shapes and colours follow photographs, simplified. They are made in the worker, with the houses
 * of their square, and stand in LANDMARKS as `ws-<way>`.
 */
export type House = ChunkData['buildings'][number];
export interface Model { /** Ways of the map that it stands for. */ ways?: readonly number[]; /** Where it stands, if it is none of them. */ at?: Spot; make(b: Brush, p: P[], houses: House[]): void }

const flat = (p: readonly P[]): number[] => p.flatMap((q) => [q.x, q.y]);
const house = (p: readonly P[] | readonly Spot[], o: Partial<House> & { h: number }): House => ({ p: Array.isArray(p[0]) ? (p as readonly Spot[]).flat() : flat(p as readonly P[]), o: [], k: 0, g: 1, ...o });
const SLATE = '#5d6166', WHITE = '#efede7';

export const MODELS: readonly Model[] = [
  { // The French embassy, a white villa with a small dome over its middle, columns under the balcony, and a flag in the garden.
    ways: [134281403], make(b, p, houses) {
      const { y } = b.foot(p), s = facing(p, -1237, 596), m = s.long / 2, G = '#868b90';
      houses.push(house(p, { h: 9.4, f: 4, c: '#f1efe9', r: 3, rc: G }));
      const c = on(s, m, 0, -2.4), drum = Array.from({ length: 10 }, (_, i): Spot => [c[0] + Math.cos(i * 0.6283) * 2, c[2] + Math.sin(i * 0.6283) * 2]), d = ring(drum);
      b.wrap(d, y + 9.4, y + 12.6, 1, 4, '#f1efe9'); let r = 1; for (const [k, up] of [[0.82, 0.9], [0.45, 1.55], [0.08, 1.8]]) { const on2 = (q: P, f: number, h: number): [number, number, number] => [c[0] + (q.x - c[0]) * f * 1.1, y + 12.6 + h, c[2] + (q.y - c[2]) * f * 1.1], low = r === 1 ? 0 : r === 0.82 ? 0.9 : 1.55; for (const q of sides(d)) b.out.quad(on2(q.a, r, low), on2(q.b, r, low), on2(q.b, k, up), on2(q.a, k, up), [58, 64, 68], 4); r = k; }
      for (const t of [-3.3, -1.1, 1.1, 3.3]) { const [x, , z] = on(s, m + t, 0, 2); b.post(x, y - 0.6, z, 0.24, 4.5, WHITE); }
      b.bar(s, m - 4, m + 4, y + 3.9, y + 4.3, 2.4, WHITE); b.bar(s, m - 4, m + 4, y + 4.3, y + 5.2, 2.4, WHITE, 2.25); b.pediment(s, m - 3.4, m + 3.4, y + 9.5, 1.7, 3, '#f1efe9', G);
      const [x, , z] = on(s, m + 9, 0, 7), f = b.ground(x, z); b.post(x, f - 0.5, z, 0.07, 11, WHITE, 6);
      ['#2b3f86', '#f3f2ee', '#c0343a'].forEach((css, i) => { const q = side(at(x + s.ux * i * 0.8, z + s.uz * i * 0.8), at(x + s.ux * (i + 1) * 0.8, z + s.uz * (i + 1) * 0.8)); b.flat(q, 0, 0.8, f + 8.6, f + 10.2, css); b.out.quad(on(q, 0.8, f + 8.6), on(q, 0, f + 8.6), on(q, 0, f + 10.2), on(q, 0.8, f + 10.2), [200, 200, 200], 3); });
    },
  },
  { // Videnskapsakademiet: pale yellow with trim of grey stone, a gable over the arched window in the middle, behind its dark hedge.
    ways: [134571499], make(b, p, houses) {
      const { y } = b.foot(p), s = facing(p, -1326, 553), G = '#a9a59b';
      houses.push(house(p, { h: 9.8, f: 4, c: '#ecdfae', r: 2.4, rc: '#83878b' }));
      b.pediment(s, -2.6, s.long + 2.6, y + 9.9, 2.3, 5, '#ecdfae', '#83878b', 0.3); for (const t of [-2.6, s.long + 2.2]) b.bar(s, t, t + 0.4, y, y + 9.9, 0.32, G);
      b.bar(s, -2.6, s.long + 2.6, y + 9.6, y + 10, 0.4, G); b.glass(s, s.long / 2 - 1.1, s.long / 2 + 1.1, y + 4.6, y + 8.4, 2, 1, '#ffffff', 0.12); b.bar(s, s.long / 2 - 1.7, s.long / 2 + 1.7, y - 0.5, y + 3.6, 0.5, G);
    },
  },
  { // Drammensveien 83, so close that the trams nearly touch it: a wooden villa in the Swiss style, dark red with cream window frames.
    ways: [134268351], make(b, _, houses) {
      const RED = '#6d4238', back: Spot[] = [[-1448.1, 439.4], [-1431.4, 430.2], [-1428.2, 435.9], [-1444.9, 445.3]], front: Spot[] = [[-1441.6, 443.6], [-1430.4, 437], [-1425.2, 447.2], [-1436.3, 453.3]], s = facing(ring(front), -1438, 458), { y } = b.foot(ring(front)), m = s.long / 2;
      houses.push(house(back, { h: 6, f: 5, c: RED, r: 3, rs: 1, rc: '#77797b' }), house(front, { h: 6, f: 5, c: RED, r: 3.6, rs: 1, rc: '#77797b' }));
      b.bar(s, m - 2.6, m + 2.6, y + 3, y + 3.25, 1.3, '#e8dcbc'); b.bar(s, m - 2.6, m + 2.6, y + 3.25, y + 4.1, 1.3, '#e8dcbc', 1.2); for (const t of [-2.4, 2.4]) b.bar(s, m + t - 0.08, m + t + 0.08, y - 0.5, y + 5.4, 1.28, '#e8dcbc', 1.12);
    },
  },
  { // Aschehoug's villa at Nobels gate: bright red with white trim and a square tower.
    ways: [131598988], make(b, p, houses) {
      const RED = '#b4493a', s = facing(p, -1668, 89), [x, z] = [-1652.4, 49.4], t: Spot[] = [[x - 2.6, z - 2], [x + 2, z - 2.8], [x + 2.8, z + 1.8], [x - 1.8, z + 2.6]], { y } = b.foot(p);
      houses.push(house(p, { h: 7.8, f: 4, c: RED, r: 3.6, rc: '#6a5f57' }), house(t, { h: 12.6, f: 4, c: RED }));
      b.spire(ring(t), y + 12.6, 1.9, '#6a5f57', 0.7); b.pediment(s, s.long / 2 - 2.6, s.long / 2 + 2.6, y + 7.6, 2.4, 4, WHITE, '#6a5f57');
    },
  },
  { // The Thune works, red brick with stepped gables to the street and a strip of glass along the roof.
    ways: [133756719], make(b, p, houses) {
      const BRICK = '#8a5040', { y } = b.foot(p), l = sides(p).filter((s) => s.nz < -0.4 && s.long > 15).sort((u, v) => v.long - u.long), [main, end] = l;
      houses.push(house(p, { h: 7.9, k: 1, f: 3, c: BRICK, rc: '#6f7275' })); if (!main) return;
      const steps: [number, number][] = [[6.4, 1.2], [4.8, 2.4], [3.2, 3.6], [1.5, 4.6]];
      for (const [s, t] of [[main, main.long * 0.2], [main, main.long * 0.8], ...(end ? [[end, end.long / 2] as const] : [])] as const) { b.gable(s, t, y + 7.6, steps, BRICK, '#b7aea0'); b.glass(s, t - 1.4, t + 1.4, y + 8.4, y + 10.6, 3, 1, '#ffffff', 0.16); }
      b.word('THUNE', main, main.long / 2, y + 7.2, 1.5, WHITE, 0.45); b.bar(main, main.long / 2 - 4.6, main.long / 2 + 4.6, y + 7, y + 8.9, 0.3, '#33383a');
      for (let t = 3; t < main.long - 4; t += 7.6) b.out.quad(on(main, t, y + 2.9, 1.1), on(main, t + 3.2, y + 2.9, 1.1), on(main, t + 3.2, y + 3.6, 0.05), on(main, t, y + 3.6, 0.05), [26, 78, 48], 3);
    },
  },
  { // Drammensveien 126: a tower of white stone with slots for windows, and a long part in a light frame with fins like brick over it.
    ways: [1044306346, 1044306347], make(b, p) {
      const { y, low } = b.foot(p), tower = Math.abs(sides(p)[0].long - sides(p)[1].long) < 4, top = y + (tower ? 35.4 : 25), css = tower ? '#e7e4db' : '#a4604a', n = tower ? 7 : 1;
      b.bare(p, low - 1, top, tower ? css : '#d9d3c5'); b.lid(p, top - 0.4, '#8b8a86');
      for (const s of sides(p)) if (tower) for (let i = 0; i < n; i++) { const w = s.long / n, t = (i + 0.5) * w; b.glass(s, t - 0.62, t + 0.62, y + (i % 2 ? 4.4 : 0.4), top - 2.2, 1, 9); }
        else {
          b.glass(s, 0.8, s.long - 0.8, y + 0.4, y + 7.4, Math.round(s.long / 3), 2); for (let t = 0.4; t < s.long; t += 6) b.bar(s, t - 0.35, t + 0.35, y - 0.5, y + 7.8, 0.4, '#d9d3c5');
          b.glass(s, 0.4, s.long - 0.4, y + 8.4, top - 1, Math.round(s.long / 2.6), 5); for (let t = 0.3; t <= s.long - 0.2; t += 1.3) b.bar(s, t - 0.16, t + 0.16, y + 8, top, 0.42, css); b.bar(s, 0, s.long, y + 7.6, y + 8.2, 0.5, '#d9d3c5');
        }
    },
  },
  { // Skøyen Atrium, white, with a round hall of blue glass at the corner.
    ways: [1021631311], make(b, p) {
      const { y, low } = b.foot(p), top = y + 19.5, round = (s: { a: P; b: P }): boolean => s.a.x > -2378.5 && s.b.x > -2378.5 && s.a.y < -417 && s.b.y < -417;
      for (const s of sides(p)) if (round(s)) { b.flat(s, 0, s.long, low - 1, top + 1.2, '#3c5f7c'); b.glass(s, 0, s.long, y + 0.3, top + 0.6, Math.max(1, Math.round(s.long / 1.6)), 6, '#9cc4e6'); }
      b.bare(p, low - 1, y + 0.3, '#b9b6ae'); b.wrap(p, y + 0.3, y + 4.2, 1, 2, '#c9c6bd', (s) => !round(s)); b.wrap(p, y + 4.2, top, 5, 2, '#eae8e2', (s) => !round(s)); b.lid(p, top, '#9a9994');
      b.slab(rounded(ring(sides(p).filter(round).map((s): Spot => [s.a.x, s.a.y])), 1), top + 1.2, top + 1.7, 0.8, '#e4e3de');
    },
  },
  { // The foot of the new quarter at Skøyen: five floors in light bands that go round every corner.
    ways: [1021631372], make(b, p) { banded(b, p, 21.5, 5, 0.8, '#e6dfcf'); },
  },
  { // The tower of Skøyen: sixty-five metres, sixteen floors, the same bands.
    ways: [881429738], make(b, p) { banded(b, rounded(p, 6), 64.5, 17, 1, '#e9e3d6'); },
  },
  { // Hoffsveien 1D, glass and steel under a thin white roof that goes far out over its walls, and a blank white slab beside the rails.
    ways: [88600724], make(b, p) {
      const { y, low } = b.foot(p), top = y + 23.7, s = facing(p, -2893, -697); b.bare(p, low - 1, y + 0.3, '#8f9294'); b.wrap(p, y + 0.3, top, 7, 2, '#c3cbd0'); b.slab(p, top, top + 0.7, 1.9, '#f1f0ec');
      b.bar(s, s.long - 7, s.long, low - 1, top + 2, 0.7, '#eeedea', -2);
    },
  },
  { // Harbitzalléen 1 at the crossing: yellow, with steep gables red with ivy, and the tall white chimney behind it.
    ways: [88600736], make(b, _, houses) {
      const body: Spot[] = [[-2980.7, -702.9], [-2968.4, -669.7], [-2954.4, -674.9], [-2966.8, -707.6]], q = ring(body), { y } = b.foot(q), s = facing(q, -2985, -732);
      houses.push(house(body, { h: 7.4, f: 1, c: '#ddc488', r: 6.6, rs: 1, rc: '#5b4a44' }));
      for (const [t0, t1, y1, css] of [[0, 1.5, 7.3, '#8e3a30'], [1.5, 2.4, 4.6, '#7f3029'], [4.6, 5.8, 3.4, '#8e3a30'], [s.long - 4.2, s.long - 2.6, 5.2, '#7f3029'], [s.long - 2.6, s.long, 7.3, '#8e3a30']] as const) b.flat(s, t0, t1, y - 0.5, y + y1, css, 0.14);
      for (const t of [0.36, 0.64]) b.glass(s, s.long * t - 0.6, s.long * t + 0.6, y + 8, y + 9.6, 1, 1, '#ffffff', 0.12); b.glass(s, s.long / 2 - 0.5, s.long / 2 + 0.5, y + 10.6, y + 11.8, 1, 1, '#ffffff', 0.12);
      const [x, z] = [-2977.5, -708.5], g = b.ground(x, z); b.post(x, g - 1, z, 1.15, 20, '#eceae5', 14); b.post(x, g + 19, z, 0.98, 27, '#eceae5', 14); b.post(x, g + 45, z, 1.1, 0.8, '#8d8a85', 14);
    },
  },
  { // Chimneys of yellow brick on the old factory at Hoff.
    at: [-2880, -728], make(b) { for (const [x, z] of [[-2862, -727], [-2875, -732], [-2889, -726.5], [-2912, -727]]) { const g = b.ground(x, z), w = { ux: 1, uz: -0.09 }; b.box(x, g + 8, z, w, 1.3, 6.2, 1.3, '#c2a36c'); b.box(x, g + 14.2, z, w, 1.6, 0.4, 1.6, '#a98d5c'); } },
  },
  { // A small transformer at Hoffselva, painted all over.
    ways: [1247599237], make(b, p) {
      const { y, low } = b.foot(p); sides(p).forEach((s, i) => { b.flat(s, 0, s.long, low - 0.5, y + 3.2, ['#d889a8', '#3f9fae', '#e0b04a', '#4a6fb0'][i % 4]); const L = s.long; for (const [a, c, d, e, css] of [[0, 0.5, 0, 0.55, '#37909f'], [0.3, 0.9, 0.35, 0.95, '#e3a9bf'], [0.62, 1, 0, 0.4, '#31558f'], [0.1, 0.35, 0.6, 0.9, '#efe3c2']] as const) b.flat(s, a * L, c * L, y + 3.1 * d, y + 3.1 * e, css, 0.03 + i * 0.002); });
      b.slab(p, y + 3.2, y + 3.4, 0.15, '#6a6d6f');
    },
  },
  { // Furulund: Bestumveien 62, grey-green, with shops under its flats, balconies, and a round corner one floor higher.
    ways: [151380010], make(b, p) {
      const GREEN = '#98a194', { y, low } = b.foot(p), top = y + 10.2, tower = ring([[-4370.8, -112.1], [-4365, -118.4], [-4362.1, -116.6], [-4360.5, -116.4], [-4358.1, -116.5], [-4355.3, -117.8], [-4351.5, -123.2], [-4362, -131], [-4374.9, -115.9]]);
      b.bare(p, low - 1, y, '#37332f'); for (const s of sides(p)) if (s.long > 5) { b.flat(s, 0, s.long, y, y + 3.6, '#37332f'); b.glass(s, 0.4, s.long - 0.4, y + 0.5, y + 2.7, Math.max(1, Math.round(s.long / 2.2)), 1); b.bar(s, 0.2, s.long - 0.2, y + 2.8, y + 3.4, 0.14, '#a3392f'); } else b.flat(s, 0, s.long, y, y + 3.6, '#37332f');
      b.wrap(p, y + 3.6, top, 2, 1, GREEN); b.lid(p, top, '#77797a'); b.wrap(tower, top - 0.2, y + 13.4, 1, 1, GREEN); b.slab(tower, y + 13.4, y + 13.7, 0.5, '#d7d9d2'); b.slab(p, top, top + 0.25, 0.35, '#d7d9d2');
      for (const s of sides(p)) if (s.long > 11) for (let t = 2.5; t < s.long - 3; t += 6.4) for (const h of [3.8, 7]) { b.bar(s, t, t + 3, y + h - 0.15, y + h, 1.2, '#d7d9d2'); b.bar(s, t, t + 3, y + h, y + h + 0.95, 1.2, '#cfd4cb', 1.13); }
    },
  },
  { // The station of Lilleaker: long and low, of brick, with a curved gable in its higher middle.
    ways: [150418148], make(b, p, houses) {
      const BRICK = '#82503f', { y } = b.foot(p), s = facing(p, -5212, -262), m = s.long * 0.5, mid = ring([[on(s, m - 5, 0)[0], on(s, m - 5, 0)[2]], [on(s, m + 5, 0)[0], on(s, m + 5, 0)[2]], [on(s, m + 5, 0, -11)[0], on(s, m + 5, 0, -11)[2]], [on(s, m - 5, 0, -11)[0], on(s, m - 5, 0, -11)[2]]]);
      houses.push(house(p, { h: 4.3, f: 1, c: BRICK, r: 2.1, rc: '#74787b' }), house(mid, { h: 7, f: 1, c: BRICK, r: 2.4, rs: 1, rc: '#74787b' }));
      b.gable(s, m, y + 6.4, [[5, 1.2], [4.1, 2], [3, 2.8], [1.8, 3.5], [0.8, 3.9]], BRICK, '#b9b2a4'); b.glass(s, m - 0.7, m + 0.7, y + 7.2, y + 8.9, 1, 1, '#ffffff', 0.16);
    },
  },
  { // Askeveien 2, above the rails just before Skøyen: flats in four steps up the slope, each with its terrace on the roof of the one below.
    ways: [134673441], make(_, __, houses) {
      const c = [-2552, -531.5], d = [-2516.6, -521.5], e = [-2507.5, -554.5], f = [-2542.3, -565.6], up = (t: number): [Spot, Spot] => [[d[0] + (e[0] - d[0]) * t, d[1] + (e[1] - d[1]) * t], [c[0] + (f[0] - c[0]) * t, c[1] + (f[1] - c[1]) * t]];
      for (let i = 0; i < 4; i++) { const [p, q] = up(i / 4), [r, s] = up((i + 1) / 4); houses.push(house([p, q, s, r], { h: i === 3 ? 7.2 : 6.4, f: 1, c: '#d8cbb0', b: [1, '#b59a78'] })); }
    },
  },
  // Corner towers of two of the villas at Skarpsno.
  ...([[-1590.5, 354, 4.6, 14.8, '#d9bfa9', SLATE], [-1571.5, 319, 4.2, 13.6, '#e6dba6', SLATE]] as const).map(([x, z, w, h, c, roof]): Model => ({ at: [x, z], make(b, _, houses) { const t: Spot[] = [[x - w / 2, z - w / 2], [x + w / 2, z - w / 2], [x + w / 2, z + w / 2], [x - w / 2, z + w / 2]]; houses.push(house(t, { h, f: 4, c })); b.spire(ring(t), b.foot(ring(t)).y + h, 2.2, roof, 0.5); } })),
  { at: [-2640, -385], make: bank(0) }, { at: [-2820, -470], make: bank(1) },
  ...BESIDE,
];

/** Floors in light bands with a long window in each, round every corner, over a ground floor of glass. */
function banded(b: Brush, p: P[], high: number, floors: number, over: number, css: string): void {
  const { y, low } = b.foot(p); b.bare(p, low - 1, y + 0.3, '#8d8a84'); b.wrap(p, y + 0.3, y + 4.5, 1, 2, '#5d6062'); b.wrap(p, y + 4.5, y + high, floors - 1, 2, css); b.lid(p, y + high, '#a5a29b');
  for (let k = 1; k <= floors; k++) { const t = y + (k < floors ? 4.5 + ((high - 4.5) * (k - 1)) / (floors - 1) : high); b.slab(p, t - 0.25, t + 0.45, 0.35 * over, css); }
}

/** The north side of the railway at Skøyen, and its south side, as they run on the bank over the streets: x, z and how high the bank is. */
const NORTH: readonly (readonly [number, number, number])[][] = [[[-2464, -289, 4.5], [-2533, -331, 5.7], [-2580, -357, 6.5], [-2628, -385, 7.1], [-2692, -421, 7.6]], [[-2743, -450, 7.6], [-2787, -474, 7.5], [-2842, -499, 7.5], [-2892, -515, 7.8]]];
const SOUTH: readonly (readonly [number, number, number])[][] = [[[-2472, -267, 4.5], [-2543, -302, 5.7], [-2591, -323, 6.5], [-2643, -348, 7.1], [-2708, -383, 7.6]], [[-2759, -411, 7.6], [-2777, -421, 7.5], [-2855, -464, 7.5], [-2900, -484, 7.8]]];
/** The railway at Skøyen: walls of concrete, masts and wires over four tracks, the bridge over the street, and the roofs of the platforms. */
function bank(part: 0 | 1): Model['make'] {
  return (b) => {
    const n = NORTH[part], s = SOUTH[part];
    const strip = (N: typeof n, S: typeof s, deck = false): void => { for (let i = 1; i < N.length; i++) {
      const [a, c, d, e] = [N[i - 1], N[i], S[Math.min(i, S.length - 1)], S[i - 1]], foot = (q: typeof a): number => (deck ? q[2] - 1.3 : Math.min(b.ground(q[0], q[1]), q[2]) - 1);
      for (const [u, v] of [[a, c], [d, e]]) b.out.quad([v[0], foot(v), v[1]], [u[0], foot(u), u[1]], [u[0], u[2] + 0.5, u[1]], [v[0], v[2] + 0.5, v[1]], deck ? [150, 152, 150] : [95, 92, 86], 3), b.out.quad([u[0], foot(u), u[1]], [v[0], foot(v), v[1]], [v[0], v[2] + 0.5, v[1]], [u[0], u[2] + 0.5, u[1]], [95, 92, 86], 3);
      b.out.quad([a[0], a[2], a[1]], [c[0], c[2], c[1]], [d[0], d[2], d[1]], [e[0], e[2], e[1]], [50, 43, 36], 3); b.out.quad([e[0], e[2], e[1]], [d[0], d[2], d[1]], [c[0], c[2], c[1]], [a[0], a[2], a[1]], [50, 43, 36], 3);
    } };
    strip(n, s); if (!part) strip([n.at(-1)!, NORTH[1][0]], [s.at(-1)!, SOUTH[1][0]], true);
    for (let i = 0; i < n.length; i++) { const [x, z, y] = n[i], [X, Z, Y] = s[Math.min(i, s.length - 1)], l = Math.hypot(X - x, Z - z), w = { ux: (X - x) / l, uz: (Z - z) / l }; for (const [u, v, t] of [[x, z, y], [X, Z, Y]]) b.post(u + (u === x ? w.ux : -w.ux), t, v + (u === x ? w.uz : -w.uz), 0.16, 8, '#6f7476', 6); b.box((x + X) / 2, y + 7.2, (z + Z) / 2, w, 0.25, 0.4, l - 2, '#6f7476'); }
    if (part) { const [a, c] = [n[0], n[2]], l = Math.hypot(c[0] - a[0], c[1] - a[1]), w = { ux: (c[0] - a[0]) / l, uz: (c[1] - a[1]) / l }; for (const o of [9, 20]) { const x = (a[0] + c[0]) / 2 - w.uz * o, z = (a[1] + c[1]) / 2 + w.ux * o; b.box(x, a[2] + 4, z, w, 5, 0.35, l * 0.8, '#d8d9d6'); for (let k = -3; k <= 3; k++) b.post(x + w.ux * k * l * 0.12, a[2], z + w.uz * k * l * 0.12, 0.14, 4, '#6f7476', 6); } }
  };
}

/** Models standing in one square: their outlines by the names the map has for them. */
export interface Standing { model: Model; p: P[]; x: number; z: number }
export function standing(net: NetworkData, models = MODELS, short = 'ws'): Standing[] {
  const places = new Map((net.landmarks ?? []).map((l) => [l.id, l]));
  return models.flatMap((model) => model.ways ? model.ways.flatMap((w) => { const l = places.get(`${short}-${w}`); if (!l) return []; const p = ring(l.p), m = middle(p); return [{ model, p, x: m.x, z: m.y }]; }) : [{ model, p: [], x: model.at![0], z: model.at![1] }]);
}
