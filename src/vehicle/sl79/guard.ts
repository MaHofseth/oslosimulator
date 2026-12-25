/**
 * What is seen under the SL79's bumpers. The skirt is open there for the whole width between its two corners, at both ends, and behind
 * it lie the coupler, folded across to the left with a cooling hose over it. In front there is the life guard too: a thin bar
 * across the track, just over the rails, that hangs on a rod at each end. What lies on the track pushes it back, and that drops
 * the tray behind it, a frame with slats like ribs, before the wheels. Here it is at rest. After photographs of 106, 109 and
 * 138 (front) and of 105 and 109 (back, where there is neither bar nor tray). How far back the tray lies is judged.
 */
import * as THREE from 'three';
import { at, type Mesher } from '../mesh';
import { stick } from '../old/body';
import { NOSE } from './nose';
import { DOORS, LENGTH } from './plan';

/** The opening: half its width, the foot of the skirt at its corners, and its top, which the bumper hides. */
export const GAP = { s: 0.82, foot: 0.4, top: 0.74 } as const, ROUND = 0.13;
/** The bar over the rails, and the tray: how far to each side, how high and how far back. The door's steps are in the way on the right. */
export const FEELER = { x: 0.76, y: 0.2, d: 0.24 } as const, TRAY = { x: [-0.74, 0.58], y: 0.25, d: [1.1, 2.0] } as const;
const DARK = '#1b1e20', IRON = '#5a5a55', TUBE = '#6f706a', HOSE = '#8c8a80';

/** `on` takes the nose's own frame, with metres back from it, to that of the section; `tail` at the back, where all is the other way round. */
export function guard(to: Mesher, on: THREE.Matrix4, tail: boolean, skirt: string): void {
  const side = tail ? -1 : 1, v = (x: number, y: number, d: number) => new THREE.Vector3(x, y, d).applyMatrix4(on), p = (x: number, y: number, d: number) => v(x, y, d).toArray() as [number, number, number];
  const box = (w: number, h: number, long: number, hex: string, x: number, y: number, d: number) => to.add(new THREE.BoxGeometry(w, h, long), hex, on.clone().multiply(at(x, y, d)));
  // The upper corners of the opening are round: skirt is left in them, and it has an edge towards the hole.
  for (const s of [-1, 1]) {
    const corner = NOSE.skin(s * GAP.s, GAP.top).applyMatrix4(on), n = NOSE.normal(s * GAP.s, GAP.top).transformDirection(on);
    const arc = Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 2) * (i / 5); return NOSE.skin(s * (GAP.s - ROUND + ROUND * Math.cos(a)), GAP.top - ROUND + ROUND * Math.sin(a)).applyMatrix4(on); });
    for (let i = 1; i < arc.length; i++) for (const q of s > 0 ? [corner, arc[i - 1], arc[i]] : [corner, arc[i], arc[i - 1]]) to.vertex(q, n, skirt);
    stick(to, NOSE, on, s * (GAP.s + 0.008), (GAP.foot + GAP.top) / 2, [0.014, GAP.top - GAP.foot, 0.12], DARK, -0.064);
  }
  // Dark above, and dark panels round the steps inside the door, which one would else see into from below.
  const { d, leaf } = tail ? DOORS[3] : DOORS[0], e = tail ? LENGTH - d : d;
  box(1.48, 0.03, 0.36, DARK, side * -0.18, 0.765, 0.29);
  box(0.02, 0.46, leaf * 2 + 0.24, '#33373a', side * 0.588, 0.53, e); box(0.36, 0.46, 0.02, '#33373a', side * 0.775, 0.53, e - leaf - 0.125);
  // The coupler: its hinge in the middle, the bar folded over to the left, with the head at the end, and the hose that bends down over it.
  const w = -side, y = 0.53, back = 0.36;
  box(0.24, 0.2, 0.3, DARK, side * 0.12, y, back + 0.12); to.rod(p(side * 0.05, y, back), p(w * 0.62, y, back - 0.05), 0.045, IRON, 8).rod(p(w * 0.36, y, back - 0.03), p(w * 0.48, y, back - 0.04), 0.07, DARK, 10);
  box(0.2, 0.09, 0.1, IRON, w * 0.7, y, back - 0.055); box(0.1, 0.05, 0.06, TUBE, w * 0.83, y, back - 0.04); box(0.03, 0.12, 0.03, TUBE, w * 0.68, y + 0.09, back - 0.05); box(0.03, 0.14, 0.03, IRON, w * 0.7, y - 0.1, back - 0.05);
  to.add(new THREE.CircleGeometry(0.022, 12), '#c9a227', on.clone().multiply(at(w * 0.2, y, back - 0.075, 0, Math.PI)));
  to.tube([[0, 0.76], [w * 0.12, 0.69], [w * 0.35, 0.66], [w * 0.62, 0.68], [w * 0.8, 0.76]].map(([x, h]) => v(x, h, back - 0.06)), 0.055, HOSE, 8);
  box(0.24, 0.3, 0.3, DARK, w * 0.5, 0.55, 0.72); // a box that hangs behind it
  if (tail) return;

  // The bar, its two rods with a clamp each, and the struts back to the tray.
  const { x, y: low, d: front } = FEELER;
  to.rod(p(-x, low, front), p(x, low, front), 0.012, TUBE, 6);
  for (const s of [-1, 1]) {
    to.tube([[0.79, 0.74, 0.34], [0.79, 0.42, 0.34], [0.77, 0.34, 0.31], [0.735, 0.29, 0.25]].map(([a, h, b]) => v(s * a, h, b)), 0.011, TUBE, 6).rod(p(s * 0.72, low, front), p(s * 0.72, low + 0.15, front), 0.011, TUBE, 6);
    box(0.06, 0.035, 0.05, IRON, s * 0.73, low + 0.09, front + 0.005);
    to.rod(p(s * 0.4, low + 0.01, front), p(s * 0.4, 0.42, 0.98), 0.014, IRON, 6);
  }
  // The tray: a bent tube along the front and both sides, and slats that rise towards the back.
  const [l, r] = TRAY.x, [a, b] = TRAY.d, h = TRAY.y;
  to.tube([[l, h + 0.18, b], [l, h + 0.02, a + 0.12], [l + 0.03, h, a + 0.03], [l + 0.12, h, a], [r - 0.12, h, a], [r - 0.03, h, a + 0.03], [r, h + 0.02, a + 0.12], [r, h + 0.18, b]].map(([q, k, m]) => v(q, k, m)), 0.016, IRON, 6);
  for (let i = 1; i < 10; i++) { const q = l + ((r - l) * i) / 10; to.rod(p(q, h, a), p(q, h + 0.03, a + 0.45), 0.007, IRON, 4).rod(p(q, h + 0.03, a + 0.45), p(q, h + 0.17, b), 0.007, IRON, 4); }
  to.rod(p(l, h + 0.18, b), p(r, h + 0.18, b), 0.014, IRON, 6);
}
