import { rooms } from '../../shade/rooms';
import { afar } from '../../reach';
import * as THREE from 'three';
import { lay } from '../steps';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Layer } from '../landmarks/builder';
import { Terrain } from '../terrain';
import { PLACES } from './bislett/places';
import { Town, corners, drape, type Place, type Site, type Skin, type Work } from './bislett/kit';
import { panes, signs } from './bislett/textures';
import type { KarlJohan } from './karljohan';
import { setts, SHOWN, windows } from './karljohansgate/textures';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, SMALL = 220;
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
/** Work for one frame in milliseconds: a little while a place is still far away, more once it is close. */
const FAR_WORK = 4, NEAR_WORK = 40, NEAR = 320;

/** One of the places and how far it has come. */
interface Spot { place: Place; group: THREE.Group; small: THREE.Group; plants: THREE.Group; floor?: THREE.Mesh; work?: Generator<void>; loading: boolean; done: boolean }

/**
 * What lines 17 and 18 pass from the court house to Blindern: the court house, Holbergs plass, Bislett, Adamstuen, Ullevål hospital,
 * John Colletts plass and the university. Each place is made bit by bit when the tram comes near; only its walls are there from the start.
 */
export class Bislett implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly spots: Spot[];
  private readonly things: THREE.Mesh[];
  private readonly tops: THREE.Mesh[] = [];
  private readonly marks: Map<string, { p: number[]; y: number }>;
  private readonly terrain: Terrain;
  private mat?: Record<Skin, THREE.MeshStandardMaterial> & { sett: THREE.MeshStandardMaterial };
  private weather: Weather = 'clear';
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(net: NetworkData, private readonly square: KarlJohan) {
    this.marks = new Map((net.landmarks ?? []).map((l) => [l.id, l]));
    this.terrain = new Terrain(net, import.meta.env.BASE_URL);
    const solid = (g: THREE.BufferGeometry): THREE.Mesh => { const m = new THREE.Mesh(g); m.updateMatrixWorld(); this.solids.push(m); return m; };
    this.spots = PLACES.map((place) => {
      const b = new Town();
      for (const [id, h] of Object.entries(place.tall)) { const l = this.marks.get(`bi-${id}`); if (l) b.prism(corners(l.p), l.y - 4, l.y + h); }
      if (b.solid.length) solid(b.collider());
      const s: Spot = { place, group: new THREE.Group(), small: new THREE.Group(), plants: new THREE.Group(), loading: false, done: false };
      s.small.add(s.plants); s.group.add(s.small); s.group.visible = false; this.group.add(s.group);
      return s;
    });
    // Out of everybody's reach until there is something to bump into.
    this.things = PLACES.map(() => solid(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));
  }

  private async start(s: Spot): Promise<void> {
    s.loading = true;
    const { at: [x, z], r } = s.place, size = this.terrain.size, keys = new Set<string>();
    for (const dx of [-r - 20, 0, r + 20]) for (const dz of [-r - 20, 0, r + 20]) keys.add(`${Math.floor((x + dx) / size)}_${Math.floor((z + dz) / size)}`);
    try { await Promise.all([...keys].map((k) => this.terrain.load(k))); } catch { s.loading = false; return; } // tried again on the next frame
    s.work = this.build(s);
  }

  private *materials(): Generator<void> {
    const make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const own = panes(); yield; const words = signs(); yield; const shared = windows(); yield; const sett = setts(); yield;
    this.mat ??= {
      ...this.square.mat, glass: rooms(make({ map: own, roughness: 0.3 }), { shown: 'step(.25, vMapUv.x) * step(vMapUv.x, .75) * step(.28125, 1. - vMapUv.y) * step(1. - vMapUv.y, .4375)' }), panes: rooms(make({ map: shared, roughness: 0.3 }), { shown: SHOWN }),
      decal: make({ map: words, transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
      sett: make({ map: sett, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }),
    };
    this.setWeather(this.weather);
  }

  private *build(s: Spot): Generator<void> {
    if (!this.mat) yield* this.materials();
    const { place } = s, y = (x: number, z: number): number => this.terrain.height(x, z) ?? 0, raw = (id: number): number[] => this.marks.get(`bi-${id}`)?.p ?? [];
    const site: Site = { y, raw, plan: (id, straight) => corners(raw(id), straight), others: (id) => Object.keys(place.tall).filter((k) => +k !== id).map((k) => corners(raw(+k))) };
    if (place.paved) { s.floor = new THREE.Mesh(drape(y, place.paved, 4), this.mat!.sett); s.floor.receiveShadow = true; s.group.add(s.floor); this.setWeather(this.weather); yield; }
    yield* this.gather(place.big(site), s.group, s.group, true);
    if (place.small) yield* this.gather(place.small(site), s.small, s.plants, false, this.things[this.spots.indexOf(s)]);
  }

  /** Works through a place and puts all of one material into one mesh. */
  private *gather(work: Work, into: THREE.Group, plants: THREE.Group, shadow: boolean, walls?: THREE.Mesh): Generator<void> {
    const found = new Map<Skin, THREE.BufferGeometry[]>(), solid = new Town();
    for (const b of work) {
      if (b) { solid.solid.push(...b.solid); lay(b.flightsIn()); for (const layer of LAYERS) if (b.has(layer)) { if (b.summer) { plants.add(new THREE.Mesh(b.geometry(layer), this.mat![b.skin(layer)])); continue; } const m = b.skin(layer); found.set(m, [...(found.get(m) ?? []), b.geometry(layer)]); yield; } }
      yield;
    }
    for (const [key, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat![key]);
      mesh.castShadow = shadow && key !== 'glass' && key !== 'panes' && key !== 'decal'; mesh.receiveShadow = true;
      if (key === 'top') { this.tops.push(mesh); if (this.weather === 'snow') mesh.material = this.square.snow; }
      into.add(mesh); yield;
    }
    if (walls && solid.solid.length) walls.geometry = solid.collider();
  }

  setWeather(w: Weather): void {
    this.weather = w;
    if (!this.mat) return;
    for (const t of this.tops) t.material = w === 'snow' ? this.square.snow : this.mat.top;
    this.mat.sett.color.setScalar(w === 'clear' ? 1 : 0.66); this.mat.sett.roughness = w === 'clear' ? 1 : 0.55;
    for (const s of this.spots) { s.plants.visible = w !== 'snow'; if (s.floor) s.floor.visible = w !== 'snow'; } // the snow of the ground lies there
  }

  /** Does some of the building, for about so many milliseconds. Tells whether there is more to do. */
  private toil(s: Spot, budget: number): void {
    const from = performance.now(); let more = true, last = from;
    while (more && last - from < budget) { more = !s.work!.next().done; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
    if (!more) { s.work = undefined; s.done = true; }
  }
  /** All of the places at once, for the bench. */
  async finish(): Promise<void> { for (const s of this.spots) { if (!s.loading) await this.start(s); while (s.work) this.toil(s, 1e6); } }

  update(camera: THREE.Vector3): void {
    const sight = afar(SIGHT[this.weather]); let busy = false;
    for (const s of this.spots) {
      const away = Math.max(0, Math.hypot(camera.x - s.place.at[0], camera.z - s.place.at[1]) - s.place.r);
      s.group.visible = away < sight; s.small.visible = away < SMALL;
      if (away < sight + 60 && !s.loading) void this.start(s);
      if (s.work && !busy) { busy = true; this.toil(s, share(away < NEAR ? NEAR_WORK : FAR_WORK)); } // one place at a time
    }
  }
}
