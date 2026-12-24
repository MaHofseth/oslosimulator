import type { Spot } from '../gronland/kit';

/**
 * Vestre gravlund between Borgen and Majorstuen: what the area is laid out from. Outlines and places are OpenStreetMap's (ODbL, December
 * 2026), heights are Kartverket's laser survey (CC BY 4.0), and hedges, lawns and the way the rows run are read from aerial pictures.
 * No grave here is anybody's: the stones carry no names, and none is pointed out.
 */
export const OUTLINE: readonly Spot[] = [
  [-1329.2, -1558.3], [-1353.1, -1583], [-1392.9, -1620.3], [-1447.8, -1658.5], [-1457.3, -1663.3], [-1464.7, -1664.8], [-1534.1, -1694.8], [-1634.9, -1734], [-1702.1, -1759.4], [-1802.7, -1776],
  [-1846.8, -1751.6], [-1930, -1767.7], [-2046.2, -1512.9], [-1961, -1405.1], [-1946.7, -1382.8], [-1931.6, -1361.7], [-1910.5, -1332.2], [-1895.9, -1311.7], [-1887.1, -1299], [-1830, -1225.3],
  [-1798.3, -1212.6], [-1770.4, -1223.1], [-1753, -1228.8], [-1754.3, -1233.3], [-1658.8, -1263.3], [-1656, -1256.3], [-1648.6, -1259.1], [-1612.9, -1273.2], [-1598.8, -1282.7], [-1586.4, -1291.5],
  [-1588.9, -1294.8], [-1586.6, -1296.5], [-1587.7, -1299.6], [-1596, -1305.7], [-1594.3, -1311.3], [-1580, -1331.5], [-1577.7, -1347.9], [-1571.2, -1349.1], [-1562.6, -1343.1], [-1473.8, -1437.9],
  [-1440.8, -1481.8], [-1407.2, -1519.7],
];
/** Sides of the outline without a fence of its own, by the number of the corner they begin at: along the railway and by the stadium, where the map has one, and round the car park at the southern gate. */
export const UNFENCED: ReadonlySet<number> = new Set([2, 3, 4, 5, 6, 7, 8, 9, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37]);
export const MIDDLE = [-1690, -1500] as const, BOX = [-2050, -1780, -1325, -1208] as const;

/** The grid the oldest parts are laid out on: `U` points towards Majorstuen, `V` to the right of it, towards Frognerparken. */
export const U: Spot = [0.556, -0.831], V: Spot = [0.831, 0.556];
/** From a house's own spot, metres along U and V. */
export const from = ([x, z]: Spot, u: number, v: number): Spot => [x + u * U[0] + v * V[0], z + u * U[1] + v * V[1]];

/** The houses, each by a spot inside it from which it is measured. */
export const CHAPEL: Spot = [-1736, -1459], TOWER: Spot = [-1697, -1465], OLD: Spot = [-1748, -1720], NEW: Spot = [-1736, -1742], HALL: Spot = [-1727, -1707], KIOSKS: readonly Spot[] = [[-1753, -1761], [-1710, -1733]];
export const OWN: readonly Spot[] = [CHAPEL, TOWER, OLD, NEW, HALL, ...KIOSKS];
/** Their outlines in metres along U and V, for walls and for keeping stones away. */
export const PLANS: readonly { at: Spot; p: readonly Spot[]; high: number }[] = [
  { at: CHAPEL, high: 9, p: [[-20.1, -7.5], [-5.3, -7.5], [-5.3, -10.5], [-2.4, -10.5], [-2.4, -13.2], [3.6, -13.2], [3.6, -10.4], [6.4, -10.4], [6.4, -7.2], [15.4, -7.2], [15.4, 3.3], [10.1, 3.3], [10.1, 6], [6.4, 6], [6.4, 9.6], [3.3, 9.6], [3.3, 11.2], [-2.4, 11.2], [-2.4, 9.6], [-5.3, 9.6], [-5.3, 5.8], [-8.9, 5.8], [-8.9, 3.2], [-20.1, 3.2]] },
  { at: TOWER, high: 9, p: [[-2.1, -2.1], [2.1, -2.1], [2.1, 2.1], [-2.1, 2.1]] },
  { at: OLD, high: 9, p: [[-8.6, -3.6], [-6, -3.6], [-5.2, -5.2], [-2.6, -7], [-2.6, -11.6], [2.6, -11.6], [2.6, -6.8], [6, -5], [9, -4], [13.6, -4], [13.6, 5.4], [6, 5.4], [2.6, 6.8], [2.6, 10.6], [-2.6, 10.6], [-2.6, 7], [-5.4, 4.6], [-6.4, 2.2], [-8.6, 2.2]] },
  { at: NEW, high: 14, p: [[-11.4, -13], [11.7, -13], [11.7, -9], [15.2, -9], [15.2, 12.4], [-11.4, 12.4]] },
  { at: HALL, high: 6.5, p: [[-8.4, -2.6], [-6, -4.8], [21.1, -4.8], [21.1, 5.4], [-6, 5.4], [-8.4, 3.2]] },
  ...KIOSKS.map((at) => ({ at, high: 3.6, p: [[-4.4, -3.2], [4.4, -3.2], [4.4, 3.2], [-4.4, 3.2]] as Spot[] })),
];

/**
 * Parts where the graves lie otherwise than in the rest: small stones close together where urns are buried, rows that run the other way, stones here and
 * there among the trees of Volvathaugen, and none at all on lawns, by the houses and in the yard of the gardeners. The first that fits counts.
 */
export type Lay = 'none' | 'urn' | 'across' | 'loose';
const ring = ([x, z]: Spot, r: number, s = r): Spot[] => Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return from([x, z], Math.cos(a) * r, Math.sin(a) * s); });
export const PARTS: readonly { lay: Lay; p: readonly Spot[] }[] = [
  { lay: 'none', p: [from(CHAPEL, -24, -17), from(CHAPEL, 19, -17), from(CHAPEL, 19, 46), from(CHAPEL, -24, 46)] },
  { lay: 'none', p: ring(TOWER, 6) },
  { lay: 'none', p: [[-1800, -1775], [-1779, -1712], [-1755, -1694], [-1712, -1682], [-1690, -1700], [-1680, -1752], [-1702, -1759.4]] }, // round the crematorium and its chapels
  { lay: 'none', p: ring([-1958, -1643], 17, 15) }, // the memorial for children
  { lay: 'none', p: [[-2046, -1513], [-2012, -1588], [-1996, -1580], [-1984, -1520], [-1988, -1500], [-1975, -1462], [-1958, -1412], [-1897, -1330], [-1884, -1296], [-1900, -1310]] }, // the bank along Monolitveien
  { lay: 'none', p: [[-1885, -1300], [-1884, -1330], [-1848, -1386], [-1822, -1428], [-1775, -1433], [-1750, -1420], [-1738, -1388], [-1758, -1358], [-1800, -1375], [-1845, -1300]] }, // the office, the car park and the yard
  { lay: 'none', p: ring([-1717, -1364], 17) },
  { lay: 'none', p: ring([-1768, -1559], 21, 24) }, // the war graves of the Commonwealth
  { lay: 'none', p: [[-1329, -1558], [-1374, -1601], [-1412, -1576], [-1408, -1520]] }, // the gate towards Majorstuen, with the memorials
  { lay: 'none', p: [[-1562, -1343], [-1586, -1353], [-1566, -1400], [-1534, -1428], [-1486, -1425]] }, // the lawn at the southern gate
  { lay: 'none', p: ring([-1556, -1672], 13) },
  { lay: 'none', p: [[-1846.8, -1751.6], [-1802, -1776], [-1795, -1735], [-1850, -1735]] },
  { lay: 'urn', p: [[-1930, -1767], [-1858, -1752], [-1852, -1690], [-1885, -1652], [-1962, -1680]] },
  { lay: 'urn', p: [[-1737, -1652], [-1707, -1640], [-1695, -1595], [-1757, -1622]] },
  { lay: 'urn', p: [[-1960, -1505], [-1862, -1470], [-1852, -1410], [-1935, -1390], [-1965, -1440]] },
  { lay: 'across', p: [[-1770, -1345], [-1735, -1315], [-1748, -1292], [-1700, -1262], [-1754, -1233], [-1798, -1213], [-1830, -1226], [-1860, -1290]] },
  { lay: 'loose', p: [[-1407, -1520], [-1440, -1482], [-1475, -1530], [-1510, -1600], [-1500, -1680], [-1448, -1658], [-1393, -1620], [-1374, -1600]] }, // Volvathaugen
];

/** Clipped hedges between the sections, as the aerial pictures show them: from one point to the next, `h` high and `w` wide. Those of thuja along the railway are the map's own. */
export const HEDGES: readonly { p: readonly Spot[]; h: number; w: number }[] = ([
    [[-1768, -1328], [-1750, -1316]], [[-1763, -1322], [-1771, -1309]], [[-1734, -1326], [-1732, -1317]], [[-1735, -1315], [-1747, -1295]], [[-1774, -1306], [-1790, -1282]], [[-1668, -1322], [-1645, -1304]],
    [[-1660.4, -1339.4], [-1634, -1322.4]], [[-1888, -1412], [-1852, -1384]], [[-1916, -1378], [-1877, -1348]], [[-1864, -1445], [-1852, -1463]], [[-1893, -1466], [-1872, -1452]], [[-1969, -1488], [-1949, -1472]],
    [[-1492, -1452], [-1478, -1474]], [[-1486, -1449], [-1472, -1470]], [[-1757, -1622], [-1741, -1626]], [[-1735, -1604], [-1720, -1608]], [[-1733, -1632], [-1719, -1636]],
  ] as Spot[][]).map((p) => ({ p, h: 1.1, w: 1.3 }));

/** Gateways: the middle between two posts of granite, the way through, and how wide it is. */
export const GATES: readonly { at: Spot; way: Spot; wide: number }[] = [
  { at: [-1345.6, -1575.2], way: [-0.72, 0.69], wide: 5 }, { at: [-1894.2, -1309.2], way: [0.82, -0.57], wide: 6 }, { at: [-1497.3, -1412.8], way: [-0.73, -0.68], wide: 4 }, { at: [-1531.3, -1376.5], way: [-0.73, -0.68], wide: 4 },
];

/** The war graves of the Commonwealth: three corners of a lawn, and the tall cross at the foot of the rows. */
export const LAWN: readonly Spot[] = [[-1770.2, -1582], [-1761.1, -1538.4], [-1788.4, -1556.4]], CROSS: Spot = [-1781, -1558];
/** The two beds of white stones by the gate towards Majorstuen, and the figure beside them. */
export const WHITE: readonly Spot[] = [[-1355.9, -1583.7], [-1365.6, -1580.8], [-1371.4, -1569.9], [-1370.5, -1566.3], [-1367.2, -1563.6], [-1351.3, -1574.9]], FIGURE: Spot = [-1363, -1580];
/** Memorials for the fallen by the same gate, and one in the middle of the cemetery: plain stones, their shapes mostly guessed. */
export const MEMORIALS: readonly { at: Spot; kind: 'obelisk' | 'slab' | 'pillar' }[] = [
  { at: [-1406, -1559], kind: 'obelisk' }, { at: [-1388, -1576], kind: 'slab' }, { at: [-1399, -1547], kind: 'pillar' }, { at: [-1356, -1556], kind: 'slab' }, { at: [-1362, -1548], kind: 'slab' }, { at: [-1382, -1541], kind: 'pillar' }, { at: [-1758, -1563], kind: 'pillar' },
];
/** The oval of gravel at the memorial for children, and the small round pool on the lawn south of the yard. */
export const OVAL = { at: [-1958, -1643] as Spot, r: 13, s: 11.5 }, POOL = { at: [-1717, -1364] as Spot, r: 5.4 };
