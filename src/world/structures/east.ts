import { afar } from '../../reach';
/**
 * Bridges and tunnels of the tram lines east and south of the middle of town that are not drawn by a part of town of their own (see the list
 * in tests/structures-east.test.ts). For now: Dronning Eufemias gate over Akerselva at Bjørvika (mouth/).
 */
import * as THREE from 'three';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { DeckLook, geometry } from '../decks/model';
import { riverMaterial, tintRiver } from '../areas/akerselva/water';
import { Terrain } from '../terrain';
import { roadbed } from '../land';
import { lay } from '../steps';
import { SITE, flights } from './mouth/land';
import { AT, build } from './mouth/model';

const NEAR = 900, SIGHT: Record<Weather, number> = { clear: 800, rain: 480, snow: 340 };

export class East implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly look = new DeckLook();
  private readonly water = riverMaterial();
  private readonly wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  private readonly terrain: Terrain;
  private started = false;
  private weather: Weather = 'clear';

  constructor(net: NetworkData) { this.terrain = new Terrain(net, import.meta.env.BASE_URL); this.group.visible = false; }

  setWeather(w: Weather): void { this.weather = w; this.look.setWeather(w); tintRiver(this.water, w); this.wood.color.set(w === 'snow' ? '#dfe3e6' : w === 'rain' ? '#9a958e' : '#ffffff'); }

  private async start(): Promise<void> {
    this.started = true;
    try { await this.terrain.load('3_2'); } catch { this.started = false; return; } // tried again on the next frame
    // CLEAN2: with the paths and streets laid into it as the ground has them, so that the wall behind the boardwalk comes up to the land there.
    const land = (x: number, z: number): number => roadbed(x, z, SITE.surface(x, z, this.terrain.height(x, z) ?? 4)), { works, water, wood } = build(land);
    lay(flights(land)); // CLEAN2: the steps up the bank, to stand on
    for (const m of this.look.meshes(works)) this.group.add(m);
    for (const [part, mat] of [[water.part(), this.water], [wood.part(), this.wood]] as const) {
      if (!part) continue;
      const m = new THREE.Mesh(geometry(part), mat); m.position.set(AT[0], 0, AT[1]); m.receiveShadow = true; m.castShadow = mat === this.wood; this.group.add(m);
    }
    for (const o of this.group.children) { o.updateMatrix(); o.matrixAutoUpdate = false; }
  }

  update(camera: THREE.Vector3): void {
    const away = Math.hypot(camera.x - AT[0], camera.z - AT[1]);
    if (away < afar(NEAR) && !this.started) void this.start();
    this.group.visible = away < afar(SIGHT[this.weather]);
  }
}
