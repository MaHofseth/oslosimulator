import { cover } from './land';

const CELL = 2, HALF = 15; // a little more than the box of rain and snow round the camera

/** Where it neither rains nor snows near the camera: under bridges and in tunnels. Asked for every drop, so it is looked up once for each small square. */
export class Shelter {
  private readonly under = new Float32Array(4 * HALF * HALF).fill(-Infinity);
  private i = NaN; private j = NaN; private any = false;

  around(x: number, z: number): this {
    const i = Math.round(x / CELL), j = Math.round(z / CELL);
    if (i === this.i && j === this.j) return this;
    this.i = i; this.j = j; this.any = false;
    for (let b = 0, k = 0; b < 2 * HALF; b++) for (let a = 0; a < 2 * HALF; a++, k++) {
      const y = cover((i + a - HALF + 0.5) * CELL, (j + b - HALF + 0.5) * CELL);
      this.under[k] = y ?? -Infinity; if (y !== undefined) this.any = true;
    }
    return this;
  }
  covers(x: number, y: number, z: number): boolean {
    if (!this.any) return false;
    const a = Math.floor(x / CELL) - this.i + HALF, b = Math.floor(z / CELL) - this.j + HALF;
    return a >= 0 && b >= 0 && a < 2 * HALF && b < 2 * HALF && y < this.under[b * 2 * HALF + a];
  }
}
