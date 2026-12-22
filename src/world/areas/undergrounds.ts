/** The metro's stations under the middle of town, dressed and with their ways up to the street (undergrounds/). Each is made when somebody comes near. */
import * as THREE from 'three';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import { indoors } from '../../shade/dark';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { Boards } from '../metro/furniture';
import { Mesher } from '../mesh';
import { station, type Kit } from './undergrounds/model';
import { STATIONS, underground } from './undergrounds/plan';

const NEAR = 450, SIGHT = 600;

/** Below ground the sun never shines, and the sky comes in only by the lamps' light; a glow all over stands in for the many tubes. */
function looks(): Record<keyof Kit, THREE.Material> {
  const m = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, ...o });
  return {
    wall: indoors(m({ emissive: '#262626' }), 0, 0.55), steel: indoors(m({ roughness: 0.45, metalness: 0.3, emissive: '#1a1a1a' }), 0, 0.55), lamp: new THREE.MeshBasicMaterial({ color: '#fff4e2', side: THREE.DoubleSide }),
    stone: m({ roughness: 0.9 }), metal: m({ roughness: 0.45, metalness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ color: '#b9d0d2', transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }),
  };
}

class Place {
  readonly group = new THREE.Group();
  private work?: Generator<void>;
  constructor(readonly name: string, readonly x: number, readonly z: number, private readonly make: (p: Place) => Generator<void>) {}
  update(camera: THREE.Vector3): void {
    const away = Math.hypot(camera.x - this.x, camera.z - this.z);
    if (away < NEAR) { this.work ??= this.make(this); this.work.next(); }
    this.group.visible = away < SIGHT;
  }
}

export class Undergrounds implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly places: Place[];
  private mats?: Record<keyof Kit, THREE.Material>;

  constructor(net: NetworkData) {
    const u = underground(net);
    this.places = STATIONS.flatMap((s) => {
      const pts = u.halls.filter((h) => h.station === s.name).flatMap((h) => h.wall);
      if (!pts.length) return [];
      const x = pts.reduce((a, p) => a + p.x, 0) / pts.length, z = pts.reduce((a, p) => a + p.z, 0) / pts.length;
      const place = new Place(s.name, x, z, (p) => this.build(u, p));
      this.group.add(place.group);
      return [place];
    });
  }

  private *build(u: ReturnType<typeof underground>, p: Place): Generator<void> {
    const kit: Kit = { wall: new Mesher(p.x, p.z), steel: new Mesher(p.x, p.z), lamp: new Mesher(p.x, p.z), stone: new Mesher(p.x, p.z), metal: new Mesher(p.x, p.z), glass: new Mesher(p.x, p.z) };
    const boards = new Boards([p.name, 'T'], p.x, p.z);
    station(u, p.name, kit, boards); yield;
    this.mats ??= looks();
    for (const k of Object.keys(kit) as (keyof Kit)[]) {
      const part = kit[k].part(); if (!part) continue;
      const mesh = new THREE.Mesh(geometry(part), this.mats[k]);
      mesh.position.set(p.x, 0, p.z); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.receiveShadow = k === 'stone' || k === 'metal'; mesh.castShadow = k === 'stone' || k === 'metal';
      p.group.add(mesh); yield;
    }
    p.group.add(boards.mesh());
  }

  setWeather(w: Weather): void { void w; }
  update(camera: THREE.Vector3): void { for (const p of this.places) p.update(camera); }
}
