import * as THREE from 'three';
import type { Part } from '../../mesh';
import { GRAINS } from '../gravlund/look';

const STEP = 6, up = new THREE.Vector3(0, 1, 0);
/** Many copies of one thing: those within `reach` metres are drawn whole, and those further off plainer, or not at all if there is nothing plainer. Only the near ones throw a shadow. */
export class Copies {
  private readonly at: Float32Array;
  private last = [1e6, 1e6];
  readonly meshes: THREE.InstancedMesh[];
  /** `list` has six numbers for each copy: x, y, z, the way it points along x and z, and how much it is stretched that way. */
  constructor(list: readonly number[], whole: THREE.BufferGeometry, plain: THREE.BufferGeometry | undefined, mat: THREE.Material, private readonly reach: number) {
    const n = list.length / 6, m = new THREE.Matrix4(), q = new THREE.Quaternion(); this.at = new Float32Array(n * 16);
    for (let i = 0; i < n; i++) { const [x, y, z, dx, dz, k] = list.slice(i * 6, i * 6 + 6); m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, -Math.atan2(dz, dx)), new THREE.Vector3(k, 1, 1)).toArray(this.at, i * 16); }
    this.meshes = [whole, plain].filter((g) => !!g).map((g, i) => { const o = new THREE.InstancedMesh(g, mat, n); (o.instanceMatrix.array as Float32Array).set(this.at); o.castShadow = i === 0; o.receiveShadow = true; o.computeBoundingSphere(); o.count = 0; o.visible = false; return o; });
  }
  update(x: number, z: number): void {
    if (Math.hypot(x - this.last[0], z - this.last[1]) < STEP) return; this.last = [x, z];
    const { at, meshes } = this, n = meshes.map(() => 0);
    for (let i = 0; i < at.length; i += 16) { const k = Math.hypot(at[i + 12] - x, at[i + 14] - z) < this.reach ? 0 : 1; if (meshes[k]) meshes[k].instanceMatrix.array.set(at.subarray(i, i + 16), n[k]++ * 16); }
    meshes.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; });
  }
}

/** Several parts as one, each with its own grain (see GRAINS): one mesh is drawn far quicker than four. */
export function together(list: readonly (readonly [Part | undefined, keyof typeof GRAINS])[]): Part | undefined {
  const l = list.filter((q): q is readonly [Part, keyof typeof GRAINS] => !!q[0]); if (!l.length) return undefined;
  const n = l.reduce((s, [p]) => s + p.pos.length / 3, 0), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), idx = new Uint32Array(l.reduce((s, [p]) => s + p.idx!.length, 0)); let v = 0, k = 0;
  for (const [p, grain] of l) {
    pos.set(p.pos, v * 3); nor.set(p.nor!, v * 4); col.set(p.col!, v * 4); const count = p.pos.length / 3; for (let i = 0; i < count; i++) col[(v + i) * 4 + 3] = GRAINS[grain] * 32;
    for (let i = 0; i < p.idx!.length; i++) idx[k++] = p.idx![i] + v; v += count;
  }
  const c = l.map(([p]) => p.sphere), mid = [0, 1, 2].map((a) => c.reduce((s, q) => s + q[a], 0) / c.length); return { pos, nor, col, idx, sphere: [mid[0], mid[1], mid[2], Math.max(...c.map((q) => Math.hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]) + q[3]))] };
}
