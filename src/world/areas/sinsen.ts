import * as THREE from 'three';
import { insides } from '../../shade/dark';
import { afar } from '../../reach';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { DECKS } from '../decks';
import { DeckLook, Works, drawDeck, geometry } from '../decks/model';
import { Mesher } from '../mesh';
import { CUTS } from './sinsen/cuts';
import { BOX, surface, floor } from './sinsen/land';
import { drawCut, lampsIn } from './sinsen/model';
import { SINSEN } from './sinsen/plan';
import { railway } from './sinsen/railway';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 950, rain: 500, snow: 350 }, MIDDLE = [3140, -2190] as const, SIZE = 230, MADE = 150;

/**
 * Sinsenkrysset: the bridges of Trondheimsveien, the roundabout, Ring 3 under and over it, and the cuttings and tunnels of the tram and the
 * cycleways. Heights are in sinsen/plan.ts and cuts.ts, and the ground that goes with them comes from the chunk worker (sinsen/fine.ts).
 */
export class Sinsen implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly look = new DeckLook();
  private work?: Generator<void>;
  private ready = false;
  private sight = SIGHT.clear;
  /** Milliseconds the longest piece of work took, for tests. */
  took = 0;

  setWeather(w: Weather): void { this.look.setWeather(w); this.sight = SIGHT[w]; }

  update(camera: THREE.Vector3): void {
    const far = Math.hypot(camera.x - MIDDLE[0], camera.z - MIDDLE[1]) - SIZE;
    this.group.visible = far < afar(this.sight);
    if (far > afar(this.sight) + MADE) return;
    if (this.ready) return;
    this.work ??= this.make();
    const t0 = performance.now(), budget = share(4); let t = t0;
    while (performance.now() - t0 < budget && !(this.ready = !!this.work.next().done)) { this.took = Math.max(this.took, performance.now() - t); t = performance.now(); }
  }

  private *make(): Generator<void> {
    const ground = (x: number, z: number): number => floor(x, z)?.y ?? surface(x, z, 106), names = new Set(SINSEN.map((p) => p.name)), centre = [(BOX[0] + BOX[2]) / 2, (BOX[1] + BOX[3]) / 2] as const;
    const inner = new Mesher(...centre);
    let to = new Works(...centre);
    for (const cut of CUTS) { drawCut(to, inner, cut); lampsIn(to, cut); yield; }
    yield* railway(to);
    this.group.add(...this.look.meshes(to)); yield;
    to = new Works(...centre);
    for (const d of DECKS) if (names.has(d.plan.name)) { drawDeck(to, d, ground); yield; }
    for (const m of this.look.meshes(to)) { this.group.add(m); yield; }
    const part = inner.part();
    if (part) { const m = new THREE.Mesh(geometry(part), insides()); m.position.set(centre[0], 0, centre[1]); this.group.add(m); }
  }
}
