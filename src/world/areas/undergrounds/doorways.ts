/** Cuts the doorways down to the metro and the passages under houses (plans.ts, DOORWAYS and BURROWS) out of houses that areas draw themselves: their fronts and foundations, and what one bumps into. */
import * as THREE from 'three';
import { BURROWS, DOORWAYS } from './plans';

/** How deep the cut goes into the house and out over the pavement, for windows with goods in them and for mouldings. */
const IN = 1.6, OUT = 0.9;
type Vertex = number[];
/** A block to cut out: upright planes round it, seen from above as a point on each and the way in, and from how low to how high. */
interface Block { sides: readonly { x: number; z: number; nx: number; nz: number }[]; x: number; z: number; r: number; low: number; high: number }
const BLOCKS: readonly Block[] = [
  ...DOORWAYS.map((d): Block => { const tx = -d.nz, tz = d.nx, s = (a: number, o: number, nx: number, nz: number): Block['sides'][number] => ({ x: d.x + tx * a + d.nx * o, z: d.z + tz * a + d.nz * o, nx, nz }); return { sides: [s(d.half, 0, -tx, -tz), s(-d.half, 0, tx, tz), s(0, OUT, -d.nx, -d.nz), s(0, -IN, d.nx, d.nz)], x: d.x, z: d.z, r: d.half + 2, low: d.y - 0.02, high: d.y + d.high }; }),
  ...BURROWS.map(({ q, low, high }): Block => {
    const x = q.reduce((n, p) => n + p.x / 4, 0), z = q.reduce((n, p) => n + p.z / 4, 0);
    return { sides: q.map((p, i) => { const e = q[(i + 1) % 4], l = Math.hypot(e.x - p.x, e.z - p.z) || 1; let nx = -(e.z - p.z) / l, nz = (e.x - p.x) / l; if ((x - p.x) * nx + (z - p.z) * nz < 0) { nx = -nx; nz = -nz; } return { x: p.x, z: p.z, nx, nz }; }), x, z, r: Math.max(...q.map((p) => Math.hypot(p.x - x, p.z - z))), low, high };
  }),
];

/** The shape without what lies in a doorway. All its attributes are carried along; most shapes have no doorway near and come back as they are. */
export function doorways(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.computeBoundingBox(); const box = g.boundingBox!, near = BLOCKS.filter((d) => d.x > box.min.x - d.r && d.x < box.max.x + d.r && d.z > box.min.z - d.r && d.z < box.max.z + d.r && d.high > box.min.y && d.low < box.max.y);
  if (!near.length) return g;
  const names = Object.keys(g.attributes), at = names.map((n) => g.attributes[n] as THREE.BufferAttribute), from = [0]; at.forEach((a, i) => from.push(from[i] + a.itemSize)); const p0 = from[names.indexOf('position')];
  const vertex = (i: number): Vertex => at.flatMap((a) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k))), count = g.index ? g.index.count : at[0].count, out: Vertex[] = [];
  const mix = (a: Vertex, b: Vertex, t: number): Vertex => a.map((v, i) => v + (b[i] - v) * t), add = (poly: Vertex[]): void => { for (let i = 2; i < poly.length; i++) out.push(poly[0], poly[i - 1], poly[i]); };
  for (let i = 0; i < count; i += 3) {
    let list: Vertex[][] = [[0, 1, 2].map((k) => vertex(g.index ? g.index.getX(i + k) : i + k))];
    for (const d of near) {
      const planes = [...d.sides.map((s) => (v: Vertex): number => (v[p0] - s.x) * s.nx + (v[p0 + 2] - s.z) * s.nz), (v: Vertex): number => v[p0 + 1] - d.low, (v: Vertex): number => d.high - v[p0 + 1]];
      list = list.flatMap((poly) => {
        if (planes.some((f) => poly.every((v) => f(v) <= 0))) return [poly];
        const kept: Vertex[][] = []; let rest = poly;
        for (const f of planes) {
          const inn: Vertex[] = [], beyond: Vertex[] = [];
          rest.forEach((v, k) => { const w = rest[(k + 1) % rest.length], a = f(v), b = f(w); if (a >= 0) inn.push(v); if (a <= 0) beyond.push(v); if (a * b < 0) { const m = mix(v, w, a / (a - b)); inn.push(m); beyond.push(m); } });
          if (beyond.length > 2) kept.push(beyond);
          rest = inn; if (rest.length < 3) return [poly];
        }
        return kept;
      });
    }
    list.forEach(add);
  }
  const cut = new THREE.BufferGeometry();
  names.forEach((n, i) => { const size = at[i].itemSize, data = new Float32Array(out.length * size); out.forEach((v, k) => { for (let j = 0; j < size; j++) data[k * size + j] = v[from[i] + j]; }); cut.setAttribute(n, new THREE.BufferAttribute(data, size)); });
  if (g.index) cut.setIndex(Array.from({ length: out.length }, (_, k) => k));
  return cut;
}
