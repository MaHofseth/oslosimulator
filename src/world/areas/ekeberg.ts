import { rooms } from '../../shade/rooms';
import { afar } from '../../reach';
import * as THREE from 'three';
import { lay } from '../steps';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { frame } from '../landmarks/builder';
import { Terrain } from '../terrain';
import type { KarlJohan } from './karljohan';
import { corners, house } from './karljohansgate/houses';
import { windows } from './karljohansgate/textures';
import { GARDENS, fence, known, plots } from './ekeberg/gardens';
import { CLIFFS, RAILS, cliff, guard } from './ekeberg/hill';
import { greystone, hospital } from './ekeberg/hospital';
import { STREET, alone, karlsborg, kiosk, steel, white } from './ekeberg/houses';
import { Site, local, type Frame, type Height, type Skin } from './ekeberg/kit';
import { chapel, garden, ladegard } from './ekeberg/ladegard';
import { Course, Ground } from './ekeberg/line';
import { lamps, ruin } from './ekeberg/park';
import { horse, school, shaft } from './ekeberg/school';
import { boards, leaves, litter, rock, rubble, signs } from './ekeberg/textures';
import { pantiles } from './stortorvet/textures';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 };
/** How far off gardens and rails are drawn, how long before they are seen things are made, and the milliseconds a frame may spend on that. */
const SMALL = 330, AHEAD = 160, WORK = 5;
/** Number in OpenStreetMap of the buildings modelled one by one, and the direction their front looks in. */
const SINGLE = { ladegard: [111546665, 277], chapel: [111546660, 284], hospital: [111555053, 269], greystone: [111555033, 7], north: [111556682, 83], south: [111555050, 88], school: [258334865, 175], shaft: [720699886, 134], karlsborg: [115901284, 260], white: [115901299, 271], steel: [1285854246, 273], kiosk: [137620239, 55] } as const;
type Name = keyof typeof SINGLE;
type Mark = NonNullable<NetworkData['landmarks']>[number];

/** Things that stand together: made together when the camera comes near, and drawn with one mesh per material. */
interface Place {
  sphere: THREE.Sphere; sight: number; group: THREE.Group; solid: THREE.Mesh; state: 'far' | 'loading' | 'making' | 'done';
  /** Low things along the line, of which only rock and masonry cast shadows. */
  low: boolean;
  garden: boolean;
  /** Spots whose surroundings have to be known. */
  needs: [number, number][];
  make(at: Frames, y: Height, ground: () => Ground): Generator<[Site, Frame?]>;
  work?: Generator<void>;
}
type Frames = (name: Name) => Frame | undefined;
const HERE: Frame = { x: 0, z: 0, turn: 0 };

/**
 * Lines 13 and 19 from Middelalderparken to Ljabru: the houses on Oslo gate with Oslo ladegård and its garden, Oslo Hospital, the
 * rock and the walls up the hillside, Sjømannsskolen and Ekebergparken, and the hedges and fences of the gardens further out.
 * (Gamlebyen kirke and Ekebergrestauranten are in stortorvet.ts, the stops in world/stops.)
 */
export class Ekeberg implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly places: Place[] = [];
  private readonly white: { mesh: THREE.Mesh; skin: Skin }[] = [];
  /** Flower beds and gravel of the garden, which lie under the snow in winter. */
  private readonly summer: THREE.Mesh[] = [];
  private readonly marks: Map<string, Mark>;
  private readonly terrain: Terrain;
  private mat?: Record<Skin, THREE.MeshStandardMaterial>;
  private readonly frost = new THREE.MeshStandardMaterial({ color: '#b4bdc2', emissive: '#656d72', roughness: 1 });
  private weather: Weather = 'clear';
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData, private readonly square: KarlJohan) {
    this.marks = new Map((net.landmarks ?? []).filter((l) => l.id.startsWith('ek-')).map((l) => [l.id, l]));
    this.terrain = new Terrain(net, import.meta.env.BASE_URL);
    const b = new Site(), mark = (id: number): Mark | undefined => this.marks.get(`ek-${id}`), spot = (name: Name): [number, number] => { const l = mark(SINGLE[name][0]); return l ? [l.p[0], l.p[1]] : [0, 0]; };
    // Walls to bump into are there from the start, as boxes over the footprints.
    for (const l of this.marks.values()) b.prism(corners(l.p), l.y - 4, l.y + Math.min(l.h, 18));
    this.solid(b);
    const add = (x: number, z: number, r: number, sight: number, needs: [number, number][], make: Place['make'], low = false, garden = false): void => {
      const group = new THREE.Group(); this.group.add(group);
      this.places.push({ sphere: new THREE.Sphere(new THREE.Vector3(x, 0, z), r), sight, group, solid: this.solid(), state: 'far', low, garden, needs, make });
    };
    if (!this.marks.size) return; // another map

    add(2200, 1375, 60, 900, [spot('ladegard'), spot('chapel')], function* (at, y) {
      const f = at('ladegard'), c = at('chapel');
      if (f) { const b = new Site(); ladegard(b, local(f, y)); yield [b, f]; }
      if (c) { const b = new Site(); chapel(b, local(c, y)); yield [b, c]; }
    });
    add(2176, 1378, 40, 260, [[2176, 1378]], function* (_, y) { const b = new Site(); garden(b, y); yield [b]; }, false, true);
    const homes = STREET.flatMap((h) => { const l = mark(h.id); return l ? [{ h, l, outline: corners(l.p) }] : []; });
    add(2200, 1495, 75, 900, homes.map((q) => [q.l.p[0], q.l.p[1]]), function* (_, y, ground) {
      const g = ground();
      for (const { h, l, outline } of homes) {
        const b = new Site(); house(b, h, l.p, y, homes.filter((o) => o.outline !== outline).map((o) => o.outline), { street: (s, f) => { const [u, , v] = s.at(f, f.len / 2, 0, 1), q = s.at(f, f.len / 2, 0, 4); return g.road(q[0], -q[2], true) < g.road(u, -v, true) - 1; } });
        yield [b];
      }
    });
    add(2120, 1560, 110, SMALL, [[2110, 1588], [2110, 1500], [2135, 1430]], function* (_, y, ground) { const b = new Site(); ruin(b, y); lamps(b, ground(), y); yield [b]; });
    add(2220, 1715, 60, 900, [spot('hospital'), spot('greystone'), spot('south'), spot('north')], function* (at, y) {
      const h = at('hospital'), g = at('greystone'), n = at('north'), s = at('south');
      if (h) { const b = new Site(); hospital(b, y(h.x, h.z)); yield [b, h]; }
      if (g) { const b = new Site(); greystone(b, Math.min(12.3, local(g, y)(11, -1))); yield [b, g]; }
      if (s) { const b = new Site(); alone(b, [0.2, 0.2, 25.1, 11.7], y(s.x, s.z), { floors: 3, css: '#ddd7c8', gable: '#ece8dd', tile: '#4a4b4d', long: 'u' }); yield [b, s]; }
      if (n) { const b = new Site(); alone(b, [0.1, 0.1, 14.8, 11.6], y(n.x, n.z), { floors: 3, css: '#d8d5cb', gable: '#e8e6de', tile: '#55585a', long: 'u' }); yield [b, n]; }
    });
    add(1765, 2190, 60, 900, [spot('karlsborg'), spot('white'), spot('steel')], function* (at, y) {
      const k = at('karlsborg'), w = at('white'), s = at('steel');
      if (k) { const b = new Site(true); karlsborg(b, local(k, y)); yield [b, k]; }
      if (w) { const b = new Site(true); white(b, local(w, y)); yield [b, w]; }
      if (s) { const b = new Site(); steel(b, local(s, y)(2, 3.5)); yield [b, s]; }
    });
    add(1705, 2355, 60, 900, [spot('school'), spot('shaft')], function* (at, y) {
      const s = at('school'), v = at('shaft');
      if (s) { const b = new Site(); school(b, local(s, y)); yield [b, s]; }
      if (v) { const b = new Site(); shaft(b, local(v, y)(10, 2.5)); yield [b, v]; }
      const p = { x: 1737, z: 2332, turn: 2.2 }, b = new Site(); horse(b, y(p.x, p.z) - 0.2); yield [b, p];
    });

    // Along the line, in pieces.
    const line = new Course(net); if (!line.length) return;
    const stretch = (from: number, to: number, sight: number, make: (y: Height, ground: () => Ground) => Generator<[Site, Frame?]>): void => {
      const m = line.at((from + to) / 2), needs = Array.from({ length: Math.ceil((to - from) / 50) + 1 }, (_, i): [number, number] => { const p = line.at(Math.min(to, from + i * 50)); return [p.x, p.z]; });
      add(m.x, m.z, (to - from) / 2 + 20, sight, needs, (_, y, ground) => make(y, ground), true);
    };
    const ends = [168, 400, 640, 840, 984, 1200, 1420, 1640, 1860, 2090];
    for (let i = 0; i < ends.length - 1; i++) {
      const [from, to] = [ends[i], ends[i + 1]];
      stretch(from, to, 520, function* (y, ground) {
        const g = ground();
        for (const c of CLIFFS) for (let s = Math.max(from, c.from); s < Math.min(to, c.to); s += 40) { const b = new Site(); cliff(b, line, s, Math.min(s + 40, to, c.to), y); yield [b]; }
        for (const [a, c] of RAILS) for (let s = Math.max(from, a); s < Math.min(to, c); s += 60) { const b = new Site(); guard(b, line, g, s, Math.min(s + 60, to, c), y); yield [b]; }
      });
    }
    for (let from: number = GARDENS.from; from < GARDENS.to; from += 235) {
      const to = Math.min(GARDENS.to, from + 235);
      stretch(from, to, SMALL, function* (y, ground) { const g = ground(), list = plots(line, g, from, to).filter((p) => !known(line, g, p)); for (let i = 0; i < list.length; i += 3) { const b = new Site(true); for (const p of list.slice(i, i + 3)) fence(b, line, p, y); yield [b]; } });
    }
    const [x, z] = spot('kiosk'); add(x, z, 8, SMALL, [[x, z]], function* (at, y) { const k = at('kiosk'); if (k) { const b = new Site(true); kiosk(b, y(x, z)); yield [b, k]; } });
  }

  private solid(b?: Site): THREE.Mesh {
    // Out of everybody's reach until there is something to bump into.
    const m = new THREE.Mesh(b ? b.collider() : new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3)));
    m.updateMatrixWorld(); this.solids.push(m); return m;
  }
  private readonly frames: Frames = (name) => { const [id, bearing] = SINGLE[name], l = this.marks.get(`ek-${id}`); return l && frame(l.p, bearing); };
  private readonly y: Height = (x, z) => this.terrain.height(x, z) ?? 0;

  private async load(p: Place): Promise<void> {
    p.state = 'loading';
    const keys = new Set<string>(); for (const [x, z] of p.needs) for (const a of [-70, 70]) for (const c of [-70, 70]) keys.add(`${Math.floor((x + a) / this.terrain.size)}_${Math.floor((z + c) / this.terrain.size)}`);
    try { const cells = await Promise.all([...keys].map((k) => this.terrain.load(k))); p.work = this.build(p, () => new Ground(this.net, cells.flatMap((c) => (c.data ? [c.data] : [])), [...this.marks.values()].map((l) => l.p))); p.state = 'making'; } catch { p.state = 'far'; } // tried again later
  }

  private *skins(): Generator<void> {
    const make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o }), { DoubleSide } = THREE, { plaster, stone, top } = this.square.mat;
    const maps: THREE.Texture[] = []; for (const t of [windows, signs, rubble, boards, pantiles, leaves, rock, litter]) { maps.push(t()); yield; }
    const [panes, letters, stones, wood, tiles, leaf, cliffs, ground] = maps, floor = make({ map: ground, roughness: 1, side: DoubleSide });
    this.frost.map = leaf;
    this.mat = {
      plaster, stone, top, floor, glass: rooms(make({ map: panes, roughness: 0.3 })), decal: make({ map: letters, alphaTest: 0.35, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
      rubble: make({ map: stones, side: DoubleSide, shadowSide: DoubleSide }), boards: make({ map: wood, side: DoubleSide, shadowSide: DoubleSide }), tiles: make({ map: tiles, side: DoubleSide, roughness: 0.6 }), leaf: make({ map: leaf, roughness: 1 }), rock: make({ map: cliffs, side: DoubleSide }),
    };
    for (const s of Object.keys(LIFT) as Skin[]) this.mat[s].color.setScalar(LIFT[s]!);
  }

  private *build(p: Place, ground: () => Ground): Generator<void> {
    if (!this.mat) yield* this.skins();
    const found = new Map<Skin, THREE.BufferGeometry[]>(), turned = new THREE.Matrix4(), solid: number[] = [];
    let once: Ground | undefined; const known = (): Ground => (once ??= ground());
    for (const [b, at = HERE] of p.make(this.frames, this.y, known)) {
      turned.makeRotationY(at.turn).setPosition(at.x, 0, at.z); yield;
      for (const [name, g] of b.pieces()) { const skin = p.low && name === 'top' ? 'stone' : name; found.set(skin, [...(found.get(skin) ?? []), g.applyMatrix4(turned)]); }
      if (b.solid.length) { const g = b.collider().applyMatrix4(turned); for (const n of g.attributes.position.array) solid.push(n); }
      lay(b.flightsIn(turned));
      yield;
    }
    if (solid.length) p.solid.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(solid, 3));
    for (const [skin, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat![skin]); mesh.castShadow = p.low ? ['rock', 'rubble', 'boards', 'leaf'].includes(skin) : !['glass', 'decal', 'floor'].includes(skin); mesh.receiveShadow = true;
      if (skin in COLD) this.white.push({ mesh, skin });
      if (p.garden && skin === 'decal') this.summer.push(mesh);
      p.group.add(mesh); yield;
    }
    new THREE.Box3().setFromObject(p.group).getBoundingSphere(p.sphere);
    p.state = 'done'; this.setWeather(this.weather);
  }

  setWeather(w: Weather): void {
    this.weather = w; if (!this.mat) return;
    for (const m of this.summer) m.visible = w !== 'snow';
    for (const { mesh, skin } of this.white) mesh.material = w === 'snow' ? (COLD[skin] === 'leaf' ? this.frost : this.square.snow) : this.mat[skin];
    for (const s of ['rubble', 'rock', 'boards', 'tiles', 'floor'] as const) { this.mat[s].color.setScalar((LIFT[s] ?? 1) * (w === 'rain' ? 0.76 : 1)); this.mat[s].roughness = w === 'rain' ? (s === 'tiles' ? 0.35 : 0.66) : s === 'tiles' ? 0.6 : 0.95; }
  }

  /** Does some of the building, for about so many milliseconds. */
  private toil(p: Place, budget: number): void {
    const from = performance.now(); let last = from;
    while (p.work && last - from < budget) { if (p.work.next().done) p.work = undefined; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { for (const p of this.places) { if (p.state === 'far') await this.load(p); this.toil(p, Infinity); } }

  update(camera: THREE.Vector3): void {
    let next: Place | undefined, best = Infinity;
    for (const p of this.places) {
      const d = p.state === 'done' ? camera.distanceTo(p.sphere.center) - p.sphere.radius : Math.hypot(camera.x - p.sphere.center.x, camera.z - p.sphere.center.z) - p.sphere.radius, sight = Math.min(p.sight, afar(SIGHT[this.weather]));
      p.group.visible = p.state === 'done' && d < sight;
      if (p.state === 'done' || d > sight + AHEAD) continue;
      if (p.state === 'far') void this.load(p); else if (p.state === 'making' && d < best) { best = d; next = p; }
    }
    if (next) this.toil(next, share(WORK));
  }
}
/** Tone mapping darkens; these bring things back to what they look like on a grey day. */
const LIFT: Partial<Record<Skin, number>> = { rubble: 1.3, boards: 1.3, tiles: 1.25, leaf: 1.35, rock: 1.3, floor: 1.25, decal: 1.2 };
/** What turns white in snow, and how. */
const COLD: Partial<Record<Skin, 'snow' | 'leaf'>> = { top: 'snow', tiles: 'snow', floor: 'snow', leaf: 'leaf' };
