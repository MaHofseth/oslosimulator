import { beforeAll, describe, expect, it } from 'vitest';
import { split } from '../src/world/ground';
import { Index2d } from '../src/world/index2d';
import { asphalt, PALETTES } from '../src/world/palette';
import { bare } from '../src/world/sidewalks/places';
import { grit } from '../src/world/street/grit';
import { lay } from '../src/world/street/lay';
import { letters } from '../src/world/street/letters';
import { BED, Kind, marks, STRIPE, type Mark } from '../src/world/street/marks';
import { area, facets, part, without, type Ring } from '../src/world/street/shape';
import { drawn, laid, net, terrain, town, tracks } from './sidewalks.town';

const SIZE = net.chunkSize, all = new Map<string, Mark[]>(), PAINT = [Kind.zebra, Kind.white, Kind.yellow];
const ground = drawn;
const of = (...kinds: Kind[]): Mark[] => [...all.values()].flatMap((l) => l.filter((m) => kinds.includes(m.kind)));
const at = (m: Mark, x: number, z: number): [number, number] => { const dx = x - m.x, dz = z - m.z; return [dx * m.ux + dz * m.uz, dz * m.ux - dx * m.uz]; };
const name = (m: Mark): string => `${m.kind} ${m.x.toFixed(1)} ${m.z.toFixed(1)}`;
/** Points all over a shape, a little inside its edge. */
function* inside(p: Ring): Generator<[number, number]> {
  let mx = 0, mz = 0; const n = p.length / 2; for (let i = 0; i < p.length; i += 2) { mx += p[i] / n; mz += p[i + 1] / n; }
  yield [mx, mz];
  for (const f of [0.97, 0.5]) for (let i = 0; i < p.length; i += 2) for (const t of [0, 0.25, 0.5, 0.75]) { const j = (i + 2) % p.length, x = p[i] + (p[j] - p[i]) * t, z = p[i + 1] + (p[j + 1] - p[i + 1]) * t; yield [mx + (x - mx) * f, mz + (z - mz) * f]; }
}

beforeAll(async () => {
  for (const key of net.chunks) {
    const t = await town(key), index = new Map<string, Index2d>(), road = (x: number, z: number): boolean => { const k = `${Math.floor(x / SIZE)}_${Math.floor(z / SIZE)}`; let i = index.get(k); if (!i) index.set(k, i = new Index2d(terrain.cells.get(k)?.data)); return i.street(x, z); };
    const beds = (tracks.touching.get(key) ?? []).filter((r) => !net.edges[r.edge].depot).flatMap((r) => split(r, tracks, road)).flatMap((b) => (b.kind === 'street' ? [b.p] : []));
    all.set(key, marks(key, { ...t, tracks, laid: await laid(key), beds }));
  }
}, 240_000);

describe('marks on the streets', () => {
  it('are there all over town', () => {
    expect(of(Kind.zebra).length).toBeGreaterThan(2000); expect(of(Kind.white).length).toBeGreaterThan(2000); expect(of(Kind.yellow).length).toBeGreaterThan(500);
    expect(of(Kind.bed).length).toBeGreaterThan(2000); expect(of(Kind.lid).length).toBeGreaterThan(500); expect(of(Kind.drain).length).toBeGreaterThan(1000); expect(of(Kind.patch).length).toBeGreaterThan(500);
    expect(of(...PAINT, Kind.patch, Kind.lid, Kind.drain).every((m) => m.ring.every(Number.isFinite) && Math.abs(Math.hypot(m.ux, m.uz) - 1) < 1e-6)).toBe(true);
  });

  it('have stripes along the direction of driving, square to some street that runs there', () => {
    const bad: string[] = [];
    for (const [key, list] of all) {
      const streets = (terrain.cells.get(key)?.data ?? undefined)?.roads.filter((r) => r.t === 'r') ?? [];
      for (const m of list) if (m.kind === Kind.zebra) {
        let best = 1;
        for (const { p, w } of streets) for (let i = 3; i < p.length; i += 2) {
          const ux = p[i - 1] - p[i - 3], uz = p[i] - p[i - 2], l = Math.hypot(ux, uz) || 1, t = Math.max(0, Math.min(1, ((m.x - p[i - 3]) * ux + (m.z - p[i - 2]) * uz) / (l * l)));
          if (Math.hypot(p[i - 3] + ux * t - m.x, p[i - 2] + uz * t - m.z) < w / 2 + 8) best = Math.min(best, Math.abs(ux * m.ux + uz * m.uz) / l); // u runs over the street
        }
        if (best > 0.01) bad.push(name(m));
      }
    }
    expect(bad).toEqual([]);
  });

  it('keep all paint off the rails and their grooves', () => {
    const bad: string[] = [], steel = tracks.net.edges.filter((e) => !e.tunnel && !e.bridge), near = new Map<string, number[][]>();
    for (const e of steel) for (let i = 3; i < e.p.length; i += 2) { const s = [e.p[i - 3], e.p[i - 2], e.p[i - 1], e.p[i]], k = `${Math.floor(s[0] / 10)}_${Math.floor(s[1] / 10)}`, l = near.get(k); if (l) l.push(s); else near.set(k, [s]); }
    for (const m of of(...PAINT)) for (const [x, z] of inside(m.ring)) {
      const [u, v] = at(m, x, z); if (Math.abs(u) > m.hu || Math.abs(v) > m.hv) continue; // beside the paint on it
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [ax, az, bx, bz] of near.get(`${Math.floor(x / 10) + a}_${Math.floor(z / 10) + b}`) ?? []) {
        const l = Math.hypot(bx - ax, bz - az), along = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l, off = Math.abs(((z - az) * (bx - ax) - (x - ax) * (bz - az)) / l);
        if (along > 0 && along < l && off > 0.7175 - 0.085 && off < 0.7175 + 0.05) bad.push(name(m));
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  it('have stones along the edge only where no sidewalk and no other street is', () => {
    const list = of(Kind.edge); expect(list.length).toBeGreaterThan(2000); const bad: string[] = [];
    for (const [key, l] of all) { const streets = terrain.cells.get(key)?.data?.roads.filter((r) => r.t === 'r') ?? []; for (const m of l) if (m.kind === Kind.edge && !streets.some(({ p, w }) => { for (let i = 3; i < p.length; i += 2) { const ux = p[i - 1] - p[i - 3], uz = p[i] - p[i - 2], t = Math.max(0, Math.min(1, ((m.x - p[i - 3]) * ux + (m.z - p[i - 2]) * uz) / (ux * ux + uz * uz || 1))); if (Math.abs(Math.hypot(p[i - 3] + ux * t - m.x, p[i - 2] + uz * t - m.z) - w / 2 - 0.1) < 0.15) return true; } return false; })) bad.push(name(m)); }
    expect(bad).toEqual([]);
  });

  it('never lie beside the street', () => {
    const bad: string[] = [];
    for (const [key, list] of all) {
      const streets = terrain.cells.get(key)?.data?.roads.filter((r) => r.t === 'r') ?? [];
      for (const m of list) if ([...PAINT, Kind.patch, Kind.lid].includes(m.kind) && !(tracks.distance(m.x, m.z) < 2.3)) {
        const on = streets.some(({ p, w }) => { for (let i = 3; i < p.length; i += 2) { const ux = p[i - 1] - p[i - 3], uz = p[i] - p[i - 2], t = Math.max(0, Math.min(1, ((m.x - p[i - 3]) * ux + (m.z - p[i - 2]) * uz) / (ux * ux + uz * uz || 1))); if (Math.hypot(p[i - 3] + ux * t - m.x, p[i - 2] + uz * t - m.z) < w / 2 + 0.05) return true; } return false; });
        if (!on) bad.push(name(m));
      }
    }
    expect(bad).toEqual([]);
  });

  it('have bays for parked cars where the map knows of any, between the rails and the kerb, and none on a crossing', () => {
    let bays = 0; const zebra = of(Kind.zebra), bad: string[] = [];
    for (const [key, list] of all) for (let i = 0, l = terrain.cells.get(key)?.data?.marks?.bays ?? []; i < l.length; i += 5) {
      const ends = list.filter((m) => m.kind === Kind.white && m.hu === 0.4 && Math.hypot(m.x - l[i], m.z - l[i + 1]) < 0.01); if (!ends.length) continue;
      bays++; if (tracks.distance(l[i], l[i + 1]) < BED + 0.3 || zebra.some((m) => Math.hypot(m.x - l[i], m.z - l[i + 1]) < 2.5)) bad.push(name(ends[0]));
    }
    expect(bays).toBeGreaterThan(150); expect(bad).toEqual([]);
  });

  it('say which road a lane leads to, in letters that stay off the rails and the other lanes', () => {
    for (const [text, wide] of [['Ring 3', 2.7], ['E6', 1]] as const) { const all = letters(text).flat(); expect(Math.max(...all.map(([, v]) => Math.abs(v)))).toBeLessThan(wide / 2); expect(Math.max(...all.map(([u]) => Math.abs(u)))).toBeLessThan(1.5); expect(all.every((q) => q.every(Number.isFinite))).toBe(true); }
    const said = [...terrain.cells.values()].flatMap((c) => c.data?.marks?.letters ?? []); for (const [x, z, , , text] of said) { expect(Math.hypot(x - 2920, z + 3003), text).toBeLessThan(12); expect(letters(text).length).toBeGreaterThan(8); }
  });

  it('are in one chunk each, and none is there twice', () => {
    for (const [key, list] of all) { const [i, j] = key.split('_').map(Number); for (const m of list) if (Math.floor(m.x / SIZE) !== i || Math.floor(m.z / SIZE) !== j) { const [a, b] = [m.x / SIZE - i, m.z / SIZE - j]; expect(Math.min(...[a, b, 1 - a, 1 - b]) * SIZE, name(m)).toBeGreaterThan(-1.2); } }
    // Two stripes in the same place, from whichever chunks, lie closer than any two beside each other.
    const cells = new Map<string, Mark[]>(), bad: string[] = [], seen = new Set<string>();
    for (const m of of(Kind.zebra)) { const id = `${m.x.toFixed(3)} ${m.z.toFixed(3)}`; if (seen.has(id)) continue; seen.add(id); const k = `${Math.floor(m.x)}_${Math.floor(m.z)}`, l = cells.get(k); if (l) l.push(m); else cells.set(k, [m]); }
    for (const l of cells.values()) for (const m of l) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of cells.get(`${Math.floor(m.x) + a}_${Math.floor(m.z) + b}`) ?? []) if (o !== m && Math.abs(o.ux * m.ux + o.uz * m.uz) > 0.98) { const [u, v] = at(m, o.x, o.z); if (Math.abs(u) < STRIPE * 2 - 0.02 && Math.abs(v) < 2) bad.push(name(m)); }
    expect(bad).toEqual([]);
  });

  it('leave out what is paved by hand, and lids and patches keep clear of the rails', () => {
    expect(of(Kind.zebra, Kind.patch, Kind.lid, Kind.drain, Kind.bed).filter((m) => m.kind !== Kind.bed && bare(m.x, m.z, ground)).map(name)).toEqual([]);
    expect(of(Kind.patch, Kind.lid, Kind.drain).filter((m) => tracks.distance(m.x, m.z, ground(m.x, m.z)) < BED).map(name)).toEqual([]);
  });

  it('begin and end as far from both kerbs at Olaf Ryes plass', async () => {
    // The crossing of Sofienberggata, 11 m of street without rails: stripes a metre apart, in one row.
    const row = of(Kind.zebra).filter((m) => Math.abs(m.x - 1740.6) < 2 && m.z > -434 && m.z < -423).sort((a, b) => a.z - b.z);
    expect(row.length).toBeGreaterThan(4);
    for (let i = 1; i < row.length; i++) expect(Math.hypot(row[i].x - row[i - 1].x, row[i].z - row[i - 1].z)).toBeCloseTo(1, 1);
    const { kerbs } = await laid('3_-1'), gap = ({ x, z }: Mark): number => { let d = Infinity; for (const k of kerbs) for (let i = 3; i < k.length; i += 3) { const ux = k[i] - k[i - 3], uz = k[i + 1] - k[i - 2], t = Math.max(0, Math.min(1, ((x - k[i - 3]) * ux + (z - k[i - 2]) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(k[i - 3] + ux * t - x, k[i - 2] + uz * t - z)); } return d; };
    const a = gap(row[0]), b = gap(row.at(-1)!); expect(Math.abs(a - b)).toBeLessThan(0.2); expect(Math.max(a, b)).toBeLessThan(1.4);
  });

  it('follow the ground as it is drawn, and face up', () => {
    // On the map's own squares, whose triangles `lay` follows by itself; on finer land the worker cuts the marks along that land's lines.
    const coarse = (x: number, z: number): number => terrain.drawn(x, z) ?? 0; let wide = 0, turned = 0;
    for (const [key, list] of all) {
      const [i, j] = key.split('_').map(Number), p = lay(list, i * SIZE, j * SIZE, (x, z) => terrain.drawn(x, z)); if (!p) continue;
      expect(p.pos.length / 3).toBe(p.mark!.length / 4);
      for (let k = 0; k < p.idx!.length; k += 3) {
        const [a, b, c] = [0, 1, 2].map((n) => { const v = p.idx![k + n] * 3; return [p.pos[v], p.pos[v + 1], p.pos[v + 2]]; });
        if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < -1e-3) turned++;
        const x = (a[0] + b[0] + c[0]) / 3, z = (a[2] + b[2] + c[2]) / 3; wide = Math.max(wide, Math.abs((a[1] + b[1] + c[1]) / 3 - coarse(x + i * SIZE, z + j * SIZE) - 0.006));
      }
    }
    expect(turned).toBe(0); expect(wide).toBeLessThan(0.004);
  });
});

describe('shapes', () => {
  const box: Ring = [0, 0, 4, 0, 4, 2, 0, 2];
  it('are cut without losing any', () => { const [a, b] = part(box, 1, 0.3, 2); expect(area(a) + area(b)).toBeCloseTo(8, 6); expect(part(box, 1, 0, 9)[1]).toEqual([]); });
  it('lose a band, and only that', () => { const left = without([box], -1, 1, 5, 1, -0.2, 0.3); expect(left.reduce((a, p) => a + area(p), 0)).toBeCloseTo(8 - 2, 6); });
  it('are cut where the triangles of the ground meet', () => { const out: Ring[] = []; facets([-3, -4, 27, 1, 22, 18, 2, 13], 10, (p) => out.push(p)); expect(out.reduce((a, p) => a + area(p), 0)).toBeCloseTo(area([-3, -4, 27, 1, 22, 18, 2, 13]), 5); });
});

describe('asphalt', () => {
  it('is the only thing on the ground with so little green in it', () => {
    const light = (c: string): number[] => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2), violet = (c: string): number => { const [r, g, b] = light(c); return 1 - g / Math.min(r, b); };
    for (const p of Object.values(PALETTES)) for (const [k, c] of Object.entries(p)) if (k === 'road' || k === 'wheel') expect(violet(asphalt(c)), k).toBeGreaterThan(0.45); else expect(violet(c), k).toBeLessThan(0.1);
  });
  it('has a grain that leaves nothing behind from far away', () => {
    const g = grit(128); for (let c = 0; c < 4; c++) { let sum = 0; for (let i = c; i < g.length; i += 4) sum += g[i]; expect(Math.abs(sum / (g.length / 4) - 127.5)).toBeLessThan(4); }
  });
});
