/**
 * The roads that cross the metro's open track on bridges of their own (survey.ts OVERS): each deck as decks.ts has it, from the road's line
 * and the height of its surface in Kartverket's dom1, and the middle of the tracks under it. The rails lie low enough under each for a train
 * (GRADES in tools/metro.mjs). No graphics, nothing but data and arithmetic: decks.ts takes the decks from here, land.ts the rest.
 */
import type { DeckPlan, Pier, Spot3 } from '../../decks';
import { DRESS } from '../../areas/steast/plan';
import { OVERS, type Over } from './survey';

/** A track's half width with room beside it: from the middle of the outer track to the wall of its cutting. */
export const SIDE = 2.6;
/** How far the deck reaches past the road's line on the side of a footway that has no bridge of its own, and the road's beam. */
const RIM = 0.5, BEAM = 0.35;
/** The deck lies on the land this far beyond the bridge way's ends, and over the track it climbs to its height there at most so steeply. */
const ON = 22, CLIMB = 0.04;
/** Metres a road may still lie above the land where its line ends, and how far above the rails it must stay to come down sooner. */
const HELD = 1, ROOM = 5.7;
/** Off the bridge the road lies on the land, where that is no more than DUG under the deck: further down it is the side of the cutting. */
const DUG = 0.5;
/** A deck goes on past its cutting till the land comes up to within MEET of it, as far as REST metres. */
const MEET = 0.2, REST = 10;
/** Between columns under a long deck, and how far they keep from the middle of a track. */
const BAY = 24, CLEAR = 3.4;
/**
 * The end of a footbridge's ramp that runs on beside the track lies on its bank, as far as so many metres, where it keeps so far from every
 * rail: the paths over Kolsåsbanen turn along the line at either end of their bridges, as Kartverket has them (WEST).
 */
const LANDING = 4, KEEP_OFF = 4;

type P = { x: number; z: number; y: number };
const points = (l: readonly number[], n = 3): P[] => { const o: P[] = []; for (let i = 0; i + n - 1 < l.length; i += n) o.push({ x: l[i], z: l[i + 1], y: l[i + 2] }); return o; };

/** The middle between the tracks under a road, at the height of the lower rails, and how far it is from there to the middle of each. */
export interface Middle { line: Spot3[]; apart: number }
export function middle(tracks: readonly (readonly number[])[], most = 8): Middle {
  const [a, b, ...more] = [...tracks].map((t) => points(t)).sort((p, q) => q.length - p.length);
  if (!b) return { line: a.map((q) => [q.x, q.z, q.y] as const), apart: 0 };
  let apart = 0, n = 0;
  // EAST: past the end of the second, the piece of track that goes on from it beside the first, where the survey has it in two (at Ensjø, by the points).
  const ends = [b[0], b[b.length - 1]], rest = more.filter((t) => [t[0], t[t.length - 1]].some((p) => ends.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.5))).flat();
  // Past the end of the other track the nearest left of it lies further along, higher or lower with the slope. Where they are looked for so
  // far apart (`most`) that it is much, the middle goes on there as far to the side as where it last had both.
  const way = (k: number): [number, number] => { const u = a[Math.max(0, k - 1)], v = a[Math.min(a.length - 1, k + 1)], l = Math.hypot(v.x - u.x, v.z - u.z) || 1; return [(v.x - u.x) / l, (v.z - u.z) / l]; };
  const found = a.map((q, k) => {
    let best: { d: number; p: P } | undefined;
    for (const p of b) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < (best?.d ?? most)) best = { d, p }; }
    if (!best) for (const p of rest) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d > 2 && d < (best?.d ?? most)) best = { d, p }; }
    if (!best) return undefined;
    apart += best.d; n++;
    const [dx, dz] = way(k), ux = best.p.x - q.x, uz = best.p.z - q.z;
    return { p: best.p, side: (uz * dx - ux * dz) / 2, level: most <= 8 || Math.abs(ux * dx + uz * dz) < 1.5 };
  });
  const both = found.flatMap((f, k) => (f?.level ? [k] : []));
  const line = a.flatMap((q, k): Spot3[] => {
    const f = found[k]; if (!f) return [];
    if (f.level || !both.length) return [[(q.x + f.p.x) / 2, (q.z + f.p.z) / 2, Math.min(q.y, f.p.y)]];
    const [dx, dz] = way(k), o = found[both.reduce((m, j) => (Math.abs(j - k) < Math.abs(m - k) ? j : m))]!.side;
    return [[q.x - dz * o, q.z + dx * o, q.y]];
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
/** `island`: the tracks part round an island platform under it, so that its cutting goes no further along them than they keep inside its walls (crossings.ts). */
export interface Road { over: Over; deck: DeckPlan; tracks: Middle; half: number; island?: boolean }

/**
 * WEST: at Bekkestua the two tracks lie some 13 m apart round the island platform under both the bridge and the footbridge, and close up to
 * the portal west of them: their middle is found from points up to 24 m apart, and they are as far apart as where they pass under the road.
 */
const ISLAND = /over the track at Bekkestua$/;
function spread(o: Over): number {
  const road = points(o.road, 5), [a, b] = [...o.tracks].map((t) => points(t)).sort((p, q) => q.length - p.length);
  if (!b) return 0;
  // The point of one track nearest the road's line (its z is metres along there, unused), and the other's nearest that.
  const pa = a.reduce((m, p) => { const d = Math.min(...road.map((r) => Math.hypot(r.x - p.x, r.z - p.z))); return d < m.d ? { d, p } : m; }, { d: Infinity, p: a[0] }).p;
  const pb = b.reduce((m, p) => (Math.hypot(p.x - pa.x, p.z - pa.z) < Math.hypot(m.x - pa.x, m.z - pa.z) ? p : m));
  return Math.hypot(pa.x - pb.x, pa.z - pb.z) / 2;
}

/**
 * Where three tracks or more run side by side under a road (four at Brynseng), the outer two, whose middle is that of all: the walls stand
 * outside them. Undefined where there are not so many.
 */
function outer(o: Over): (readonly number[])[] | undefined {
  const road = points(o.road, 5), under = o.tracks.flatMap((t) => {
    let best: { d: number; p: P; k: number } | undefined; const l = points(t);
    for (const p of l) road.forEach((r, k) => { const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < (best?.d ?? 1.5)) best = { d, p, k }; });
    return best ? [{ t, l, ...best }] : [];
  }).sort((a, b) => a.k - b.k);
  if (under.length < 3) return undefined;
  const [a, b] = [under[0], under[under.length - 1]], apart = (q: P, l: readonly P[]): number => Math.min(...l.map((p) => Math.hypot(p.x - q.x, p.z - q.z)));
  return under.slice(1, -1).every((m) => m.l.length > 5 && apart(m.p, a.l) > 2 && apart(m.p, b.l) > 2) ? [a.t, b.t] : undefined;
}

function road(o: Over, most = 8): Road {
  const island = ISLAND.test(o.name), pair = island ? undefined : outer(o), found = middle(pair ?? o.tracks, island || pair ? 24 : most), tracks = island ? { ...found, apart: Math.max(found.apart, spread(o)) } : found;
  const half = tracks.apart + SIDE, line = o.road, n = line.length / 5;
  const at = (k: number) => ({ x: line[k * 5], z: line[k * 5 + 1], s: line[k * 5 + 2], dtm: line[k * 5 + 3], dom: line[k * 5 + 4] });
  const all = Array.from({ length: n }, (_, k) => at(k)).filter((q) => q.s > -ON && q.s < o.length + ON);
  // The surface: dom1 on the bridge, and off it the land (dtm1), as trees and roofs over the road there are in dom1 (Haugerud, Skullerud).
  const over = all.filter((q) => q.s >= 0 && q.s <= o.length).map((q) => q.dom).sort((a, b) => a - b), usual = o.top || over[Math.floor(over.length / 2)];
  const top = all.map((q) => ((q.s < 0 || q.s > o.length) && q.dtm > usual - DUG ? q.dtm : q.dom));
  // What stands on it (cars, lamps, a tree) left out, the median of every 9 m, then rounded off.
  const med = all.map((_, k) => { const near = top.slice(Math.max(0, k - 3), k + 4).sort((a, b) => a - b); return near[Math.floor(near.length / 2)]; });
  // The sidewalks beside it on bridges of their own: as far as they lie to either side.
  let left = o.w / 2 + RIM, right = o.w / 2 + RIM;
  for (const b of o.beside) for (const p of points(b, 2)) {
    let best = { d: Infinity, side: 0 };
    for (let k = 1; k < all.length; k++) {
      const { x: ax, z: az } = all[k - 1], { x: bx, z: bz } = all[k], ux = bx - ax, uz = bz - az, l = Math.hypot(ux, uz) || 1, t = Math.max(0, Math.min(1, ((p.x - ax) * ux + (p.z - az) * uz) / (l * l))), d = Math.hypot(ax + ux * t - p.x, az + uz * t - p.z);
      if (d < best.d) best = { d, side: Math.sign((p.z - az) * ux - (p.x - ax) * uz) };
    }
    // By a footway's own bridge only what joins it: the walk on the far side of the road has a bridge of its own (Utmarkveien).
    if (best.d < (o.foot ? 3.5 : 12)) { if (best.side < 0) left = Math.max(left, best.d + 1.3); else right = Math.max(right, best.d + 1.3); }
  }
  // How near the track the deck comes across its width, at each point: on a skew crossing its edge is over the track before its middle.
  const cross = all.map((q, k) => {
    const a = all[Math.max(0, k - 1)], b = all[Math.min(all.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
    return Math.min(...[-left, 0, right].map((o) => off(tracks.line, q.x + nx * o, q.z + nz * o).d));
  });
  // Over the cutting and a little to either side it lies at `top`, and from there goes over into dom1 no more steeply than CLIMB.
  const flat = all.flatMap((q, k) => (cross[k] < half + 2 ? [q.s] : []));
  const past = (s: number): number => Math.max(0, -s, s - o.length), away = (s: number): number => Math.max(0, Math.min(...flat.map((f) => Math.abs(s - f))));
  // Where a track runs on beside the road, that would keep it up far past the bridge, high above the land where it ends (Bjørnsletta): there it
  // comes down from the end of the bridge itself, as long as it clears the rails.
  const held = (s: number): boolean => { const e = all[s < 0 ? 0 : all.length - 1]; return o.top - CLIMB * away(e.s) - e.dtm > HELD; };
  const raised = med.map((y, k) => {
    if (!o.top) return y;
    const { s, x, z } = all[k], out = past(s), low = o.top - CLIMB * out; let d = away(s);
    if (!o.foot && out > d && held(s)) { const rail = off(tracks.line, x, z); if (rail.d > half + 2 || low - rail.y > ROOM) d = out; }
    return Math.max(o.top - CLIMB * d, Math.min(o.top + CLIMB * d, y));
  });
  const y = raised.map((_, k) => { const near = raised.slice(Math.max(0, k - 1), k + 2); return near.reduce((a, b) => a + b, 0) / near.length; });
  const spots: Spot3[] = all.map((q, k) => [Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100, Math.round(y[k] * 100) / 100]);
  // Along the line: where it is a bridge. Over the cutting, a metre onto its walls; a long deck where its own way is, as the map has it.
  const along: number[] = [0];
  for (let k = 1; k < spots.length; k++) along.push(along[k - 1] + Math.hypot(spots[k][0] - spots[k - 1][0], spots[k][1] - spots[k - 1][1]));
  const s0 = -all[0].s;
  const inside = all.flatMap((_, k) => (cross[k] < half + 1.2 ? [along[k]] : []));
  // Tracks further apart under it, with an island platform between them as at Bekkestua (WEST): the middle between them all the same.
  if (o.top && !inside.length && most < 24) return road(o, 24);
  if (o.top && !inside.length) throw new Error(`${o.name}: the road does not cross the track`);
  let span: [number, number] = o.top ? [Math.min(...inside) - 1, Math.max(...inside) + 1] : [s0 + 0.5, s0 + o.length - 0.5];
  if (o.top && o.foot) {
    const rails = o.tracks.flatMap((t) => points(t)), clear = (k: number): boolean => rails.every((r) => Math.hypot(r.x - spots[k][0], r.z - spots[k][1]) >= KEEP_OFF);
    const last = along.at(-1)!;
    if (span[0] < along[0] + LANDING) { let k = 0; while (k + 1 < spots.length && along[k + 1] <= LANDING && clear(k + 1)) k++; if (clear(0) && k > 0) span = [Math.max(span[0], along[k]), span[1]]; }
    if (span[1] > last - LANDING) { let k = spots.length - 1; while (k > 0 && along[k - 1] >= last - LANDING && clear(k - 1)) k--; if (clear(spots.length - 1) && k < spots.length - 1) span = [span[0], Math.min(span[1], along[k])]; }
  }
  // On past the slope of the cutting to firm land, as at Stordamveien, where it would end over the slope.
  if (o.top) {
    const firm = (s: number): boolean => { let k = 1; while (k < spots.length - 1 && along[k] < s) k++; const t = Math.max(0, Math.min(1, (s - along[k - 1]) / (along[k] - along[k - 1] || 1))); return all[k - 1].dtm + (all[k].dtm - all[k - 1].dtm) * t > spots[k - 1][2] + (spots[k][2] - spots[k - 1][2]) * t - MEET; };
    const reach = (from: number, way: number): number => { for (let d = 0; d <= REST; d += 0.5) { const s = from + way * d; if (s < along[0] + 1 || s > along.at(-1)! - 1) break; if (firm(s + way * 0.5)) return s; } return from; };
    span = [reach(span[0], -1), reach(span[1], 1)];
  }
  // Columns under a long deck, between the tracks.
  const piers: Pier[] = [];
  if (!o.top) for (let s = span[0] + BAY; s < span[1] - BAY / 2; s += BAY) {
    let k = 1; while (k < spots.length - 1 && along[k] < s) k++;
    const t = (s - along[k - 1]) / (along[k] - along[k - 1] || 1), x = spots[k - 1][0] + (spots[k][0] - spots[k - 1][0]) * t, z = spots[k - 1][1] + (spots[k][1] - spots[k - 1][1]) * t;
    if (o.tracks.every((tr) => points(tr).every((r) => Math.hypot(r.x - x, r.z - z) > CLEAR + Math.max(left, right)))) piers.push({ s, at: [-left / 2, right / 2], size: 0.45, head: 0.6 });
  }
  const deck: DeckPlan = {
    name: `${o.name.replace(/ over the track.*$/, '')} over the metro`, line: spots, half: SPLAY[o.name] ?? [left, right], span, beam: BEAM, thick: o.thick, walk: !o.foot, foot: o.foot || undefined,
    rails: o.foot ? ['bars', 'bars'] : ['wall', 'wall'], marks: o.foot ? undefined : [{ at: 0, dash: [3, 3] }], piers: piers.length ? piers : undefined, ...DRESS[o.id],
  };
  return { over: o, deck, tracks, half, island: island || undefined };
}

/** Where a road forks on its bridge, the deck is as wide as both arms: metres along, to the left and to the right. */
const SPLAY: Readonly<Record<string, DeckPlan['half']>> = { 'Traktorveien over Lambertseterbanen': [[0, 9.2, 4], [15, 9.2, 4], [23, 4, 4], [57, 4, 4]] };

/** How steeply a footway's deck runs to the height of a deck it joins. */
const JOIN = 0.07;
/** A footway's deck that ends on another, as the cycleways beside Haugerudhagan and north of Trosterud do, ends at that one's height: the road's first, then the ones before it. */
function join(all: readonly Road[]): readonly Road[] {
  const lines = all.map((r) => r.deck.line.map((q) => [...q] as [number, number, number]));
  const order = all.map((_, i) => i).sort((a, b) => Number(!!all[a].over.foot) - Number(!!all[b].over.foot) || a - b);
  order.forEach((i, n) => {
    if (!all[i].over.foot || !all[i].over.top) return;
    const line = lines[i], [s0, s1] = all[i].deck.span!, along: number[] = [0]; for (let k = 1; k < line.length; k++) along.push(along[k - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]));
    for (const [end, way] of [[s0, 1], [s1, -1]] as const) {
      let k = 1; while (k < line.length - 1 && along[k] < end) k++;
      const t = Math.max(0, Math.min(1, (end - along[k - 1]) / (along[k] - along[k - 1] || 1))), [x, z, y] = [0, 1, 2].map((c) => line[k - 1][c] + (line[k][c] - line[k - 1][c]) * t);
      for (const j of order.slice(0, n)) {
        const [a, b] = [lines[j][0], lines[j].at(-1)!]; if (Math.hypot(a[0] - x, a[1] - z) > 150 && Math.hypot(b[0] - x, b[1] - z) > 150) continue;
        const o = off(lines[j], x, z), gap = o.y - y; if (o.d > Math.max(...(all[j].deck.half as [number, number])) || Math.abs(gap) > 1.5) continue;
        const l = Math.max(2, Math.abs(gap) / JOIN); for (let m = 0; m < line.length; m++) { const d = (along[m] - end) * way; if (d < l) line[m][2] = Math.round((line[m][2] + gap * Math.min(1, 1 - d / l)) * 100) / 100; }
        break;
      }
    }
  });
  return all.map((r, i) => ({ ...r, deck: { ...r.deck, line: lines[i] } }));
}

export const ROADS: readonly Road[] = join(OVERS.map(road));
/** For decks.ts. */
export const ROAD_DECKS: readonly DeckPlan[] = ROADS.map((r) => r.deck);
