import * as THREE from 'three';
import type { NetworkData } from '../map';
import type { Weather } from '../sim/tram';
import { Akershus } from './areas/akershus';
import { BigDipper } from './areas/bigdipper';
import { Bislett } from './areas/bislett';
import { Bjorvika } from './areas/bjorvika';
import { Briskeby } from './areas/briskeby';
import { Ekeberg } from './areas/ekeberg';
import { Frogner } from './areas/frogner';
import { Gaustad } from './areas/gaustad';
import { KarlJohan } from './areas/karljohan';
import { KarlJohansGate } from './areas/karljohansgate';
import type { Passing } from './areas/karljohansgate/crowd';
import { Lokka } from './areas/lokka';
import { OsloS } from './areas/oslos';
import { Sentrum } from './areas/sentrum';
import { Sinsen } from './areas/sinsen';
import { Storgata } from './areas/storgata';
import { Stortorvet } from './areas/stortorvet';
import { Vestbanen } from './areas/vestbanen';

/** A part of town with models of its own. The buildings it draws are listed in LANDMARKS in tools/build-map.mjs. */
export interface Area {
  readonly group: THREE.Object3D;
  /** Coarse shapes for the camera to collide with. They are never drawn. */
  readonly solids: THREE.Object3D[];
  setWeather(w: Weather): void;
  /** `dt` is the time since the last frame, 0 while the game stands still, and `passing` what people in the street make way for. */
  update(camera: THREE.Vector3, dt?: number, passing?: readonly Passing[]): void;
}

export class Areas implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[];
  /** The record shop that can be walked into. */
  readonly dipper: BigDipper;
  private readonly all: Area[];

  constructor(net: NetworkData) {
    this.dipper = new BigDipper(net);
    const square = new KarlJohan(net);
    this.all = [this.dipper, square, new KarlJohansGate(net, square), new Lokka(net, square), new Frogner(net, square), new Vestbanen(net), new Bjorvika(net), new Stortorvet(net), new Briskeby(net, square), new Bislett(net, square), new Gaustad(net), new Ekeberg(net, square), new Akershus(net, square), new Sinsen(), new OsloS(net), new Storgata(net, square), new Sentrum(net, square)];
    this.solids = this.all.flatMap((a) => a.solids);
    this.group.add(...this.all.map((a) => a.group));
  }

  setWeather(w: Weather): void { for (const a of this.all) a.setWeather(w); }
  update(camera: THREE.Vector3, dt = 0, passing?: readonly Passing[]): void { for (const a of this.all) a.update(camera, dt, passing); }
}
