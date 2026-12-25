import * as THREE from 'three';
import { insides } from '../../shade/dark';
import { afar } from '../../reach';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { DeckLook, Works, geometry } from '../decks/model';
import { Mesher } from '../mesh';
import { share } from '../turns';

const NEAR = 900, SIGHT: Record<Weather, number> = { clear: 800, rain: 480, snow: 330 };

/** A road under other roads, with its cutting, tunnels and bridges (cuts/ and decks.ts) and nothing else. Made when somebody comes near. */
export class Underpass implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private look?: DeckLook;
  private work?: Generator<void>;
  private ready = false;
  private weather: Weather = 'clear';

  constructor(private readonly at: readonly [x: number, z: number], /** `inner` is for the insides of tunnels. */ private readonly build: (works: Works, inner: Mesher) => Generator<void>) {}

  private *make(): Generator<void> {
    const works = new Works(...this.at), inner = new Mesher(...this.at); yield* this.build(works, inner); yield;
    this.look = new DeckLook(); this.setWeather(this.weather); yield;
    for (const m of this.look.meshes(works)) { this.group.add(m); yield; }
    const part = inner.part(); if (!part) return;
    const m = new THREE.Mesh(geometry(part), insides()); m.position.set(this.at[0], 0, this.at[1]); m.updateMatrix(); m.matrixAutoUpdate = false; this.group.add(m);
  }
  setWeather(w: Weather): void { this.weather = w; this.look?.setWeather(w); }
  update(camera: THREE.Vector3): void {
    const away = Math.hypot(camera.x - this.at[0], camera.z - this.at[1]); if (away < afar(NEAR)) { this.work ??= this.make(); if (!this.ready && share(2)) this.ready = !!this.work.next().done; }
    this.group.visible = away < afar(SIGHT[this.weather]);
  }
}
