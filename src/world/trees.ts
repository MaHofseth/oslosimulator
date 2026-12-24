import { CENTRE } from './ground';
import { inside } from './index2d';
import { sphereOf, type Forest } from './mesh';
import { FLIGHTS, across } from './steps';
import type { Tracks } from './tracks';

const onSteps = (x: number, z: number): boolean => FLIGHTS.some((f) => across(f, x, z) !== undefined);

/** Tree positions of a chunk in quarters. Trees beside the track are kept small enough to leave it clear, and none stand in a cutting or on its walls, or on drawn steps. */
export function trees(lists: { at: number[]; /** Share of conifers. */ spruce: number; /** Trees of the map, that may stand on a pavement. */ mapped?: 1 }[], x0: number, z0: number, size: number, height: (x: number, z: number) => number, tracks: Tracks, taken: (x: number, z: number, mapped?: 1) => boolean, garden: readonly number[] = [], canopy: readonly number[] = []): Forest[] {
  const sets = Array.from({ length: 16 }, () => ({ matrix: [] as number[], color: [] as number[], pos: [] as number[] }));
  for (const l of lists) for (let i = 0; i < l.at.length; i += 2) {
    const x = l.at[i], z = l.at[i + 1], gap = tracks.distance(x, z);
    if (gap < 3 || tracks.platform(x, z) < 1.2 || tracks.cutting.within(x, z, 1.5) || taken(x, z, l.mapped) || onSteps(x, z)) continue;
    const r = hash(x, z), spruce = hash(z, x) < l.spruce, scale = Math.min(0.75 + r * 0.6, (gap - 1.5) / (spruce ? 2 : 2.3));
    const s = sets[(x - x0 > size / 2 ? 1 : 0) + (z - z0 > size / 2 ? 2 : 0) + (spruce ? 4 : 0)];
    const y = height(x, z), c = Math.cos(r * 6.28) * scale, d = Math.sin(r * 6.28) * scale, k = 0.85 + r * 0.3;
    s.matrix.push(c, 0, -d, 0, 0, scale, 0, 0, d, 0, c, 0, x - x0, y - 0.1, z - z0, 1);
    s.color.push(k, k, k);
    s.pos.push(x - x0, y + 4, z - z0);
  }
  // Trees whose height is known: small round ones in gardens, taller ones, and spruces. Beside those of `canopy` the tall ones outside the inner town grow as they do.
  const beside: number[] = [];
  for (let i = 0; i < garden.length; i += 3) {
    const x = garden[i], z = garden[i + 1], high = Math.abs(garden[i + 2]), gap = tracks.distance(x, z);
    if (canopy.length && garden[i + 2] >= 8 && !inside(x, z, CENTRE)) { beside.push(x, z, high, 0); continue; }
    if (gap < 3 || tracks.platform(x, z) < 1.2 || tracks.cutting.within(x, z, 1.5) || taken(x, z) || onSteps(x, z)) continue;
    const kind = garden[i + 2] < 0 ? 1 : high < 8 ? 2 : 0, r = hash(x, z), up = high / TALL[kind], wide = Math.min(up * [0.72, 0.85, 1.05][kind] * (0.9 + r * 0.25), (gap - 1.5) / 2.2, [1.55, 1.5, 1.7][kind]);
    const s = sets[(x - x0 > size / 2 ? 1 : 0) + (z - z0 > size / 2 ? 2 : 0) + kind * 4], y = height(x, z), c = Math.cos(r * 6.28) * wide, d = Math.sin(r * 6.28) * wide, k = 0.82 + hash(z, x) * 0.36;
    s.matrix.push(c, 0, -d, 0, 0, up, 0, 0, d, 0, c, 0, x - x0, y - 0.1, z - z0, 1);
    s.color.push(k, k, k * 0.92); s.pos.push(x - x0, y + 4, z - z0);
  }
  // Those Kartverket's laser saw beside the metro (greenery.ts): trees with their crowns low, as they grow in woods and gardens, and then the bushes.
  const tall = Array.from({ length: 16 }, (): number | undefined => undefined);
  for (const bushes of [false, true]) {
    if (bushes) sets.forEach((s, k) => { tall[k] = s.pos.length / 3; });
    for (const at of [canopy, beside]) for (let i = 0; i < at.length; i += 4) {
      const x = at[i], z = at[i + 1], high = at[i + 2], spruce = !!at[i + 3]; if (high < BUSH !== bushes) continue;
      const gap = tracks.distance(x, z); if (gap < (bushes ? 3.2 : 3.4) || tracks.platform(x, z) < 1 || tracks.cutting.within(x, z, 1) || taken(x, z) || onSteps(x, z)) continue;
      const r = hash(x, z), q = hash(z, x), up = high / (bushes ? WILD - SUNK : spruce ? TALL[1] : WILD), radius = spruce ? 2 : 2.35, room = (gap - (bushes ? 1.9 : 1.7)) / radius;
      const wide = Math.min((spruce ? Math.min(0.5 + high * 0.06, 1.75) : bushes ? 0.32 + high * 0.22 : Math.min(0.5 + high * 0.09, 2.5)) * (bushes ? 0.65 + r * 0.45 : 0.85 + r * 0.35), room); if (wide < 0.18) continue;
      const s = sets[(x - x0 > size / 2 ? 1 : 0) + (z - z0 > size / 2 ? 2 : 0) + (spruce ? 4 : 12)], c = Math.cos(r * 6.28) * wide, d = Math.sin(r * 6.28) * wide;
      s.matrix.push(c, 0, -d, 0, 0, up, 0, 0, d, 0, c, 0, x - x0, height(x, z) - 0.1 - (bushes ? SUNK * up : 0), z - z0, 1);
      // The same kinds of tree stand together: birch and rowan are light, maple and ash dark.
      const kind = spruce ? [1, 1, 1] : KINDS[Math.floor((hash(Math.floor(x / 22), Math.floor(z / 22)) * 0.7 + q * 0.3) * KINDS.length)], k = 0.82 + q * 0.34;
      s.color.push(k * kind[0], k * kind[1], k * kind[2]); s.pos.push(x - x0, height(x, z) + 4, z - z0);
    }
  }
  return sets.flatMap((s, k) => (s.pos.length ? [{ matrix: new Float32Array(s.matrix), color: new Float32Array(s.color), kind: (['leaf', 'spruce', 'small', 'wild'] as const)[k >> 2], sphere: sphereOf(s.pos, 14), tall: tall[k] }] : []));
}
/** Below so many metres it is a bush, whose stem is in the ground. How high the shape of a wild tree is (materials.ts), and how much of it is in the ground under a bush: nearly to where it is widest, or on a slope one would see under it. */
const BUSH = 3.4, WILD = 8, SUNK = 3;
/** What the green of a crown is multiplied by, by kind of tree. Red stays under green, or it would pass for bark (foliage in materials.ts). */
const KINDS = [[1.24, 1.08, 0.8], [1, 1, 1], [0.78, 0.86, 0.9], [1.08, 1.02, 0.72], [0.9, 0.95, 0.85], [1.1, 1.12, 0.95]] as const;

/** Height of the shapes in materials.ts: round, spruce, and small and round. */
const TALL = [8.28, 9.6, 4.9];
const hash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
