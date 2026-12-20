import { PLAIN, type Hole } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import { mass } from '../storgata/kit';
import { back, fence, holes, part, pierced, wall, type Build } from './kit';

/** The wall behind the stop at Biermanns gate: the yard of the old brewery lies behind it, with big trees leaning out over it. */
export const YARD = [[1839.5, -1347.5], [1846.5, -1349], [1850.4, -1352.6], [1856.4, -1367.4], [1862.4, -1382.6]] as const;
const OCHRE = '#eed2a6', BRICK = '#cfa69a', STEEL = '#8fa1ad';
/** The towers: how high they are to the roof, and the curve of their fronts from south to north, along which the brick stands out from the ochre walls. */
const TOWERS: [id: number, high: number, curve: [x: number, z: number][]][] = [
  [113627963, 20.6, [[1914.1, -1510.4], [1915.8, -1513.1], [1916.7, -1515.6], [1917.3, -1518.5]]], [113509519, 21.8, [[1901.7, -1480.5], [1903.4, -1483.3], [1904.3, -1485.7], [1904.9, -1488.8]]],
];

/** Marcus Thranes hus, two towers on either side of Vogts gate 10: ochre brick, and towards the trams a curved front of dark red brick whose top is an arc, with a steel mast down its middle. */
export const marcus: Build = function* ({ b, y, outline }) {
  fence(b, y, YARD, 2.9, '#5b4a41', '#8d4a38', 2);
  yield;
  for (const [id, high, curve] of TOWERS) {
    const p = outline(id), foot = Math.min(...curve.map(([x, z]) => y(x, z))), top = foot + high, storey = 2.46, base = top - 7 * storey, front = curve.slice(1).map((q, i) => wall(curve[i][0], curve[i][1], q[0], q[1])).map((f) => part(f, 0, f.len, 0.22));
    mass(b, p, top, '#85817a', ({ f, nx, nz }) => { // windows in the sides, but none in the short walls the curve is made of
      pierced(b, 'yellow', f, foot - 1.5, top, OCHRE, f.len < 5.5 ? [] : holes(f.len, base - storey, { w: 1.25, h: 1.2, sill: 0.85, storey, floors: 8, bay: 4.2, cell: GLASS.cross, skip: (i, k) => (i * 3 + k) % 7 === 2 }), nx > 0.1 || nz > 0.7);
    });
    const total = front.reduce((l, f) => l + f.len, 0), arc = (x: number): number => top + 0.35 + 1.9 * (1 - (2 * (x / total) - 1) ** 2); let run = 0;
    for (const [i, f] of front.entries()) {
      // A foot of grey steel and glass, and over it seven floors with broad white windows on either side.
      b.panel('stone', f, 0, f.len, foot - 1.5, base, -0.12, STEEL, 0.9, PLAIN); b.panel('glass', f, 0.25, f.len - 0.25, foot + 0.5, base - 1.5, -0.08, '#ffffff', 1, i === 1 ? GLASS.dim : GLASS.ribbon); b.bar(f, 0, f.len, base - 0.15, base + 0.05, -0.2, 0.1, '#b9c2c7');
      const list: Hole[] = i === 1 ? [] : holes(f.len, base, { w: f.len - 0.55, h: 1.35, sill: 0.75, storey, floors: 7, bay: 9, cell: GLASS.ribbon }, 0.12);
      pierced(b, 'brick', f, base, top, BRICK, list);
      for (const o of list) { b.trim(f, o, 0.1, '#f2f1ec'); for (const s of [-1, 1]) b.bar(f, o.x + (s * o.w) / 6 - 0.05, o.x + (s * o.w) / 6 + 0.05, o.y0, o.y1, -0.12, 0, '#f2f1ec'); }
      for (let k = 0; k < 3; k++) { const a = (f.len * k) / 3, c = (f.len * (k + 1)) / 3, A = arc(run + a), C = arc(run + c); b.shape('brick', f, [[a, top], [c, top], [c, C], [a, A]], 0, BRICK); b.shape('brick', back(f, 0.35), [[f.len - c, top], [f.len - a, top], [f.len - a, A], [f.len - c, C]], 0, BRICK, 0.9); b.rake('stone', f, [a, A], [c, C], 0.12, -0.4, 0.1, '#7d5a52'); }
      run += f.len;
    }
    const m = front[1], x = m.len / 2, t = base + 6 * storey, q = b.at(m, x, 0, 0.35);
    b.bar(m, x - 0.22, x + 0.22, t - 0.3, top + 2, 0, 0.5, '#c9d2d7'); b.shape('stone', m, [[x - 0.05, base + 2.2 * storey], [x + 0.05, base + 2.2 * storey], [x + 0.22, t - 0.3], [x - 0.22, t - 0.3]], 0.2, '#c9d2d7'); b.post(q[0], q[2], top + 2, top + 5.6, 0.06, '#e9ebec', 5);
    b.bar(m, x - 2.3, x + 2.3, t - 0.05, t + 0.12, 0, 1.1, '#c4ccd0'); b.bar(m, x - 2.3, x + 2.3, t + 0.12, t + 1.05, 1, 1.1, '#c4ccd0'); for (const e of [-2.3, 2.2]) b.bar(m, x + e, x + e + 0.1, t + 0.12, t + 1.05, 0, 1.1, '#c4ccd0');
    yield;
  }
};
