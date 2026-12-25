import * as THREE from 'three';
import { afar } from '../../reach';
import { lamps } from '../../shade/lamps';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { share } from '../turns';
import { colosseum } from './lmwest/colosseum';
import { hotel } from './lmwest/hotel';
import { logs, mesh, seams, signs, soften, whole, type Landmark } from './lmwest/kit';
import { kollen } from './lmwest/kollen';
import { neuf } from './lmwest/neuf';
import { COLOSSEUM, HOTEL, NEUF, SITES, ULLEVAAL, onMap, turnOf, type Site } from './lmwest/plan';
import { nrk } from './lmwest/nrk';
import { skoyentower } from './lmwest/skoyentower';
import { ullevaal } from './lmwest/ullevaal';
import { LAYERS, merged, type Skin } from './stortorvet/kit';
import { ashlar, windows } from './stortorvet/textures';

const MODELS: Record<string, () => Landmark> = { holmenkollbakken: kollen, colosseum, ullevaal, chateauneuf: neuf, holmenkollenhotel: hotel, kringkastingshuset: nrk, skoyentower };
/** How far off they are drawn: for the ski jump, up on its hill, further (`far` in plan.ts). */
const SIGHT: Record<Weather, number> = { clear: 1200, rain: 480, snow: 330 };
/** Lamps in the frames of their places: under the canopies of the cinema and of Chateau Neuf, and along the stadium. */
const LAMPS: readonly (readonly [site: Site, u: number, y: number, v: number])[] = [
  ...[-9, -3, 3, 9].map((u) => [COLOSSEUM, u, 49.2, -35.8] as const),
  ...[17, 25, 33].map((u) => [NEUF, u, 57.2, -1.8] as const),
  ...[-100, 100].flatMap((u) => [-50, 50].map((v) => [ULLEVAAL, u * 1.04, 101.6, v] as const)), ...[-40, -10, 20, 50].map((u) => [ULLEVAAL, u, 101.4, u < 25 && u > -50 ? -81 : 77] as const),
  ...[[8, -3.4], [16.5, -1.2], [27, 0.6], [37, -2], [-1.6, 30], [-9, 46]].map(([u, v]) => [HOTEL, u, 339.6, v] as const),
];
type Mats = Record<Skin | 'timber' | 'snow', THREE.MeshStandardMaterial>;

/** Shines in its own colours as it gets dark, `day` as much by day. */
function shining(m: THREE.MeshStandardMaterial, night: string, day = 0): THREE.MeshStandardMaterial {
  const key = m.customProgramCacheKey();
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * ${day.toFixed(2)};
      #ifdef airNight
      totalEmissiveRadiance += diffuseColor.rgb * ${night} * smoothstep(.1, .6, airNight);
      #endif`);
  };
  m.customProgramCacheKey = () => `${key}|lmwest|${night}|${day}`;
  return m;
}

/** The lit rooms behind windows, but each pane as one: over a front all of glass they would else show as round patches. Needs what `whole` adds. */
function panes(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, renderer) => { before.call(m, s, renderer); s.vertexShader = s.vertexShader.replace('varying vec3 vRoom;', 'varying vec3 vRoom;\nattribute vec3 pane;').replace('vRoom = (modelMatrix * vec4(transformed, 1.))', 'vRoom = (modelMatrix * vec4(pane, 1.))'); };
  m.customProgramCacheKey = () => `${key}|panes`;
  return m;
}

/** Holmenkollbakken, Colosseum kino, Ullevaal stadion, Chateau Neuf, Holmenkollen Park Hotel, Kringkastingshuset and the tower at Skøyen: see lmwest/plan.ts. Each is made the first time somebody comes near it. */
export class LandmarksWest implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private mats?: Mats;
  private weather: Weather = 'clear';
  private readonly places: { site: Site; x: number; z: number; group: THREE.Group; solid: THREE.Mesh; work?: Generator<void>; done: boolean; roofs: { mesh: THREE.Mesh; skin: Skin }[] }[] = [];

  constructor() {
    for (const site of SITES) {
      const [x, z] = onMap(site, ...site.middle), group = new THREE.Group(); group.name = site.id; group.visible = false;
      // Out of everybody's reach until the model is made, as the list of what is solid is read once.
      const solid = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3)));
      for (const o of [group, solid]) { o.position.set(site.x, 0, site.z); o.rotation.y = turnOf(site); o.updateMatrixWorld(); }
      this.solids.push(solid); this.group.add(group); this.places.push({ site, x, z, group, solid, done: false, roofs: [] });
    }
  }

  private materials(): Mats {
    const make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o }), rock = ashlar(), { DoubleSide, BackSide } = THREE;
    const wall = { side: DoubleSide, shadowSide: BackSide } as const; // their far sides cast the shadows, so that sunlit fronts do not shade themselves in stripes
    return {
      yellow: shining(make({ map: mesh(), ...wall, roughness: 0.55, metalness: 0.1 }), 'vec3(.30, .34, .42)'), timber: make({ map: logs(), ...wall }), brick: shining(make({ side: DoubleSide, roughness: 0.5 }), 'vec3(1.5, 1.42, 1.25)'), stone: make({ map: rock, ...wall }),
      glass: panes(rooms(make({ map: windows(), roughness: 0.36, side: DoubleSide }), { shown: 'step(.125, vMapUv.x) * step(vMapUv.x, .625) * step(.75, vMapUv.y)' })),
      decal: shining(make({ map: signs(), side: DoubleSide, transparent: true, alphaTest: 0.2, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), 'vec3(.95)', 0.12),
      top: make({ map: rock, side: DoubleSide }), tiles: make({ map: seams(), side: DoubleSide, roughness: 0.48, metalness: 0.3 }), snow: make({ vertexColors: false, color: '#eef2f6', side: DoubleSide }),
    };
  }
  private *make(p: LandmarksWest['places'][number]): Generator<void> {
    if (!this.mats) { this.mats = this.materials(); this.setWeather(this.weather); yield; }
    const model = MODELS[p.site.id](); yield;
    for (const skin of LAYERS) {
      const geometry = merged([{ model, x: 0, z: 0, turn: 0 }], skin); if (!geometry) continue; if (p.site === COLOSSEUM && skin === 'tiles') soften(geometry); // the dome
      if (skin === 'glass') whole(geometry);
      const mesh = new THREE.Mesh(geometry, this.mats[p.site === HOTEL && skin === 'yellow' ? 'timber' : skin]); mesh.castShadow = skin !== 'glass' && skin !== 'decal'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      if (skin === 'top' || skin === 'tiles') p.roofs.push({ mesh, skin }); p.group.add(mesh); yield;
    }
    for (const [site, u, y, v] of LAMPS) if (site === p.site) { const [x, z] = onMap(site, u, v); lamps.add(x, y, z); }
    p.solid.geometry = model.collider(); p.done = true; this.setWeather(this.weather);
  }

  setWeather(w: Weather): void {
    this.weather = w; const m = this.mats; if (!m) return; const wet = w === 'rain';
    for (const p of this.places) for (const { mesh, skin } of p.roofs) mesh.material = w === 'snow' ? m.snow : m[skin];
    for (const skin of ['yellow', 'timber', 'stone', 'top', 'tiles'] as const) { m[skin].color.setScalar(wet ? 0.78 : 1); m[skin].roughness = (skin === 'yellow' ? 0.55 : skin === 'tiles' ? 0.48 : 0.92) * (wet ? 0.65 : 1); }
  }
  update(camera: THREE.Vector3): void {
    for (const p of this.places) {
      const away = Math.hypot(camera.x - p.x, camera.z - p.z);
      if (!p.done && away < afar(SIGHT.clear * p.site.far) + 150) { p.work ??= this.make(p); if (share(1) && p.work.next().done) p.work = undefined; }
      p.group.visible = away < afar(SIGHT[this.weather] * (this.weather === 'clear' ? p.site.far : 1)) + 190; // from its middle to its ends
    }
  }
  /** All at once, for the tests. */
  finish(): void { for (const p of this.places) if (!p.done) { p.work ??= this.make(p); while (!p.work.next().done); p.work = undefined; } }
}
