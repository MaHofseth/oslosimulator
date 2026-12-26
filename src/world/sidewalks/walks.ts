/** The sidewalks of sidewalks.ts as something to draw, and as something to walk on. */
import { sphereOf, type Part } from '../mesh';

/** A strip of sidewalk, STRIDE numbers for each place along it: kerb x and z, the way to the back, how wide, height of kerb and of back, whether a wall stands there, metres along. `from` and `to` say whether it ends there. */
export interface Strip { p: number[]; from: boolean; to: boolean }
export const STRIDE = 9;
/** Width of the slope from the back down to the ground, and of the rise that feet and wheels feel before the kerb. */
export const FALL = 0.35, RISE = 0.25;
/** Metres of sidewalk on the picture: along it, and across from the kerb. See walk() in materials.ts. */
export const TILE = { along: 3, across: 6, kerb: 0.16 };
/** Metres: so far at most a strip reaches over the border of the chunk it belongs to, which is the one its kerb lies in. */
export const OVER = 6;
const UNDER = 0.06, RING = 7;

type Height = (x: number, z: number) => number;

/** One mesh for all strips of a chunk whose corner is at (x0, z0). `height` is the ground as drawn. */
export function mesh(strips: readonly Strip[], x0: number, z0: number, height: Height): Part | undefined {
  let n = 0, t = 0;
  for (const { p, from, to } of strips) { const k = p.length / STRIDE, e = +from + +to; n += k * RING + e * 8; t += (k - 1) * 36 + e * 18; }
  if (!n) return undefined;
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), uv = new Float32Array(n * 2), idx = n < 65536 ? new Uint16Array(t) : new Uint32Array(t); let v = 0, q = 0;
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, shade: number, u: number, w: number): void => {
    const l = Math.hypot(nx, ny, nz) / 127, c = shade * 255;
    pos[v * 3] = x - x0; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z - z0; nor[v * 4] = nx / l; nor[v * 4 + 1] = ny / l; nor[v * 4 + 2] = nz / l;
    col[v * 4] = col[v * 4 + 1] = col[v * 4 + 2] = c; col[v * 4 + 3] = 255; uv[v * 2] = u / TILE.along; uv[v * 2 + 1] = w / TILE.across; v++;
  };
  for (const { p, from, to } of strips) {
    const first = v, k = p.length / STRIDE;
    for (let i = 0; i < p.length; i += STRIDE) {
      const [x, z, nx, nz, w, h, b, wall, s] = p.slice(i, i + STRIDE), D = 4, gx = (height(x - D, z) - height(x + D, z)) / (2 * D), gz = (height(x, z - D) - height(x, z + D)) / (2 * D);
      const at = (r: number, up: number, ax: number, ay: number, az: number, shade: number, across: number): void => { const px = x + nx * r, pz = z + nz * r; put(px, height(px, pz) + up, pz, ax, ay, az, shade, s, across); };
      const mid = Math.max(w * 0.5, w - 1.2);
      at(0, -UNDER, -nx, 0.1, -nz, 0.5, TILE.kerb * 0.9);
      at(0.006, h - 0.022, -nx, 0.25, -nz, 0.86, 0.02);
      at(0.035, h, gx, 1, gz, 1, 0.03);
      at(TILE.kerb, h, gx, 1, gz, 1, TILE.kerb);
      at(mid, h + ((b - h) * mid) / w, gx, 1, gz, 1, mid);
      at(w, b, gx + nx * 0.2 * (1 - wall), 1, gz + nz * 0.2 * (1 - wall), wall ? 0.76 : 0.97, w); // darker in the corner by the wall
      at(w + FALL, -UNDER, gx + nx * 0.3, 1, gz + nz * 0.3, wall ? 0.7 : 0.9, w + FALL);
    }
    for (let i = 1; i < k; i++) for (let r = 1; r < RING; r++) { const a = first + (i - 1) * RING + r - 1; for (const m of [a, a + RING, a + 1, a + 1, a + RING, a + RING + 1]) idx[q++] = m; }
    // Where it ends it slopes down to the ground.
    for (const last of [false, true]) if (last ? to : from) {
      const i = last ? p.length - STRIDE : 0, [x, z, nx, nz, w, h, b, , s] = p.slice(i, i + STRIDE), o = last ? -1 : 1, dx = nz * o, dz = -nx * o, c = v; // away from the strip
      for (const [r, up] of [[0.035, h], [TILE.kerb, h], [w, b], [w + FALL, -UNDER]]) for (const out of [0, FALL]) { const px = x + nx * r + dx * out, pz = z + nz * r + dz * out; put(px, height(px, pz) + (out ? -UNDER : up), pz, dx * 0.3, 1, dz * 0.3, 0.95, s + (last ? out : -out), r); }
      for (let r = 0; r < 3; r++) { const a = c + r * 2; for (const m of last ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3]) idx[q++] = m; }
    }
  }
  return { pos, nor, col, uv, idx, sphere: sphereOf(pos) };
}

/** Four corners from the kerb at one place to the next and back along the houses, their heights, and the ends that slope. */
const QUAD = 13, CELL = 10;
/** What the game needs to stand on the strips of one chunk: the pieces, and which of them lie in each square of CELL metres. */
export interface Footing { x: number; z: number; n: number; quads: Float32Array; from: Uint32Array; list: Uint16Array }
export function footing(strips: readonly Strip[], x0: number, z0: number, size: number): Footing {
  const quads: number[] = [], n = size / CELL, cells: number[][] = Array.from({ length: n * n }, () => []);
  for (const { p, from, to } of strips) for (let i = STRIDE; i < p.length; i += STRIDE) {
    const a = p.slice(i - STRIDE, i), b = p.slice(i, i + STRIDE), q = [a[0], a[1], b[0], b[1], b[0] + b[2] * b[4], b[1] + b[3] * b[4], a[0] + a[2] * a[4], a[1] + a[3] * a[4], a[5], b[5], b[6], a[6], (from && i === STRIDE ? 1 : 0) + (to && i === p.length - STRIDE ? 2 : 0)];
    const at = (v: number, o: number): number => Math.max(0, Math.min(n - 1, Math.floor((v - o) / CELL))), xs = [q[0], q[2], q[4], q[6]], zs = [q[1], q[3], q[5], q[7]], id = quads.length / QUAD;
    for (let c = at(Math.min(...xs) - FALL, x0); c <= at(Math.max(...xs) + FALL, x0); c++) for (let d = at(Math.min(...zs) - FALL, z0); d <= at(Math.max(...zs) + FALL, z0); d++) cells[d * n + c].push(id);
    quads.push(...q);
  }
  const from = new Uint32Array(n * n + 1); cells.forEach((c, i) => { from[i + 1] = from[i] + c.length; });
  return { x: x0, z: z0, n, quads: new Float32Array(quads), from, list: new Uint16Array(cells.flat()) };
}

/** The square of a place. One beyond the border belongs to the square at the edge, where the pieces that reach over it are kept. */
const cellOf = (f: Footing, x: number, z: number): number => { const at = (v: number): number => Math.max(0, Math.min(f.n - 1, Math.floor(v / CELL))); return at(z - f.z) * f.n + at(x - f.x); };

/** Where on a sidewalk something is: metres from the kerb, how wide it is there, and the way from the street to the houses. */
export interface Spot { kerb: number; wide: number; dx: number; dz: number }

/** All sidewalks of the chunks in the game. */
export class Walks {
  private readonly laid = new Map<string, Footing>();
  private readonly waiting = new Map<string, (() => void)[]>();
  private size = 0;
  private ask: (key: string) => void = () => {};
  /** Called by the city when it begins. `ask` sends for the sidewalks of a chunk that may be too far away to be in the game. */
  open(size: number, ask: (key: string) => void): void { this.size = size; this.ask = ask; this.laid.clear(); }
  /** They stay for good, as they are small. Nothing, if they could not be made. */
  add(key: string, f?: Footing): void { if (f) this.laid.set(key, f); for (const go of this.waiting.get(key) ?? []) go(); this.waiting.delete(key); }
  /** Settles when the sidewalks of these chunks are known; at once if there is no city, as on the dev pages and in tests. */
  async ready(keys: Iterable<string>): Promise<void> {
    if (this.size) await Promise.all([...keys].filter((k) => !this.laid.has(k)).map((k) => new Promise<void>((go) => { const l = this.waiting.get(k); if (l) l.push(go); else { this.waiting.set(k, [go]); this.ask(k); } })));
  }

  /** How far the walked surface lies above the terrain. With `soft`, as feet and wheels feel it: rising for a while before the kerb. */
  rise(x: number, z: number, soft = false): number {
    let best = 0; if (!this.size) return best;
    for (let a = Math.floor((x - OVER) / this.size); a <= Math.floor((x + OVER) / this.size); a++) for (let b = Math.floor((z - OVER) / this.size); b <= Math.floor((z + OVER) / this.size); b++) { const f = this.laid.get(`${a}_${b}`); if (f) best = Math.max(best, this.on(f, x, z, soft)); }
    return best;
  }
  /** The same on the strips of one chunk, which may reach over its border. */
  private on(f: Footing, x: number, z: number, soft: boolean): number {
    const c = cellOf(f, x, z), q = f.quads; let best = 0;
    for (let k = f.from[c]; k < f.from[c + 1]; k++) {
      const o = f.list[k] * QUAD, open = q[o + 12];
      const inner = corner(q, o, x, z, 1, 2, 9, 10) ?? corner(q, o, x, z, 2, 3, 10, 11);
      if (inner !== undefined) { if (inner > best) best = inner; continue; }
      if (soft) best = Math.max(best, beside(q, o, x, z, 0, 1, 8, 9, RISE));
      best = Math.max(best, beside(q, o, x, z, 3, 2, 11, 10, FALL), open & 1 ? beside(q, o, x, z, 0, 3, 8, 11, FALL) : 0, open & 2 ? beside(q, o, x, z, 1, 2, 9, 10, FALL) : 0);
    }
    return best;
  }

  at(x: number, z: number): Spot | undefined {
    if (!this.size) return undefined;
    for (let a = Math.floor((x - OVER) / this.size); a <= Math.floor((x + OVER) / this.size); a++) for (let b = Math.floor((z - OVER) / this.size); b <= Math.floor((z + OVER) / this.size); b++) { const f = this.laid.get(`${a}_${b}`), s = f && this.spot(f, x, z); if (s) return s; }
    return undefined;
  }
  private spot(f: Footing, x: number, z: number): Spot | undefined {
    const c = cellOf(f, x, z), q = f.quads;
    for (let k = f.from[c]; k < f.from[c + 1]; k++) {
      const o = f.list[k] * QUAD;
      if (corner(q, o, x, z, 1, 2, 9, 10) === undefined && corner(q, o, x, z, 2, 3, 10, 11) === undefined) continue;
      const ux = q[o + 2] - q[o], uz = q[o + 3] - q[o + 1], l = Math.hypot(ux, uz) || 1, dx = uz / l, dz = -ux / l, out = (i: number): number => (q[o + i] - q[o]) * dx + (q[o + i + 1] - q[o + 1]) * dz;
      return { kerb: (x - q[o]) * dx + (z - q[o + 1]) * dz, wide: (out(4) + out(6)) / 2, dx, dz };
    }
    return undefined;
  }
}
/** The height at a place in the triangle of corners 0, b and c of a piece, if it lies in it. */
function corner(q: Float32Array, o: number, x: number, z: number, b: number, c: number, hb: number, hc: number): number | undefined {
  const ax = q[o], az = q[o + 1], bx = q[o + b * 2] - ax, bz = q[o + b * 2 + 1] - az, cx = q[o + c * 2] - ax, cz = q[o + c * 2 + 1] - az, det = bx * cz - bz * cx;
  if (Math.abs(det) < 1e-9) return undefined;
  const u = ((x - ax) * cz - (z - az) * cx) / det, v = (bx * (z - az) - bz * (x - ax)) / det;
  return u < -1e-5 || v < -1e-5 || u + v > 1 + 1e-5 ? undefined : q[o + 8] + (q[o + hb] - q[o + 8]) * u + (q[o + hc] - q[o + 8]) * v;
}
/** The slope beside one side of a piece. */
function beside(q: Float32Array, o: number, x: number, z: number, a: number, b: number, ha: number, hb: number, wide: number): number {
  const ax = q[o + a * 2], az = q[o + a * 2 + 1], ux = q[o + b * 2] - ax, uz = q[o + b * 2 + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))), d = Math.hypot(ax + ux * t - x, az + uz * t - z);
  return d >= wide ? 0 : (q[o + ha] + (q[o + hb] - q[o + ha]) * t) * (1 - d / wide);
}

export const walks = new Walks();
/** The ground with its sidewalks, as somebody walks on it. */
export const walked = (height: (x: number, z: number) => number | undefined): Height => (x, z) => (height(x, z) ?? 0) + walks.rise(x, z);
