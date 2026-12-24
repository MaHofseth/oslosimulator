import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pose, RailView } from '../../sim/types';
import { Tram, TRAM } from '../../sim/tram';
import { Vehicle } from '../../vehicle';
import { K, PIVOTS, sl18 } from '../../vehicle/sl18';
import { inside } from './kit';
import type { Yard } from './yard';

const ROOM = 2.95; // between the middle of a parked tram and the middle of a track that must stay free
const EACH = 3; // one tram is about 18,000 triangles

interface Spot { x: number; y: number; z: number; dx: number; dy: number; dz: number; indoors: boolean; far: number; ends: [number, number][] }

/** Trams standing in the depots. One Vehicle is posed once and turned into still meshes, shared by every parked tram. */
export function parkTrams(yards: Yard[], groups: THREE.Group[]): void {
  const places = yards.map(choose);
  if (!places.some((p) => p.length)) return;
  const parts = still(), at = new THREE.Matrix4(), dir = new THREE.Vector3(), zero = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  places.forEach((spots, i) => {
    if (spots.length) for (const { geometry, material, shadow, order } of parts) {
      const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
      spots.forEach((s, k) => mesh.setMatrixAt(k, at.lookAt(dir.set(-s.dx, -s.dy, -s.dz), zero, up).setPosition(s.x, s.y, s.z)));
      mesh.name = 'parked';
      mesh.castShadow = shadow;
      mesh.renderOrder = order;
      mesh.computeBoundingSphere();
      groups[i].add(mesh);
    }
  });
}

/** Straight places long enough for a tram, off the start track and clear of every way out from it. */
function choose(y: Yard): Spot[] {
  const { rails } = y, { depot } = rails, start = rails.sample(depot.start.edge, depot.start.s), found: Spot[] = [], L = TRAM.length;
  for (const id of depot.tracks) {
    if (rails.wayOut.has(id) || id === depot.start.edge) continue;
    for (const { from, to } of rails.straights(id, L + 2)) for (let rear = from + 1; rear + L <= to - 0.5; rear += L + 3) {
      const a = rails.sample(id, rear), b = rails.sample(id, rear + L), n = 12;
      const points = Array.from({ length: n + 1 }, (_, k) => rails.sample(id, rear + (L * k) / n));
      const within = points.map((p) => y.halls.some((r) => inside(r, p.x, p.z)));
      if (within.some((v) => v !== within[0])) continue; // not through a doorway
      if (points.some((p) => rails.distance(p.x, p.z, 4, (e, d) => !d || rails.wayOut.has(e)) < ROOM || rails.behind.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < ROOM))) continue;
      found.push({ x: b.x, y: b.y, z: b.z, dx: (b.x - a.x) / L, dy: (b.y - a.y) / L, dz: (b.z - a.z) / L, indoors: within[0], far: Math.hypot((a.x + b.x) / 2 - start.x, (a.z + b.z) / 2 - start.z), ends: points.map((p) => [p.x, p.z]) });
    }
  }
  found.sort((a, b) => a.far - b.far);
  const taken: Spot[] = [], free = (s: Spot) => taken.every((t) => t.ends.every(([x, z]) => s.ends.every(([a, b]) => Math.hypot(a - x, b - z) > ROOM)));
  for (const [list, n] of [[found.filter((s) => s.indoors), 2], [found.filter((s) => !s.indoors), 1], [found, EACH]] as const) {
    let k = 0;
    for (const s of list) if (k < n && taken.length < EACH && !taken.includes(s) && free(s)) { taken.push(s); k++; }
  }
  return taken;
}

interface Piece { geometry: THREE.BufferGeometry; material: THREE.Material; shadow: boolean; order: number }
/**
 * An SL18 at rest on straight, level track with its front at the origin, facing -z. Nobody looks inside a parked
 * tram, so its windows are made opaque, its interior is left out and its bellows become plain blocks.
 */
function still(): Piece[] {
  const pose = (s: number): Pose => ({ x: 0, y: 0, z: -s, dx: 0, dz: -1 });
  const flat: RailView = { pose, height: () => 0, grade: () => 0, curvature: () => 0, limit: () => 0, limitOver: () => 0, nextLimit: () => undefined, end: 0 };
  const v = new Vehicle(flat as never);
  v.update(new Tram(flat as never), 0, false, 0);
  v.group.updateMatrixWorld(true);
  const { material } = sl18(), dark = material.glass.clone(), groups = new Map<string, Piece & { list: THREE.BufferGeometry[] }>(), m = new THREE.Matrix4();
  dark.transparent = false; dark.depthWrite = true;
  const add = (source: THREE.BufferGeometry, at: THREE.Matrix4, mat: THREE.Material, shadow: boolean, order: number) => {
    const g = new THREE.BufferGeometry(), from = source.index ? source.toNonIndexed() : source;
    for (const name of ['position', 'normal', 'color', 'uv']) if (from.attributes[name]) g.setAttribute(name, from.attributes[name].clone());
    g.applyMatrix4(at);
    const key = `${mat.uuid}|${Object.keys(g.attributes).join()}`, group = groups.get(key);
    if (group) { group.list.push(g); group.shadow ||= shadow; } else groups.set(key, { list: [g], geometry: g, material: mat, shadow, order });
  };
  v.group.traverseVisible((o) => {
    if (o instanceof THREE.SkinnedMesh && o.material === material.arm) return add(o.geometry, o.skeleton.bones[0].parent!.matrixWorld, material.paint, true, 0); // the pantograph, as it stands at rest
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.SkinnedMesh || o.material === material.lit || o.material === material.trim || (o.material as THREE.Material).userData.room) return; // `room`: the saloon, which nobody sees into here
    const mat = o.material === material.glass ? dark : o.material as THREE.Material;
    if (o instanceof THREE.InstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); add(o.geometry, m.clone().premultiply(o.matrixWorld), mat, o.castShadow, o.renderOrder); }
    else add(o.geometry, o.matrixWorld, mat, o.castShadow, o.renderOrder);
  });
  const rubber = new THREE.MeshStandardMaterial({ color: '#25292b', roughness: 0.95 });
  for (const d of PIVOTS) add(new THREE.BoxGeometry(2.3, 2.75, 0.8), new THREE.Matrix4().makeTranslation(0, 1.85, d * K), rubber, true, 0);
  return [...groups.values()].map((g) => ({ ...g, geometry: mergeGeometries(g.list)! }));
}
