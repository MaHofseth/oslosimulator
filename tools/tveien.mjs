// Trondheimsveien from Nybrua to Sinsen, along line 17. OpenStreetMap knows the outlines of the houses and mostly the number of floors, but not
// their colours, roofs or fronts. tools/tveien.json has what is measured for every house within 170 m of the tracks, from Kartverket's models of
// the ground and of all that stands on it (December 2026): eaves and rise of the roof in tenths of a metre, the kind of front that goes with its
// age and use, and the bearing from the house to the line. Then the trees along it, which the map
// has only part of: place and height, and the place alone of those beside the pavements.
import { readFileSync } from 'node:fs';
import { plant } from './survey.mjs';

const { houses, trees, beside } = JSON.parse(readFileSync(new URL('tveien.json', import.meta.url), 'utf8'));

// As seen from the street: wall, kind of front (src/world/houses/fronts.ts), colour of the ground floor with shops (a - before it: with windows
// instead), colour of the roof, and balconies towards the line. A dot is what the map or the measuring says.
const TILE = '#7d4637', SLATE = '#4a4c50', DARK = '#3a3b3e', CREAM = '#d8cfbb', HAUFF = '#714538', FUNKIS = '#7b4c3b';
const SEEN = {
  // Schous bryggeri, red and brown brick behind piers and round heads, built from 1873 to 1925.
  105872973: ['#8d4a39', 3, , SLATE], 105873007: ['#9c5240', 3, , SLATE], 105872944: ['#7f4234', 3, , SLATE], 105872993: ['#a0563f', 3, , SLATE], 105872953: ['#934c3a', 3, , SLATE], 105873002: ['#a45a44', 3, , '#9a4a35'], 105873010: ['#c4b9a5', 6, , DARK], 105872943: ['#8d4a39', 3, , SLATE], 105872947: ['#8d4a39', 3, , SLATE],
  // Heimdalsgata to Jens Bjelkes gate: the last apartment houses on the way out of the old town.
  108547623: ['#b9685c', 4, '#8f5950', SLATE], 108547637: ['#8ea0a8', 4, '#6f7d84', SLATE], 108547631: ['#c9c7c0', 4, '#8e8c86', SLATE], 108547627: ['#b98f6c', 4, , SLATE], 1031362147: ['#c7b48f', 4, , SLATE],
  113871985: ['#cdbd84', 4, '#6e5a44', SLATE], 113871979: ['#b07a5a', 4, '#85604c', SLATE], 113871992: ['#a34a3c', 4, '#8c4236', SLATE], 113872386: ['#8fa08e', 4, '#6f7a6e', SLATE], 113872381: ['#9fae9c', 4, '#76806f', SLATE], 113872377: ['#dccfb2', 4, '#a1957c', SLATE],
  113871963: ['#c6ab7e', 4, '#8d7a5c', TILE], 113871968: ['#d9b95e', 1, '#8f8468', DARK], 113871981: ['#8a5341', 4, '#d5d0c4', SLATE], 113871970: ['#d2c4a2', 4, '#948a73', SLATE], 113871964: ['#a8654f', 4, '#80564a', SLATE], 113871983: ['#cdb384', 4, '#8b7d62', SLATE],
  113875838: ['#e0d5ba', 4, '#9d937f', SLATE], 113875859: ['#b7805f', 4, '#856552', SLATE], 113875849: ['#e9e6dd', 4, '#a8a49a', SLATE], 113879930: ['#e2cd8c', 4, '#9c8b62', SLATE], 113879936: ['#c69a72', 4, '#8a6f58', SLATE], 113879932: ['#d8cba9', 4, '#968c75', SLATE],
  113879943: ['#dcc58f', 4, '#998a66', SLATE], 113879944: ['#b98873', 4, '#85675a', SLATE], 113869486: ['#8f4d3d', 4, , SLATE],
  // Round Lakkegata skole and the fork at Sofienberggata.
  113879520: ['#9a513f', 6, '#b9b2a6', DARK], 113879514: ['#dcb652', 4, '#a58a45', SLATE], 113879515: ['#d4c6a4', 4, , SLATE], 113869435: ['#5d5853', 6, '-#57504b', DARK], 113869431: ['#625a55', 6, '-#8e3b30', DARK], 113869433: ['#8c5a49', 6, , DARK],
  113869500: ['#94493a', 2, '-#c9c2b6', DARK], 113869402: ['#b9776a', 4, '#80594f', SLATE], 113869503: ['#d3c7a9', 4, '#948a74', SLATE], 113879528: ['#e6dab6', 4, '#6b4a38', SLATE], 113879505: ['#a09683', 0, , DARK],
  // Sofienberg skole, now an adult education centre, and the houses opposite.
  113734264: ['#c6cbb9', 4, '-#8d9086', SLATE], 113734302: ['#c6cbb9', 4, '-#8d9086', SLATE], 113734253: ['#c6cbb9', 4, '-#8d9086', SLATE], 113734300: ['#c6cbb9', 4, '-#8d9086', SLATE], 113734305: ['#cfc9b0', 4, , SLATE],
  113734259: ['#cf9a6f', 4, '#8e705a', SLATE], 113734262: ['#b56a5a', 4, '#825349', SLATE], 113734251: ['#dccb98', 4, '#99906f', SLATE], 113734270: ['#b98d73', 4, '#836a5c', SLATE], 113734274: ['#d0c09b', 4, , SLATE], 113734278: ['#c0a07c', 4, , SLATE],
  // Sofienberg: brick of the 1930s all the way to Carl Berners plass. Tøyenhus and Engelsborg to the east were built as one.
  1031362450: ['#cf9f45', 2, '#8d8577', DARK], 113734291: ['#6a4b3e', 2, '#8c8274', DARK], 1031362569: ['#6a4b3e', 2, '#8c8274', DARK], 113734268: ['#63473b', 2, '#8c8274', DARK], 113734276: ['#a08a6c', 2, , DARK], 113734306: ['#8a5544', 1, , TILE], 110577612: ['#b3afa6', 0, , DARK],
  110577577: [HAUFF, 1, '-#b08a7a', TILE, '4,#ebe7dd'], 110577582: [HAUFF, 1, '-#b08a7a', TILE, '4,#ebe7dd'], 110577621: [HAUFF, 1, '#b08a7a', TILE, '4,#ebe7dd'], 1031362533: [HAUFF, 1, '#b08a7a', TILE, '4,#ebe7dd'], 110577640: [HAUFF, 1, '-#b08a7a', TILE], 110577625: [HAUFF, 1, '-#b08a7a', TILE], 110577646: [HAUFF, 1, '-#b08a7a', TILE],
  113734294: ['#8d5a47', 1, '#c4b79c', TILE, '4,#ddd6c6'], 113734257: ['#7c4b3b', 1, '#bcae94', TILE], 113734261: ['#c3a98a', 4, '#8a7a67', SLATE], 113734284: ['#b4705c', 4, '#835a4e', SLATE], 113734297: ['#d5c7a6', 4, '#938a76', SLATE], 113734255: ['#d2b083', 1, '#948268', TILE], 721239436: ['#dccfae', 4, '#989079', SLATE], 113734252: ['#c8b27c', 5, , TILE],
  110577648: ['#bfb49c', 2, '#77736b', DARK], 721239435: ['#b3aa97', 2, , DARK],
  // Carl Berners plass: ochre and yellow plaster to the south, brick to the north and east, and the new houses round the old workshop.
  721239483: ['#c8973f', 1, '#8d7c5e', DARK, '3,#d9d2c0'], 103865888: ['#c9ab74', 1, , TILE], 103865883: ['#cdb184', 1, '#8f826b', TILE], 110566495: ['#dab64f', 1, '#8f8262', TILE], 110566516: ['#dab64f', 1, '#8f8262', TILE], 110566500: ['#d9bd72', 1, , TILE], 103872964: ['#d9bd72', 1, '#8f8262', TILE], 110566515: ['#d9bd72', 1, , TILE],
  110566480: ['#a77d5c', 1, , TILE], 110566506: ['#c7a56d', 1, , TILE], 103865870: ['#684b3f', 1, '#b5aa98', DARK, '3,#9fada0'], 1031361940: ['#6b4739', 1, '-#a58f7c', TILE], 103865864: ['#6b4739', 1, , TILE],
  1031362613: ['#7d4736', 1, '#c7b898', TILE, '3,#d9c894'], 1031362612: ['#7d4736', 1, '#c7b898', TILE, '3,#d9c894'], 1031362587: ['#7d4736', 1, '#c7b898', TILE], 1031362627: ['#7d4736', 1, '#c7b898', TILE], 103867918: ['#7d4736', 1, '#c7b898', TILE],
  1031361967: ['#cbc8c1', 6, '#57585a', DARK, '4,#8d9092'], 1031361965: ['#cbc8c1', 6, '-#8f8d88', DARK], 1031361964: ['#bdb9b1', 6, '#57585a', DARK, '4,#8d9092'], 1031361963: ['#cbc8c1', 6, '#57585a', DARK], 1031361966: ['#bdb9b1', 6, '-#8f8d88', DARK], 103865886: ['#97503e', 3, , SLATE],
  13803839: ['#dfbcb0', 1, '-#7d3b36', TILE], 1031362293: ['#dfbcb0', 1, '-#7d3b36', TILE], 103865880: ['#a89f92', 6, '#66645f', DARK], 1241031549: ['#8c8a86', 0, , DARK], 110563167: ['#a5614b', 2, , DARK],
  // Rosenhoff: workshops and factories of the 1930s, and what is left of the houses that stood there before them.
  110560285: ['#7b4938', 2, '#b8ab96', DARK], 110560307: ['#80503f', 2, '#9c9080', DARK], 110560290: ['#7a4b3b', 2, '#8d8274', DARK], 110560339: ['#97503e', 3, , SLATE], 110560282: ['#cf8f7c', 1, '#95423a', TILE], 110566492: ['#e6d9b4', 5, , DARK], 110566490: ['#d9c69a', 5, , DARK], 110566511: ['#c9a25e', 5, , TILE], 110560317: ['#e4e0d6', 6, , DARK], 1031362277: ['#97503e', 0, , SLATE],
  // Sinsenbyen: brown and red brick on both sides, light balconies, and shops under awnings.
  110560284: [FUNKIS, 1, CREAM, TILE], 110560340: [FUNKIS, 1, , TILE], 110560274: ['#75473a', 1, CREAM, TILE, '4,#d9d2c0'], 110560279: [FUNKIS, 1, CREAM, TILE, '4,#d9d2c0'], 110560278: ['#75473a', 1, CREAM, TILE, '4,#d9d2c0'], 110560305: ['#7c4a38', 1, , TILE], 110560309: ['#7c4a38', 1, , TILE], 110560329: ['#8a6a58', 2, '#6c665e', DARK],
  110560311: ['#7a4836', 1, `-${CREAM}`, DARK, '3,#e3dccb'], 110560326: ['#7a4a3a', 1, CREAM, DARK, '3,#e3dccb'], 110467437: ['#7a4a3a', 1, `-${CREAM}`, DARK, '3,#e3dccb'], 110560344: ['#7d4a39', 1, '#34373a', DARK], 110560346: ['#7d4a39', 0, '#34373a', DARK], 110467434: ['#7a4836', 1, CREAM, DARK, '3,#d9d2c0'],
  110467438: ['#8f5140', 2, '#3f4245', DARK], 1031362271: ['#bdb8ad', 6, '#6b6964', DARK], 110560327: ['#7c4a38', 1, , DARK], 110560288: ['#7c4a38', 1, , DARK], 110560292: ['#7a4a3a', 1, , DARK], 110560315: ['#7a4a3a', 1, , DARK], 110560300: ['#7c4a38', 1, , DARK],
  // Sinsenterrassen: four floors in a garden, and Sinsen silo behind them.
  110467442: ['#86503f', 1, , DARK, '3,#e8e2d2'], 110467443: ['#c7a673', 1, , DARK], 110467436: ['#cbad7c', 1, , DARK, '3,#efe9da'], 110467435: ['#86503f', 1, , DARK, '3,#e8e2d2'], 110467441: ['#8c5542', 1, '#cfc4ac', DARK, '3,#e8e2d2'], 110464724: ['#cbad7c', 1, , DARK], 110464720: ['#86503f', 1, , DARK],
};
/** Outlines that hold several houses in one, or too many corners for a roof, so that they are left out and PARTS has them one by one, after the same survey. */
const SPLIT = [113879509, 113869437, 113869442, 70483492, 13798877, 110464711, 103865865, 96260014];
// Outline, and what `buildings` in src/map.ts says. Heights in metres over the ground.
const PARTS = [
  // Aker herredshus of 1931, dark brick and eight floors, with the bank at its foot towards Nybrua.
  { p: [1843.4, 26.3, 1876.6, 7, 1892.5, 34.2, 1881.3, 40.9, 1872, 24.7, 1849.9, 37.5], h: 22.6, f: 1, g: 2, gc: '#a59b8b', r: 3.2, rc: DARK, c: '#6f4b3d', t: [[3, 1867, 21.5, 8, 8, '#77655a', 60]] },
  { p: [1832.1, 32.8, 1820.6, 39.1, 1819.6, 43, 1835.6, 70.7, 1853.7, 60.1, 1844.3, 43.9, 1849.9, 37.5, 1843.4, 26.3], h: 11.2, f: 3, g: 1, r: 2.8, rc: DARK, c: '#b0906f' },
  { p: [1844.3, 43.9, 1849.9, 37.5, 1872, 24.7, 1881.3, 40.9, 1853.7, 60.1], h: 5, g: 1, c: '#8f8a80' },
  // Aksisehuset of about 1830, low, plastered, with rooms under the steep roof.
  { p: [2220.4, -223.6, 2224.7, -216.4, 2215.6, -211, 2211.6, -218], h: 4.7, f: 1, g: 1, r: 3.5, rc: '#6b4a3c', c: '#e9e0c8', t: [[3, 2218.8, -214.6, 1.7, 2, '#e9e0c8', 150], [3, 2221.4, -216.1, 1.7, 2, '#e9e0c8', 150], [3, 2215.6, -215.8, 1.7, 2, '#e9e0c8', 240], [3, 2218.4, -218.2, 0.9, 4.6, '#8a5a48', 60]] },
  // Lakkegata skole, red brick with stepped gables on a foot of stone, and Slurpen, its gymnasium and public bath, with the tall chimney.
  { p: [2214.3, -156.8, 2226.5, -145.4, 2234.3, -153.5, 2242, -163.8, 2245.4, -166.4, 2267.6, -154.2, 2276, -174, 2265.9, -178.3, 2247.2, -184.8, 2234.2, -183, 2219.1, -166.9, 2210.9, -159.9], h: 16.4, f: 7, g: 1, gc: '#a39c8e', r: 3.4, rc: SLATE, c: '#9c5341', t: [[4, 2226.2, -174.5, 11, 6.2, '#93503f', 315], [4, 2240.6, -183.7, 10, 6.2, '#93503f', 350], [4, 2256.5, -181.4, 11, 6.2, '#93503f', 20], [4, 2271.6, -164.4, 15, 6.2, '#93503f', 110], [4, 2219.4, -151.6, 12, 6.2, '#93503f', 225]] },
  { p: [2247.8, -91, 2232.7, -104.9, 2214.4, -84.9, 2230.4, -70.3], h: 9.5, f: 3, g: 1, r: 5, rs: 1, rc: SLATE, c: '#9c5341', t: [[3, 2243, -91, 2, 14, '#93503f', 43]] },
  // Sofienberg kirke of 1877, red brick with a slim spire in the west.
  { p: [2116.4, -426.8, 2133.9, -457.8, 2149.2, -449.2, 2131.9, -418.2], h: 10.5, f: 8, g: 1, r: 6.5, rs: 1, rc: SLATE, c: '#b36a4e' },
  { p: [2117, -420.6, 2120.6, -426.8, 2126.8, -423.2, 2123.2, -417], h: 25, f: 8, g: 1, c: '#b36a4e', t: [[2, 2121.9, -421.9, 3.5, 20, '#4c5552', 30]] },
  // Sinsen silo, the old grain store, now homes.
  { p: [3035.7, -1833.5, 3024, -1852.3, 3016.5, -1845.4, 3007.7, -1840.6, 3002.5, -1839.1, 3014.2, -1820.2], h: 44, f: 6, g: 1, c: '#d3cec2' },
  { p: [3048.5, -1775.2, 3062.6, -1783.9, 3031.4, -1830.8, 3018.7, -1822.9], h: 24, f: 6, g: 1, r: 5, rs: 1, rc: DARK, c: '#c9c3b5' },
  // Carl Berners plass: the corner towards Trondheimsveien is high, what lies behind it in Dælenenggata is low.
  { p: [2644.9, -814.9, 2661.5, -813.8, 2662.7, -830.2, 2646.1, -831.5], h: 16.2, f: 1, g: 2, gc: '#948a74', c: '#dcc17a' },
  { p: [2646.1, -831.5, 2630.7, -829.9, 2615.5, -826.8, 2605.3, -823, 2607, -816.8, 2614.7, -810, 2623.6, -808.9, 2637.8, -806.2, 2644.5, -806.3, 2644.9, -814.9], h: 5.6, g: 2, gc: '#948a74', r: 2.6, rc: DARK, c: '#cdb684' },
  // Aker sykehus: the high ward block in beige bands with its stair tower of concrete, the lower wing behind it, and the tall chimney of the boiler house.
  { p: [3672.8, -2323.5, 3717.1, -2300.3, 3711.1, -2288.8, 3666.8, -2312], h: 31, f: 2, g: 1, c: '#d2b583' },
  { p: [3715, -2286.8, 3727, -2277.5, 3731.6, -2288, 3718, -2300.5], h: 37, f: 1, g: 1, c: '#a9ad98' },
  { p: [3717.1, -2300.3, 3726, -2291, 3743, -2322.4, 3730.5, -2329.1], h: 15.5, f: 2, g: 1, c: '#c2a678' },
  { p: [3655.6, -2336.4, 3660.4, -2336.4, 3660.4, -2331.6, 3655.6, -2331.6], h: 4, g: 1, c: '#b9a68a', t: [[3, 3658, -2334, 3.2, 58, '#c6b79c', 0]] },
];
/** The other houses of Aker sykehus, as seen from Refstad and from the main entrance: wall, front, eaves and rise of the roof in metres, its colour and shape. */
const AKER = {
  1022646474: ['#a67a58', 1, 17.7, 5, SLATE], 1022646472: ['#a67a58', 1, 17.7, 5, SLATE], 1022646356: ['#a67a58', 1, 17.5, 4, SLATE], 1022646473: ['#b08a63', 1, 13.5, 3, SLATE], 1022646355: ['#b08a63', 1, 12, 3, SLATE],
  1022646475: ['#a79f90', 2, 23.5, 0], 11970237: ['#a79f90', 2, 12.2, 0], 1022646397: ['#c99c62', 1, 16, 0], 1022646357: ['#c99c62', 2, 7.8, 0], 8241919: ['#eeece5', 1, 17.4, 3.2, '#86a99a', 1],
  1022645424: ['#b7b4ac', 2, 14.6, 0], 13694440: ['#cfc9bb', 6, 29.6, 0],
};
/** What stands on the roof of a house: towers on the corners, dormers. See `t` in src/map.ts. */
const TOPS = { 113879930: [[1, 2083.2, -137.4, 2.7, 6.5, '#6f7f7c', 0, -0.5]], 113875849: [[1, 2065.2, -128.4, 2.5, 4.6, '#70807b', 0, -0.5]] };

/** Puts the houses of PARTS into the chunks they stand in, and TOPS on theirs. */
export function tvparts(chunks, size) {
  const at = (x, z) => chunks.get(`${Math.floor(x / size)}_${Math.floor(z / size)}`);
  for (const { c, gc, ...b } of PARTS) at(b.p[0], b.p[1])?.buildings.push({ o: [], k: 0, ...b, c: faded(c), ...(gc && { gc: faded(gc) }) });
}

/** Puts the trees into the chunks they stand in, where the map has none. */
export function tvgardens(chunks, size) {
  plant(chunks, size, { trees, hedges: [] });
  for (let i = 0; i < beside.length; i += 2) { // those along the pavements are like the map's own, which may stand there
    const [x, z] = [beside[i], beside[i + 1]], c = chunks.get(`${Math.floor(x / size)}_${Math.floor(z / size)}`);
    if (c && !c.trees.some((v, k) => k % 2 === 0 && Math.hypot(v - x, c.trees[k + 1] - z) < 4)) c.trees.push(x, z);
  }
}

/** Houses nobody has looked at get colours as they are common at their place: plaster in the old town, boards in Rodeløkka, brick further out. */
const OLD = ['#d6c8a4', '#c9a97e', '#b7806a', '#dfd6c0', '#cdb98c', '#a9614e', '#b9b29f', '#d9bd7d'], WOOD = ['#e8e4d8', '#e0cb94', '#a1493b', '#cfd2c8', '#c9a45a', '#8fa3a0', '#eeeae0', '#b98a62'], BRICK = [FUNKIS, '#86503f', '#75473a', '#c7a673', '#7c4a38', '#915a46'];
const some = (id, list) => list[Math.floor(Math.abs(Math.sin(id * 0.7313)) * 1e4) % list.length];
/** Heights the survey cannot tell, as a low part or a yard in the middle takes most of the outline. */
const EAVES = { 110577612: [45, 0], 110560346: [98, 0] };

/** The sun of the game makes strong colours stronger: bricks and plaster are taken a little towards grey. */
const faded = (css, much = 0.26) => { const v = [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)), grey = (v[0] * 2 + v[1] * 5 + v[2]) / 8; return `#${v.map((q) => Math.round(q + (grey - q) * much).toString(16).padStart(2, '0')).join('')}`; };

/** Writes what is known into the map before it is built. Houses in `except` are drawn by hand. */
export function tveien(index, except) {
  for (const id of SPLIT) { const e = index.get(`way/${id}`) ?? index.get(`relation/${id}`); e.tags = { ...e.tags, building: 'no' }; }
  for (const [id, [wall, front, eaves, rise, roof, along]] of Object.entries(AKER)) { const e = index.get(`way/${id}`) ?? index.get(`relation/${id}`); if (e?.tags) e.tags = { ...e.tags, height: `${eaves}`, 'building:colour': faded(wall), 'x:f': `${front}`, 'x:g': '1', 'x:r': `${rise}`, ...(roof && { 'x:rc': roof }), ...(along && { 'x:rs': '1' }) }; }
  for (const [key, [high, up, guess, bearing]] of Object.entries(houses)) {
    const id = +key, [eaves, rise] = EAVES[id] ?? [high, up], e = index.get(`way/${id}`) ?? index.get(`relation/${id}`);
    if (!e?.tags || except.has(id) || SPLIT.includes(id)) continue;
    const [wall, front = guess, ground, roof, rail] = SEEN[id] ?? [], t = e.tags, shops = ground && ground[0] !== '-', list = { 1: BRICK, 4: OLD, 5: WOOD }[front];
    e.tags = {
      ...t, height: `${eaves / 10}`, 'x:r': `${rise / 10}`, ...(rise && { 'x:rc': roof ?? (front === 4 ? SLATE : TILE) }), ...(rise && front === 5 && { 'x:rs': '1' }),
      ...((wall ?? (!t['building:colour'] && list)) && { 'building:colour': faded(wall ?? some(id, list), front === 4 ? 0.42 : 0.26) }), ...(front && { 'x:f': `${front}` }), 'x:g': shops ? '2' : '1', ...(ground && { 'x:gc': faded(ground.replace('-', '')) }), ...(rail && { 'x:b': `${rail},${bearing}` }), ...(TOPS[id] && { 'x:t': JSON.stringify(TOPS[id]) }),
    };
  }
}
