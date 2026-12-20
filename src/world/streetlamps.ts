/** Where the street lamps of the generated town stand: worked out with each chunk by the worker, without graphics. */
import type { ChunkData } from '../map';
import { Kind, LOW, TALL } from '../shade/lamps';
import { ceiling, grounded } from './decks';
import { kerbed } from './street/roads';

export interface Around {
  /** Is this in a street? `by` metres beside it count, too. */
  road(x: number, z: number, by?: number): boolean;
  building(x: number, z: number, least?: number): boolean;
  height(x: number, z: number): number;
  /** How far away the nearest rails and platforms are. */
  rails(x: number, z: number): number; platform(x: number, z: number): number;
  /** Is this in town, where small lanes and paths have lamps as well? */
  town(x: number, z: number): boolean;
}
/** Closer than this there are never two. */
export const APART = 15;
/** Under the lamp in the middle of a street: over the rails it hangs higher than the wire of the trams. */
export const HANG = 7.4, OVER_RAILS = 8.6;

/** Lamps within a box of the map, as rows of LAMP numbers: see src/shade/lamps.ts. */
export function streetLamps(roads: ChunkData['roads'], box: { x: number; z: number; size: number }, at: Around): Float32Array {
  const out: number[] = [], inBox = (x: number, z: number): boolean => x >= box.x && z >= box.z && x < box.x + box.size && z < box.z + box.size;
  const cells = new Map<number, number[]>(), cell = (a: number, b: number): number => Math.floor(a / APART) * 100003 + Math.floor(b / APART);
  const lonely = (x: number, z: number, far: number): boolean => {
    const r = Math.ceil(far / APART);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const k of cells.get(cell(x + i * APART, z + j * APART)) ?? []) if (Math.hypot(out[k] - x, out[k + 2] - z) < far) return false;
    return true;
  };
  const put = (...row: [x: number, y: number, z: number, dx: number, dz: number, kind: Kind, a: number, b: number]): void => { const c = cell(row[0], row[2]), l = cells.get(c); if (l) l.push(out.length); else cells.set(c, [out.length]); out.push(...row); };

  /** Whether a bridge leaves room here for something this high. */
  const open = (x: number, z: number, ground: number, high: number): boolean => { const under = ceiling(x, z, ground); return under === undefined || under > ground + high + 0.4; };

  /** A post beside the street, or a lamp on a wire between the houses where it is narrow. */
  const one = (x: number, z: number, dx: number, dz: number, w: number, side: number, far: number, tall = w > 5): boolean => {
    if (!lonely(x, z, far - w / 2 - 3)) return false; // quickly, as most lanes and paths run beside a street that has its lamps
    const walls = w > 4.5 ? [1, -1].map((s) => { for (let d = w / 2; d < 12; d += 0.75) if (at.building(x - dz * d * s, z + dx * d * s, 9.5)) return d; return 0; }) : [0, 0];
    if (walls[0] && walls[1] && walls[0] + walls[1] < 21) {
      const mid = (walls[0] - walls[1]) / 2, cx = x - dz * mid, cz = z + dx * mid, half = (walls[0] + walls[1]) / 2;
      if (!inBox(cx, cz) || !lonely(cx, cz, far)) return false;
      const ground = at.height(cx, cz), hang = at.rails(cx, cz) < 9 ? OVER_RAILS : HANG; if (!open(cx, cz, ground, hang)) return false;
      put(cx, ground + hang, cz, -dz, dx, Kind.hung, half, half); return true;
    }
    const { high, arm } = tall ? TALL : LOW;
    for (const s of [side, -side]) for (const off of [0.7, 1.4]) {
      const d = (w / 2 + off) * s, px = x - dz * d, pz = z + dx * d;
      if (at.road(px, pz, 0.2) || at.building(px, pz) || at.rails(px, pz) < 2.4 || at.platform(px, pz) < 1.6) continue;
      const hx = px + dz * arm * s, hz = pz - dx * arm * s;
      if (!inBox(px, pz) || !lonely(hx, hz, far) || at.rails(hx, hz) < 1.8) continue;
      const ground = at.height(px, pz); if (!open(px, pz, ground, high) || !open(hx, hz, ground, high)) continue;
      put(hx, ground + high, hz, dz * s, -dx * s, Kind.post, high, arm); return true;
    }
    return false;
  };
  const along = (p: number[], every: number, w: number, far: number, tall?: boolean): void => {
    let next = every * 0.4, side = 1;
    for (let i = 2; i < p.length; i += 2) {
      const ux = p[i] - p[i - 2], uz = p[i + 1] - p[i - 1], l = Math.hypot(ux, uz); if (l < 0.01) continue;
      for (; next < l; next += every) {
        // A little before or after, if just there is no room.
        for (const by of [0, 3, -3, 6]) { const t = Math.max(0, Math.min(l, next + by)); if (one(p[i - 2] + (ux * t) / l, p[i - 1] + (uz * t) / l, ux / l, uz / l, w, side, far, tall)) { if (w > 8.5) side = -side; break; } }
      }
      next -= l;
    }
  };
  // Wide streets first, so that lanes fill in what is left.
  for (const r of [...roads].filter((r) => r.t === 'r').sort((a, b) => b.w - a.w)) for (const p of grounded(r.p)) if (kerbed(r) || at.town(p[0], p[1])) along(p, r.w > 8.5 ? 24 : kerbed(r) ? 28 : 32, r.w, kerbed(r) ? APART + 4 : 22, kerbed(r));
  for (const r of roads) if (r.t === 'f' && r.w >= 2.3) for (const p of grounded(r.p, true)) if (at.town(p[0], p[1])) along(p, 28, r.w, 25);
  return new Float32Array(out);
}

/** Light that falls out of shops on to the pavement: one for every piece of wall with big windows, as corners of the wall and the height of the street. */
export function shopLight(walls: readonly { ax: number; az: number; bx: number; bz: number; y: number }[]): Float32Array {
  const out: number[] = [];
  for (const { ax, az, bx, bz, y } of walls) {
    const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, n = Math.max(1, Math.round(l / 14));
    if (l < 4) continue;
    // In front is to the left of whoever walks from a to b.
    for (let i = 0; i < n; i++) { const s = ((i + 0.5) / n) * l; out.push(ax + dx * s + dz * 0.6, y + 1.9, az + dz * s - dx * 0.6, dx, dz, Kind.shop, l / n / 2, 0); }
  }
  return new Float32Array(out);
}
