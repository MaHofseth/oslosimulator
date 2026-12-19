import * as THREE from 'three';
import type { NetworkData } from '../map';
import type { Weather } from '../sim/tram';
import { BigDipper } from './areas/bigdipper';
import { Bjorvika } from './areas/bjorvika';
import { KarlJohan } from './areas/karljohan';
import { Stortorvet } from './areas/stortorvet';
import { Vestbanen } from './areas/vestbanen';

/** A part of town with models of its own. The buildings it draws are listed in LANDMARKS in tools/build-map.mjs. */
export interface Area {
  readonly group: THREE.Object3D;
  /** Coarse shapes for the camera to collide with. They are never drawn. */
  readonly solids: THREE.Object3D[];
  setWeather(w: Weather): void;
  update(camera: THREE.Vector3): void;
}

export class Areas implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[];
  /** The record shop that can be walked into. */
  readonly dipper: BigDipper;
  private readonly all: Area[];

  constructor(net: NetworkData) {
    this.dipper = new BigDipper(net);
    this.all = [this.dipper, new KarlJohan(net), new Vestbanen(net), new Bjorvika(net), new Stortorvet(net)];
    this.solids = this.all.flatMap((a) => a.solids);
    this.group.add(...this.all.map((a) => a.group));
  }

  setWeather(w: Weather): void { for (const a of this.all) a.setWeather(w); }
  update(camera: THREE.Vector3): void { for (const a of this.all) a.update(camera); }
}
