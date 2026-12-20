/**
 * The underground above ground: tracks with a third rail, and platforms. A track is a `Deck` (decks.ts) whose line runs between its rails at
 * their height; it need not be one of those in DECKS. Shapes can go into the `Works` of decks/model.ts, so they take its materials.
 */
import type { Weather } from '../../sim/tram';
import { Deck, out, type Spot3, type Station } from '../decks';
import { rgb, type Mesher, type RGB, type Vec } from '../mesh';

/** Where the shapes go: the `Works` of a part of town, or meshers of one's own, as the stones of the ballast get white in snow (`powder`). */
export interface Into { stone: Mesher; steel: Mesher; paint: Mesher }

/** Colours here are multiplied by those of the weather. */
const BALLAST = rgb('#7d756a'), BANK = rgb('#6f685d'), SLEEPER = rgb('#8f8b83'), RUST = rgb('#5d4a3e'), SHINE = rgb('#c9ced2'), /** Boards over the third rail, once yellow. */ COVER = rgb('#bfae6c'), STAND = rgb('#4c4f52'), SLAB = rgb('#8e8f8e'), EDGE = rgb('#b7b5ae'), LINE = rgb('#e3b81e'), FACE = rgb('#8c8982');
const GAUGE = 1.435 / 2 + 0.036;
/** The surface of the ballast under the top of the rails, and that of a platform above it. */
export const BED = 0.2, PLATFORM = 1.05;
/** Half the width of a train, with a little room. */
export const FREE = 1.75;

export const line = (name: string, points: readonly Spot3[]): Deck => new Deck({ name, line: points, half: [FREE, FREE], beam: 0, span: null });

/**
 * One track from `from` to `to` metres along. `third` is the side of the third rail with its yellow cover, 0 for none (a railway with a wire).
 * `half` is how wide the ballast is, on both sides or left and right, and `bank` how far down it slopes from there: 0 where it lies between walls, on
 * a bridge or beside another track. `sleepers` only where one comes near.
 */
export function track(to: Into, d: Deck, { third = 1 as -1 | 0 | 1 | ((s: number) => -1 | 0 | 1), from = 0, till = d.length, bank = 0.45 as number | readonly [number, number], half = 1.6 as number | readonly [number, number], sleepers = true } = {}): void {
  const l = cut(d, from, till), side = typeof third === 'function' ? third : () => third, [wl, wr] = typeof half === 'number' ? [half, half] : half, [bl, br] = typeof bank === 'number' ? [bank, bank] : bank;
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i];
    to.stone.quad(out(a, -wl, -BED), out(a, wr, -BED), out(b, wr, -BED), out(b, -wl, -BED), BALLAST);
    for (const [o, from, deep] of [[-1, wl, bl], [1, wr, br]] as const) if (deep) { const [p, q] = o > 0 ? [a, b] : [b, a], w = from + deep * 1.6; to.stone.quad(out(q, from * o, -BED), out(p, from * o, -BED), out(p, w * o, -BED - deep), out(q, w * o, -BED - deep), BANK); }
    for (const o of [-GAUGE, GAUGE]) {
      to.steel.quad(out(a, o - 0.036), out(a, o + 0.036), out(b, o + 0.036), out(b, o - 0.036), SHINE);
      to.steel.quad(out(a, o + 0.036, -BED), out(b, o + 0.036, -BED), out(b, o + 0.036), out(a, o + 0.036), RUST);
      to.steel.quad(out(b, o - 0.036, -BED), out(a, o - 0.036, -BED), out(a, o - 0.036), out(b, o - 0.036), RUST);
    }
    const t = side((a.s + b.s) / 2);
    if (t) { const lo = t * 1.42 - 0.11, hi = t * 1.42 + 0.11; to.steel.quad(out(a, lo, 0.24), out(a, hi, 0.24), out(b, hi, 0.24), out(b, lo, 0.24), COVER); to.steel.quad(out(a, hi, 0.04), out(b, hi, 0.04), out(b, hi, 0.24), out(a, hi, 0.24), COVER); to.steel.quad(out(b, lo, 0.04), out(a, lo, 0.04), out(a, lo, 0.24), out(b, lo, 0.24), COVER); }
  }
  if (!sleepers) return;
  for (let s = from + 0.4; s < till; s += 0.7) { const q = d.at(s), f = 0.12, p = (o: number, g: number): Vec => [q.x - q.dz * o + q.dx * g, q.y - BED + 0.035, q.z + q.dx * o + q.dz * g]; to.stone.quad(p(-1.25, -f), p(1.25, -f), p(1.25, f), p(-1.25, f), SLEEPER); }
  for (let s = from + 2; s < till; s += 5) { const t = side(s); if (!t) continue; const [x, y, z] = out(d.at(s), t * 1.42, -BED); to.steel.box(x, y, z, d.at(s).dx, d.at(s).dz, 0.1, 0.26, 0.12, STAND); }
}

/**
 * A platform along the line of `d`, whose y is its surface and whose `half` its width: grey tarmac, light edge stones, a yellow line, and walls
 * of `deep` metres down to the tracks. `edges` are the sides with a track.
 */
export function platform(to: Into, d: Deck, { edges = [true, true] as readonly [boolean, boolean], deep = 1.4, tint = SLAB as RGB } = {}): void {
  const l = d.stations;
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i];
    to.stone.quad(out(a, -a.l), out(a, a.r), out(b, b.r), out(b, -b.l), tint);
    for (const o of [-1, 1]) {
      const [p, q] = o > 0 ? [a, b] : [b, a], w = (c: Station, less = 0): number => ((o < 0 ? c.l : c.r) - less) * o;
      to.stone.quad(out(p, w(p), -deep), out(q, w(q), -deep), out(q, w(q)), out(p, w(p)), FACE);
      if (!edges[o < 0 ? 0 : 1]) continue;
      to.paint.quad(out(p, w(p, 0.35), 0.012), out(p, w(p), 0.012), out(q, w(q), 0.012), out(q, w(q, 0.35), 0.012), EDGE);
      to.paint.quad(out(p, w(p, 0.95), 0.014), out(p, w(p, 0.83), 0.014), out(q, w(q, 0.83), 0.014), out(q, w(q, 0.95), 0.014), LINE);
    }
  }
  for (const [q, o] of [[l[0], 1], [l[l.length - 1], -1]] as const) { const p = o > 0 ? [-q.l, q.r] : [q.r, -q.l]; to.stone.quad(out(q, p[0], -deep), out(q, p[1], -deep), out(q, p[1]), out(q, p[0]), FACE); }
}

/** The cross-sections of a stretch, its two ends included. */
export const cut = (d: Deck, from: number, till: number): Station[] => [d.at(from), ...d.stations.filter((q) => q.s > from + 0.3 && q.s < till - 0.3), d.at(till)];

/** The colour of the ballast's own material in each weather: snow lies on it, also between the rails. */
export const powder: Record<Weather, readonly [number, number, number]> = { clear: [1, 1, 1], rain: [0.62, 0.62, 0.64], snow: [1.75, 1.9, 2.15] };
