/** Manglerud: the brick house on the lid over the tracks, one storey with a flat roof that reaches out over the way past it on posts, and the lid of concrete itself. The stairs and the ramp up to it are decks (plan.ts). */
import { face } from '../../jernbanetorget/kit';
import { CONCRETE, DARK, Station } from './kit';
import { PANE, SIGN } from './pictures';
import { MANGLERUD, outline, toFrame } from './plan';

/** The closed house, the roof over it and over the way past it, and the lid they stand on. */
export const HOUSE = [[4704.7, 2301.9], [4697.4, 2309.2], [4709.1, 2320.8], [4716.4, 2313.5]] as const, ROOF = [[4704.7, 2301.9], [4697.4, 2309.2], [4709.1, 2320.8], [4719.1, 2310.8], [4713.7, 2305.5], [4711.1, 2308.2]] as const;
export const LID = [[4706.9, 2299.7], [4694.7, 2312.6], [4704.4, 2324.7], [4710.6, 2326.2], [4722.6, 2315.2], [4713.4, 2305]] as const;
const WHITE = '#ffffff', PALE = '#d9d6cc';

export function manglerud(): Station {
  const m = new Station(), G = MANGLERUD.ground, body = outline(MANGLERUD, HOUSE), roof = outline(MANGLERUD, ROOF), lid = outline(MANGLERUD, LID), under = G + 2.95, top = G + 3.55;
  m.lid(lid, G - 0.75, G - 0.02, 0, '#bdb9ae', '#8d8b85', '#a7a399'); m.belt(lid, G - 0.8, G - 0.3, 0.04, '#c8c4b9');
  body.forEach((a, i) => {
    const f = face(a, body[(i + 1) % 4]), l = f.len, [x, z] = [f.u + f.du * l / 2 + f.dv, f.v + f.dv * l / 2 - f.du], way = x > 3 && z > 0; // towards the way past it
    m.panel('yellow', f, 0, l, G - 0.1, G + 0.25, 0.02, CONCRETE);
    if (way) {
      m.wall('brick', f, 0, l, G + 0.25, under, WHITE, [{ x: 4.4, w: 3.6, y0: G + 0.25, y1: G + 2.4, depth: 0.2 }, { x: 11.4, w: 6, y0: G + 0.9, y1: G + 2.4, depth: 0.14 }]);
      m.panel('glass', f, 2.6, 6.2, G + 0.02, G + 2.4, -0.16, WHITE, 1, PANE.slide); m.panel('stone', f, 2.6, 6.2, G, G + 0.25, -0.18, DARK); m.strip(f, 8.4, 14.4, G + 0.9, G + 2.4, 1.5, PANE.wide, 0.1);
      m.bar(f, 8.3, 14.5, G + 0.8, G + 0.9, 0, 0.1, '#a9a69c'); m.panel('decal', f, 3, 5.8, G + 2.46, G + 2.9, 0.09, WHITE, 1, SIGN.name('Manglerud')); m.bar(f, 2.98, 5.82, G + 2.44, G + 2.92, 0, 0.08, '#9fa3a2');
    } else {
      m.panel('brick', f, 0, l, G + 0.25, under, 0, WHITE);
      m.strip(f, 0.9, l - 0.9, G + 1.5, G + 2.55, 1.7, PANE.ribbon, -0.03); m.bar(f, 0.8, l - 0.8, G + 1.4, G + 1.5, 0, 0.08, PALE); m.bar(f, 0.8, l - 0.8, G + 2.55, G + 2.65, 0, 0.07, DARK);
    }
  });
  m.lid(roof, under, top, 0.75, PALE, '#66675f', '#c9c5b9'); m.belt(roof, top - 0.04, top + 0.03, 0.8, '#8a8f90');
  for (const [x, z] of [[4713.7, 2305.7], [4716.4, 2308.4], [4719, 2311]]) { const [u, v] = toFrame(MANGLERUD, x, z); m.post(u, v, G, under, 0.075, '#3b62a8', 8); m.block([u - 0.1, v - 0.1, u + 0.1, v + 0.1], G, under); }
  for (const [x, z] of [[4712.4, 2307.2], [4716, 2310.7]]) { const [u, v] = toFrame(MANGLERUD, x, z); m.box('stone', [u - 0.6, v - 0.12, u + 0.6, v + 0.12], under - 0.07, under - 0.01, '#fff3d8'); m.lamps.push([u, under - 0.15, v]); }
  // On the roof the box of the fans and two pipes.
  { const [u, v] = toFrame(MANGLERUD, 4706, 2311); m.box('stone', [u - 1.5, v - 1.1, u + 1.5, v + 1.1], top - 0.05, top + 0.9, '#a3a7a6'); for (const [a, b] of [[4, 2], [-3, -2.4]]) m.post(u + a, v + b, top - 0.05, top + 0.7, 0.14, '#8f9594', 8); }
  // Bars along the edge of the lid behind the house.
  const h = (x: number, z: number): [number, number, number] => { const [u, v] = toFrame(MANGLERUD, x, z); return [u, G, v]; };
  m.rail([h(4706.9, 2299.8), h(4694.9, 2312.4)], '#8b9295', { bars: 5 }); m.prism(body, G - 0.6, top);
  return m;
}
