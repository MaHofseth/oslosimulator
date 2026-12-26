import { rooms } from '../../shade/rooms';
import { afar } from '../../reach';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Layer } from '../landmarks/builder';
import { Terrain } from '../terrain';
import type { KarlJohan } from './karljohan';
import { Works, type Material, type Plan } from './karljohan/kit';
import { Strollers, type Passing } from './karljohansgate/crowd';
import { HOUSES, corners, eaves, house, type House } from './karljohansgate/houses';
import { LENGTH } from './karljohansgate/line';
import { dressPark } from './karljohansgate/park';
import { paving } from './karljohansgate/paving';
import { SPECIAL } from './karljohansgate/special';
import { alongS, dressStreet, sets, type Sets } from './karljohansgate/street';
import { decals, setts, slabs, SHOWN, windows } from './karljohansgate/textures';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, SMALL = 260;
/** The street is cut into pieces, in metres along it, so that only those in view are drawn. */
const CUTS = [0, 290, 400, 530, 640, 800, 910, LENGTH + 100];
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
const WHEN: Record<keyof Sets, readonly Weather[]> = { always: ['clear', 'rain', 'snow'], warm: ['clear', 'rain'], summer: ['clear'], winter: ['snow'] };
/** Work for one frame in milliseconds: a little while the street is still far away, more once it is close. */
const FAR_WORK = 5, NEAR_WORK = 45, NEAR = 420;
type Place = NonNullable<NetworkData['landmarks']>[number];

/**
 * Karl Johans gate from the university to the station: the houses along it, the park with Spikersuppa, the paving and what stands on it.
 * It is far from most of the lines, so nothing but its walls is made before the street comes into sight, and then bit by bit.
 */
export class KarlJohansGate implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly parts: { group: THREE.Object3D; sphere: THREE.Sphere; sight: number; when: readonly Weather[] }[] = [];
  private readonly tops: THREE.Mesh[] = [];
  private readonly things: THREE.Mesh[]; // walls of lamps, statues and the like, filled in when they are made
  private readonly houses: { h: House; l: Place; s: number; outline: Plan }[];
  private mat?: Record<Material, THREE.MeshStandardMaterial>;
  private floors: { mesh: THREE.Mesh; snow: boolean }[] = [];
  private strollers?: Strollers;
  private weather: Weather = 'clear';
  private work?: Generator<void>;
  private started = false;
  /** Kept from one try to the next. */
  private terrain?: Terrain;
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData, private readonly square: KarlJohan) {
    const places = new Map((net.landmarks ?? []).map((l) => [l.id, l]));
    this.houses = HOUSES.flatMap((h) => { const l = places.get(`kj-${h.id}`); if (!l) return []; const outline = corners(l.p), n = outline.length, u = outline.reduce((a, p) => a + p[0], 0) / n, v = outline.reduce((a, p) => a + p[1], 0) / n; return [{ h, l, s: alongS(u, -v), outline }]; });
    const solid = (g: THREE.BufferGeometry): THREE.Mesh => { const m = new THREE.Mesh(g); m.updateMatrixWorld(); this.solids.push(m); return m; };
    for (let i = 1; i < CUTS.length; i++) {
      const b = new Works();
      for (const { h, l, s, outline } of this.houses) if (s >= CUTS[i - 1] && s < CUTS[i]) b.prism(outline, l.y - 3, l.y + eaves(h));
      if (b.solid.length) solid(b.collider());
    }
    // Out of everybody's reach until there is something to bump into.
    this.things = CUTS.map(() => solid(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));
  }

  private async start(): Promise<void> {
    this.started = true;
    const terrain = this.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL);
    try { await Promise.all(['0_0', '0_1', '1_0', '1_1', '2_1'].map((k) => terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build(terrain); this.terrain = undefined;
  }

  private *build(terrain: Terrain): Generator<void> {
    const y = (x: number, z: number): number => terrain.height(x, z) ?? 0, make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const panes = windows(); yield;
    this.mat = {
      ...this.square.mat, glass: rooms(make({ map: panes, roughness: 0.3 }), { shown: SHOWN }),
      decal: make({ map: decals(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    }; yield;
    const stone = slabs(); yield; const sett = setts(); yield;
    const lie = (map: THREE.Texture): THREE.MeshStandardMaterial => make({ map, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), slab = lie(stone), wear = slab.clone(), ground = paving(terrain); yield;
    this.floors = ([['street', slab, true], ['park', wear, false], ['road', lie(sett), false]] as const).map(([key, m, snow]) => { const mesh = new THREE.Mesh(ground[key], m); mesh.receiveShadow = true; this.add(mesh, afar(SIGHT.clear)); return { mesh, snow }; });
    yield;
    const outlines = this.houses.map((q) => q.outline);
    for (let i = 1; i < CUTS.length; i++) {
      const works: Works[] = [];
      for (const { h, l, s, outline } of this.houses) if (s >= CUTS[i - 1] && s < CUTS[i]) { const b = new Works(), at = house(b, h, l.p, y, outlines.filter((o) => o !== outline)); SPECIAL[h.id]?.(b, at); works.push(b); yield; }
      if (works.length) { this.draw(works, Infinity, WHEN.always); yield; }
    }
    const furnish = (i: number, dress: (o: Sets) => void): void => {
      const o = sets(), walls = new Works(); dress(o);
      for (const key of Object.keys(o) as (keyof Sets)[]) { if (LAYERS.some((l) => o[key].has(l))) this.draw([o[key]], SMALL, WHEN[key]); walls.solid.push(...o[key].solid); }
      if (walls.solid.length) this.things[i].geometry = walls.collider();
    };
    for (let i = 1; i < CUTS.length; i++) { furnish(i, (o) => dressStreet(o, y, CUTS[i - 1], CUTS[i])); yield; }
    furnish(0, (o) => dressPark(o, y)); yield;
    this.strollers = new Strollers(y, new THREE.Vector3(745, 8, 604)); this.strollers.dress(this.weather); this.group.add(this.strollers.mesh);
  }

  private add(group: THREE.Object3D, sight: number, when: readonly Weather[] = WHEN.always): void {
    this.group.add(group);
    this.parts.push({ group, sphere: new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()), sight, when });
    this.setWeather(this.weather);
  }

  /** One mesh per material. */
  private draw(works: Works[], sight: number, when: readonly Weather[]): void {
    const found = new Map<Material, THREE.BufferGeometry[]>(), group = new THREE.Group();
    for (const b of works) for (const layer of LAYERS) if (b.has(layer)) { const m = b.material(layer); found.set(m, [...(found.get(m) ?? []), b.geometry(layer)]); }
    for (const [key, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat![key]);
      mesh.castShadow = key !== 'glass' && key !== 'decal'; mesh.receiveShadow = true;
      if (key === 'top') this.tops.push(mesh);
      group.add(mesh);
    }
    this.add(group, sight, when);
  }

  setWeather(w: Weather): void {
    const changed = w !== this.weather; this.weather = w;
    for (const t of this.tops) t.material = w === 'snow' ? this.square.snow : this.mat!.top;
    for (const { mesh, snow } of this.floors) {
      // The pedestrian street is taken to be kept clear, so it is only wet when there is snow everywhere else.
      const m = mesh.material as THREE.MeshStandardMaterial; mesh.visible = w !== 'snow' || snow; m.color.setScalar(w === 'clear' ? 1 : 0.66); m.roughness = w === 'clear' ? 1 : 0.55;
    }
    if (changed) this.strollers?.dress(w);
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

  update(camera: THREE.Vector3, dt = 0, passing?: readonly Passing[]): void {
    const away = Math.max(0, Math.hypot(camera.x - 745, camera.z - 604) - 520); // from either end of the street
    if (away > afar(SIGHT[this.weather]) + 120) { this.group.visible = false; return; }
    this.group.visible = true;
    if (!this.started) void this.start();
    if (this.work) this.toil(share(away < NEAR ? NEAR_WORK : FAR_WORK));
    for (const p of this.parts) p.group.visible = p.when.includes(this.weather) && camera.distanceTo(p.sphere.center) < Math.min(p.sight, afar(SIGHT[this.weather])) + p.sphere.radius;
    for (const f of this.floors) f.mesh.visible &&= this.weather !== 'snow' || f.snow;
    if (this.strollers && away < 1) this.strollers.update(camera, dt, passing); else if (this.strollers) this.strollers.mesh.visible = false;
  }
}
