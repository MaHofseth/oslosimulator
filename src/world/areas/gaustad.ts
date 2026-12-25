import * as THREE from 'three';
import { afar } from '../../reach';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { DeckLook, geometry } from '../decks/model';
import { PALETTES } from '../palette';
import { Terrain } from '../terrain';
import { build, columns, covered, slab, wall, type Built } from './gaustad/model';
import { BACK, fromStreet } from './gaustad/plan';
import { setts } from './karljohansgate/textures';
import { share } from '../turns';

const PLACE = [-585, -3038, 55] as const, SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 };
/** Milliseconds of building for one frame. */
const WORK = 4;

/** The bridge that carries Ring 3 over the stop Gaustadalléen, where lines 17 and 18 turn. Made when the tram comes near; its walls are there from the start. */
export class Gaustad implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly terrain: Terrain;
  private look?: DeckLook;
  private grass?: THREE.MeshStandardMaterial; private cobbles?: THREE.MeshStandardMaterial;
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData) {
    this.terrain = new Terrain(net, import.meta.env.BASE_URL);
    const pos: number[] = [], plane = (ax: number, az: number, bx: number, bz: number, low: number, a: number, b = a): void => { pos.push(ax, low, az, bx, low, bz, bx, b, bz, ax, low, az, bx, b, bz, ax, a, az); };
    const l = wall(), [from, to] = covered(BACK);
    for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], up = a.under && b.under ? 0 : 1.05; plane(a.x, a.z, b.x, b.z, 98, a.top + up, b.top + up); }
    for (let i = 0; i < 12; i++) { const [a, b] = [i, i + 1].map((k) => fromStreet(from + ((to - from) * k) / 12, BACK)); plane(...a, ...b, 103, slab(...a)! + 0.4, slab(...b)! + 0.4); }
    for (const [x, z, top] of columns()) for (let k = 0; k < 6; k++) { const at = (n: number): [number, number] => [x + Math.cos((n * Math.PI) / 3) * 0.37, z + Math.sin((n * Math.PI) / 3) * 0.37]; plane(...at(k), ...at(k + 1), 98, top); }
    const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.updateMatrixWorld(); this.solids.push(m);
  }

  private async start(): Promise<void> {
    this.started = true;
    try { await Promise.all(['-2_-7', '-2_-6'].map((k) => this.terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.make();
  }
  private *make(): Generator<void> {
    const built = yield* build(this.net, (x, z) => this.terrain.drawn(x, z) ?? 99);
    yield; this.cobbles = new THREE.MeshStandardMaterial({ map: setts(), vertexColors: true, roughness: 1 });
    yield; this.show(built);
  }

  private show({ works, grass, cobbles, fence }: Built): void {
    const plain = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...o });
    this.look = new DeckLook(); this.grass = plain({});
    (this.look.mats.stone as THREE.MeshStandardMaterial).emissive.set('#141519'); // light from the street, and from the lamps, on the underside
    this.look.mats.road.shadowSide = THREE.DoubleSide; // or sunlight creeps in between slab and walls
    const add = (part: ReturnType<typeof grass.part>, mat: THREE.Material): void => {
      if (!part) return;
      const m = new THREE.Mesh(geometry(part), mat); m.position.set(works.x0, 0, works.z0); m.receiveShadow = true; this.group.add(m);
    };
    this.group.add(...this.look.meshes(works));
    add(grass.part(), this.grass); add(cobbles.part(), this.cobbles!);
    add(fence.part(), plain({ color: '#7d8589', transparent: true, opacity: 0.2, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }));
    for (const m of this.group.children) { m.updateMatrix(); m.matrixAutoUpdate = false; m.updateMatrixWorld(true); }
    this.setWeather(this.weather);
  }

  setWeather(w: Weather): void {
    this.weather = w; this.look?.setWeather(w);
    this.grass?.color.set(PALETTES[w].green).lerp(new THREE.Color(PALETTES[w].land), 0.3); // mown late, like the land around
    this.cobbles?.color.set(w === 'rain' ? '#a5a5a5' : '#ffffff'); // no snow falls under the bridge
  }

  private toil(budget: number): void {
    const from = performance.now(); let last = from;
    while (this.work && last - from < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }

  update(camera: THREE.Vector3): void {
    const away = Math.hypot(camera.x - PLACE[0], camera.z - PLACE[1]) - PLACE[2];
    if (away < afar(SIGHT.clear) + 150) { if (!this.started) void this.start(); else if (this.work) this.toil(share(WORK)); }
    this.group.visible = away < afar(SIGHT[this.weather]);
  }
}
