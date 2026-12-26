/**
 * Where the metro's tracks run side by side at different heights (LEVELS in tools/metro.mjs, survey.ts). Between Majorstuen and Frøen
 * Sognsvannsbanen's two lie low between concrete walls, with Holmenkollbanen's and Røabanen's on banks beside and over them; from Hasle to
 * Økern Lørenbanen comes up out of its tunnel between Grorudbanen's tracks. Each track out in the open there has a cutting of its own, plain
 * (its floor at the rails, with the map's track on it): tracks at one height share their floor; where one lies higher, a wall stands between
 * them, no nearer the lower track than a train needs, its top under the floor of the higher; and where the land beside stands higher than
 * the rails, a wall holds it back. Under a bridge the land stays below the deck. Kartverket's ground every 5 m round them. No graphics: the
 * worker that makes the ground uses it too.
 */
import { Cut } from '../../cuts/cut';
import { FINE_STEP, Site } from '../../cuts/site';
import { out, type Deck, type Spot3 } from '../../decks';
import { inside } from '../../index2d';
import { ground as stovner } from '../../areas/undergrounds/stovner/plan';
import { meet, OVER_PLACES } from './crossings';
import { FLYOVERS, type Flyover } from './flyovers';
import { LEVELS, type Level } from './survey';

/** The floor under the rails, below the ballast that tracks.ts lays; a track's bed to either side of its middle; and no wall nearer it than so much. */
const FLOOR = 0.05, HALF = 2.6, CLEAR = 2.15;
/** Tracks within so many metres of each other's height lie at one level, and those further off across than NEAR are not neighbours. */
const SAME = 0.5, NEAR = 12;
/** CLEAN2: tracks so far apart that a wall between them clears both; nearer, as where they part, they meet without one. */
const APART = 2 * CLEAR + 0.1;
/** The highest step between floors of tracks too close for a wall that clears both. */
const STEP_UP = 1.2;
/** Floors that meet lie so far over each other, so that the land beside the edge of one is the floor of the other. */
const LAP = 0.4;
/** From the rails of a bridge to the underside of its deck (tracks.ts), and the room left over the earth under it. */
const DECK = 0.9, EARTH = 0.15;
/** The cuttings end so far inside the land's box, before it goes over into the map's. */
const INSET = 12;
/** Stovner's land begins so many columns in, where that of Aasta Hansteens vei (crossings.ts) goes over into the map's, and its cutting there. */
const WEST: Readonly<Record<string, number>> = { Stovner: 2 };

/** At a flyover the land lies at the rails, and only the track that dives has a cutting: from its tunnel's mouth to where no other track lies more than SHARE over it and no land more than RISE. A stretch of so many points without either ends it. */
const SHARE = 0.08, RISE = 0.6, OUT = 5;
/** A step lower than this to the land beside its floor has no wall there: only what shows between the two is closed. */
const KERB = 0.4;
/** There the land lies level with a rail that is out of the cuttings and no more than so many metres off along x and along z, so that every square of 5 m that comes within 2 m of the rails does, and goes over into Kartverket's over BLEND more. */
const LEVEL = 7.3, BLEND = 3;

type P = { x: number; z: number; y: number };
const points = (l: readonly number[]): P[] => { const o: P[] = []; for (let i = 0; i + 2 < l.length; i += 3) o.push({ x: l[i], z: l[i + 1], y: l[i + 2] }); return o; };

/** One track's way through a place: its rails, and to either side the nearest other track across, if any, how far and how high. */
interface Run { rails: P[] }
/** What lies beside a track at one of its points, to one side. */
interface Beside { d: number; y: number; on?: readonly P[]; i?: number }

/** The nearest rails of other tracks across from a point of a run, to one side (-1 left, 1 right), as Deck's sides go. */
function beside(p: P, dx: number, dz: number, side: number, others: readonly P[][]): Beside | undefined {
  let best: Beside | undefined;
  for (const o of others) o.forEach((q, i) => {
    const along = (q.x - p.x) * dx + (q.z - p.z) * dz, across = ((q.x - p.x) * -dz + (q.z - p.z) * dx) * side;
    if (Math.abs(along) <= 2.5 && across >= 0.5 && across <= NEAR && across < (best?.d ?? Infinity)) best = { d: across, y: q.y, on: o, i }; // CLEAN2: and which point it is
  });
  return best;
}

/** CLEAN2: whether a track at another height finds this one beside it too, where it was found. One that crosses at a slant, as under the
 * flyover by Majorstuen, may lie beside this one but have this one ahead of it, with its own wall there: then this one has a wall too. */
function mutual(p: P, n: Beside, run: P[]): boolean {
  if (!n.on || n.i === undefined) return true;
  const o = n.on, q = o[n.i], a = o[Math.max(0, n.i - 1)], b = o[Math.min(o.length - 1, n.i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return Math.abs(q.y - p.y) < SAME || ([-1, 1] as const).some((side) => { const m = beside(q, (b.x - a.x) / l, (b.z - a.z) / l, side, [run]); return !!m && Math.abs(m.d - n.d) < 2; });
}

/** How far from the lower of two tracks `d` apart the wall between them stands. */
const wallAt = (d: number): number => Math.max(CLEAR, Math.min(HALF, d - CLEAR));

/** The cutting of one run, and which of its sides have a wall. `dug` is for a flyover: where it goes on into the tunnel, the track running through its end there, and the bare land. */
function cutOf(name: string, run: P[], others: readonly P[][], platforms: readonly number[][], dug?: { mouth: P; at: (x: number, z: number) => number }): Cut | undefined {
  if (run.length < 3) return undefined;
  let s = 0;
  const along = run.map((p, k) => (s += k ? Math.hypot(p.x - run[k - 1].x, p.z - run[k - 1].z) : 0));
  if (s < 6) return undefined;
  const mouth = dug?.mouth, half: [number, number, number][] = [], none: [-1 | 1, number, number][] = [], flush: [-1 | 1, number, number][] = [];
  const mark = (list: [-1 | 1, number, number][], side: -1 | 1, k: number): void => {
    const a = k ? (along[k - 1] + along[k]) / 2 : 0, b = k < run.length - 1 ? (along[k] + along[k + 1]) / 2 : s, last = list.filter((r) => r[0] === side).at(-1);
    if (last && Math.abs(last[2] - a) < 0.01) last[2] = b; else list.push([side, a, b]);
  };
  run.forEach((p, k) => {
    const a = run[Math.max(0, k - 1)], b = run[Math.min(run.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
    const w = ([-1, 1] as const).map((side) => {
      // At a flyover the tracks beside it lie on the land: a wall to that, no nearer either track than a train needs.
      if (dug) {
        const n = beside(p, dx, dz, side, others), o = n ? wallAt(n.d) : HALF;
        if ((n && n.d < LEVEL + HALF ? n.y - FLOOR : dug.at(p.x - dz * (o + 1) * side, p.z + dx * (o + 1) * side)) - p.y < KERB) mark(none, side, k);
        return o;
      }
      // CLEAN2: a track at another height that does not find this one beside it too (mutual) has no floor that meets this one's: a wall.
      // Not at the ends of a run, where a bridge goes on from it.
      const found = beside(p, dx, dz, side, others), n = found && found.d >= APART && k > 1 && k < run.length - 2 && !mutual(p, found, run) ? null : found;
      if (n === null) return HALF; // its own wall, at its own width
      if (!n) {
        // Out to the far edge of a platform beside it.
        let far = HALF;
        for (let o = HALF; o < 9; o += 0.5) { const x = p.x - dz * o * side, z = p.z + dx * o * side; if (platforms.some((q) => inside(x, z, q))) far = o + 0.3; }
        return far;
      }
      // At one height their floors meet halfway, a little over each other, with no wall.
      if (Math.abs(n.y - p.y) < SAME) { mark(none, side, k); return n.d / 2 + LAP; }
      // Too close for a wall that clears both, as where they part at a junction: they meet halfway, with a low step up from the lower; where
      // that would be higher, as where one goes up onto a bridge, the lower reaches a little under the higher instead.
      if (n.d < APART && Math.abs(n.y - p.y) < STEP_UP + 0.5) { // CLEAN2: not so high, where the land between would stand as a cliff without a wall
        if (n.y > p.y && n.y - p.y < STEP_UP) { mark(flush, side, k); return n.d / 2; }
        mark(none, side, k); return n.y > p.y ? n.d / 2 + LAP : n.d / 2;
      }
      const at = wallAt(n.d);
      if (n.y > p.y) { mark(flush, side, k); return at; }
      mark(none, side, k); return n.d - at;
    });
    half.push([along[k], w[0], w[1]]);
  });
  const line: Spot3[] = run.map((p) => [p.x, p.z, p.y - FLOOR]);
  return new Cut({ name, kind: 'plain', line, half, covered: [], inner: 1, clear: 5, meets: !mouth, rail: 'bars', none, flush, ...(mouth && { low: (x: number, z: number) => (Math.hypot(x - mouth.x, z - mouth.z) < HALF + 1 ? mouth.y - FLOOR : Infinity) }) });
}

/** Kartverket's land round the tracks, with the ends of the roads' decks that lie on it (crossings.ts) where the road comes down to them. */
class Levelled extends Site {
  constructor(l: Level, heights: readonly number[], cuts: readonly Cut[], private readonly decks: readonly Deck[], private readonly tracks: readonly P[][], /** A flyover: the land in its cuttings is what lies beside their walls. */ private readonly over: boolean) {
    super(l.x0, l.z0, l.nx, heights.map((y) => Math.round((y - 100) * 100)).join(' '), cuts); this.uncover(tracks);
  }
  /** The land as if nothing were dug, but in a cutting its floor, and so for a metre beside it where it has no wall. Not at a flyover, where the track beside the wall has no floor of its own that the land could reach. */
  override surface(x: number, z: number, coarse: number): number {
    if (this.over) return this.flat(x, z, coarse);
    for (const c of this.cuts) { const f = c.deck.find(x, z); if (f) return f.y; }
    for (const c of this.cuts) { const f = c.deck.find(x, z, 1); if (f && !c.walled(f.side < 0 ? -1 : 1, f.s)) return f.y; }
    let h = super.surface(x, z, coarse);
    for (const d of this.decks) h = meet(d, x, z, h);
    // Kartverket's land up to a metre under the rails right beside a track, where no floor reaches, comes up to the bed: the corners of the 5 m squares there.
    let d = 36, y = -Infinity; for (const t of this.tracks) for (const p of t) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; y = p.y; } }
    return y - h > FLOOR && y - h < 1.2 ? y - FLOOR : h;
  }
  /** The land on the two flat triangles that each square of 5 m is drawn with (Site.fine), so that what closes the edges of a cutting meets it. Not by the edges of the box, where it goes over into the map's. */
  private flat(x: number, z: number, coarse: number): number {
    const b = this.box, S = FINE_STEP, X = Math.floor(x / S) * S, Z = Math.floor(z / S) * S, u = (x - X) / S, v = (z - Z) / S, at = (a: number, c: number): number => super.surface(X + a * S, Z + c * S, coarse);
    if (X < b[0] + 2 * S || Z < b[1] + 2 * S || X > b[2] - 3 * S || Z > b[3] - 3 * S || (!u && !v)) return super.surface(x, z, coarse);
    return u + v < 1 ? at(0, 0) * (1 - u - v) + at(1, 0) * u + at(0, 1) * v : at(1, 1) * (u + v - 1) + at(0, 1) * (1 - u) + at(1, 0) * (1 - v);
  }
}

/** One place: its land and the cuttings of its tracks. */
export interface LevelPlace { level: Level; site: Site; cuts: readonly Cut[]; rails: readonly P[][]; decks: readonly P[][] }

/** The part of a track that dives at one end, from there to where it is up at the land and the tracks beside it. `at` is the bare land. */
function dive(run: P[], others: readonly P[][], at: (x: number, z: number) => number): P[] {
  const down = run[0].y < run[run.length - 1].y, l = down ? run : [...run].reverse(); let end = 0;
  for (let k = 0; k < l.length && k - end <= OUT; k++) {
    const p = l[k], a = l[Math.max(0, k - 1)], b = l[Math.min(l.length - 1, k + 1)], n = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / n, dz = (b.z - a.z) / n;
    if (([-1, 1] as const).some((side) => { const o = beside(p, dx, dz, side, others); return (o && o.y - p.y > SHARE) || at(p.x - dz * 4 * side, p.z + dx * 4 * side) - p.y > RISE; })) end = k;
  }
  const kept = l.slice(0, end + 1); return down ? kept : kept.reverse();
}

function levelled(all: Level | Flyover): LevelPlace {
  const drop = WEST[all.name] ?? 0, l: Level = { ...all, x0: all.x0 + drop * FINE_STEP, nx: all.nx - drop, ground: all.ground.trim().split(/\s+/).filter((_, k) => k % all.nx >= drop).join(' ') };
  const h = l.ground.trim().split(/\s+/).map((v) => 100 + Number(v) / 100), nx = l.nx, nz = h.length / nx;
  const box = [l.x0, l.z0, l.x0 + (nx - 1) * FINE_STEP, l.z0 + (nz - 1) * FINE_STEP] as const;
  const open = l.tracks.filter((t) => !t.bridge).map((t) => points(t.rails)), decks = l.tracks.filter((t) => t.bridge).map((t) => points(t.rails));
  const platforms = l.platforms.map((p) => [...p]);
  // Each track in pieces within the box.
  const runs: Run[] = [];
  for (const t of open) {
    let cur: P[] = [];
    for (const p of t) {
      if (p.x > box[0] + (WEST[l.name] ? 1 : INSET) && p.x < box[2] - INSET && p.z > box[1] + INSET && p.z < box[3] - INSET) cur.push(p);
      else { if (cur.length) runs.push({ rails: cur }); cur = []; }
    }
    if (cur.length) runs.push({ rails: cur });
  }
  // A track goes on from one edge of the map's into the next: one cutting, without ends between them. At a junction the straightest goes on.
  const dir = (a: P, b: P): [number, number] => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; };
  for (let joined = true; joined;) {
    joined = false;
    let best: { a: Run; b: Run; cos: number } | undefined;
    for (const a of runs) for (const b of runs) {
      if (a === b || a.rails.length < 2 || b.rails.length < 2) continue;
      const end = a.rails[a.rails.length - 1], start = b.rails[0];
      if (Math.hypot(end.x - start.x, end.z - start.z) > 0.3 || Math.abs(end.y - start.y) > 0.05) continue;
      const u = dir(a.rails[a.rails.length - 2], end), v = dir(start, b.rails[1]), cos = u[0] * v[0] + u[1] * v[1];
      if (cos > 0.9 && cos > (best?.cos ?? 0)) best = { a, b, cos };
    }
    if (best) { best.a.rails.push(...best.b.rails.slice(1)); runs.splice(runs.indexOf(best.b), 1); joined = true; }
    // The same the other way round.
    if (!joined) for (const r of runs) for (const o of runs) {
      if (joined || r === o || r.rails.length < 2 || o.rails.length < 2) continue;
      const [ea, eb] = [r.rails[r.rails.length - 1], o.rails[o.rails.length - 1]], [sa, sb] = [r.rails[0], o.rails[0]];
      if (Math.hypot(ea.x - eb.x, ea.z - eb.z) < 0.3 && Math.abs(ea.y - eb.y) < 0.05) {
        const u = dir(r.rails[r.rails.length - 2], ea), v = dir(eb, o.rails[o.rails.length - 2]);
        if (u[0] * v[0] + u[1] * v[1] > 0.9) { r.rails.push(...o.rails.reverse().slice(1)); runs.splice(runs.indexOf(o), 1); joined = true; }
      } else if (Math.hypot(sa.x - sb.x, sa.z - sb.z) < 0.3 && Math.abs(sa.y - sb.y) < 0.05) {
        const u = dir(o.rails[1], sb), v = dir(sa, r.rails[1]);
        if (u[0] * v[0] + u[1] * v[1] > 0.9) { r.rails.unshift(...o.rails.slice(1).reverse()); runs.splice(runs.indexOf(o), 1); joined = true; }
      }
    }
  }
  // The land: under a bridge, nearer its deck than any rails on the ground, below the deck; in a cutting, where it has a wall, as the land
  // beyond the wall lies, so that what is left of it meets the wall's top, and where it has none, at its floor.
  const grid = h.map((y, k) => {
    const x = box[0] + (k % nx) * FINE_STEP, z = box[1] + Math.floor(k / nx) * FINE_STEP;
    const ground = Math.min(...open.flat().map((q) => Math.hypot(q.x - x, q.z - z)));
    for (const d of decks) for (const q of d) { const o = Math.hypot(q.x - x, q.z - z); if (o < 5 && o < ground) y = Math.min(y, q.y - DECK - EARTH); }
    return y;
  });
  const at = (x: number, z: number): number => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - box[0]) / FINE_STEP)), fz = Math.max(0, Math.min(nz - 1.001, (z - box[1]) / FINE_STEP)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
    return (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + nx] * (1 - u) + grid[k + nx + 1] * u) * v;
  };
  const low = 'low' in all ? all.low.map(([x, z]) => runs.find((r) => [r.rails[0], r.rails[r.rails.length - 1]].some((q) => Math.hypot(q.x - x, q.z - z) < 1))) : undefined;
  const cuts = runs.flatMap((r, i) => {
    const name = `${l.name}, track ${i + 1}`, others = open.filter((t) => !t.some((q) => r.rails.includes(q)));
    if (!low) return cutOf(name, r.rails, others, platforms) ?? [];
    if (!low.includes(r)) return [];
    const run = dive(r.rails, others, at), [a, b] = [run[0], run[run.length - 1]];
    return cutOf(name, run, others, platforms, { mouth: a.y < b.y ? a : b, at }) ?? [];
  });
  const floorAt = (x: number, z: number): number | undefined => { for (const c of cuts) { const f = c.deck.find(x, z); if (f) return f.y; } return undefined; };
  const up = low ? open.flat().filter((p) => floorAt(p.x, p.z) === undefined) : [];
  const shaped = grid.map((y, k) => {
    const x = box[0] + (k % nx) * FINE_STEP, z = box[1] + Math.floor(k / nx) * FINE_STEP, own = stovner(x, z);
    if (own !== undefined) return own;
    // At a flyover the land goes on from the floor where a cutting begins, away from the tunnel.
    if (low) for (const c of cuts) { const f = c.deck.find(x, z), begin = c.deck.at(0).y > c.deck.at(c.deck.length).y ? 0 : c.deck.length; if (f && Math.abs(f.s - begin) < FINE_STEP * Math.SQRT2) return f.y; }
    let d = LEVEL + BLEND, by: number | undefined; for (const p of up) { const o = Math.max(Math.abs(p.x - x), Math.abs(p.z - z)); if (o < d) { d = o; by = p.y - FLOOR; } }
    if (by !== undefined && d <= LEVEL) return by;
    if (by !== undefined) y = by + ((y - by) * (d - LEVEL)) / BLEND;
    for (const c of cuts) {
      const f = c.deck.find(x, z); if (!f) continue;
      const side = f.side < 0 ? -1 : 1;
      if (!c.walled(side, f.s)) return f.y;
      const q = c.deck.at(f.s), [bx, , bz] = out(q, side * ((side < 0 ? q.l : q.r) + 2.5));
      return floorAt(bx, bz) ?? at(bx, bz);
    }
    return y;
  });
  const lifted = OVER_PLACES.filter((p) => !p.cut && p.road.deck.line.every(([x, z]) => x > box[0] && x < box[2] && z > box[1] && z < box[3])).map((p) => p.deck);
  return { level: l, site: new Levelled(l, shaped, cuts, lifted, open, !!low), cuts, rails: open, decks };
}

export const LEVEL_PLACES: readonly LevelPlace[] = [...LEVELS, ...FLYOVERS].map(levelled);
