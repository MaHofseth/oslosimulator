import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { Walls } from '../src/car/walls';
import { surface } from '../src/world/land';
import { Terrain } from '../src/world/terrain';
import { inQuad, across, along, corners, floor, holes, lip, opens, rise, skyward, slope, walls, within, type Laid, type Strip } from '../src/world/areas/undergrounds/laid';
import { DRESSED } from '../src/world/areas/undergrounds/dressed';
import { PLANS, laid } from '../src/world/areas/undergrounds/plans';
import { SHELLS, off } from '../src/world/areas/undergrounds/shells';
import { MATERIALS, rooms, triangles } from '../src/world/areas/undergrounds/parts';

// Metro stations that draw their own halls (areas/undergrounds/shells.ts), and the ways through them (laid.ts). Every station in PLANS is held to the same.
const DIR = process.env.MAP_DIR || 'public/map', read = <T>(f: string): T => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')) as T, net = read<NetworkData>('network.json');
/** The ground as the game has it before anything is dug into it: the map's, and level where an area or a station has laid it so. */
const terrain = new Terrain(net, '');
beforeAll(async () => {
  const real = globalThis.fetch; globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`${DIR}/${url.replace(/^map\//, '')}`, 'utf8')) })) as unknown as typeof fetch;
  const keys = new Set(all.flatMap(({ box: [x0, z0, x1, z1] }) => [x0, x1].flatMap((x) => [z0, z1].map((z) => `${Math.floor(x / net.chunkSize)}_${Math.floor(z / net.chunkSize)}`))));
  try { for (const k of keys) await terrain.load(k); } finally { globalThis.fetch = real; }
});
const ground = (x: number, z: number): number => { const h = terrain.height(x, z); if (h === undefined) throw new Error(`no ground at ${x}, ${z}`); return surface(x, z, h); };
const all = laid(net), CLIMB = Math.tan(Math.PI / 6), WALKER = 0.28, STEP = 0.5;
const mouths = (u: Laid): Strip[] => u.strips.filter((s) => s.mouth);
/** OpenStreetMap's entrances (railway=subway_entrance), read from data/raw: the station, the mouth's name, and where. All it has for these two stations. */
const ENTRANCES: [station: string, name: string, x: number, z: number][] = [
  ['Stortinget', 'Akersgata', 825.2, 472.1], ['Stortinget', 'Grensen', 793.7, 471.9], ['Stortinget', 'Egertorget', 771.6, 633.6], ['Stortinget', 'Øvre Slottsgate', 765, 692.3], ['Stortinget', 'Lille Grensen', 785.9, 518.5],
  ['Nationaltheatret', 'Johanne Dybwads plass nord', 293.3, 373.2], ['Nationaltheatret', 'Johanne Dybwads plass sør', 275.6, 399], ['Nationaltheatret', 'Vika', 148, 409.2],
];
/** How many ways in each station has, and the most triangles it may take: about 15 % over what it took when it was made. */
const STATIONS: Record<string, { ways: number; most: number }> = {
  'Carl Berners plass': { ways: 2, most: 13200 }, Grønland: { ways: 4, most: 28800 }, Jernbanetorget: { ways: 6, most: 23400 }, Nationaltheatret: { ways: 3, most: 18000 },
  Stortinget: { ways: 5, most: 31000 }, Stovner: { ways: 1, most: 5900 }, Tøyen: { ways: 2, most: 17500 },
};
/** Fine steps along every leg: the strip, the leg, how far along it, and metres from the strip's start. */
function* places(s: Strip, by = 0.5): Generator<{ i: number; t: number; d: number }> { let d = 0; for (const [i, l] of s.legs.entries()) { const n = Math.max(2, Math.ceil(l.l / by)); for (let k = 0; k <= n; k++) yield { i, t: k / n, d: d + (l.l * k) / n }; d += l.l; } }

describe('stations with halls of their own', () => {
  it('is in all three lists at once: the hall, the ways and the drawing', () => {
    const names = SHELLS.map((s) => s.station).sort();
    expect(PLANS.map((p) => p.station).sort()).toEqual(names); expect(DRESSED.map((d) => d.station).sort()).toEqual(names);
    expect(all.length).toBe(PLANS.length); 
    for (const u of all) { expect(u.halls.length, u.station).toBeGreaterThanOrEqual(2); expect(mouths(u).length, u.station).toBe(STATIONS[u.station]?.ways); }
    expect(names).toEqual(Object.keys(STATIONS).sort());
  });

  it('has the entrances OpenStreetMap has, no more and no fewer, where it has them', () => {
    for (const st of ['Stortinget', 'Nationaltheatret']) expect(mouths(all.find((u) => u.station === st)!).length, st).toBe(ENTRANCES.filter((e) => e[0] === st).length);
    for (const [st, name, x, z] of ENTRANCES) {
      const s = mouths(all.find((u) => u.station === st)!).find((m) => m.mouth!.name === name)!; expect(s, name).toBeDefined();
      // It may be marked at the top of the way, or where the way goes in under the street.
      const top = across(s, s.legs.length - 1, 1, 0), at = along(s, opens(s)), under = across(s, at.leg, at.t, 0);
      expect(Math.min(Math.hypot(top.x - x, top.z - z), Math.hypot(under.x - x, under.z - z)), name).toBeLessThan(2.5);
    }
  });

  it.each(all.map((u) => [u.station, u] as const))('%s comes up where the street is, with the rim of each cut at the height of the ground', (_, u) => {
    for (const s of mouths(u)) {
      const end = across(s, s.legs.length - 1, 1, 0);
      expect(Math.abs(end.y - s.mouth!.street), `${u.station} ${s.id}`).toBeLessThan(0.01);
      expect(Math.abs(ground(end.x, end.z) - s.mouth!.street), `${u.station} ${s.id}`).toBeLessThan(0.3);
      if (s.mouth!.kind === 'open') for (const { i, t, d } of places(s)) if (d > opens(s)) for (const o of [s.wide / 2, -s.wide / 2]) { const p = across(s, i, t, o); expect(Math.abs(ground(p.x, p.z) - lip(s, d)), `${u.station} ${s.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeLessThan(0.45); }
    }
  });

  it.each(all.map((u) => [u.station, u] as const))('%s lies under a slab wherever the ground is not cut open', (_, u) => {
    for (const s of u.strips) for (const { i, t, d } of places(s)) {
      if (d >= opens(s) - 0.01) continue;
      for (const o of [-s.wide / 2, 0, s.wide / 2]) {
        const p = across(s, i, t, o); if (mouths(u).some((m) => m.legs.some((_, j) => opens(m) < 0.2 && inQuad(p, { x: p.x + 0.02, z: p.z }, corners(m, j))))) continue; // inside a hall that is dug out as a whole
        expect(ground(p.x, p.z) - (p.y + s.high + 0.3), `${u.station} ${s.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThan(-0.05);
      }
    }
  });

  it.each(all.map((u) => [u.station, u] as const))('%s has steps, escalators and slopes as people climb them', (_, u) => {
    for (const s of u.strips) for (const l of s.legs) {
      const up = Math.abs(l.b.y - l.a.y), what = `${u.station} ${s.id} ${l.kind}`;
      if (l.kind === 'walk') expect(up, what).toBeLessThan(0.005);
      else if (l.kind === 'ramp') expect(up / l.l, what).toBeLessThan(0.105);
      else {
        expect(up / l.n, what).toBeGreaterThan(0.14); expect(up / l.n, what).toBeLessThan(0.21);
        if (l.kind === 'stairs') { expect(l.l / l.n, what).toBeGreaterThan(0.26); expect(l.l / l.n, what).toBeLessThan(0.34); } else { expect(Math.abs(up / l.l - CLIMB), what).toBeLessThan(0.02); expect(up, what).toBeGreaterThan(2); }
      }
    }
  });

  it.each(all.map((u) => [u.station, u] as const))('%s keeps clear of the tunnels: beside a track only outside the wall of its hall, else above the lid, 4.4 m over the rails where it crosses its own hall, or right under the floor', (_, u) => {
    const tunnels = net.edges.map((e, i) => ({ e, i })).filter(({ e }) => e.third && e.tunnel); let crossed = 0, under = 0;
    for (const s of u.strips) for (const { i, t } of places(s, 1)) for (const o of [-s.wide / 2, 0, s.wide / 2]) {
      const p = across(s, i, t, o), y = rise(s.legs[i], t);
      for (const { e, i: edge } of tunnels) for (let k = 0; k < e.y.length; k++) {
        const d = Math.hypot(e.p[k * 2] - p.x, e.p[k * 2 + 1] - p.z); if (d > 14) continue;
        const h = u.halls.find((q) => q.edge === edge && q.track.some((c, j) => (q.on[j] || (q.shell.past ?? 6) > 6) && Math.hypot(c.x - e.p[k * 2], c.z - e.p[k * 2 + 1]) < 0.1)), what = `${u.station} ${s.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} over edge ${edge}`;
        // Under the track: the top of its slab, 0.3 m over its ceiling, 1.1 m below the rails (the tunnel's floor is 0.35 m below them) as wide as the tube is.
        if (y + s.high + 0.3 <= e.y[k] - 1.1) { if (d < 2.9) under++; continue; }
        if (h) {
          // In the hall, which may go on past the platforms: beside the train, as stairs up from the platform are too, or on a bridge whose underside, 0.34 m below its floor, is high enough for the train and the camera.
          if (y - e.y[k] > 2.5) { if (d < (s.legs[i].kind === 'walk' ? 2.9 : 1.75)) { crossed++; expect(y - 0.34 - e.y[k], what).toBeGreaterThan(4.4); } } else expect(d, what).toBeGreaterThan(1.75);
        } else if (d < 2.9) expect(y - e.y[k], what).toBeGreaterThan(7.2);
      }
    }
    if (['Stortinget', 'Nationaltheatret'].includes(u.station)) expect(crossed).toBeGreaterThan(0);
    if (u.station === 'Carl Berners plass') expect(under).toBeGreaterThan(0); else expect(under).toBe(0);
  });

  it.each(all.map((u) => [u.station, u] as const))('%s can be walked from every platform to every street, by somebody as wide as a walker among its walls', (_, u) => {
    {
      const w = new Walls(); for (const l of walls(u)) w.add(u, ...l);
      for (const h of u.halls) {
        const k = h.on.indexOf(true) + 8, start = off(h, k, h.back[k] - 1.2), q = 0.3, key = (x: number, z: number, y: number): string => `${Math.round(x / q)},${Math.round(z / q)},${Math.round(y / 1.5)}`, seen = new Set<string>(), goals = new Map(mouths(u).map((s) => [s.mouth!.name, across(s, s.legs.length - 1, 0.97, 0)]));
        const list = [{ x: Math.round(start.x / q) * q, z: Math.round(start.z / q) * q, y: start.y + 1 }];
        while (list.length && goals.size) {
          const p = list.pop()!, id = key(p.x, p.z, p.y); if (seen.has(id)) continue; seen.add(id);
          for (const [n, g] of goals) if (Math.hypot(g.x - p.x, g.z - p.z) < 0.7 && Math.abs(g.y - p.y) < 0.5) goals.delete(n);
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.x + a * q, z = p.z + b * q, y = floor(u, x, z, p.y, STEP); if (y === undefined || w.touch(x, z, WALKER, y + 0.4, y + 1.8)) continue; list.push({ x, z, y }); }
        }
        expect([...goals.keys()], `${u.station}, from the platform on edge ${h.edge}`).toEqual([]);
      }
    }
  });

  it.each(all.map((u) => [u.station, u] as const))('%s has head room everywhere: no floor of another way, and no slab, hangs into one', (_, u) => {
    for (const s of u.strips) for (const { i, t } of places(s, 1)) {
      const p = across(s, i, t, 0), y = slope(s.legs[i], t);
      for (const o of u.strips) if (o !== s) for (const [j, l] of o.legs.entries()) { if (!inQuad(p, { x: p.x + 0.02, z: p.z }, corners(o, j))) continue; const f = Math.max(0, Math.min(1, ((p.x - l.a.x) * (l.b.x - l.a.x) + (p.z - l.a.z) * (l.b.z - l.a.z)) / l.l ** 2)), up = slope(l, f) - y; if (up > 1.3) expect(up, `${u.station} ${o.id} over ${s.id}`).toBeGreaterThan(2.4); }
    }
  });

  it.each(all.map((u) => [u.station, u] as const))('%s cuts the ground open over the ends of the ways, and fences the open ones', (_, u) => {
    {
      const rings = holes(u.strips), fence = walls(u); expect(rings.length, u.station).toBeGreaterThanOrEqual(mouths(u).length);
      for (const s of mouths(u)) {
        const mid = across(s, s.legs.length - 1, 0.6, 0); expect(rings.some((r) => inPoly(mid.x, mid.z, r)), `${u.station} ${s.id}`).toBe(true);
        if (!skyward(s)) continue;
        for (const { i, t, d } of places(s, 1)) if (d > opens(s) + 0.3 && d < s.length - 0.3) for (const o of [s.wide / 2, -s.wide / 2]) {
          const p = across(s, i, t, o); expect(fence.some(([ax, az, bx, bz, low, high]) => seg({ x: ax, z: az }, { x: bx, z: bz }, p.x, p.z) < 0.05 && low < lip(s, d) + 0.5 && high > lip(s, d) + 1.5), `${u.station} ${s.id}`).toBe(true);
        }
      }
      expect(within(u, u.halls[0].track[5].x, u.halls[0].track[5].z)).toBe(true); expect(within(u, 0, 0)).toBe(false);
    }
  });
});

describe('stations with halls of their own as they are drawn', () => {
  const drawn = DRESSED.map((s) => { const u = all.find((l) => l.station === s.station)!, r = rooms(0, 0); s.draw(net, r); return { u, r, name: s.station, triangles: triangles(r) }; });

  it('stays within what a station may cost', () => {
    for (const d of drawn) { expect(d.triangles, d.name).toBeGreaterThan(1000); expect(d.triangles, d.name).toBeLessThan(STATIONS[d.name].most); }
    console.log('stations of their own, triangles', drawn.map((d) => `${d.name} ${d.triangles}`).join(', '));
  });

  it('names the station in the hall, and has the round T by every way in', () => {
    for (const d of drawn) {
      const names = d.r.faces.placed.filter((p) => 'text' in p.face && p.face.text.startsWith(d.name)); expect(names.length, d.name).toBeGreaterThanOrEqual(4);
      for (const s of mouths(d.u)) { const end = across(s, s.legs.length - 1, 1, 0); expect(d.r.faces.placed.some((p) => p.face.kind === 'tee' && Math.hypot(p.x - end.x, p.z - end.z) < 8.5 && p.y > end.y + 1.5), `${d.name} ${s.id}`).toBe(true); }
    }
  });

  it('leaves the trains their room: nothing it draws below the ceiling comes near a track', () => {
    const tracks = net.edges.filter((e) => e.third && e.tunnel);
    for (const d of drawn) for (const k of MATERIALS) { const m = d.r[k]; for (let v = 0; v < m.pos.length; v += 3) {
      const x = m.pos[v], y = m.pos[v + 1], z = m.pos[v + 2];
      for (const e of tracks) { if (Math.abs(e.p[0] - x) > e.length + 5 || Math.abs(e.p[1] - z) > e.length + 5) continue; for (let i = 0; i < e.y.length; i++) {
        const ex = e.p[i * 2], ez = e.p[i * 2 + 1]; if (Math.abs(ex - x) > 1.6 || Math.abs(ez - z) > 1.6) continue;
        const dy = y - e.y[i]; if (dy > -0.3 && dy < 4.1 && Math.hypot(ex - x, ez - z) < 1.5) expect.fail(`${d.name} ${k} at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}, ${Math.hypot(ex - x, ez - z).toFixed(2)} m from edge ${net.edges.indexOf(e)}, ${dy.toFixed(1)} over it`);
      } }
    } }
  }, 60_000);
});

function seg(a: { x: number; z: number }, b: { x: number; z: number }, x: number, z: number): number {
  const ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / l2)); return Math.hypot(a.x + ux * t - x, a.z + uz * t - z);
}
function inPoly(x: number, z: number, p: number[]): boolean {
  let hit = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit; return hit;
}
