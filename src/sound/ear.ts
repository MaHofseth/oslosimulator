/** Where the ear is: how far from a train and on which side of it, in a station hall underground or not, and how much of a town there is around. No Web Audio and no graphics. */
import type { NetworkData } from '../map';

interface Spot { x: number; y: number; z: number }

/** From an ear to the nearest place along a train, given as points from its front to its rear. `right` is to the right of the ear, level and of length 1. */
export function nearest(body: readonly Spot[], ear: Spot, right: { x: number; z: number }): { away: number; side: number } {
  let away = Infinity, side = 0;
  body.forEach((b, i) => {
    const a = body[Math.max(0, i - 1)], ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, l = ux * ux + uy * uy + uz * uz;
    const k = l ? Math.max(0, Math.min(1, ((ear.x - a.x) * ux + (ear.y - a.y) * uy + (ear.z - a.z) * uz) / l)) : 0;
    const x = a.x + ux * k - ear.x, y = a.y + uy * k - ear.y, z = a.z + uz * k - ear.z, d = Math.hypot(x, y, z);
    if (d < away) { away = d; side = (x * right.x + z * right.z) / Math.max(6, d); } // close by it is all around
  });
  return { away, side };
}

/** How far along the platforms of a hall it is still a hall, m from the middle, and where it is a tube again; and how far up or down it reaches. */
const HALL = 55, GONE = 80, HIGH = 9;
export class Halls {
  private readonly middles: Spot[] = [];
  constructor(net: NetworkData) {
    for (const s of net.stops) {
      const e = net.edges[s.edge];
      if (!e?.tunnel) continue;
      const at = Math.max(0, Math.min(1, (s.from + s.to) / 2 / e.length)) * (e.p.length / 2 - 1), i = Math.min(e.p.length / 2 - 2, Math.floor(at)), k = at - i, y = (at / (e.p.length / 2 - 1)) * (e.y.length - 1), j = Math.min(e.y.length - 1, Math.round(y));
      this.middles.push({ x: e.p[i * 2] + (e.p[i * 2 + 2] - e.p[i * 2]) * k, y: e.y[j], z: e.p[i * 2 + 1] + (e.p[i * 2 + 3] - e.p[i * 2 + 1]) * k });
    }
  }
  /** 1 in a hall, 0 out of one. */
  at(p: Spot): number {
    let best = 0;
    for (const m of this.middles) if (Math.abs(m.y - p.y) < HIGH) best = Math.max(best, Math.min(1, (GONE - Math.hypot(m.x - p.x, m.z - p.z)) / (GONE - HALL)));
    return best;
  }
}

/** The middle of the town, about Stortinget, and how the murmur of its streets thins out towards the hills. */
const TOWN = { x: 700, z: 500, all: 2000, least: 6000 };
export const townAt = (x: number, z: number): number => 0.25 + 0.75 * Math.max(0, Math.min(1, (TOWN.least - Math.hypot(x - TOWN.x, z - TOWN.z)) / (TOWN.least - TOWN.all)));
