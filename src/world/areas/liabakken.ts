import * as THREE from 'three';
import { afar } from '../../reach';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { geometry } from '../decks/model';
import { Mesher } from '../mesh';
import { share } from '../turns';
import { LIT, type Set } from './gronland/kit';
import { block } from './liabakken/blocks';
import { BLOCKS, type Block } from './liabakken/plan';

/** They stand on a slope and are seen from across the valley. */
const SIGHT: Record<Weather, number> = { clear: 1400, rain: 480, snow: 330 }, WORK = 3;
/** The slope from the north to the south, in parts that are drawn by themselves. */
const EDGES = [-5600, -5420, -5250, -4900];
interface Place { at: [number, number]; blocks: Block[]; group: THREE.Group; hard: THREE.Mesh; work?: Generator<void>; done: boolean }

/** The terrace blocks at Liabakken, see liabakken/plan.ts. Made the first time somebody comes near. */
export class Liabakken implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly places: Place[] = [];
  private mats?: { wall: THREE.MeshStandardMaterial; glass: THREE.MeshStandardMaterial };
  private weather: Weather = 'clear';
  /** Milliseconds the longest piece of work took, for tests. */
  took = 0;

  constructor() {
    EDGES.forEach((to, i) => {
      const blocks = BLOCKS.filter((b) => b.at[1] < to && b.at[1] >= (EDGES[i - 1] ?? -Infinity)), at = [0, 1].map((c) => Math.round(blocks.reduce((a, b) => a + b.at[c] / blocks.length, 0))) as [number, number];
      // Out of everybody's reach until the blocks are made, as the list of what is solid is read once.
      const group = new THREE.Group(), hard = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3)));
      group.visible = false; group.name = `liabakken-${i}`; hard.updateMatrixWorld(); this.group.add(group); this.solids.push(hard); this.places.push({ at, blocks, group, hard, done: false });
    });
  }
  private *make(p: Place): Generator<void> {
    const set: Set = { wall: new Mesher(...p.at), glass: new Mesher(...p.at) }, walls: number[] = [];
    for (const b of p.blocks) yield* block(set, b, walls);
    p.hard.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(walls, 3)); yield;
    this.mats ??= { wall: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), glass: rooms(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 }), { pane: LIT, many: 0.7 }) };
    for (const k of ['wall', 'glass'] as const) { const part = set[k].part(); yield; if (!part) continue; const m = new THREE.Mesh(geometry(part), this.mats[k]); m.position.set(p.at[0], 0, p.at[1]); m.castShadow = k === 'wall'; m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; p.group.add(m); yield; }
    p.done = true; this.setWeather(this.weather);
  }

  setWeather(w: Weather): void { this.weather = w; this.mats?.wall.color.set(w === 'rain' ? '#b4b4b4' : '#ffffff'); }
  update(camera: THREE.Vector3): void {
    for (const p of this.places) {
      const far = Math.max(0, Math.hypot(camera.x - p.at[0], camera.z - p.at[1]) - 120); p.group.visible = far < afar(SIGHT[this.weather]);
      if (!p.done && far < afar(SIGHT.clear) + 100) { p.work ??= this.make(p); this.toil(p, share(WORK)); }
    }
  }
  private toil(p: Place, budget: number): void { const t0 = performance.now(); let t = t0; while (!p.done && t - t0 < budget) { p.work!.next(); const now = performance.now(); this.took = Math.max(this.took, now - t); t = now; } }
  /** All of it at once, for the tests. */
  finish(): void { for (const p of this.places) { p.work ??= this.make(p); this.toil(p, Infinity); } }
}
