/** The gun carried on foot: how it looks in the hand, and how fast it fires. What it hits is up to the traffic. */
import * as THREE from 'three';
import { Shapes } from '../world/traffic/models';

const PAUSE = 0.22, FLASH = 0.05; // seconds between shots, and of light at the muzzle

type Ring = [x: number, y: number, z: number, across: number, up: number, color: string];
const SKIN = '#d9a98a', CREASE = '#c08467', TIP = '#e0a084', NAIL = '#e9bda8', CLOTH = '#1c2533', FOLD = '#141b26', BRAID = '#94783c', SHIRT = '#dfe3e6';

/** A right hand round the grip, with the end of a uniform sleeve, all in one mesh. Each part is a smooth tube through rings. */
function hand(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], index: number[] = [], UP = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3(), c = new THREE.Color(), d = new THREE.Color();
  /** `steps` rings from one to the next. `dark` shades the upper and lower side, where a finger lies against its neighbour. `round` ends are domes, others flat. */
  const tube = (rings: Ring[], sides: number, steps = 2, dark = 0, round = true): void => {
    const curve = new THREE.CatmullRomCurve3(rings.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal'), n = (rings.length - 1) * steps, first = pos.length / 3;
    const along = Array.from({ length: n + 1 }, (_, i) => [i / n, 1, 0]);
    if (round) { along.unshift([0, 0.4, -0.9], [0, 0.8, -0.55]); along.push([1, 0.8, 0.55], [1, 0.4, 0.9]); }
    for (const [at, size, out] of along) {
      const i = Math.min(rings.length - 2, Math.floor(at * (rings.length - 1) + 1e-6)), w = at * (rings.length - 1) - i, a = rings[i], b = rings[i + 1];
      const across = a[3] + (b[3] - a[3]) * w, up = a[4] + (b[4] - a[4]) * w;
      curve.getPoint(at, p); curve.getTangent(at, t); s.crossVectors(UP, t).normalize(); u.crossVectors(t, s);
      p.addScaledVector(t, out * Math.min(across, up)); c.set(a[5]).lerp(d.set(b[5]), w);
      for (let j = 0; j < sides; j++) {
        const x = Math.cos((j / sides) * Math.PI * 2) * across * size, y = Math.sin((j / sides) * Math.PI * 2), h = y * up * size, shade = 1 - dark * y ** 4;
        pos.push(p.x + s.x * x + u.x * h, p.y + s.y * x + u.y * h, p.z + s.z * x + u.z * h); col.push(c.r * shade, c.g * shade, c.b * shade);
      }
    }
    const last = first + (along.length - 1) * sides;
    for (let k = first; k < last; k += sides) for (let j = 0; j < sides; j++) { const l = (j + 1) % sides; index.push(k + j, k + l, k + sides + j, k + l, k + sides + l, k + sides + j); }
    for (let j = 1; j < sides - 1; j++) index.push(first, first + j + 1, first + j, last, last + j, last + j + 1);
  };
  const nail = (x: number, y: number, z0: number, z1: number, h: number): void => tube([[x + 0.001, y, z0, 0.0008, h * 0.6, NAIL], [x, y, z0 * 0.7 + z1 * 0.3, 0.0012, h, NAIL], [x + 0.001, y, z1, 0.001, h * 0.8, NAIL]], 6, 1, 0, false);

  tube([[0.026, -0.052, 0.104, 0.021, 0.026, SKIN], [0.02, -0.046, 0.08, 0.018, 0.034, SKIN], [0.022, -0.046, 0.045, 0.016, 0.038, SKIN], [0.026, -0.046, 0.016, 0.012, 0.035, CREASE]], 12); // back of the hand
  for (const [y, r, back] of [[-0.043, 0.0098, 0], [-0.0605, 0.0095, -0.001], [-0.0765, 0.0082, -0.005]]) { // three fingers round the front of the grip, which leans
    const z = 0.218 * (y + 0.042);
    tube([[0.03, y, 0.02 + z, r, r, SKIN], [0.029, y, 0.002 + z, r, r, CREASE], [0.018, y, -0.0085 + z, r, r, SKIN], [-0.008, y, -0.0095 + z, r, r, SKIN], [-0.0215, y, 0.001 + z, r, r, CREASE], [-0.0215, y, 0.013 + z + back, r * 0.88, r * 0.9, TIP]], 10, 2, 0.35);
    nail(-0.0213 - r * 0.88, y + 0.001, 0.0185 + z + back, 0.0095 + z + back, r * 0.5);
  }
  tube([[0.028, -0.024, 0.025, 0.009, 0.0105, SKIN], [0.027, -0.014, 0.004, 0.0095, 0.0098, CREASE], [0.022, -0.011, -0.018, 0.0085, 0.009, SKIN], [0.018, -0.015, -0.036, 0.0078, 0.0084, CREASE], [0.008, -0.021, -0.05, 0.0072, 0.008, SKIN], [-0.002, -0.023, -0.053, 0.006, 0.007, TIP]], 10, 2, 0.15); // forefinger, on the guard
  tube([[0.016, -0.056, 0.09, 0.018, 0.026, SKIN], [0.003, -0.044, 0.066, 0.018, 0.029, SKIN], [-0.0135, -0.021, 0.042, 0.0115, 0.017, SKIN], [-0.0215, -0.0085, 0.018, 0.0095, 0.0105, CREASE], [-0.0215, -0.0055, -0.003, 0.009, 0.0098, SKIN], [-0.0205, -0.005, -0.012, 0.0078, 0.0088, TIP]], 10, 2); // thumb, along the frame
  tube([[-0.012, -0.027, 0.045, 0.01, 0.017, SKIN], [0, -0.03, 0.058, 0.012, 0.02, SKIN], [0.014, -0.031, 0.058, 0.013, 0.022, SKIN], [0.025, -0.034, 0.036, 0.011, 0.022, SKIN]], 12, 2); // the web between them, behind the grip
  nail(-0.0292, -0.0015, 0.001, -0.0125, 0.0052);

  // The arm goes out to the right more than down, so that the sleeve leaves the picture at the corner.
  const sleeve = (rings: [along: number, r: number, color: string][]): void => tube(rings.map(([l, r, color]) => [0.018 + l * 0.66, -0.052 - l * 0.14, 0.094 + l * 0.74, r * 0.86, r, color]), 16, 1, 0, false);
  sleeve([[0, 0.033, SHIRT], [0.016, 0.0335, SHIRT]]);
  sleeve([[0.01, 0.035, FOLD], [0.0105, 0.039, CLOTH], [0.048, 0.04, CLOTH], [0.05, 0.0375, FOLD], [0.07, 0.041, CLOTH], [0.095, 0.0415, FOLD], [0.12, 0.0445, CLOTH], [0.16, 0.0455, FOLD], [0.23, 0.05, CLOTH]]);
  sleeve([[0.035, 0.0405, BRAID], [0.039, 0.0406, BRAID]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

export class Gun {
  readonly group = new THREE.Group();
  /** In the hand, and not put away. */
  out = false;
  private readonly flash: THREE.Mesh;
  private readonly arm = new THREE.Group();
  private since = Infinity;
  private raised = 0;

  constructor() {
    const gun = new Shapes(), part = (color: string, w: number, h: number, l: number, x: number, y: number, z: number, tilt = 0) => gun.add(new THREE.BoxGeometry(w, h, l).rotateX(tilt), color, [x, y, z]);
    part('#2b3034', 0.028, 0.032, 0.19, 0, 0.03, -0.05); // slide
    part('#16191b', 0.026, 0.018, 0.16, 0, 0.006, -0.045); // frame
    part('#0a0b0c', 0.012, 0.012, 0.012, 0, 0.032, -0.148); // muzzle
    part('#16191b', 0.006, 0.01, 0.008, 0, 0.051, -0.135); part('#16191b', 0.02, 0.009, 0.008, 0, 0.05, 0.035); // sights
    part('#1d2022', 0.026, 0.1, 0.042, 0, -0.042, 0.022, 0.22); // grip
    part('#16191b', 0.008, 0.006, 0.045, 0, -0.03, -0.025); part('#16191b', 0.008, 0.032, 0.006, 0, -0.016, -0.046); // guard
    const solid = (geometry: THREE.BufferGeometry, roughness: number, metalness: number) => this.arm.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness })));
    solid(gun.build(), 0.5, 0.2); solid(hand(), 0.75, 0);
    this.flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: '#ffe08a', toneMapped: false }));
    this.flash.position.set(0, 0.032, -0.18); this.flash.visible = false;
    this.arm.add(this.flash); this.group.add(this.arm);
    this.group.visible = false;
  }

  /** Pulls the trigger. False while it is still too soon after the last shot. */
  fire(): boolean {
    if (!this.out || this.since < PAUSE) return false;
    this.since = 0;
    return true;
  }

  /** Every frame on foot: held before the camera, lifted when taken out, thrown back a little by every shot. */
  update(dt: number, camera: THREE.Camera, walked: number): void {
    this.since += dt;
    this.raised += Math.max(-dt * 5, Math.min(dt * 5, (this.out ? 1 : 0) - this.raised));
    this.group.visible = this.raised > 0;
    if (!this.group.visible) return;
    const kick = Math.exp(-this.since * 14), low = 1 - this.raised;
    this.group.position.copy(camera.position); this.group.quaternion.copy(camera.quaternion);
    // A tall phone screen is narrower than the usual place, so there it is held further in.
    const x = Math.min(0.13, 0.23 / camera.projectionMatrix.elements[0]);
    this.arm.position.set(x, -0.13 + Math.sin(walked * 4.2) * 0.005 - low * 0.25, -0.42 + kick * 0.05);
    this.arm.rotation.set(kick * 0.28 - low * 0.8, 0.07, 0);
    this.flash.visible = this.since < FLASH;
    this.flash.rotation.z = walked * 50 + this.since * 90;
  }
}
