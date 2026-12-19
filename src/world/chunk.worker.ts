/** Builds chunks away from the main thread: geometry as arrays, ground textures as bitmaps. */
import * as THREE from 'three';
import type { ChunkData, NetworkData } from '../map';
import { Network } from '../sim/network';
import type { Weather } from '../sim/tram';
import { buildings } from './buildings';
import { Painter, patch } from './ground';
import { Index2d, inside } from './index2d';
import { placeLineSignals } from './linesignals';
import { COARSE, Mesher, PLAIN, SHARP, TILE, type ChunkResult, type Part, type Result } from './mesh';
import { placePointSignals } from './pointsignals';
import { Scenery } from './scenery';
import { Terrain } from './terrain';
import { Tracks, platformPoints } from './tracks';
import { layout } from './stops/layout';
import { trees } from './trees';

export type Request =
  | { type: 'init'; net: NetworkData; base: string }
  | { type: 'chunk' | 'paint' | 'tile'; id: number; key: string; weather: Weather }
  | { type: 'forget'; x: number; z: number; beyond: number };

let terrain: Terrain, scenery: Scenery, tracks: Tracks, /** Outlines of buildings with their own models. */ halls: number[][] = [], shelters: { x: number; z: number; /** Its own middle, and how far from there a corner of the map's hut may be. */ at: [number, number]; reach: number }[] = [];
const painters = new Map<string, Painter>(), indices = new Map<string, Index2d>();
const post = self as unknown as { postMessage(m: Result, transfer: Transferable[]): void };

const height = (x: number, z: number) => terrain.height(x, z) ?? 0;
function indexOf(key: string): Index2d {
  let i = indices.get(key);
  if (!i) {
    const c = terrain.cells.get(key);
    i = new Index2d(c?.data);
    if (c) indices.set(key, i);
  }
  return i;
}
/** Looks in the right chunk for each point, as long as that chunk has been loaded. */
const local = (x: number, z: number) => indexOf(`${Math.floor(x / terrain.size)}_${Math.floor(z / terrain.size)}`);
const surroundings = {
  road: (x: number, z: number) => local(x, z).road(x, z),
  building: (x: number, z: number, least = 0) => local(x, z).building(x, z, least) || halls.some((h) => inside(x, z, h)),
  height,
};

/** The map's own waiting huts: left out where src/world/stops.ts puts up a shelter close by, else painted like its red huts. */
const huts = (list: ChunkData['buildings']) => list.flatMap((b) => b.k === 2 && b.h <= 3.5 && shelters.some((s) => Math.hypot(s.at[0] - b.p[0], s.at[1] - b.p[1]) < s.reach) ? [] : b.k !== 2 || b.h > 3.5 || tracks.platform(b.p[0], b.p[1]) > 2.5 ? [b]
  : shelters.some((s) => Math.hypot(s.x - b.p[0], s.z - b.p[1]) < 14) ? [] : [{ ...b, c: '#8a5244' }]);

async function painter(key: string): Promise<Painter> {
  const c = await terrain.around(key);
  let p = painters.get(key);
  if (!p) painters.set(key, p = new Painter(c, tracks, scenery.density(c), (x, z) => local(x, z).road(x, z, 0.8), height));
  return p;
}

async function chunk(id: number, key: string, weather: Weather): Promise<void> {
  const cell = await terrain.around(key), { size } = terrain, x0 = cell.i * size, z0 = cell.j * size, { data } = cell;
  const parts: ChunkResult['parts'] = [], add = (mat: ChunkResult['parts'][number]['mat'], part?: Part) => { if (part) parts.push({ mat, part }); };
  const sea = new Mesher(x0, z0), blue = [255, 255, 255] as const;
  for (const ring of data?.sea ?? []) {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < ring.length; i += 2) pts.push(new THREE.Vector2(ring[i], ring[i + 1]));
    if (pts.length > 3 && pts[0].equals(pts[pts.length - 1])) pts.pop();
    const first = sea.count;
    for (const p of pts) sea.vertex(p.x, 0.3, p.y, 0, 1, 0, blue);
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) sea.idx.push(...t.map((k) => first + k));
  }
  if (!data && cell.h.some((h) => h < 0.3)) sea.quad([x0, 0.3, z0 + size], [x0 + size, 0.3, z0 + size], [x0 + size, 0.3, z0], [x0, 0.3, z0], blue);
  add('sea', sea.part());
  const track = tracks.build(key, x0, z0, surroundings);
  add('rail', track.rails); add('prop', track.props); add('sign', track.signs); add('light', track.lights);
  const extra = scenery.extras(cell, indexOf(key), height);
  for (const p of buildings([...huts(data?.buildings ?? []), ...extra.buildings], x0, z0, size, height, scenery.town(cell))) add('facade', p);
  const forests = trees([{ at: data?.trees ?? [], spruce: 0 }, { at: extra.trees, spruce: 0.35 }, { at: extra.wood, spruce: 0.7 }], x0, z0, size, height, tracks, surroundings.building);
  const result: ChunkResult = {
    kind: 'chunk', id, key, weather, n: cell.n, heights: cell.h.slice(), streets: (data?.roads ?? []).filter((r) => r.t === 'r' && r.w >= 5.5 && r.p.length >= 4).map(({ w, p, o }) => ({ w, p, o })), ground: patch(terrain, cell, x0, z0, size), parts, forests,
    texture: (await painter(key)).paint(x0, z0, size, data ? COARSE : PLAIN, weather),
    wires: track.wires, points: track.points, signals: track.signals,
  };
  post.postMessage(result, transferables(result));
}

function transferables(r: ChunkResult): Transferable[] {
  const out: Transferable[] = [r.heights.buffer as ArrayBuffer];
  const part = (p?: Part) => { if (p) for (const a of [p.pos, p.nor, p.col, p.uv, p.idx]) if (a) out.push(a.buffer as ArrayBuffer); };
  part(r.ground); part(r.wires); part(r.points?.open);
  if (r.points) out.push(r.points.closed.buffer as ArrayBuffer);
  for (const p of r.parts) part(p.part);
  for (const f of r.forests) out.push(f.matrix.buffer as ArrayBuffer, f.color.buffer as ArrayBuffer);
  out.push(r.texture);
  return out;
}

async function handle(m: Request): Promise<void> {
  if (m.type === 'init') {
    terrain = new Terrain(m.net, m.base);
    scenery = new Scenery(m.net, terrain);
    const network = new Network(m.net), platforms = layout(m.net);
    tracks = new Tracks(m.net, [...placePointSignals(network), ...placeLineSignals(network)].flatMap((s) => [s.x, s.z]), platformPoints(platforms));
    shelters = platforms.flatMap((p) => p.items.filter((i) => i.kind === 'shelter' || i.kind === 'house').map((i) => ({ x: i.x, z: i.z, at: [i.x + i.nx * i.r, i.z + i.nz * i.r], reach: i.house ? i.along / 2 + 2.5 : 0 })));
    halls = [...m.net.depots.flatMap((d) => d.buildings.map((b) => b.p)), ...(m.net.landmarks ?? []).map((l) => l.p)];
  } else if (m.type === 'forget') {
    terrain.forget(m.x, m.z, m.beyond);
    for (const map of [painters, indices]) for (const k of map.keys()) if (!terrain.cells.has(k)) map.delete(k);
  } else if (m.type === 'chunk') await chunk(m.id, m.key, m.weather);
  else {
    const { size } = terrain, tile = m.type === 'tile';
    const [i, j] = m.key.split('_').map(Number), x0 = i * (tile ? TILE : size), z0 = j * (tile ? TILE : size);
    const key = tile ? `${Math.floor((x0 + 1) / size)}_${Math.floor((z0 + 1) / size)}` : m.key;
    const p = await painter(key), texture = p.paint(x0, z0, tile ? TILE : size, tile ? SHARP : terrain.cells.get(key)?.data ? COARSE : PLAIN, m.weather);
    if (!tile) return post.postMessage({ kind: 'paint', id: m.id, key: m.key, weather: m.weather, texture }, [texture]);
    const ground = patch(terrain, terrain.cells.get(key)!, x0, z0, TILE);
    post.postMessage({ kind: 'tile', id: m.id, key: m.key, weather: m.weather, ground, texture }, [texture, ground.pos.buffer, ground.nor!.buffer, ground.uv!.buffer, ground.idx!.buffer] as Transferable[]);
  }
}

self.onmessage = (e: MessageEvent<Request>) => {
  handle(e.data).catch((err) => { if ('id' in e.data) post.postMessage({ kind: 'error', id: e.data.id, key: e.data.key, message: String(err) }, []); else throw err; });
};
