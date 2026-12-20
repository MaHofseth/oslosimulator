import * as THREE from 'three';

const colours = new Map<string, THREE.Color>();
const colour = (hex: string) => colours.get(hex) ?? colours.set(hex, new THREE.Color(hex)).get(hex)!;

/** Collects coloured triangles so that each part of the tram ends up as a single draw call. */
export class Mesher {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private uvs: number[] = [];

  /** `baked` multiplies in a fixed light from above, for parts drawn unlit. */
  constructor(private readonly baked = false) {}

  vertex(p: THREE.Vector3, n: THREE.Vector3, hex: string, u = 0, v = 0): void {
    const c = colour(hex), k = this.baked ? 0.8 + 0.2 * n.y - 0.08 * Math.abs(n.z) : 1;
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r * k, c.g * k, c.b * k); this.uvs.push(u, v);
  }

  /** Adds a whole geometry in one colour. */
  add(geo: THREE.BufferGeometry, hex: string, at = new THREE.Matrix4()): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(at);
    const p = g.attributes.position, n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) this.vertex(a.fromBufferAttribute(p, i), b.fromBufferAttribute(n, i), hex);
    return this;
  }

  box(w: number, h: number, d: number, hex: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), hex, at(x, y, z, rx, ry, rz));
  }

  /** A round bar between two points. */
  rod(a: [number, number, number], b: [number, number, number], r: number, hex: string, sides = 8): this {
    const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), l = d.length();
    const m = new THREE.Matrix4().compose(p.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r, r, l, sides, 1), hex, m);
  }

  /** A block whose side profile is the given (z, y) outline, `width` across. */
  slab(outline: [number, number][], width: number, hex: string, x = 0): this {
    const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(-z, y)));
    return this.add(new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2).rotateY(Math.PI / 2), hex, at(x, 0, 0));
  }

  /** A flat rectangle facing +z of its own frame, with texture coordinates. */
  face(w: number, h: number, m: THREE.Matrix4, uv: [number, number, number, number] = [0, 0, 1, 1], hex = '#fff'): this {
    const n = new THREE.Vector3(0, 0, 1).transformDirection(m);
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]])
      this.vertex(new THREE.Vector3((i - 0.5) * w, (j - 0.5) * h, 0).applyMatrix4(m), n, hex, uv[0] + i * (uv[2] - uv[0]), uv[1] + j * (uv[3] - uv[1]));
    return this;
  }

  /** A flat or curved sheet through a grid of points, in rows; seen from the side where rows x columns points. */
  sheet(grid: THREE.Vector3[][], hex: string): this {
    loft(grid, (i, j, normals) => cell(this, grid, normals, i, j, hex));
    return this;
  }

  /** Moves corners: `to` changes the place it is given. */
  bend(to: (p: THREE.Vector3) => void): this {
    const p = new THREE.Vector3();
    for (let i = 0; i < this.pos.length; i += 3) { to(p.fromArray(this.pos, i)); p.toArray(this.pos, i); }
    return this;
  }
  /** Darkens or lightens everything added since vertex `from`, by where it is and which way it faces. */
  shade(light: (p: THREE.Vector3, n: THREE.Vector3) => number, from = 0): this {
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = from * 3; i < this.pos.length; i += 3) {
      const k = light(p.fromArray(this.pos, i), n.fromArray(this.nor, i));
      for (let j = 0; j < 3; j++) this.col[i + j] *= k;
    }
    return this;
  }

  get vertices(): number { return this.pos.length / 3; }
  get triangles(): number { return this.pos.length / 9; }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    return g;
  }
}

export const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);

/**
 * Smooth surface through a grid of points, coloured cell by cell. Rows run upwards and columns run
 * clockwise seen from above, so that the outside faces out. `paint` is given the middle of each cell.
 */
export function loft(grid: THREE.Vector3[][], paint: (row: number, column: number, normals: THREE.Vector3[][]) => void): void {
  const last = grid.length - 1, end = grid[0].length - 1;
  const normals = grid.map((row, i) => row.map((_, j) => {
    const up = grid[Math.min(last, i + 1)][j].clone().sub(grid[Math.max(0, i - 1)][j]);
    const along = grid[i][Math.min(end, j + 1)].clone().sub(grid[i][Math.max(0, j - 1)]);
    const n = up.cross(along);
    return n.lengthSq() > 1e-12 ? n.normalize() : new THREE.Vector3(0, 1, 0);
  }));
  for (let i = 0; i < last; i++) for (let j = 0; j < end; j++) paint(i, j, normals);
}

/** One cell of a loft; `inset` draws the inside face instead, that far in from the surface. */
export function cell(to: Mesher, grid: THREE.Vector3[][], normals: THREE.Vector3[][], i: number, j: number, hex: string, inset = 0): void {
  const ring = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]];
  if (inset) ring.reverse();
  for (const [a, b] of ring) {
    const n = normals[a][b];
    to.vertex(inset ? grid[a][b].clone().addScaledVector(n, -inset) : grid[a][b], inset ? n.clone().negate() : n, hex);
  }
}
