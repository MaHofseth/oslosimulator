import * as THREE from 'three';
import { afar } from '../../reach';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import { atDusk } from '../../shade/dark';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Deck } from '../decks';
import { DECKS } from '../decks';
import { DeckLook, Works as Steel } from '../decks/model';
import type { Layer } from '../landmarks/builder';
import { walks } from '../sidewalks/walks';
import { Terrain } from '../terrain';
import type { KarlJohan } from './karljohan';
import { Works, type Material, type Plan } from './karljohan/kit';
import { Strollers, type Passing } from './karljohansgate/crowd';
import { corners } from './karljohansgate/houses';
import { sets } from './karljohansgate/street';
import { SHOWN, windows } from './karljohansgate/textures';
import { eaves, house, outline, plain, survey, type Built, type House as Any } from './lokka/houses';
import { dressTables } from './lokka/street';
import { LAWN, squares, station, type Height } from './majorstuen/ground';
import { HOUSES, church, rear, town, towers, vinkel, type Glow, type House } from './majorstuen/houses';
import { MAJORSTUEN, ground, square, toStation, type Square } from './majorstuen/plan';
import { Leaves, ROUNDS, TABLES, TREES, bear, beds, furniture, racks, trees } from './majorstuen/squares';
import { faces, stands } from './majorstuen/screens';
import { FRAME, Yard, bridge, houses, lay, platforms, roofs, signs, tracks, walls } from './majorstuen/station';
import { decals } from './majorstuen/textures';
import { crown, type Home } from './sentrum/fronts';
import { Sheet, type Sheets } from './vestbanen/quay';
import { paint, stone, type Paving } from './vestbanen/stone';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 };
/** Houses nearer than this have depth in their windows and all their mouldings; furniture is not drawn further off than SMALL, trees are. */
const FINE = 60, SMALL = 170, BIKES = 75, TREE = 420;
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
/** Work for one frame in milliseconds: a little while the square is still far away, more once it is close. */
const FAR_WORK = 5, NEAR_WORK = 45, NEAR = 420, MIDDLE = { x: -700, z: -1200, r: 190 };
/** How much of a spot is lit in the evening, as in the centre (sentrum.ts): panes, and in the shops the goods themselves. */
const PANE = `mix(smoothstep(.14, .34, (diffuseColor.b - diffuseColor.r) / (diffuseColor.b + .02)), dot(diffuseColor.rgb, vec3(.5)), ${SHOWN})`;
const ALWAYS: readonly Weather[] = ['clear', 'rain', 'snow'];
/** Which houses are drawn together, as one sees them from the same places. */
const ROWS: readonly (readonly number[])[] = [[128799197, 128799175, 128799196, 128799204], [115920949, 115920947, 115920948, 115920952, 115920943, 115920944], [108956001, 108955995, 108955991], [109816448], [116049684, 116049680, 116049685, 129247488, 129247501]];
type Place = NonNullable<NetworkData['landmarks']>[number];
export interface Lot { h: House; l: Place; row: number; outline: Plan }
interface Part { /** 1 for what is behind Majorstuhuset, 2 for what also lies down in the cutting. */ back: 0 | 1 | 2; group: THREE.Object3D; sphere: THREE.Sphere; from: number; to: number; when: readonly Weather[] }

/** The paving of vestbanen/stone.ts, but the snow on it hides the colour it is tinted with: grass, bricks and asphalt all turn white. */
function skin(kind: Paving): THREE.MeshStandardMaterial {
  const m = stone(kind === LAWN ? 'asphalt' : kind), make = m.onBeforeCompile, key = m.customProgramCacheKey(); if (kind === LAWN) m.color.setScalar(2);
  m.onBeforeCompile = (s, r) => { make.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb *= face;', 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), white) * face;'); if (kind === LAWN) s.fragmentShader = s.fragmentShader.replace('* step(.5, wet);', '* 0.;'); }; // and no water stands in grass
  m.customProgramCacheKey = () => `${key} ${kind === LAWN ? 'lawn' : 'tinted'}`; return m;
}
/** How much of the station somebody at (x, y, z) cannot see, see `Part`: Majorstuhuset stands before it, and past its corner one sees the roofs but not down to the tracks. Down in the tunnel, under the streets, one looks out along the tracks at all of it. */
export function hidden(x: number, y: number, z: number): 0 | 1 | 2 { const [s, d] = toStation(x, z); return y > 56 || y < 49.9 || s > -42 || d < -75 ? 0 : d < 8 ? 1 : 2; }
/** Every house of the kit with its place on the map, landmark `mj-<id>`. */
export function lots(net: NetworkData): Lot[] {
  const places = new Map((net.landmarks ?? []).map((l) => [l.id, l]));
  return HOUSES.flatMap((h) => { const l = places.get(`mj-${h.id}`); return l ? [{ h, l, row: ROWS.findIndex((r) => r.includes(h.id)), outline: outline(l.p, h.even) }] : []; });
}
/** One house, near or far. Without graphics, so that it can be tested. */
export function draft({ h, l, outline: plan }: Lot, y: Height, others: readonly Plan[], fine: boolean): { b: Works; at: Built } {
  const b = new Works(h.wall === 'buff' ? 'buff' : 'plaster'), here = town(h), k = h as unknown as Any<string>, at = survey(b, k, l.p, y, others, here);
  if (fine) house(b, h as never, at, here as never); else plain(b, h as never, at, here as never);
  crown(b, h as unknown as Home, at, fine); if (h.id === 108956001) towers(b, plan, at.top); return { b, at };
}

/**
 * Majorstuen: the squares before Majorstuhuset and Vinkelgården, Valkyrie plass with its lindens, Bjørnefontenen on its island, the
 * houses round them, and the underground station in its cutting behind. Majorstuhuset itself is in vestbanen/majorstuen.ts. Where the
 * ground lies is written in majorstuen/plan.ts, which everybody asks who walks or drives here.
 */
export class Majorstuen implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly parts: Part[] = [];
  private readonly tops: THREE.Mesh[] = [];
  /** Crowns and bushes, with their own colours and white in snow like all the other trees. */
  private readonly crowns: THREE.Mesh[] = [];
  private readonly leaf = [paint({ roughness: 0.95 }, 0), new THREE.MeshStandardMaterial({ color: '#dde4ea', roughness: 0.95 })];
  private readonly lots: Lot[];
  private readonly yards: THREE.Mesh[];
  private readonly look = new DeckLook();
  private mat?: Record<Material, THREE.MeshStandardMaterial>;
  private folk?: Strollers;
  private weather: Weather = 'clear';
  private work?: Generator<void>;
  private started = false; private back: 0 | 1 | 2 = 0;
  /** Kept from one try to the next. */
  private terrain?: Terrain;
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData, private readonly square: KarlJohan) {
    this.lots = lots(net);
    const solid = (g: THREE.BufferGeometry): THREE.Mesh => { const m = new THREE.Mesh(g); m.updateMatrixWorld(); this.solids.push(m); return m; };
    for (let i = 0; i < ROWS.length; i++) { const b = new Works(); for (const { h, l, row, outline: p } of this.lots) if (row === i) b.prism(p, l.y - 3, l.y + eaves(h as unknown as Any<string>)); if (b.solid.length) solid(b.collider()); }
    // What stands on the ground is out of everybody's reach until the ground is known.
    this.yards = [0, 1, 2].map(() => solid(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));
  }

  private async start(): Promise<void> {
    this.started = true;
    const size = this.net.chunkSize, keys = new Set<string>(), terrain = this.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL), known = new Set(this.net.chunks);
    for (let x = -1050; x <= -300; x += size / 2) for (let z = -1650; z <= -1000; z += size / 2) { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; if (known.has(k)) keys.add(k); }
    try { await Promise.all([...keys].map((k) => terrain.load(k))); await walks.ready(keys); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build(terrain); this.terrain = undefined;
  }

  private *build(terrain: Terrain): Generator<void> {
    /** The map's ground as drawn, what is drawn here on top of it, and with the sidewalks round about. */
    const land: Height = (x, z) => terrain.drawn(x, z) ?? 0, floor: Height = (x, z) => ground(x, z, land(x, z)) ?? land(x, z), up: Height = (x, z) => ground(x, z, land(x, z)) ?? land(x, z) + walks.rise(x, z);
    const sheets: Sheets[] = [{}, {}]; yield* squares(sheets[0], land); yield* station(sheets[1], land);
    const skins = new Map<Paving, THREE.Material>();
    for (const [i, list] of sheets.entries()) {
      const group = new THREE.Group(); for (const [kind, s] of Object.entries(list) as [Paving, Sheet][]) { let m = skins.get(kind); if (!m) skins.set(kind, m = skin(kind)); const mesh = new THREE.Mesh(s.geometry(), m); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; group.add(mesh); yield; }
      this.back = i ? 1 : 0; this.add(group, 0, Infinity);
    }
    const make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o }), panes = windows(); yield;
    this.mat = { ...this.square.mat, glass: rooms(make({ map: panes, roughness: 0.3 }), { pane: PANE, many: 0.62 }), decal: make({ map: decals(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }) }; yield;

    // The station.
    const turn = new THREE.Matrix4().makeRotationY(FRAME.turn).setPosition(FRAME.x, 0, FRAME.z), solid: THREE.BufferGeometry[] = [], keep = (b: Works, m?: THREE.Matrix4): void => { if (!b.solid.length) return; const g = b.collider(); if (m) g.applyMatrix4(m); solid.push(g); };
    const shell = new Yard(land), shops = new Yard(land), near = new Yard(land), far = new Yard(land); walls(shell); stands(shell); yield; houses(shops); yield; roofs(near, true); yield; roofs(far, false); yield;
    this.back = 2; yield* this.draw([shell], 0, 320, turn, undefined, ALWAYS, false); this.back = 1; yield* this.draw([shops], 0, Infinity, turn); const round = yield* this.draw([near], 0, 70, turn); yield* this.draw([far], 70, Infinity, turn, round); for (const b of [shell, shops, near]) keep(b, turn);
    const ways = tracks(land), rail = new Steel(FRAME.x, FRAME.z), span = new Steel(FRAME.x, FRAME.z), names = new Set(MAJORSTUEN.map((p) => p.name)), decks: Deck[] = DECKS.filter((d) => names.has(d.plan.name)); lay(rail, ways); yield; bridge(span, decks, floor); yield;
    const boards = signs(span, platforms()), g1 = new THREE.Group(), g2 = new THREE.Group(); g1.add(...this.look.meshes(rail)); g1.traverse((o) => { o.castShadow = false; }); yield; g2.add(...this.look.meshes(span), boards.mesh(), faces()); this.back = 2; this.add(g1, 0, 420); this.back = 1; this.add(g2, 0, 600); yield;
    // No trains of its own: the metro is driven here now (tools/metro.mjs), and the player's train comes through.

    this.back = 0;

    // The squares and what stands on them.
    const at = (name: Square['name']) => (x: number, z: number): boolean => square(x, z)?.name === name, other = (x: number, z: number): boolean => !square(x, z);
    for (const [i, here] of [at('front'), at('vinkel'), (x: number, z: number): boolean => at('valkyrie')(x, z) || at('bear')(x, z), other].entries()) {
      const b = new Works('plaster', true), blooms = new Works('plaster', true), leaves = new Leaves(), wood = new Works('plaster', true), low = new Leaves(), o = sets();
      trees(wood, leaves, TREES.filter((t) => here(t.x, t.z)), floor); yield; beds(b, low, blooms, floor, here); yield; yield* this.draw([blooms], 0, BIKES, undefined, undefined, ['clear', 'rain'], false); furniture(b, floor, here); yield;
      if (i === 2) { bear(b, floor); yield; }
      const tables = TABLES.filter((t) => here(t.x, t.z)); if (tables.length) { dressTables(o, tables, floor); yield* this.draw([o.summer], 0, 120, undefined, undefined, ['clear']); }
      const c = new Works('plaster', true); racks(c, floor, here, true); yield; this.back = i === 3 ? 1 : 0; yield* this.draw([c], 0, BIKES, undefined, undefined, ALWAYS, false); keep(c);
      yield* this.draw([b], 0, SMALL); const s = yield* this.draw([wood], 0, TREE);
      for (const [l, to] of [[leaves, TREE], [low, SMALL]] as const) if (!l.empty) { const m = new THREE.Mesh(l.geometry(), this.leaf[this.weather === 'snow' ? 1 : 0]); this.crowns.push(m); m.castShadow = to === TREE; m.receiveShadow = true; m.matrixAutoUpdate = false; this.add(m, 0, to, to === TREE ? s : undefined); } yield;
      keep(b); keep(wood);
    }
    this.back = 0;
    this.yards[0].geometry = mergeGeometries(solid); this.yards[0].geometry.computeBoundingSphere(); yield;

    // Houses. Walls against a neighbour have no windows, whoever draws the neighbour.
    const around: Plan[] = [...this.lots.map((q) => q.outline), ...(this.net.landmarks ?? []).filter((l) => /^(br|ho)-|^majorstuhuset/.test(l.id) && l.p.length > 5).map((l) => corners(l.p))]; let n = 0;
    for (const c of terrain.cells.values()) for (const { p } of c.data?.buildings ?? []) if (p.length > 5 && Math.hypot(p[0] - MIDDLE.x, p[1] - MIDDLE.z) < 380) { around.push(corners(p)); if (++n % 40 === 0) yield; }
    const stuck: THREE.BufferGeometry[] = [], hard = (b: Works): void => { if (b.solid.length) stuck.push(b.collider()); };
    for (const [i] of ROWS.entries()) {
      const fine: Works[] = [], dull: Works[] = [];
      for (const lot of this.lots) if (lot.row === i) { const [u, v] = lot.outline[0], others = around.filter((o) => o !== lot.outline && Math.hypot(o[0][0] - u, o[0][1] - v) < 130), a = draft(lot, up, others, true).b; yield; fine.push(a); hard(a); dull.push(draft(lot, up, others, false).b); yield; }
      const s = yield* this.draw(dull, FINE, Infinity); yield* this.draw(fine, 0, FINE, undefined, s);
    }
    const light: number[] = [], tint: number[] = [], c = new THREE.Color(), glow: Glow = { quad: (a, b, d, e, css) => { light.push(...a, ...b, ...d, ...a, ...d, ...e); c.set(css); for (let i = 0; i < 6; i++) tint.push(c.r, c.g, c.b); } };
    const v = this.place('mj-116315838'), r = this.place('mj-108955994'), k = this.place('mj-115921014'), dark: Glow = { quad: () => {} };
    if (v) { const a = new Works(), b = new Works(), p = corners(v.p); vinkel(a, glow, p, floor, true); yield; vinkel(b, dark, p, floor, false); yield; const s = yield* this.draw([b], FINE, Infinity); yield* this.draw([a], 0, FINE, undefined, s); hard(a); }
    if (light.length) {
      const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); atDusk((d) => { m.color.setScalar(0.72 + 0.5 * d); });
      this.add(new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(light, 3)).setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)), m), 0, Infinity); yield;
    }
    for (const [p, f] of [[r, rear], [k, church]] as const) if (p) { const b = new Works(); f(b, corners(p.p), up); yield; yield* this.draw([b], 0, Infinity); hard(b); }
    if (stuck.length) { this.yards[1].geometry = mergeGeometries(stuck); this.yards[1].geometry.computeBoundingSphere(); } yield;
    this.folk = new Strollers(floor, new THREE.Vector3(MIDDLE.x, floor(MIDDLE.x, MIDDLE.z), MIDDLE.z), ROUNDS.map((q) => q.map(([x, z]): [number, number] => [x, z])), 26); this.folk.dress(this.weather); this.group.add(this.folk.mesh);
    this.setWeather(this.weather);
  }
  private place(id: string): Place | undefined { return this.net.landmarks?.find((l) => l.id === id); }

  private add(group: THREE.Object3D, from: number, to: number, sphere?: THREE.Sphere, when = ALWAYS): THREE.Sphere {
    group.visible = false; this.group.add(group); const s = sphere ?? new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()); this.parts.push({ back: this.back, group, sphere: s, from, to, when }); return s;
  }
  /** One mesh per material, seen between two distances from the edge of `sphere`. */
  private *draw(works: Works[], from: number, to: number, place?: THREE.Matrix4, sphere?: THREE.Sphere, when = ALWAYS, shadow = !from): Generator<void, THREE.Sphere> {
    const found = new Map<Material, THREE.BufferGeometry[]>(), group = new THREE.Group();
    for (const b of works) { for (const layer of LAYERS) if (b.has(layer)) { const m = b.material(layer), g = b.geometry(layer); if (place) g.applyMatrix4(place); found.set(m, [...(found.get(m) ?? []), g]); } yield; }
    if (!found.size) return new THREE.Sphere();
    for (const [key, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat![key]); mesh.castShadow = shadow && key !== 'glass' && key !== 'decal'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      if (key === 'top') { this.tops.push(mesh); mesh.material = this.weather === 'snow' ? this.square.snow : this.mat!.top; }
      group.add(mesh); yield;
    }
    return this.add(group, from, to, sphere, when);
  }

  setWeather(w: Weather): void {
    this.weather = w; this.look.setWeather(w); this.folk?.dress(w);
    for (const m of this.crowns) m.material = this.leaf[w === 'snow' ? 1 : 0];
    for (const t of this.tops) t.material = w === 'snow' ? this.square.snow : this.mat!.top;
  }

  /** Does some of the building, for about so many milliseconds. Tells whether there is more to do. */
  private toil(budget: number): boolean {
    const from = performance.now(); let more = true, last = from;
    while (more && last - from < budget) { more = !this.work!.next().done; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from; if (!more) this.work = undefined; return more;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { if (!this.started) await this.start(); if (this.work) while (this.toil(1e6)); }

  update(camera: THREE.Vector3, dt = 0, passing?: readonly Passing[]): void {
    const away = Math.hypot(camera.x - MIDDLE.x, camera.z - MIDDLE.z) - MIDDLE.r, sight = afar(SIGHT[this.weather]);
    if (away > sight + 120) { this.group.visible = false; return; }
    this.group.visible = true;
    if (!this.started) void this.start();
    if (this.work) this.toil(share(away < NEAR ? NEAR_WORK : FAR_WORK));
    const shut = hidden(camera.x, camera.y, camera.z);
    for (const p of this.parts) { const d = Math.max(0, camera.distanceTo(p.sphere.center) - p.sphere.radius); p.group.visible = !(shut && p.back >= shut) && d >= p.from && d < Math.min(p.to, sight) && p.when.includes(this.weather); }
    if (this.folk) { this.folk.mesh.visible = away < 90; if (away < 90) this.folk.update(camera, dt, passing); }
  }
}
