import { Plot, Tower, type Kit, type Spot } from './kit';
import { NAME } from './surfaces';

/**
 * Radisson Blu Plaza, 1990, 117 m: two mirror-glass slabs back to back with roofs that slope up to each other, and a round
 * glass shaft at either end. The tower stands on the eastern part of the OSM outline; where exactly was judged from photographs.
 */
export function plaza(kit: Kit, p: readonly Spot[]): void {
  const at = (i: number) => p[i], ground = 3.8;
  kit.from = [at(13)[0], ground, at(13)[1]];
  // Foot: hotel lobby and conference floors in striped stone.
  kit.block('stripes', p, 1.5, ground + 12, '#ffffff', ['felt', '#d8d8d4']);
  kit.ring('curtain', p, ground + 12, ground + 15.5, '#b9c9cf', {}, (i) => i > 12 && i < 24); kit.lid('felt', [p[13], p[17], p[18], p[20], p[23], p[30], p[38]], ground + 15.5, '#c8c8c4');
  // s from the long side facing the trams through the tower, t along it.
  const u: Spot = [0.95, 0.313], v: Spot = [0.313, -0.95], o: Spot = [1588, 660.2], q = (s: number, t: number): Spot => [o[0] + v[0] * s + u[0] * t, o[1] + v[1] * s + u[1] * t];
  const t = new Tower(kit, new Plot(q(0, 0), q(0, 46), q(18, 46), q(18, 0)), ground), top = ground + 103, ridge = ground + 113, W = 46;
  t.wall('S', 0, 0, W, 8, top, 'mirror', '#ffffff', { wide: 46 / 43.2 }); t.wall('N', 18, 3, W - 3, 8, top - 4, 'mirror', '#ffffff');
  for (const [side, on, inset] of [['W', 0, 3], ['E', W, W - 3]] as const) {
    t.shape(side, on, [[0, 8], [8, 8], [8, ridge - 1], [0, top]], 'mirror', '#e2eaee');
    t.shape(side, inset, [[10, 8], [18, 8], [18, top - 4], [10, ridge - 3]], 'mirror', '#c8d4da');
    t.wall('N', 10, Math.min(on, inset), Math.max(on, inset), 8, ridge - 3, 'mirror', '#c8d4da');
    const a = t.plot.at(9.2, on, ground), k = on ? 0.4 : -0.4;
    kit.rod([a[0] + u[0] * k, 8, a[2] + u[1] * k], [a[0] + u[0] * k, ridge + 1.5, a[2] + u[1] * k], 1.9, '#aebfc8', 12); kit.rod([a[0] + u[0] * k, ridge + 1.5, a[2] + u[1] * k], [a[0] + u[0] * k, ridge + 3, a[2] + u[1] * k], 1.9, '#c9d4d9', 12, 0.5);
    for (let y = 14; y < ridge; y += 6.8) kit.rod([a[0] + u[0] * k, y, a[2] + u[1] * k], [a[0] + u[0] * k, y + 0.5, a[2] + u[1] * k], 2.05, '#6f8089', 12);
  }
  const r = (s: number, x: number, y: number) => t.plot.at(s, x, y);
  kit.face('plain', [r(0, 0, top), r(0, W, top), r(9, W, ridge), r(9, 0, ridge)], [0, 1, 0], '#8fa1aa', { part: 'top' });
  kit.face('plain', [r(18, 3, top - 4), r(18, W - 3, top - 4), r(9, W - 3, ridge), r(9, 3, ridge)], [0, 1, 0], '#8fa1aa', { part: 'top' });
  // Dark band of the plant floor behind the name.
  t.wall('S', -0.05, 0.6, W - 0.6, top - 9, top - 8, 'plain', '#46555d');
  t.name(NAME.radisson, 'S', -0.1, 11, top - 6.6, 22, 5.2);
  t.name(NAME.radisson, 'W', -0.1, 7.6, top - 8, 7, 1.9);
  kit.bulk(p, 2, ground + 12); kit.bulk(t.plot.spots(0, 18, 0, W), 0, top);
}
