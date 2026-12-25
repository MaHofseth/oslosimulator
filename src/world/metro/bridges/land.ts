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
import { LEVEL_PLACES } from './levels';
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
/**
 * And as near as that to these streets, by the bridge whose middle is at `at`. Within `half` metres of them the land is Kartverket's as it is, with no
 * bank from the track on it: Østensjøveien at Bryn comes off its own bridge right beside the metro's, with a wall between them.
 */
const ALSO: readonly { at: readonly [number, number]; half: number; line: readonly (readonly [number, number])[] }[] = [
  { at: [4941.57, 1178.05], half: 7, line: [[4969, 1184], [4972, 1189], [4977, 1195], [4981, 1202], [4987, 1207], [4993, 1212]] },
];
/** Metres from a line of points. */
const beside = (l: readonly (readonly [number, number])[], x: number, z: number): number => {
  let d = Infinity; for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], ux = l[i][0] - ax, uz = l[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); d = Math.min(d, Math.hypot(ax + ux * t - x, az + uz * t - z)); }
  return d;
};
/** Metres from the nearest of some points, and the height of that point. */
const reach = (l: readonly P[], x: number, z: number): number => nearest(l, x, z)?.d ?? Infinity;

/**
 * The floor of a way under a bridge, as far as NEAR from its deck: Kartverket's along it, but carried straight on under the deck, where its
 * model has no ground, and dug down where there is too little room. Its ends lie where the land is still Kartverket's.
 */
function floorOf(way: Way, span: readonly P[], lorry = false, near = NEAR): Spot3[] {
  const p = points(way.line).filter((q) => reach(span, q.x, q.z) < near);
  const over = p.map((q) => nearest(span, q.x, q.z)!), kept = p.map((q, k) => (over[k].d < HALF + 3 ? undefined : q.y));
  for (let k = 0; k < p.length; k++) if (kept[k] === undefined) {
    let a = k; while (a >= 0 && kept[a] === undefined) a--;
    let b = k; while (b < p.length && kept[b] === undefined) b++;
    const ya = a >= 0 ? kept[a]! : b < p.length ? kept[b]! : p[k].y, yb = b < p.length ? kept[b]! : ya;
    p[k] = { ...p[k], y: a >= 0 && b < p.length ? ya + ((yb - ya) * (k - a)) / (b - a) : ya };
  }
  // Too little room under the deck: down so far, with a ramp to either side.
  const room = way.foot && !lorry ? ROOM.foot : ROOM.road;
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
  private readonly also: (typeof ALSO)[number] | undefined;
  /** Kartverket's heights, before the track's bank. */
  private readonly bare: Float32Array;
  constructor(s: Survey, heights: readonly number[], cuts: readonly Cut[], private readonly span: readonly P[], /** Of this bridge only. */ private readonly own: readonly P[], private readonly rails: readonly P[]) {
    super(s.x0, s.z0, s.nx, heights.map((y) => Math.round((y - 100) * 100)).join(' '), cuts);
    this.heights = Float32Array.from(heights); this.cols = s.nx; this.also = ALSO.find((o) => Math.hypot(o.at[0] - s.at[0], o.at[1] - s.at[1]) < 1);
    this.bare = this.also ? Float32Array.from(s.ground.trim().split(/\s+/), (v) => 100 + Number(v) / 100) : this.heights;
  }
  private readonly cols: number;
  /** By the track on its bank the land keeps to the rails, wherever it goes over into the map's, whose points are too far apart for two tracks at heights of their own (Tvetenveien). */
  override surface(x: number, z: number, coarse: number): number {
    const h = this.shape(x, z, coarse), r = nearest(this.rails, x, z); if (!r || r.d > LEVEL + BLEND || reach(this.own, x, z) < 3.5) return h;
    const out = Math.max(0, r.d - 2.6) * 0.8; const low = Math.min(h, r.y - 0.03 + out); return reach(this.own, x, z) < 3.8 ? low : Math.max(low, r.y - 0.03 - out);
  }
  private shape(x: number, z: number, coarse: number): number {
    const b = this.box, edge = Math.min(x - b[0], b[2] - x, z - b[1], b[3] - z) / 10, street = this.also ? beside(this.also.line, x, z) : Infinity;
    const w = Math.max(0, Math.min(1, edge, (FAR - Math.min(reach(this.span, x, z), street)) / (FAR - NEAR)));
    if (w <= 0) return coarse;
    const { cols: nx } = this, g = this.also && street < this.also.half ? this.bare : this.heights, nz = g.length / nx, fx = Math.max(0, Math.min(nx - 1.001, (x - b[0]) / FINE_STEP)), fz = Math.max(0, Math.min(nz - 1.001, (z - b[1]) / FINE_STEP));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i, h = (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + nx] * (1 - u) + g[k + nx + 1] * u) * v;
    return coarse + (h - coarse) * w;
  }
}

/** The ways under a bridge, each in a cutting of its own through the bank. */
function waysOf(s: Survey): { way: Way; cut: Cut }[] {
  const deck = points(s.deck), rails = points(s.rails), span = deck.filter((q) => reach(rails, q.x, q.z) > 3);
  // A walk beside a road under the bridge, within the road's cutting, is dug down as far as the road: its floor is the road's where they
  // overlap (WEST: the footway beside Husebybakken at Montebello).
  const roads = s.under.filter((w) => !w.foot).map((w) => ({ w, p: points(w.line) }));
  const beside = (way: Way): boolean => way.foot && points(way.line).some((q) => roads.some((r) => r.p.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < r.w.w / 2 + 1.8)));
  // L14: a path that turns along the track soon after it passes under a short bridge (the ski path below Heftyebakken, under an 11 m
  // bridge of Holmenkollbanen) is dug only as far as SHORT from the deck, where it is still clear of the rails on the bank.
  const SHORT = 9;
  const fits = s.under.map((way) => {
    const fit = (near: number): { line: Spot3[]; w: number; clear: number; probe: Cut } | undefined => {
      const line = floorOf(way, span, beside(way), near); if (line.length < 3) return undefined;
      // As wide as it is, with room for the walks beside a road, but never as far as a rail on the ground.
      const probe = new Cut({ name: '', kind: 'plain', line, half: [12, 12], covered: [], inner: 1, clear: 4 });
      const clear = Math.min(...rails.map((r) => { const f = probe.deck.find(r.x, r.z); return f ? Math.abs(f.side) - 0.8 : Infinity; }));
      const w = Math.min(way.w / 2 + (way.foot ? 0.6 : 1.8), clear);
      return w < way.w / 2 ? undefined : { line, w, clear, probe };
    };
    return fit(NEAR) ?? (way.foot ? fit(SHORT) : undefined);
  });
  // CLEAN2: a walk beside a road all the way under the bridge, as the sidewalks of Nordbergveien, lies in the road's cutting, which is as
  // wide as both: one underpass, not a cutting of its own in the road's wall.
  const half = fits.map((f) => (f ? [f.w, f.w] : [0, 0]));
  const joined = s.under.map((way, i) => {
    const f = fits[i]; if (!way.foot || !f) return false;
    return s.under.some((road, j) => {
      const g = fits[j]; if (road.foot || !g) return false;
      // Beside it as far as the road goes, and on past its ends clear of the deck, where the land is Kartverket's along the walk as it is.
      const all = f.line.map(([x, z]) => g.probe.deck.find(x, z, 3)), at = all.filter((q) => q);
      if (at.length < 3 || f.line.some(([x, z], k) => !all[k] && reach(span, x, z) < HALF + 6)) return false;
      if (at.some((q) => Math.abs(q!.side) > road.w / 2 + way.w + 1.5) || new Set(at.map((q) => Math.sign(q!.side))).size > 1) return false;
      const side = at[0]!.side > 0 ? 1 : 0, out = Math.max(...at.map((q) => Math.abs(q!.side))) + way.w / 2 + 0.6;
      if (out > g.clear) return false;
      half[j][side] = Math.max(half[j][side], out);
      return true;
    });
  });
  return s.under.flatMap((way, i) => {
    const f = fits[i]; if (!f || joined[i]) return [];
    return [{ way, cut: new Cut({ name: `${way.name} under the metro`, kind: 'plain', line: f.line, half: [half[i][0], half[i][1]], covered: [], inner: 1, clear: 4, meets: true, rail: 'none', flush: ALL }) }];
  });
}

/**
 * One bridge's land. `beside` are the cuttings of the ways under the other bridges close by whose land overlaps this one's (by Smestad,
 * Kolsåsbanen over the cycleway past Hagan terrasse and Røabanen over Hagan terrasse): this land has their floors too, as land.ts takes the
 * first site that has a point, but they are drawn with their own bridge.
 */
function place(s: Survey, ways: readonly { way: Way; cut: Cut }[], beside: readonly Cut[]): Place {
  const deck = points(s.deck), rails = points(s.rails), nx = s.nx, h = s.ground.trim().split(/\s+/).map((v) => 100 + Number(v) / 100);
  // The middle of the deck: its points that are not where it meets the ground.
  const span = deck.filter((q) => reach(rails, q.x, q.z) > 3), ends = deck.filter((q) => !span.includes(q));
  const own = span.filter((q) => SURVEYS.every((o) => o === s || Math.hypot(o.at[0] - q.x, o.at[1] - q.z) >= Math.hypot(s.at[0] - q.x, s.at[1] - q.z) - 1));
  // A path that passes under the track in a tunnel close by (crossings.ts) has its cutting in this land.
  const x1 = s.x0 + (nx - 1) * FINE_STEP, z1 = s.z0 + (h.length / nx - 1) * FINE_STEP, near = UNDER_PLACES.filter((u) => u.under.at[0] > s.x0 && u.under.at[0] < x1 && u.under.at[1] > s.z0 && u.under.at[1] < z1);
  for (const u of near) TAKEN.add(u);
  const cuts = [...ways.map((w) => w.cut), ...near.map((u) => u.cut)];
  const shaped = h.map((y, k) => {
    const x = s.x0 + (k % nx) * FINE_STEP, z = s.z0 + Math.floor(k / nx) * FINE_STEP, r = nearest(rails, x, z, true);
    // Between two tracks at heights of their own the lower one's, as the grid is too coarse for a step there (by Tvetenveien).
    if (r && r.d < LEVEL && (nearest(ends, x, z)?.d ?? 99) < 4.5) for (const q of rails) if (q.y < r.y && Math.hypot(q.x - x, q.z - z) < 3.5) r.y = q.y;
    if (r && r.d < LEVEL + BLEND) y = r.d < LEVEL ? r.y - 0.03 : r.y - 0.03 + ((y - r.y + 0.03) * (r.d - LEVEL)) / BLEND;
    // Under the deck, nearer it than the rails on the bank, below it; and no higher than the rails where it meets the bank (Tvetenveien).
    const bank = reach(rails, x, z), end = nearest(ends, x, z, true); if (end && end.d < LEVEL && end.d <= bank) y = Math.min(y, end.y - 0.03);
    for (const d of span) { const o = Math.hypot(d.x - x, d.z - z); if (o < HALF + 2.5 && o < bank) y = Math.min(y, d.y - DECK - EARTH); }
    // At the open ends of a cutting the land goes on from its floor, as in Site.
    for (const c of cuts) { const f = c.deck.find(x, z); if (f && (f.s < REACH || f.s > c.deck.length - REACH)) y = f.y; }
    return y;
  });
  const site = new Bank(s, shaped, [...cuts, ...beside], span, own, rails.filter((r) => reach(own, r.x, r.z) > 3.5));
  return { survey: s, site, cuts, deck, rails, ways };
}

/** The paths under the track whose cuttings lie in the land of a bridge. */
export const TAKEN = new Set<UnderPlace>();
/**
 * Every bridge with a way under it, but the footbridge's past Hovseter, which lies in Røabanen's cutting (../cutting.ts), and those in the
 * land of levels.ts. Under those at Frøen there is nothing but the other lines, and the footway beside them.
 */
const KEPT = SURVEYS.filter((s) => !(Math.abs(s.at[0] + 4332) < 5 && Math.abs(s.at[1] + 3072) < 5) && !LEVEL_PLACES.some((l) => l.site.has(...s.at)));
const WAYS = KEPT.map(waysOf);
/**
 * The part of another bridge's cutting that comes into a survey's land, but never under this bridge's own deck, where its land is kept
 * below the deck: the longest run of its line 8 m clear of that.
 */
const into = (c: Cut, s: Survey): Cut | undefined => {
  const x1 = s.x0 + (s.nx - 1) * FINE_STEP, z1 = s.z0 + (s.ground.trim().split(/\s+/).length / s.nx - 1) * FINE_STEP, line = c.plan.line;
  if (!line.some(([x, z]) => x > s.x0 && x < x1 && z > s.z0 && z < z1)) return undefined;
  // This bridge's own deck: the points of the deck nearer its middle than another bridge's (the land of one may hold the next one's too).
  const mine = (q: P): boolean => KEPT.every((o) => o === s || Math.hypot(o.at[0] - q.x, o.at[1] - q.z) >= Math.hypot(s.at[0] - q.x, s.at[1] - q.z) - 1);
  const rails = points(s.rails), span = points(s.deck).filter((q) => reach(rails, q.x, q.z) > 3 && mine(q)), clear = line.map(([x, z]) => reach(span, x, z) > 8);
  if (clear.every(Boolean)) return c;
  let best: [number, number] = [0, -1];
  for (let i = 0; i < line.length; i++) { if (!clear[i]) continue; let j = i; while (j + 1 < line.length && clear[j + 1]) j++; if (j - i > best[1] - best[0]) best = [i, j]; i = j; }
  return best[1] - best[0] >= 2 ? new Cut({ ...c.plan, line: line.slice(best[0], best[1] + 1) }) : undefined;
};
export const PLACES: readonly Place[] = KEPT.map((s, i) => place(s, WAYS[i], WAYS.flatMap((w, j) => (j === i ? [] : w.flatMap((o) => into(o.cut, s) ?? []))))).filter((p) => p.cuts.length);
/** Whether a site lies within one of levels.ts, which then has its land: ground.ts draws every site over its whole box. */
const within = (s: Site): boolean => LEVEL_PLACES.some((l) => l.site.has(s.box[0], s.box[1]) && l.site.has(s.box[2], s.box[3]));
/** For land.ts: the places of levels.ts first, as the decks high over the track there lie in their land. */
export const SITES: readonly Site[] = [...LEVEL_PLACES.map((p) => p.site), ...[...PLACES.map((p) => p.site), ...OVER_PLACES.map((p) => p.site), ...UNDER_PLACES.filter((u) => !TAKEN.has(u)).map((u) => u.site)].filter((s) => !within(s))];
