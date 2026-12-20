import * as THREE from 'three';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { Mesher, rgb, type RGB, type Vec } from '../mesh';
import { Boards } from '../metro/furniture';
import { Terrain } from '../terrain';

const STOP = 'Carl Berners plass', SIGHT = 260, STEEL = rgb('#8b9297'), DARK = rgb('#33383c'), ROOF = rgb('#5b6064'), GLASS = rgb('#8fa9b4');
/** Ways down to the underground in Grenseveien: place, and the way one walks in. The places are OpenStreetMap's, the shelters over them made up. */
export const ENTRANCES = [{ x: 2805, z: -836, dx: 0.97, dz: 0.24 }, { x: 2791, z: -819, dx: 0.97, dz: 0.24 }] as const;
/** The name of the brewery in letters on its roof, towards Nybrua: middle, direction along the wall, and metres over the pavement. */
export const LETTERS = [{ text: 'SCHOUS BRYGGERI', x: 1826.9, z: 5.1, dx: 0.726, dz: 0.688, up: 13.7, wide: 10.5, high: 1.2, css: '#d9b45a' }] as const;

type Ground = (x: number, z: number) => number;
/** The shelters, without graphics, so that they can be tested. */
export function shelters(to: Mesher, y: Ground): void {
  for (const { x, z, dx, dz } of ENTRANCES) {
    const g = y(x, z), at = (s: number, n: number): [number, number] => [x + dx * s - dz * n, z + dz * s + dx * n], block = (s: number, n: number, up: number, along: number, across: number, high: number, c: RGB): void => { const [u, v] = at(s, n); to.box(u, g + up, v, dx, dz, across, high, along, c); };
    for (const n of [-1.55, 1.55]) { block(0, n, 0, 6, 0.16, 0.9, STEEL); block(0, n, 0.9, 6, 0.06, 1.5, GLASS); for (const s of [-2.95, 0, 2.95]) block(s, n, 0, 0.1, 0.1, 2.5, DARK); }
    block(3, 0, 0, 0.12, 3.1, 2.5, GLASS); block(0, 0, 2.5, 6.6, 3.6, 0.22, ROOF); block(0.6, 0, 0.02, 4.6, 2.8, 0.03, DARK);
    const [u, v] = at(-3.6, 2); to.box(u, g, v, dx, dz, 0.09, 3.2, 0.09, STEEL);
  }
}

/**
 * Trondheimsveien from Nybrua to Sinsen, along line 17. Its houses and trees are all in the map (tools/tveien.mjs), where they cost
 * nothing to draw; here is only what cannot be told there: the letters on Schous bryggeri and the ways down to the underground at Carl Berners plass.
 */
export class Trondheimsveien implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private started = false;
  private readonly parts: { mesh: THREE.Mesh; x: number; z: number }[] = [];

  constructor(private readonly net: NetworkData) {
    this.group.visible = false; // the shelters are out of everybody's reach until the ground they stand on is known
    this.solids.push(new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1e6, 0, 1e6, 1e6, 0, 1e6, 1e6, 0, 1e6], 3))));
  }

  private async start(): Promise<void> {
    this.started = true;
    const terrain = new Terrain(this.net, import.meta.env.BASE_URL), size = this.net.chunkSize;
    try { await Promise.all([...new Set([...ENTRANCES, ...LETTERS].map(({ x, z }) => `${Math.floor(x / size)}_${Math.floor(z / size)}`))].map((k) => terrain.load(k))); } catch { this.started = false; return; } // tried again later
    const y: Ground = (x, z) => terrain.height(x, z) ?? 0, { x, z } = ENTRANCES[0], to = new Mesher(x, z), boards = new Boards([STOP, 'T'], x, z);
    shelters(to, y);
    for (const { x, z, dx, dz } of ENTRANCES) {
      const g = y(x, z), px = x - dx * 3.6 - dz * 2, pz = z - dz * 3.6 + dx * 2;
      boards.add('T', px, g + 3.6, pz, -dz, dx, 0.85, 0.85); boards.add(STOP, x - dx * 3.33, g + 2.61, z - dz * 3.33, -dz, dx, 3, 0.36);
    }
    const part = to.part()!, geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(part.pos, 3)).setAttribute('normal', new THREE.BufferAttribute(part.nor!, 4, true)).setAttribute('color', new THREE.BufferAttribute(part.col!, 4, true));
    geo.setIndex(new THREE.BufferAttribute(part.idx!, 1));
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); mesh.position.set(x, 0, z); mesh.castShadow = mesh.receiveShadow = true;
    this.solids[0].geometry = geo; this.solids[0].position.copy(mesh.position); this.solids[0].updateMatrixWorld();
    this.show(mesh, x, z); this.show(boards.mesh(), x, z); this.show(letters(y), LETTERS[0].x, LETTERS[0].z);
  }
  private show(mesh: THREE.Mesh, x: number, z: number): void { mesh.updateMatrixWorld(); mesh.matrixAutoUpdate = false; this.parts.push({ mesh, x, z }); this.group.add(mesh); }

  setWeather(_: Weather): void { /* nothing here lies under the snow but the roofs of the shelters, which are swept */ }
  update(camera: THREE.Vector3): void {
    const { x, z } = camera, near = [...ENTRANCES, ...LETTERS].some((p) => Math.hypot(p.x - x, p.z - z) < SIGHT + 100);
    this.group.visible = near; if (!near) return;
    if (!this.started) void this.start();
    for (const p of this.parts) p.mesh.visible = Math.hypot(p.x - x, p.z - z) < SIGHT;
  }
}

function letters(y: Ground): THREE.Mesh {
  const W = 1024, H = 96, c = document.createElement('canvas'); c.width = W; c.height = H * LETTERS.length;
  const g = c.getContext('2d')!, pos: number[] = [], nor: number[] = [], uv: number[] = [], [o] = LETTERS; g.textAlign = 'center'; g.textBaseline = 'middle';
  LETTERS.forEach((l, i) => {
    g.fillStyle = l.css; g.font = '700 88px Georgia, "Times New Roman", serif'; g.fillText(l.text, W / 2, (i + 0.54) * H, W - 10);
    const at = (f: number, h: number): Vec => [l.x + l.dx * f * l.wide * 0.5 - o.x, y(l.x, l.z) + l.up + h * l.high * 0.5, l.z + l.dz * f * l.wide * 0.5 - o.z], v0 = 1 - (i + 1) / LETTERS.length, v1 = 1 - i / LETTERS.length;
    const [p, q, r, s] = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]; for (const [v, uu, vv] of [[p, 0, v0], [q, 1, v0], [r, 1, v1], [p, 0, v0], [r, 1, v1], [s, 0, v1]] as const) { pos.push(...v); uv.push(uu, vv); nor.push(-l.dz, 0, l.dx); }
  });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.1 })); mesh.position.set(o.x, 0, o.z); return mesh;
}
