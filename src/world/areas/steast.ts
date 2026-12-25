import * as THREE from 'three';
import { afar } from '../../reach';
import { lamps } from '../../shade/lamps';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { brick } from '../landmarks/textures';
import { share } from '../turns';
import { boler } from './steast/boler';
import { brynseng } from './steast/brynseng';
import { helsfyr, helsfyrEast } from './steast/helsfyr';
import { linderud } from './steast/linderud';
import { manglerud } from './steast/manglerud';
import { mortensrud } from './steast/mortensrud';
import { oppsal } from './steast/oppsal';
import { ryen } from './steast/ryen';
import { SKINS, type Skin, type Station } from './steast/kit';
import { concrete, grain, mesh, panes, seams, signs } from './steast/pictures';
import { SITES, onMap, turnOf, type Site } from './steast/plan';

const MODELS: Record<string, () => Station> = { 'helsfyr-vest': helsfyr, 'helsfyr-ost': helsfyrEast, brynseng, manglerud, ryen, mortensrud, oppsal, boler, linderud };
const SIGHT: Record<Weather, number> = { clear: 900, rain: 420, snow: 300 };
/** The brick is redder and lighter than the town hall's, and the concrete as grey as that of the bridges. */
const TINT: Partial<Record<Skin, THREE.Color>> = { brick: new THREE.Color(1.04, 1.12, 1.14), yellow: new THREE.Color(0.96, 1, 1.07) }, WHITE = new THREE.Color(1, 1, 1);
type Mats = Record<Skin | 'snow', THREE.MeshStandardMaterial>;

/** Station houses of the metro in the east: see steast/plan.ts. Each is made the first time somebody comes near it. */
export class StationsEast implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private mats?: Mats;
  private weather: Weather = 'clear';
  private readonly places: { site: Site; group: THREE.Group; solid: THREE.Mesh; work?: Generator<void>; done: boolean; roofs: { mesh: THREE.Mesh; skin: Skin }[] }[] = [];

  constructor() {
    for (const site of SITES) if (MODELS[site.id]) {
      const group = new THREE.Group(), turn = turnOf(site); group.name = site.id; group.visible = false;
      // Out of everybody's reach until the house is made, as the list of what is solid is read once.
      const solid = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3)));
      for (const o of [group, solid]) { o.position.set(site.x, 0, site.z); o.rotation.y = turn; o.updateMatrixWorld(); }
      this.solids.push(solid); this.group.add(group); this.places.push({ site, group, solid, done: false, roofs: [] });
    }
  }

  private materials(): Mats {
    const make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o }), { DoubleSide, BackSide } = THREE;
    const wall = { side: DoubleSide, shadowSide: BackSide } as const; // their far sides cast the shadows, so that sunlit fronts do not shade themselves in stripes
    return {
      brick: make({ map: brick(), ...wall }), yellow: make({ map: concrete(), ...wall }), stone: make({ ...wall, roughness: 0.7 }), glass: rooms(make({ map: panes(), roughness: 0.3 }), { many: 0.85 }),
      decal: make({ map: signs(), side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), top: make({ map: grain(), side: DoubleSide }), tiles: make({ map: seams(), side: DoubleSide, roughness: 0.5, metalness: 0.25 }),
      sheer: make({ color: '#b9cdd6', side: DoubleSide, transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.15 }), net: make({ map: mesh(), side: DoubleSide, transparent: true, depthWrite: false, roughness: 0.6 }), snow: make({ vertexColors: false, color: '#eef2f6', side: DoubleSide }),
    };
  }
  private *make(p: StationsEast['places'][number]): Generator<void> {
    if (!this.mats) { this.mats = this.materials(); this.setWeather(this.weather); yield; }
    const model = MODELS[p.site.id](); yield;
    for (const skin of SKINS) {
      const geometry = model.shapes(skin); if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, this.mats[skin]); mesh.castShadow = skin !== 'glass' && skin !== 'decal' && skin !== 'sheer' && skin !== 'net'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      if (skin === 'top' || skin === 'tiles') p.roofs.push({ mesh, skin }); p.group.add(mesh); yield;
    }
    for (const [u, y, v] of model.lamps) { const [x, z] = onMap(p.site, u, v); lamps.add(x, y, z, { power: 0.8 }); }
    p.solid.geometry = model.collider(); p.done = true; this.setWeather(this.weather);
  }

  setWeather(w: Weather): void {
    this.weather = w; const m = this.mats; if (!m) return; const wet = w === 'rain';
    for (const p of this.places) for (const { mesh, skin } of p.roofs) mesh.material = w === 'snow' ? m.snow : m[skin];
    for (const skin of ['brick', 'yellow', 'stone', 'top', 'tiles'] as const) { m[skin].color.copy(TINT[skin] ?? WHITE).multiplyScalar(wet ? 0.76 : 1); m[skin].roughness = wet ? 0.5 : skin === 'tiles' ? 0.5 : skin === 'stone' ? 0.7 : 0.92; }
  }
  update(camera: THREE.Vector3): void {
    for (const p of this.places) {
      const away = Math.hypot(camera.x - p.site.x, camera.z - p.site.z);
      if (!p.done && away < afar(SIGHT.clear) + 100) { p.work ??= this.make(p); if (share(1)) p.work.next(); }
      p.group.visible = away < afar(SIGHT[this.weather]);
    }
  }
  /** All at once, for the tests. */
  finish(): void { for (const p of this.places) { p.work ??= this.make(p); while (!p.work.next().done); } }
}
