/**
 * The land under the metro's bridges. The map has its heights every 50 m along the line and lays the land level with the rails, so that the
 * roads and paths under a bridge would cross the track on the level. Here each bridge has Kartverket's ground round it (survey.ts), level
 * with the rails where they lie on the ground, and kept below the deck; each road or path under it runs in a cutting of its own through the
 * bank, whose walls are the abutments. No graphics: the worker that makes the ground uses it too.
 */
import { Cut } from '../../cuts/cut';
import { FINE_STEP, Site } from '../../cuts/site';
import type { Spot3 } from '../../decks';
import { OVER_PLACES, UNDER_PLACES, type UnderPlace } from './crossings';
import { SURVEYS, type Survey, type Way } from './survey';

/** From the rails down to the underside of a deck (as tracks.ts draws it), and the room left over the earth under it. */
export const DECK = 0.9, EARTH = 0.15;
/** Room under the deck that a road and a path need, and how far the floor may be dug down for it, ramping over RAMP metres. */
export const ROOM = { road: 4.2, foot: 2.7 }, RAMP = 18;
/** Where a rail on the ground is no more than so many metres off along x and along z the land lies at its height, then Kartverket's over BLEND more. */
const LEVEL = 5.5, BLEND = 4;
/** How far from the middle of a track the deck reaches, and the land beyond a bridge's end that is still taken for its bank. */
const HALF = 2.5;
const REACH = FINE_STEP * Math.SQRT2;
/** The walls end just under the land on top, all along: the bank of the track comes down onto them, and the deck lies over them. */
const ALL = [[-1, 0, 1e4], [1, 0, 1e4]] as const;

type P = { x: number; z: number; y: number };
const points = (l: readonly number[]): P[] => { const o: P[] = []; for (let i = 0; i < l.length; i += 3) o.push({ x: l[i], z: l[i + 1], y: l[i + 2] }); return o; };
const nearest = (l: readonly P[], x: number, z: number, cheb = false): { d: number; y: number } | undefined => {
  let best: { d: number; y: number } | undefined;
  for (const p of l) { const d = cheb ? Math.max(Math.abs(p.x - x), Math.abs(p.z - z)) : Math.hypot(p.x - x, p.z - z); if (d < (best?.d ?? Infinity)) best = { d, y: p.y }; }
  return best;
};

/** One bridge: its land, the cuttings of what passes under it, and its deck as points with the height of the rails. */
export interface Place { survey: Survey; site: Site; cuts: readonly Cut[]; deck: readonly P[]; rails: readonly P[]; ways: readonly { way: Way; cut: Cut }[] }

/** Kartverket's land is used within so many metres of a bridge's deck, and the map's from so far on, between them some of each. */
const NEAR = 16, FAR = 34;
/** Metres from the nearest of some points, and the height of that point. */
const reach = (l: readonly P[], x: number, z: number): number => nearest(l, x, z)?.d ?? Infinity;

/**
 * The floor of a way under a bridge, as far as NEAR from its deck: Kartverket's along it, but carried straight on under the deck, where its
 * model has no ground, and dug down where there is too little room. Its ends lie where the land is still Kartverket's.
 */
function floorOf(way: Way, span: readonly P[]): Spot3[] {
  const p = points(way.line).filter((q) => reach(span, q.x, q.z) < NEAR);
  const over = p.map((q) => nearest(span, q.x, q.z)!), kept = p.map((q, k) => (over[k].d < HALF + 3 ? undefined : q.y));
  for (let k = 0; k < p.length; k++) if (kept[k] === undefined) {
    let a = k; while (a >= 0 && kept[a] === undefined) a--;
    let b = k; while (b < p.length && kept[b] === undefined) b++;
    const ya = a >= 0 ? kept[a]! : b < p.length ? kept[b]! : p[k].y, yb = b < p.length ? kept[b]! : ya;
    p[k] = { ...p[k], y: a >= 0 && b < p.length ? ya + ((yb - ya) * (k - a)) / (b - a) : ya };
  }
  // Too little room under the deck: down so far, with a ramp to either side.
  const room = way.foot ? ROOM.foot : ROOM.road;
  let s = 0; const along = p.map((q, k) => (s += k ? Math.hypot(q.x - p[k - 1].x, q.z - p[k - 1].z) : 0));
  const dig = p.map((q) => Math.max(0, ...span.filter((d) => Math.hypot(d.x - q.x, d.z - q.z) < HALF + 1.5).map((d) => q.y - (d.y - DECK - room) + 0.05)));
  return p.map((q, k) => {
    let d = 0;
    for (let j = 0; j < p.length; j++) if (dig[j] > 0) d = Math.max(d, dig[j] * Math.max(0, 1 - Math.abs(along[j] - along[k]) / RAMP));
    return [q.x, q.z, q.y - d] as const;
  });
}

/** Kartverket's land near the bridge, going over into the map's further off, whatever the map has there. */
class Bank extends Site {
  private readonly heights: Float32Array;
  constructor(s: Survey, heights: readonly number[], cuts: readonly Cut[], private readonly span: readonly P[]) {
    super(s.x0, s.z0, s.nx, heights.map((y) => Math.round((y - 100) * 100)).join(' '), cuts);
    this.heights = Float32Array.from(heights); this.cols = s.nx;
  }
  private readonly cols: number;
  override surface(x: number, z: number, coarse: number): number {
    const b = this.box, edge = Math.min(x - b[0], b[2] - x, z - b[1], b[3] - z) / 10;
    const w = Math.max(0, Math.min(1, edge, (FAR - reach(this.span, x, z)) / (FAR - NEAR)));
    if (w <= 0) return coarse;
    const { heights: g, cols: nx } = this, nz = g.length / nx, fx = Math.max(0, Math.min(nx - 1.001, (x - b[0]) / FINE_STEP)), fz = Math.max(0, Math.min(nz - 1.001, (z - b[1]) / FINE_STEP));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i, h = (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + nx] * (1 - u) + g[k + nx + 1] * u) * v;
    return coarse + (h - coarse) * w;
  }
}

function place(s: Survey): Place {
  const deck = points(s.deck), rails = points(s.rails), nx = s.nx, h = s.ground.trim().split(/\s+/).map((v) => 100 + Number(v) / 100);
  // The middle of the deck: its points that are not where it meets the ground.
  const span = deck.filter((q) => reach(rails, q.x, q.z) > 3);
  const ways = s.under.flatMap((way) => {
    const line = floorOf(way, span); if (line.length < 3) return [];
    // As wide as it is, with room for the walks beside a road, but never as far as a rail on the ground.
    const probe = new Cut({ name: '', kind: 'plain', line, half: [12, 12], covered: [], inner: 1, clear: 4 });
    const clear = Math.min(...rails.map((r) => { const f = probe.deck.find(r.x, r.z); return f ? Math.abs(f.side) - 0.8 : Infinity; }));
    const w = Math.min(way.w / 2 + (way.foot ? 0.6 : 1.8), clear);
    if (w < way.w / 2) return [];
    return [{ way, cut: new Cut({ name: `${way.name} under the metro`, kind: 'plain', line, half: [w, w], covered: [], inner: 1, clear: 4, meets: true, rail: 'none', flush: ALL }) }];
  });
  // A path that passes under the track in a tunnel close by (crossings.ts) has its cutting in this land.
  const x1 = s.x0 + (nx - 1) * FINE_STEP, z1 = s.z0 + (h.length / nx - 1) * FINE_STEP, near = UNDER_PLACES.filter((u) => u.under.at[0] > s.x0 && u.under.at[0] < x1 && u.under.at[1] > s.z0 && u.under.at[1] < z1);
  for (const u of near) TAKEN.add(u);
  const cuts = [...ways.map((w) => w.cut), ...near.map((u) => u.cut)];
  const shaped = h.map((y, k) => {
    const x = s.x0 + (k % nx) * FINE_STEP, z = s.z0 + Math.floor(k / nx) * FINE_STEP, r = nearest(rails, x, z, true);
    if (r && r.d < LEVEL + BLEND) y = r.d < LEVEL ? r.y - 0.03 : r.y - 0.03 + ((y - r.y + 0.03) * (r.d - LEVEL)) / BLEND;
    // Under the deck, nearer it than the rails on the bank, below it.
    const bank = reach(rails, x, z); for (const d of span) { const o = Math.hypot(d.x - x, d.z - z); if (o < HALF + 2.5 && o < bank) y = Math.min(y, d.y - DECK - EARTH); }
    // At the open ends of a cutting the land goes on from its floor, as in Site.
    for (const c of cuts) { const f = c.deck.find(x, z); if (f && (f.s < REACH || f.s > c.deck.length - REACH)) y = f.y; }
    return y;
  });
  const site = new Bank(s, shaped, cuts, span);
  return { survey: s, site, cuts, deck, rails, ways };
}

/** The paths under the track whose cuttings lie in the land of a bridge. */
export const TAKEN = new Set<UnderPlace>();
/**
 * Every bridge with a way under it, but the footbridge's past Hovseter, which lies in Røabanen's cutting (../cutting.ts). Under those at
 * Frøen there is nothing but the other lines, and the footway beside them.
 */
export const PLACES: readonly Place[] = SURVEYS.filter((s) => !(Math.abs(s.at[0] + 4332) < 5 && Math.abs(s.at[1] + 3072) < 5)).map(place).filter((p) => p.cuts.length);
/** For land.ts. */
export const SITES: readonly Site[] = [...PLACES.map((p) => p.site), ...OVER_PLACES.map((p) => p.site), ...UNDER_PLACES.filter((u) => !TAKEN.has(u)).map((u) => u.site)];
