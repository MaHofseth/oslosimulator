import * as THREE from 'three';
import { afar } from '../../reach';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { lay } from '../steps';
import { share } from '../turns';
import { LAYERS, merged, type Model, type Skin } from './stortorvet/kit';
import { pantiles } from './stortorvet/textures';
import { crossing, hill, valley } from './stwest/frognerseteren';
import { stationHouse, terrace } from './stwest/holmenkollen';
import { CROSSING, HILL, SITES, STATION_HOUSE, TERRACE, TORVET, VALLEY, VINDEREN, VOKSENKOLLEN, floors, onMap, turnOf, type Site } from './stwest/plan';
import { concrete, decals, grit, lying, upright, windows } from './stwest/textures';
import { EIKSMARKA, cuttingFloors } from './stwest/cutting';
import { cutting } from './stwest/eiksmarka';
import { vinderentorvet } from './stwest/torvet';
import { vinderen } from './stwest/vinderen';
import { voksenkollen } from './stwest/voksenkollen';

export const MODELS: Record<string, () => Model> = { [VINDEREN.id]: vinderen, [TORVET.id]: vinderentorvet, [TERRACE.id]: terrace, [STATION_HOUSE.id]: stationHouse, [VOKSENKOLLEN.id]: voksenkollen, [VALLEY.id]: valley, [HILL.id]: hill, [CROSSING.id]: crossing, [EIKSMARKA[0].id]: () => cutting(0), [EIKSMARKA[1].id]: () => cutting(1) };
const SIGHT: Record<Weather, number> = { clear: 1000, rain: 480, snow: 330 };
type Mats = Record<Skin | 'snow', THREE.MeshStandardMaterial>;
interface Place { site: Site; x: number; z: number; group: THREE.Group; solid: THREE.Mesh; work?: Generator<void>; roofs: { mesh: THREE.Mesh; skin: Skin }[] }

/** Houses and roofs at the stations from Vinderen to Frognerseteren (stwest/plan.ts), and the walls of the cutting at Eiksmarka (cutting.ts). Each is made the first time somebody comes near it. */
export class StationsWest implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private mats?: Mats;
  private weather: Weather = 'clear';
  private readonly places: Place[] = [];

  constructor() {
    for (const { flights, landings } of [floors(), cuttingFloors()]) lay(flights, landings);
    for (const site of [...SITES, ...EIKSMARKA]) {
      const [x, z] = onMap(site, site === TERRACE ? 50 : site === TORVET ? 22 : 5, 3), group = new THREE.Group(); group.name = site.id; group.visible = false;
      // Out of everybody's reach until the house is made, as the list of what is solid is read once.
      const solid = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3)));
      for (const o of [group, solid]) { o.position.set(site.x, 0, site.z); o.rotation.y = turnOf(site); o.updateMatrixWorld(); }
      this.solids.push(solid); this.group.add(group); this.places.push({ site, x, z, group, solid, roofs: [] });
    }
  }

  private materials(): Mats {
    const make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o }), cast = concrete(), { DoubleSide, BackSide } = THREE;
    const wall = { side: DoubleSide, shadowSide: BackSide } as const; // their far sides cast the shadows, so that sunlit fronts do not shade themselves in stripes
    return {
      brick: make({ map: upright(), ...wall }), yellow: make({ map: lying(), ...wall }), stone: make({ map: cast, ...wall }), glass: rooms(make({ map: windows(), roughness: 0.36 })),
      decal: make({ map: decals(), side: DoubleSide, forceSinglePass: true, transparent: true, alphaTest: 0.35 }),
      top: make({ map: grit(), side: DoubleSide }), tiles: make({ map: pantiles(), side: DoubleSide, roughness: 0.75 }), snow: make({ vertexColors: false, color: '#eef2f6', side: DoubleSide }),
    };
  }
  private *make(p: Place): Generator<void> {
    if (!this.mats) { this.mats = this.materials(); this.setWeather(this.weather); yield; }
    const model = MODELS[p.site.id](); yield;
    for (const skin of LAYERS) {
      const geometry = merged([{ model, x: 0, z: 0, turn: 0 }], skin); if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, this.mats[skin]); mesh.castShadow = skin !== 'glass' && skin !== 'decal'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      if (skin === 'top' || skin === 'tiles') p.roofs.push({ mesh, skin }); p.group.add(mesh); yield;
    }
    if (model.solid.length) p.solid.geometry = model.collider(); this.setWeather(this.weather);
  }

  setWeather(w: Weather): void {
    this.weather = w; const m = this.mats; if (!m) return; const wet = w === 'rain';
    for (const p of this.places) for (const { mesh, skin } of p.roofs) mesh.material = w === 'snow' ? m.snow : m[skin];
    for (const skin of ['brick', 'yellow', 'stone', 'top', 'tiles'] as const) { m[skin].color.setScalar(wet ? 0.78 : 1); m[skin].roughness = wet ? 0.6 : skin === 'tiles' ? 0.75 : 0.92; }
  }
  update(camera: THREE.Vector3): void {
    for (const p of this.places) {
      const away = Math.hypot(camera.x - p.x, camera.z - p.z), done = p.group.children.length > 0 && !p.work;
      if (!done && away < afar(SIGHT.clear) + 150) { p.work ??= this.make(p); if (share(1) && p.work.next().done) p.work = undefined; }
      p.group.visible = away < afar(SIGHT[this.weather]);
    }
  }
  /** All of them at once, for the tests. */
  finish(): void { for (const p of this.places) { p.work ??= this.make(p); while (!p.work.next().done); p.work = undefined; } }
}
