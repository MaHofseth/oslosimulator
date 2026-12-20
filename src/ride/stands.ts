/**
 * Where bicycles stand about town, the same ones every time: city bikes in racks near stops and along streets with many houses, and a few private
 * ones on their stands by the kerb. Worked out from the map alone, chunk by chunk, so it needs no list of its own. No graphics here.
 */
import type { ChunkData, StopSite } from '../map';

/** A bicycle in its place. `c`, 0 to 1, gives its colour and how it stands. */
export interface Stand { x: number; z: number; yaw: number; c: number; city: boolean }
/** Docks in a row: the middle of it, and the way along it. The bikes point to the left of that, away from the street. */
export interface Rack { x: number; z: number; dx: number; dz: number }
export interface Stands { racks: Rack[]; bikes: Stand[] }
/** What is in the way: `road` with a margin in metres, houses, the middle of the nearest track, and the nearest platform. */
export interface Town { road(x: number, z: number, margin: number): boolean; house(x: number, z: number): boolean; rails(x: number, z: number): number; platform(x: number, z: number): number }

/** Docks in a rack and metres from one to the next; a bicycle is so long and so wide. */
export const DOCKS = 6, PITCH = 0.72, LONG = 1.9, WIDE = 0.62;
/** Metres: to the middle of a track at least, between racks near stops and elsewhere, between the private ones, and from a stop to its rack. */
export const CLEAR = 3.6;
const APART = { stop: 90, rack: 320, own: 52 }, NEAR = 95;
/** Where a wall stands that is not on the map: beside the bridge at Gaustadalléen, and by the fjord at Aker brygge. */
const WALLED = [[-359, -2801], [555, 1209]];
const KERB = 0.55; // between the street and the first wheel: the kerb stone, and room to open a car door
const hash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

interface Try { x: number; z: number; /** Along the street, and away from it. */ dx: number; dz: number; nx: number; nz: number; by: number; luck: number; houses: number }

export function stands(data: Pick<ChunkData, 'roads' | 'trees' | 'areas' | 'sea'>, stops: readonly { x: number; z: number; site: Pick<StopSite, 'name'> }[], box: { x: number; z: number; size: number }, town: Town): Stands {
  const out: Stands = { racks: [], bikes: [] }, tries: Try[] = [];
  const inBox = (x: number, z: number) => x >= box.x && x < box.x + box.size && z >= box.z && z < box.z + box.size;
  for (const r of data.roads) if (r.t === 'r' && r.w >= 3.9) for (let i = 2; i < r.p.length; i += 2) {
    const ax = r.p[i - 2], az = r.p[i - 1], l = Math.hypot(r.p[i] - ax, r.p[i + 1] - az), dx = (r.p[i] - ax) / l, dz = (r.p[i + 1] - az) / l;
    for (let t = Math.min(4, l / 2); t < l - 2; t += 5) for (const k of [1, -1]) {
      const x = ax + dx * t, z = az + dz * t, nx = -dz * k, nz = dx * k;
      if (!inBox(x, z)) continue; // pieces overlap from chunk to chunk
      let houses = 0; for (const d of [4, 7, 10, 14]) if (town.house(x + nx * (r.w / 2 + d), z + nz * (r.w / 2 + d))) houses++;
      tries.push({ x, z, dx: dx * k, dz: dz * k, nx, nz, by: r.w / 2 + KERB, luck: hash(x, z * k), houses });
    }
  }
  /** Is all of a piece of ground free, `long` along the street and from `a` to `b` metres off its edge? */
  const free = ({ x, z, dx, dz, nx, nz, by }: Try, long: number, depth: number): boolean => {
    const at = (t: number, d: number) => [x + dx * t + nx * (by + d), z + dz * t + nz * (by + d)] as const, n = Math.ceil(long / 1.1);
    const [mx, mz] = at(0, depth / 2), reach = long / 2 + 1;
    if (WALLED.some(([wx, wz]) => Math.hypot(wx - mx, wz - mz) < 4)) return false;
    for (let i = 0; i + 1 < data.trees.length; i += 2) if (Math.abs(data.trees[i] - mx) < reach + 1 && Math.abs(data.trees[i + 1] - mz) < reach + 1) { const ox = data.trees[i] - x, oz = data.trees[i + 1] - z, t = ox * dx + oz * dz, d = ox * nx + oz * nz - by; if (Math.abs(t) < long / 2 + 0.7 && d > -0.7 && d < depth + 0.7) return false; }
    for (const r of data.roads) if (r.t === 'x') for (let i = 2; i < r.p.length; i += 2) { const s = Math.max(0, Math.min(1, ((mx - r.p[i - 2]) * (r.p[i] - r.p[i - 2]) + (mz - r.p[i - 1]) * (r.p[i + 1] - r.p[i - 1])) / ((r.p[i] - r.p[i - 2]) ** 2 + (r.p[i + 1] - r.p[i - 1]) ** 2 || 1))); if (Math.hypot(r.p[i - 2] + (r.p[i] - r.p[i - 2]) * s - mx, r.p[i - 1] + (r.p[i + 1] - r.p[i - 1]) * s - mz) < long / 2 + 3) return false; } // people cross here
    for (let i = 0; i <= n; i++) for (const d of [0, depth / 2, depth]) {
      const [px, pz] = at((i / n - 0.5) * long, d);
      if (town.road(px, pz, d ? 0.4 : KERB - 0.1) || town.rails(px, pz) < CLEAR || town.platform(px, pz) < 2.2 || water(data, px, pz)) return false;
    }
    // Room to walk by behind it, as no house has its door blocked then.
    for (let i = 0; i <= n; i++) for (const d of [0, depth * 0.6, depth + 1.2]) if (town.house(...at((i / n - 0.5) * (long + 0.6), d))) return false;
    return true;
  };
  const far = (list: readonly { x: number; z: number }[], x: number, z: number, by: number) => list.every((o) => Math.hypot(o.x - x, o.z - z) >= by);
  const rack = (t: Try): boolean => {
    const long = DOCKS * PITCH;
    if (!free(t, long, LONG)) return false;
    const { dx, dz, nx, nz, by } = t, x = t.x + nx * (by + LONG), z = t.z + nz * (by + LONG);
    out.racks.push({ x, z, dx, dz });
    const n = Math.floor(hash(z, x) * DOCKS); // one or two are out
    for (let i = 0; i < DOCKS; i++) if (i !== n && i !== (n * 5 + 2) % DOCKS) {
      const a = (i + 0.5 - DOCKS / 2) * PITCH;
      out.bikes.push({ x: x + dx * a - nx * (LONG / 2 + 0.03), z: z + dz * a - nz * (LONG / 2 + 0.03), yaw: Math.atan2(-nx, -nz), c: hash(x + i, z), city: true });
    }
    return true;
  };
  for (const s of stops) if (inBox(s.x, s.z) && far(out.racks, s.x, s.z, APART.stop * 0.8)) {
    const near = tries.map((t) => ({ t, d: Math.hypot(t.x - s.x, t.z - s.z) })).filter((c) => c.d < NEAR && c.d > 12).sort((a, b) => a.d - b.d);
    for (const { t } of near) if (far(out.racks, t.x, t.z, APART.stop) && rack(t)) break;
  }
  tries.sort((a, b) => a.luck - b.luck);
  for (const t of tries) if (t.houses >= 2 && t.luck < 0.75 && far(out.racks, t.x, t.z, APART.rack)) rack(t);
  const own: Try[] = [];
  for (const t of tries) {
    if (!t.houses || !far(own, t.x, t.z, APART.own) || !far(out.racks, t.x, t.z, 14)) continue;
    const two = hash(t.z, t.x) < 0.45, long = LONG + (two ? 2.1 : 0.2);
    if (!free(t, long, WIDE)) continue;
    own.push(t);
    for (let i = 0; i < (two ? 2 : 1); i++) {
      const a = two ? (i - 0.5) * 2.05 : 0, d = t.by + WIDE / 2, c = hash(t.x + i * 7, t.z), turn = hash(t.z, t.x + i) < 0.5 ? 0 : Math.PI;
      out.bikes.push({ x: t.x + t.dx * a + t.nx * d, z: t.z + t.dz * a + t.nz * d, yaw: Math.atan2(-t.dx, -t.dz) + turn + (c - 0.5) * 0.16, c, city: false });
    }
  }
  return out;
}
function water({ areas, sea }: Pick<ChunkData, 'areas' | 'sea'>, x: number, z: number): boolean { return areas.some((a) => a.t === 'w' && inside(x, z, a.p) && !a.o.some((h) => inside(x, z, h))) || sea.some((p) => inside(x, z, p)); }
function inside(x: number, z: number, p: readonly number[]): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  return hit;
}
