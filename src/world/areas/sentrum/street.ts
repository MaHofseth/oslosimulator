import { lamps } from '../../../shade/lamps';
import type { Plan, Works } from '../karljohan/kit';
import { inside } from '../karljohansgate/houses';
import { nearest } from '../karljohansgate/line';
import { along } from '../lokka/line';
import type { Built, Height } from '../lokka/houses';
import { STREETS } from './line';

/** A lamp over the middle of the street: where, and where its wire is fixed to the walls on either side. */
export interface Hung { x: number; z: number; a: readonly [x: number, z: number]; c: readonly [x: number, z: number] }
/** Over the rails, as high as the wires of the trams allow. */
export const HANG = 8.6;
const EVERY = 33;

/** Lamps on wires from wall to wall along the streets, where there are high enough houses on both sides. */
export function hung(plans: readonly { outline: Plan; high: number }[], lines: readonly (readonly (readonly [x: number, z: number])[])[] = STREETS.slice(0, 3)): Hung[] {
  return lines.flatMap((line) => {
    const length = nearest(line, ...(line.at(-1) as [number, number])).s, out: Hung[] = [];
    for (let s = 14; s < length; s += EVERY) {
      const { x, z, dx, dz } = along(line, s), close = plans.filter((q) => q.outline.some(([u, v], i) => { const [p, r] = q.outline[(i + 1) % q.outline.length], l = Math.hypot(p - u, r - v) || 1, t = Math.max(0, Math.min(1, ((x - u) * (p - u) + (-z - v) * (r - v)) / (l * l))); return Math.hypot(u + (p - u) * t - x, v + (r - v) * t + z) < 18; })), wall = (side: number): readonly [number, number] | undefined => {
        for (let d = 4; d < 17; d += 0.25) { const p = [x - dz * d * side, z + dx * d * side] as const, h = close.find((q) => inside(q.outline, p[0], -p[1])); if (h) return h.high > HANG + 1.4 ? p : undefined; }
        return undefined;
      }, a = wall(-1), c = wall(1);
      if (a && c) out.push({ x: (a[0] + c[0]) / 2, z: (a[1] + c[1]) / 2, a, c });
    }
    return out;
  });
}
export function dressWires(b: Works, list: readonly Hung[], y: Height): void {
  for (const { x, z, a, c } of list) {
    const t = y(x, z) + HANG;
    for (const p of [a, c]) b.rod([p[0], t + 1, -p[1]], [x, t + 0.35, -z], 0.018, '#2b2e30');
    b.lathe('stone', [x, -z], [[0.04, t + 0.4], [0.16, t + 0.3], [0.34, t + 0.12], [0.34, t + 0.02]], '#3c4144', 8); b.lathe('stone', [x, -z], [[0.02, t - 0.1], [0.22, t - 0.06], [0.32, t + 0.02]], '#f2ead2', 8); lamps.add(x, t - 0.1, z, { power: 1.2, reach: 1.7 });
  }
}

/** A litter bin by the wall of every third house, clear of its middle where the door is. */
export function bins(list: readonly Built[]): { x: number; z: number }[] {
  return list.flatMap(({ main: { f } }, i) => { if (i % 3 || f.len < 11) return []; const s = f.len * 0.22, o = 0.45; return [{ x: f.u + f.du * s + f.dv * o, z: -(f.v + f.dv * s - f.du * o) }]; });
}
export function dressBins(b: Works, list: readonly { x: number; z: number }[], y: Height): void {
  for (const { x, z } of list) { const g = y(x, z) + 0.1; b.lathe('stone', [x, -z], [[0.24, g - 0.2], [0.27, g + 0.85], [0.3, g + 0.9], [0.3, g + 0.98], [0.2, g + 1]], '#2a3230', 10); b.lathe('stone', [x, -z], [[0.2, g + 1], [0.01, g + 0.93]], '#121516', 8); }
}
