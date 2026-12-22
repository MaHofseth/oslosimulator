/** The shape of the van's bodywork, and patches that lie on it. Local -z is forward, y = 0 is the road. */
import * as THREE from 'three';

type Line = [z: number, v: number][];
/** Outline from the side along the middle, and half the width seen from above. A mid-size van of about 5 m. */
const TOP: Line = [[-2.47, 0.74], [-2.44, 0.86], [-2.36, 0.96], [-2.2, 1.03], [-1.95, 1.09], [-1.66, 1.15], [-0.84, 1.8], [-0.66, 1.88], [-0.4, 1.93], [0.6, 1.95], [1.9, 1.94], [2.3, 1.9], [2.43, 1.84], [2.48, 1.76]];
const PLAN: Line = [[-2.47, 0.68], [-2.44, 0.78], [-2.36, 0.87], [-2.2, 0.925], [-1.95, 0.95], [-1.4, 0.965], [1.9, 0.965], [2.35, 0.945], [2.48, 0.91]];
export const FRONT = -2.47, REAR = 2.48, COWL = -1.66, BROW = -0.84, SILL = 0.26, BOTTOM = SILL - 0.03;
export const WHEEL = 0.335, AXLES = [-1.52, 1.48];
/**
 * The openings for the wheels: a circle round a point a little above each hub, open at the bottom, with a dark well behind
 * it as deep as a front wheel at full lock reaches in.
 */
export const ARCH = 0.44, HUB = WHEEL + 0.02, WELL = 0.62;
/** The part of each side the opening is cut from: between two stations, and up from the sill to the ring's point LOW. */
const CUTS: [axle: number, from: number, to: number][] = [[AXLES[0], -2.0, -1.0], [AXLES[1], 1.0, 1.98]];
const LOW = 6;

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
  out.push([side(z, SILL) - 0.12, BOTTOM]);
  return out;
}

const normal = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3();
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

const stations = [...TOP.map(([z]) => z), ...CUTS.flatMap(([, a, b]) => [a, b]), -1.3, -1.06, 0, 1.2].filter((z, i, all) => all.indexOf(z) === i).sort((a, b) => a - b);
/** Bodywork between two places along the van. `glass` gives the windscreen instead of the metal around it; `open` leaves the wheels' cuts out. */
export function shell(from = FRONT, to = REAR, glass = false, open = false): THREE.BufferGeometry {
  const zs = stations.filter((z) => z >= from - 1e-6 && z <= to + 1e-6);
  const rows = zs.map((z) => { const half = ring(z); return [...half.slice().reverse().map(([x, y]) => new THREE.Vector3(-x, y, z)), ...half.slice(1).map(([x, y]) => new THREE.Vector3(x, y, z))]; });
  const middle = (rows[0].length - 1) / 2;
  return sheet(rows, (i, j) => {
    if (open && (j < middle - LOW || j >= middle + LOW) && CUTS.some(([, a, b]) => zs[i] >= a - 1e-6 && zs[i + 1] <= b + 1e-6)) return false;
    return (zs[i] >= COWL - 1e-6 && zs[i + 1] <= BROW + 1e-6 && j >= middle - 2 && j < middle + 2) === glass;
  });
}

/** Across the side where it is not in `ring`'s points: the sheet's own straight line under the sill. */
const across = (z: number, y: number) => y >= SILL ? side(z, y) : side(z, SILL) - 0.12 * ((SILL - y) / (SILL - BOTTOM));
const outward = (s: number, z: number, y: number) => normal.set(s, -(across(z, y + 0.01) - across(z, y - 0.01)) / 0.02, -(across(z + 0.01, y) - across(z - 0.01, y)) / 0.02).normalize().clone();
/** The edge of an opening, from the bottom behind the wheel, over it, to the bottom in front. */
function round(s: number, axle: number, out?: number): THREE.Vector3[] {
  const a0 = Math.asin((HUB - BOTTOM) / ARCH), n = 32, pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = -a0 + ((Math.PI + 2 * a0) * i) / n, z = axle + ARCH * Math.cos(a), y = HUB + ARCH * Math.sin(a);
    pts.push(new THREE.Vector3(s * (out ?? across(z, y)), y, z));
  }
  return pts;
}
/** Triangles facing the way of `want`, each corner with its own normal. */
function faces(): { put: (p: THREE.Vector3[], n: THREE.Vector3[], want: THREE.Vector3) => void; done: () => THREE.BufferGeometry } {
  const pos: number[] = [], nor: number[] = [];
  return {
    put(p, n, want) {
      const order = u.copy(p[1]).sub(p[0]).cross(v.copy(p[2]).sub(p[0])).dot(want) < 0 ? [0, 2, 1] : [0, 1, 2];
      for (const k of order) { pos.push(p[k].x, p[k].y, p[k].z); nor.push(n[k].x, n[k].y, n[k].z); }
    },
    done: () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)),
  };
}
/** Bodywork round each opening: fills the cut that `shell` leaves, from its straight edges in to the circle. */
export function surround(): THREE.BufferGeometry {
  const f = faces();
  for (const s of [1, -1]) for (const [axle, from, to] of CUTS) {
    const edge: THREE.Vector3[] = [], at = (z: number, k: number) => { const [x, y] = ring(z)[k]; return new THREE.Vector3(s * x, y, z); };
    // Only the sheet's own points, so that the two meet without a gap.
    const walk = (p: THREE.Vector3) => { if (!edge.length || edge[edge.length - 1].distanceTo(p) > 1e-6) edge.push(p); };
    const last = ring(from).length - 1;
    for (let k = last; k >= LOW; k--) walk(at(to, k)); // up behind it, along the sheet's own edge
    for (const z of stations.filter((z) => z > from + 1e-6 && z < to - 1e-6).reverse()) walk(at(z, LOW)); // over it
    for (let k = LOW; k <= last; k++) walk(at(from, k)); // and down in front
    const circle = round(s, axle), turn = (p: THREE.Vector3) => { const a = Math.atan2(p.y - HUB, p.z - axle); return a < -Math.PI / 2 ? a + 2 * Math.PI : a; };
    const put = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => f.put([a, b, c], [a, b, c].map((p) => outward(s, p.z, p.y)), w.set(s, 0, 0));
    let i = 0, j = 0;
    while (i < edge.length - 1 || j < circle.length - 1) {
      if (j === circle.length - 1 || (i < edge.length - 1 && turn(edge[i + 1]) <= turn(circle[j + 1]))) put(edge[i], edge[++i], circle[j]);
      else put(edge[i], circle[++j], circle[j - 1]);
    }
  }
  return f.done();
}
/** The dark wells behind the openings: a round roof, open below, and a wall at the inner end. */
export function wells(): THREE.BufferGeometry {
  const f = faces();
  for (const s of [1, -1]) for (const axle of AXLES) {
    const face = side(axle, 0.6), outer = round(s, axle, face + 0.016), inner = round(s, axle, face - WELL), hub = new THREE.Vector3(s * (face - WELL), HUB, axle);
    const toAxis = (p: THREE.Vector3) => new THREE.Vector3(0, HUB - p.y, axle - p.z).normalize(), wall = new THREE.Vector3(s, 0, 0);
    for (let i = 0; i < outer.length - 1; i++) {
      const quad = [outer[i], outer[i + 1], inner[i + 1], inner[i]], mid = toAxis(outer[i].clone().lerp(outer[i + 1], 0.5));
      for (const t of [[0, 1, 2], [0, 2, 3]]) f.put(t.map((k) => quad[k]), t.map((k) => toAxis(quad[k])), mid);
      f.put([hub, inner[i], inner[i + 1]], [wall, wall, wall], wall);
    }
    f.put([hub, inner[inner.length - 1], inner[0]], [wall, wall, wall], wall);
  }
  return f.done();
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
