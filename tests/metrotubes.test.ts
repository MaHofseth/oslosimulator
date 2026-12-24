import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';

const REAL = 'public/map/network.json';

// Two metro tunnels closer beside each other than both are wide either share one roof (src/world/tracks.ts, beside: at most 2.5 m of
// difference), or one runs clear under the other. metro.test.ts looks where their middles cross; here it is all along them.
describe.skipIf(!existsSync(REAL))('the metro\'s tubes', () => {
  it('never lie half in one another, along their whole length', () => {
    const { edges }: NetworkData = JSON.parse(readFileSync(REAL, 'utf8')), cells = new Map<string, [number, number][]>(), found = new Map<string, string>();
    const own = edges.flatMap((e, i) => (e.third && e.tunnel ? [i] : [])), cell = (x: number, z: number) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`;
    for (const i of own) edges[i].y.forEach((_, k) => { const c = cell(edges[i].p[k * 2], edges[i].p[k * 2 + 1]); cells.set(c, [...(cells.get(c) ?? []), [i, k]]); });
    let under = 0;
    for (const i of own) edges[i].y.forEach((y, k) => {
      const x = edges[i].p[k * 2], z = edges[i].p[k * 2 + 1];
      for (const a of [-6, 0, 6]) for (const b of [-6, 0, 6]) for (const [j, m] of cells.get(cell(x + a, z + b)) ?? []) {
        const f = edges[j], d = Math.hypot(f.p[m * 2] - x, f.p[m * 2 + 1] - z), up = f.y[m] - y;
        if (j === i || d > 5.8 || up < 0) continue; // 2.6 m to the wall and 0.3 m of it, twice
        if (up >= 8.4) { under++; continue; } // 6.9 m from the lower rails to the top of the lid, and 1.5 m down to the foot of the upper walls
        if (up > 2.5) found.set(`${i} under ${j}`, `${up.toFixed(1)} m at ${Math.round(x)},${Math.round(z)}, ${d.toFixed(1)} m beside`);
      }
    });
    expect([...found]).toEqual([]);
    expect(under).toBeGreaterThan(100);
  });
});
