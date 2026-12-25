// The ordinary houses of Grønland, Vaterland, Enerhaugen and Tøyen, away from the tram tracks: tools/streetside.mjs dresses them as it does those beside the tracks, from the same kinds of
// sources. tools/gronland.json has eaves, roofs, storeys and use of every house, and where OpenStreetMap has shops and house numbers; here is what photographs show (Wikimedia
// Commons, Panoramax and KartaView, 2012 to 2026: for looking only). What has been modelled by hand (src/world/areas/gronland, enerhaugen) is not here.
import { unproject } from './geo.mjs';
import { readFileSync } from 'node:fs';

const { houses, shops, numbers } = JSON.parse(readFileSync(new URL('gronland.json', import.meta.url), 'utf8'));
const SLATE = '#4a4c50', TILE = '#8a4a3a';

/** As in tools/streetside.mjs: wall; kind of front; ground floor; roof; balconies towards the street; colour of the bay windows. */
const SEEN = {
  // Grønland: the brown block of offices over an arcade on the south side, small old houses to the north, and the red corner house at Tøyenbekken.
  w111284508: ['#9a7a5a', 13, '#4a2f2c'], w111284518: ['#8f7050', 13, '#4a2f2c'], w111284511: ['#96765a', 13, '#4a2f2c'], w111284516: ['#96765a', 13, '#4a2f2c'], w111284517: ['#e2d3a0', 9, '-#a9a7a3', SLATE], w111284512: ['#e0bc5a', 14, '#8a3a30', TILE],
  w1030903730: ['#a9b5a4', 14, '+', TILE], w111308368: ['#a9b5a4', 5, '+', TILE], w111308403: ['#dfae45', 14, '+', TILE], w111308409: ['#dfa83e', 14, '-', TILE], w1030903729: ['#e6e0d0', 9, '+', TILE], w111308413: ['#d9d2c0', 9, '-'], r13798882: ['#a83c30', 10, '#dcd8cc', '#4a3a38'],
  w106099010: ['#8fa3a8', 15], w1030902609: ['#b58a5e', 1, '#4a2a26', , '3,#d8d2c4'], w111284507: ['#b8674e', 1, '#6e3a32', , '3,#d8d2c4'], w1030902610: ['#c9a24a', 1, '+', , '3,#e0dccf'], w1030903459: ['#d0a94e', 6, '-', , '2,#e6e2d6'],
  w83200157: ['#84583f', 2, '+'],
  w150697238: ['#a8a59d', 2, '-'], // the round store by the bus terminal: no photograph found, so plain concrete
  // Smalgangen: pink plaster with white balconies over shops with green awnings.
  w83200155: ['#cf8f86', 1, '#8a4a44', TILE, '2,#ece9e2'], w111284520: ['#cf8f86', 1, '#8a4a44', TILE, '2,#ece9e2'],
  // Grønlandsleiret: high fronts of the 1890s in red and yellow, and flats and offices of the last fifty years between them.
  w111308439: ['#e9dfca', 9, '+', TILE], w111308421: ['#5a6a8c', 9, '+'], w111308408: ['#d9bc7a', 9, '+'], w111308350: ['#d3cfc4', 14, '+', TILE], w111308354: ['#e4dfd2', 14, '+'], w111308366: ['#b96a42', 10, '#e4dccb', SLATE], w111308404: ['#d9a53c', 9, '+', TILE, , '#7d2f2c'],
  w111308373: ['#c9aa6c', 1, '#3f4440', , '3,#cfd3d0'], w111308415: ['#dfe0dc', 2, '#4a4a48'], w1030902599: ['#a3bab2', 6, '+'], w111308390: ['#a9b2bd', 9, '#3a3d42', SLATE], w849277764: ['#d9d9d4', 6, '+'], w111310710: ['#b03a30', 10, '#2f3a34', SLATE], w111310689: ['#dbb459', 9, '#6f6a62'],
  w111310695: ['#d8dad8', 13, '#4a4a48'], w111373621: ['#b7a47c', 13, '#4b4a46'], w111373633: ['#8f8a94', 2, '#5b5560'], w1030903722: ['#8c3a30', 5, '-', SLATE], w111376998: ['#e6d08c', 9, '-', SLATE], w111376994: ['#9a5a48', 10, '-', TILE], w111376993: ['#9a5a48', 10, '-', TILE],
  w111376999: ['#8f5a4a', 7, '-', '#a8553c'], w111373679: ['#8f5648', 7, '-', TILE],
  // Norbygata, Platous gate and Tøyengata.
  w111283114: ['#7e5c4e', 10, '-', '#5c3a34'], w111283099: ['#9c5a44', 1, '-#8a4f3e', , ], w111283090: ['#9c5a44', 1, '-'], w1030903468: ['#9c5a44', 1, '-'], w111308337: ['#9c5a44', 1, '-'], w1334575252: ['#d3cfbe', 13, '#3a4248'], w111020167: ['#cbbf8a', 14, '-'], w111308345: ['#8c8678', 14, '#9a9a96'],
  w1030903715: ['#c4b48c', 14, '-#8e8d88', TILE], w111283081: ['#d9854a', 9, '+'], w111283071: ['#e4d9b8', 9, '-#d9d6cc'], w111283104: ['#e2d8c0', 9, '-'], w111283121: ['#e2d8c0', 9, '-'], w1030902923: ['#cfd3d3', 6], w87841369: ['#d9682e', 6, '#d9682e'], w1030903710: ['#d9d2bd', 12, '#4a4a46'],
  w1030902611: ['#d9d2bd', 2, '-'], w111308398: ['#8f8472', 7, '-#a09a8c', SLATE], w1030903478: ['#8f5a44', 1, '-', , '3,#c9b04a'], w104515699: ['#e4dcc6', 9, '-'], r13798884: ['#e4dcc6', 9, '-'], w104515698: ['#e0cf9e', 9, '+'], w1030903658: ['#d8b45e', 9, '-'], w111318096: ['#e6e0c8', 5, '-', '#6e4438'],
  w111089619: ['#b08a58', 9, '-'], w111089600: ['#9a5c48', 10, '#dcd9d0'], w111436680: ['#a8574a', 10, '-#9a9894'], w111436690: ['#dccb98', 9, '-'], w1030903724: ['#cf8450', 9, '-#a3a19c'], w104515694: ['#8a4f42', 5, '-', TILE],
  w111283056: ['#43464a', 6, '#3a3c40'], w1030903713: ['#d9a94a', 14, '+', TILE], w1030903707: ['#e4dcc4', 14, '+', TILE], w111283051: ['#dfb03e', 5, '+', '#a2402f'], w111283118: ['#dfb03e', 5, '+', '#a2402f'], w111283093: ['#94302a', 5, '+', '#a2402f'], w111318106: ['#b0694a', 3, '-', SLATE],
  // Mandalls gate, Rubina Ranas gate and Tøyenbekken.
  w111308436: ['#a05c46', 10, '-#b7ab96'], w111308442: ['#e0d9c6', 9, '-'], w111308417: ['#d9b04e', 9, '-'], w111308424: ['#7c88a8', 9, '-'], w111310696: ['#e4dcc4', 9, '-'], w111310703: ['#c3cacb', 6, '+', , '2,#a9adab'], w107997225: ['#a5a196', 13, '#3c3a3a'], w111308361: ['#d8d4c4', 9, '#c3a35c'],
  w111310693: ['#4d5054', 6, '#2f3032', , '2,#b9bbb9'], w111310697: ['#dcdedb', 6, , , '2,#b9bbb9'], w111310688: ['#dcdedb', 6, , , '2,#b9bbb9'], w111310698: ['#c9ccca', 6, , , '2,#b9bbb9'], w111310708: ['#ddcda6', 3, '-', SLATE], w107997223: ['#b5b0a2', 13],
  // Schweigaards gate: the row of new offices to the south, then old corners by Oslo gate.
  w85472890: ['#4c5a68', 15], w85472941: ['#3f6f9a', 15], w107995514: ['#aaaaa4', 13, '#33363a'], w131315562: ['#d6d6d0', 13, '#4a4c4e'], w480506991: ['#b9bab4', 13, '#4a4c4e'], w1505736755: ['#b9bab4', 13], w1505736749: ['#6b8a96', 13], w396438044: ['#c9a53c', 13, '#2e2f31'],
  r13798886: ['#45494d', 6, '#2f3235'], w111373677: ['#b0423a', 9, '#8f2f2a'], w111373622: ['#d8b98a', 9, '-#a9a9a6'], w111373680: ['#d9a96a', 9, '-#a9a9a6'], w111373750: ['#d9b46a', 9, '-'], w111546622: ['#9c9080', 2, '-'], w111546624: ['#e6e2cf', 11, '-'], w111546641: ['#e6ddb4', 11, '-'],
  w111373645: ['#c9a27e', 9, '-#b9b3a8'], w111373662: ['#dfa945', 11, '-', TILE], w111373682: ['#e2c67a', 9, '-'], w111373690: ['#e9e9e6', 11, '-'], w111373699: ['#e6e8ec', 9, '-'], w111373760: ['#e6e2d6', 11, '-'], w111373626: ['#e6e2d6', 11, '-'],
  // Vaterland: the houses by the river, and the long bands of Lakkegata.
  w106099005: ['#7c929c', 15], w110198924: ['#8f5f4a', 3, '-#a39e94'], w110198952: ['#8f5f4a', 3], w110198957: ['#dcd4bf', 2, '-'], w110198959: ['#b9c6c4', 2, '-'], w110198960: ['#c3cacf', 14, '-', SLATE], w110198956: ['#9a5a48', 3, '-'], w111283052: ['#dccfae', 1, '#3a4442'],
  w111283073: ['#d6cfb4', 13, '#2f3436'], w111283098: ['#dfe3e4', 2, '#33383c'], w112236640: ['#a85a48', 2, '+'], w112236687: ['#8f8f8c', 2, '#4a4c4e'], w113871565: ['#dfa630', 14, '-', SLATE], w353898025: ['#d9d9d2', 13], w106098999: ['#7a8087', 2, '#3a3d40'], w106099002: ['#93503f', 2, '#d8cdb8'],
  w1031362643: ['#c99c62', 9, '#7a7168'], w106099001: ['#d8cdb4', 2, '#4a4c4e'], w112236621: ['#8b8c94', 9, '#3f4a40'], w112236626: ['#33332f', 14, '+'], w111284506: ['#9c5640', 2, '-'], w616904186: ['#d6d8d6', 6, , , '2,#b9bbb9'], w111283119: ['#d9752e', 6, '#5a5a58', , '2,#a9b9ba'],
  w111283106: ['#d9752e', 6, '#5a5a58', , '2,#a9b9ba'], w111283117: ['#d8dad8', 6, '#5a5a58', , '2,#a9b9ba'], w111308395: ['#9c5640', 1, '-'], w111284502: ['#9c5640', 1, '-', , '4,#c98f86'], w111284514: ['#9c5640', 1, '-', , '4,#c98f86'],
  // Heimdalsgata, Herslebs gate, Motzfeldts gate and the school at Vahls gate.
  w111020196: ['#c8503a', 9, '#d9d6cc'], w111020107: ['#dcb04a', 9, '-', SLATE], w111020166: ['#b9bcc0', 9, '-'], w111020133: ['#b9bcc0', 9, '-'], w111089605: ['#e6d2a8', 9, '-'], w1030903529: ['#dcd6d2', 1, '-', , '2,#8a8c90'], w1030903726: ['#dcd6d2', 1, '-', , '2,#8a8c90'],
  w111089612: ['#a8583f', 7, '-', SLATE], w810336538: ['#a8583f', 7, '-', SLATE], w111089606: ['#4a7fa3', 5, '-'], w111089617: ['#c6cfc4', 9, '-', '#8a4a3a'], w113869415: ['#e2d38f', 9, '-', '#5a4640'],
  w111089594: ['#dcc083', 1, '-', , '3,#c9cdd2'], w1030903721: ['#8f5545', 1, '-', , '4,#c98f86'], w1030902926: ['#cfd3d3', 6, '+'], w111308378: ['#8f5545', 1, '-'],
  // Enerhaugen: Smedgata in taupe, orange and red-brown, the old home in pink over cream, and Borggata.
  w111378031: ['#a3968a', 9, '-', SLATE], w111378050: ['#cc6e2c', 9, '-', TILE], w111378044: ['#b05a38', 9, '-', TILE], w111378034: ['#e0cc8c', 9, '-'], w33492156: ['#cfa9a4', 1, '-#e6e2cc', '#5a4a48'], w111378033: ['#e6dfc4', 9, '-', TILE], w111378035: ['#e6dfc4', 9, '-', TILE], w111378038: ['#e0d2a4', 9, '-', TILE],
  w1030902632: ['#dcc98a', 9, '-', TILE], w111378036: ['#e4dcb4', 1, '-', SLATE], w111378046: ['#e0d3ac', 1, '-#cfc39e', SLATE], w111378043: ['#d9dad6', 1, '-#a9aaa6', SLATE], w265786788: ['#94604e', 1, '-', , '3,#c9c4ba'], w111378041: ['#dcc794', 3, '-', SLATE], w111393634: ['#8f5a4a', 3, '-'], w111318101: ['#d9b98a', 5, '-'],
  // Åkebergveien, Sverres gate, Jens Bjelkes gate and Tøyen: brick and pale plaster, and towers of brown brick by Hagegata.
  w111394423: ['#e0c98a', 2, '-'], w111394424: ['#ece8da', 9, '-', SLATE], w111397147: ['#94523f', 10, '-#cfc6b0'], w111397225: ['#d9b56a', 9, '-'], w111397157: ['#d8c9a0', 9, '-'], w111397171: ['#4a78b0', 9, '-'], w608439002: ['#d8c48a', 1, '-'], w608438998: ['#a9a69c', 13, '-'],
  w111394421: ['#a2432f', 3, '-'], w111399580: ['#dca63a', 3, '-', SLATE], w111399587: ['#dca63a', 3, '-', SLATE], w111391019: ['#8a4a3c', 1, '-', , '2,#c9cfc6'], w111391044: ['#8a4a3c', 1, '-', , '2,#c9cfc6'], w84949163: ['#8a5c4a', 1, '-'], w84951165: ['#8a5c4a', 1, '-'], w84949801: ['#6e4a40', 2, '-'],
  w111402109: ['#a57a62', 1, '-', TILE, '4,#8a5f4c'], w111402107: ['#a57a62', 1, '-', TILE, '4,#8a5f4c'], w84950466: ['#6b4a3e', 2, '#5a4038'], w84950808: ['#6b4a3e', 6, '-', , '2,#dfe1de'], w111406507: ['#6b4a3e', 2, '-'], w111406529: ['#6b4a3e', 2, '-'], w111391022: ['#dfc27a', 9, '-', SLATE], w111391036: ['#dfae3c', 3, '-', SLATE],
  w111318093: ['#d8bd7a', 2, '-#d9a52e'], w111318090: ['#d8bd7a', 1, '-#d9a52e'], w111406484: ['#d98a5c', 9, '-#d5d3cc', TILE], w111406490: ['#d9905e', 12, '-#a3a09a', '#5e4a42'], w111436725: ['#cfcfca', 2, '-'], w133801633: ['#4b4e4c', 2, '-'],
  w111308383: ['#e3c98c', 1, '#8fa5ad'],
};
/** Eaves, rise and form where trees, a yard or a neighbour misled the survey. */
const HEIGHTS = { w83200157: [85, 0, 0], w1030903722: [52, 34, 2], w111376993: [70, 40, 2], w111373784: [210, 0, 0], w111378034: [90, 30, 1], w1030902760: [28, 0, 0], w111378047: [90, 20, 1], w1334575252: [300, 0, 0], w111089593: [125, 45, 2], w111283064: [34, 53, 2], w111283093: [48, 39, 2], w1030903735: [40, 0, 0], w111283079: [70, 30, 2] };
/** On the map, but no longer there, or no house at all. */
const GONE = [];

/** Drawn by hand in the game (OWN in src/world/areas/gronland/plan.ts and enerhaugen/plan.ts): the five blocks of Enerhaugen and St. Hallvard kirke, and three mosques (Olympen shares its way with its neighbour). */
export const MODELLED = [104515692, 104515697, 104515700, 104515696, 111318100, 33491576, 111394416, 111308430, 111283053];
export const GRONLAND = { houses, shops, numbers, SEEN, LIKE: {}, HEIGHTS, GONE };

/** The lawns round the blocks of Enerhaugen, which OpenStreetMap has not drawn: between its streets, as on photographs (their edges are judged). Streets, paths and houses are laid over them. */
const LAWNS = [
  [[2232, 597], [2249, 603], [2250, 622], [2252, 638], [2259, 652], [2262, 664], [2249, 673], [2226, 700], [2212, 704], [2197, 698], [2204, 682], [2215, 665], [2226, 652], [2214, 642], [2198, 628], [2206, 612]],
  [[2286, 530], [2300, 516], [2330, 504], [2385, 486], [2398, 494], [2371, 536], [2361, 556], [2352, 559], [2338, 597], [2318, 592], [2281, 590], [2279, 580]],
  [[2264, 626], [2270, 618], [2285, 606], [2316, 603], [2341, 608], [2330, 637], [2318, 666], [2296, 665], [2280, 659], [2267, 645]],
];
/** Puts the lawns among the ways of the map. Call before `buildWorld`. */
export function lawns(index) {
  LAWNS.forEach((ring, k) => {
    const ids = ring.map(([x, z], i) => { const [lat, lon] = unproject(x, z), id = `lawn-${k}-${i}`; index.set(`node/${id}`, { type: 'node', id, lat, lon }); return id; });
    index.set(`way/lawn-${k}`, { type: 'way', id: `lawn-${k}`, nodes: [...ids, ids[0]], tags: { landuse: 'grass' } });
  });
}
