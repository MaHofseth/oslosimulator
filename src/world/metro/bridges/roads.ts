/**
 * The roads that cross the metro's open track on bridges of their own (survey.ts OVERS): each deck as decks.ts has it, from the road's line
 * and the height of its surface in Kartverket's dom1, and the middle of the tracks under it. The rails lie low enough under each for a train
 * (GRADES in tools/metro.mjs). No graphics, nothing but data and arithmetic: decks.ts takes the decks from here, land.ts the rest.
 */
import type { DeckPlan, Pier, Spot3 } from '../../decks';
import { OVERS, type Over } from './survey';

/** A track's half width with room beside it: from the middle of the outer track to the wall of its cutting. */
export const SIDE = 2.6;
/** How far the deck reaches past the road's line on the side of a footway that has no bridge of its own, and the road's beam. */
const RIM = 0.5, BEAM = 0.35;
/** The deck lies on the land this far beyond the bridge way's ends, and over the track it climbs to its height there at most so steeply. */
const ON = 22, CLIMB = 0.04;
/** Between columns under a long deck, and how far they keep from the middle of a track. */
const BAY = 24, CLEAR = 3.4;

type P = { x: number; z: number; y: number };
const points = (l: readonly number[], n = 3): P[] => { const o: P[] = []; for (let i = 0; i + n - 1 < l.length; i += n) o.push({ x: l[i], z: l[i + 1], y: l[i + 2] }); return o; };

/** The middle between the tracks under a road, at the height of the lower rails, and how far it is from there to the middle of each. */
export interface Middle { line: Spot3[]; apart: number }
export function middle(tracks: readonly (readonly number[])[]): Middle {
  const [a, b] = [...tracks].map((t) => points(t)).sort((p, q) => q.length - p.length);
  if (!b) return { line: a.map((q) => [q.x, q.z, q.y] as const), apart: 0 };
  let apart = 0, n = 0;
  const line = a.flatMap((q): Spot3[] => {
    let best: { d: number; p: P } | undefined;
    for (const p of b) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < (best?.d ?? 8)) best = { d, p }; }
    if (!best) return [];
    apart += best.d; n++;
    return [[(q.x + best.p.x) / 2, (q.z + best.p.z) / 2, Math.min(q.y, best.p.y)]];
  });
  return { line, apart: n ? apart / n / 2 : 0 };
}

/** Distance from a place to a line of points, and the point's height. */
function off(line: readonly Spot3[], x: number, z: number): { d: number; y: number } {
  let best = { d: Infinity, y: 0 };
  for (let i = 1; i < line.length; i++) {
    const [ax, az, ay] = line[i - 1], [bx, bz, by] = line[i], ux = bx - ax, uz = bz - az, l = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l)), d = Math.hypot(ax + ux * t - x, az + uz * t - z);
    if (d < best.d) best = { d, y: ay + (by - ay) * t };
  }
  return best;
}

/** One road over the track: its deck, the middle of the tracks under it, and how far its cutting reaches to either side of that. */
export interface Road { over: Over; deck: DeckPlan; tracks: Middle; half: number }

function road(o: Over): Road {
  const tracks = middle(o.tracks), half = tracks.apart + SIDE, line = o.road, n = line.length / 5;
  const at = (k: number) => ({ x: line[k * 5], z: line[k * 5 + 1], s: line[k * 5 + 2], dtm: line[k * 5 + 3], dom: line[k * 5 + 4] });
  const all = Array.from({ length: n }, (_, k) => at(k)).filter((q) => q.s > -ON && q.s < o.length + ON);
  // The surface: dom1 with what stands on it (cars, lamps, a tree) left out, the median of every 9 m, then rounded off.
  const med = all.map((_, k) => { const near = all.slice(Math.max(0, k - 3), k + 4).map((p) => p.dom).sort((a, b) => a - b); return near[Math.floor(near.length / 2)]; });
  // The sidewalks beside it on bridges of their own: as far as they lie to either side.
  let left = o.w / 2 + RIM, right = o.w / 2 + RIM;
  for (const b of o.beside) for (const p of points(b, 2)) {
    let best = { d: Infinity, side: 0 };
    for (let k = 1; k < all.length; k++) {
      const { x: ax, z: az } = all[k - 1], { x: bx, z: bz } = all[k], ux = bx - ax, uz = bz - az, l = Math.hypot(ux, uz) || 1, t = Math.max(0, Math.min(1, ((p.x - ax) * ux + (p.z - az) * uz) / (l * l))), d = Math.hypot(ax + ux * t - p.x, az + uz * t - p.z);
      if (d < best.d) best = { d, side: Math.sign((p.z - az) * ux - (p.x - ax) * uz) };
    }
    if (best.d < 12) { if (best.side < 0) left = Math.max(left, best.d + 1.3); else right = Math.max(right, best.d + 1.3); }
  }
  // How near the track the deck comes across its width, at each point: on a skew crossing its edge is over the track before its middle.
  const cross = all.map((q, k) => {
    const a = all[Math.max(0, k - 1)], b = all[Math.min(all.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
    return Math.min(...[-left, 0, right].map((o) => off(tracks.line, q.x + nx * o, q.z + nz * o).d));
  });
  // Over the cutting and a little to either side it lies at `top`, and from there goes over into dom1 no more steeply than CLIMB.
  const flat = all.flatMap((q, k) => (cross[k] < half + 2 ? [q.s] : []));
  const raised = med.map((y, k) => { if (!o.top) return y; const d = Math.max(0, Math.min(...flat.map((s) => Math.abs(all[k].s - s)))); return Math.max(o.top - CLIMB * d, Math.min(o.top + CLIMB * d, y)); });
  const y = raised.map((_, k) => { const near = raised.slice(Math.max(0, k - 1), k + 2); return near.reduce((a, b) => a + b, 0) / near.length; });
  const spots: Spot3[] = all.map((q, k) => [Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100, Math.round(y[k] * 100) / 100]);
  // Along the line: where it is a bridge. Over the cutting, a metre onto its walls; a long deck where its own way is, as the map has it.
  const along: number[] = [0];
  for (let k = 1; k < spots.length; k++) along.push(along[k - 1] + Math.hypot(spots[k][0] - spots[k - 1][0], spots[k][1] - spots[k - 1][1]));
  const s0 = -all[0].s;
  const inside = all.flatMap((_, k) => (cross[k] < half + 1.2 ? [along[k]] : []));
  if (o.top && !inside.length) throw new Error(`${o.name}: the road does not cross the track`);
  const span: [number, number] = o.top ? [Math.min(...inside) - 1, Math.max(...inside) + 1] : [s0 + 0.5, s0 + o.length - 0.5];
  // Columns under a long deck, between the tracks.
  const piers: Pier[] = [];
  if (!o.top) for (let s = span[0] + BAY; s < span[1] - BAY / 2; s += BAY) {
    let k = 1; while (k < spots.length - 1 && along[k] < s) k++;
    const t = (s - along[k - 1]) / (along[k] - along[k - 1] || 1), x = spots[k - 1][0] + (spots[k][0] - spots[k - 1][0]) * t, z = spots[k - 1][1] + (spots[k][1] - spots[k - 1][1]) * t;
    if (o.tracks.every((tr) => points(tr).every((r) => Math.hypot(r.x - x, r.z - z) > CLEAR + Math.max(left, right)))) piers.push({ s, at: [-left / 2, right / 2], size: 0.45, head: 0.6 });
  }
  const deck: DeckPlan = {
    name: `${o.name.replace(/ over the track.*$/, '')} over the metro`, line: spots, half: [left, right], span, beam: BEAM, thick: o.thick, walk: !o.foot, foot: o.foot || undefined,
    rails: o.foot ? ['bars', 'bars'] : ['wall', 'wall'], marks: o.foot ? undefined : [{ at: 0, dash: [3, 3] }], piers: piers.length ? piers : undefined,
  };
  return { over: o, deck, tracks, half };
}

export const ROADS: readonly Road[] = OVERS.map(road);
/** For decks.ts. */
export const ROAD_DECKS: readonly DeckPlan[] = ROADS.map((r) => r.deck);
