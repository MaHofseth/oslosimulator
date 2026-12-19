import * as THREE from 'three';
import { K, SECTIONS } from './sl18';

const W = 256, H = 384;
/** Where the rear door camera sits: just behind the last bellows, looking back at the last doors. */
const REAR = 27.1;

/**
 * Two pictures side by side. Driving, they come from the cameras on the arms behind the windscreen, looking back along
 * both sides. With the doors open, the one away from the platform gives way to a camera at the rear doors.
 * The pictures are flipped where they are shown (see the mirror screen in cab.ts), as in a mirror.
 */
export class Mirrors {
  private readonly target = new THREE.WebGLRenderTarget(W * 2, H, { type: THREE.HalfFloatType });
  readonly material = new THREE.MeshBasicMaterial({ map: this.target.texture, fog: false });
  /** Left, right. */
  private readonly front: THREE.PerspectiveCamera[];
  private readonly rear: THREE.PerspectiveCamera;
  private next = 0;
  /** The side with open doors, or 0. */
  private open = 0;
  private readonly clear = new THREE.Color();

  /** `first` and `last` are the end sections, which carry the cameras. */
  constructor(first: THREE.Object3D, last: THREE.Object3D) {
    this.front = [-1, 1].map((side) => {
      const c = new THREE.PerspectiveCamera(50, W / H, 0.1, 120);
      c.position.set(side * 1.52, 2.86, (2.2 - SECTIONS[0].centre) * K);
      c.rotation.set(-0.2, Math.PI + side * 0.13, 0, 'YXZ');
      first.add(c);
      return c;
    });
    this.rear = new THREE.PerspectiveCamera(72, W / H, 0.1, 60);
    last.add(this.rear);
  }

  /** Which side has its doors open: 1 right, -1 left, 0 none. */
  setDoors(side: number): void {
    if (side === this.open) return;
    this.open = side;
    this.next = side > 0 ? 0 : 1; // the picture that changes is drawn first
    if (!side) { this.next = 0; return; }
    this.rear.position.set(side * 1.5, 2.8, (REAR - SECTIONS[4].centre) * K);
    this.rear.rotation.set(-0.36, Math.PI + side * 0.06, 0, 'YXZ');
  }

  /** Draws one of the two pictures, in turn. The caller has already made the tram fit to be seen from outside. */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    const i = this.next, t = this.target, camera = this.open && i === (this.open > 0 ? 0 : 1) ? this.rear : this.front[i];
    this.next = 1 - i;
    const target = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate, matrices = scene.matrixWorldAutoUpdate, alpha = renderer.getClearAlpha(), autoClear = renderer.autoClear;
    renderer.getClearColor(this.clear);
    renderer.shadowMap.autoUpdate = false;
    scene.matrixWorldAutoUpdate = false; // last frame's will do for everything but the tram
    renderer.autoClear = true;
    if (scene.fog) renderer.setClearColor(scene.fog.color, 1); // the sky is beyond the range of these cameras
    t.viewport.set(i * W, 0, W, H); t.scissor.copy(t.viewport); t.scissorTest = true;
    renderer.setRenderTarget(t);
    renderer.render(scene, camera);
    renderer.setRenderTarget(target);
    renderer.setClearColor(this.clear, alpha);
    renderer.autoClear = autoClear;
    scene.matrixWorldAutoUpdate = matrices;
    renderer.shadowMap.autoUpdate = shadows;
  }
}
