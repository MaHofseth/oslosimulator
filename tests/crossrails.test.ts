/** Nothing stands across a road on a bridge: the walls of a cutting, and the railings on them, end where any bridge lies on top. */
import { expect, it } from 'vitest';
import { DECKS, deckHeight } from '../src/world/decks';
import { SITES, surface } from '../src/world/land';
import { Walls } from '../src/car/walls';

it('has no railing of a cutting across the road of a bridge', () => {
  const across: string[] = [];
  for (const { cuts } of SITES) for (const c of cuts) {
    const own = new Walls(), lines: number[][] = [], add = own.add.bind(own);
    own.add = (o, ax, az, bx, bz, low, high) => { lines.push([ax, az, bx, bz, low, high]); add(o, ax, az, bx, bz, low, high); };
    c.walls(own, c, (x, z, y) => surface(x, z, y));
    for (const [ax, az, bx, bz, , high] of lines) for (const t of [0.25, 0.5, 0.75]) {
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = deckHeight(x, z, high - 1.1); // the road there, if a bridge's lies near the top of the wall
      if (y === undefined || high < y + 0.3) continue;
      const d = DECKS.find((q) => { const f = q.find(x, z, -0.8); return !!f && Math.abs(f.y - y) < 0.3; }); if (d) across.push(`${c.plan.name} across ${d.plan.name} at ${x.toFixed(0)},${z.toFixed(0)}`);
    }
  }
  expect([...new Set(across.map((l) => l.replace(/ at .*/, '')))], across.slice(0, 5).join('; ')).toEqual([]);
});
