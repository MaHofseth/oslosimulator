import { afar } from '../../reach';
/**
 * The small bridges and underpasses of the tram lines in the west and north (plan.ts, land.ts): the walls of each cutting and the mouths of
 * its tunnel, the decks of the streets and paths over them, and Hoffselva's water. The tram's own decks are drawn with the track.
 */
import * as THREE from 'three';
import { insides } from '../../shade/dark';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { riverMaterial, tintRiver } from '../areas/akerselva/water';
import { cutting, lampsIn } from '../cuts/model';
import type { Cut } from '../cuts/cut';
import type { Site } from '../cuts/site';
import { DECKS, out, type DeckPlan, type Station } from '../decks';
import { CONCRETE, DeckLook, Works, drawDeck, geometry } from '../decks/model';
import { Mesher, rgb, type Vec } from '../mesh';
import { BED, DEEP, HOFF_CYCLES, HOFF_FOOT, HOFF_PATH, JAR_BRU, JAR_ROAD, ULLERN_CYCLES, ULLERNVEIEN } from './west/plan';
import { BRANCH_CUT, FURULUND, HOFF, JAR, JAR_CUT, LANE_CUT, PATH_CUT, SINSENTERRASSEN, STREAM_CUT, TRACK_CUT, ULLERN } from './west/land';
import { share } from '../turns';

const NEAR = 800, SIGHT: Record<Weather, number> = { clear: 700, rain: 450, snow: 320 };
const WATER = rgb('#34453f'), DARK = rgb('#161616');

/** One place: made when somebody comes near, a little at a time. */
class Place implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private look?: DeckLook;
  private work?: Generator<void>;
  private ready = false;
  private weather: Weather = 'clear';
  private readonly water = riverMaterial();

  constructor(private readonly at: readonly [x: number, z: number], private readonly site: Site, private readonly cuts: readonly Cut[], private readonly decks: readonly DeckPlan[], private readonly wet?: (m: Mesher, works: Works) => void) {}

  private *make(): Generator<void> {
    const works = new Works(...this.at), inner = new Mesher(...this.at), wet = new Mesher(...this.at, true);
    const ground = (x: number, z: number): number => this.site.floor(x, z)?.y ?? this.site.surface(x, z, 0);
    for (const cut of this.cuts) { yield* cutting(works, inner, cut); lampsIn(works, cut); yield; }
    for (const d of DECKS) if (this.decks.includes(d.plan)) { drawDeck(works, d, ground); yield; }
    this.wet?.(wet, works);
    this.look = new DeckLook(); this.setWeather(this.weather); yield;
    for (const m of this.look.meshes(works)) { this.group.add(m); yield; }
    const add = (part: ReturnType<Mesher['part']>, mat: THREE.Material): void => { if (!part) return; const m = new THREE.Mesh(geometry(part), mat); m.position.set(this.at[0], 0, this.at[1]); m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; this.group.add(m); };
    add(inner.part(), insides());
    add(wet.part(), this.water);
  }
  setWeather(w: Weather): void { this.weather = w; this.look?.setWeather(w); tintRiver(this.water, w); }
  update(camera: THREE.Vector3): void {
    const away = Math.hypot(camera.x - this.at[0], camera.z - this.at[1]); if (away < afar(NEAR)) { this.work ??= this.make(); if (!this.ready && share(2)) this.ready = !!this.work.next().done; }
    this.group.visible = away < afar(SIGHT[this.weather]);
  }
}

/** Hoffselva's water, a little below the land between its walls, and dark mouths where it comes out of the ground and goes back in. */
function stream(m: Mesher, works: Works): void {
  const d = STREAM_CUT.deck, l = d.stations, across = [-1, -0.5, 0, 0.5, 1];
  let last = -1;
  for (const q of l) {
    const row = m.count;
    for (const a of across) { const [x, y, z] = out(q, a * (BED - 0.02), DEEP); m.vertex(x, y, z, 0, 1, 0, WATER, 0, q.s, a * BED); }
    if (last >= 0) for (let k = 0; k < across.length - 1; k++) m.idx.push(last + k, last + k + 1, row + k, last + k + 1, row + k + 1, row + k);
    last = row;
  }
  for (const [s, way] of [[0, 1], [d.length, -1]] as const) culvert(works, d.at(s), way);
}
/** A round mouth in the wall across the end of the bed, black inside. `way` is 1 if the bed lies ahead. */
function culvert(w: Works, q: Station, way: 1 | -1): void {
  const n = 10, r = BED * 0.55, top = (t: number): Vec => { const a = Math.PI * t, [x, y, z] = out(q, -Math.cos(a) * r, DEEP - 0.05 + Math.sin(a) * r * 0.9); return [x + q.dx * way * 0.04, y, z + q.dz * way * 0.04]; };
  const foot = (t: number): Vec => { const [x, y, z] = out(q, -Math.cos(Math.PI * t) * r, DEEP - 0.05); return [x + q.dx * way * 0.04, y, z + q.dz * way * 0.04]; };
  for (let k = 0; k < n; k++) { const [a, b] = way > 0 ? [k / n, (k + 1) / n] : [(k + 1) / n, k / n]; w.stone.quad(foot(a), foot(b), top(b), top(a), DARK); }
  // A band of concrete round it.
  for (let k = 0; k < n; k++) {
    const t0 = way > 0 ? k / n : (k + 1) / n, t1 = way > 0 ? (k + 1) / n : k / n, ring = (t: number, o: number): Vec => { const a = Math.PI * t, [x, y, z] = out(q, -Math.cos(a) * (r + o), DEEP - 0.05 + Math.sin(a) * (r + o) * 0.9); return [x + q.dx * way * 0.06, y, z + q.dz * way * 0.06]; };
    w.stone.quad(ring(t0, 0), ring(t1, 0), ring(t1, 0.35), ring(t0, 0.35), CONCRETE);
  }
}

/** The five places. */
export function structures(): Area {
  const all = [
    new Place([-2805, -700], HOFF, [STREAM_CUT], [HOFF_CYCLES, HOFF_FOOT, HOFF_PATH], stream),
    new Place([-4018, -390], FURULUND, [LANE_CUT, BRANCH_CUT], []),
    new Place([-3925, -612], ULLERN, [TRACK_CUT], [ULLERNVEIEN, ULLERN_CYCLES]),
    new Place([2885, -1795], SINSENTERRASSEN, [PATH_CUT], []),
    new Place([-5970, -915], JAR, [JAR_CUT], [JAR_BRU, JAR_ROAD]),
  ];
  const group = new THREE.Group(); group.add(...all.map((p) => p.group));
  return { group, solids: [], setWeather: (w) => { for (const p of all) p.setWeather(w); }, update: (c) => { for (const p of all) p.update(c); } };
}
