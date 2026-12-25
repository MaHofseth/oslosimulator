import * as THREE from 'three';
import { under } from '../shade/under';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Shapes } from '../world/traffic/models';
import { ARCH, AXLES, BOTTOM, BROW, COWL, end, FRONT, HUB, patch, REAR, shell, side, surround, top, WHEEL, wells } from './body';
import { AMBER, BLACK, flank, glow, tail } from './livery';
import { CarMirrors } from './mirrors';
import type { Car } from './physics';

const RUBBER = '#111315', DASH = '#25282c', PLASTIC = '#191b1e', CLOTH = '#2d3136', LINER = '#8d8f8c';
/** Where the driver's eyes are. The wheel is on the left. */
const SEAT = -0.41, EYE = new THREE.Vector3(SEAT, 1.5, -0.4);

/** As much of the car as its looks depend on. */
export type Posed = Pick<Car, 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'roll' | 'ax' | 'ay' | 'rolled' | 'steer' | 'braking' | 'reversing'>;
/** What the instruments show. */
export interface Panel { kmh: number; gear: 'D' | 'R' | 'P'; near: string; tram: string }

/** The fagleder's van: outside, and the driver's place inside. Purely visual. */
export class CarModel {
  readonly group = new THREE.Group();
  /** Leans on its springs, so everything but the wheels is in here. */
  private readonly body = new THREE.Group();
  private readonly outside = new THREE.Group();
  private readonly inside = new THREE.Group();
  private readonly wheels: THREE.InstancedMesh;
  private readonly stop = new THREE.MeshBasicMaterial({ color: '#4a0d0a' });
  private readonly back = new THREE.MeshBasicMaterial({ color: '#8d9398' });
  private readonly lenses = [0, 1].map(() => new THREE.MeshStandardMaterial({ color: '#d98412', emissive: '#ff9a10', emissiveIntensity: 0, roughness: 0.3 }));
  private readonly flares: THREE.Sprite[];
  private readonly pool: THREE.Mesh;
  private readonly rim = new THREE.Group();
  private readonly wipers: THREE.Object3D[] = [];
  private readonly mirrors: CarMirrors;
  private readonly cluster = document.createElement('canvas');
  private readonly dials: THREE.CanvasTexture;
  private readonly map: THREE.CanvasTexture;
  private shown = '';
  private clock = 0;
  private lean = { pitch: 0, roll: 0 };
  private wipe = 0;

  /** `screen` is drawn on the screen in the middle of the dashboard. */
  constructor(screen: HTMLCanvasElement) {
    this.group.rotation.order = 'YXZ';
    // Both sides cast shadows: the body is an open shell with no floor, and with only its back faces the sun saw nothing but
    // the walls, so its shadow was a few thin streaks.
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.15, shadowSide: THREE.DoubleSide }), dull = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    const glass = new THREE.MeshStandardMaterial({ color: '#3b4c57', roughness: 0.12, metalness: 0.1 }), bright = new THREE.MeshBasicMaterial({ vertexColors: true });

    mesh(this.outside, new Shapes().add(shell(FRONT, REAR, false, true), BLACK, [0, 0, 0], true).add(surround(), BLACK, [0, 0, 0], true).add(end(FRONT, true), '#0d0e10').add(end(REAR, false), BLACK).build(), paint, true).receiveShadow = true;
    const windows = new Shapes().add(shell(COWL, BROW, true).translate(0, 0.004, -0.002), '#fff', [0, 0, 0], true);
    for (const x of [1, -1] as const) windows.add(patch(x, -1.42, -0.2, () => 1.1, (z) => Math.min(1.68, 1.1 + (z + 1.42) * 1.05), 0.006), '#fff', [0, 0, 0], true);
    mesh(this.outside, windows.build(), glass);
    // The side graphics, clear over the wheel openings.
    const from = -1.96, to = REAR - 0.012, holes = AXLES.map((z) => ({ along: (z - from) / (to - from), up: (HUB - 0.32) / 1.4, wide: (ARCH + 0.01) / (to - from), high: (ARCH + 0.01) / 1.4 }));
    for (const x of [1, -1] as const) {
      const decal = new THREE.MeshStandardMaterial({ map: flank(x > 0 ? 'right' : 'left', holes), transparent: true, alphaTest: 0.02, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1 });
      mesh(this.outside, patch(x, from, to, () => 0.32, () => 1.72), decal).receiveShadow = true;
    }
    mesh(this.outside, new THREE.PlaneGeometry(1.7, 1.45).translate(0, 1.07, REAR + 0.006), new THREE.MeshStandardMaterial({ map: tail(), transparent: true, roughness: 0.45 })).receiveShadow = true;
    mesh(this.outside, trim(), dull, true);
    const day = new Shapes();
    for (const x of [-1, 1]) lamp(x, (w, h, at, dy = 0, color = '#ffffff') => day.add(new THREE.BoxGeometry(w, h, 0.006).applyMatrix4(at.clone().multiply(new THREE.Matrix4().makeTranslation(0, dy, -0.022))), color));
    mesh(this.outside, day.build(), bright);
    mesh(this.outside, new Shapes().box(0.09, 0.4, 0.05, '#fff', [-0.85, 1.08, 2.475]).box(0.09, 0.4, 0.05, '#fff', [0.85, 1.08, 2.475]).box(0.5, 0.03, 0.03, '#fff', [0, top(REAR) - 0.05, REAR - 0.005]).build(), this.stop);
    mesh(this.outside, new Shapes().box(0.09, 0.09, 0.052, '#fff', [-0.85, 0.82, 2.475]).box(0.09, 0.09, 0.052, '#fff', [0.85, 0.82, 2.475]).build(), this.back);

    // Amber light bar across the roof.
    const roof = top(-0.2);
    mesh(this.body, new Shapes().box(1.16, 0.035, 0.26, PLASTIC, [0, roof + 0.045, -0.2]).box(0.16, 0.09, 0.2, PLASTIC, [0, roof + 0.1, -0.2]).box(0.05, 0.05, 0.1, PLASTIC, [-0.45, roof + 0.01, -0.2]).box(0.05, 0.05, 0.1, PLASTIC, [0.45, roof + 0.01, -0.2]).build(), dull, true);
    this.lenses.forEach((mat, i) => mesh(this.body, new THREE.CapsuleGeometry(0.055, 0.36, 3, 8).rotateZ(Math.PI / 2).scale(1, 1, 1.7).translate(i ? 0.32 : -0.32, roof + 0.115, -0.2), mat));
    const light = glow();
    this.flares = [-0.32, 0.32].map((x) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: light, color: '#ffa528', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s.position.set(x, roof + 0.13, -0.2); s.scale.setScalar(1.7); s.visible = false;
      this.body.add(s);
      return s;
    });
    this.pool = mesh(this.group, new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: light, color: '#ff9a1c', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
    // Just above the road, pulled forward in depth rather than raised: at 9 cm it lit the bottom of the tyres amber too.
    this.pool.position.y = 0.015; this.pool.visible = false;

    this.mirrors = new CarMirrors(this.body);
    for (const x of [-1, 1] as const) mesh(this.body, this.mirrors.pane(x), this.mirrors.material);

    // Tyre, and a five-spoke rim: a disc with five openings, its rim and the hub. The same from either side.
    const tyre = new Shapes().add(new THREE.CylinderGeometry(WHEEL, WHEEL, 0.22, 28).rotateZ(Math.PI / 2), RUBBER, [0, 0, 0], true).add(new THREE.CylinderGeometry(0.228, 0.228, 0.224, 28).rotateZ(Math.PI / 2), '#8f969c', [0, 0, 0], true);
    tyre.add(new THREE.TorusGeometry(0.222, 0.012, 6, 28).rotateY(Math.PI / 2), '#b7bdc1', [0.112, 0, 0]).add(new THREE.TorusGeometry(0.222, 0.012, 6, 28).rotateY(Math.PI / 2), '#b7bdc1', [-0.112, 0, 0]);
    for (let i = 0; i < 5; i++) { const a = (i * 2 * Math.PI) / 5 + Math.PI / 5; tyre.add(new THREE.CylinderGeometry(0.058, 0.04, 0.228, 3).rotateZ(Math.PI / 2).rotateX(a + Math.PI), '#202326', [0, Math.cos(a) * 0.14, Math.sin(a) * 0.14]); }
    tyre.add(new THREE.CylinderGeometry(0.05, 0.05, 0.232, 16).rotateZ(Math.PI / 2), '#c5cacd').add(new THREE.CylinderGeometry(0.022, 0.022, 0.236, 10).rotateZ(Math.PI / 2), '#33373b');
    this.wheels = new THREE.InstancedMesh(tyre.build(), dull, 4);
    this.wheels.castShadow = true; this.wheels.frustumCulled = false;

    this.cluster.width = 384; this.cluster.height = 160;
    this.dials = new THREE.CanvasTexture(this.cluster); this.map = new THREE.CanvasTexture(screen);
    for (const t of [this.dials, this.map]) t.colorSpace = THREE.SRGBColorSpace;
    this.map.repeat.y = 0.71; this.map.offset.y = 0.06; // a square picture on a wide screen
    this.cabin(paint, dull);
    this.body.add(this.outside, this.inside);
    this.group.add(this.body, this.wheels, under(1.9, 5));
  }

  /** What the driver sees: dashboard, wheel, pillars, doors, and the bonnet through the windscreen. */
  private cabin(paint: THREE.Material, dull: THREE.Material): void {
    const g = this.inside, s = new Shapes(), bar = (a: [number, number, number], b: [number, number, number], w: number, d: number, color: string) => {
      const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), m = new THREE.Matrix4().lookAt(p, q, new THREE.Vector3(0, 1, 0)), l = p.distanceTo(q);
      s.add(new THREE.BoxGeometry(w, d, l).applyMatrix4(m.setPosition(p.add(q).multiplyScalar(0.5))), color);
    };
    mesh(g, new Shapes().add(shell(-2.36, COWL), BLACK, [0, 0, 0], true).build(), paint);
    // Dashboard: a top that slopes up to the windscreen, a face, and a lower half that leaves room for knees.
    s.add(new THREE.BoxGeometry(1.74, 0.05, 0.64).rotateX(0.06), DASH, [0, 1.035, -1.4]).add(new THREE.BoxGeometry(1.74, 0.2, 0.05).rotateX(-0.25), DASH, [0, 0.93, -1.09]);
    s.box(1.74, 0.14, 0.3, PLASTIC, [0, 0.8, -1.22]).box(1.74, 0.5, 0.06, '#101113', [0, 0.5, -1.36]).box(1.76, 0.03, 2, '#141517', [0, 0.3, -0.4]);
    s.box(1.7, 0.012, 0.012, '#6d7378', [0, 0.975, -1.075]);
    s.add(new THREE.BoxGeometry(0.46, 0.025, 0.17).rotateX(0.16), PLASTIC, [SEAT, 1.3, -1.25]).box(0.46, 0.24, 0.05, PLASTIC, [SEAT, 1.15, -1.3]).box(0.02, 0.22, 0.2, PLASTIC, [SEAT - 0.23, 1.16, -1.24]).box(0.02, 0.22, 0.2, PLASTIC, [SEAT + 0.23, 1.16, -1.24]);
    s.add(new THREE.BoxGeometry(0.37, 0.27, 0.03).rotateX(-0.2).rotateY(-0.2), '#0a0b0c', [0.06, 1.15, -1.17]); // frame of the screen
    for (const x of [-0.74, 0.3, 0.74]) { s.box(0.15, 0.09, 0.02, '#0c0d0e', [x, 0.965, -1.085]); for (const k of [-0.02, 0.005, 0.03]) s.box(0.14, 0.006, 0.025, '#3c4045', [x, 0.965 + k, -1.08]); } // vents
    s.box(0.22, 0.3, 0.5, PLASTIC, [0.04, 0.62, -0.92]).add(new THREE.CylinderGeometry(0.022, 0.028, 0.09, 10), '#33373c', [0.04, 0.83, -0.95], true); // gear selector
    s.box(0.14, 0.1, 0.04, '#111214', [0.06, 0.86, -1.05]).box(0.045, 0.14, 0.04, '#1c1e21', [0.27, 0.9, -1.04]).box(0.03, 0.03, 0.05, AMBER, [0.0, 0.93, -1.065]); // radio, handset, beacon switch
    for (const x of [1, -1]) {
      const at = (z: number, y: number) => x * (side(z, y) - 0.05);
      bar([at(-1.5, 1.1), 1.06, -1.6], [at(-0.8, 1.75), 1.79, -0.8], 0.07, 0.11, LINER); // windscreen pillar
      bar([at(0, 1.0), 0.4, 0.02], [at(0, 1.75), 1.82, -0.02], 0.1, 0.2, LINER);
      bar([at(-0.8, 1.75), 1.79, -0.85], [at(0, 1.75), 1.82, 0.05], 0.1, 0.08, LINER);
      s.box(0.05, 0.1, 1.5, DASH, [x * 0.885, 1.06, -0.78]).box(0.045, 0.7, 1.5, '#1d2023', [x * 0.9, 0.7, -0.78]).box(0.09, 0.05, 0.5, '#33373c', [x * 0.85, 0.92, -0.62]); // door and armrest
      mirrorCase(s, x);
    }
    s.box(0.5, 0.14, 0.5, CLOTH, [0.41, 0.62, -0.28]).add(new THREE.BoxGeometry(0.48, 0.68, 0.13).rotateX(0.16), CLOTH, [0.41, 1.0, 0.05]).box(0.26, 0.2, 0.1, CLOTH, [0.41, 1.44, 0.11]).add(new THREE.BoxGeometry(0.46, 0.1, 0.015).rotateX(0.16), AMBER, [0.41, 1.12, -0.025]);
    bar([-0.8, 1.8, -0.8], [0.8, 1.8, -0.8], 0.09, 0.09, LINER);
    s.box(1.66, 0.03, 0.95, LINER, [0, 1.85, -0.36]).box(1.8, 1.5, 0.04, '#3a3d40', [0, 1.1, 0.24]); // roof, and the wall to the load
    for (const x of [SEAT, 0.41]) s.add(new THREE.BoxGeometry(0.42, 0.015, 0.15).rotateX(0.25), '#9c9e9b', [x, 1.79, -0.71]); // sun visors
    mesh(g, s.build(), dull);

    const face = (w: number, h: number, t: THREE.Texture, x: number, y: number, z: number, rx: number, ry: number) => {
      const m = mesh(g, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
      m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ');
    };
    face(0.43, 0.18, this.dials, SEAT, 1.178, -1.262, -0.14, 0);
    face(0.33, 0.235, this.map, 0.057, 1.153, -1.15, -0.2, -0.2);

    const column = new THREE.Group();
    column.position.set(SEAT, 0.985, -0.95); column.rotation.x = -0.42;
    mesh(this.rim, new Shapes().add(new THREE.TorusGeometry(0.185, 0.016, 8, 36), '#16181a', [0, 0, 0], true).add(new THREE.CylinderGeometry(0.07, 0.075, 0.05, 20).rotateX(Math.PI / 2), '#1c1f22', [0, 0, -0.02])
      .box(0.28, 0.032, 0.02, '#24282c', [0, 0.005, -0.012]).box(0.034, 0.16, 0.02, '#24282c', [0, -0.09, -0.012]).box(0.03, 0.03, 0.008, '#8a9096', [0, 0, 0.008]).build(), dull);
    column.add(this.rim);
    g.add(column);

    const slope = Math.atan2(top(BROW) - top(COWL), BROW - COWL);
    for (const x of [-0.66, 0.12]) {
      const pivot = new THREE.Group(), arm = new THREE.Group();
      pivot.position.set(x, 1.17, -1.66); pivot.rotation.x = -(Math.PI / 2 - slope);
      mesh(arm, new Shapes().box(0.6, 0.014, 0.012, '#08090a', [0.36, 0, 0.012]).box(0.1, 0.02, 0.016, '#08090a', [0.05, 0, 0.006]).build(), dull);
      pivot.add(arm); g.add(pivot); this.wipers.push(arm);
    }
  }

  /** Draws the next of the two mirrors. Call once a frame while looking out from the driver's seat, before the scene. */
  renderMirrors(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    this.outside.visible = true; this.inside.visible = false;
    this.group.updateWorldMatrix(true, true);
    this.mirrors.render(renderer, scene);
    this.outside.visible = false; this.inside.visible = true;
  }

  /** Puts a camera in the driver's seat, looking `yaw` and `pitch` away from straight ahead. */
  seat(camera: THREE.Camera, yaw: number, pitch: number): void {
    this.group.updateWorldMatrix(true, true);
    camera.position.copy(this.body.localToWorld(look.copy(EYE)));
    this.body.getWorldQuaternion(camera.quaternion);
    camera.quaternion.multiply(turned.setFromEuler(bend.set(pitch - 0.09, yaw, 0, 'YXZ')));
  }

  update(car: Posed, o: { inside: boolean; beacon: boolean; wet: boolean; panel: Panel }, dt: number): void {
    this.group.position.set(car.x, car.y, car.z);
    this.group.rotation.set(car.pitch, car.yaw, -car.roll);
    const k = Math.min(1, dt * 7);
    this.lean.pitch += (THREE.MathUtils.clamp(car.ax, -11, 8) * 0.0042 - this.lean.pitch) * k;
    this.lean.roll += (THREE.MathUtils.clamp(car.ay, -10, 10) * 0.006 - this.lean.roll) * k;
    this.body.rotation.set(this.lean.pitch, 0, this.lean.roll);
    this.outside.visible = !o.inside; this.inside.visible = o.inside;

    let i = 0;
    for (const z of AXLES) for (const x of [-1, 1]) this.wheels.setMatrixAt(i++, at.makeRotationFromEuler(bend.set(-car.rolled / WHEEL, z < 0 ? -car.steer : 0, 0, 'YXZ')).setPosition(x * (side(z, 0.5) - 0.095), WHEEL, z));
    this.wheels.instanceMatrix.needsUpdate = true;
    this.stop.color.set(car.braking ? '#ff2415' : '#5a100b');
    this.back.color.set(car.reversing ? '#ffffff' : '#80868b');

    // Two quick flashes on one side, then on the other.
    this.clock += dt;
    const t = (this.clock * 2.1) % 2, f = t % 1, lit = o.beacon && (f < 0.14 || (f > 0.24 && f < 0.38)), half = t < 1 ? 0 : 1;
    this.lenses.forEach((m, n) => { m.emissiveIntensity = lit && n === half ? 3.2 : o.beacon ? 0.25 : 0; });
    this.flares.forEach((s, n) => { s.visible = lit && n === half; });
    this.pool.visible = lit;
    this.pool.position.x = half ? 1.6 : -1.6;

    if (!o.inside) return;
    this.rim.rotation.z = -car.steer * 9;
    // Once across and back in 1.3 s, with a rest in between.
    this.wipe = o.wet || this.wipe > 0 ? (this.wipe + dt) % 2.2 : 0;
    if (!o.wet && this.wipe > 1.3) this.wipe = 0;
    for (const w of this.wipers) w.rotation.z = 0.04 + 1.6 * Math.sin(Math.min(1, this.wipe / 1.3) * Math.PI) ** 2;
    const text = JSON.stringify(o.panel) + o.beacon;
    if (text !== this.shown) { this.shown = text; this.dial(o.panel, o.beacon); }
    if (this.clock - this.mapped > 0.03) { this.mapped = this.clock; this.map.needsUpdate = true; } // the map is not drawn more often either (minimap.ts)
  }
  private mapped = -1;

  private dial({ kmh, gear, near, tram }: Panel, beacon: boolean): void {
    const c = this.cluster.getContext('2d')!, font = (w: number, s: number) => { c.font = `${w} ${s}px "Helvetica Neue", Arial, sans-serif`; };
    c.fillStyle = '#07090b'; c.fillRect(0, 0, 384, 160);
    const arc = (to: number, color: string) => { c.strokeStyle = color; c.lineWidth = 9; c.beginPath(); c.arc(82, 88, 62, 2.4, 2.4 + to * 4.62); c.stroke(); };
    arc(1, '#232b30'); arc(Math.min(1, kmh / 350), '#f0692b');
    c.strokeStyle = '#66737b'; c.lineWidth = 2;
    for (let v = 0; v <= 200; v += 20) { const a = 2.4 + (v / 200) * 4.62; c.beginPath(); c.moveTo(82 + Math.cos(a) * 51, 88 + Math.sin(a) * 51); c.lineTo(82 + Math.cos(a) * 45, 88 + Math.sin(a) * 45); c.stroke(); }
    c.textAlign = 'center'; c.fillStyle = '#f3f6f7'; font(600, 46); c.fillText(String(kmh), 82, 100);
    c.fillStyle = '#94a2aa'; font(400, 15); c.fillText('km/h', 82, 122);
    c.textAlign = 'left'; font(600, 26); ['P', 'R', 'D'].forEach((g, i) => { c.fillStyle = g === gear ? '#f3f6f7' : '#46525a'; c.fillText(g, 178 + i * 32, 38); });
    c.fillStyle = beacon ? '#ffb52e' : '#2a343a'; c.beginPath(); c.arc(352, 30, 9, 0, 7); c.fill();
    c.fillStyle = '#e4eaed'; font(500, 20); c.fillText(near, 178, 84, 196);
    c.fillStyle = '#94a2aa'; font(400, 17); c.fillText(tram, 178, 112, 196);
    this.dials.needsUpdate = true;
  }
}

function mesh(to: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, shadow = false): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  to.add(m);
  return m;
}
/** On the door: an arm, and the case rounded at the edges, with a turn signal along its outer edge. */
const mirrorCase = (s: Shapes, x: number) => s.add(new RoundedBoxGeometry(0.22, 0.04, 0.07, 2, 0.015), PLASTIC, [x * 0.99, 1.1, -1.29])
  .add(new RoundedBoxGeometry(0.2, 0.3, 0.1, 3, 0.03).rotateY(x * -0.22), PLASTIC, [x * 1.16, 1.23, -1.31]).add(new THREE.BoxGeometry(0.012, 0.16, 0.05).rotateY(x * -0.22), '#c9781a', [x * 1.262, 1.23, -1.33]);

/**
 * One headlamp unit, set into the nose where it turns into the side: a part across the front and one round the corner, both of dark glass.
 * `lit` is given each lit part, as a size, the frame of its piece of glass, and how far up from its middle.
 */
function lamp(x: number, lit?: (w: number, h: number, on: THREE.Matrix4, dy?: number, color?: string) => void, glass?: Shapes): void {
  const tilt = 0.24, pieces: [number, number, number, number][] = [[x * 0.57, -2.448, 0.32, 0], [x * 0.79, -2.408, 0.15, -x * 0.62]];
  for (const [px, pz, w, yaw] of pieces) {
    const on = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')).setPosition(px, 0.8, pz);
    glass?.add(new RoundedBoxGeometry(w, 0.15, 0.04, 2, 0.012).applyMatrix4(on), '#101418');
    if (!lit) continue;
    lit(w - 0.04, 0.022, on, 0.045); // the daytime strip along the top
    if (!yaw) for (const k of [-0.07, 0.05]) lit(0.07, 0.05, on.clone().multiply(new THREE.Matrix4().makeTranslation(k * x, 0, 0)), -0.02, '#e9f1fb');
  }
}

const FLARE = 0.06, dip = Math.asin((HUB - BOTTOM) / (ARCH + FLARE));
/** Where a door line can start: at the sill, or over the flare of a wheel. */
const over = (z: number) => Math.max(0.32, ...AXLES.map((a) => (Math.abs(z - a) < ARCH + FLARE ? HUB + Math.sqrt((ARCH + FLARE) ** 2 - (z - a) ** 2) + 0.005 : 0)));
/** Bumpers, wheel wells and their flares, mirrors, plates and door lines. */
function trim(): THREE.BufferGeometry {
  const s = new Shapes().add(wells(), '#060708', [0, 0, 0], true);
  s.box(1.3, 0.2, 0.05, '#0b0c0e', [0, 0.42, -2.475]).box(0.98, 0.1, 0.05, '#2b2f33', [0, 0.68, -2.47]);
  for (const x of [-1, 1]) lamp(x, undefined, s);
  s.box(1.84, 0.13, 0.1, PLASTIC, [0, 0.36, 2.48]).box(1.5, 0.06, 0.08, '#2a2d31', [0, 0.44, 2.49]);
  for (const x of [1, -1] as const) {
    for (const z of AXLES) {
      // A black plastic flare round each opening, standing just off the paint, down to the sill.
      const flare = new THREE.RingGeometry(ARCH, ARCH + FLARE, 32, 1, -dip, Math.PI + 2 * dip).rotateY(x * Math.PI / 2);
      s.add(flare, '#141517', [x * (side(z, 0.6) + 0.018), HUB, z]);
    }
    s.box(0.02, 0.03, 0.14, '#3a3e43', [x * 0.97, 1.0, -0.36]).box(0.02, 0.03, 0.14, '#3a3e43', [x * 0.972, 1.0, 0.08]); // door handles
    for (const z of [-1.45, -0.12, 1.02]) s.add(patch(x, z, z + 0.012, () => over(z), () => Math.min(1.72, top(z) - 0.12), 0.006), '#000');
    s.add(patch(x, -0.1, 2.3, () => 1.71, () => 1.725, 0.007), '#000'); // the rail of the sliding door
    mirrorCase(s, x);
  }
  for (const [z, y] of [[-2.505, 0.46], [2.54, 0.56]]) s.box(0.52, 0.11, 0.012, '#f4f4ef', [0, y, z]).box(0.045, 0.11, 0.016, '#1f4fa0', [-0.24, y, z]); // plates, without a number
  return s.build();
}

const look = new THREE.Vector3(), turned = new THREE.Quaternion(), bend = new THREE.Euler(), at = new THREE.Matrix4();
