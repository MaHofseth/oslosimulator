import { describe, expect, it } from 'vitest';
import type { DeskPlan } from '../src/vehicle/old/desk';
import { DESK as SL79_DESK } from '../src/vehicle/sl79/desk';
import { DESK as SL95_DESK } from '../src/vehicle/sl95/desk';
import { DESK as MX3000_DESK } from '../src/vehicle/mx3000/desk';

/** What a part takes up on its panel, in metres from the panel's corner, as shell.ts builds it: frames, borders and plates included. */
interface Part { id: string; face: string; x: number; y: number; hx: number; hy: number; round: boolean; square: boolean }
function parts(d: DeskPlan): Part[] {
  const [bw, bh] = d.button, out: Part[] = [], at = (face: string, u: number, v: number) => ({ face, x: u * d.faces[face].w, y: v * d.faces[face].h });
  for (const k of d.items) {
    const w = k.w ?? bw, h = k.h ?? bh;
    if (k.kind === 'switch') { const r = Math.max(w ? (w + 0.004) / 2 : 0, (0.016 * Math.max(0.034, w)) / 0.036); out.push({ id: k.id, ...at(k.face, k.u, k.v), hx: r, hy: r, round: !w, square: false }); }
    else if (k.round) out.push({ id: k.id, ...at(k.face, k.u, k.v), hx: w / 2 + 0.0055, hy: w / 2 + 0.0055, round: true, square: false });
    else out.push({ id: k.id, ...at(k.face, k.u, k.v), hx: w / 2 + 0.004, hy: h / 2 + 0.004, round: false, square: true }); // the black border round the cap
  }
  for (const g of d.gauges) { const r = g.round ? 0.0095 : 0.006; out.push({ id: `${g.show} ${g.look}`, ...at(g.face, g.u, g.v), hx: g.w / 2 + r, hy: g.h / 2 + r, round: !!g.round, square: false }); }
  for (const s of d.sticks) out.push({ id: s.id, ...at(s.face, s.u, s.v), hx: 0.021, hy: 0.021, round: true, square: false }); // the rubber boot
  return out;
}

describe('the desks of the older trams and the MX3000', () => {
  // Where two parts overlap, the front of one lies in the face of the other, as the caps do in the frame of an instrument:
  // they fight over which is in front, and shimmer as the cab shakes. Square buttons side by side may share their black border.
  it.each([['SL79', SL79_DESK], ['SL95', SL95_DESK], ['MX3000', MX3000_DESK]] as const)('of the %s have every button, lamp, switch, stick and instrument clear of the others', (_, d: DeskPlan) => {
    const all = parts(d), clash: string[] = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (a.face !== b.face) continue;
      const gap = a.round && b.round ? Math.hypot(a.x - b.x, a.y - b.y) - a.hx - b.hx : Math.max(Math.abs(a.x - b.x) - a.hx - b.hx, Math.abs(a.y - b.y) - a.hy - b.hy);
      if (gap < (a.square && b.square ? -0.004 : 0)) clash.push(`${a.id} and ${b.id}: ${(gap * 1000).toFixed(1)} mm`);
    }
    expect(clash).toEqual([]);
  });
});
