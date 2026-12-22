import { rgb } from '../../mesh';
import type { Spot } from '../gronland/kit';
import { box, lathe, solid, tree, type Ground, type Kit } from './kit';
import { BED, BLOCKS, STREET, TORGGATA } from './plan';

/** Metres along TORGGATA at each of its points. */
const S = TORGGATA.reduce<number[]>((a, p, i) => [...a, i ? a[i - 1] + Math.hypot(p[0] - TORGGATA[i - 1][0], p[1] - TORGGATA[i - 1][1]) : 0], []);
export const LENGTH = S[S.length - 1];
/** The point s metres along Torggata and d to the side (positive to the south-east), and the way the street runs there. */
export function along(s: number, d = 0): { x: number; z: number; ux: number; uz: number } {
  let i = 0; while (i < S.length - 2 && S[i + 1] < s) i++;
  const [a, b] = [TORGGATA[i], TORGGATA[i + 1]], l = S[i + 1] - S[i], ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, t = s - S[i];
  return { x: a[0] + ux * t - uz * d, z: a[1] + uz * t + ux * d, ux, uz };
}
/** Metres along Torggata and to the side for a point, from the nearest piece of the line. */
export function place(x: number, z: number): [s: number, d: number] {
  let best: [number, number] = [0, 0], least = Infinity;
  for (let i = 0; i + 1 < TORGGATA.length; i++) {
    const [a, b] = [TORGGATA[i], TORGGATA[i + 1]], l = S[i + 1] - S[i], ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, t = Math.max(0, Math.min(l, (x - a[0]) * ux + (z - a[1]) * uz)), d = -(x - a[0]) * uz + (z - a[1]) * ux;
    const off = Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t); if (off < least - 1e-9) { least = off; best = [S[i] + t, d]; }
  }
  return best;
}

/** Paving of the street, block by block: slabs along the houses on either side, setts in the lane. Pieces are four-sided, so that drape() can cut them. */
export function paving(): { slabs: Spot[][]; setts: Spot[][] } {
  const slabs: Spot[][] = [], setts: Spot[][] = [], piece = (s0: number, s1: number, d0: number, d1: number): Spot[] => {
    const a = along(s0 + 0.01), b = along(s1 - 0.01), p = (q: typeof a, s: number, d: number): Spot => [q.x + q.ux * (s - 0) - q.uz * d, q.z + q.uz * s + q.ux * d];
    return [p(a, -0.3, d0), p(b, 0.3, d0), p(b, 0.3, d1), p(a, -0.3, d1)];
  };
  for (const [s0, s1] of BLOCKS) {
    // Cut where the line bends, so that every piece is straight.
    const cuts = [s0, ...S.filter((s) => s > s0 + 0.5 && s < s1 - 0.5), s1];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [a, b] = [cuts[i], cuts[i + 1]];
      slabs.push(piece(a, b, STREET.sides[0], STREET.lane[0]), piece(a, b, STREET.lane[1], STREET.sides[1]));
      setts.push(piece(a, b, STREET.lane[0], STREET.lane[1]));
    }
  }
  return { slabs, setts };
}

/** The beds of a block: from where to where along the street, leaving room at the ends of the block and between them. */
export function beds(): [number, number][] {
  const out: [number, number][] = [];
  for (const [s0, s1] of BLOCKS) { const n = Math.floor((s1 - s0 - 3 + BED.gap) / (BED.long + BED.gap)), spare = s1 - s0 - n * BED.long - (n - 1) * BED.gap; for (let i = 0; i < n; i++) { const a = s0 + spare / 2 + i * (BED.long + BED.gap); out.push([a, a + BED.long]); } }
  return out;
}

const KERB = rgb('#a19d95'), SOIL = rgb('#4b3d30'), /** Shades of the leaves' colour, which the weather sets. */ SHRUB = rgb('#ffffff', 0.72), SHRUB2 = rgb('#ffffff', 0.86), FLOWERS = rgb('#b9647e'), WOOD = rgb('#8a6444'), IRON = rgb('#2c3134');
/**
 * The long planted beds of Torggata, granite-edged and knee high, with shrubs and a tree in each where the map has no tree of its own,
 * and a wooden seat along the side towards the lane. `mapped` are the trees the map has here. Tells how many trees it planted.
 */
export function* plant(k: Kit, g: Ground, mapped: readonly Spot[]): Generator<void, number> {
  const [d0, d1] = STREET.beds, mid = (d0 + d1) / 2, wide = d1 - d0, H = 0.45, inBeds = mapped.map(([x, z]) => place(x, z)).filter(([, d]) => d > d0 - 0.8 && d < d1 + 0.8); let trees = 0;
  for (const [a, b] of beds()) {
    // Beds that bend with the street are made of straight pieces.
    const s = (a + b) / 2, { x, z, ux, uz } = along(s, mid), y = Math.max(g(...end(a, mid)), g(...end(b, mid)), g(x, z)), long = b - a;
    for (const [da, la] of [[d0 + 0.11, 0.22], [d1 - 0.11, 0.22]] as const) { const c = along(s, da); box(k.things, c.x, c.z, ux, uz, long, la, y - 0.4, y + H, KERB); }
    for (const e of [a + 0.11, b - 0.11]) { const c = along(e, mid); box(k.things, c.x, c.z, ux, uz, 0.22, wide - 0.44, y - 0.4, y + H, KERB); }
    box(k.things, x, z, ux, uz, long - 0.44, wide - 0.44, y - 0.4, y + H - 0.08, SOIL);
    // Shrubs in clumps, and a few flowers.
    for (let i = 0; i < 6; i++) {
      const c = along(a + 0.9 + i * ((long - 1.8) / 5), mid + (i % 2 ? 0.18 : -0.18)), h = 0.4 + ((i * 7 + Math.round(a)) % 3) * 0.13, r = 0.55 + ((i * 3 + Math.round(a)) % 2) * 0.12, top = y + H - 0.08;
      lathe(k.crowns, c.x, c.z, [[r * 0.8, top], [r, top + h * 0.35], [r * 0.75, top + h * 0.8], [0, top + h]], i % 2 ? SHRUB : SHRUB2, 6, i);
      if (i === 2) lathe(k.things, c.x + ux * 0.6, c.z + uz * 0.6, [[0.3, top], [0.32, top + 0.25], [0, top + 0.32]], FLOWERS, 5);
    }
    // The seat on the edge towards the lane, on iron brackets.
    const seat = along(s, d1 + 0.1); box(k.things, seat.x, seat.z, ux, uz, long * 0.55, 0.52, y + H, y + H + 0.06, WOOD);
    for (const f of [-0.4, 0, 0.4]) { const q = along(s + f * long * 0.55, d1 + 0.25); box(k.things, q.x, q.z, ux, uz, 0.06, 0.3, y - 0.05, y + H, IRON); }
    solid(k.hard, x, z, ux, uz, long, wide, y - 0.4, y + H + 0.5);
    // A tree in the middle, unless the map has one in the bed already.
    const has = inBeds.some(([ps]) => ps > a - 0.5 && ps < b + 0.5);
    if (!has) { const t = along(s, mid); tree(k, t.x, t.z, y + H - 0.1, 0.7 + ((Math.round(s) * 13) % 5) * 0.04); trees++; }
    yield;
  }
  return trees;
}
/** Street lamps in every other gap between the beds: a slim grey post and a lantern under a flat hat, lit at night. Tells how many. */
export function lamps(k: Kit, g: Ground): number {
  const list = beds(), mid = (STREET.beds[0] + STREET.beds[1]) / 2; let n = 0;
  for (let i = 0; i + 1 < list.length; i += 2) {
    const s = (list[i][1] + list[i + 1][0]) / 2; if (list[i + 1][0] - list[i][1] > BED.gap + 0.1) continue; // only between beds of the same block
    const { x, z } = along(s, mid), y = g(x, z);
    lathe(k.things, x, z, [[0.16, y], [0.12, y + 0.4], [0.07, y + 0.5], [0.06, y + 5.2], [0, y + 5.25]], POLE, 6);
    lathe(k.glass, x, z, [[0.12, y + 4.55], [0.2, y + 5.05], [0, y + 5.06]], LAMP, 6);
    lathe(k.things, x, z, [[0.36, y + 5.05], [0.34, y + 5.12], [0, y + 5.3]], POLE, 8);
    solid(k.hard, x, z, 1, 0, 0.3, 0.3, y, y + 3); n++;
  }
  return n;
}
const POLE = rgb('#4d5458'), LAMP = rgb('#f6ead0');
const end = (s: number, d: number): [number, number] => { const q = along(s, d); return [q.x, q.z]; };

/** Where people walk along Torggata: up the pavement on one side of each block and down the other. */
export function streetRounds(): Spot[][] {
  return BLOCKS.map(([s0, s1]) => {
    const out: Spot[] = [], n = Math.max(2, Math.ceil((s1 - s0) / 8));
    for (let i = 0; i <= n; i++) out.push(end(s0 + 1 + ((s1 - s0 - 2) * i) / n, (STREET.sides[0] + STREET.beds[0]) / 2 - 0.4));
    for (let i = n; i >= 0; i--) out.push(end(s0 + 1 + ((s1 - s0 - 2) * i) / n, (STREET.lane[1] + STREET.sides[1]) / 2));
    return out;
  });
}
