/** What a jet of water can run into on its way: the ground, walls, people, cars and trams, or the inside of the tram one stands in. No graphics here. */
import type { Meet, Meets } from './spray';

interface Spot { x: number; y: number; z: number }
export interface Town {
  /** Where the feet of whoever squirts are. */
  feet: Readonly<Spot>;
  height(x: number, z: number, y: number): number | undefined;
  /** How much of the way between two places is clear of walls at height y, 0 to 1. */
  clear(ax: number, az: number, bx: number, bz: number, y: number): number;
  /** Metres to the first car from here, or `far`. */
  car(from: Readonly<Spot>, dir: Readonly<Spot>, far: number): number;
  /** The middle lines of the trams about. */
  trams: readonly { body: readonly Readonly<Spot>[] }[];
  /** x, y and z of everybody near, on the ground they stand on. */
  people: readonly number[];
  /** Says what is inside the tram, when one is in there too. */
  roof?: { covers(x: number, y: number, z: number): boolean };
}
const SHOULDERS = 0.27, TALL = 1.75, CEILING = 2.15, TRAM = { half: 1.35, high: 3.5 };
const WAY: Spot = { x: 0, y: 0, z: 0 };

export function meeting(town: Town): Meet {
  const { feet, people, roof } = town;
  return (a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1;
    let at = 1, what: Meets['what'] | undefined;
    const met = (t: number, by: Meets['what']) => { if (t <= at) { at = Math.max(0, t); what = by; } };
    const floor = roof ? feet.y : town.height(b.x, b.z, feet.y);
    if (floor !== undefined && b.y <= floor) met(a.y > floor ? (a.y - floor) / (a.y - b.y) : 0, 'ground');
    if (roof) { if (b.y > feet.y + CEILING || !roof.covers(b.x, b.y, b.z)) met(0.5, 'wall'); } else {
      const open = town.clear(a.x, a.z, b.x, b.z, (a.y + b.y) / 2);
      if (open < 1) met(open, 'wall');
      for (const { body } of town.trams) for (let i = 1; i < body.length; i++) {
        const p = body[i - 1], q = body[i], ux = q.x - p.x, uz = q.z - p.z, t = Math.max(0, Math.min(1, ((b.x - p.x) * ux + (b.z - p.z) * uz) / (ux * ux + uz * uz || 1)));
        if (b.y > p.y && b.y < p.y + TRAM.high && Math.hypot(b.x - p.x - ux * t, b.z - p.z - uz * t) < TRAM.half) met(0.5, 'wall');
      }
      WAY.x = dx / l; WAY.y = dy / l; WAY.z = dz / l;
      const far = town.car(a, WAY, l);
      if (far < l) met(far / l, 'car');
    }
    for (let i = 0; i < people.length; i += 3) {
      if (b.y < people[i + 1] || b.y > people[i + 1] + TALL) continue;
      const ox = people[i] - a.x, oz = people[i + 2] - a.z, t = Math.max(0, Math.min(1, (ox * dx + oz * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(ox - dx * t, oz - dz * t) < SHOULDERS) met(t, 'person');
    }
    return what && { at, what };
  };
}
