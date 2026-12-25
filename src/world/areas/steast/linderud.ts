/**
 * The house over the tracks at Linderud: brown brick under a flat roof with a deep edge of grey sheets, a shop front towards the bridge of
 * Linderudveien and a wide window towards the platforms. It stands on a floor of concrete with a white parapet over the train's way in, between
 * the stairs from both platforms. The floor and the stairs are decks (plan.ts). What the shop is, is left out; the north side is a guess.
 */
import { face, walls } from '../../jernbanetorget/kit';
import { DARK, STEEL, Station } from './kit';
import { PANE, SIGN } from './pictures';
import { LINDERUD, type P2 } from './plan';

/** The edge of the roof, the walls under it, and the floor, as [least u, least v, most u, most v]. */
export const ROOF = [23.96, -5.92, 41.7, 6.44] as const, BODY = [24.75, -5.2, 40.2, 5.75] as const, FLOOR = [23.96, -13.2, 47.6, 13.2] as const;
/** The underside of the floor and of the beam at its front, above the sea; and how far to the side the walls that carry it stand. */
export const UNDER = 147.4, BEAM = 146.35, WALL = 6.75;
const WHITE = '#ffffff', BRICK = '#f3c0a6', CAST = '#b9b6ae', SHEET = '#7f8587', TOP = 3.88, EDGE = 2.75;
const ring = ([a, b, c, d]: readonly [number, number, number, number]): P2[] => [[a, b], [c, b], [c, d], [a, d]];

export function linderud(): Station {
  const m = new Station(), G = LINDERUD.ground, [u0, , u1] = FLOOR, body = ring(BODY), roof = ring(ROOF);

  // What carries the floor: a wall behind each platform, columns between the tracks, and the beam with ribs over the way in.
  for (const k of [-1, 1]) {
    const [a, b] = k < 0 ? [-WALL - 0.4, -WALL] : [WALL, WALL + 0.4]; m.box('yellow', [u0 + 0.05, a, u1, b], 140.9, UNDER + 0.02, CAST); m.block([u0 + 0.05, a, u1, b], 140.9, UNDER);
    // The front beside it, from under the head of the stairs to the bank.
    const [c, d] = k < 0 ? [FLOOR[1], -WALL] : [WALL, FLOOR[3]], front = face([u0, d], [u0, c]); m.panel('yellow', front, 0, front.len, 140.9, G - 0.05, 0, CAST); m.block([u0, c, u0 + 0.1, d], 140.9, G - 0.05);
    // A railing on the floor from the stairs to the bank.
    const edge = 9.75 * k, end = 13.1 * k; m.rail([[u0 + 0.15, G, edge], [u0 + 0.15, G, end]], STEEL, { bars: 0, every: 1.6 }); for (let v = 0.13; v < 3.3; v += 0.13) m.pipe([[u0 + 0.15, G, edge + v * k], [u0 + 0.15, G + 1.08, edge + v * k]], 0.009, STEEL, 3); m.block([u0 + 0.1, Math.min(edge, end), u0 + 0.2, Math.max(edge, end)], G, G + 1.1);
  }
  for (let u = u0 + 0.5; u < u1; u += 5.7) { const v = 0.06 - (u - 8) * 0.008; m.box('yellow', [u - 0.3, v - 0.16, u + 0.3, v + 0.16], 140.9, UNDER, CAST); m.block([u - 0.3, v - 0.16, u + 0.3, v + 0.16], 140.9, UNDER); m.box('yellow', [u - 0.35, v - 0.55, u + 0.35, v + 0.55], BEAM + 0.2, UNDER, CAST); }
  const way = face([u0, WALL + 0.4], [u0, -WALL - 0.4]);
  m.box('yellow', [u0, -WALL, u0 + 0.45, WALL], BEAM, UNDER + 0.05, '#a9a69e'); for (let x = 0.35; x < way.len - 0.3; x += 0.42) m.bar(way, x, x + 0.13, BEAM, UNDER + 0.15, 0, 0.09, CAST);
  // The white parapet.
  m.slab('stone', way, 0, way.len, G - 0.95, G + 0.9, -0.16, 0.14, '#e6e5df'); m.bar(way, 0, way.len, G + 0.9, G + 0.96, -0.2, 0.18, '#8d8f8e'); m.block([u0 - 0.15, -WALL - 0.4, u0 + 0.16, WALL + 0.4], G - 0.95, G + 0.95);

  // The walls: brick, with a dark band of louvres under the roof.
  walls(body).forEach((f, i) => {
    const l = f.len, louvre = (x0: number, x1: number): void => { m.panel('stone', f, x0, x1, G + EDGE - 0.32, G + EDGE, 0.01, '#2b2e30'); for (let y = 0.27; y > 0; y -= 0.08) m.bar(f, x0, x1, G + EDGE - y, G + EDGE - y + 0.03, 0, 0.04, '#44484a'); };
    m.panel('brick', f, 0, l, G - 0.1, G + EDGE + 0.05, 0, BRICK); m.panel('stone', f, 0, l, G - 0.1, G + 0.08, 0.02, '#77736d');
    if (i === 1) {
      // The front, from the south: a window on a panel, the door behind its shutter, a window, a notice, two posters, and a wall that reaches out at the far end.
      m.panel('stone', f, 1.05, 5.1, G + 0.02, G + 2.45, 0.015, '#d5d7d6'); m.strip(f, 1.12, 3.05, G + 0.95, G + 2.38, 0.97, PANE.wide, -0.03); m.panel('stone', f, 1.12, 3.05, G + 0.1, G + 0.9, 0.03, '#8fa39b'); m.panel('glass', f, 3.12, 4.1, G + 0.05, G + 2.38, 0.03, WHITE, 1, PANE.shutter); m.strip(f, 4.17, 5.03, G + 0.1, G + 2.38, 0.86, PANE.tall, -0.03);
      m.bar(f, 5.35, 5.68, G + 1.35, G + 1.85, 0, 0.03, '#d9e6b4'); for (const [k, x] of [[0, 6.05], [2, 7.3]] as const) { m.bar(f, x, x + 1.12, G + 0.45, G + 2.15, 0, 0.09, DARK); m.panel('decal', f, x + 0.06, x + 1.06, G + 0.52, G + 2.08, 0.1, WHITE, 1, SIGN.poster[k]); }
      m.box('brick', [BODY[2], BODY[3] - 0.3, BODY[2] + 2.6, BODY[3]], G - 0.1, G + 2.05, BRICK); m.block([BODY[2], BODY[3] - 0.3, BODY[2] + 2.6, BODY[3]], G, G + 2.05); for (const u of [0.55, 1.25]) { m.box('stone', [BODY[2] + u - 0.28, BODY[3] - 1.1, BODY[2] + u + 0.28, BODY[3] - 0.45], G, G + 1.02, '#3a3f3d'); m.box('stone', [BODY[2] + u - 0.31, BODY[3] - 1.14, BODY[2] + u + 0.31, BODY[3] - 0.42], G + 1.02, G + 1.09, '#2c302f'); }
      m.box('stone', [BODY[2] + 0.02, BODY[1] + 0.12, BODY[2] + 0.62, BODY[1] + 0.95], G + 0.75, G + 2.1, '#c9ccca'); louvre(5.3, l - 0.2);
    } else if (i === 3) {
      // Towards the platforms: a wide window of two panes over the parapet, and a small one to the north.
      m.panel('stone', f, l / 2 - 2.45, l / 2 + 2.45, G + 0.95, G + 2.5, 0.015, '#d5d7d6'); m.strip(f, l / 2 - 2.38, l / 2 + 2.38, G + 1.02, G + 2.43, 2.38, PANE.wide, -0.03); m.panel('stone', f, 0.7, 1.7, G + 1.75, G + 2.2, 0.015, '#d5d7d6'); m.panel('glass', f, 0.76, 1.64, G + 1.8, G + 2.15, 0.03, WHITE, 1, PANE.ribbon); louvre(0.4, l - 0.4);
    } else {
      const x = i === 0 ? l - 4.4 : 5.2; m.bar(f, x - 0.08, x + 1.03, G + 0.05, G + 2.18, 0, 0.03, '#8f8a83'); m.bar(f, x, x + 0.95, G + 0.05, G + 2.1, 0.02, 0.05, '#c6c8c5'); m.bar(f, x + 0.82, x + 0.87, G + 1, G + 1.14, 0.05, 0.1, STEEL);
      louvre(i === 0 ? l * 0.42 : 0.6, i === 0 ? l - 0.6 : l * 0.5); const p = i === 0 ? l - 5.6 : 9; m.pipe([m.at(f, p, G + 0.1, 0.09), m.at(f, p, G + EDGE, 0.09)], 0.05, '#8d9192', 6);
    }
  });
  // The roof: its deep edge in sheets with a joint every metre, and what stands on it.
  m.lid(roof, G + EDGE, G + TOP, 0, SHEET, '#55575a', '#9a9c9a');
  for (const f of walls(roof)) { const n = Math.round(f.len / 1.02); for (let k = 0; k <= n; k++) m.bar(f, Math.max(0, (k / n) * f.len - 0.02), Math.min(f.len, (k / n) * f.len + 0.02), G + EDGE, G + TOP, 0, 0.018, '#6b7173'); m.bar(f, -0.03, f.len + 0.03, G + TOP - 0.06, G + TOP + 0.03, 0, 0.05, '#4d5254'); m.bar(f, -0.02, f.len + 0.02, G + EDGE - 0.03, G + EDGE + 0.04, 0, 0.03, '#5d6264'); }
  m.box('stone', [28.5, 1.6, 30, 2.9], G + TOP - 0.05, G + TOP + 0.55, '#8b9192'); m.box('stone', [35, -2.8, 35.8, -2], G + TOP - 0.05, G + TOP + 0.4, '#8b9192');
  { const p: [number, number] = [26.5, 4.6]; m.pipe([[p[0], G + TOP - 0.1, p[1]], [p[0], G + TOP + 1.5, p[1]]], 0.02, STEEL, 4); for (const y of [0.9, 1.15, 1.4]) m.pipe([[p[0], G + TOP + y, p[1] - 0.45], [p[0], G + TOP + y, p[1] + 0.45]], 0.012, STEEL, 3); }
  // The station's name over the shop and towards the platforms, and lights under the edge.
  for (const i of [1, 3]) { const f = walls(roof)[i], x = i === 1 ? 3.2 : f.len / 2; m.panel('decal', f, x - 1.75, x + 1.75, G + EDGE + 0.28, G + EDGE + 0.85, 0.06, WHITE, 1, SIGN.name('Linderud')); m.bar(f, x - 1.79, x + 1.79, G + EDGE + 0.24, G + EDGE + 0.89, 0.01, 0.05, '#9fa3a2'); }
  for (const v of [-3, 0.4, 3.8]) { m.box('stone', [40.75, v - 0.5, 40.93, v + 0.5], G + EDGE - 0.07, G + EDGE - 0.01, '#fff3d8'); m.lamps.push([40.85, G + EDGE - 0.2, v]); }
  // Lamps under the floor, over the ends of the platforms.
  for (const v of [-5.2, 5.2]) for (const u of [27, 34]) { m.box('stone', [u - 0.6, v - 0.08, u + 0.6, v + 0.08], UNDER - 0.07, UNDER, '#fff3d8'); m.lamps.push([u, UNDER - 0.2, v]); }
  // The metro's sign on its mast in front of the house.
  { const u = 44.4, v = 1.4; m.pipe([[u, G - 0.1, v], [u, G + 5.2, v]], 0.055, STEEL, 8); for (const f of [face([u + 0.03, v - 0.55], [u + 0.03, v + 0.55]), face([u - 0.03, v + 0.55], [u - 0.03, v - 0.55])]) m.panel('decal', f, 0, 1.1, G + 4.8, G + 5.9, 0.01, WHITE, 1, SIGN.tee); m.block([u - 0.08, v - 0.08, u + 0.08, v + 0.08], G, G + 5); }
  m.prism(body, G - 0.5, G + TOP);
  return m;
}
