import * as THREE from 'three';
import type { NetworkData } from '../../map';
import { Network } from '../../sim/network';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { Mesher, rgb, type Vec } from '../mesh';

/** Which level crossings are closed, by the numbers of their tram signals. src/world/linesignals.ts writes it, as it knows how near the tram is. */
export const closed = new Map<string, boolean>();
/** The barriers that are down or on their way down. Everybody on the road stops at them: src/world/traffic/drivers.ts. */
export const shut: Gate[] = [];

/**
 * The level crossings of Lilleakerbanen that have barriers: the middle between the tracks, the way the street goes and how wide it is, and whether the
 * arms reach right over it. Places, widths and kinds are OpenStreetMap's; 0.5 m fields of red and white follow the railway's own rules, and the rest is simplified.
 */
export const CROSSINGS = [
  { of: ['015', '012'], x: -2940.5, z: -709.5, dx: -0.13, dz: -0.99, w: 8 }, { of: ['067', '064'], x: -3374.5, z: -766, dx: -0.87, dz: -0.5, w: 8 },
  { of: ['087', '084'], x: -3545, z: -670.5, dx: -0.34, dz: -0.94, w: 7 }, { of: ['093', '090'], x: -3607, z: -653, dx: 0, dz: 1, w: 4, full: true },
  { of: ['113', '110'], x: -3816.5, z: -667, dx: -0.07, dz: 1, w: 7 }, { of: ['159', '158'], x: -4098, z: -348, dx: 0.08, dz: -1, w: 7 },
  { of: ['169', '164'], x: -4187.5, z: -305, dx: 0.09, dz: -1, w: 7 }, { of: ['235', '232'], x: -4773, z: -298.5, dx: 0.5, dz: -0.86, w: 7 },
  { of: ['275', '272'], x: -5149, z: -255, dx: 0.03, dz: -1, w: 9 }, { of: ['309', '306'], x: -5431.5, z: -396, dx: -0.86, dz: 0.51, w: 7, full: true },
] as const;
const CLEAR = 2.6, BESIDE = 0.9, AXLE = 1.05, UP = 1.45, SIGHT = 420, SECONDS = 5;

/** One post with its arm: where it stands, the way the traffic comes from, and how long the arm is. */
export interface Gate { crossing: number; x: number; y: number; z: number; dx: number; dz: number; arm: number }
export function gates(net: NetworkData): Gate[] {
  const network = new Network(net);
  return CROSSINGS.flatMap((c, crossing) => {
    let near = 9, y = 0; const rails: [number, number][] = [];
    net.edges.forEach((e, i) => { if (Math.hypot(e.p[0] - c.x, e.p[1] - c.z) > e.length + 30) return; for (let s = 0; s <= e.length; s += 0.5) { const p = network.pose(i, s, 1), m = Math.hypot(p.x - c.x, p.z - c.z); if (m < 30) rails.push([p.x, p.z]); if (m < near) { near = m; y = p.y; } } });
    const l = Math.hypot(c.dx, c.dz), out = c.w / 2 + BESIDE, arm = 'full' in c ? c.w + BESIDE : c.w / 2 + BESIDE - 0.2;
    return near > 8 ? [] : [1, -1].map((k): Gate => { // as near as the arm stays clear of all tracks, also one to the side
      const dx = (c.dx / l) * k, dz = (c.dz / l) * k; let back = 3, x = 0, z = 0;
      do { back += 0.5; x = c.x - dx * back - dz * out; z = c.z - dz * back + dx * out; } while (back < 20 && [0, 0.5, 1].some((t) => rails.some(([u, v]) => Math.hypot(u - x - dz * arm * t, v - z + dx * arm * t) < CLEAR)));
      return { crossing, x, y, z, dx, dz, arm };
    });
  });
}

type Shape = (b: Mesher) => void;
/** The post as the driver of a car sees it: local z points back at him, x to his right. */
const post: Shape = (b) => {
  const GREY = rgb('#8d9193'), DARK = rgb('#17191a'), RED = rgb('#c3222a'), WHITE = rgb('#f0f0ec');
  b.box(0, -0.6, 0, 0, 1, 0.5, 0.75, 0.5, rgb('#9b9890')); b.post(0, 0, 0, 0.06, 3.3, GREY, 8); b.box(0, AXLE - 0.4, 0, 0, 1, 0.42, 0.75, 0.34, rgb('#c9ccca')); b.box(0, 1.95, 0.1, 0, 1, 0.34, 0.72, 0.12, DARK);
  for (const s of [1, -1]) for (const [at, c] of [[0, WHITE], [-0.42, RED], [0.42, RED]] as const) { // the cross of St Andrew
    const a = 0.46 * s, ux = Math.cos(a), uy = Math.sin(a), half = at ? 0.14 : 0.28, p = (u: number, v: number): Vec => [ux * (at + u) - uy * v, 3 + uy * (at + u) + ux * v, 0.12 + s * 0.004]; b.quad(p(-half, -0.07), p(half, -0.07), p(half, 0.07), p(-half, 0.07), c); const q = (u: number, v: number): Vec => { const [x, y] = p(u, v); return [x, y, 0.08]; }; b.quad(q(half, -0.07), q(-half, -0.07), q(-half, 0.07), q(half, 0.07), GREY);
  }
};
/** An arm a metre long, to be drawn as long as it has to be: fields of red and white. */
const arm: Shape = (b) => { const n = 8; for (let i = 0; i < n; i++) b.box(-(i + 0.5) / n, -0.06, 0, 0, 1, 1 / n, 0.12, 0.05, rgb(i % 2 ? '#f0f0ec' : '#c3222a')); };
function geometry(s: Shape): THREE.BufferGeometry {
  const b = new Mesher(0, 0); s(b); const p = b.part()!;
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p.pos, 3)).setAttribute('normal', new THREE.BufferAttribute(p.nor!, 4, true)).setAttribute('color', new THREE.BufferAttribute(p.col!, 4, true)).setIndex(new THREE.BufferAttribute(p.idx!, 1));
}

/** Barriers west of Skøyen, which come down as the player's tram gets near, with lamps that blink red then and white otherwise. Cars, bikes and scooters wait at them (`shut`); they do not stop the tram, the van or anybody on foot. */
export class Crossings implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  readonly gates: Gate[];
  private readonly arms: THREE.InstancedMesh;
  private readonly lamps: THREE.InstancedMesh;
  /** How far down each crossing is: 0 up, 1 down. */
  readonly down = CROSSINGS.map(() => 0);
  private time = 0;
  private lit = -1;

  constructor(net: NetworkData) {
    this.gates = gates(net); const n = Math.max(1, this.gates.length), paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), posts = new THREE.InstancedMesh(geometry(post), paint, n);
    this.arms = new THREE.InstancedMesh(geometry(arm), paint, n); this.lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(0.11, 14), new THREE.MeshBasicMaterial({ toneMapped: false }), n * 2);
    this.gates.forEach((g, i) => { turn(g); posts.setMatrixAt(i, at); this.hang(g, i); for (const k of [0, 1]) { turn(g); at.multiply(part.makeTranslation(0, k ? 2.15 : 2.47, 0.165)); this.lamps.setMatrixAt(i * 2 + k, at); this.lamps.setColorAt(i * 2 + k, OFF); } });
    for (const m of [posts, this.arms, this.lamps]) { m.count = this.gates.length * (m === this.lamps ? 2 : 1); m.frustumCulled = false; m.castShadow = m !== this.lamps; this.group.add(m); }
    this.group.visible = false;
  }
  private hang(g: Gate, i: number): void { turn(g); at.multiply(part.makeTranslation(-0.25, AXLE, 0.2)).multiply(part.makeRotationZ(-UP * (1 - this.down[g.crossing]))).multiply(part.makeScale(g.arm, 1, 1)); this.arms.setMatrixAt(i, at); }

  setWeather(_: Weather): void { /* too thin for snow */ }
  update(camera: THREE.Vector3, dt = 0): void {
    let near = false; for (const c of CROSSINGS) near ||= Math.abs(c.x - camera.x) < SIGHT && Math.abs(c.z - camera.z) < SIGHT;
    this.group.visible = near; if (!near) { shut.length = 0; return; }
    shut.length = 0; for (const g of this.gates) { const { of } = CROSSINGS[g.crossing]; if (closed.get(of[0]) || closed.get(of[1])) shut.push(g); }
    this.time += dt; let moved = false;
    for (let i = 0; i < CROSSINGS.length; i++) { const c = CROSSINGS[i], to = closed.get(c.of[0]) || closed.get(c.of[1]) ? 1 : 0, d = this.down[i]; if (d !== to) { this.down[i] = to ? Math.min(1, d + dt / SECONDS) : Math.max(0, d - dt / SECONDS); moved ||= dt > 0; } }
    if (moved) { for (let i = 0; i < this.gates.length; i++) this.hang(this.gates[i], i); this.arms.instanceMatrix.needsUpdate = true; }
    const beat = Math.floor(this.time * 2.4); if (beat === this.lit && !moved) return; this.lit = beat;
    for (let i = 0; i < this.gates.length; i++) { const red = this.down[this.gates[i].crossing] > 0, on = beat % 2 === 0; this.lamps.setColorAt(i * 2, red && on ? RED : OFF); this.lamps.setColorAt(i * 2 + 1, !red && beat % 4 === 0 ? WHITE : OFF); }
    this.lamps.instanceColor!.needsUpdate = true;
  }
}
const at = new THREE.Matrix4(), part = new THREE.Matrix4(), RED = new THREE.Color('#ff2a1c'), WHITE = new THREE.Color('#ffffff'), OFF = new THREE.Color('#1b1a1a');
/** Puts `at` where a post stands, so that local z points at the cars that come. */
function turn(g: Gate): void { at.makeRotationY(Math.atan2(-g.dx, -g.dz)).setPosition(g.x, g.y, g.z); }
