import { face, type Plan } from '../../jernbanetorget/kit';
import { Model } from '../stortorvet/kit';
import { WHITE, chimney, cottage, light } from './cottage';
import { DECAL, WINDOW } from './textures';

/** The land along the fence, from the track's side: along the front, how far out, and its height. */
const FENCE: readonly (readonly [u: number, v: number, y: number])[] = [[-16, -2.7, 457.4], [-12, -2.7, 457.7], [-8, -2.7, 458.05], [-4, -2.7, 457.9], [0, -2.7, 458.15], [4, -2.6, 458.4], [8, -2.5, 458.25], [12, -2.2, 458.2], [16, -1.7, 458.5], [20, -1, 458.75], [24, -0.3, 458.9]];

/** The old station house by the line: its gable to the west with carved boards, two round-headed windows to the track, and a red picket fence. Outline and roof are measured; the back and the far gable are guesses. */
export function voksenkollen(): Model {
  const m = new Model(), W = 9.45, D = 10.1, floor = 460.1, { walls } = cottage(m, { rect: [0, 0, W, D], along: 'u', foot: 456, floor, eaves: 464.2, ridge: 468.9, over: 0.6 });
  const [south, east, north, west] = walls;
  for (const x of [2.9, 6.6]) round(x);
  light(m, west, 2.4, floor + 1, 0.95, 1.5); light(m, west, 6.7, floor + 1, 1.35, 1.6); light(m, west, 4.3, floor + 4.35, 2, 1.4); light(m, west, 6.55, floor + 4.35, 0.95, 1.4);
  for (const x of [2.4, 7.6]) light(m, east, x, floor + 1, 1.1, 1.5); light(m, east, 5.05, floor + 4.35, 1.6, 1.4);
  for (const x of [2.2, 4.8, 7.3]) light(m, north, x, floor + 1, 1.1, 1.5);

  /** A round-headed window with a white hood. */
  function round(x: number): void {
    m.blind('stone', south, x, 0.95, floor + 1, floor + 2.95, WINDOW.arched, WHITE, 0.15);
    m.slab('stone', south, x - 0.1, x + 0.1, floor + 2.98, floor + 3.24, 0, 0.12, WHITE);
  }
  // Carved ends of the boards at the eaves, a lace of points under them, and a horn on each end of the ridge.
  for (const [f, u] of [[west, -0.56], [east, W + 0.56]] as const) {
    const half = D / 2, pitch = 4.7 / half;
    for (const s of [-1, 1]) for (let k = 0; k < 11; k++) { const t = (k + 0.5) / 11, x = half + s * (half + 0.45) * t, y = 468.9 - Math.abs(x - half) * pitch; m.shape('stone', f, [[x - 0.2, y - 0.02], [x, y - 0.42], [x + 0.2, y - 0.02]], 0.59, WHITE, 0.97); }
    m.tube([{ p: [u, 468.8, half], r: 0.12 }, { p: [u + Math.sign(u) * 0.05, 469.5, half], r: 0.1 }, { p: [u + Math.sign(u) * 0.22, 469.9, half], r: 0.07 }, { p: [u + Math.sign(u) * 0.12, 470.2, half], r: 0.03 }], WHITE, 6);
    for (const s of [-1, 1]) m.box('stone', [Math.min(u, u + 0.06), half + s * (half + 0.62) - 0.12, Math.max(u, u + 0.06), half + s * (half + 0.62) + 0.12], 463.3, 463.85, WHITE);
  }
  // The porch on the far side, and the chimney in sheet metal.
  const p: Plan = [[W, 3.5], [W + 1.1, 3.5], [W + 1.1, 6.6], [W, 6.6]]; p.forEach((a, i) => { if (i < 3) { const f = face(a, p[i + 1]); m.panel('brick', f, 0, f.len, 457, floor + 2.5, 0, '#9a3329'); } }); m.slope([W + 1.4, floor + 2.45, 3.2], [W + 1.4, floor + 2.45, 6.9], [W, floor + 3.1, 6.9], [W, floor + 3.1, 3.2], '#e0673a');
  chimney(m, 5.4, 5.6, 467.6, 470, 0.4, '#3d3f42');
  for (let i = 1; i < FENCE.length; i++) {
    const [a, b] = [FENCE[i - 1], FENCE[i]], f = face([a[0], a[1]], [b[0], b[1]]), c = DECAL.picket, at = (x: number, y: number, out: number) => m.at(f, x, y, out);
    m.quad('decal', at(0, a[2] - 0.2, 0), at(f.len, b[2] - 0.2, 0), at(f.len, b[2] + 1.35, 0), at(0, a[2] + 1.35, 0), '#ffffff', [c[0], c[1], c[0] + (c[2] - c[0]) * (f.len / 4.3), c[3]]);
    m.box('stone', [a[0] - 0.05, a[1] + 0.03, a[0] + 0.05, a[1] + 0.13], a[2] - 0.6, a[2] + 1.2, '#6f221c');
  }
  m.block([0, 0, W, D], 456, 465);
  return m;
}
