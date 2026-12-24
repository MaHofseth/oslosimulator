import { flood } from '../shade/flood';
import { afar } from '../reach';
import { rooms } from '../shade/rooms';
import * as THREE from 'three';
import type { NetworkData } from '../map';
import type { Weather } from '../sim/tram';
import { frame, type Builder, type Layer } from './landmarks/builder';
import { nationaltheatret } from './landmarks/nationaltheatret';
import { locate, radhuset, standing } from './landmarks/radhuset';
import { lay, placed } from './steps';
import { stortinget } from './landmarks/stortinget';
import { brick, decals, glass, stone, yellowBrick } from './landmarks/textures';

const SIGHT = 900; // nothing is visible beyond the fog
const LAYERS = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'] as const;

/** Where a building stands and what it is built by. The bearings are those of the main fronts, in degrees. */
const MODELS: Record<string, (p: number[]) => { x: number; z: number; turn: number; model: Builder }> = {
  radhuset: (p) => { const at = locate(p), s = standing(at.plan), on = placed(at, s.flights, s.landings); lay(on.flights, on.landings); return { ...at, model: radhuset(at.plan) }; }, // CLEAN2: steps to stand on
  stortinget: (p) => ({ ...frame(p, 300), model: stortinget() }),
  nationaltheatret: (p) => ({ ...frame(p, 120), model: nationaltheatret() }),
};

/**
 * Buildings with a model of their own. To add one, give it an id in NetworkData.landmarks, write a module beside
 * landmarks/radhuset.ts that fills a Builder, and enter it in MODELS.
 */
export class Landmarks {
  readonly group = new THREE.Group();
  /** Coarse boxes for the camera to collide with. They are never drawn. */
  readonly solids: THREE.Object3D[] = [];
  private readonly models: { group: THREE.Object3D; at: THREE.Vector3; radius: number }[] = [];
  private readonly tops: THREE.Mesh[] = [];
  private readonly mat: Record<Layer | 'snow', THREE.MeshStandardMaterial>;

  constructor(net: NetworkData) {
    // Both sides are drawn on masonry so that hairline gaps between strips of wall show more wall, not sky.
    const make = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const places = (net.landmarks ?? []).filter((l) => MODELS[l.id]), rock = places.length ? stone() : null;
    this.mat = {
      brick: flood(make({ map: places.some((l) => l.id === 'radhuset') ? brick() : null, side: THREE.DoubleSide }), 'radhuset'),
      yellow: flood(make({ map: places.some((l) => l.id !== 'radhuset') ? yellowBrick() : null, side: THREE.DoubleSide }), 'nationaltheatret', 'stortinget'),
      stone: flood(make({ map: rock, side: THREE.DoubleSide }), 'nationaltheatret', 'stortinget', 'radhuset'),
      glass: rooms(make({ map: places.length ? glass() : null, roughness: 0.35 })),
      decal: make({ map: places.length ? decals() : null, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
      top: make({ map: rock, shadowSide: THREE.DoubleSide }), // seen from the sun, or roofs would let light through
      snow: make({ vertexColors: false, color: '#eef2f6', shadowSide: THREE.DoubleSide }),
    };
    for (const place of places) {
      const { x, z, turn, model } = MODELS[place.id](place.p), group = new THREE.Group();
      group.name = place.id;
      group.position.set(x, 0, z);
      group.rotation.y = turn;
      for (const layer of LAYERS) {
        if (!model.has(layer)) continue;
        const mesh = new THREE.Mesh(model.geometry(layer), this.mat[layer]);
        mesh.castShadow = layer !== 'glass' && layer !== 'decal';
        mesh.receiveShadow = true;
        if (layer === 'top') this.tops.push(mesh);
        group.add(mesh);
      }
      const solid = new THREE.Mesh(model.collider());
      solid.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z));
      solid.updateMatrixWorld();
      this.solids.push(solid);
      this.group.add(group);
      const sphere = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
      this.models.push({ group, at: sphere.center, radius: sphere.radius });
    }
  }

  setWeather(w: Weather): void {
    for (const t of this.tops) t.material = w === 'snow' ? this.mat.snow : this.mat.top;
    // Wet masonry is darker and shines a little.
    const wet = w === 'rain';
    for (const m of [this.mat.brick, this.mat.yellow, this.mat.stone, this.mat.top]) { m.color.setScalar(wet ? 0.78 : 1); m.roughness = wet ? 0.7 : 0.92; }
  }

  update(camera: THREE.Vector3): void {
    for (const m of this.models) m.group.visible = camera.distanceTo(m.at) < afar(SIGHT) + m.radius;
  }
}
