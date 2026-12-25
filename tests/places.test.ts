import { kerbed } from '../src/world/street/roads';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { Index2d, inside } from '../src/world/index2d';
import { streetEnds } from '../src/world/scenery';
import { scenery, terrain } from './sidewalks.town';
// @ts-expect-error a plain script
import { AREAS, PLACES, along, rows } from '../tools/places.mjs';

type Place = { name: string; reach: number; p: [number, number][] };
const places: Place[] = PLACES, spots = (gap: number, p: Place[]): { x: number; z: number; reach: number }[] => along(gap, p);
const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), size = net.chunkSize;
const chunks = new Map<string, ChunkData>(net.chunks.map((k) => [k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8'))]));
const at = (x: number, z: number) => chunks.get(`${Math.floor(x / size)}_${Math.floor(z / size)}`);
const height = (x: number, z: number) => {
  const { n, h } = at(x, z)!.terrain, g = size / n, u = (x - Math.floor(x / size) * size) / g, v = (z - Math.floor(z / size) * size) / g, a = Math.min(n - 1, Math.floor(u)), b = Math.min(n - 1, Math.floor(v)), s = u - a, t = v - b, k = b * (n + 1) + a;
  return ((h[k] * (1 - s) + h[k + 1] * s) * (1 - t) + (h[k + n + 1] * (1 - s) + h[k + n + 2] * s) * t) / 100;
};
type Road = ChunkData['roads'][number];
/** How far a place is from a street, and where along it that is. */
const off = ({ p }: Road, x: number, z: number) => {
  let best = Infinity;
  for (let i = 2; i < p.length; i += 2) {
    const ux = p[i] - p[i - 2], uz = p[i + 1] - p[i - 1], t = Math.max(0, Math.min(1, ((x - p[i - 2]) * ux + (z - p[i - 1]) * uz) / (ux * ux + uz * uz || 1)));
    best = Math.min(best, Math.hypot(p[i - 2] + ux * t - x, p[i - 1] + uz * t - z));
  }
  return best;
};
const kirkeveien = places.find((p) => p.name === 'Kirkeveien')!;

describe('wide streets besides the tracks', () => {
  it('has ground and a street under every piece named in the list', () => {
    const bad: string[] = [];
    for (const place of places) for (const { x, z } of spots(20, [place])) {
      const c = at(x, z);
      if (!c) bad.push(`${place.name} ${Math.round(x)},${Math.round(z)}: no map`);
      else if (!c.roads.some((r) => kerbed(r) && off(r, x, z) < 22)) bad.push(`${place.name} ${Math.round(x)},${Math.round(z)}: no street`);
    }
    expect(bad).toEqual([]);
    expect(net.places).toEqual([...places.map(({ reach, p }) => ({ reach, p: p.flat() })), ...(rows() as Place[]).map(({ reach, p }) => ({ reach, p: p.flat(), all: 1 }))]);
  });

  it('takes Kirkeveien from Majorstuen to Ullevål sykehus in one unbroken street, both ways', () => {
    const line = spots(5, [kirkeveien]), near = [...new Set(line.map(({ x, z }) => at(x, z)!))].flatMap((c) => c.roads.filter((r) => r.t === 'r' && r.w >= 7 && r.o));
    const [from, to] = [kirkeveien.p[0], kirkeveien.p.at(-1)!];
    for (const [a, b] of [[from, to], [to, from]]) { // along the one-way streets in the order of their points, from piece to piece
      const seen = new Set<Road>(), next = near.filter((r) => off(r, a[0], a[1]) < 25);
      while (next.length) {
        const r = next.pop()!;
        if (seen.has(r)) continue;
        seen.add(r);
        const x = r.p[r.p.length - 2], z = r.p[r.p.length - 1];
        next.push(...near.filter((s) => !seen.has(s) && off(s, x, z) < 1 && Math.hypot(s.p[s.p.length - 2] - x, s.p[s.p.length - 1] - z) > 1));
      }
      expect([...seen].some((r) => off(r, b[0], b[1]) < 25)).toBe(true);
    }
  });

  it('lines Kirkeveien with houses and trees on both sides', () => {
    const line = spots(5, [kirkeveien]), side = [0, 0], houses = [...new Set(line.map(({ x, z }) => at(x, z)!))].flatMap((c) => c.buildings);
    for (const { p, h } of houses) {
      if (h < 9) continue;
      let best = Infinity, left = 0;
      for (let i = 1; i < line.length; i++) { const d = Math.hypot(p[0] - line[i].x, p[1] - line[i].z); if (d < best) { best = d; left = (line[i].x - line[i - 1].x) * (p[1] - line[i].z) - (line[i].z - line[i - 1].z) * (p[0] - line[i].x) > 0 ? 1 : 0; } }
      if (best < 90) side[left]++;
    }
    expect(Math.min(...side)).toBeGreaterThan(20);
    let trees = 0;
    for (const c of new Set(line.map(({ x, z }) => at(x, z)!))) for (let i = 0; i < c.trees.length; i += 2) if (line.some((s) => Math.hypot(s.x - c.trees[i], s.z - c.trees[i + 1]) < 25)) trees++;
    expect(trees).toBeGreaterThan(120);
  });

  it('leaves no street end in the open on the way', () => {
    const line = spots(5, [kirkeveien]), ends = [...chunks].flatMap(([k, c]) => { const [i, j] = k.split('_').map(Number); return streetEnds(c.roads, i * size, j * size, size); });
    expect(ends.filter((e) => e.w > 7 && line.some((s) => Math.hypot(s.x - e.x, s.z - e.z) < 60))).toEqual([]);
  });

  it('meets the old map without steps', () => {
    let off = 0;
    for (const [k, { terrain: { n, h } }] of chunks) {
      const [i, j] = k.split('_').map(Number), east = chunks.get(`${i + 1}_${j}`)?.terrain.h, south = chunks.get(`${i}_${j + 1}`)?.terrain.h;
      for (let a = 0; a <= n; a++) { if (east && east[a * (n + 1)] !== h[a * (n + 1) + n]) off++; if (south && south[a] !== h[n * (n + 1) + a]) off++; }
    }
    expect(off).toBe(0);
    for (const place of places) { // and no street climbs like a stair
      const line = spots(10, [place]);
      for (let i = 1; i < line.length; i++) expect(Math.abs(height(line[i].x, line[i].z) - height(line[i - 1].x, line[i - 1].z)), `${place.name} at ${Math.round(line[i].x)},${Math.round(line[i].z)}`).toBeLessThan(1.6);
    }
  });

  it('keeps the map small enough to load', () => {
    expect(readdirSync('public/map/chunks').reduce((sum, f) => sum + statSync(`public/map/chunks/${f}`).size, statSync('public/map/network.json').size) / 1e6).toBeLessThan(48);
  });
});

describe('Oslo inside Ring 2', () => {
  const outline: number[] = AREAS[0].p.flat(), within: [number, number][] = [];
  for (let x = -1400; x < 2800; x += 50) for (let z = -2000; z < 1500; z += 50) if (inside(x, z, outline)) within.push([x, z]);

  it('is on the map all over, with the list of lines leaving no gap', () => {
    expect(within.length).toBeGreaterThan(3000); // 250 m2 each, so 8 km2 or more
    const lines = rows() as Place[], bad = within.filter(([x, z]) => !at(x, z) || !lines.some(({ p: [[a, y], [b]], reach }) => Math.hypot(Math.max(0, a - x, x - b), y - z) < reach - 60));
    expect(bad).toEqual([]);
  });

  it('has no made-up houses in it', async () => {
    const made: string[] = [];
    for (const k of new Set(within.map(([x, z]) => `${Math.floor(x / size)}_${Math.floor(z / size)}`))) {
      const c = await terrain.around(k), { buildings } = scenery.extras(c, new Index2d(c.data), (x, z) => terrain.height(x, z) ?? 0);
      for (const { p } of buildings) if (inside(p[0], p[1], outline)) made.push(`${Math.round(p[0])},${Math.round(p[1])}`);
    }
    expect(made).toEqual([]);
  });

  it('has houses, trees, streets and crossings in its quarters away from the trams', () => {
    for (const [name, x, z] of [['St. Hanshaugen', 800, -1000], ['Ila', 1250, -1000], ['Tøyen', 2400, 400], ['Iladalen', 1500, -1250]] as const) {
      const near = [...chunks.values()].flatMap((c) => c.buildings).filter((b) => Math.hypot(b.p[0] - x, b.p[1] - z) < 250).length, cells = [...chunks.values()], roads = cells.flatMap((c) => c.roads).filter((r) => Math.hypot(r.p[0] - x, r.p[1] - z) < 250);
      let trees = 0; for (const c of cells) for (let i = 0; i < c.trees.length; i += 2) if (Math.hypot(c.trees[i] - x, c.trees[i + 1] - z) < 250) trees++;
      expect(near, name).toBeGreaterThan(40); expect(trees, name).toBeGreaterThan(40);
      expect(roads.filter((r) => r.t === 'r').length, name).toBeGreaterThan(20); expect(roads.filter((r) => r.t === 'x').length, name).toBeGreaterThan(8);
    }
  });
});

describe('where a street is cut off', () => {
  const street = (...p: number[]): Road => ({ t: 'r', w: 7, p });
  it('finds its end, and the way it was going', () => {
    const [a, b] = streetEnds([street(50, 50, 100, 50)], 0, 0, 500);
    expect([a.x, a.z, a.dx, b.x, b.dx]).toEqual([50, 50, -1, 100, 1]);
  });
  it('finds none where another street passes, or beyond the chunk', () => {
    expect(streetEnds([street(-10, 50, 100, 50), street(100, 0, 100, 510), street(0, 0, 600, 0)], 0, 0, 500).filter((e) => e.z > 20 && e.z < 480)).toEqual([]);
  });
});
