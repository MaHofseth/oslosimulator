import * as THREE from 'three';
import { afar } from '../../reach';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { brick } from '../landmarks/textures';
import { share } from '../turns';
import { fagerborg } from './churches/fagerborg';
import { frogner } from './churches/frogner';
import { granite, slate, type Church } from './churches/kit';
import { kampen } from './churches/kampen';
import { SITES, onMap, turnOf, type Site } from './churches/plan';
import { ris } from './churches/ris';
import { valerenga } from './churches/valerenga';
import { LAYERS, merged, type Skin } from './stortorvet/kit';
import { ashlar, decals, windows } from './stortorvet/textures';

const MODELS: Record<string, () => Church> = { 'kampen-kirke': kampen, 'valerenga-kirke': valerenga, 'fagerborg-kirke': fagerborg, 'frogner-kirke': frogner, 'ris-kirke': ris };
/** They stand on hills, and their towers are seen from far off. */
const SIGHT: Record<Weather, number> = { clear: 1500, rain: 480, snow: 330 };
/** The brick is the dark red of the town hall. */
const TINT: Partial<Record<Skin, THREE.Color>> = { brick: new THREE.Color(1.02, 1.62, 1.72) }, WHITE = new THREE.Color(1, 1, 1);
type Mats = Record<Skin | 'snow', THREE.MeshStandardMaterial>;

/** Kampen kirke, Vålerenga kirke, Fagerborg kirke, Frogner kirke and Ris kirke: see churches/plan.ts. Made the first time somebody comes near one of them. */
export class Churches implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private mats?: Mats;
  private weather: Weather = 'clear';
  private readonly places: { site: Site; x: number; z: number; group: THREE.Group; solid: THREE.Mesh; work?: Generator<void>; roofs: { mesh: THREE.Mesh; skin: Skin }[] }[] = [];

  constructor() {
    for (const site of SITES) {
      const [x, z] = onMap(site, 22, 0), group = new THREE.Group(), turn = turnOf(site); group.name = site.id; group.visible = false;
      // Out of everybody's reach until the church is made, as the list of what is solid is read once.
      const solid = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3)));
      for (const o of [group, solid]) { o.position.set(site.x, 0, site.z); o.rotation.y = turn; o.updateMatrixWorld(); }
      this.solids.push(solid); this.group.add(group); this.places.push({ site, x, z, group, solid, roofs: [] });
    }
  }

  private materials(): Mats {
    const make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o }), rock = ashlar(), { DoubleSide, BackSide } = THREE;
    const wall = { side: DoubleSide, shadowSide: BackSide } as const; // their far sides cast the shadows, so that sunlit fronts do not shade themselves in stripes
    return {
      brick: make({ map: brick(), ...wall }), yellow: make({ map: granite(), ...wall }), stone: make({ map: rock, ...wall }),
      glass: rooms(make({ map: windows(), roughness: 0.36 }), { shown: 'step(.125, vMapUv.x) * step(vMapUv.x, .625) * step(.75, vMapUv.y)' }),
      decal: make({ map: decals(), side: DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
      top: make({ map: rock, side: DoubleSide }), tiles: make({ map: slate(), side: DoubleSide, roughness: 0.7 }), snow: make({ vertexColors: false, color: '#eef2f6', side: DoubleSide }),
    };
  }
  private *make(p: Churches['places'][number]): Generator<void> {
    if (!this.mats) { this.mats = this.materials(); this.setWeather(this.weather); yield; }
    const model = MODELS[p.site.id](); yield;
    for (const skin of LAYERS) {
      const geometry = merged([{ model, x: 0, z: 0, turn: 0 }], skin); if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, this.mats[skin]); mesh.castShadow = skin !== 'glass' && skin !== 'decal'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      if (skin === 'top' || skin === 'tiles') p.roofs.push({ mesh, skin }); p.group.add(mesh); yield;
    }
    p.solid.geometry = model.collider(); this.setWeather(this.weather);
  }

  setWeather(w: Weather): void {
    this.weather = w; const m = this.mats; if (!m) return; const wet = w === 'rain';
    for (const p of this.places) for (const { mesh, skin } of p.roofs) mesh.material = w === 'snow' ? m.snow : m[skin];
    for (const skin of ['brick', 'yellow', 'stone', 'top', 'tiles'] as const) { m[skin].color.copy(TINT[skin] ?? WHITE).multiplyScalar(wet ? 0.78 : 1); m[skin].roughness = wet ? 0.6 : skin === 'tiles' ? 0.7 : 0.92; }
  }
  update(camera: THREE.Vector3): void {
    for (const p of this.places) {
      const away = Math.hypot(camera.x - p.x, camera.z - p.z), done = p.roofs.length > 0 && !p.work;
      if (!done && away < afar(SIGHT.clear) + 150) { p.work ??= this.make(p); if (share(1) && p.work.next().done) p.work = undefined; }
      p.group.visible = away < afar(SIGHT[this.weather]);
    }
  }
  /** Both at once, for the tests. */
  finish(): void { for (const p of this.places) { p.work ??= this.make(p); while (!p.work.next().done); p.work = undefined; } }
}
