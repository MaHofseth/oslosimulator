import { flood } from '../../shade/flood';
import { afar } from '../../reach';
import { rooms } from '../../shade/rooms';
import * as THREE from 'three';
import { foliage } from '../materials';
import { lay } from '../steps';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { frame, type Layer } from '../landmarks/builder';
import { Terrain } from '../terrain';
import { domusAcademica, domusBibliotheca, domusMedia } from './karljohan/domus';
import { historiskMuseum } from './karljohan/historisk';
import { Leaves, type Material, type Works } from './karljohan/kit';
import { nasjonalgalleriet } from './karljohan/nasjonalgalleriet';
import { slottet } from './karljohan/slottet';
import { blooms, carpets, outdoors } from './karljohan/squares';
import { ashlar, buff, decals, glass, plaster, red } from './karljohan/textures';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }; // where the fog closes
const SMALL = 260; // lamps, statues and paving are too small to see from further away
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
/** Tone mapping darkens; these bring the walls back to what they look like on a grey day. */
const LIFT: Partial<Record<Material, number>> = { red: 1.5, buff: 1.35, plaster: 1.4, stone: 1.4, top: 1 };
type Place = { x: number; z: number; turn: number };

/** What stands where. The bearings are those of the main fronts, in degrees; buildings that are seen together are drawn together. */
const CLUSTERS: Record<string, { bearing: number; build: (leaves: Leaves, place: (u: number, v: number) => [number, number]) => Works }>[] = [
  { slottet: { bearing: 120, build: slottet } },
  {
    'domus-media': { bearing: 210, build: domusMedia }, 'domus-academica': { bearing: 300, build: domusAcademica }, 'domus-bibliotheca': { bearing: 120, build: domusBibliotheca },
    nasjonalgalleriet: { bearing: 120, build: nasjonalgalleriet }, 'historisk-museum': { bearing: 300, build: historiskMuseum },
  },
];

/** The palace, the university and the museums by Tullinløkka. */
export class KarlJohan implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  /** Walls, stone and roofs, which the houses along the street share (see karljohansgate.ts). */
  readonly mat: Record<Material, THREE.MeshStandardMaterial>;
  readonly snow = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.95, shadowSide: THREE.DoubleSide });
  private readonly leaf = foliage(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }));
  private readonly parts: { group: THREE.Group; sphere: THREE.Sphere; sight: number }[] = [];
  private readonly tops: THREE.Mesh[] = [];
  private carpets: THREE.Mesh[] = [];
  private summer: THREE.Object3D[] = []; // hidden in snow
  private weather: Weather = 'clear';
  /** Settles when the things that need the height of the ground are in place, or when it could not be had. */
  readonly ready: Promise<void>;
  private terrain?: Terrain;
  /** The ground failed to load, so it is asked for again. */
  private missing = false;

  constructor(private readonly net: NetworkData) {
    // Both sides of walls are drawn, so that hairline gaps show more wall, not sky. Only their far sides cast shadows.
    const make = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const wall = (map: THREE.Texture) => make({ map, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }), smooth = plaster();
    this.mat = {
      red: wall(red()), buff: flood(wall(buff()), 'slottet', 'university'), plaster: flood(wall(smooth), 'slottet', 'university', 'akershus'), stone: flood(wall(ashlar()), 'slottet', 'university', 'akershus'), glass: rooms(make({ map: glass(), roughness: 0.32 })),
      decal: make({ map: decals(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
      top: make({ map: smooth, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
    };
    const places = new Map((net.landmarks ?? []).map((l) => [l.id, l])), leaves = new Leaves();
    for (const cluster of CLUSTERS) {
      const works: { at: Place; works: Works }[] = [];
      for (const [id, { bearing, build }] of Object.entries(cluster)) {
        const l = places.get(id);
        if (!l) continue;
        const at = frame(l.p, bearing), c = Math.cos(at.turn), s = Math.sin(at.turn);
        works.push({ at, works: build(leaves, (u, v) => [at.x + c * u - s * v, at.z - s * u - c * v]) });
      }
      if (works.length) this.draw(works);
    }
    const crowns = new THREE.Mesh(leaves.geometry(), this.leaf);
    crowns.castShadow = crowns.receiveShadow = true;
    this.parts.at(-1)?.group.add(crowns); // the museums come last
    this.setWeather('clear');
    this.ready = this.parts.length ? this.settle(net) : Promise.resolve();
  }

  /** One mesh per material for a group of buildings. */
  private draw(list: { at: Place; works: Works }[], sight = Infinity): THREE.Group {
    const found = new Map<Material, THREE.BufferGeometry[]>(), group = new THREE.Group(), turned = new THREE.Matrix4();
    for (const { at, works } of list) {
      turned.makeRotationY(at.turn).setPosition(at.x, 0, at.z);
      for (const layer of LAYERS) if (works.has(layer)) { const m = works.material(layer); found.set(m, [...(found.get(m) ?? []), works.geometry(layer).applyMatrix4(turned)]); }
      if (works.solid.length) { const solid = new THREE.Mesh(works.collider().applyMatrix4(turned)); solid.updateMatrixWorld(); this.solids.push(solid); }
      lay(works.flightsIn(turned));
    }
    for (const [key, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat[key]);
      mesh.castShadow = key !== 'glass' && key !== 'decal';
      mesh.receiveShadow = true;
      if (key === 'top') this.tops.push(mesh);
      group.add(mesh);
    }
    this.group.add(group);
    this.parts.push({ group, sphere: new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()), sight });
    return group;
  }

  /** Statues, lamps and paving stand on the ground, so they wait for the map to say how high it is. */
  private async settle(net: NetworkData): Promise<void> {
    const terrain = this.terrain ??= new Terrain(net, import.meta.env.BASE_URL); this.missing = false;
    try { await Promise.all(['-1_0', '0_0', '1_0'].map((k) => terrain.load(k))); } catch { this.missing = true; return; } // the buildings do without until then
    this.terrain = undefined;
    const at = { x: 0, z: 0, turn: 0 }, height = (x: number, z: number): number => terrain.height(x, z) ?? 0;
    this.carpets = carpets(terrain);
    this.summer = [...this.carpets, ...this.draw([{ at, works: blooms(height) }], SMALL).children];
    outdoors(height).forEach((works, i) => this.draw([{ at, works }], SMALL).add(this.carpets[i]));
    this.setWeather(this.weather);
  }

  setWeather(w: Weather): void {
    this.weather = w;
    const wet = w === 'rain';
    for (const t of this.tops) t.material = w === 'snow' ? this.snow : this.mat.top;
    // Wet masonry is darker and shines a little.
    for (const [key, k] of Object.entries(LIFT)) { const m = this.mat[key as Material]; m.color.setScalar(wet ? k * 0.78 : k); m.roughness = wet ? 0.7 : 0.92; }
    this.leaf.color.set({ clear: '#6a8745', rain: '#50693a', snow: '#dde4ea' }[w]);
    for (const o of this.summer) o.visible = w !== 'snow';
    for (const c of this.carpets) (c.material as THREE.MeshStandardMaterial).color.setScalar(wet ? 0.74 : 1);
  }

  update(camera: THREE.Vector3): void {
    if (this.missing) void this.settle(this.net);
    for (const p of this.parts) p.group.visible = camera.distanceTo(p.sphere.center) < Math.min(p.sight, afar(SIGHT[this.weather])) + p.sphere.radius;
  }
}
