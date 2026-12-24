/** What Stovner looks like, from photographs of it since 2013: white walls, a low grey ceiling with a line of light over each platform, red columns between the tracks. */
import type { NetworkData } from '../../../../map';
import { rgb } from '../../../mesh';
import type { Dressed } from '../dressed';
import { across, corners, lay, rise, PLATFORM } from '../laid';
import { at, band, BLACK, bench, bin, column, glow, GLASS, go, hanging, mix, onWall, panel, railing, roundel, toward, tubes, type Rooms, type Spot } from '../parts';
import { off, sides, TUBE, type Side } from '../shells';
import { FRONT, HOUSE, KIOSK, PAVED, PLAN, SHELL, SQUARE, TERRACE } from './plan';

const WHITE = rgb('#dfe0dc'), PLINTH = rgb('#6f7270'), CEILING = rgb('#8f9190'), SHADE = rgb('#6c6e6e'), DARK = rgb('#5d5f5b'), NOSE = rgb('#b9bab4'), ASPHALT = rgb('#4c4e50'), BEAM = rgb('#d3d4d0'), RED = rgb('#a9201f'), SEAT = rgb('#b3372f'), FLOOR = rgb('#6d6e69'), STEP = rgb('#83847f'), EDGE = rgb('#d8b73a');
const FRONT_WHITE = rgb('#e8e8e4'), GRASS = rgb('#6f8a4c'), FRAME = rgb('#c9cccb'), FASCIA = rgb('#2c3f77'), ROOF = rgb('#9b9c98');
const UP = SHELL.ceiling;

/** Over one track, from the columns in the middle to the wall behind the platform. `first` is the side that draws what the two share. */
function hall(r: Rooms, h: Side, first: boolean): void {
  const n = h.track.length, y = (k: number): number => h.track[k].y;
  for (let k = 0; k + 1 < n; k++) {
    const on = h.on[k] && h.on[k + 1], wa = on ? h.back[k] : TUBE, wb = on ? h.back[k + 1] : TUBE, a = off(h, k, wa), b = off(h, k + 1, wb); // no slanting wall past the end of a platform: it would stand across the stairs
   
    // The ceiling in its own light, brightest by the lamps: the light from the sky and the ground that everything else has would make it brown.
    const lines = on ? [-h.far[k], 0.6, 2.4, 4, Math.max(4.1, h.back[k])] : [-h.far[k], wa], next = on ? [-h.far[k + 1], 0.6, 2.4, 4, Math.max(4.1, h.back[k + 1])] : [-h.far[k + 1], wb];
    for (let i = 1; i < lines.length; i++) { const p = off(h, k, lines[i - 1]), q = off(h, k + 1, next[i - 1]), v = off(h, k + 1, next[i]), w = off(h, k, lines[i]); r.lit.quad([p.x, p.y + UP, p.z], [q.x, q.y + UP, q.z], [v.x, v.y + UP, v.z], [w.x, w.y + UP, w.z], on && i > 1 && i < 4 ? CEILING : SHADE); }
    const low = on ? PLATFORM - 0.05 : -0.4;
    r.wall.quad([a.x, a.y + low, a.z], [b.x, b.y + low, b.z], [b.x, b.y + UP, b.z], [a.x, a.y + UP, a.z], on ? WHITE : CEILING);
    if (on) {
      const p = off(h, k, h.back[k] - 0.03), q = off(h, k + 1, h.back[k + 1] - 0.03);
      r.wall.quad([p.x, p.y + PLATFORM, p.z], [q.x, q.y + PLATFORM, q.z], [q.x, q.y + PLATFORM + 0.22, q.z], [p.x, p.y + PLATFORM + 0.22, p.z], PLINTH);
      band(r.wall, off(h, k, h.back[k] - 0.2), off(h, k + 1, h.back[k + 1] - 0.2), y(k) + PLATFORM + 0.005, y(k + 1) + PLATFORM + 0.005, 0.5, FLOOR);
      const o = off(h, k, 3.2), e = off(h, k + 1, 3.2);
      tubes(r, o, e, y(k) + UP - 0.12, y(k + 1) + UP - 0.12, { long: 1.5, gap: 0.3, wide: 0.26 });
      if (k % 3 === 1) glow(o, y(k) + UP - 0.3, 0.85, 1.25);
    } else if (h.on[k] !== h.on[k + 1]) {
      // The end of a platform: a wall from the tube out to the back of the platform, open where stairs go up from it.
      const j = h.on[k] ? k : k + 1, east = h.track[j].x > 10900, p = off(h, j, TUBE), q = off(h, j, h.back[j]);
      if (!east) panel(r.wall, p, q, y(j) - 0.4, y(j) + UP, WHITE);
      else { panel(r.wall, p, off(h, j, 2.75), y(j) - 0.4, y(j) + UP, WHITE); panel(r.wall, off(h, j, 5.15), q, y(j) + PLATFORM, y(j) + UP, WHITE); panel(r.wall, off(h, j, 2.75), off(h, j, 5.15), y(j) + PLATFORM + 2.85, y(j) + UP, WHITE); }
    }
    if (!first) continue;
    // The beam over the columns, white along its sides, and a column every five metres or so, clear of the trains on both sides.
    const m = off(h, k, -h.far[k]), w = off(h, k + 1, -h.far[k + 1]), wide = 0.44;
    for (const s of [-1, 1]) { const f = toward(m, w), p = go(m, f, 0, (s * wide) / 2), q = go(w, f, 0, (s * wide) / 2); r.wall.quad([p.x, m.y + UP - 0.4, p.z], [q.x, w.y + UP - 0.4, q.z], [q.x, w.y + UP, q.z], [p.x, m.y + UP, p.z], BEAM); }
    band(r.wall, m, w, m.y + UP - 0.4, w.y + UP - 0.4, wide, BEAM);
    if (Math.floor(h.s[k] / 5) !== Math.floor(h.s[k + 1] / 5) && h.far[k] > 1.9 && (h.on[k] || h.on[Math.max(0, k - 3)])) { const f = h.dirs[k]; r.steel.box(m.x, m.y - 0.35, m.z, f[0], f[1], 0.3, UP - 0.05, 0.62, RED); }
  }
  // Along the wall: the station's name on boards from the ceiling, red benches in pairs, bins, and a plan of the lines.
  const every = (step: number, from: number, f: (k: number) => void): void => { for (let k = 0; k + 1 < n; k++) if (h.on[k] && h.on[k + 1] && Math.floor((h.s[k] - from) / step) !== Math.floor((h.s[k + 1] - from) / step) && Math.min(h.s[k] - h.stand[0], h.stand[1] - h.s[k + 1]) > 4) f(k); };
  const inward = (k: number): Spot => ({ x: h.dirs[k][1] * h.side, z: -h.dirs[k][0] * h.side });
  every(20, 3, (k) => { const p = off(h, k, h.back[k] - 0.02), i = inward(k); onWall(r, p, i, p.y + PLATFORM + 2.25, { kind: 'name', text: 'Stovner', css: '#14161a', ink: '#ffffff' }, 2.1, 0.4); });
  every(20, 9, (k) => { const p = off(h, k, h.back[k] - 0.36); bench(r, p, { x: h.dirs[k][0], z: h.dirs[k][1] }, p.y + PLATFORM, 2, SEAT); bin(r, off(h, k + 1, h.back[k + 1] - 0.35), p.y + PLATFORM); });
  every(40, 14, (k) => { const p = off(h, k, h.back[k] - 0.02); onWall(r, p, inward(k), p.y + PLATFORM + 1.55, { kind: 'lines', here: 'Stovner' }, 1.5, 1); });
  every(50, 28, (k) => {
    const p = off(h, k, 3.5), f = { x: h.dirs[k][0], z: h.dirs[k][1] }, east = h.track[0].x < h.track[n - 1].x === (h.dirs[k][0] > 0), out = h.side > 0 === east;
    void out; hanging(r, p, f, p.y + PLATFORM + 2.55, p.y + UP, { kind: 'screen', rows: h.edge === south ? [['5', 'Vestli', 15, 3], ['4', 'Vestli', 15, 10]] : [['5', 'Sognsvann', 15, 2], ['4', 'Bergkrystallen', 15, 9]] }, 1.7, 0.47);
  });
}
/** The edge of the track to Vestli, known once the hall is drawn. */
let south = -1;

/** The stairs and the passage over the tracks. */
function ways(net: NetworkData, r: Rooms): void {
  const u = lay(net, PLAN);
  for (const p of u.walls) r.wall.quad([p.a.x, p.a.y - (p.lintel ? 0 : 0.3), p.a.z], [p.b.x, p.b.y - (p.lintel ? 0 : 0.3), p.b.z], [p.b.x, p.b.y + p.hb, p.b.z], [p.a.x, p.a.y + p.ha, p.a.z], WHITE);
  for (const s of u.strips) s.legs.forEach((l, i) => {
    const [a, b, c, d] = corners(s, i);
    r.lit.quad([a.x, a.y + s.high, a.z], [b.x, b.y + s.high, b.z], [c.x, c.y + s.high, c.z], [d.x, d.y + s.high, d.z], CEILING);
    if (!l.n) r.wall.quad([a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z], [d.x, d.y, d.z], FLOOR);
    for (let k = 0; k < l.n; k++) {
      const h = s.wide / 2, p = across(s, i, k / l.n, h), q = across(s, i, k / l.n, -h), v = across(s, i, (k + 1) / l.n, h), w = across(s, i, (k + 1) / l.n, -h), y = rise(l, (k + 0.5) / l.n), was = y - (l.b.y - l.a.y) / l.n;
      r.wall.quad([p.x, y, p.z], [q.x, y, q.z], [w.x, y, w.z], [v.x, y, v.z], STEP); r.wall.quad([p.x, was, p.z], [q.x, was, q.z], [q.x, y, q.z], [p.x, y, p.z], DARK);
      { const e = l.b.y > l.a.y ? [p, q] : [v, w]; band(r.steel, e[0], e[1], y + 0.006, y + 0.006, 0.09, k ? NOSE : EDGE); }
    }
    if (l.n) for (const o of [1, -1]) { const p = across(s, i, 0, o * (s.wide / 2 - 0.08)), q = across(s, i, 1, o * (s.wide / 2 - 0.08)); band(r.steel, p, q, l.a.y + 0.95, l.b.y + 0.95, 0.06, RED); }
    // Light down the middle.
    const p = across(s, i, 0.04, 0), q = across(s, i, 0.96, 0); if (l.l > 2) { tubes(r, p, q, p.y + s.high - 0.08, q.y + s.high - 0.08, { long: 1.5, gap: 0.7, wide: 0.2 }); for (let k = 0.5; k < l.l / 5; k++) { const m = mix(p, q, (k * 5) / l.l); glow(m, l.a.y + ((l.b.y - l.a.y) * k * 5) / l.l + 2.3, 0.8, 1.1); } }
  });
  // Which way to which track, over the head of the stairs.
  const main = u.strips[0], f = toward(main.legs[0].b, main.legs[0].a);
  hanging(r, across(main, 0, 0.35, 1.35), f, SQUARE + 2.35, SQUARE + 2.75, { kind: 'track', no: '2', to: 'Sentrum', turn: 270 }, 1.9, 0.33); hanging(r, across(main, 0, 0.35, -1.35), f, SQUARE + 2.35, SQUARE + 2.75, { kind: 'track', no: '1', to: 'Vestli', turn: 90 }, 1.9, 0.33);
  for (const [k, no] of [[0.55, 2], [0.72, 5]] as const) { const p = across(main, 0, k, main.wide / 2 - 0.02), n = { x: -f.z, z: f.x }, q = across(main, 0, k, 0), s = Math.sign((q.x - p.x) * n.x + (q.z - p.z) * n.z); onWall(r, p, { x: n.x * s, z: n.z * s }, SQUARE + 1.45, { kind: 'advert', no }, 1.1, 1.6); }
}

/** The front on the square: a white wall under a deep white band, two pairs of glass doors with a red column between, and the terrace with its railing. */
function front(r: Rooms): void {
  const A = { x: FRONT.a[0], z: FRONT.a[1] }, B = { x: FRONT.b[0], z: FRONT.b[1] }, f = toward(A, B), out = { x: -f.z, z: f.x }, west = out.x < 0 ? out : { x: -out.x, z: -out.z }, p = (s: number, by = 0): Spot => { const q = go(A, f, s); return { x: q.x + west.x * by, z: q.z + west.z * by }; };
  const y = SQUARE - 0.4, low = SQUARE + 2.75, d0 = FRONT.door - FRONT.wide / 2, d1 = FRONT.door + FRONT.wide / 2;
  panel(r.stone, p(0), p(d0), y, low, FRONT_WHITE); panel(r.stone, p(d1), p(f.l), y, low, FRONT_WHITE);
  // The band over them, a little out from the wall, up to the edge of the terrace.
  panel(r.stone, p(-0.2, 0.35), p(f.l, 0.35), low, TERRACE + 0.25, FRONT_WHITE); band(r.stone, p(-0.2, 0.17), p(f.l, 0.17), low, low, 0.36, ROOF); band(r.stone, p(-0.2, 0.2), p(f.l, 0.2), TERRACE + 0.25, TERRACE + 0.25, 0.3, FRONT_WHITE);
  panel(r.stone, p(-0.2, 0.35), p(-0.2, -0.2), low, TERRACE + 0.25, FRONT_WHITE);
  // The other walls of what stands there, and the grass on top.
  for (let i = 2; i < HOUSE.length; i += 2) { const a = { x: HOUSE[i], z: HOUSE[i + 1] }, j = (i + 2) % HOUSE.length, b = { x: HOUSE[j], z: HOUSE[j + 1] }; panel(r.stone, a, b, y, TERRACE, FRONT_WHITE); }
  const [cx, cz] = [10935, -4874]; for (let i = 0; i < HOUSE.length; i += 2) { const j = (i + 2) % HOUSE.length; r.stone.quad([cx, TERRACE, cz], [HOUSE[j], TERRACE, HOUSE[j + 1]], [HOUSE[i], TERRACE, HOUSE[i + 1]], [HOUSE[i], TERRACE, HOUSE[i + 1]], GRASS); }
  railing(r.metal, [p(0, 0.15), p(f.l, 0.15), { x: HOUSE[4], z: HOUSE[5] }, { x: HOUSE[6], z: HOUSE[7] }].map((q) => ({ ...q, y: TERRACE + 0.2 })), 1.05, 4, FRAME);
  // The doors: glass in light frames, the two in the middle of each half slid open.
  column(r.stone, p(FRONT.door, 0.1), y, low, 0.27, RED, 14);
  for (const s of [0, 1]) {
    const from = s ? FRONT.door + 0.3 : d0, to = s ? d1 : FRONT.door - 0.3, w = (to - from) / 4;
    for (let k = 0; k <= 4; k++) if (k !== 2) { const q = p(from + k * w, -0.12); r.metal.box(q.x, SQUARE, q.z, f.x, f.z, 0.07, 2.35, 0.07, FRAME); }
    for (const k of [0, 3]) panel(r.glass, p(from + k * w, -0.12), p(from + (k + 1) * w, -0.12), SQUARE + 0.05, SQUARE + 2.3, GLASS);
    const q = p((from + to) / 2, -0.12); r.metal.box(q.x, SQUARE + 2.3, q.z, f.x, f.z, 0.09, 0.45, to - from, FRAME);
  }
  onWall(r, p(FRONT.door, 0.35), west, low + 0.75, { kind: 'name', text: 'T  Stovner', css: '#2b2e33', ink: '#ffffff' }, 3, 0.55);
  // A window and posters to the left of the doors.
  const g = p(5.6, 0.03); r.metal.box(g.x, SQUARE + 0.95, g.z, f.x, f.z, 0.08, 1.2, 2.6, FRAME); panel(r.glass, p(4.4, 0.08), p(6.8, 0.08), SQUARE + 1.05, SQUARE + 2.05, GLASS);
  onWall(r, p(2.6), west, SQUARE + 1.45, { kind: 'advert', no: 3 }, 1.2, 1.7); onWall(r, p(16.3), west, SQUARE + 1.45, { kind: 'streets', here: 'Stovner' }, 1.1, 1.1);
  roundel(r, p(FRONT.door - 5, 6), SQUARE, west);
  // The square, paved from the front to the bus loop.
  const n0 = PAVED.length; for (let i = 0; i < n0; i += 2) { const j = (i + 2) % n0; r.stone.quad([10922.6, SQUARE - 0.01, -4871.5], [PAVED[j], SQUARE - 0.01, PAVED[j + 1]], [PAVED[i], SQUARE - 0.01, PAVED[i + 1]], [PAVED[i], SQUARE - 0.01, PAVED[i + 1]], ASPHALT); }
  // The kiosk by its side.
  const N = KIOSK.length, high = SQUARE + 3.3;
  for (let i = 0; i < N; i += 2) {
    const j = (i + 2) % N, a = { x: KIOSK[i], z: KIOSK[i + 1] }, b = { x: KIOSK[j], z: KIOSK[j + 1] };
    panel(r.stone, a, b, y, high - 0.7, FRONT_WHITE); panel(r.metal, a, b, high - 0.7, high, FASCIA);
    r.stone.quad([10928.6, high, -4859.4], [b.x, high, b.z], [a.x, high, a.z], [a.x, high, a.z], ROOF);
  }
  const a = { x: KIOSK[6], z: KIOSK[7] }, b = { x: KIOSK[4], z: KIOSK[5] }, k = toward(a, b), n = { x: -k.z, z: k.x }, w = n.x < 0 ? n : { x: -n.x, z: -n.z }, q = (s: number, by: number): Spot => { const v = go(a, k, s); return { x: v.x + w.x * by, z: v.z + w.z * by }; };
  panel(r.glass, q(2, 0.05), q(8.5, 0.05), SQUARE + 0.8, SQUARE + 2.3, GLASS); panel(r.glass, q(9.2, 0.05), q(10.4, 0.05), SQUARE + 0.05, SQUARE + 2.3, GLASS); r.metal.box(q(5.2, 0.06).x, SQUARE + 0.7, q(5.2, 0.06).z, k.x, k.z, 0.12, 0.09, 6.6, BLACK);
  onWall(r, q(5.6, 0.03), w, high - 0.35, { kind: 'name', text: 'KIOSK', css: '#2c3f77', ink: '#ffffff' }, 2.4, 0.46, FASCIA);
}

export const STATION: Dressed = {
  station: 'Stovner',
  draw(net, r) {
    const halls = sides(net, 'Stovner'), out = halls.find((h) => h.dirs[0][0] * (h.site.dir) > 0) ?? halls[0]; south = out?.edge ?? -1;
    halls.forEach((h, i) => hall(r, h, i === 0));
    // A railing over the mouth in the west, where the street lies on the lid.
    const ends = halls.map((h) => { const k = h.track[0].x < h.track[h.track.length - 1].x ? 0 : h.track.length - 1; const p = off(h, k, 6.8); return { ...p, y: p.y + UP + 1.42 }; }); if (ends.length === 2) railing(r.metal, ends, 1.1, 5, FRAME);
    ways(net, r); front(r); void at;
  },
};
