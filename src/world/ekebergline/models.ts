import type { Model } from '../west/models';
import type { Brush, P } from '../west/brush';
import { at, facing, middle, on, side } from '../west/brush';

/**
 * What one knows lines 13 and 19 by above Oslo Hospital, and the map alone cannot say. Outlines are the map's and heights Kartverket's
 * (tools/ekebergline.json); shapes and colours follow photographs, simplified. They are made in the worker, with the houses of their square, and
 * stand in LANDMARKS as `el-<way>`.
 */
const flat = (p: readonly P[]): number[] => p.flatMap((q) => [q.x, q.y]);
const BLACK = '#3a3b3d', WHITE = '#efede6';

export const EKEBERGLINE: readonly Model[] = [
  { // The two round towers of bare concrete beside the railway below the hill, with the steel cap on each that lets the air out.
    ways: [97164368, 97164364], make(b, p) {
      const m = middle(p), g = b.ground(m.x, m.y), high = 33; b.post(m.x, g - 2, m.y, 3.1, high + 2, '#aaa69d', 16); b.post(m.x, g + high, m.y, 2.5, 2.6, '#8f9699', 14); b.post(m.x, g + high + 2.6, m.y, 2.1, 0.9, '#a9b0b2', 14);
    },
  },
  { // The shops at Holtet, Kongsveien 94: long and white, with awnings over the glass, and flats with dormers in the steep black roof.
    ways: [145325893], make(b, p, houses) {
      const { y } = b.foot(p), s = facing(p, 3125, 4110), n = 7;
      houses.push({ p: flat(p), o: [], k: 0, g: 2, h: 6.4, f: 1, c: WHITE, gc: '#5d5a54', r: 4.6, rc: BLACK });
      b.bar(s, 0, s.long, y + 3.5, y + 3.9, 0.5, WHITE); b.bar(s, -0.3, s.long + 0.3, y + 6.1, y + 6.6, 0.55, WHITE);
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) * s.long) / n, w = 1.15; b.bar(s, t - w, t + w, y + 6.6, y + 8.5, -0.1, WHITE, -2.6); b.glass(s, t - w + 0.25, t + w - 0.25, y + 7, y + 8.3, 2, 1, '#ffffff', -0.04); b.pediment(s, t - w, t + w, y + 8.5, 0.8, 3, WHITE, BLACK, -0.1);
        if (i % 2 === 0) b.out.quad(on(s, t - 2.1, y + 2.75, 1.3), on(s, t + 2.1, y + 2.75, 1.3), on(s, t + 2.1, y + 3.45, 0.06), on(s, t - 2.1, y + 3.45, 0.06), AWNING[(i / 2) % AWNING.length], 3);
      }
    },
  },
  // Streets across the rails: St Andrew's crosses, red and white, beside both ways in.
  ...([[3113.1, 4080.3, -0.91, -0.42, 8.5], [3498.1, 5315.2, -0.91, 0.42, 6], [3570.2, 5575.7, -0.92, 0.38, 7], [3604.8, 5718.6, -0.94, 0.34, 7]] as const).map(([x, z, ux, uz, w]): Model => ({
    at: [x, z], make(b) { for (const e of [1, -1]) cross(b, x - ux * e * 8.1 - uz * e * (w / 2 + 1.1), z - uz * e * 8.1 + ux * e * (w / 2 + 1.1), -ux * e, -uz * e); },
  })),
];
const AWNING = [[126, 46, 40], [60, 84, 70], [178, 168, 148], [126, 46, 40]] as const;

/** A post with a St Andrew's cross, seen by who comes along (dx, dz) turned round. */
function cross(b: Brush, x: number, z: number, dx: number, dz: number): void {
  const g = b.ground(x, z); b.post(x, g - 0.4, z, 0.06, 3.2, '#8b9092', 6);
  for (const back of [1, -1]) {
    const q = side(at(x + dx * back * 0.08 - dz * back * 0.6, z + dz * back * 0.08 + dx * back * 0.6), at(x + dx * back * 0.08 + dz * back * 0.6, z + dz * back * 0.08 - dx * back * 0.6));
    for (const up of [1, -1]) for (let i = 0; i < 5; i++) {
      const t = (k: number): number => 0.6 + (k / 5 - 0.5) * 1.1, h = (k: number): number => g + 2.35 + (k / 5 - 0.5) * 0.75 * up, c = back < 0 ? ([120, 124, 126] as const) : i % 2 ? ([236, 234, 228] as const) : ([190, 34, 30] as const);
      b.out.quad(on(q, t(i), h(i) - 0.085), on(q, t(i + 1), h(i + 1) - 0.085), on(q, t(i + 1), h(i + 1) + 0.085), on(q, t(i), h(i) + 0.085), c, 3);
    }
  }
}
