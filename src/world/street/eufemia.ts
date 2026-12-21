/**
 * Dronning Eufemias gate, from Oslo S to Bispelokket: the rails lie in grass between the two halves of the street, with a low clipped
 * hedge along each side of them and tall narrow trees standing in it, as in photographs of 2020 and 2022. Hedges and trees stop short of
 * every crossing, and there is paving instead round the stop at Bjørvika. Worked out from the tracks and the streets of the map (December
 * 2026): the lawns reach to the kerbs, and the trees are those the map has 3 m beside the tracks.
 */

/** The middle of each lawn, three numbers a point: x, z and half the width, to the stone rim of the kerb. */
export const RESERVE: readonly (readonly number[])[] = [
  [1287, 1001.1, 5.8, 1294.2, 1004.6, 5.7, 1301.4, 1008.1, 5.4, 1308.6, 1011.6, 5.6, 1315.8, 1015.1, 5.6, 1323, 1018.6, 5.6, 1330.2, 1022.1, 5.6, 1335.6, 1024.7, 5.5],
  [1343.7, 1028.6, 5.5, 1350.9, 1032.1, 5.5, 1358.1, 1035.6, 5.6, 1365.3, 1039.1, 5.6, 1372.5, 1042.6, 5.6, 1379.7, 1046.1, 5.7, 1386.9, 1049.5, 5.7, 1394.1, 1053, 5.7, 1401.3, 1056.5, 5.8, 1412.1, 1061.7, 6],
  [1444.5, 1077.5, 6, 1451.7, 1080.9, 6, 1458.9, 1084.4, 5.9, 1466.1, 1087.9, 5.8, 1473.3, 1091.4, 5.7, 1480.5, 1094.9, 5.7, 1487.7, 1098.4, 5.7, 1494.9, 1101.9, 5.7, 1502.1, 1105.4, 5.7, 1509.3, 1108.8, 5.8, 1516.5, 1112.3, 5.7, 1523.7, 1115.8, 5.7, 1531.8, 1119.7, 5.7],
  [1683.8, 1193.4, 5.7, 1691, 1196.9, 5.7, 1698.1, 1200.4, 5.8, 1705.4, 1203.9, 5.9, 1712.6, 1207.3, 5.8, 1719.8, 1210.8, 5.8, 1727, 1214.4, 5.9, 1734.2, 1217.8, 5.9, 1740.5, 1220.9, 5.9],
  [1767.5, 1233.9, 5.7, 1774.7, 1237.4, 5.7, 1781.9, 1240.9, 5.7, 1789.1, 1244.4, 5.7, 1796.3, 1247.9, 5.8, 1803.5, 1251.4, 5.8, 1810.7, 1254.9, 5.8],
  [1837.7, 1267.9, 5.6, 1844.9, 1271.4, 5.6, 1852.1, 1274.9, 5.5, 1859.3, 1278.4, 5.2, 1866.5, 1281.9, 5, 1873.7, 1285.4, 5.7, 1882.7, 1289.7, 5.7],
];
/** The trees in the hedges, x and z: the map's own, which the chunks leave out here. */
export const COLUMNS: readonly number[] = [
  1290.9,1008.6,1294.9,999.9,1296.7,1011.3,1300.5,1002.5,1307.9,1016.8,1311.9,1008,1313.5,1019.6,1317.6,1010.7,1358.5,1040.8,1362.4,1032.3,1364.3,1043.7,1368.4,1035.4,
  1370,1046.7,1374.5,1038.3,1376.7,1049.6,1380.2,1040.9,1382.5,1052.5,1386.3,1044,1388.5,1055.3,1392.6,1046.8,1394.6,1058.3,1398.3,1049.7,1400.6,1061.5,1404.5,1053,
  1406.9,1064.7,1410.5,1055.8,1446.1,1083.3,1449.9,1074.8,1453.4,1086.9,1457.6,1078.5,1460.7,1090.5,1464.5,1081.9,1467.7,1093.9,1471.8,1085.4,1475.3,1097.6,1479,1088.9,
  1482.5,1101,1486.9,1092.8,1490.3,1104.8,1494,1096.4,1497.5,1108.5,1501.4,1099.7,1504.8,1112,1508.6,1103.2,1512,1115.4,1516.2,1106.8,1519.5,1119.2,1523.8,1110.5,
  1526.5,1122.6,1530.8,1114.1,1701.6,1207.3,1704.5,1198.4,1707.6,1210.4,1711.9,1201.8,1714.6,1213.8,1718.5,1205.2,1721.6,1217.1,1725.8,1208.6,1728.4,1220.3,1732.6,1212,
  1735.3,1223.7,1739.4,1215.3,1768.4,1239.5,1772.2,1231.1,1775.8,1243.2,1779.8,1234.8,1782.9,1246.6,1787,1238.4,1790.6,1250.6,1794.2,1241.9,1797.7,1254.1,1801.5,1245.3,
  1805.1,1257.4,1809.3,1249.2,1838.5,1273.8,1842.2,1265.2,1846.5,1277.6,1850.1,1269,1854.6,1281.4,1858.3,1272.8,1862.2,1285.1,1865.8,1276.5,1870,1288.9,1874.1,1280.4,
  1878.1,1292.7,1881.7,1284.1,
];

/** The hedges stand from about 2.2 m beside the middle of each track, which is 1.7 m off the middle of the lawn, to short of the kerb. */
const INNER = 1.7 + 2.2, HIGH = 1.05, END = 1;
const BOX = [1280, 990, 1890, 1300] as const;

/** Whether a place is in one of these lawns, where the chunks plant no trees of their own. */
export function reserved(x: number, z: number): boolean {
  if (x < BOX[0] || z < BOX[1] || x > BOX[2] || z > BOX[3]) return false;
  return RESERVE.some((l) => {
    for (let i = 3; i < l.length; i += 3) {
      const ux = l[i] - l[i - 3], uz = l[i + 1] - l[i - 2], n = ux * ux + uz * uz || 1, t = ((x - l[i - 3]) * ux + (z - l[i - 2]) * uz) / n;
      if (t >= 0 && t <= 1 && Math.hypot(l[i - 3] + ux * t - x, l[i - 2] + uz * t - z) < l[i + 2]) return true;
    }
    return false;
  });
}

/** The hedges along both sides of the tracks that touch a square of the map, as for `hedges` in src/map.ts: their middle lines and height. */
export function verges(x0: number, z0: number, size: number): { p: number[]; h: number }[] {
  if (x0 > BOX[2] + 10 || z0 > BOX[3] + 10 || x0 + size < BOX[0] - 10 || z0 + size < BOX[1] - 10) return [];
  return RESERVE.flatMap((l) => {
    const n = l.length / 3;
    return [1, -1].map((s) => {
      const p: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, dx = l[b] - l[a], dz = l[b + 1] - l[a + 1], d = Math.hypot(dx, dz) || 1, o = s * Math.max(INNER + 0.3, Math.min(INNER + 0.5, l[i * 3 + 2] - 1.25));
        // A metre clear of the crossing at either end.
        const pull = i === 0 ? END : i === n - 1 ? -END : 0, x = l[i * 3] + (dx / d) * pull, z = l[i * 3 + 1] + (dz / d) * pull;
        p.push(x - (dz / d) * o, z + (dx / d) * o);
      }
      return { p, h: HIGH };
    });
  }).filter(({ p }) => { const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1); return Math.max(...xs) > x0 - 5 && Math.min(...xs) < x0 + size + 5 && Math.max(...zs) > z0 - 5 && Math.min(...zs) < z0 + size + 5; });
}
