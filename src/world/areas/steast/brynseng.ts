/**
 * Brynseng on the bridge: the low pale house beside the way over the tracks, with a roof on columns over that way, and the tower of the lift
 * from the middle platform. The bridge itself and the stairs are decks (plan.ts); here is the yellow mesh of its fences.
 */
import { face } from '../../jernbanetorget/kit';
import type { Point } from '../../landmarks/builder';
import { DECKS } from '../../decks';
import { CONCRETE, DARK, Station } from './kit';
import { PANE, SIGN } from './pictures';
import { BRYNSENG, DRESS, YELLOW, outline, toFrame, type P2 } from './plan';

const ROOF = [[4772.3, 1018.2], [4752.1, 1015.9], [4750.6, 1028.8], [4767.2, 1030.3]] as const;
/** The closed part under it, what carries that over the slope down to the track, and the lift. */
export const BODY = [[4771.7, 1018.8], [4756.6, 1017.1], [4755.4, 1028.7], [4766.9, 1029.7]] as const, BASE = [[4770.5, 1018.9], [4756.7, 1017.3], [4755.8, 1027.2], [4766.6, 1028.1]] as const, LIFT = [[4754.4, 1036.5], [4754.1, 1039.4], [4757, 1039.7], [4757.3, 1036.8]] as const;
export const UNDER = 93.4, TOP = 93.9, TOWER = 94.5;
const PALE = '#d8d5cb', WHITE = '#ffffff';

/** The two arms of the bridge. */
export const arms = () => DECKS.filter((d) => Object.values(DRESS).some((q) => q.tint === YELLOW && q.piers === d.plan.piers));

export function brynseng(): Station {
  const m = new Station(), G = BRYNSENG.ground, body = outline(BRYNSENG, BODY), base = outline(BRYNSENG, BASE), roof = outline(BRYNSENG, ROOF);
  base.forEach((a, i) => { const f = face(a, base[(i + 1) % base.length]); m.panel('yellow', f, 0, f.len, 83.5, G - 0.4, 0, CONCRETE); });
  body.forEach((a, i) => {
    const f = face(a, body[(i + 1) % body.length]), l = f.len, passage = f.du < -0.05 && Math.abs(f.dv) > 0.9, east = Math.abs(f.dv) > 0.7 && !passage;
    m.panel('yellow', f, 0, l, G - 0.5, G + 0.95, 0, PALE); m.panel('yellow', f, 0, l, UNDER - 0.35, UNDER, 0, PALE);
    // A band of glass between piers all the way round; on the passage doors and a hatch as well.
    const n = Math.max(2, Math.round(l / 3.2)), w = l / n;
    for (let k = 0; k <= n; k++) m.panel('yellow', f, Math.max(0, k * w - 0.2), Math.min(l, k * w + 0.2), G + 0.95, UNDER - 0.35, 0, PALE);
    for (let k = 0; k < n; k++) m.strip(f, k * w + 0.2, (k + 1) * w - 0.2, G + 0.95, UNDER - 0.35, 1.45, east && k ? PANE.shutter : PANE.wide, 0.1);
    m.bar(f, 0, l, G + 0.87, G + 0.95, 0, 0.07, '#a9a69c');
    if (passage) { m.panel('glass', f, l / 2 - 1.4, l / 2 + 1.4, G, G + 2.35, 0.03, WHITE, 1, PANE.slide); m.bar(f, l / 2 - 1.5, l / 2 + 1.5, G + 2.35, G + 2.45, 0, 0.08, DARK); }
  });
  // Its flat roof, on columns on the far side of the passage, and the box on it.
  m.lid(roof, UNDER, TOP, 0.55, '#e3e0d6', '#6b6c69', '#cfccc2'); m.belt(outline(BRYNSENG, ROOF).map(([u, v]): P2 => [u, v]), TOP - 0.04, TOP + 0.03, 0.62, '#8d9191');
  for (const [x, z] of [[4751.75, 1016.6], [4751.35, 1020.6], [4750.95, 1024.4], [4750.6, 1028.2]]) { const [u, v] = toFrame(BRYNSENG, x, z); m.post(u, v, 83.5, UNDER, 0.13, '#c9cccb', 8); m.block([u - 0.13, v - 0.13, u + 0.13, v + 0.13], G - 1, UNDER); }
  { const [u, v] = toFrame(BRYNSENG, 4761, 1022.5); m.box('stone', [u - 2.2, v - 1.6, u + 2.2, v + 1.6], TOP - 0.05, 95, '#c4c5c0'); m.box('stone', [u + 4, v - 0.6, u + 5.2, v + 0.6], TOP - 0.05, TOP + 0.6, '#9ea3a3'); }
  // The sign over each end of the passage.
  for (const [a, b] of [[roof[0], roof[1]], [roof[2], roof[3]]]) { const f = face(a, b), t = f.du > 0 ? toFrame(BRYNSENG, 4753.2, 1029) : toFrame(BRYNSENG, 4754, 1016), x = (t[0] - f.u) * f.du + (t[1] - f.v) * f.dv; m.panel('decal', f, x - 1.4, x + 1.4, UNDER + 0.03, UNDER + 0.47, 0.57, WHITE, 1, SIGN.name('Brynseng')); }
  for (const z of [1019, 1025]) { const [u, v] = toFrame(BRYNSENG, 4753.4, z); m.box('stone', [u - 0.1, v - 0.75, u + 0.1, v + 0.75], UNDER - 0.08, UNDER - 0.01, '#fff3d8'); m.lamps.push([u, UNDER - 0.15, v]); }
  // The tower of the lift: raw concrete, a lid, a slit of glass on three sides, and its door on the bridge.
  const lift = outline(BRYNSENG, LIFT);
  lift.forEach((a, i) => {
    const f = face(a, lift[(i + 1) % 4]), door = f.du < 0.3 && f.dv < -0.7, c = f.len / 2;
    m.panel('yellow', f, 0, f.len, 83.5, TOWER, 0, CONCRETE); if (!door) m.panel('glass', f, c - 0.28, c + 0.28, 90.6, 93.4, 0.02, WHITE, 1, PANE.slit);
    if (door) { m.panel('glass', f, c - 0.62, c + 0.62, 90.2, 92.4, 0.03, WHITE, 1, PANE.lift); m.bar(f, c - 0.72, c + 0.72, 92.4, 92.52, 0, 0.09, DARK); m.lamps.push(m.at(f, c, 92.9, 0.4)); }
  });
  m.lid(lift, TOWER, TOWER + 0.22, 0.14, '#b9b6ad', '#7b7a75'); m.prism(lift, 84, TOWER); m.prism(body, G - 0.5, TOP); m.prism(base, 84, G);
  // Mesh in the fences of the bridge, between the posts that the decks draw.
  for (const d of arms()) for (const side of [0, 1] as const) for (const run of d.runs(side)) for (let i = 1; i < run.length; i++) {
    const p = (q: (typeof run)[number], y: number): Point => { const o = (side ? q.r : -q.l) + (side ? 0.17 : -0.17), [u, v] = toFrame(BRYNSENG, q.x - q.dz * o, q.z + q.dx * o); return [u, q.y + y, v]; }, a = run[i - 1], b = run[i];
    m.net.quad('stone', p(a, 0.27), p(b, 0.27), p(b, 1.16), p(a, 1.16), '#e2a91d', [0, 0, b.s - a.s, 0.89]);
  }
  return m;
}
