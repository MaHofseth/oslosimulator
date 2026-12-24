/** What grows and stands beside the metro as it was measured: the trees of `canopy` are where the ground is free and clear of the trains, and the fences too. */
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { canopyOf } from '../src/world/greenery';
import { hedges } from '../src/world/gardens';
import { between, fences } from '../src/world/lineside';
import { Tracks } from '../src/world/tracks';
import { trees } from '../src/world/trees';
import { strips, tufts, verge } from '../src/world/verge';
// @ts-expect-error: plain JavaScript
import { PLANTED, thin } from '../tools/greenery.mjs';

const url = (name: string): URL => new URL(`../public/map/${name}.json`, import.meta.url), read = (name: string): unknown => JSON.parse(readFileSync(url(name), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, tracks = new Tracks(net);
const chunks = new Map(net.chunks.map((k) => [k, read(`chunks/${k}`) as ChunkData])), grown = [...chunks].filter(([, c]) => c.canopy).map(([key, data]) => { const [i, j] = key.split('_').map(Number); return { key, data, x0: i * size, z0: j * size }; });

describe('the trees beside the metro', () => {
  it('are read as they were packed: 25 m squares, then four letters a tree', () => {
    const mask = Array.from({ length: 400 }, (_, i): number => (i === 21 ? 1 : 0)), L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', put = (v: number): string => [18, 12, 6, 0].map((s) => L[(v >> s) & 63]).join('');
    let bits = ''; for (let q = 0; q < 400; q += 6) bits += L[mask.slice(q, q + 6).reduce((a, b, i) => a | (b << i), 0)];
    const c = canopyOf({ canopy: bits + put((20 << 16) | (18 << 8) | 128 | 25) } as ChunkData, 1000, -500, 500);
    expect(c.trees).toHaveLength(4); const [x, z, h, spruce] = c.trees;
    expect(x).toBeGreaterThanOrEqual(1000 + (18 * 500) / 256); expect(x).toBeLessThan(1000 + (19 * 500) / 256); expect(z).toBeGreaterThanOrEqual(-500 + (20 * 500) / 256); expect(z).toBeLessThan(-500 + (21 * 500) / 256);
    expect([h, spruce]).toEqual([12.5, 1]); expect(c.known(1030, -470)).toBe(true); expect(c.known(1010, -470)).toBe(false); expect(c.known(1030, -440)).toBe(false); expect(c.known(990, -470)).toBe(false);
    expect(canopyOf(undefined, 0, 0, 500).trees).toEqual([]);
  });
  it('stand along all the lines, as tall as trees are', () => {
    expect(grown.length).toBeGreaterThan(300);
    let n = 0, conifers = 0; const odd: string[] = [];
    for (const { key, data, x0, z0 } of grown) { const c = canopyOf(data, x0, z0, size); for (let i = 0; i < c.trees.length; i += 4) { const [x, z, h, s] = c.trees.slice(i, i + 4); n++; conifers += s; if (!(x >= x0 && x < x0 + size && z >= z0 && z < z0 + size && h >= 1 && h <= 42)) odd.push(`${key}: ${x},${z} ${h}`); } }
    expect(n).toBeGreaterThan(120000); expect(conifers / n).toBeGreaterThan(0.1); expect(conifers / n).toBeLessThan(0.45); expect(odd).toEqual([]);
  });
  it('are known wherever a tram or a metro train runs in the open', () => {
    const bare = new Map<string, number>(), by = new Map(grown.map((g) => [g.key, canopyOf(g.data, g.x0, g.z0, size)])); let all = 0;
    for (const e of net.edges) if (!e.tunnel && !e.depot && (e.lines?.length || e.metro)) for (let i = 0; i < e.p.length; i += 20) {
      const [x, z] = [e.p[i], e.p[i + 1]], key = `${Math.floor(x / size)}_${Math.floor(z / size)}`; all++;
      if (!by.get(key)?.known(x, z)) bare.set(key, (bare.get(key) ?? 0) + 1);
    }
    expect(all).toBeGreaterThan(5000); expect([...bare]).toEqual([]);
  });
  it('are left to the models where those plant their own', () => {
    const doubled: string[] = [];
    for (const { key, data, x0, z0 } of grown) { const t = canopyOf(data, x0, z0, size).trees; for (let i = 0; i < t.length; i += 4) for (const [by, ...l] of PLANTED as number[][]) for (let q = 2; q < l.length; q += 2) { const ux = l[q] - l[q - 2], uz = l[q + 1] - l[q - 1], f = Math.max(0, Math.min(1, ((t[i] - l[q - 2]) * ux + (t[i + 1] - l[q - 1]) * uz) / (ux * ux + uz * uz))); if (Math.hypot(l[q - 2] + ux * f - t[i], l[q - 1] + uz * f - t[i + 1]) < by - 2) doubled.push(`${key}: ${t[i].toFixed(0)},${t[i + 1].toFixed(0)}`); } }
    expect(doubled).toEqual([]);
  });
  it('keep their crowns off the trains, and the bushes come last', () => {
    const close: string[] = []; let n = 0, low = 0;
    for (const { data, x0, z0 } of grown) for (const f of trees([], x0, z0, size, () => 0, tracks, () => false, [], canopyOf(data, x0, z0, size).trees)) for (let k = 0, i = 0; k < f.matrix.length; k += 16, i++) {
      const m = f.matrix.subarray(k, k + 16), x = m[12] + x0, z = m[14] + z0, wide = Math.hypot(m[0], m[2]) * (f.kind === 'spruce' ? 2 : 2.35), gap = tracks.distance(x, z); n++;
      if (gap - wide < 1.65) close.push(`${f.kind} at ${x.toFixed(0)},${z.toFixed(0)}: ${gap.toFixed(1)} m off, ${wide.toFixed(1)} m wide`);
      if (i >= f.tall!) { low++; expect(f.kind).toBe('wild'); expect(m[13]).toBeLessThan(-0.1); }
    }
    expect(n).toBeGreaterThan(35000); expect(low).toBeGreaterThan(8000); expect(close.slice(0, 10)).toEqual([]);
  });
});

describe('the fences along the metro', () => {
  const open = { height: (x: number, z: number) => near(x, z), street: () => false, house: () => false };
  /** Those between the metro's track and the trams' own, which stand nearer to both and have a test of their own. */
  const mid = (key: string): number[][] => { const out: { p: number[]; h: number; k: 4 }[] = []; between(tracks, key, open, out); return out.map((f) => f.p); }, own = (key: string): Set<string> => new Set(mid(key).map((p) => p.join()));
  it('stand clear of the trains and trams on either side where the trams have their own track beside the metro, and nowhere else', () => {
    const wrong: string[] = [], at = new Set<string>(); let long = 0;
    const off = (x: number, z: number, third: boolean): number => { let best = 99; for (const e of net.edges) if (!!e.metro && !!e.third === third) for (let i = 2; i < e.p.length; i += 2) { const [ax, az, bx, bz] = e.p.slice(i - 2, i + 2); if (Math.abs(ax - x) > 9 || Math.abs(az - z) > 9) continue; const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); best = Math.min(best, Math.hypot(ax + ux * t - x, az + uz * t - z)); } return best; };
    for (const key of chunks.keys()) for (const p of mid(key)) for (let i = 0; i < p.length; i += 2) {
      const [x, z] = [p[i], p[i + 1]], tram = off(x, z, false), metro = off(x, z, true); long += 2; at.add(x < -7000 ? 'Bekkestua' : x < -6000 ? 'Jar' : 'the link from Øraker');
      // An SL18 is 1.33 m to either side of its track, an MX3000 1.58 m.
      if (tram < 1.6 || tram > 7 || metro < 1.95 || metro > 7 || tracks.platform(x, z) < 1.55) wrong.push(`${x.toFixed(0)},${z.toFixed(0)}: ${tram.toFixed(2)} and ${metro.toFixed(2)} m off`);
    }
    expect(long).toBeGreaterThan(100); expect([...at].sort()).toEqual(['Bekkestua', 'Jar', 'the link from Øraker']); expect(wrong.slice(0, 10)).toEqual([]);
  });
  it('stand clear of every track, and leave roads and platforms open', () => {
    const wrong: string[] = []; let long = 0;
    for (const { key, data } of grown) for (const { p } of fences(tracks, key, data, open)) if (!own(key).has(p.join())) for (let i = 0; i < p.length; i += 2) {
      const [x, z] = [p[i], p[i + 1]]; long += 2;
      if (tracks.distance(x, z) < 4 || tracks.platform(x, z) < 1.9) wrong.push(`${x.toFixed(0)},${z.toFixed(0)}`);
      for (const r of data.roads) for (let q = 2; q < r.p.length; q += 2) { const [ax, az, bx, bz] = r.p.slice(q - 2, q + 2), ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); if (Math.hypot(ax + ux * t - x, az + uz * t - z) < r.w / 2 + 0.6) wrong.push(`in a road at ${x.toFixed(0)},${z.toFixed(0)}`); }
    }
    expect(long).toBeGreaterThan(20000); expect(wrong.slice(0, 10)).toEqual([]);
  });
  it('are drawn as posts and wires one sees through, from both sides', () => {
    const part = hedges([{ p: [0, 0, 10, 0], h: 1.5, k: 4 }], -50, -50, 100, { height: () => 0, street: () => false, house: () => false, rails: () => 99, platform: () => 99 })!, idx = part.idx!;
    let area = 0; const at = (i: number): number[] => [0, 1, 2].map((c) => part.pos[idx[i] * 3 + c]);
    for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [at(i), at(i + 1), at(i + 2)], u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]); area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }
    expect(area / 2).toBeGreaterThan(0.5); expect(area / 2).toBeLessThan(2.5); // of 15 square metres
  });
});
describe('the high grass beside the rails', () => {
  const at = { height: (x: number, z: number) => near(x, z), street: () => false, house: () => false };
  it('grows along the open lines, off every track, platform and path, and is painted where it grows', () => {
    const wrong: string[] = []; let n = 0, most = 0;
    for (const { key, data, x0, z0 } of grown) {
      const rows = verge(tracks, key, data, at), sets = tufts(rows, x0, z0, size, near, () => false); let here = 0;
      expect(strips(rows).reduce((m, l) => m + l.length, 0)).toBe(rows.length);
      for (const { matrix, near: seen, kind } of sets) { expect(seen).toBeGreaterThan(50); expect(kind).toBe('tuft'); for (let i = 0; i < matrix.length; i += 16) {
        const x = x0 + matrix[i + 12], z = z0 + matrix[i + 14]; here++;
        if (tracks.distance(x, z) < 2.6 || tracks.platform(x, z) < 0.6) wrong.push(`${x.toFixed(0)},${z.toFixed(0)}`);
        for (const r of data.roads) if (r.t === 'f') for (let q = 2; q < r.p.length; q += 2) { const [ax, az, bx, bz] = r.p.slice(q - 2, q + 2); if (Math.min(ax, bx) > x + 3 || Math.max(ax, bx) < x - 3 || Math.min(az, bz) > z + 3 || Math.max(az, bz) < z - 3) continue; const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); if (Math.hypot(ax + ux * t - x, az + uz * t - z) < r.w / 2 - 1) wrong.push(`on a path at ${x.toFixed(0)},${z.toFixed(0)}`); }
      } }
      n += here; most = Math.max(most, here);
    }
    expect(n).toBeGreaterThan(50000); expect(most).toBeLessThan(9000); expect(wrong.slice(0, 10)).toEqual([]);
  });
  it('goes further out on a bank than on flat land, and stops at a hedge', () => {
    const key = grown.find(({ key }) => verge(tracks, key, { roads: [] }, at).length > 200)!.key, far = (land: typeof at): number => { const l = verge(tracks, key, { roads: [] }, land); return l.reduce((m, r) => m + r.to, 0) / l.length; };
    const flat = far(at), bank = far({ ...at, height: (x, z) => near(x, z) + tracks.distance(x, z) * 0.4 }), row = verge(tracks, key, { roads: [] }, at).find((r) => r.to > 6)!;
    expect(flat).toBeLessThan(9); expect(bank).toBeGreaterThan(flat + 3);
    const [x, z] = [row.x + row.nx * 5, row.z + row.nz * 5], hedge = { p: [x - row.nz * 20, z + row.nx * 20, x + row.nz * 20, z - row.nx * 20], h: 1 };
    const cut = verge(tracks, key, { roads: [], hedges: [hedge] }, at).find((r) => r.x === row.x && r.z === row.z && r.nx === row.nx); expect(cut === undefined || cut.to < 5.6).toBe(true);
  });
});
/** The height of the rails nearest to a place. */
function near(x: number, z: number): number { let best = Infinity, y = 0; for (const list of tracks.touching.get(`${Math.floor(x / size)}_${Math.floor(z / size)}`) ?? []) for (let i = list.from; i <= list.to; i++) { const e = net.edges[list.edge], d = Math.hypot(e.p[i * 2] - x, e.p[i * 2 + 1] - z); if (d < best) { best = d; y = e.y[i]; } } return y; }

describe('the map', () => {
  it('has outlines with few corners, none of them far off, and streams', () => {
    expect(thin([0, 0, 5, 0.2, 10, 0, 10, 10], 0.5)).toEqual([0, 0, 10, 0, 10, 10]); expect(thin([0, 0, 5, 0.8, 10, 0], 0.5)).toHaveLength(6);
    expect(grown.reduce((n, { data }) => n + (data.streams?.length ?? 0), 0)).toBeGreaterThan(80);
    expect(net.chunks.reduce((n, k) => n + statSync(url(`chunks/${k}`)).size, statSync(url('network')).size)).toBeLessThan(26e6);
  });
});
