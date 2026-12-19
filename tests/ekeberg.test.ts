import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { GARDENS, fence, plots } from '../src/world/areas/ekeberg/gardens';
import { CLIFFS, RAILS, cliff, guard } from '../src/world/areas/ekeberg/hill';
import { STREET } from '../src/world/areas/ekeberg/houses';
import { Site } from '../src/world/areas/ekeberg/kit';
import { BOX as HEDGES, URNS, bed } from '../src/world/areas/ekeberg/ladegard';
import { Course, Ground, outline } from '../src/world/areas/ekeberg/line';
import { LAMPS, WALLS, clemens } from '../src/world/areas/ekeberg/park';
import { bilinear } from '../src/world/terrain';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), line = new Course(net);
const chunks = new Map<string, ChunkData>(net.chunks.filter((k) => { const [i, j] = k.split('_').map(Number); return i >= 2 && i <= 8 && j >= 1 && j <= 15; }).map((k) => [k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8'))]));
const size = net.chunkSize, y = (x: number, z: number): number => { const i = Math.floor(x / size), j = Math.floor(z / size), c = chunks.get(`${i}_${j}`); return c ? bilinear(Float32Array.from(c.terrain.h, (v) => v / 100), c.terrain.n, size, x - i * size, z - j * size) : 0; };
const marks = net.landmarks!.filter((l) => l.id.startsWith('ek-')), ground = new Ground(net, chunks.values(), marks.map((l) => l.p));
/** Distance from every corner of something drawn to the rails, for corners no higher than the trams. */
const clear = (b: Site, under = 4): number => { let best = 8; for (const [, g] of b.pieces()) { const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const [x, h, z] = [p.getX(i), p.getY(i), p.getZ(i)]; if (h < line.at(line.nearest(x, z)).y + under) best = Math.min(best, ground.rail(x, z)); } } return best; };

describe('Ekeberg and the way there', () => {
  it('finds the line and its other track', () => {
    expect(line.length).toBeGreaterThan(6000);
    for (let s = 0; s < GARDENS.to + 60; s += 50) { const p = line.at(s); expect(p.gap).toBeGreaterThan(2.9); expect(p.gap).toBeLessThan(6.5); expect(ground.rail(...line.left(s, 0))).toBeLessThan(1.3); expect(ground.rail(...line.right(s, 0))).toBeLessThan(1.3); }
  });

  it('has the footprint of every house on Oslo gate', () => { for (const h of STREET) expect(marks.some((l) => l.id === `ek-${h.id}`)).toBe(true); expect(marks.length).toBe(23); });

  it('keeps rock, walls and guard rails off the rails and the roads', () => {
    for (const c of CLIFFS) for (let s = c.from; s < c.to; s += 40) { const b = new Site(); cliff(b, line, s, Math.min(c.to, s + 40), () => -100); expect(clear(b)).toBeGreaterThan(3.2); for (let t = s; t < Math.min(c.to, s + 40); t += 8) expect(ground.road(...line.left(t, 5), true)).toBeGreaterThan(0.5); }
    for (const [from, to] of RAILS) { const list = guard(new Site(), line, ground, from, to, y); for (const [x, z] of list) expect(ground.rail(x, z)).toBeGreaterThan(5); expect(list.filter(([x, z]) => ground.road(x, z) < 0.15).length).toBeLessThan(list.length * 0.08); }
  });

  it('puts hedges and fences only where there is room, and on the ground', () => {
    const list = plots(line, ground);
    expect(list.length).toBeGreaterThan(60);
    for (const p of list) { expect(p.from).toBeGreaterThanOrEqual(GARDENS.from); expect(p.to).toBeLessThanOrEqual(GARDENS.to); for (let s = p.from; s < p.to; s += 2) { const [x, z] = line[p.side](s, p.d); expect(ground.rail(x, z)).toBeGreaterThan(3.2); expect(ground.stop(x, z)).toBeGreaterThan(8); expect(ground.road(x, z)).toBeGreaterThan(0.5); expect(ground.house(x, z)).toBeGreaterThan(0.5); } }
    const b = new Site(true); list.slice(0, 20).forEach((p) => fence(b, line, p, y)); expect(clear(b)).toBeGreaterThan(2.7);
  });

  it('lays out the garden of the ladegård and the ruin clear of houses, streets and rails', () => {
    const free = (x: number, z: number): void => { for (const l of marks) expect(outline(l.p, x, z)).toBeGreaterThan(0.5); expect(ground.rail(x, z)).toBe(8); expect(ground.road(x, z, true)).toBeGreaterThan(0.3); };
    for (const [a0, c0, a1, c1] of HEDGES) for (const a of [a0, a1]) for (const c of [c0, c1]) free(...bed(a, c));
    for (const [a, c] of URNS) free(...bed(a, c));
    for (const [a, c, d, e] of WALLS) { free(...clemens(a, c)); free(...clemens(d, e)); expect(ground.house(...clemens(a, c))).toBeGreaterThan(1); }
    for (const [x, z] of LAMPS) expect(y(x, z)).toBeGreaterThan(5);
  });
});
