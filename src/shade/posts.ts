import * as THREE from 'three';
import { LAMP, LOW, TALL, type Rows } from './lamps';
import { Mesher, rgb, type Part } from '../world/mesh';

const IRON = rgb('#3a4043'), LIT = rgb('#ffffff'), ROOM = 400;

/** A post with its foot a little in the ground, its lamp at the middle, and its arm along x. */
function post({ high, arm }: typeof TALL): Part {
  const m = new Mesher(0, 0);
  m.post(-arm, -high - 0.6, 0, arm ? 0.085 : 0.055, high + 0.6 + (arm ? 0.3 : -0.1), IRON); m.post(-arm, -high - 0.6, 0, arm ? 0.13 : 0.09, 1.6, IRON);
  if (arm) { m.box(-arm / 2, 0.12, 0, 1, 0, 0.07, 0.07, arm + 0.1, IRON); m.box(0, 0.03, 0, 1, 0, 0.26, 0.1, 0.72, IRON); m.box(0, 0, 0, 1, 0, 0.2, 0.03, 0.6, LIT); }
  else { m.post(0, -0.1, 0, 0.17, 0.34, LIT, 8); m.post(0, 0.24, 0, 0.3, 0.07, IRON, 8); m.box(0, 0.31, 0, 1, 0, 0.36, 0.02, 0.36, IRON); }
  return m.part()!;
}
function hanging(): Part { const m = new Mesher(0, 0); m.post(0, 0.04, 0, 0.3, 0.16, IRON, 9); m.box(0, 0.19, 0, 1, 0, 0.4, 0.02, 0.4, IRON); m.post(0, 0.2, 0, 0.05, 0.3, IRON, 5); m.box(0, 0.01, 0, 1, 0, 0.36, 0.03, 0.36, LIT); return m.part()!; }

/** The posts and hanging lamps of the streets, near the eye and after dark only: by day the town looks as it always did. */
export class Posts {
  readonly group = new THREE.Group();
  private readonly tall: THREE.InstancedMesh; private readonly low: THREE.InstancedMesh; private readonly hung: THREE.InstancedMesh;
  private readonly wires: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  constructor() {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    // Whatever is white on them is the glass of the lamp.
    material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef airNight\ntotalEmissiveRadiance += step(.97, vColor.r) * vec3(1.7, 1.25, .75) * smoothstep(.32, .46, airNight);\n#endif'); };
    material.customProgramCacheKey = () => 'lamp posts';
    const make = (p: Part): THREE.InstancedMesh => {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p.pos, 3)).setAttribute('normal', new THREE.BufferAttribute(p.nor!, 4, true)).setAttribute('color', new THREE.BufferAttribute(p.col!, 4, true)); g.setIndex(new THREE.BufferAttribute(p.idx!, 1));
      const m = new THREE.InstancedMesh(g, material, ROOM); m.count = 0; m.frustumCulled = false; this.group.add(m); return m;
    };
    this.tall = make(post(TALL)); this.low = make(post(LOW)); this.hung = make(hanging());
    this.wires = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROOM * 12), 3).setUsage(THREE.DynamicDrawUsage)), new THREE.LineBasicMaterial({ color: '#23272b' }));
    this.wires.frustumCulled = false; this.group.add(this.wires); this.group.visible = false;
  }
  set(posts: Rows, hung: Rows): void {
    this.tall.count = this.low.count = this.hung.count = 0;
    const put = (m: THREE.InstancedMesh, d: Float32Array, i: number): void => { if (m.count < ROOM) m.setMatrixAt(m.count++, AT.set(d[i + 3], 0, -d[i + 4], d[i], 0, 1, 0, d[i + 1], d[i + 4], 0, d[i + 3], d[i + 2], 0, 0, 0, 1)); };
    for (let n = 0; n < posts.count; n++) put(posts.data[n * LAMP + 6] > 6 ? this.tall : this.low, posts.data, n * LAMP);
    const line = this.wires.geometry.attributes.position as THREE.BufferAttribute, d = hung.data; let k = 0;
    for (let n = 0; n < Math.min(hung.count, ROOM); n++) {
      const i = n * LAMP; put(this.hung, d, i);
      for (const [side, far] of [[1, d[i + 6]], [-1, d[i + 7]]]) { line.setXYZ(k++, d[i], d[i + 1] + 0.5, d[i + 2]); line.setXYZ(k++, d[i] + d[i + 3] * side * far, d[i + 1] + 1.1, d[i + 2] + d[i + 4] * side * far); }
    }
    this.wires.geometry.setDrawRange(0, k); line.needsUpdate = true;
    for (const m of [this.tall, this.low, this.hung]) m.instanceMatrix.needsUpdate = true;
  }
}
const AT = new THREE.Matrix4();
