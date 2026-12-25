/**
 * The station house at Bøler, on a floor of concrete over the tracks beside Utmarkveien: pale boards under a flat roof with a wide blue edge
 * that reaches out all around, a shop with a front of glass towards the platforms, and room at both ends for the way past it and the stairs
 * down. The floor before it, those ways, the stairs and the ramps are decks (plan.ts).
 */
import { face } from '../../jernbanetorget/kit';
import { DARK, STEEL, Station } from './kit';
import { PANE, SIGN } from './pictures';
import { BOLER, type P2 } from './plan';

/** The house, and its roof, as [least u, least v, most u, most v]. */
export const BODY = [-8.3, -5.4, 8.3, 5.4] as const, ROOF = [-14.35, -7.45, 14.35, 7.75] as const;
const WHITE = '#ffffff', PALE = '#e2e3df', CAST = '#c4c5c1', BLUE = ['#4a78b4', '#3c689f', '#4a78b4'], TOP = 4.27, SOFFIT = 3.05;
const ring = ([a, b, c, d]: readonly [number, number, number, number]): P2[] => [[a, b], [c, b], [c, d], [a, d]];

export function boler(): Station {
  const m = new Station(), G = BOLER.ground, body = ring(BODY), roof = ring(ROOF);
  // What carries it: walls behind the platforms, a slab, and the deep beam one sees from the train.
  m.lid(ring([BODY[0] - 0.1, BODY[1] - 0.1, BODY[2] + 0.1, BODY[3] + 0.35]), G - 0.9, G + 0.02, 0, CAST, '#8d8c87', '#8b8a85');
  for (const u of [-8.45, 8.45]) { m.box('yellow', [u - 0.2, -5.4, u + 0.2, 5.6], G - 6, G - 0.5, CAST); m.block([u - 0.2, -5.4, u + 0.2, 5.6], G - 6, G - 0.5); m.box('yellow', [u - 0.35, 7.3, u + 0.35, 8.7], G - 6, G - 0.5, CAST); m.block([u - 0.35, 7.3, u + 0.35, 8.7], G - 6, G - 0.5); }
  for (const v of [10.1, 10.42]) m.panel('yellow', face([14.4, v], [-14.4, v]), 0, 28.8, G - 1.05, G - 0.08, 0, CAST); m.box('stone', [-14.4, 10.1, 14.4, 10.42], G - 1.07, G - 1.03, '#8b8a85');
  body.forEach((a, i) => {
    const f = face(a, body[(i + 1) % 4]), l = f.len, front = f.du < -0.9, rear = f.du > 0.9;
    m.panel('yellow', f, 0, l, G - 0.02, G + SOFFIT + 0.1, 0, PALE); m.panel('stone', f, 0, l, G - 0.02, G + 0.16, 0.02, '#8e908e');
    if (front) {
      // From the south end: a poster, a map, the shop, a door, notices and a poster.
      for (const [k, x] of [[0, 0.75], [2, 14.4]] as const) { m.bar(f, x, x + 1.32, G + 0.62, G + 2.46, 0, 0.09, DARK); m.panel('decal', f, x + 0.08, x + 1.24, G + 0.7, G + 2.38, 0.1, WHITE, 1, SIGN.poster[k]); }
      m.bar(f, 2.7, 3.05, G, G + 2.4, 0, 0.12, '#2b4f9e'); m.bar(f, 3.3, 4.6, G + 0.95, G + 2.2, 0, 0.04, '#eef0ee');
      m.panel('stone', f, 5.4, 11.4, G + 0.1, G + 2.62, 0.015, DARK); m.strip(f, 5.5, 7.6, G + 0.5, G + 2.5, 1.05, PANE.tall, -0.03); m.panel('glass', f, 7.6, 9.9, G + 0.05, G + 2.5, 0.03, WHITE, 1, PANE.slide); m.strip(f, 9.9, 11.3, G + 0.5, G + 2.5, 0.7, PANE.tall, -0.03);
      m.bar(f, 11.95, 12.85, G + 0.03, G + 2.2, 0, 0.03, '#7a4a3c'); m.bar(f, 12.72, 12.78, G + 1, G + 1.14, 0.03, 0.09, STEEL); m.bar(f, 13.2, 13.8, G + 1.1, G + 2, 0, 0.03, '#f1f1ec');
      m.bar(f, 0.1, l - 0.1, G + 2.72, G + 3, 0, 0.26, '#2f55a4'); m.panel('decal', f, l / 2 - 1.3, l / 2 + 1.3, G + 2.64, G + 3.06, 0.29, WHITE, 1, SIGN.name('Bøler')); m.bar(f, l / 2 - 1.33, l / 2 + 1.33, G + 2.61, G + 3.09, 0.2, 0.28, '#9fa3a2');
    } else if (rear) {
      for (const [k, x] of [[1, 2.2], [2, 10.6]] as const) { m.bar(f, x, x + 1.32, G + 0.62, G + 2.46, 0, 0.09, DARK); m.panel('decal', f, x + 0.08, x + 1.24, G + 0.7, G + 2.38, 0.1, WHITE, 1, SIGN.poster[k]); }
      m.panel('glass', f, 6, 8.2, G + 0.05, G + 2.5, 0.03, WHITE, 1, PANE.shutter); m.bar(f, 4.2, 5.1, G + 0.03, G + 2.2, 0, 0.03, '#8c9294'); m.panel('decal', f, 12.7, 15.3, G + 2.5, G + 2.92, 0.08, WHITE, 1, SIGN.name('Bøler')); m.bar(f, 12.67, 15.33, G + 2.47, G + 2.95, 0, 0.07, '#9fa3a2');
    } else m.strip(f, 6.6, 9.6, G + 1.55, G + 2.45, 1, PANE.ribbon, -0.03);
  });
  // The roof: beams that run out past the house, boards under it, a white band, and three folds of blue sheet around it.
  for (const v of [-4.6, 4.6]) for (const k of [-1, 1]) m.box('stone', [Math.min(8.2 * k, 14.1 * k), v - 0.17, Math.max(8.2 * k, 14.1 * k), v + 0.17], G + SOFFIT - 0.35, G + SOFFIT + 0.05, PALE);
  m.lid(roof, G + SOFFIT, G + TOP - 0.03, 0, '#e9eae6', '#55575a', '#d3d4cf');
  BLUE.forEach((css, i) => { const y = G + SOFFIT + 0.56 + i * 0.22; m.belt(roof, y, y + 0.2, 0.1 + 0.025 * i, css); });
  for (const [u, v, w, h] of [[-3, 0.5, 1.1, 0.75], [1.5, -1, 0.7, 0.9], [4.6, 1.2, 1.4, 0.45]]) m.box('stone', [u - w / 2, v - w / 2, u + w / 2, v + w / 2], G + TOP - 0.05, G + TOP - 0.05 + Math.min(h, 0.45), '#a9adad');
  // Lights under it.
  for (const u of [-12.7, -6, 0, 6, 12.7]) for (const v of Math.abs(u) > 9 ? [-3, 3] : [6.6]) { m.box('stone', [u - 0.6, v - 0.09, u + 0.6, v + 0.09], G + SOFFIT - 0.07, G + SOFFIT - 0.01, '#fff3d8'); m.lamps.push([u, G + SOFFIT - 0.2, v]); }
  // The sign on its mast by the street.
  { const u = -10.2, v = -9.6; m.pipe([[u, G - 0.1, v], [u, G + 4.4, v]], 0.05, STEEL, 8); for (const [x, f] of [[1, face([u + 0.5, v + 0.03], [u - 0.5, v + 0.03])], [2, face([u - 0.5, v - 0.03], [u + 0.5, v - 0.03])]] as const) m.panel('decal', f, 0, 1, G + 4.1, G + 5.1, 0.01 * x, WHITE, 1, SIGN.tee); }
  m.prism(body, G - 0.9, G + TOP);
  return m;
}
