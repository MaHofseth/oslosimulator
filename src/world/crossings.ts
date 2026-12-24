import * as THREE from 'three';
import type { NetworkData } from '../map';
import { Network } from '../sim/network';
import type { Weather } from '../sim/tram';
import type { Area } from './areas';
import { Mesher, rgb, type Vec } from './mesh';
import { KERBS } from '../car/ground';
import type { Walls } from '../car/walls';
import { METRO_CROSSINGS } from './metro/levelcrossings';

/** Which level crossings are closed, by the numbers of their tram signals. src/world/linesignals.ts writes it, as it knows how near the tram is. */
export const closed = new Map<string, boolean>();
/** The barriers that are down or on their way down. Everybody on the road stops at them: src/world/traffic/drivers.ts. */
export const shut: Gate[] = [];

interface Crossing {
  /** The tram signals that close it, one for each way. */
  of: readonly [string, string];
  x: number; z: number; dx: number; dz: number; w: number;
  /** `half` bars the way in, `double` the way out too with arms of its own, and `full` has one arm on each side that reaches right over. */
  kind: 'half' | 'double' | 'full';
  /** A path beside a road: the middle of that road. Its posts stand on the side away from it. */
  by?: readonly [x: number, z: number];
  /** A road runs right beside the tracks, so the arms lie along them and as near as they can. */
  along?: boolean;
}
const road = (of: Crossing['of'], x: number, z: number, dx: number, dz: number, w: number, kind: Crossing['kind'], ...paths: [x: number, z: number, dx: number, dz: number][]): Crossing[] =>
  [{ of, x, z, dx, dz, w, kind }, ...paths.map(([u, v, du, dv]): Crossing => ({ of, x: u, z: v, dx: du, dz: dv, w: 2.4, kind: 'full', by: [x, z] }))];
const beside = ([first, ...rest]: Crossing[]): Crossing[] => [{ ...first, along: true }, ...rest];
/**
 * Every level crossing on the tram lines that has barriers: the middle between the tracks, the way the street goes and how wide it is, and then the paths
 * beside it with arms of their own. Places, widths and kinds are OpenStreetMap's (crossing:barrier); the fields of red and white are a simplification.
 */
export const CROSSINGS: readonly Crossing[] = [
  ...road(['503', '500'], -2620, -560.7, 0.23, -0.97, 7, 'double', [-2616, -557, 0.2, -0.98]), // Nedre Skøyen vei
  ...road(['015', '012'], -2940.5, -709.5, -0.13, -0.99, 10.6, 'double', [-2947.6, -712.4, 0.09, 1], [-2933.8, -707.2, -0.2, -0.98]), // Hoffsveien
  ...road(['067', '064'], -3374.5, -766, -0.87, -0.5, 8, 'double'), // Harbitzalléen
  ...road(['087', '084'], -3545, -670.5, -0.34, -0.94, 7, 'double'), // Adventveien
  ...road(['093', '090'], -3607, -653, 0, 1, 4, 'full'), // Abbedisvingen
  ...road(['113', '110'], -3816.5, -667, -0.07, 1, 7, 'double', [-3821, -666.4, -0.1, 1]), // Bekkefaret
  ...beside(road(['159', '158'], -4098, -348, 0.08, -1, 7, 'double')), // Bestum skolevei
  ...beside(road(['169', '164'], -4187.5, -305, 0.09, -1, 7, 'double', [-4202.2, -296.2, -0.08, -1])), // Holgerslystveien
  ...road(['235', '232'], -4773, -298.5, 0.5, -0.86, 7, 'double', [-4768, -295.2, -0.51, 0.86]), // Sollerudveien
  ...road(['275', '272'], -5149, -255, 0.03, -1, 10.6, 'double', [-5155.4, -255.1, 0, 1], [-5142.6, -253.9, 0.03, -1]), // Lilleakerveien
  ...road(['309', '306'], -5431.5, -396, -0.86, 0.51, 7, 'full'), // Sponhoggveien
  ...road(['83', '84'], 1777.5, 2308.7, 0.37, -0.93, 4, 'half'), // Ekebergparken
  ...road(['239', '240'], 2575, 3608.2, 0.46, -0.89, 2.4, 'full'), // the path at Sportsplassen
  ...road(['393', '394'], 3305.8, 4853, 0.96, -0.27, 2.4, 'full'), // Sørlistien
  ...road(['439', '440'], 3500.2, 5314.4, -0.92, 0.4, 6, 'double', [3498, 5309.5, -0.87, 0.5]), // Kastellveien
  ...road(['469', '470'], 3572.3, 5575, -0.94, 0.34, 7, 'full'), // Kastellbakken
  ...road(['483', '484'], 3606.8, 5717.9, -0.94, 0.34, 7, 'full'), // Seterliveien
  ...METRO_CROSSINGS, // Holmenkollbanen's, which close as a metro train comes (src/world/metro/levelcrossings.ts)
];
const CLEAR = 2.6, CLOSE = 2.15, BESIDE = 0.9, TIGHT = 0.45, AXLE = 1.05, UP = 1.45, SIGHT = 420, SECONDS = 5, LATE = 0.3, HIGH = 1.2;

/**
 * One post with its arm: where it stands, the way the traffic comes from, and how long the arm is. `side` is 1 where it stands to the right of those
 * who come and -1 to their left, so the arm goes from the post along (dz, -dx) * side. `out` is true for the arms over the way out, which come down last.
 */
export interface Gate { crossing: number; x: number; y: number; z: number; dx: number; dz: number; side: 1 | -1; arm: number; out: boolean }
export function gates(net: NetworkData): Gate[] {
  const network = new Network(net);
  return CROSSINGS.flatMap((c, crossing) => {
    let near = 9, y = 0, nx = 0, nz = 0; const rails: [number, number][] = [];
    net.edges.forEach((e, i) => { if (Math.hypot(e.p[0] - c.x, e.p[1] - c.z) > e.length + 30) return; for (let s = 0; s <= e.length; s += 0.5) { const p = network.pose(i, s, 1), m = Math.hypot(p.x - c.x, p.z - c.z); if (m < 30) rails.push([p.x, p.z]); if (m < near) { near = m; y = p.y; nx = -p.dz; nz = p.dx; } } });
    if (near > 8) return [];
    const l = Math.hypot(c.dx, c.dz), ux = c.dx / l, uz = c.dz / l, lean = ux * nx + uz * nz, hx = c.along ? nx * Math.sign(lean) : ux, hz = c.along ? nz * Math.sign(lean) : uz, wide = c.w / (c.along ? Math.abs(lean) : 1), platforms = net.stops.flatMap((s) => (s.outline && Math.hypot(s.outline[0] - c.x, s.outline[1] - c.z) < 90 ? [s.outline] : []));
    const gate = (k: number, side: 1 | -1, out: boolean): Gate => { // as near as the arm stays clear of all tracks, also one to the side
      const dx = hx * k, dz = hz * k, rx = -dz * side, rz = dx * side; // towards the side where the post stands
      const beside = c.by ? TIGHT : CROSSINGS.some((p) => p.by && p.by[0] === c.x && p.by[1] === c.z && (p.x - c.x) * rx + (p.z - c.z) * rz > 0) ? TIGHT : BESIDE, off = wide / 2 + beside;
      let arm = c.kind === 'full' ? wide + beside : off - 0.2;
      if (c.by) { const r = CROSSINGS.find((q) => !q.by && q.x === c.by![0] && q.z === c.by![1])!; arm = Math.min(arm, off + (c.x - r.x) * rx + (c.z - r.z) * rz - r.w / 2 - TIGHT - 0.35); } // up to the post of the road
      let back = c.along ? 2 : 3, x = 0, z = 0;
      const foul = (t: number): boolean => { const u = x - rx * arm * t, v = z - rz * arm * t; return rails.some(([a, b]) => Math.hypot(a - u, b - v) < (c.along ? CLOSE : CLEAR)) || platforms.some((p) => inside(p, u, v)); };
      do { back += c.along ? 0.1 : 0.5; x = c.x - ux * k * back + rx * off; z = c.z - uz * k * back + rz * off; } while (back < 20 && [0, 0.25, 0.5, 0.75, 1].some(foul));
      return { crossing, x, y, z, dx, dz, side, arm, out };
    };
    return [1, -1].flatMap((k) => {
      const side = c.by && ((c.x - c.by[0]) * -c.dz + (c.z - c.by[1]) * c.dx) * k < 0 ? -1 : 1;
      return c.kind === 'double' ? [gate(k, 1, false), gate(k, -1, true)] : [gate(k, side, false)];
    });
  });
}
/** Whether a place lies in the street at one of them, where nothing can stand. */
export function crossed(x: number, z: number): boolean {
  return CROSSINGS.some((c) => { const l = Math.hypot(c.dx, c.dz), u = x - c.x, v = z - c.z; return Math.abs(u * c.dx + v * c.dz) / l < 7 && Math.abs(v * c.dx - u * c.dz) / l < c.w / 2 + 0.3; });
}
function inside(p: readonly number[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  return hit;
}

type Shape = (b: Mesher) => void;
/** The post as the driver of a car sees it: local z points back at him, x to his right. */
const post = (cross: boolean): Shape => (b) => {
  const GREY = rgb('#8d9193'), DARK = rgb('#17191a'), RED = rgb('#c3222a'), WHITE = rgb('#f0f0ec');
  b.box(0, -0.6, 0, 0, 1, 0.5, 0.75, 0.5, rgb('#9b9890')); b.post(0, 0, 0, 0.06, 3.3, GREY, 8); b.box(0, AXLE - 0.4, 0, 0, 1, 0.42, 0.75, 0.34, rgb('#c9ccca')); b.box(0, 1.95, 0.1, 0, 1, 0.34, 0.72, 0.12, DARK);
  if (cross) for (const s of [1, -1]) for (const [at, c] of [[0, WHITE], [-0.42, RED], [0.42, RED]] as const) { // the cross of St Andrew
    const a = 0.46 * s, ux = Math.cos(a), uy = Math.sin(a), half = at ? 0.14 : 0.28, p = (u: number, v: number): Vec => [ux * (at + u) - uy * v, 3 + uy * (at + u) + ux * v, 0.12 + s * 0.004]; b.quad(p(-half, -0.07), p(half, -0.07), p(half, 0.07), p(-half, 0.07), c); const q = (u: number, v: number): Vec => { const [x, y] = p(u, v); return [x, y, 0.08]; }; b.quad(q(half, -0.07), q(-half, -0.07), q(-half, 0.07), q(half, 0.07), GREY);
  }
};
/** An arm a metre long, to be drawn as long as it has to be: fields of red and white. */
const arm: Shape = (b) => { const n = 8; for (let i = 0; i < n; i++) b.box(-(i + 0.5) / n, -0.06, 0, 0, 1, 1 / n, 0.12, 0.05, rgb(i % 2 ? '#f0f0ec' : '#c3222a')); };
function geometry(s: Shape): THREE.BufferGeometry {
  const b = new Mesher(0, 0); s(b); const p = b.part()!;
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p.pos, 3)).setAttribute('normal', new THREE.BufferAttribute(p.nor!, 4, true)).setAttribute('color', new THREE.BufferAttribute(p.col!, 4, true)).setIndex(new THREE.BufferAttribute(p.idx!, 1));
}

/**
 * Barriers at the level crossings, which come down as a tram gets near, with lamps that blink red then and white otherwise. Cars, bikes and scooters wait
 * at them (`shut`), and `bar` puts them in the way of the player's van and of the player on foot. Trams do not notice them, on the rails or off.
 */
export class Crossings implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  readonly gates: Gate[];
  private readonly arms: THREE.InstancedMesh;
  private readonly lamps: THREE.InstancedMesh;
  /** How far down each crossing is: 0 up, 1 down. */
  readonly down = CROSSINGS.map(() => 0);
  /** How far it is to the nearest one that is closing, for its bell. */
  ringing = Infinity;
  private time = 0;
  private lit = -1;

  constructor(net: NetworkData) {
    this.gates = gates(net); const n = Math.max(1, this.gates.length), paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    const main = (g: Gate): boolean => !g.out && !CROSSINGS[g.crossing].by, posts = [true, false].map((cross) => { // only those that cars come to have the cross
      const mine = this.gates.filter((g) => main(g) === cross), m = new THREE.InstancedMesh(geometry(post(cross)), paint, Math.max(1, mine.length)); m.count = mine.length; mine.forEach((g, i) => { turn(g); m.setMatrixAt(i, at); }); return m;
    });
    this.arms = new THREE.InstancedMesh(geometry(arm), paint, n); this.lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(0.11, 14), new THREE.MeshBasicMaterial({ toneMapped: false }), n * 2);
    this.gates.forEach((g, i) => { this.hang(g, i); for (const k of [0, 1]) { turn(g); at.multiply(part.makeTranslation(0, k ? 2.15 : 2.47, 0.165)); this.lamps.setMatrixAt(i * 2 + k, at); this.lamps.setColorAt(i * 2 + k, OFF); } });
    this.arms.count = this.gates.length; this.lamps.count = this.gates.length * 2;
    for (const m of [...posts, this.arms, this.lamps]) { m.frustumCulled = false; m.castShadow = m !== this.lamps; this.group.add(m); }
    this.group.visible = false;
  }
  /** The arms over the way out begin later, so that nobody is locked in. */
  private low(g: Gate): number { const d = this.down[g.crossing]; return g.out ? Math.max(0, (d - LATE) / (1 - LATE)) : Math.min(1, d / (1 - LATE)); }
  private hang(g: Gate, i: number): void {
    turn(g); at.multiply(part.makeTranslation(-0.25 * g.side, AXLE, 0.2)).multiply(part.makeRotationZ(-UP * (1 - this.low(g)) * g.side));
    if (g.side < 0) at.multiply(part.makeRotationY(Math.PI));
    this.arms.setMatrixAt(i, at.multiply(part.makeScale(g.arm, 1, 1)));
  }

  setWeather(_: Weather): void { /* too thin for snow */ }
  update(camera: THREE.Vector3, dt = 0): void {
    let near = false; for (const c of CROSSINGS) near ||= Math.abs(c.x - camera.x) < SIGHT && Math.abs(c.z - camera.z) < SIGHT;
    this.group.visible = near; shut.length = 0; this.ringing = Infinity; if (!near) return;
    for (const g of this.gates) if (called(g.crossing)) shut.push(g);
    this.time += dt; let moved = false;
    for (let i = 0; i < CROSSINGS.length; i++) {
      const c = CROSSINGS[i], to = called(i) ? 1 : 0, d = this.down[i]; if (d === to) continue;
      this.down[i] = to ? Math.min(1, d + dt / SECONDS) : Math.max(0, d - dt / SECONDS); moved ||= dt > 0;
      if (to) this.ringing = Math.min(this.ringing, Math.hypot(c.x - camera.x, c.z - camera.z));
    }
    if (moved) { for (let i = 0; i < this.gates.length; i++) this.hang(this.gates[i], i); this.arms.instanceMatrix.needsUpdate = true; }
    const beat = Math.floor(this.time * 2.4); if (beat === this.lit && !moved) return; this.lit = beat;
    for (let i = 0; i < this.gates.length; i++) { const red = this.down[this.gates[i].crossing] > 0, on = beat % 2 === 0; this.lamps.setColorAt(i * 2, red && on ? RED : OFF); this.lamps.setColorAt(i * 2 + 1, !red && beat % 4 === 0 ? WHITE : OFF); }
    this.lamps.instanceColor!.needsUpdate = true;
  }

  /** Puts the arms that are down among the walls, and takes away those that are not. Whoever is between them (`who`) can always get out. */
  bar(walls: Walls, who: { x: number; z: number }): void {
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i], c = CROSSINGS[g.crossing], owner = `${KERBS} arm ${i}`, past = (who.x - g.x) * g.dx + (who.z - g.z) * g.dz, across = ((c.x - g.x) * g.dx + (c.z - g.z) * g.dz) * 2;
      const solid = this.low(g) > 0.75 && Math.hypot(who.x - g.x, who.z - g.z) < 60 && !(past > -0.2 && past < across);
      if (solid === walls.has(owner)) continue;
      if (solid) walls.add(owner, g.x, g.z, g.x + g.dz * g.side * g.arm, g.z - g.dx * g.side * g.arm, g.y, g.y + HIGH); else walls.remove(owner);
    }
  }
}
function called(crossing: number): boolean { const { of } = CROSSINGS[crossing]; return !!(closed.get(of[0]) || closed.get(of[1])); }
const at = new THREE.Matrix4(), part = new THREE.Matrix4(), RED = new THREE.Color('#ff2a1c'), WHITE = new THREE.Color('#ffffff'), OFF = new THREE.Color('#1b1a1a');
/** Puts `at` where a post stands, so that local z points at the cars that come. */
function turn(g: Gate): void { at.makeRotationY(Math.atan2(-g.dx, -g.dz)).setPosition(g.x, g.y, g.z); }
