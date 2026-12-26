/**
 * All tunnels of the metro and the trams, from inside: nothing stands in the room a train needs, all along every track, and no one sees out
 * through a gap in a wall or a roof, from the driver's seat, the camera behind the train or the windows. It looks at the triangles that are
 * really drawn: the tubes of tracks.ts with their lamps and signs, the stations' own halls (areas/undergrounds), the platforms, the
 * station at Majorstuen with Majorstuhuset over it, the metro's structures, the trams' tunnels with models of their own, and the houses over them.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ChunkData, EdgeData, NetworkData } from '../src/map';
import { Works as Kit } from '../src/world/areas/karljohan/kit';
import { corners } from '../src/world/areas/karljohansgate/houses';
import { rear } from '../src/world/areas/majorstuen/houses';
import { FRAME, Yard, roofs, walls } from '../src/world/areas/majorstuen/station';
import { RING3, TRAM as SINSEN } from '../src/world/areas/sinsen/cuts';
import { inBox as sinsen } from '../src/world/areas/sinsen/land';
import { METRO as STORO, SIDING } from '../src/world/areas/storo/cuts';
import { storogarden, type Signs } from '../src/world/areas/storo/buildings';
import { DRESSED } from '../src/world/areas/undergrounds/dressed';
import { MATERIALS, rooms } from '../src/world/areas/undergrounds/parts';
import { majorstuhuset } from '../src/world/areas/vestbanen/majorstuen';
import { matrix } from '../src/world/areas/vestbanen/model';
import { owned } from '../src/world/areas/own';
import { buildings } from '../src/world/buildings';
import { cutting } from '../src/world/cuts/model';
import { Works } from '../src/world/decks/model';
import { Index2d } from '../src/world/index2d';
import { digging, land } from '../src/world/land';
import { Mesher } from '../src/world/mesh';
import { MetroStructures } from '../src/world/metro/structures';
import { layout } from '../src/world/stops/layout';
import { JAR_CUT, lidded } from '../src/world/structures/west/land';
import { Terrain } from '../src/world/terrain';
import { CONCRETE, EARTH, Tracks, TURF } from '../src/world/tracks';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const size = net.chunkSize, known = new Set(net.chunks);
/** What passes, as heights over the rails and half the width there: an MX3000 and an SL18, as in portals.test.ts. */
const METRO = [[0.4, 1.2], [0.8, 1.2], [1.25, 1.5], [2.2, 1.5], [3.0, 1.5], [3.4, 1.1], [3.7, 0.9]] as const;
const TRAM = [[0.4, 1.25], [1.2, 1.25], [2.2, 1.25], [3.0, 1.25], [3.6, 0.9]] as const;

/** Everything drawn, as triangles: nine numbers each in `pos`; what it is in `kind`, with whether it is seen from both sides, lies in the lamps' light only, or is the outside of a tube. */
const pos: number[] = [], kind: number[] = [], names: string[] = [], TUBE = 'the tube', INNER = 1, OUTER = 2, TWO = 4, HOUSE = 8, SHIFT = 16;
const C = 10, key = (i: number, j: number): number => (i + 5000) * 100000 + (j + 5000), cells = new Map<number, number[]>();
let P: Float32Array;
function put(name: string, p: ArrayLike<number>, idx: ArrayLike<number> | null | undefined, x0: number, z0: number, two: boolean, col?: ArrayLike<number>, m?: THREE.Matrix4, more = 0): void {
  let tag = names.indexOf(name); if (tag < 0) tag = names.push(name) - 1;
  const n = idx ? idx.length : p.length / 3, v = new THREE.Vector3();
  for (let i = 0; i + 2 < n; i += 3) {
    for (let c = 0; c < 3; c++) { const k = idx ? idx[i + c] : i + c; v.set(p[k * 3] + x0, p[k * 3 + 1], p[k * 3 + 2] + z0); if (m) v.applyMatrix4(m); pos.push(v.x, v.y, v.z); }
    const k = (idx ? idx[i] : i) * 4, inner = !!col && col[k + 3] === 0, outer = !!col && !inner && [EARTH, TURF, CONCRETE].some((q) => q.every((c, j) => col[k + j] === c));
    kind.push(tag * SHIFT + (inner ? INNER : 0) + (outer ? OUTER : 0) + (two ? TWO : 0) + more);
  }
}

interface At { x: number; y: number; z: number; dx: number; dz: number }
const at = (e: EdgeData, k: number): At => { const a = Math.max(0, k - 1) * 2, b = Math.min(e.y.length - 1, k + 1) * 2, dx = e.p[b] - e.p[a], dz = e.p[b + 1] - e.p[a + 1], l = Math.hypot(dx, dz) || 1; return { x: e.p[k * 2], y: e.y[k], z: e.p[k * 2 + 1], dx: dx / l, dz: dz / l }; };

/**
 * Where the map lays a track in the open over a tunnel with less than the 5 m between their rails that a lid needs, or right through it: no
 * drawing can close a tube there. There should be none, and the first test names every one. The others look at nothing within 100 m of
 * one, so that a single fault in the heights is not told as many.
 */
const AWAY = 100, crossings: { x: number; z: number; up: number }[] = [];
{
  const squares = new Map<number, [EdgeData, number][]>();
  for (const e of net.edges) if (e.tunnel) e.y.forEach((_, k) => { const q = key(Math.floor(e.p[k * 2] / C), Math.floor(e.p[k * 2 + 1] / C)), l = squares.get(q); if (l) l.push([e, k]); else squares.set(q, [[e, k]]); });
  net.edges.forEach((e, i) => { if (!e.tunnel) e.y.forEach((y, k) => {
    const x = e.p[k * 2], z = e.p[k * 2 + 1];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [f, m] of squares.get(key(Math.floor(x / C) + a, Math.floor(z / C) + b)) ?? []) {
      const up = y - f.y[m], last = f.y.length - 1; if (up < -1 || up > 5 || Math.hypot(f.p[m * 2] - x, f.p[m * 2 + 1] - z) > 1.3) continue;
      if ((m < 6 && f.next.a.some((l) => l.edge === i)) || (m > last - 6 && f.next.b.some((l) => l.edge === i)) || !m || m === last) continue; // it is the way out
      if (!crossings.some((c) => Math.hypot(c.x - x, c.z - z) < AWAY)) crossings.push({ x, z, up });
    }
  }); });
}
const wrong = (x: number, z: number): boolean => crossings.some((c) => Math.hypot(c.x - x, c.z - z) < AWAY);

beforeAll(async () => {
  const terrain = new Terrain(net, ''), tracks = new Tracks(net), keys = new Set<string>(), real = globalThis.fetch;
  for (const e of net.edges) if (e.tunnel) for (let k = 0; k < e.y.length; k++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = `${Math.floor(e.p[k * 2] / size) + a}_${Math.floor(e.p[k * 2 + 1] / size) + b}`; if (known.has(q)) keys.add(q); }
  globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
  try { for (const k of keys) await terrain.load(k); } finally { globalThis.fetch = real; }
  digging((x, z) => tracks.cutting.floor(x, z));
  const height = (x: number, z: number): number => land(x, z, terrain.drawn(x, z) ?? 0);
  const plans = new Map<string, Index2d>(), data = (terrain as unknown as { cells: Map<string, { data: ConstructorParameters<typeof Index2d>[0] }> }).cells;
  const plan = (x: number, z: number): Index2d => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; let i = plans.get(k); if (!i) plans.set(k, i = new Index2d(data.get(k)?.data as ConstructorParameters<typeof Index2d>[0])); return i; };
  const near = { road: (x: number, z: number) => plan(x, z).road(x, z), building: (x: number, z: number, least = 0) => plan(x, z).building(x, z, least), height };
  for (const k of keys) if (tracks.runs.has(k)) {
    const [i, j] = k.split('_').map(Number), t = tracks.build(k, i * size, j * size, near);
    for (const [name, p] of [[TUBE, t.props], ['a lamp', t.lights], ['a sign', t.signs]] as const) if (p) put(name, p.pos, p.idx, i * size, j * size, false, name === TUBE ? p.col : undefined);
  }
  for (const d of DRESSED) { const kit = rooms(0, 0); d.draw(net, kit); for (const m of MATERIALS) { const p = kit[m].part(); if (p) put(`the hall of ${d.station}`, p.pos, p.idx, 0, 0, true); } }
  for (const p of layout(net)) if (p.metro) for (const run of p.runs) for (let i = 0; i < run.length; i++) {
    const c = (s: (typeof run)[number], o: number, up: number): number[] => [s.x + s.nx * o, s.y + up, s.z + s.nz * o], a = run[Math.max(0, i - 1)], b = run[i];
    if (!i || i === run.length - 1) { const [q, r, s, t] = [c(b, b.e, -0.5), c(b, b.w, -0.5), c(b, b.w, b.h), c(b, b.e, b.h)]; put('a platform', [...q, ...r, ...s, ...q, ...s, ...t], undefined, 0, 0, true); }
    for (const [q, r, s, t] of [[c(a, a.e, a.h), c(a, a.w, a.h), c(b, b.w, b.h), c(b, b.e, b.h)], [c(a, a.e, a.h), c(b, b.e, b.h), c(b, b.e, -0.4), c(a, a.e, -0.4)]]) put('a platform', [...q, ...r, ...s, ...q, ...s, ...t], undefined, 0, 0, true);
  }
  // The station at Majorstuen, and Majorstuhuset with its fronts.
  const yard = new Yard(height), house = new Kit(), turn = new THREE.Matrix4().makeRotationY(FRAME.turn).setPosition(FRAME.x, 0, FRAME.z), place = (id: string) => net.landmarks!.find((l) => l.id === id)!;
  walls(yard); roofs(yard, false); rear(house, corners(place('mj-108955994').p), height); const front = majorstuhuset(place('majorstuhuset'));
  for (const [name, b, m] of [['the station at Majorstuen', yard, turn], ['Majorstuhuset', house, undefined], ['the fronts of Majorstuhuset', front.kit, matrix(front)]] as [string, Pick<Kit, 'has' | 'geometry'>, THREE.Matrix4?][])
    for (const layer of ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'] as const) if (b.has(layer)) { const g = b.geometry(layer); put(name, g.attributes.position.array, g.index?.array, 0, 0, true, undefined, m); }
  const works = (name: string, w: Works, inner: Mesher): void => { for (const m of [w.stone, w.road, w.steel, w.paint, inner]) { const p = m.part(); if (p) put(name, p.pos, p.idx, w.x0, w.z0, true); } };
  const sites = (new MetroStructures(net) as unknown as { sites: { x: number; z: number; r: number; draw(to: Works, ground: typeof height, inner: Mesher): void }[] }).sites;
  for (const s of sites) if (net.edges.some((e) => e.tunnel && e.third && e.y.some((_, k) => k % 5 === 0 && Math.hypot(e.p[k * 2] - s.x, e.p[k * 2 + 1] - s.z) < s.r + 40))) { const to = new Works(Math.round(s.x), Math.round(s.z)), inner = new Mesher(to.x0, to.z0); s.draw(to, height, inner); works(`the structure at ${s.x.toFixed()}, ${s.z.toFixed()}`, to, inner); }
  for (const c of [JAR_CUT, SINSEN, RING3, STORO, SIDING]) { const w = new Works(0, 0), inner = new Mesher(0, 0), g = cutting(w, inner, c); while (!g.next().done); works(`"${c.plan.name}"`, w, inner); }

  // The houses over the tunnels, with their plinths and cellars.
  const sunk = (name: string, p: ReturnType<Mesher['part']>, x: number, z: number): void => { if (p) put(name, p.pos, p.idx, x, z, false, undefined, undefined, HOUSE); };
  for (const k of keys) if (tracks.runs.has(k)) { const [i, j] = k.split('_').map(Number); for (const p of buildings((data.get(k)?.data as unknown as ChunkData).buildings.filter((b) => !owned(b.p)), i * size, j * size, size, height, () => true, undefined, undefined, tracks.tunnelled(k, height))) sunk('a house', p, i * size, j * size); }
  { const set = { wall: new Mesher(2790, -3000), glass: new Mesher(2790, -3000), signs: { along: () => undefined } as unknown as Signs }; for (const _ of storogarden(set)); sunk('Storogården', set.wall.part(), 2790, -3000); sunk('Storogården', set.glass.part(), 2790, -3000); }

  // By squares of 10 m, those within 20 m of a tunnel and near its height.
  P = Float32Array.from(pos); pos.length = 0;
  const close = new Map<number, [number, number]>();
  for (const e of net.edges) if (e.tunnel) for (let k = 0; k < e.y.length; k++) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const q = key(Math.floor(e.p[k * 2] / C) + a, Math.floor(e.p[k * 2 + 1] / C) + b), v = close.get(q); if (!v) close.set(q, [e.y[k], e.y[k]]); else { v[0] = Math.min(v[0], e.y[k]); v[1] = Math.max(v[1], e.y[k]); } }
  for (let t = 0; t < kind.length; t++) {
    const o = t * 9, lo = (c: number) => Math.min(P[o + c], P[o + 3 + c], P[o + 6 + c]), hi = (c: number) => Math.max(P[o + c], P[o + 3 + c], P[o + 6 + c]);
    for (let i = Math.floor(lo(0) / C); i <= Math.floor(hi(0) / C); i++) for (let j = Math.floor(lo(2) / C); j <= Math.floor(hi(2) / C); j++) { const q = key(i, j), v = close.get(q); if (!v || hi(1) < v[0] - 3 || lo(1) > v[1] + 14) continue; const l = cells.get(q); if (l) l.push(t); else cells.set(q, [t]); }
  }
}, 1_200_000);

/** How far along a ray it meets triangle t, or -1; `front` tells whether it comes from the side the triangle is seen from. */
let front = false;
function meet(t: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number {
  const o = t * 9, ax = P[o], ay = P[o + 1], az = P[o + 2], ex = P[o + 3] - ax, ey = P[o + 4] - ay, ez = P[o + 5] - az, fx = P[o + 6] - ax, fy = P[o + 7] - ay, fz = P[o + 8] - az;
  const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (det < 1e-9 && det > -1e-9) return -1;
  const inv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * inv; if (u < -1e-5 || u > 1.00001) return -1;
  const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < -1e-5 || u + v > 1.00001) return -1;
  front = det > 0; return (fx * qx + fy * qy + fz * qz) * inv;
}
const hit = { t: 0, tri: -1, /** How far off the back of a tube's wall is that one looks through before that, if any. */ back: Infinity };
let stamp: Int32Array | undefined, mark = 0, /** Whether a ray stops at houses too. They must not hide a hole, so it mostly does not. */ houses = false;
function cast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, most: number): void {
  stamp ??= new Int32Array(kind.length); mark++; hit.t = most; hit.tri = -1; hit.back = Infinity;
  let i = Math.floor(ox / C), j = Math.floor(oz / C), t = 0, tx = ((dx > 0 ? i + 1 : i) * C - ox) / dx, tz = ((dz > 0 ? j + 1 : j) * C - oz) / dz;
  while (t < hit.t) {
    for (const k of cells.get(key(i, j)) ?? []) {
      if (stamp[k] === mark) continue; stamp[k] = mark; if (kind[k] & HOUSE && !houses) continue;
      const w = meet(k, ox, oy, oz, dx, dy, dz); if (w < 1e-4 || w > hit.t) continue;
      if (front || kind[k] & TWO) { hit.t = w; hit.tri = k; } else if (kind[k] & INNER) hit.back = Math.min(hit.back, w);
    }
    if (tx < tz) { t = tx; tx += Math.abs(C / dx); i += dx > 0 ? 1 : -1; } else { t = tz; tz += Math.abs(C / dz); j += dz > 0 ? 1 : -1; }
  }
}

describe('the tunnels', () => {
  it('are crossed by tracks in the open at a height that leaves room for a roof', () => {
    expect(crossings.map((c) => `${c.x.toFixed()}, ${c.z.toFixed()}: ${c.up.toFixed(1)} m`)).toEqual([]);
  });

  it('leave room for a train: nothing drawn stands in its way on any track through or over them', () => {
    const found = new Map<string, string>();
    net.edges.forEach((e, edge) => {
      if (!e.tunnel && !e.third) return;
      const n = e.y.length - 1, shape = e.third ? METRO : TRAM;
      for (let k = 1; k <= n; k++) {
        const x0 = e.p[k * 2 - 2], z0 = e.p[k * 2 - 1], x1 = e.p[k * 2], z1 = e.p[k * 2 + 1], squares = new Set([key(Math.floor(x0 / C), Math.floor(z0 / C)), key(Math.floor(x1 / C), Math.floor(z1 / C))]);
        if (![...squares].some((q) => cells.has(q)) || wrong(x1, z1) || (k === 1 && !e.next.a.length) || (k === n && !e.next.b.length)) continue; // a wall closes a tunnel where its track ends
        const l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / l, nz = (x1 - x0) / l;
        for (const q of squares) for (const t of cells.get(q) ?? []) {
          const o = t * 9; if (Math.max(P[o + 1], P[o + 4], P[o + 7]) < Math.min(e.y[k - 1], e.y[k]) + 0.4 || Math.min(P[o + 1], P[o + 4], P[o + 7]) > Math.max(e.y[k - 1], e.y[k]) + 3.7) continue;
          for (const [up, half] of shape) for (const c of [-half, -half / 2, 0, half / 2, half]) {
            const w = meet(t, x0 + nx * c, e.y[k - 1] + up, z0 + nz * c, x1 - x0, e.y[k] - e.y[k - 1], z1 - z0); if (w < 0 || w > 1) continue;
            const what = names[kind[t] >> 4]; if (!found.has(`${edge} ${what}`)) found.set(`${edge} ${what}`, `${what} on edge ${edge} at ${x1.toFixed()}, ${z1.toFixed()}, sample ${k} of ${n}: ${up} m up, ${c.toFixed(2)} m across`);
          }
        }
      }
    });
    expect([...found.values()]).toEqual([]);
  }, 900_000);

  it('have no house reaching down into them: none stands between the middle of a track and the wall beside it', () => {
    const found = new Map<string, string>(); let looks = 0; houses = true;
    try {
      net.edges.forEach((e, edge) => {
        if (e.tunnel) for (let k = 1; k < e.y.length - 1; k++) { // at the very ends one may look along the plane of an open mouth
          if (wrong(e.p[k * 2], e.p[k * 2 + 1])) continue;
          const p = at(e, k); cast(p.x, p.y + 1, p.z, 1e-6, 1, 1e-6, 12); const top = hit.tri < 0 ? 4.4 : hit.t + 1;
          for (const side of [-1, 1]) for (const up of [0.6, 2.2, 3.6, top - 0.15]) { looks++; cast(p.x, p.y + up, p.z, -p.dz * side, 1e-6, p.dx * side, 12); if (hit.tri >= 0 && kind[hit.tri] & HOUSE) { const what = names[kind[hit.tri] >> 4], id = `${what} ${edge} ${Math.floor(k / 25)}`; if (!found.has(id)) found.set(id, `${what} beside edge ${edge} at ${p.x.toFixed()}, ${p.z.toFixed()}, sample ${k} of ${e.y.length - 1}: ${up.toFixed(1)} m up, ${(hit.t * side).toFixed(1)} m to the right`); } }
        }
      });
    } finally { houses = false; }
    expect(looks).toBeGreaterThan(1e5);
    expect([...found.values()]).toEqual([]);
  }, 900_000);

  it('are closed: neither the sky, nor the outside of a tube, nor the back of a wall shows from the cab, the camera behind or a window', () => {
    const mouths = net.edges.flatMap((e) => (!e.tunnel ? [] : ([['a', 0, 1], ['b', e.y.length - 1, e.y.length - 2]] as const).flatMap(([end, k, o]) => { if (!e.next[end].some((l) => !net.edges[l.edge].tunnel)) return []; const dx = e.p[k * 2] - e.p[o * 2], dz = e.p[k * 2 + 1] - e.p[o * 2 + 1], l = Math.hypot(dx, dz) || 1; return [{ x: e.p[k * 2], z: e.p[k * 2 + 1], y: e.y[k], dx: dx / l, dz: dz / l }]; })));
    const found = new Map<string, { n: number; text: string }>(); let seed = 12345, rays = 0; const random = (): number => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    net.edges.forEach((e, edge) => {
      if (!e.tunnel || (!e.third && (sinsen(e.p[0], e.p[1]) || lidded(e.p[0], e.p[1])))) return; // those have mouths of their own, see sinsen.test.ts and westbridges.test.ts
      for (let k = 1; k < e.y.length - 1; k += 3) {
        const p = at(e, k); if (mouths.some((m) => { const x = p.x - m.x, z = p.z - m.z, d = x * m.dx + z * m.dz; return d > -0.5 && d < 8 && Math.abs(z * m.dx - x * m.dz) < 9; })) continue; // beside the open mouth of the next track, which begins further in
        for (const [who, side, up, many] of [['the cab', 0, 2.9, 60], ['the camera', 0, 4, 36], ['a window', -1.3, 2.1, 30], ['a window', 1.3, 2.1, 30]] as const) {
          const ox = p.x - p.dz * side, oy = p.y + up, oz = p.z + p.dx * side, off = random(), turn = random() * 2 * Math.PI;
          // Where the scenery draws the first metres, its mouth lies a little further in.
          if (e.own?.some((_, i, l) => i % 2 === 0 && k >= l[i] && k <= l[i + 1])) { if ([-4, 0, 4].some((d) => { const q = at(e, Math.max(0, Math.min(e.y.length - 1, k + d))); cast(q.x, q.y + 2, q.z, 1e-6, 1, 1e-6, 12); return hit.tri < 0; })) continue; }
          for (let r = 0; r < many; r++) {
            const dy = -0.75 + (1.6 * (r + off)) / many, a = turn + r * 2.39996, c = Math.sqrt(1 - dy * dy), dx = Math.cos(a) * c, dz = Math.sin(a) * c; rays++;
            cast(ox, oy, oz, dx, dy, dz, 3000);
            const what = hit.tri < 0 ? 'the sky' : kind[hit.tri] & OUTER ? 'the outside of a tube' : hit.t - hit.back > 0.25 ? 'the back of a wall' : ''; if (!what) continue;
            // Where two walls meet at a sharp edge their tips cross by a centimetre or so: that is no gap, and a look past it shows the wall behind.
            const far = hit.t;
            if (what === 'the back of a wall' && [0.02, -0.02].every((u) => { cast(ox, oy, oz, Math.cos(a + u) * c, dy, Math.sin(a + u) * c, 3000); return hit.tri >= 0 && !(kind[hit.tri] & OUTER) && !(hit.t - hit.back > 0.25); })) continue;
            // Out of a mouth one may see all that.
            if (mouths.some((m) => { const dn = dx * m.dx + dz * m.dz; if (dn <= 0) return false; const w = ((m.x - ox) * m.dx + (m.z - oz) * m.dz) / dn; return w > -0.3 && w < far + 0.3 && Math.abs((oz + dz * w - m.z) * m.dx - (ox + dx * w - m.x) * m.dz) < 9 && Math.abs(oy + dy * w - m.y - 3) < 6; })) continue;
            if (wrong(ox, oz) || crossings.some((q) => { const w = (q.x - ox) * dx + (q.z - oz) * dz; return w > 0 && Math.hypot(q.x - ox, q.z - oz) < 300 && Math.hypot(ox + (dx / c) * (w / c) - q.x, oz + (dz / c) * (w / c) - q.z) < AWAY; })) continue;
            const id = `${what} ${edge} ${Math.floor(k / 12)}`, v = found.get(id); if (v) v.n++; else found.set(id, { n: 1, text: `${what} from ${who} on edge ${edge}, sample ${k} of ${e.y.length - 1} at ${p.x.toFixed()}, ${p.z.toFixed()}, looking ${dx.toFixed(2)}, ${dy.toFixed(2)}, ${dz.toFixed(2)}` });
          }
        }
      }
    });
    expect(rays).toBeGreaterThan(1e6);
    expect([...found.values()].map((v) => `${v.n} x ${v.text}`)).toEqual([]);
  }, 1_800_000);
});
