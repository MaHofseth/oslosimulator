import { face } from '../karljohan/kit';
import { noise, type Point } from '../../landmarks/builder';
import type { Height, Site } from './kit';
import { SIGN } from './textures';
import type { Course, Ground } from './line';

import { aloft } from '../saeter/plan';

export type Fence = 'hedge' | 'picket' | 'boards' | 'wire';
/** The edge of one garden along the line. `d` is metres from the nearest track. */
export interface Plot { side: 'left' | 'right'; from: number; to: number; d: number; kind: Fence; tone: number }

/** Along the gardens of Nordstrand, from Sportsplassen on. Metres from Oslo Hospital. */
export const GARDENS = { from: 2480, to: 6420 } as const;
const OFF = 3.9, KINDS: readonly Fence[] = ['hedge', 'hedge', 'picket', 'hedge', 'boards', 'hedge', 'wire', 'picket', 'hedge', 'hedge'];

/**
 * Hedges and fences between the track and the gardens behind it, wherever the map has room for them. That there are hedges and
 * fences of these sorts is from photographs; which garden has which is made up.
 */
export function plots(line: Course, ground: Ground, first: number = GARDENS.from, last: number = GARDENS.to): Plot[] {
  const out: Plot[] = [];
  for (const side of ['left', 'right'] as const) {
    const free = (s: number): boolean => {
      const [x, z] = line[side](s, OFF), [u, w] = line[side](s, OFF + 16);
      return ground.rail(x, z) > 3.3 && ground.road(x, z) > 0.7 && ground.house(x, z) > 0.8 && ground.stop(x, z) > 9 && ground.signal(x, z) > 9 && ground.lived(u, w, 26);
    };
    let start = -1;
    for (let s = first; s <= last; s += 2) {
      const ok = s < last && free(s), n = (start < 0 ? s : start) + (side === 'left' ? 0 : 0.5), size = 18 + noise(n * 1.31) * 20;
      if (ok && start < 0) start = s;
      if (start >= 0 && (!ok || s - start >= size)) {
        const to = ok ? s : s - 2;
        if (to - start >= 11) out.push({ side, from: start, to: to - 1, d: OFF, kind: KINDS[Math.floor(noise(n * 2.77) * KINDS.length)], tone: noise(n * 5.3) });
        start = ok ? s : -1;
      }
    }
  }
  return out;
}

/** Whether the map has a hedge or a fence that was measured where this one would be. */
export function known(line: Course, ground: Ground, p: Plot): boolean {
  if ([0, 0.25, 0.5, 0.75, 1].some((t) => aloft(...line[p.side](p.from + (p.to - p.from) * t, p.d)))) return true; // up on the viaduct at Sæter
  return [0.1, 0.3, 0.5, 0.7, 0.9].filter((t) => ground.hedge(...line[p.side](p.from + (p.to - p.from) * t, p.d)) < 6.5).length > 1;
}

const GREEN = ['#5d7d38', '#6b873e', '#4f7039', '#768a45'], WOOD = ['#7c4a34', '#8d8a80', '#5c4a3c', '#b9b2a0'], WHITE = ['#ffffff', '#f0ece0', '#d9cdb4', '#ffffff'];

export function fence(b: Site, line: Course, p: Plot, y: Height): void {
  const pick = (a: readonly string[]): string => a[Math.floor(p.tone * 0.999 * a.length)], n = Math.max(2, Math.round((p.to - p.from) / 2)), at = (s: number): [number, number, number] => { const [x, z] = line[p.side](s, p.d); return [x, y(x, z), -z]; };
  const spots = Array.from({ length: n + 1 }, (_, i) => at(p.from + ((p.to - p.from) * i) / n));
  if (p.kind === 'hedge') { b.hedge(spots, 1.1 + p.tone * 0.65, 0.8 + p.tone * 0.3, pick(GREEN)); return; }
  const high = p.kind === 'picket' ? 0.95 : p.kind === 'boards' ? 1.45 : 1.15;
  for (let i = 0; i < n; i++) {
    const [a, c] = [spots[i], spots[i + 1]], f = face([a[0], a[2]], [c[0], c[2]]), g = (x: number, h: number, o = 0): Point => { const q = b.at(f, x, 0, o); return [q[0], a[1] + (c[1] - a[1]) * (x / f.len) + h, q[2]]; };
    if (p.kind === 'boards') {
      const css = pick(WOOD), uv = [i * 0.45, 0, i * 0.45 + 0.45, 0.33] as const;
      b.quad('yellow', g(0, 0.06, 0.04), g(f.len, 0.06, 0.04), g(f.len, high, 0.04), g(0, high, 0.04), css, uv); b.quad('yellow', g(f.len, 0.06, -0.04), g(0, 0.06, -0.04), g(0, high, -0.04), g(f.len, high, -0.04), css, uv, 0.95);
      b.quad('top', g(0, high + 0.02, 0.09), g(f.len, high + 0.02, 0.09), g(f.len, high + 0.02, -0.09), g(0, high + 0.02, -0.09), css, [0.3, 0.4, 0.3, 0.4]);
      for (const s of [1, -1]) b.quad('stone', g(s > 0 ? 0 : f.len, high - 0.04, s * 0.09), g(s > 0 ? f.len : 0, high - 0.04, s * 0.09), g(s > 0 ? f.len : 0, high + 0.02, s * 0.09), g(s > 0 ? 0 : f.len, high + 0.02, s * 0.09), css, [0.3, 0.4, 0.3, 0.4], 0.8);
    } else {
      const cell = SIGN[p.kind === 'wire' ? 'wire' : 'picket'], half = (cell[2] - cell[0]) * 0.77, u = cell[0] + (i % 2) * (cell[2] - cell[0] - half);
      b.quad('decal', g(0, 0.02), g(f.len, 0.02), g(f.len, high), g(0, high), p.kind === 'wire' ? '#ffffff' : pick(WHITE), [u, cell[1], u + half, cell[3]]);
    }
    const post = p.kind === 'wire' ? '#7c8284' : p.kind === 'boards' ? pick(WOOD) : pick(WHITE); b.rod([a[0], a[1] - 0.3, a[2]], [a[0], a[1] + high + (p.kind === 'boards' ? -0.1 : 0.05), a[2]], p.kind === 'wire' ? 0.03 : 0.05, post, 0.9);
  }
}
