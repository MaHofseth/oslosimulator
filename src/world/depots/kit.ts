import * as THREE from 'three';

export type Vec3 = [number, number, number];
export type Ring = THREE.Vector2[];
export type RGB = [number, number, number];

const shade = new THREE.Color();
export function rgb(css: string, k = 1): RGB { shade.set(css); return [shade.r * k, shade.g * k, shade.b * k]; }

/** Collects triangles per material, so a whole depot ends up as a handful of meshes. Positions are relative to `origin`. */
export class Kit {
  private readonly parts = new Map<string, { pos: number[]; nor: number[]; col: number[]; uv: number[] }>();
  constructor(readonly origin: THREE.Vector3) {}

  private part(mat: string) {
    let p = this.parts.get(mat);
    if (!p) this.parts.set(mat, (p = { pos: [], nor: [], col: [], uv: [] }));
    return p;
  }

  /** Corners counter-clockwise seen from the front. */
  tri(mat: string, a: Vec3, b: Vec3, c: Vec3, color: RGB, uv?: number[]): void {
    const p = this.part(mat), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-7) return;
    for (const q of [a, b, c]) {
      p.pos.push(q[0] - this.origin.x, q[1] - this.origin.y, q[2] - this.origin.z);
      p.nor.push(nx / l, ny / l, nz / l);
      p.col.push(color[0], color[1], color[2]);
    }
    if (uv) p.uv.push(...uv); else p.uv.push(0, 0, 0, 0, 0, 0);
  }

  /** `uv` is [u0, v0, u1, v1] for corners a and c. */
  quad(mat: string, a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: RGB, uv: [number, number, number, number] = [0, 0, 1, 1]): void {
    const [u0, v0, u1, v1] = uv;
    this.tri(mat, a, b, c, color, [u0, v0, u1, v0, u1, v1]);
    this.tri(mat, a, c, d, color, [u0, v0, u1, v1, u0, v1]);
  }

  /** A box with its base at (x, y, z). `along` runs with the unit vector (dx, dz), `across` to its right. */
  box(mat: string, x: number, y: number, z: number, dx: number, dz: number, across: number, up: number, along: number, color: RGB, base = false): void {
    const at = (r: number, h: number, f: number): Vec3 => [x - dz * r + dx * f, y + h, z + dx * r + dz * f], r = across / 2, f = along / 2;
    this.quad(mat, at(-r, 0, -f), at(r, 0, -f), at(r, up, -f), at(-r, up, -f), color);
    this.quad(mat, at(r, 0, f), at(-r, 0, f), at(-r, up, f), at(r, up, f), color);
    this.quad(mat, at(r, 0, -f), at(r, 0, f), at(r, up, f), at(r, up, -f), color);
    this.quad(mat, at(-r, 0, f), at(-r, 0, -f), at(-r, up, -f), at(-r, up, f), color);
    this.quad(mat, at(-r, up, -f), at(r, up, -f), at(r, up, f), at(-r, up, f), color);
    if (base) this.quad(mat, at(-r, 0, f), at(r, 0, f), at(r, 0, -f), at(-r, 0, -f), color);
  }

  /** A cylinder between two points. */
  rod(mat: string, a: Vec3, b: Vec3, radius: number, color: RGB, sides = 8, caps = false, end = radius): void {
    const axis = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new THREE.Vector3(Math.abs(axis.y) > 0.9 ? 1 : 0, Math.abs(axis.y) > 0.9 ? 0 : 1, 0).cross(axis).normalize(), v = axis.clone().cross(u);
    const at = (p: Vec3, k: number, r: number): Vec3 => {
      const t = (k / sides) * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r;
      return [p[0] + u.x * c + v.x * s, p[1] + u.y * c + v.y * s, p[2] + u.z * c + v.z * s];
    };
    for (let k = 0; k < sides; k++) {
      this.quad(mat, at(a, k, radius), at(a, k + 1, radius), at(b, k + 1, end), at(b, k, end), color);
      if (caps) { this.tri(mat, b, at(b, k, end), at(b, k + 1, end), color); this.tri(mat, a, at(a, k + 1, radius), at(a, k, radius), color); }
    }
  }

  meshes(materials: Record<string, THREE.Material>): THREE.Mesh[] {
    return [...this.parts].map(([name, p]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
      const m = new THREE.Mesh(g, materials[name]);
      m.name = name;
      m.position.copy(this.origin);
      m.updateMatrixWorld();
      m.matrixAutoUpdate = false;
      return m;
    });
  }
}

/** Reads an x,z list as a ring with positive area (in x,z), without a repeated last point. */
export function toRing(p: number[]): Ring {
  const out: Ring = [];
  for (let i = 0; i < p.length; i += 2) {
    const q = new THREE.Vector2(p[i], p[i + 1]);
    if (!out.length || out[out.length - 1].distanceTo(q) > 0.05) out.push(q);
  }
  if (out.length > 1 && out[0].distanceTo(out[out.length - 1]) < 0.05) out.pop();
  return THREE.ShapeUtils.area(out) < 0 ? out.reverse() : out;
}

export function inside(ring: Ring, x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** Cuts a convex polygon with the half plane x * nx + z * nz <= d. */
export function cut(poly: Ring, nx: number, nz: number, d: number): Ring {
  const out: Ring = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], da = a.x * nx + a.y * nz - d, db = b.x * nx + b.y * nz - d;
    if (da <= 0) out.push(a);
    if (da < 0 !== db < 0 && da !== db) out.push(a.clone().lerp(b, da / (da - db)));
  });
  return out;
}

/** Splits a ring into small convex pieces on a grid, so a surface can follow uneven ground. */
export function pieces(ring: Ring, size: number, visit: (piece: Ring, cx: number, cz: number) => void): void {
  for (const t of THREE.ShapeUtils.triangulateShape(ring, [])) {
    const tri = t.map((i) => ring[i]), xs = tri.map((p) => p.x), zs = tri.map((p) => p.y);
    for (let i = Math.floor(Math.min(...xs) / size); i * size < Math.max(...xs); i++) {
      const strip = cut(cut(tri, -1, 0, -i * size), 1, 0, (i + 1) * size);
      if (strip.length < 3) continue;
      for (let j = Math.floor(Math.min(...zs) / size); j * size < Math.max(...zs); j++) {
        const piece = cut(cut(strip, 0, -1, -j * size), 0, 1, (j + 1) * size);
        if (piece.length > 2) visit(piece, (i + 0.5) * size, (j + 0.5) * size);
      }
    }
  }
}

/** Fan of a convex piece, facing up or down. */
export function fan(kit: Kit, mat: string, piece: Ring, y: (x: number, z: number) => number, color: RGB, up = true, uv = 0): void {
  const v = piece.map((p): Vec3 => [p.x, y(p.x, p.y), p.y]), t = piece.map((p) => [p.x * uv, p.y * uv]);
  const ccw = THREE.ShapeUtils.area(piece) < 0 === up; // seen from above, x right and z down the page
  for (let i = 1; i < v.length - 1; i++) {
    const [b, c] = ccw ? [i, i + 1] : [i + 1, i];
    kit.tri(mat, v[0], v[b], v[c], color, [...t[0], ...t[b], ...t[c]]);
  }
}
