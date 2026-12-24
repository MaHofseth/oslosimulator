import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FACES, SCREENS, type Name } from '../src/vehicle/cab/layout';
import { EYE, K, REACH, skin } from '../src/vehicle/sl18';

/** A module as the box it is built in: its face, and 9 cm of housing behind it. */
const box = (n: Name) => { const f = FACES[n]; return { m: f.m, half: new THREE.Vector3(f.w / 2, f.h / 2, 0.045) }; };
const corners = ({ m, half }: ReturnType<typeof box>): THREE.Vector3[] => [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new THREE.Vector3(x * half.x, y * half.y, z * half.z - 0.045).applyMatrix4(m))));
const axes = (m: THREE.Matrix4): THREE.Vector3[] => [0, 1, 2].map((i) => new THREE.Vector3().setFromMatrixColumn(m, i));
/** The widest gap between two boxes along any axis that can part them: below 0 they run into each other. */
function gap(a: ReturnType<typeof box>, b: ReturnType<typeof box>): number {
  const A = axes(a.m), B = axes(b.m), pa = corners(a), pb = corners(b);
  return Math.max(...[...A, ...B, ...A.flatMap((u) => B.map((v) => u.clone().cross(v)))].filter((v) => v.lengthSq() > 1e-6).map((v) => {
    v.normalize(); const da = pa.map((p) => p.dot(v)), db = pb.map((p) => p.dot(v));
    return Math.max(Math.min(...da) - Math.max(...db), Math.min(...db) - Math.max(...da));
  }));
}

describe("the SL18's desk", () => {
  it('has its radio by the side window, clear of the left module and of the desk', () => {
    const radio = box('radio');
    for (const n of ['left', 'centre', 'right', 'desk'] as Name[]) expect(gap(radio, box(n)), n).toBeGreaterThan(0.03);
    const at = new THREE.Vector3().setFromMatrixPosition(FACES.radio.m), left = new THREE.Vector3().setFromMatrixPosition(FACES.left.m);
    expect(at.x).toBeLessThan(left.x - 0.1); expect(at.z).toBeGreaterThan(left.z + 0.2);
  });
  it('has every module inside the walls and the windows of the cab', () => {
    // The skin of the cab from above at a height, as in cab/model.ts: a closed line from one side round the nose to the other.
    const round = Array.from({ length: 81 }, (_, i) => -REACH.at(-1)! + (2 * REACH.at(-1)! * i) / 80);
    for (const n of Object.keys(FACES) as Name[]) for (const c of corners(box(n))) {
      const wall = round.map((s) => { const v = skin(s || 1e-6, c.y); return [v.x, (v.z - EYE) * K]; }).filter(([x]) => x * c.x > 0);
      const beside = wall.reduce((m, w) => (Math.abs(w[1] - c.z) < Math.abs(m[1] - c.z) ? w : m)), ahead = Math.min(...wall.map(([, d]) => d));
      expect(Math.abs(beside[0]) - Math.abs(c.x), `${n} at the side`).toBeGreaterThan(n === 'radio' ? 0.05 : 0.01); expect(c.z, `${n} in front`).toBeGreaterThan(ahead + 0.05);
    }
  });
  it('has the other modules clear of each other', () => {
    expect(gap(box('left'), box('centre'))).toBeGreaterThan(0); expect(gap(box('centre'), box('right'))).toBeGreaterThan(0);
  });
  it('shows the whole screen of the radio on its face', () => { expect(SCREENS.tetra.w).toBeLessThan(FACES.radio.w - 0.04); expect(SCREENS.tetra.h).toBeLessThan(FACES.radio.h - 0.04); });
});
