/** The outside of small houses in the street over the top of escalators (a mouth that is `roofed`, laid.ts): walls round the cut in the ground, a roof, and a glass front with open doors in the middle. */
import { rgb, type RGB, type Vec } from '../../mesh';
import { DOORS, across, along, opens, type Point, type Strip } from './laid';
import { BLACK, BRUSHED, GLASS, STEEL, drum, go, panel, toward, type Rooms } from './parts';

export interface House { wall: RGB; /** The top of its roof over the street. */ up: number; roof: RGB; /** The band over the doors with the name on it. */ band: RGB; ink?: string; name: string; /** A drum with a revolving door on one side of the open doors. */ drum?: boolean; /** No glass front: another strip goes on from here. */ inner?: boolean; /** Glass over a low wall, under a glass roof that slopes. */ glazed?: boolean }
const at = (p: Point, y: number): Vec => [p.x, y, p.z];

export function house(r: Rooms, s: Strip, h: House): void {
  const start = along(s, Math.max(0, opens(s))), half = s.wide / 2 + 0.32, last = s.legs[s.legs.length - 1], street = last.b.y, top = street + h.up, foot = street - 1.4;
  const line = (o: number): Point[] => { const out = [across(s, start.leg, start.t, o)]; for (let i = start.leg; i < s.legs.length; i++) out.push(across(s, i, 1, o)); return out; }, left = line(half), right = line(-half), n = left.length - 1, high = (i: number): number => (h.glazed && !i ? top - 0.9 : top);
  for (const side of [left, right]) for (let i = 0; i < n; i++) {
    const p = side[i], q = side[i + 1], low = street + 0.9;
    r.stone.quad(at(p, foot), at(q, foot), at(q, h.glazed ? low : high(i + 1)), at(p, h.glazed ? low : high(i)), h.wall); if (!h.glazed) continue;
    r.glass.quad(at(p, low), at(q, low), at(q, high(i + 1)), at(p, high(i)), GLASS);
    const f = toward(p, q), m = Math.max(1, Math.round(f.l / 1.6)); for (let k = 0; k <= m; k++) { const c = go(p, f, (f.l * k) / m), y = high(i) + ((high(i + 1) - high(i)) * k) / m; r.metal.box(c.x, low, c.z, f.x, f.z, 0.07, y - low, 0.07, STEEL); }
  }
  r.stone.quad(at(left[0], foot), at(right[0], foot), at(right[0], high(0)), at(left[0], high(0)), h.wall);
  // The roof, with an edge that stands out a little.
  const over = 0.22, rl = line(half + over), rr = line(-half - over), rim = h.glazed ? STEEL : h.wall;
  for (let i = 0; i < n; i++) {
    (h.glazed ? r.glass : r.stone).quad(at(rl[i], high(i) + 0.22), at(rl[i + 1], high(i + 1) + 0.22), at(rr[i + 1], high(i + 1) + 0.22), at(rr[i], high(i) + 0.22), h.glazed ? GLASS : h.roof);
    for (const [e, w] of [[rl, left], [rr, right]]) { r.stone.quad(at(e[i], high(i)), at(e[i + 1], high(i + 1)), at(e[i + 1], high(i + 1) + 0.24), at(e[i], high(i) + 0.24), rim); r.stone.quad(at(e[i], high(i)), at(e[i + 1], high(i + 1)), at(w[i + 1], high(i + 1)), at(w[i], high(i)), rim); }
  }
  for (const i of [0, n]) r.stone.quad(at(rl[i], high(i)), at(rr[i], high(i)), at(rr[i], high(i) + 0.24), at(rl[i], high(i) + 0.24), rim);
  if (h.inner) return;

  // The front: a band with the name, glass on both sides, and doors that stand open.
  const f = toward(last.a, last.b), side = { x: -f.z, z: f.x }, wide = s.wide + 0.64, door = 2.45, c = go(last.b, f, 0.02), tall = top - street - door, mid = street + door + tall / 2, g = go(c, f, 0.17), letters = Math.min(wide - 1.5, tall * 6.2);
  r.stone.box(c.x, street + door, c.z, side.x, side.z, 0.3, tall, wide, h.band);
  r.faces.place({ kind: 'letters', text: h.name, css: h.ink ?? '#ffffff' }, g.x, mid, g.z, f.x, f.z, letters);
  { const t = go(g, side, wide / 2 - 0.4), k = Math.min(0.6, tall - 0.12); r.faces.place({ kind: 'tee' }, t.x, mid, t.z, f.x, f.z, k, k); }
  for (const o of [1, -1]) {
    const p = go(c, side, o * (wide / 2 - 0.3)), q = go(c, side, o * DOORS), l = Math.hypot(p.x - q.x, p.z - q.z), m = Math.max(1, Math.round(l / 1.1));
    if (h.drum && o > 0) { drum(r, go(c, side, (wide / 2 + DOORS) / 2 - 0.1), street, 1.05, door); continue; }
    panel(r.glass, p, q, street + 0.05, street + door, GLASS); r.metal.box((p.x + q.x) / 2, street, (p.z + q.z) / 2, side.x, side.z, 0.1, 0.09, l, BRUSHED);
    for (let k = 0; k <= m; k++) { const e = go(q, side, (o * l * k) / m); r.metal.box(e.x, street, e.z, f.x, f.z, 0.06, door, 0.09, BLACK); }
  }
  r.metal.box(c.x, street + door - 0.12, c.z, side.x, side.z, 0.14, 0.12, wide - 0.5, BRUSHED);
  const mat = go(c, f, 0.42); r.stone.box(mat.x, street - 0.77, mat.z, side.x, side.z, 1.15, 0.8, wide, rgb('#6f706e')); // a step down where the ground falls away
}
