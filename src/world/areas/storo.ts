import * as THREE from 'three';
import type { NetworkData } from '../../map';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { DECKS, out } from '../decks';
import { DeckLook, Works, drawDeck, geometry } from '../decks/model';
import { drawCut, lampsIn } from '../cuts/model';
import { Mesher } from '../mesh';
import { Boards } from '../metro/furniture';
import { line, powder } from '../metro/track';
import { Metro, Paint } from '../metro/train';
import { Terrain } from '../terrain';
import { LIT, Signs, WORDS, centre, offices, petrol, storogarden, type Set, type Spot } from './storo/buildings';
import { CUTS, RING3 } from './storo/cuts';
import { SITE } from './storo/land';
import { bushes, crossings, gantry, noise, signal, station, tracks } from './storo/model';
import { BRIDGE, DRAWN } from './storo/plan';
import { RAILS } from './storo/rails';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 }, MIDDLE = [2830, -2990] as const, SIZE = 190, /** The station and the tracks, which lie low. */ CLOSE = 330;
/** Milliseconds of building for one frame. */
const WORK = 4;

/**
 * Storo: Storo bru over the railway and the underground with its station, the tunnel of Ring 3 under the crossroads, and the houses round it.
 * Levels are in storo/plan.ts and cuts.ts, and the ground that goes with them comes from the chunk worker (cuts/site.ts).
 */
export class Storo implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly look = new DeckLook();
  private readonly terrain: Terrain;
  private readonly near = new THREE.Group();
  private readonly ballast = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  /** The bushes over the mouths, white in snow as all other leaves are. */
  private readonly leaves = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  private wall?: THREE.MeshStandardMaterial;
  private readonly trains: Metro[] = [];
  private work?: Generator<void>;
  private started = false;
  private weather: Weather = 'clear';
  /** Milliseconds the longest piece of work took, for tests. */
  took = 0;

  constructor(private readonly net: NetworkData) {
    this.terrain = new Terrain(net, import.meta.env.BASE_URL); this.group.add(this.near); this.group.visible = false;
    // Coarse shapes, so that no camera ends up in a house.
    const pos: number[] = [], box = (p: readonly Spot[], low: number, high: number): void => p.forEach(([x, z], i) => { const [a, b] = p[(i + 1) % p.length]; pos.push(x, low, z, a, low, b, a, high, b, x, low, z, a, high, b, x, high, z); });
    for (const [id, low, high] of [['st-32608885', 119, 147], ['st-32608981', 106, 123], ['st-713001956', 108, 140]] as const) { const p = this.outline(id); if (p) box(p, low, high); }
    if (pos.length) { const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.updateMatrixWorld(); this.solids.push(m); }
  }
  private outline(id: string): Spot[] | undefined { const l = this.net.landmarks?.find((q) => q.id === id); return l && Array.from({ length: l.p.length / 2 }, (_, i): Spot => [l.p[i * 2], l.p[i * 2 + 1]]); }

  setWeather(w: Weather): void {
    this.weather = w; this.look.setWeather(w); this.ballast.color.setRGB(...powder[w]);
    this.leaves.vertexColors = w !== 'snow'; this.leaves.color.set(w === 'snow' ? '#e3e9ef' : w === 'rain' ? '#b4b4b4' : '#ffffff'); this.leaves.needsUpdate = true;
    this.wall?.color.set(w === 'rain' ? '#b4b4b4' : '#ffffff');
  }

  private async start(): Promise<void> {
    this.started = true;
    try { await Promise.all(['5_-6', '5_-7'].map((k) => this.terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.make();
  }

  private *make(): Generator<void> {
    const coarse = (x: number, z: number): number => this.terrain.height(x, z) ?? 114, top = (x: number, z: number): number => (SITE.has(x, z) ? SITE.surface(x, z, coarse(x, z)) : coarse(x, z)), ground = (x: number, z: number): number => SITE.floor(x, z)?.y ?? top(x, z);
    const inner = new Mesher(...MIDDLE), names = new Set(DRAWN.map((p) => p.name)), bridge = DECKS.find((d) => d.plan === BRIDGE)!, words = new Signs();
    let to = new Works(...MIDDLE); const show = (g: THREE.Object3D): void => { const l = this.look.meshes(to); if (l.length) g.add(...l); };
    for (const cut of CUTS) { drawCut(to, inner, cut); lampsIn(to, cut); yield; }
    show(this.group); yield;
    { const part = inner.part(); if (part) { const m = new THREE.Mesh(geometry(part), new THREE.MeshBasicMaterial({ vertexColors: true })); m.position.set(MIDDLE[0], 0, MIDDLE[1]); this.group.add(m); } } yield;

    // The street level.
    to = new Works(...MIDDLE);
    for (const d of DECKS) if (names.has(d.plan.name)) { drawDeck(to, d, ground); yield; }
    crossings(to, bridge);
    { const q = bridge.at(43), y = q.y; gantry(to, q, 5.7, 16.2, y); const a = [12.9, 9.5, 6.1].map((o): Spot => { const [x, , z] = out(q, o); return [x - q.dx * 0.15, z - q.dz * 0.15]; }), side = (k: number): Spot => { const [x, , z] = out(q, [16, 12.6, 9.2][k]); return [x - q.dx * 0.15, z - q.dz * 0.15]; };
      (['sinsen', 'grefsen', 'smestad'] as const).forEach((k, i) => { const b = out(q, [14.45, 11.05, 7.65][i]); to.steel.box(b[0], y + 5.65, b[2], q.dx, q.dz, 3.1, 1.1, 0.12, [0.5, 0.52, 0.53]); words.along(k, [a[i], side(i)], y + 5.65, 1.1); }); }
    for (const [x, z, dx, dz, arm] of LIGHTS) signal(to, x, (bridge.find(x, z) ?? { y: ground(x, z) }).y, z, dx, dz, arm);
    yield;
    noise(to, NOISE, ground); yield;
    // Planted over both mouths of the tunnel.
    { const l: [number, number, number][] = []; for (const [s, way] of [[209.3, 1], [343.1, -1]]) for (let row = 0; row < 3; row++) for (let o = -8 + row * 0.5; o < 9; o += 1.5) { const [x, , z] = out(RING3.deck.at(s + way * (1.6 + row * 1.5)), o + (row % 2) * 0.6); l.push([x, top(x, z), z]); } const b = new Mesher(...MIDDLE); bushes(b, l); const part = b.part(); if (part) { const m = new THREE.Mesh(geometry(part), this.leaves); m.position.set(MIDDLE[0], 0, MIDDLE[1]); m.castShadow = m.receiveShadow = true; this.near.add(m); } }
    show(this.group); yield;

    // Houses.
    const set: Set = { wall: new Mesher(...MIDDLE), glass: new Mesher(...MIDDLE), signs: words }, mall = this.outline('st-32608981'), block = this.outline('st-713001956');
    to = new Works(...MIDDLE);
    yield* storogarden(set); if (mall) yield* centre(set, mall, coarse); if (block) yield* offices(set, block, coarse); petrol(set, to, coarse); show(this.group); yield;
    this.wall = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    for (const [m, mat] of [[set.wall, this.wall], [set.glass, rooms(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.1 }), { pane: LIT, many: 1 })]] as const) {
      const part = m.part(); if (!part) continue;
      const mesh = new THREE.Mesh(geometry(part), mat); mesh.position.set(MIDDLE[0], 0, MIDDLE[1]); mesh.castShadow = mat === this.wall; mesh.receiveShadow = true; this.group.add(mesh); yield;
    }
    this.group.add(letters(words)); yield;

    // The railway and the station, seen only from close by.
    to = new Works(...MIDDLE); const stones = new Mesher(...MIDDLE);
    yield* tracks({ stone: stones, steel: to.steel, paint: to.paint });
    { const part = stones.part(); if (part) { const m = new THREE.Mesh(geometry(part), this.ballast); m.position.set(MIDDLE[0], 0, MIDDLE[1]); m.receiveShadow = true; this.near.add(m); } }
    show(this.near); for (const m of this.near.children) m.castShadow = false; yield; // rails and sleepers lie too low for shadows
    to = new Works(...MIDDLE); const boards = new Boards(['Storo', 'T'], ...MIDDLE);
    yield* station(to, boards); show(this.near); this.near.add(boards.mesh()); yield;
    for (const m of [...this.group.children, ...this.near.children]) { m.updateMatrix(); m.matrixAutoUpdate = false; }
    const paint = new Paint(), west = line('Underground, west', RAILS.west), east = line('Underground, east', RAILS.east);
    // Trains keep to the right: out of the tunnel on the west track, into it on the east one, where one stands at the start.
    this.trains.push(new Metro(west, west.find(2824.6, -2893, 6)?.s ?? 160, paint, 1, 24)); yield;
    this.trains.push(new Metro(east, east.find(2836.6, -2893, 6)?.s ?? 160, paint, -1, -1)); this.near.add(...this.trains.map((t) => t.group));
    this.setWeather(this.weather);
  }

  update(camera: THREE.Vector3, dt = 0): void {
    const far = Math.hypot(camera.x - MIDDLE[0], camera.z - MIDDLE[1]) - SIZE, sight = SIGHT[this.weather];
    this.group.visible = far < sight; this.near.visible = far < CLOSE;
    if (far < SIGHT.clear + 150) { if (!this.started) void this.start(); else if (this.work) this.toil(WORK); }
    if (this.near.visible && dt) for (const t of this.trains) t.update(dt);
  }
  private toil(budget: number): void {
    const t0 = performance.now(); let t = t0;
    while (this.work && t - t0 < budget) { if (this.work.next().done) this.work = undefined; const now = performance.now(); this.took = Math.max(this.took, now - t); t = now; }
  }
  /** All of it at once, for the bench and the tests. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }
}

/** Traffic lights of the crossroads: where they stand, which way their traffic goes, and how far an arm reaches over the street. */
const LIGHTS: readonly (readonly [x: number, z: number, dx: number, dz: number, arm: number])[] = [
  [2858.2, -2966.2, 0.97, 0.23, -5], [2876.6, -2985.8, -0.97, -0.23, 0], [2856.2, -3002.2, 0.2, 0.98, 0], [2877.6, -2975.6, -0.2, -0.98, 0], [2803, -2957.2, 0.97, 0.23, 0], [2806.4, -2992.8, -0.97, -0.23, 0],
];
/** Between the ramp from Ring 3 and the tram, after the map: 4.5 m beside the middle of the ramp. */
const NOISE: readonly (readonly [number, number])[] = [[2922.6, -2847.6], [2913.5, -2880.2], [2906.4, -2912.2], [2902.6, -2929.4]];

/** One mesh with all the words, drawn on a canvas. */
function letters(s: Signs): THREE.Mesh {
  const W = 1024, H = 104, rows = Object.values(WORDS), c = document.createElement('canvas'); c.width = W; c.height = H * rows.length;
  const g = c.getContext('2d')!; g.textBaseline = 'middle'; g.textAlign = 'center';
  rows.forEach(({ text, ink, back }, i) => {
    if (back) { g.fillStyle = back; g.fillRect(0, i * H, W, H); g.strokeStyle = '#111111'; g.lineWidth = 5; g.strokeRect(8, i * H + 8, W - 16, H - 16); }
    g.fillStyle = ink; g.font = `700 ${back ? 70 : 92}px "Helvetica Neue", Arial, sans-serif`; g.save(); g.translate(W / 2, i * H + H / 2 + 4); g.scale(Math.min(back ? 1.2 : 2, (W - 40) / g.measureText(text).width), 1); g.fillText(text, 0, 0); g.restore();
  });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2));
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.6, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.18 }));
}
