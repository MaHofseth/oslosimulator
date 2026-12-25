import * as THREE from 'three';
import { afar } from '../../reach';
import type { ChunkData, NetworkData } from '../../map';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { inside } from '../index2d';
import { Mesher, type Part } from '../mesh';
import { Terrain } from '../terrain';
import { LIT, prism, spots, type Set, type Spot } from './gronland/kit';
import { canvas } from './karljohan/textures';
import { draw, TALL, type House } from './sthanshaugen/buildings';
import { fence, graves } from './sthanshaugen/cemetery';
import { basin } from './sthanshaugen/kit';
import { benches, fountain, stage, stairs, statues } from './sthanshaugen/park';
import { AKER, BASINS, BOX, CEMETERY, MARKUS, MIDDLE, PARK, POOL, SWANS, SYNAGOGE, TARNHUSET } from './sthanshaugen/plan';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, /** Statues, benches and steps, from the park. */ PARK_NEAR = 380, /** Gravestones and the fence, from the cemetery. */ GRAVES_NEAR = 300, WORK = 4;
const GRAVEYARD = [900, -320] as const;
const WATER: Record<Weather, { color: string; rough: number }> = { clear: { color: '#56717d', rough: 0.1 }, rain: { color: '#3f555e', rough: 0.05 }, snow: { color: '#dce4e9', rough: 0.85 } };
type Building = ChunkData['buildings'][number];
const HOUSES: readonly [Spot, House][] = [[TARNHUSET, 'tarnhuset'], [SYNAGOGE, 'synagoge'], [MARKUS, 'markus'], [AKER, 'aker']];

/** Metres from a point to a box x0, z0, x1, z1, 0 inside it. */
const away = (b: readonly number[], x: number, z: number): number => Math.hypot(Math.max(0, b[0] - x, x - b[2]), Math.max(0, b[1] - z, z - b[3]));
const bounds = (l: readonly Spot[]): number[] => [Math.min(...l.map((p) => p[0])), Math.min(...l.map((p) => p[1])), Math.max(...l.map((p) => p[0])), Math.max(...l.map((p) => p[1]))];
const PARK_BOX = bounds(PARK), GRAVE_BOX = bounds(CEMETERY);

/** Iron bars with spear heads between two rails, 1.5 m of fence to the picture, the rest of it see-through. */
const bars = (): THREE.CanvasTexture => canvas(256, 128, (c) => {
  c.clearRect(0, 0, 256, 128); c.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) { const x = i * 21.3 + 8; c.fillRect(x, 10, 4, 118); c.beginPath(); c.moveTo(x - 3, 12); c.lineTo(x + 2, 0); c.lineTo(x + 7, 12); c.fill(); }
  c.fillRect(0, 20, 256, 5); c.fillRect(0, 120, 256, 8);
});

/**
 * St. Hanshaugen: Tårnhuset on the top of the hill with the basin and its copper fountain, the swan pond, the steps, statues, benches and
 * the stage at Festplassen in the park; the synagogue in Bergstien and Markus kirke in Ullevålsveien; Vår Frelsers gravlund with its fence
 * and rows of gravestones; Gamle Aker kirke above it; and the water that runs down Alexander Kiellands plass in steps.
 */
export class StHanshaugen implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly park = new THREE.Group();
  private readonly yard = new THREE.Group();
  private readonly terrain: Terrain;
  private wall?: THREE.MeshStandardMaterial;
  private water?: THREE.MeshStandardMaterial;
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  /** Milliseconds the longest piece of work took, and how much there is, for tests. */
  took = 0; readonly counts = { houses: 0, steps: 0, statues: 0, benches: 0, fence: 0, graves: 0, triangles: 0 };
  /** What the camera and the walker bump into: the houses, the stage and the statues, then the fence. Out of everybody's reach until they are made, as the list of them is read once. */
  private readonly hard = [0, 1, 2].map(() => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));

  constructor(private readonly net: NetworkData) {
    this.terrain = new Terrain(net, import.meta.env.BASE_URL); this.group.add(this.park, this.yard); this.group.visible = false;
    for (const m of this.hard) { m.updateMatrixWorld(); this.solids.push(m); }
  }

  private async start(): Promise<void> {
    this.started = true; const s = this.net.chunkSize, had = new Set(this.net.chunks), keys: string[] = [];
    for (let i = Math.floor(BOX[0] / s); i <= Math.floor(BOX[2] / s); i++) for (let j = Math.floor(BOX[1] / s); j <= Math.floor(BOX[3] / s); j++) if (had.has(`${i}_${j}`)) keys.push(`${i}_${j}`);
    try { await Promise.all(keys.map((k) => this.terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.make();
  }

  /** The map's house round a spot. */
  private find([x, z]: Spot): Building | undefined { for (const c of this.terrain.cells.values()) for (const b of c.data?.buildings ?? []) if (inside(x, z, b.p)) return b; return undefined; }

  private *make(): Generator<void> {
    const g = (x: number, z: number): number => this.terrain.height(x, z) ?? 50, cells = [...this.terrain.cells.values()].map((c) => c.data).filter((d): d is ChunkData => !!d);
    const roads = cells.flatMap((c) => c.roads), trees = cells.flatMap((c) => Array.from({ length: c.trees.length / 2 }, (_, i): Spot => [c.trees[2 * i], c.trees[2 * i + 1]]));
    const houses = cells.flatMap((c) => c.buildings.map((b) => b.p));

    // The houses.
    const set: Set = { wall: new Mesher(...MIDDLE), glass: new Mesher(...MIDDLE) }, walls: number[] = [];
    for (const [at, kind] of HOUSES) {
      const b = this.find(at); if (!b) continue;
      const p = spots(b.p), h = p.map((q) => g(...q)); yield* draw(kind)(set, p, g); this.counts.houses++;
      prism(walls, p, Math.min(...h) - 1, h.reduce((a, c) => a + c, 0) / h.length + TALL[kind]); yield;
    }
    this.wall = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    this.add(this.group, set.wall.part(), this.wall, true); this.add(this.group, set.glass.part(), rooms(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 }), { pane: LIT, many: 0.5 })); yield;

    // The water and the stone round it, and in the park what stands along its paths.
    const stone = new Mesher(...MIDDLE), water = new Mesher(...MIDDLE), level = new Map<(typeof BASINS)[number], ReturnType<typeof basin>>();
    for (const b of BASINS) { level.set(b, basin(stone, water, b, g)); yield; }
    const things = new Mesher(...MIDDLE), small = new Mesher(...MIDDLE);
    fountain(things, level.get(POOL)!.level[0]); this.counts.statues = statues(things, g, level.get(SWANS)!.level[0]); stage(things, g); yield;
    this.counts.steps = stairs(small, g); yield; this.counts.benches = (yield* benches(small, roads, trees, houses, g)).length; yield;
    const hard = this.add(this.park, things.part(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), true);
    this.add(this.park, small.part(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), true);
    this.add(this.group, stone.part(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), true);
    this.water = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); this.add(this.group, water.part(), this.water); yield;

    // Vår Frelsers gravlund.
    const rails = new Mesher(...GRAVEYARD, true), foot = new Mesher(...GRAVEYARD), stones = new Mesher(...GRAVEYARD);
    this.counts.fence = yield* fence(rails, foot, roads, g); this.counts.graves = (yield* graves(stones, roads, trees, houses, g)).length;
    const map = bars(); map.wrapS = THREE.RepeatWrapping; map.repeat.set(1 / 1.5, 1);
    const iron = this.add(this.yard, rails.part(), new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.6 }), true, GRAVEYARD);
    this.add(this.yard, foot.part(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), true, GRAVEYARD);
    this.add(this.yard, stones.part(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), true, GRAVEYARD); yield;

    if (walls.length) this.hard[0].geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
    for (const [i, m] of [[1, hard], [2, iron]] as const) if (m) { this.hard[i].geometry = m.geometry; this.hard[i].position.copy(m.position); this.hard[i].updateMatrixWorld(); }
    this.counts.triangles = [set.wall, set.glass, stone, water, things, small, rails, foot, stones].reduce((a, m) => a + m.idx.length / 3, 0);
    for (const m of [...this.group.children, ...this.park.children, ...this.yard.children]) if (m !== this.park && m !== this.yard) { m.updateMatrix(); m.matrixAutoUpdate = false; }
    this.setWeather(this.weather);
  }
  private add(to: THREE.Group, part: Part | undefined, mat: THREE.Material, cast = false, at: readonly [number, number] = MIDDLE): THREE.Mesh | undefined {
    if (!part) return undefined;
    const m = new THREE.Mesh(geometry(part), mat); m.position.set(at[0], 0, at[1]); m.castShadow = cast; m.receiveShadow = true; to.add(m); return m;
  }

  setWeather(w: Weather): void {
    this.weather = w; this.wall?.color.set(w === 'rain' ? '#b4b4b4' : '#ffffff');
    if (this.water) { this.water.color.set(WATER[w].color); this.water.roughness = WATER[w].rough; this.water.metalness = w === 'snow' ? 0 : 0.25; }
  }

  update(camera: THREE.Vector3): void {
    const far = away(BOX, camera.x, camera.z);
    this.group.visible = far < afar(SIGHT[this.weather]);
    this.park.visible = away(PARK_BOX, camera.x, camera.z) < PARK_NEAR; this.yard.visible = away(GRAVE_BOX, camera.x, camera.z) < GRAVES_NEAR;
    if (far < afar(SIGHT.clear) + 150) { if (!this.started) void this.start(); else if (this.work) this.toil(share(WORK)); }
  }
  private toil(budget: number): void {
    const t0 = performance.now(); let t = t0;
    while (this.work && t - t0 < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took = Math.max(this.took, now - t); t = now; }
  }
  /** All of it at once, for the bench and the tests. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }
}
