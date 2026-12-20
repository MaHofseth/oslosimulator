import * as THREE from 'three';
import { SL18 } from './plan';

const W = 256, H = 384;
/** Where the pictures are taken: x to either side and height, metres back from the nose, how far they look down and out, and how wide. With a camera at the rear doors, how far back that is. */
export interface MirrorView { x: number; y: number; d: number; down: number; out: number; angle: number; rear?: number; sections: readonly { centre: number }[] }
/** The SL18's rear door camera sits just behind the last bellows, looking back at the last doors. */
export const SL18_VIEW: MirrorView = { x: 1.52, y: 2.86, d: 2.2, down: 0.2, out: 0.13, angle: 50, rear: 27.1, sections: SL18.sections };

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
  constructor(first: THREE.Object3D, last: THREE.Object3D, private readonly view: MirrorView = SL18_VIEW) {
    this.front = [-1, 1].map((side) => {
      const c = new THREE.PerspectiveCamera(view.angle, W / H, 0.1, 120);
      c.position.set(side * view.x, view.y, view.d - view.sections[0].centre);
      c.rotation.set(-view.down, Math.PI + side * view.out, 0, 'YXZ');
      first.add(c);
      return c;
    });
    this.rear = new THREE.PerspectiveCamera(72, W / H, 0.1, 60);
    last.add(this.rear);
  }

  /** Which side has its doors open: 1 right, -1 left, 0 none. */
  setDoors(side: number): void {
    if (side === this.open || this.view.rear === undefined) return;
    this.open = side;
    this.next = side > 0 ? 0 : 1; // the picture that changes is drawn first
    if (!side) { this.next = 0; return; }
    this.rear.position.set(side * 1.5, 2.8, this.view.rear - this.view.sections[this.view.sections.length - 1].centre);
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
