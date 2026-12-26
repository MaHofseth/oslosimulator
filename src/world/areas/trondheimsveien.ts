import * as THREE from 'three';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Vec } from '../mesh';
import { Terrain } from '../terrain';

const SIGHT = 260;
/** The name of the brewery in letters on its roof, towards Nybrua: middle, direction along the wall, and metres over the pavement. */
export const LETTERS = [{ text: 'SCHOUS BRYGGERI', x: 1826.9, z: 5.1, dx: 0.726, dz: 0.688, up: 13.7, wide: 10.5, high: 1.2, css: '#d9b45a' }] as const;

type Ground = (x: number, z: number) => number;
/**
 * Trondheimsveien from Nybrua to Sinsen, along line 17. Its houses and trees are all in the map (tools/tveien.mjs), where they cost
 * nothing to draw; here is only what cannot be told there: the letters on Schous bryggeri. The ways down to the underground at Carl
 * Berners plass are in undergrounds/carlberners/.
 */
export class Trondheimsveien implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private started = false;
  /** Kept from one try to the next. */
  private terrain?: Terrain;

  constructor(private readonly net: NetworkData) { this.group.visible = false; }

  private async start(): Promise<void> {
    this.started = true;
    const terrain = this.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL), size = this.net.chunkSize;
    try { await Promise.all([...new Set(LETTERS.map(({ x, z }) => `${Math.floor(x / size)}_${Math.floor(z / size)}`))].map((k) => terrain.load(k))); } catch { this.started = false; return; } // tried again later
    this.terrain = undefined; const mesh = letters((x, z) => terrain.height(x, z) ?? 0); mesh.updateMatrixWorld(); mesh.matrixAutoUpdate = false; this.group.add(mesh);
  }

  setWeather(_: Weather): void { /* nothing here lies under the snow */ }
  update(camera: THREE.Vector3): void {
    const away = Math.min(...LETTERS.map((p) => Math.hypot(p.x - camera.x, p.z - camera.z)));
    this.group.visible = away < SIGHT; if (away < SIGHT + 100 && !this.started) void this.start();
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
