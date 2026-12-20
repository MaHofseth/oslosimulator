import { rooms } from '../../shade/rooms';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Layer } from '../landmarks/builder';
import { Terrain } from '../terrain';
import type { KarlJohan } from './karljohan';
import { Works, type Material, type Plan } from './karljohan/kit';
import { corners } from './karljohansgate/houses';
import { glass } from './karljohansgate/textures';
import { HOMES, Town, eaves, home, type Home, type Near } from './frogner/houses';
import { away, park, rails } from './frogner/line';
import { SOLLI, SPECIAL, axis, solli } from './frogner/places';
import { decals } from './frogner/textures';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, SMALL = 280, FINE = 110;
/** The houses are drawn in groups round these places along the line, so that only those in view cost anything. */
const GROUPS = [[-560, 400], [-490, 455], [-640, 310], [-730, 235], [-830, 200], [-900, 80], [-990, -30], [-1090, -130], [-1190, -230], [-1260, -340], [-1330, -420]] as const;
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'], ALWAYS: readonly Weather[] = ['clear', 'rain', 'snow'];
/** Work for one frame in milliseconds: a little while this part of town is still far away, more once it is close. */
const FAR_WORK = 5, NEAR_WORK = 45, NEAR = 420;
type Place = NonNullable<NetworkData['landmarks']>[number];

/**
 * Frogner, along lines 12, 13, 15 and 19: Solli plass with its fountain, the houses on Frognerveien up to Frogner plass,
 * and the bridge behind the gate of the Vigeland park (the gate and the Monolith are in vestbanen/vigeland.ts).
 * Only the walls are there from the start. The rest is made bit by bit when the camera comes near.
 */
export class Frogner implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly parts: { group: THREE.Object3D; sphere: THREE.Sphere; sight: number; when: readonly Weather[] }[] = [];
  private readonly tops: THREE.Mesh[] = [];
  private readonly things: THREE.Mesh; // walls of statues and the bridge, filled in when they are made
  private readonly homes: { h: Home; l: Place; group: number; outline: Plan }[];
  private readonly sites: THREE.Vector2[];
  private readonly tracks: ReturnType<typeof rails>;
  private mat?: Record<Material, THREE.MeshStandardMaterial>;
  private weather: Weather = 'clear';
  private work?: Generator<void>;
  private started = false;
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData, private readonly square: KarlJohan) {
    const places = new Map((net.landmarks ?? []).map((l) => [l.id, l]));
    this.tracks = rails(net);
    this.homes = HOMES.flatMap((h) => {
      const l = places.get(`fr-${h.id}`); if (!l) return [];
      const outline = corners(l.p), n = outline.length, x = outline.reduce((a, p) => a + p[0], 0) / n, z = -outline.reduce((a, p) => a + p[1], 0) / n, far = GROUPS.map(([a, c]) => Math.hypot(a - x, c - z));
      return [{ h, l, group: far.indexOf(Math.min(...far)), outline }];
    });
    this.sites = [...GROUPS.map(([x, z]) => new THREE.Vector2(x, z)), new THREE.Vector2(...park(0, 80)), new THREE.Vector2(...park(0, 250))];
    const solid = (g: THREE.BufferGeometry): THREE.Mesh => { const m = new THREE.Mesh(g); m.updateMatrixWorld(); this.solids.push(m); return m; };
    GROUPS.forEach((_, i) => { const b = new Works(); for (const { h, l, group, outline } of this.homes) if (group === i) b.prism(outline, l.y - 3, l.y + eaves(h)); if (b.solid.length) solid(b.collider()); });
    // Out of everybody's reach until there is something to bump into.
    this.things = solid(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3)));
  }

  private async start(): Promise<void> {
    this.started = true;
    const terrain = new Terrain(this.net, import.meta.env.BASE_URL), keys = new Set<string>(), want = (x: number, z: number): void => { for (const a of [-30, 30]) for (const c of [-30, 30]) keys.add(`${Math.floor((x + a) / terrain.size)}_${Math.floor((z + c) / terrain.size)}`); };
    for (const { l } of this.homes) want(l.p[0], l.p[1]);
    for (let v = 40; v < 400; v += 50) want(...park(0, v));
    want(SOLLI.basin.x, SOLLI.basin.z); want(...SOLLI.key);
    try { await Promise.all([...keys].map((k) => terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build(terrain);
  }

  private *build(terrain: Terrain): Generator<void> {
    const y = (x: number, z: number): number => terrain.height(x, z) ?? 0, make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const panes = glass(); yield;
    this.mat = {
      ...this.square.mat, glass: rooms(make({ map: panes, roughness: 0.3 })),
      decal: make({ map: decals(), transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    }; yield;
    // Walls against a neighbour have no windows, whether the neighbour is modelled here or drawn by the map.
    const town: (Near & { x: number; z: number })[] = this.homes.map((q) => ({ x: q.l.p[0], z: q.l.p[1], outline: q.outline, top: q.l.y + eaves(q.h) }));
    for (const c of terrain.cells.values()) for (const { p, h } of c.data?.buildings ?? []) if (p.length > 5) town.push({ x: p[0], z: p[1], outline: corners(p), top: y(p[0], p[1]) + h });
    yield;
    const street = (x: number, z: number, nx: number, nz: number): boolean => { const d = away(this.tracks, x, z); return d < 36 && away(this.tracks, x + nx * 3, z + nz * 3) < d + 1.6; };
    for (const group of GROUPS.keys()) {
      const works: Works[] = [], fine: Works[] = [];
      for (const { h, l, group: g, outline } of this.homes) if (g === group) {
        const b = new Town(h.buff ? 'buff' : 'plaster'), d = new Works('plaster', true), at = yield* home(b, d, h, l.p, y, town.filter((o) => o.outline !== outline && Math.hypot(o.x - l.p[0], o.z - l.p[1]) < 130), street);
        SPECIAL[h.id]?.(b, l.p, at, y); works.push(b); fine.push(d); yield;
      }
      if (works.length) { this.draw(works, Infinity); yield; this.draw(fine, FINE, ALWAYS, false); yield; }
    }
    const square = new Works(), wet = new Works(), bridge = new Works(), small = new Works();
    solli(square, wet, y, this.tracks); this.draw([square], SMALL); this.draw([wet], SMALL, ['clear', 'rain']); yield;
    axis(bridge, small, y); yield;
    this.draw([bridge], 600); this.draw([small], 420); yield;
    const walls = new Works(); walls.solid.push(...square.solid, ...bridge.solid); this.things.geometry = walls.collider();
  }

  /** One mesh per material. */
  private draw(works: Works[], sight: number, when = ALWAYS, shade = true): void {
    const found = new Map<Material, THREE.BufferGeometry[]>(), group = new THREE.Group();
    for (const b of works) for (const layer of LAYERS) if (b.has(layer)) { const m = b.material(layer); found.set(m, [...(found.get(m) ?? []), b.geometry(layer)]); }
    for (const [key, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat![key]);
      mesh.castShadow = shade && key !== 'glass' && key !== 'decal'; mesh.receiveShadow = true;
      if (key === 'top') this.tops.push(mesh);
      group.add(mesh);
    }
    this.group.add(group); this.parts.push({ group, sphere: new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()), sight, when });
    this.setWeather(this.weather);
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
    let away = Infinity; for (const s of this.sites) away = Math.min(away, Math.hypot(s.x - camera.x, s.y - camera.z) - 80);
    this.group.visible = away < SIGHT[this.weather] + 120;
    if (!this.group.visible) return;
    if (!this.started) void this.start();
    if (this.work) this.toil(away < NEAR ? NEAR_WORK : FAR_WORK);
    for (const p of this.parts) p.group.visible = p.when.includes(this.weather) && camera.distanceTo(p.sphere.center) < Math.min(p.sight, SIGHT[this.weather]) + p.sphere.radius;
  }
}
