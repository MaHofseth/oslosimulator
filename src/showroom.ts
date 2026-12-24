/**
 * The vehicles behind the first page of the start menu, drawn from the models of the game itself: the one chosen large and
 * live, and a picture of each for its card. It borrows the game's renderer while the menu is up.
 */
import * as THREE from 'three';
import { CarModel } from './car/model';
import type { Choosable, Livery } from './livery';
import type { Cars } from './sim/cars';
import { Sky } from './shade';
import { Tram } from './sim/tram';
import type { RailView } from './sim/types';
import { Vehicle } from './vehicle';
import { drawnAs, type TramKind } from './vehicle/kinds';
import { RAIL } from './vehicle/plan';

const FLOOR = '#111b21', CARD = '#1d2b33', FOV = 26, TILT = 0.17;
/** From ahead and to its right, where the doors of every one of them are. */
const YAW = 0.62;
/** More from ahead, for pictures on the cards and narrow screens: a long tram then fills more of them. */
const AHEAD = 0.36;
/** A train of six cars is seen from ahead always, and its floor and rails are drawn out as far as it is longer than this. */
const LONG = 60;
/** Dead straight, level rails. */
const RAILS: RailView = { pose: (s) => ({ x: 0, y: 0, z: -s, dx: 0, dz: -1 }), height: () => 0, grade: () => 0, curvature: () => 0, limit: () => 30, limitOver: () => 30, nextLimit: () => undefined, end: Infinity } as RailView;

export interface Size { long: number; wide: number; high: number }
/** Where a camera has to be to fill `w` by `h` pixels with a box standing on the floor, seen from `yaw` round it: how far off, and how many pixels its middle then lies from that of the box's picture. `focus` is the focal length in pixels. */
export function frame({ long, wide, high }: Size, yaw: number, tilt: number, focus: number, w: number, h: number): { off: number; x: number; y: number } {
  const sin = Math.sin(yaw), cos = Math.cos(yaw), up = Math.sin(tilt), flat = Math.cos(tilt), corners: number[][] = [];
  for (const x of [-wide / 2, wide / 2]) for (const y of [-high / 2, high / 2]) for (const z of [-long / 2, long / 2]) {
    const near = x * sin - z * cos; // towards the camera, along the floor
    corners.push([-x * cos - z * sin, y * flat - near * up, near * flat + y * up]);
  }
  let off = long * 3, box = [0, 0, 0, 0];
  for (let i = 0; i < 12; i++) {
    const at = corners.map(([x, y, z]) => [(x * focus) / (off - z), (-y * focus) / (off - z)]), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
    box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    off = Math.max(long * 0.5 + 1, off * Math.max((box[1] - box[0]) / w, (box[3] - box[2]) / h));
  }
  return { off, x: (box[0] + box[1]) / 2, y: (box[2] + box[3]) / 2 };
}

interface Exhibit { group: THREE.Object3D; size: Size; tick(dt: number, shown: Choosable): void }

export class Showroom {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 400);
  /** For the cards: straight at the front, flat. */
  private readonly face = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 100);
  private readonly light: ReturnType<typeof Sky.studio>;
  private readonly floor = new THREE.Group(); private readonly rails: THREE.Object3D; private readonly glow: THREE.Object3D;
  /** Dark and soft under the vehicle, where little light gets in: without it the lamp lit the floor under the sills, a hole in the shadow. */
  private readonly under = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blot(), color: '#000', transparent: true, opacity: 0.92, depthWrite: false, fog: false, toneMapped: false }));
  private readonly made = new Map<TramKind | 'car', Exhibit>();
  private shown: Choosable = 'standard'; private cars: Cars = 3;
  private readonly pending: { id: Choosable; to: HTMLCanvasElement }[] = [];
  /** How far it has been turned by hand, how much is left of the turn it comes in with, and the time for its swaying. */
  private turned = 0; private entering = 0; private clock = 0;
  private ready = false;

  /** `stage` is the part of the page that the vehicle should fill. */
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly stage: HTMLElement, private readonly still: () => boolean) {
    this.light = Sky.studio(this.scene, FLOOR);
    const plain = { transparent: true, depthWrite: false, fog: false, toneMapped: false };
    const glow = this.glow = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spot(), ...plain }));
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(140, 140).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.5, transparent: true, depthWrite: false, fog: false }));
    shade.receiveShadow = true;
    const rails = this.rails = new THREE.Mesh(track(), new THREE.MeshBasicMaterial({ vertexColors: true, ...plain }));
    glow.renderOrder = -3; rails.renderOrder = -2; shade.renderOrder = -1;
    glow.position.y = -0.02; shade.position.y = 0.01;
    this.under.renderOrder = 2; this.under.position.y = 0.012; // after the beacon's glow on the floor, which would light it up
    this.floor.add(glow, rails, this.under); this.scene.add(this.floor, shade);

    let held: number | undefined;
    stage.addEventListener('pointerdown', (e) => { held = e.clientX; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', (e) => { if (held !== undefined) { this.turned += (e.clientX - held) * 0.008; held = e.clientX; } }); // the model follows the hand: the camera goes round the other way
    for (const end of ['pointerup', 'pointercancel']) stage.addEventListener(end, () => { held = undefined; });
  }

  /** Puts another one on the floor; the MX3000 with as many cars as are asked for. */
  show(id: Choosable, cars: Cars = 3): void {
    if (id === this.shown && (cars === this.cars || id !== 'mx3000') && this.ready) { this.cars = cars; return; }
    this.cars = cars;
    this.shown = id; this.turned = 0; this.entering = this.still() ? 0 : 0.5;
  }
  /** Draws a picture of it, as soon as there is time. */
  picture(id: Choosable, to: HTMLCanvasElement): void { this.pending.push({ id, to }); }

  /** The models are built once, when first seen. */
  private exhibit(id: Choosable): Exhibit {
    const key = id === 'car' ? 'car' : drawnAs(id, this.cars);
    let e = this.made.get(key);
    if (!e) { this.made.set(key, e = key === 'car' ? van() : tram(key)); this.scene.add(e.group); }
    return e;
  }
  private place(id: Choosable, dt: number): Exhibit {
    const e = this.exhibit(id);
    for (const other of this.made.values()) other.group.visible = other === e;
    this.rails.visible = id !== 'car';
    this.rails.scale.z = this.glow.scale.z = Math.max(1, e.size.long / LONG);
    this.under.scale.set(e.size.wide + 0.7, 1, e.size.long + 1); // solid over the whole underside, fading out beyond it
    e.tick(dt, id);
    return e;
  }
  /** Points the camera so that the box fills so much of the page, given in pixels of a picture `full` across and high. */
  private aim(size: Size, yaw: number, full: [number, number], at: { x: number; y: number; w: number; h: number }): void {
    const { camera } = this, focus = full[1] / 2 / Math.tan((FOV * Math.PI) / 360), { off, x, y } = frame(size, yaw, TILT, focus, at.w, at.h);
    camera.aspect = full[0] / full[1];
    camera.far = Math.max(400, off + size.long); // setViewOffset below brings the projection up to date
    camera.setViewOffset(full[0], full[1], full[0] / 2 + x - at.x, full[1] / 2 + y - at.y, full[0], full[1]);
    camera.position.set(Math.sin(yaw) * Math.cos(TILT) * off, size.high / 2 + Math.sin(TILT) * off, -Math.cos(yaw) * Math.cos(TILT) * off);
    camera.lookAt(0, size.high / 2, 0);
    // The lamp stays where it is when the view is turned, so the shadow stays put under the vehicle instead of swinging round
    // it; from where it shone at the first view, a little higher so the shadow lies close.
    this.light.from(Math.sin(YAW + 0.75), 1.4, -Math.cos(YAW + 0.75), Math.max(21, size.long / 2 + 4));
  }

  /** Once a frame while the page is up. */
  frame(dt: number): void {
    const { renderer, scene, camera } = this, full: [number, number] = [innerWidth, innerHeight], r = this.stage.getBoundingClientRect();
    const next = this.ready ? this.pending.shift() : undefined; // one a frame, as a new model takes a moment to build
    if (next) this.take(next.id, next.to, full);
    this.clock += this.still() ? 0 : dt; this.entering *= Math.exp(-dt * 3.2);
    const { size } = this.place(this.shown, this.still() ? 0 : dt), yaw = ((r.width < r.height * 1.3 && this.shown !== 'car') || size.long > LONG ? AHEAD : YAW) + this.turned + this.entering + 0.16 * Math.sin(this.clock * 0.28);
    const share = this.shown === 'car' ? 0.66 : 0.94; // or the van would look larger than a tram
    if (r.width < 20 || r.height < 20) return;
    this.aim(size, yaw, full, { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width * share, h: r.height * share });
    this.floor.visible = true; scene.background = tint.set(FLOOR);
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    this.ready = true;
  }

  /** In a corner of the window, and from there onto the card. What is drawn next covers it before anybody has seen it. */
  private take(id: Choosable, to: HTMLCanvasElement, full: [number, number]): void {
    const { renderer, scene } = this, w = Math.min(200, full[0]), h = w / 2, dots = renderer.getPixelRatio();
    const { size } = this.place(id, 0), face = this.face, half = (size.high / 2) / (id === 'car' ? 0.62 : 0.86);
    // Its face, flat and straight on, with no perspective: that is what tells them apart. Lit from in front, a little from the right.
    face.top = half; face.bottom = -half; face.left = -half * (w / h); face.right = half * (w / h); face.far = size.long + 60;
    face.position.set(0, size.high / 2, -size.long / 2 - 30); face.lookAt(0, size.high / 2, 0); face.updateProjectionMatrix();
    this.light.from(Math.sin(0.45), 1.1, -Math.cos(0.45));
    this.floor.visible = false; scene.background = tint.set(CARD);
    renderer.setRenderTarget(null);
    renderer.setScissorTest(true); renderer.setScissor(0, 0, w, h); renderer.setViewport(0, 0, w, h);
    renderer.render(scene, face);
    to.width = Math.round(w * dots); to.height = Math.round(h * dots);
    to.getContext('2d')!.drawImage(renderer.domElement, 0, renderer.domElement.height - to.height, to.width, to.height, 0, 0, to.width, to.height);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, ...full);
    to.classList.add('in');
  }
}
const tint = new THREE.Color();

/** What the signs say: a line each has run on. The 9 went to Jar when the SL79 was new. */
const SIGNS: Record<Livery, [string, string]> = { standard: ['12', 'Majorstuen'], sl95: ['13', 'Bekkestua'], sl79: ['19', 'Majorstuen'], original79: ['9', 'Jar'], christmas: ['', 'God jul'], christmas79: ['', 'God jul'], mx3000: ['5', 'Vestli'] };
function tram(of: TramKind): Exhibit {
  const vehicle = new Vehicle(RAILS, of), { sections } = of.plan, long = sections.at(-1)!.to, t = new Tram(RAILS, 'clear', of.drive);
  t.s = long / 2;
  vehicle.update(t, 30, false, 0);
  vehicle.group.position.y = -RAIL;
  let livery: Choosable | undefined;
  return {
    group: vehicle.group, size: { long, wide: 2.65, high: 4 },
    tick(dt, shown) {
      if (shown !== livery && shown !== 'car') { livery = shown; vehicle.setLivery(shown); vehicle.setDestination(...SIGNS[shown]); }
      vehicle.twinkle(dt);
    },
  };
}
function van(): Exhibit {
  const model = new CarModel(document.createElement('canvas')), at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, ax: 0, ay: 0, rolled: 0, steer: 0, braking: false, reversing: false };
  return { group: model.group, size: { long: 4.95, wide: 2.1, high: 2.05 }, tick: (dt) => model.update(at, { inside: false, beacon: dt > 0, wet: false, panel: { kmh: 0, gear: 'P', near: '', tram: '' } }, dt) };
}

/** A pool of light on the floor that fades into the page. */
function spot(): THREE.Texture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 256;
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, a] of [[0, 1], [0.25, 0.7], [0.55, 0.22], [1, 0]]) r.addColorStop(at, `rgb(62 88 104 / ${a})`);
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** A rounded patch that fades out to its edges, blurred by a canvas shadow (which every browser draws). */
function blot(): THREE.Texture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, far = 1000;
  c.width = c.height = 128;
  Object.assign(g, { shadowColor: '#000', shadowBlur: 12, shadowOffsetX: far, fillStyle: '#000' });
  g.beginPath(); g.roundRect(18 - far, 16, 92, 96, 14); g.fill();
  return new THREE.CanvasTexture(c);
}
/** Two rails that fade out ahead and behind. */
function track(): THREE.BufferGeometry {
  const at: number[] = [], color: number[] = [], ends = [-34, -19, 19, 34], seen = [0, 0.75, 0.75, 0];
  for (const x of [-0.7525, 0.7525]) for (let i = 0; i < 3; i++) for (const [k, s] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) {
    at.push(x + s * 0.035, 0, ends[k]); color.push(0.42, 0.5, 0.55, seen[k]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  g.setIndex(Array.from({ length: at.length / 3 }, (_, i) => i).reverse()); // facing up
  return g;
}
