/** Oppsal at the end by the kiosk, which has white walls and a dark flat roof (from the air; its shop fronts are a guess): walls of concrete hold the street four metres over both platforms, with the stairs along them (decks, plan.ts) and railings on top. */
import type { Point } from '../../landmarks/builder';
import { face } from '../../jernbanetorget/kit';
import { DARK, Station } from './kit';
import { PANE, SIGN } from './pictures';
import { OPPSAL, outline, toFrame } from './plan';

/** The back of each platform at that end: where it starts, the way it runs, the way out from the track, and the street behind it. */
const BACKS = [
  { x: 6282.2, z: 2857.1, tx: 0.705, tz: 0.709, nx: 0.709, nz: -0.705, street: 157.75, long: 21.5, door: 12.4 },
  { x: 6271.3, z: 2868.5, tx: 0.727, tz: 0.686, nx: -0.686, nz: 0.727, street: 157.3, long: 21, door: 11.4 },
] as const;
/** The kiosk (way 120166514) stands on the lid of the tunnel, whose box metro/structures.ts draws: this is what goes around that. */
const KIOSK = [[6285.6, 2887.3], [6294, 2894.8], [6305.4, 2882.1], [6300, 2877.2], [6301.2, 2875.9], [6298.2, 2873.2]] as const, STREET = 157.75, EAVES = 161.42;
const WALL = '#c6c2b6', BARS = '#858d91', PANEL = '#e4e3dd', WHITE = '#ffffff';

export function oppsal(): Station {
  const m = new Station(), foot = OPPSAL.ground - 1;
  for (const b of BACKS) {
    const at = (t: number, o: number, y: number): Point => { const [u, v] = toFrame(OPPSAL, b.x + b.tx * t + b.nx * o, b.z + b.tz * t + b.nz * o); return [u, y, v]; }, top = b.street + 0.18;
    // Behind the stairs, up to the way out at their top; past that at the back of the platform itself; and a low one that falls away from the foot of the stairs.
    const behind = [at(-0.7, 2.2, top), at(b.door, 2.2, top)], back = [at(b.door + 1.6, 0.16, top), at(b.long, 0.16, top)], wing = [at(-0.7, 2.2, top - 1.7), at(-3.2, 1.7, top - 2.3), at(-6.4, 0.5, OPPSAL.ground + 0.55)];
    for (const w of [behind, back, wing]) for (let i = 1; i < w.length; i++) { const p = w[i - 1], q = w[i], low = Math.max(p[1], q[1]) - foot; m.curb([p, q], low, 0, 0.3, WALL); const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, a = ((q[2] - p[2]) / l) * 0.15, c = ((q[0] - p[0]) / l) * 0.15; m.prism([[p[0] + a, p[2] - c], [q[0] + a, q[2] - c], [q[0] - a, q[2] + c], [p[0] - a, p[2] + c]], foot, Math.min(p[1], q[1]) + 1); }
    // The joints of the casting, on the side one sees from the platform.
    for (const [w, o] of [[behind, 2.03], [back, -0.005]] as const) { const t0 = w === behind ? -0.7 : b.door + 1.6, t1 = w === behind ? b.door : b.long; for (let t = t0 + 1.2; t < t1; t += 1.2) m.pipe([at(t, o, foot), at(t, o, top - 0.02)], 0.012, '#8f8c83', 3); }
    m.rail(behind, BARS, { bars: 0, every: 1.6 }); m.rail(back, BARS, { bars: 0, every: 1.6 });
    for (const [t0, t1, o] of [[-0.7, b.door, 2.2], [b.door + 1.6, b.long, 0.16]] as const) { m.pipe([at(t0, o, top + 0.12), at(t1, o, top + 0.12)], 0.018, BARS, 4); for (let t = t0 + 0.13; t < t1; t += 0.13) m.pipe([at(t, o, top + 0.12), at(t, o, top + 1.08)], 0.009, BARS, 3); }
  }
  const body = outline(OPPSAL, KIOSK);
  body.forEach((a, i) => {
    const f = face(a, body[(i + 1) % body.length]), l = f.len, east = f.dv, north = -f.du;
    if (east < -0.5 && north > 0.5) { m.panel('stone', f, 0, l, 158.95, EAVES, 0.06, PANEL); m.bar(f, 0, l, 158.85, 158.97, 0, 0.1, '#a9aba7'); return; } // over the mouth of the tunnel
    m.panel('stone', f, 0, l, STREET - 1.2, STREET + 0.32, 0.07, '#77787a'); m.panel('stone', f, 0, l, STREET + 0.32, EAVES, 0.06, PANEL);
    if (l < 3) return;
    const front = east > 0.5 && north < -0.5 && l > 12, mid = l / 2;
    for (const [x0, x1] of front ? [[0.8, mid - 1.6], [mid + 1.6, l - 0.8]] : [[1, l - 1]]) { m.strip(f, x0, x1, STREET + 0.75, STREET + 2.55, 1.6, PANE.wide, -0.09); m.bar(f, x0 - 0.06, x1 + 0.06, STREET + 0.67, STREET + 0.76, 0.05, 0.14, '#9c9f9e'); }
    if (front) { m.panel('glass', f, mid - 1.2, mid + 1.2, STREET + 0.02, STREET + 2.5, 0.1, WHITE, 1, PANE.slide); m.panel('decal', f, mid - 1.35, mid + 1.35, STREET + 2.68, STREET + 3.12, 0.13, WHITE, 1, SIGN.name('Oppsal')); m.bar(f, mid - 1.38, mid + 1.38, STREET + 2.65, STREET + 3.15, 0.05, 0.12, '#9fa3a2'); m.lamps.push(m.at(f, mid, STREET + 2.9, 0.8)); }
  });
  m.lid(body, EAVES, EAVES + 0.26, 0.6, DARK, '#4b4d4f', '#8f8f8a'); m.prism(body, STREET - 1, EAVES); { const [u, v] = toFrame(OPPSAL, 6295.5, 2884); m.box('stone', [u - 1.3, v - 1, u + 1.3, v + 1], EAVES + 0.2, EAVES + 0.95, '#9aa0a0'); }
  return m;
}
