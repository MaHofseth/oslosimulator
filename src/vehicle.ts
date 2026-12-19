import { suburban } from './sim/rules';
import * as THREE from 'three';
import type { RailView } from './sim/types';
import type { Livery } from './menu';
import type { Tram } from './sim/tram';
import { CabControls, type CabControl, type Shown, type Trip } from './vehicle/cab';
import { Christmas } from './vehicle/christmas';
import { Lights } from './vehicle/lights';
import { Mirrors } from './vehicle/mirrors';
import { Signs } from './vehicle/signs';
import { DOORS, EYE, HALF_WHEELBASE, K, LEAF, PIVOTS, SECTIONS, sl18 } from './vehicle/sl18';

/** Height of the rail head above the track position. */
const RAIL = 0.07;
const yaw = (dx: number, dz: number) => Math.atan2(-dx, -dz); // local -z along travel

/** An SL18 tram and its cab interior. Purely visual: position comes from the simulation. */
export class Vehicle {
  static built = 0;
  readonly group = new THREE.Group();
  /** Cab frame: local -z is forward, origin at rail level under the driver. */
  readonly cab = new THREE.Group();
  /** Which side the platform is on: 1 right, -1 left. */
  doorSide = 1;
  private readonly sections = SECTIONS.map(() => new THREE.Bone());
  private readonly doors: { section: number; x: number; z: number; dir: number; width: number; leaf: number; at: number }[] = [];
  private readonly leaves: THREE.InstancedMesh[][];
  private doorGap = 0;
  private readonly signs: Signs;
  private readonly skeleton: THREE.Skeleton;
  private readonly bellows: THREE.Object3D;
  /** Only the tram being driven needs working controls and mirrors. */
  private driver?: { controls: CabControls; mirrors: Mirrors; lights: Lights };
  private christmas?: Christmas;
  private destination = { line: '', text: 'Ikke i trafikk' };
  private points: Shown['points'];
  private trip?: Trip;
  private stopRequest = false;
  private readonly fleet: number;

  constructor(private readonly track: Pick<RailView, 'pose'>) {
    const m = sl18(), { material } = m;
    this.fleet = 401 + (Vehicle.built++ % 87);
    this.signs = new Signs(this.fleet);
    const sign = new THREE.MeshBasicMaterial({ map: this.signs.texture, transparent: true, depthWrite: false, toneMapped: false });
    const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, shadow = false) => {
      const o = new THREE.Mesh(geo, mat);
      o.castShadow = shadow;
      parent.add(o);
      return o;
    };
    [m.front, m.hung, m.middle, m.hung, m.rear].forEach((part, i) => {
      const s = this.sections[i], body = new THREE.Group();
      if (i > 2) body.rotation.y = Math.PI; // the back half is the front half turned round
      mesh(body, part.paint, material.paint, true);
      mesh(body, part.lit, material.lit);
      mesh(body, part.glass, material.glass).renderOrder = 1;
      if (part.signs) mesh(body, part.signs, sign).renderOrder = 2;
      if (i === 4) mesh(body, m.trim, material.trim).position.z = (EYE - SECTIONS[0].centre) * K;
      s.add(body);
      s.rotation.order = 'YXZ';
      this.group.add(s);
    });

    // The bellows bend with the sections either side: each end follows its own section.
    const bellows = new THREE.SkinnedMesh(m.bellows, material.bellows);
    bellows.castShadow = true;
    bellows.frustumCulled = false; // its bounds would be those of wherever it was first drawn
    this.skeleton = new THREE.Skeleton(this.sections, SECTIONS.map((s) => new THREE.Matrix4().makeTranslation(0, 0, -s.centre * K)));
    bellows.bind(this.skeleton, new THREE.Matrix4());
    this.group.add(this.bellows = bellows);

    const count = [0, 0];
    for (const { section, d, leaf: width } of DOORS) for (const x of [1, -1]) for (const dir of [-1, 1]) {
      const leaf = x * dir > 0 ? 1 : 0; // turned round for the left side, so the leaves swap
      this.doors.push({ section, x, z: (d - SECTIONS[section].centre) * K, dir, width, leaf, at: count[leaf]++ });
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
  /** Somebody on board wants to get off. */
  setStopRequest(on: boolean): void { this.stopRequest = on; }

  /** The control in the cab that a ray hits, if any. */
  pick(ray: THREE.Raycaster): CabControl | undefined { return this.driver?.controls.pick(ray.ray); }
  /** Pushes a control in or lets it go; without an action, lets go of everything. Does what `cab:` actions do. */
  press(action: string | undefined, down: boolean): void { this.driver?.controls.press(action, down); }
  hover(action: string | undefined): void { this.driver?.controls.hover(action); }

  setLivery(l: Livery): void {
    if (l === 'christmas' && !this.christmas) this.group.add((this.christmas = new Christmas(this.sections, this.skeleton)).group);
    if (this.christmas) this.christmas.group.visible = l === 'christmas';
  }

  /** Draws the next of the mirror screen's two pictures. Call once a frame in the cab, before drawing the scene. */
  renderMirrors(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    if (!this.driver) return;
    const front = this.sections[0], shown = front.visible, cab = this.cab.visible;
    front.visible = true; this.cab.visible = false;
    this.group.updateWorldMatrix(true, true);
    this.driver.mirrors.render(renderer, scene);
    front.visible = shown; this.cab.visible = cab;
  }

  /** Its sections as they lie, for blowing it up. */
  get lie(): { x: number; y: number; z: number; yaw: number }[] { return this.sections.map(({ position: p, rotation: r }) => ({ x: p.x, y: p.y, z: p.z, yaw: r.y })); }
  /** Draws the sections wherever they fly, or as a whole tram again. */
  strew(pieces?: readonly { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; gone: boolean }[]): void {
    this.bellows.visible = !pieces; // it would stretch from one to the next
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
    const s = this.sections;
    SECTIONS.forEach((q, i) => { if (q.bogie) this.rest(s[i], tram.s - (q.centre - HALF_WHEELBASE) * K, tram.s - (q.centre + HALF_WHEELBASE) * K); });
    hang(s[1], s[0], PIVOTS[0] - SECTIONS[0].centre, s[2], PIVOTS[1] - SECTIONS[2].centre);
    hang(s[3], s[2], PIVOTS[2] - SECTIONS[2].centre, s[4], PIVOTS[3] - SECTIONS[4].centre);

    // The view swings with the first section's body, not with the bare track.
    s[0].visible = !insideCab;
    this.cab.position.copy(s[0].position);
    this.cab.rotation.copy(s[0].rotation);
    this.cab.translateZ((EYE - SECTIONS[0].centre) * K);

    const goal = tram.doorsOpen ? 1 : 0;
    this.doorGap += Math.max(-dt / 3, Math.min(dt / 3, goal - this.doorGap)); // three seconds, as on the real tram
    this.placeDoors();

    if (insideCab && !this.driver) {
      const mirrors = new Mirrors(s[0], s[4]), controls = new CabControls(mirrors.material), lights = new Lights(this.skeleton);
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
    if (this.christmas?.group.visible) this.christmas.update(dt);
  }

  /** Rests a rigid section on the track at two points, as its bogie does. */
  private rest(o: THREE.Object3D, front: number, rear: number): void {
    const a = this.track.pose(front), b = this.track.pose(rear);
    span(o, a.x, a.y + RAIL, a.z, b.x, b.y + RAIL, b.z);
  }

  /** Doors first push out clear of the body, then slide apart along it. */
  private placeDoors(): void {
    for (const s of this.sections) s.updateMatrix();
    for (const d of this.doors) {
      const t = d.x === this.doorSide ? this.doorGap : 0, out = Math.min(1, t * 4), along = THREE.MathUtils.smoothstep(t, 0.15, 1);
      if (d.x < 0) leafAt.makeRotationY(Math.PI); else leafAt.identity();
      leafAt.scale(stretch.set(1, 1, d.width / LEAF)).setPosition(d.x * out * 0.07, 0, d.z + d.dir * along * (d.width - 0.04));
      leafAt.premultiply(this.sections[d.section].matrix);
      for (const o of this.leaves[d.leaf]) o.setMatrixAt(d.at, leafAt);
    }
    for (const o of this.leaves.flat()) o.instanceMatrix.needsUpdate = true;
  }
}

const leafAt = new THREE.Matrix4(), stretch = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();

function span(o: THREE.Object3D, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
  const dx = ax - bx, dz = az - bz;
  o.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  o.rotation.set(Math.atan2(ay - by, Math.hypot(dx, dz)), yaw(dx, dz), 0, 'YXZ');
}

/** Hangs a section without wheels between the joints on its two neighbours. */
function hang(o: THREE.Object3D, ahead: THREE.Object3D, ahead_z: number, behind: THREE.Object3D, behind_z: number): void {
  p.set(0, 0, ahead_z * K).applyEuler(ahead.rotation).add(ahead.position);
  q.set(0, 0, behind_z * K).applyEuler(behind.rotation).add(behind.position);
  span(o, p.x, p.y, p.z, q.x, q.y, q.z);
}
