import * as THREE from 'three';
import { around } from '../lean';
import { moving } from '../shade/lamps';
import { underAll } from '../shade/under';
import { streetHeight } from './decks';
import { bottom, support } from './land';
import { walks } from './sidewalks/walks';
import { Rails } from '../ride/physics';
import { shut } from './crossings';
import type { NetworkData } from '../map';
import { Herd, seat, sit, stand } from '../ride/model';
import { DOCKS, PITCH, type Stands } from '../ride/stands';
import { CARS, Drivers, PARKED, ROLLING, small, type Mover, type Spot, type Street, type Thing, type TramView, type VanView, type Wreck } from './traffic/drivers';
import { car, parachute, van } from './traffic/models';

const PAINTS = ['#e9ebea', '#e9ebea', '#16181a', '#16181a', '#6f777c', '#a9b0b3', '#23426b', '#8f1d1d', '#2f4a3c', '#c9c2b0'].map((c) => new THREE.Color(c));
const RENTAL = ['#ff5a4a', '#28c7a0', '#2d6bff', '#f2d21f'].map((c) => new THREE.Color(c));
/** City bikes are all alike, the others are not. */
const CITY = new THREE.Color('#2f8f7c'), FRAMES = ['#23262b', '#b8433a', '#34506b', '#e9e6dc', '#7d8f5c', '#d9a52e', '#6d7a86', '#5a2f4c'].map((c) => new THREE.Color(c));
const FLAME = ['#fff6c8', '#ffd23a', '#ff8a1c', '#d8380e', '#3a2f2b'].map((c) => new THREE.Color(c)), SMOKE = ['#2a2727', '#4a4747', '#77787a'].map((c) => new THREE.Color(c));
const TRAM_BLUE = new THREE.Color('#2b7fc4');
const MOST = 1600;
interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; kind: 'flash' | 'fire' | 'smoke' | 'bit'; color?: THREE.Color }
interface City { height(x: number, z: number): number | undefined; streets(x: number, z: number): readonly Street[]; bikes?(x: number, z: number): Stands | undefined }

const COATS = ['#c8372d', '#2f6f9f', '#e0b03a', '#3f7a52', '#20242b', '#8a4f8f', '#d8d4ca'].map((c) => new THREE.Color(c));
/** The number that gives the dark one of these: the driver of a tram gets out in front, with three passengers from every section. */
const DRIVER = 4.5 / 7 / 7;

/** Cars and electric scooters. They come off worst, but whoever was riding lands on their feet. */
export class Traffic {
  readonly group = new THREE.Group();
  /** How loud a crash or an explosion is where the camera is, 0 to 1. */
  onSound: (what: 'crash' | 'boom', level: number) => void = () => {};
  readonly drivers: Drivers;
  private readonly meshes: Record<'car' | 'van', THREE.InstancedMesh[]>;
  private readonly herds = { scooter: new Herd('scooter', ROLLING + PARKED + 40), bike: new Herd('bike', 240), rider: new Herd('rider', ROLLING + 40), rack: new Herd('rack', 12, [DOCKS, PITCH]) };
  /** The player under a parachute: with their own eyes they see only that, from outside themselves, too. */
  flyer?: { x: number; y: number; z: number; yaw: number; age: number; seen: boolean };
  private readonly chutes: THREE.InstancedMesh;
  private readonly fx: THREE.InstancedMesh;
  private readonly puffs: Puff[] = [];
  private readonly ear = new THREE.Vector3();

  constructor(net: NetworkData, city: City) {
    const tracks: Spot[] = [], platforms = new Set<string>();
    for (const e of net.edges) {
      if (e.depot || e.tunnel || e.bridge) continue;
      const step = Math.max(1, Math.round(20 / (e.length / (e.y.length - 1))));
      for (let i = step; i < e.y.length - 1; i += step) tracks.push({ x: e.p[i * 2], y: e.y[i], z: e.p[i * 2 + 1] });
    }
    const cell = (x: number, z: number) => `${Math.round(x)}_${Math.round(z)}`;
    for (const s of net.stops) {
      const e = net.edges[s.edge], n = e.y.length - 1;
      for (let d = s.from - 3; d <= s.to + 3; d++) {
        const i = Math.max(0, Math.min(n - 1, Math.floor((d / e.length) * n))) * 2, f = (d / e.length) * n - i / 2, ux = e.p[i + 2] - e.p[i], uz = e.p[i + 3] - e.p[i + 1], l = Math.hypot(ux, uz) || 1, k = s.side * s.dir;
        // From just outside the tram to half a car beyond a narrow platform.
        for (let o = 1.5; o <= 4.5; o += 0.5) platforms.add(cell(e.p[i] + ux * f - (uz / l) * o * k, e.p[i + 1] + uz * f + (ux / l) * o * k));
      }
    }
    const rails = new Rails(net);
    this.drivers = new Drivers({ rails: (x, z) => rails.away(x, z), streets: (x, z) => city.streets(x, z), height: (x, z, y) => { const land = city.height(x, z), h = land === undefined || y === undefined ? land : support(x, y, z, land); return h === undefined ? undefined : h === land ? h + walks.rise(x, z) : h; }, bridge: (x, z, dx, dz, low) => (low ? bottom(x, z) : streetHeight(x, z, dx, dz)), blocked: (x, z) => platforms.has(cell(x, z)), bikes: city.bikes && ((x, z) => city.bikes!(x, z)), barriers: shut, tracks });
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 }), trim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    const make = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, shadow = true) => {
      const m = new THREE.InstancedMesh(geo, mat, n); if (shadow) around(m, 6); // smoke and fire are of any size
      m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = shadow;
      this.group.add(m);
      return m;
    };
    const a = car(), b = van(), most = CARS + 20;
    this.meshes = { car: [make(a.paint, paint, most), make(a.trim, trim, most)], van: [make(b.paint, paint, most), make(b.trim, trim, most)] };
    underAll(this.meshes.car[0], 1.7, 4.1, 0.5); underAll(this.meshes.van[0], 1.9, 5, 0.5);
    for (const h of Object.values(this.herds)) this.group.add(h.mesh);
    this.chutes = make(parachute(), paint, 20);
    this.fx = make(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), MOST, false);
    for (const m of [...Object.values(this.meshes).map((l) => l[0]), this.chutes, this.fx]) m.setColorAt(0, white); // makes room for colours before the first draw
    this.drivers.onCrash = (w) => { this.onSound('crash', this.level(w)); this.sparks(w); };
    this.drivers.onExplode = (w) => { this.onSound('boom', this.level(w) * (small(w.kind) ? 0.6 : 1)); this.explode(w); };
  }

  /** Somebody on foot, for cars to stop for. */
  set walker(at: { x: number; y: number; z: number } | undefined) { this.drivers.walker = at; }

  /** Call every frame with the time that has passed, 0 while paused. `van` is the fagleder's, when that is what is driven. */
  update(camera: THREE.Vector3, tram: TramView, dt: number, van?: VanView, others?: readonly TramView[]): void {
    this.ear.copy(camera);
    if (dt > 0) { this.drivers.step(dt, camera, tram, van, others); this.blow(dt); }
    const count = { car: 0, van: 0 }, { movers, parked, wrecks } = this.drivers, { herds } = this;
    for (const h of Object.values(herds)) h.begin();
    const put = (o: Thing, lift: number) => {
      if (o.wet) o.wet = Math.max(0, o.wet - dt / 25); // it dries
      if (o.kind === 'scooter' || o.kind === 'bike') return this.light(o, lift, (o as Partial<Mover>).rolled === undefined ? undefined : (o as Mover));
      const list = this.meshes[o.kind], i = count[o.kind];
      if (i >= list[0].instanceMatrix.count) return;
      count[o.kind]++;
      at.makeRotationFromEuler(turn.set(o.pitch, o.yaw, o.roll, 'YXZ')).setPosition(o.x, o.y + lift, o.z);
      if (lift) at.multiply(down.makeTranslation(0, -lift, 0)); // tumbles about its middle
      for (const m of list) m.setMatrixAt(i, at);
      list[0].setColorAt(i, o.wet ? mixed.copy(colorOf(o)).multiplyScalar(1 - 0.45 * o.wet) : colorOf(o));
    };
    for (const o of movers) { put(o, 0); if (moving.dark) { const dx = -Math.sin(o.yaw), dz = -Math.cos(o.yaw); if (small(o.kind)) moving.bike(o.x, o.y, o.z, dx, dz); else moving.car(o.x, o.y, o.z, dx, dz, o.kind === 'van' ? 5.2 : 4.2, 0.68); } }
    for (const o of parked) put(o, 0);
    for (const o of wrecks) put(o, o.rests ? 0 : small(o.kind) ? 0.5 : 0.7);
    for (const r of this.drivers.racks) if (!this.faint(r)) herds.rack.add(at.makeRotationY(Math.atan2(-r.dz, r.dx)).setPosition(r.x, r.y, r.z), NONE, WHITE);
    this.crowd();
    for (const h of Object.values(herds)) h.end();
    for (const kind of ['car', 'van'] as const) for (const m of this.meshes[kind]) { m.count = count[kind]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  /** Too far off to be told from a bollard, and not worth its triangles. */
  private faint(o: { x: number; z: number }): boolean { return Math.hypot(o.x - this.ear.x, o.z - this.ear.z) > 130; }
  /** A bicycle or a scooter, with whoever rides it. */
  private light(o: Thing, lift: number, m?: Mover): void {
    if (this.faint(o)) return;
    at.makeRotationFromEuler(turn.set(o.pitch, o.yaw, o.roll, 'YXZ')).setPosition(o.x, o.y + lift, o.z);
    if (lift) at.multiply(down.makeTranslation(0, -lift, 0));
    const make = o.kind as 'scooter' | 'bike', rolled = m?.rolled ?? o.color * 40, tint = make === 'bike' ? (o.city ? CITY : pick(FRAMES, (o.color * 5) % 1)) : colorOf(o), crank = m ? rolled * 0.95 : o.color * 6;
    POSE[0] = m ? m.steer : lift || Math.abs(o.roll) > 1 ? 0.5 : o.city ? 0 : (o.color - 0.5) * 0.7; POSE[1] = (rolled / (make === 'bike' ? 0.34 : 0.12)) % 6.28318; POSE[2] = crank % 6.28318; POSE[3] = o.city ? 1 : 0;
    this.herds[make].add(at, POSE, (o.wet ? mixed.copy(tint).multiplyScalar(1 - 0.45 * o.wet) : tint).toArray(TINT));
    if (!m) return;
    sit(SEAT, { make, steer: m.steer, crank, still: m.v < 0.3 ? 1 : 0, hard: Math.min(1, m.v / 8) * 0.5 });
    this.herds.rider.add(at, SEAT.hip, SEAT.feet, SEAT.left, SEAT.right, pick(COATS, (m.color * 7) % 1).toArray(TINT));
  }

  /** The paint of a bicycle or a scooter. */
  tint(o: Thing): number[] { return (o.kind === 'bike' ? (o.city ? CITY : pick(FRAMES, (o.color * 5) % 1)) : colorOf(o)).toArray(PAINTED); }

  /** Those on their way down, or back on their feet. */
  private crowd(): void {
    const { riders } = this.drivers, { flyer } = this;
    let up = 0;
    if (flyer) { // the one at the keys
      const open = Math.min(1, Math.max(0, (flyer.age - 0.6) * 3));
      at.makeRotationFromEuler(turn.set(0, flyer.yaw, open * Math.sin(flyer.age * 2.5) * 0.1, 'YXZ')).setPosition(flyer.x, flyer.y, flyer.z);
      if (flyer.seen) { stand(SEAT, open); this.herds.rider.add(at, SEAT.hip, SEAT.feet, SEAT.left, SEAT.right, UNIFORM); }
      if (open) { this.chutes.setMatrixAt(up, at.scale(stretch.setScalar(0.3 + open * 0.7))); this.chutes.setColorAt(up++, RENTAL[2]); }
    }
    const put = (color: number, hanging: number) => { stand(SEAT, hanging); this.herds.rider.add(at, SEAT.hip, SEAT.feet, SEAT.left, SEAT.right, pick(COATS, (color * 7) % 1).toArray(TINT)); };
    for (const r of riders) {
      const open = r.landed ? 0 : Math.min(1, Math.max(0, (r.age - 0.6) * 3));
      at.makeRotationFromEuler(turn.set(open || r.landed ? 0 : r.age * 9, r.yaw, open * Math.sin(r.age * 2.5) * 0.15, 'YXZ')).setPosition(r.x, r.y, r.z);
      put(r.color, open);
      if (open && up < 20) { this.chutes.setMatrixAt(up, at.scale(stretch.setScalar(0.3 + open * 0.7))); this.chutes.setColorAt(up++, pick(RENTAL, r.color)); }
    }
    this.chutes.count = up; this.chutes.visible = up > 0;
    if (up) this.chutes.instanceMatrix.needsUpdate = this.chutes.instanceColor!.needsUpdate = true;
  }

  /** A shot: sparks where it meets a vehicle, dust where it meets `wall` metres of nothing and then a house or the ground. */
  shoot(from: THREE.Vector3, dir: THREE.Vector3, wall: number): void {
    const { far, hit } = this.drivers.shoot(from, dir, wall), x = from.x + dir.x * (far - 0.1), y = from.y + dir.y * (far - 0.1), z = from.z + dir.z * (far - 0.1);
    for (let i = 0; i < (hit ? 12 : 7); i++) this.puff({ x, y, z, vx: spread(2.5) - dir.x * 2, vy: Math.random() * 3, vz: spread(2.5) - dir.z * 2, age: 0, life: hit ? 0.4 : 0.5, size: hit ? 0.035 : 0.05, kind: 'bit', color: hit ? FLAME[1] : SMOKE[2] });
    if (hit) this.onSound('crash', 0.35 / (1 + far / 30));
  }

  private level(w: { x: number; y: number; z: number }): number { return 1 / (1 + Math.hypot(w.x - this.ear.x, w.y - this.ear.y, w.z - this.ear.z) / 30); }

  private puff(p: Puff): void { if (this.puffs.length < MOST) this.puffs.push(p); }
  private sparks({ x, y, z, vx, vz }: Wreck): void {
    for (let i = 0; i < 10; i++) this.puff({ x, y: y + 0.5, z, vx: vx * 0.7 + spread(5), vy: Math.random() * 5, vz: vz * 0.7 + spread(5), age: 0, life: 0.5, size: 0.05, kind: 'bit', color: FLAME[1] });
  }
  private explode(w: Wreck): void { this.blast({ ...w, y: w.y + 0.6 }, small(w.kind) ? 0.45 : w.kind === 'van' ? 1.2 : 1, colorOf(w)); }
  /** Something as big as a tram goes up: at once where it was hit, with everybody on board out by parachute. */
  disaster(at: readonly { x: number; y: number; z: number }[], hit: { x: number; y: number; z: number; vx: number; vz: number }): void {
    this.onSound('boom', 1);
    this.blast({ ...hit, y: hit.y + 2 }, 4.5);
    for (const [n, { x, y, z }] of at.entries()) {
      this.blast({ x, y: y + 1.5, z, vx: 0, vz: 0 }, 2);
      for (let i = n ? 1 : 0; i < 4; i++) this.drivers.riders.push({ x: x + spread(1), y: y + 2.5, z: z + spread(1), yaw: Math.random() * 6, color: i ? Math.random() : DRIVER, vx: spread(7), vz: spread(7), vy: 11 + Math.random() * 5, age: 0, landed: false });
    }
  }
  /** One more piece of it. */
  burst(p: { x: number; y: number; z: number; vx: number; vz: number }): void { this.onSound('boom', this.level(p)); this.blast({ ...p, y: p.y + 1.5 }, 2.8); }
  private blast({ x, y, z, vx, vz }: { x: number; y: number; z: number; vx: number; vz: number }, k: number, color = TRAM_BLUE): void {
    this.puff({ x, y, z, vx: 0, vy: 0, vz: 0, age: 0, life: 0.13, size: 3.4 * k, kind: 'flash' });
    for (let i = 0; i < 18 * Math.max(1, k * 0.7); i++) this.puff({ x: x + spread(k), y: y + spread(k), z: z + spread(k), vx: vx * 0.3 + spread(7 * k), vy: 1 + Math.random() * 6 * k, vz: vz * 0.3 + spread(7 * k), age: -Math.random() * 0.08, life: 0.5 + Math.random() * 0.5, size: (0.8 + Math.random() * 1.1) * Math.min(k, 1 + k * 0.25), kind: 'fire' });
    // A big one makes more smoke, not bigger clouds, and gets it up out of the way: nobody should drive blind.
    const n = Math.sqrt(Math.max(1, k)), wide = Math.min(1.25, k);
    for (let i = 0; i < 12 * n; i++) this.puff({ x: x + spread(1.4 * k), y: y + Math.random() * k, z: z + spread(1.4 * k), vx: vx * 0.12 + spread(1.6 * n), vy: (1.8 + Math.random() * 2.4) * n ** 2, vz: vz * 0.12 + spread(1.6 * n), age: -0.15 - Math.random() * 0.4, life: (1.8 + Math.random() * 1.4) / n, size: (0.9 + Math.random()) * wide, kind: 'smoke' });
    for (let i = 0; i < 16; i++) this.puff({ x, y, z, vx: vx * 0.5 + spread(11), vy: 3 + Math.random() * 9, vz: vz * 0.5 + spread(11), age: 0, life: 1.6 + Math.random() * 0.8, size: (0.08 + Math.random() * 0.2) * k, kind: 'bit', color: i % 3 ? color : SMOKE[0] });
  }

  private blow(dt: number): void {
    let n = 0;
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.life) { this.puffs.splice(i, 1); continue; }
      if (p.age < 0) continue;
      const drag = Math.exp(-dt * (p.kind === 'bit' ? 0.3 : 2.2));
      p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - (p.kind === 'bit' ? 9.8 * dt : 0);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const f = p.age / p.life, size = p.size * (p.kind === 'bit' ? 1 - f * 0.5 : p.kind === 'flash' ? 0.6 + f * 0.6 : p.kind === 'fire' ? Math.min(1, f * 5) * (1 - f ** 3) : Math.min(1, f * 4) * (1 + f) * (1 - f ** 4));
      at.makeRotationFromEuler(turn.set(p.size * 40 + p.age * (p.kind === 'bit' ? 9 : 0.6), p.size * 70, 0, 'YXZ')).scale(stretch.set(size, size * (p.kind === 'bit' ? 0.35 : 1), size)).setPosition(p.x, p.y, p.z);
      this.fx.setMatrixAt(n, at);
      this.fx.setColorAt(n++, p.color ?? (p.kind === 'flash' ? FLAME[0] : blend(p.kind === 'fire' ? FLAME : SMOKE, f)));
    }
    this.fx.count = n; this.fx.visible = n > 0;
    if (n) this.fx.instanceMatrix.needsUpdate = this.fx.instanceColor!.needsUpdate = true;
  }
}

const at = new THREE.Matrix4(), down = new THREE.Matrix4(), turn = new THREE.Euler(), stretch = new THREE.Vector3(), white = new THREE.Color('#ffffff'), mixed = new THREE.Color();
const PAINTED = [1, 1, 1], POSE = [0, 0, 0, 0], TINT = [1, 1, 1], WHITE = [1, 1, 1], NONE = [0, 0, 0, 0], SEAT = seat();
/** The player's jacket, as the sleeves before their own eyes. */
export const UNIFORM: readonly number[] = new THREE.Color('#1f2531').toArray();
const spread = (v: number) => (Math.random() - 0.5) * 2 * v;
const pick = (list: THREE.Color[], v: number) => list[Math.min(list.length - 1, Math.floor(v * list.length))];
const colorOf = (o: Thing) => (o.kind === 'scooter' ? pick(RENTAL, o.color) : o.kind === 'van' && o.color < 0.7 ? PAINTS[0] : pick(PAINTS, o.color));
function blend(list: THREE.Color[], f: number): THREE.Color {
  const v = f * (list.length - 1), i = Math.min(list.length - 2, Math.floor(v));
  return mixed.copy(list[i]).lerp(list[i + 1], v - i);
}
