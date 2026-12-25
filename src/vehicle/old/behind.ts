/**
 * What the driver of an older tram sees when looking back: through the glass of the partition into the saloon, and beside it down on
 * the steps of the first door. From the seat the first section is not drawn, as its skin would lie in front of the cab's own walls.
 * So these are the same shapes, material and light as the section's own, but only those triangles that lie behind the partition or
 * by the steps: no corner is stored twice, and no shader is new.
 */
import * as THREE from 'three';
import type { Built } from '../kinds';

/** Where the partition stands: metres back from the nose, how far it reaches to the right of the middle, and the floor there. */
export interface Behind { back: number; right: number; floor: number }

/** `large`: longer than a hand's breadth across or along the car, as walls and ceilings are and rails are not. */
function some(g: THREE.BufferGeometry, keep: (mid: THREE.Vector3, inwards: boolean, large: boolean, own: THREE.Box3) => boolean): THREE.BufferGeometry {
  const p = g.attributes.position, n = g.attributes.normal, index: number[] = [], box = new THREE.Box3(), own = new THREE.Box3(), v = new THREE.Vector3(), mid = new THREE.Vector3(), out = new THREE.BufferGeometry();
  for (let i = 0; i < p.count; i += 3) {
    own.makeEmpty(); mid.set(0, 0, 0); for (let k = i; k < i + 3; k++) { own.expandByPoint(v.fromBufferAttribute(p, k)); mid.addScaledVector(v, 1 / 3); }
    const flat = [1, 2].every((k) => Math.abs(n.getZ(i) - n.getZ(i + k)) < 0.2); // not a round bar
    if (keep(mid, flat && n.getX(i) < -0.8, Math.max(own.max.x - own.min.x, own.max.z - own.min.z) > 0.1, own)) { index.push(i, i + 1, i + 2); box.union(own); }
  }
  for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a);
  out.setIndex(index); out.boundingBox = box; out.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  return out;
}
const made = new WeakMap<THREE.BufferGeometry, { entry: THREE.BufferGeometry; saloon: THREE.BufferGeometry }>();
/** `centre` is that of the section, from the nose. Not the lining by the steps, which the cab has of its own. */
export function behind({ lit }: Built, { back, right, floor }: Behind, centre: number): { entry: THREE.BufferGeometry; saloon: THREE.BufferGeometry } {
  let m = made.get(lit);
  if (!m) made.set(lit, m = {
    entry: some(lit, (q, inwards, large) => q.z + centre <= back && q.x > right - 0.3 && !inwards && !(large && q.y > floor + 1)),
    saloon: some(lit, (q, inwards, _large, own) => q.z + centre > back && !(inwards && own.min.z + centre < back - 0.02)),
  });
  return m;
}
