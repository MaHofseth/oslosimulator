import * as THREE from 'three';
import { afar } from '../../reach';
import type { ChunkData, NetworkData } from '../../map';
import { atDusk } from '../../shade/dark';
import { lamps } from '../../shade/lamps';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { canopyOf } from '../greenery';
import { Mesher, type Part } from '../mesh';
import { land } from '../land';
import { Terrain } from '../terrain';
import { LIT, prism, spots, type Set, type Spot } from './gronland/kit';
import { canvas } from './karljohan/textures';
import { together } from './frognerparken/copies';
import { Strollers, type Passing } from './karljohansgate/crowd';
import { fence } from './sthanshaugen/cemetery';
import { Lines } from './sthanshaugen/kit';
import { chapels } from './gravlund/chapels';
import { grained, letSnow, snowy } from './gravlund/look';
import { BOX, CHAPEL, from, MIDDLE, PLANS } from './gravlund/plan';
import { rows, Stones } from './gravlund/stones';
import { PATHS } from './gravlund/survey';
import { fenced, rounds, WIRE, yard } from './gravlund/yard';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, /** Stones, hedges and the fence, from the cemetery. */ YARD = 260, /** Benches and visitors. */ SMALL = 120, WORK = 3, PATCHES = 160;
const away = (x: number, z: number): number => Math.hypot(Math.max(0, BOX[0] - x, x - BOX[2]), Math.max(0, BOX[1] - z, z - BOX[3]));
const far = new Float32Array([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6]);

/** Wire netting between posts, 3 m to the picture. */
const netting = (): THREE.CanvasTexture => canvas(256, 128, (c) => {
  c.clearRect(0, 0, 256, 128); c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = 1.6;
  for (let i = -8; i < 24; i++) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(i * 16, s < 0 ? 8 : 128); c.lineTo(i * 16 + 120, s < 0 ? 128 : 8); c.stroke(); }
  c.fillStyle = '#ffffff'; c.fillRect(0, 4, 256, 4); c.fillRect(0, 122, 256, 3); c.fillRect(0, 0, 5, 128); c.fillRect(251, 0, 5, 128);
});

/**
 * Vestre gravlund between Borgen and Majorstuen: the granite chapel in the middle with its bell tower, the crematorium and its chapels by the railway,
 * the fence with its gates, hedges, war graves and memorials, a memorial for children, and rows of gravestones in the sections between the paths.
 */
export class Gravlund implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly yard = new THREE.Group();
  private readonly small = new THREE.Group();
  private readonly terrain: Terrain;
  private wall?: THREE.MeshStandardMaterial;
  private plain?: THREE.MeshStandardMaterial;
  private leaf?: THREE.MeshStandardMaterial;
  private water?: THREE.MeshStandardMaterial;
  private stones?: Stones;
  private strollers?: Strollers;
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  /** Milliseconds the longest piece of work took, and how much there is, for tests. */
  took = 0; readonly counts = { graves: 0, headstones: 0, fence: 0, hedge: 0, benches: 0, triangles: 0 };
  /** Houses, hedges and memorials, then the fence, then the stones patch by patch. Out of everybody's reach until they are made, as the list of them is read once. */
  private readonly hard = Array.from({ length: 2 + PATCHES }, () => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(far, 3)); return new THREE.Mesh(g); });

  constructor(private readonly net: NetworkData) {
    this.terrain = new Terrain(net, import.meta.env.BASE_URL); this.group.add(this.yard); this.yard.add(this.small); this.group.visible = false;
    for (const m of this.hard) { m.updateMatrixWorld(); this.solids.push(m); }
  }

  private async start(): Promise<void> {
    this.started = true; const s = this.net.chunkSize, had = new Set(this.net.chunks), keys: string[] = [];
    for (let i = Math.floor(BOX[0] / s); i <= Math.floor(BOX[2] / s); i++) for (let j = Math.floor(BOX[1] / s); j <= Math.floor(BOX[3] / s); j++) keys.push(`${i}_${j}`);
    try { await Promise.all(keys.map((k) => (had.has(k) ? this.terrain.load(k) : this.terrain.around(k)))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.make();
  }

  private *make(): Generator<void> {
    const g = (x: number, z: number): number => land(x, z, this.terrain.height(x, z) ?? 50), cells = [...this.terrain.cells.values()], size = this.net.chunkSize, trees: Spot[] = [];
    // What the map knows, and the paths of the survey where it does not reach.
    const roads = cells.flatMap((c) => c.data?.roads ?? []).filter((r) => r.p.some((v, i) => !(i % 2) && away(v, r.p[i + 1]) < 5)), had = cells.some((c) => c.key === '-4_-3' && c.data);
    const known: ChunkData['roads'] = had ? roads : [...roads, ...PATHS.map(([w, ...p]) => ({ t: 'f' as const, w, p }))], ways = new Lines(); yield;
    for (const r of known) ways.add(spots(r.p), r.w); if (had) for (const [w, ...p] of PATHS) ways.add(spots(p), w - 0.6); yield;
    for (const c of cells) if (c.data) {
      for (let i = 0; i + 1 < c.data.trees.length; i += 2) trees.push([c.data.trees[i], c.data.trees[i + 1]]);
      const t = canopyOf(c.data, c.i * size, c.j * size, size).trees; for (let i = 0; i < t.length; i += 4) if (t[i + 2] > 2) trees.push([t[i], t[i + 1]]); yield;
    }
    const green = trees.filter(([x, z]) => away(x, z) < 1); yield;

    // The houses.
    const part = (): Mesher => new Mesher(...MIDDLE), to = { stone: part(), bush: part(), small: part(), beds: part(), ground: part(), water: part() }, ivy = part();
    const set: Set = { wall: new Mesher(...MIDDLE), glass: new Mesher(...MIDDLE) }, walls: number[] = [];
    yield* chapels(set, ivy, g);
    for (const h of PLANS) { const p = h.p.map(([u, v]) => from(h.at, u, v)), y = p.map((q) => g(...q)); prism(walls, p, Math.min(...y) - 1, Math.max(...y) + h.high); } yield;
    this.wall = snowy(grained(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), 'stone')); this.leaf = snowy(grained(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'leaves')); this.add(this.group, ivy.part(), this.leaf); this.add(this.group, set.wall.part(), this.wall, true); yield;
    this.add(this.group, set.glass.part(), rooms(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 }), { pane: LIT, many: 0.4 })); yield;
    for (const u of [-2.6, 3.5]) { const [x, z] = from(CHAPEL, u, 13); lamps.add(x, g(x, z) + 2.6, z, { reach: 0.8, power: 0.7 }); }

    // Fence, hedges, gates, memorials and benches.
    const done = yield* yard(to, walls, known, ways, green, g); this.counts.hedge = done.pieces; this.counts.headstones = done.headstones; this.counts.benches = done.benches.length;
    const wire = new Mesher(...MIDDLE, true); this.counts.fence = yield* fence(wire, part(), known, g, fenced(), WIRE); yield;
    this.plain = snowy(grained(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), 'mixed')); const parts = [to.stone.part(), to.small.part(), to.beds.part(), to.bush.part()]; yield;
    const solid = together([[parts[0], 'plain'], [parts[1], 'plain'], [parts[2], 'plain'], [parts[3], 'leaves']]); yield; this.add(this.yard, solid, this.plain, true); yield;
    this.add(this.yard, to.ground.part(), snowy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })));
    this.water = snowy(new THREE.MeshStandardMaterial({ vertexColors: true, color: '#2f3d40', roughness: 0.08, metalness: 0.2 })); this.add(this.yard, to.water.part(), this.water); yield;
    const map = netting(); map.wrapS = THREE.RepeatWrapping; map.repeat.set(1 / WIRE.panel, 1);
    const net = this.add(this.yard, wire.part(), new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true, color: '#9aa39c', roughness: 0.6 })); yield;
    this.hard[0].geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
    if (net) { this.hard[1].geometry = net.geometry; this.hard[1].position.copy(net.position); this.hard[1].updateMatrixWorld(); } yield;

    // The graves.
    const list = yield* rows(ways, done.hedges, green, g); yield;
    const all = new Stones(list); yield* all.make(); this.stones = all; this.counts.graves = this.stones.count; this.yard.add(this.stones.group); atDusk((d) => { this.stones!.candle.emissiveIntensity = d * 2.2; }); yield;
    let k = 2; for (const w of this.stones.walls()) { if (k < this.hard.length && w.pos.length) this.hard[k++].geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(w.pos, 3)); if (k % 8 === 0) yield; }
    this.strollers = new Strollers(g, new THREE.Vector3(MIDDLE[0], g(...MIDDLE), MIDDLE[1]), rounds(PATHS).map((r) => r.map(([x, z]): [number, number] => [x, z])), 26); this.small.add(this.strollers.mesh); yield; this.strollers.dress(this.weather); yield;
    this.counts.triangles = [set.wall, set.glass, wire, ivy, ...Object.values(to)].reduce((a, m) => a + m.idx.length / 3, 0);
    for (const m of [...this.group.children, ...this.yard.children, ...this.small.children]) if (m instanceof THREE.Mesh && m !== this.strollers.mesh) { m.updateMatrix(); m.matrixAutoUpdate = false; }
    this.setWeather(this.weather);
  }
  private add(to: THREE.Group, part: Part | undefined, mat: THREE.Material, cast = false): THREE.Mesh | undefined {
    if (!part) return undefined;
    const m = new THREE.Mesh(geometry(part), mat); m.position.set(MIDDLE[0], 0, MIDDLE[1]); m.castShadow = cast; m.receiveShadow = true; to.add(m); return m;
  }

  setWeather(w: Weather): void {
    const changed = w !== this.weather; this.weather = w; letSnow(w === 'snow');
    for (const m of [this.wall, this.plain]) m?.color.set(w === 'rain' ? '#b8b8b8' : '#ffffff'); if (this.water) this.water.roughness = w === 'snow' ? 0.9 : 0.08;
    this.stones?.snow(w === 'snow'); if (changed) this.strollers?.dress(w);
  }

  update(camera: THREE.Vector3, dt = 0, passing?: readonly Passing[]): void {
    const d = away(camera.x, camera.z);
    this.group.visible = d < afar(SIGHT[this.weather]); this.yard.visible = d < YARD; this.small.visible = d < SMALL;
    if (d < afar(SIGHT.clear) + 150) { if (!this.started) void this.start(); else if (this.work) this.toil(share(WORK)); }
    if (this.yard.visible) this.stones?.update(camera.x, camera.z);
    if (this.small.visible) this.strollers?.update(camera, dt, passing);
  }
  private toil(budget: number): void {
    const t0 = performance.now(); let t = t0;
    while (this.work && t - t0 < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took = Math.max(this.took, now - t); t = now; }
  }
  /** All of it at once, for the bench and the tests. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }
}
