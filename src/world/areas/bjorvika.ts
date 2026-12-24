import * as THREE from 'three';
import { afar } from '../../reach';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { atrium, deg16, deg8, deloitte, dnbWest, klp, mad, type Corners } from './bjorvika/barcode';
import { carve, dnbMiddle } from './bjorvika/blocks';
import { deichman } from './bjorvika/deichman';
import { Kit, ORIGIN, PARTS, type Part, type Spot } from './bjorvika/kit';
import { munch } from './bjorvika/munch';
import { opera } from './bjorvika/opera';
import { plaza } from './bjorvika/plaza';
import { Finishes } from './bjorvika/surfaces';

/** How far one can see in each weather: where the fog ends. */
const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 };
/**
 * Builders by landmark, in groups that are hidden and shown together. For the narrow blocks: which points of the footprint
 * are the corners, south-west, south-east, north-east, north-west.
 */
const corners = (p: readonly Spot[], ...i: [number, number, number, number]): Corners => i.map((k) => p[k]) as unknown as Corners;
const GROUPS: Record<string, (kit: Kit, p: readonly Spot[]) => void>[] = [
  {
    // The house built for PwC is Dronning Eufemias gate 8, `barcode-deg8`.
    'oslo-atrium': atrium,
    'barcode-deg8': (kit, p) => deg8(kit, corners(p, 3, 0, 1, 2)),
    'barcode-klp': (kit, p) => klp(kit, corners(p, 3, 8, 13, 0)),
    'barcode-deloitte': (kit, p) => deloitte(kit, corners(p, 1, 2, 7, 8)),
    'barcode-deg16': (kit, p) => deg16(kit, corners(p, 1, 2, 12, 13)),
    'barcode-mad': (kit, p) => mad(kit, corners(p, 8, 1, 3, 6)),
    'barcode-dnb-c': (kit, p) => dnbWest(kit, corners(p, 1, 2, 5, 10)),
    'barcode-dnb-a': (kit, p) => dnbMiddle(kit, corners(p, 4, 5, 1, 2)),
    'barcode-dnb-b': (kit, p) => carve(kit, corners(p, 18, 17, 1, 0)),
    operahuset: opera, deichman, munch,
  },
  { plaza },
];

/** The opera, the library, Munch, Barcode and the Plaza tower. */
export class Bjorvika implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly finishes: Finishes | undefined;
  private readonly roofs: THREE.Mesh[] = [];
  private readonly quarters: { group: THREE.Group; at: THREE.Vector3; radius: number }[] = [];
  private sight = SIGHT.clear;

  constructor(net: NetworkData) {
    const places = new Map((net.landmarks ?? []).map((l) => [l.id as string, l]));
    if (!GROUPS.some((g) => Object.keys(g).some((id) => places.has(id)))) return;
    const f = (this.finishes = new Finishes());
    for (const builders of GROUPS) {
      const kit = new Kit(), group = new THREE.Group();
      for (const [id, build] of Object.entries(builders)) {
        const p = places.get(id)?.p;
        if (p) build(kit, Array.from({ length: p.length / 2 }, (_, i): Spot => [p[i * 2], p[i * 2 + 1]]));
      }
      group.position.set(ORIGIN.x, 0, ORIGIN.z);
      const material: Record<Part, THREE.Material> = { wall: f.wall, top: f.roof, clear: f.clear, sign: f.sign };
      for (const part of PARTS) {
        if (!kit.has(part)) continue;
        const mesh = new THREE.Mesh(kit.geometry(part), material[part]);
        mesh.castShadow = part === 'wall' || part === 'top';
        mesh.receiveShadow = part !== 'clear';
        if (part === 'top') this.roofs.push(mesh);
        group.add(mesh);
      }
      const solid = new THREE.Mesh(kit.collider(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      solid.position.copy(group.position); solid.updateMatrixWorld();
      this.solids.push(solid);
      this.group.add(group);
      const sphere = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
      this.quarters.push({ group, at: sphere.center, radius: sphere.radius });
    }
    this.setWeather('clear');
  }

  setWeather(w: Weather): void {
    if (!this.finishes) return;
    this.sight = SIGHT[w];
    this.finishes.setWeather(w);
    for (const r of this.roofs) r.material = w === 'snow' ? this.finishes.snow : this.finishes.roof;
  }

  update(camera: THREE.Vector3): void {
    for (const q of this.quarters) q.group.visible = camera.distanceTo(q.at) < afar(this.sight) + q.radius;
  }
}
