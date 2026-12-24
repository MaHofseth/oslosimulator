import type { ChunkData } from '../../map';
import { inside } from '../index2d';

type House = Pick<ChunkData['buildings'][number], 'p' | 'h'>;
const CELL = 25;

/** Which walls houses share: a roof ends there in a wall of its own, and has neither eaves nor a slope. */
export class Neighbours {
  private readonly cells = new Map<number, House[]>();
  constructor(houses: Iterable<House>) { for (const h of houses) this.add(h); }

  add(h: House): void {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < h.p.length; i += 2) { x0 = Math.min(x0, h.p[i]); x1 = Math.max(x1, h.p[i]); z0 = Math.min(z0, h.p[i + 1]); z1 = Math.max(z1, h.p[i + 1]); }
    for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) { const k = a * 100003 + b, l = this.cells.get(k); if (l) l.push(h); else this.cells.set(k, [h]); }
  }

  /** How much of a wall stands against another house at least `least` high, from 0 to 1. (nx, nz) looks out of the wall. */
  shared(own: House, ax: number, az: number, bx: number, bz: number, nx: number, nz: number, least: number): number {
    const n = Math.max(2, Math.min(9, Math.round(Math.hypot(bx - ax, bz - az) / 2))); let on = 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = ax + (bx - ax) * t + nx * 0.4, z = az + (bz - az) * t + nz * 0.4;
      if (this.cells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL))?.some((h) => h.p !== own.p && h.h >= least && inside(x, z, h.p))) on++;
    }
    return on / n;
  }
}
