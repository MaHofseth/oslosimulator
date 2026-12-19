/**
 * Walls seen from above, as line segments in a grid. Testing triangles from every building for every step of the car
 * would be slow, and only walls matter to a car. No graphics here: shapes come in as plain arrays.
 */
import type { Contact } from './physics';

const CELL = 8;
const key = (i: number, j: number) => i * 65536 + j;

interface Line { ax: number; az: number; bx: number; bz: number; low: number; high: number }
interface Wall extends Line { owner: unknown; /** Counts questions, as one wall lies in several cells. */ seen: number }

export class Walls {
  private readonly cells = new Map<number, Wall[]>();
  private readonly owned = new Map<unknown, number[]>();
  private turn = 0;

  has(owner: unknown): boolean { return this.owned.has(owner); }
  owners(): Iterable<unknown> { return this.owned.keys(); }

  /**
   * Adds the upright parts of a shape made of triangles. `m` is its place in the world: a 4 x 4 matrix, column by column.
   * Floors, roofs and anything leaning more than 45 degrees are left out.
   */
  addShape(owner: unknown, pos: ArrayLike<number>, index: ArrayLike<number> | undefined, m: ArrayLike<number>): void {
    const n = index ? index.length : pos.length / 3, p = new Float64Array(9);
    let last: Line | undefined;
    if (!this.owned.has(owner)) this.owned.set(owner, []); // known, even if it has no walls
    for (let i = 0; i + 2 < n; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = (index ? index[i + k] : i + k) * 3, x = pos[v], y = pos[v + 1], z = pos[v + 2];
        p[k * 3] = m[0] * x + m[4] * y + m[8] * z + m[12];
        p[k * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
        p[k * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      }
      const ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], vx = p[6] - p[0], vy = p[7] - p[1], vz = p[8] - p[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, flat = Math.hypot(nx, nz);
      if (flat < 1e-6 || Math.abs(ny) > flat) continue;
      // Its widest side, seen from above.
      let a = 0, b = 1, far = -1;
      for (const [q, r] of [[0, 1], [1, 2], [2, 0]]) {
        const d = (p[q * 3] - p[r * 3]) ** 2 + (p[q * 3 + 2] - p[r * 3 + 2]) ** 2;
        if (d > far) { far = d; a = q; b = r; }
      }
      const w = { ax: p[a * 3], az: p[a * 3 + 2], bx: p[b * 3], bz: p[b * 3 + 2], low: Math.min(p[1], p[4], p[7]), high: Math.max(p[1], p[4], p[7]) };
      // The other half of the same rectangle.
      if (last && w.low === last.low && w.high === last.high && ((near(w.ax, last.ax) && near(w.az, last.az) && near(w.bx, last.bx) && near(w.bz, last.bz)) || (near(w.ax, last.bx) && near(w.az, last.bz) && near(w.bx, last.ax) && near(w.bz, last.az)))) continue;
      last = w;
      this.put(owner, w);
    }
  }

  add(owner: unknown, ax: number, az: number, bx: number, bz: number, low: number, high: number): void { this.put(owner, { ax, az, bx, bz, low, high }); }

  /** Something thin and upright, such as the trunk of a tree. */
  addPost(owner: unknown, x: number, z: number, low: number, high: number): void { this.enter(key(Math.floor(x / CELL), Math.floor(z / CELL)), { ax: x, az: z, bx: x, bz: z, low, high, owner, seen: 0 }); }

  remove(owner: unknown): void {
    const used = this.owned.get(owner);
    if (!used) return;
    this.owned.delete(owner);
    for (const k of new Set(used)) {
      const left = this.cells.get(k)!.filter((w) => w.owner !== owner);
      if (left.length) this.cells.set(k, left); else this.cells.delete(k);
    }
  }

  private put(owner: unknown, w: Line): void {
    const wall: Wall = { ...w, owner, seen: 0 }, length = Math.hypot(w.bx - w.ax, w.bz - w.az);
    // Walk along it in short steps, with the cells either side of a corner included.
    const steps = Math.ceil(length / (CELL / 2)) || 1, done = new Set<number>();
    for (let s = 0; s <= steps; s++) {
      const x = w.ax + ((w.bx - w.ax) * s) / steps, z = w.az + ((w.bz - w.az) * s) / steps;
      for (const ox of [-1, 1]) for (const oz of [-1, 1]) {
        const k = key(Math.floor((x + ox) / CELL), Math.floor((z + oz) / CELL));
        if (done.has(k)) continue;
        done.add(k);
        this.enter(k, wall);
      }
    }
  }

  private enter(k: number, wall: Wall): void {
    const used = this.owned.get(wall.owner), l = this.cells.get(k);
    if (used) used.push(k); else this.owned.set(wall.owner, [k]);
    if (l) l.push(wall); else this.cells.set(k, [wall]);
  }

  private *around(x0: number, z0: number, x1: number, z1: number): Iterable<Wall> {
    const turn = ++this.turn;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      for (const w of this.cells.get(key(i, j)) ?? []) if (w.seen !== turn) { w.seen = turn; yield w; }
    }
  }

  /** The wall deepest inside a circle, between two heights, and the way out. Walls of `skip`, or those it says yes to, do not count. */
  touch(x: number, z: number, r: number, low: number, high: number, skip?: unknown): Contact | undefined {
    let best: Contact | undefined;
    for (const w of this.around(x - r, z - r, x + r, z + r)) {
      if (w.low > high || w.high < low || (skip && (typeof skip === 'function' ? skip(w.owner) : w.owner === skip))) continue;
      const ux = w.bx - w.ax, uz = w.bz - w.az, l2 = ux * ux + uz * uz, t = l2 ? Math.max(0, Math.min(1, ((x - w.ax) * ux + (z - w.az) * uz) / l2)) : 0;
      const ox = x - w.ax - ux * t, oz = z - w.az - uz * t, d = Math.hypot(ox, oz), depth = r - d;
      if (depth <= 0 || (best && depth <= best.depth)) continue;
      // Right on the wall there is no telling the sides apart, so either will do.
      best = d > 1e-4 ? { nx: ox / d, nz: oz / d, depth } : { nx: -uz / (Math.sqrt(l2) || 1), nz: ux / (Math.sqrt(l2) || 1), depth };
    }
    return best;
  }

  /** How much of the way from a to b is clear, 0 to 1, for something at height y. */
  clear(ax: number, az: number, bx: number, bz: number, y: number): number {
    let best = 1;
    const dx = bx - ax, dz = bz - az;
    for (const w of this.around(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))) {
      if (w.low > y || w.high < y) continue;
      const ux = w.bx - w.ax, uz = w.bz - w.az, det = dx * uz - dz * ux;
      if (Math.abs(det) < 1e-9) continue;
      const ox = w.ax - ax, oz = w.az - az, t = (ox * uz - oz * ux) / det, s = (ox * dz - oz * dx) / det;
      if (t >= 0 && t < best && s >= 0 && s <= 1) best = t;
    }
    return best;
  }
}
const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
