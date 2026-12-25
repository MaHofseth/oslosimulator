import { readdirSync, readFileSync } from 'node:fs';
import { Vector2 } from 'three';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { buildings } from '../src/world/buildings';
import { FRONTS } from '../src/world/houses/fronts';
import { FORM } from '../src/world/houses/roofplan';
import { bends } from '../src/world/houses/shape';
import { PIECE } from '../src/world/houses/streetfront';

type House = ChunkData['buildings'][number];
const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData, houses = readdirSync('public/map/chunks').flatMap((f) => (JSON.parse(readFileSync(`public/map/chunks/${f}`, 'utf8')) as ChunkData).buildings);
const listed = Object.keys((JSON.parse(readFileSync('tools/streetside.json', 'utf8')) as { houses: Record<string, number[]> }).houses).length;
const inside = (x: number, z: number, p: readonly number[]): boolean => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const off = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
/** Metres to the nearest wall of a house. */
const wall = (x: number, z: number, { p, o }: House): number => Math.min(...[p, ...o].flatMap((r) => Array.from({ length: r.length / 2 }, (_, i) => off(x, z, r[i * 2], r[i * 2 + 1], r[(i * 2 + 2) % r.length], r[(i * 2 + 3) % r.length]))));
const size = (p: readonly number[]): number => { let a = 0; for (let i = 0; i < p.length; i += 2) a += p[i] * p[(i + 3) % p.length] - p[(i + 2) % p.length] * p[i + 1]; return Math.abs(a / 2); };

// The trams' tracks in the open, by squares of 60 m.
const C = 60, cells = new Map<string, number[][]>(), key = (x: number, z: number): string => `${Math.floor(x / C)}_${Math.floor(z / C)}`;
for (const e of net.edges) if (!e.third && !e.tunnel) for (let i = 2; i < e.p.length; i += 2) { const s = [e.p[i - 2], e.p[i - 1], e.p[i], e.p[i + 1]]; for (const k of new Set([key(s[0], s[1]), key(s[2], s[3])])) cells.get(k)?.push(s) ?? cells.set(k, [s]); }
const rails = (x: number, z: number): number => { let d = Infinity; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of cells.get(key(x + i * C, z + j * C)) ?? []) d = Math.min(d, off(x, z, s[0], s[1], s[2], s[3])); return d; };

/** Those from tools/streetside.mjs: only it tells of the front, the use and the roof at once. */
const mine = houses.filter((b) => b.f && (b.y ?? 0) >= 10);
/** The first stretches: from Solli and Majorstuen to Nybrua. */
const TOWN = [-1330, -1230, -560, -1230, -230, -760, 60, -640, -60, -100, 420, 230, 1000, 160, 1560, 300, 1460, 1080, 900, 1060, 380, 900, -260, 760, -480, 460, -1000, 420, -1330, -150];
/** Those after them, each as a box: Bislett to Adamstuen, Gaustad, Lakkegata to Sinsen, Jomfrubråten to Ljabru, Skarpsno to Bekkestua, and Birkelunden to Kjelsås. */
const MORE: Record<string, number[]> = { Bislett: [60, -1660, 460, -620], Gaustad: [-720, -3200, -360, -2800], Sinsen: [2000, -1950, 3080, -130], Ekeberg: [2200, 3000, 4200, 7400], Grefsen: [1780, -5250, 3500, -1100], Ullern: [-7600, -1600, -1700, 1000] };

describe('houses beside the tracks', () => {
  it('have a kind of front, a colour and a roof of their own', () => {
    expect(mine.length).toBeGreaterThan(listed * 0.99);
    for (const b of mine) { expect(FRONTS[b.f!], `${b.p[0]} ${b.p[1]}`).toBeDefined(); expect(b.c).toMatch(/^#[0-9a-f]{6}$/); expect(Object.values(FORM)).toContain(Math.floor(b.y! / 10)); expect(b.h).toBeGreaterThan(0.5); expect(b.h).toBeLessThan(40); if (b.r) { expect(b.r).toBeLessThan(6.6); expect(b.rc).toBeDefined(); } }
    const near = houses.filter((b) => inside(b.p[0], b.p[1], TOWN) && size(b.p) > 60 && b.p.some((_, i) => i % 2 === 0 && rails(b.p[i], b.p[i + 1]) < 50)), known = near.filter((b) => b.f);
    expect(near.length).toBeGreaterThan(400); expect(known.length / near.length).toBeGreaterThan(0.98);
    for (const [name, [x0, z0, x1, z1]] of Object.entries(MORE)) { const there = houses.filter((b) => b.p[0] > x0 && b.p[0] < x1 && b.p[1] > z0 && b.p[1] < z1 && b.h > 1 && size(b.p) > 60 && b.p.some((_, i) => i % 2 === 0 && rails(b.p[i], b.p[i + 1]) < 45)); expect(there.length, name).toBeGreaterThan(5); expect(there.filter((b) => b.f).length / there.length, name).toBeGreaterThan(0.95); }
  });
  it('are not all alike', () => {
    const big = mine.filter((b) => size(b.p) > 60), kinds = new Map<number, number>(); for (const b of big) kinds.set(b.f!, (kinds.get(b.f!) ?? 0) + 1);
    expect(kinds.size).toBeGreaterThan(10); expect(Math.max(...kinds.values()) / big.length).toBeLessThan(0.5); expect(new Set(big.map((b) => b.c)).size).toBeGreaterThan(90);
  });
  it('do not stand over the rails, nor do their shops, awnings, doors and bay windows', () => {
    for (const b of mine) {
      for (let i = 0; i < b.p.length; i += 2) { const [x, z, u, v] = [b.p[i], b.p[i + 1], b.p[(i + 2) % b.p.length], b.p[(i + 3) % b.p.length]], n = Math.ceil(Math.hypot(u - x, v - z) / 3); for (let k = 0; k < n; k++) expect(rails(x + ((u - x) * k) / n, z + ((v - z) * k) / n), `house at ${x} ${z}`).toBeGreaterThan(1.7); }
      for (const s of b.s ?? []) { const [, x0, z0, x1, z1] = s, l = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l, out = s[8] ? 1.3 : 0.4; for (const t of [0.05, 0.5, 0.95]) expect(rails(x0 + (x1 - x0) * t + nx * out, z0 + (z1 - z0) * t + nz * out), `piece at ${x0} ${z0}`).toBeGreaterThan(1.6); }
      for (const t of b.t ?? []) if (t[0] === 5) { const a = (t[6]! * Math.PI) / 180; expect(rails(t[1] + Math.sin(a), t[2] - Math.cos(a))).toBeGreaterThan(1.8); }
    }
  });
  it('have their shops, doors and bay windows on a wall, looking out from the house', () => {
    let doors = 0, garages = 0, bays = 0;
    for (const b of mine) {
      for (const [kind, x0, z0, x1, z1] of b.s ?? []) {
        const x = (x0 + x1) / 2, z = (z0 + z1) / 2, l = Math.hypot(x1 - x0, z1 - z0); expect(Object.values(PIECE)).toContain(kind); expect(wall(x, z, b), `${x} ${z}`).toBeLessThan(0.25); expect(inside(x + ((z1 - z0) / l) * 0.5, z - ((x1 - x0) / l) * 0.5, b.p), `${x} ${z}`).toBe(false);
        if (kind === PIECE.door || kind === PIECE.gate) doors++; if (kind === PIECE.garage) garages++;
      }
      for (const t of b.t ?? []) if (t[0] === 5) { bays++; const a = (t[6]! * Math.PI) / 180; expect(wall(t[1], t[2], b)).toBeLessThan(0.25); expect(inside(t[1] + Math.sin(a) * 0.6, t[2] - Math.cos(a) * 0.6, b.p)).toBe(false); expect(b.h + t[7]!).toBeGreaterThan(4); expect(t[7]! + t[4]).toBeLessThan(0); }
    }
    expect(doors).toBeGreaterThan(300); expect(garages).toBeGreaterThan(80); expect(bays).toBeGreaterThan(10);
  });
  it('have windows when they are homes, however small', () => {
    const house: House = { p: [0, 0, 7, 0, 7, 7, 0, 7], o: [], h: 6.4, k: 2, f: 1, g: 1, c: '#a2a4a7', y: 22, r: 2, rc: '#54575b' }, lit = (b: House): number => buildings([b], 0, 0, 500, () => 0, () => false).filter((p) => !p.to).flatMap((p) => [...p.col!].filter((_, i) => i % 4 === 3)).filter((l) => l === FRONTS[1].layer).length;
    expect(lit(house)).toBeGreaterThan(0); expect(lit({ ...house, y: 24 })).toBe(0); expect(lit({ ...house, k: 0, y: 14, h: 30 })).toBe(0); // garages and silos, however big
  });
  it('carry their windows round a corner of many short walls', () => {
    const round = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2); return [15 + Math.sin(a) * 5, 5 - Math.cos(a) * 5]; }), long = Math.PI * 2.5; // a quarter of a circle, 5 m in radius, in eight walls of a metre
    const ring = [[0, 0], ...round, [20, 14], [0, 14]].map(([x, z]) => new Vector2(x, z)), shared = bends(ring, 3.2, 1.6)!; expect([...shared.keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const list = [...shared.values()]; expect(list.reduce((a, [n]) => a + n, 0)).toBeCloseTo(Math.round(long / 3.2), 5); // whole windows
    for (let i = 1; i < list.length; i++) expect(list[i - 1][1]).toBeCloseTo(list[i][1] + list[i][0] / 4, 5); // and each wall goes on where the last one stopped
    expect(bends([[0, 0], [20, 0], [20, 1], [21, 1], [21, 14], [0, 14]].map(([x, z]) => new Vector2(x, z)), 3.2, 1.6)?.size ?? 0).toBe(0); // a step in a wall is not a bend
  });
  it('draw the small things only near by, and bay windows out over the pavement', () => {
    const house: House = { p: [0, 0, 20, 0, 20, 12, 0, 12], o: [], h: 14, k: 0, f: 9, g: 1, c: '#d8cfa0', y: 13 }, near = (b: House): number[][] => buildings([b], 0, 0, 500, () => 0, () => false).filter((p) => p.to).flatMap((p) => Array.from({ length: p.pos.length / 3 }, (_, i) => [...p.pos.slice(i * 3, i * 3 + 3)]));
    const plain = near(house), bay = near({ ...house, t: [[5, 10, 0, 2.6, 8, '#d8cfa0', 0, -9.5]] }), garage = near({ ...house, h: 2.6, k: 2, f: 5, s: [[PIECE.garage, 0, 0, 3, 0, '#e6e3da']] });
    expect(Math.min(...bay.map((v) => v[2]))).toBeCloseTo(-1, 1); expect(Math.min(...plain.map((v) => v[2]))).toBeGreaterThan(-0.6); // north is -z
    const door = garage.filter((v) => Math.abs(v[2] + 0.04) < 0.005); expect(door.length).toBe(4); expect(Math.max(...door.map((v) => v[1]))).toBeCloseTo(2.05, 2);
  });
});
