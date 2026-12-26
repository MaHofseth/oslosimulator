import * as THREE from 'three';
import { afar } from '../../../reach';
import type { NetworkData } from '../../../map';
import type { Weather } from '../../../sim/tram';
import { Terrain } from '../../terrain';
import { waves } from '../../materials';
import { Boats } from './boats';
import { inside, type Spot } from './plan';
import { edges, pave, tracks, type Sheets } from './quay';
import { box, furnish, HOUSES, Yard, type Block, type Room } from './quayside';
import { Shape } from './shape';
import { lettering } from './signs';
import { paint, PATTERNS, setGround, stone, type Paving } from './stone';
import { share } from '../../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 };
const MIDDLE = new THREE.Vector3(90, 2, 980), REACH = 330;
/** Work for one frame in milliseconds: a little while the harbour is still far away, more once it is close. */
const FAR_WORK = 4, NEAR_WORK = 30, NEAR = 200;

const pairs = (p: readonly number[]): Spot[] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
const walls = (blocks: readonly Block[]): THREE.BufferGeometry => { const s = new Shape(); for (const { p, y0, y1 } of blocks) s.prism(p, y0, y1, '#fff'); return new THREE.BufferGeometry().setAttribute('position', s.geometry().getAttribute('position')); };
/** Where rails, streets and the generated houses are, for whoever wants to put something down. */
export function survey(terrain: Terrain, net: NetworkData): Room {
  const rails = tracks(net), roads: [number, number, number, number, number][] = [], houses: { p: Spot[]; x0: number; z0: number; x1: number; z1: number }[] = [];
  const reach = (x: number, z: number): boolean => x > -300 && x < 460 && z > 690 && z < 1400, add = (p: Spot[]): void => { const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); houses.push({ p, x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) }); };
  for (const { data } of terrain.cells.values()) {
    for (const r of data?.roads ?? []) if (r.t === 'r') { const p = pairs(r.p); for (let i = 1; i < p.length; i++) if (reach(...p[i])) roads.push([...p[i - 1], ...p[i], r.w / 2]); }
    for (const b of data?.buildings ?? []) if (reach(b.p[0], b.p[1])) add(pairs(b.p));
  }
  for (const l of net.landmarks ?? []) if (reach(l.p[0], l.p[1]) && !l.id.startsWith('ab-')) add(pairs(l.p));
  const off = (x: number, z: number, [ax, az, bx, bz]: readonly number[]): number => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
  return {
    rail: (x, z) => rails.reduce((d, r) => Math.min(d, off(x, z, r)), Infinity),
    street: (x, z) => roads.some((r) => off(x, z, r) < r[4] + 0.3),
    house: (x, z) => houses.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1 && inside(h.p, x, z)),
  };
}

/** Pipervika: the paving from Rådhusplassen to Aker brygge, the quays, piers and jetties, and the boats. Made bit by bit as it comes into sight. */
export class Basin {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  readonly boats = new Boats();
  private readonly floors = new Map((Object.keys(PATTERNS) as Paving[]).map((k) => [k, stone(k)]));
  private readonly painted = paint({ roughness: 0.6 });
  private weather: Weather = 'clear';
  private started = false;
  /** Kept from one try to the next. */
  private terrain?: Terrain;
  private work?: Generator<void>;
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData) { this.group.name = 'basin'; this.group.add(this.boats.group);
    // One unseen triangle of each kind, so that main.ts has the shaders made before the game begins and not when the harbour comes into sight.
    const speck = new Shape().tri([0, 0, 0], [0, 0, 1], [1, 0, 0], '#fff'); speck.dye = 1; speck.tri([0, 0, 0], [0, 0, 1], [1, 0, 0], '#fff');
    const g = speck.geometry().setAttribute('uv', new THREE.BufferAttribute(new Float32Array(12), 2)), many = new THREE.InstancedMesh(g, this.painted, 1); many.setColorAt(0, new THREE.Color());
    const unseen = new THREE.Group().add(new THREE.Mesh(g, this.floors.get('rows')), new THREE.Mesh(g, this.floors.get('boards')), new THREE.Mesh(g, this.painted), many); unseen.visible = false; unseen.traverse((o) => { o.receiveShadow = true; }); this.group.add(unseen);
    // The houses are there to bump into from the start; the rest is out of everybody's reach until it has been put up.
    const houses = (net.landmarks ?? []).flatMap((l): Block[] => { const row = l.id.startsWith('ab-') && HOUSES[l.id.slice(3)]; if (!row || !row.draw) return []; const b = box(pairs(l.p)); return [{ p: ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]): Spot => [b.x + b.ux * b.l * i - b.uz * b.w * j, b.z + b.uz * b.l * i + b.ux * b.w * j]), y0: 1, y1: 2.2 + l.h }]; });
    for (const g of [walls(houses), ...[0, 1, 2].map(() => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3)))]) { const m = new THREE.Mesh(g); m.updateMatrixWorld(); this.solids.push(m); }
  }

  private async start(): Promise<void> {
    this.started = true;
    const terrain = this.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL);
    try { await Promise.all(['-1_1', '0_1', '0_2', '-1_2'].map((k) => terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build(terrain); this.terrain = undefined;
  }

  private *build(terrain: Terrain): Generator<void> {
    const floors: Sheets = {};
    yield* pave(terrain, this.net, floors);
    yield* edges(floors);
    for (const [kind, s] of Object.entries(floors)) {
      const m = new THREE.Mesh(s.geometry(), this.floors.get(kind as Paving));
      m.name = kind; m.receiveShadow = true; this.group.add(m); yield;
    }
    yield* this.boats.build();
    const yard = new Yard();
    yield* furnish(yard, this.net, survey(terrain, this.net), this.boats.bollards);
    for (const { to, shape } of yard.parts) { const m = new THREE.Mesh(shape.geometry(), this.painted); m.name = `things ${to}`; m.castShadow = m.receiveShadow = true; this.group.add(m); yield; }
    this.group.add(lettering(yard.signs)); yield;
    [-20, 245, Infinity].forEach((to, i, all) => { const g = walls(yard.blocks.filter(({ p }) => p[0][0] < to && p[0][0] >= (i ? all[i - 1] : -Infinity))); this.solids[i + 1].geometry = g; });
  }

  setWeather(w: Weather): void { this.weather = w; setGround(w); }

  private toil(budget: number): void {
    const from = performance.now(); let last = from, more = true;
    while (more && last - from < budget) { more = !this.work!.next().done; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
    if (!more) this.work = undefined;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }

  update(camera: THREE.Vector3, dt: number): void {
    waves.value = (waves.value + dt) % 3600;
    const away = Math.max(0, Math.hypot(camera.x - MIDDLE.x, camera.z - MIDDLE.z) - REACH);
    if (away > afar(SIGHT[this.weather]) + 120) { this.group.visible = false; return; }
    this.group.visible = away < afar(SIGHT[this.weather]);
    if (!this.started) void this.start();
    if (this.work) this.toil(share(away < NEAR ? NEAR_WORK : FAR_WORK));
    this.boats.update(camera, dt);
  }
}
