import * as THREE from 'three';
import type { ChunkData, NetworkData } from '../../map';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { inside } from '../index2d';
import { Mesher, type Part } from '../mesh';
import { Boards } from '../metro/furniture';
import { Terrain } from '../terrain';
import { fengsel, footing, kirke, politihuset } from './gronland/buildings';
import { LIT, block, prism, spots, type Set, type Spot } from './gronland/kit';
import { BOX, CHURCH, FENGSEL, KIRKE, MIDDLE, POLITIHUSET } from './gronland/plan';
import { entrance, railing, rounds, shopfronts, stalls } from './gronland/street';
import { Strollers, type Passing } from './karljohansgate/crowd';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, /** The stalls, the signs and the railing, from the square. */ CLOSE = 300, /** People about the square. */ CROWD = 90;
const SQUARE = [1890, 640] as const, WORK = 4;
type Building = ChunkData['buildings'][number];

/** Metres from a point to the box this covers, 0 inside it. */
const away = (x: number, z: number): number => Math.hypot(Math.max(0, BOX[0] - x, x - BOX[2]), Math.max(0, BOX[1] - z, z - BOX[3]));

/**
 * Grønland: Politihuset, Grønland kirke and Botsfengselet in place of the map's plain houses, the greengrocers' awnings and stands along
 * Grønland and round Grønlands torg with people about, the way down to the T-bane from the square, and a railing along Akerselva.
 */
export class Gronland implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly near = new THREE.Group();
  private readonly terrain: Terrain;
  private wall?: THREE.MeshStandardMaterial;
  private strollers?: Strollers;
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  /** Milliseconds the longest piece of work took, and how many awnings, stands and lengths of railing there are, for tests. */
  took = 0; readonly counts = { stalls: 0, railing: 0 };

  /** What the camera and the walker bump into: the three houses, then the stalls and the signs. Out of everybody's reach until they are made, as the list of them is read once. */
  private readonly hard = [0, 1].map(() => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));

  constructor(private readonly net: NetworkData) { this.terrain = new Terrain(net, import.meta.env.BASE_URL); this.group.add(this.near); this.group.visible = false; for (const m of this.hard) { m.updateMatrixWorld(); this.solids.push(m); } }

  private async start(): Promise<void> {
    this.started = true; const s = this.net.chunkSize, had = new Set(this.net.chunks), keys: string[] = [];
    for (let i = Math.floor(BOX[0] / s); i <= Math.floor(BOX[2] / s); i++) for (let j = Math.floor(BOX[1] / s); j <= Math.floor(BOX[3] / s); j++) if (had.has(`${i}_${j}`)) keys.push(`${i}_${j}`);
    try { await Promise.all(keys.map((k) => this.terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.make();
  }

  /** The map's house round a spot, and the chunk it is in. */
  private find([x, z]: Spot): Building | undefined { for (const c of this.terrain.cells.values()) for (const b of c.data?.buildings ?? []) if (inside(x, z, b.p)) return b; return undefined; }

  private *make(): Generator<void> {
    const g = (x: number, z: number): number => this.terrain.height(x, z) ?? 10, set: Set = { wall: new Mesher(...MIDDLE), glass: new Mesher(...MIDDLE) }, walls: number[] = [];
    const police = this.find(POLITIHUSET), church = this.find(KIRKE), prison = this.find(FENGSEL);
    if (police) { const p = spots(police.p), { foot, base } = footing(p, g); yield* politihuset(set, p, police.h, g); prism(walls, p, foot, base + police.h); }
    if (church) {
      const p = spots(church.p), { foot, base } = footing(p, g), t = CHURCH.tower, tower = new Mesher(0, 0); yield* kirke(set, p, g); prism(walls, p, foot, base + 21);
      block(tower, CHURCH.o, CHURCH.ux, CHURCH.uz, t[0], t[1], t[2], t[3], foot, base + 58, [0, 0, 0], false); for (const i of tower.idx) walls.push(tower.pos[i * 3], tower.pos[i * 3 + 1], tower.pos[i * 3 + 2]);
    }
    if (prison) { const p = spots(prison.p), { foot, base } = footing(p, g); yield* fengsel(set, p, prison.h, g); prism(walls, p, foot, base + prison.h); }
    if (walls.length) this.hard[0].geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
    this.wall = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); yield;
    this.add(this.group, set.wall.part(), this.wall, true); this.add(this.group, set.glass.part(), rooms(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 }), { pane: LIT, many: 0.7 })); yield;

    // The street: what stands on the pavements round the square, and along the river.
    const here = this.terrain.cells.get('3_1')?.data, things = new Mesher(...SQUARE), boards = new Boards(['Grønland', 'T'], ...SQUARE);
    const square = here?.areas.find((a) => a.t === 'p' && inside(1900, 655, a.p))?.p;
    const fronts = shopfronts(here?.buildings ?? [], square); yield; this.counts.stalls = stalls(things, fronts, g); yield;
    entrance(things, boards, g);
    this.counts.railing = railing(things, here?.areas.find((a) => a.t === 'w')?.p, here?.roads ?? [], g); yield;
    const street = this.add(this.near, things.part(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), true, SQUARE); this.near.add(boards.mesh()); yield;
    if (street) { this.hard[1].geometry = street.geometry; this.hard[1].position.set(SQUARE[0], 0, SQUARE[1]); this.hard[1].updateMatrixWorld(); }
    this.strollers = new Strollers(g, new THREE.Vector3(SQUARE[0], g(...SQUARE), SQUARE[1]), rounds(), 70); this.strollers.dress(this.weather); this.near.add(this.strollers.mesh);
    for (const m of [...this.group.children, ...this.near.children]) if (m !== this.near && m !== this.strollers.mesh) { m.updateMatrix(); m.matrixAutoUpdate = false; }
    this.setWeather(this.weather);
  }
  private add(to: THREE.Group, part: Part | undefined, mat: THREE.Material, cast = false, at: readonly [number, number] = MIDDLE): THREE.Mesh | undefined {
    if (!part) return undefined;
    const m = new THREE.Mesh(geometry(part), mat); m.position.set(at[0], 0, at[1]); m.castShadow = cast; m.receiveShadow = true; to.add(m); return m;
  }

  setWeather(w: Weather): void { const changed = w !== this.weather; this.weather = w; this.wall?.color.set(w === 'rain' ? '#b4b4b4' : '#ffffff'); if (changed) this.strollers?.dress(w); }

  update(camera: THREE.Vector3, dt = 0, passing?: readonly Passing[]): void {
    const far = away(camera.x, camera.z);
    this.group.visible = far < SIGHT[this.weather]; this.near.visible = Math.hypot(camera.x - SQUARE[0], camera.z - SQUARE[1]) < CLOSE;
    if (far < SIGHT.clear + 150) { if (!this.started) void this.start(); else if (this.work) this.toil(WORK); }
    if (!this.strollers) return;
    if (Math.hypot(camera.x - SQUARE[0], camera.z - SQUARE[1]) < CROWD + 60) this.strollers.update(camera, dt, passing); else this.strollers.mesh.visible = false;
  }
  private toil(budget: number): void {
    const t0 = performance.now(); let t = t0;
    while (this.work && t - t0 < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took = Math.max(this.took, now - t); t = now; }
  }
  /** All of it at once, for the bench and the tests. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }
}
