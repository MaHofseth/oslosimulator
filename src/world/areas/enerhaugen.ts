import * as THREE from 'three';
import { afar } from '../../reach';
import type { ChunkData, NetworkData } from '../../map';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { grown } from '../houses/shape';
import { inside } from '../index2d';
import { Mesher, type Part } from '../mesh';
import { lay } from '../steps';
import { Terrain } from '../terrain';
import { share } from '../turns';
import { block, hallvard, stationhouse } from './enerhaugen/blocks';
import { corner, olympen, pale, tiled } from './enerhaugen/mosques';
import { BLOCKS, BOX, CORNER, HALLVARD, HEAD, MIDDLE, OLYMPEN, PALE, SQUARE, STATION, TILED } from './enerhaugen/plan';
import { flights, furniture, stairs } from './enerhaugen/street';
import { footing } from './gronland/buildings';
import { LIT, prism, spots, type Set, type Spot } from './gronland/kit';

/** The blocks stand on a hill and are seen from far off. */
const SIGHT: Record<Weather, number> = { clear: 1500, rain: 480, snow: 330 }, /** Steps, benches and lamps. */ CLOSE = 320, WORK = 4;
type Ground = (x: number, z: number) => number;
type Building = ChunkData['buildings'][number];
const away = (x: number, z: number): number => Math.hypot(Math.max(0, BOX[0] - x, x - BOX[2]), Math.max(0, BOX[1] - z, z - BOX[3]));

/** The upper floors of the station house lie this far in from the edge of the roof over the shops, or as far as the outline lets them. Its shortest corners are left out. */
export const upper = (p: readonly Spot[]): Spot[] => {
  const v = p.filter(([x, z], i) => { const q = p[(i + 1) % p.length]; return Math.hypot(q[0] - x, q[1] - z) > 2; }).map(([x, z]) => new THREE.Vector2(x, z)), ring = THREE.ShapeUtils.area(v) < 0 ? v.reverse() : v;
  for (let by: number = STATION.back; by > 0.3; by -= 0.4) { const r = grown(ring, -by); if (r) return r.map((q): Spot => [q.x, q.y]); }
  return ring.map((q): Spot => [q.x, q.y]);
};

/** The houses one by one: a spot in each, and how it is drawn. For the game and for the tests. */
export const HOUSES: readonly { at: Spot; h: number; draw(to: Set, p: readonly Spot[], g: Ground): Generator<void> }[] = [
  ...BLOCKS.map((b) => ({ at: b.at, h: b.h + (b.head ? HEAD : 0), draw: (to: Set, p: readonly Spot[], g: Ground) => block(to, b, p, g) })),
  { at: HALLVARD.at, h: HALLVARD.h + HALLVARD.drum.up, draw: hallvard }, { at: TILED.at, h: TILED.h, draw: tiled }, { at: CORNER.at, h: CORNER.h, draw: corner }, { at: PALE.at, h: PALE.h, draw: pale }, { at: OLYMPEN.at, h: OLYMPEN.h, draw: olympen },
];

/** Enerhaugen and what else Grønland is known by: see enerhaugen/plan.ts. */
export class Enerhaugen implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly near = new THREE.Group();
  private readonly terrain: Terrain;
  private wall?: THREE.MeshStandardMaterial;
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  /** Milliseconds the longest piece of work took, for tests. */
  took = 0;
  /** What the camera and the walker bump into: the houses, then the planters and the lamps. Out of everybody's reach until they are made, as the list of them is read once. */
  private readonly hard = [0, 1].map(() => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));

  constructor(private readonly net: NetworkData) { this.terrain = new Terrain(net, import.meta.env.BASE_URL); this.group.add(this.near); this.group.visible = false; for (const m of this.hard) { m.updateMatrixWorld(); this.solids.push(m); } }

  private async start(): Promise<void> {
    this.started = true; const s = this.net.chunkSize, had = new Set(this.net.chunks), keys: string[] = [];
    for (let i = Math.floor(BOX[0] / s); i <= Math.floor(BOX[2] / s); i++) for (let j = Math.floor(BOX[1] / s); j <= Math.floor(BOX[3] / s); j++) if (had.has(`${i}_${j}`)) keys.push(`${i}_${j}`);
    try { await Promise.all(keys.map((k) => this.terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.make();
  }
  /** The map's house round a spot. */
  private find([x, z]: Spot): Building | undefined { for (const c of this.terrain.cells.values()) for (const b of c.data?.buildings ?? []) if (inside(x, z, b.p)) return b; return undefined; }

  private *make(): Generator<void> {
    const g: Ground = (x, z) => this.terrain.height(x, z) ?? 10, set: Set = { wall: new Mesher(...MIDDLE), glass: new Mesher(...MIDDLE) }, walls: number[] = [];
    for (const { at, h, draw } of HOUSES) { const b = this.find(at); if (!b) continue; const p = spots(b.p), { foot, base } = footing(p, g); yield* draw(set, p, g); prism(walls, p, foot, base + h); yield; }
    const house = this.find(STATION.at); if (house) { const p = spots(house.p), { base } = footing(p, g), ring = upper(p); stationhouse(set, ring, base + STATION.low - 0.4, base + STATION.top); prism(walls, ring, base + STATION.low, base + STATION.top); yield; }
    if (walls.length) this.hard[0].geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
    this.wall = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); yield;
    this.add(this.group, set.wall.part(), this.wall, MIDDLE); yield; this.add(this.group, set.glass.part(), rooms(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 }), { pane: LIT, many: 0.7 }), MIDDLE); yield;
    const steps = flights(g), rough = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }); lay(steps);
    const up = new Mesher(...MIDDLE); stairs(up, steps); yield; this.add(this.near, up.part(), rough, MIDDLE); yield;
    const things = new Mesher(...SQUARE.at); furniture(things, g); yield; const m = this.add(this.near, things.part(), rough, SQUARE.at);
    if (m) { this.hard[1].geometry = m.geometry; this.hard[1].position.set(SQUARE.at[0], 0, SQUARE.at[1]); this.hard[1].updateMatrixWorld(); }
    this.setWeather(this.weather);
  }
  private add(to: THREE.Group, part: Part | undefined, mat: THREE.Material, at: readonly [number, number]): THREE.Mesh | undefined {
    if (!part) return undefined;
    const m = new THREE.Mesh(geometry(part), mat); m.position.set(at[0], 0, at[1]); m.castShadow = m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; to.add(m); return m;
  }

  setWeather(w: Weather): void { this.weather = w; this.wall?.color.set(w === 'rain' ? '#b4b4b4' : '#ffffff'); }
  update(camera: THREE.Vector3): void {
    const far = away(camera.x, camera.z);
    this.group.visible = far < afar(SIGHT[this.weather]); this.near.visible = far < CLOSE;
    if (far < afar(SIGHT.clear) + 150) { if (!this.started) void this.start(); else if (this.work) this.toil(share(WORK)); }
  }
  private toil(budget: number): void {
    const t0 = performance.now(); let t = t0;
    while (this.work && t - t0 < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took = Math.max(this.took, now - t); t = now; }
  }
  /** All of it at once, for the bench and the tests. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }
}
