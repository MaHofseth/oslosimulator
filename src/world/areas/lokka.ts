import { rooms } from '../../shade/rooms';
import { afar } from '../../reach';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Layer } from '../landmarks/builder';
import { walked, walks } from '../sidewalks/walks';
import { layout, top } from '../stops/layout';
import { Terrain } from '../terrain';
import type { KarlJohan } from './karljohan';
import { Works, type Material, type Plan } from './karljohan/kit';
import { Strollers, type Passing } from './karljohansgate/crowd';
import { nearest } from './karljohansgate/line';
import { sets, type Sets } from './karljohansgate/street';
import { SHOWN, windows } from './karljohansgate/textures';
import { Clutter, strolls, tablesOf, things } from './lokka/clutter';
import { HOUSES, eaves, house, outline, plain, survey, type House } from './lokka/houses';
import { STREETS } from './lokka/line';
import { Sitters } from './lokka/sitters';
import { EXTRA, SPECIALS, type Special } from './lokka/special';
import { dressPlace, dressTables, parasols, pavements, rounds, tables, type Table } from './lokka/street';
import { decals } from './lokka/textures';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, SMALL = 230;
/** Houses nearer than this have depth in their windows and all their mouldings; the rest are flat. */
const FINE = 130;
/** Thorvald Meyers gate is cut into pieces, in metres from the river, so that only those in view are drawn; Torshov comes after them. */
const CUTS = [-200, 130, 310, 450, 570, 710, 830, 900, 1300], TORSHOV = 2;
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
const WHEN: Record<keyof Sets, readonly Weather[]> = { always: ['clear', 'rain', 'snow'], warm: ['clear', 'rain'], summer: ['clear'], winter: ['snow'] };
/** Work for one frame in milliseconds: a little while the street is still far away, more once it is close. */
const FAR_WORK = 5, NEAR_WORK = 45, NEAR = 420;
/** The two parts of town as lines, to know how far away they are. */
const SPINES = [STREETS[0], STREETS[1]];
type Place = NonNullable<NetworkData['landmarks']>[number];
/** The squares of the map round it that have bikes, benches and the like (lokka/things.ts), and from how near they are looked up. */
const SQUARES = [2, 3, 4].flatMap((i) => [-3, -2, -1, 0].map((j): readonly [number, number] => [i, j])), LOOKUP = 160;
interface Part { group: THREE.Object3D; sphere: THREE.Sphere; from: number; to: number; when: readonly Weather[] }

/** Which piece of the area a place belongs to. */
function piece(x: number, z: number): number {
  if (z < -1500) return CUTS.length + (z < -1880 ? 1 : 0);
  const { s } = nearest(STREETS[0], x, z); let i = 1; while (i < CUTS.length - 1 && s >= CUTS[i]) i++; return i;
}

/**
 * Grünerløkka and Torshov as seen from lines 11, 12 and 18: the houses along Thorvald Meyers gate and Vogts gate, the library on
 * Schous plass, Olaf Ryes plass, Birkelunden, and the cafés with their tables. Nothing but its walls is made before it comes into sight.
 */
export class Lokka implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly parts: Part[] = [];
  private readonly tops: THREE.Mesh[] = [];
  private readonly things: THREE.Mesh[]; // walls of lamps, basins and the like, filled in when they are made
  private readonly houses: { h: House; l: Place; n: number; outline: Plan }[];
  private readonly specials: { h: Special; l: Place; n: number; outline: Plan }[];
  private mat?: Record<Material, THREE.MeshStandardMaterial>;
  private strollers?: Strollers;
  private besides?: Strollers;
  private clutter?: Clutter;
  private terrain?: Terrain;
  private readonly squares: { key: string; x: number; z: number; walls: THREE.Mesh; asked: boolean; known: boolean }[];
  private sitters?: Sitters;
  private weather: Weather = 'clear';
  private work?: Generator<void>;
  /** Stand-ins for the houses, see `early`. */
  private soon?: Generator<void>;
  private readonly early: (Part | undefined)[] = [];
  private started = false;
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData, private readonly square: KarlJohan) {
    const places = new Map((net.landmarks ?? []).map((l) => [l.id, l]));
    const find = <T extends { id: number }>(list: readonly T[]): { h: T; l: Place; n: number; outline: Plan }[] => list.flatMap((h) => {
      const l = places.get(`gl-${h.id}`); if (!l) return [];
      const plan = outline(l.p), n = plan.length; return [{ h, l, n: piece(plan.reduce((a, p) => a + p[0], 0) / n, -plan.reduce((a, p) => a + p[1], 0) / n), outline: plan }];
    });
    this.houses = find(HOUSES); this.specials = find(SPECIALS);
    const solid = (g: THREE.BufferGeometry): THREE.Mesh => { const m = new THREE.Mesh(g); m.updateMatrixWorld(); this.solids.push(m); return m; };
    for (let i = 1; i < CUTS.length + TORSHOV; i++) {
      const b = new Works();
      for (const { h, l, n, outline } of this.houses) if (n === i) b.prism(outline, l.y - 3, l.y + eaves(h));
      for (const { h, l, n, outline } of this.specials) if (n === i) b.prism(outline, l.y - 3, l.y + h.high);
      if (b.solid.length) solid(b.collider());
    }
    // Out of everybody's reach until there is something to bump into.
    const nothing = (): THREE.Mesh => solid(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))), size = net.chunkSize;
    this.things = [0, 1, 2].map(nothing); this.squares = SQUARES.map(([i, j]) => ({ key: `${i}_${j}`, x: (i + 0.5) * size, z: (j + 0.5) * size, walls: nothing(), asked: false, known: false }));
  }

  private async start(): Promise<void> {
    this.started = true; if (!this.mat) this.soon ??= this.sketch(); // once, also if the loading has to be tried again
    const size = this.net.chunkSize, keys = new Set([...SPINES.flat(), ...this.houses.flatMap((q) => q.outline.map(([u, v]) => [u, -v] as const))].map(([x, z]) => `${Math.floor(x / size)}_${Math.floor(z / size)}`));
    const terrain = this.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL);
    try { await Promise.all([...keys].map((k) => terrain.load(k))); await walks.ready(keys); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build(terrain);
  }

  /**
   * The houses as they look from afar, on the height that the map gives each of them. They need nothing that has to be loaded, and stand here
   * from the first frame on, until those that follow the ground are ready: before, there was bare paving in their place for a second or two.
   */
  private *sketch(): Generator<void> {
    const make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o }), panes = windows(); yield;
    this.mat = {
      ...this.square.mat, glass: rooms(make({ map: panes, roughness: 0.3 }), { shown: SHOWN }),
      decal: make({ map: decals(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    }; yield;
    const outlines = [...this.houses, ...this.specials].map((q) => q.outline);
    for (let i = 1; i < CUTS.length + TORSHOV; i++) {
      const list: Works[] = [];
      for (const { h, l, n, outline } of this.houses) if (n === i) { const b = new Works(); plain(b, h, survey(b, h, l.p, () => l.y, outlines.filter((o) => o !== outline))); list.push(b); yield; }
      for (const { h, l, n } of this.specials) if (n === i) { const b = new Works(h.walls ?? 'plaster'); h.make(b, () => l.y); list.push(b); yield; }
      this.early[i] = this.draw(list, 0, Infinity, WHEN.always); yield;
    }
  }

  private *build(terrain: Terrain): Generator<void> {
    const y = (x: number, z: number): number => terrain.height(x, z) ?? 0, up = walked(y);
    const outlines = [...this.houses, ...this.specials].map((q) => q.outline), seats: Table[] = parasols();
    for (let i = 1; i < CUTS.length + TORSHOV; i++) {
      const fine: Works[] = [], far: Works[] = [];
      for (const { h, l, n, outline } of this.houses) if (n === i) {
        const a = new Works(h.wall === 'buff' ? 'buff' : 'plaster'), b = new Works(), at = survey(a, h, l.p, y, outlines.filter((o) => o !== outline));
        house(a, h, at); EXTRA[h.id]?.(a, at); plain(b, h, at); fine.push(a); far.push(b); seats.push(...tables(h, at)); yield;
      }
      for (const { h, n } of this.specials) if (n === i) { const b = new Works(h.walls ?? 'plaster'); h.make(b, y); fine.push(b); far.push(b); yield; }
      if (i === 1) { const b = new Works(); pavements(b); fine.push(b); far.push(b); }
      const { sphere } = this.draw(far, FINE, Infinity, WHEN.always); yield;
      this.draw(fine, 0, FINE, WHEN.always, sphere); this.drop(i); yield;
    }
    for (let i = 0; i < 3; i++) {
      const o = sets(), walls = new Works(); dressPlace(i, o, up); yield;
      for (const key of Object.keys(o) as (keyof Sets)[]) { if (LAYERS.some((l) => o[key].has(l))) this.draw([o[key]], 0, SMALL, WHEN[key]); walls.solid.push(...o[key].solid); }
      this.things[i].geometry = walls.collider(); yield;
    }
    for (let i = 1; i < CUTS.length + TORSHOV; i++) { const o = sets(), list = seats.filter((t) => piece(t.x, t.z) === i); if (!list.length) continue; dressTables(o, list, up); this.draw([o.summer], 0, 150, WHEN.summer); yield; }
    const clutter = new Clutter(things(), (x, z) => (this.squares.some((q) => q.known && q.key === `${Math.floor(x / this.net.chunkSize)}_${Math.floor(z / this.net.chunkSize)}`) ? up(x, z) : undefined));
    for (const _ of clutter.make(this.mat!)) yield;
    clutter.dress(this.weather === 'clear'); this.terrain = terrain; this.clutter = clutter; this.group.add(clutter.group);
    const loaded = (x: number, z: number): boolean => terrain.height(x, z) !== undefined; seats.push(...tablesOf(clutter.list).filter((t) => loaded(t.x, t.z)));
    this.sitters = new Sitters(seats, up); this.group.add(this.sitters.mesh); yield;
    // At Torshov the pavement leads over the platforms of the stop. Tracks elsewhere are left out, as they take time.
    const here = (e: NetworkData['edges'][number]): boolean => e.p.some((v, i) => i % 2 === 1 && v < -1500 && v > -2100 && e.p[i - 1] > 1800 && e.p[i - 1] < 2300);
    const stop = layout({ ...this.net, lines: [], edges: this.net.edges.map((e) => (here(e) ? e : { ...e, p: [0, 0, 1, 0], y: [0, 0], length: 1 })), stops: this.net.stops.filter((s) => s.name === 'Torshov') }), on = (x: number, z: number): number => (z < -1700 ? top(stop, x, z) : undefined) ?? up(x, z); yield;
    this.strollers = new Strollers(on, new THREE.Vector3(1750, 20, -480), rounds(), 150); this.strollers.dress(this.weather); this.group.add(this.strollers.mesh); yield;
    this.besides = new Strollers(up, new THREE.Vector3(1700, 20, -480), strolls().filter((l) => l.every(([x, z]) => loaded(x, z))), 150); this.besides.dress(this.weather); this.group.add(this.besides.mesh);
    this.setWeather(this.weather);
  }

  /** One mesh per material, seen between two distances from the edge of `sphere`. */
  private draw(works: Works[], from: number, to: number, when: readonly Weather[], sphere?: THREE.Sphere): Part {
    const found = new Map<Material, THREE.BufferGeometry[]>(), group = new THREE.Group();
    for (const b of works) for (const layer of LAYERS) if (b.has(layer)) { const m = b.material(layer); found.set(m, [...(found.get(m) ?? []), b.geometry(layer)]); }
    for (const [key, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat![key]);
      mesh.castShadow = !from && key !== 'glass' && key !== 'decal'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      if (key === 'top') { this.tops.push(mesh); mesh.material = this.weather === 'snow' ? this.square.snow : this.mat!.top; }
      group.add(mesh);
    }
    group.visible = false; this.group.add(group);
    const part: Part = { group, sphere: sphere ?? new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()), from, to, when };
    this.parts.push(part); return part;
  }

  /** Takes a stand-in away once the houses themselves are there. */
  private drop(i: number): void {
    const p = this.early[i]; if (!p) return;
    this.early[i] = undefined; this.parts.splice(this.parts.indexOf(p), 1); this.group.remove(p.group);
    for (const m of p.group.children as THREE.Mesh[]) { m.geometry.dispose(); const k = this.tops.indexOf(m); if (k >= 0) this.tops.splice(k, 1); }
  }

  setWeather(w: Weather): void {
    const changed = w !== this.weather; this.weather = w;
    for (const t of this.tops) t.material = w === 'snow' ? this.square.snow : this.mat!.top;
    if (changed) for (const s of [this.strollers, this.besides]) s?.dress(w);
    this.clutter?.dress(w === 'clear');
  }

  /** Learns how high the ground is in the squares near by, as what stands there is put on it and can be bumped into. */
  private lookup(camera: THREE.Vector3): void {
    const { terrain, clutter } = this, half = this.net.chunkSize / 2; if (!terrain || !clutter) return;
    for (const q of this.squares) if (!q.asked && Math.max(Math.abs(q.x - camera.x), Math.abs(q.z - camera.z)) < half + LOOKUP) {
      q.asked = true;
      terrain.load(q.key).then(() => walks.ready([q.key])).then(() => {
        q.known = true; clutter.again();
        q.walls.geometry = Clutter.walls(clutter.list.filter((t) => Math.abs(t.x - q.x) <= half && Math.abs(t.z - q.z) <= half), walked((x, z) => terrain.height(x, z)));
      }).catch(() => { q.asked = false; });
    }
  }

  /** Does some of the building, for about so many milliseconds. Tells whether there is more to do. */
  private toil(budget: number): boolean {
    const from = performance.now(); let more = true, last = from;
    while (more && last - from < budget) { more = !(this.soon ?? this.work)!.next().done; if (!more && this.soon) { this.soon = undefined; more = !!this.work; } const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
    if (!more && !this.soon) this.work = undefined;
    return more;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { if (!this.started) await this.start(); if (this.soon || this.work) while (this.toil(1e6)); }

  update(camera: THREE.Vector3, dt = 0, passing?: readonly Passing[]): void {
    const away = Math.max(0, Math.min(...SPINES.map((l) => Math.abs(nearest(l, camera.x, camera.z).d))) - 60);
    if (away > afar(SIGHT[this.weather]) + 120) { this.group.visible = false; return; }
    this.group.visible = true;
    if (!this.started) void this.start();
    if (this.soon || this.work) this.toil(share(away < NEAR ? NEAR_WORK : FAR_WORK));
    for (const p of this.parts) { const d = Math.max(0, camera.distanceTo(p.sphere.center) - p.sphere.radius); p.group.visible = p.when.includes(this.weather) && d >= p.from && d < Math.min(p.to, afar(SIGHT[this.weather])); }
    if (this.strollers && away < 60) this.strollers.update(camera, dt, passing); else if (this.strollers) this.strollers.mesh.visible = false;
    if (this.besides && away < 260) this.besides.update(camera, dt, passing); else if (this.besides) this.besides.mesh.visible = false;
    if (this.clutter) { this.lookup(camera); this.clutter.update(camera); }
    if (this.sitters) if (away < 260) this.sitters.update(camera, this.weather === 'clear'); else this.sitters.mesh.visible = false;
  }
}
