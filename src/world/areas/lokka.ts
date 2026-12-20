import { rooms } from '../../shade/rooms';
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
import { HOUSES, eaves, house, outline, plain, survey, type House } from './lokka/houses';
import { STREETS } from './lokka/line';
import { Sitters } from './lokka/sitters';
import { EXTRA, SPECIALS, type Special } from './lokka/special';
import { dressPlace, dressTables, parasols, pavements, rounds, tables, type Table } from './lokka/street';
import { decals } from './lokka/textures';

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
  private sitters?: Sitters;
  private weather: Weather = 'clear';
  private work?: Generator<void>;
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
    this.things = [0, 1, 2].map(() => solid(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));
  }

  private async start(): Promise<void> {
    this.started = true;
    const size = this.net.chunkSize, keys = new Set([...SPINES.flat(), ...this.houses.flatMap((q) => q.outline.map(([u, v]) => [u, -v] as const))].map(([x, z]) => `${Math.floor(x / size)}_${Math.floor(z / size)}`));
    const terrain = new Terrain(this.net, import.meta.env.BASE_URL);
    try { await Promise.all([...keys].map((k) => terrain.load(k))); await walks.ready(keys); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build(terrain);
  }

  private *build(terrain: Terrain): Generator<void> {
    const y = (x: number, z: number): number => terrain.height(x, z) ?? 0, up = walked(y), make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const panes = windows(); yield;
    this.mat = {
      ...this.square.mat, glass: rooms(make({ map: panes, roughness: 0.3 }), { shown: SHOWN }),
      decal: make({ map: decals(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    }; yield;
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
      this.draw(fine, 0, FINE, WHEN.always, sphere); yield;
    }
    for (let i = 0; i < 3; i++) {
      const o = sets(), walls = new Works(); dressPlace(i, o, up); yield;
      for (const key of Object.keys(o) as (keyof Sets)[]) { if (LAYERS.some((l) => o[key].has(l))) this.draw([o[key]], 0, SMALL, WHEN[key]); walls.solid.push(...o[key].solid); }
      this.things[i].geometry = walls.collider(); yield;
    }
    for (let i = 1; i < CUTS.length + TORSHOV; i++) { const o = sets(), list = seats.filter((t) => piece(t.x, t.z) === i); if (!list.length) continue; dressTables(o, list, up); this.draw([o.summer], 0, 150, WHEN.summer); yield; }
    this.sitters = new Sitters(seats, up); this.group.add(this.sitters.mesh); yield;
    // At Torshov the pavement leads over the platforms of the stop. Tracks elsewhere are left out, as they take time.
    const here = (e: NetworkData['edges'][number]): boolean => e.p.some((v, i) => i % 2 === 1 && v < -1500 && v > -2100 && e.p[i - 1] > 1800 && e.p[i - 1] < 2300);
    const stop = layout({ ...this.net, lines: [], edges: this.net.edges.map((e) => (here(e) ? e : { ...e, p: [0, 0, 1, 0], y: [0, 0], length: 1 })), stops: this.net.stops.filter((s) => s.name === 'Torshov') }), on = (x: number, z: number): number => (z < -1700 ? top(stop, x, z) : undefined) ?? up(x, z); yield;
    this.strollers = new Strollers(on, new THREE.Vector3(1750, 20, -480), rounds(), 150); this.strollers.dress(this.weather); this.group.add(this.strollers.mesh);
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

  setWeather(w: Weather): void {
    const changed = w !== this.weather; this.weather = w;
    for (const t of this.tops) t.material = w === 'snow' ? this.square.snow : this.mat!.top;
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
    const away = Math.max(0, Math.min(...SPINES.map((l) => Math.abs(nearest(l, camera.x, camera.z).d))) - 60);
    if (away > SIGHT[this.weather] + 120) { this.group.visible = false; return; }
    this.group.visible = true;
    if (!this.started) void this.start();
    if (this.work) this.toil(away < NEAR ? NEAR_WORK : FAR_WORK);
    for (const p of this.parts) { const d = Math.max(0, camera.distanceTo(p.sphere.center) - p.sphere.radius); p.group.visible = p.when.includes(this.weather) && d >= p.from && d < Math.min(p.to, SIGHT[this.weather]); }
    if (this.strollers && away < 60) this.strollers.update(camera, dt, passing); else if (this.strollers) this.strollers.mesh.visible = false;
    if (this.sitters) if (away < 120) this.sitters.update(camera, this.weather === 'clear'); else this.sitters.mesh.visible = false;
  }
}
