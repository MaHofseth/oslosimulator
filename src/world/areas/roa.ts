import * as THREE from 'three';
import { afar } from '../../reach';
import type { NetworkData } from '../../map';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { DeckLook, geometry } from '../decks/model';
import { surface } from '../land';
import { foliage } from '../materials';
import type { Mesher } from '../mesh';
import { powder } from '../metro/track';
import { Terrain } from '../terrain';
import { share } from '../turns';
import { LIT } from './gronland/kit';
import { letSnow, snowy } from './gravlund/look';
import { canvas } from './karljohan/textures';
import { hard, houses } from './roa/houses';
import { CORNER, make, station, stops, type Built, type Sign } from './roa/model';
import { spot, way } from './roa/plan';

const SIGHT: Record<Weather, number> = { clear: 1000, rain: 480, snow: 330 };
/** Milliseconds of building for one frame. */
const WORK = 4;
/** The writing: the station's name, a banner over the tunnel's mouth, and the name on the house beside it. */
const ROWS: readonly (readonly [text: string, ground: string, ink: string, weight: number])[] = [['Røa', '#1c4f9c', '#ffffff', 600], ['Velkommen til Røa', '#2a5b9e', '#f4f4ee', 700], ['SAMFUNNSHUS VEST', '#2b2d2f', '#e6e6e2', 500]];
/** How wide each is for its height, so that letters are not stretched. */
const WIDE = [2.5, 11.58, 11.43], HIGH = 88, LONG = 1024;
const writing = (): THREE.CanvasTexture => canvas(LONG, HIGH * ROWS.length, (c) => ROWS.forEach(([text, ground, ink, weight], i) => {
  const y = HIGH * i, w = Math.min(LONG, HIGH * WIDE[i]); c.fillStyle = ground; c.fillRect(0, y, LONG, HIGH); c.fillStyle = ink; c.textBaseline = 'middle'; c.textAlign = i ? 'center' : 'left'; c.font = `${weight} ${i === 1 ? 70 : 62}px "Helvetica Neue", Arial, sans-serif`; c.fillText(text, i ? w / 2 : 4, y + HIGH / 2 + 3);
}));
function written(signs: readonly Sign[]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], n = ROWS.length;
  for (const { row, at: [a, b, c, d] } of signs) { const u = Math.min(1, (HIGH * WIDE[row]) / LONG), v0 = 1 - (row + 1) / n, v1 = 1 - row / n; pos.push(...[a, b, c, a, c, d].flatMap(([x, y, z]) => [x - CORNER[0], y, z - CORNER[1]])); uv.push(0, v0, u, v0, u, v1, 0, v0, u, v1, 0, v1); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

/** Røa station with the houses round it (roa/plan.ts). Made when somebody comes near; its walls are there from the start. */
export class Roa implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly terrain: Terrain;
  private look?: DeckLook; private top?: THREE.MeshStandardMaterial; private leaf?: THREE.MeshStandardMaterial;
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData) {
    this.terrain = new Terrain(net, import.meta.env.BASE_URL);
    const pos: number[] = []; for (const [s, d, e, f, low, high] of stops()) { const [ax, az] = spot(s, d), [bx, bz] = spot(e, f); pos.push(ax, low, az, bx, low, bz, bx, high, bz, ax, low, az, bx, high, bz, ax, high, az); }
    hard(pos); const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.updateMatrixWorld(); this.solids.push(m);
  }

  private async start(): Promise<void> {
    this.started = true;
    const size = this.net.chunkSize, had = new Set(this.net.chunks), keys = new Set([-40, 0, 60, 125].flatMap((s) => [-20, 40].map((d) => { const [x, z] = spot(s, d); return `${Math.floor(x / size)}_${Math.floor(z / size)}`; })));
    try { await Promise.all([...keys].filter((k) => had.has(k)).map((k) => this.terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.make();
  }
  private *make(): Generator<void> {
    const b = make(); yield* station(b, (x, z) => surface(x, z, this.terrain.drawn(x, z) ?? 147)); yield* houses(b); yield* this.show(b);
  }
  private *show({ works, top, glass, clear, leaf, inner, signs }: Built): Generator<void> {
    const plain = (o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, ...o });
    this.look = new DeckLook(); this.top = snowy(plain()); this.look.mats.stone.shadowSide = THREE.DoubleSide; // or sunlight creeps in between walls and floors
    (this.look.mats.stone as THREE.MeshStandardMaterial).emissive.set('#0c0d0f');
    const add = (m: Mesher, mat: THREE.Material, cast: boolean): void => { const part = m.part(); if (!part) return; const o = new THREE.Mesh(geometry(part), mat); o.position.set(CORNER[0], 0, CORNER[1]); o.castShadow = cast; o.receiveShadow = true; this.still(o); };
    for (const m of this.look.meshes(works)) { this.still(m); yield; }
    add(top, this.top, true); yield; add(glass, rooms(plain({ roughness: 0.2, metalness: 0.1 }), { pane: LIT, many: 0.8 }), false); add(clear, plain({ roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }), false); yield; this.leaf = snowy(foliage(plain({ roughness: 1 })), 0.85); add(leaf, this.leaf, true); add(inner, new THREE.MeshBasicMaterial({ vertexColors: true }), false); yield;
    const map = writing(), o = new THREE.Mesh(written(signs), new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.1 })); o.position.set(CORNER[0], 0, CORNER[1]); this.still(o);
    this.setWeather(this.weather);
  }
  private still(m: THREE.Mesh): void { m.updateMatrix(); m.matrixAutoUpdate = false; this.group.add(m); m.updateMatrixWorld(true); }

  setWeather(w: Weather): void { this.weather = w; this.look?.setWeather(w); letSnow(w === 'snow'); this.top?.color.setRGB(...powder[w === 'snow' ? 'clear' : w]); this.leaf?.color.set(w === 'rain' ? '#a9b3a6' : '#ffffff'); }

  private toil(budget: number): void {
    const from = performance.now(); let last = from;
    while (this.work && last - from < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }

  update(camera: THREE.Vector3): void {
    const q = way(40), away = Math.hypot(camera.x - q.x, camera.z - q.z) - 90;
    if (away < afar(SIGHT.clear) + 100) { if (!this.started) void this.start(); else if (this.work) this.toil(share(WORK)); }
    this.group.visible = away < afar(SIGHT[this.weather]);
  }
}
