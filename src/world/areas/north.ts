import * as THREE from 'three';
import { afar } from '../../reach';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Layer } from '../landmarks/builder';
import { Terrain } from '../terrain';
import type { KarlJohan } from './karljohan';
import { Works, type Plan } from './karljohan/kit';
import { corners } from './karljohansgate/houses';
import { SHOWN, windows } from './karljohansgate/textures';
import { station as grefsen } from './north/grefsen';
import { ridge } from './north/hill';
import type { Build } from './north/kit';
import { BOARDS, trikkehallen } from './north/kjelsas';
import { YELLOW, mill, senter, station } from './north/sandaker';
import { signs } from './north/textures';
import { YARD, marcus } from './north/torshov';
import type { Height } from './storgata/kit';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 };
/** Work for one frame in milliseconds: a little while a place is still far away, more once it is close. */
const FAR_WORK = 4, NEAR_WORK = 30, NEAR = 420, LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
type Line = readonly (readonly [x: number, z: number])[];
/** The places along the line, each with its buildings: numbers in OpenStreetMap (landmarks `no-<id>`) and how high a wall the camera meets there. Then the loose walls, with the height of the land and their own. */
export const PLACES: { at: readonly [x: number, z: number, reach: number]; walls: 'buff' | 'plaster'; build: Build[]; parts: [id: number, high: number][]; fences: [Line, ground: number, high: number][] }[] = [
  { at: [1880, -1440, 100], walls: 'buff', build: [marcus], parts: [[113627963, 20], [113509519, 21]], fences: [[YARD, 49.5, 3]] },
  { at: [2280, -2280, 220], walls: 'plaster', build: [senter, station, mill], parts: [[38090068, 5], [93760504, 9], [101264903, 14], [909139854, 18]], fences: [[YELLOW, 87, 2.2]] },
  { at: [2952, -2600, 80], walls: 'plaster', build: [grefsen], parts: [[66376542, 11]], fences: [] },
  { at: [3182, -5118, 40], walls: 'plaster', build: [trikkehallen], parts: [[106830068, 5.5]], fences: [[BOARDS, 167.6, 2]] },
];
const outlines = (net: NetworkData): ((id: number, straight?: number) => Plan) => { const places = new Map((net.landmarks ?? []).map((l) => [l.id, l])); return (id, straight = 0.1) => corners(places.get(`no-${id}`)!.p, straight); };
/** All that is drawn of one building. Without graphics, so that it can be tested. */
export function draft(net: NetworkData, y: Height, build: Build, walls: 'buff' | 'plaster' = 'plaster'): { b: Works; steps: Generator<void> } { const b = new Works(walls); return { b, steps: build({ b, y, outline: outlines(net) }) }; }

interface Part { group: THREE.Group; place: (typeof PLACES)[number]; work?: Generator<void>; started: boolean; tops?: THREE.Mesh; /** Kept from one try to the next. */ terrain?: Terrain }

/**
 * What one steers by on the way north from Birkelunden, where the houses of the map are not enough: Marcus Thranes hus, Sandaker senter with the
 * old fire station and the mill, Grefsen stasjon, Trikkehallen in the loop at Kjelsås, and Grefsenkollen behind it all. Each place is a few
 * meshes, one for each material, the same from near and far. The ordinary houses, the gardens and the land are in the map (tools/north.mjs).
 */
export class North implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly parts: Part[];
  private readonly hill = ridge();
  private mat?: Record<string, THREE.MeshStandardMaterial>;
  private weather: Weather = 'clear';
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData, private readonly square: KarlJohan) {
    const places = new Map((net.landmarks ?? []).map((l) => [l.id, l]));
    this.parts = PLACES.filter((p) => p.parts.every(([id]) => places.has(`no-${id}`))).map((place) => ({ place, group: new THREE.Group(), started: false }));
    for (const { place, group } of this.parts) {
      const b = new Works(); this.group.add(group); group.visible = false;
      for (const [id, high] of place.parts) { const l = places.get(`no-${id}`)!; b.prism(corners(l.p, 0.1), l.y - 3, l.y + high); }
      for (const [p, ground, high] of place.fences) for (let i = 1; i < p.length; i++) { const [a, c] = [p[i - 1], p[i]], d = Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.15, nx = (c[1] - a[1]) / d, nz = (a[0] - c[0]) / d; b.prism([[a[0] + nx, -a[1] - nz], [c[0] + nx, -c[1] - nz], [c[0] - nx, -c[1] + nz], [a[0] - nx, -a[1] + nz]], ground - 4, ground + high + 1); }
      const m = new THREE.Mesh(b.collider()); m.updateMatrixWorld(); this.solids.push(m);
    }
    this.group.add(this.hill.mesh);
  }

  private materials(): Record<string, THREE.MeshStandardMaterial> {
    if (this.mat) return this.mat;
    const make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    return (this.mat = {
      ...this.square.mat, glass: rooms(make({ map: windows(), roughness: 0.3, side: THREE.DoubleSide }), { shown: SHOWN }),
      decal: make({ map: signs(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    });
  }

  private async start(p: Part): Promise<void> {
    p.started = true;
    const terrain = p.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL), [x, z, reach] = p.place.at, size = this.net.chunkSize, keys = new Set<string>();
    for (const dx of [-reach, 0, reach]) for (const dz of [-reach, 0, reach]) keys.add(`${Math.floor((x + dx) / size)}_${Math.floor((z + dz) / size)}`);
    try { await Promise.all([...keys].map((k) => terrain.load(k))); } catch { p.started = false; return; } // tried again on the next frame
    p.work = this.build(p, terrain); p.terrain = undefined;
  }

  private *build(p: Part, terrain: Terrain): Generator<void> {
    const y = (x: number, z: number): number => terrain.height(x, z) ?? 0, works: Works[] = [], mats = this.materials(); yield;
    for (const build of p.place.build) { const { b, steps } = draft(this.net, y, build, p.place.walls); while (!steps.next().done) yield; works.push(b); yield; }
    for (const layer of LAYERS) {
      const parts: THREE.BufferGeometry[] = []; for (const b of works) if (b.has(layer)) { parts.push(b.geometry(layer)); yield; }
      if (!parts.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(parts), mats[works[0].material(layer)]); mesh.name = `north-${layer}`;
      mesh.castShadow = layer !== 'glass' && layer !== 'decal'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      if (layer === 'top') p.tops = mesh;
      mesh.geometry.computeBoundingSphere(); mesh.visible = false; p.group.add(mesh); yield;
    }
    for (const m of p.group.children) m.visible = true; // all at once, so that no house is seen without its windows
    this.setWeather(this.weather);
  }

  setWeather(w: Weather): void {
    this.weather = w;
    for (const p of this.parts) if (p.tops) p.tops.material = w === 'snow' ? this.square.snow : this.square.mat.top;
  }

  /** Does some of the building, for about so many milliseconds. */
  private toil(p: Part, budget: number): void {
    const from = performance.now(); let last = from;
    while (p.work && last - from < budget) { if (p.work.next().done) p.work = undefined; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { for (const p of this.parts) { if (!p.started) await this.start(p); while (p.work) this.toil(p, 1e6); } }

  update(camera: THREE.Vector3): void {
    for (const p of this.parts) {
      const [x, z, reach] = p.place.at, away = Math.max(0, Math.hypot(camera.x - x, camera.z - z) - reach);
      p.group.visible = away < afar(SIGHT[this.weather]);
      if (away > afar(SIGHT[this.weather]) + 120) continue;
      if (!p.started) void this.start(p);
      if (p.work) this.toil(p, share(away < NEAR ? NEAR_WORK : FAR_WORK));
    }
    this.hill.update(camera, this.weather);
  }
}
