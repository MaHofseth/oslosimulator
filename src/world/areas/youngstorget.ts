import * as THREE from 'three';
import { foliage } from '../materials';
import { afar } from '../../reach';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ChunkData, NetworkData } from '../../map';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { inside } from '../index2d';
import { Mesher, type Part } from '../mesh';
import { Terrain } from '../terrain';
import { drape } from './bislett/kit';
import { LIT, prism, spots, type Spot } from './gronland/kit';
import { setts } from './karljohansgate/textures';
import { Strollers, type Passing } from './karljohansgate/crowd';
import { basarOutline, basarTop, basarene, folketsHus, kongress, type Sets } from './youngstorget/houses';
import type { Kit } from './youngstorget/kit';
import { ACROSS, BASAR, BOX, FOLKETS_HUS, KONGRESS, MIDDLE, PLAZA, SQUARE, at } from './youngstorget/plan';
import { fountain, market, monuments, serving, squareRounds } from './youngstorget/square';
import { slabs, sign } from './youngstorget/textures';
import { lamps, paving, plant, streetRounds } from './youngstorget/torggata';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, /** Stalls, beds and tables, from the square or the street. */ CLOSE = 260, /** People about. */ CROWD = 120, WORK = 4;
const LEAF: Record<Weather, string> = { clear: '#6a8745', rain: '#50693a', snow: '#dde4ea' };
type Building = ChunkData['buildings'][number];

/** Metres from a point to the box this covers, 0 inside it. */
const away = (x: number, z: number): number => Math.hypot(Math.max(0, BOX[0] - x, x - BOX[2]), Math.max(0, BOX[1] - z, z - BOX[3]));
/** The paving of the square and the street, as patches for drape(): setts, then slabs. */
export function patches(): { setts: Spot[][]; slabs: Spot[][] } {
  const street = paving(), band = (t0: number, t1: number, w: number): Spot[] => [at(ACROSS, t0, -w), at(ACROSS, t1, -w), at(ACROSS, t1, w), at(ACROSS, t0, w)];
  return { setts: [[...PLAZA], ...street.setts], slabs: [band(2, 96, 3), ...street.slabs] };
}

/**
 * Youngstorget and Torggata: Folkets Hus in place of the map's plain houses, Basarene under Møllergata with tables out in front, the
 * square paved in setts with its fountain, the gas lamp, the stone for peace and a market, and Torggata up to Hausmanns gate with its
 * slabs and setts and long planted beds, with people about.
 */
export class Youngstorget implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly near = new THREE.Group();
  private readonly terrain: Terrain;
  private wall?: THREE.MeshStandardMaterial;
  private leaf?: THREE.MeshStandardMaterial;
  private floors: THREE.MeshStandardMaterial[] = [];
  private strollers?: Strollers;
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  /** Milliseconds the longest piece of work took, and how much there is, for tests. */
  took = 0; readonly counts = { stalls: 0, tables: 0, trees: 0, lamps: 0 };
  /** What the camera and the walker bump into: the houses, then the things in the square and the street. Out of everybody's reach until they are made, as the list of them is read once. */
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
    const g = (x: number, z: number): number => this.terrain.height(x, z) ?? 10, set: Sets = { wall: new Mesher(...MIDDLE), glass: new Mesher(...MIDDLE), sign: new Mesher(...MIDDLE, true) }, walls: number[] = [];
    const hus = this.find(FOLKETS_HUS), hall = this.find(KONGRESS);
    if (hus) { const p = spots(hus.p); yield* folketsHus(set, p, hus.h, g); prism(walls, p, Math.min(...p.map((q) => g(...q))) - 1, g(...FOLKETS_HUS) + hus.h); }
    if (hall) { const p = spots(hall.p); yield* kongress(set, p, hall.h, g); prism(walls, p, Math.min(...p.map((q) => g(...q))) - 1, g(...KONGRESS) + hall.h); }
    yield* basarene(set, g); const bo = basarOutline(); prism(walls, bo, Math.min(...bo.map((q) => g(...q))) - 1, basarTop(g, (BASAR.t0 + BASAR.t1) / 2) + 1.5);
    if (walls.length) this.hard[0].geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
    this.wall = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); yield;
    this.add(this.group, set.wall.part(), this.wall, true); this.add(this.group, set.glass.part(), rooms(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 }), { pane: LIT, many: 0.7 })); yield;
    this.add(this.group, set.sign.part(), new THREE.MeshStandardMaterial({ map: sign(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })); yield;

    // The paving, lying on the ground as it is drawn.
    const lay = (x: number, z: number): number => g(x, z) + 0.03, { setts: s1, slabs: s2 } = patches(), small = setts(); yield; const big = slabs(); yield;
    for (const [list, map, tile, offset] of [[s1, small, 2.6, 1], [s2, big, 4, 2]] as const) {
      const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -offset, polygonOffsetUnits: -4 * offset }), parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < list.length; i += 4) { parts.push(drape(lay, list.slice(i, i + 4).map((p) => ({ p: p.map(([x, z]): [number, number] => [x, z]), css: '#ffffff' })), tile)); yield; }
      const m = new THREE.Mesh(mergeGeometries(parts), mat); for (const q of parts) q.dispose(); m.receiveShadow = true; this.group.add(m); this.floors.push(mat); yield;
    }

    // What stands about on the square and in the street.
    const kit: Kit = { things: new Mesher(...MIDDLE), glass: new Mesher(...MIDDLE), crowns: new Mesher(...MIDDLE), hard: [] }, here = this.terrain.cells.get('2_0')?.data, mapped: Spot[] = [];
    for (let i = 0; i + 1 < (here?.trees.length ?? 0); i += 2) mapped.push([here!.trees[i], here!.trees[i + 1]]);
    fountain(kit, g); monuments(kit, g); yield;
    this.counts.stalls = yield* market(kit, g); this.counts.tables = yield* serving(kit, g);
    this.counts.trees = yield* plant(kit, g, mapped); this.counts.lamps = lamps(kit, g); yield;
    this.add(this.near, kit.things.part(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), true);
    this.add(this.near, kit.glass.part(), rooms(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.1 }), { pane: LIT, many: 1 }));
    this.leaf = foliage(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true })); this.add(this.near, kit.crowns.part(), this.leaf, true); yield;
    if (kit.hard.length) { this.hard[1].geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(kit.hard, 3)); this.hard[1].updateMatrixWorld(); }
    this.strollers = new Strollers(g, new THREE.Vector3(SQUARE[0], g(...SQUARE), SQUARE[1]), [...squareRounds(), ...streetRounds()].map((r) => r.map(([x, z]): [number, number] => [x, z])), 110);
    this.strollers.dress(this.weather); this.near.add(this.strollers.mesh);
    for (const m of [...this.group.children, ...this.near.children]) if (m !== this.near && m !== this.strollers.mesh) { m.updateMatrix(); m.matrixAutoUpdate = false; }
    this.setWeather(this.weather);
  }
  private add(to: THREE.Group, part: Part | undefined, mat: THREE.Material, cast = false): THREE.Mesh | undefined {
    if (!part) return undefined;
    const m = new THREE.Mesh(geometry(part), mat); m.position.set(MIDDLE[0], 0, MIDDLE[1]); m.castShadow = cast; m.receiveShadow = true; to.add(m); return m;
  }

  setWeather(w: Weather): void {
    const changed = w !== this.weather; this.weather = w;
    this.wall?.color.set(w === 'rain' ? '#b4b4b4' : '#ffffff'); this.leaf?.color.set(LEAF[w]);
    for (const f of this.floors) { f.color.set(w === 'rain' ? '#9a9a9a' : w === 'snow' ? '#e9edf0' : '#ffffff'); f.roughness = w === 'rain' ? 0.5 : 0.95; }
    if (changed) this.strollers?.dress(w);
  }

  update(camera: THREE.Vector3, dt = 0, passing?: readonly Passing[]): void {
    const far = away(camera.x, camera.z);
    this.group.visible = far < afar(SIGHT[this.weather]); this.near.visible = far < CLOSE;
    if (far < afar(SIGHT.clear) + 150) { if (!this.started) void this.start(); else if (this.work) this.toil(share(WORK)); }
    if (!this.strollers) return;
    if (far < CROWD) this.strollers.update(camera, dt, passing); else this.strollers.mesh.visible = false;
  }
  private toil(budget: number): void {
    const t0 = performance.now(); let t = t0;
    while (this.work && t - t0 < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took = Math.max(this.took, now - t); t = now; }
  }
  /** All of it at once, for the bench and the tests. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }
}
