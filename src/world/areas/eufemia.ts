import * as THREE from 'three';
import { foliage } from '../materials';
import { afar } from '../../reach';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { COLUMNS, RESERVE } from '../street/eufemia';
import { BARK, CROWN, poplar, railHeights } from './intown';

const SIGHT = 520;
const hash = (i: number): number => (Math.abs(Math.sin(i * 12.9898 + 4.1)) * 43758.5453) % 1;

/**
 * The tall narrow trees in the hedges beside the tracks in Dronning Eufemias gate (street/eufemia.ts), one instanced mesh for each lawn,
 * so that those far away need not be drawn. The hedges and the grass are drawn with the chunks.
 */
export class Eufemia implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = []; // the hedges round the stems are solid
  private readonly tree = poplar();
  private readonly rows: { mesh: THREE.InstancedMesh; x: number; z: number; r: number }[] = [];
  private weather: Weather = 'clear';
  private started = false;

  constructor(private readonly net: NetworkData) {}

  private start(): void {
    this.started = true; this.paint();
    const mat = foliage(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    const all = Array.from({ length: COLUMNS.length / 2 }, (_, i) => [COLUMNS[i * 2], COLUMNS[i * 2 + 1]] as const), ys = railHeights(this.net, all), taken = new Set<number>();
    for (const l of RESERVE) {
      const xs = l.filter((_, i) => i % 3 === 0), zs = l.filter((_, i) => i % 3 === 1), x0 = xs[0], z0 = zs[0];
      const mine = all.flatMap(([x, z], i) => (x > Math.min(...xs) - 6 && x < Math.max(...xs) + 6 && z > Math.min(...zs) - 6 && z < Math.max(...zs) + 6 && !taken.has(i) ? [i] : []));
      for (const i of mine) taken.add(i);
      if (!mine.length) continue;
      const mesh = new THREE.InstancedMesh(this.tree.geo, mat, mine.length);
      for (const [k, i] of mine.entries()) {
        // Wider than the poplars between the rails in Kirkeveien, as these stand 3 m out from the tracks: still slim as high as a tram is.
        const [x, z] = all[i], n = hash(i), h = 11 + n * 3.5, w = 1.8 + hash(i + 99) * 0.5;
        mesh.setMatrixAt(k, m.compose(new THREE.Vector3(x - x0, ys[i] - 0.15, z - z0), q.setFromAxisAngle(up, n * 6.3), new THREE.Vector3(w, h, w))); mesh.setColorAt(k, c.setScalar(0.88 + n * 0.24));
      }
      mesh.position.set(x0, 0, z0); mesh.castShadow = mesh.receiveShadow = true; mesh.updateMatrixWorld(); mesh.matrixAutoUpdate = false; mesh.computeBoundingSphere();
      const s = mesh.boundingSphere!; this.rows.push({ mesh, x: x0 + s.center.x, z: z0 + s.center.z, r: s.radius }); this.group.add(mesh);
    }
  }

  private paint(): void {
    const a = this.tree.geo.getAttribute('color') as THREE.BufferAttribute, c = new THREE.Color(CROWN[this.weather]);
    for (let i = 0; i < a.count; i++) { const k = i < this.tree.stem ? BARK : c; a.setXYZ(i, k.r, k.g, k.b); }
    a.needsUpdate = true;
  }
  setWeather(w: Weather): void { this.weather = w; if (this.started) this.paint(); }
  update(camera: THREE.Vector3): void {
    const { x, z } = camera, far = x < 1280 - afar(SIGHT) || x > 1890 + afar(SIGHT) || z < 990 - afar(SIGHT) || z > 1300 + afar(SIGHT); this.group.visible = !far; if (far) return;
    if (!this.started) this.start();
    for (const r of this.rows) r.mesh.visible = Math.hypot(r.x - x, r.z - z) < r.r + afar(SIGHT);
  }
}
