import { rooms } from '../shade/rooms';
import { afar } from '../reach';
import * as THREE from 'three';
import type { NetworkData } from '../map';
import type { Weather } from '../sim/tram';
import { stone } from './landmarks/textures';
import { amerikalinjen } from './areas/amerikalinjen';
import { byporten, central, hall, ostbane } from './jernbanetorget/buildings';
import { Kit, ORIGIN } from './jernbanetorget/kit';
import { DECK, canopies, deck, flagpole, furniture, tiger, tower } from './jernbanetorget/square';
import { signs, windows } from './jernbanetorget/textures';

const SIGHT = 900; // nothing is visible beyond the fog
type Part = 'stone' | 'glass' | 'decal' | 'top' | 'brick';

/** The square outside Oslo's main station: clock tower, old station, Byporten, Oslo S, Amerikalinjen, the steps and the tiger. */
export class Jernbanetorget {
  readonly group = new THREE.Group();
  /** Coarse shapes for the camera to collide with. They are never drawn. */
  readonly solids: THREE.Object3D[] = [];
  private readonly mat = new Map<Part, THREE.MeshStandardMaterial>();
  private readonly snow = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.95, side: THREE.DoubleSide });
  private top: THREE.Mesh | undefined;
  private readonly sphere = new THREE.Sphere();

  constructor(net: NetworkData) {
    const places = new Map((net.landmarks ?? []).map((l) => [l.id, l])), get = (id: Parameters<typeof places.get>[0]) => places.get(id);
    const clock = get('trafikanten'), old = get('ostbanestasjon'), shed = get('ostbanehallen'), shops = get('byporten'), station = get('oslo-s');
    if (!clock && !old && !shed && !shops && !station) return;

    const k = new Kit();
    const base = clock && tower(k, clock.p, clock.y);
    if (old) ostbane(k, old.p, shed?.p, old.y + 0.2);
    if (shed) hall(k, shed.p, shed.y);
    if (shops) byporten(k, shops.p, shops.y + 1.3);
    if (station) central(k, station.y);
    amerikalinjen(k);
    if (shops && station) {
      deck(k, base);
      canopies(k, [1284.6, 742], [1303.4, 751], DECK);
      flagpole(k, 1280.5, 797.5, DECK);
      tiger(k, 1258, 827, 2.8);
      // Ground heights are read off the terrain, which is nearly level here.
      furniture(k,
        [[1249.5, 809, 2.6], [1249.5, 857, 2.6], [1266.5, 819.5, 3]].map(([x, z, y]) => ({ x, z, y })),
        [[1243.2, 806.5], [1241.4, 810.6], [1239.6, 814.7], [1237.8, 818.8], [1236, 828.5], [1237.4, 833], [1239.2, 837.2], [1241.2, 841.4], [1243, 845.8], [1244.6, 850.2]].map(([x, z]) => ({ x, z, y: 2.52 })),
        [{ x: 1246, z: 838, y: 2.6, to: [1248.2, 842.6] }, { x: 1248.6, z: 844, y: 2.6, to: [1250.4, 848.8] }, { x: 1270, z: 776, y: DECK, to: [1267.9, 780.5] }, { x: 1267.4, z: 781.6, y: DECK, to: [1265.3, 786.1] }],
        [[1276.5, 757], [1272.5, 767], [1290, 775], [1286, 788]].map(([x, z]) => ({ x, z, y: DECK })));
    }

    const make = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o });
    const rock = stone(), words = signs();
    // Only the far sides of walls cast shadows, so that sunlit fronts do not shade themselves in stripes.
    this.mat.set('stone', make({ map: rock, side: THREE.DoubleSide, shadowSide: THREE.BackSide }));
    this.mat.set('glass', rooms(make({ map: windows(), roughness: 0.38 })));
    this.mat.set('decal', make({ map: words, emissiveMap: words, emissive: '#ffffff', emissiveIntensity: 0.3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
    this.mat.set('top', make({ map: rock, side: THREE.DoubleSide }));
    this.mat.set('brick', make({ color: '#b9dcd8', roughness: 0.2, transparent: true, opacity: 0.24, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }));
    this.group.position.set(ORIGIN.x, 0, ORIGIN.z);
    for (const [part, material] of this.mat) {
      const mesh = new THREE.Mesh(k.geometry(part), material);
      mesh.castShadow = part === 'stone' || part === 'glass' || part === 'top';
      mesh.receiveShadow = part !== 'brick';
      if (part === 'top') this.top = mesh;
      this.group.add(mesh);
    }
    const solid = new THREE.Mesh(k.collider());
    solid.position.copy(this.group.position);
    solid.updateMatrixWorld();
    this.solids.push(solid);
    new THREE.Box3().setFromObject(this.group).getBoundingSphere(this.sphere);
  }

  setWeather(w: Weather): void {
    if (!this.top) return;
    this.top.material = w === 'snow' ? this.snow : this.mat.get('top')!;
    // Wet masonry is darker and shines a little.
    for (const part of ['stone', 'top'] as const) { const m = this.mat.get(part)!; m.color.setScalar(w === 'rain' ? 0.78 : 1); m.roughness = w === 'rain' ? 0.65 : 0.9; }
  }

  update(camera: THREE.Vector3): void {
    this.group.visible = camera.distanceTo(this.sphere.center) < afar(SIGHT) + this.sphere.radius;
  }
}
