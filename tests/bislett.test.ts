import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { BEDS, bed } from '../src/world/areas/bislett/colletts';
import { corners, walls, type Place, type Site, type Town } from '../src/world/areas/bislett/kit';
import { PLACES } from '../src/world/areas/bislett/places';
import { nearest } from '../src/world/areas/karljohansgate/line';
import { inside } from '../src/world/areas/karljohansgate/houses';
import { bilinear } from '../src/world/terrain';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const marks = new Map(net.landmarks!.map((l) => [l.id, l])), raw = (id: number): number[] => marks.get(`bi-${id}`)!.p;
const cells = new Map<string, { n: number; h: Float32Array } | undefined>();
const y = (x: number, z: number): number => {
  const i = Math.floor(x / net.chunkSize), j = Math.floor(z / net.chunkSize), key = `${i}_${j}`;
  if (!cells.has(key)) { const f = `public/map/chunks/${key}.json`, t = existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as ChunkData).terrain : undefined; cells.set(key, t && { n: t.n, h: Float32Array.from(t.h, (v) => v / 100) }); }
  const c = cells.get(key)!; return bilinear(c.h, c.n, net.chunkSize, x - i * net.chunkSize, z - j * net.chunkSize);
};
const tracks = net.edges.filter((e) => !e.tunnel).map((e) => e.y.map((_, i): [number, number] => [e.p[i * 2], e.p[i * 2 + 1]]));
const site = (p: Place): Site => ({ y, raw, plan: (id, straight) => corners(raw(id), straight), others: (id) => Object.keys(p.tall).filter((k) => +k !== id).map((k) => corners(raw(+k))) });
const LAYERS = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'] as const;
/** Every corner of everything a place is made of. */
function* points(works: Town[]): Generator<[x: number, y: number, z: number]> {
  for (const b of works) for (const l of LAYERS) if (b.has(l)) { const p = b.geometry(l).attributes.position; for (let i = 0; i < p.count; i++) yield [p.getX(i), p.getY(i), p.getZ(i)]; }
}

describe('along lines 17 and 18', () => {
  const made = new Map<Place, { big: Town[]; small: Town[] }>();
  beforeAll(() => { for (const p of PLACES) made.set(p, { big: [...p.big(site(p))].filter((b) => b !== undefined), small: p.small ? [...p.small(site(p))].filter((b) => b !== undefined) : [] }); });

  it('has a model for every building the map leaves out, and the other way round', () => {
    const ids = PLACES.flatMap((p) => Object.keys(p.tall).map((k) => `bi-${k}`)).sort();
    expect(net.landmarks!.filter((l) => l.id.startsWith('bi-')).map((l) => l.id).sort()).toEqual(ids);
  });

  it('keeps everything clear of the rails, and of the wires over them', () => {
    const bad: string[] = [];
    for (const [p, { big, small }] of made) {
      const near = tracks.filter((t) => t.some(([x, z]) => Math.hypot(x - p.at[0], z - p.at[1]) < p.r + 60));
      const seen = new Set<string>(); // corners close together count as one
      for (const [x, h, z] of points([...big, ...small])) { const high = h - y(x, z) > 9, key = `${Math.round(x * 4)} ${Math.round(z * 4)} ${high}`; if (seen.has(key)) continue; seen.add(key); const d = Math.min(...near.map((t) => Math.abs(nearest(t, x, z).d))); if (d < (high ? 1.8 : 2.4)) bad.push(`${p.name} ${x.toFixed(1)}, ${h.toFixed(1)}, ${z.toFixed(1)}: ${d.toFixed(2)}`); }
      for (const q of p.paved ?? []) for (const [x, z] of q.p) if (Math.min(...near.map((t) => Math.abs(nearest(t, x, z).d))) < 1.5) bad.push(`${p.name} paving ${x}, ${z}`);
    }
    expect([...new Set(bad)].slice(0, 12)).toEqual([]);
  });

  it('stands on the ground all the way round, within its footprints', () => {
    const bad: string[] = [];
    for (const [p, { big }] of made) for (const id of Object.keys(p.tall).map(Number)) {
      const plan = corners(raw(id), 0.35), all = [...points(big)];
      for (const f of walls(plan)) {
        const u = f.u + (f.du * f.len) / 2, v = f.v + (f.dv * f.len) / 2, g = y(u, -v);
        if (!all.some(([x, h, z]) => h < g + 0.05 && Math.hypot(x - u, z + v) < f.len / 2 + 2.6)) bad.push(`${p.name} ${id} at ${u.toFixed(0)}, ${(-v).toFixed(0)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('has only sound geometry, and not too much of it', () => {
    for (const [p, { big, small }] of made) {
      let n = 0; for (const b of [...big, ...small]) for (const l of LAYERS) if (b.has(l)) n += b.geometry(l).index!.count / 3;
      for (const q of points([...big, ...small])) if (!q.every(Number.isFinite)) throw new Error(`${p.name} has a point that is nowhere`);
      expect(n, p.name).toBeLessThan(90_000);
    }
  });

  it('keeps the garden of John Colletts plass inside the turning loop', () => {
    for (const b of BEDS) for (const [u, v] of bed(b)) expect(Math.min(...tracks.map((t) => Math.abs(nearest(t, u, -v).d)))).toBeGreaterThan(3);
    for (const p of PLACES) for (const id of Object.keys(p.tall)) for (const b of BEDS) expect(inside(corners(raw(+id)), b[0], -b[1])).toBe(false);
  });
});
