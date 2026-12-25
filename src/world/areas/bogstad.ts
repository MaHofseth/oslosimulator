import * as THREE from 'three';
import { afar } from '../../reach';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { shores } from '../lakes';
import { Mesher } from '../mesh';
import { share } from '../turns';
import { PAVILIONS, at, manor, pavilion, pier } from './bogstad/house';
import { LAKES } from './bogstad/plan';
import { letSnow, snowy } from './gravlund/look';
import { LIT, type Set, type Spot } from './gronland/kit';

/** It stands on a hill by the lake and is seen from across the water. */
const SIGHT: Record<Weather, number> = { clear: 1800, rain: 520, snow: 360 }, WORK = 3, AT = at(28, 40).map(Math.round) as [number, number];
const PIERS: Spot[][] = [
  [[-5807, -6279], [-5844, -6260], [-5843, -6258], [-5806, -6277]], [[-5155, -5745], [-5169, -5743], [-5169, -5741], [-5155, -5743]], [[-5282, -5816], [-5285, -5818], [-5270, -5839], [-5268, -5837]],
  [[-5216, -5772], [-5214, -5770], [-5199, -5791], [-5201, -5792]], [[-6656, -6687], [-6660, -6679], [-6658, -6677], [-6654, -6685]],
];

/** Bogstad: the manor, its pavilions, the piers, and the shores of the lakes, over which nobody walks or drives. The water itself is laid in the chunks (lakes.ts). */
export class Bogstad implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[];
  private readonly hard: THREE.Mesh;
  private readonly wallsOf = (l: number[]): THREE.BufferGeometry => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3));
  private work?: Generator<void>;
  private done = false;
  private mats?: { wall: THREE.MeshStandardMaterial; glass: THREE.MeshStandardMaterial };
  private weather: Weather = 'clear';
  /** Milliseconds the longest piece of work took, for tests. */
  took = 0;

  constructor() {
    // Out of everybody's reach until the house is made, as the list of what is solid is read once.
    this.hard = new THREE.Mesh(this.wallsOf([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6])); this.group.visible = false; this.group.name = 'bogstad';
    this.solids = [this.hard, ...shores().map((l) => new THREE.Mesh(this.wallsOf(l)))]; for (const s of this.solids) s.updateMatrixWorld();
  }
  private *make(): Generator<void> {
    const set: Set = { wall: new Mesher(...AT), glass: new Mesher(...AT) }, walls: number[] = [];
    yield* manor(set, walls); for (const { p, y } of PAVILIONS) pavilion(set, p, y, walls); for (const p of PIERS) pier(set, p, LAKES[0].y); yield;
    this.hard.geometry = this.wallsOf(walls); yield;
    this.mats = { wall: snowy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })), glass: rooms(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 }), { pane: LIT, many: 0.5 }) };
    for (const k of ['wall', 'glass'] as const) { const part = set[k].part(); yield; if (!part) continue; const m = new THREE.Mesh(geometry(part), this.mats[k]); m.position.set(AT[0], 0, AT[1]); m.castShadow = k === 'wall'; m.receiveShadow = true; m.updateMatrixWorld(); this.group.add(m); }
    this.done = true; this.setWeather(this.weather);
  }

  setWeather(w: Weather): void { this.weather = w; letSnow(w === 'snow'); this.mats?.wall.color.set(w === 'rain' ? '#b4b4b4' : '#ffffff'); }
  update(camera: THREE.Vector3): void {
    const far = Math.max(0, Math.hypot(camera.x - AT[0], camera.z - AT[1]) - 80); this.group.visible = far < afar(SIGHT[this.weather]);
    if (!this.done && far < afar(SIGHT.clear) + 100) { this.work ??= this.make(); this.toil(share(WORK)); }
  }
  private toil(budget: number): void { const t0 = performance.now(); let t = t0; while (!this.done && t - t0 < budget) { this.work!.next(); const now = performance.now(); this.took = Math.max(this.took, now - t); t = now; } }
  /** All of it at once, for the tests. */
  finish(): void { this.work ??= this.make(); this.toil(Infinity); }
}
