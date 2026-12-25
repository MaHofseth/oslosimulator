import { flood } from '../../shade/flood';
import { afar } from '../../reach';
import { rooms } from '../../shade/rooms';
import * as THREE from 'three';
import { lay } from '../steps';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { height } from './akershus/ground';
import type { Mark } from './akershus/houses';
import { Fort, type Skin } from './akershus/kit';
import { parts, type Part } from './akershus/parts';
import { FLAGS, POND } from './akershus/works';
import { boards, leaves, rock, rubble, signs } from './ekeberg/textures';
import type { KarlJohan } from './karljohan';
import { noise } from '../landmarks/builder';
import { street } from '../street/look';
import { canvas, red } from './karljohan/textures';
import { setts, windows } from './karljohansgate/textures';
import { pantiles } from './stortorvet/textures';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 };
/** How long before it is seen a part is made, and the milliseconds a frame may spend on that. */
const AHEAD = 220, WORK = 3;
/** The sun's shadows reach 90 m to each side of the camera. What stands further off than this need not be drawn for them. */
const SHADE = 150;

/** Things that stand together: made together when the camera comes near, and drawn with one mesh per material. */
interface Place { sphere: THREE.Sphere; box: THREE.Box3; casts: THREE.Mesh[]; shade: boolean; sight: number; group: THREE.Group; plain?: boolean; solid: THREE.Mesh; done: boolean; make: Part['make']; work?: Generator<void> }

/**
 * Akershus festning on its rock by the fjord: the castle, the ramparts and bastions from Kontraskjæret to Prins Carls bastion, the
 * houses inside them, Kongens gate under its bridge, and Festningsplassen. The ground it stands on is in akershus/ground.ts.
 */
export class Akershus implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly places: Place[] = [];
  private readonly white: { mesh: THREE.Mesh; skin: Skin }[] = [];
  private mat?: Record<Skin, THREE.MeshStandardMaterial>;
  private readonly frost = new THREE.MeshStandardMaterial({ color: '#b4bdc2', emissive: '#656d72', roughness: 1 });
  private pond?: THREE.Mesh;
  private readonly flags: THREE.Mesh[] = [];
  private time = 0;
  private weather: Weather = 'clear';
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(net: NetworkData, private readonly square: KarlJohan) {
    const marks = new Map<number, Mark>((net.landmarks ?? []).filter((l) => l.id.startsWith('af-')).map((l) => [Number(l.id.slice(3)), l]));
    if (!marks.size) return; // another map
    const add = (x: number, z: number, r: number, sight: number, make: Place['make'], plain?: boolean): void => {
      const group = new THREE.Group(); this.group.add(group);
      this.places.push({ box: new THREE.Box3(), casts: [], shade: true, sphere: new THREE.Sphere(new THREE.Vector3(x, 12, z), r), sight, group, solid: this.solid(), done: false, make, plain });
    };
    for (const q of parts(marks)) add(q.x, q.z, q.r, q.sight, q.make, q.plain);
    this.pond = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(POND.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, 12.82, 0), new THREE.MeshStandardMaterial({ color: '#4a625f', roughness: 0.12 }));
    this.pond.receiveShadow = true; this.group.add(this.pond);
    const cloth = banner(), dye = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
    for (const [x, z, h] of FLAGS) { const m = new THREE.Mesh(cloth, dye); m.position.set(x, (height(x, z) ?? 0) + h - 1.9, z); m.castShadow = true; this.flags.push(m); this.group.add(m); }
  }

  private solid(): THREE.Mesh {
    // Out of everybody's reach until there is something to bump into.
    const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3)));
    m.updateMatrixWorld(); this.solids.push(m); return m;
  }

  private *skins(): Generator<void> {
    const make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o }), { DoubleSide } = THREE, { plaster, stone, top } = this.square.mat;
    const maps: THREE.Texture[] = []; for (const t of [windows, signs, rubble, boards, pantiles, leaves, rock, lawn, red, setts]) { maps.push(t()); yield; }
    const [panes, letters, stones, wood, tiles, leaf, cliffs, ground, brick, cobbles] = maps, over = (n: number) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -2 * n });
    this.frost.map = leaf;
    this.mat = {
      plaster, stone, top, floor: make({ map: ground, roughness: 1 }), path: make({ map: ground, roughness: 1, ...over(2) }), setts: make({ map: cobbles, roughness: 0.95, ...over(1) }), glass: rooms(make({ map: panes, roughness: 0.3 })), decal: make({ map: letters, alphaTest: 0.35, side: DoubleSide, ...over(1) }),
      rubble: flood(make({ map: stones, side: DoubleSide, shadowSide: DoubleSide }), 'akershus'), red: flood(make({ map: brick }), 'akershus'), asphalt: street(make({ map: tar(), roughness: 1, ...over(2) }), true), boards: make({ map: wood, side: DoubleSide, shadowSide: DoubleSide }), tiles: make({ map: tiles, side: DoubleSide, roughness: 0.6 }), lead: make({ roughness: 0.5, side: DoubleSide }), leaf: make({ map: leaf, roughness: 1, side: DoubleSide }), rock: make({ map: cliffs, side: DoubleSide }), crown: new THREE.MeshStandardMaterial({ color: '#6a8745', roughness: 1, flatShading: true }),
    };
    for (const s of Object.keys(LIFT) as Skin[]) this.mat[s].color.setScalar(LIFT[s]!);
  }

  private *build(p: Place): Generator<void> {
    if (!this.mat) yield* this.skins();
    const found = new Map<Skin, THREE.BufferGeometry[]>(), solid: number[] = [];
    for (const made of p.make()) {
      yield;
      const [b, at] = made instanceof Fort ? [made, undefined] : made, m = at && new THREE.Matrix4().makeRotationY(at.turn).setPosition(at.x, 0, at.z);
      for (const [skin, g] of b.pieces() as [Skin, THREE.BufferGeometry][]) { if (m) g.applyMatrix4(m); found.set(skin, [...(found.get(skin) ?? []), g]); }
      if (m) { const g = b.collider().applyMatrix4(m); for (const n of g.attributes.position.array) solid.push(n); } else for (const n of b.solid) solid.push(n);
      lay(b.flightsIn(m));
      yield;
    }
    if (solid.length) p.solid.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(solid, 3));
    for (const [skin, parts] of found) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), this.mat![skin]); if (!FLAT.includes(skin) && !(p.plain && skin === 'stone')) { mesh.castShadow = true; p.casts.push(mesh); } mesh.receiveShadow = true;
      if (skin in COLD) this.white.push({ mesh, skin });
      p.group.add(mesh); yield;
    }
    p.box.setFromObject(p.group).getBoundingSphere(p.sphere);
    p.done = true; this.setWeather(this.weather);
  }

  setWeather(w: Weather): void {
    this.weather = w; if (!this.mat) return;
    const { mat } = this;
    for (const { mesh, skin } of this.white) mesh.material = w === 'snow' ? (COLD[skin] === 'leaf' ? this.frost : this.square.snow) : mat[skin];
    for (const s of ['rubble', 'rock', 'boards', 'tiles', 'floor', 'red', 'lead', 'path', 'setts', 'asphalt'] as const) { mat[s].color.setScalar((LIFT[s] ?? 1) * (w === 'rain' ? 0.76 : 1)); mat[s].roughness = w === 'rain' ? (s === 'tiles' || s === 'lead' ? 0.35 : 0.66) : s === 'tiles' || s === 'lead' ? 0.6 : 0.95; }
    mat.red.color.multiply(PALE);
    mat.crown.color.set(w === 'snow' ? '#dde4ea' : w === 'rain' ? '#50693a' : '#6a8745');
    const water = this.pond!.material as THREE.MeshStandardMaterial; water.color.set(w === 'snow' ? '#dbe6ec' : '#4a625f'); water.roughness = w === 'snow' ? 0.5 : 0.12;
    if (w === 'snow') { mat.path.color.setRGB(1.9, 1.95, 2.05); mat.setts.color.setRGB(1.35, 1.4, 1.5); mat.asphalt.color.setRGB(1.45, 1.5, 1.6); }
  }

  /** Does some of the building, for about so many milliseconds. */
  private toil(p: Place, budget: number): void {
    const from = performance.now(); let last = from;
    p.work ??= this.build(p);
    while (!p.done && last - from < budget) { p.work.next(); const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
  }
  /** All of it at once, for the bench. */
  finish(): void { for (const p of this.places) if (!p.done) this.toil(p, Infinity); }

  update(camera: THREE.Vector3, dt = 0): void {
    if (!this.pond) return;
    const near = Math.hypot(camera.x - 500, camera.z - 1280), sees = near < Math.min(700, afar(SIGHT[this.weather]) + 200);
    this.pond.visible = near < 400; for (const f of this.flags) f.visible = sees;
    if (sees) { this.time += dt; wave(this.flags[0].geometry, this.time); }
    let next: Place | undefined, best = Infinity;
    for (const p of this.places) {
      const d = p.done ? camera.distanceTo(p.sphere.center) - p.sphere.radius : Math.hypot(camera.x - p.sphere.center.x, camera.z - p.sphere.center.z) - p.sphere.radius, sight = Math.min(p.sight, afar(SIGHT[this.weather]));
      p.group.visible = p.done && d < sight;
      const shade = p.done && p.box.distanceToPoint(camera) < SHADE; if (shade !== p.shade && p.done) { p.shade = shade; for (const m of p.casts) m.castShadow = shade; }
      if (!p.done && d < sight + AHEAD && d < best) { best = d; next = p; }
    }
    if (next) this.toil(next, share(WORK));
  }
}
/** What lies flat on something else, or so close to it that its shadow would not be seen. */
const FLAT: readonly Skin[] = ['glass', 'decal', 'floor', 'path', 'setts', 'asphalt', 'leaf'];
/** Tone mapping darkens; these bring things back to what they look like on a grey day. */
const PALE = new THREE.Color(0.92, 1.3, 1.4); // the brick of the castle is old and pale, not fiery
const LIFT: Partial<Record<Skin, number>> = { rubble: 1.3, boards: 1.3, tiles: 1.25, leaf: 1.35, rock: 1.3, floor: 1.25, path: 1.25, setts: 1.3, red: 1.15, asphalt: 1.2, decal: 1.2 };
/** What turns white in snow, and how. */
const COLD: Partial<Record<Skin, 'snow' | 'leaf'>> = { lead: 'snow', top: 'snow', tiles: 'snow', floor: 'snow', leaf: 'leaf' };

/** Short grass and fine gravel, 4 m square, tinted by vertex colour. Its patches are faint, or they would show as a pattern. */
const lawn = (): THREE.CanvasTexture => canvas(512, 512, (c) => {
  c.fillStyle = '#d4d4cc'; c.fillRect(0, 0, 512, 512);
  const spot = (x: number, y: number, r: number): void => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); g.addColorStop(0, c.fillStyle as string); g.addColorStop(1, 'rgba(128,128,110,0)'); c.save(); c.fillStyle = g; c.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); c.restore(); } };
  for (let i = 0; i < 26; i++) { c.fillStyle = noise(i * 3) > 0.5 ? 'rgba(246,244,226,.16)' : 'rgba(110,110,86,.15)'; spot(noise(i + 0.3) * 512, noise(i + 0.8) * 512, 50 + noise(i) * 90); }
  for (let i = 0; i < 11000; i++) { const k = noise(i * 1.3); c.fillStyle = k > 0.5 ? 'rgba(255,255,236,.2)' : 'rgba(58,56,34,.17)'; c.fillRect(noise(i + 0.11) * 512, noise(i + 0.67) * 512, 1.4, 2 + k * 4); }
}, true);
/** Worn asphalt, 4 m square. */
const tar = (): THREE.CanvasTexture => canvas(256, 256, (c) => {
  c.fillStyle = '#dcdcdc'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { const k = 150 + noise(i * 1.7) * 105; c.fillStyle = `rgba(${k},${k},${k},.45)`; c.fillRect(noise(i + 0.11) * 256, noise(i + 0.67) * 256, 1.6, 1.6); }
}, true);
/** The flag of Norway, 4.4 by 3.2 metres, in pieces small enough to wave. */
function banner(): THREE.BufferGeometry {
  const xs = [0, 2, 4, 6, 7, 9, 10, 13, 16, 19, 22], ys = [0, 3, 6, 7, 9, 10, 13, 16], pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color();
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) {
    const x = (xs[i] + xs[i - 1]) / 2, y = (ys[j] + ys[j - 1]) / 2, n = pos.length / 3;
    c.set((x > 7 && x < 9) || (y > 7 && y < 9) ? '#1d2f66' : (x > 6 && x < 10) || (y > 6 && y < 10) ? '#f4f4f1' : '#c3202f');
    for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]]) { pos.push(xs[a] / 5, ys[b] / 5, 0); col.push(c.r, c.g, c.b); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setIndex(idx);
  g.userData.flat = pos.slice(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(2, 1.6, 0), 4);
  return g;
}
/** Moves the cloth: waves that run out from the pole and grow on their way, and a little sag at the far end. */
function wave(g: THREE.BufferGeometry, t: number): void {
  const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute, flat = g.userData.flat as number[];
  for (let i = 0; i < p.count; i++) {
    const x = flat[i * 3], y = flat[i * 3 + 1], k = Math.min(1, x / 2.2), a = x * 2.1 - t * 5.2 + y * 0.35, z = Math.sin(a) * 0.3 * k, slope = Math.cos(a) * 0.63 * k, l = Math.hypot(slope, 1);
    p.setXYZ(i, x * 0.95, y - x * x * 0.035, z + x * 0.25); n.setXYZ(i, -slope / l, 0, 1 / l);
  }
  p.needsUpdate = n.needsUpdate = true;
}
