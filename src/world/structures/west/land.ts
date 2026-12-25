/**
 * The land round the small bridges and underpasses of plan.ts, finer than the map's 10 m grid, and the cuttings in it: Hoffselva in its bed,
 * the lane at Furulund and the cycle path at Sinsenterrassen through the banks of the line, and Lilleakerbanen between the abutments under
 * Ullernveien. The land is Kartverket's (survey.ts), laid level with the rails beside the track. No graphics: the worker that makes the ground uses it too.
 */
import { Cut } from '../../cuts/cut';
import { FINE_STEP, Site } from '../../cuts/site';
import { Deck, out } from '../../decks';
import { BED, BRANCH, CUTTING, DEEP, HOFF_CYCLES, HOFF_FOOT, HOFF_PATH, JAR_BRU, JAR_COVERED, JAR_ROAD, JAR_TRACKS, LANE, SINSEN_COVERED, SINSEN_PATH, STREAM, ULLERN_CYCLES, ULLERN_TRACKS, ULLERNVEIEN } from './plan';
import { SURVEYS, type Survey } from './survey';

/**
 * Where a rail is no more than so many metres off along x and along z, the land lies at its height, as the map's does, and climbs to
 * Kartverket's over BLEND more: so all of the squares of 5 m that have a point within 2 m of the rails lie level with them.
 */
const LEVEL = 7.3, BLEND = 3;

export const STREAM_CUT = new Cut({ name: 'Hoffselva at Hoff', kind: 'plain', line: STREAM.map(([x, z, y]) => [x, z, y - DEEP] as const), half: [BED, BED], covered: [], inner: 1, clear: 3, rail: 'none' });
export const LANE_CUT = new Cut({ name: 'The lane under Lilleakerbanen', kind: 'path', line: LANE, half: [2.4, 2.4], covered: [], inner: 2, clear: 3.2, meets: true, none: [[-1, 21, 26.4]], rail: 'bars' });
export const BRANCH_CUT = new Cut({ name: 'The lane north from under Lilleakerbanen', kind: 'path', line: BRANCH, half: [2.3, 2.3], covered: [], inner: 2, clear: 3.2, none: [[-1, 0, 4.6], [1, 0, 1.5]], rail: 'bars' });
export const TRACK_CUT = new Cut({ name: 'Lilleakerbanen under Ullernveien', kind: 'tram', line: ULLERN_TRACKS, half: [CUTTING, CUTTING], covered: [], inner: 4, clear: 5.5, meets: true, rail: 'bars' });
export const PATH_CUT = new Cut({ name: 'Cycle path under Trondheimsveien', kind: 'path', line: SINSEN_PATH, half: [2.2, 2.2], covered: [SINSEN_COVERED], inner: 1.9, clear: 2.5, meets: true });
/** Its floor lies a little under the rails, or it would hide the sleepers of the metro that shares them (tracks.ts). No railing where Jar bru goes over it. */
export const JAR_CUT = new Cut({ name: 'The track to Jar under the square', kind: 'tram', line: JAR_TRACKS.map(([x, z, y]) => [x, z, y - 0.035] as const), half: [4.6, 4.6], covered: [JAR_COVERED], inner: 4.3, clear: 5.25, flush: [[-1, 25.4, 38.5], [1, 25.4, 38.5]], rail: 'bars' });
// The lanes are cut as paths: a cutting for a road has two carriageways with a barrier between them (cuts/model.ts); the map's own lane is painted on their floor.

/** The land of a survey: Kartverket's, with the changes `shape` makes to each of its points. */
class Surveyed extends Site {
  constructor(s: Survey, cuts: readonly Cut[], shape: (x: number, z: number, h: number, near: Rail | undefined, at: (x: number, z: number) => number) => number) {
    const h = s.ground.trim().split(/\s+/).map((v) => 100 + Number(v) / 100), nx = s.nx, nz = h.length / nx;
    const at = (x: number, z: number): number => { // Kartverket's between its points
      const fx = Math.max(0, Math.min(nx - 1.001, (x - s.x0) / FINE_STEP)), fz = Math.max(0, Math.min(nz - 1.001, (z - s.z0) / FINE_STEP)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
      return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + nx] * (1 - u) + h[k + nx + 1] * u) * v;
    };
    const shaped = h.map((y, k) => { const x = s.x0 + (k % nx) * FINE_STEP, z = s.z0 + Math.floor(k / nx) * FINE_STEP; return shape(x, z, y, nearest(s.rails, x, z), at); });
    super(s.x0, s.z0, nx, shaped.map((y) => Math.round((y - 100) * 100)).join(' '), cuts);
  }
}
interface Rail { d: number; y: number; bridge: boolean }
function nearest(rails: readonly number[], x: number, z: number): Rail | undefined {
  let best: Rail | undefined;
  for (let i = 0; i < rails.length; i += 4) { const d = Math.max(Math.abs(rails[i] - x), Math.abs(rails[i + 1] - z)); if (d < (best?.d ?? LEVEL + BLEND)) best = { d, y: rails[i + 2], bridge: rails[i + 3] === 1 }; }
  return best;
}
/**
 * Level with the rails close to them, and on its own height further off. By a bridge a little lower, under the top of its deck (tracks.ts),
 * else the ground under the deck would be cut away, and the floor of the cutting with it.
 */
const byRails = (h: number, r: Rail | undefined): number => { if (!r) return h; const y = r.y - (r.bridge ? 0.17 : 0.03); return r.d < LEVEL ? y : y + ((h - y) * (r.d - LEVEL)) / BLEND; };

/** The land of the map, the cuttings going down into it, and raised by `lift` where it would not cover a tunnel. */
class Plain extends Site {
  constructor(box: readonly [number, number, number, number], cuts: readonly Cut[], private readonly lift: (x: number, z: number, coarse: number) => number) {
    const nx = (box[2] - box[0]) / FINE_STEP + 1, nz = (box[3] - box[1]) / FINE_STEP + 1;
    super(box[0], box[1], nx, Array(nx * nz).fill('0').join(' '), cuts);
  }
  override surface(x: number, z: number, coarse: number): number { return this.lift(x, z, coarse); }
}

/** A line to find places near, as far as w metres from it to either side: the decks' own find looks no further than their box. */
const near = (line: readonly (readonly [number, number, number])[], w: number): Deck => new Deck({ name: '', line, half: [w, w] });

/**
 * Under a bridge the land rises to just below it, on the walls its abutments are; where a deck lies on the ground it is as high as its
 * road, and a little way round its ends too, so that it comes down on it without a step.
 */
function under(decks: readonly Deck[], x: number, z: number): number | undefined {
  for (const d of decks) { const f = d.find(x, z, d.beam + 1.5); if (f) return d.open(f.s) ? f.y - d.thick - 0.1 : f.y - 0.03; }
  let best: { d: number; y: number } | undefined; // else the nearest end
  for (const d of decks) for (const s of [0, d.length]) { const q = d.at(s), a = Math.hypot(x - q.x, z - q.z) - Math.max(q.l, q.r); if (a < (best?.d ?? 5.5) && !d.open(s)) best = { d: a, y: q.y - 0.03 }; }
  return best?.y;
}

// ---------- Hoff ----------
const stream = near(STREAM_CUT.plan.line, BED + 2.5), footways = [HOFF_CYCLES, HOFF_FOOT, HOFF_PATH].map((p) => new Deck(p));
/** The banks of the stream: in the bed Kartverket's points lie low, and the land between them and the walls would dip, so it is taken from beside it. */
export const HOFF = new Surveyed(SURVEYS.hoff, [STREAM_CUT], (x, z, h, rail, at) => {
  const u = under(footways, x, z); if (u !== undefined && (!rail || rail.d > LEVEL)) return u;
  const f = stream.find(x, z);
  if (f && (!rail || rail.d > LEVEL)) { const q = stream.at(f.s), side = Math.sign(f.side) || 1, [bx, , bz] = out(q, side * (BED + 6)); h = Math.max(h, at(bx, bz)); }
  return byRails(h, rail);
});

// ---------- Furulund ----------
export const FURULUND = new Surveyed(SURVEYS.furulund, [LANE_CUT, BRANCH_CUT], (_x, _z, h, rail) => byRails(h, rail));

// ---------- Ullernveien ----------
const road = new Deck(ULLERNVEIEN), cycles = new Deck(ULLERN_CYCLES), tracks = near(ULLERN_TRACKS, 8);
/** Along the cutting, but for its ends, the land keeps Kartverket's slopes, and in it that of the slope beside it. */
export const ULLERN = new Surveyed(SURVEYS.ullernveien, [TRACK_CUT], (x, z, h, rail, at) => {
  const u = under([road, cycles], x, z); if (u !== undefined) return u;
  const t = tracks.find(x, z);
  if (t && t.s > LEVEL && t.s < tracks.length - LEVEL) {
    if (Math.abs(t.side) > CUTTING) return h;
    const q = tracks.at(t.s), [bx, , bz] = out(q, (Math.sign(t.side) || 1) * (CUTTING + 2.5)); return at(bx, bz);
  }
  return byRails(h, rail);
});

// ---------- Sinsenterrassen ----------
/** The map's land is level with the tram and the street over the tunnel; where its ends lie a little low it is raised to just cover its roof. */
const path = PATH_CUT.deck;
export const SINSENTERRASSEN = new Plain([2830, -1840, 2950, -1740], [PATH_CUT], (x, z, coarse) => {
  const f = path.find(x, z, 1.5); return f && PATH_CUT.covers(f.s) ? Math.max(coarse, f.y + PATH_CUT.plan.clear + 0.18) : coarse;
});

// ---------- Jar ----------
const overRoad = new Deck(JAR_ROAD), jarBru = [new Deck(JAR_BRU), overRoad], jar = near(JAR_TRACKS, 9), square = near(JAR_TRACKS, 14);
/** Over the tunnel the square, at least a little above its roof; beside the cutting Kartverket's banks, but not below the rails. */
export const JAR = new Surveyed(SURVEYS.jar, [JAR_CUT], (x, z, h, rail) => {
  // Bærumsveien goes through under the south part of the bridge, on Kartverket's own ground.
  const r = overRoad.find(x, z, overRoad.beam + 1.5); if (r && overRoad.open(r.s)) return byRails(h, rail);
  const u = under(jarBru, x, z); if (u !== undefined) return u;
  // and on over the top of the wall at the end of the tunnel
  const q = square.find(x, z); if (q && q.s > JAR_COVERED[0] && q.s < JAR_COVERED[1] + 4) return Math.max(h, q.y + JAR_CUT.plan.clear + 0.3);
  const t = jar.find(x, z); if (t && t.s > 4) return Math.max(h, t.y - 0.03);
  return byRails(h, rail);
});
/** Whether the tracks here have a tunnel of their own, not the one tracks.ts draws. */
export const lidded = (x: number, z: number): boolean => JAR.has(x, z);

/** The places, for land.ts. */
export const SITES: readonly Site[] = [HOFF, FURULUND, ULLERN, SINSENTERRASSEN, JAR];
/** Every cutting, for the models. */
export const CUTS: readonly Cut[] = [STREAM_CUT, LANE_CUT, BRANCH_CUT, TRACK_CUT, PATH_CUT, JAR_CUT];
