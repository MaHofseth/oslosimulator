/** The shape of the van's bodywork, and patches that lie on it. Local -z is forward, y = 0 is the road. */
import * as THREE from 'three';

type Line = [z: number, v: number][];
/** Outline from the side along the middle, and half the width seen from above. A mid-size van of about 5 m. */
const TOP: Line = [[-2.47, 0.74], [-2.44, 0.86], [-2.36, 0.96], [-2.2, 1.03], [-1.95, 1.09], [-1.66, 1.15], [-0.84, 1.8], [-0.66, 1.88], [-0.4, 1.93], [0.6, 1.95], [1.9, 1.94], [2.3, 1.9], [2.43, 1.84], [2.48, 1.76]];
const PLAN: Line = [[-2.47, 0.68], [-2.44, 0.78], [-2.36, 0.87], [-2.2, 0.925], [-1.95, 0.95], [-1.4, 0.965], [1.9, 0.965], [2.35, 0.945], [2.48, 0.91]];
export const FRONT = -2.47, REAR = 2.48, COWL = -1.66, BROW = -0.84, SILL = 0.26;

function read(line: Line, z: number): number {
  for (let i = 1; i < line.length; i++) if (z <= line[i][0]) { const [a, u] = line[i - 1], [b, v] = line[i]; return u + (v - u) * Math.max(0, (z - a) / (b - a)); }
  return line[line.length - 1][1];
}
export const top = (z: number) => read(TOP, z);
/** Half the width at a height: the sides lean in above the waist, and tuck under at the sill. */
export const side = (z: number, y: number) => read(PLAN, z) * (1 - 0.13 * Math.max(0, (y - 1.02) / 0.95) ** 1.5 - 0.1 * Math.max(0, (0.42 - y) / 0.2) ** 2);

/** One half of a cross-section, from the middle of the roof to under the sill. */
function ring(z: number): [x: number, y: number][] {
  const t = top(z), r = t > 1.3 ? 0.17 : Math.min(0.1, (t - 0.5) * 0.4), edge = side(z, t - r), flat = edge - r;
  const out: [number, number][] = [[0, t], [flat * 0.5, t - 0.006], [flat, t - 0.02]];
  for (const a of [30, 60, 90]) { const q = (a * Math.PI) / 180; out.push([flat + r * Math.sin(q), t - 0.02 - (r - 0.02) * (1 - Math.cos(q))]); }
  const low = t - r;
  for (const f of [0.3, 0.6, 0.85, 1]) { const y = low + (SILL - low) * f; out.push([side(z, y), y]); }
  out.push([side(z, SILL) - 0.12, SILL - 0.03]);
  return out;
}

const normal = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
/** A smooth surface through rows of points, as separate triangles with normals. */
export function sheet(rows: THREE.Vector3[][], keep: (row: number, column: number) => boolean = () => true): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], R = rows.length - 1, C = rows[0].length - 1;
  const normals = rows.map((row, i) => row.map((_, j) => {
    u.copy(rows[Math.min(R, i + 1)][j]).sub(rows[Math.max(0, i - 1)][j]);
    v.copy(row[Math.min(C, j + 1)]).sub(row[Math.max(0, j - 1)]);
    return normal.crossVectors(u, v).normalize().clone();
  }));
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) if (keep(i, j)) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) {
    const p = rows[i + a][j + b], n = normals[i + a][j + b];
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
}

const stations = [...TOP.map(([z]) => z), -1.3, -1.06, 0, 1.2].sort((a, b) => a - b);
/** Bodywork between two places along the van. `glass` gives the windscreen instead of the metal around it. */
export function shell(from = FRONT, to = REAR, glass = false): THREE.BufferGeometry {
  const zs = stations.filter((z) => z >= from - 1e-6 && z <= to + 1e-6);
  const rows = zs.map((z) => { const half = ring(z); return [...half.slice().reverse().map(([x, y]) => new THREE.Vector3(-x, y, z)), ...half.slice(1).map(([x, y]) => new THREE.Vector3(x, y, z))]; });
  const middle = (rows[0].length - 1) / 2;
  return sheet(rows, (i, j) => (zs[i] >= COWL - 1e-6 && zs[i + 1] <= BROW + 1e-6 && j >= middle - 2 && j < middle + 2) === glass);
}
/** The flat end of the van at the front or the back. */
export function end(z: number, forward: boolean): THREE.BufferGeometry {
  const half = ring(z), pos: number[] = [], nor: number[] = [], n = forward ? -1 : 1;
  const put = (x: number, y: number) => { pos.push(x, y, z); nor.push(0, 0, n); };
  for (let i = 1; i < half.length; i++) {
    const [ax, ay] = half[i - 1], [bx, by] = half[i];
    const tri = forward ? [[-ax, ay], [ax, ay], [bx, by], [-ax, ay], [bx, by], [-bx, by]] : [[ax, ay], [-ax, ay], [-bx, by], [ax, ay], [-bx, by], [bx, by]];
    for (const [x, y] of tri) put(x, y);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
}

/**
 * Something thin on the side of the van, between two heights that may change along it. `uv` runs the way it is read:
 * from left to right for somebody looking at that side.
 */
export function patch(x: 1 | -1, z0: number, z1: number, low: (z: number) => number, high: (z: number) => number, out = 0.004): THREE.BufferGeometry {
  const n = Math.max(1, Math.ceil((z1 - z0) / 0.2)), rows = 7, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) for (let k = 0; k <= rows; k++) {
    const f = i / n, z = z0 + (z1 - z0) * f, y = low(z) + (high(z) - low(z)) * (k / rows), w = side(z, y), lean = (side(z, y + 0.02) - side(z, y - 0.02)) / 0.04, turn = (side(z + 0.03, y) - side(z - 0.03, y)) / 0.06;
    normal.set(x, -lean, -turn).normalize();
    pos.push(x * w + normal.x * out, y + normal.y * out, z + normal.z * out); nor.push(normal.x, normal.y, normal.z); uv.push(x > 0 ? 1 - f : f, k / rows);
    if (i && k) { const b = i * (rows + 1) + k, a = b - rows - 1; idx.push(...(x > 0 ? [a - 1, a, b, a - 1, b, b - 1] : [a - 1, b, a, a - 1, b - 1, b])); }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
