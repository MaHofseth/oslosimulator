import * as THREE from 'three';
import { BERTHS, berthing, FERRY, SIZE, WAY, type Berth, type Big, type Small } from './berths';
import { alta, cruiser, cutter, fullRigger, island, ketch, nesodden, skiff, snekke, trader, veteran, yacht, type Model } from './fleet';
import { dry, harbour, SEA, type Spot } from './plan';
import { Lines } from './shape';
import { paint } from './stone';

const MAKE: Record<Big, () => Model> = {
  nesodden, island, trader, fullRigger, alta, veteran,
  white: () => ketch('#efede6', '#2d4a63', '#b9452f'), red: () => ketch('#5e1d1b', '#e8dcc0', '#efe7d3'), green: () => ketch('#1f3a30', '#e8dcc0', '#8e3a26'),
  shrimp: () => cutter('#b5382c', '#f0eee8'), blue: () => cutter('#f0eee8', '#2c5f86'),
};
const SMALL: Record<Small, (plain?: boolean) => Model> = { yacht, cruiser, snekke, skiff };
const DYES = ['#1d3553', '#7b2230', '#2c5140', '#3b6d8f', '#23272b', '#c4862f', '#5b6770', '#a8452e'].map((c) => new THREE.Color(c));

interface Afloat { berth: Berth; group: THREE.Group; lines: THREE.Object3D; roll: readonly [number, number]; phase: number; turn: number }
export interface Bollard { x: number; y: number; z: number }

/** The ferry is in for a minute and a half, goes out until the islands hide it, and comes back. */
export const TIMES = { in: 95, out: 250, wait: 60 };
const lengths = WAY.map((p, i) => (i ? Math.hypot(p[0] - WAY[i - 1][0], p[1] - WAY[i - 1][1]) : 0)), total = lengths.reduce((a, b) => a + b, 0);
/** Metres along its way after so many seconds of the round. It gathers speed and slows down again by the quay. */
export function ferryAt(clock: number): number {
  const t = clock % (TIMES.in + TIMES.out * 2 + TIMES.wait), ease = (u: number): number => total * (u * u * (1.6 - 0.6 * u));
  if (t < TIMES.in) return 0;
  if (t < TIMES.in + TIMES.out) return ease((t - TIMES.in) / TIMES.out);
  if (t < TIMES.in + TIMES.out + TIMES.wait) return total;
  return ease(1 - (t - TIMES.in - TIMES.out - TIMES.wait) / TIMES.out);
}
/** Where that is, and the way out from there, bent softly at the corners. */
export function wayAt(d: number): { x: number; z: number; dx: number; dz: number } {
  const at = (q: number): Spot => { let i = 1; while (i < WAY.length - 1 && q > lengths[i]) q -= lengths[i++]; const u = Math.min(1, Math.max(0, q / lengths[i])); return [WAY[i - 1][0] + (WAY[i][0] - WAY[i - 1][0]) * u, WAY[i - 1][1] + (WAY[i][1] - WAY[i - 1][1]) * u]; };
  if (d <= 0) return { x: FERRY.x, z: FERRY.z, dx: FERRY.dx, dz: FERRY.dz };
  const r = Math.min(28, d, total - d), mid = at(d), a = at(d - r), b = at(d + r), x = (a[0] + b[0] + mid[0] * 2) / 4, z = (a[1] + b[1] + mid[1] * 2) / 4;
  if (r < 1) return { x, z, dx: FERRY.dx, dz: FERRY.dz };
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x, z, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l };
}

/** All that floats in Pipervika, each moving in its own time. */
export class Boats {
  readonly group = new THREE.Group();
  /** What the ropes are made fast to, for quayside.ts to draw. */
  readonly bollards: Bollard[] = [];
  private readonly big: Afloat[] = [];
  private readonly small: { mesh: THREE.InstancedMesh; berths: Berth<Small>[]; roll: readonly [number, number]; near: THREE.BufferGeometry; far: THREE.BufferGeometry }[] = [];
  private readonly ropes: THREE.LineSegments[] = [];
  private ferry?: Afloat & { moored: THREE.LineSegments };
  private readonly wood = paint({ roughness: 0.5 });
  private readonly wire = new THREE.LineBasicMaterial({ color: '#3a332b' });
  private readonly rope = new THREE.LineBasicMaterial({ color: '#8f8672' });
  private clock = 20;

  *build(): Generator<void> {
    const made = new Map<Big, { body: THREE.BufferGeometry; lines: THREE.BufferGeometry; model: Model }>(), all = new Lines();
    for (const [i, b] of BERTHS.entries()) {
      let m = made.get(b.kind);
      if (!m) { const model = MAKE[b.kind](); yield; made.set(b.kind, m = { model, body: model.shape.geometry(), lines: model.lines.geometry() }); yield; }
      const g = new THREE.Group(), body = new THREE.Mesh(m.body, this.wood), lines = new THREE.LineSegments(m.lines, this.wire);
      body.castShadow = body.receiveShadow = true; g.add(body, lines); g.name = b.kind;
      const boat: Afloat = { berth: b, group: g, lines, roll: m.model.roll, phase: i * 1.7, turn: Math.atan2(-b.dx, -b.dz) };
      g.position.set(b.x, SEA, b.z); g.rotation.y = boat.turn; this.group.add(g); this.big.push(boat);
      const own = b === FERRY ? new Lines() : all; this.moor(b, m.model, own);
      if (b === FERRY) { const moored = new THREE.LineSegments(own.geometry(), this.rope); this.group.add(moored); this.ferry = Object.assign(boat, { moored }); }
      yield;
    }
    const berths = yield* berthing();
    yield;
    for (const kind of Object.keys(SMALL) as Small[]) {
      const list = berths.filter((b) => b.kind === kind), model = SMALL[kind](), near = model.shape.geometry(); yield;
      const far = SMALL[kind](true).shape.geometry(), mesh = new THREE.InstancedMesh(near, this.wood, list.length);
      list.forEach((b, i) => { mesh.setColorAt(i, DYES[b.dye ?? 0]); this.tie(b, all); });
      mesh.receiveShadow = true; mesh.name = kind; // their shadows would fall on water
      this.small.push({ mesh, berths: list, roll: model.roll, near, far }); this.group.add(mesh); this.rock(this.small[this.small.length - 1]); mesh.computeBoundingSphere();
      yield;
    }
    const ropes = new THREE.LineSegments(all.geometry(), this.rope); this.ropes.push(ropes); this.group.add(ropes);
  }

  /** Ropes from bow and stern out to the quay, each leading a little fore or aft. */
  private moor(b: Berth, m: Model, out: Lines): void {
    const rx = -b.dz * b.quay, rz = b.dx * b.quay;
    m.cleats.forEach((c, i) => {
      const x = b.x - b.dx * c[2] + rx * c[0], z = b.z - b.dz * c[2] + rz * c[0], lead = [3.4, -3, 3, -3.4][i] ?? 0;
      for (let d = 0.2; d < 9; d += 0.2) {
        const px = x + rx * d + b.dx * lead, pz = z + rz * d + b.dz * lead;
        if (!dry(px, pz)) continue;
        const qx = px + rx * 0.45, qz = pz + rz * 0.45; if (!dry(qx, qz)) break;
        const y = harbour(qx, qz, 2.2); this.bollards.push({ x: qx, y, z: qz }); out.slack([x, SEA + c[1], z], [qx, y + 0.42, qz], 0.25); break;
      }
    });
  }
  private tie(b: Berth<Small>, out: Lines): void {
    const [len, beam] = SIZE[b.kind], k = b.k ?? 1, rx = -b.dz * b.quay, rz = b.dx * b.quay, at = (a: number, o: number): Spot => [b.x + b.dx * a * k + rx * o * k, b.z + b.dz * a * k + rz * o * k];
    for (const [a, o, lead] of [[len * 0.44, beam * 0.12, 0.8], [-len * 0.4, beam * 0.36, 0.3]]) {
      const p = at(a, o); let q: Spot | undefined;
      for (let d = 0.1; d < 2.6 && !q; d += 0.15) for (const [ux, uz] of [[rx, rz], [b.dx, b.dz]]) { const s: Spot = [p[0] + ux * d + b.dx * lead * 0.3, p[1] + uz * d + b.dz * lead * 0.3]; if (dry(...s)) { q = s; break; } }
      if (q) out.slack([p[0], SEA + 0.95 * k, p[1]], [q[0], harbour(q[0], q[1], 1) + 0.06, q[1]], 0.12, 3);
    }
  }

  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(0, 0, 0, 'YXZ'); private readonly p = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  private rock({ mesh, berths, roll }: { mesh: THREE.InstancedMesh; berths: Berth<Small>[]; roll: readonly [number, number] }): void {
    berths.forEach((b, i) => {
      const f = i * 2.39, w = (2 * Math.PI) / (roll[0] * (0.9 + (i % 5) * 0.05)), k = b.k ?? 1;
      this.e.set(Math.sin(this.clock * w * 0.71 + f * 1.3) * roll[1] * 0.3, Math.atan2(-b.dx, -b.dz), Math.sin(this.clock * w + f) * roll[1]);
      mesh.setMatrixAt(i, this.m.compose(this.p.set(b.x, SEA + Math.sin(this.clock * 1.1 + f) * 0.025, b.z), this.q.setFromEuler(this.e), this.s.set(k, k, k)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  update(camera: THREE.Vector3, dt: number): void {
    this.clock += dt;
    if (this.ferry) {
      const d = ferryAt(this.clock), w = wayAt(d), { group, moored } = this.ferry;
      group.position.x = w.x; group.position.z = w.z; this.ferry.turn = Math.atan2(-w.dx, -w.dz); moored.visible = d === 0;
      group.visible = camera.distanceToSquared(group.position) < 1.2e6;
    }
    for (const b of this.big) {
      const a = this.clock * ((2 * Math.PI) / b.roll[0]) + b.phase, near = camera.distanceToSquared(b.group.position) < 420 * 420;
      b.lines.visible = near; if (near) { b.group.rotation.set(Math.sin(a * 0.63) * b.roll[1] * 0.25, b.turn, Math.sin(a) * b.roll[1], 'YXZ'); b.group.position.y = SEA + Math.sin(a * 0.8) * 0.03; } else b.group.rotation.y = b.turn;
    }
    const away = Math.hypot(camera.x + 150, camera.z - 1180); // from the middle of the marina
    for (const s of this.small) { s.mesh.geometry = away < 230 ? s.near : s.far; if (away < 320) this.rock(s); }
  }
}
