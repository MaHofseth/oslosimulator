import { afar } from '../../reach';
/** The metro's stations under the middle of town, dressed and with their ways up to the street (undergrounds/). Each is made when somebody comes near. */
import * as THREE from 'three';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import { underground } from '../../shade/dark';
import { Lit } from '../../shade/lamplit';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { DRESSED, type Dressed } from './undergrounds/dressed';
import { MATERIALS, rooms, type Kit, type Rooms } from './undergrounds/parts';
import { deck, slabs, tiles, web } from './undergrounds/pictures';
import { sides } from './undergrounds/shells';
import { share } from '../turns';

const NEAR = 450, SIGHT = 600;

/** Below ground neither the sun nor the sky shines, but the many tubes: how strong, by day and by night. */
const TUBES = 2.9;
function looks(): Record<keyof Kit, THREE.Material> {
  const m = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, ...o });
  return {
    wall: underground(m({}), TUBES), steel: underground(m({ roughness: 0.45, metalness: 0.3 }), TUBES), lamp: new THREE.MeshBasicMaterial({ color: '#fff4e2', side: THREE.DoubleSide }),
    stone: m({ roughness: 0.9 }), metal: m({ roughness: 0.45, metalness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ color: '#b9d0d2', transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }),
  };
}

/** The same with those that have pictures on them (undergrounds/parts.ts). */
function ownLooks(): Record<(typeof MATERIALS)[number], THREE.Material> {
  const m = (map: THREE.Texture, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => underground(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, ...o }), TUBES);
  return { ...looks(), lit: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), tile: m(tiles(), { roughness: 0.35 }), deck: m(deck(), { roughness: 0.5 }), slab: m(slabs(), { roughness: 0.8 }), web: m(web(), { alphaTest: 0.5 }) };
}

class Place {
  readonly group = new THREE.Group();
  private work?: Generator<void>;
  private ready = false;
  constructor(readonly name: string, readonly x: number, readonly z: number, private readonly make: (p: Place) => Generator<void>) {}
  update(camera: THREE.Vector3): void {
    const away = Math.hypot(camera.x - this.x, camera.z - this.z);
    if (away < afar(NEAR)) { this.work ??= this.make(this); if (!this.ready && share(2)) this.ready = !!this.work.next().done; }
    this.group.visible = away < afar(SIGHT);
  }
}

export class Undergrounds implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly places: Place[] = [];
  private own?: ReturnType<typeof ownLooks>;
  /** The boards with clocks and departures on them, which go on. */
  private readonly live: { place: Place; faces: Rooms['faces'] }[] = [];

  constructor(net: NetworkData) {
    this.places = DRESSED.flatMap((s) => {
      const pts = sides(net, s.station).flatMap((h) => h.track);
      if (!pts.length) return [];
      const place = new Place(s.station, pts.reduce((a, p) => a + p.x, 0) / pts.length, pts.reduce((a, p) => a + p.z, 0) / pts.length, (p) => this.dress(net, s, p));
      this.group.add(place.group);
      return [place];
    });
  }

  /** A station that draws its own halls. */
  private *dress(net: NetworkData, s: Dressed, p: Place): Generator<void> {
    const kit = rooms(p.x, p.z);
    s.draw(net, kit); yield;
    this.own ??= ownLooks();
    // Light falls off from the rows of lamps towards the corners, some corners in each picture.
    const lit = Lit.from(kit.lamp);
    for (const k of ['wall', 'steel', 'tile', 'deck', 'slab', 'web', 'lit'] as const) for (let i = 0; i < kit[k].count; i += 2500) { lit.shade(kit[k], i, Math.min(kit[k].count, i + 2500), k === 'lit' ? 0.55 : 0.38); yield; }
    for (const k of MATERIALS) {
      const part = kit[k].part(); if (!part) continue;
      const mesh = new THREE.Mesh(geometry(part), this.own[k]), street = k === 'stone' || k === 'metal';
      mesh.position.set(p.x, 0, p.z); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.receiveShadow = mesh.castShadow = street;
      p.group.add(mesh); yield;
    }
    const boards = kit.faces.mesh(); if (boards) { p.group.add(boards); this.live.push({ place: p, faces: kit.faces }); }
  }

  setWeather(w: Weather): void { void w; }
  update(camera: THREE.Vector3): void { for (const p of this.places) p.update(camera); for (const l of this.live) if (l.place.group.visible) l.faces.tick(); }
}
