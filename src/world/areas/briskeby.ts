import { rooms } from '../../shade/rooms';
import { afar } from '../../reach';
import * as THREE from 'three';
import { foliage } from '../materials';
import { lay } from '../steps';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Layer } from '../landmarks/builder';
import { walked, walks } from '../sidewalks/walks';
import { Terrain } from '../terrain';
import { bulk, church } from './briskeby/church';
import { CHURCH, HOMES, type Home } from './briskeby/houses';
import { ROUTE, along, street } from './briskeby/line';
import { dress } from './briskeby/parts';
import { SPECIAL } from './briskeby/special';
import { GARDENS, furnish, garden, sets, type Sets } from './briskeby/street';
import { boards, decals } from './briskeby/textures';
import type { KarlJohan } from './karljohan';
import { Leaves, Works, type Material, type Plan } from './karljohan/kit';
import { corners, eaves, house } from './karljohansgate/houses';
import { SHOWN, windows } from './karljohansgate/textures';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, SMALL = 170;
/** The line is cut into pieces, in metres along it, so that only those in view are drawn; beyond FAR they are drawn without depth. */
const CUTS = [-1, 215, 400, 560, 720, 905, 1080, 1230, 1400, 1545, 1700, 1860, 2300], FAR = 170;
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
const WHEN: Record<keyof Sets, readonly Weather[]> = { always: ['clear', 'rain', 'snow'], warm: ['clear', 'rain'], summer: ['clear'], winter: ['snow'] };
/** Work for one frame in milliseconds: a little while this part of town is still far away, more once it is close. */
const FAR_WORK = 5, NEAR_WORK = 45, NEAR = 420;
type Skin = Material | 'wood';
type Place = NonNullable<NetworkData['landmarks']>[number];
interface Part { group: THREE.Object3D; sphere: THREE.Sphere; from: number; sight: number; when: readonly Weather[]; cut: number }

/** Walls of boards instead of render. */
class Timber extends Works { readonly wood = true; }

/**
 * The way of line 11 from Majorstukrysset to Inkognitogata: the shops on Bogstadveien, the villas on Holtegata with
 * Uranienborg church and school across from them, Briskeby, and the tenements and villas towards the palace.
 * Only the walls are there from the start. The rest is made bit by bit when the camera comes near.
 */
export class Briskeby implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly parts: Part[] = [];
  private readonly tops: THREE.Mesh[] = [];
  private readonly things: THREE.Mesh[]; // walls of trees, benches and the like, filled in when they are made
  private readonly homes: { h: Home; l: Place; s: number; outline: Plan }[];
  private readonly church?: { l: Place; s: number };
  private readonly leaf = foliage(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }));
  private mat?: Record<Skin, THREE.MeshStandardMaterial>;
  private weather: Weather = 'clear';
  private work?: Generator<void>;
  private started = false;
  /** Kept from one try to the next. */
  private terrain?: Terrain;
  private readonly near = new Set<number>(); // pieces whose near view is ready
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData, private readonly square: KarlJohan) {
    const places = new Map((net.landmarks ?? []).map((l) => [l.id, l])), middle = (p: number[]): number => { const n = p.length / 2; return along(p.reduce((a, q, i) => (i % 2 ? a : a + q / n), 0), p.reduce((a, q, i) => (i % 2 ? a + q / n : a), 0)).s; };
    this.homes = HOMES.flatMap((h) => { const l = places.get(`br-${h.id}`); return l ? [{ h, l, s: middle(l.p), outline: corners(l.p) }] : []; });
    const c = places.get(`br-${CHURCH}`); if (c) this.church = { l: c, s: middle(c.p) };
    const solid = (g: THREE.BufferGeometry): THREE.Mesh => { const m = new THREE.Mesh(g); m.updateMatrixWorld(); this.solids.push(m); return m; };
    for (let i = 1; i < CUTS.length; i++) {
      const b = new Works(), here = (s: number): boolean => s >= CUTS[i - 1] && s < CUTS[i];
      for (const { h, l, s, outline } of this.homes) if (here(s)) b.prism(outline, l.y - 3, l.y + eaves(h));
      if (this.church && here(this.church.s)) for (const q of bulk(this.church.l.p)) b.prism(...q);
      if (b.solid.length) solid(b.collider());
    }
    // Out of everybody's reach until there is something to bump into.
    this.things = CUTS.map(() => solid(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));
  }

  private async start(): Promise<void> {
    this.started = true;
    const terrain = this.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL), keys = new Set<string>();
    for (const [x, z] of [...ROUTE, ...this.homes.map((q) => [q.l.p[0], q.l.p[1]] as const)]) for (const a of [-40, 40]) for (const c of [-40, 40]) keys.add(`${Math.floor((x + a) / terrain.size)}_${Math.floor((z + c) / terrain.size)}`);
    try { await Promise.all([...keys].map((k) => terrain.load(k))); await walks.ready(keys); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build(terrain); this.terrain = undefined;
  }

  private *build(terrain: Terrain): Generator<void> {
    const y = (x: number, z: number): number => terrain.height(x, z) ?? 0, up = walked(y), make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const panes = windows(); yield;
    this.mat = {
      ...this.square.mat, glass: rooms(make({ map: panes, roughness: 0.3 }), { shown: SHOWN }),
      decal: make({ map: decals(), transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
      wood: make({ map: boards(), side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
    }; this.setWeather(this.weather); yield;
    // Walls against a neighbour have no windows, whether the neighbour is modelled here or drawn by the map.
    const town: { x: number; z: number; outline: Plan }[] = this.homes.map((q) => ({ x: q.l.p[0], z: q.l.p[1], outline: q.outline })); let n = 0;
    for (const c of terrain.cells.values()) for (const { p } of c.data?.buildings ?? []) if (p.length > 5 && along(p[0], p[1]).d < 70) { town.push({ x: p[0], z: p[1], outline: corners(p) }); if (++n % 40 === 0) yield; }
    const skin = (h: Home): Works => (h.skin === 'wood' ? new Timber() : new Works(h.skin === 'buff' ? 'buff' : 'plaster'));
    // The far view first: it is quickly made and serves until the rest is there.
    for (const plain of [true, false]) for (let i = 1; i < CUTS.length; i++) {
      const works: Works[] = [], here = (s: number): boolean => s >= CUTS[i - 1] && s < CUTS[i];
      for (const { h, l, s, outline } of this.homes) if (here(s)) {
        const b = skin(h), others = town.filter((o) => o.outline !== outline && Math.hypot(o.x - l.p[0], o.z - l.p[1]) < 110).map((o) => o.outline), at = house(b, h, l.p, y, others, { street, plain }); if (!plain) yield;
        dress(b, h, l.p, y, at, plain); SPECIAL[h.id]?.(b, l.p, at); works.push(b); yield;
      }
      if (works.length) yield* this.draw(works, plain ? [FAR, Infinity] : [0, FAR], WHEN.always, i);
      if (!plain) this.near.add(i);
    }
    if (this.church) { const b = new Works(); church(b, this.church.l.p); yield; yield* this.draw([b], [0, Infinity], WHEN.always); }
    for (let i = 1; i < CUTS.length; i++) {
      const o = sets(), leaves = new Leaves(), walls = new Works(), yard = { ...o, always: new Works() }; let green = false;
      for (const { h, l, s } of this.homes) if (GARDENS[h.id] && s >= CUTS[i - 1] && s < CUTS[i]) { garden(yard, leaves, h.id, l.p, h.doors ?? [], y); green = true; yield; }
      furnish(o, up, CUTS[i - 1], CUTS[i]); yield;
      for (const [key, b] of [...Object.entries(o), ['always', yard.always]] as [keyof Sets, Works][]) { if (LAYERS.some((l) => b.has(l))) yield* this.draw([b], [0, SMALL], WHEN[key]); walls.solid.push(...b.solid); }
      if (green) { const m = new THREE.Mesh(leaves.geometry(), this.leaf); m.castShadow = m.receiveShadow = true; this.add(m, [0, 230], WHEN.always); }
      if (walls.solid.length) this.things[i].geometry = walls.collider();
      yield;
    }
  }

  private add(group: THREE.Object3D, [from, sight]: readonly [number, number], when: readonly Weather[], cut = 0): void {
    this.group.add(group);
    this.parts.push({ group, sphere: new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()), from, sight, when, cut });
  }

  /** One mesh per material, made one after the other as a big one takes a while. From afar stone and boards look like render, and no shadows reach the eye. */
  private *draw(works: Works[], range: readonly [number, number], when: readonly Weather[], cut = 0): Generator<void> {
    const found = new Map<Skin, THREE.BufferGeometry[]>(), group = new THREE.Group();
    for (const b of works) { lay(b.flightsIn()); for (const layer of LAYERS) if (b.has(layer)) { const far = range[0] > 0 && (layer === 'stone' || layer === 'yellow'), m = far ? 'plaster' : b instanceof Timber && layer === 'yellow' ? 'wood' : b.material(layer); found.set(m, [...(found.get(m) ?? []), b.geometry(layer)]); } yield; }
    for (const [key, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat![key]);
      mesh.castShadow = key !== 'glass' && key !== 'decal' && !range[0] && (key !== 'top' || range[1] !== SMALL); // a lawn throws none mesh.receiveShadow = true;
      if (key === 'top') { this.tops.push(mesh); if (this.weather === 'snow') mesh.material = this.square.snow; }
      group.add(mesh); yield;
    }
    group.visible = false;
    this.add(group, range, when, cut);
  }

  setWeather(w: Weather): void {
    this.weather = w;
    if (this.mat) for (const t of this.tops) t.material = w === 'snow' ? this.square.snow : this.mat.top;
    // The other walls are lifted and wetted by karljohan.ts; the boards do the same here.
    if (this.mat) { this.mat.wood.color.setScalar(w === 'rain' ? 1.09 : 1.4); this.mat.wood.roughness = w === 'rain' ? 0.7 : 0.92; }
    this.leaf.color.set({ clear: '#7b9950', rain: '#5c7540', snow: '#dde4ea' }[w]);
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
    const away = along(camera.x, camera.z).d, sight = afar(SIGHT[this.weather]);
    if (away > sight + 120) { this.group.visible = false; return; }
    this.group.visible = true;
    if (!this.started) void this.start();
    if (this.work) this.toil(share(away < NEAR ? NEAR_WORK : FAR_WORK));
    for (const p of this.parts) { const d = Math.max(0, camera.distanceTo(p.sphere.center) - p.sphere.radius); p.group.visible = p.when.includes(this.weather) && d < Math.min(p.sight, sight) && (d >= p.from || !this.near.has(p.cut)); } // the far view serves until the near one is made
  }
}
