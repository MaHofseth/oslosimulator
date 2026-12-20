// Places in town and round Ullevål: Kirkeveien beside Vigelandsparken (line 12), Kristian Augusts gate, Pilestredet and Welhavens gate, Cort Adelers
// gate, and Sognsveien from Adamstuen to Blindern (lines 17 and 18). OpenStreetMap has the outlines of the houses and mostly the number of floors, but neither
// roofs, colours, fronts, hedges nor most trees. tools/intown.json has what is measured: from Kartverket's models of the ground and of all that
// stands on it (dtm1 and dom1, December 2026) the eaves and the rise of every roof beside the tracks, whether it has hips (1) or a ridge across (2),
// the bearing from the house to the line, and a 1 for those in the first row.
import { readFileSync } from 'node:fs';
import { plant } from './survey.mjs';

const { houses, hedges, trees } = JSON.parse(readFileSync(new URL('intown.json', import.meta.url), 'utf8'));

// As seen on photographs: wall, kind of front (src/world/houses/fronts.ts), colour of the ground floor with shops (a - before it: with windows
// instead), colour of the roof, and balconies towards the line.
const SLATE = '#4a4c50', DARK = '#3a3b3e', TILE = '#8a4a3a', OSLOMET = '#95503d', GLASS = '#b9c4c6';
const SEEN = {
  // Round Vigelandsparken: white and ochre villas, then white and cream blocks of the 1930s by Frogner stadion, and long balconies in Middelthuns gate.
  133307923: ['#ece9e0', 1, , TILE], 133307961: ['#efece4', 1, , SLATE], 133307939: ['#d9b672', 5, , DARK], 133307970: ['#efede6', 1, , TILE], 133307984: ['#e6ddc4', 1, , TILE], 133308017: ['#e3d5b0', 1, , SLATE], 133307981: ['#ebe5d6', 1, , DARK], 133307938: ['#e8e0cc', 1, , TILE], 133308015: ['#dcc793', 1, , TILE], 120472284: ['#8c7f6e', 5],
  669210845: ['#e9e3d2', 1, , DARK, '3,#f0ece2'], 1039892270: ['#e8e8e4', 2, , , '3,#b9bdbd'], 115994232: ['#eceae2', 2, , , '3,#e2dfd6'], 115994233: ['#9c5c48', 1, , DARK, '4,#e3ded2'], 115994239: ['#9c5c48', 1, , DARK, '4,#e3ded2'], 129248906: ['#e9e1cb', 1, , DARK, '4,#efe9da'], 129248860: ['#e9e1cb', 1, , DARK, '4,#efe9da'], 129248902: ['#dccfae', 1, , TILE],
  129247495: ['#e6dfcf', 1, '#8d877b', DARK, '4,#efebe0'], 669210839: ['#dcd3bd', 1, '#8d877b', DARK, '4,#e9e4d6'], 116049687: ['#a3614b', 1, '#b9b0a0', DARK, '4,#ddd6c8'], 129247483: ['#d6c9a6', 1, '#8d877b', DARK], 116049682: ['#a3614b', 1, '#b9b0a0', DARK, '4,#ddd6c8'], 116049676: ['#e4ddcc', 1, '#8d877b', DARK], 116049686: ['#dfd3b5', 1, '#77736b', DARK],
  // Kristian Augusts gate: old offices in plaster, the new faculty of law in burnt clay, and the university's grey neighbours.
  9312998: ['#c8b894', 4, , SLATE], 112037157: ['#a8604c', 4, , SLATE], 112037144: ['#d8ceb8', 4, '#8b8478', SLATE], 112037207: ['#b9b2a4', 2, '#6b6862'], 111867966: ['#cfb98d', 4, '#8c8069', SLATE], 111867972: ['#e2dccd', 4, '#8f897c'], 112037174: ['#b8a98f', 4, '#7f7669', SLATE], 9312994: ['#d3c5a4', 4, '#857b68', SLATE], 112146266: ['#a7a59e', 2, '#54575a'], 9312997: ['#d9cdb3', 4, '#7c7363', SLATE],
  112146261: ['#c5b596', 4, '#7d7464', SLATE], 112146287: ['#ddd4bf', 4, , SLATE], 112146286: ['#b4674b', 6, '#5d4a41'], 112146274: ['#d5c6a2', 4, , SLATE], 669513075: ['#a9aaa6', 2, '#5c5f61'], 112146269: ['#b7ae9d', 2, '#66635d'], 411478156: ['#c9c5bb', 2, '#55575a'], 112148470: ['#b8b4ab', 1, '#5f5c57', DARK], 112148465: ['#e0d6bf', 4, , SLATE],
  112148444: ['#b36a50', 1, '#7c7870', , '3,#dcd8cf'], 1040907171: ['#9d978b', 2, '#5b5954'], 112148471: ['#9a968d', 2, '#5b5954'], 1040907103: ['#8b5645', 2, '#4c4a47'],
  // Pilestredet: OsloMet in red brick to the north, houses of the 1880s and 90s in plaster to the south.
  1022396973: ['#8d4438', 2, '#4b4644'], 1040647125: ['#9c5544', 2, '#59534f'], 112148459: ['#a4563f', 1, '-#8d8a84', DARK], 112148453: ['#ab5a42', 2, '-#8d8a84'], 112148447: ['#c9bda5', 1, '#726c62', TILE], 115396401: [OSLOMET, 2, '-#7d4536'], 1040647114: ['#96523f', 3, , SLATE],
  107958887: [OSLOMET, 2, '-#8b4c3b'], 107958884: ['#9b5643', 3, , SLATE], 115396384: ['#9a5844', 2], 1040647113: ['#9a5844', 2],
  116408540: ['#d9d2c2', 4, , SLATE], 116408544: ['#cdbb95', 4, , SLATE], 116408541: ['#d8cbac', 4, '#8c826f', SLATE], 116408529: ['#dcc48c', 4, '#8f826a', SLATE], 116408539: ['#d8d4c6', 4, '#8e8a80', SLATE], 116408545: ['#a8473a', 4, '#6d4a43', SLATE], 671603513: ['#4e6680', 4, '#77797b', SLATE], 116408524: ['#4e6680', 4, '#77797b', SLATE],
  116410162: ['#cf9d4b', 4, '#86765a', SLATE], 116410159: ['#d9cdb0', 4, '#8c8474', SLATE], 116410165: ['#e4e3de', 2, '#6b6a67', DARK, '2,#a9acac'], 116410173: ['#d6c5a0', 4, '#8c8270', SLATE], 116410600: ['#d9d3c6', 4, , SLATE], 116410595: ['#cdb07c', 4, '#8c8270', SLATE], 116410604: ['#d3b878', 1, '#8a8171'], 116410597: ['#d3b878', 1, '#8a8171'], 116968560: ['#b98a68', 4, '#7d6b5a', SLATE], 116968562: ['#ddd2b6', 4, , SLATE],
  // Parkveien and Hegdehaugsveien: shops under plaster in many colours.
  116410596: ['#cfc0a0', 4, '#857b6a', SLATE], 116410601: ['#b5654f', 4, '#80584b', SLATE], 116410605: ['#e0d6c0', 4, '#8f887a', SLATE], 116968567: ['#e2d7bb', 4, '#4f5357', SLATE], 116968578: ['#e3cfc4', 4, '#4a4d50', SLATE], 116969921: ['#e6d3a4', 4, '#5c584f'], 671603507: ['#d3a99b', 4, '#54565a', SLATE], 116969926: ['#e1d5b4', 4, '#5c584f', SLATE], 116972942: ['#d8cdb4', 4, '#575a5d', SLATE], 116975745: ['#e6dfcf', 4, '#5d5f60'], 116975787: ['#cdb88d', 4, '#5d594f', SLATE],
  116409751: ['#e8e4d8', 4, , SLATE], 116409763: ['#d4bf94', 4, , SLATE], 116409776: ['#c98f72', 4, , SLATE], 116410603: ['#e1d8c3', 4, '#8c8678', SLATE],
  // Welhavens gate: narrow, grey and cream, white where it bends, and a white block with arches where it meets Holbergs plass.
  116410607: ['#d6cbb0', 4, , SLATE], 116409739: ['#c9c4b8', 4, , SLATE], 116409771: ['#dfd3b4', 4, , SLATE], 116410158: ['#d9d7d0', 4, , SLATE], 116409774: ['#b98e6d', 4, , SLATE], 116409757: ['#ded7c8', 4, '#8c877b', SLATE, '4,#33363a'], 116410171: ['#e6e4dc', 4, , SLATE], 116410163: ['#d8c79d', 4, , SLATE], 116410170: ['#e8e5dc', 4, , SLATE], 116410161: ['#c6bba4', 4, , SLATE],
  116409761: ['#d8d4ca', 4, , SLATE], 116409745: ['#c8bda6', 4, '#857e70', SLATE], 116410169: ['#e2dac6', 4, '#8c877b', SLATE, '4,#33363a'], 116410172: ['#d3b27a', 4, '#7c705a', SLATE], 116408553: ['#cfc6b0', 4, , SLATE], 116408550: ['#e4e1d8', 4, , SLATE], 116408534: ['#a99f90', 4, '#716a60', SLATE], 116408527: ['#e6ddc4', 4, , SLATE, '3,#33363a'], 116408537: ['#b5aa98', 4, , SLATE],
  116408526: ['#dedbd2', 1, '-#c9c5ba', , '4,#33363a'], 116408533: ['#e2dfd6', 4, , SLATE, '4,#33363a'], 116408547: ['#dcd8cd', 4, , SLATE],
  // Ruseløkka: bronze and glass at Vika, the school in red and yellow brick, and all the colours of Cort Adelers gate.
  1040907081: ['#7a6a58', 6, '#3f3f40'], 1040907082: ['#7a6a58', 6, '#3f3f40'], 1040907083: ['#75685a', 6, '#3f3f40'], 1040907084: ['#75685a', 6, '#3f3f40'], 90968240: ['#a5a49e', 2, '#54565a'], 89541284: ['#a3563f', 7, '-#cfc9ba', SLATE], 1040016662: ['#c9c7c0', 2, '#6f706e', DARK], 89541288: ['#c2a03f', 2, '#4e3d35'], 89539085: ['#eceae4', 4, , SLATE], 1040016656: ['#35373a', 6, '#2c2e31'], 1040016657: ['#c9c7c0', 2],
  90968239: ['#d9bd74', 1, , TILE], 90968238: ['#dcbd6c', 1, '#8f8468', TILE], 90968244: ['#dcbd6c', 1, , TILE], 89539074: ['#b7553c', 4, '#4a3c36', SLATE], 89539084: ['#dcd2bb', 4, , SLATE], 88796501: ['#dcbd68', 4, '-#d8d2c2', SLATE], 88796520: ['#e0d9ca', 4, , SLATE], 88796505: ['#e6e3da', 2, , DARK], 88796510: ['#e6e5df', 2, '#6b6c6a', , '3,#f0efea'], 88796521: ['#b08c58', 1, '#6c6250', , '3,#eeebe2'], 88796523: ['#dfdcd2', 2, '#55575a', , '3,#eeebe2'],
  88796509: ['#b34a3c', 4, , SLATE], 88740242: ['#e7e6e0', 2, '#6b6c6a', , '3,#f0efea'], 88738733: ['#8f887c', 2, '#4e4b47'], 669303895: ['#dcd6c8', 1, '#66635d', DARK, '4,#eeebe2'], 88740240: ['#dcd5c4', 4, , SLATE], 88738723: ['#b9a88a', 1, '#66635d', , '4,#e6e1d4'], 13920124: ['#ecebe6', 2, '#33363a'], 88643781: ['#c9c0ad', 4, , SLATE], 88639591: ['#a0604b', 7, '-#a39a8b'], 88639603: ['#dcbf74', 4, '#8c8065', SLATE], 88643779: ['#d8ccb0', 4, , SLATE], 88643775: ['#c2bcae', 4, '#6c6962', SLATE],
  // Adamstuen: plaster and brick, the long pink nursing home under slate, and pale yellow on the corner of Ullevålsveien.
  114895798: ['#dcb694', 1, , SLATE], 114895790: ['#cf9a80', 1, , SLATE], 114895820: ['#dcb694', 1, , SLATE], 114895826: ['#dcb694', 1, , SLATE], 114895769: ['#dcb694', 1, , SLATE], 114895809: ['#dcb694', 1, , SLATE], 114895765: ['#dcb694', 1, , SLATE], 114895775: ['#dcb694', 1, , SLATE], 114895817: ['#dcb694', 1, , SLATE], 114895744: ['#dcb694', 1, , SLATE],
  959177408: ['#cdc6b8', 6, '#5c5b58'], 114895822: ['#dccfa9', 4, '#857d6b', SLATE], 114895778: ['#a3664f', 1, , TILE], 114897973: ['#e2d3a0', 1, , TILE], 671910525: ['#e6d9a8', 1, , DARK], 114897965: ['#e6d9a8', 1, , SLATE], 959177419: ['#a3664f', 1, , TILE],
  // Ullevål sykehus to John Colletts plass: white and yellow hospital houses, brick flats, low terraces, and the long nursery gardens.
  114975751: ['#e8e2d0', 1, , TILE], 114975758: ['#e3d3a2', 1, , TILE], 114975064: ['#9d5f4a', 1, , TILE, '4,#e3ded2'], 114975074: ['#b0745a', 6, , , '3,#e3ded2'], 114975066: ['#b0745a', 6, , , '3,#e3ded2'], 114975067: ['#b0745a', 6, , , '3,#e3ded2'], 921217092: ['#cdbb95', 5, , TILE], 114975084: ['#b9b6ac', 0], 114706167: ['#dccb9c', 1, , TILE], 115674952: ['#8f3f33', 5, , DARK], 115674990: ['#a3664f', 1, , TILE], 114706117: ['#e6dcc0', 1, , TILE],
  114727813: ['#a3664f', 1, '#8d877b', TILE], 114727823: ['#a3664f', 1, '#8d877b'], 114729070: ['#a3664f', 1, , TILE], 114727819: ['#e4d9bd', 1, , TILE], 1023060385: ['#e4d9bd', 1, , TILE],
};
/** Frydenlund bryggeri: the old front in dark brick, kept when the offices behind it were built, so it is taken apart here. Outline, and what `buildings` in src/map.ts says. */
const SPLIT = [115396392], EDGE = [268.6, -299.6, 272.5, -293.3, 275.2, -289.8, 278.4, -285.8, 281.6, -282.2, 285.2, -279, 292.9, -273.4, 305.8, -265];
const PARTS = [
  { p: [...EDGE, 322.6, -270.3, 323.1, -271.2, 322.7, -281.4, 318.6, -280.2, 316.9, -286, 296, -289, 284, -301, 274.6, -302.9], h: 9.2, f: 3, g: 1, c: '#643f34', t: [[3, 312.9, -283.4, 1.4, 12, '#8fa6b0', 73], [3, 311, -282.9, 2.2, 8.6, '#95503d', 73]] },
  { p: [270.6, -299.4, 273.9, -293.4, 279.6, -285.9, 285.9, -279.7, 293.4, -274.4, 304.6, -267, 310, -277.5, 299, -284.5, 290, -292.5, 284.5, -302], h: 17.2, f: 2, g: 1, c: '#a4553f' },
  { p: [272.8, -298.7, 275.7, -293.2, 281, -286.6, 287, -280.9, 294.2, -275.8, 303.7, -269.6, 307.9, -277, 297.7, -283.5, 288.6, -291.6, 282.6, -301.6], h: 20.8, f: 2, g: 1, c: '#a9a89f' },
  { p: [276.8, -300.2, 309.3, -309.4, 310.8, -304.6, 317.4, -298.3, 317.4, -295.8, 311.4, -293.6, 296.5, -290.5, 290.3, -293.4, 284.8, -302.4], h: 21.5, f: 2, g: 1, c: '#9a503d' },
];

/** Eaves, rise and form by hand, where trees or a bank of earth misled the survey. */
const HEIGHTS = { 1409597821: [28, 22, 0] };

/** Houses nobody has looked at get colours that are common at their place. */
const FUNKIS = ['#e9e3d2', '#ded4bd', '#eceae2', '#a3614b', '#d9ceb0', '#e4dac0', '#8f5745'], OLD = ['#dcd0b4', '#cfc6b2', '#d9c18a', '#e4ddcc', '#c79b78', '#b96f58', '#d3cabb', '#e0d3ae', '#c4b596', '#d9a88e'], OFFICE = ['#b5afa2', '#a7a49b', '#c6bba3', '#8f8476', '#bdb9b0'], HAGEBY = ['#a3614c', '#e4d8b8', '#955643', '#dcc793', '#e9e2cf', '#a96a52', '#d9b98c'], VILLA = ['#f0eee8', '#e6dcbf', '#efece2', '#e3cf9a', '#ebe9e3', '#8e3d31', '#dfc07c', '#54402f', '#e8e4d8', '#a9b0ac'];
const ROOFS = [TILE, SLATE, TILE, DARK, '#9a5a48', '#7a4638'], SHED = ['#8d877c', '#6b4a39', '#b9b3a6', '#75473b', '#d9d5ca'];
const some = (id, list, by = 1) => list[Math.floor(Math.abs(Math.sin(id * 0.7313 * by)) * 1e4) % list.length];
/** The sun of the game makes strong colours stronger: bricks and plaster are taken a little towards grey. */
const faded = (css, much = 0.24) => { const v = [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)), grey = (v[0] * 2 + v[1] * 5 + v[2]) / 8; return `#${v.map((q) => Math.round(q + (grey - q) * much).toString(16).padStart(2, '0')).join('')}`; };
/** The middle of the narrowest rectangle round a house that nearly fills it, where the chimney goes on the ridge (see boxOf in src/world/buildings.ts). */
function middle(ring, size) {
  let best, least = Infinity;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 2) return;
    const ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, a = ring.map((r) => r[0] * ux + r[1] * uz), b = ring.map((r) => r[1] * ux - r[0] * uz), [a0, a1, b0, b1] = [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)], all = (a1 - a0) * (b1 - b0);
    if (all < least) { least = all; best = [((a0 + a1) * ux - (b0 + b1) * uz) / 2, ((a0 + a1) * uz + (b0 + b1) * ux) / 2]; }
  });
  return size > least * 0.8 ? best.map((v) => Math.round(v * 10) / 10) : undefined;
}

/** Writes what is known into the map before it is built: heights, roofs, colours and fronts. Houses in `except` are drawn by hand. */
export function intown(index, geo, area, except) {
  for (const id of SPLIT) { const e = index.get(`way/${id}`) ?? index.get(`relation/${id}`); e.tags = { ...e.tags, building: 'no' }; }
  for (const [key, measured] of Object.entries(houses)) {
    const id = +key, bearing = measured[3], first = measured[4], [eaves, rise, form] = HEIGHTS[id] ?? measured, e = index.get(`way/${id}`) ?? index.get(`relation/${id}`); if (!e?.tags || except.has(id) || SPLIT.includes(id)) continue;
    const t = e.tags, ring = geo.polygons(e)[0]?.outer ?? [], size = area(ring), [x, z] = ring[0] ?? [0, 0], small = size < 60 || /garage|shed|carport/.test(t.building), work = /office|commercial|retail|hotel|university|school|civic|hospital|industrial|warehouse/.test(t.building), villa = !small && !work && size < 360 && eaves < 95;
    const north = z < -1250, west = x < -640, garden = north && z < -1850 && z > -2400, list = small ? SHED : villa ? (garden ? HAGEBY : VILLA) : work && eaves > 120 ? OFFICE : west ? FUNKIS : north && z < -1600 ? HAGEBY : OLD;
    const [wall, front = small ? 5 : villa ? (garden || some(id, [1, 0, 0], 5) ? 1 : 5) : work ? (eaves > 180 ? 2 : 1) : west || z < -1600 ? 1 : eaves > 205 ? 6 : 4, ground, roof, rail] = SEEN[id] ?? [];
    const ridge = villa && !wall && first && rise >= 10 && form !== 1 && !t['x:t'] ? middle(ring, size) : undefined, plain = !wall && t['building:colour'];
    e.tags = {
      ...t, height: `${eaves / 10}`, 'x:g': ground && ground[0] !== '-' ? '2' : '1', ...(front && { 'x:f': `${front}` }), ...(!plain && { 'building:colour': faded(wall ?? some(id, list), front === 4 ? 0.34 : 0.24) }), ...(ground && { 'x:gc': faded(ground.replace('-', '')) }),
      ...(rise && { 'x:r': `${rise / 10}`, 'x:rc': roof ?? (front === 4 ? SLATE : some(id, ROOFS, 3)) }), ...(rise && form !== 1 && { 'x:rs': form === 2 ? '2' : '1' }), ...(rail && { 'x:b': `${rail},${bearing}` }), ...(ridge && { 'x:t': JSON.stringify([[3, ...ridge, 0.7, 1.4, some(id, ['#8a5647', '#a9a59b', '#6f4a40'], 7), 0, (rise - 7) / 10]]) }),
    };
  }
}

/** Puts the old brewery, the trees and the hedges into the chunks they stand in. */
export function intowngardens(chunks, size) {
  plant(chunks, size, { trees, hedges });
  for (const { c, ...b } of PARTS) chunks.get(`${Math.floor(b.p[0] / size)}_${Math.floor(b.p[1] / size)}`)?.buildings.push({ o: [], k: 1, ...b, c: faded(c) });
}
