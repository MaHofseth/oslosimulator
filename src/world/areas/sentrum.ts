import * as THREE from 'three';
import { afar } from '../../reach';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Layer } from '../landmarks/builder';
import { Terrain } from '../terrain';
import type { KarlJohan } from './karljohan';
import { Works, type Material, type Plan } from './karljohan/kit';
import { nearest } from './karljohansgate/line';
import { SHOWN, windows } from './karljohansgate/textures';
import { eaves, house, outline, plain, survey, type Built } from './lokka/houses';
import { crown, town, type Home } from './sentrum/fronts';
import { HOUSES } from './sentrum/houses';
import { STREETS } from './sentrum/line';
import { bins, dressBins, dressWires, hung } from './sentrum/street';
import { decals } from './sentrum/textures';
import { doorways } from './undergrounds/doorways';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, SMALL = 200;
/** Houses nearer than this have depth in their windows and all their mouldings; the rest are flat. */
const FINE = 70;
/** Where Grensen, Storgata and Prinsens gate are cut, in metres along them, so that only the pieces in view are drawn. */
const CUTS = [[150, 900], [150, 290, 450, 560, 1500], [150, 290, 420, 1500]];
const PIECES = CUTS.flatMap((l, street) => l.map((end, i) => ({ street, from: i ? l[i - 1] : -100, end })));
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
/** Work for one frame in milliseconds: a little while the streets are still far away, more once they are close. */
const FAR_WORK = 5, NEAR_WORK = 45, NEAR = 420;
/** How much of a spot is lit in the evening: panes, which are bluish, and in the shops (two rows of pictures in karljohansgate/textures.ts) the goods themselves. */
const PANE = `mix(smoothstep(.14, .34, (diffuseColor.b - diffuseColor.r) / (diffuseColor.b + .02)), dot(diffuseColor.rgb, vec3(.5)), ${SHOWN})`;
type Place = NonNullable<NetworkData['landmarks']>[number];
interface Lot { h: Home; l: Place; n: number; outline: Plan }
interface Part { group: THREE.Object3D; sphere: THREE.Sphere; from: number; to: number }

/** Which piece a place belongs to. */
function piece(x: number, z: number): number {
  const all = STREETS.slice(0, 3).map((line) => nearest(line, x, z)), street = all.reduce((best, q, i) => (Math.abs(q.d) < Math.abs(all[best].d) ? i : best), 0);
  return PIECES.findIndex((p) => p.street === street && all[street].s >= p.from && all[street].s < p.end);
}
/** Every house with its place on the map, landmark `se-<id>`. */
export function lots(net: NetworkData): Lot[] {
  const places = new Map((net.landmarks ?? []).map((l) => [l.id, l]));
  return HOUSES.flatMap((h) => { const l = places.get(`se-${h.id}`); if (!l) return []; const plan = outline(l.p, h.even), n = plan.length; return [{ h, l, n: piece(plan.reduce((a, p) => a + p[0], 0) / n, -plan.reduce((a, p) => a + p[1], 0) / n), outline: plan }]; });
}
/** One house, near or far. Without graphics, so that it can be tested. */
export function draft({ h, l }: Lot, y: (x: number, z: number) => number, others: readonly Plan[], fine: boolean): { b: Works; at: Built } {
  const b = new Works(h.wall === 'buff' ? 'buff' : 'plaster'), here = town(h), at = survey(b, h, l.p, y, others, here);
  if (fine) house(b, h, at, here); else plain(b, h, at, here);
  crown(b, h, at, fine); return { b, at };
}

/**
 * The houses along the trams' streets through the centre: Grensen, Storgata and Prinsens gate. They are houses like those in
 * Grünerløkka, with the fronts, gables and towers of a city centre added in sentrum/fronts.ts.
 */
export class Sentrum implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly parts: Part[] = [];
  private readonly tops: THREE.Mesh[] = [];
  private readonly lots: Lot[];
  private mat?: Record<Material, THREE.MeshStandardMaterial>;
  private weather: Weather = 'clear';
  private work?: Generator<void>;
  private started = false;
  /** Kept from one try to the next. */
  private terrain?: Terrain;
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData, private readonly square: KarlJohan) {
    this.lots = lots(net);
    for (let i = 0; i < PIECES.length; i++) {
      const b = new Works(); for (const { h, l, n, outline } of this.lots) if (n === i) b.prism(outline, l.y - 3, l.y + eaves(h));
      if (b.solid.length) { const m = new THREE.Mesh(doorways(b.collider())); m.updateMatrixWorld(); this.solids.push(m); }
    }
  }

  private async start(): Promise<void> {
    this.started = true;
    const size = this.net.chunkSize, keys = new Set(this.lots.flatMap((q) => q.outline.map(([u, v]) => `${Math.floor(u / size)}_${Math.floor(-v / size)}`))), terrain = this.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL);
    try { await Promise.all([...keys].map((k) => terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build(terrain); this.terrain = undefined;
  }

  private *build(terrain: Terrain): Generator<void> {
    const y = (x: number, z: number): number => terrain.height(x, z) ?? 0, make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const panes = windows(); yield;
    this.mat = {
      ...this.square.mat, glass: rooms(make({ map: panes, roughness: 0.3 }), { pane: PANE, many: 0.62 }),
      decal: make({ map: decals(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    }; yield;
    const mine = this.lots.map((q) => q.outline), built: Built[][] = PIECES.map(() => []);
    for (let i = 0; i < PIECES.length; i++) {
      const fine: Works[] = [], far: Works[] = [];
      for (const lot of this.lots) if (lot.n === i) {
        const others = mine.filter((o) => o !== lot.outline), a = draft(lot, y, others, true); yield;
        fine.push(a.b); built[i].push(a.at); far.push(draft(lot, y, others, false).b); yield;
      }
      const near = yield* this.draw(far, FINE, Infinity); yield* this.draw(fine, 0, FINE, near);
    }
    const wires = hung(this.lots.map(({ h, outline }) => ({ outline, high: eaves(h) }))); yield;
    for (let i = 0; i < PIECES.length; i++) { const b = new Works('plaster', true), here = wires.filter((w) => piece(w.x, w.z) === i), bin = bins(built[i]); if (!here.length && !bin.length) continue; dressWires(b, here, y); dressBins(b, bin, y); yield* this.draw([b], 0, SMALL); }
    this.setWeather(this.weather);
  }

  /** One mesh per material, seen between two distances from the edge of `sphere`. */
  private *draw(works: Works[], from: number, to: number, sphere?: THREE.Sphere): Generator<void, THREE.Sphere> {
    const found = new Map<Material, THREE.BufferGeometry[]>(), group = new THREE.Group();
    for (const b of works) { for (const layer of LAYERS) if (b.has(layer)) { const m = b.material(layer); found.set(m, [...(found.get(m) ?? []), doorways(b.geometry(layer))]); } yield; }
    for (const [key, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat![key]);
      mesh.castShadow = !from && key !== 'glass' && key !== 'decal'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      if (key === 'top') { this.tops.push(mesh); mesh.material = this.weather === 'snow' ? this.square.snow : this.mat!.top; }
      group.add(mesh); yield;
    }
    group.visible = false; this.group.add(group);
    const part: Part = { group, sphere: sphere ?? new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()), from, to };
    this.parts.push(part); return part.sphere;
  }

  setWeather(w: Weather): void {
    this.weather = w;
    for (const t of this.tops) t.material = w === 'snow' ? this.square.snow : this.mat!.top;
  }

  /** Does some of the building, for about so many milliseconds. Tells whether there is more to do. */
  private toil(budget: number): boolean {
    const from = performance.now(); let more = true, last = from;
    while (more && last - from < budget) { more = !this.work!.next().done; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
    if (!more) this.work = undefined;
    return more;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { if (!this.started) await this.start(); if (this.work) while (this.toil(1e6)); }

  update(camera: THREE.Vector3): void {
    const away = Math.max(0, Math.min(...STREETS.slice(0, 3).map((l) => Math.abs(nearest(l, camera.x, camera.z).d))) - 60);
    if (away > afar(SIGHT[this.weather]) + 120) { this.group.visible = false; return; }
    this.group.visible = true;
    if (!this.started) void this.start();
    if (this.work) this.toil(share(away < NEAR ? NEAR_WORK : FAR_WORK));
    for (const p of this.parts) { const d = Math.max(0, camera.distanceTo(p.sphere.center) - p.sphere.radius); p.group.visible = d >= p.from && d < Math.min(p.to, afar(SIGHT[this.weather])); }
  }
}
