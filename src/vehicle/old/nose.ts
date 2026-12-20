/**
 * The front of one of the older trams as a surface: round the nose from the middle to where the sides are parallel, and up.
 * `s` is metres round it, positive to the right, and `d` metres back from the foremost point, as in sl18.ts.
 */
import * as THREE from 'three';

/** A height, the share of the full width there, and how far the nose is set back. That is lost again on the way back along the sides, so doors stand upright. */
export type Row = readonly [y: number, wide: number, back: number];
export interface Nose {
  /** A place on it as (x, height, d), so far out from the skin. */
  skin(s: number, y: number, out?: number): THREE.Vector3;
  normal(s: number, y: number): THREE.Vector3;
  /** How far round it is to a place on the side, so many metres back. */
  round(d: number): number;
  /** The corners of the outline, as metres round it; the last is where the sides are parallel. */
  readonly reach: readonly number[];
  readonly rows: readonly Row[];
  /** Frame on the skin, with x to the right for somebody who looks at it. */
  frame(s: number, y: number, out?: number): THREE.Matrix4;
}

export function makeNose(outline: readonly (readonly [x: number, d: number])[], rows: readonly Row[]): Nose {
  const reach = outline.reduce<number[]>((all, p, i) => [...all, i ? all[i - 1] + Math.hypot(p[0] - outline[i - 1][0], p[1] - outline[i - 1][1]) : 0], []);
  const raw = (s: number, y: number): THREE.Vector3 => {
    const a = Math.min(Math.abs(s), reach[reach.length - 1]);
    let i = 1, j = 1;
    while (i < reach.length - 1 && reach[i] < a) i++;
    while (j < rows.length - 1 && rows[j][0] < y) j++;
    const t = (a - reach[i - 1]) / (reach[i] - reach[i - 1]), x = outline[i - 1][0] + (outline[i][0] - outline[i - 1][0]) * t, d = outline[i - 1][1] + (outline[i][1] - outline[i - 1][1]) * t;
    const u = THREE.MathUtils.clamp((y - rows[j - 1][0]) / (rows[j][0] - rows[j - 1][0]), 0, 1), w = rows[j - 1][1] + (rows[j][1] - rows[j - 1][1]) * u, back = rows[j - 1][2] + (rows[j][2] - rows[j - 1][2]) * u;
    return new THREE.Vector3(Math.sign(s || 1) * x * w, y, d + back * Math.max(0, 1 - d / Math.max(0.45, back * 1.6)));
  };
  const normal = (s: number, y: number): THREE.Vector3 => {
    const e = 0.03, up = raw(s, y + e).sub(raw(s, y - e)), along = raw(Math.abs(s) < e ? e : s + e, y).sub(raw(Math.abs(s) < e ? -e : s - e, y));
    return up.cross(along).normalize();
  };
  const skin = (s: number, y: number, out = 0) => { const p = raw(s, y); return out ? p.addScaledVector(normal(s, y), out) : p; };
  return {
    skin, normal, reach, rows,
    round(d) { let i = outline.length - 1; while (i > 1 && outline[i - 1][1] > d) i--; const t = (d - outline[i - 1][1]) / (outline[i][1] - outline[i - 1][1]); return reach[i - 1] + t * (reach[i] - reach[i - 1]); },
    frame(s, y, out = 0) { const p = skin(s, y, out), n = normal(s, y), right = new THREE.Vector3(0, 1, 0).cross(n).normalize(); return new THREE.Matrix4().makeBasis(right, n.clone().cross(right), n).setPosition(p); },
  };
}
