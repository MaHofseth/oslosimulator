/** The big shapes at Oslo S: the station behind its front, with the slab of offices across the tracks, Posthuset, the brown block beside it and Galleri Oslo. */
import type { Works } from '../../decks/model';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import type { Spot2 } from './plan';
import { lid, outward, wall, walls, type Front } from './look';

const ROOF = rgb('#6b6560'), BROWN = rgb('#4a3a33'), TOP = rgb('#57524e'), PALE = rgb('#cfcabf'), CEILING = rgb('#b9b2a4'), POST = rgb('#3a3532'), RED = rgb('#74503f'), GREY = rgb('#8f979b'), GLASS = rgb('#46586a');
const ring = (s: string): Spot2[] => s.split(' ').map((q) => q.split(',').map(Number) as unknown as Spot2);
/** A mass with the same wall all round, and how high it stands. */
export interface Mass { ring: Spot2[]; y0: number; y1: number; front: Front; top?: RGB }
/** The slab stands right across the western ends of the tracks. */
const SLAB = ring('1442.2,777.9 1456.8,784.7 1415.2,873.9 1400.6,867.1');
export const STATION: readonly Mass[] = [
  { ring: ring('1344.3,778.2 1393.6,801.4 1409.5,767.9 1418.9,772.4 1434.9,739.4 1447,745.6 1434.6,771.1 1443.4,775.3 1400.5,867.2 1379.1,873.6 1366.4,869.4 1341.7,861.3 1346.3,847.3 1352.9,833.3 1354.7,829.5 1342,818.2 1333,815.8'), y0: 2, y1: 19.3, front: 'hall' },
  { ring: SLAB, y0: 7.9, y1: 42.4, front: 'band' },
  { ring: ring('1430.5,812.5 1441.2,817.5 1431.8,837.6 1421.1,832.6'), y0: 42.4, y1: 45.6, front: 'metal' },
  { ring: ring('1448.5,777.7 1459.7,785.3 1457.8,789 1456.8,784.7 1443,778.2'), y0: 2, y1: 9.5, front: 'hall' },
];
/** The lower southern part. Its outer edge rests on columns, with the open hall below. */
export const SOUTH = ring('1379.1,873.6 1400.5,867.2 1415.2,873.9 1448.8,889 1420.4,953.1 1409,947.8 1415.2,934.6 1367.9,912.1 1372.5,901.9 1371.3,896.1'), INNER = ring('1379.1,873.6 1400.5,867.2 1415.2,873.9 1439.2,884.8 1437.5,887.5 1415.2,934.6 1367.9,912.1 1372.5,901.9 1371.3,896.1'), UP = 10.2, SOUTH_TOP = 16.2;
/** What carries its outer edge, in the hall just before the buffers. */
export const COLUMNS: readonly Spot2[] = Array.from({ length: 9 }, (_, i) => [1444.4 - 3.375 * i, 891.8 + 7.4 * i]);
export const INSIDE: Mass = { ring: INNER, y0: 2, y1: UP, front: 'hall' };
/** Covered ways over the western ends of platforms 1 to 12, with ramps and stairs down to them that stay shut. */
export const FINGERS: readonly { a: Spot2; b: Spot2; c: Spot2; d: Spot2 }[] = [
  '1459.7,785.3 1502.5,806 1500.7,809.7 1457.8,789', '1451.6,801.6 1495.1,820.9 1492.9,825.8 1449.2,806.3', '1444.8,815.5 1487.8,836.5 1485.5,841.4 1442.6,820.2', '1437.6,830.7 1480.8,851.3 1477.7,857.7 1434.6,837', '1430.3,845.8 1473.3,867.1 1470.2,873.5 1427.3,852.2', '1423.3,860.9 1465.7,883 1463.3,887.9 1421.3,865.5',
].map((s) => { const [a, b, c, d] = ring(s); return { a, b, c, d }; });

export function* station(fronts: Mesher, to: Works): Generator<void> {
  for (const m of STATION) { walls(fronts, m.ring, m.y0, m.y1, m.front, undefined, m.y0); lid(to.stone, m.ring, m.y1, m.top ?? ROOF); rim(to, m.ring, m.y1); }
  lid(to.stone, SLAB, 7.9, CEILING, true); yield;
  // Plant on the big roof, and lights in it.
  for (const [x, z, w, l, h] of [[1372, 812, 8, 14, 3], [1390, 838, 12, 9, 2.6], [1404, 802, 7, 12, 2.2], [1368, 846, 9, 9, 2.4], [1425, 772, 7, 10, 2.5]]) walls(fronts, box(x, z, w, l), 19.3, 19.3 + h, 'metal'), lid(to.stone, box(x, z, w, l), 19.3 + h, TOP);
  for (let i = 0; i < 4; i++) { const r = box(1382 - i * 9, 822 + i * 1.5 + i * 8, 3.4, 22); walls(fronts, r, 19.3, 20.4, 'blue'); lid(to.steel, r, 20.4, GLASS); }
  // The southern part: a closed ground floor set back, the floor above it out to the buffers, on columns.
  walls(fronts, SOUTH, UP, SOUTH_TOP, 'hall', undefined, UP); lid(to.stone, SOUTH, SOUTH_TOP, ROOF); rim(to, SOUTH, SOUTH_TOP); lid(to.stone, SOUTH, UP, CEILING, true); walls(fronts, INNER, 2, UP, 'hall', undefined, 3);
  COLUMNS.forEach(([x, z], i) => { to.stone.post(x, 2, z, 0.42, UP - 2, POST, 12); if (i % 2 === 0) to.lamp.box(x - 5.5, UP - 0.12, z - 2.4, 0.9064, 0.4224, 0.4, 0.08, 3.4, rgb('#fff3d8')); });
  yield;
  // Behind the tracks it is dark: they go on under the house.
  const e = (a: Spot2, b: Spot2): void => { const y = 7.9; fronts.quad([a[0], 1.4, a[1]], [b[0], 1.4, b[1]], [b[0], y, b[1]], [a[0], y, a[1]], [255, 255, 255], 255, DARKCELL); };
  for (let i = 0; i + 1 < FINGERS.length; i++) { const from = FINGERS[i].d, till = FINGERS[i + 1].a; e(till, from); e(from, till); wallOver(fronts, till, from); } e([1415.5, 877.7], FINGERS[5].d); wallOver(fronts, [1415.5, 877.7], FINGERS[5].d);
  for (const { a, b, c, d } of FINGERS) {
    const hi = 10.4, lo = 7.4, at = (p: Spot2, y: number): Vec => [p[0], y, p[1]];
    for (const [p, q] of [[a, b], [d, c]] as const) { wall(fronts, p, q, 2, hi, 'blue', undefined, 2, lo); wall(fronts, q, p, 2, lo, 'blue', undefined, 2, hi); }
    wall(fronts, c, b, 2, lo, 'blue', undefined, 2); wall(fronts, b, c, 2, lo, 'blue', undefined, 2);
    to.stone.quad(at(a, hi), at(d, hi), at(c, lo), at(b, lo), TOP); to.stone.quad(at(d, hi), at(a, hi), at(b, lo), at(c, lo), TOP);
  }
}
const DARKCELL = [0.885, 0, 0.99, 1] as const;
const wallOver = (m: Mesher, a: Spot2, b: Spot2): void => { wall(m, a, b, 7.6, 9.6, 'metal', BROWN); wall(m, b, a, 7.6, 9.6, 'metal', BROWN); };
/** An oblong in the directions of the station. */
const box = (x: number, z: number, along: number, across: number): Spot2[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + 0.9064 * along * 0.5 * i - 0.4224 * across * 0.5 * j, z + 0.4224 * along * 0.5 * i + 0.9064 * across * 0.5 * j] as const);
/** A low edge round a roof. */
function rim(to: Works, p: readonly Spot2[], y: number, c: RGB = BROWN): void { const q = outward(p); q.forEach((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); to.stone.box((a[0] + b[0]) / 2, y - 0.5, (a[1] + b[1]) / 2, (b[0] - a[0]) / l, (b[1] - a[1]) / l, 0.5, 1.1, l + 0.3, c); }); }

// ---------- Posthuset ----------
/** Posthuset is two slabs side by side, the one towards the tracks a little higher, with glass at their ends, on a low base. */
export const POST_BASE = ring('1448.5,777.7 1434.6,771.1 1436.3,767.6 1447,745.6 1448.2,743.1 1472.9,755.2 1471.2,758.7 1476.4,761.2 1478.1,757.5 1502.9,769.3 1500.9,773.5 1506.8,776.3 1495.4,800.1');
export const POST_WEST = ring('1448.2,743.1 1472.9,755.2 1462.5,777 1458.6,780.4 1435.8,769.6'), POST_EAST = ring('1476.2,760.8 1502.2,773.2 1491.5,796.3 1462.9,782.6 1465.6,777');
export const POST_TOP = [101.5, 110.5] as const;
export function posthuset(fronts: Mesher, to: Works): void {
  walls(fronts, POST_BASE, 2, 9.4, 'shops', rgb('#8d7a70'), 2); lid(to.stone, POST_BASE, 9.4, TOP);
  for (const [p, top] of [[POST_WEST, POST_TOP[0]], [POST_EAST, POST_TOP[1]]] as const) {
    const q = outward(p);
    q.forEach((a, i) => { // ribs, with a strip of glass at every corner
      const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = (k: number): Spot2 => [a[0] + ((b[0] - a[0]) * k) / l, a[1] + ((b[1] - a[1]) * k) / l];
      if (l < 12) { wall(fronts, a, b, 9, top, 'blue', undefined, 9); return; }
      wall(fronts, a, m(2.4), 9, top, 'blue', undefined, 9); wall(fronts, m(2.4), m(l - 2.4), 9, top, 'rib', undefined, 9); wall(fronts, m(l - 2.4), b, 9, top, 'blue', undefined, 9);
    });
    lid(to.stone, p, top, TOP); rim(to, p, top + 0.8);
    walls(fronts, p.map(([x, z]) => { const c = centre(p); return [c[0] + (x - c[0]) * 0.6, c[1] + (z - c[1]) * 0.6] as const; }), top, top + 3.4, 'metal', rgb('#6a625c'));
    lid(to.stone, p.map(([x, z]) => { const c = centre(p); return [c[0] + (x - c[0]) * 0.6, c[1] + (z - c[1]) * 0.6] as const; }), top + 3.4, TOP);
  }
  const [x, z] = centre(POST_EAST); to.steel.post(x, POST_TOP[1] + 3, z, 0.16, 12, GREY, 6);
}
const centre = (p: readonly Spot2[]): Spot2 => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

// ---------- the brown block ----------
/** The long dark house between Biskop Gunnerus' gate and track 1. Its edge reaches out over the platform. */
export const BLOCK = ring('1506.8,776.3 1495.4,800.1 1504.7,804.6 1633,865.4 1639,793.5 1516.6,755.8'), BLOCK_FOOT = ring('1506.8,776.3 1498.4,794 1507,798.4 1633.4,858.3 1639,793.5 1516.6,755.8'), BLOCK_UP = ring('1512,781 1506,794 1540,810 1552,784 1523,771'), BLOCK_TOP = 30.4;
export function block(fronts: Mesher, to: Works): void {
  walls(fronts, BLOCK_FOOT, 2, 9.2, 'shops', rgb('#7d6a61'), 2); lid(to.stone, BLOCK, 9.2, POST, true);
  walls(fronts, BLOCK, 9.2, BLOCK_TOP, 'band', undefined, 9.2); lid(to.stone, BLOCK, BLOCK_TOP, TOP); rim(to, BLOCK, BLOCK_TOP);
  walls(fronts, BLOCK_UP, BLOCK_TOP, BLOCK_TOP + 5, 'metal', rgb('#77665e')); lid(to.stone, BLOCK_UP, BLOCK_TOP + 5, TOP);
}

// ---------- Galleri Oslo ----------
/** Galleri Oslo, on both sides of Nylandsbrua: what is under the bridge is open. Its long roof is a vault of glass. */
export const GALLERI: readonly { ring: Spot2[]; top: number; spine?: readonly [Spot2, Spot2] }[] = [
  { ring: ring('1545.4,711.7 1547.6,703.6 1586.4,714.6 1589.5,704.5 1634,718.1 1641.4,720.3 1633.8,751.9 1593.2,739.9 1563.2,732.4 1540.5,727.2'), top: 20.5, spine: [[1552, 719], [1636, 743]] },
  { ring: ring('1509.7,718.1 1505.8,712.3 1519.4,704.1 1545.4,711.7 1540.5,727.2'), top: 12 },
  { ring: ring('1683.6,733.4 1721.9,745 1760.3,756.6 1799.1,768.3 1841.2,781 1834,814 1801.5,804.4 1785.3,799.5 1685.7,768.7 1674.6,765.4'), top: 22, spine: [[1686, 752], [1833, 798]] },
  { ring: ring('1841.2,781 1847.7,783 1859.5,744.8 1888.7,753.9 1874,803.8 1867.3,806.5 1866.2,810.2 1871.1,811.9 1861,834.2 1853.9,830.8 1846.9,822.7 1847.2,818.4 1834,814'), top: 25.5 },
];
export function galleri(fronts: Mesher, to: Works): void {
  for (const { ring: r, top, spine } of GALLERI) {
    walls(fronts, r, 2, top, 'shops', undefined, 2.4); lid(to.stone, r, top, ROOF); rim(to, r, top, RED);
    if (!spine) continue;
    const [a, b] = spine, l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, k = Math.round(l / 12);
    for (let j = 0; j < 6; j++) { const at = (p: number, q: number): Vec => { const u = (Math.PI * q) / 6, o = -Math.cos(u) * 5; return [a[0] + ((b[0] - a[0]) * p) / k + nx * o, top + Math.sin(u) * 4.2, a[1] + ((b[1] - a[1]) * p) / k + nz * o]; }; for (let i = 0; i < k; i++) to.steel.quad(at(i, j + 1), at(i, j), at(i + 1, j), at(i + 1, j + 1), (i + j) % 2 ? GLASS : rgb('#52667a')); }
    for (const p of [a, b]) for (let j = 0; j < 6; j++) { const at = (q: number): Vec => { const u = (Math.PI * q) / 6, o = -Math.cos(u) * 5; return [p[0] + nx * o, top + Math.sin(u) * 4.2, p[1] + nz * o]; }, m: Vec = [p[0], top, p[1]]; to.steel.quad(m, at(j), at(j + 1), at(j + 1), PALE); to.steel.quad(m, at(j + 1), at(j), at(j), PALE); }
  }
}

/** What the camera, the van and people bump into: outlines from the ground up to a height. */
export const MASSES: readonly { ring: readonly Spot2[]; y0: number; y1: number }[] = [
  ...STATION.slice(0, 1), { ring: SLAB, y0: 1, y1: 42 }, INSIDE, { ring: SOUTH, y0: UP, y1: SOUTH_TOP }, STATION[3], ...FINGERS.map(({ a, b, c, d }) => ({ ring: [a, b, c, d], y0: 1, y1: 8.5 })),
  { ring: POST_BASE, y0: 1, y1: 9.4 }, { ring: POST_WEST, y0: 9, y1: POST_TOP[0] }, { ring: POST_EAST, y0: 9, y1: POST_TOP[1] }, { ring: BLOCK_FOOT, y0: 1, y1: 9.2 }, { ring: BLOCK, y0: 9.2, y1: BLOCK_TOP }, ...GALLERI.map((g) => ({ ring: g.ring, y0: 1, y1: g.top })),
];
