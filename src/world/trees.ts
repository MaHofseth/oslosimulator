import { sphereOf, type Forest } from './mesh';
import type { Tracks } from './tracks';

/** Tree positions of a chunk in quarters. Trees beside the track are kept small enough to leave it clear, and none stand in a cutting or on its walls. */
export function trees(lists: { at: number[]; /** Share of conifers. */ spruce: number; /** Trees of the map, that may stand on a pavement. */ mapped?: 1 }[], x0: number, z0: number, size: number, height: (x: number, z: number) => number, tracks: Tracks, taken: (x: number, z: number, mapped?: 1) => boolean, garden: readonly number[] = []): Forest[] {
  const sets = Array.from({ length: 12 }, () => ({ matrix: [] as number[], color: [] as number[], pos: [] as number[] }));
  for (const l of lists) for (let i = 0; i < l.at.length; i += 2) {
    const x = l.at[i], z = l.at[i + 1], gap = tracks.distance(x, z);
    if (gap < 3 || tracks.platform(x, z) < 1.2 || tracks.cutting.within(x, z, 1.5) || taken(x, z, l.mapped)) continue;
    const r = hash(x, z), spruce = hash(z, x) < l.spruce, scale = Math.min(0.75 + r * 0.6, (gap - 1.5) / (spruce ? 2 : 2.3));
    const s = sets[(x - x0 > size / 2 ? 1 : 0) + (z - z0 > size / 2 ? 2 : 0) + (spruce ? 4 : 0)];
    const y = height(x, z), c = Math.cos(r * 6.28) * scale, d = Math.sin(r * 6.28) * scale, k = 0.85 + r * 0.3;
    s.matrix.push(c, 0, -d, 0, 0, scale, 0, 0, d, 0, c, 0, x - x0, y - 0.1, z - z0, 1);
    s.color.push(k, k, k);
    s.pos.push(x - x0, y + 4, z - z0);
  }
  // Trees whose height is known: small round ones in gardens, taller ones, and spruces.
  for (let i = 0; i < garden.length; i += 3) {
    const x = garden[i], z = garden[i + 1], high = Math.abs(garden[i + 2]), gap = tracks.distance(x, z);
    if (gap < 3 || tracks.platform(x, z) < 1.2 || tracks.cutting.within(x, z, 1.5) || taken(x, z)) continue;
    const kind = garden[i + 2] < 0 ? 1 : high < 8 ? 2 : 0, r = hash(x, z), up = high / TALL[kind], wide = Math.min(up * [0.72, 0.85, 1.05][kind] * (0.9 + r * 0.25), (gap - 1.5) / 2.2, [1.55, 1.5, 1.7][kind]);
    const s = sets[(x - x0 > size / 2 ? 1 : 0) + (z - z0 > size / 2 ? 2 : 0) + kind * 4], y = height(x, z), c = Math.cos(r * 6.28) * wide, d = Math.sin(r * 6.28) * wide, k = 0.82 + hash(z, x) * 0.36;
    s.matrix.push(c, 0, -d, 0, 0, up, 0, 0, d, 0, c, 0, x - x0, y - 0.1, z - z0, 1);
    s.color.push(k, k, k * 0.92); s.pos.push(x - x0, y + 4, z - z0);
  }
  return sets.flatMap((s, k) => (s.pos.length ? [{ matrix: new Float32Array(s.matrix), color: new Float32Array(s.color), kind: (['leaf', 'spruce', 'small'] as const)[k >> 2], sphere: sphereOf(s.pos, 14) }] : []));
}

/** Height of the shapes in materials.ts: round, spruce, and small and round. */
const TALL = [8.28, 9.6, 4.9];
const hash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
