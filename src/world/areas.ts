import * as THREE from 'three';
import { idle } from '../lean';
import type { NetworkData } from '../map';
import type { Weather } from '../sim/tram';
import { Akershus } from './areas/akershus';
import { Akerselva } from './areas/akerselva';
import { BigDipper } from './areas/bigdipper';
import { Bislett } from './areas/bislett';
import { Bjorvika } from './areas/bjorvika';
import { Bogstad } from './areas/bogstad';
import { Briskeby } from './areas/briskeby';
import { Ekeberg } from './areas/ekeberg';
import { Churches } from './areas/churches';
import { LandmarksWest } from './areas/lmwest';
import { StationsEast } from './areas/steast';
import { Liabakken } from './areas/liabakken';
import { LmEast } from './areas/lmeast';
import { StationsWest } from './areas/stwest';
import { Enerhaugen } from './areas/enerhaugen';
import { Eufemia } from './areas/eufemia';
import { filipstad } from './areas/filipstad';
import { Forskningsparken } from './areas/forskningsparken';
import { Frogner } from './areas/frogner';
import { Gaustad } from './areas/gaustad';
import { Frognerparken } from './areas/frognerparken';
import { Gravlund } from './areas/gravlund';
import { Gronland } from './areas/gronland';
import { Homansbyen } from './areas/homansbyen';
import { InTown } from './areas/intown';
import { KarlJohan } from './areas/karljohan';
import { KarlJohansGate } from './areas/karljohansgate';
import type { Passing } from './areas/karljohansgate/crowd';
import { Lokka } from './areas/lokka';
import { Majorstuen } from './areas/majorstuen';
import { North } from './areas/north';
import { OsloS } from './areas/oslos';
import { Sentrum } from './areas/sentrum';
import { Sinsen } from './areas/sinsen';
import { Storgata } from './areas/storgata';
import { skoyen } from './areas/skoyen';
import { Storo } from './areas/storo';
import { Stortorvet } from './areas/stortorvet';
import { Toyen } from './areas/toyen';
import { Trondheimsveien } from './areas/trondheimsveien';
import { Vestbanen } from './areas/vestbanen';
import { Crossings } from './crossings';
import { Undergrounds } from './areas/undergrounds';
import { Roa } from './areas/roa';
import { Saeter } from './areas/saeter';
import { Vista } from './ekebergline/vista';
import { Youngstorget } from './areas/youngstorget';
import { StHanshaugen } from './areas/sthanshaugen';
import { East } from './structures/east';
import { MetroStructures } from './metro/structures';
import { town } from './structures/town';
import { structures as west } from './structures/west';
import { PICTURE, Turns } from './turns';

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
  readonly group = idle(new THREE.Group());
  readonly solids: THREE.Object3D[];
  /** The record shop that can be walked into. */
  readonly dipper: BigDipper;
  /** The barriers at level crossings. */
  readonly crossings: Crossings;
  private readonly all: Area[];
  private readonly turns: Turns<Area>;

  constructor(net: NetworkData) {
    this.dipper = new BigDipper(net);
    const square = new KarlJohan(net);
    this.all = [this.dipper, square, new Bogstad(), new KarlJohansGate(net, square), new Lokka(net, square), new Frogner(net, square), new Vestbanen(net), new Bjorvika(net), new Eufemia(net), new Stortorvet(net), new Briskeby(net, square), new Bislett(net, square), new Gaustad(net), new Forskningsparken(net), new Ekeberg(net, square), new Akershus(net, square), new Sinsen(), new Storo(net), new OsloS(net), new Storgata(net, square), new Sentrum(net, square), new Homansbyen(net, square), new Majorstuen(net, square), new North(net, square), new Trondheimsveien(net), new InTown(net), this.crossings = new Crossings(net), new Vista(), new Saeter(), skoyen(), filipstad(), new Gronland(net), new Enerhaugen(net), new Churches(), new LandmarksWest(), new StationsWest(), new StationsEast(), new Liabakken(), new LmEast(), new Toyen(net), new Undergrounds(net), new Youngstorget(net), new StHanshaugen(net), new Gravlund(net), new Frognerparken(net), new Akerselva(), new East(net), town(net), new MetroStructures(net), west(), new Roa(net)];
    this.turns = new Turns(this.all);
    this.solids = this.all.flatMap((a) => a.solids);
    this.group.add(...this.all.map((a) => a.group));
  }

  setWeather(w: Weather): void { for (const a of this.all) a.setWeather(w); }
  update(camera: THREE.Vector3, dt = 0, passing?: readonly Passing[], build = PICTURE): void { this.turns.take(build, (a) => a.update(camera, dt, passing)); }
  /** Whether something near by is still being put up. */
  get busy(): boolean { return this.turns.busy; }
}
