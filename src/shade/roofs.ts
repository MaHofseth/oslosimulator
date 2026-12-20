import * as THREE from 'three';
import { cover } from '../world/land';

const SIZE = 128, CELL = 2, BUDGET = 900; // cells across, metres to each, and how many are looked up for one picture
/** Metres across the picture: it repeats after that. */
export const SPAN = SIZE * CELL;
const mod = (v: number) => ((v % SIZE) + SIZE) % SIZE;

/**
 * Where bridges and tunnels keep the ground dry, as a picture from above round the eye: whether there is a roof, and its height times
 * that, so that it can be read between two places. Filled in bit by bit: a place keeps its cell as long as it is near enough.
 */
export class Roofs {
  private readonly data = new Uint16Array(SIZE * SIZE * 2);
  readonly texture = new THREE.DataTexture(this.data, SIZE, SIZE, THREE.RGFormat, THREE.HalfFloatType);
  private readonly held = new Int32Array(SIZE * SIZE * 2).fill(1 << 30);
  private i = NaN; private j = NaN; private open = true; private count = 0;
  constructor(private readonly roof: (x: number, z: number) => number | undefined = cover) {
    const { texture: t } = this; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    t.clone = () => t; // the same for every material
  }
  /** Is there any roof near the eye? */
  get any(): boolean { return this.count > 0; }

  update(x: number, z: number, budget = BUDGET): void {
    const i = Math.round(x / CELL) - SIZE / 2, j = Math.round(z / CELL) - SIZE / 2, { held, data } = this;
    if (i === this.i && j === this.j && !this.open) return;
    this.i = i; this.j = j; this.open = false;
    for (let b = 0; b < SIZE; b++) for (let a = 0; a < SIZE; a++) {
      const u = i + a, v = j + b, k = (mod(v) * SIZE + mod(u)) * 2;
      if (held[k] === u && held[k + 1] === v) continue;
      if (budget-- <= 0) { this.open = true; return; }
      held[k] = u; held[k + 1] = v;
      const y = this.roof((u + 0.5) * CELL, (v + 0.5) * CELL), was = data[k];
      data[k] = y === undefined ? 0 : ONE; data[k + 1] = y === undefined ? 0 : THREE.DataUtils.toHalfFloat(y);
      if (was || y !== undefined) { this.count += (data[k] ? 1 : 0) - (was ? 1 : 0); this.texture.needsUpdate = true; }
    }
  }
}
const ONE = THREE.DataUtils.toHalfFloat(1);
