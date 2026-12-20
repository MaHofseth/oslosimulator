import * as THREE from 'three';
import type { NetworkData } from '../../map';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { DeckLook, geometry } from '../decks/model';
import { land } from '../land';
import type { Part } from '../mesh';
import { powder } from '../metro/track';
import { Metro, Paint } from '../metro/train';
import { PALETTES } from '../palette';
import { Terrain } from '../terrain';
import { build, CORNER, HALT, inward, outward, type Built } from './forskningsparken/model';
import { MIDDLE, along } from './forskningsparken/plan';
import { canvas } from './karljohan/textures';
import { noise } from '../landmarks/builder';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 };
/** Milliseconds of building for one frame. */
const WORK = 4;

/** Reddish brick in squares of 2.2 m: 29 courses. */
const brick = (): THREE.CanvasTexture => canvas(512, 512, (c) => {
  const tones = ['#9c6a58', '#90604f', '#a67462', '#865748', '#997063', '#7f5246'], course = 512 / 29, long = 512 / 9; c.fillStyle = '#a3978a'; c.fillRect(0, 0, 512, 512);
  tones.forEach((tone, t) => { c.fillStyle = tone; c.beginPath(); for (let row = 0; row < 29; row++) for (let i = -1; i < 9; i++) if (Math.floor(noise(row * 31.7 + ((i + 9) % 9) * 3.3) * tones.length) === t) c.rect((i + (row % 2) * 0.5) * long + 1, row * course + 1, long - 2, course - 2); c.fill(); });
}, true);

/** The station Forskningsparken, the bridge of the underground over the tram, and its tracks on both sides. Made when somebody comes near. */
export class Forskningsparken implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly terrain: Terrain;
  private look?: DeckLook;
  private stones?: THREE.MeshStandardMaterial; private grass?: THREE.MeshStandardMaterial; private walls?: THREE.MeshStandardMaterial;
  private trains: Metro[] = [];
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData) { this.terrain = new Terrain(net, import.meta.env.BASE_URL); }

  private async start(): Promise<void> {
    this.started = true;
    const s = this.net.chunkSize, keys = new Set(MIDDLE.flatMap(([x, z]) => [-20, 20].flatMap((a) => [-20, 20].map((b) => `${Math.floor((x + a) / s)}_${Math.floor((z + b) / s)}`))));
    const had = new Set(this.net.chunks);
    try { await Promise.all([...keys].filter((k) => had.has(k)).map((k) => this.terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.make();
  }
  private *make(): Generator<void> {
    const built = yield* build(this.net, (x, z) => land(x, z, this.terrain.drawn(x, z) ?? along(MIDDLE, x, z).y - 0.9));
    yield; const map = brick(); yield;
    yield* this.show(built, map);
    const paint = new Paint();
    for (const make of [(): Metro => new Metro(inward, HALT.inward, paint, 1, -1), (): Metro => new Metro(outward, HALT.outward, paint, -1, 25)]) { const t = make(); this.trains.push(t); this.group.add(t.group); yield; }
  }

  private *show({ works, stones, brick, grass, glass, boards }: Built, map: THREE.Texture): Generator<void> {
    const plain = (o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...o });
    this.look = new DeckLook(); this.grass = plain(); this.stones = plain(); this.walls = plain({ map, roughness: 0.95 });
    (this.look.mats.stone as THREE.MeshStandardMaterial).emissive.set('#101114'); // light from the street, and from the lamps, on the underside
    this.look.mats.stone.shadowSide = THREE.DoubleSide; // or sunlight creeps in between the bridge and its walls
    const add = (part: Part | undefined, mat: THREE.Material, cast = false): void => {
      if (!part) return;
      const m = new THREE.Mesh(geometry(part), mat); m.position.set(CORNER[0], 0, CORNER[1]); m.receiveShadow = true; m.castShadow = cast; this.still(m);
    };
    this.setWeather(this.weather);
    for (const m of this.look.meshes(works)) { this.still(m); yield; }
    add(stones.part(), this.stones); yield; add(brick.part(), this.walls, true); add(grass.part(), this.grass); add(glass.part(), rooms(plain({ roughness: 0.2 }), { pane: '1.', many: 1 })); yield;
    this.still(boards.mesh());
  }
  private still(m: THREE.Mesh): void { m.updateMatrix(); m.matrixAutoUpdate = false; this.group.add(m); m.updateMatrixWorld(true); }

  setWeather(w: Weather): void {
    this.weather = w; this.look?.setWeather(w);
    this.stones?.color.setRGB(...powder[w]);
    this.grass?.color.set(PALETTES[w].green).lerp(new THREE.Color(PALETTES[w].land), 0.3); // mown late, like the land around
    this.walls?.color.set(w === 'rain' ? '#b4b0ae' : '#ffffff');
  }

  private toil(budget: number): void {
    const from = performance.now(); let last = from;
    while (this.work && last - from < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }

  update(camera: THREE.Vector3, dt = 0): void {
    const away = along(MIDDLE, camera.x, camera.z).d;
    if (away < SIGHT.clear + 100) { if (!this.started) void this.start(); else if (this.work) this.toil(WORK); }
    this.group.visible = away < SIGHT[this.weather];
    if (this.group.visible) for (const t of this.trains) t.update(dt);
  }
}
