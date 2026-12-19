import { CUTS, type Cut } from './cuts';
import { SURVEY } from './survey';

/** The land at Sinsenkrysset, finer than the map's 10 m grid and with cuttings in it. No graphics: the worker that makes the ground uses it too. */
const X0 = 2990, Z0 = -2430, STEP = 5, NX = 61, NZ = 91, EDGE = 10;
export const BOX = [X0, Z0, X0 + (NX - 1) * STEP, Z0 + (NZ - 1) * STEP] as const;
const GRID = Float32Array.from(SURVEY.trim().split(/\s+/), (v) => 100 + Number(v) / 100);
export const inBox = (x: number, z: number): boolean => x >= BOX[0] && x <= BOX[2] && z >= BOX[1] && z <= BOX[3];

/** The land as if nothing were dug into it. `coarse` is the map's height there, which it meets at the edges. */
export function surface(x: number, z: number, coarse: number): number {
  const fx = Math.min(NX - 1.001, (x - X0) / STEP), fz = Math.min(NZ - 1.001, (z - Z0) / STEP), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * NX + i;
  const h = (GRID[k] * (1 - u) + GRID[k + 1] * u) * (1 - v) + (GRID[k + NX] * (1 - u) + GRID[k + NX + 1] * u) * v, w = Math.max(0, Math.min(EDGE, x - X0, BOX[2] - x, z - Z0, BOX[3] - z)) / EDGE;
  return coarse + (h - coarse) * w;
}
/** The cutting a place is in, and its floor. `covered` asks for the tunnels, else for what is open to the sky. */
export function floor(x: number, z: number, covered = false): { cut: Cut; y: number; s: number; side: number } | undefined {
  if (!inBox(x, z)) return undefined;
  for (const cut of CUTS) {
    const f = cut.deck.find(x, z);
    if (f && cut.covers(f.s) === covered && (!covered || Math.abs(f.side) <= cut.plan.inner)) return { cut, y: f.y, s: f.s, side: f.side };
  }
  return undefined;
}
