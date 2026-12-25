import * as THREE from 'three';
import { afar } from '../../reach';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { Mesher, type Part } from '../mesh';
import { Terrain } from '../terrain';
import { canvas } from './karljohan/textures';
import { Strollers, type Passing } from './karljohansgate/crowd';
import { BOX, FENCE, SQUARE, fence, rounds, square } from './toyen/plan';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 700, rain: 420, snow: 300 }, /** The benches, from the square. */ CLOSE = 220, CROWD = 140, WORK = 4;
const MIDDLE = SQUARE[0], away = (x: number, z: number): number => Math.hypot(Math.max(0, BOX[0] - x, x - BOX[2]), Math.max(0, BOX[1] - z, z - BOX[3]));

/** Iron bars with spear heads between two rails, 1.5 m of fence to the picture, the rest of it see-through. */
const bars = (): THREE.CanvasTexture => canvas(256, 128, (c) => {
  c.clearRect(0, 0, 256, 128); c.fillStyle = '#ffffff';
  for (let i = 0; i < 10; i++) { const x = i * 25.6 + 10; c.fillRect(x, 8, 5, 120); c.beginPath(); c.moveTo(x - 3, 10); c.lineTo(x + 2.5, 0); c.lineTo(x + 8, 10); c.fill(); }
  c.fillRect(0, 16, 256, 6); c.fillRect(0, 112, 256, 6);
});

/** Tøyen: benches and planters on Tøyen torg with people about, and the iron fence round Botanisk hage. */
export class Toyen implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly near = new THREE.Group();
  private readonly terrain: Terrain;
  private strollers?: Strollers;
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  took = 0; readonly counts = { benches: 0, fence: 0 };

  /** The benches and the fence, for the camera and the walker to bump into: out of everybody's reach until they are made, as the list of them is read once. */
  private readonly hard = [0, 1].map(() => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));

  constructor(private readonly net: NetworkData) { this.terrain = new Terrain(net, import.meta.env.BASE_URL); this.group.add(this.near); this.group.visible = false; for (const m of this.hard) { m.updateMatrixWorld(); this.solids.push(m); } }

  private async start(): Promise<void> {
    this.started = true; const s = this.net.chunkSize, had = new Set(this.net.chunks), keys: string[] = [];
    for (let i = Math.floor(BOX[0] / s); i <= Math.floor(BOX[2] / s); i++) for (let j = Math.floor(BOX[1] / s); j <= Math.floor(BOX[3] / s); j++) if (had.has(`${i}_${j}`)) keys.push(`${i}_${j}`);
    try { await Promise.all(keys.map((k) => this.terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.make();
  }

  private *make(): Generator<void> {
    const g = (x: number, z: number): number => this.terrain.height(x, z) ?? 20, roads = [...this.terrain.cells.values()].flatMap((c) => c.data?.roads ?? []);
    const things = new Mesher(...MIDDLE); this.counts.benches = square(things, g); yield;
    this.solid(0, this.add(this.near, things.part(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), true, MIDDLE)); yield;
    const rail = new Mesher(...FENCE[0], true); this.counts.fence = yield* fence(rail, roads, g); yield;
    const map = bars(); map.wrapS = THREE.RepeatWrapping; map.repeat.set(1 / 1.5, 1);
    this.solid(1, this.add(this.group, rail.part(), new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.6 }), true, FENCE[0])); yield;
    this.strollers = new Strollers(g, new THREE.Vector3(MIDDLE[0], g(...MIDDLE), MIDDLE[1]), rounds(), 40); this.strollers.dress(this.weather); this.near.add(this.strollers.mesh);
  }
  private solid(i: number, m?: THREE.Mesh): void { if (!m) return; this.hard[i].geometry = m.geometry; this.hard[i].position.copy(m.position); this.hard[i].updateMatrixWorld(); }
  private add(to: THREE.Group, part: Part | undefined, mat: THREE.Material, cast: boolean, at: readonly [number, number]): THREE.Mesh | undefined {
    if (!part) return undefined;
    const m = new THREE.Mesh(geometry(part), mat); m.position.set(at[0], 0, at[1]); m.castShadow = cast; m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; to.add(m); return m;
  }

  setWeather(w: Weather): void { const changed = w !== this.weather; this.weather = w; if (changed) this.strollers?.dress(w); }

  update(camera: THREE.Vector3, dt = 0, passing?: readonly Passing[]): void {
    const far = away(camera.x, camera.z), here = Math.hypot(camera.x - MIDDLE[0], camera.z - MIDDLE[1]);
    this.group.visible = far < afar(SIGHT[this.weather]); this.near.visible = here < CLOSE;
    if (far < afar(SIGHT.clear) + 150) { if (!this.started) void this.start(); else if (this.work) this.toil(share(WORK)); }
    if (!this.strollers) return;
    if (here < CROWD) this.strollers.update(camera, dt, passing); else this.strollers.mesh.visible = false;
  }
  private toil(budget: number): void {
    const t0 = performance.now(); let t = t0;
    while (this.work && t - t0 < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took = Math.max(this.took, now - t); t = now; }
  }
  /** All of it at once, for the bench and the tests. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }
}
