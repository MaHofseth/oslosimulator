/** The player's own two hands on a handlebar, in the same uniform sleeves as the one that holds things. */
import * as THREE from 'three';
import { hand } from '../hands/hand';
import { FRAMES, turned } from './model';
import type { Make } from './physics';

/** In a hand: where the middle of the bar lies, and how the fingers go round it. */
const BAR = new THREE.Vector3(0.002, -0.0285, -0.083);
const FIST = { fingers: [[48, 84, 58, 2], [52, 86, 60, 0], [56, 86, 60, -2], [60, 86, 58, -4]], thumb: [[-0.041, -0.02, -0.046], [-0.034, -0.047, -0.068], [-0.008, -0.061, -0.083]] } as const;
/** One finger on the brake. */
const BRAKING = { ...FIST, fingers: [[20, 46, 34, 4], [30, 60, 40, 1], [56, 86, 60, -2], [60, 86, 58, -4]] } as const;
/** The wrist is a little higher than the bar, and the arm goes back, out and up to the elbow. */
const WRIST = 0.3;
const ARM: Record<Make, readonly [number, number, number]> = { bike: [0.2, 0.36, 0.9], scooter: [0.34, 0.16, 0.92] };

export class Grip {
  readonly group = new THREE.Group();
  private readonly bar = new THREE.Group();
  private readonly arms: Record<Make, { left: THREE.Group; right: THREE.Group; hold: THREE.Mesh[]; brake: THREE.Mesh[] }>;
  constructor() {
    const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    const make = (kind: Make) => {
      const { grip, along } = FRAMES[kind], way = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.atan2(along[2], along[0])), turn = way.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -WRIST));
      const arm = new THREE.Vector3(...ARM[kind]).normalize().applyQuaternion(turn.clone().invert()).toArray(), hold: THREE.Mesh[] = [], brake: THREE.Mesh[] = [], shapes = [hand({ ...FIST, arm } as never), hand({ ...BRAKING, arm } as never)];
      const side = (s: number) => {
        const g = new THREE.Group(), outer = new THREE.Group();
        shapes.forEach((geo, i) => { const m = new THREE.Mesh(geo, skin); m.quaternion.copy(turn); m.position.set(grip[0] - 0.008, grip[1], grip[2] - 0.003).sub(BAR.clone().applyQuaternion(turn)); (i ? brake : hold).push(m); g.add(m); });
        outer.scale.x = s; outer.add(g); this.bar.add(outer); // the left one is the right one in a mirror
        return outer;
      };
      return { right: side(1), left: side(-1), hold, brake };
    };
    this.arms = { bike: make('bike'), scooter: make('scooter') };
    this.bar.matrixAutoUpdate = false; this.group.add(this.bar); this.group.visible = false;
  }
  /** `busy`, 0 to 1: the right hand is off the bar, with something in it. */
  update(make: Make, steer: number, busy: number, braking: boolean): void {
    turned(make, steer, this.bar.matrix); this.bar.matrixWorldNeedsUpdate = true;
    for (const kind of ['bike', 'scooter'] as const) {
      const { left, right, hold, brake } = this.arms[kind];
      left.visible = kind === make; right.visible = kind === make && busy < 0.98;
      hold.forEach((m) => (m.visible = !braking)); brake.forEach((m) => (m.visible = braking));
      right.position.set(0.06 * busy, -0.3 * busy * busy, 0.12 * busy);
    }
  }
}
