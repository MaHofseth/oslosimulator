// Line 13 west of Solli, from Skillebekk to Øraker. OpenStreetMap has the outlines of the houses there, but few heights, roofs or colours, many of its
// villas are offices to it (the embassies), and it has neither the gardens nor the cuttings. tools/west.json has what is measured from Kartverket's
// models of the ground and of all that stands on it (dtm1 and dom1, December 2026): eaves and rise of the roof of every house within 175 m of the
// tracks, the trees, hedges beside the rails, and the land every 10 m. The hedges and walls along Drammensveien are after photographs.
import { readFileSync } from 'node:fs';
import { layer, plant } from './survey.mjs';

const { houses, trees, hedges, land } = JSON.parse(readFileSync(new URL('west.json', import.meta.url), 'utf8'));

/** Drawn by src/world/areas/west/, so left out of the houses of the map. */
export const WEST = { way: [134281403, 134571499, 134268351, 131598988, 133756719, 1044306346, 1044306347, 881429738, 1021631372, 1021631311, 88600724, 88600736, 151380010, 150418148, 1247599237, 134673441, 92720810, 1559924298] };
export const westland = layer(land), westgardens = (chunks, size) => plant(chunks, size, { trees, hedges });

// Colours as they are on photographs: wall, ground floor with shops (if it has another colour), and roof.
const RED = '#7c4436', SLATE = '#4b4c50', BLACK = '#38393b', BLUE = '#47505c', ORANGE = '#a3583c';
const SEEN = {
  // Skillebekk: blocks of the 1930s on the left, houses of about 1890 on the right and round the square.
  134563625: ['#d9c8a0', , RED], 134563624: ['#e1d6bb', , RED], 134563614: ['#d8cfbd', , SLATE], 134563613: ['#dfd3b4', , RED], 134563648: ['#e6decb', , RED], 134563635: ['#d9ccab', , RED], 134563628: ['#e3d9c0', , RED], 134563641: ['#d6c8a6', , RED], 134563630: ['#e9e3d3', , RED],
  134563627: ['#dccfb0', , RED], 134563640: ['#e6ddc7', , RED], 134563650: ['#d8caa8', , RED], 30899465: ['#cfcdc6', '#5d5f61'], 30439353: ['#d9dad7', '#55595c'],
  134377641: ['#ded2b6', , SLATE], 134377651: ['#cf9d4b', , BLACK], 134377713: ['#d9caa6', , SLATE], 134377712: ['#cbb795', , BLACK], 134377643: ['#e2d9c4', , SLATE], 134377703: ['#d7bf93', , SLATE], 134377694: ['#e7e0cf', , BLACK], 134377705: ['#cdb892', , SLATE], 134377708: ['#d9d0bd', , SLATE],
  134564744: ['#c5ad86', , SLATE], 134377664: ['#d9cbb0', , SLATE], 134564737: ['#3d5545', '#2e3d35', BLACK], 134565575: ['#dccdaa', '#8f8778', SLATE], 134565578: ['#c9b489', , SLATE], 134565577: ['#e0d3b6', , SLATE], 134565560: ['#dcdad3', '#8f8d88', SLATE], 134377668: ['#efeeea'], 134377667: ['#dcb295', , BLUE], 134377715: ['#ecebe6'],
  134565562: ['#ecdfb0', '#37322f', BLACK], 134565579: ['#d9c27c', '#8d8676', SLATE], 134571490: ['#c9a75f', , SLATE], 134281408: ['#d9ccb0', , RED], 134281413: ['#d9ccb0', , RED], 669285231: ['#cfc2a6', , RED], 134571516: ['#d8c69d', '#8d8573', SLATE], 134571509: ['#9b9ea0', '#8c4a3d', BLACK], 134571500: ['#c8b59c', '#8d8573', SLATE],
  134571492: ['#cdb68f', '#77716a', SLATE], 134571488: ['#b98571', , SLATE], 134281399: ['#d2bf98', , RED], 669285305: ['#cfc7b6', '#8f897d', SLATE], 1039892469: ['#c9b9a0', , SLATE], 134571489: ['#d8cbb2', , SLATE], 134571494: ['#e3dac4', '#8f897d', SLATE], 134571486: ['#c3a987', , SLATE], 134281418: ['#dcd3c0', , SLATE],
  // Skarpsno: villas and embassies.
  1039892558: ['#d9cfbb', , SLATE], 134571508: ['#e2dac8', , SLATE], 669285317: ['#e0d3ac', , SLATE], 669285300: ['#e6d48f', , '#8a8d90'], 134571485: ['#dcdacb', , BLUE], 134571506: ['#d5dde2', , BLUE], 134571493: ['#e3e8df', , BLACK], 134571501: ['#cbc3b4', '#b3aa9a', BLACK], 134571502: ['#e3dfd2', , SLATE], 131547027: ['#8a7866', , '#8f4434'], 134268282: ['#8a7866', , '#8f4434'],
  134268329: ['#8a7866', , '#8f4434'], 134268271: ['#8a7866', , '#8f4434'], 131547034: ['#d9cfb8'], 134571522: ['#e0d8c4'], 134571505: ['#a5573f'], 134268349: ['#ebe8df', , RED], 134055654: ['#d9bfa9', , SLATE], 134055628: ['#e6dba6', , SLATE], 134055639: ['#eeede8', , SLATE], 134268330: ['#b5573a', , ORANGE], 134268326: ['#c8b9a2'], 134055623: ['#eeece5', , BLACK],
  134268303: ['#7f5c47'], 134249235: ['#8d4d3c'], 131549271: ['#6f3830', , BLACK], 134249239: ['#dfa089', '#cfc6b8', SLATE], 134249236: ['#c8694a', '#e3dfd6', BLACK], 134249256: ['#ecd9c6', , BLACK], 134249255: ['#e3dac6', , SLATE], 134249248: ['#d9c9a5', , RED], 134051119: ['#d9c08a', , RED], 134051121: ['#e3d6b8', , RED], 131583069: ['#cdb48a', , RED], 134204509: ['#e6dfcf', , BLACK], 131583071: ['#dfd5bd', , SLATE],
  // Nobels gate and Frogner west of it.
  131583067: ['#e6dcc3', , SLATE], 134046655: ['#d9c79c', , SLATE], 134051141: ['#cfa85c', , RED], 134051104: ['#d6b05f', , RED], 134204497: ['#9b4f3b', '#8e4636', BLUE], 134204524: ['#ecdfb9', , ORANGE], 134204515: ['#d9c9a2', , RED], 134046658: ['#d0a24c', , BLACK], 134046667: ['#cf9f4a', , BLACK], 669285291: ['#e6d9b2', , BLACK], 669285292: ['#e6d9b2', , BLACK], 134046675: ['#e6d9b2', , BLACK],
  134046681: ['#e8dcb6', , BLACK], 134046677: ['#e9e4d4', , BLACK], 669285265: ['#e2cf98', , BLACK], 134046668: ['#ebe6d8', , BLACK], 669285267: ['#e2cf98', , BLACK], 134046662: ['#ebe6d8', , BLACK], 669285288: ['#e4d5a8', , BLACK], 134046683: ['#e8e2d2', , BLACK], 134204508: ['#e0d3b4', , RED], 134204514: ['#ddd3bd', , BLACK], 1039892595: ['#e6dfcc', , RED], 134204495: ['#eee5c8', , BLUE], 134204505: ['#eee5c8', , BLUE],
  // Down to Thune: terraced houses of 1932, flat blocks, and the ivy on number 113.
  133757641: ['#e3d9c0'], 669285254: ['#dccfae'], 669285256: ['#e3d9c0'], 669285280: ['#dccfae'], 133757640: ['#e3d9c0'], 133757639: ['#dccfae'], 669285289: ['#e3d9c0'], 669285281: ['#dccfae'], 669285269: ['#e3d9c0'], 117209660: ['#e6dfcd', , BLACK], 117209566: ['#7d2f2a', , BLACK], 117209619: ['#d9cdb2', , RED], 133757646: ['#e4dcc8'], 133757644: ['#d9d2c0'], 133757642: ['#e4dcc8', , SLATE],
  133757643: ['#cbb894', , SLATE], 1044306305: ['#d8d1c2'], 117209655: ['#e0d6bf', , RED], 117209558: ['#d7c9a7', , RED], 117209561: ['#d3c29b', , RED], 133756725: ['#b9b6ac', , SLATE], 133756714: ['#b8aa95', '#6b6660'], 133391140: ['#2f2f30', , '#96402f'], 133466789: ['#e7e2d5', , BLACK], 133466778: ['#e3d19a', , RED], 133426150: ['#dcdddb', '#4a4f54'], 133756710: ['#eddfa6', , BLACK],
  133756722: ['#8d4a3a', '#6e4a3e', '#6f7478'], 133466783: ['#8e4c3b', '#5c5a58'], 133466776: ['#b7b2a8'], 13968988: ['#c9c6be', '#55595c'], 133466827: ['#a0563f', '#55595c'], 132005650: ['#b98a6a', '#55595c'], 133466833: ['#d9cdb2', , RED],
  // Skøyen.
  131599931: ['#e2ddd0', '#5c5f62'], 1568571898: ['#8f4f3d', '#6f6a64'], 134577655: ['#d6d2c8', '#55595c'], 134673441: ['#d8cbb0'], 134673427: ['#e6dfcb', , SLATE], 134673414: ['#e9e5da', , RED], 1021631243: ['#e6dfcb', , RED], 134670748: ['#c9b7a0', '#5c5f62'], 134670791: ['#c9895f', , RED], 134670726: ['#d3a37c', , RED], 134670784: ['#c9895f', , RED], 134670728: ['#d3a37c', , RED],
  134670796: ['#d9b08c', '#8f7a68', RED], 134670725: ['#c9895f', , RED], 134670744: ['#d9b08c', , RED], 134670750: ['#d3a37c', , RED], 134673436: ['#e0d4b8', , RED], 88600719: ['#b5b0a4'], 88600726: ['#b9b2a5', '#55595c'], 106412950: ['#efeee9', , BLACK],
  // Hoff: the old factory in brick under a blue-grey roof, offices and flats.
  132902049: ['#8f5341', , '#76828c'], 1021633332: ['#8f5341', , '#76828c'], 1021632124: ['#8f5341', , '#76828c'], 134670801: ['#96604a', , '#76828c'], 134670762: ['#efeee9', , BLACK], 134670770: ['#efeee9', , BLACK], 134670790: ['#d9d4c8', , BLACK], 979886628: ['#e9e8e3', '#55595c'], 1594894567: ['#9a5b45'], 975815729: ['#dccdb4'], 975815726: ['#dccdb4'], 975815728: ['#dccdb4'],
  134670738: ['#b9aa95', '#5c5f62'], 137692419: ['#c9c5ba', '#7d3a30'], 980369763: ['#c98d6b'], 134670734: ['#cfae84', , RED], 134670794: ['#d9c39a', , RED], 134670742: ['#d9c39a', , RED], 221951296: ['#e9e4d6'], 221095481: ['#8d4d3b', , SLATE], 221095460: ['#8d4d3b', , SLATE],
  // Abbediengen to Ullern.
  221378584: ['#e6dfcd', , RED], 221378583: ['#e6dfcd', , RED], 221378581: ['#e6dfcd', , RED], 221384086: ['#e8e4d8', , SLATE], 222828768: ['#d9cdb4', , SLATE], 222828763: ['#d9cdb4', , SLATE], 866396397: ['#efede6', , BLACK], 222827326: ['#efede6'], 222827321: ['#efede6', , BLACK], 222827322: ['#efede6', , BLACK], 221646200: ['#e3dac2'],
  // Furulund and Sollerud.
  222979669: ['#3f3a36', '#a8382f'], 222979647: ['#e6e1d4'], 222978353: ['#4b3a30', , '#8f4434'], 222979660: ['#4b3a30', , '#8f4434'], 222933805: ['#e9e5da', , BLACK], 222957589: ['#a3654c'], 222957565: ['#d9d3c5'], 222957584: ['#d9d3c5'], 153475430: ['#c9a27c'], 9032384: ['#b7b2a6'], 864968263: ['#8f5341', , SLATE], 153475438: ['#a8452f', , BLACK], 153475462: ['#d8cdb6'], 153475445: ['#d8cdb6'],
  // Lilleaker and Øraker.
  153691971: ['#b9714f'], 153471849: ['#d9cdb6'], 1021631157: ['#e0d8c6'], 153691961: ['#e0d8c6'], 151030070: ['#e2e2df', '#4d5154'], 150418072: ['#dcdad4', '#4d5154'], 151030056: ['#b9b3c0', , '#7d7f84'], 1021630785: ['#7b4438', '#55504c'], 988448540: ['#8a5140', '#55504c'], 988448539: ['#7b4438'], 1574025357: ['#2c2d2f', '#2c2d2f'], 864968280: ['#8a5140'], 864968281: ['#7b4438'], 864968282: ['#8a5140'],
  864968283: ['#7b4438'], 864968284: ['#8a5140'], 864968285: ['#7b4438'], 864968286: ['#8a5140'], 226447842: ['#ddb85f', , RED], 226447847: ['#ddb85f', , RED], 226446102: ['#a3402f', , SLATE], 150418132: ['#e3ddcd'], 150418126: ['#e3ddcd'], 226641918: ['#e6e1d4', , SLATE], 966402710: ['#e6e5e1', '#4d5154'],
};
// Villas in gardens: more of them plastered and white than further north in the town, with a roof of black or of red tiles.
const VILLA = ['#f0eee8', '#ebe9e3', '#f1efe9', '#e8e4d8', '#e6dcbf', '#e3cf9a', '#dcb96a', '#efece4', '#c9c7bf', '#4b3a30', '#8e3d31', '#5f564c', '#d8d3c6', '#eceae2'], TILES = [BLACK, SLATE, BLACK, RED, '#6d4034', '#424345', BLACK, '#8a4b3a'], PLASTER = ['#e6decb', '#d9ccab', '#e3d6b8', '#cfb98f', '#e9e3d3', '#d8c69d', '#c9a27c'];
const some = (id, list, by = 1) => list[Math.floor(Math.abs(Math.sin(id * 0.7313 * by)) * 1e4) % list.length];
/** Houses whose ground floor has a colour of its own, but no shops. */
const PLINTH = new Set([134571509, 134571501, 134249239, 134249236, 134204497, 134563622]);
/** Kinds of fronts (src/world/houses/fronts.ts) and balconies, where they are known; offices without one keep their glass. */
const FRONT = {
  1: [134377668, 134377715, 669285305, 134268330, 134268303, 134249235, 131549271, 134204497, 134571505, 133756725, 134670770, 117209566, 1021632124, 134571522, 131547034, 222957589, 151030056, 864968263, 133756710, 222827326],
  2: [30439353, 30899465, 133756714, 133426150, 133466776, 13968988, 133466827, 132005650, 134577655, 134670748, 979886628, 134670738, 88600726, 151030070],
  3: [133756722, 132902049, 1021633332, 134670801, 133466783, 1594894567], 5: [131547027, 134268282, 134268329, 134268271, 133391140, 222979669, 222978353, 222979660, 226446102, 226447842, 226447847, 153475438],
  6: [131599931, 1568571898, 975815729, 975815726, 975815728, 980369763, 1021630785, 988448540, 988448539, 864968280, 864968281, 864968282, 864968283, 864968284, 864968285, 864968286, 1574025357, 153691971],
};
const FRONTS = new Map(Object.entries(FRONT).flatMap(([f, list]) => list.map((id) => [id, f])));
const GLASS = '#b7c3c8', BALCONIES = {
  ...Object.fromEntries([1021630785, 988448540, 988448539, 864968280, 864968281, 864968282, 864968283, 864968284, 864968285, 864968286, 1568571898].map((id) => [id, `2,${GLASS}`])), ...Object.fromEntries([975815729, 975815726, 975815728].map((id) => [id, '2,#5a4436'])), 134249235: '2,#eeece6', 134268326: '2,#e6e2d8', 131547027: '3,#b5573a', 134268282: '3,#b5573a', 134377668: '4,#efeeea',
  134281408: '3,#e6ddc8', 134281413: '3,#e6ddc8', 669285305: '3,#d9d2c2', 153691971: '2,#e6e2d8', 153471849: '2,#eeeae0', 153475430: '2,#e6e2d8', 153475462: '3,#eeeae0', 153475445: '3,#eeeae0', 150418132: '3,#eeeae0', 150418126: '3,#eeeae0', 133757644: '3,#eeeae0', 133757646: '3,#eeeae0', 222957584: '3,#eeeae0', 222957565: '3,#eeeae0',
};
/** Heights by hand, where what stands on a roof, or a crane, was measured for it: eaves and rise in dm. */
const HEIGHTS = { 30439353: [480, 0], 979886628: [281, 0], 151030070: [82, 0], 134563622: [88, 0], 669285300: [45, 25], 864968263: [38, 30, 1], 133756710: [40, 28, 1] };

/** Writes what is known into the map before it is built: heights, roofs, colours and fronts. Houses in `except` are drawn by hand. */
export function west(index, geo, area, except) {
  for (const id of new Set([...Object.keys(houses), ...Object.keys(SEEN)].map(Number))) {
    const e = index.get(`way/${id}`) ?? index.get(`relation/${id}`);
    if (!e || except.has(id)) continue;
    const [eaves, rise = 0, form] = HEIGHTS[id] ?? houses[id] ?? [], s = SEEN[id] ?? [], outer = geo.polygons(e)[0]?.outer ?? [], size = area(outer), t = e.tags, x = outer[0]?.[0] ?? 0;
    const office = /office|commercial|retail|civic|public/.test(t.building) || t.office, lived = office && size < 700 && eaves < 135 && rise >= 14, home = lived || (!t.office && /^(yes|house|detached|semi?detached_house|terrace|residential|apartments|cabin|hut|farm)$/.test(t.building));
    const villa = home && eaves && size >= 60 && size < 330 && eaves < 100, tall = home && !villa && size >= 60, wood = villa && !s[0] && some(id, [1, 0, 1, 0, 1], 5);
    const wall = s[0] ?? (villa ? some(id, VILLA) : tall ? some(id, PLASTER) : /garage|shed|carport|outbuilding/.test(t.building) ? some(id, ['#8d877c', '#6b4a39', '#b9b3a6', '#75473b']) : undefined), roof = rise ? s[2] ?? (home ? some(id, villa ? TILES : [RED, SLATE, '#5d4a43'], 3) : undefined) : undefined;
    const front = FRONTS.get(id) ?? (wood ? '5' : tall && eaves > 100 && x > -1260 && rise >= 15 ? '4' : home && size >= 60 ? '1' : undefined);
    e.tags = {
      ...t, ...(lived && { building: 'residential', office: '' }), ...(eaves && { height: `${eaves / 10}`, 'x:r': `${rise / 10}` }), ...(rise && form !== 1 && { 'x:rs': form === 2 ? '2' : '1' }), ...(roof && { 'x:rc': roof }),
      ...(wall && { 'building:colour': wall }), ...(s[1] && { 'x:gc': s[1] }), 'x:g': s[1] && !PLINTH.has(id) ? '2' : '1', ...(front && { 'x:f': front }), ...(BALCONIES[id] && { 'x:b': BALCONIES[id] }),
    };
  }
}
