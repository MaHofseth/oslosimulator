import type { Point } from '../../landmarks/builder';
import { walls, type Plan } from '../../jernbanetorget/kit';
import type { Church } from '../churches/kit';

/** How a roof with four or two sides lies: its walls, the way of the ridge and where along that it begins and ends, and the heights at the walls and the ridge. */
export interface Hip { box: readonly [u0: number, v0: number, u1: number, v1: number]; along: 'u' | 'v'; ridge: readonly [number, number]; y0: number; y1: number; css: string; edge: string; /** How far it reaches out. */ out?: number }

/** A roof of slates or tiles with boards along its edges. Where the ridge goes as far as the wall there is a gable, and the wall under that is not drawn here. */
export function hip(m: Church, { box: [u0, v0, u1, v1], along, ridge: [r0, r1], y0, y1, css, edge, out = 0.45 }: Hip): void {
  // In a frame with the ridge along a: b is to the left of that.
  const [a0, b0, a1, b1] = along === 'u' ? [u0, v0, u1, v1] : [v0, -u1, v1, -u0], P = (a: number, y: number, b: number): Point => (along === 'u' ? [a, y, b] : [-b, y, a]);
  const mid = (b0 + b1) / 2, low = y0 - (out * (y1 - y0)) / ((b1 - b0) / 2), ends = [r0 <= a0, r1 >= a1], A0 = a0 - (ends[0] ? 0.25 : out), A1 = a1 + (ends[1] ? 0.25 : out), R0 = ends[0] ? A0 : r0, R1 = ends[1] ? A1 : r1, B0 = b0 - out, B1 = b1 + out;
  m.slope(P(A0, low, B0), P(A1, low, B0), P(R1, y1, mid), P(R0, y1, mid), css); m.slope(P(A1, low, B1), P(A0, low, B1), P(R0, y1, mid), P(R1, y1, mid), css, 0.96);
  if (!ends[1]) m.slope(P(A1, low, B0), P(A1, low, B1), P(R1, y1, mid), P(R1, y1, mid), css, 0.98); if (!ends[0]) m.slope(P(A0, low, B1), P(A0, low, B0), P(R0, y1, mid), P(R0, y1, mid), css, 0.98);
  const flat = ([[A0, B0], [A1, B0], [A1, B1], [A0, B1]] as const).map(([a, b]): [number, number] => { const p = P(a, 0, b); return [p[0], p[2]]; }) as Plan;
  walls(flat).forEach((f, i) => { if (!(i === 3 && ends[0]) && !(i === 1 && ends[1])) { m.slab('stone', f, 0, f.len, low - 0.2, low + 0.05, -out, 0.05, edge); return; } const c = f.len / 2; m.rake('stone', f, [0, low], [c, y1], 0.22, -0.25, 0.04, edge); m.rake('stone', f, [c, y1], [f.len, low], 0.22, -0.25, 0.04, edge); });
}
