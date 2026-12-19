import * as THREE from 'three';

const W = 224, H = 320, FAR = 110;

/** The two door mirrors, drawn in turn, one a frame. */
export class CarMirrors {
  private readonly target = new THREE.WebGLRenderTarget(W * 2, H, { type: THREE.HalfFloatType });
  readonly material = new THREE.MeshBasicMaterial({ map: this.target.texture, fog: false });
  private readonly cameras: THREE.PerspectiveCamera[];
  private readonly clear = new THREE.Color();
  private next = 0;

  constructor(body: THREE.Object3D) {
    this.cameras = [-1, 1].map((x) => {
      const c = new THREE.PerspectiveCamera(42, W / H, 0.1, FAR);
      c.position.set(x * 1.18, 1.23, -1.2);
      c.rotation.set(-0.05, Math.PI + x * 0.15, 0, 'YXZ');
      body.add(c);
      return c;
    });
  }

  /** The glass of one mirror, turned to the driver. Flipped, as the picture in a mirror is. */
  pane(x: 1 | -1): THREE.BufferGeometry {
    const g = new THREE.PlaneGeometry(0.17, 0.26).rotateY(x * -0.22).translate(x * 1.15, 1.23, -1.255), uv = g.getAttribute('uv'), from = x < 0 ? 0 : 0.5;
    for (let i = 0; i < uv.count; i++) uv.setX(i, from + (1 - uv.getX(i)) * 0.5);
    return g;
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    const i = this.next, t = this.target, target = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate, matrices = scene.matrixWorldAutoUpdate, alpha = renderer.getClearAlpha(), autoClear = renderer.autoClear;
    this.next = 1 - i;
    renderer.getClearColor(this.clear);
    renderer.shadowMap.autoUpdate = false;
    scene.matrixWorldAutoUpdate = false; // last frame's will do for everything but the car
    renderer.autoClear = true;
    if (scene.fog) renderer.setClearColor(scene.fog.color, 1);
    t.viewport.set(i * W, 0, W, H); t.scissor.copy(t.viewport); t.scissorTest = true;
    renderer.setRenderTarget(t);
    renderer.render(scene, this.cameras[i]);
    renderer.setRenderTarget(target);
    renderer.setClearColor(this.clear, alpha);
    renderer.autoClear = autoClear;
    scene.matrixWorldAutoUpdate = matrices;
    renderer.shadowMap.autoUpdate = shadows;
  }
}
