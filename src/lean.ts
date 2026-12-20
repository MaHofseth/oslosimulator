import * as THREE from 'three';

/**
 * The same triangles in the same order, with corners that are alike in everything kept only once. The graphics card then works
 * each of them out once and not again for every triangle that meets there, and the picture is exactly the same.
 */
export function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.attributes.position.count, rows = Object.entries(g.attributes).map(([name, a]) => ({ name, a: a as THREE.BufferAttribute, words: (a.itemSize * a.array.BYTES_PER_ELEMENT) / 4, bits: new Uint32Array(a.array.buffer, a.array.byteOffset, (a.array.byteLength / 4) | 0) }));
  if (!n || g.index || rows.some((r) => r.words % 1)) return g;
  let room = 16; while (room < n * 2) room *= 2;
  const table = new Int32Array(room).fill(-1), first: number[] = [], to = new Uint32Array(n);
  const alike = (i: number, j: number) => { for (const { words, bits } of rows) for (let k = 0; k < words; k++) if (bits[i * words + k] !== bits[j * words + k]) return false; return true; };
  for (let i = 0; i < n; i++) {
    let h = 7;
    for (const { words, bits } of rows) for (let k = 0; k < words; k++) { h = Math.imul(h ^ bits[i * words + k], 0x9e3779b1); h ^= h >>> 15; }
    let at = h & (room - 1);
    while (table[at] >= 0 && !alike(first[table[at]], i)) at = (at + 1) & (room - 1);
    if (table[at] < 0) { table[at] = first.length; first.push(i); }
    to[i] = table[at];
  }
  for (const { name, a } of rows) {
    const size = a.itemSize, few = new (a.array.constructor as Float32ArrayConstructor)(first.length * size);
    first.forEach((i, k) => few.set((a.array as Float32Array).subarray(i * size, (i + 1) * size), k * size));
    g.setAttribute(name, new THREE.BufferAttribute(few, size, a.normalized));
  }
  return g.setIndex(new THREE.BufferAttribute(first.length > 65535 ? to : Uint16Array.from(to), 1));
}

const sight = new THREE.Frustum(), all = new THREE.Matrix4();
/** Whether any copy of an instanced mesh can be in a picture. Each is a ball of `reach` metres round its place. */
export function anywhere(mesh: THREE.InstancedMesh, camera: THREE.Camera, reach: number): boolean {
  sight.setFromProjectionMatrix(all.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
  const at = mesh.instanceMatrix.array, e = mesh.matrixWorld.elements, { planes } = sight;
  next: for (let i = 12, end = mesh.count * 16; i < end; i += 16) {
    const a = at[i], b = at[i + 1], c = at[i + 2], x = e[0] * a + e[4] * b + e[8] * c + e[12], y = e[1] * a + e[5] * b + e[9] * c + e[13], z = e[2] * a + e[6] * b + e[10] * c + e[14];
    for (let k = 0; k < 6; k++) { const { normal: n, constant } = planes[k]; if (n.x * x + n.y * y + n.z * z + constant < -reach) continue next; }
    return true;
  }
  return false;
}
/**
 * Copies that stand all round whoever looks: people, cars, trees. three.js draws all of them whenever the one ball round the lot
 * is in the picture, which it always is. With this they are left out of any picture, mirror or shadow that none of them is in.
 */
export function around<T extends THREE.InstancedMesh>(mesh: T, reach: number): T { mesh.userData.reach = reach; return mesh; }
/** How far the copies of a mesh extend at most from where they stand, with the size each of them has. */
export function extent({ geometry: g, instanceMatrix: { array: a }, count }: THREE.InstancedMesh): number {
  if (!g.boundingSphere) g.computeBoundingSphere();
  let most = 0; for (let i = 0; i < count * 16; i += 16) for (let k = i; k < i + 12; k += 4) most = Math.max(most, a[k] ** 2 + a[k + 1] ** 2 + a[k + 2] ** 2);
  return Math.sqrt(most) * (g.boundingSphere!.center.length() + g.boundingSphere!.radius);
}
/** Makes a renderer ask. Nothing that could be seen is left out. */
export function sparing(renderer: THREE.WebGLRenderer): void {
  const draw = renderer.renderBufferDirect;
  renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
    const { reach } = object.userData;
    if (reach === undefined || anywhere(object as THREE.InstancedMesh, camera, reach)) draw(camera, scene, geometry, material, object, group);
  };
}

/** For a group of things that are mostly hidden: where they are is only worked out for those that are seen, and for the others once they are. */
export function idle<T extends THREE.Object3D>(group: T): T {
  group.updateMatrixWorld = function (force) {
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) { if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; force = true; }
    for (const c of this.children) if (c.visible) c.updateMatrixWorld(force); else if (force) c.matrixWorldNeedsUpdate = true;
  };
  return group;
}
