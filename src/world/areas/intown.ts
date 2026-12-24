import * as THREE from 'three';
import { foliage } from '../materials';
import { afar } from '../../reach';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { Mesher, rgb } from '../mesh';
import { POPLARS } from '../street/lawns';
import { HIGH, posts, RUNS, stopping } from './intown/midfence';

const SIGHT = 520;
export const BARK = new THREE.Color('#57493c'), CROWN: Record<Weather, string> = { clear: '#5f7d3c', rain: '#4a6234', snow: '#d3dbdd' };
/** The old name of the brewery in stone letters along the top of its front: middle, direction along the wall, and metres over the rails. */
export const LETTERS = { text: 'F R Y D E N L U N D', x: 314.3, z: -267.5, dx: 0.954, dz: -0.301, up: 9.98, wide: 9.5, high: 0.64 } as const;

/** The height of the nearest rails, for places within 25 m of tracks. One walk over the tracks of the whole town does for all of them. */
export function railHeights(net: NetworkData, at: readonly (readonly [number, number])[]): number[] {
  const x0 = Math.min(...at.map((p) => p[0])) - 25, x1 = Math.max(...at.map((p) => p[0])) + 25, z0 = Math.min(...at.map((p) => p[1])) - 25, z1 = Math.max(...at.map((p) => p[1])) + 25, near: number[] = [];
  for (const { p, y } of net.edges) for (let i = 0; i < y.length; i++) { const x = p[i * 2], z = p[i * 2 + 1]; if (x > x0 && x < x1 && z > z0 && z < z1) near.push(x, z, y[i]); }
  return at.map(([x, z]) => { let best = Infinity, h = 0; for (let i = 0; i < near.length; i += 3) { const d = (near[i] - x) ** 2 + (near[i + 1] - z) ** 2; if (d < best) { best = d; h = near[i + 2]; } } return h; });
}
/** The trees in rows, so that those far behind the tram need not be drawn: numbers of the first and the one after the last in POPLARS. */
export const ROWS: readonly (readonly [number, number])[] = [[0, 11], [11, 34], [34, 60]];

/** The tall lights round the ice and the football of Frogner stadion, which are seen over the trees: x, z, the ground and their height, measured. */
export const LIGHTS = [[-1000.8, -896, 43.3, 19], [-955, -960.8, 45, 19], [-1092, -962, 43.3, 17]] as const;
/** The trams pass 0.65 m from the line in the middle, so the crowns are slim as high as a tram is, and wide above. */
export const CROWN_RING = [[0, 0.15], [0.36, 0.2], [0.42, 0.31], [0.9, 0.46], [0.84, 0.64], [0.48, 0.86], [0, 1]] as const;
/** How wide a tree of this height is: the short ones have all of their crowns beside the trams. */
export const girth = (h: number, n: number): number => (h < 11 ? 0.5 + n * 0.05 : 0.9 + (h - 11) * 0.02 + n * 0.1);
/** One tall narrow tree, a metre high and as wide as it is: a thin stem under the crown. */
export function poplar(): { geo: THREE.BufferGeometry; stem: number } {
  const stem = new THREE.CylinderGeometry(0.1, 0.16, 0.3, 4, 1, true).translate(0, 0.15, 0).toNonIndexed(), crown = new THREE.LatheGeometry(CROWN_RING.map(([r, y]) => new THREE.Vector2(r, y)), 6).toNonIndexed();
  const p = crown.getAttribute('position') as THREE.BufferAttribute; // leaves grow unevenly
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], f = 1 + 0.16 * Math.sin(x * 9 + y * 31 + z * 13); p.setXYZ(i, x * f, y, z * f); }
  crown.computeVertexNormals(); // flat, as the other trees
  const geo = new THREE.BufferGeometry(), both = (k: string): Float32Array => new Float32Array([...stem.getAttribute(k).array, ...crown.getAttribute(k).array]);
  geo.setAttribute('position', new THREE.BufferAttribute(both('position'), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(both('normal'), 3));
  const n = geo.getAttribute('position').count; geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return { geo, stem: stem.getAttribute('position').count };
}

/**
 * What the map cannot tell of the places in tools/intown.mjs: the tall narrow trees between the tracks in Kirkeveien and Sognsveien, which
 * belong to the way past Vigelandsparken and up to John Colletts plass, the wire fence beside those in Kirkeveien, and the name on the old
 * brewery in Pilestredet.
 */
export class InTown implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly tree = poplar();
  private readonly parts: { mesh: THREE.Mesh; x: number; z: number; r: number }[] = [];
  private weather: Weather = 'clear';
  private started = false;

  constructor(private readonly net: NetworkData) { // the stems are out of everybody's reach until somebody comes near
    this.solids.push(...[...ROWS, ...RUNS].map(() => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3)))));
  }

  /** Thin posts for the stems, which stop a van, a bike and a tram off its rails. */
  private stems(to: THREE.Mesh, from: number, heights: readonly number[]): void {
    const pos: number[] = [], [x0, z0] = [POPLARS[from * 3], POPLARS[from * 3 + 1]];
    for (const [k, y] of heights.entries()) {
      const i = from + k, x = POPLARS[i * 3] - x0, z = POPLARS[i * 3 + 1] - z0, at = (k: number, h: number): number[] => { const a = (k * Math.PI) / 2; return [x + Math.cos(a) * 0.2, y + h, z + Math.sin(a) * 0.2]; };
      for (let k = 0; k < 4; k++) pos.push(...at(k, -0.5), ...at(k, 3), ...at(k + 1, 3), ...at(k, -0.5), ...at(k + 1, 3), ...at(k + 1, -0.5));
    }
    to.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); to.position.set(x0, 0, z0); to.updateMatrixWorld();
  }

  private start(): void {
    this.started = true; this.paint();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), mat = foliage(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
    for (const [row, [a, b]] of ROWS.entries()) {
      const ys = railHeights(this.net, Array.from({ length: b - a }, (_, i) => [POPLARS[(a + i) * 3], POPLARS[(a + i) * 3 + 1]] as const)); this.stems(this.solids[row], a, ys);
      const x0 = POPLARS[a * 3], z0 = POPLARS[a * 3 + 1], mesh = new THREE.InstancedMesh(this.tree.geo, mat, b - a);
      for (let i = a; i < b; i++) {
        const [x, z, h] = [POPLARS[i * 3], POPLARS[i * 3 + 1], POPLARS[i * 3 + 2]], n = Math.abs(Math.sin(i * 12.9898)) * 43.7 % 1, w = girth(h, n);
        mesh.setMatrixAt(i - a, m.compose(new THREE.Vector3(x - x0, ys[i - a] - 0.15, z - z0), q.setFromAxisAngle(up, n * 6.3), new THREE.Vector3(w, h + n, w))); mesh.setColorAt(i - a, c.setScalar(0.88 + n * 0.24));
      }
      mesh.position.set(x0, 0, z0); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); const s = mesh.boundingSphere!; this.show(mesh, x0 + s.center.x, z0 + s.center.z, s.radius);
    }
    this.fence();
    const [lx, lz] = LIGHTS[0], masts = new Mesher(lx, lz); lights(masts);
    const part = masts.part()!, geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(part.pos, 3)).setAttribute('normal', new THREE.BufferAttribute(part.nor!, 4, true)).setAttribute('color', new THREE.BufferAttribute(part.col!, 4, true)); geo.setIndex(new THREE.BufferAttribute(part.idx!, 1));
    const stadium = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); stadium.position.set(lx, 0, lz); this.show(stadium, -1015, -930, 90);
    this.show(letters(railHeights(this.net, [[LETTERS.x, LETTERS.z]])[0]), LETTERS.x, LETTERS.z, 8);
  }
  /** The fence between the tracks: posts with a wire along the top, the mesh in them, and what stops a van. */
  private fence(): void {
    const net = wire(), steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }), grey = rgb('#868d87');
    for (const [n, run] of posts(this.net).entries()) {
      const at = Array.from({ length: run.length / 2 }, (_, i) => [run[i * 2], run[i * 2 + 1]] as const), ys = railHeights(this.net, at), [x0, z0] = at[at.length >> 1], iron = new Mesher(x0, z0), pos: number[] = [], uv: number[] = []; let u = 0;
      for (const [i, [x, z]] of at.entries()) {
        const [px, pz] = at[Math.max(0, i - 1)], [qx, qz] = at[Math.min(at.length - 1, i + 1)], l = Math.hypot(qx - px, qz - pz); iron.box(x, ys[i] - 0.4, z, (qx - px) / l, (qz - pz) / l, 0.035, HIGH + 0.42, 0.035, grey);
        if (!i) continue;
        const [ax, az] = at[i - 1], long = Math.hypot(x - ax, z - az), to = u + long, face = (y0: number, y1: number): number[] => { const a = [ax - x0, ys[i - 1], az - z0], b = [x - x0, ys[i], z - z0], p = (e: number[], y: number): number[] => [e[0], e[1] + y, e[2]]; return [...p(a, y0), ...p(b, y0), ...p(b, y1), ...p(a, y0), ...p(b, y1), ...p(a, y1)]; };
        pos.push(...face(0.1, HIGH)); uv.push(u, 0.1, to, 0.1, to, HIGH, u, 0.1, to, HIGH, u, HIGH); u = to;
        iron.box((ax + x) / 2, (ys[i - 1] + ys[i]) / 2 + HIGH - 0.02, (az + z) / 2, (x - ax) / long, (z - az) / long, 0.018, 0.018, long, grey);
      }
      const part = iron.part()!, g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(part.pos, 3)).setAttribute('normal', new THREE.BufferAttribute(part.nor!, 4, true)).setAttribute('color', new THREE.BufferAttribute(part.col!, 4, true)); g.setIndex(new THREE.BufferAttribute(part.idx!, 1));
      const web = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); web.computeVertexNormals();
      for (const mesh of [new THREE.Mesh(g, steel), new THREE.Mesh(web, net)]) { mesh.position.set(x0, 0, z0); mesh.receiveShadow = true; mesh.castShadow = mesh.material === steel; this.show(mesh, x0, z0, u / 2); }
      const solid = this.solids[ROWS.length + n]; if (!solid) continue; solid.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(stopping(run, ys, x0, z0), 3)); solid.position.set(x0, 0, z0); solid.updateMatrixWorld();
    }
  }
  private show(mesh: THREE.Mesh, x: number, z: number, r: number): void { mesh.updateMatrixWorld(); mesh.matrixAutoUpdate = false; this.parts.push({ mesh, x, z, r }); this.group.add(mesh); }

  private paint(): void {
    const a = this.tree.geo.getAttribute('color') as THREE.BufferAttribute, c = new THREE.Color(CROWN[this.weather]);
    for (let i = 0; i < a.count; i++) { const k = i < this.tree.stem ? BARK : c; a.setXYZ(i, k.r, k.g, k.b); }
    a.needsUpdate = true;
  }
  setWeather(w: Weather): void { this.weather = w; if (this.started) this.paint(); }
  update(camera: THREE.Vector3): void {
    const { x, z } = camera, far = x < -1900 || x > 1000 || z > 400 || z < -3000; this.group.visible = !far; if (far) return;
    if (!this.started) this.start();
    for (const p of this.parts) p.mesh.visible = Math.hypot(p.x - x, p.z - z) < p.r + (p.r > 8 ? afar(SIGHT) : 160);
  }
}

/** Woven wire: a picture a metre wide, with a wire every 5 cm, which thins out into a grey veil far away. */
function wire(): THREE.MeshStandardMaterial {
  const N = 256, c = document.createElement('canvas'), g = (c.width = c.height = N, c.getContext('2d')!); g.fillStyle = '#ffffff';
  for (let i = 0; i < 20; i++) { const a = ((i + 0.5) * N) / 20; g.fillRect(a - 1.5, 0, 3, N); g.fillRect(0, a - 1.1, N, 2.2); }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, color: '#7d857c', transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.7 });
}

/** Round poles with a frame of lamps on top, turned towards the middle of the field. */
export function lights(to: Mesher): void {
  for (const [x, z, y, h] of LIGHTS) {
    const l = Math.hypot(-1010 - x, -930 - z), dx = (-1010 - x) / l, dz = (-930 - z) / l, steel = rgb('#8b9297'), lamp = rgb('#dfe3e4');
    to.box(x, y - 1, z, dx, dz, 0.3, h + 1, 0.3, steel); to.box(x, y + h - 1.8, z, dx, dz, 3.2, 0.14, 0.18, steel); to.box(x, y + h - 0.6, z, dx, dz, 3.2, 0.14, 0.18, steel);
    for (const s of [-1.2, -0.4, 0.4, 1.2]) for (const up of [-1.7, -0.5]) to.box(x + dx * 0.25 - dz * s, y + h + up, z + dz * 0.25 + dx * s, dx, dz, 0.55, 0.5, 0.3, lamp);
  }
}

function letters(y: number): THREE.Mesh {
  const W = 1024, H = 80, c = document.createElement('canvas'), g = (c.width = W, c.height = H, c.getContext('2d')!), l = LETTERS; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ddd8cc'; g.font = '700 78px Georgia, "Times New Roman", serif'; g.fillText(l.text, W / 2, H * 0.54, W - 10);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(l.wide, l.high), new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.6 }));
  mesh.position.set(l.x - l.dz * 0.12, y + l.up, l.z + l.dx * 0.12); mesh.rotation.y = Math.atan2(-l.dz, l.dx); return mesh;
}
