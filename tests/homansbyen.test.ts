import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { draft, lots } from '../src/world/areas/homansbyen';
import { HOUSES } from '../src/world/areas/homansbyen/houses';
import { MAIN, STREETS } from '../src/world/areas/homansbyen/line';
import { BENCHES, FLAGS, PARASOLS, PHONE, PLANTERS, RUNS, fence, garden, gate, type Gate } from '../src/world/areas/homansbyen/street';
import { OWN } from '../src/world/areas/homansbyen/textures';
import { Works } from '../src/world/areas/karljohan/kit';
import { corners, inside } from '../src/world/areas/karljohansgate/houses';
import { nearest } from '../src/world/areas/karljohansgate/line';
import { eaves } from '../src/world/areas/lokka/houses';
import { along } from '../src/world/areas/lokka/line';
import { tables } from '../src/world/areas/lokka/street';
import { edge } from '../src/world/areas/sentrum/fronts';
import { bins, hung } from '../src/world/areas/sentrum/street';
import { NAMES, SIGN, type Name } from '../src/world/areas/sentrum/textures';
import { STRIDE } from '../src/world/sidewalks/walks';
import { laid } from './sidewalks.town';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const size = net.chunkSize, chunks = new Map<string, { n: number; h: number[] }>();
const chunk = (x: number, z: number) => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; if (!chunks.has(k)) chunks.set(k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8')).terrain); return chunks.get(k)!; };
const ground = (x: number, z: number): number => { const { n, h } = chunk(x, z), u = (x / size - Math.floor(x / size)) * n, v = (z / size - Math.floor(z / size)) * n; return h[Math.round(v) * (n + 1) + Math.round(u)] / 100; };
const all = lots(net), plans = all.map((q) => q.outline), next = net.landmarks!.filter((l) => l.id.startsWith('bi-')).map((l) => corners(l.p));
const tracks = net.edges.filter((e) => !e.tunnel).map((e) => e.y.map((_, i): [number, number] => [e.p[i * 2], e.p[i * 2 + 1]])).filter((t) => t.some(([x, z]) => Math.hypot(x - 100, z + 850) < 1100));
/** Distance to the middle of the nearest track. */
const rails = (x: number, z: number): number => Math.min(...tracks.map((t) => Math.abs(nearest(t, x, z).d)));
for (const name of [...Object.keys(NAMES), ...OWN]) SIGN[name as Name] = { cell: [0, 0, 1, 1], wide: 0.6 * name.length }; // there is no canvas to write them on here
/** The squares of four metres along the rails and those around them: a quick look first, as there are very many corners to check. */
const key = (x: number, z: number): number => Math.round(x / 4) * 10000 + Math.round(z / 4), cells = new Set<number>();
for (const t of tracks) for (let i = 1; i < t.length; i++) { const [x, z] = t[i - 1], [p, q] = t[i], n = Math.ceil(Math.hypot(p - x, q - z) / 2) + 1; for (let k = 0; k <= n; k++) for (const u of [-4, 0, 4]) for (const v of [-4, 0, 4]) cells.add(key(x + ((p - x) * k) / n + u, z + ((q - z) * k) / n + v)); }
const built = all.map((lot) => ({ ...lot, ...draft(lot, ground, [...plans.filter((p) => p !== lot.outline), ...next], true) }));
const gates = built.flatMap(({ h, at, n }): Gate[] => { const g = h.cellar && n < 6 && gate(h, at); return g ? [g] : []; });

describe('Josefines gate and Thereses gate', () => {
  it('have a model for every house the map leaves out, and the other way round', () => {
    const places = net.landmarks!.filter((l) => l.id.startsWith('ho-')).map((l) => Number(l.id.slice(3)));
    expect([...places].sort()).toEqual(HOUSES.map((h) => h.id).sort());
    expect(new Set(HOUSES.map((h) => h.id)).size).toBe(HOUSES.length);
    for (const h of HOUSES) for (const [name, t] of h.names ?? []) { expect(SIGN[name as Name], h.at).toBeDefined(); expect(t >= 0 && (t <= 1 || t === 2), h.at).toBe(true); }
    expect(all.filter((q) => q.n < 0).map((q) => q.h.at)).toEqual([]);
    // Nobody draws a house that another area has.
    expect(net.landmarks!.filter((l) => !l.id.startsWith('ho-') && places.includes(Number(l.id.split('-')[1]))).map((l) => l.id)).toEqual([]);
  });

  it('turn a front of every house to a street, and stand it on the ground', () => {
    for (const { h, at } of built) {
      expect(at.walls.some((w) => w.kind === 'front'), h.at).toBe(true);
      if (/^(Josefines|Thereses) gate \d/.test(h.at)) expect(at.main.street, h.at).toBe(h.at[0] === 'J' ? 0 : 1);
      for (const w of at.walls) if (w.kind === 'front') { expect(at.base - Math.min(w.y0, w.y1), h.at).toBeLessThan(9 + (h.cellar?.[0] ?? 0)); expect(Math.max(w.y0, w.y1), h.at).toBeLessThan(at.base - 1.4); }
    }
  });

  it('find the corner wherever something stands on it', () => {
    expect(built.filter(({ h, at }) => !at.corner && h.names?.some(([, t]) => t > 1)).map(({ h }) => h.at)).toEqual([]);
    expect(built.filter(({ h, at }) => h.turret && !edge(at, 2)).map(({ h }) => h.at)).toEqual([]);
  });

  it('give no two houses the same front, and no neighbours the same colour', () => {
    expect(new Set(HOUSES.map((h) => [h.css, h.rows, h.floors, h.front].join())).size).toBe(HOUSES.length);
    const tone = (css: string): number[] => [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)), same: string[] = [];
    for (const [i, a] of built.entries()) for (const c of built.slice(i + 1)) {
      const touch = a.outline.some(([u, v]) => c.outline.some(([p, q]) => Math.hypot(u - p, v - q) < 1)), [p, q] = [tone(a.h.css), tone(c.h.css)];
      if (touch && a.h.rows === c.h.rows && Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 14) same.push(`${a.h.at} and ${c.h.at}`);
    }
    expect(same).toEqual([]);
  });

  it('have no holes in the roofs', () => {
    const bad: string[] = [];
    for (const { h, b } of built) {
      if (!b.has('top')) continue; const g = b.geometry('top'), p = g.getAttribute('position'), index = g.getIndex(); let under = 0; const n = index ? index.count : p.count, at = (i: number): number => (index ? index.getX(i) : i);
      for (let i = 0; i < n; i += 3) { const [a, c, d] = [at(i), at(i + 1), at(i + 2)], area = ((p.getZ(c) - p.getZ(a)) * (p.getX(d) - p.getX(a)) - (p.getX(c) - p.getX(a)) * (p.getZ(d) - p.getZ(a))) / 2; if (area < 0) under -= area; } // seen from above, a roof that has been turned over
      if (under >= 2.5) bad.push(`${h.at}: ${under.toFixed(1)}`);
    }
    expect(bad).toEqual([]);
  });

  it('keep everything clear of the trams', () => {
    const clash = new Set<string>();
    for (const { h, at, b } of built) for (const layer of ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'] as const) {
      if (!b.has(layer)) continue; const p = b.geometry(layer).getAttribute('position');
      for (let i = 0; i < p.count; i += 3) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i) - Math.min(at.main.y0, at.main.y1); if (y > 0.3 && y < 7 && cells.has(key(x, z)) && rails(x, z) < 1.9) clash.add(`${h.at}: ${layer} ${rails(x, z).toFixed(2)} m from the rails, ${y.toFixed(1)} m up`); }
    }
    expect([...clash]).toEqual([]);
    const spots = [...PLANTERS, ...PARASOLS.map((t) => [t.x, t.z] as const), ...BENCHES.map(([x, z]) => [x, z] as const), [PHONE.x, PHONE.z] as const, ...FLAGS.map(([s, d]) => { const q = along(STREETS[0], s, d); return [q.x, q.z] as const; }), ...bins(built.map((q) => q.at)).map(({ x, z }) => [x, z] as const), ...built.filter((q) => q.n > 5).flatMap((q) => tables(q.h as never, q.at)).map(({ x, z }) => [x, z] as const)];
    expect(spots.filter(([x, z]) => rails(x, z) < 2.6 || plans.some((p) => inside(p, x, -z)))).toEqual([]);
  });

  it('hang the lamps between two walls', () => {
    const lamps = hung(all.map(({ h, outline }) => ({ outline, high: eaves(h) })), STREETS.slice(1, MAIN));
    expect(lamps.length).toBeGreaterThan(12);
    for (const { a, c } of lamps) for (const [x, z] of [a, c]) expect(plans.some((p) => inside(p, x, -z))).toBe(true);
  });
});

describe('the gardens in Josefines gate', () => {
  const walks: { x: number; z: number; nx: number; nz: number; w: number }[] = [];
  beforeAll(async () => { for (const k of ['-2_-3', '-2_-2', '-1_-3', '-1_-2', '-1_-1', '0_-3', '0_-4', '-2_-1']) if (net.chunks.includes(k)) for (const { p } of (await laid(k)).strips) for (let i = 0; i < p.length; i += STRIDE) walks.push({ x: p[i], z: p[i + 1], nx: p[i + 2], nz: p[i + 3], w: p[i + 4] }); }, 120_000);

  // Through a gate, or by the drive or street beside the garden.
  it('let one in to every front door', () => {
    const behind = built.filter(({ h, at }) => h.cellar && gate(h, at) && Math.abs(nearest(STREETS[0], at.main.f.u, -at.main.f.v).d) > 8);
    const shut = behind.filter(({ h, at }) => { const g = gate(h, at)!, run = RUNS.find((r) => r.side === g.side && g.s > r.from && g.s < r.to); return run && !(g.s - run.from > 1.5 && run.to - g.s > 1.5); }).map(({ h }) => h.at);
    expect(shut).toEqual([]);
    expect(RUNS.filter((r) => r.deep > 10 && !gates.some((g) => g.side === r.side && g.s > r.from - 8 && g.s < r.to + 8)).map((r) => `${r.side} ${r.from}`)).toEqual([]);
  });

  it('leave the sidewalk free', () => {
    const bad: string[] = [];
    for (const r of RUNS) for (let s = r.from; s <= r.to; s += 0.5) { const { x, z } = along(STREETS[0], s, fence(r)); for (const q of walks) { const u = (x - q.x) * q.nx + (z - q.z) * q.nz, v = Math.abs((x - q.x) * q.nz - (z - q.z) * q.nx); if (v < 1 && u > -0.2 && u < q.w - 0.05) { bad.push(`${r.side} ${s}: ${(q.w - u).toFixed(2)}`); break; } } }
    expect(bad).toEqual([]);
  });

  it('have lawns that face up, and fences no house stands in', () => {
    for (const r of RUNS) {
      const b = new Works(); garden(b, r, gates, ground); const n = b.geometry('top').getAttribute('normal'); let down = 0; for (let i = 0; i < n.count; i++) if (n.getY(i) < -0.01) down++;
      expect(down, `${r.side} ${r.from}`).toBe(0);
      for (let s = r.from; s <= r.to; s += 0.5) { const { x, z } = along(STREETS[0], s, fence(r)); expect(plans.some((p) => inside(p, x, -z)), `${r.side} ${s}`).toBe(false); expect(rails(x, z)).toBeGreaterThan(3); }
    }
  });
});
