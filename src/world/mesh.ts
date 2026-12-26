import * as THREE from 'three';
import type { Weather } from '../sim/tram';
import type { Stands } from '../ride/stands';
import type { Footing } from './sidewalks/walks';
import type { Nooks } from '../shade/nooks';

/** Sharp ground tiles near the camera: size in metres, and texture sizes in pixels for tiles, mapped chunks and the land between. */
export const TILE = 100, SHARP = 1024, COARSE = 1024, PLAIN = 128;

/** Geometry is made in a worker, sent as plain arrays, and wrapped into meshes by World. */
export type MaterialKey = 'facade' | 'prop' | 'rail' | 'light' | 'sign' | 'sea' | 'walk' | 'mark';
export interface Part {
  pos: Float32Array; nor?: Int8Array; col?: Uint8Array; uv?: Float32Array; /** Four numbers for each corner, for street/look.ts. */ mark?: Float32Array; idx?: Uint16Array | Uint32Array;
  /** Drawn only within so many metres of its square of the map, and nothing to walk or drive into. */
  to?: number;
  /** Bounding sphere, so the main thread need not compute it. */
  sphere: [number, number, number, number];
}
export interface Forest { matrix: Float32Array; color: Float32Array; kind: 'leaf' | 'spruce' | 'small' | 'wild' | 'tuft'; sphere: Part['sphere']; /** Drawn only when some of it is within so many metres. */ near?: number; /** The first so many are trees, and the rest bushes, which are not drawn from far off. */ tall?: number }
/** A set of points: `blades` are vertex ranges in the blade mesh. */
export interface Switch { node: number; edges: number[]; blades: { option: number; side: 1 | -1; from: number; count: number }[] }
export interface SignalPost { index: number; x: number; y: number; z: number; dx: number; dz: number }

export interface ChunkResult {
  kind: 'chunk'; id: number; key: string; weather: Weather;
  n: number; heights: Float32Array;
  /** Streets of the town away from the lines, where one may drive but nobody else does. */
  quiet?: { w: number; p: number[] }[];
  /** Streets wide enough for traffic. */
  streets: { w: number; p: number[]; o?: 1; low?: 1; l?: number[][]; /** Heights of a car road: see ChunkData. */ h?: number[] }[];
  /** Where bicycles stand. */
  bikes?: Stands;
  ground: Part; texture: ImageBitmap;
  /** Raised sidewalks, for standing on. */
  walks: Footing;
  parts: { mat: MaterialKey; part: Part; /** Walls that stop the van and people, besides those of the houses. */ solid?: 1 }[];
  forests: Forest[];
  wires?: Part;
  points?: { open: Part; closed: Float32Array; switches: Switch[] };
  signals: SignalPost[];
  /** Street lamps, light out of shops and lamps in tunnels: rows for src/shade/lamps.ts. */
  lamps: Float32Array;
  /** How much of the sky houses and trees hide from the street; none beyond the map. */
  nooks?: Nooks;
  /** Chunks that failed to load and that this one was made without: it is made anew once they are there. */
  lacks?: string[];
}
export interface PaintResult { kind: 'paint'; id: number; key: string; weather: Weather; texture: ImageBitmap }
export interface TileResult { kind: 'tile'; id: number; key: string; weather: Weather; ground: Part; texture: ImageBitmap }
export interface WalksResult { kind: 'walks'; id: number; key: string; walks: Footing }
export interface Failure { kind: 'error'; id: number; key: string; message: string }
/** The worker could not begin at all, so nothing will ever come. */
export interface Broken { kind: 'broken'; message: string }
export type Result = ChunkResult | PaintResult | TileResult | WalksResult | Failure | Broken;

export type RGB = readonly [number, number, number];
const scratch = new THREE.Color();
/** Linear colour as bytes. */
export function rgb(css: string, k = 1): RGB {
  scratch.set(css);
  const b = (v: number) => Math.min(255, Math.round(v * k * 255));
  return [b(scratch.r), b(scratch.g), b(scratch.b)];
}

export type Vec = readonly [number, number, number];

/** Collects triangles. Positions go in as world coordinates and are stored relative to the chunk's corner. */
export class Mesher {
  pos: number[] = []; nor: number[] = []; col: number[] = []; uv: number[] = []; idx: number[] = [];
  constructor(readonly x0: number, readonly z0: number, private readonly textured = false) {}

  get count(): number { return this.pos.length / 3; }

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: RGB, extra = 255, u = 0, v = 0): number {
    this.pos.push(x - this.x0, y, z - this.z0);
    this.nor.push(nx * 127, ny * 127, nz * 127, 0);
    this.col.push(c[0], c[1], c[2], extra);
    if (this.textured) this.uv.push(u, v);
    return this.count - 1;
  }

  /** Corners counter-clockwise as seen from the front. `uv` is [u0, v0, u1, v1] for corners a and c. */
  quad(a: Vec, b: Vec, c: Vec, d: Vec, color: RGB, extra = 255, uv: readonly [number, number, number, number] = [0, 0, 0, 0]): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    let l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { // a triangle whose first two or last corners are the same: without a direction no light would fall on it
      const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2], [px, py, pz, qx, qy, qz] = ux * ux + uy * uy + uz * uz > vx * vx + vy * vy + vz * vz ? [ux, uy, uz, wx, wy, wz] : [wx, wy, wz, vx, vy, vz];
      nx = py * qz - pz * qy; ny = pz * qx - px * qz; nz = px * qy - py * qx; l = Math.hypot(nx, ny, nz) || 1;
    }
    nx /= l; ny /= l; nz /= l;
    const i = this.vertex(...a, nx, ny, nz, color, extra, uv[0], uv[1]);
    this.vertex(...b, nx, ny, nz, color, extra, uv[2], uv[1]);
    this.vertex(...c, nx, ny, nz, color, extra, uv[2], uv[3]);
    this.vertex(...d, nx, ny, nz, color, extra, uv[0], uv[3]);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** A box standing at (x, y, z): `along` is measured along (dx, dz), `across` to the right of it. */
  box(x: number, y: number, z: number, dx: number, dz: number, across: number, up: number, along: number, c: RGB, extra = 255): void {
    const at = (r: number, h: number, f: number): Vec => [x - dz * r + dx * f, y + h, z + dx * r + dz * f];
    const r = across / 2, f = along / 2;
    this.quad(at(-r, 0, -f), at(r, 0, -f), at(r, up, -f), at(-r, up, -f), c, extra);
    this.quad(at(r, 0, f), at(-r, 0, f), at(-r, up, f), at(r, up, f), c, extra);
    this.quad(at(r, 0, -f), at(r, 0, f), at(r, up, f), at(r, up, -f), c, extra);
    this.quad(at(-r, 0, f), at(-r, 0, -f), at(-r, up, -f), at(-r, up, f), c, extra);
    this.quad(at(-r, up, -f), at(r, up, -f), at(r, up, f), at(-r, up, f), c, extra);
    this.quad(at(-r, 0, f), at(r, 0, f), at(r, 0, -f), at(-r, 0, -f), c, extra);
  }

  /** An upright post. */
  post(x: number, y: number, z: number, radius: number, height: number, c: RGB, sides = 6): void {
    const first = this.count;
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
      this.vertex(x + cx * radius, y, z + cz * radius, cx, 0, cz, c);
      this.vertex(x + cx * radius, y + height, z + cz * radius, cx, 0, cz, c);
      if (k) { const i = first + k * 2; this.idx.push(i - 2, i - 1, i, i, i - 1, i + 1); }
    }
  }

  part(): Part | undefined {
    if (!this.idx.length) return undefined;
    const pos = new Float32Array(this.pos);
    return {
      pos, nor: new Int8Array(this.nor), col: new Uint8Array(this.col), uv: this.textured ? new Float32Array(this.uv) : undefined,
      idx: this.count < 65536 ? new Uint16Array(this.idx) : new Uint32Array(this.idx), sphere: sphereOf(pos),
    };
  }
}

export function sphereOf(pos: ArrayLike<number>, pad = 0): Part['sphere'] {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { const k = i % 3; if (pos[i] < lo[k]) lo[k] = pos[i]; if (pos[i] > hi[k]) hi[k] = pos[i]; }
  return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + pad];
}
