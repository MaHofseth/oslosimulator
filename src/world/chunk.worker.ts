/** Builds chunks away from the main thread: geometry as arrays, ground textures as bitmaps. */
import * as THREE from 'three';
import type { ChunkData, NetworkData } from '../map';
import { clear as storo } from './areas/storo/land';
import { height as fortress } from './areas/akershus/ground';
import { Network } from '../sim/network';
import { stands } from '../ride/stands';
import type { Weather } from '../sim/tram';
import { owned } from './areas/own';
import { buildings } from './buildings';
import { hedges } from './gardens';
import { Painter, patch, split } from './ground';
import { Index2d, inside, Near } from './index2d';
import { gates } from './crossings';
import { placeLineSignals } from './linesignals';
import { COARSE, Mesher, PLAIN, SHARP, TILE, type ChunkResult, type Part, type Result } from './mesh';
import { mouthsOf, portal, type Mouth } from './mouths';
import { placePointSignals } from './pointsignals';
import { built, digging, land } from './land';
import { Scenery } from './scenery';
import { plots, sidewalks, type Laid, type Town } from './sidewalks';
import { footing, mesh, Walks, type Footing } from './sidewalks/walks';
import { reserved, verges } from './street/eufemia';
import { lay } from './street/lay';
import { marks } from './street/marks';
import { driven } from './street/roads';
import { Terrain, type Cell } from './terrain';
import { Tracks, platformPoints } from './tracks';
import { layout, Tracks as Rails } from './stops/layout';
import { shopLight, streetLamps } from './streetlamps';
import { trees } from './trees';
import { Brush } from './west/brush';
import { standing, type Standing } from './west/models';
import { EKEBERGLINE } from './ekebergline/models';
import { beneath } from './areas/saeter/plan';

export type Request =
  | { type: 'init'; net: NetworkData; base: string }
  | { type: 'chunk' | 'paint' | 'tile'; id: number; key: string; weather: Weather }
  | { type: 'walks'; id: number; key: string }
  | { type: 'forget'; x: number; z: number; beyond: number };

let terrain: Terrain, scenery: Scenery, tracks: Tracks, /** Outlines of buildings with their own models. */ halls: number[][] = [], /** The same by square: they are asked for many thousand times in each chunk. */ hall = new Near([], 0, 0, 0), shelters: { x: number; z: number; /** Its own middle, and how far from there a corner of the map's hut may be. */ at: [number, number]; reach: number }[] = [];
/** Where trams stop, as city bikes are near by. */
let halts: { x: number; z: number; site: NetworkData['stops'][number] }[] = [];
let fixed: Pick<Town, 'lines' | 'halls' | 'platforms' | 'depots' | 'rails'>;
let mouths: Mouth[] = [];
/** Houses along line 13 in the west that are made here and not by an area. */
let west: Standing[] = [];
const painters = new Map<string, Painter>(), laid = new Map<string, Laid>(), indices = new Map<string, Index2d>();
const post = self as unknown as { postMessage(m: Result, transfer: Transferable[]): void };

const height = (x: number, z: number) => land(x, z, terrain.height(x, z) ?? 0);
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
  building: (x: number, z: number, least = 0) => local(x, z).building(x, z, least) || hall.has(x, z),
  height,
};

/** The map's own waiting huts: left out where src/world/stops.ts puts up a shelter close by, else painted like its red huts. */
const huts = (list: ChunkData['buildings']) => list.flatMap((b) => b.k === 2 && b.h <= 3.5 && shelters.some((s) => Math.hypot(s.at[0] - b.p[0], s.at[1] - b.p[1]) < s.reach) ? [] : b.k !== 2 || b.h > 3.5 || tracks.platform(b.p[0], b.p[1]) > 2.5 ? [b]
  : shelters.some((s) => Math.hypot(s.x - b.p[0], s.z - b.p[1]) < 14) ? [] : [{ ...b, c: '#8a5244' }]);

const drawn = (x: number, z: number) => land(x, z, terrain.drawn(x, z) ?? 0);
/** The sidewalks of a chunk whose neighbours have been loaded. */
function walksOf(cell: Cell): Laid {
  let l = laid.get(cell.key);
  if (!l) laid.set(cell.key, l = sidewalks(cell.key, { ...fixed, size: terrain.size, cells: terrain.cells, tracks, density: scenery.mass50(cell), height: drawn }));
  return l;
}

async function painter(key: string): Promise<Painter> {
  const c = await terrain.around(key);
  let p = painters.get(key);
  if (!p) painters.set(key, p = new Painter(c, tracks, scenery.density(c), (x, z) => local(x, z).street(x, z), height, walksOf(c)));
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
  const portals = new Mesher(x0, z0), busy = scenery.town(cell), parks = (data?.areas ?? []).filter((a) => a.t !== 'p');
  for (const m of mouths) if (Math.floor(m.x / size) === cell.i && Math.floor(m.z / size) === cell.j) {
    portal(portals, m, { height: drawn, street: (x, z) => local(x, z).road(x, z, -1), taken: (x, z) => surroundings.building(x, z) || tracks.distance(x, z) < 4 || built(x, z), town: (x, z) => busy(x, z) && !parks.some((a) => inside(x, z, a.p)) });
  }
  const front = portals.part();
  if (front) parts.push({ mat: 'prop', part: front, solid: 1 });
  add('rail', track.rails); add('prop', track.props); add('sign', track.signs); add('light', track.lights);
  const extra = scenery.extras(cell, indexOf(key), height);
  const shops: Parameters<typeof shopLight>[0][number][] = [], town = scenery.town(cell);
  const models = new Mesher(x0, z0, true), besides: ChunkData['buildings'] = [];
  for (const w of west) if (Math.floor(w.x / size) === cell.i && Math.floor(w.z / size) === cell.j) w.model.make(new Brush(models, height), w.p, besides);
  add('facade', models.part());
  for (const p of buildings([...huts((data?.buildings ?? []).filter((b) => !owned(b.p))), ...extra.buildings, ...besides], x0, z0, size, height, town, (w) => shops.push(w))) add('facade', p);
  const close = new Near(halls, x0 - 40, z0 - 40, size + 80);
  const street = streetLamps(data?.roads ?? [], { x: x0, z: z0, size }, {
    road: (x, z, by) => local(x, z).road(x, z, by), building: (x, z, least = 0) => local(x, z).building(x, z, least) || close.has(x, z) || beneath(x, z), height, rails: (x, z) => tracks.distance(x, z), platform: (x, z) => tracks.platform(x, z), town,
  }), lamps = Float32Array.from([...street, ...shopLight(shops), ...track.lamps]);
  const own = walksOf(cell), { strips } = own, feet = footing(strips, x0, z0, size), known = !!data?.garden, paved = new Walks();
  paved.open(size, () => {}); paved.add(key, feet);
  const onStreet = (x: number, z: number): boolean => local(x, z).road(x, z, 0.4) || paved.rise(x, z) > 0;
  const sown = [...(data?.hedges ?? []), ...verges(x0, z0, size)]; // and those along the tracks in Dronning Eufemias gate
  if (sown.length) add('facade', hedges(sown, x0, z0, size, { height: drawn, street: onStreet, house: surroundings.building, rails: (x, z) => tracks.distance(x, z), platform: (x, z) => tracks.platform(x, z) }));
  const forests = trees([{ at: data?.trees ?? [], spruce: 0, mapped: 1 }, { at: extra.trees, spruce: 0.35 }, { at: extra.wood, spruce: 0.7 }], x0, z0, size, (x, z) => fortress(x, z) ?? height(x, z), tracks, (x, z, mapped) => built(x, z) || surroundings.building(x, z) || (known && !mapped && onStreet(x, z)) || reserved(x, z), data?.garden); // areas/eufemia.ts draws those
  add('walk', mesh(strips, x0, z0, drawn));
  const beds = (tracks.touching.get(key) ?? []).filter((r) => !tracks.net.edges[r.edge].depot).flatMap((r) => split(r, tracks, (x, z) => local(x, z).street(x, z))).flatMap((b) => (b.kind === 'street' ? [b.p] : []));
  add('mark', lay(marks(key, { size, cells: terrain.cells, lines: fixed.lines, height: drawn, tracks, laid: own, beds }), x0, z0, (x, z) => { const y = terrain.drawn(x, z); return y === undefined ? y : land(x, z, y); }));
  const result: ChunkResult = {
    kind: 'chunk', id, key, weather, n: cell.n, heights: cell.h.slice(), streets: (data?.roads ?? []).filter(driven).map(({ w, p, o, l }): ChunkResult['streets'][number] => ({ w, p, o, l })).concat((data?.low ?? []).map(({ w, p, o }) => ({ w, p, o, low: 1 as const }))), ground: patch(terrain, cell, x0, z0, size), parts, forests, walks: feet,
    bikes: data && stands({ ...data, trees: [...data.trees, ...extra.trees, ...extra.wood] }, halts, { x: x0, z: z0, size }, {
      road: (x, z, by) => local(x, z).road(x, z, by), house: (x, z) => surroundings.building(x, z) || storo(x, z) || extra.buildings.some((b) => inside(x, z, b.p)), rails: (x, z) => tracks.distance(x, z), platform: (x, z) => tracks.platform(x, z),
    }),
    texture: (await painter(key)).paint(x0, z0, size, data ? COARSE : PLAIN, weather),
    wires: track.wires, points: track.points, signals: track.signals, lamps,
  };
  post.postMessage(result, transferables(result));
}

const under = (f: Footing): ArrayBuffer[] => [f.quads, f.from, f.list].map((a) => a.buffer as ArrayBuffer);
function transferables(r: ChunkResult): Transferable[] {
  const out: Transferable[] = [r.heights.buffer as ArrayBuffer];
  const part = (p?: Part) => { if (p) for (const a of [p.pos, p.nor, p.col, p.uv, p.mark, p.idx]) if (a) out.push(a.buffer as ArrayBuffer); };
  part(r.ground); part(r.wires); part(r.points?.open);
  if (r.points) out.push(r.points.closed.buffer as ArrayBuffer);
  for (const p of r.parts) part(p.part);
  out.push(...under(r.walks), r.lamps.buffer as ArrayBuffer);
  for (const f of r.forests) out.push(f.matrix.buffer as ArrayBuffer, f.color.buffer as ArrayBuffer);
  out.push(r.texture);
  return out;
}

async function handle(m: Request): Promise<void> {
  if (m.type === 'init') {
    terrain = new Terrain(m.net, m.base);
    scenery = new Scenery(m.net, terrain);
    const network = new Network(m.net), platforms = layout(m.net);
    tracks = new Tracks(m.net, [...placePointSignals(network), ...placeLineSignals(network), ...gates(m.net)].flatMap((s) => [s.x, s.z]), platformPoints(platforms));
    digging((x, z) => tracks.cutting.floor(x, z));
    shelters = platforms.flatMap((p) => p.items.filter((i) => i.kind === 'shelter' || i.kind === 'house').map((i) => ({ x: i.x, z: i.z, at: [i.x + i.nx * i.r, i.z + i.nz * i.r], reach: i.house ? i.along / 2 + 2.5 : 0 })));
    mouths = mouthsOf(m.net.mouths);
    halts = m.net.stops.map((site) => { const { x, z } = tracks.pose(site.edge, site.s); return { x, z, site }; });
    fixed = { ...plots(m.net, platforms), rails: new Rails(m.net.edges) };
    halls = [...m.net.depots.flatMap((d) => d.buildings.map((b) => b.p)), ...(m.net.landmarks ?? []).map((l) => l.p)];
    hall = new Near(halls, -1e6, -1e6, 2e6);
    west = [...standing(m.net), ...standing(m.net, EKEBERGLINE, 'el')];
  } else if (m.type === 'forget') {
    terrain.forget(m.x, m.z, m.beyond);
    for (const map of [painters, indices, laid]) for (const k of map.keys()) if (!terrain.cells.has(k)) map.delete(k);
  } else if (m.type === 'walks') {
    const cell = await terrain.around(m.key), { size } = terrain, walks = footing(walksOf(cell).strips, cell.i * size, cell.j * size, size);
    post.postMessage({ kind: 'walks', id: m.id, key: m.key, walks }, under(walks));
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
