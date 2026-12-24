/**
 * Car roads at their own heights in the game (src/world/street/bed.ts), and the ground drawn finer where they move it (street/laid.ts):
 * level across out over the shoulders, a bank down to the land beside, street track at its own height, and no cracks in the ground.
 */
import { afterAll, describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { land, paving, roadbed } from '../src/world/land';
import { Bed, Rails, SHOULDER, pave, lend } from '../src/world/street/bed';
import { finer } from '../src/world/street/laid';

/** 200 m of road along x at z = 1250, in the middle of a chunk away from anything in the map, climbing 5 % from 40 m, 7 m wide. */
const X0 = 20000, Z = 1250;
const road = { t: 'r' as const, w: 7, p: [X0, Z, X0 + 200, Z], h: [0, 4000, 2000, 5000] };
const profile = (x: number): number => 40 + (x - X0) * 0.05;
/** Land that leans across the road by 20 %, with a kerb-high bump every 10 m. */
const ground = (x: number, z: number): number => profile(x) + (z - Z) * 0.2 + (Math.round(x) % 10 === 0 ? 0.15 : 0);
const none: Pick<NetworkData, 'edges'> = { edges: [] };

describe('a car road at its own height', () => {
  const bed = new Bed([road], new Rails(none));

  it('lies level across, out over its shoulders, and smooth along over the bumps', () => {
    for (const x of [X0 + 50, X0 + 81, X0 + 120]) for (const off of [-3.5, -1, 0, 2, 3.5, 3.5 + SHOULDER - 0.5]) {
      expect(bed.height(x, Z + off, ground(x, Z + off))).toBeCloseTo(profile(x), 2);
    }
  });

  it('meets the land beside it down a bank, and leaves it as it is further off', () => {
    const x = X0 + 100;
    let last = profile(x);
    for (let off = 3.5 + SHOULDER; off < 16; off += 0.5) {
      const y = bed.height(x, Z + off, ground(x, Z + off));
      expect(y).toBeGreaterThanOrEqual(last - 1e-6); // up the slope it lies on
      expect(y).toBeLessThanOrEqual(ground(x, Z + off) + 1e-6);
      last = y;
    }
    expect(bed.height(x, Z + 16, ground(x, Z + 16))).toBe(ground(x, Z + 16));
    expect(bed.height(x, Z - 30, 12.5)).toBe(12.5);
  });

  it('keeps street track at the rails’ height', () => {
    // A tram edge along the road a metre off its middle, 10 cm above the road.
    const rails = new Rails({ edges: [{ p: [X0, Z + 1, X0 + 200, Z + 1], y: [40.1, 50.1] }] as unknown as NetworkData['edges'] });
    const on = new Bed([road], rails);
    for (const x of [X0 + 60, X0 + 140]) {
      expect(on.height(x, Z + 1, ground(x, Z + 1))).toBeCloseTo(profile(x) + 0.1, 2);
      expect(on.height(x, Z + 1 + 1.7, ground(x, Z + 2.7))).toBeCloseTo(profile(x) + 0.1, 2);
      expect(on.height(x, Z + 1 + 3.6, ground(x, Z + 4.6))).toBeCloseTo(profile(x), 2);
    }
  });

  it('leaves a road that is not driven, or has no heights, to the land', () => {
    const others = new Bed([{ ...road, w: 4 }, { ...road, h: undefined }], new Rails(none));
    expect(others.height(X0 + 100, Z + 2, 77)).toBe(77);
  });
});

describe('the ground drawn where the roads move it', () => {
  // A chunk with the road in it, the land as above: everyone who asks land.ts gets the road laid in.
  const size = 500, chunk = `${Math.floor(X0 / size)}_${Math.floor(Z / size)}`;
  // And one slanting up the land's lean, away from the first: from 25 m to 92.5 m, as high as the land at its ends.
  const slant = { t: 'r' as const, w: 7, p: [X0 + 300, Z - 150, X0 + 450, Z + 150], h: [0, 2500, 3354, 9250] };
  pave({ edges: [], chunkSize: size }, (k) => (k === chunk ? [road, slant] : undefined));
  afterAll(() => paving((_x, _z, h) => h));
  const grid = (x: number, z: number): number => { // the 10 m grid's two triangles to a square
    const i = Math.floor(x / 10), j = Math.floor(z / 10), u = x / 10 - i, v = z / 10 - j, c = (a: number, b: number) => ground((i + a) * 10, (j + b) * 10);
    return u + v < 1 ? c(0, 0) + (c(1, 0) - c(0, 0)) * u + (c(0, 1) - c(0, 0)) * v : c(1, 1) + (c(0, 1) - c(1, 1)) * (1 - u) + (c(1, 0) - c(1, 1)) * (1 - v);
  };
  const f = finer(10, grid, () => false), drawn = (x: number, z: number): number => f.drawn(x, z)!;

  it('lays the roads into the land for everyone who asks', () => {
    expect(roadbed(X0 + 100, Z + 2, ground(X0 + 100, Z + 2))).toBeCloseTo(profile(X0 + 100), 2);
    expect(land(X0 + 100, Z + 2, ground(X0 + 100, Z + 2))).toBeCloseTo(profile(X0 + 100), 2);
  });

  it('lays them into land the world has not come to yet, once somebody who builds there lends them', () => {
    const off = 4 * size, far = `${Math.floor((X0 + off) / size)}_${Math.floor(Z / size)}`, h = ground(X0 + 100, Z + 2), at = (): number => roadbed(X0 + off + 100, Z + 2, h);
    expect(at()).toBe(h);
    lend((k) => (k === far ? [{ ...road, p: road.p.map((v, i) => (i % 2 ? v : v + off)) }] : undefined));
    expect(at()).toBeCloseTo(profile(X0 + 100), 2);
  });

  it('cuts the squares the road cuts or fills along it, and follows it on the road within a few centimetres', () => {
    let cut = 0;
    for (let x = X0 + 20; x < X0 + 180; x += 10) for (let z = Z - 30; z < Z + 30; z += 10) if (f.moved(x, z)) cut++;
    expect(cut).toBeGreaterThan(16);
    expect(cut).toBeLessThan(16 * 4); // only beside it, in a band no wider than its banks
    expect(f.moved(X0 + 100, Z + 200)).toBe(false); // far off
    for (let x = X0 + 20; x < X0 + 180; x += 0.7) for (const off of [-3, 0, 2.9]) expect(Math.abs(drawn(x, Z + off) - profile(x)), `at ${x}, ${off}`).toBeLessThan(0.05);
  });

  it('leaves the squares as the grid draws them where the road lies on the land', () => {
    // Land just as high as the road, along it and across.
    const even = finer(10, (x) => profile(Math.max(X0, Math.min(X0 + 200, x))), () => false);
    let cut = 0;
    for (let x = X0 + 20; x < X0 + 180; x += 10) for (let z = Z - 30; z < Z + 30; z += 10) if (even.moved(x, z)) cut++;
    expect(cut).toBe(0);
  });

  it('leaves no crack where squares drawn at different steps meet', () => {
    const squares: [number, number][] = [];
    for (let x = X0 + 20; x < X0 + 180; x += 10) for (let z = Z - 30; z < Z + 30; z += 10) squares.push([x, z]);
    for (let x = X0 + 290; x < X0 + 460; x += 10) for (let z = Z - 150; z < Z + 150; z += 10) squares.push([x, z]); // along the slanting one
    expect(squares.filter(([x, z]) => x > X0 + 250 && f.moved(x, z)).length).toBeGreaterThan(30);
    for (const [x, z] of squares) {
      for (let t = 0; t <= 1; t += 0.05) {
        // Along the edge between this square and the one on its right, and the one below it, a hair inside each.
        const ex = x + 10, ez = z + 10 * t, sx = x + 10 * t, sz = z + 10;
        expect(Math.abs(drawn(ex - 1e-4, ez) - drawn(ex + 1e-4, ez)), `at ${ex}, ${ez}`).toBeLessThan(1e-3);
        expect(Math.abs(drawn(sx, sz - 1e-4) - drawn(sx, sz + 1e-4)), `at ${sx}, ${sz}`).toBeLessThan(1e-3);
      }
      // And within a square, between its pieces: every corner of a piece that lies on another's edge is a corner of that one too.
      const p = f.pieces(x, z);
      for (const a of p) for (const v of a) for (const b of p) if (b !== a && !b.includes(v)) for (let i = 0; i < b.length; i++) {
        const q = b[i], r = b[(i + 1) % b.length], dx = r[0] - q[0], dz = r[1] - q[1], t = ((v[0] - q[0]) * dx + (v[1] - q[1]) * dz) / (dx * dx + dz * dz);
        if (t > 1e-6 && t < 1 - 1e-6) expect(Math.abs((v[0] - q[0]) * dz - (v[1] - q[1]) * dx) / Math.hypot(dx, dz), `at ${v[0]}, ${v[1]}`).toBeGreaterThan(1e-4);
      }
    }
  });
});
