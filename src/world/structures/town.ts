import { afar } from '../../reach';
/**
 * The bridges of the streets in the town away from the lines (town/plan.ts), plain decks between plain walls, and the mouths of its road tunnels
 * (town/portals.ts): those that are close to each other as one shape.
 */
import * as THREE from 'three';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { DECKS, type Deck } from '../decks';
import { DeckLook, Works, drawDeck } from '../decks/model';
import { Terrain } from '../terrain';
import { share } from '../turns';
import { drawMouth } from './town/mouths';
import { TOWN } from './town/plan';
import { PORTALS, type Portal } from './town/portals';

const NEAR = 800, SIGHT: Record<Weather, number> = { clear: 750, rain: 450, snow: 320 }, CELL = 300;

const middle = (d: Deck): readonly [number, number] => [(d.box[0] + d.box[2]) / 2, (d.box[1] + d.box[3]) / 2];
interface Cell { decks: Deck[]; mouths: Portal[] }
/** Those of one square: made when somebody comes near, one bridge at a time. */
class Group {
  readonly group = new THREE.Group();
  private work?: Generator<void>;
  private ready = false;
  private loading = false;
  readonly x: number; readonly z: number;

  constructor(private readonly cell: Cell, private readonly look: DeckLook, private readonly terrain: Terrain) {
    const all = [...cell.decks.map((d) => middle(d)), ...cell.mouths.map((m) => [m.x, m.z] as const)], at = (a: 0 | 1): number => all.reduce((sum, q) => sum + q[a], 0) / all.length;
    this.x = Math.round(at(0)); this.z = Math.round(at(1)); this.group.visible = false;
  }
  /** Nothing is made before the ground is there: the walls stand on it. */
  private async start(): Promise<void> {
    const { size } = this.terrain; this.loading = true;
    try { await Promise.all([...new Set(this.cell.decks.flatMap((d) => d.stations.map((q) => `${Math.floor(q.x / size)}_${Math.floor(q.z / size)}`)))].map((k) => this.terrain.load(k))); this.work = this.make(); } catch { /* tried again on the next frame */ }
    this.loading = false;
  }
  private *make(): Generator<void> {
    const works = new Works(this.x, this.z);
    for (const m of this.cell.mouths) drawMouth(works, m);
    for (const d of this.cell.decks) { drawDeck(works, d, (x, z) => this.terrain.drawn(x, z) ?? d.stations[0].y - 6); yield; }
    for (const m of this.look.meshes(works)) { this.group.add(m); yield; }
  }
  update(camera: THREE.Vector3, sight: number): void {
    const away = Math.hypot(camera.x - this.x, camera.z - this.z);
    if (!this.ready && away < afar(NEAR)) {
      if (!this.work && !this.loading) void this.start(); // without asking for a turn: ground that cannot be had must not make the town look unfinished for ever
      else if (share(1) && this.work) this.ready = !!this.work.next().done;
    }
    this.group.visible = away < sight;
  }
}

export function town(net: NetworkData): Area {
  const terrain = new Terrain(net, import.meta.env.BASE_URL), look = new DeckLook(), cells = new Map<string, Cell>(); let sight = SIGHT.clear;
  const cell = ([x, z]: readonly [number, number]): Cell => { const k = `${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`; let c = cells.get(k); if (!c) cells.set(k, c = { decks: [], mouths: [] }); return c; };
  for (const d of DECKS) if (TOWN.includes(d.plan)) cell(middle(d)).decks.push(d);
  for (const m of PORTALS) cell([m.x, m.z]).mouths.push(m);
  const all = [...cells.values()].map((l) => new Group(l, look, terrain)), group = new THREE.Group(); group.add(...all.map((g) => g.group));
  return { group, solids: [], setWeather: (w) => { sight = SIGHT[w]; look.setWeather(w); }, update: (c) => { for (const g of all) g.update(c, afar(sight)); } };
}
