import type { Ground } from './kit';
import { BRIDGE, floorAt, HILL, LEVEL, local, MID, MIDDLE, MONOLITH, onBridge, park, PLATFORM, ROUND, STAIRS, type Spot } from './plan';

/** How high somebody stands who walks in the park: on the bridge, the floors, the stairs, or the ground. */
export const standing = (g: Ground): Ground => (x, z) => {
  const [u, v] = local(x, z); if (v < 180 || v > 760) return g(x, z);
  if (onBridge(u, v)) return BRIDGE.y;
  for (const s of STAIRS) { const t = (v - s.v0) / (s.v1 - s.v0); if (t >= 0 && t <= 1 && u >= s.u0 && u <= s.u1) return s.y0 + (s.y1 - s.y0) * t; }
  if (Math.max(Math.abs(u - PLATFORM.u), Math.abs(v - PLATFORM.v)) < PLATFORM.half) { const r = Math.hypot(u - MONOLITH.u, v - MONOLITH.v), t = (ROUND.r0 - r) / (ROUND.r0 - ROUND.r1); return LEVEL.platform + (LEVEL.column - LEVEL.platform) * Math.max(0, Math.min(1, t)); }
  if (u > HILL.u0 && u < HILL.u1 && v > HILL.v0 && v < HILL.v1) { const a = g(...park(MID, HILL.v0)), b = g(...park(MID, HILL.v1)); return a + (b - a) * ((v - HILL.v0) / (HILL.v1 - HILL.v0)); }
  return floorAt(u, v) ?? g(x, z);
};

const back = (l: readonly Spot[], by = 1.3): Spot[] => [...l, ...[...l].reverse().map(([u, v]): Spot => [u + by, v])];
/** The rounds people walk, as x and z: over the bridge, round the fountain, up the stairs, round the Monolith, and up to the wheel. */
export function rounds(): Spot[][] {
  const right = (MIDDLE.u1 + MIDDLE.s1) / 2 - 0.5, left = (MIDDLE.s0 + MIDDLE.u0) / 2 - 0.5, circle = (r: number, n = 28): Spot[] => Array.from({ length: n }, (_, k): Spot => { const a = (k / n) * Math.PI * 2; return [MONOLITH.u + Math.cos(a) * r, MONOLITH.v + Math.sin(a) * r]; });
  const lines: Spot[][] = [
    back([[-1, 14], [-4, 100], [-1, 190], [-4, 250], [-2, 312]], 2.6), back([[-6, 196], [-5.5, 300]], 6.5),
    [[-17.5, 409], [13, 409], [13, 446], [-17.5, 446]], back([[-22, 402], [-22, 456]], 1.6),
    back([[right, 455], [right, 545], [6, 543], [MID - 1, 544], [MID - 1, 556]], 0.9), back([[left, 455], [left, 543], [-10, 543], [MID, 544], [MID, 556]], 0.9),
    circle(22.6), circle(24.6), [[34, 566], [50, 570], [54, 583], [50, 596], [34, 600]], [[-40, 566], [-55, 571], [-58, 583], [-54, 596], [-40, 600]],
    back([[MID - 1, 609], [MID - 1, 633], [MID - 6.5, 636], [MID - 1, 641.5], [MID - 1, 690], [MID - 1, 738], [MID - 1, 746]], 1.1), [[-9, 744], [3, 744], [3.5, 758], [-9, 758]],
  ];
  return lines.map((l) => l.map(([u, v]) => park(u, v)));
}
