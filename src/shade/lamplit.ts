/** Corners of a drawing as Mesher (src/world/mesh.ts) collects them. */
interface Drawn { pos: number[]; nor: number[]; col: number[] }

/** Lamps underground, put into boxes so that a corner of a wall only asks those near it. */
export class Lit {
  private readonly boxes = new Map<number, number[]>();
  private static readonly WIDE = 9;
  private static box(x: number, z: number): number { return Math.floor(x / Lit.WIDE) * 100003 + Math.floor(z / Lit.WIDE); }
  add(x: number, y: number, z: number): void { const k = Lit.box(x, z), b = this.boxes.get(k); if (b) b.push(x, y, z); else this.boxes.set(k, [x, y, z]); }

  /** A lamp in every so many metres of each long shining face of a drawing. */
  static from(m: Drawn, every = 1.5): Lit {
    const out = new Lit(), { pos } = m, seen = new Set<string>();
    for (let i = 0; i + 11 < pos.length; i += 12) {
      const p = (k: number): number[] => pos.slice(i + k * 3, i + k * 3 + 3), [a, b, c] = [p(0), p(1), p(2)], far = (u: number[], v: number[]): number => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]), l = far(a, b), w = far(b, c), long = l > w, n = Math.max(1, Math.round(Math.max(l, w) / every));
      for (let k = 0; k < n; k++) {
        const s = long ? (k + 0.5) / n : 0.5, t = long ? 0.5 : (k + 0.5) / n, at = [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * s + (c[q] - b[q]) * t), key = at.map((v) => Math.round(v / 0.7)).join();
        if (!seen.has(key)) { seen.add(key); out.add(at[0], at[1], at[2]); } // the sides of one fitting are one lamp
      }
    }
    return out;
  }

  /** How much of the lamps' light comes to a place that faces (nx, ny, nz), from `least` in the farthest corner to 1. */
  at(x: number, y: number, z: number, nx: number, ny: number, nz: number, least = 0.4): number {
    let sum = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const b = this.boxes.get(Lit.box(x + i * Lit.WIDE, z + j * Lit.WIDE)); if (!b) continue;
      for (let k = 0; k < b.length; k += 3) {
        const dx = b[k] - x, dy = b[k + 1] - y, dz = b[k + 2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 81 || dy < -1.5) continue; // what lies under a floor does not light it
        sum += (0.4 + 0.6 * Math.abs(dx * nx + dy * ny + dz * nz) / Math.sqrt(d2 + 0.01)) / (1 + d2 / 5) * (1 - d2 / 81);
      }
    }
    return least + (1 - least) * (1 - Math.exp(-0.8 * sum));
  }

  /** Paints that light into the corners `from` to `to` of a drawing. */
  shade(m: Drawn, from = 0, to = m.pos.length / 3, least = 0.4): void {
    const { pos, nor, col } = m;
    for (let i = from; i < to; i++) { const v = this.at(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 4] / 127, nor[i * 4 + 1] / 127, nor[i * 4 + 2] / 127, least); for (let q = 0; q < 3; q++) col[i * 4 + q] = Math.round(col[i * 4 + q] * v); }
  }
}
