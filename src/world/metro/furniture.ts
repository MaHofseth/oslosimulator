/** What stands on the platforms of the underground: lamps with two heads, benches, the round T sign and the blue boards with the name of the station. */
import * as THREE from 'three';
import { lamps } from '../../shade/lamps';
import { out, type Station } from '../decks';
import { rgb, type Mesher, type Vec } from '../mesh';

const STEEL = rgb('#8f979b'), DARK = rgb('#4c5256'), WOOD = rgb('#8a6a4b'), LIGHT = rgb('#ffffff'), BLUE = rgb('#1c4f9c');
/** Shapes for the furniture: painted steel and stone, and what shines. */
export interface Set { steel: Mesher; lamp: Mesher }

/** A lamp post `side` metres to the right of a place, with a head to either side along the platform. */
export function post(to: Set, q: Station, side: number, up = 4.6): void {
  const [x, y, z] = out(q, side);
  to.steel.post(x, y, z, 0.055, up, STEEL, 6); to.steel.box(x, y + up - 0.06, z, q.dx, q.dz, 0.06, 0.06, 1.1, STEEL);
  for (const f of [-0.62, 0.62]) { to.steel.box(x + q.dx * f, y + up - 0.04, z + q.dz * f, q.dx, q.dz, 0.36, 0.14, 0.5, STEEL); to.lamp.box(x + q.dx * f, y + up - 0.07, z + q.dz * f, q.dx, q.dz, 0.28, 0.03, 0.42, LIGHT); }
  lamps.add(x, y + up - 0.1, z, { power: 0.9, reach: 1.6 });
}

export function bench(to: Set, q: Station, side: number): void {
  const [x, y, z] = out(q, side); to.steel.box(x, y + 0.42, z, q.dx, q.dz, 0.42, 0.06, 1.8, WOOD);
  for (const f of [-0.7, 0.7]) to.steel.box(x + q.dx * f, y, z + q.dz * f, q.dx, q.dz, 0.36, 0.42, 0.07, DARK);
}
export function bin(to: Set, q: Station, side: number): void { const [x, y, z] = out(q, side); to.steel.post(x, y, z, 0.22, 0.85, STEEL, 8); to.steel.box(x, y + 0.82, z, q.dx, q.dz, 0.4, 0.06, 0.4, DARK); }

/** Boards with writing on them: they share one picture, drawn once, and one mesh. `text` is a name with the number of the platform, or 'T' for the round sign. */
export class Boards {
  private readonly pos: number[] = []; private readonly uv: number[] = []; private readonly nor: number[] = [];
  private static readonly W = 512; private static readonly H = 96;
  constructor(private readonly texts: readonly string[], private readonly x0: number, private readonly z0: number) {}

  /** Two-sided, with its middle at (x, y, z), running along (dx, dz). */
  add(text: string, x: number, y: number, z: number, dx: number, dz: number, wide: number, high: number): void {
    const row = this.texts.indexOf(text), n = this.texts.length, v1 = 1 - row / n, v0 = 1 - (row + 1) / n, u = text === 'T' ? Boards.H / Boards.W : 1;
    for (const s of [1, -1]) {
      const p = (f: number, h: number): Vec => [x + dx * f * s * wide * 0.5 + dz * 0.03 * s - this.x0, y + h * high * 0.5, z + dz * f * s * wide * 0.5 - dx * 0.03 * s - this.z0];
      const a = p(1, -1), b = p(-1, -1), c = p(-1, 1), d = p(1, 1);
      for (const [q, uu, vv] of [[a, 0, v0], [b, u, v0], [c, u, v1], [a, 0, v0], [c, u, v1], [d, 0, v1]] as const) { this.pos.push(...q); this.uv.push(uu, vv); this.nor.push(dz * s, 0, -dx * s); }
    }
  }

  mesh(): THREE.Mesh {
    const { W, H } = Boards, c = document.createElement('canvas'), n = this.texts.length; c.width = W; c.height = H * n;
    const g = c.getContext('2d')!; g.textBaseline = 'middle';
    this.texts.forEach((t, i) => {
      const y = i * H;
      if (t === 'T') { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(H / 2, y + H / 2, H / 2 - 2, 0, 7); g.fill(); g.strokeStyle = '#15181c'; g.lineWidth = 8; g.beginPath(); g.arc(H / 2, y + H / 2, H / 2 - 7, 0, 7); g.stroke(); g.fillStyle = '#15181c'; g.fillRect(H * 0.26, y + H * 0.27, H * 0.48, 11); g.fillRect(H / 2 - 6, y + H * 0.27, 12, H * 0.5); return; }
      g.fillStyle = '#1c4f9c'; g.fillRect(0, y, W, H); g.fillStyle = '#ffffff'; let size = 60; do g.font = `600 ${size}px "Helvetica Neue", Arial, sans-serif`; while (g.measureText(t).width > W - 40 && --size > 20); g.fillText(t, 20, y + H / 2 + 3);
    });
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 })); m.position.set(this.x0, 0, this.z0); return m;
  }
}

/** The round T on its post, where one looks for the station. */
export function roundel(to: Set, boards: Boards, q: Station, side: number, up = 3.6): void { const [x, y, z] = out(q, side); to.steel.post(x, y, z, 0.045, up - 0.4, STEEL, 6); boards.add('T', x, y + up, z, -q.dz, q.dx, 0.85, 0.85); }
/** A board with the name on two posts, facing the tracks or, if `cross`, those who walk along the platform. */
export function name(to: Set, boards: Boards, text: string, q: Station, side: number, cross = false, up = 2.5): void {
  const [x, y, z] = out(q, side), [dx, dz] = cross ? [-q.dz, q.dx] : [q.dx, q.dz];
  for (const f of [-1.15, 1.15]) to.steel.post(x + dx * f, y, z + dz * f, 0.04, up, STEEL, 5);
  to.steel.box(x, y + up - 0.5, z, dx, dz, 0.05, 0.5, 2.5, BLUE); boards.add(text, x, y + up - 0.25, z, dx, dz, 2.4, 0.45);
}
