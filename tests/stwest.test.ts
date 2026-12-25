import { existsSync, readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { owned } from '../src/world/areas/own';
import { LAYERS, merged, type Model } from '../src/world/areas/stortorvet/kit';
import { MODELS } from '../src/world/areas/stwest';
import { crossing, hill, valley } from '../src/world/areas/stwest/frognerseteren';
import { PARTS, stationHouse, terrace } from '../src/world/areas/stwest/holmenkollen';
import { CROSSING, HILL, SITES, STATION_HOUSE, TERRACE, TORVET, VALLEY, VINDEREN, VOKSENKOLLEN, YARD, STEPS, WELL, edgeAt, floorAt, floors, inFrame, onMap, rising, turnOf, wellAt, type Site } from '../src/world/areas/stwest/plan';
import { backs } from '../src/world/areas/stwest/platform';
import { UNDER_PLACES } from '../src/world/metro/bridges/crossings';
import { built, land } from '../src/world/land';
import { Terrain } from '../src/world/terrain';
import { lay, stepped } from '../src/world/steps';
import { EIKSMARKA, FAR, GATES, OUTER, SINK, cuttingFloors, spots, walled, type Spot } from '../src/world/areas/stwest/cutting';
import { cutting } from '../src/world/areas/stwest/eiksmarka';
import { vinderentorvet } from '../src/world/areas/stwest/torvet';
import { vinderen } from '../src/world/areas/stwest/vinderen';
import { voksenkollen } from '../src/world/areas/stwest/voksenkollen';
import { inside } from '../src/world/index2d';
import { drawn, terrain } from './drawn';
import { layout, type Platform } from '../src/world/stops/layout';
import { onto } from '../src/world/stops/station';

const box = (m: Model): THREE.Box3 => LAYERS.reduce((b, skin) => { const g = merged([{ model: m, x: 0, z: 0, turn: 0 }], skin); if (g) { g.computeBoundingBox(); b.union(g.boundingBox!); } return b; }, new THREE.Box3());
/** Heights above the sea from the laser survey: the highest there is, to a metre or so for chimneys. */
const HOUSES: [Site, () => Model, number][] = [[VINDEREN, vinderen, 99.7], [TORVET, vinderentorvet, 106.2], [TERRACE, terrace, 297], [STATION_HOUSE, stationHouse, 291.7], [VOKSENKOLLEN, voksenkollen, 470.2], [VALLEY, valley, 472.6], [HILL, hill, 473], [CROSSING, crossing, 472.6]];

/** How many triangles a model is drawn with. */
const tris = (m: Model): number => LAYERS.reduce((n, skin) => n + (merged([{ model: m, x: 0, z: 0, turn: 0 }], skin)?.index!.count ?? 0) / 3, 0);

describe.each(HOUSES)('$id', (site, make, top) => {
  const m = make();
  it('is as high as the laser saw it', () => { expect(Math.abs(box(m).max.y - top)).toBeLessThan(0.9); });
  it('has sound corners, and not too many', () => {
    let n = 0;
    for (const skin of LAYERS) { const g = merged([{ model: m, x: 0, z: 0, turn: 0 }], skin); if (!g) continue; n += g.index!.count / 3; for (const key of ['position', 'normal', 'uv', 'color']) expect([...g.attributes[key].array].every(Number.isFinite), `${skin} ${key}`).toBe(true); }
    expect(n).toBeGreaterThan(150); expect(n).toBeLessThan(site === TERRACE ? 14_000 : 4_000);
  });
  it('is one of those the area makes, and its frame lies as on the map', () => {
    expect(MODELS[site.id]).toBe(make); expect(Math.hypot(site.ux, site.uz)).toBeCloseTo(1, 2);
    const v = new THREE.Vector3(7, 0, -4).applyMatrix4(new THREE.Matrix4().makeRotationY(turnOf(site)).setPosition(site.x, 0, site.z)), [x, z] = onMap(site, 7, 4), back = inFrame(site, x, z);
    expect(Math.hypot(v.x - x, v.z - z)).toBeLessThan(0.05); expect(back[0]).toBeCloseTo(7, 1); expect(back[1]).toBeCloseTo(4, 1);
  });
});

it('the terrace has five parts, each with its frame above its boxes, and deep gaps between', () => {
  expect(PARTS).toHaveLength(5); PARTS.forEach((p, i) => { expect(p.high).toBeGreaterThan(p.low + 2); expect(p.u1 - p.u0).toBeGreaterThan(12); if (i) expect(p.u0 - PARTS[i - 1].u1).toBeGreaterThan(4); });
});

describe.skipIf(!existsSync('public/map/network.json'))('on the map', () => {
  const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData, size = net.chunkSize;
  const near = new Set(SITES.flatMap((s) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => `${Math.floor(s.in[0] / size) + a}_${Math.floor(s.in[1] / size) + b}.json`))));
  const houses = readdirSync('public/map/chunks').filter((f) => near.has(f)).flatMap((f) => (JSON.parse(readFileSync(`public/map/chunks/${f}`, 'utf8')) as ChunkData).buildings);
  it.each(SITES.map((s) => [s.id, s] as const))('%s takes the place of one plain house, and covers it', (_, s) => {
    const at = houses.filter((h) => inside(...s.in, h.p)); expect(at).toHaveLength(1); expect(owned(at[0].p)).toBe(true);
    const b = box(MODELS[s.id]()), p = at[0].p;
    for (let i = 0; i < p.length; i += 2) { const [u, v] = inFrame(s, p[i], p[i + 1]); expect(u).toBeGreaterThan(b.min.x - 1); expect(u).toBeLessThan(b.max.x + 3.5); expect(v).toBeGreaterThan(-b.max.z - 1); expect(v).toBeLessThan(-b.min.z + 1); }
  });
  it('takes no other house away', () => { for (const s of SITES) expect(houses.filter((h) => inside(...s.in, h.p))).toHaveLength(1); });

  const all = layout(net).filter((p) => p.metro), named = (n: string): Platform[] => all.filter((p) => p.site.name === n);
  it('nothing hangs in over the tracks', () => {
    // Every corner lower than a train is outside the edge of the platform beside it, or beyond its ends.
    for (const [name, sites] of [['Holmenkollen', [TERRACE, STATION_HOUSE]], ['Frognerseteren', [VALLEY, HILL, CROSSING]], ['Vinderen', [VINDEREN, TORVET]]] as const) for (const s of sites) for (const skin of LAYERS) {
      const g = merged([{ model: MODELS[s.id](), x: 0, z: 0, turn: 0 }], skin), a = g?.attributes.position; if (!a) continue;
      for (let i = 0; i < a.count; i += 3) { const [x, z] = onMap(s, a.getX(i), -a.getZ(i)); for (const p of named(name)) { const o = onto(p, x, z); if (o.past || a.getY(i) > o.s.y + 4.2 || a.getY(i) < o.s.y - 0.5) continue; expect(Math.abs(o.r), `${s.id} ${skin} q ${o.q.toFixed(1)}`).toBeGreaterThan(o.s.e - 0.1); } }
    }
  });
  it('the yard at Holmenkollen begins where the platform ends, at its height', () => {
    const p = named('Holmenkollen').find((q) => q.runs[0][0].nz < 0)!;
    for (let u = 8; u < YARD; u += 6) { const o = onto(p, ...onMap(TERRACE, u, edgeAt(u))); expect(Math.abs(o.r - o.s.w), `u ${u}`).toBeLessThan(0.5); expect(Math.abs(floorAt(u) - o.s.y - o.s.h), `u ${u}`).toBeLessThan(0.12); }
  });
  it('one can walk off the platforms into the yards without a drop', () => {
    const { landings, flights } = floors(), level = (x: number, z: number): number | undefined => landings.filter((l) => inside(x, z, [...l.p])).map((l) => l.y)[0];
    for (const [name, s, spots] of [['Holmenkollen', TERRACE, [10, 30, 50, 70, 85].map((u): [number, number] => [u, edgeAt(u) + 0.25])], ['Frognerseteren', VALLEY, [[0, 0.6], [6, 0.8]]], ['Frognerseteren', CROSSING, [[5, 3]]]] as const) for (const [u, v] of spots) {
      const [x, z] = onMap(s, u, v), y = level(x, z), o = named(name).map((p) => onto(p, x, z)).sort((a, b) => Math.abs(a.r) - Math.abs(b.r))[0]; expect(y, `${s.id} ${u}`).toBeDefined(); expect(Math.abs(y! - o.s.y - o.s.h), `${s.id} ${u}`).toBeLessThan(0.2);
    }
    expect(flights[0].y1).toBeGreaterThan(flights[0].y0); expect(rising(0) - 468.65).toBeLessThan(0.1);
  });
  it('one comes up from the footway under the line by the stairs, into the yard', () => {
    const { landings, flights } = floors(); lay(flights, landings);
    const { cut } = UNDER_PLACES.find((p) => p.under.id === 218301445)!, mouth = cut.plan.covered[0][1], at = (s: number): number => { const q = cut.deck.at(s); return Math.max(q.y, stepped(q.x, q.z) ?? 0); };
    // The tunnel ends before the stairs begin, and nothing of the yard lies over the opening.
    const [u0] = inFrame(TERRACE, cut.deck.at(mouth).x, cut.deck.at(mouth).z); expect(u0).toBeGreaterThan(38); expect(u0).toBeLessThan(STEPS[0][0] + 0.5);
    let last = at(mouth + 0.3); expect(last - cut.deck.at(mouth).y).toBeLessThan(0.2);
    for (let s = mouth + 0.3; s < cut.deck.length - 0.05; s += 0.05) { const y = at(s); expect(y - last, `${s.toFixed(1)} m along`).toBeLessThan(0.18); expect(y - last, `${s.toFixed(1)} m along`).toBeGreaterThan(-0.05); last = y; }
    // Nobody falls in: whoever walks at it from the platform, the terrace or over the mouth meets a railing.
    const solid = terrace().solid, lines: number[][] = []; // upright triangles seen from above, at the height of a knee
    for (let k = 0; k < solid.length; k += 9) { const c = [0, 3, 6].map((o) => [solid[k + o], solid[k + o + 1], -solid[k + o + 2]]), knee = floorAt(c[0][0]) + 0.5; if (Math.min(...c.map((q) => q[1])) < knee && Math.max(...c.map((q) => q[1])) > knee) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) lines.push([c[a][0], c[a][2], c[b][0], c[b][2]]); }
    const side = (a: number, b: number, c: number, d: number, u: number, v: number): number => Math.sign((c - a) * (v - b) - (d - b) * (u - a)), hit = (a: number, b: number, c: number, d: number): boolean => lines.some(([e, f, g, h]) => side(a, b, c, d, e, f) !== side(a, b, c, d, g, h) && side(e, f, g, h, a, b) !== side(e, f, g, h, c, d));
    for (let u = WELL.from + 0.3; u < WELL.to - 0.3; u += 0.5) { expect(hit(u, edgeAt(u) - 0.6, u, edgeAt(u) + 0.15), `platform ${u.toFixed(1)}`).toBe(true); expect(hit(u, wellAt(u) + 0.5, u, wellAt(u)), `terrace ${u.toFixed(1)}`).toBe(true); }
    expect(hit(WELL.from - 0.5, -3, WELL.from + 0.5, -3)).toBe(true);
    const top = cut.deck.at(cut.deck.length), [u] = inFrame(TERRACE, top.x, top.z), [x, z] = onMap(TERRACE, u + 0.6, wellAt(u) - 1.5);
    expect(Math.abs(stepped(x, z)! - last)).toBeLessThan(0.18);
  });
  it('Eiksmarka lies between walls, clear of its platforms, with a ramp from each up to the road', () => {
    const { flights, landings } = cuttingFloors(); lay(flights, landings);
    for (const [k, s] of EIKSMARKA.entries()) {
      const l = spots(k), p = named('Eiksmarka').find((o) => { const { q, r } = onto(o, s.x, s.z); return Math.abs(r) < 1 && q > 5 && q < o.length - 5; })!, way = p.ways!.find((w) => !w.end)!, on = (i: number, d: number): [number, number] => onMap(s, ...l[i].at(d));
      // The walls begin where the platform ends, all along it (the last bit of the ramp is past it), and the way in is where the ramp begins.
      for (const [i, a] of l.entries()) { if (a.q > p.length) continue; const o = onto(p, ...on(i, a.back)); expect(Math.abs(o.r - o.s.w), `${s.id} ${a.q}`).toBeLessThan(0.12); expect(Math.abs(o.q - a.q), `${s.id} ${a.q}`).toBeLessThan(0.3); expect(Math.abs(o.s.y + o.s.h - a.floor), `${s.id} ${a.q}`).toBeLessThan(0.05); }
      expect(way.q - way.wide / 2).toBeGreaterThan(GATES[k][0]); expect(way.q + way.wide / 2).toBeLessThan(GATES[k][1]);
      // Up the ramp without a step higher than a kerb's, no steeper than a ramp may be, to the bridge as the map has it.
      const up = l.filter((a) => a.q >= GATES[k][0]); expect(up[0].ramp - up[0].floor).toBeLessThan(0.05);
      for (let i = 1; i < up.length; i++) expect((up[i].ramp - up[i - 1].ramp) / (up[i].q - up[i - 1].q), `${s.id} ${up[i].q}`).toBeLessThan(0.1);
      let last = up[0].ramp;
      for (let i = 1; i < up.length; i++) for (let t = 0.02; t < 1; t += 0.02) { const at = (d: number): [number, number] => { const [a, b] = [up[i - 1].at(d), up[i].at(d)]; return onMap(s, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); }, y = stepped(...at((up[i].back + up[i].outer) / 2))!; expect(Math.abs(y - last), `${s.id} ${up[i].q}`).toBeLessThan(0.1); last = y; }
      expect(Math.abs(last - [139.34, 139.1][k])).toBeLessThan(0.1); expect(FAR).toBeGreaterThan(OUTER + 3);
      // No tree is put in the walls or on the ramp, and the platform is left as it is.
      expect(built(...on(3, (l[3].back + OUTER) / 2))).toBe(true); expect(walled(...on(3, l[3].back - 1))).toBe(false); expect(walled(...on(3, FAR + 2))).toBe(false);
      const n = tris(cutting(k)); expect(n).toBeGreaterThan(300); expect(n).toBeLessThan(6_000);
    }
  });
  it('no land comes up through the ramps at Eiksmarka, nor stands clear of the walls behind them', async () => {
    const real = globalThis.fetch, t = new Terrain(net, ''), key = (x: number, z: number): string => `${Math.floor(x / size)}_${Math.floor(z / size)}`;
    globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
    const wanted = new Set(EIKSMARKA.flatMap((s) => [-size, 0, size].flatMap((a) => [-size, 0, size].map((b) => key(s.x + a, s.z + b))))); for (const k of net.chunks) if (wanted.has(k)) await t.load(k); globalThis.fetch = real;
    for (const [k, s] of EIKSMARKA.entries()) {
      const l = spots(k).filter((a) => a.q >= GATES[k][0]);
      for (let i = 1; i < l.length; i++) for (const e of [0.05, 0.35, 0.65, 0.95]) {
        const at = (d: (a: Spot) => number): number => { const [a, b] = [l[i - 1], l[i]], p = a.at(d(a)), q = b.at(d(b)), [x, z] = onMap(s, p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e); return land(x, z, t.drawn(x, z)!); }, between = (f: (a: Spot) => number): number => f(l[i - 1]) + (f(l[i]) - f(l[i - 1])) * e, where = `${s.id} ${between((a) => a.q).toFixed(1)}`;
        for (const w of [0.05, 0.3, 0.6, 0.97]) expect(at((a) => a.back + 0.05 + (a.outer - a.back - 0.05) * w) - between((a) => a.ramp), where).toBeLessThan(0.06);
        expect(at((a) => a.back - 0.05) - between((a) => a.floor), `${where} on the platform`).toBeLessThan(0); // nor does the dug floor show on the platform's side of the wall
        expect(at(() => FAR + 1.5) - between((a) => a.far - SINK), where).toBeGreaterThan(-0.12);
      }
    }
  });
  it('no sheet of the ground as drawn lies over the ramps at Eiksmarka', async () => {
    const real = globalThis.fetch, over: string[] = []; let seen = 0;
    globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
    const wanted = new Set(EIKSMARKA.flatMap((s) => [-size, 0, size].flatMap((a) => [-size, 0, size].map((b) => `${Math.floor((s.x + a) / size)}_${Math.floor((s.z + b) / size)}`)))); for (const k of net.chunks) if (wanted.has(k)) await terrain.load(k); globalThis.fetch = real;
    for (const [k, s] of EIKSMARKA.entries()) for (const l = spots(k).filter((a) => a.q >= GATES[k][0]); l.length > 1; l.shift()) for (const e of [0.05, 0.35, 0.65, 0.95]) for (const w of [0.05, 0.3, 0.6, 0.97]) {
      const [a, b] = l, mix = (p: number, q: number): number => p + (q - p) * e, out = (c: Spot): [number, number] => c.at(c.back + 0.05 + (c.outer - c.back - 0.05) * w), p = out(a), q = out(b);
      const y = drawn(...onMap(s, mix(p[0], q[0]), mix(p[1], q[1]))); if (y === undefined) continue;
      seen++; const by = y - mix(a.ramp, b.ramp); if (by > 0.03) over.push(`${s.id} ${mix(a.q, b.q).toFixed(1)}, ${w} out: ${by.toFixed(2)} m over it`);
    }
    expect(seen).toBeGreaterThan(200); expect(over).toEqual([]);
  });
  it('Holmenkollen has its roof of glass on the outer platform alone, and Frognerseteren none but its own', () => {
    const roofs = (p: Platform): string[] => p.items.filter((i) => i.kind === 'shelter').map((i) => i.style!), [a, b] = named('Holmenkollen').sort((p, q) => p.runs[0][0].nz - q.runs[0][0].nz);
    expect(roofs(a)).toEqual([]); expect(roofs(b)).toEqual(['wing', 'wing', 'wing']); expect(named('Frognerseteren').flatMap(roofs)).toEqual(['own']);
  });
  it('Blindern has a roof between brick walls on each platform, and Eiksmarka its tilted one', () => {
    const styles = (n: string): (string | undefined)[] => named(n).map((p) => p.items.find((i) => i.kind === 'shelter')?.style);
    expect(styles('Blindern')).toEqual(['brick', 'brick']); expect(styles('Eiksmarka')).toContain('tilt'); expect(styles('Eiksmarka')).not.toContain('glass');
    for (const p of named('Blindern')) { const kind = backs(p)!; expect(new Set([2, p.length - 2].map(kind))).toEqual(new Set(['bars', 'panels'])); }
  });
  it('the other stations with photographs have the roofs that these show', () => {
    const roofs = (n: string): [Platform, Platform['items']][] => named(n).filter((p) => !p.twin).map((p) => [p, p.items.filter((i) => i.kind === 'shelter')]);
    for (const [n, style] of [['Ullevål stadion', 'arch'], ['Kringsjå', 'brick'], ['Sognsvann', 'brick'], ['Hovseter', 'tilt'], ['Østerås', 'tilt'], ['Kolsås', 'lath']] as const) {
      const l = roofs(n); expect(l.flatMap(([, r]) => r).length, n).toBeGreaterThan(0);
      for (const [p, r] of l) for (const i of r) { expect(i.style, n).toBe(style); const s = p.runs.flat().reduce((m, o) => (Math.abs(o.q - i.q) < Math.abs(m.q - i.q) ? o : m)); expect(i.r - i.across / 2 - 0.2, `${n} ${i.q}`).toBeGreaterThan(s.e - 0.02); }
    }
    // Kolsås has its name under the roof on both platforms, as no board stands there.
    for (const [, r] of roofs('Kolsås')) expect(r.filter((i) => Math.floor(i.q / i.along) % 3 === 1).length).toBeGreaterThan(1);
    // One long roof at Østerås and none on the other platform; none at Makrellbekken, which lies under a bridge.
    expect(roofs('Østerås').map(([, r]) => r.length).sort()).toEqual([0, 3]); expect(roofs('Makrellbekken').flatMap(([, r]) => r)).toEqual([]);
    for (const [n, kinds] of [['Makrellbekken', ['ribs']], ['Ullevål stadion', ['cast', 'railed']], ['Hovseter', ['fence', 'lined', 'low']], ['Kringsjå', ['bars', 'none']], ['Sognsvann', ['bars', 'none']]] as const) expect([...new Set(named(n).flatMap((p) => Array.from({ length: 99 }, (_, k) => backs(p)!((p.length * k) / 99))))].sort(), n).toEqual(kinds);
    // Five vaults on the platform towards the stadium and two on the other, over as much of Kolsås as before.
    expect(roofs('Ullevål stadion').map(([, r]) => r.length).sort()).toEqual([2, 5]); for (const [p, r] of roofs('Kolsås')) expect(r.reduce((t, i) => t + i.along, 0)).toBeGreaterThan(p.length * 0.9);
  });
  it('walls and slats leave the ways in open, and other stations keep their fences', () => {
    for (const p of [...named('Holmenkollen'), ...named('Frognerseteren')]) expect(backs(p)).toBeDefined();
    for (const n of ['Slemdal', 'Berg', 'Voksenkollen']) for (const p of named(n)) expect(backs(p)).toBeUndefined();
  });
});
