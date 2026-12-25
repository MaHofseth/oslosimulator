/**
 * The land behind the platforms at Eiksmarka: that of the road bridge beside them (metro/bridges/land.ts), dug away where it would come up
 * through the platforms and the ramps. The walls and the ramps are those of eiksmarka.ts. No graphics: the worker that makes the ground uses it too.
 */
import { Cut } from '../../cuts/cut';
import { FINE_STEP, Site } from '../../cuts/site';
import { SITES as BRIDGES } from '../../metro/bridges/land';
import { onMap } from '../churches/plan';
import { EIKSMARKA, GATES, spots, type Spot } from './cutting';

/** So far under what lies on it the land is dug away, and so far into the walls: into the high one behind, and from the platform's edge into the lower one. */
const UNDER = 0.12, INTO = 0.22, WALL = 0.15;

/** A strip along platform `k` from `from` to `to` metres out from the track, with nothing round it: the walls are those of eiksmarka.ts. */
function strip(k: number, l: Spot[], from: (a: Spot) => number, to: (a: Spot) => number, y: (a: Spot) => number): Cut {
  let run = 0, last: readonly [number, number] | undefined; const half: [number, number, number][] = [], line = l.map((a) => {
    const w = (to(a) - from(a)) / 2, [x, z] = onMap(EIKSMARKA[k], ...a.at(from(a) + w)); if (last) run += Math.hypot(x - last[0], z - last[1]);
    last = [x, z]; half.push([run, w, w]); return [x, z, y(a)] as const;
  });
  // It begins inside the wall across the foot of the ramp.
  const [p, q] = line, by = INTO / Math.hypot(q[0] - p[0], q[1] - p[1]); line[0] = [p[0] - (q[0] - p[0]) * by, p[1] - (q[1] - p[1]) * by, p[2]]; half.forEach((h, i) => { if (i) h[0] += INTO; });
  return new Cut({ name: EIKSMARKA[k].id, kind: 'path', line, half, covered: [], inner: 1, clear: 3, none: [[-1, -1, 999], [1, -1, 999]] });
}
/** The land that the road bridge at Eiksmarka has round it already, which `SITE` takes the place of (world/land.ts): drawn as well, it would lie over what is dug here. The strips stay inside it, as the roads are laid with that place in mind (KEEP in tools/roadbed.mjs). */
export const BRIDGE = BRIDGES.find((s) => s.has(EIKSMARKA[1].x, EIKSMARKA[1].z))!;
/** Under the back of each platform, where the bank would come up through it, and under each ramp from its foot to the road. */
export const DUG = EIKSMARKA.flatMap((_, k) => {
  const l = spots(k).filter((a) => a.q >= GATES[k][0]);
  return [strip(k, l, (a) => a.back - 1.4, (a) => a.back + WALL, (a) => a.floor - 0.3), strip(k, l, (a) => a.back + WALL, (a) => a.outer + INTO, (a) => a.ramp - UNDER)];
});

/** The land round the bridge as it is, with its own cuttings and these. */
class Dug extends Site {
  constructor() {
    const [x0, z0, x1, z1] = BRIDGE.box, nx = (x1 - x0) / FINE_STEP + 1, nz = (z1 - z0) / FINE_STEP + 1;
    super(x0, z0, nx, Array(nx * nz).fill('0').join(' '), [...DUG, ...BRIDGE.cuts]);
  }
  override surface(x: number, z: number, coarse: number): number { return BRIDGE.surface(x, z, coarse); }
}
export const SITE: Site = new Dug();
