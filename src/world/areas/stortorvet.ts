import { rooms } from '../../shade/rooms';
import { afar } from '../../reach';
import * as THREE from 'three';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { brick, yellowBrick } from '../landmarks/textures';
import { frame } from '../landmarks/builder';
import { ORIGIN as BAZAAR, basarene } from './stortorvet/basarene';
import { borsen } from './stortorvet/borsen';
import { gamlebyen, paulus, vestreAker } from './stortorvet/churches';
import { domkirken } from './stortorvet/domkirken';
import { ekeberg } from './stortorvet/ekeberg';
import { glasmagasinet } from './stortorvet/glasmagasinet';
import { LAYERS, merged, type Model, type Part, type Skin } from './stortorvet/kit';
import { ORIGIN as SQUARE, square } from './stortorvet/square';
import { ashlar, decals, pantiles, windows } from './stortorvet/textures';

/** Places joined into one geometry per material, and how far away they can be seen over the roofs around them. */
const SITES: { id: string; sight: number; parts: [id: string, bearing: number, model: () => Model][] }[] = [
  { id: 'stortorvet', sight: 900, parts: [['domkirken', 295, domkirken], ['glasmagasinet', 215, glasmagasinet], ['basarene', NaN, basarene], ['square', NaN, square]] },
  { id: 'borsen', sight: 450, parts: [['borsen', 30, borsen]] },
  { id: 'paulus-kirke', sight: 900, parts: [['paulus-kirke', 90, paulus]] },
  { id: 'gamlebyen-kirke', sight: 700, parts: [['gamlebyen-kirke', 95, gamlebyen]] },
  { id: 'vestre-aker-kirke', sight: 900, parts: [['vestre-aker-kirke', 265, vestreAker]] },
  { id: 'ekebergrestauranten', sight: 900, parts: [['ekebergrestauranten', 15, ekeberg]] },
];
/** Drawn in map directions around a point of their own, not from one footprint. */
const FREE: Record<string, { at: { x: number; z: number }; needs: string }> = { basarene: { at: BAZAAR, needs: 'basarene-1' }, square: { at: SQUARE, needs: 'glasmagasinet' } };

/** The brick is the dark red of the town hall; the brick here is lighter and more orange. */
const WHITE = new THREE.Color(1, 1, 1), TINT: Partial<Record<Skin, THREE.Color>> = { brick: new THREE.Color(1.25, 1.75, 1.75) };

/** Stortorvet and the cathedral, the exchange, and the churches along the lines east and north. */
export class Stortorvet implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly places: { group: THREE.Object3D; sphere: THREE.Sphere; sight: number }[] = [];
  private readonly roofs: { mesh: THREE.Mesh; skin: Skin }[] = [];
  private readonly mat: Record<Skin | 'snow', THREE.MeshStandardMaterial>;

  constructor(net: NetworkData) {
    const make = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const rock = ashlar(), { DoubleSide, BackSide } = THREE;
    // Walls are drawn from both sides, as one looks into the arcades. Their far sides cast the shadows, so that sunlit fronts do not shade themselves in stripes.
    this.mat = {
      brick: make({ map: brick(), color: TINT.brick, side: DoubleSide, shadowSide: BackSide }), yellow: make({ map: yellowBrick(), side: DoubleSide, shadowSide: BackSide }), stone: make({ map: rock, side: DoubleSide, shadowSide: BackSide }),
      glass: rooms(make({ map: windows(), roughness: 0.36 }), { shown: 'step(.125, vMapUv.x) * step(vMapUv.x, .625) * step(.75, vMapUv.y)' }),
      decal: make({ map: decals(), side: DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
      top: make({ map: rock, side: DoubleSide }), tiles: make({ map: pantiles(), side: DoubleSide, roughness: 0.6 }),
      snow: make({ vertexColors: false, color: '#eef2f6', side: DoubleSide }),
    };
    const marks = new Map((net.landmarks ?? []).map((l) => [l.id as string, l]));
    for (const { id, sight, parts } of SITES) {
      const built = parts.flatMap(([name, bearing, model]): Part[] => {
        const free = FREE[name], mark = marks.get(free?.needs ?? name);
        return mark ? [free ? { ...free.at, turn: 0, model: model() } : { ...frame(mark.p, bearing), model: model() }] : [];
      });
      if (!built.length) continue;
      const group = new THREE.Group();
      group.name = id;
      for (const skin of LAYERS) {
        const geometry = merged(built, skin);
        if (!geometry) continue;
        const mesh = new THREE.Mesh(geometry, this.mat[skin]);
        mesh.castShadow = skin !== 'glass' && skin !== 'decal';
        mesh.receiveShadow = true;
        if (skin === 'top' || skin === 'tiles') this.roofs.push({ mesh, skin });
        group.add(mesh);
      }
      for (const { model, x, z, turn } of built) {
        const solid = new THREE.Mesh(model.collider());
        solid.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z));
        solid.updateMatrixWorld();
        this.solids.push(solid);
      }
      this.group.add(group);
      this.places.push({ group, sight, sphere: new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()) });
    }
  }

  setWeather(w: Weather): void {
    for (const { mesh, skin } of this.roofs) mesh.material = w === 'snow' ? this.mat.snow : this.mat[skin];
    // Wet masonry is darker and shines a little.
    const wet = w === 'rain';
    for (const skin of ['brick', 'yellow', 'stone', 'top'] as const) { this.mat[skin].color.copy(TINT[skin] ?? WHITE).multiplyScalar(wet ? 0.78 : 1); this.mat[skin].roughness = wet ? 0.7 : 0.92; }
    this.mat.tiles.roughness = wet ? 0.35 : 0.6;
  }

  update(camera: THREE.Vector3): void {
    for (const p of this.places) p.group.visible = camera.distanceTo(p.sphere.center) < afar(p.sight) + p.sphere.radius;
  }
}
