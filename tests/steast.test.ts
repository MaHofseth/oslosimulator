import { existsSync, readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { owned } from '../src/world/areas/own';
import { boler } from '../src/world/areas/steast/boler';
import { ARMS, reach } from '../src/world/areas/steast/canopy';
import { brynseng } from '../src/world/areas/steast/brynseng';
import { EAVES, helsfyr, helsfyrEast } from '../src/world/areas/steast/helsfyr';
import { linderud } from '../src/world/areas/steast/linderud';
import { manglerud } from '../src/world/areas/steast/manglerud';
import { mortensrud } from '../src/world/areas/steast/mortensrud';
import { oppsal } from '../src/world/areas/steast/oppsal';
import { ryen } from '../src/world/areas/steast/ryen';
import { SKINS, type Station } from '../src/world/areas/steast/kit';
import { BLUE, BOLER, FLIGHTS, LAMBERTSETER, LINDERUD, SITES, VEE, onMap, toFrame, turnOf } from '../src/world/areas/steast/plan';
import { DECKS, STAIR_DECKS, deckHeight, type Deck } from '../src/world/decks';
import { inside } from '../src/world/index2d';
import { digging, land } from '../src/world/land';
import { Bank } from '../src/world/metro/bank';
import { Cutting } from '../src/world/metro/cutting';
import { plainOf } from '../src/world/plain';
import { Terrain } from '../src/world/terrain';
import { layout } from '../src/world/stops/layout';

const boler_ = (u: number, v: number): [number, number] => onMap(BOLER, u, v) as [number, number];
const lam_ = (u: number, v: number): [number, number] => onMap(LAMBERTSETER, u, v) as [number, number];
const lin_ = (u: number, v: number): [number, number] => onMap(LINDERUD, u, v) as [number, number];
const MADE: Record<string, { make: () => Station; tall: number; far: number }> = {
  'helsfyr-vest': { make: helsfyr, tall: 10.7, far: 13.6 }, 'helsfyr-ost': { make: helsfyrEast, tall: 4.7, far: 30 }, brynseng: { make: brynseng, tall: 5, far: 56 }, manglerud: { make: manglerud, tall: 4.45, far: 20 }, ryen: { make: ryen, tall: 4.8, far: 17 }, boler: { make: boler, tall: 4.75, far: 15.5 }, linderud: { make: linderud, tall: 5.9, far: 48 }, oppsal: { make: oppsal, tall: 8.7, far: 29 }, mortensrud: { make: mortensrud, tall: 8.65, far: 60.5 },
};
const models = SITES.filter((s) => MADE[s.id]).map((site) => ({ id: site.id, site, ...MADE[site.id], model: MADE[site.id].make() }));
const box = (m: Station): THREE.Box3 => SKINS.reduce((b, skin) => { const g = m.shapes(skin); if (g) { g.computeBoundingBox(); b.union(g.boundingBox!); } return b; }, new THREE.Box3());

describe.each(models)('$id', ({ site, model, tall, far }) => {
  const b = box(model);
  it('is as high over its street as the laser saw it, and stands in the ground', () => { expect(b.max.y - site.ground).toBeGreaterThan(tall - 0.6); expect(b.max.y - site.ground).toBeLessThan(tall + 0.6); expect(b.min.y).toBeLessThan(site.ground - 0.35); });
  it('keeps to its own place', () => { for (const v of [b.min.x, b.max.x, b.min.z, b.max.z]) expect(Math.abs(v)).toBeLessThan(far); });
  it('has sound corners, and not too many', () => {
    let n = 0; for (const skin of SKINS) { const g = model.shapes(skin); if (!g) continue; n += g.index!.count / 3; for (const key of ['position', 'normal', 'uv']) expect([...g.attributes[key].array].every(Number.isFinite), `${skin} ${key}`).toBe(true); }
    expect(n).toBeGreaterThan(200); expect(n).toBeLessThan(16_000);
  });
  it('stops whoever walks into it', () => expect(model.collider().attributes.position.count).toBeGreaterThan(30));
});

it('lies on the map as its plan says', () => {
  for (const s of SITES) { const v = new THREE.Vector3(10, 0, -4).applyMatrix4(new THREE.Matrix4().makeRotationY(turnOf(s)).setPosition(s.x, 0, s.z)), [x, z] = onMap(s, 10, 4), [u, w] = toFrame(s, x, z); expect(Math.hypot(v.x - x, v.z - z)).toBeLessThan(0.02); expect(Math.hypot(u - 10, w - 4)).toBeLessThan(0.02); }
});
it('Helsfyr is as wide as the circle on the map', () => expect(EAVES).toBeCloseTo(10.2, 1));

/** Up or down a deck from end to end as one walks, with what is underfoot all the way. */
const walk = (d: Deck): number[] => Array.from({ length: Math.floor(d.length / 0.3) }, (_, i) => { const q = d.at(0.1 + i * 0.3); return deckHeight(q.x, q.z, q.y + 0.4) ?? NaN; });
describe('the stairs', () => {
  const flights = FLIGHTS.map((p) => STAIR_DECKS.find((d) => d.plan === p)!);
  it.each(FLIGHTS.map((p, i) => [p.name, i] as const))('%s: one can walk on them all the way', (_, i) => { const y = walk(flights[i]); expect(y.every(Number.isFinite)).toBe(true); for (let k = 1; k < y.length; k++) expect(Math.abs(y[k] - y[k - 1])).toBeLessThan(0.4); });
  // From the head of the stairs on to the bridge and over it: a floor all the way, and no railing across.
  it.each([['the platform', [[4748.5, 1037.8], [4752.2, 1038]]], ['the street', [[4752, 1051.2], [4748.2, 1050.9], [4749.2, 1046.8], [4752.2, 1041.5]]], ['the lift', [[4752.2, 1038.2], [4753.9, 1038.1]]], ['the other arm', [[4749.4, 1046.6], [4754, 1046.4], [4760.4, 1044.4]]], ['the landing', [[4759, 1051.7], [4759, 1053.4]]], ['the platform into town at Manglerud', [[4712, 2299.5], [4709.2, 2302.3], [4708.2, 2303.1]]], ['the platform out of town at Manglerud', [[4726, 2311.2], [4720.9, 2316.3], [4720.2, 2316.2]]], ['the platform at Mortensrud, south', [[5700.2, 7756.3], [5704.8, 7766.4]]], ['the platform at Mortensrud, north', [[5662.8, 7672.9], [5657.6, 7661.6]]], ['the platform at Bøler by the north stairs', [boler_(-9.92, -5), boler_(-9.92, 6.6), boler_(-12.7, 7), boler_(-12.75, -11), boler_(-12.7, -12.6)]], ['the platform at Bøler by the south stairs', [boler_(9.92, -5), boler_(9.92, 6.6), boler_(12.7, 7), boler_(12.75, -8.5), boler_(12.4, -9.9)]],
    ['the platform at Bøler by the north ramp', [boler_(-9.5, 14.4), boler_(-9.5, 36.6), boler_(-11, 37.4), boler_(-12.6, 36.6), boler_(-12.6, 8.5), boler_(0, 8)]], ['the platform at Bøler by the south ramp', [boler_(9.5, 14.4), boler_(9.5, 36.6), boler_(11, 37.4), boler_(12.6, 36.6), boler_(12.6, 8.5), boler_(0, 8)]], ['the floor behind the house at Bøler', [boler_(0, -8), boler_(-12.7, -8.6), boler_(-12.7, 7)]], ['the platform into town at Oppsal', [[6283.9, 2857.25], [6292.8, 2865.4]]], ['the platform out of town at Oppsal', [[6270.2, 2869.1], [6280.2, 2878.7]]], ['the platform at Ryen', [[4310, 2527.9], [4337.5, 2519.2]]], ...([['north', 1], ['south', -1]] as const).map(([side, k]) => [`the platform at Linderud, ${side}`, [lin_(6.8, 6 * k), lin_(10.4, 6.6 * k), lin_(22.9, 8.5 * k), lin_(25.5, 8.6 * k), lin_(25.5, 12 * k), lin_(44, 12 * k), lin_(44, 3 * k), lin_(52, 3 * k)]] as const),
    ['the path at Lambertseter', [lam_(-16.8, -15.2), lam_(-6.4, -15.3), lam_(-4.8, -15.3), lam_(-4.7, -8)]], ['the platform into town at Lambertseter', [lam_(46.2, -10), lam_(46.2, -15.5), lam_(44, -15.5), lam_(33.6, -15.5), lam_(33.7, -4)]], ['the platform out of town at Lambertseter', [lam_(12.25, 3.1), lam_(12.25, 6.3), lam_(20, 6.3), lam_(33.8, 6.3), lam_(33.7, -4)]]] as const)('one comes on to a bridge from %s', (from, path) => {
    const fences: number[][] = [], near = DECKS.filter((d) => d.stations.some((q) => Math.hypot(q.x - path[0][0], q.z - path[0][1]) < 30)); for (const d of near) d.walls({ add: (_o: unknown, ...w: number[]) => { fences.push(w); } } as never, undefined, () => 80);
    let y = deckHeight(path[0][0], path[0][1], from.includes('Linderud') ? 142.9 : from.includes('Lambertseter') ? (from.includes('path') ? 158.5 : 156.4) : from.includes('Bøler') ? (from.includes('floor') ? 157.2 : 152.2) : ({ 4759: 88.3, 4712: 136.4, 4726: 137, 4310: 125.6, 6283.9: 153.9, 6270.2: 153.5, 5700.2: 150.6, 5662.8: 150.6 } as Record<number, number>)[path[0][0]] ?? 90.3)!;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [bx, bz] = path[i], side = (px: number, pz: number, qx: number, qz: number, x: number, z: number): number => Math.sign((qx - px) * (z - pz) - (qz - pz) * (x - px));
      for (let t = 0; t <= 1; t += 0.05) { const h = deckHeight(ax + (bx - ax) * t, az + (bz - az) * t, y + 0.3); expect(h, `${(ax + (bx - ax) * t).toFixed(1)}, ${(az + (bz - az) * t).toFixed(1)}`).toBeDefined(); expect(Math.abs(h! - y)).toBeLessThan(0.45); y = h!; }
      for (const [x0, z0, x1, z1, low, high] of fences) if (low < y + 1 && high > y + 0.5) expect(side(ax, az, bx, bz, x0, z0) * side(ax, az, bx, bz, x1, z1) < 0 && side(x0, z0, x1, z1, ax, az) * side(x0, z0, x1, z1, bx, bz) < 0, `a fence at ${x0.toFixed(1)}, ${z0.toFixed(1)}`).toBe(false);
    }
  });
});

describe.skipIf(!existsSync('public/map/network.json'))('on the map', () => {
  const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData, size = net.chunkSize;
  const rails = net.edges.flatMap((e) => Array.from({ length: e.p.length / 2 }, (_, i) => ({ x: e.p[i * 2], z: e.p[i * 2 + 1], y: e.y[i] })));
  it('no house of the map stands where these do', () => {
    const taken = new Set<string>();
    const near = new Set(SITES.flatMap((s) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => `${Math.floor(s.x / size) + i}_${Math.floor(s.z / size) + j}`))));
    for (const f of readdirSync('public/map/chunks').filter((n) => near.has(n.replace('.json', '')))) {
      const c = JSON.parse(readFileSync(`public/map/chunks/${f}`, 'utf8')) as ChunkData, [i, j] = f.replace('.json', '').split('_').map(Number);
      const houses = [...c.buildings.map((b) => b.p), ...plainOf(c, i * size, j * size).buildings.map((b) => b.p)];
      for (const s of SITES) for (const at of s.in) for (const p of houses) if (inside(at[0], at[1], p)) { expect(owned(p), s.id).toBe(true); taken.add(s.id); }
    }
    expect([...taken].sort()).toEqual(['helsfyr-ost', 'helsfyr-vest', 'ryen']); // the map has left out those over the tracks
  });
  it('leaves room for the trains', () => {
    for (const { site, model, id } of models) {
      const g = model.collider().attributes.position, at = rails.filter((r) => Math.hypot(r.x - site.x, r.z - site.z) < 60); if (!at.length) continue;
      for (let i = 0; i < g.count; i++) { const [x, z] = onMap(site, g.getX(i), -g.getZ(i)); for (const r of at) if (Math.hypot(r.x - x, r.z - z) < 1.75) expect(g.getY(i), `${id} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThan(r.y + 4); }
    }
  });
  it('the platforms have their own roofs', () => {
    for (const p of layout(net)) for (const i of p.items) if (i.kind === 'shelter' && p.metro) { if (VEE.has(p.site.name)) expect(i.style).toBe('vee'); if (BLUE.has(p.site.name)) expect(i.style).toBe('blue'); }
  });
  it('the lamps with two arms stand at stations there are, and hang over the platform, not over the track', () => {
    const met = new Set<string>();
    for (const p of layout(net)) if (p.metro && ARMS.has(p.site.name)) for (const i of p.items) if (i.kind === 'lamp') {
      met.add(p.site.name); const near = p.runs.flat().reduce((a, b) => (Math.abs(b.q - i.q) < Math.abs(a.q - i.q) ? b : a));
      expect(i.r - reach(p, i) - 0.31, p.site.name).toBeGreaterThan(near.e);
    }
    expect([...met].sort()).toEqual([...ARMS].sort());
  });
  it('nothing on a platform stands in the stairs up from it, and each still has its board, its names and its lamps (at Mortensrud those are the model\'s)', () => {
    const inside: string[] = [], flights = FLIGHTS.map((p) => STAIR_DECKS.find((d) => d.plan === p)!), names = new Set(['Brynseng', 'Manglerud', 'Mortensrud', 'Oppsal', 'Bøler', 'Ryen', 'Linderud', 'Lambertseter']);
    for (const p of layout(net)) if (p.metro && names.has(p.site.name)) {
      for (const i of p.items) if (i.kind !== 'marker' && i.kind !== 'shelter') for (const d of flights) { const q = d.find(i.x + i.nx * i.r, i.z + i.nz * i.r, 0.2); if (q && q.y > i.y - 0.3 && q.y - d.thick < i.y + 2.2) inside.push(`${i.kind} in ${d.plan.name}`); }
      for (const kind of ['column', 'name', 'lamp'] as const) if (kind === 'column' || p.site.name !== 'Mortensrud') expect(p.items.some((i) => i.kind === kind), `${p.site.name}: ${kind}`).toBe(true);
    }
    expect(inside).toEqual([]);
  });
});

describe('the land by the stairs and ramps', () => {
  const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData, size = net.chunkSize, stops = layout(net).filter((p) => p.metro);
  it('lies under them all the way, and close under their lower ends', async () => {
    const real = globalThis.fetch, terrain = new Terrain(net, ''), cutting = new Cutting(net), bank = new Bank(net), near = new Set<string>();
    for (const p of FLIGHTS) for (const [x, z] of p.line) for (const a of [-20, 20]) for (const b of [-20, 20]) near.add(`${Math.floor((x + a) / size)}_${Math.floor((z + b) / size)}`);
    globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
    try { for (const k of near) if (net.chunks.includes(k)) await terrain.load(k); } finally { globalThis.fetch = real; }
    digging((x, z) => cutting.floor(x, z) ?? bank.floor(x, z), (x, z) => cutting.under(x, z));
    const over: string[] = [], high: string[] = [];
    try {
      for (const p of FLIGHTS) {
        const d = STAIR_DECKS.find((q) => q.plan === p)!, up = (s: number, o: number): number => { const q = d.at(s), w = o * (o < 0 ? q.l : q.r), x = q.x - q.dz * w, z = q.z + q.dx * w; return land(x, z, terrain.drawn(x, z) ?? 0) - q.y; };
        for (let s = 0.3; s < d.length; s += 0.5) for (const o of [-0.8, -0.4, 0, 0.4, 0.8]) { const y = up(s, o); if (y > (Math.abs(o) > 0.5 ? 0.35 : 0.15)) over.push(`${p.name}: ${y.toFixed(2)} m over it ${s.toFixed(1)} m along, ${o} to the side`); }
        // The lower end: on the land, or on the floor of a platform, which lies on top of that.
        if (!/^(Stairs|The ramp)/.test(p.name)) continue;
        const foot = p.line[0][2] <= p.line.at(-1)![2] ? 0.3 : d.length - 0.3, q = d.at(foot), floors = stops.flatMap((t) => t.runs.flat()).filter((r) => { const a = (q.x - r.x) * r.nx + (q.z - r.z) * r.nz, b = Math.hypot(q.x - r.x, q.z - r.z); return b < 12 && a > r.e && a < r.w + 1.5 && b * b - a * a < 4; }).map((r) => r.y + r.h - q.y);
        const step = Math.max(...[-0.4, 0, 0.4].map((o) => up(foot, o)), ...floors); if (step < -0.6) high.push(`${p.name}: ${step.toFixed(2)}`);
      }
    } finally { digging(() => undefined); }
    expect(over).toEqual([]); expect(high).toEqual([]);
  }, 60_000);
});
