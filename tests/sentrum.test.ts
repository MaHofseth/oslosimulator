import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { inside } from '../src/world/areas/karljohansgate/houses';
import { nearest } from '../src/world/areas/karljohansgate/line';
import { eaves } from '../src/world/areas/lokka/houses';
import { draft, lots } from '../src/world/areas/sentrum';
import { bend, edge } from '../src/world/areas/sentrum/fronts';
import { HOUSES } from '../src/world/areas/sentrum/houses';
import { TRAMS } from '../src/world/areas/sentrum/line';
import { HANG, bins, hung } from '../src/world/areas/sentrum/street';
import { NAMES, SIGN, type Name } from '../src/world/areas/sentrum/textures';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const size = net.chunkSize, chunks = new Map<string, { n: number; h: number[] }>();
const chunk = (x: number, z: number) => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; if (!chunks.has(k)) chunks.set(k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8')).terrain); return chunks.get(k)!; };
const ground = (x: number, z: number): number => { const { n, h } = chunk(x, z), u = (x / size - Math.floor(x / size)) * n, v = (z / size - Math.floor(z / size)) * n; return h[Math.round(v) * (n + 1) + Math.round(u)] / 100; };
const all = lots(net), plans = all.map((q) => q.outline);
const centre = all.reduce((a, q) => [a[0] + q.l.p[0] / all.length, a[1] + q.l.p[1] / all.length], [0, 0]);
const tracks = net.edges.filter((e) => !e.tunnel).map((e) => e.y.map((_, i): [number, number] => [e.p[i * 2], e.p[i * 2 + 1]])).filter((t) => t.some(([x, z]) => Math.hypot(x - centre[0], z - centre[1]) < 1300));
/** Distance to the middle of the nearest track. */
const rails = (x: number, z: number): number => Math.min(...tracks.map((t) => Math.abs(nearest(t, x, z).d)));
for (const name of Object.keys(NAMES) as Name[]) SIGN[name] = { cell: [0, 0, 1, 1], wide: 0.6 * name.length }; // there is no canvas to write them on here
/** The squares of four metres along the rails and those around them: a quick look first, as there are very many corners to check. */
const key = (x: number, z: number): number => Math.round(x / 4) * 10000 + Math.round(z / 4), cells = new Set<number>();
for (const t of tracks) for (let i = 1; i < t.length; i++) { const [x, z] = t[i - 1], [p, q] = t[i], n = Math.ceil(Math.hypot(p - x, q - z) / 2) + 1; for (let k = 0; k <= n; k++) for (const u of [-4, 0, 4]) for (const v of [-4, 0, 4]) cells.add(key(x + ((p - x) * k) / n + u, z + ((q - z) * k) / n + v)); }
const built = all.map((lot) => ({ ...lot, ...draft(lot, ground, plans.filter((p) => p !== lot.outline), true) }));

describe('Grensen, Storgata and Prinsens gate', () => {
  it('has a model for every house the map leaves out, and the other way round', () => {
    const places = net.landmarks!.filter((l) => l.id.startsWith('se-')).map((l) => Number(l.id.slice(3)));
    expect([...places].sort()).toEqual(HOUSES.map((h) => h.id).sort());
    expect(new Set(HOUSES.map((h) => h.id)).size).toBe(HOUSES.length);
    for (const h of HOUSES) for (const [name, t] of h.names ?? []) { expect(NAMES[name], h.at).toBeDefined(); expect(t >= 0 && (t <= 1 || t === 2), h.at).toBe(true); }
    expect(all.filter((q) => q.n < 0).map((q) => q.h.at)).toEqual([]);
  });

  it('turns a front of every house to a street, and stands it on the ground', () => {
    for (const { h, at } of built) {
      expect(at.walls.some((w) => w.kind === 'front'), h.at).toBe(true);
      if (/^(Grensen|Storgata|Prinsens gate) \d/.test(h.at)) expect(at.walls.some((w) => w.kind === 'front' && w.street < TRAMS), h.at).toBe(true);
      for (const w of at.walls) if (w.kind === 'front') { expect(at.base - Math.min(w.y0, w.y1), h.at).toBeLessThan(9); expect(Math.max(w.y0, w.y1), h.at).toBeLessThan(at.base - 1.4); }
    }
  });

  it('finds the corner wherever something stands on it', () => {
    expect(built.filter(({ h, at }) => !at.corner && h.names?.some(([, t]) => t > 1)).map(({ h }) => h.at)).toEqual([]);
    expect(built.filter(({ h, at }) => h.turret && !edge(at, 2)).map(({ h }) => h.at)).toEqual([]);
    for (const { h, at } of built) if (h.drum) { const c = bend(at); expect(c, h.at).toBeDefined(); expect(c!.r, h.at).toBeGreaterThan(2); expect(c!.r, h.at).toBeLessThan(14); }
  });

  it('gives no two houses the same front, and no neighbours the same colour', () => {
    expect(new Set(HOUSES.map((h) => [h.css, h.rows, h.floors, h.front, h.base].join())).size).toBe(HOUSES.length);
    const tone = (css: string): number[] => [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)), same: string[] = [];
    for (const [i, a] of built.entries()) for (const c of built.slice(i + 1)) {
      const touch = a.outline.some(([u, v]) => c.outline.some(([p, q]) => Math.hypot(u - p, v - q) < 1)), [p, q] = [tone(a.h.css), tone(c.h.css)];
      if (touch && a.h.rows === c.h.rows && Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 14) same.push(`${a.h.at} and ${c.h.at}`);
    }
    expect(same.filter((s) => !s.includes('10A') && !s.includes('Storgata, the gatehouse'))).toEqual([]); // the twins are meant to be alike
  });

  it('has no holes in the roofs', () => {
    for (const { h, b } of built) {
      if (!b.has('top')) continue; const g = b.geometry('top'), p = g.getAttribute('position'), index = g.getIndex(); let under = 0; const n = index ? index.count : p.count, at = (i: number): number => (index ? index.getX(i) : i);
      for (let i = 0; i < n; i += 3) { const [a, c, d] = [at(i), at(i + 1), at(i + 2)], area = ((p.getZ(c) - p.getZ(a)) * (p.getX(d) - p.getX(a)) - (p.getX(c) - p.getX(a)) * (p.getZ(d) - p.getZ(a))) / 2; if (area < 0) under -= area; } // seen from above, a roof that has been turned over
      expect(under, h.at).toBeLessThan(2.5);
    }
  });

  it('keeps everything clear of the trams', () => {
    const clash = new Set<string>();
    for (const { h, at, b } of built) for (const layer of ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'] as const) {
      if (!b.has(layer)) continue; const p = b.geometry(layer).getAttribute('position');
      for (let i = 0; i < p.count; i += 3) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i) - Math.min(at.main.y0, at.main.y1); if (y > 0.3 && y < 7 && cells.has(key(x, z)) && rails(x, z) < 1.9) clash.add(`${h.at}: ${layer} ${rails(x, z).toFixed(2)} m from the rails, ${y.toFixed(1)} m up`); }
    }
    expect([...clash]).toEqual([]);
    for (const { x, z } of bins(built.map((q) => q.at))) { expect(rails(x, z)).toBeGreaterThan(2); expect(plans.some((p) => inside(p, x, -z))).toBe(false); }
    expect(HANG).toBeGreaterThan(7.5);
  });

  it('hangs the lamps between two walls', () => {
    const lamps = hung(all.map(({ h, outline }) => ({ outline, high: eaves(h) })));
    expect(lamps.length).toBeGreaterThan(12);
    for (const { a, c } of lamps) for (const [x, z] of [a, c]) expect(plans.some((p) => inside(p, x, -z))).toBe(true);
  });
});
