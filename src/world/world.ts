import * as THREE from 'three';
import type { NetworkData } from '../map';
import type { Weather } from '../sim/tram';
import type { Request } from './chunk.worker';
import { Materials, paved } from './materials';
import { COARSE, TILE, type ChunkResult, type Forest, type Part, type Result, type SignalPost, type Switch } from './mesh';
import { height as fortress } from './areas/akershus/ground';
import { bilinear, faceted, PAUSE } from './terrain';
import { exact } from './areas/majorstuen/plan';
import { harbour, onPaving } from './areas/vestbanen/plan';
import { digging, land } from './land';
import { Cutting } from './metro/cutting';
import { Bank } from './metro/bank';
import { distances, fogOf, type Distances, type Reach } from '../reach';
import { around, extent } from '../lean';
import { lamps } from '../shade/lamps';
import { nookMap } from '../shade/nooks';
import { walks, type Spot } from './sidewalks/walks';
import { MARK_RANGE, street } from './street/look';
import { RAIL } from './tracks';
import { pave } from './street/bed';

import type { Aspect } from '../sim/service';
type GroundMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
/** The pictures on the ground are let go of once on the graphics card, as they are big; when the browser takes the card away and gives it back, they are gone. */
const LOST = 'lost';
interface Chunk {
  key: string; group: THREE.Group; n: number; heights: Float32Array; streets: ChunkResult['streets']; /** Those and the ones without traffic. */ roads: ChunkResult['streets']; bikes?: ChunkResult['bikes']; signals: SignalPost[]; solids: THREE.Object3D[];
  /** Not yet in the scene. */
  waiting: number;
  /** The weather its ground was painted for, or LOST once the graphics card no longer has the picture. */
  ground: GroundMesh; weather: Weather | typeof LOST;
  /** Pixels across its ground as asked for: fewer far off. */
  res: number;
  walk?: THREE.Object3D; mark?: THREE.Object3D;
  points?: { mesh: THREE.Mesh; open: Float32Array; closed: Float32Array; switches: Switch[] };
  /** Made without these, which failed to load: it is asked for again once they are here, but not before `after`. */
  lacks?: { keys: string[]; after: number };
  /** The one made without them, in the picture until all of this one is. */
  old?: Chunk;
}
interface Tile { mesh: GroundMesh; weather: Weather | typeof LOST; waiting: boolean }

const SHARP_RANGE = 330, NEAR_BY = 130, SIGNAL_RANGE = 400, WALK_RANGE = 280, MAX_LAMPS = 96;
const NONE: ChunkResult['streets'] = [];
/** From how many metres the trees of a square are drawn all at once, and no longer by quarters. */
const WOODS = 250;
/**
 * Beyond this many metres a chunk's ground is painted coarser, where a pixel of the finest is smaller than one on the screen anyway: further than
 * a chunk is ever kept at Medium, which so stays as it was. Only the larger draw distances have so many chunks that it matters to the graphics card.
 */
export const FINE = 1400, FAR_RES = 256;
/** How far round a place ready() waits for chunks at most. */
export const READY = 1700;
/** Chunks let go of at most in one prune, every eighth picture: a jump across town at Very far is done within a second or so. */
const DROPS = 12, /** Milliseconds of a picture for it. */ DROPPING = 1.2;
const BYTES_PER_FRAME = 1.5e6, IN_FLIGHT = 3;
/** Seconds. The camera may stay further from the place than one can tell: high above it, or flying freely. */
const ARRIVE = 5;

/** Lets go of a picture of the ground, and of what it was made from, which an upload would have closed. */
const free = (map: THREE.Texture | null): void => { (map?.image as ImageBitmap | undefined)?.close?.(); map?.dispose(); };

/** The streamed city: ground, houses, trees, and everything along the rails except platforms and depots. */
export class World {
  readonly group = new THREE.Group();
  /** Meshes of nearby buildings, for keeping cameras out of walls. */
  readonly solids: THREE.Object3D[] = [];
  private readonly worker = new Worker(new URL('./chunk.worker.ts', import.meta.url), { type: 'module' });
  private readonly materials: Materials;
  private readonly known: Set<string>;
  private readonly size: number;
  private readonly chunks = new Map<string, Chunk>();
  private readonly tiles = new Map<string, Tile>();
  private readonly nearTrack = new Set<string>();
  /** Tiles of the parts of town away from the tracks, sharp only when one is right there. */
  private readonly elsewhere = new Set<string>();
  private readonly asked = new Map<number, { kind: 'chunk' | 'paint' | 'tile'; key: string; res?: number }>();
  private readonly failed = new Map<string, number>();
  private id = 0;
  private weather: Weather = 'clear';
  /** Where the fog leaves nothing to be seen, in metres. */
  private fog = 900;
  /** How far the world is drawn (src/reach.ts): chunks are loaded within `far.load` m of the camera and let go of beyond `far.drop`. */
  private reach: Reach = 'medium';
  private limits: Distances | undefined;
  /** As far as the weather's fog lets anyone see: less in rain and snow. */
  private get far(): Distances { return (this.limits ??= distances(this.reach ?? 'medium', this.weather ?? 'clear')); }
  /** Finished objects, brought into the scene a few at a time so the graphics card never gets a big upload at once. */
  private readonly queue: { bytes: number; chunk?: Chunk; show: () => THREE.Object3D }[] = [];
  private fresh: THREE.Object3D[] = [];
  /** The last of those that have been in a picture since. */
  private drawn: THREE.Object3D[] = [];
  private readonly last = new THREE.Vector3(Infinity, 0, 0);
  private readonly speed = new THREE.Vector2();
  private readonly forgot = new THREE.Vector2(Infinity, 0);
  private focus: { x: number; z: number }[] = [];
  /** A place being prepared by ready(). Kept loaded until the camera has arrived, or has had ARRIVE seconds for it since all was there (`since`). */
  private anchor: { x: number; z: number; since?: number } | undefined;
  /** Why the worker can make nothing at all. */
  private broken: Error | undefined;
  private calls = 0;
  private tick = 0;
  private readonly chosen = new Map<number, number>();
  private readonly bars: THREE.InstancedMesh;
  private readonly esses: THREE.InstancedMesh;
  private posts: SignalPost[] = [];
  private warm: THREE.Group | undefined;
  private pictures = 0;
  /** For tests: what streaming cost on the main thread in the last update, in ms. */
  cost = 0;
  private received = 0;

  constructor(net: NetworkData, private readonly opts: { anisotropy: number; baseUrl: string }) {
    this.size = net.chunkSize;
    this.known = new Set(net.chunks);
    const cutting = new Cutting(net), bank = new Bank(net); digging((x, z) => cutting.floor(x, z) ?? bank.floor(x, z), (x, z) => cutting.under(x, z)); // the floor of the metro's cuttings is the land there
    pave(net, (key) => this.chunks.get(key)?.streets); // the car roads at their own heights (street/bed.ts)
    walks.open(this.size, (key) => this.send({ type: 'walks', id: 0, key }));
    this.materials = new Materials(opts.anisotropy);
    this.send({ type: 'init', net, base: new URL(opts.baseUrl, document.baseURI).href });
    this.worker.onmessage = (e: MessageEvent<Result>) => { const t0 = performance.now(), r = e.data; this.receive(r); this.received += performance.now() - t0; };
    const broken = (why: string): void => this.receive({ kind: 'broken', message: why });
    this.worker.onerror = (e) => broken(e.message || 'the worker did not start'); this.worker.onmessageerror = () => broken('an answer could not be read');
    for (const e of net.edges) for (let i = 0; i < e.p.length; i += 20) {
      for (const [dx, dz] of [[0, 0], [45, 0], [-45, 0], [0, 45], [0, -45]]) this.nearTrack.add(`${Math.floor((e.p[i] + dx) / TILE)}_${Math.floor((e.p[i + 1] + dz) / TILE)}`);
    }
    for (const { p, all } of net.places ?? []) if (all) for (let x = p[0] - 100; x < p[2] + 200; x += TILE) for (const dz of [-80, 0, 80]) this.elsewhere.add(`${Math.floor(x / TILE)}_${Math.floor((p[1] + dz) / TILE)}`);
    else for (let i = 2; i < p.length; i += 2) for (let t = 0, n = Math.ceil(Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / 20); t <= n; t++) {
      const x = p[i - 2] + ((p[i] - p[i - 2]) * t) / n, z = p[i - 1] + ((p[i + 1] - p[i - 1]) * t) / n; // the wide streets besides are as sharp as those with tracks
      for (const [dx, dz] of [[0, 0], [25, 0], [-25, 0], [0, 25], [0, -25]]) this.nearTrack.add(`${Math.floor((x + dx) / TILE)}_${Math.floor((z + dz) / TILE)}`);
    }
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
    this.bars = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.065), white, MAX_LAMPS);
    this.esses = new THREE.InstancedMesh(letterS(), white, MAX_LAMPS);
    for (const m of [this.bars, this.esses]) { m.count = 0; m.frustumCulled = false; this.group.add(m); }
    this.warm = this.warmUp();
    this.group.add(this.warm);
    this.setWeather('clear');
  }

  setWeather(w: Weather): void { this.weather = w; this.limits = undefined; this.fog = fogOf(this.reach, w, 0)[1]; this.forgot.set(Infinity, 0); this.materials.setWeather(w); } // textures follow in update(); what is now too far is let go of a few at a time
  /** How far to draw. Nearer chunks come first, as always; those beyond go at the next prune. */
  setReach(r: Reach): void { this.reach = r; this.limits = undefined; this.fog = fogOf(r, this.weather, 0)[1]; this.forgot.set(Infinity, 0); }

  /**
   * Call when the browser gives the graphics card back after taking it away, as it does from the page drawn longest ago when
   * too many draw at once. three.js sends everything again, but the ground's pictures are no longer there to send: they would
   * stay black. So all of them are painted again, nearest first, as if the weather had changed.
   */
  restored(): void {
    for (const c of this.chunks.values()) c.weather = LOST;
    for (const t of this.tiles.values()) t.weather = LOST;
  }

  height(x: number, z: number): number | undefined {
    const fort = fortress(x, z), stone = onPaving(x, z) || exact(x, z); if (fort !== undefined && !stone) return fort;
    const i = Math.floor(x / this.size), j = Math.floor(z / this.size), c = this.chunks.get(`${i}_${j}`);
    if (!c) return fort;
    const y = land(x, z, harbour(x, z, (stone ? faceted : bilinear)(c.heights, c.n, this.size, x - i * this.size, z - j * this.size)));
    return fort === undefined ? y : Math.max(fort, y); // where the fortress and the paving of the quay lie over each other, on the upper one
  }

  /** The same with the raised sidewalks on top: where people, parked things and whatever lies about belong. */
  surface(x: number, z: number): number | undefined { const h = this.height(x, z); return h === undefined ? undefined : h + walks.rise(x, z); }
  /** Where on a sidewalk a place is, if it is on one. */
  pavement(x: number, z: number): Spot | undefined { return walks.at(x, z); }

  /** Streets in the chunk at a place; none while it is not loaded. Pieces overlap a little from chunk to chunk. */
  streets(x: number, z: number): ChunkResult['streets'] { return this.chunks.get(`${Math.floor(x / this.size)}_${Math.floor(z / this.size)}`)?.streets ?? NONE; }
  /** And with them those of the town away from the lines, which have no traffic. */
  roads(x: number, z: number): ChunkResult['streets'] { return this.chunks.get(`${Math.floor(x / this.size)}_${Math.floor(z / this.size)}`)?.roads ?? NONE; }
  /** Where bicycles stand in the chunk at a place. */
  bikes(x: number, z: number): ChunkResult['bikes'] { return this.chunks.get(`${Math.floor(x / this.size)}_${Math.floor(z / this.size)}`)?.bikes; }

  update(camera: THREE.Vector3, dt: number): void {
    const t0 = performance.now();
    const moved = Math.hypot(camera.x - this.last.x, camera.z - this.last.z);
    if (dt > 0 && moved < 40) this.speed.lerp(new THREE.Vector2(camera.x - this.last.x, camera.z - this.last.z).divideScalar(dt), Math.min(1, dt * 2));
    else this.speed.set(0, 0);
    this.last.copy(camera);
    const ahead = Math.min(3, Math.max(250, this.speed.length() * 3) / (this.speed.length() + 1)); // load a little more in the direction of travel, and as many seconds of it for a van on boost
    this.focus = [{ x: camera.x, z: camera.z }, { x: camera.x + this.speed.x * ahead, z: camera.z + this.speed.y * ahead }];
    if (this.anchor?.since !== undefined) this.anchor.since += dt;
    if (this.anchor && (Math.hypot(this.anchor.x - camera.x, this.anchor.z - camera.z) < 150 || this.anchor.since! > ARRIVE)) this.anchor = undefined;
    for (const o of this.drawn) o.frustumCulled = true;
    if (this.warm && ++this.pictures > 4) { this.warm.removeFromParent(); this.warm = undefined; }
    this.stream();
    this.drawn = this.fresh; this.fresh = [];
    // Further away the picture on the ground does for the sidewalks.
    for (const c of this.chunks.values()) {
      const { x, z } = c.group.position, away = Math.hypot(Math.max(0, x - camera.x, camera.x - x - this.size), Math.max(0, z - camera.z, camera.z - z - this.size));
      for (const [o, range] of [[c.walk, WALK_RANGE], [c.mark, MARK_RANGE]] as const) if (o) o.visible = away < range || this.drawn.includes(o);
      if (moved > 2 || this.tick % 8 === 0) for (const o of c.group.children) if (o !== c.walk && o !== c.mark) o.visible = this.drawn.includes(o) || (away < (o.userData.to ?? Infinity) && away >= (o.userData.from ?? 0) && !gone(o as THREE.Mesh, c.group.position, camera, this.fog));
    }
    if (this.tick % 15 === 0) this.posts = [...this.chunks.values()].flatMap((c) => c.signals.filter((s) => Math.hypot(s.x - camera.x, s.z - camera.z) < SIGNAL_RANGE)).slice(0, MAX_LAMPS);
    if (!this.anchor && Math.hypot(camera.x - this.forgot.x, camera.z - this.forgot.y) > 400) { // it takes one place only
      this.forgot.set(camera.x, camera.z);
      this.send({ type: 'forget', x: camera.x, z: camera.z, beyond: this.far.forget });
    }
    this.cost = performance.now() - t0 + this.received;
    this.received = 0;
  }

  /**
   * Resolves once everything the fog does not hide around a point is in the scene, or once another place is asked for.
   * Works without update() being called, as behind the menu. Fails if the worker cannot make anything.
   */
  async ready(x: number, z: number): Promise<void> {
    const here: NonNullable<World['anchor']> = { x, z }, call = ++this.calls;
    this.anchor = here;
    while (this.broken || !this.complete(here)) {
      if (this.broken) throw this.broken;
      const before = this.tick;
      await new Promise((r) => setTimeout(r, 30));
      if (call !== this.calls) return;
      if (this.tick !== before) continue;
      this.focus = [here]; // nobody is looking, so wherever the camera was does not matter. Never empty: with no place to be near, everything would be dropped
      this.stream(Infinity); // nor can a picture be held up
    }
    here.since = 0;
    // In the menu nothing else tells the worker what it need not keep.
    if (Math.hypot(x - this.forgot.x, z - this.forgot.y) > 400) { this.forgot.set(x, z); this.send({ type: 'forget', x, z, beyond: this.far.forget }); }
  }

  /** Lights the symbol each nearby signal shows. Call every frame. */
  setSignals(aspect: (index: number) => Aspect): void {
    let bars = 0, esses = 0;
    // Local +z faces the driver; the go bar is the dash turned upright.
    const lay = (s: SignalPost, up: number, upright = false) => basis
      .makeBasis(upright ? UP : right.set(-s.dz, 0, s.dx), upright ? right.set(s.dz, 0, -s.dx) : UP, back.set(-s.dx, 0, -s.dz))
      .setPosition(s.x - s.dx * 0.02, s.y + up, s.z - s.dz * 0.02);
    for (const s of this.posts) {
      const a = aspect(s.index);
      if (a === 'stop' || a === 'ready') this.esses.setMatrixAt(esses++, lay(s, 0.36));
      if (a === 'ready' || a === 'ending') this.bars.setMatrixAt(bars++, lay(s, 0));
      if (a === 'go') this.bars.setMatrixAt(bars++, lay(s, -0.36, true));
    }
    this.bars.count = bars; this.esses.count = esses;
    this.bars.instanceMatrix.needsUpdate = this.esses.instanceMatrix.needsUpdate = true;
  }

  /** Lays the blades at a node for the branch that continues onto `edge`. */
  setPoints(node: number, edge: number): void {
    if (this.chosen.get(node) === edge) return;
    this.chosen.set(node, edge);
    for (const c of this.chunks.values()) if (c.points?.switches.some((s) => s.node === node)) this.layBlades(c, node);
  }

  /** Streaming state, for tests and debugging. */
  get stats() { return { chunks: this.chunks.size, tiles: this.tiles.size, queued: this.queue.length, asked: this.asked.size, solids: this.solids.length }; }

  dispose(): void {
    this.worker.terminate();
    for (const k of [...this.chunks.keys()]) this.dropChunk(k);
    for (const k of [...this.tiles.keys()]) this.dropTile(k);
  }

  // ---------- streaming ----------

  private send(m: Request): void { this.worker.postMessage(m); }

  private ask(kind: 'chunk' | 'paint' | 'tile', key: string, res?: number): void {
    this.asked.set(++this.id, { kind, key, res });
    this.send({ type: kind, id: this.id, key, weather: this.weather, res });
  }

  private points(): { x: number; z: number }[] { return this.anchor ? [this.anchor, ...this.focus] : this.focus; }

  private away(i: number, j: number, size: number, p: { x: number; z: number }): number {
    return Math.hypot(Math.max(0, i * size - p.x, p.x - (i + 1) * size), Math.max(0, j * size - p.z, p.z - (j + 1) * size));
  }

  private stream(hurry = 1): void {
    this.tick++;
    let left = BYTES_PER_FRAME * hurry;
    while (this.queue.length && left > 0) {
      const q = this.queue.shift()!;
      left -= q.bytes;
      const o = q.show();
      if (q.chunk) q.chunk.waiting--;
      // Drawn once wherever the camera looks, so the upload happens now and not when it turns round.
      o.frustumCulled = false;
      this.fresh.push(o);
    }
    this.sweep();
    if (this.tick % 4 === 0) this.prune();
    // Looking for what is missing goes through hundreds of squares, so not in every picture.
    if ((hurry > 1 || this.tick % 4 === 1) && this.asked.size < IN_FLIGHT && this.queue.length < 60) for (const [kind, key] of this.wanted(IN_FLIGHT - this.asked.size)) this.ask(kind, key, kind === 'tile' ? undefined : this.resOf(key));
  }

  /** The most urgent things missing. */
  private wanted(count: number): ['chunk' | 'paint' | 'tile', string][] {
    const out: { kind: 'chunk' | 'paint' | 'tile'; key: string; d: number }[] = [], now = performance.now();
    const busy = new Set([...this.asked.values()].map((a) => a.kind + a.key)), seen = new Set<string>();
    const add = (kind: 'chunk' | 'paint' | 'tile', key: string, d: number) => {
      const id = kind + key;
      if (!busy.has(id) && !seen.has(id) && now > (this.failed.get(id) ?? 0)) { seen.add(id); out.push({ kind, key, d }); }
    };
    // Chunks by how near the nearest of the points is, so that one wanted sharp by one is never painted coarse for another.
    const close = new Map<string, number>();
    for (const p of this.points()) this.near(p, this.size, this.far.load, (key, d) => { if (!(close.get(key)! <= d)) close.set(key, d); });
    for (const [key, d] of close) {
      const c = this.chunks.get(key), res = this.resAt(key, d);
      if (!c) add('chunk', key, d);
      else if (c.lacks && now > c.lacks.after && c.lacks.keys.every((k) => this.chunks.has(k))) add('chunk', key, d + 100);
      else if (c.weather !== this.weather || c.res < res) add('paint', key, d + 50); // or come near
      else if (c.res > res && d > FINE + 300) add('paint', key, d + 400); // gone far off, when there is nothing else to do
    }
    for (const p of this.points()) {
      this.near(p, TILE, SHARP_RANGE - 60, (key, d) => {
        if (!(this.nearTrack.has(key) || (d < NEAR_BY && this.elsewhere.has(key))) || !this.known.has(this.chunkOf(key))) return;
        const t = this.tiles.get(key);
        // A chunk must be there first; tiles outrank distant chunks.
        if (t ? t.weather !== this.weather : this.chunks.has(this.chunkOf(key))) add('tile', key, d + 1);
      });
    }
    return out.sort((a, b) => a.d - b.d).slice(0, count).map((o) => [o.kind, o.key]);
  }

  /** Pixels across the ground of a chunk `d` metres from the nearest point; the plain land beyond the map is coarse anyway. */
  private resAt(key: string, d: number): number { return d < FINE || !this.known.has(key) ? COARSE : FAR_RES; }
  private resOf(key: string): number {
    const [i, j] = key.split('_').map(Number);
    return this.resAt(key, Math.min(...this.points().map((p) => this.away(i, j, this.size, p))));
  }

  private chunkOf(tile: string): string {
    const [i, j] = tile.split('_').map(Number), per = this.size / TILE;
    return `${Math.floor(i / per)}_${Math.floor(j / per)}`;
  }

  private near(p: { x: number; z: number }, size: number, range: number, f: (key: string, d: number) => void): void {
    for (let i = Math.floor((p.x - range) / size); i <= Math.floor((p.x + range) / size); i++) {
      for (let j = Math.floor((p.z - range) / size); j <= Math.floor((p.z + range) / size); j++) {
        const d = this.away(i, j, size, p);
        if (d <= range) f(`${i}_${j}`, d);
      }
    }
  }

  private complete(p: { x: number; z: number }): boolean {
    let ok = true;
    const now = performance.now();
    // At the largest draw distance only so far: the rest comes nearest first while driving, rather than make the start wait twice as long.
    this.near(p, this.size, Math.min(this.far.load, READY) - 150, (key) => {
      const c = this.chunks.get(key);
      if (c ? c.waiting > 0 || c.weather !== this.weather : now > (this.failed.get('chunk' + key) ?? 0)) ok = false;
    });
    this.near(p, TILE, 150, (key) => {
      if (!this.nearTrack.has(key) || !this.known.has(this.chunkOf(key)) || now < (this.failed.get('tile' + key) ?? 0)) return;
      const t = this.tiles.get(key);
      if (!t || t.waiting || t.weather !== this.weather) ok = false;
    });
    return ok;
  }

  private prune(): void {
    const far = (key: string, size: number, range: number) => { const [i, j] = key.split('_').map(Number); return this.points().every((p) => this.away(i, j, size, p) > range); };
    for (const c of this.chunks.values()) if (c.old && !c.waiting && c.ground.layers.mask) { this.clear(c.old); c.old = undefined; } // its ground may be kept out of sight for a moment (src/ahead.ts)
    // A few at a time, so that a smaller radius after a change of weather or draw distance costs no picture much.
    const until = performance.now() + DROPPING; let left = DROPS;
    for (const key of [...this.chunks.keys()]) if (left > 0 && performance.now() < until && far(key, this.size, this.far.drop)) { this.dropChunk(key); left--; }
    for (const key of this.tiles.keys()) if (performance.now() < until && far(key, TILE, SHARP_RANGE)) this.dropTile(key);
  }

  private receive(r: Result): void {
    if (r.kind === 'broken') { this.broken ??= new Error(`World: ${r.message}`); return; }
    if (r.kind === 'walks') return walks.add(r.key, r.walks);
    if (r.kind === 'error' && !r.id) return walks.add(r.key);
    const was = this.asked.get(r.id), res = was?.res ?? COARSE;
    this.asked.delete(r.id);
    if (r.kind === 'error') {
      console.warn(`World: ${r.message}`);
      this.failed.set((was?.kind ?? 'chunk') + r.key, performance.now() + PAUSE); // try again later
      return;
    }
    if (r.kind === 'chunk') { if (this.chunks.has(r.key) && !this.chunks.get(r.key)!.lacks) r.texture.close(); else this.addChunk(r, res); return; }
    if (r.kind === 'tile') return this.addTile(r.key, r.ground, r.texture, r.weather);
    const c = this.chunks.get(r.key);
    if (!c) return r.texture.close();
    const map = this.texture(r.texture);
    c.weather = r.weather; c.res = res;
    c.waiting++;
    this.queue.push({ bytes: 4e6 * (res / COARSE) ** 2, chunk: c, show: () => {
      if (this.chunks.get(c.key) !== c) map.dispose(), r.texture.close();
      else { free(c.ground.material.map); c.ground.material.map = map; }
      return c.ground;
    } });
  }

  private texture(bitmap: ImageBitmap): THREE.Texture {
    const t = new THREE.Texture(bitmap);
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.opts.anisotropy;
    t.onUpdate = () => bitmap.close();
    t.needsUpdate = true;
    return t;
  }

  private addChunk(r: ChunkResult, res: number): void {
    const [i, j] = r.key.split('_').map(Number), group = new THREE.Group();
    group.position.set(i * this.size, 0, j * this.size);
    // Sharp tiles share the chunk's exact triangles; the offset makes them win cleanly.
    const ground: GroundMesh = new THREE.Mesh(geometry(r.ground), street(paved({ map: this.texture(r.texture), roughness: 1, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 })));
    const c: Chunk = { key: r.key, group, n: r.n, heights: r.heights, streets: r.streets, roads: r.quiet?.length ? [...r.streets, ...r.quiet] : r.streets, bikes: r.bikes, signals: r.signals, solids: [], waiting: 0, ground, weather: r.weather, res };
    if (r.lacks) c.lacks = { keys: r.lacks, after: performance.now() + PAUSE };
    const old = this.chunks.get(r.key);
    if (old) { // it was made while others were missing, and so were its tiles
      if (old.old) this.clear(old.old);
      old.old = undefined; c.old = old;
      for (const [k, t] of this.tiles) if (this.chunkOf(k) === r.key) t.weather = LOST;
    }
    this.chunks.set(r.key, c);
    walks.add(r.key, r.walks); lamps.set(r.key, r.lamps);
    if (r.nooks) nookMap.set(r.key, i * this.size, j * this.size, r.nooks, (u, v) => bilinear(r.heights, r.n, this.size, u, v));
    this.group.add(group);
    this.put(c, ground, this.known.has(r.key) ? 4e6 * (res / COARSE) ** 2 : 2e5, false, true);
    for (const { mat, part, solid: wall } of r.parts) {
      const mesh = new THREE.Mesh(geometry(part), this.materials[mat]), solid = mat === 'facade' || mat === 'prop';
      if (part.to) mesh.userData.to = part.to;
      this.put(c, mesh, sizeOf(part), solid, mat !== 'light');
      if ((mat === 'facade' && !part.to) || wall) c.solids.push(mesh);
      if (mat === 'walk') c.walk = mesh;
      if (mat === 'mark') c.mark = mesh;
    }
    for (const f of r.forests) if (f.near) { const o = this.forest(f); o.userData.near = f.near; this.put(c, o, f.matrix.byteLength + f.color.byteLength, false, true); } // grass, which throws no shadow
    for (const kind of new Set(r.forests.flatMap((f) => (f.near ? [] : [f.kind])))) {
      const list = r.forests.filter((f) => f.kind === kind), plant = (f: Forest, range: { from?: number; to?: number }) => { const o = this.forest(f, !!range.from); Object.assign(o.userData, range); this.put(c, o, f.matrix.byteLength + f.color.byteLength, true, false); };
      for (const f of list) plant(f, list.length > 1 ? { to: WOODS } : {});
      if (list.length > 1) plant(together(list), { from: WOODS });
    }
    if (r.wires) this.put(c, new THREE.LineSegments(geometry(r.wires), this.materials.wire), sizeOf(r.wires), false, false);
    if (r.points) {
      const mesh = new THREE.Mesh(geometry(r.points.open), this.materials.rail);
      c.points = { mesh, open: r.points.open.pos.slice(), closed: r.points.closed, switches: r.points.switches };
      this.layBlades(c);
      this.put(c, mesh, sizeOf(r.points.open), false, true);
    }
  }

  private forest(f: Forest, distant = false): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.materials[distant && f.kind !== 'tuft' ? `${f.kind}Far` as const : f.kind], this.materials.tree, f.matrix.length / 16);
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(f.matrix, 16);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(f.color, 3);
    mesh.boundingSphere = sphere(f.sphere);
    const far = extent(mesh) + 1; mesh.boundingSphere.radius += Math.max(0, far - 14); // the worker reckons with trees of 14 m
    return around(mesh, far);
  }

  private put(c: Chunk, o: THREE.Object3D, bytes: number, casts: boolean, receives: boolean): void {
    o.castShadow = casts; o.receiveShadow = receives;
    o.matrixAutoUpdate = false; // everything sits at the chunk's origin
    c.waiting++;
    this.queue.push({ bytes, chunk: c, show: () => {
      c.group.add(o);
      if (c.solids.includes(o)) this.solids.push(o);
      return o;
    } });
  }

  /** What is out of the picture for good, and still has to be cleared from the graphics card. */
  private readonly litter: THREE.Object3D[] = [];
  /** A few at a time: a whole square at once held the picture up when driving fast. */
  private sweep(): void {
    for (const until = performance.now() + 0.6; this.litter.length && performance.now() < until;) {
      const o = this.litter.pop()!;
      if (o instanceof THREE.InstancedMesh) o.dispose(); // the tree shape itself is shared
      else (o as THREE.Mesh).geometry.dispose();
    }
  }
  private dropChunk(key: string): void {
    const c = this.chunks.get(key)!;
    this.chunks.delete(key); lamps.drop(key); nookMap.drop(key);
    if (c.old) this.clear(c.old);
    this.clear(c);
  }
  /** Takes the things of a chunk out of the scene that is no longer among the chunks. */
  private clear(c: Chunk): void {
    const left = this.queue.filter((q) => q.chunk === c);
    for (const q of left) q.show(); // adds it, so that the loop below can dispose of it
    for (const q of left) this.queue.splice(this.queue.indexOf(q), 1);
    this.litter.push(...c.group.children);
    free(c.ground.material.map); c.ground.material.dispose();
    this.fresh = this.fresh.filter((o) => o.parent !== c.group);
    c.group.removeFromParent();
    for (const s of c.solids) { const k = this.solids.indexOf(s); if (k >= 0) this.solids.splice(k, 1); }
  }

  private addTile(key: string, ground: Part, bitmap: ImageBitmap, weather: Weather): void {
    const [i, j] = this.chunkOf(key).split('_').map(Number);
    const mesh: GroundMesh = new THREE.Mesh(geometry(ground), street(paved({ map: this.texture(bitmap), roughness: weather === 'rain' ? 0.45 : 1, alphaTest: 0.5 })));
    mesh.position.set(i * this.size, 0, j * this.size);
    mesh.receiveShadow = true;
    const tile: Tile = { mesh, weather, waiting: true };
    this.queue.unshift({ bytes: 4e6, show: () => {
      if (this.tiles.has(key)) this.dropTile(key); // the same tile in other weather
      this.tiles.set(key, tile);
      tile.waiting = false;
      this.group.add(mesh);
      return mesh;
    } });
  }

  private dropTile(key: string): void {
    const { mesh } = this.tiles.get(key)!;
    mesh.geometry.dispose(); free(mesh.material.map); mesh.material.dispose();
    this.fresh = this.fresh.filter((o) => o !== mesh);
    mesh.removeFromParent();
    this.tiles.delete(key);
  }

  // ---------- points ----------

  private layBlades(c: Chunk, node?: number): void {
    const { mesh, open, closed, switches } = c.points!, pos = mesh.geometry.attributes.position as THREE.BufferAttribute, col = mesh.geometry.attributes.color as THREE.BufferAttribute;
    for (const s of switches) {
      if (node !== undefined && s.node !== node) continue;
      const pick = s.edges.indexOf(this.chosen.get(s.node) ?? s.edges[0]);
      if (pick < 0) continue;
      for (const b of s.blades) {
        const shut = b.side < 0 ? pick >= b.option : pick <= b.option, from = b.from * 3, to = from + b.count * 3;
        (pos.array as Float32Array).set((shut ? closed : open).subarray(from, to), from);
        for (let i = b.from; i < b.from + b.count; i++) if (i % RAIL === 2 || i % RAIL === 3) col.setXYZ(i, ...(shut ? BRIGHT : DULL));
      }
    }
    pos.needsUpdate = col.needsUpdate = true;
  }

  /** One empty mesh per kind of material, so that all shaders are compiled at the start and not while driving. */
  private warmUp(): THREE.Group {
    const g = new THREE.Group(), zero = (n: number) => new Float32Array(n);
    const part: Part = { pos: zero(9), nor: new Int8Array(12), col: new Uint8Array(12), uv: zero(6), mark: zero(12), sphere: [0, 0, 0, 1] };
    const pixel = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    pixel.needsUpdate = true;
    const ground = street(paved({ map: pixel, alphaTest: 0.5 })), m = this.materials;
    for (const mat of [m.prop, m.rail, m.light, m.sea, m.sign, m.facade, m.walk, m.mark, ground]) {
      const o = new THREE.Mesh(geometry(part), mat);
      o.castShadow = mat === m.prop; o.receiveShadow = mat !== m.light;
      g.add(o);
    }
    g.add(this.forest({ matrix: zero(16), color: zero(3), kind: 'leaf', sphere: [0, 0, 0, 1] }), new THREE.LineSegments(geometry(part), m.wire));
    g.traverse((o) => { o.frustumCulled = false; delete o.userData.reach; });
    return g;
  }
}

/**
 * Whether all of something lies beyond the fog, where it has the colour of the sky behind it and nobody can tell whether it is
 * drawn. Hills that stand up before the clouds and the stars are: those are not in the sky's colour.
 */
export function gone(o: THREE.Mesh, at: { x: number; z: number }, eye: { x: number; y: number; z: number }, fog: number): boolean {
  const x = eye.x - at.x, z = eye.z - at.z, s = (o instanceof THREE.InstancedMesh && o.boundingSphere) || o.geometry.boundingSphere!;
  if (o.userData.near) return Math.hypot(s.center.x - x, s.center.y - eye.y, s.center.z - z) - s.radius > Math.min(o.userData.near as number, fog);
  if (Math.hypot(s.center.x - x, s.center.z - z) + s.radius < fog) return false; // none of it is that far off
  if (o instanceof THREE.InstancedMesh) { const away = Math.hypot(s.center.x - x, s.center.z - z) - s.radius; return away > fog && s.center.y + s.radius - eye.y < away * LOW; }
  if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
  const { min, max } = o.geometry.boundingBox!, away = Math.hypot(Math.max(0, min.x - x, x - max.x), Math.max(0, min.z - z, z - max.z));
  return away > fog && max.y - eye.y < away * LOW;
}
/** How high above the horizon the sky still is all haze, as a slope: the clouds begin there, very faintly. */
const LOW = 0.05;

/** A flat letter S, 0.25 m high, facing +z. */
function letterS(): THREE.BufferGeometry {
  const r = 0.052, w = 0.019, n = 24, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) { // up round the top bowl's left, across the middle, and round the bottom bowl's right
    const top = i <= n / 2, t = top ? i / (n / 2) : (i - n / 2) / (n / 2);
    const a = top ? 0.35 + t * (1.5 * Math.PI - 0.35) : Math.PI / 2 - t * (1.5 * Math.PI - 0.35), side = top ? 1 : -1;
    for (const q of [r + side * w, r - side * w]) pos.push(Math.cos(a) * q * 1.25, Math.sin(a) * q + (top ? r : -r), 0);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

const UP = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(), back = new THREE.Vector3(), basis = new THREE.Matrix4();
const BRIGHT: [number, number, number] = [0.88, 0.91, 0.93], DULL: [number, number, number] = [0.2, 0.22, 0.24];
const sphere = (s: Part['sphere']) => new THREE.Sphere(new THREE.Vector3(s[0], s[1], s[2]), s[3]);
/** The same trees in one piece, without the bushes. */
function together(all: Forest[]): Forest {
  const list = all.map((f) => (f.tall === undefined ? f : { ...f, matrix: f.matrix.subarray(0, f.tall * 16), color: f.color.subarray(0, f.tall * 3) }));
  const join = (key: 'matrix' | 'color') => { const out = new Float32Array(list.reduce((n, f) => n + f[key].length, 0)); let at = 0; for (const f of list) { out.set(f[key], at); at += f[key].length; } return out; };
  const box = new THREE.Box3(), ball = new THREE.Sphere(); for (const f of list) box.union(sphere(f.sphere).getBoundingBox(new THREE.Box3()));
  box.getBoundingSphere(ball);
  return { matrix: join('matrix'), color: join('color'), kind: list[0].kind, sphere: [...ball.center.toArray(), ball.radius] };
}
const sizeOf = (p: Part) => [p.pos, p.nor, p.col, p.uv, p.mark, p.idx].reduce((n, a) => n + (a?.byteLength ?? 0), 0);

function geometry(p: Part): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3));
  // Four bytes per normal and colour: graphics cards want attributes aligned to four bytes.
  if (p.nor) g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true));
  if (p.col) g.setAttribute('color', new THREE.BufferAttribute(p.col, 4, true));
  if (p.uv) g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2));
  if (p.mark) g.setAttribute('mark', new THREE.BufferAttribute(p.mark, 4));
  if (p.idx) g.setIndex(new THREE.BufferAttribute(p.idx, 1));
  g.boundingSphere = sphere(p.sphere);
  return g;
}
