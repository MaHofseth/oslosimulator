/** Where lights and snowflakes hang on an SL79 as the Christmas tram. There is no photograph behind it: it is dressed like the SL18. */
import * as THREE from 'three';
import { beside, type Dress, type Sticker, type Strand } from '../christmas';
import { widthAt } from '../old/body';
import { NOSE, ROWS } from './nose';
import { HALF, LENGTH, SECTIONS } from './plan';

/** Over the white band and the blue edge of the roof, and round the ends above the display. */
const SIDE = [3.02, 3.32] as const, BROW = [3.235, 3.325] as const, ROUND = 1.02;
const wide = (y: number) => HALF * widthAt(ROWS, y), z = (section: number, d: number) => d - SECTIONS[section].centre;
/** The number above the first door, and the one on the left. */
const SIGNS = [{ s: 1, from: 2.08, to: 3.12 }, { s: -1, from: 12.48, to: 13.52 }];
/** [metres round the cab from the middle, height, size, kind, turn]. Below the bumper there is only the skirt at the corners to put any on. */
const ON_END: [number, number, number, number, number][] = [
  [0.42, 1.4, 0.17, 0, 0.2], [0.14, 1.36, 0.1, 2, 0], [0.97, 0.58, 0.18, 0, 0.1], [-0.97, 0.58, 0.18, 1, 0.3], [-0.9, 1.36, 0.16, 1, 0.1], [-1.35, 1.36, 0.28, 0, 0.3], [-1.9, 1.3, 0.16, 2, 0.1], [-2.2, 1.46, 0.2, 1, 0.2],
];
/** The same along the sides: [side, distance from the nose, height, size, kind]. */
const ON_SIDE: [number, number, number, number, number][] = [
  [1, 2.6, 1.32, 0.3, 0], [1, 3.05, 1.46, 0.15, 2], [1, 3.4, 1.26, 0.18, 1], [1, 5.2, 1.36, 0.28, 0], [1, 8.6, 1.36, 0.28, 1], [1, 9.3, 1.28, 0.16, 2], [-1, 3.1, 1.36, 0.28, 1], [-1, 3.7, 1.26, 0.15, 2], [-1, 5.0, 1.34, 0.3, 0], [-1, 8.4, 1.36, 0.28, 0], [-1, 9.1, 1.28, 0.16, 2],
  [1, 12.6, 1.36, 0.28, 0], [1, 13.3, 1.28, 0.16, 2], [1, 17.2, 1.36, 0.28, 1], [1, 19.2, 1.32, 0.3, 0], [-1, 12.8, 1.36, 0.28, 0], [-1, 15.2, 1.32, 0.28, 1], [-1, 18.2, 1.36, 0.3, 0], [-1, 19, 1.28, 0.16, 2],
];

export function sl79Dress(): Dress {
  const strands: Strand[] = [], stickers: Sticker[] = [];
  for (const s of [1, -1]) for (const [section, from, to] of [[0, 2.25, 10.6], [1, 11.6, LENGTH - 2.25]] as const) {
    const sign = SIGNS.find((q) => q.s === s && q.from > from - 0.5 && q.to < to), place: Strand['place'] = (d, y, out) => beside(wide, s, y, out, z(section, d));
    // Above the number there is only room on the edge of the roof.
    if (!sign) strands.push({ section, from, to, low: SIDE[0], high: SIDE[1], place });
    else strands.push(...[[from, sign.from, SIDE[0]], [Math.max(from, sign.from), sign.to, 3.16], [sign.to, to, SIDE[0]]].filter(([a, b]) => b > a).map(([a, b, low]) => ({ section, from: a, to: b, low, high: SIDE[1], place })));
  }
  const end = NOSE.reach.at(-1)!;
  for (const tail of [false, true]) {
    const on = (p: THREE.Vector3): THREE.Vector3 => (tail ? p.set(-p.x, p.y, LENGTH - p.z) : p), section = tail ? 1 : 0;
    const place: Strand['place'] = (s, y, out) => { const p = on(NOSE.skin(s || 1e-6, y, out)); p.z = z(section, p.z); return p; };
    strands.push({ section, from: -ROUND, to: ROUND, low: BROW[0], high: BROW[1], place }, { section, from: -end, to: -ROUND, low: SIDE[0], high: SIDE[1], place }, { section, from: ROUND, to: tail ? end : NOSE.round(SIGNS[0].from - 0.03), low: SIDE[0], high: SIDE[1], place });
    for (const [s, y, size, kind, turn] of ON_END) if (!tail || Math.abs(s) > 0.95 || y < 0.7) stickers.push({ section, size, kind, turn, at: (u, v) => on(NOSE.skin(s - u, y + v, 0.014)) });
  }
  for (const [s, d, y, size, kind] of ON_SIDE) stickers.push({ section: d > 11 ? 1 : 0, size, kind, turn: 0.2, at: (u, v) => new THREE.Vector3(s * (wide(y + v) + 0.008), y + v, d - s * u) });
  return { strands, stickers };
}
