/**
 * The land of Frognerparken where the map's 10 m are too coarse: the ponds and their banks, the dip below the bridge, and the terraces up to the
 * Monolith, whose own floors (axis.ts) lie just over this land. No graphics: the worker that makes the ground uses it too.
 */
import { FINE_STEP, Site } from '../../cuts/site';
import { BRIDGE, floorAt, local, MID, NURSERY, onBridge, WATER, within } from './plan';
import { DECKS } from './places';
import { BANDS, LAND, LOWER, UPPER } from './survey';

const GRID = 10;
let nodes: Float32Array | undefined;
/** The survey, NaN where the map's own land goes on. */
const survey = (): Float32Array => {
  if (nodes) return nodes;
  nodes = new Float32Array(LAND.nx * LAND.rows.length).fill(NaN);
  LAND.rows.forEach((row, j) => { const [skip, text] = row.split(':'); for (let i = 0; i * 2 < text.length; i++) { const v = parseInt(text.slice(i * 2, i * 2 + 2), 36); if (v) nodes![j * LAND.nx + Number(skip) + i] = 25 + (v - 1) / 20; } });
  return nodes;
};
/** The surveyed height at a place, and how much it counts beside the map's: less and less towards where it ends. */
function measured(x: number, z: number): [h: number, w: number] {
  const l = survey(), fx = (x - LAND.x0) / GRID, fz = (z - LAND.z0) / GRID, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  let sum = 0, w = 0;
  for (const [a, b, k] of [[i, j, (1 - u) * (1 - v)], [i + 1, j, u * (1 - v)], [i, j + 1, (1 - u) * v], [i + 1, j + 1, u * v]] as const) {
    if (k <= 0 || a < 0 || b < 0 || a >= LAND.nx || b >= LAND.rows.length) continue;
    const h = l[b * LAND.nx + a]; if (h === h) { sum += h * k; w += k; }
  }
  return [w ? sum / w : 0, w];
}

/** So far under its water the bed of a pond lies, under a floor of the terraces the land, and under the bridge's roadway its banks. */
const BED = 0.5, UNDER = 0.14, DECK = 1.2;
const ROUND = [[0, 0], [1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]] as const;
/** The land at a corner of the fine grid. */
function corner(x: number, z: number, coarse: number): number {
  const [m, w] = measured(x, z), [u, v] = local(x, z); let h = coarse + (m - coarse) * w;
  if (within(LOWER, x, z)) h = Math.min(h, WATER.lower - BED); else if (within(UPPER, x, z)) h = Math.min(h, WATER.upper - BED);
  // The children's place is level.
  const d = Math.hypot(u - NURSERY.at[0], v - NURSERY.at[1]); if (d < NURSERY.r + 6) h += (NURSERY.y - 0.05 - h) * Math.min(1, (NURSERY.r + 6 - d) / 4);
  // The land is drawn in triangles of 5 m: it stays under the lowest floor within reach of a corner, so that none of it stands up through another.
  let low = Infinity, out = false;
  if (v > 385 && v < 645) for (const [a, b] of ROUND) { const f = floorAt(u + a * 5.2, v + b * 5.2); if (f === undefined) out = true; else low = Math.min(low, f); }
  if (low < Infinity) h = out ? Math.min(h, low - UNDER) : low - UNDER;
  if (onBridge(u, v, 5.2)) h = Math.min(h, BRIDGE.y - (v > BRIDGE.v0 + 4 && v < BRIDGE.v1 - 4 ? DECK : UNDER));
  // Where the water goes through below the bridge.
  if (v > BRIDGE.arch[0] - 5.2 && v < BRIDGE.arch[1] + 5.2 && u > BRIDGE.left - BRIDGE.out && u < BRIDGE.right + BRIDGE.out) h = Math.min(h, (u < MID ? WATER.lower : WATER.upper) - BED);
  return bath(x, z, h);
}
/** The land under the level floors of the baths. */
function bath(x: number, z: number, coarse: number): number {
  if (x < -1220 || x > -1146 || z < -993 || z > -884) return coarse;
  let low = Infinity; for (const d of DECKS) { const p = d.p.flat(); if (ROUND.some(([a, b]) => within(p, x + a * 5.2, z + b * 5.2))) low = Math.min(low, d.y); }
  if (low === Infinity) return coarse; const inner = DECKS.some((d) => within(d.p.flat(), x, z)); return inner ? low - UNDER : Math.min(coarse, low - UNDER);
}

class Park extends Site {
  private readonly known = new Map<number, number>();
  constructor(box: readonly [number, number, number, number]) {
    const nx = (box[2] - box[0]) / FINE_STEP + 1, nz = (box[3] - box[1]) / FINE_STEP + 1;
    super(box[0], box[1], nx, Array(nx * nz).fill('0').join(' '), []);
  }
  override surface(x: number, z: number, coarse: number): number {
    const fx = (x - this.box[0]) / FINE_STEP, fz = (z - this.box[1]) / FINE_STEP, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const at = (a: number, b: number): number => {
      const k = b * 4096 + a, x1 = this.box[0] + a * FINE_STEP, z1 = this.box[1] + b * FINE_STEP, had = this.known.get(k); if (had !== undefined) return had;
      // Where the map's own land counts, its height is only known at the place that was asked for.
      const y = corner(x1, z1, coarse); if (measured(x1, z1)[1] > 0.999) this.known.set(k, y); return y;
    };
    if (u < 1e-6 && v < 1e-6) return at(i, j);
    return u + v < 1 ? at(i, j) * (1 - u - v) + at(i + 1, j) * u + at(i, j + 1) * v : at(i + 1, j + 1) * (u + v - 1) + at(i, j + 1) * (1 - u) + at(i + 1, j) * (1 - v);
  }
}

export const SITES: readonly Site[] = BANDS.map((b) => new Park(b));
