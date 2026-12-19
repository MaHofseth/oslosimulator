import { Plot, Tower, noise, type Kit, type Spot, type V3 } from './kit';
import { NAME } from './surfaces';

/** MUNCH (Estudio Herreros, 2021): a wide base and a slab whose top bows towards the city, wrapped in waves of perforated aluminium. */
export function munch(kit: Kit, p: readonly Spot[]): void {
  // Here s runs from the land in the north to the fjord, and t from east to west: it is turned about compared with Barcode.
  const [ne, , se, sw, nw] = p, t = new Tower(kit, new Plot(ne, nw, sw, se), 1.2), { length: L, width: W } = t.plot;
  const base = 4.6, podium = 17.4, top = 58.5, south = L - 8, north = 25;
  /** The slab leans west above the middle: both edges by height. `t` grows westwards. */
  const east = (y: number) => Math.max(0, y - 34) * 0.37, west = (y: number) => 26.5 + Math.max(0, y - 44) * 0.46;
  const silver = (i: number) => ['#eef0f0', '#dfe1e1', '#f6f7f6', '#e6e8e9'][Math.floor(noise(i * 1.9) * 4)];

  /** Rings of one wave each: out and in again, deeper below than above. */
  const waves = (y0: number, y1: number, seed: number, rect: (y: number) => [s0: number, s1: number, t0: number, t1: number], skip: (side: string, y: number) => boolean) => {
    let y = y0, i = seed;
    while (y < y1 - 0.2) {
      const h = Math.min(0.85 + noise(i) * 1.15, y1 - y), deep = 0.18 + h * 0.2, bow = [[0, 0.04], [0.2, 0.7], [0.48, 1], [0.8, 0.55], [1, 0.04]], css = silver(i);
      for (let k = 1; k < bow.length; k++) {
        const [a, b] = [bow[k - 1], bow[k]], ya = y + a[0] * h, yb = y + b[0] * h, oa = a[1] * deep, ob = b[1] * deep, ra = rect(ya), rb = rect(yb);
        const q = (r: number[], o: number, yy: number): V3[] => [t.plot.at(r[0] - o, r[2] - o, yy), t.plot.at(r[0] - o, r[3] + o, yy), t.plot.at(r[1] + o, r[3] + o, yy), t.plot.at(r[1] + o, r[2] - o, yy)];
        const lo = q(ra, oa, ya), hi = q(rb, ob, yb);
        (['S', 'E', 'N', 'W'] as const).forEach((side, j) => { if (!skip(side, (ya + yb) / 2)) kit.face('sheet', [lo[j], lo[(j + 1) % 4], hi[(j + 1) % 4], hi[j]], t.plot.out(side), css, { k: k === 1 ? 0.84 : k === 4 ? 1.06 : 1 }); });
      }
      y += h; i++;
    }
  };

  // Quay-level glass under the base, closed towards the water in the east.
  kit.block('plain', t.plot.spots(-1, L + 1, -1.2, W + 2), -3, 1.35, '#cfcfca', ['plain', '#c4c3bd']);
  t.box(1.6, L - 1.6, 1.6, W - 1.8, 1.2, base, 'shop', '#c9d4d8', { style: { shift: [0, 0.1] } });
  t.box(-0.02, L * 0.42, 0, 8, 1.2, base, 'plain', '#b9bab8', { sides: 'SW' });
  t.under(0, L, 0, W, base, 'plain', '#8f9394');
  waves(base, podium, 3, () => [0, L, 0, W], () => false);
  t.roof(0, L, 0, W, podium, 'felt', '#b9b79c');

  const rect = (y: number): [number, number, number, number] => [north, south, east(y), west(y)];
  waves(podium, top - 0.6, 60, rect, (side, y) => side === 'N' ? false : side === 'E' && y > 44 && y < top - 1.4);
  // Panorama floors: glass between two lips on the west, turning the corner at both ends.
  const g0 = 44.2, g1 = top - 1.4, pane = (s: number, y: number, o: number): V3 => t.plot.at(s, west(y) + o, y);
  for (let k = 0; k < 4; k++) { const a = g0 + ((g1 - g0) * k) / 4, b = g0 + ((g1 - g0) * (k + 1)) / 4; kit.face('curtain', [pane(north + 0.4, a, -0.3), pane(south - 0.4, a, -0.3), pane(south - 0.4, b, -0.3), pane(north + 0.4, b, -0.3)], t.plot.out('E'), '#c3d9dc'); }
  for (const [side, s, o] of [['S', north, -0.85], ['N', south, 0.85]] as const) kit.face('curtain', [t.plot.at(s + o, west(g0) - 5.4, g0), t.plot.at(s + o, west(g0) + 0.1, g0), t.plot.at(s + o, west(g1) + 0.1, g1), t.plot.at(s + o, west(g1) - 10.5, g1)], t.plot.out(side), '#c3d9dc');
  for (let i = 0; i <= 22; i++) { const s = north + 0.6 + (i * (south - north - 1.2)) / 22; kit.rod(pane(s, g0, 0), pane(s, g1, 0), 0.09, '#8f9799', 4); }
  kit.face('plain', [t.plot.at(north - 0.5, west(g0) - 0.4, g0), t.plot.at(south + 0.5, west(g0) - 0.4, g0), t.plot.at(south + 0.5, west(g0) + 0.5, g0), t.plot.at(north - 0.5, west(g0) + 0.5, g0)], [0, 1, 0], '#c9cbca');
  t.box(north - 0.7, south + 0.7, east(top) - 0.7, west(top) + 0.7, top - 1.2, top, 'plain', '#cfd1d1', { under: true, roof: ['felt', '#d6d6d2'] });
  for (const s of [north + 10, north + 30]) t.box(s, s + 9, east(top) + 5, west(top) - 6, top, top + 1.6, 'plain', '#9fa3a4');

  // The name, high on the base towards the Akerselva.
  t.name(NAME.munch, 'E', W + 0.6, 2.5, podium - 4.6, 10.4, 3.25);
  t.bulk(podium); kit.bulk(t.plot.spots(north, south, 6, 32), podium, top);
}
