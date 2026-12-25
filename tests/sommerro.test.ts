/** Sommerro at Solli plass: a front of its own, along the outline that the map has. */
import { describe, expect, it } from 'vitest';
import { Works } from '../src/world/areas/karljohan/kit';
import { SIGN } from '../src/world/areas/frogner/textures';
import { HOMES } from '../src/world/areas/frogner/houses';
import { BAYS, ID, OPEN, STAIRS, bend, sommerro } from '../src/world/areas/frogner/sommerro';

/** Its outline on the map, x and z. */
const OUTLINE = [-502.8, 358.9, -496.7, 374.2, -496.3, 375, -483.2, 370, -448.3, 360.7, -433.5, 358.4, -433.1, 355.6, -431.8, 345.4, -439, 346.5, -438.5, 338.3, -447.7, 337.8, -449.2, 337.7, -449.7, 343.7, -453.3, 344.3, -453.5, 343.3, -460.1, 345, -461.6, 341.7, -458, 340.2, -462.2, 330, -491.3, 341.3, -486.9, 352.9, -493.8, 355.5];

describe('Sommerro', () => {
  it('has twenty even bays along a front that bends inwards, as the map has it', () => {
    const line = bend(), long = line.slice(1).map((q, i) => Math.hypot(q[0] - line[i][0], q[1] - line[i][1]));
    expect(long).toHaveLength(BAYS); for (const l of long) { expect(l).toBeGreaterThan(3); expect(l).toBeLessThan(3.6); }
    // Close to the corners of the outline between its ends, and nearer the street at both ends than the straight line between them.
    for (const [x, z] of [[-483.2, 370], [-448.3, 360.7]]) expect(Math.min(...bend(200).map(([u, v]) => Math.hypot(u - x, -v - z)))).toBeLessThan(0.6);
    const a = line[0], b = line[BAYS], m = line[BAYS / 2], t = (m[0] - a[0]) / (b[0] - a[0]); expect(m[1]).toBeGreaterThan(a[1] + (b[1] - a[1]) * t + 1);
    for (const i of [...STAIRS, ...OPEN]) expect(i).toBeLessThan(BAYS); expect(OPEN.some((i) => STAIRS.includes(i))).toBe(false);
  });
  it('is drawn whole on its own ground, with a height the houses beside it know', () => {
    SIGN.SOMMERRO ??= { cell: [0, 0, 1, 1], wide: 5 }; // its lettering is drawn in the browser only
    const b = new Works(), d = new Works('plaster', true), work = sommerro(b, d, OUTLINE, () => 24); let r = work.next(); while (!r.done) r = work.next();
    expect(r.value.top - 24).toBeGreaterThan(20); expect(r.value.top - 24).toBeLessThan(24);
    for (const layer of ['brick', 'stone', 'glass', 'decal', 'top'] as const) {
      const g = b.geometry(layer), p = g.attributes.position; expect(p.count, layer).toBeGreaterThan(3);
      for (let i = 0; i < p.count; i++) { expect(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))).toBe(true); expect(p.getX(i)).toBeGreaterThan(-506); expect(p.getX(i)).toBeLessThan(-430); expect(p.getY(i)).toBeLessThan(24 + 30); expect(p.getZ(i)).toBeGreaterThan(328); expect(p.getZ(i)).toBeLessThan(379); }
    }
    expect(HOMES.some((h) => h.id === ID)).toBe(true);
  });
});
