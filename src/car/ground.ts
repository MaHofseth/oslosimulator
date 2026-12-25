/** What the car can drive on and into: the terrain, the decks of tram bridges, tunnels, platforms and house walls. */
import type { NetworkData } from '../map';
import { deck as fortress } from '../world/areas/akershus/ground';
import { ceiling, deckHeight } from '../world/decks';
import { below } from '../world/land';
import type { Platform } from '../world/stops/layout';
import type { Contact, Ground } from './physics';
import { Walls } from './walls';

const CELL = 10, STEP = 1; // metres; how much higher or lower the next bit of road may be
const LOW = 1.7; // under a bridge lower than this there is no way through, where it comes down to the ground
const DROP = 0.6; // where the ground beside the metro's track falls by more, somebody on the track stays up on it
const DECK = 0.02; // above the rails' own height, as in world/tracks.ts
/** Owns the edges of the platforms: they stop the van, but not somebody on foot. */
export const KERBS = 'kerbs';
interface Deck { ax: number; ay: number; az: number; bx: number; by: number; bz: number; half: number }

export class CityGround implements Ground {
  readonly walls = new Walls();
  private readonly decks = new Map<string, Deck[]>();
  /** The metro's track in the open, which carries whoever is on it over the paths that cross under it. */
  private readonly tracks = new Map<string, Deck[]>();

  constructor(net: NetworkData, platforms: readonly (Pick<Platform, 'runs'> & Partial<Pick<Platform, 'items'>>)[], private readonly terrain: (x: number, z: number) => number | undefined) {
    for (const e of net.edges) {
      if (!e.bridge && !e.tunnel && !e.third) continue;
      const into = e.bridge || e.tunnel ? this.decks : this.tracks;
      for (let i = 1; i < e.y.length; i++) {
        const d: Deck = { ax: e.p[i * 2 - 2], ay: e.y[i - 1], az: e.p[i * 2 - 1], bx: e.p[i * 2], by: e.y[i], bz: e.p[i * 2 + 1], half: 2.5 };
        for (const k of new Set([-3, 0, 3].flatMap((x) => [-3, 0, 3].map((z) => cell(d.ax + x, d.az + z))))) { const l = into.get(k); if (l) l.push(d); else into.set(k, [d]); }
      }
    }
    // People stand on platforms, so a car has no business there: the kerb stops it.
    // What stands on them is in the way of people.
    for (const { items = [] } of platforms) for (const i of items) {
      if (i.kind === 'display' || i.kind === 'portal' || i.kind === 'marker') continue;
      const at = (r: number, q: number) => [i.x + i.nx * r + i.tx * q, i.z + i.nz * r + i.tz * q] as const, long = i.along / 2;
      if (i.walls) for (const [a, b, c, d] of i.walls) this.walls.add(KERBS + i.kind, ...at(a, b), ...at(c, d), i.y, i.y + 2.2); // a house one can walk into
      else if (i.style === 'open') continue; // a roof on posts
      else if (i.kind === 'shelter') this.walls.add(KERBS + i.kind, ...at(i.wall ?? i.r, -long), ...at(i.wall ?? i.r, long), i.y, i.y + 2.2);
      else this.walls.add(KERBS + i.kind, ...at(i.r, -long), ...at(i.r, long), i.y, i.y + 2);
    }
    for (const { runs } of platforms) for (const run of runs) run.forEach((s, i) => {
      const inner = [s.x + s.nx * s.e, s.z + s.nz * s.e] as const, outer = [s.x + s.nx * s.w, s.z + s.nz * s.w] as const, low = s.y - 1, high = s.y + 1;
      if (i === 0 || i === run.length - 1) this.walls.add(KERBS, ...inner, ...outer, low, high);
      const b = run[i + 1];
      if (!b) return;
      this.walls.add(KERBS, ...inner, b.x + b.nx * b.e, b.z + b.nz * b.e, low, high);
      this.walls.add(KERBS, ...outer, b.x + b.nx * b.w, b.z + b.nz * b.w, low, high);
    });
  }

  /** The deck of a bridge or the floor of a tunnel here, if about as high as y. */
  private deck(x: number, z: number, y: number, of = this.decks): number | undefined {
    let best: number | undefined, off = Infinity;
    for (const d of of.get(cell(x, z)) ?? []) {
      const ux = d.bx - d.ax, uz = d.bz - d.az, t = Math.max(0, Math.min(1, ((x - d.ax) * ux + (z - d.az) * uz) / (ux * ux + uz * uz || 1)));
      const far = Math.hypot(d.ax + ux * t - x, d.az + uz * t - z), h = d.ay + (d.by - d.ay) * t + DECK;
      if (far < d.half && far < off && Math.abs(h - y) < STEP) { off = far; best = h; }
    }
    return best;
  }

  height(x: number, z: number, y: number): number | undefined {
    const h = this.ground(x, z, y);
    return h !== undefined && y - h < DROP ? h : this.deck(x, z, y, this.tracks) ?? h;
  }
  private ground(x: number, z: number, y: number): number | undefined {
    const deck = this.deck(x, z, y) ?? bridge(x, z, y) ?? road(x, z, y) ?? below(x, z, y);
    if (deck !== undefined) return deck;
    const t = this.terrain(x, z);
    if (t === undefined || t - y > STEP) return undefined; // not loaded yet, or the wall of a tunnel
    const lid = ceiling(x, z, t);
    if (lid !== undefined && lid < t + LOW) return y > lid ? deckHeight(x, z, lid + 1) : undefined; // over a low bridge it comes down on it, under one there is no way on
    // Off the side of a bridge: there is a parapet.
    return y - t > STEP && this.over(x, z, y) ? undefined : t;
  }

  /** Right beside a deck at this height. */
  private over(x: number, z: number, y: number): boolean {
    return (this.decks.get(cell(x, z)) ?? []).some((d) => Math.abs(d.ay - y) < STEP && Math.min(Math.hypot(d.ax - x, d.az - z), Math.hypot(d.bx - x, d.bz - z)) < 3.6);
  }

  touch(x: number, z: number, r: number, low: number, high: number): Contact | undefined { return this.walls.touch(x, z, r, low, high); }
}
/** The bridge at Akershus, for somebody who is already about as high as it is. */
const bridge = (x: number, z: number, y: number): number | undefined => { const h = fortress(x, z); return h !== undefined && Math.abs(h - y) < STEP ? h : undefined; };
/** The road of a bridge. Seen from below it counts for less: whoever walks under its low end does not come up through it. */
const road = (x: number, z: number, y: number): number | undefined => { const h = deckHeight(x, z, y); return h !== undefined && h - y < 0.8 ? h : undefined; };
const cell = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
