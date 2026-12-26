/**
 * The outside cameras underground. In a tube the camera follows the train from behind along the track, on its middle line and under the
 * roof, so that it never ends up in the rock; in the open it is the usual camera of main.ts. The one eases into the other over the EASE metres
 * of track before the middle of the train goes in at a portal, as from there on the usual camera sees only the hill, and over those after the
 * camera itself has come out. The tubes are those tracks.ts draws: no lower than LOWEST over the metro's rails and
 * CEILING over a tram's, but for one that passes under the metro (lowTube there), at least 2 m to either side, and wider over a platform. Those with a model of their own (land.ts) say how
 * high they are themselves. No graphics: tests/tunnelcam.test.ts checks it against the tubes as drawn.
 */
import type { NetworkData } from '../map';
import { platformOf } from '../sim/cars';
import type { Pose } from '../sim/types';
import { EDGE, TUNNEL, floor as platform, toStation } from '../world/areas/majorstuen/plan';
import { cover } from '../world/areas/undergrounds/shells';
import { roof } from '../world/land';
import { CEILING, knowLowTubes, LOWEST, lowTube, squeezed } from '../world/tracks';

/** The track the train is on, behind it as well as ahead: sim/railpath.ts. */
export interface Way { pose(s: number): Pose; locate(s: number): { edge: number; dir: 1 | -1; s: number } }
export interface Spot { x: number; y: number; z: number }
/** The height of the land. */
type Ground = (x: number, z: number) => number | undefined;
export interface Shot { eye: Spot; look: Spot }

/** Over how many metres of track outside a portal the camera eases between the tube and the open. */
export const EASE = 40;
/** How far the line of sight may stray from the middle of the track: the walls of a tube are at least 2 m out. */
export const STRAY = 1.4;
/** How far the camera keeps under the roof. */
const ROOM = 0.5;
/** The highest the camera goes over the rails in a tube, and how high up the train it looks. */
const HIGH = 4.6, AIM = 1.9;
/** How high over the rails it is clear of the roof of any train. */
const OVER = 4.05;
/** How near it may come to the end of the train, and how far up the train it looks at most. */
const NEAREST = 4, ALONG = 12;
/** How far aside it moves in a hall over a platform, and over how many metres it does so. */
const ASIDE = 1.1, RAMP = 10;
/** How fast the camera comes nearer on a curve, and goes back after it, metres a second. */
const IN = 14, OUT = 3;
/** How much its height over the rails changes at most, metres for each metre of track, and from how far off it does so for a lower roof. */
const SLOPE = 0.15, AHEAD = 20;
/** Half the width of a tube, as tested by inside(): a little less than the narrowest drawn. */
const HALF = 2.1;
/** How far the camera may move in a picture beside the train's own movement before it counts as a jump, metres. */
const JUMP = 1.2;
/** How far to the right of the track the camera beside the line hangs in a tube. */
const POST = 1.4;
/** Over how many seconds a jump is spread. */
const SPREAD = 1.3;
const CELL = 10;

/** A hall over a platform: from where to where along its edge (from node a), on which side, and how wide. As tracks.ts has them. */
interface Hall { from: number; to: number; side: 1 | -1; w: number }

/** The lowest thing overhead above y. The portals at Majorstuen are the station's own, and their lid is lower than any other: see walls() in majorstuen/station.ts. */
function overhead(x: number, z: number, y: number): number | undefined {
  const a = roof(x, z, y), [s, d] = toStation(x, z);
  if (s < TUNNEL.s - 0.3 || s > 0.1 || d < EDGE.west - 0.5 || d > EDGE.east + 0.5) return a;
  const lid = platform(0) - 0.13; return lid > y ? Math.min(lid, a ?? lid) : a;
}

const smooth = (t: number): number => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

export class Tubes {
  /** Halls by edge. */
  private readonly halls = new Map<number, Hall[]>();
  /** Pieces of tube in squares of 10 m: edge and sample pairs. */
  private readonly cells = new Map<number, number[]>();
  private readonly step: number[];
  /** How far behind the end of the train the camera is now, and how far up the train it looks: it comes in on curves and goes back after. */
  private back = NaN;
  private along = NaN;
  /** Which way round the train it eases, in radians, so that it does not change sides on the way. NaN in the open. */
  private turn = NaN;
  /** The last picture: where it would have the camera, where it had it, what it looked at, and what is left of a jump to make up. */
  private last?: { raw: Spot; eye: Spot; look: Spot; off: Spot; age: number; held: boolean };

  constructor(private readonly net: NetworkData) {
    this.step = net.edges.map((e) => e.length / Math.max(1, e.y.length - 1));
    knowLowTubes(net);
    for (const s of net.stops) {
      const e = net.edges[s.edge];
      if (!e?.third || !e.tunnel || s.own) continue;
      for (const q of platformOf(net, s).stretches) if (net.edges[q.edge]?.tunnel) push(this.halls, q.edge, { from: q.from - 6, to: q.to + 6, side: (s.side * q.dir) as 1 | -1, w: 4.6 });
    }
    net.edges.forEach((e, edge) => {
      if (!e.tunnel) return;
      for (let i = 1; i < e.y.length; i++) {
        const a = cell(e.p[i * 2 - 2], e.p[i * 2 - 1]), b = cell(e.p[i * 2], e.p[i * 2 + 1]);
        push(this.cells, a, edge, i); if (b !== a) push(this.cells, b, edge, i);
      }
    });
  }

  /** Whether a place on the track is in a tunnel. */
  private under(way: Way, s: number): boolean { return !!this.net.edges[way.locate(s).edge]?.tunnel; }

  /** How far along the track the nearest tube is from a stretch of it: 0 with any of it in one, EASE if there is none nearer than that. */
  private reach(way: Way, from: number, to: number): number {
    if (this.under(way, to)) return 0;
    for (let s = from; s < to; s += 2) if (this.under(way, s)) return 0;
    let best = EASE;
    for (const [s, dir] of [[to, 1], [from, -1]]) {
      for (let k = 1; k * 2 < best + 2; k++) {
        if (!this.under(way, s + dir * k * 2)) continue;
        let lo = k * 2 - 2, hi = k * 2; // where the portal is, to a millimetre
        for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; if (this.under(way, s + dir * m)) hi = m; else lo = m; }
        best = Math.min(best, hi);
        break;
      }
    }
    return best;
  }

  /** How much of the camera is the tube's, for a camera over `from` on the track and a train with its middle at `to`: 1 with a tunnel anywhere between, 0 with none within EASE metres. */
  weight(way: Way, from: number, to = from): number { return 1 - smooth(this.reach(way, from, to) / EASE); }

  /**
   * How high the roof is over the rails at p, `s` metres along an edge. That of a metro tube is lower where the land lies shallow over it
   * (tracks.ts, shallow()). In stations it is taken to be as low as it gets anywhere: many have a false ceiling (undergrounds/halls.ts), at
   * Stovner the hall itself is that low (undergrounds/shells.ts), and at Stortinget the ticket hall crosses the tracks.
   */
  private roof(edge: number, s: number, p: Pose, ground?: Ground): number {
    const e = this.net.edges[edge];
    let r = CEILING;
    if (e?.tunnel && e.third) {
      for (const o of [-2.6, 0, 2.6]) { const g = (ground?.(p.x - p.dz * o, p.z + p.dx * o) ?? -1e3) - p.y; r = Math.min(r, squeezed(g) ?? Math.max(LOWEST, g - 1.1)); }
      if (cover(this.net, edge, s) || this.halls.get(edge)?.some((h) => s > h.from - 2 && s < h.to + 2)) r = LOWEST;
    }
    if (e?.tunnel && !e.third) r = Math.min(r, (lowTube(p.x, p.z, p.y) ?? Infinity) - p.y); // under a metro track, as in the Øraker tunnel
    const o = overhead(p.x, p.z, p.y + 1); return o === undefined ? r : Math.min(r, o - p.y);
  }
  /** How high over the rails there is room for the camera at s, with nothing said of what is next to it. */
  private room(way: Way, s: number, ground?: Ground): number {
    const at = way.locate(s);
    return Math.max(AIM, Math.min(HIGH, this.roof(at.edge, at.s, way.pose(s), ground) - ROOM));
  }
  /** How high over the rails the camera is at s: it sinks before a lower roof, and rises after it. */
  private height(way: Way, s: number, ground?: Ground): number {
    let r = this.room(way, s, ground);
    for (let q = Math.ceil((s - AHEAD) / 2) * 2; q <= s + AHEAD; q += 2) r = Math.min(r, this.room(way, q, ground) + Math.max(0, Math.abs(q - s) - 2) * SLOPE); // low as far as 2 m past a frame
    return r;
  }

  /** How far to the right of the way the camera stands at s: aside over a platform, eased in and out. */
  private aside(way: Way, s: number): number {
    const at = way.locate(s), list = this.halls.get(at.edge);
    if (!list) return 0;
    for (const h of list) if (at.s > h.from && at.s < h.to) return h.side * at.dir * ASIDE * smooth(Math.min(at.s - h.from, h.to - at.s) / RAMP);
    return 0;
  }

  /** The farthest the line of sight from `from` to `to`, both on the track and `a` and `b` metres to its right, strays from the track between. */
  static stray(way: Way, from: number, to: number, a = 0, b = 0): number {
    const p = way.pose(from), q = way.pose(to), ax = p.x - p.dz * a, az = p.z + p.dx * a, ux = q.x - q.dz * b - ax, uz = q.z + q.dx * b - az, l2 = ux * ux + uz * uz || 1;
    let most = 0;
    for (let s = from + 1; s < to; s += 1) {
      const r = way.pose(s), t = Math.max(0, Math.min(1, ((r.x - ax) * ux + (r.z - az) * uz) / l2));
      most = Math.max(most, Math.hypot(ax + ux * t - r.x, az + uz * t - r.z));
    }
    return most;
  }

  /**
   * The camera in the tube: `rear` is where the end of the train is on the way, `want` how far behind it the camera would be, and `dt` the
   * time since the last picture (0 to settle at once). It comes nearer where the track curves, so that it still sees the train past the wall.
   */
  chase(way: Way, rear: number, length: number, want: number, dt = 0, ground?: Ground): Shot & { s: number } {
    want = Math.max(NEAREST, want);
    let ahead = Math.min(ALONG, length * 0.35), best = NEAREST;
    for (; ahead > 3; ahead -= 3) {
      let d = NEAREST;
      while (d < want && Tubes.stray(way, rear - Math.min(want, d + 1), rear + ahead) <= STRAY) d = Math.min(want, d + 1);
      if (d > NEAREST || Tubes.stray(way, rear - d, rear + ahead) <= STRAY) { best = d; break; }
    }
    ahead = Math.max(3, ahead);
    const ease = (now: number, to: number): number => (!(now >= 0) || dt <= 0 ? to : to < now ? Math.max(to, now - IN * dt) : Math.min(to, now + OUT * dt));
    this.back = ease(this.back, best); this.along = ease(this.along, ahead);
    const s = rear - this.back, p = way.pose(s), side = this.aside(way, s), q = way.pose(rear + this.along), up = this.height(way, s, ground);
    return { s, eye: { x: p.x - p.dz * side, y: p.y + up, z: p.z + p.dx * side }, look: { x: q.x, y: q.y + AIM, z: q.z } };
  }

  /**
   * The outside camera for a train whose end is at `rear`: `open` is where main.ts would put it in the open. Undefined where the tube
   * is too far to matter, so that nothing changes there. `ground` is the height of the land. Out of a tube the camera first rises and
   * then swings round to its place, and the other way before one, so that it clears the walls of the cutting.
   */
  view(way: Way, rear: number, length: number, want: number, open: Shot, dt: number, ground: Ground): Shot | undefined {
    const near = this.chase(way, rear, length, want, dt, ground), far = this.reach(way, near.s, rear + length / 2) / EASE;
    // Over the land, rising well before the wall of a cutting, and over the roof of the train where the camera swings across it.
    const floor = (x: number, y: number, z: number): number => {
      let low = this.inside(x, y, z, ground) ? -1e3 : (ground(x, z) ?? -1e3) + 0.6;
      if (low > -1e3 && far > 0 && far < 1) {
        let rise = 0;
        for (let k = 0; k < 48; k++) { const d = 1.5 * (1 + (k % 4)), a = (Math.floor(k / 4) * Math.PI) / 6; rise = Math.max(rise, (ground(x + Math.cos(a) * d, z + Math.sin(a) * d) ?? -1e3) + 0.6 - 0.8 * d - low); }
        low += rise * smooth(far * 2.5) * smooth((1 - far) * 5);
      }
      if (far > 0) for (let s = rear; s <= rear + length; s += 2) {
        const p = way.pose(s), on = (x - p.x) * p.dx + (z - p.z) * p.dz, side = Math.abs((z - p.z) * p.dx - (x - p.x) * p.dz);
        if (Math.abs(on) <= 1.2 && side < 2.8) low = Math.max(low, p.y + OVER * smooth((2.8 - side) / 1.1));
      }
      return low;
    };
    if (far >= 1) {
      this.back = this.along = this.turn = NaN;
      if (this.last && dt > 0 && this.last.age + dt < SPREAD) return this.steady(open, dt, floor, false); // a jump on the way out, to make up yet
      this.last = undefined; return undefined;
    }
    const ax = open.eye.x - open.look.x, az = open.eye.z - open.look.z, bx = near.eye.x - near.look.x, bz = near.eye.z - near.look.z;
    // Round the train and not through it: which way round is kept to while it eases, though the track curves.
    const turn = Math.atan2(ax * bz - az * bx, ax * bx + az * bz), full = Math.PI * 2;
    this.turn = Number.isNaN(this.turn) ? turn : turn + Math.round((this.turn - turn) / full) * full;
    let shot: Shot = near;
    if (far > 0) {
      const u = smooth(far), up = smooth(far * 2), out = smooth((far - 0.2) / 0.8), mix = (a: number, b: number, k: number): number => a + (b - a) * k;
      const look = { x: mix(near.look.x, open.look.x, u), y: mix(near.look.y, open.look.y, u), z: mix(near.look.z, open.look.z, u) };
      const to = Math.atan2(bz, bx) - this.turn * out, l = mix(Math.hypot(bx, bz), Math.hypot(ax, az), out);
      const eye = { x: look.x + Math.cos(to) * l, y: mix(near.eye.y, open.eye.y, up), z: look.z + Math.sin(to) * l };
      shot = { eye, look };
    }
    return this.steady(shot, dt, floor);
  }

  /** Whether a bridge or a roof lies between the camera as it was and where it would be: it stays under it until it is out from there. */
  private held(was: Spot, at: Spot): boolean { const o = overhead(at.x, at.z, was.y); return o !== undefined && at.y > o - ROOM; }

  /**
   * The usual camera moves in one go where a house or a bridge comes in its way. While it eases, that is spread over SPREAD
   * seconds instead; from a jump of the train itself, as on a fast travel, it settles at once.
   */
  private steady(shot: Shot, dt: number, floor: (x: number, y: number, z: number) => number, near = true): Shot {
    const { eye, look } = shot, go = (p: Spot, q: Spot): Spot => ({ x: p.x - q.x, y: p.y - q.y, z: p.z - q.z }), size = (p: Spot): number => Math.hypot(p.x, p.y, p.z);
    const step = this.last && dt > 0 ? go(look, this.last.look) : undefined, moved = step ? size(step) : 0, was = step && moved < 12 ? this.last : undefined;
    let off = { x: 0, y: 0, z: 0 }, age = SPREAD;
    if (was && step) {
      const jump = size(go(go(eye, was.raw), step)) > JUMP + moved * 2, out = was.held && !this.held(was.eye, eye);
      if (near && (jump || out)) { off = go(was.eye, go(eye, step)); age = 0; } else { off = was.off; age = was.age + dt; }
    }
    const k = 1 - smooth(age / SPREAD), at = { x: eye.x + off.x * k, y: eye.y + off.y * k, z: eye.z + off.z * k };
    const low = floor(at.x, at.y, at.z), held = !!was && this.held(was.eye, at);
    at.y = Math.max(low, held ? Math.min(overhead(at.x, at.z, was.eye.y)! - ROOM, was.eye.y + step!.y + 15 * dt) : at.y);
    this.last = { raw: eye, eye: at, look, off, age, held };
    return { eye: at, look };
  }

  /**
   * The camera that waits beside the line for the train: in a tube it hangs under the roof, over the edge of the train's own, as there is
   * no room between the train and the wall on a curve. It waits no farther ahead than it can see the train come round one. Undefined in
   * the open, where main.ts places it as ever.
   */
  lineside(way: Way, s: number, at: number, ground?: Ground): { s: number; eye: Spot } | undefined {
    if (!this.under(way, at)) return undefined;
    // Where the roof is too low to hang over a train, as by the portals at Majorstuen, it waits before that, or else past it.
    const low = (q: number): boolean => this.room(way, q, ground) < 3.85;
    if (low(at)) { let a = at, b = at; while (low(a) && at - a < 60) a--; while (low(b) && b - at < 60) b++; at = this.under(way, a) && !low(a) ? a : this.under(way, b) && !low(b) ? b : at; }
    let ahead = at - s;
    while (ahead > 15 && Tubes.stray(way, s, s + ahead, 0, POST) > 1.8) ahead -= 5;
    // Over a platform if there is one, as columns may stand between the tracks.
    const p = way.pose(s + ahead), side = (Math.sign(this.aside(way, s + ahead)) || 1) * POST;
    return { s: s + ahead, eye: { x: p.x - p.dz * side, y: p.y + Math.max(3.95, this.height(way, s + ahead, ground)), z: p.z + p.dx * side } };
  }

  /**
   * The same in the open: beside the track, but in a cutting, whose walls stand close to the rails, over the edge of the train as in a tube,
   * and not under a bridge.
   */
  static trackside(way: Way, s: number, at: number, ground: Ground): { s: number; eye: Spot } {
    const beside = (q: number, side: number, up: number): Spot => { const p = way.pose(q); return { x: p.x - p.dz * side, y: p.y + up, z: p.z + p.dx * side }; };
    const eye = beside(at, 4.6, 2.2);
    if ((ground(eye.x, eye.z) ?? -1e3) < eye.y - 0.8) return { s: at, eye };
    let ahead = at - s;
    while (ahead > 15 && Tubes.stray(way, s, s + ahead, 0, POST) > 1.8) ahead -= 5;
    const over = (q: number): boolean => { const e = beside(q, POST, 0); return roof(e.x, e.z, e.y + 1) !== undefined || (ground(e.x, e.z) ?? -1e3) > e.y + 3.6; };
    for (let d = 0; d <= 60; d += 5) { const free = [ahead - d, ahead + d].find((a) => a > 10 && !over(s + a)); if (free !== undefined) { ahead = free; break; } }
    const near = beside(s + ahead, POST, 4.4);
    return { s: s + ahead, eye: { ...near, y: Math.max(near.y, (ground(near.x, near.z) ?? -1e3) + 1.8) } }; // up on the land, if all of it is covered
  }

  /**
   * The same for a camera at x, y, z that follows somebody `at` a place, as the car or a bicycle: in the tube with them, however high it would
   * be, and still in it when they have come out in front of the portal. Undefined up on the land over a tube.
   */
  after(x: number, y: number, z: number, at: Spot, ground: Ground): { low: number; high: number } | undefined {
    if (this.inside(at.x, at.y, at.z, ground)) return this.inside(x, at.y, z, ground);
    return at.y < (ground(x, z) ?? -1e3) - 0.5 ? this.inside(x, y, z, ground) ?? this.inside(x, at.y, z, ground) : undefined;
  }

  /** The tube a place is in, between the height a camera may have over its floor and under its roof. */
  inside(x: number, y: number, z: number, ground?: Ground): { low: number; high: number } | undefined {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const list = this.cells.get(cell(x + a * CELL, z + b * CELL));
      for (let k = 0; list && k < list.length; k += 2) {
        const edge = list[k], i = list[k + 1], e = this.net.edges[edge];
        const ax = e.p[i * 2 - 2], az = e.p[i * 2 - 1], ux = e.p[i * 2] - ax, uz = e.p[i * 2 + 1] - az, l2 = ux * ux + uz * uz || 1, on = ((x - ax) * ux + (z - az) * uz) / l2, slack = 0.25 / Math.sqrt(l2);
        if (on < -slack || on > 1 + slack) continue; // a little past its ends, as the pieces stand apart on the outside of a curve
        const t = Math.max(0, Math.min(1, on));
        const side = ((z - az) * ux - (x - ax) * uz) / Math.sqrt(l2), along = (i - 1 + t) * this.step[edge], hall = this.halls.get(edge)?.find((h) => along > h.from && along < h.to);
        if (Math.abs(side) > (hall && Math.sign(side) === hall.side ? hall.w - 0.4 : HALF)) continue;
        const rail = e.y[i - 1] + (e.y[i] - e.y[i - 1]) * t;
        const l = Math.sqrt(l2), top = this.roof(edge, along, { x: ax + ux * t, y: rail, z: az + uz * t, dx: ux / l, dz: uz / l }, ground);
        if (y > rail - 0.6 && y < rail + top) return { low: rail + 0.4, high: rail + top - ROOM };
      }
    }
    return undefined;
  }
}

const cell = (x: number, z: number): number => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
function push<K, V>(m: Map<K, V[]>, k: K, ...v: V[]): void { const l = m.get(k); if (l) l.push(...v); else m.set(k, v); }
