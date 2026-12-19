import type { NetworkData } from '../../../map';
import { nearest } from '../karljohansgate/line';

type Track = (readonly [x: number, z: number])[];
/** Where this part of town is: from Solli plass along Frognerveien and Kirkeveien to Frogner stadion. */
export const BOX = { x0: -1400, x1: -440, z0: -1060, z1: 520 };

/** The rails there, cut into short pieces with a circle round each, so that those far away are skipped. */
export interface Piece { x: number; z: number; r: number; line: Track }
export const rails = (net: NetworkData): Piece[] => net.edges.filter((e) => !e.tunnel).flatMap((e) => {
  const all = e.y.map((_, i) => [e.p[i * 2], e.p[i * 2 + 1]] as const), out: Piece[] = [];
  for (let i = 0; i < all.length - 1; i += 8) {
    const line = all.slice(i, i + 9), [x, z] = line[line.length >> 1];
    if (x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1) out.push({ x, z, line, r: Math.max(...line.map((p) => Math.hypot(p[0] - x, p[1] - z))) });
  }
  return out;
});
/** How far a place is from the nearest rails. */
export function away(tracks: readonly Piece[], x: number, z: number): number {
  let best = Infinity;
  for (const t of tracks) if (Math.hypot(t.x - x, t.z - z) - t.r < best) best = Math.min(best, Math.abs(nearest(t.line, x, z).d));
  return best;
}

/** The axis of the park: `u` to the right and `v` up from the main gate, in metres, as in vestbanen/vigeland.ts. */
const GATE = { x: -1142, z: -700.4 }, DX = 0.556, DZ = -0.831;
export const park = (u: number, v: number): [x: number, z: number] => [GATE.x + u * DX + v * DZ, GATE.z + u * DZ - v * DX];
