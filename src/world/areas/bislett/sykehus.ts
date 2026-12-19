import { PLAIN, Town, facing, ground, grow, outline, walls, type Face, type Place, type Plan } from './kit';
import { DECAL, PANE } from './textures';

const HOUSE = 115011568, TOWER = 941809262, BRICK = '#ffe9c6', RED = '#dd8468', COPPER = '#7fae9b', SLATE = '#565d66', FLOOR = 4.1;
const SHAFT: Plan = outline([426.7, -1978.4], [435.4, -1976.5], [437.4, -1985.3], [428.6, -1987.2]);

/**
 * Ullevål hospital's administration building (Victor Nordan, finished in the 1920s), after photographs: yellow brick with red bands and red arches
 * over the windows, white dormers, and the clock tower with its copper top. The tower is taken to be about 48 m high, from its proportions.
 */
export const SYKEHUS: Place = {
  name: 'Ullevål sykehus', at: [405, -1988], r: 40, tall: { [HOUSE]: 13, [TOWER]: 34 },
  *big(s) {
    const b = new Town('buff'), p = s.plan(HOUSE), [low, high] = ground(p, s.y), g = high + 0.2, eave = g + 1.5 + FLOOR * 3 - 0.6;
    const arches = (f: Face, holes: ReturnType<Town['rows']>): void => { for (const o of holes) b.hood('brick', f, { ...o, rise: 0.3 }, 0.34, 0.04, RED); };
    const band = (f: Face, y: number, h: number, css = RED): void => b.panel('brick', f, -0.03, f.len + 0.03, y, y + h, 0.03, css);
    for (const f of walls(p)) {
      b.panel('brick', f, -0.04, f.len + 0.04, low - 0.8, g + 1.2, 0.04, '#d77a5e');
      if (f.len < 3) b.panel('yellow', f, 0, f.len, g + 1.2, eave, 0, BRICK);
      else arches(f, b.rows('yellow', f, g + 1.2, eave, BRICK, [{ y: g + 1.7, h: 2.1, w: 1.35, pitch: 3.5, cell: PANE.ward }, { y: g + 1.7 + FLOOR, h: 2.1, w: 1.35, pitch: 3.5, cell: PANE.ward }, { y: g + 1.8 + FLOOR * 2, h: 1.5, w: 1.75, pitch: 3.5, cell: PANE.pair }], 0.2, 0.6));
      for (const y of [g + 4.6, g + 5.05, g + 4.6 + FLOOR, g + 5.05 + FLOOR]) band(f, y, 0.2);
      yield;
    }
    b.cornice(p, eave - 0.35, [[0.25, 0.12], [0.3, 0.35]], '#b5573f');
    // Steep slate roof with a row of white dormers, and chimneys.
    const foot: Plan = outline([374.5, -1991.1], [372.2, -1979.4], [387.6, -1975.8], [389.1, -1982.8], [426.7, -1974.8], [430, -1990.6], [376.9, -2002.4]);
    b.steep(grow(foot, 0.3), eave + 0.2, 4.4, 4.2, SLATE);
    for (const f of walls(foot)) if (f.len > 12) { const n = Math.floor(f.len / 4); for (let i = 0; i < n; i++) b.dormer(f, (f.len * (i + 0.5)) / n, eave + 0.75, 1.3, 1.55, 2.2, '#f3f1ea', PANE.dormer, '#8f979b'); }
    for (const [x, z] of [[383, -1986], [396, -1990.5], [408, -1986.5], [419, -1985]]) { const c = outline([x, z], [x + 1.3, z - 0.3], [x + 1.6, z + 1], [x + 0.3, z + 1.3]); b.mass(c, eave + 3.5, eave + 6.4, '#d77a5e', 'brick'); b.plate(grow(c, 0.12), eave + 6.4, eave + 6.65, '#55595b'); }
    yield;

    // The tower: a foot of reddish stone with a passage, an oriel over it, the clock, and a gallery under the copper top.
    const t = ground(SHAFT, s.y)[1], top = t + 31, street = facing(SHAFT, 0.2, 1);
    for (const f of walls(SHAFT)) {
      const m = f.len / 2, way = Math.abs(f.du * street.du + f.dv * street.dv) > 0.9, face = Math.hypot(f.u - street.u, f.v - street.v) < 0.1;
      b.pierce('stone', f, 0, f.len, t - 1.5, t + 6, '#c9988a', way ? [{ x: m, w: 3.6, y0: t, y1: t + 4.5, rise: 1.8, depth: 1.3, fill: PANE.passage }] : []);
      for (let y = 1; y < 6; y += 1.25) b.panel('stone', f, 0, f.len, t + y, t + y + 0.12, 0.02, '#a3705f', 1, PLAIN);
      const rows = [{ y: t + 21.4, h: 1.7, w: 2.7, pitch: 9, n: 1, cell: PANE.triple }, ...(face ? [] : [{ y: t + 9.5, h: 2, w: 1.5, pitch: 9, n: 1, cell: PANE.ward }, { y: t + 15, h: 2, w: 1.5, pitch: 9, n: 1, cell: PANE.ward }])];
      const holes = b.rows('yellow', f, t + 6, top, BRICK, rows, 0.25, 0.5), small = [-2.1, -0.7, 0.7, 2.1];
      for (const o of holes) b.hood('brick', f, { ...o, rise: 0.4 }, 0.35, 0.05, RED);
      for (const x of small) { b.panel('glass', f, m + x - 0.4, m + x + 0.4, t + 28.4, t + 29.9, 0.03, '#ffffff', 1, PANE.dormer); b.hood('brick', f, { x: m + x, w: 0.8, y1: t + 29.95, rise: 0.35 }, 0.22, 0.05, RED); }
      for (const y of [6, 13.6, 20.2, 23.8, 27.6, 30.4]) band(f, t + y, 0.28);
      b.panel('decal', f, m - 1.35, m + 1.35, t + 24.4, t + 27.1, 0.06, '#ffffff', 1, DECAL.clock);
      for (const x of [-0.025, f.len - 0.475]) b.panel('brick', f, x, x + 0.5, t + 6, top, 0.025, '#f0a98c', 1);
    }
    yield;
    {
      const [u, , v] = b.at(street, street.len / 2, 0, 0.35), a0 = Math.atan2(-street.du, street.dv), R = 1.75;
      b.lathe('yellow', [u, v], [[0.4, t + 8], [R, t + 9.6], [R, t + 17.2]], BRICK, 6, a0 - Math.PI, a0 + Math.PI); b.lathe('top', [u, v], [[R + 0.3, t + 17.1], [R * 0.7, t + 18.1], [0, t + 19.2]], COPPER, 6, a0 - Math.PI, a0 + Math.PI);
      for (const i of [1, 2, 3, 4]) for (const y of [10.4, 14]) { const a = a0 - Math.PI + (i * Math.PI) / 3, c = a + Math.PI / 3, q: Face = { u: u + Math.cos(a) * R, v: v + Math.sin(a) * R, du: Math.cos(c) - Math.cos(a), dv: Math.sin(c) - Math.sin(a), len: R }; b.panel('glass', q, 0.4, R - 0.4, t + y, t + y + 2.1, 0.04, '#ffffff', 1, PANE.ward); b.panel('brick', q, 0, R, t + y - 0.45, t + y - 0.2, 0.03, RED); }
    }
    b.cornice(SHAFT, top - 0.2, [[0.35, 0.25], [0.35, 0.55], [0.3, 0.85]], '#3f4a45'); const deck = top + 0.8; b.cap(grow(SHAFT, 0.8), deck, '#5c6a64');
    for (const f of walls(grow(SHAFT, 0.7))) { b.strip(f, 0, f.len, deck, deck + 1, 0, DECAL.rail, 2); for (const x of [0.05, f.len / 2, f.len - 0.05]) b.bar(f, x - 0.06, x + 0.06, deck, deck + 1.1, -0.06, 0.06, '#33423c'); }
    const c: readonly [number, number] = [432, 1981.85], turn = Math.atan2(street.dv, street.du) + Math.PI / 8;
    // Bell-shaped copper roof, an open lantern with eight posts, a small dome and the vane.
    b.lathe('top', c, [[4.75, deck], [4.6, deck + 1.6], [4.1, deck + 3.2], [3.2, deck + 4.4], [2.3, deck + 5], [2.2, deck + 5.5]], COPPER, 8, turn - Math.PI, turn + Math.PI);
    for (let i = 0; i < 8; i++) { const a = turn + (i * Math.PI) / 4; b.post(c[0] + Math.cos(a) * 1.75, c[1] + Math.sin(a) * 1.75, deck + 5.4, deck + 9.2, 0.17, '#6d9c8a'); }
    b.lathe('glass', c, [[1.35, deck + 5.5], [1.35, deck + 9]], '#48545a', 8, turn - Math.PI, turn + Math.PI); b.lathe('stone', c, [[2, deck + 9.1], [2.15, deck + 9.35]], '#6d9c8a', 8, turn - Math.PI, turn + Math.PI); b.lathe('top', c, [[2.15, deck + 9.35], [1.95, deck + 10.3], [1.3, deck + 11.2], [0.5, deck + 11.8], [0.22, deck + 12.6], [0.08, deck + 16]], COPPER, 8, turn - Math.PI, turn + Math.PI);
    b.egg([c[0], deck + 13.4, c[1]], [0.3, 0.3, 0.3], '#c9a64a'); b.rod([c[0] - 0.9, deck + 15, c[1]], [c[0] + 0.9, deck + 15, c[1]], 0.04, '#c9a64a');
    yield b;
  },
};
