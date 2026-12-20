import { moving } from './shade/lamps';
import { suburban } from './sim/rules';
import * as THREE from 'three';
import type { RailView } from './sim/types';
import { festive, type Livery } from './livery';
import type { Service } from './sim/service';
import type { Tram } from './sim/tram';
import { CabControls, type CabControl, type Shown, type Trip } from './vehicle/cab';
import { KINDS, type Controls, type Inside, type TramKind } from './vehicle/kinds';
import { Christmas } from './vehicle/christmas';
import { Driver } from './vehicle/driver';
import { Lights } from './vehicle/lights';
import { Mirrors } from './vehicle/mirrors';
import { Pantograph } from './vehicle/pantograph';
import { Saloon } from './vehicle/saloon';
import { Signs } from './vehicle/signs';
import { frames, lay, opens, type Frame } from './vehicle/plan';
import { Riders } from './vehicle/riders';
import { slid } from './vehicle/riders/plan';

/** One door leaf: where it hangs, which way it reaches from its edge, and how. Folding ones hang on the frame (0) or on the one before (1). */
interface Leaf { section: number; x: number; z: number; dir: number; width: number; leaf: number; at: number; fold?: 0 | 1; skew?: { x: number; yaw: number; z: number } }

/** A tram of some type and its cab interior. Purely visual: position comes from the simulation. */
export class Vehicle {
  static built = 0;
  readonly group = new THREE.Group();
  /** Cab frame: local -z is forward, origin at rail level under the driver. */
  readonly cab = new THREE.Group();
  /** Which side the platform is on: 1 right, -1 left. */
  doorSide = 1;
  private readonly sections: THREE.Bone[];
  private readonly doors: Leaf[] = [];
  private readonly wide: number;
  private readonly leaves: THREE.InstancedMesh[][];
  private doorGap = 0;
  private readonly lies: Frame[];
  private readonly signs: Signs;
  private readonly skeleton: THREE.Skeleton;
  private readonly bellows: THREE.Object3D;
  private readonly pantograph: Pantograph;
  /** Only the tram being driven needs working controls and mirrors. */
  private driver?: { controls: Controls; mirrors: Mirrors; lights: Lights };
  private christmas?: Christmas;
  private atDesk?: Driver;
  private people?: Riders;
  private saloon?: Inside;
  private destination = { line: '', text: 'Ikke i trafikk' };
  private points: Shown['points'];
  private trip?: Trip;
  private stopRequest = false;
  private readonly fleet: number;

  constructor(private readonly track: Pick<RailView, 'pose'>, readonly kind: TramKind = KINDS.sl18) {
    const m = kind.model(), { material } = m, { plan } = kind, { sections, eye } = plan, last = sections.length - 1;
    this.sections = sections.map(() => new THREE.Bone()); this.lies = frames(plan); this.wide = m.wide;
    this.fleet = kind.numbers[0] + (Vehicle.built++ % kind.numbers[1]);
    this.signs = new Signs(this.fleet, kind.ink);
    const sign = new THREE.MeshBasicMaterial({ map: this.signs.texture, transparent: true, depthWrite: false, toneMapped: false });
    const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, shadow = false) => {
      const o = new THREE.Mesh(geo, mat);
      o.castShadow = shadow;
      parent.add(o);
      return o;
    };
    m.parts.forEach((part, i) => {
      const s = this.sections[i], body = new THREE.Group();
      if (part.turned) body.rotation.y = Math.PI; // the back half is the front half turned round
      mesh(body, part.paint, material.paint, true);
      mesh(body, part.lit, material.lit);
      mesh(body, part.glass, material.glass).renderOrder = 1;
      if (part.signs) mesh(body, part.signs, sign).renderOrder = 2;
      if (i === last && !plan.oneWay) mesh(body, m.trim, material.trim).position.set(eye[0], 0, eye[1] - sections[0].centre);
      s.add(body);
      s.rotation.order = 'YXZ';
      this.group.add(s);
    });

    // The bellows bend with the sections either side: each end follows its own section.
    const bellows = new THREE.SkinnedMesh(m.bellows, material.bellows);
    bellows.castShadow = true;
    bellows.frustumCulled = false; // its bounds would be those of wherever it was first drawn
    this.skeleton = new THREE.Skeleton(this.sections, sections.map((s) => new THREE.Matrix4().makeTranslation(0, 0, -s.centre)));
    bellows.bind(this.skeleton, new THREE.Matrix4());
    this.group.add(this.bellows = bellows);
    this.pantograph = new Pantograph(this.sections[kind.arm.section], material.arm, kind.arm);
    this.group.add(this.pantograph.mesh);

    const count = [0, 0];
    for (const door of plan.doors) for (const x of [1, -1]) if (opens(door, x)) for (const dir of [-1, 1]) {
      const { section, d, leaf: width, single, skew } = door, z = d - sections[section].centre;
      if (kind.folds) { // two panels to a leaf, the outer one hinged to the frame, both reaching for the middle
        if (single && dir === single) continue;
        const w = single ? width : width / 2, leaf = x * dir < 0 ? 1 : 0;
        for (const fold of [0, 1] as const) this.doors.push({ section, x, z: z + dir * width, dir: -dir, width: w, leaf, at: count[leaf]++, fold, skew: skew && { ...skew, z } });
        continue;
      }
      if (single && dir !== single) continue;
      const leaf = x * dir > 0 ? 1 : 0; // turned round for the left side, so the leaves swap
      this.doors.push({ section, x, z: single ? z - dir * width : z, dir, width: single ? width * 2 : width, leaf, at: count[leaf]++ });
    }
    this.leaves = m.leaves.map((l, i) => [l.paint, l.glass].map((geo, k) => {
      const o = new THREE.InstancedMesh(geo, k ? material.glass : material.paint, count[i]);
      o.frustumCulled = false; o.castShadow = !k; o.renderOrder = k;
      this.group.add(o);
      return o;
    }));

    mesh(this.cab, m.trim, material.trim);
    this.cab.rotation.order = 'YXZ';
    this.group.add(this.cab);
  }

  /** What the displays on the outside and the radio in the cab show. */
  setDestination(line: string, text: string): void {
    this.destination = { line, text };
    this.signs.set(line, text);
  }

  /** The next points ahead, if any: which way they lie, and whether they can still be set from the cab. */
  setPoints(state?: { right: boolean; locked: boolean }): void { this.points = state; }

  /** The next stops and how late the tram is, for the timetable screen. Nothing when not on a line. */
  setTrip(trip?: Trip): void { this.trip = trip; }
  /** Somebody walks about in or near it, and gets to see what its inside is really like. */
  furnish(on: boolean): void {
    if (on) (this.saloon ??= this.kind.inside?.(this.sections) ?? new Saloon(this.sections)).show(this.destination.line, this.destination.text, this.trip);
    if (this.saloon) this.saloon.visible = on;
  }
  /** Somebody on board wants to get off. */
  setStopRequest(on: boolean): void { this.stopRequest = on; }

  /** The control in the cab that a ray hits, if any. */
  pick(ray: THREE.Raycaster): CabControl | undefined { return this.driver?.controls.pick(ray.ray); }
  /** Pushes a control in or lets it go; without an action, lets go of everything. Does what `cab:` actions do. */
  press(action: string | undefined, down: boolean): void { this.driver?.controls.press(action, down); }
  hover(action: string | undefined): void { this.driver?.controls.hover(action); }
  /** Headlights: 0 off, 1 low, 2 high. */
  get beam(): number { return this.driver?.controls.beam ?? 0; }

  setLivery(l: Livery): void {
    if (festive(l) && !this.christmas && this.kind.christmas) this.group.add((this.christmas = new Christmas(this.sections, this.skeleton, this.kind.christmas)).group);
    if (this.christmas) this.christmas.group.visible = festive(l);
  }
  /** The Christmas lights go on glittering while nothing else moves. */
  twinkle(dt: number): void { if (this.christmas?.group.visible) this.christmas.update(dt); }

  /** The passengers: who sits where, comes in and gets off. */
  get riders(): Riders { if (!this.people) this.group.add((this.people = new Riders(this.sections, Math.random, this.kind.plan)).mesh); return this.people; }
  /** They go on as long as dt does. Call after `update` and once the camera is in place. */
  ride(service: Service, dt: number, camera: THREE.Camera, cab: boolean): void { this.riders.ride(service, dt, this.doorGap, this.doorSide, camera, cab); }
  /** Another tram's, seated: only when somebody is near enough to see them. */
  seat(service: Service, near: boolean): void { if (near) this.riders.sit(service); else this.people?.hide(); }

  /** Whoever drives another tram, in its front cab. The player's own has none but the player. */
  get pilot(): Driver { if (!this.atDesk) this.cab.add((this.atDesk = new Driver(this.kind.flash && this.kind)).group); return this.atDesk; }
  /** Too far off for the driver to be seen. */
  vacate(): void { this.atDesk?.hide(); }

  /** Draws the next of the mirror screen's two pictures. Call once a frame in the cab, before drawing the scene. */
  renderMirrors(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    if (!this.driver) return;
    const front = this.sections[0], shown = front.visible, cab = this.cab.visible;
    front.visible = true; this.cab.visible = false; this.people?.whole(true);
    this.group.updateWorldMatrix(true, true);
    this.driver.mirrors.render(renderer, scene);
    front.visible = shown; this.cab.visible = cab; this.people?.whole(false);
  }

  /** Its sections as they lie, for blowing it up. */
  get lie(): { x: number; y: number; z: number; yaw: number }[] { return this.sections.map(({ position: p, rotation: r }) => ({ x: p.x, y: p.y, z: p.z, yaw: r.y })); }
  /** Draws the sections wherever they fly, or as a whole tram again. */
  strew(pieces?: readonly { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; gone: boolean }[]): void {
    this.bellows.visible = !pieces; // it would stretch from one to the next
    this.people?.hide(); // they are out already, by parachute
    this.cab.visible = !pieces;
    this.sections.forEach((s, i) => {
      const p = pieces?.[i];
      s.visible = !p?.gone;
      s.scale.setScalar(p?.gone ? 0 : 1); // takes its doors with it
      if (!p) { s.rotation.z = 0; return; }
      s.rotation.set(p.pitch, p.yaw, p.roll);
      s.position.set(0, -1.5, 0).applyEuler(s.rotation); // tumbles about its middle
      s.position.x += p.x; s.position.y += p.y + 1.5; s.position.z += p.z;
    });
    this.placeDoors();
  }

  update(tram: Tram, limit: number, insideCab: boolean, dt: number): void {
    const s = this.sections, { plan, arm } = this.kind;
    lay((back) => this.track.pose(tram.s - back), this.lies, plan);
    this.lies.forEach((f, i) => { s[i].position.set(f.x, f.y, f.z); s[i].rotation.set(f.pitch, f.yaw, 0, 'YXZ'); });
    this.pantograph.follow(this.track, tram.s - arm.head);

    // The view swings with the first section's body, not with the bare track.
    s[0].visible = !insideCab;
    this.cab.position.copy(s[0].position);
    this.cab.rotation.copy(s[0].rotation);
    this.cab.translateX(plan.eye[0]).translateZ(plan.eye[1] - plan.sections[0].centre);

    const goal = tram.doorsOpen ? 1 : 0;
    this.doorGap += Math.max(-dt / 3, Math.min(dt / 3, goal - this.doorGap)); // three seconds, as on the real tram
    this.placeDoors();

    if (insideCab && !this.driver) {
      const mirrors = new Mirrors(s[0], s[s.length - 1], this.kind.view), controls = this.kind.desk?.(mirrors.material) ?? new CabControls(mirrors.material), lights = new Lights(this.skeleton, this.kind.lamps);
      this.cab.add(controls.group);
      this.group.add(lights.group);
      this.driver = { controls, mirrors, lights };
    }
    if (this.driver) {
      const { controls, mirrors, lights } = this.driver;
      mirrors.setDoors(this.doorGap > 0 ? this.doorSide : 0);
      controls.group.visible = insideCab;
      if (!insideCab) controls.tick(dt);
      else controls.update(tram, { limit, road: !suburban(this.cab.position.x, this.cab.position.z), doorSide: this.doorSide, points: this.points, trip: this.trip, fleet: String(this.fleet), ...this.destination }, this.stopRequest, dt);
      lights.set(controls.beam, tram.notch < 0 || tram.emergency || tram.farebrems || tram.v === 0, controls.turning, insideCab);
    }
    this.twinkle(dt);
    if (moving.dark) this.shine();
  }

  /** In the dark light falls out of its windows, and its lamps are seen. What the player's own headlights throw is in Sky.beam. */
  private shine(): void {
    const { sections } = this.kind.plan;
    sections.forEach((of, i) => {
      const { x, y, z, yaw } = this.lies[i], dx = -Math.sin(yaw), dz = -Math.cos(yaw), fore = of.centre - of.from, aft = of.to - of.centre, mid = (fore - aft) / 2;
      moving.windows(x + dx * mid, y, z + dz * mid, dx, dz, fore + aft);
      if (i === 0) moving.front(x + dx * fore, y, z + dz * fore, dx, dz, !this.driver, this.kind.glow?.front);
      if (i === sections.length - 1) moving.rear(x - dx * aft, y, z - dz * aft, -dx, -dz, this.kind.glow?.rear);
    });
  }

  /** Doors first push out clear of the body, then slide apart along it. */
  private placeDoors(): void {
    for (const s of this.sections) s.updateMatrix();
    for (const d of this.doors) {
      if (d.fold !== undefined) { this.foldDoor(d); continue; }
      const t = d.x === this.doorSide ? this.doorGap : 0, out = Math.min(1, t * 4), along = slid(t);
      if (d.x < 0) leafAt.makeRotationY(Math.PI); else leafAt.identity();
      leafAt.scale(stretch.set(1, 1, d.width / this.wide)).setPosition(d.x * out * 0.07, 0, d.z + d.dir * along * (d.width - 0.04));
      leafAt.premultiply(this.sections[d.section].matrix);
      for (const o of this.leaves[d.leaf]) o.setMatrixAt(d.at, leafAt);
    }
    for (const o of this.leaves.flat()) o.instanceMatrix.needsUpdate = true;
  }
  /** Both panels swing inwards, the second back out from the first, until they stand folded up against the frame. */
  private foldDoor(d: Leaf): void {
    const t = d.x === this.doorSide ? this.doorGap : 0, a = slid(t) * 1.45, { half } = this.kind.plan, w = d.width, sin = Math.sin(a), cos = Math.cos(a), inner = d.fold === 1;
    // In the frame of the opening: x outwards from the side, z along it.
    const px = inner ? -w * sin : 0, pz = (inner ? d.dir * w * cos : 0) + (d.skew ? d.z - d.skew.z : d.z);
    leafAt.makeScale(1, 1, w / this.wide).premultiply(turnBy.makeTranslation(-half, 0, 0)).premultiply(turnBy.makeRotationY((inner ? d.dir : -d.dir) * a)).premultiply(turnBy.makeTranslation(px, 0, pz));
    if (d.skew) leafAt.premultiply(turnBy.makeRotationY(d.skew.yaw)).premultiply(turnBy.makeTranslation(d.skew.x, 0, d.skew.z)); else leafAt.premultiply(turnBy.makeTranslation(half, 0, 0));
    leafAt.premultiply(this.sections[d.section].matrix);
    for (const o of this.leaves[d.leaf]) o.setMatrixAt(d.at, leafAt);
  }
}

const leafAt = new THREE.Matrix4(), turnBy = new THREE.Matrix4(), stretch = new THREE.Vector3();
