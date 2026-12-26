import { beforeAll, describe, expect, it } from 'vitest';
import { Walker } from '../src/car/walker';
import { KERB, LOW, RAILS, TRAM, type Laid } from '../src/world/sidewalks';
import { ORIGIN, toMap } from '../src/world/areas/bigdipper/place';
import { bare } from '../src/world/sidewalks/places';
import { FALL, OVER, STRIDE, Walks, footing, mesh, walked } from '../src/world/sidewalks/walks';
import { drawn, laid, net, platforms, rails, town } from './sidewalks.town';

const SIZE = net.chunkSize, LOKKA = '3_-2';
interface Place { key: string; x: number; z: number; nx: number; nz: number; w: number; h: number; k: number }
const sorted = new Map<string, Place[]>();
const all = new Map<string, Laid>(), places: Place[] = [];
/** Every place along every strip, and halfway to the next. */
function* along(key: string, l: Laid): Generator<Place> {
  for (const { p } of l.strips) for (let i = 0; i < p.length; i += STRIDE) {
    const at = (j: number): Place => ({ key, x: p[j], z: p[j + 1], nx: p[j + 2], nz: p[j + 3], w: p[j + 4], h: p[j + 5], k: p[j + 6] }), a = at(i); yield a;
    if (i + STRIDE < p.length) { const b = at(i + STRIDE), mid = (f: 'x' | 'z' | 'nx' | 'nz' | 'w' | 'h' | 'k') => (a[f] + b[f]) / 2; yield { key, x: mid('x'), z: mid('z'), nx: mid('nx'), nz: mid('nz'), w: mid('w'), h: mid('h'), k: mid('k') }; }
  }
}
const ground = drawn;
const inside = (p: readonly number[], x: number, z: number): boolean => { let hit = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit; return hit; };

beforeAll(async () => {
  for (const key of net.chunks) { const l = await laid(key); all.set(key, l); places.push(...along(key, l)); }
}, 120_000);

describe('sidewalks', () => {
  it('lie along the streets of the town, and not in the woods', () => {
    const long = (key: string): number => all.get(key)!.strips.reduce((a, { p }) => a + p[p.length - 1] - p[STRIDE - 1], 0);
    expect(long(LOKKA)).toBeGreaterThan(5000);
    expect([...all.keys()].reduce((a, k) => a + long(k), 0)).toBeGreaterThan(200_000);
    expect(places.every((p) => Number.isFinite(p.x + p.z + p.w + p.h + p.k))).toBe(true);
  });

  it('stay clear of every track in the network, and of the trams that swing out over it', () => {
    const bad: string[] = [];
    for (const { x, z, nx, nz, w } of places) for (const r of [0.05, w / 2, w - 0.05]) {
      const px = x + nx * r, pz = z + nz * r, near = rails.near(px, pz, ground(px, pz), 5);
      if (near.distance(px, pz) < RAILS - 0.1 || near.gap(px, pz) < TRAM - 0.1) bad.push(`${px.toFixed(1)} ${pz.toFixed(1)} ${near.distance(px, pz).toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });

  it('never lie in a street', async () => {
    const bad: string[] = [];
    for (const key of net.chunks) {
      const t = await town(key), streets = t.cells.get(key)?.data?.roads.filter((r) => r.t === 'r' && r.w >= 5) ?? [];
      for (const { p, w } of streets) for (let i = 3; i < p.length; i += 2) {
        const ax = p[i - 3], az = p[i - 2], ux = p[i - 1] - ax, uz = p[i] - az, l = ux * ux + uz * uz, reach = w / 2 + 5;
        if (Math.hypot(ux, uz) > 0) for (const q of byChunk(key)) if (q.x > Math.min(ax, ax + ux) - reach && q.x < Math.max(ax, ax + ux) + reach && q.z > Math.min(az, az + uz) - reach && q.z < Math.max(az, az + uz) + reach) for (const r of [0.2, q.w / 2, q.w]) {
          const x = q.x + q.nx * r, z = q.z + q.nz * r, f = l ? Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l)) : 0;
          if (Math.hypot(ax + ux * f - x, az + uz * f - z) < w / 2 - 0.15) bad.push(`${key} ${x.toFixed(1)} ${z.toFixed(1)}`);
        }
      }
    }
    expect(bad).toEqual([]);
  }, 60_000);

  it('end before platforms', async () => {
    const { platforms: outlines } = await town(LOKKA), bad: string[] = [];
    expect(platforms.length).toBeGreaterThan(50);
    for (const o of outlines) {
      const xs = o.filter((_, i) => !(i % 2)), zs = o.filter((_, i) => i % 2), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      for (const { x, z, nx, nz, w } of placesIn(x0 - 6, x1 + 6, z0 - 6, z1 + 6)) if (x > x0 - 6 && x < x1 + 6 && z > z0 - 6 && z < z1 + 6) for (const r of [0.05, w / 2, w - 0.05]) if (inside(o, x + nx * r, z + nz * r)) bad.push(`${(x + nx * r).toFixed(1)} ${(z + nz * r).toFixed(1)}`);
    }
    expect(bad).toEqual([]);
  });

  it('are nowhere that is paved by hand', () => { expect(places.filter((p) => bare(p.x + (p.nx * p.w) / 2, p.z + (p.nz * p.w) / 2, ground)).map((p) => `${p.x.toFixed(0)} ${p.z.toFixed(0)}`)).toEqual([]); });

  it('change height gently, and are lowered where one crosses', () => {
    let steep = 0, low = 0, full = 0;
    for (const l of all.values()) for (const { p } of l.strips) for (let i = STRIDE; i < p.length; i += STRIDE) { const d = p[i + 8] - p[i - 1], up = Math.abs(p[i + 5] - p[i + 5 - STRIDE]); if (up > 0.02 + d * 0.15) steep++; if (p[i + 5] <= LOW + 1e-6) low++; if (p[i + 5] >= KERB - 1e-6) full++; }
    expect(steep).toBe(0); expect(low).toBeGreaterThan(2000); expect(full).toBeGreaterThan(low);
    // The zebra crossings of Olaf Ryes plass, at both ends.
    const at = (x: number, z: number): number => Math.min(...places.filter((p) => Math.hypot(p.x - x, p.z - z) < 1.2).map((p) => p.h));
    for (const [x, z] of [[1738.1, -548.2], [1738.1, -544.2], [1753.4, -544.1]]) expect(at(x, z)).toBeCloseTo(LOW, 2);
  });

  it('are drawn facing up, and close to the ground all over', async () => {
    const [i, j] = LOKKA.split('_').map(Number), t = await town(LOKKA), m = mesh(all.get(LOKKA)!.strips, i * SIZE, j * SIZE, t.height)!, { pos, idx } = m; let down = 0, up = 0;
    for (let k = 0; k < idx!.length; k += 3) { const [a, b, c] = [idx![k] * 3, idx![k + 1] * 3, idx![k + 2] * 3], area = (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]); if (area < 0) down -= area; else up += area; }
    expect(down / up).toBeLessThan(0.002);
    for (let k = 0; k < pos.length; k += 3) { const h = pos[k + 1] - ground(pos[k] + i * SIZE, pos[k + 2] + j * SIZE); expect(h).toBeGreaterThan(-0.09); expect(h).toBeLessThan(KERB + 0.03); }
    expect(idx!.length / 3).toBeLessThan(60_000);
  });

  it('carry whoever walks: up, along and down again, without a jump or a place to get stuck', () => {
    const walks = standing(LOKKA), h = (x: number, z: number): number => ground(x, z) + walks.rise(x, z, true), ups: number[] = [];
    for (const p of byChunk(LOKKA).filter((_, i) => i % 23 === 0)) {
      const w = new Walker({ height: h, touch: () => undefined }); w.place(p.x - p.nx * 1.2, 0, p.z - p.nz * 1.2, Math.atan2(-p.nx, -p.nz));
      let y = w.y, most = 0; const go = (ahead: number): void => { for (let i = 0; i < 75; i++) { w.step(1 / 60, { ahead, side: 0, run: false }); most = Math.max(most, Math.abs(w.y - y)); y = w.y; } };
      go(1); const far = Math.hypot(w.x - p.x, w.z - p.z); go(-1);
      expect(far).toBeGreaterThan(0.4); expect(Math.hypot(w.x - p.x, w.z - p.z)).toBeLessThan(2.2); ups.push(most);
    }
    expect(ups.length).toBeGreaterThan(20); expect(Math.max(...ups)).toBeLessThan(0.08);
  });

  it('hold people up at their own height and tell where one is', () => {
    const walks = standing(LOKKA), y = walked((x, z) => ground(x, z)); let on = 0, found = 0;
    for (const p of byChunk(LOKKA).filter((q) => q.w > 1.2)) { const x = p.x + p.nx * 0.5, z = p.z + p.nz * 0.5, up = walks.rise(x, z); expect(up).toBeGreaterThan(0.01); expect(up).toBeLessThan(KERB + 0.001); on++; if (walks.at(x, z)) found++; }
    expect(on).toBeGreaterThan(500); expect(found / on).toBeGreaterThan(0.98); expect(y(1745.6, -520) - ground(1745.6, -520)).toBe(0); expect(walks.at(1745.6, -520)).toBeUndefined();
  });

  it('hold people up where they reach over the border of a chunk, too', () => {
    const walks = new Walks(), hedged = new Map<string, Walks>(), square = (x: number, z: number): string => `${Math.floor(x / SIZE)}_${Math.floor(z / SIZE)}`; walks.open(SIZE, () => {});
    for (const [key, l] of all) { const [i, j] = key.split('_').map(Number), w = new Walks(); walks.add(key, footing(l.strips, i * SIZE, j * SIZE, SIZE)); w.open(SIZE, () => {}); w.add(key, footing([...l.strips, ...l.over], i * SIZE, j * SIZE, SIZE)); hedged.set(key, w); }
    let over = 0, told = 0, far = 0, seen = 0, deep = 0; const bad: string[] = [];
    for (const p of places) {
      const [i, j] = p.key.split('_').map(Number), r = p.w + FALL, bx = p.x + p.nx * r, bz = p.z + p.nz * r; far = Math.max(far, i * SIZE - bx, bx - (i + 1) * SIZE, j * SIZE - bz, bz - (j + 1) * SIZE);
      const x = p.x + (p.nx * p.w) / 2, z = p.z + (p.nz * p.w) / 2, to = square(x, z); if (to === p.key) continue;
      over++; const near = [0, 0.01, -0.01].map((o) => [x - p.nz * o, z + p.nx * o] as const); // a place where two strips meet may lie a hair outside both
      if (near.some((q) => walks.at(...q))) told++; if (near.every((q) => walks.rise(...q) < 0.01)) bad.push(`${x.toFixed(1)} ${z.toFixed(1)}`);
      // What is planted in the chunk beside is told of it by a likeness of its own.
      if (square(x - 0.1, z - 0.1) === to && square(x + 0.1, z + 0.1) === to && square(x - 0.1, z + 0.1) === to && square(x + 0.1, z - 0.1) === to) { deep++; if (hedged.get(to)!.rise(x, z) > 0) seen++; }
    }
    expect(over).toBeGreaterThan(1000); expect(told / over).toBeGreaterThan(0.98); expect(far).toBeGreaterThan(4); expect(far).toBeLessThan(OVER); expect(bad).toEqual([]); expect(seen / deep).toBeGreaterThan(0.98);
  });

  it('leave no tips and scraps of ground in a junction, where rails are too near for a kerb', () => {
    const street = (x: number, z: number): boolean => all.get(`${Math.floor(x / SIZE)}_${Math.floor(z / SIZE)}`)!.street.some((p) => inside(p, x, z));
    // The tip of an island between three tracks, and corners of a block with a track round them.
    for (const [x, z] of [[366.2, -106.4], [-386.3, -884.6], [403.2, -174.6], [-161.8, 670], [1611.7, 272.3]] as const) expect(street(x, z), `${x}, ${z}`).toBe(true);
    expect(street(361, -102)).toBe(false); // the island itself is still there
  });

  it('are low before the door of Big Dipper', () => {
    const { key } = places.find((p) => Math.hypot(p.x - ORIGIN.x, p.z - ORIGIN.z) < 8)!, walks = standing(key);
    for (const [u, v] of [[6.5, -0.4], [4.9, -0.36], [6.5, -1]]) { const { x, z } = toMap(u, v); expect(walks.rise(x, z)).toBeLessThan(0.07); }
  });
});

/** The places in a box and some more round it, in the order of `places`: they are kept in squares of 10 m, so that a box reads only its own. */
let squares: Map<number, number[]> | undefined;
function placesIn(x0: number, x1: number, z0: number, z1: number): Place[] {
  const S = 10, key = (i: number, j: number): number => i * 100003 + j;
  if (!squares) { squares = new Map(); places.forEach((p, n) => { const k = key(Math.floor(p.x / S), Math.floor(p.z / S)); let l = squares!.get(k); if (!l) squares!.set(k, l = []); l.push(n); }); }
  const found: number[] = [];
  for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) found.push(...(squares.get(key(i, j)) ?? []));
  return found.sort((a, b) => a - b).map((n) => places[n]);
}
function byChunk(key: string): Place[] { let l = sorted.get(key); if (!l) sorted.set(key, l = places.filter((p) => p.key === key)); return l; }
function standing(key: string): Walks { const w = new Walks(), [i, j] = key.split('_').map(Number); w.open(SIZE, () => {});
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const l = all.get(`${a}_${b}`); if (l) w.add(`${a}_${b}`, footing(l.strips, a * SIZE, b * SIZE, SIZE)); } // with those beside it, whose strips reach in
  return w;
}
