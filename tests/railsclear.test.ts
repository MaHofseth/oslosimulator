/** The land never covers a track: at both rails of every one in the open it lies under their tops, and along the metro's under its sleepers too, as the game draws it. */
import { beforeAll, describe, expect, it } from 'vitest';
import { HOLE as STATION } from '../src/world/areas/majorstuen/plan';
import { UNDERGROUND } from '../src/world/areas/sinsen/rails';
import { bottom } from '../src/world/land';
import { drawn, lay, net, terrain, tracks } from './drawn';

/** Half the gauge, and how far the top of a rail stands over the height of the track (rail in src/world/tracks.ts). */
const RAIL = 0.72, TOP = 0.055;
/** Half the length of a metro sleeper, and how far under that height the tops of them lie (bed in the same file). */
const SLEEPER = 1.25, LOW = -0.008;

beforeAll(lay, 600_000);

describe('track in the open', () => {
  // The ground has holes at the mouths of the tunnels and over the metro's cuttings (src/world/ground.ts).
  const holes = new Map<string, [number, number][][]>(), inside = (x: number, z: number, p: [number, number][]): boolean => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on; };
  const open = (x: number, z: number): boolean => {
    const key = `${Math.floor(x / net.chunkSize)}_${Math.floor(z / net.chunkSize)}`;
    let l = holes.get(key); if (!l) holes.set(key, (l = [...tracks.holes(key, (a, b) => terrain.height(a, b) ?? 0), STATION].map((r) => Array.from({ length: r.length / 2 }, (_, i): [number, number] => [r[2 * i], r[2 * i + 1]]))));
    return l.some((p) => inside(x, z, p));
  };
  // At Sinsen the scenery's portal stands where its cutting ends, up to 20 m before OSM's tunnel begins (areas/sinsen/railway.ts): past that the track is in it.
  const mouths = UNDERGROUND.map((l) => { const [a, b] = [l[l.length - 2], l[l.length - 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: b[0], z: b[1], dx: (b[0] - a[0]) / d, dz: (b[1] - a[1]) / d }; });
  const behind = (x: number, z: number): boolean => mouths.some((m) => { const s = (x - m.x) * m.dx + (z - m.z) * m.dz, o = (z - m.z) * m.dx - (x - m.x) * m.dz; return s > -1 && s < 21 && Math.abs(o) < 2.5; });
  // How far the land lies over the height of the track at the places so far off its middle, beyond what it may.
  const over = (offsets: readonly number[], limit: number, only = (_e: (typeof net.edges)[number]): boolean => true): { looked: number; list: string[] } => {
    const found = new Map<string, { n: number; most: number; at: string }>(); let looked = 0;
    net.edges.forEach((e, i) => {
      if (e.tunnel || e.bridge || !only(e)) return;
      e.y.forEach((y, k) => {
        const a = Math.max(0, k - 1) * 2, b = Math.min(e.y.length - 1, k + 1) * 2, dx = e.p[b] - e.p[a], dz = e.p[b + 1] - e.p[a + 1], l = Math.hypot(dx, dz) || 1;
        for (const side of offsets) {
          // An end lies on the seam between its own cutting and the next: just inside it.
          const on = k === 0 ? 0.3 : k === e.y.length - 1 ? -0.3 : 0, x = e.p[k * 2] - (dz / l) * side + (dx / l) * on, z = e.p[k * 2 + 1] + (dx / l) * side + (dz / l) * on, h = drawn(x, z); if (h === undefined || open(x, z) || behind(x, z)) continue;
          // Between the walls of a cutting its own floor is what lies under them, not the land over it.
          const low = bottom(x, z), up = (low !== undefined && Math.abs(low - y) < 1.5 ? low : h) - y; looked++;
          if (up <= limit) continue;
          const id = `${i}:${Math.floor(k / 25)}`, v = found.get(id); if (!v) found.set(id, { n: 1, most: up, at: `edge ${i}${e.third ? ' metro' : ''}${e.depot ? ' ' + e.depot : ''}${e.own ? ' own' : ''}${e.cut ? ' cut' : ''} at ${x.toFixed()}, ${z.toFixed()}, sample ${k}` }); else { v.n++; v.most = Math.max(v.most, up); }
        }
      });
    });
    return { looked, list: [...found.values()].sort((a, b) => b.most - a.most).map((v) => `${v.at}: ${v.most.toFixed(3)} m over it, ${v.n} places`) };
  };
  it('has both its rails above the land everywhere', () => {
    const { looked, list } = over([-RAIL, RAIL], TOP);
    expect(looked).toBeGreaterThan(1e5);
    expect(list).toEqual([]);
  });
  it('shows the metro its sleepers from end to end', () => {
    const { looked, list } = over([-SLEEPER, -RAIL, 0, RAIL, SLEEPER], LOW, (e) => !!e.third);
    expect(looked).toBeGreaterThan(1e5);
    expect(list).toEqual([]);
  });
});
