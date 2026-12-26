import * as THREE from 'three';
import { afar } from '../../reach';
import { lay } from '../steps';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Layer } from '../landmarks/builder';
import { walked, walks } from '../sidewalks/walks';
import { Terrain } from '../terrain';
import { HOUSES } from './homansbyen/houses';
import { MAIN, STREETS } from './homansbyen/line';
import { FLAGS, PARASOLS, PHONE, PLANTERS, RUNS, flags, furnish, garden, gate, phone, type Gate } from './homansbyen/street';
import { decals } from './homansbyen/textures';
import { dress, fitted, town, type Villa } from './homansbyen/villas';
import type { KarlJohan } from './karljohan';
import { Works, type Material, type Plan } from './karljohan/kit';
import { corners } from './karljohansgate/houses';
import { nearest } from './karljohansgate/line';
import { sets } from './karljohansgate/street';
import { SHOWN, windows } from './karljohansgate/textures';
import { eaves, house, outline, plain, survey, type Built } from './lokka/houses';
import { dressTables, tables } from './lokka/street';
import { crown, type Home } from './sentrum/fronts';
import { bins, dressBins, dressWires, hung } from './sentrum/street';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, SMALL = 170;
/** Houses nearer than this have depth in their windows and all their mouldings; the rest are flat. */
const FINE = 60;
/** Where the two streets are cut, in metres along them, so that only the pieces in view are drawn. */
const CUTS = [[145, 290, 408, 530, 640, 900], [145, 270, 400, 520, 640, 775, 1500]];
const PIECES = CUTS.flatMap((l, street) => l.map((end, i) => ({ street, from: i ? l[i - 1] : -100, end })));
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
/** Work for one frame in milliseconds: a little while the streets are still far away, more once they are close. */
const FAR_WORK = 5, NEAR_WORK = 45, NEAR = 420;
/** How much of a spot is lit in the evening, as in the centre (sentrum.ts): panes, and in the shops the goods themselves. */
const PANE = `mix(smoothstep(.14, .34, (diffuseColor.b - diffuseColor.r) / (diffuseColor.b + .02)), dot(diffuseColor.rgb, vec3(.5)), ${SHOWN})`;
const ALWAYS: readonly Weather[] = ['clear', 'rain', 'snow'];
type Place = NonNullable<NetworkData['landmarks']>[number];
interface Lot { h: Villa; l: Place; n: number; outline: Plan }
interface Part { group: THREE.Object3D; sphere: THREE.Sphere; from: number; to: number; when: readonly Weather[] }

/** Which piece a place belongs to. */
function piece(x: number, z: number): number {
  const all = STREETS.slice(0, MAIN).map((line) => nearest(line, x, z)), street = Math.abs(all[0].d) < Math.abs(all[1].d) ? 0 : 1;
  return PIECES.findIndex((p) => p.street === street && all[street].s >= p.from && all[street].s < p.end);
}
/** Every house with its place on the map, landmark `ho-<id>`. */
export function lots(net: NetworkData): Lot[] {
  const places = new Map((net.landmarks ?? []).map((l) => [l.id, l]));
  return HOUSES.flatMap((h) => { const l = places.get(`ho-${h.id}`); if (!l) return []; const plan = outline(l.p, h.even), n = plan.length; return [{ h: fitted(h, plan), l, n: piece(plan.reduce((a, p) => a + p[0], 0) / n, -plan.reduce((a, p) => a + p[1], 0) / n), outline: plan }]; });
}
/** The same with the front of a villa towards Josefines gate, also where that is made of short walls. */
function turned(h: Villa, at: Built): Built {
  if (!h.open || at.main.street < MAIN) return at;
  const main = at.walls.filter((w) => w.kind === 'front' && w.street >= 0 && w.street < MAIN && w.f.len > 4).sort((a, b) => b.f.len - a.f.len)[0];
  return main ? { ...at, main } : at;
}
/** One house, near or far. Without graphics, so that it can be tested. */
export function draft({ h, l }: Lot, y: (x: number, z: number) => number, others: readonly Plan[], fine: boolean): { b: Works; at: Built } {
  const b = new Works(h.wall === 'buff' ? 'buff' : 'plaster'), here = town(h), at = turned(h, survey(b, h, l.p, y, others, here));
  if (fine) house(b, h, at, here); else plain(b, h, at, here);
  crown(b, h as unknown as Home, at, fine); dress(b, h, at, fine); return { b, at };
}

/**
 * Josefines gate and Thereses gate, along lines 17 and 18 and on to Uranienborg: the villas of Homansbyen behind their gardens, and
 * the apartment houses from Bislett to Adamstuen. They are made with the house kit of Grünerløkka and the fronts of the centre; what
 * the villas have besides is in homansbyen/villas.ts, and the gardens are in homansbyen/street.ts.
 */
export class Homansbyen implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly parts: Part[] = [];
  private readonly tops: THREE.Mesh[] = [];
  private readonly lots: Lot[];
  private readonly yards: THREE.Mesh[];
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
    const solid = (g: THREE.BufferGeometry): THREE.Mesh => { const m = new THREE.Mesh(g); m.updateMatrixWorld(); this.solids.push(m); return m; };
    for (let i = 0; i < PIECES.length; i++) {
      const b = new Works(); for (const { h, l, n, outline } of this.lots) if (n === i) b.prism(outline, l.y - 3, l.y + eaves(h));
      if (b.solid.length) solid(b.collider());
    }
    // The fences are out of everybody's reach until the ground they stand on is known.
    this.yards = PIECES.map(() => solid(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));
  }

  private async start(): Promise<void> {
    this.started = true;
    const size = this.net.chunkSize, keys = new Set(this.lots.flatMap((q) => q.outline.map(([u, v]) => `${Math.floor(u / size)}_${Math.floor(-v / size)}`))), terrain = this.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL);
    for (const line of STREETS.slice(0, MAIN)) for (const [x, z] of line) keys.add(`${Math.floor(x / size)}_${Math.floor(z / size)}`);
    try { await Promise.all([...keys].map((k) => terrain.load(k))); await walks.ready(keys); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build(terrain); this.terrain = undefined;
  }

  private *build(terrain: Terrain): Generator<void> {
    const y = (x: number, z: number): number => terrain.height(x, z) ?? 0, up = walked(y), make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const panes = windows(); yield;
    this.mat = {
      ...this.square.mat, glass: rooms(make({ map: panes, roughness: 0.3 }), { pane: PANE, many: 0.62 }),
      decal: make({ map: decals(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    }; yield;
    // Walls against a neighbour have no windows, whoever draws the neighbour.
    const around: Plan[] = [...this.lots.map((q) => q.outline), ...(this.net.landmarks ?? []).filter((l) => l.id.startsWith('bi-') && l.p.length > 5).map((l) => corners(l.p))]; let n = 0;
    for (const c of terrain.cells.values()) for (const { p } of c.data?.buildings ?? []) if (p.length > 5 && STREETS.slice(0, MAIN).some((l) => Math.abs(nearest(l, p[0], p[1]).d) < 70)) { around.push(corners(p)); if (++n % 40 === 0) yield; }
    const built: Built[][] = PIECES.map(() => []), gates: Gate[] = [], cafes = [...PARASOLS], stuck: number[][] = PIECES.map(() => []); // what stands out from the houses
    for (let i = 0; i < PIECES.length; i++) {
      const fine: Works[] = [], far: Works[] = [];
      for (const lot of this.lots) if (lot.n === i) {
        const [u, v] = lot.outline[0], others = around.filter((o) => o !== lot.outline && Math.hypot(o[0][0] - u, o[0][1] - v) < 110), a = draft(lot, y, others, true); yield;
        fine.push(a.b); stuck[i].push(...a.b.solid); built[i].push(a.at); far.push(draft(lot, y, others, false).b); if (i < CUTS[0].length) { const g = lot.h.cellar && gate(lot.h, a.at); if (g) gates.push(g); } else cafes.push(...tables(lot.h as never, a.at)); yield;
      }
      const near = yield* this.draw(far, FINE, Infinity); yield* this.draw(fine, 0, FINE, near);
    }
    const wires = hung(this.lots.map(({ h, outline }) => ({ outline, high: eaves(h) })), STREETS.slice(1, MAIN)); yield;
    for (const [i, p] of PIECES.entries()) {
      const b = new Works('plaster', true), yard = new Works(), here = (x: number, z: number): boolean => piece(x, z) === i;
      for (const run of RUNS) if (!p.street && run.from >= p.from && run.from < p.end) { garden(yard, run, gates, y); yield; }
      if (!p.street) flags(b, FLAGS.filter(([s]) => s >= p.from && s < p.end), y);
      dressWires(b, wires.filter((w) => here(w.x, w.z)), y); if (p.street) dressBins(b, bins(built[i]), up);
      if (here(...PLANTERS[0])) furnish(yard, up); if (here(PHONE.x, PHONE.z)) phone(b, up); yield;
      yield* this.draw([yard], 0, SMALL); yield* this.draw([b], 0, SMALL);
      const o = sets(), out = cafes.filter((t) => here(t.x, t.z)); if (out.length) { dressTables(o, out, up); yield* this.draw([o.summer], 0, 120, undefined, ['clear']); }
      yard.solid.push(...b.solid, ...stuck[i]); if (yard.solid.length) this.yards[i].geometry = yard.collider(); yield;
    }
    this.setWeather(this.weather);
  }

  /** One mesh per material, seen between two distances from the edge of `sphere`. */
  private *draw(works: Works[], from: number, to: number, sphere?: THREE.Sphere, when = ALWAYS): Generator<void, THREE.Sphere> {
    const found = new Map<Material, THREE.BufferGeometry[]>(), group = new THREE.Group();
    for (const b of works) { for (const layer of LAYERS) if (b.has(layer)) { const m = b.material(layer); found.set(m, [...(found.get(m) ?? []), b.geometry(layer)]); } lay(b.flightsIn()); yield; }
    if (!found.size) return new THREE.Sphere();
    for (const [key, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat![key]);
      mesh.castShadow = !from && key !== 'glass' && key !== 'decal' && (key !== 'top' || to !== SMALL); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; // a lawn throws no shadow
      if (key === 'top') { this.tops.push(mesh); mesh.material = this.weather === 'snow' ? this.square.snow : this.mat!.top; }
      group.add(mesh); yield;
    }
    group.visible = false; this.group.add(group);
    const part: Part = { group, sphere: sphere ?? new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()), from, to, when };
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
    const away = Math.max(0, Math.min(...STREETS.slice(0, MAIN).map((l) => Math.abs(nearest(l, camera.x, camera.z).d))) - 60);
    if (away > afar(SIGHT[this.weather]) + 120) { this.group.visible = false; return; }
    this.group.visible = true;
    if (!this.started) void this.start();
    if (this.work) this.toil(share(away < NEAR ? NEAR_WORK : FAR_WORK));
    for (const p of this.parts) { const d = Math.max(0, camera.distanceTo(p.sphere.center) - p.sphere.radius); p.group.visible = d >= p.from && d < Math.min(p.to, afar(SIGHT[this.weather])) && p.when.includes(this.weather); }
  }
}
