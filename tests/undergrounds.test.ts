import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { Tracks } from '../src/world/tracks';
import { bilinear } from '../src/world/terrain';
import { Mesher } from '../src/world/mesh';
import { CLEAR, station, type Kit } from '../src/world/areas/undergrounds/model';
import { CLIMB, HEAD, SLAB, STATIONS, across, floor, holes, opened, rise, underground, walls, within } from '../src/world/areas/undergrounds/plan';

// The ways from the metro's halls under the middle of town up to the street (areas/undergrounds/plan.ts).
const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}`, 'utf8')) as T, net = read<NetworkData>('network.json'), SIZE = net.chunkSize, chunks = new Map<string, Float32Array & { n?: number }>();
/** The map's ground, as the game has it before anything is dug into it. */
function ground(x: number, z: number): number {
  const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), k = `${i}_${j}`;
  if (!chunks.has(k)) { const f = `chunks/${k}.json`; if (!existsSync(`public/map/${f}`)) throw new Error(`no chunk ${k}`); const c = read<ChunkData>(f); chunks.set(k, Object.assign(Float32Array.from(c.terrain.h, (v) => v / 100), { n: c.terrain.n })); }
  const h = chunks.get(k)!; return bilinear(h, h.n!, SIZE, x - i * SIZE, z - j * SIZE);
}
const u = underground(net);

describe('the ways up from the stations underground', () => {
  it('has two ways out of every station, each from a hall of its own', () => {
    expect(u.ways.length).toBe(STATIONS.reduce((n, s) => n + s.ways.length, 0));
    for (const s of STATIONS) expect(u.halls.filter((h) => h.station === s.name).length, s.name).toBeGreaterThanOrEqual(2);
  });

  it('opens its doors in the walls of the halls as the tunnels draw them', () => {
    const tracks = new Tracks(net), drawn = (tracks as unknown as { halls: Map<number, { from: number; to: number; side: number; w: number }[]> }).halls;
    for (const h of u.halls) {
      const list = drawn.get(h.edge)!, mine = list.find((q) => Math.abs(q.from - h.s[0]) < 2.2 && q.side === h.side);
      expect(mine, h.station).toBeDefined();
      expect(Math.abs(mine!.w - h.w), `${h.station} ${h.stop}`).toBeLessThan(0.05);
    }
    for (const w of u.ways) {
      const d = w.door, there = u.halls.filter((h) => h.station === w.station).some((h) => h.wall.some((p, k) => k > 0 && seg(h.wall[k - 1], p, d.x, d.z) < 0.05));
      expect(there, w.station).toBe(true);
      // The wall is left out over the door, and not far beyond it.
      expect(opened(u, d.x, d.z, d.y)).toBe(true);
      expect(opened(u, d.x + d.tx * (d.half + 2), d.z + d.tz * (d.half + 2), d.y)).toBe(false);
    }
  });

  it('comes up where the street is, and nowhere under the slab is it closer to the street than that', () => {
    for (const w of u.ways) {
      const end = w.legs[w.legs.length - 1].b;
      expect(Math.abs(ground(end.x, end.z) - w.mouth.street), `${w.station} street`).toBeLessThan(0.3);
      expect(Math.abs(end.y - w.mouth.street), w.station).toBeLessThan(0.01);
      for (let i = 0; i < w.legs.length; i++) for (let t = 0; t <= 1; t += 0.05) {
        if (i > w.open.leg || (i === w.open.leg && t >= w.open.t)) continue;
        for (const o of [-w.wide / 2, 0, w.wide / 2]) {
          const p = across(w, i, t, o), l = w.legs[i], lid = l.a.y + (l.b.y - l.a.y) * t + HEAD + SLAB;
          expect(ground(p.x, p.z) - lid, `${w.station} leg ${i} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThan(-0.05);
        }
      }
    }
  });

  it('has steps and escalators as people climb them', () => {
    for (const w of u.ways) for (const l of w.legs) {
      const run = Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z), up = l.b.y - l.a.y;
      if (l.kind === 'walk') { expect(up).toBe(0); continue; }
      expect(up / l.n, `${w.station} ${l.kind} riser`).toBeGreaterThan(0.14);
      expect(up / l.n, `${w.station} ${l.kind} riser`).toBeLessThan(0.21);
      if (l.kind === 'stairs') { expect(run / l.n).toBeGreaterThan(0.26); expect(run / l.n).toBeLessThan(0.34); }
      else { expect(Math.abs(up / run - CLIMB)).toBeLessThan(0.02); expect(up).toBeGreaterThan(2); }
    }
  });

  it('keeps clear of the tunnels: beside a track only outside the wall of its hall, else above the lid', () => {
    const tunnels = net.edges.map((e, i) => ({ e, i })).filter(({ e }) => e.third && e.tunnel);
    for (const w of u.ways) for (let i = 1; i < w.legs.length; i++) for (let t = 0; t <= 1; t += 0.1) for (const o of [-w.wide / 2, 0, w.wide / 2]) {
      const p = across(w, i, t, o), y = rise(w.legs[i], t);
      for (const { e, i: edge } of tunnels) for (let k = 0; k < e.y.length; k += 2) {
        const d = Math.hypot(e.p[k * 2] - p.x, e.p[k * 2 + 1] - p.z), hall = u.halls.find((h) => h.edge === edge && h.track.some((q) => Math.hypot(q.x - e.p[k * 2], q.z - e.p[k * 2 + 1]) < 1.5));
        const room = (hall?.w ?? 2.6) + 0.3;
        if (d < room) expect(y - e.y[k], `${w.station} leg ${i} over edge ${edge}`).toBeGreaterThan(7.2);
      }
    }
  });

  it('can be walked from the platform to the street, step by step', () => {
    for (const w of u.ways) {
      let y = w.door.y - 0.03, top = -Infinity;
      for (let i = 0; i < w.legs.length; i++) for (let t = 0.002; t < 1; t += 0.01) for (const o of [0, w.wide / 2 - 0.35, 0.35 - w.wide / 2]) {
        const p = across(w, i, t, o), h = floor(u, p.x, p.z, y);
        expect(h, `${w.station} leg ${i} at ${t.toFixed(2)}`).toBeDefined();
        expect(Math.abs(h! - y), `${w.station} leg ${i}`).toBeLessThan(0.5);
        if (o === 0) { y = h!; top = Math.max(top, h!); }
      }
      expect(top).toBeCloseTo(w.mouth.street, 1);
      // Off the side of the way there is nothing to stand on down there.
      const p = across(w, 2, 0.5, w.wide / 2 + 0.6);
      expect(floor(u, p.x, p.z, rise(w.legs[2], 0.5))).toBeUndefined();
    }
  });

  it('fences the open stairs and cuts the ground open over them', () => {
    const ring = holes(u), all = walls(u);
    expect(ring.length).toBe(u.ways.length);
    for (const [k, w] of u.ways.entries()) {
      const end = w.legs[w.legs.length - 1], mid = across(w, w.legs.length - 1, 0.6, 0);
      expect(inPoly(mid.x, mid.z, ring[k]), w.station).toBe(true);
      // Nobody walks off the street into the hole, from either side.
      const side = across(w, w.legs.length - 1, 0.6, w.wide / 2);
      const fenced = all.some(([ax, az, bx, bz, low, high]) => seg({ x: ax, z: az }, { x: bx, z: bz }, side.x, side.z) < 0.05 && low < w.mouth.street + 0.5 && high > w.mouth.street + 1.5);
      expect(fenced, w.station).toBe(true);
      void end;
    }
    expect(within(u, u.ways[0].door.x, u.ways[0].door.z)).toBe(true);
    expect(within(u, 0, 0)).toBe(false);
  });
});

describe('the stations underground as they are drawn', () => {
  const drawn = STATIONS.map((s) => {
    const kit: Kit = { wall: new Mesher(0, 0), steel: new Mesher(0, 0), lamp: new Mesher(0, 0), stone: new Mesher(0, 0), metal: new Mesher(0, 0), glass: new Mesher(0, 0) }, signs: string[] = [];
    station(u, s.name, kit, { add: (t) => void signs.push(t) });
    return { name: s.name, kit, signs, triangles: Object.values(kit).reduce((n, m) => n + m.idx.length / 3, 0) };
  });

  it('stays light: a few thousand triangles a station', () => {
    for (const d of drawn) { expect(d.triangles, d.name).toBeGreaterThan(1000); expect(d.triangles, d.name).toBeLessThan(9000); }
    console.log('undergrounds triangles', drawn.map((d) => `${d.name} ${d.triangles}`).join(', '), drawn.reduce((n, d) => n + d.triangles, 0));
  });

  it('names the station on the walls and at the street', () => {
    for (const d of drawn) { expect(d.signs.filter((t) => t === d.name).length, d.name).toBeGreaterThanOrEqual(4); expect(d.signs.filter((t) => t === 'T').length).toBe(2); }
  });

  it('leaves the trains their room: nothing it draws below the ceiling comes near a track', () => {
    const tracks = net.edges.filter((e) => e.third && e.tunnel);
    for (const d of drawn) for (const m of [d.kit.wall, d.kit.steel, d.kit.lamp]) for (let v = 0; v < m.pos.length; v += 3) {
      const x = m.pos[v], y = m.pos[v + 1], z = m.pos[v + 2];
      for (const e of tracks) for (let k = 0; k < e.y.length; k++) {
        const ex = e.p[k * 2], ez = e.p[k * 2 + 1];
        if (Math.abs(ex - x) > 3 || Math.abs(ez - z) > 3) continue;
        const dy = y - e.y[k];
        if (dy > -0.3 && dy < 4.1) expect(Math.hypot(ex - x, ez - z), `${d.name} at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThan(CLEAR - 0.25);
      }
    }
  });
});

function seg(a: { x: number; z: number }, b: { x: number; z: number }, x: number, z: number): number {
  const ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / l2));
  return Math.hypot(a.x + ux * t - x, a.z + uz * t - z);
}
function inPoly(x: number, z: number, p: number[]): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  return hit;
}
