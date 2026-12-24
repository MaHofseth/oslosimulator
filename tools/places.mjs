// Places that are on the map besides the strip along the tracks: wide streets that would otherwise end in nothing where the player
// can see it. Streets, houses, trees and heights all read this one list. Add a row, then: node tools/fetch.mjs osm, elevation, and build.
// `p` follows the street in map metres; the town is there for `reach` metres to each side of it. `walls` are the colours of the blocks
// of flats that stand by it, by least height, where OpenStreetMap knows none.
export const PLACES = [
  // Kirkeveien from Majorstuen to the trams at Ullevål sykehus, with its side streets, and on as Ring 2 to Torshov.
  { name: 'Kirkeveien', reach: 170, p: [[-648, -1187], [-261, -1489], [72, -1814], [234, -1933]],
    walls: [
      { over: 25, of: ['#e9e3d3', '#ddd8cb', '#e6dcc2'] }, // the nine slabs of Marienlyst, 1934 to 1936
      { over: 9, of: ['#d2ab6c', '#c9a27c', '#b37a60', '#dcc08a', '#96594a', '#cdb48c', '#c79a7a'] }, // rendered blocks of the 1910s to 30s, with dark red brick among them
    ] },
  { name: 'Kirkeveien and Marcus Thranes gate', reach: 90, p: [[470, -1931], [721, -1877], [1083, -1828], [1334, -1708], [1625, -1657], [1769, -1563]] },
  { name: 'Christian Michelsens gate', reach: 80, p: [[2228, -1270], [2635, -894]] },
  { name: 'Mailundveien', reach: 60, p: [[2486, -1390], [2434, -1381], [2399, -1364]] },
  // The other wide streets out of Majorstuen.
  { name: 'Sørkedalsveien', reach: 90, p: [[-925, -1365], [-1252, -1498], [-1369, -1620]] },
  { name: 'Slemdalsveien', reach: 90, p: [[-745, -1344], [-1010, -1683], [-1030, -1946], [-1132, -2008]] },
  { name: 'Blindernveien', reach: 70, p: [[-70, -1859], [-269, -2049], [-481, -2292]] },
  // Between the trams at Adamstuen and those in the centre and on Grünerløkka.
  { name: 'Ullevålsveien', reach: 80, p: [[618, -997], [589, -798], [659, -709], [679, -563], [792, -278], [867, -143], [921, 225]] },
  { name: 'Colletts gate', reach: 70, p: [[618, -997], [360, -858]] },
  { name: 'Waldemar Thranes gate', reach: 70, p: [[1430, -1083], [1211, -1081], [708, -598], [560, -463]] },
  { name: 'Hausmanns gate', reach: 60, p: [[1400, 11], [1323, -77], [1132, -121]] },
  { name: 'Jens Bjelkes gate', reach: 60, p: [[2227, 242], [2380, 435]] },
  // East.
  { name: 'Finnmarkgata', reach: 70, p: [[2625, -87], [2633, 12], [2725, 350], [2741, 578]] },
  { name: 'Grenseveien', reach: 70, p: [[3031, -701], [3179, -675], [3406, -674], [3512, -634], [3622, -516]] },
  { name: 'Trondheimsveien', reach: 80, p: [[3562, -2359], [4236, -2597]] },
  // South.
  { name: 'Lambertseterveien', reach: 60, p: [[3953, 5238], [4020, 5208], [4087, 5127], [4270, 5231]] },
  { name: 'Nordstrandveien', reach: 60, p: [[4219, 6441], [4551, 6488]] },
  // North.
  { name: 'Viggo Hansteens vei', reach: 80, p: [[-813, -3049], [-1005, -3116], [-1125, -3115], [-1223, -3060]] },
  { name: 'Torgny Segerstedts vei', reach: 80, p: [[-132, -3297], [281, -3525]] },
  // West.
  { name: 'Drammensveien', reach: 70, p: [[-2861, -347], [-2930, -318]] },
  { name: 'E18 along Frognerkilen', reach: 60, p: [[-2280, 56], [-2200, 40], [-2140, 44], [-2098, 85], [-2050, 168], [-2010, 220], [-1945, 277], [-1850, 310], [-1760, 334], [-1692, 376], [-1640, 428], [-1590, 490], [-1435, 697], [-1363, 776], [-1285, 828], [-1190, 870], [-1097, 895]] },
  { name: 'Ullernchausséen', reach: 70, p: [[-4674, -599], [-4464, -751]] },
  { name: 'Vækerøveien', reach: 70, p: [[-4674, -599], [-4768, -736], [-4907, -878], [-4946, -935], [-4971, -984]] },
  { name: 'Bærumsveien', reach: 70, p: [[-5186, -911], [-5122, -947], [-5047, -952], [-4957, -937]] },
];

/**
 * Streets beyond the reach of the tracks and of PLACES that are drawn all the same, by OpenStreetMap way. Only the streets: a row in
 * PLACES brings houses and measured ground along, too, and moves the rock of Akershus. These end E18 where it meets the quays.
 */
export const LINKS = new Set([
  724612830, 1111817927, 1111817936, 1111817941, 1111817942, 1111817932, 1111817933, 1111817934, 1111817935, 182680452, 1111817924, // Langkaigata and the triangle at its end
  191051660, 471953135, 471953137, 175442331, 1111817925, 724675104, 724675105, 182680453, // Myntgata, Grev Wedels plass, Danskerampa, Langkaia
  724675116, 724675115, 724675114, 724675113, // Vippetangkaia
]);

/** Parts of town that are on the map all over, by outline (corners in map metres). */
export const AREAS = [
  // Oslo inside Ring 2: Frogner plass, Majorstuen, Ullevål sykehus, Sagene, Torshov, Carl Berners plass, Galgeberg, Gamlebyen and the fjord.
  { name: 'Inside Ring 2', p: [[-1295, -440], [-1130, -670], [-648, -1187], [-261, -1489], [72, -1814], [234, -1933], [721, -1877], [1083, -1828], [1334, -1708], [1769, -1563], [2228, -1270], [2635, -894],
    [2650, -87], [2741, 578], [2640, 1010], [2280, 1450], [2030, 1390], [1500, 1100], [760, 950], [100, 800], [-470, 600], [-925, 636], [-1422, 475]] },
  // Frognerparken with Frognerbadet and Frogner stadion, and Vestre gravlund up to the metro at Borgen.
  { name: 'Frognerparken and Vestre gravlund', p: [[-1130, -700], [-1280, -500], [-1440, -530], [-1600, -560], [-1690, -640], [-1690, -960], [-1850, -1020], [-1850, -1180], [-1990, -1500], [-1920, -1740], [-1700, -1740], [-1340, -1550], [-1180, -1290], [-1000, -960]] },
];
const ROWS = 160, WIDE = 150; // metres between the lines an area is covered with, and to each side of each of them

/** An area as lines from west to east, close enough to leave nothing out. They are read like streets in the list, but say `all`. */
export const rows = (areas = AREAS) => areas.flatMap(({ name, p }) => {
  const zs = p.map((q) => q[1]), out = [], half = ROWS / 2;
  for (let z = Math.round(Math.min(...zs) / ROWS) * ROWS; z <= Math.max(...zs) + half; z += ROWS) {
    const xs = p.flatMap(([x, y], i) => { // from the westernmost to the easternmost place in the band that this line is the middle of
      const [a, b] = p[(i || p.length) - 1];
      return [...(Math.abs(y - z) <= half ? [x] : []), ...[z - half, z + half].flatMap((e) => ((b > e) === (y > e) ? [] : [a + ((x - a) * (e - b)) / (y - b)]))];
    });
    if (xs.length) out.push({ name, reach: WIDE, p: [[Math.round(Math.min(...xs)), z], [Math.round(Math.max(...xs)), z]], all: 1 });
  }
  return out;
});

/** Points at most `gap` metres apart along every one of them. */
export function along(gap, places = [...PLACES, ...rows()]) {
  return places.flatMap(({ reach, p, all }) => p.flatMap(([x, z], i) => {
    if (!i) return [{ x, z, reach, all }];
    const [a, b] = p[i - 1], n = Math.ceil(Math.hypot(x - a, z - b) / gap);
    return Array.from({ length: n }, (_, k) => ({ x: a + ((x - a) * (k + 1)) / n, z: b + ((z - b) * (k + 1)) / n, reach, all }));
  }));
}

/** The colour of a block of flats that stands by one of the streets that have colours. */
export function wallColour(outer, h) {
  for (const place of PLACES) if (place.walls) {
    const list = place.walls.find((w) => h >= w.over)?.of;
    if (list && along(15, [place]).some((s) => outer.some(([x, z]) => Math.hypot(x - s.x, z - s.z) < 45))) return list[Math.abs(Math.round(outer[0][0] * 3 + outer[0][1] * 5)) % list.length];
  }
}
