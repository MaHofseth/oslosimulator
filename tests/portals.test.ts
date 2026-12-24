/**
 * Every portal of the metro's and the trams' tunnels (an end of a `tunnel` edge in network.json that meets open track): a train can drive
 * in and out of it, and the tube behind it lies under the ground. The clearance of an MX3000 or an SL18 is swept along each track from 60 m
 * out to 60 m in, as a grid of lines, and nothing of what is drawn there may cross it: the tubes and portal faces of tracks.ts with the
 * cuttings, the metro's bridges, cuttings and houses on lids (metro/structures.ts), and the station at Majorstuen with Majorstuhuset, its fronts too.
 * Where two tracks go in side by side, nothing stands between them either: one wide tube and one portal, as the real tunnels have.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { Works as Kit } from '../src/world/areas/karljohan/kit';
import { corners } from '../src/world/areas/karljohansgate/houses';
import { rear } from '../src/world/areas/majorstuen/houses';
import { FRAME, Yard, walls } from '../src/world/areas/majorstuen/station';
import { majorstuhuset } from '../src/world/areas/vestbanen/majorstuen';
import { matrix } from '../src/world/areas/vestbanen/model';
import { Works } from '../src/world/decks/model';
import { digging, land } from '../src/world/land';
import { Mesher } from '../src/world/mesh';
import { MetroStructures } from '../src/world/metro/structures';
import { Terrain } from '../src/world/terrain';
import { EARTH, Tracks, TURF } from '../src/world/tracks';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const size = net.chunkSize, known = new Set(net.chunks);
/** How far out and in along the track the clearance is swept. */
const REACH = 60;
/**
 * What passes, as heights over the rails and half the width there, a little in from its sides: an MX3000 is 3.16 m wide from its floor
 * up and narrower under it, with boxes on its roof 3.72 m up (vehicle/mx3000/nose.ts); an SL18 is 2.65 m wide and 3.65 m high.
 */
const METRO = [[0.35, 1.2], [0.8, 1.2], [1.25, 1.5], [2.2, 1.5], [3.0, 1.5], [3.4, 1.1], [3.7, 0.9]] as const;
const TRAM = [[0.35, 1.25], [1.2, 1.25], [2.2, 1.25], [3.0, 1.25], [3.6, 0.9]] as const;
/** The top of a tube over its rails (tracks.ts). */
const LID = 6.9;

interface Portal { edge: number; end: 'a' | 'b'; x: number; z: number; y: number; metro: boolean; open: { edge: number; end: 'a' | 'b' }[] }
const portals: Portal[] = net.edges.flatMap((e, i) => !e.tunnel ? [] : (['a', 'b'] as const).flatMap((end) => {
  const open = e.next[end].filter((l) => !net.edges[l.edge].tunnel).map((l) => ({ edge: l.edge, end: (net.edges[l.edge].a === e[end] ? 'a' : 'b') as 'a' | 'b' }));
  const k = end === 'a' ? 0 : e.y.length - 1;
  return open.length ? [{ edge: i, end, x: e.p[2 * k], z: e.p[2 * k + 1], y: e.y[k], metro: !!e.third, open }] : [];
}));
const name = (p: Portal) => `${p.metro ? 'metro' : 'tram'} ${p.edge}${p.end} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`;

/** Triangles as flat lists of nine numbers, by square of 20 m, and those of the earth heaped on tubes. */
const CELL = 20, triangles = new Map<string, number[][]>(), tags = new Map<number[], string>(), earth = new Set<number[]>();
const cellOf = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
function add(tag: string, pos: ArrayLike<number>, idx: ArrayLike<number> | undefined, x0 = 0, z0 = 0, m?: THREE.Matrix4, col?: ArrayLike<number>): void {
  const n = idx ? idx.length : pos.length / 3, v = new THREE.Vector3(), at = (i: number) => { v.set(pos[i * 3] + x0, pos[i * 3 + 1], pos[i * 3 + 2] + z0); if (m) v.applyMatrix4(m); return [v.x, v.y, v.z]; };
  for (let t = 0; t + 2 < n; t += 3) {
    const tri = [0, 1, 2].flatMap((c) => at(idx ? idx[t + c] : t + c)), xs = [tri[0], tri[3], tri[6]], zs = [tri[2], tri[5], tri[8]];
    if (Math.max(...xs) - Math.min(...xs) > 400 || Math.max(...zs) - Math.min(...zs) > 400) continue;
    const first = idx ? idx[t] : t;
    if (col && [EARTH, TURF].some((q) => [0, 1, 2].every((c) => col[first * 4 + c] === q[c]))) earth.add(tri);
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) {
      const k = `${i},${j}`, l = triangles.get(k); tags.set(tri, tag); if (l) l.push(tri); else triangles.set(k, [tri]);
    }
  }
}
const mesher = (tag: string, m: Mesher, x0 = 0, z0 = 0) => { const p = m.part(); if (p) add(tag, p.pos, p.idx, x0, z0); };

/** Whether another track crosses over a place, on the ground over the tube there: its middle within 3 m across, and 3 m or more higher. */
function over_(edge: number, x: number, z: number, y: number): boolean {
  return net.edges.some((e, i) => i !== edge && !e.tunnel && e.y.some((h, k) => k > 0 && h > y + 3 && near(e.p[2 * k - 2], e.p[2 * k - 1], e.p[2 * k], e.p[2 * k + 1], x, z) < 3));
}
const near = (ax: number, az: number, bx: number, bz: number, x: number, z: number): number => {
  const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
  return Math.hypot(x - ax - ux * t, z - az - uz * t);
};

/** The samples of an edge from one end, as far as `reach` metres. */
function stretch(edge: number, end: 'a' | 'b', reach: number): number[] {
  const e = net.edges[edge], n = e.y.length - 1, c = Math.min(n, Math.ceil(reach / (e.length / n)));
  return Array.from({ length: c + 1 }, (_, i) => (end === 'a' ? i : n - i));
}

const terrain = new Terrain(net, ''), tracks = new Tracks(net);
const height = (x: number, z: number) => land(x, z, terrain.drawn(x, z) ?? 0);

beforeAll(async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
  const keys = new Set<string>();
  for (const p of portals) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const k = `${Math.floor((p.x + a * 50) / size)}_${Math.floor((p.z + b * 50) / size)}`; if (known.has(k)) keys.add(k); }
  try { for (const k of keys) await terrain.load(k); } finally { globalThis.fetch = real; }
  digging((x, z) => tracks.cutting.floor(x, z));
  const near = { road: () => false, building: () => false, height };
  for (const k of keys) { const [i, j] = k.split('_').map(Number), t = tracks.build(k, i * size, j * size, near); if (t.props) add(`tracks ${k}`, t.props.pos, t.props.idx, i * size, j * size, undefined, t.props.col); }
  // The metro's structures near a portal.
  const sites = (new MetroStructures(net) as unknown as { sites: { x: number; z: number; r: number; draw(to: Works, ground: typeof height, inner: Mesher): void }[] }).sites;
  for (const s of sites) if (portals.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < s.r + REACH + 20)) {
    const to = new Works(Math.round(s.x), Math.round(s.z)), inner = new Mesher(to.x0, to.z0);
    s.draw(to, height, inner);
    for (const m of [to.road, to.stone, to.steel, to.paint, inner]) mesher(`structure at ${s.x.toFixed(0)},${s.z.toFixed(0)}`, m, to.x0, to.z0);
  }
  // The station at Majorstuen and the back of Majorstuhuset over its tunnels.
  const yard = new Yard(height); walls(yard);
  const turn = new THREE.Matrix4().makeRotationY(FRAME.turn).setPosition(FRAME.x, 0, FRAME.z);
  const kits: [string, Pick<Kit, 'has' | 'geometry'>, THREE.Matrix4?][] = [['Majorstuen station', yard, turn]];
  const house = net.landmarks?.find((l) => l.id === 'mj-108955994');
  if (house) { const b = new Kit(); rear(b, corners(house.p), height); kits.push(['Majorstuhuset', b]); }
  const front = net.landmarks?.find((l) => l.id === 'majorstuhuset'), fronts = front && majorstuhuset(front);
  if (fronts) kits.push(['the fronts of Majorstuhuset', fronts.kit, matrix(fronts)]);
  for (const [tag, b, m] of kits) for (const layer of ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'] as const) if (b.has(layer)) {
    const g = b.geometry(layer); add(tag, g.attributes.position.array, g.index?.array, 0, 0, m);
  }
}, 600_000);

/** Where a line from a to b first crosses a triangle, as a fraction of the way. */
function cross(a: THREE.Vector3, b: THREE.Vector3, list: number[][]): [number, number, number, number[]] | undefined {
  const d = b.clone().sub(a), l = d.length(), ray = new THREE.Ray(a, d.normalize()), hit = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (const t of list) {
    A.set(t[0], t[1], t[2]); B.set(t[3], t[4], t[5]); C.set(t[6], t[7], t[8]);
    if (ray.intersectTriangle(A, B, C, false, hit) && hit.distanceTo(a) <= l) return [...hit.toArray(), t];
  }
  return undefined;
}

/** The highest triangle under a point: its height, and whether it is earth. */
function top(x: number, z: number, from: number, list: number[][]): [number, boolean, number[]?] {
  const ray = new THREE.Ray(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0)), hit = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  let best: [number, boolean, number[]?] = [-Infinity, false];
  for (const t of list) { A.set(t[0], t[1], t[2]); B.set(t[3], t[4], t[5]); C.set(t[6], t[7], t[8]); if (ray.intersectTriangle(A, B, C, false, hit) && hit.y > best[0]) best = [hit.y, earth.has(t), t]; }
  return best;
}

describe('the portals of the tunnels', () => {
  it('are many, and each is found', () => {
    expect(portals.filter((p) => p.metro).length).toBeGreaterThanOrEqual(40);
    expect(portals.filter((p) => !p.metro).length).toBeGreaterThanOrEqual(10);
  });

  it('let a train through: nothing that is drawn stands across the track 60 m either side of a portal', () => {
    const found: string[] = [];
    for (const p of portals) {
      const profile = p.metro ? METRO : TRAM, seen = new Set<string>();
      for (const run of [{ edge: p.edge, end: p.end }, ...p.open]) {
        const e = net.edges[run.edge], ks = stretch(run.edge, run.end, REACH);
        for (let i = 1; i < ks.length; i++) {
          const [k0, k1] = [ks[i - 1], ks[i]], dx = e.p[2 * k1] - e.p[2 * k0], dz = e.p[2 * k1 + 1] - e.p[2 * k0 + 1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
          const list = [...new Set([cellOf(e.p[2 * k0], e.p[2 * k0 + 1]), cellOf(e.p[2 * k1], e.p[2 * k1 + 1])].flatMap((c) => triangles.get(c) ?? []))];
          for (const [up, half] of profile) for (const o of [-1, -0.5, 0, 0.5, 1]) {
            const a = new THREE.Vector3(e.p[2 * k0] + nx * o * half, e.y[k0] + up, e.p[2 * k0 + 1] + nz * o * half), b = new THREE.Vector3(e.p[2 * k1] + nx * o * half, e.y[k1] + up, e.p[2 * k1 + 1] + nz * o * half);
            const h = cross(a, b, list);
            if (h) { const key = `${run.edge}:${k0}`; if (!seen.has(key)) { seen.add(key); found.push(`${name(p)}: edge ${key} at ${h.slice(0, 3).map((v) => (v as number).toFixed(1)).join(',')}, ${up} m up, ${(o * half).toFixed(2)} m across: ${tags.get(h[3])} ${h[3].map((v) => v.toFixed(1)).join(' ')}`); } }
          }
        }
      }
    }
    expect(found).toEqual([]);
  });

  it('lead into tubes under the ground: from 2 m in to 60 m in, the land or earth heaped on it lies over the roof of each, and no concrete box stands in the open', () => {
    const found: string[] = [];
    for (const p of portals) {
      // In a short tunnel, as at Hellerud, the look from one portal stops 2 m short of the other, where the other's own look begins.
      const e = net.edges[p.edge], n = e.y.length - 1, step = e.length / n, far = portals.some((q) => q.edge === p.edge && q.end !== p.end) ? 2 : 0;
      const ks = stretch(p.edge, p.end, REACH).slice(1).filter((_, i) => (i + 1) * step <= REACH && (n - (i + 1)) * step >= far);
      for (const k of ks) {
        const x = e.p[2 * k], z = e.p[2 * k + 1], y = e.y[k], ground = height(x, z) - y;
        if (ground >= LID + 0.5) continue; // the land is high enough over any tube, and no hole is cut in it
        const [high, heaped, what] = top(x, z, y + LID + 1.5, triangles.get(cellOf(x, z)) ?? []), over = high - y; // a bridge high over it hides nothing
        // A road or a house over it (metro/structures.ts) is no tube in the open, nor another track crossing over it on the ground, as over
        // the short tunnel at Hellerud where the line to Ellingsrudåsen dives under the line to Mortensrud.
        if (over > ground + 0.05 && !heaped && what && tags.get(what)?.startsWith('tracks') && !over_(p.edge, x, z, y)) { found.push(`${name(p)}: ${(Math.abs(k - (p.end === 'a' ? 0 : e.y.length - 1)) * step).toFixed(0)} m in at ${x.toFixed(1)},${z.toFixed(1)}: land ${ground.toFixed(1)} m and the top of what is drawn ${over.toFixed(2)} m over the rails, of ${what ? tags.get(what) : 'nothing'}`); break; }
      }
    }
    expect(found).toEqual([]);
  });
});
/**
 * Where two tracks go into a tunnel side by side, the real tunnel is one wide bore with one portal across both, as Fellestunnelen is:
 * nothing stands between them, across the mouth or along the tube. Those that really have a bore for each track are listed here.
 */
const TWIN: readonly { name: string; at: readonly [number, number] }[] = [];
/** Two portals no further apart than this, and side by side, are those of one double-track tunnel. */
const WIDE = 6.5;
/** How far in the room between them is looked at, and from how far out. */
const IN = 40, OUT = 3;

/** The way into the tunnel at a portal. */
function into(p: Portal): [number, number] {
  const e = net.edges[p.edge], n = e.y.length - 1, [k, o] = p.end === 'a' ? [0, 1] : [n, n - 1];
  const dx = e.p[2 * o] - e.p[2 * k], dz = e.p[2 * o + 1] - e.p[2 * k + 1], l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}
/** How far a point lies from the middle of a track, along its samples. */
function off(edge: number, x: number, z: number): number {
  const e = net.edges[edge]; let best = Infinity;
  for (let k = 1; k < e.y.length; k++) {
    const ax = e.p[2 * k - 2], az = e.p[2 * k - 1], ux = e.p[2 * k] - ax, uz = e.p[2 * k + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
    best = Math.min(best, Math.hypot(ax + ux * t - x, az + uz * t - z));
  }
  return best;
}
const pairs = portals.flatMap((p, i) => portals.slice(i + 1).flatMap((q) => {
  if (p.metro !== q.metro || Math.abs(p.y - q.y) > 2) return [];
  const [dx, dz] = into(p), [ex, ez] = into(q), x = q.x - p.x, z = q.z - p.z, along = x * dx + z * dz, across = z * dx - x * dz;
  return dx * ex + dz * ez > 0.8 && Math.abs(along) < 4 && Math.abs(across) > 2.5 && Math.abs(across) < WIDE ? [{ p, q, side: Math.sign(across) }] : [];
}));

describe('the portals of two tracks side by side', () => {
  it('are found', () => {
    expect(pairs.filter((r) => r.p.metro).length).toBeGreaterThanOrEqual(20);
  });

  it('are one wide opening: nothing stands between the tracks from 3 m out to 40 m in, but where the tunnel has two bores', () => {
    const found: string[] = [], HIGH = [0.5, 1.5, 2.5, 3.5];
    for (const { p, q, side } of pairs) {
      if (TWIN.some((t) => Math.hypot(t.at[0] - p.x, t.at[1] - p.z) < 15)) continue;
      const e = net.edges[p.edge], ks = stretch(p.edge, p.end, IN), [dx, dz] = into(p), seen = new Set<string>();
      const look = (a: THREE.Vector3, b: THREE.Vector3, what: string): void => {
        const list = [...new Set([cellOf(a.x, a.z), cellOf(b.x, b.z)].flatMap((c) => triangles.get(c) ?? []))], h = cross(a, b, list);
        if (h && !seen.has(what)) { seen.add(what); found.push(`${name(p)} beside ${q.edge}${q.end}: ${what} at ${h.slice(0, 3).map((v) => (v as number).toFixed(1)).join(',')}: ${tags.get(h[3])} ${h[3].map((v) => v.toFixed(1)).join(' ')}`); }
      };
      // Up to the mouth and through it, between the tracks.
      const d0 = off(q.edge, p.x, p.z);
      for (const o of [1.7, d0 / 2, d0 - 1.7]) for (const up of HIGH) {
        const nx = -dz * side * o, nz = dx * side * o;
        look(new THREE.Vector3(p.x - dx * OUT + nx, p.y + up, p.z - dz * OUT + nz), new THREE.Vector3(p.x + dx * 1.5 + nx, p.y + up, p.z + dz * 1.5 + nz), 'the mouth');
      }
      // On in, along between them and across from one to the other.
      for (let i = 1; i < ks.length; i++) {
        const [k0, k1] = [ks[i - 1], ks[i]], x0 = e.p[2 * k0], z0 = e.p[2 * k0 + 1], ux = e.p[2 * k1] - x0, uz = e.p[2 * k1 + 1] - z0, l = Math.hypot(ux, uz) || 1, nx = (-uz / l) * side, nz = (ux / l) * side;
        const d = off(q.edge, x0, z0);
        if (d < 2.5 || d > WIDE + 1) break; // they part, or come together over points
        for (const o of [1.7, d / 2, d - 1.7]) for (const up of HIGH)
          look(new THREE.Vector3(x0 + nx * o, e.y[k0] + up, z0 + nz * o), new THREE.Vector3(e.p[2 * k1] + nx * o, e.y[k1] + up, e.p[2 * k1 + 1] + nz * o), `along, ${k0}`);
        for (const up of HIGH) look(new THREE.Vector3(x0 + nx * 1.7, e.y[k0] + up, z0 + nz * 1.7), new THREE.Vector3(x0 + nx * (d - 1.7), e.y[k0] + up, z0 + nz * (d - 1.7)), `across, ${k0}`);
      }
    }
    expect(found).toEqual([]);
  });
});
