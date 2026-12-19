import { face } from '../karljohan/kit';
import { noise, type Point } from '../../landmarks/builder';
import type { Height, Site } from './kit';
import { SIGN } from './textures';
import type { Course, Ground } from './line';

/**
 * Beside the track up the hillside: bare rock in some places, old retaining walls with a fence on top in others. Metres from
 * Oslo Hospital. That there is rock, such walls and such a fence is from photographs; where one gives way to the other is guessed.
 */
export const CLIFFS: readonly { from: number; to: number; high: number; wall?: boolean }[] = [
  { from: 168, to: 296, high: 2.2, wall: true }, { from: 296, to: 520, high: 3.4 }, { from: 520, to: 640, high: 2.4, wall: true }, { from: 640, to: 772, high: 3.1 }, { from: 772, to: 826, high: 2, wall: true },
  { from: 984, to: 1120, high: 2.5, wall: true }, { from: 1120, to: 1420, high: 4.1 }, { from: 1420, to: 1530, high: 2.3, wall: true }, { from: 1530, to: 1800, high: 4.4 }, { from: 1800, to: 1890, high: 2.2, wall: true }, { from: 1890, to: 2066, high: 3.2 },
];
/** How far from the middle of the nearest track the foot of the rock is. */
export const FOOT = 4;
/** Stretches of guard rail along the outer edge of the road, over the drop towards the fjord. */
export const RAILS: readonly [from: number, to: number][] = [[170, 832], [952, 1988]];

const ROCK = ['#8f8b86', '#87837d', '#9a948b', '#7d7b79'], FLOOR = ['#748f4c', '#6c8446', '#7b8a4e', '#66803f'];

/** One piece of the hillside on the left: what one sees of it from the line, and the slope behind up to the ground of the map. */
export function cliff(b: Site, line: Course, from: number, to: number, y: Height): void {
  const here = CLIFFS.find((c) => from >= c.from && from < c.to)!, n = Math.max(1, Math.round((to - from) / 2)), first = here.from, last = here.to;
  const next = CLIFFS.find((c) => c.from === last), before = CLIFFS.find((c) => c.to === first);
  const high = (s: number): number => {
    // Neighbouring pieces meet halfway; where there is none, the hillside runs out gently.
    const blend = (o: typeof here | undefined, d: number): number => (o && d < 5 ? ((o.high - here.high) / 2) * (1 - d / 5) : 0), run = Math.min(1, before ? 1 : (s - first) / 10, next ? 1 : (last - s) / 10);
    const h = here.high + blend(next, last - s) + blend(before, s - first);
    return Math.max(0.05, run * (here.wall || s === first || s === last ? h : h * (0.82 + 0.34 * noise(Math.floor(s / 7)) + 0.12 * Math.sin(s * 0.9))));
  };
  const at = (s: number, d: number, h: number): Point => { const [x, z] = line.left(s, d); return [x, line.at(s).y + h, -z]; }, ground = (s: number, d: number): number => { const [x, z] = line.left(s, d); return y(x, z) - line.at(s).y; };
  // Cross-sections of the face and of the slope above it.
  const ROWS = here.wall ? 1 : 6, REACH = [2.4, 6, 11, 17, 24, 31];
  const faceAt = (s: number, j: number): Point => {
    const h = high(s), t = j / ROWS;
    if (here.wall) return at(s, FOOT + t * h * 0.12, j ? h : -0.4);
    const block = noise(Math.floor(s / 3.4 + j * 0.6) + j * 17.3), ledge = noise(Math.floor(s / 5.5) * 3.1 + j * 7.7);
    return at(s, FOOT + 0.25 + t * h * 0.34 + (j === ROWS ? 0.5 : (block - 0.4) * 0.75 * Math.min(1, h / 2)), j ? h * Math.min(1, t + (j === ROWS ? 0 : (ledge - 0.5) * 0.2)) : -0.5);
  };
  const top = (s: number): number => FOOT + (here.wall ? high(s) * 0.12 + 0.42 : 0.75 + high(s) * 0.34);
  const shelf = (s: number, k: number): Point => {
    const h = high(s), d = top(s) + (k ? REACH[k - 1] : 0), g = k ? ground(s, d) : h;
    return at(s, d, k === 0 ? h : k === REACH.length ? Math.min(g, h) - 0.5 : Math.max(h + 0.05 * k + (noise(s * 0.7 + k * 5) - 0.45) * 0.2 * Math.min(1, h), g + 0.06));
  };
  for (let i = 0; i < n; i++) {
    const s0 = from + ((to - from) * i) / n, s1 = from + ((to - from) * (i + 1)) / n;
    // Seen from the track, the way out of town runs to the right, so s1 is on the right of s0... the face looks at the track.
    for (let j = 0; j < ROWS; j++) {
      const q = [faceAt(s0, j), faceAt(s1, j), faceAt(s1, j + 1), faceAt(s0, j + 1)] as const;
      if (here.wall) b.quad('brick', q[0], q[1], q[2], q[3], '#a39d92', [s0 / 4.4, 0, s1 / 4.4, (high(s0) + 0.4) / 4.4], 0.9 + 0.12 * noise(i));
      else b.rock.quad('top', q[0], q[1], q[2], q[3], ROCK[Math.floor(noise(Math.floor(s0 / 4) + j * 3.3) * 4)], [s0 / 4, j * 0.2, s1 / 4, j * 0.2 + 0.2], (0.78 + 0.07 * j) * (0.9 + 0.2 * noise(i * 2.7 + j)));
    }
    if (here.wall) { // coping stones
      const w = faceAt(s0, 1), e = faceAt(s1, 1), f = face([w[0], w[2]], [e[0], e[2]]), h0 = w[1], h1 = e[1], p = (x: number, h: number, o: number): Point => { const r = b.at(f, x, 0, o); return [r[0], h, r[2]]; };
      b.quad('stone', p(0, h0, 0.07), p(f.len, h1, 0.07), p(f.len, h1 + 0.16, 0.07), p(0, h0 + 0.16, 0.07), '#9b968c', [0, 0, 0.5, 0.04]); b.floor.quad('top', p(0, h0 + 0.16, 0.07), p(f.len, h1 + 0.16, 0.07), p(f.len, h1 + 0.16, -0.5), p(0, h0 + 0.16, -0.5), '#a5a096', [0, 0, 0.5, 0.1]);
      b.quad('decal', p(0, h0 + 0.16, -0.2), p(f.len, h1 + 0.16, -0.2), p(f.len, h1 + 1.4, -0.2), p(0, h0 + 1.4, -0.2), '#ffffff', [SIGN.wire[0] + (i % 2) * 0.125, SIGN.wire[1], SIGN.wire[0] + (i % 2) * 0.125 + 0.125, SIGN.wire[3]]);
      if (i % 2 === 0) { const q = p(0, h0, -0.2); b.rod(q, [q[0], h0 + 1.5, q[2]], 0.035, '#6f7577'); }
    }
    for (let k = 0; k < REACH.length; k++) b.floor.quad('top', shelf(s0, k), shelf(s1, k), shelf(s1, k + 1), shelf(s0, k + 1), FLOOR[Math.floor(noise(Math.floor(s0 / 9) * 1.7) * 4)], [s0 / 5, (k ? REACH[k - 1] : 0) / 5, s1 / 5, REACH[k] / 5], 0.94 + 0.1 * noise(i * 1.3 + k * 2.9));
    if (high(s0) > 1 && noise(s0 * 1.37) > (here.wall ? 0.72 : 0.5)) { const d = top(s0) + (here.wall ? 1.3 : 0.2) + noise(s0) * 2.2, [x, z] = line.left(s0, d), r = 0.55 + noise(s0 * 2.1) * 0.8; b.bush([x, line.at(s0).y + high(s0) - 0.12, -z], r, r * 1.25, ['#4f6b2f', '#5e7536', '#44602f'][i % 3], 6, 0.2); }
  }
  // The two ends are closed by the taper of `high`; the camera only needs to know of the front.
  for (let s = from; s < to - 1; s += 12) { const e = Math.min(to, s + 12), a = line.left(s, FOOT + 0.3), c = line.left(e, FOOT + 0.3), d = line.left(e, FOOT + 9), f = line.left(s, FOOT + 9), low = line.at(s).y; if (high((s + e) / 2) > 0.8) b.prism([[a[0], -a[1]], [c[0], -c[1]], [d[0], -d[1]], [f[0], -f[1]]], low - 1, Math.min(line.at(s).y, line.at(e).y) + Math.min(high(s), high(e)) * 0.95); }
}

/** Steel guard rail with posts along the outer edge of the road. Tells where it stands. */
export function guard(b: Site, line: Course, ground: Ground, from: number, to: number, y: Height): [x: number, z: number][] {
  const list: [number, number][] = []; let out = 0;
  for (let s = from; s <= to; s += 4) {
    // Outside everything that can be driven or walked on within 17 m, and never closer to it all of a sudden.
    let d = 7; for (let q = 3; q < 17; q += 0.5) if (ground.road(...line.right(s, q)) < 0.4) d = q + 0.5;
    out = out ? out + Math.max(-0.35, Math.min(0.35, d - out)) : d; if (out < d - 1.5) out = d;
    list.push(line.right(s, out));
  }
  list.forEach(([x, z], i) => {
    const h = y(x, z); b.box('stone', [x - 0.05, -z - 0.07, x + 0.05, -z + 0.07], h - 0.4, h + 0.7, '#8c9294', 1, false);
    if (!i || ground.road(x, z) < 0.15 || ground.road(...list[i - 1]) < 0.15) return;
    const [x0, z0] = list[i - 1], f = face([x0, -z0], [x, -z]), g0 = y(x0, z0), rows = [[0.42, 0.09], [0.5, 0.14], [0.575, 0.09], [0.65, 0.14], [0.73, 0.09]];
    for (let j = 1; j < rows.length; j++) { const [a, o] = rows[j - 1], [c, q] = rows[j], p = (t: number, e: number, w: number): Point => { const r = b.at(f, t, 0, w); return [r[0], (t ? h : g0) + e, r[2]]; };
      for (const side of [1, -1]) { const A = p(0, a, side * o), B = p(f.len, a, side * o), C = p(f.len, c, side * q), D = p(0, c, side * q); if (side > 0) b.quad('stone', A, B, C, D, '#a9aeb0', [0.3, 0.4, 0.3, 0.4], j % 2 ? 0.85 : 1.1); else b.quad('stone', B, A, D, C, '#a9aeb0', [0.3, 0.4, 0.3, 0.4], j % 2 ? 0.85 : 1.1); } }
  });
  return list;
}
