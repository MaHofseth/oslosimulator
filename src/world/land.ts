/**
 * Where the land is not as the map has it. The map knows one height every 10 m; parts of town that need more than that, with cuttings,
 * tunnels and banks, answer here, for the main thread (world.ts) and for the worker that makes the ground (chunk.worker.ts) alike. No graphics.
 */
import { SITES as AKERSELVA } from './areas/akerselva/land';
import { SITES as FROGNERPARKEN } from './areas/frognerparken/land';
import { paved as terraced } from './areas/frognerparken/plan';
import { SITE as FILIPSTAD } from './areas/filipstad/land';
import { PLACE as FORSKNINGSPARKEN, SMALL_PLACE as TYRIHANSVEIEN } from './areas/forskningsparken/land';
import { swept } from './areas/forskningsparken/plan';
import { bank } from './areas/gaustad/plan';
import { ground as majorstuen, kept } from './areas/majorstuen/plan';
import { floor as platform, yard } from './areas/oslos/plan';
import { SITE as ROA } from './areas/roa/land';
import { SITE as SAETER } from './areas/saeter/land';
import { SITE as SINSEN } from './areas/sinsen/land';
import { besideRails } from './areas/sinsen/rails';
import { SITE as MOUTH } from './structures/mouth/land';
import { SITES as WEST } from './structures/west/land';
import { SITES as METRO_BRIDGES } from './metro/bridges/land';
import { SITE as SKOYEN } from './areas/skoyen/land';
import { SITE as STORO, clear } from './areas/storo/land';
import { walled } from './areas/stwest/cutting';
import { BRIDGE, SITE as EIKSMARKA } from './areas/stwest/land';
import type { Site } from './cuts/site';
import { ceiling, deckHeight } from './decks';

/** Places with finer land and cuttings in it. A new one is added here. */
export const SITES: readonly Site[] = [SINSEN, STORO, FORSKNINGSPARKEN, TYRIHANSVEIEN, SAETER, SKOYEN, FILIPSTAD, ...AKERSELVA, ...FROGNERPARKEN, ROA, EIKSMARKA, MOUTH, ...WEST, ...METRO_BRIDGES.filter((s) => s !== BRIDGE)]; // EIKSMARKA is drawn in place of the one of its bridge
/** The places in each square of 100 m, in the order above, so that finding one is quick though there are many. */
const NONE: readonly Site[] = [], CELL = 100, cells = new Map<number, Site[]>(), key = (i: number, j: number): number => (i + 2000) * 4096 + j + 2000;
for (const s of SITES) for (let i = Math.floor(s.box[0] / CELL); i <= Math.floor(s.box[2] / CELL); i++) for (let j = Math.floor(s.box[1] / CELL); j <= Math.floor(s.box[3] / CELL); j++) { const k = key(i, j), l = cells.get(k); if (l) l.push(s); else cells.set(k, [s]); }
const site = (x: number, z: number): Site | undefined => { for (const s of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NONE) if (s.has(x, z)) return s; return undefined; };
const inBox = (x: number, z: number): boolean => site(x, z) !== undefined, floor = (x: number, z: number, covered = false): ReturnType<Site['floor']> => site(x, z)?.floor(x, z, covered);
let dug: ((x: number, z: number) => number | undefined) | undefined, spanned: ((x: number, z: number) => { y: number; high: number } | undefined) | undefined;
/** The floor of the metro's cuttings (metro/cutting.ts), and under the bridges over them, known once the network is: whoever has that says so here. */
export function digging(floor: (x: number, z: number) => number | undefined, under?: typeof spanned): void { dug = floor; spanned = under; }

// ---------- the car roads at their own heights (ROAD2: street/bed.ts) ----------
let paved: ((x: number, z: number, h: number) => number) | undefined;
/** The car roads at their own heights (street/bed.ts), known once the chunks are: whoever has them says so here. */
export function paving(f: (x: number, z: number, h: number) => number): void { paved = f; }
/** The map's land `h` with the car roads laid into it. */
export const roadbed = (x: number, z: number, h: number): number => (paved ? paved(x, z, h) : h);
/** The place with finer land of its own that a place is in, if any (for street/bed.ts, which lays the roads on its land). */
export const placeAt = (x: number, z: number): Site | undefined => site(x, z);
// ----------

/** The land without anything dug into it, with the car roads in it. `h` is the map's. */
export const surface = (x: number, z: number, h: number): number => { const s = site(x, z); return s ? roadbed(x, z, s.surface(x, z, h)) : h; };

/** The height of the land at a place open to the sky: of the floor in a cutting, and of what is on top over a tunnel. `h` is the map's. */
export function land(x: number, z: number, h: number): number {
  const d = dug?.(x, z); if (d !== undefined) return d;
  if (inBox(x, z)) return floor(x, z)?.y ?? surface(x, z, h);
  const m = majorstuen(x, z, h); if (m !== undefined) return m;
  const b = bank(x, z), r = roadbed(x, z, h); return b !== undefined && b > r ? b : r;
}
/** The floor of a tunnel under the land, for somebody at about height y. The tram's own tunnels are in car/ground.ts. */
export function below(x: number, z: number, y: number, reach = 1.3): number | undefined { const f = floor(x, z, true) ?? spanned?.(x, z); return f && Math.abs(f.y - y) < reach ? f.y : undefined; }
/** The floor of a cutting or a tunnel, whatever lies over it. */
export const bottom = (x: number, z: number): number | undefined => floor(x, z, true)?.y ?? floor(x, z)?.y;
/** Whether a place is on a road in an open cutting, whose white lines are drawn with it (cuts/model.ts). */
export const sunk = (x: number, z: number): boolean => floor(x, z)?.cut.plan.kind === 'road';
/** The lowest thing overhead above y, of a bridge or a tunnel. */
export function roof(x: number, z: number, y: number): number | undefined {
  const a = ceiling(x, z, y), f = floor(x, z, true), b = f && f.y < y + 1 && f.y + f.cut.plan.clear > y ? f.y + f.cut.plan.clear : undefined;
  return a === undefined ? b : b === undefined ? a : Math.min(a, b);
}
/** The tunnel a point is in, between its floor and its roof. */
const within = (x: number, y: number, z: number): { low: number; high: number } | undefined => { const f = floor(x, z, true), s = f ? undefined : spanned?.(x, z), low = f?.y ?? s?.y, high = f ? f.y + f.cut.plan.clear : s?.high; return low !== undefined && high !== undefined && y > low - 1 && y < high + 0.3 ? { low, high } : undefined; };
/** What somebody or something at height y stands on or falls towards. `h` is the height of the land there. */
export const support = (x: number, y: number, z: number, h: number): number => within(x, y, z)?.low ?? deckHeight(x, z, y) ?? h;
/** Where a camera that would be at height y may be: `up` over the land, or between the floor and the roof of a tunnel, and not in the slab of a bridge. If what it looks at is at `from`, it stays below whatever that is below. */
export function lens(x: number, y: number, z: number, h: number, up: number, from?: number): number {
  const t = within(x, y, z); if (t) return Math.max(t.low + 0.4, Math.min(t.high - 0.3, y));
  y = Math.max(y, h + up);
  const a = ceiling(x, z, Math.max(h, from ?? -Infinity)); if (a === undefined || y < a - 0.3) return y;
  if (from !== undefined) return Math.max(h + 0.3, a - 0.3);
  return y < a + 2 ? a + 2 : y; // an underside and the road on top of it are at most 1.5 m apart
}
/** Whether a tunnel, a bridge or the edge of a cutting hides one place from another. `height` is the map's. */
export function hidden(ax: number, ay: number, az: number, bx: number, by: number, bz: number, height: (x: number, z: number) => number | undefined): boolean {
  if (within(ax, ay, az)) return true;
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t, c = ceiling(x, z, ay);
    if ((c !== undefined && y > c && y < c + 2.2 + (by - ay) / n) || (inBox(x, z) && y < (height(x, z) ?? -1e3) - 0.3)) return true;
  }
  return false;
}
/** Below this it neither rains nor snows: the underside of a bridge, or the land over a tunnel. */
export function cover(x: number, z: number): number | undefined { const f = floor(x, z, true); return f ? f.y + f.cut.plan.clear : ceiling(x, z, -1e3); }
/** Whether a post that stands at height y would be in the earth, in a tunnel or under a low bridge. */
export function buried(x: number, z: number, y: number, up = 3.4): boolean {
  if (inBox(x, z) && land(x, z, y) > y + 0.7) return true;
  const r = roof(x, z, y + 1); return r !== undefined && r < y + up;
}
/** No trees and no houses made up here: they would stand in a cutting or grow through a bridge. */
export function built(x: number, z: number): boolean { return dug?.(x, z) !== undefined || swept(x, z) || ceiling(x, z, -1e3) !== undefined || yard(x, z) || clear(x, z) || platform(x, z) !== undefined || besideRails(x, z) || kept(x, z) || terraced(x, z) || walled(x, z) || (inBox(x, z) && [0, 2, -2].some((a) => [0, 2, -2].some((b) => floor(x + a, z + b)))); }

/** Squares of the map's grid that are drawn finer, and cut open: see cuts/site.ts. */
export const FINE = SITES.map((s) => s.box);
