/** Draws the people in a tram, one draw call for all of them. Where they sit and walk is worked out in riders/plan.ts. */
import * as THREE from 'three';
import { aboard as lit } from '../shade/cabin';
import { underAll } from '../shade/under';
import { STOP_MARGIN, type Service } from '../sim/service';
import type { Weather } from '../sim/tram';
import { METRO } from '../world/stops/layout';
import { crowds } from '../world/stops/manners';
import { dress, FIELDS, LOOK, wardrobe } from '../world/stops/people';
import { CUSHION, RAIL, SL18, type Plan } from './plan';
import { Cabin, OUTSIDE, waysOf, type Rider, type Ways } from './riders/plan';

/** Somebody who has got off, as they stand outside the door. */
export interface Alighted { looks: Float32Array; tall: number; x: number; y: number; z: number; yaw: number }
/** How bright the daylight makes people, next to the light in the tram. */
const DAY: Record<Weather, number> = { clear: 1.05, rain: 0.62, snow: 0.78 };
/** Height of a platform above the rail, and how near and slow the tram is when those who get off here get up. */
const STEP = 0.21, NEAR = 45, SLOW = 9.5, UP = 20;
const FAR = 150;

export class Riders {
  readonly mesh: THREE.InstancedMesh;
  readonly cabin: Cabin;
  /** Those who got off since somebody last took them over. */
  readonly off: Alighted[] = [];
  private readonly ways: Ways;
  private readonly looks: Float32Array;
  private readonly tall: Float32Array;
  private readonly fields: THREE.InstancedBufferAttribute[];
  private readonly pose: THREE.InstancedBufferAttribute;
  private readonly glow: THREE.InstancedBufferAttribute;
  private readonly matrices: Float32Array;
  /** In the order they are drawn: those in the first section last, as they are out of sight from the cab. */
  private readonly order: Rider[] = [];
  private back = 0;
  private hideFront = false;
  private weather: Weather = 'clear';
  private service?: Service;
  private readonly seen = { on: 0, off: 0 };
  private readonly ends = [new THREE.Vector3(Infinity), new THREE.Vector3(Infinity)];
  private born = 0;
  private under?: THREE.Object3D;
  /** At the metro's high platforms, as high as the floor: no steps down in the doorways, and only a little drop out. */
  private high = false;

  constructor(private readonly sections: readonly THREE.Object3D[], private readonly random: () => number = Math.random, private readonly plan: Plan = SL18) {
    const { crowd: size } = this.ways = waysOf(plan);
    this.looks = new Float32Array(size * LOOK); this.tall = new Float32Array(size);
    this.cabin = new Cabin(random, this.ways);
    this.cabin.onNew = (r) => { this.tall[r.slot] = dress(true, Math.floor(this.random() * 1e6) + this.born++, this.weather, this.looks, r.slot * LOOK); };
    this.cabin.onOff = (r) => {
      this.at(r.x, r.z, P);
      this.off.push({ looks: this.looks.slice(r.slot * LOOK, (r.slot + 1) * LOOK), tall: this.tall[r.slot], x: P.x, y: P.y, z: P.z, yaw: r.yaw + sections[this.nearest(r.z)].rotation.y });
    };
    const { geometry: src, aboard } = wardrobe(), g = new THREE.BufferGeometry();
    g.setIndex(src.index); g.setDrawRange(0, src.drawRange.count);
    for (const n of ['position', 'normal', 'part']) g.setAttribute(n, src.attributes[n]);
    const add = (name: string, k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(size * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.fields = FIELDS.map(([n, k]) => add(n, k));
    this.pose = add('iPose', 4); this.glow = add('iGlow', 1);
    this.mesh = new THREE.InstancedMesh(g, (material ??= lit(aboard)), size);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.max(21, plan.length / 2 + 4)); // round the middle: six cars are 109 m
    this.mesh.count = 0; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false;
    crowds.add(this.mesh);
    this.matrices = this.mesh.instanceMatrix.array as Float32Array;
  }

  /**
   * One frame on board the tram being driven. `gap` is how far open the doors on `side` are. From the cab nothing of this
   * can be seen but for the mirrors, so there, and out of the corner of the eye, the number of people can be put right.
   * `side` is as seen from the nose; `turned` when the tram goes backwards, so that a platform's side is the other way round.
   */
  ride(service: Service, dt: number, gap: number, side: number, camera: THREE.Camera, cab: boolean, turned = false, gaps?: readonly number[]): void {
    const { cabin, seen } = this, { tram, flow } = service, a = this.sections[0].position, b = this.sections[this.sections.length - 1].position, [was0, was4] = this.ends;
    if (service !== this.service) this.board(service);
    else if (a.distanceToSquared(was0) > 144) {
      if (a.distanceToSquared(was4) < 9 && b.distanceToSquared(was0) < 9) cabin.turn(); else { cabin.jump(); cabin.settle(tram.passengers); }
    }
    was0.copy(a); was4.copy(b);
    const on = flow.on - seen.on, off = flow.off - seen.off, stop = service.loose ? undefined : service.current, shut = !tram.doorsOpen && gap === 0;
    seen.on = flow.on; seen.off = flow.off;
    if (stop) this.high = !!service.network.data.edges[stop.site.edge]?.third;
    cabin.side = shut && stop ? (turned ? -stop.site.side : stop.site.side) : side;
    if (on > 0 || off > 0) cabin.exchange(Math.max(0, on), tram.passengers);
    else if (on < 0) cabin.shut(-on);
    else if (shut) {
      cabin.due = 0;
      const near = stop && service.toStop < NEAR && service.toStop > -STOP_MARGIN && tram.v < SLOW;
      cabin.ready(near ? Math.min(UP, service.gettingOff) : 0);
      this.look(camera);
      cabin.settle(tram.passengers, cab || EYE.distanceToSquared(a) > FAR * FAR ? undefined : this.sees);
    }
    cabin.step(dt, gap, cab ? undefined : this.me(camera), gaps);
    for (let i = 0; i < this.ways.doors.length; i++) if (cabin.using(i)) this.hold(i); // a door switch opens the doors they make for
    this.hideFront = cab;
    this.under ??= underAll(this.mesh, 0.26, 0.3, 0.22); // the shade at their feet, for the one who is in here with them
    this.draw();
  }
  /** Another tram: some of its passengers sit in it and stay there. */
  sit(service: Service): void {
    const count = Math.min(this.ways.seated, service.tram.passengers);
    if (service !== this.service) { this.service = service; this.weather = service.tram.weather; this.cabin.clear(); }
    this.cabin.settle(count);
    this.draw();
  }
  hide(): void { this.mesh.visible = false; }
  /** The mirrors see the first section too. */
  whole(on: boolean): void { this.mesh.count = this.hideFront && !on ? this.back : this.order.length; }

  /** A new drive: everybody is in their place, but for some of those who are getting on here. */
  private board(service: Service): void {
    const { cabin } = this, { tram, flow, boarding } = service;
    this.service = service; this.weather = tram.weather;
    Object.assign(this.seen, flow);
    cabin.clear(); this.off.length = 0;
    const due = tram.doorsOpen ? Math.ceil(Math.min(flow.on, Math.ceil(boarding / 0.5)) / 2) : 0;
    cabin.fill(tram.passengers - due);
    cabin.due = due;
  }

  // --- for the people on the platform ---

  get due(): number { return this.cabin.due; }
  get passable(): boolean { return this.cabin.passable(); }
  busy(door: number): boolean { return this.cabin.busy(door); }
  /** Whether this door is open far enough to go through. */
  open(door: number): boolean { return this.cabin.passable(door); }
  /** With a door switch in the middle, whether somebody has asked for this door (sim/doors.ts). Otherwise all open. */
  called(door: number): boolean { const sw = this.service?.tram.doorSwitch; return !sw || sw.mode !== 'asked' || sw.calls[door] > 0; }
  /** Somebody waits at a door, or goes through it: it opens, or stays open, while the doors are released. */
  hold(door: number): void { const tram = this.service?.tram; if (tram?.doorsOpen) tram.doorSwitch?.hold(door); }
  /** Where one stands outside a door, in the world; `way` is the side of its middle. */
  outside(door: number, way: number, out: THREE.Vector3): THREE.Vector3 { const p = this.ways.doorstep(door, this.cabin.side, way); return this.at(p.x, p.z, out); }
  /** Takes somebody over who stands outside an open door. Says whether there was room. */
  enter(door: number, way: number, who: { looks: Float32Array; tall: Float32Array }, i: number, at: { x: number; y: number; z: number; yaw: number }): boolean {
    const p = this.ways.doorstep(door, this.cabin.side, way), s = this.nearest(p.z), o = this.sections[s];
    P.set(at.x, at.y, at.z).applyMatrix4(INV.copy(o.matrix).invert());
    const r = this.cabin.enter(door, way, P.x, P.z + this.plan.sections[s].centre, at.yaw - o.rotation.y);
    if (!r) return false;
    this.looks.set(who.looks.subarray(i * LOOK, (i + 1) * LOOK), r.slot * LOOK);
    this.tall[r.slot] = who.tall[i];
    return true;
  }

  // --- where they are ---

  private nearest(z: number): number { const { sections } = this.plan; let i = 0; while (i < sections.length - 1 && z > (sections[i].to + sections[i + 1].from) / 2) i++; return i; }
  /** The section somebody is in, as `S`, `E`; in the bellows half one, half the other, as the floor there is. */
  private frame(z: number): void {
    const s = this.nearest(z), { sections } = this.plan, q = sections[s], past = z > q.to ? 1 : z < q.from ? -1 : 0, o = sections[s + past];
    ZA = z - q.centre; E.set(this.sections[s].matrix.elements);
    if (!past || !o) return;
    const gap = past > 0 ? [q.to, o.from] : [q.from, o.to], t = (z - gap[0]) / (gap[1] - gap[0]), f = this.sections[s + past].matrix.elements, zb = z - o.centre;
    for (let i = 12; i < 15; i++) E[i] = (E[i] + E[i - 4] * ZA) * (1 - t) + (f[i] + f[i - 4] * zb) * t;
    for (let i = 0; i < 11; i++) E[i] = E[i] * (1 - t) + f[i] * t;
    ZA = 0;
  }
  /** One steps down on the way out, from the floor to a platform: on the metro from the level floor, just outside the car. */
  private height(x: number, z: number): number {
    const { plan } = this, a = Math.abs(x);
    if (this.high) { const y = plan.floor(0, z), t = Math.min(1, Math.max(0, (a - plan.half) / (OUTSIDE - plan.half))); return y + (METRO.rise - RAIL - y) * t; }
    const y = plan.floor(x, z), t = Math.min(1, Math.max(0, (a - 1.28) / 0.3));
    return y + (STEP - y) * t;
  }
  private at(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    this.frame(z);
    const y = this.height(x, z);
    return out.set(E[0] * x + E[4] * y + E[8] * ZA + E[12], E[1] * x + E[5] * y + E[9] * ZA + E[13], E[2] * x + E[6] * y + E[10] * ZA + E[14]);
  }
  private look(camera: THREE.Camera): void { const e = camera.matrixWorld.elements; EYE.set(e[12], e[13], e[14]); LOOKING.set(-e[8], -e[9], -e[10]); }
  private readonly sees = (p: { x: number; z: number }): boolean => { this.at(p.x, p.z, P); P.y += 1; P.sub(EYE); return P.dot(LOOKING) > P.length() * 0.35; };
  /** The camera as a place in the car, if it is in there: nobody walks into the player's face. */
  private me(camera: THREE.Camera): { x: number; z: number } | undefined {
    const e = camera.matrixWorld.elements;
    for (let i = 0; i < this.sections.length; i++) {
      const s = this.sections[i].matrix.elements, q = this.plan.sections[i], dx = e[12] - s[12], dy = e[13] - s[13], dz = e[14] - s[14];
      const x = dx * s[0] + dy * s[1] + dz * s[2], y = dx * s[4] + dy * s[5] + dz * s[6], z = dx * s[8] + dy * s[9] + dz * s[10] + q.centre;
      if (Math.abs(x) < 1.35 && y > 0 && y < 3 && z > q.from - 0.4 && z < q.to + 0.4) { ME.x = x; ME.z = z; return ME; }
    }
    return undefined;
  }

  private draw(): void {
    const { cabin, order, mesh } = this;
    if (cabin.moved) this.arrange();
    const n = order.length, m = this.matrices;
    for (let i = 0; i < n; i++) {
      const r = order[i], s = this.tall[r.slot], w = 0.5 * s + 0.5, yaw = r.yaw - r.dodge * 0.9, c = Math.cos(yaw), d = Math.sin(yaw);
      const x = r.x + Math.cos(r.yaw) * r.dodge * 0.15, y = this.height(r.x, r.z), k = i * 16;
      this.frame(r.z - Math.sin(r.yaw) * r.dodge * 0.15);
      for (let j = 0; j < 3; j++) {
        m[k + j] = (E[j] * c - E[8 + j] * d) * w;
        m[k + 4 + j] = E[4 + j] * s;
        m[k + 8 + j] = (E[j] * d + E[8 + j] * c) * w;
        m[k + 12 + j] = E[j] * x + E[4 + j] * y + E[8 + j] * ZA + E[12 + j];
      }
      m[k + 15] = 1;
    }
    const { sections } = this;
    if (sections.length % 2) mesh.boundingSphere!.center.copy(sections[sections.length >> 1].position); else mesh.boundingSphere!.center.lerpVectors(sections[0].position, sections[sections.length - 1].position, 0.5);
    mesh.instanceMatrix.needsUpdate = true;
    this.whole(false);
    mesh.visible = n > 0;
  }
  /** Clothes and poses, when somebody has moved. */
  private arrange(): void {
    const { cabin, order, fields, pose, glow } = this, { places } = this.ways, front = this.plan.sections[0].to, day = DAY[this.weather];
    cabin.moved = false;
    order.length = 0;
    for (const r of cabin.riders) if (r.z > front) order.push(r);
    this.back = order.length;
    for (const r of cabin.riders) if (r.z <= front) order.push(r);
    const p = pose.array, g = glow.array, look = fields[5].array;
    for (let i = 0; i < order.length; i++) {
      const r = order[i], tight = r.place >= 0 && places[r.place].tight;
      let at = r.slot * LOOK;
      for (let f = 0; f < fields.length; f++) { const a = fields[f].array, k = fields[f].itemSize; for (let j = 0; j < k; j++) a[i * k + j] = this.looks[at + j]; at += k; }
      look[i * 4 + 1] = r.stride;
      p[i * 4] = r.sit; p[i * 4 + 1] = CUSHION / this.tall[r.slot]; p[i * 4 + 2] = r.hold; p[i * 4 + 3] = tight ? -r.down : r.down;
      const out = Math.min(1, Math.max(0, (Math.abs(r.x) - 0.9) / (OUTSIDE - 0.9)));
      g[i] = 1 + (day - 1) * out;
    }
    for (const f of fields) f.needsUpdate = true;
    pose.needsUpdate = glow.needsUpdate = true;
  }
}
let material: THREE.Material | undefined;
const P = new THREE.Vector3(), EYE = new THREE.Vector3(), LOOKING = new THREE.Vector3(), INV = new THREE.Matrix4(), E = new Float64Array(16), ME = { x: 0, z: 0 };
let ZA = 0;
