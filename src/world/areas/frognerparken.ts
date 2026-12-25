import * as THREE from 'three';
import { afar } from '../../reach';
import type { NetworkData } from '../../map';
import { atDusk } from '../../shade/dark';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { Mesher, type Part } from '../mesh';
import { lay } from '../steps';
import { land } from '../land';
import { Terrain } from '../terrain';
import { axis, FALL } from './frognerparken/axis';
import { Copies, together } from './frognerparken/copies';
import { Sculptures } from './frognerparken/figures';
import { GRANITE, IRON, P, PALE, Works } from './frognerparken/kit';
import { falling, fan, mosaic } from './frognerparken/pictures';
import { ENDS_OF_TOP, LEVEL, MID, MONOLITH, park, type Spot } from './frognerparken/plan';
import { sides } from './frognerparken/sides';
import { rounds, standing } from './frognerparken/walks';
import { LIT, type Set } from './gronland/kit';
import { Strollers, type Passing } from './karljohansgate/crowd';
import { bench, lathe } from './youngstorget/kit';
import { grained, letSnow, panes, snowy } from './gravlund/look';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 1000, rain: 480, snow: 330 }, /** Beds, lamps and balustrades, from the axis or the houses. */ FINE = 420, SMALL = 170, /** The people on the Monolith and the iron gates round it, from its middle. */ CLOSE = 130, /** Fences of wire, from the middle between the baths and the courts. */ WIRES = 230, WORK = 3;
/** The park's middle, and the box round what is drawn here. */
const MIDDLE: Spot = [-1450, -880], BOX = [-1850, -1230, -940, -500] as const;
const away = (x: number, z: number): number => Math.hypot(Math.max(0, BOX[0] - x, x - BOX[2]), Math.max(0, BOX[1] - z, z - BOX[3]));
/** How far a place is from the axis between the bridge and the wheel, where most of the small things are. */
const fromAxis = (x: number, z: number): number => { const [ax, az] = park(MID, 190), [bx, bz] = park(MID, 755), dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
const TOP = park(MONOLITH.u, MONOLITH.v);
const none = new Float32Array([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6]);

/**
 * Frognerparken: the axis of sculptures behind the main gate, over the bridge and the terraces to the Monolith and the wheel, the ponds, the old farm with
 * its garden, and the baths and the stadium at its edge. The land is in frognerparken/land.ts, the main gate in vestbanen/vigeland.ts.
 */
export class Frognerparken implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly fine = new THREE.Group();
  private readonly small = new THREE.Group();
  private readonly close = new THREE.Group();
  private readonly wires = new THREE.Group();
  private afar?: THREE.Mesh;
  private many: Copies[] = [];
  private readonly terrain: Terrain;
  private water?: THREE.MeshStandardMaterial;
  private fall?: THREE.CanvasTexture;
  private falls?: THREE.Mesh;
  private figures?: Sculptures;
  private strollers?: Strollers;
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  /** Milliseconds the longest piece of work took, and how much there is, for tests. */
  took = 0; readonly counts = { figures: 0, rails: 0, triangles: 0, solids: 0 };
  /** What one bumps into, out of everybody's reach until it is made. */
  private readonly hard = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(none, 3)));

  constructor(private readonly net: NetworkData) {
    this.terrain = new Terrain(net, import.meta.env.BASE_URL); this.group.add(this.fine); this.fine.add(this.small, this.close, this.wires); this.group.visible = false; this.hard.updateMatrixWorld(); this.solids.push(this.hard);
  }

  private async start(): Promise<void> {
    this.started = true; const s = this.net.chunkSize, had = new Set(this.net.chunks), keys: string[] = [];
    for (let i = Math.floor(BOX[0] / s); i <= Math.floor(BOX[2] / s); i++) for (let j = Math.floor(BOX[1] / s); j <= Math.floor(BOX[3] / s); j++) keys.push(`${i}_${j}`);
    try { await Promise.all(keys.map((k) => (had.has(k) ? this.terrain.load(k) : this.terrain.around(k)))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.make();
  }

  private *make(): Generator<void> {
    const g = (x: number, z: number): number => land(x, z, this.terrain.height(x, z) ?? 40), cells = [...this.terrain.cells.values()];
    const roads = cells.flatMap((c) => c.data?.roads ?? []).filter((r) => r.p.some((v, i) => !(i % 2) && away(v, r.p[i + 1]) < 5)); yield;

    const w = new Works(MIDDLE), houses: Set = { wall: new Mesher(...MIDDLE), glass: new Mesher(...MIDDLE) };
    yield* axis(w, g); yield* sides(w, houses, g, roads); yield; lay(w.flights, w.landings);

    // What it is made of. Snow lies on whatever faces the sky.
    const make = (o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, ...o }), over = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
    // Plain meshes, copies and batches each have a material to themselves: one shared by them has its program looked up anew at every change from one to the other.
    const granite = (): THREE.MeshStandardMaterial => snowy(make()), metal = (): THREE.MeshStandardMaterial => snowy(make({ roughness: 0.55, metalness: 0.15 })), bronze = metal(); atDusk((d) => { panes.value = d * 1.6; });
    this.water = snowy(make({ color: '#33474b', roughness: 0.06, metalness: 0.25 }));
    const stone = snowy(grained(make(), 'stone')), flat = snowy(make({ roughness: 1, ...over }));
    const parts = [w.stone.part(), w.paving.part(), w.metal.part(), w.leaf.part()] as const; yield; const solid = together([[parts[0], 'stone'], [parts[1], 'slabs'], [parts[2], 'bronze'], [parts[3], 'leaves'], [w.glow.part(), 'glass'], [w.bloom.part(), 'roses']]), mixed = snowy(grained(make(), 'mixed')); yield;
    this.add(this.fine, solid, mixed, true); yield;
    this.add(this.fine, w.flat.part(), flat); yield; this.add(this.group, w.water.part(), this.water); yield;
    this.add(this.close, w.iron.part(), bronze, true); this.add(this.wires, w.wire.part(), bronze, true); yield; this.add(this.close, w.people.part(), stone, true); this.afar = this.add(this.group, w.afar.part(), stone); yield;
    this.add(this.group, houses.wall.part(), snowy(grained(make(), 'tiles')), true); this.add(this.group, houses.glass.part(), rooms(make({ roughness: 0.25, metalness: 0.1 }), { pane: LIT, many: 0.35 })); yield;
    this.floors(over); yield; this.copies(w, granite(), metal()); yield; yield; this.curtain(); yield;

    this.figures = new Sculptures(w.put, metal(), granite(), mixed); yield* this.figures.make(); this.fine.add(this.figures.group); this.counts.figures = this.figures.count; yield;
    const walls = new Float32Array(w.hard); this.counts.solids = walls.length / 9; this.hard.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(walls, 3)); yield;
    const y = standing(g); this.strollers = new Strollers(y, new THREE.Vector3(MIDDLE[0], 40, MIDDLE[1]), rounds().map((r) => r.map(([x, z]): [number, number] => [x, z])), 60); this.small.add(this.strollers.mesh); this.strollers.dress(this.weather);
    this.counts.triangles = [...w, houses.wall, houses.glass].reduce((a, m) => a + m.idx.length / 3, 0);
    this.group.traverse((m) => { if (m instanceof THREE.Mesh && m !== this.strollers!.mesh) { m.updateMatrix(); m.matrixAutoUpdate = false; } });
    this.setWeather(this.weather);
  }
  private add(to: THREE.Group, part: Part | undefined, mat: THREE.Material, cast = false): THREE.Mesh | undefined {
    if (!part) return undefined;
    const m = new THREE.Mesh(geometry(part), mat); m.position.set(MIDDLE[0], 0, MIDDLE[1]); m.castShadow = cast; m.receiveShadow = true; to.add(m); return m;
  }
  /** The patterned floors round the fountain and at both ends of the plateau, laid over the plain ones. */
  private floors(over: THREE.MeshStandardMaterialParameters): void {
    const lay = (to: THREE.Group, map: THREE.Texture, quads: readonly (readonly [number, number, number, number, number, number])[]): void => {
      const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      for (const [u0, u1, v0, v1, y, turned] of quads) { const i = pos.length / 3; pos.push(...P(u0, v0, y), ...P(u1, v0, y), ...P(u1, v1, y), ...P(u0, v1, y)); uv.push(...(turned ? [1, 0, 0, 0, 0, 1, 1, 1] : [0, 0, 1, 0, 1, 1, 0, 1])); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 0 ? v - MIDDLE[0] : i % 3 === 2 ? v - MIDDLE[1] : v)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      map.anisotropy = 8; const m = new THREE.Mesh(g, snowy(new THREE.MeshStandardMaterial({ map, roughness: 0.88, alphaTest: 0.5, ...over }))); m.position.set(MIDDLE[0], 0, MIDDLE[1]); m.receiveShadow = true; to.add(m);
    };
    lay(this.fine, mosaic(), [[-36.4, 31.4, 400, 460, LEVEL.plaza + 0.012, 0]]);
    const e = ENDS_OF_TOP; lay(this.close, fan(), [[e.right, e.right + 29.6, e.v - 29.6, e.v + 29.6, LEVEL.top + 0.012, 0], [e.left - 29.6, e.left, e.v - 29.6, e.v + 29.6, LEVEL.top + 0.012, 1]]);
  }
  /** Two metres of balustrade in as many copies as there are: a foot, five balusters and a rail, and further off only what can be seen of them. Benches and lamp posts are drawn near by only. */
  private copies(w: Works, stone: THREE.Material, metal: THREE.Material): void {
    const near = new Mesher(0, 0), far = new Mesher(0, 0), seat = new Mesher(0, 0), post = new Mesher(0, 0), half = 0.085, rails = w.rails.map((v, i) => (i % 6 === 5 ? v / 2 : v));
    for (const b of [near, far]) { b.box(0, 0, 0, 1, 0, 0.32, 0.16, 2, GRANITE); b.box(0, 0.84, 0, 1, 0, 0.36, 0.18, 2, PALE); }
    for (let k = 0; k < 5; k++) { const x = -0.8 + k * 0.4; near.box(x, 0.16, 0, 1, 0, 0.17, 0.68, 0.17, GRANITE); for (const s of [-1, 1]) far.quad([x - s * half, 0.16, s * half], [x + s * half, 0.16, s * half], [x + s * half, 0.84, s * half], [x - s * half, 0.84, s * half], GRANITE); }
    bench(seat, 0, 0, 0, 1, 0); lathe(post, 0, 0, [[0.13, -0.2], [0.11, 0.6], [0.06, 0.8], [0.05, 4]], IRON, 6);
    const part = (m: Mesher): THREE.BufferGeometry => geometry(m.part()!); this.counts.rails = rails.length / 6;
    this.many = [new Copies(rails, part(near), part(far), stone, 45), new Copies(w.seats, part(seat), undefined, metal, 120), new Copies(w.posts, part(post), undefined, metal, 200)]; for (const c of this.many) this.fine.add(...c.meshes);
  }
  /** The water that falls from the basin of the fountain. It is turned off when there is snow. */
  private curtain(): void {
    const { at: [x, z], rings } = FALL, n = 24, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    rings.forEach(([r, y], j) => { for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2; pos.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push((k / n) * 6, (rings[0][1] - y) / 3.4); if (j && k) { const i = pos.length / 3 - 1, u = i - n - 1; idx.push(u - 1, i - 1, i, u - 1, i, u); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const map = this.fall = falling(); map.wrapS = map.wrapT = THREE.RepeatWrapping; const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.3 })); m.position.set(x, 0, z); this.fine.add(m); this.falls = m;
  }

  setWeather(w: Weather): void {
    const changed = w !== this.weather; this.weather = w; letSnow(w === 'snow');
    if (this.water) this.water.roughness = w === 'snow' ? 0.9 : 0.06; if (changed) this.strollers?.dress(w);
  }

  update(camera: THREE.Vector3, dt = 0, passing?: readonly Passing[]): void {
    const d = away(camera.x, camera.z), a = fromAxis(camera.x, camera.z);
    this.group.visible = d < afar(SIGHT[this.weather]); this.fine.visible = a < FINE; this.close.visible = Math.hypot(camera.x - TOP[0], camera.z - TOP[1]) < CLOSE; this.wires.visible = Math.hypot(camera.x + 1130, camera.z + 860) < WIRES; if (this.afar) this.afar.visible = !(this.close.visible && this.fine.visible); this.small.visible = d < SMALL;
    if (d < afar(SIGHT.clear) + 150) { if (!this.started) void this.start(); else if (this.work) this.toil(share(WORK)); }
    if (!this.group.visible || !this.fine.visible) return;
    this.figures?.update(camera.x, camera.z); for (const c of this.many) c.update(camera.x, camera.z); if (this.fall && this.falls) { this.falls.visible = this.weather !== 'snow' && Math.hypot(camera.x - FALL.at[0], camera.z - FALL.at[1]) < 220; this.fall.offset.y = (this.fall.offset.y + dt * 1.6) % 1; } if (this.small.visible) this.strollers?.update(camera, dt, passing);
  }
  private toil(budget: number): void {
    const t0 = performance.now(); let t = t0;
    while (this.work && t - t0 < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took = Math.max(this.took, now - t); t = now; }
  }
  /** All of it at once, for the bench and the tests. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }
}
