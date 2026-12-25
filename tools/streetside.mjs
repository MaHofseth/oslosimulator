// Houses beside the tram tracks that no other list knows of: the middle of town, Frogner, Briskeby and Bogstadveien, Bislett to Gaustadalléen, and Lakkegata to Sinsen. Every stretch has its
// number in tools/streetside.json, where there is for each house, after its OpenStreetMap id: the stretch, eaves and rise of the roof in decimetres
// and its form (0 flat, 1 hips, 2 gables, 3 mansard), measured in Kartverket's models of the ground and of all that stands on it (dtm1 and dom1,
// December 2026, CC BY 4.0); ten times the storeys (OpenStreetMap, ODbL); and what kind of building it is (Matrikkelen - Bygningspunkt, Kartverket,
// CC BY 4.0: 14x flats, 31x offices, 32x shops, 18x garages, 61x schools), 0 where nothing is known.
// `shops` and `numbers` are where OpenStreetMap has shops and house numbers. Names, doors' colours and what is not in SEEN are made up to fit.
import { readFileSync } from 'node:fs';

const ALONG = JSON.parse(readFileSync(new URL('streetside.json', import.meta.url), 'utf8'));

const SLATE = '#4a4c50', DARK = '#3a3b3e', TILE = '#8a4a3a', COPPER = '#7fa596';
/**
 * As seen on photographs: wall; kind of front (src/world/houses/fronts.ts); ground floor (a colour, or + for the wall's own, with shops, a - before
 * it with windows instead); roof; balconies towards the street (every nth bay, colour); colour of the bay windows.
 */
const SEEN_ALONG = {
  // Nationaltheatret, Vika and Stortingsgata: plaster under slate, grey stone, and offices of glass, concrete and dark metal.
  w90768977: ['#d8b878', 9, '#c9a890'], w118749662: ['#e3cf87', 14, '-', SLATE], w44278263: ['#7d7f7e', 1, '#3a3a38'], w44278278: ['#4d4f52', 2, '+'], w90768997: ['#b5654a', 10, '#8a938c'], w90966482: ['#dfe0da', 13, , '#8fbcae'],
  w90966487: ['#d8cbb4', 9, '-'], w90967648: ['#6e6c68', 12, '+'], w111767399: ['#45484a', 2], r13931022: ['#9a5a44', 1, '#8f8778'], w669476284: ['#dcc9a0', 12, '+'], w669476295: ['#5f3e36', 1, '#8a8780'], w669476303: ['#c9c6bc', 13, '#4b4a47'],
  w669476328: ['#a7a39a', 12, '#6d6c69'], w669476339: ['#a9b0b8', 1, '#2f2f33'], w990841933: ['#b9b5ab', 13, '#2e2c2b'], w1040907175: ['#cdb48a', 9, '#a98f6c'], w669476279: ['#e8e6dc', 1, '#3c3d3b'], w111767401: ['#dccf9a', 9],
  w111767410: ['#b1afa9', 13, '#8e8d88'], w669476277: ['#9a7565', 12, '#8a6658'], w1041214392: ['#4d3f33', 15, '#3a3027'], r9312427: ['#4d3f33', 15, '#3a3027'],
  // Kvadraturen, from Akersgata to Skippergata: some low plastered houses of before 1850 among banks and offices in sandstone, brick and concrete.
  w111833890: ['#e0a93f', 14, '-'], w112506337: ['#cfc3a8', 12, '+'], w112504968: ['#8f4a3c', 10], w112504977: ['#c9ae7e', 12, '+'], r9312396: ['#7d4238', 10, '#3c2f2b'], w112506343: ['#c3c9b8', 6, '+'], w112509651: ['#9d9a90', 12],
  r9312414: ['#3f4446', 15], r9312424: ['#d9c7b0', 12], w35813882: ['#c9923a', 9, '#3a3b36', SLATE], w904425601: ['#8f9c86', 9, '#3f4a42', SLATE], w1040907170: ['#e9e7df', 9, '#4b4c4c'], r9313002: ['#a9a9a2', 13, '#6d6e6b'],
  w112236639: ['#8c93b8', 14, '#8e8f96'], w1040313980: ['#8b88a5', 9, '+'], w112500559: ['#c9b795', 9, '+'], w112500570: ['#c3b8a6', 1, '+'], w112500573: ['#cdbf9f', 9], w669476272: ['#d9a63a', 14, '-'], w669476311: ['#dba944', 9, '-'],
  r8596225: ['#dba944', 9, '-'], w112195497: ['#dba944', 9, '-'], w1040907120: ['#b4653f', 3, '-'], w1041214361: ['#ddcf9f', 14], r9312399: ['#8f8571', 12, '+'], r9312416: ['#b3a68f', 12, '+'],
  // Jernbanetorget, Storgata and Nybrua.
  w112195499: ['#9a5f4c', 10, '#a39a8c', COPPER], w112495409: ['#59636a', 15, '#2f3436'], w8874969: ['#d3bd8f', 6, '#6f6a5f'], w131419742: ['#d6c08e', 6, '#3d3f40'], w112237559: ['#9d9f98', 2, '#7c7f7c'], w112195502: ['#a9563a', 10, '-', SLATE],
  w110198933: ['#b9955e', 1, '#8d7a5e'], w112236653: ['#b9b7b0', 13], w112401108: ['#7d5a48', 1, '-'], w909075862: ['#d8d2c6', 6], w1255962939: ['#c55a2c', 5, '-'],
  // Briskeby and Riddervolds plass, and up Uranienborgveien.
  w132690912: ['#e6c98a', 9, '-#9a9682', SLATE], w132690940: ['#cf9a78', 10, '-#d8d4c8', , '3,#d9d4c8'], w132691913: ['#e2dfd6', 9, '-'], w129367160: ['#ded6c2', 9], w129367183: ['#e6ddc6', 9], w129367158: ['#dcd8cc', 9], w110387785: ['#e6d3a0', 5, '-'],
  w129367181: ['#b4b3b1', 9, '-'], w129376617: ['#c9cba8', 9, , TILE], w129376621: ['#ddd5c4', 9, , , '3,#d9d4c8'],
  // Bogstadveien to Majorstuen: shops all the way, many bay windows, and brick at the corners.
  w120082981: ['#d3b486', 1, '+', DARK, , '#d3b486'], w128824944: ['#8a4a3c', 1], w128825350: ['#d99c7a', 9, '+'], w128825378: ['#cf9f62', 9, '#d8cfbd', , , '#cf9f62'], w128825594: ['#b08f74', 9], w128825595: ['#dcd3b4', 9, '#4a4a46', TILE],
  w128846243: ['#d9b98c', 1, '+', DARK, , '#6f5040'], w128846250: ['#cfb27e', 1, '#4a4f50', , , '#cfb27e'], w472380914: ['#cfcbb4', 1, '+', , '3,#c4c0ab'], w671348241: ['#5e5650', 2, '+'], w128824968: ['#e0b45c', 9], w128799184: ['#b9b8b2', 9],
  w128799178: ['#b98a5c', 10, '#dcc9a0', , '3,#d9d4c8'], w128799182: ['#b5523c', 10, '#e0b95a'], w128799193: ['#dfbd62', 1], w128799199: ['#ddc9a8', 9, '#dfb98c', , '3,#d9d4c8'],
  // Ruseløkka, Henrik Ibsens gate and Inkognitogata.
  w28330456: ['#6f7573', 13, '-'], w89545552: ['#dcd8ce', 9, '#5b5c60'], w89545562: ['#d8cfa0', 9, '+'], w89545571: ['#cfc8c2', 9, '#5a5553'], w90768965: ['#d9d391', 9, '#8a8560'], w90768976: ['#b9c2c4', 9, '-'],
  w90768996: ['#c98a68', 10, '#c9c7c2', DARK, '4,#c9c7c2'], w118749690: ['#e3cf95', 14, '-', SLATE], w132766102: ['#e9e5dc', 9, '-'], w132766105: ['#e6d8a2', 9], w132766110: ['#e6e2d4', 9], w132766127: ['#d3d1ca', 1], w132766130: ['#e6d892', 9, '-'],
  w132766137: ['#a9a9ac', 9], w132766141: ['#dcc396', 9], w132841722: ['#cf9a58', 10, , SLATE, '4,#cfc4ae', '#cf9a58'], w1040016664: ['#8a6a5f', 13, '#b8b0a0'], w668983364: ['#d5c8b0', 9],
  // Solli, Niels Juels gate, Bygdøy allé and Frogner plass.
  w88180055: ['#e3ddd0', 1, '#8a8580'], w88267398: ['#dfe3e6', 9], w88267402: ['#dccfae', 9], w88270532: ['#cdc7ba', 9, '-'], w88270534: ['#e3cb88', 9, '#d3b98a'], w88270537: ['#ece4cf', 9, '+', SLATE, '4,#d9d4c8'],
  w88561794: ['#d0745c', 10, '#cfcdc8', , '4,#cfcdc8', '#d0745c'], w88561795: ['#b5705a', 10, '-#ddd2a8'], w88561796: ['#cfa596', 9], w88580264: ['#bdbcba', 9, '#5a5c60'], w88580301: ['#dccba4', 9, '#d6d2c6'], w88580306: ['#e6e4dc', 9, '-'],
  w88639612: ['#e2d7b4', 9, , '#7a4a40'], w132766725: ['#e6d9b8', 9, , TILE], w132873850: ['#d9963a', 5, '-', DARK], w132873859: ['#e6c772', 9, '-', DARK], w132873905: ['#d3d0c8', 9], w132873920: ['#e0d9c2', 9, , SLATE],
  w1039892592: ['#e0deda', 9, , , , '#e0deda'], w132966238: ['#dcc4b8', 7, '-#8e3f34'], w133328197: ['#d9cdae', 9], w1039892745: ['#a9705a', 1, '#b39a86', '#6d7a70'], w88051955: ['#dedcd4', 2, '-'], w133325187: ['#e0b095', 1, , , '3,#e0d6c8'], w116971012: ['#a9a294', 2, '-'],
  // Gaustadalléen: the dark new house of the life sciences, a laboratory clad in grey metal, and an institute of red brick.
  w1055397248: ['#3b3b3d', 2, '-'], w59721153: ['#8d979e', 2, '-'], w59832551: ['#a4604a', 2, '-'],
  // Toftes gate: light plaster of the 1890s on the east side, across from a new block of grey brick with a dark foot and balconies of glass.
  w113133337: ['#a9a7a2', 6, '#43474b', , '3,#5c7578'], w113135320: ['#cbbd9b', 9, '-'], w113135329: ['#c4c0b4', 9, '-'], w113135328: ['#c9c3b3', 9, '-'], w113135314: ['#c8b48c', 9, '-'],
  // Dronning Eufemias gate: a slim house of red-brown brick with few windows, the big office of charcoal brick, white flats over a foot of glass.
  w369144228: ['#8f6354', 6, '#4a3c37'], w711320523: ['#55575b', 6, '#3a3c40'], w727490337: ['#e4e6e4', 6, '#46525a'],
  // Holtet: a long low house behind dark laths on the wall by the track, and the row of grey plaster with roofs of dark metal at Holtveien 26.
  w991734542: ['#6f625a', 5, '-'], w991730685: ['#a2a4a7', 1, '-', '#54575b'], w991730686: ['#a2a4a7', 1, '-', '#54575b'],
  // Axel Flinders vei: a white row with long bands of windows. Kongsveien: a kindergarten below the road, of which one sees a wide roof of brown-red tiles.
  w991740314: ['#e3e0d7', 2, '-'], w824112399: ['#dcd3bd', 5, '-', '#7f4a40'],
  // Skarpsno: two old houses of plaster that are offices, and garages in their gardens (colours from tools/west.mjs; fronts judged).
  w134571508: ['#e2dac8', 9, '-', '#4b4c50'], w669285317: ['#e0d3ac', 9, '-', '#4b4c50'], w669285300: ['#e6d48f', 1, '-', '#8a8d90'], w134571502: ['#e3dfd2', 1, '-', '#4b4c50'],
  // Hoff: the old factory with shops in its foot, and the kindergarten in the slope (colours from tools/west.mjs; fronts judged).
  w137692419: ['#c9c5ba', 2, '#7d3a30'], w221951296: ['#e9e4d6', 5, '-'],
  // Sollerud and Lilleaker: a workshop, and a low building with a shop (colours from tools/west.mjs; fronts judged).
  r9032384: ['#b7b2a6', 3, '-'], w150418072: ['#dcdad4', 2, '#4d5154', '#77736a'],
  // Skøyen: a low white store with garage doors, and the closed stop by the track, all in perforated steel (front 2 has no windows on a house this small).
  w1021633365: ['#dedcd6', 2, '-', '#77736a'], w415324960: ['#8b8d8e', 2, '-'],
  // Jar: the little station house of grey boards under red tiles, a shed of metal across the tracks, the big log house above them with a white foot and turf on its roof,
  // and the yellow row in Vidars vei under the trees behind (seen from far; garages in OpenStreetMap, terraced houses in the register).
  w1032782982: ['#a9aaa7', 5, '-', '#a5502f'], w1031919465: ['#a9b2ac', 2, '-'], w286819358: ['#4a3a30', 5, '-#d8d6d0', '#62634a'], w286819406: ['#d9b052', 5, '-', '#3b3b3d'], w286819371: ['#d9b052', 5, '-', '#3b3b3d'],
  // Bekkestua: a yellow block of flats with white bands and a storey set back, and a dark low pair behind the yellow fence of Bærumsveien.
  w133284092: ['#e3bd5e', 6, '-', '#5b5e60', '4,#e8e6df'], w282781043: ['#4b443f', 5, '-', '#45413e'],
};
/** Judged one by one from their twins, their neighbours and their size, as no photograph shows them: like SEEN, but counted with the judged. */
const LIKE_ALONG = {
  // Thorvald Meyers gate 12 to 16: new flats round one yard. Marcus Thranes gate: flat roof and low storeys of the 1930s.
  w756761754: ['#c3beb3', 6], w1031708945: ['#c3beb3', 6], w171967653: ['#b9b4aa', 6, '-'], w113509492: ['#d8c48f', 1, '-'],
  // Bjølsen Valsemølle: brick, concrete and a silo, like the parts of the mill that photographs show.
  w1031708929: ['#9a5544', 3, '-'], w113586557: ['#8f8778', 1, '-'], w113586550: ['#b5b2a6', 1, '-'],
  // The tall block at Grefsenveien 47, the wooden rows of Bjerkealléen, Grefsenveien and Lettvintveien, and the houses of Grefsentunet.
  w38732356: ['#8a5443', 1, '-'], w106966395: ['#e3dcc8', 5, '-', '#4b4c50'], w49301575: ['#d8cfae', 5, '-', '#4b4c50'], w81584730: ['#dfd3b0', 5, '-', '#4b4c50'],
  w106962753: ['#e0d6bd', 1, '-'], w106962769: ['#e0d6bd', 1, '-'], w106962779: ['#d9c9a4', 1, '-'], w106962785: ['#d9c9a4', 1, '-'],
  // Holtveien 26: the other half of the row, and Rosendalsveien 22 and houses about it, which are garages in OpenStreetMap.
  w991730687: ['#a2a4a7', 1, '-', '#54575b'], w991730688: ['#a2a4a7', 1, '-', '#54575b'], w991730050: ['#e8e4d8', 5, '-'], w991730054: ['#e8e4d8', 5, '-'], w991730053: ['#5f564c', 5, '-'], w991730052: ['#5f564c', 5, '-'],
  w991738745: ['#5f564c', 5, '-', '#3b3b3d'], w991738809: ['#dfc07c', 1, '-', '#3b3b3d'], w991740482: ['#e6dcbf', 5, '-', '#3b3b3d'], w991737523: ['#ebe9e3', 5, '-', '#54575b'], w991739232: ['#d8d3c6', 6, '-'],
  // Behind the shops at Holtet, in the park of Middelalderparken and below Kongsveien.
  w991735562: ['#d8d2c5', 1, '-'], w115901274: ['#a9a297', 1, '-', '#54575b'], w108257191: ['#6b4a39', 5, '-', '#3b3b3d'],
  // Bærumsveien: the twins of the two above.
  w133284094: ['#e3bd5e', 6, '-', '#5b5e60', '4,#e8e6df'], w282781038: ['#4b443f', 5, '-', '#45413e'],
  // Bekkestuveien: wooden houses of the last fifty years, the pairs alike.
  w282799246: ['#e9e6dd', 5, '-', '#3b3b3d'], w282799210: ['#8d4a3c', 5, '-', '#3b3b3d'], w282799304: ['#6a5140', 5, '-', '#54575b'], w282799281: ['#e6dcbf', 5, '-', '#4b4c50'], w282799283: ['#e6dcbf', 5, '-', '#4b4c50'],
  w282799285: ['#5f564c', 5, '-', '#3b3b3d'], w282799269: ['#dfc07c', 5, '-', '#7c4436'], w282799231: ['#c9c7bf', 5, '-', '#3b3b3d'], w1032953959: ['#c9c7bf', 5, '-', '#3b3b3d'], w282799259: ['#ebe9e3', 5, '-', '#4b4c50'],
  w1032953960: ['#ebe9e3', 5, '-', '#4b4c50'], w282799151: ['#7d8a86', 5, '-', '#3b3b3d'], w1032954528: ['#7d8a86', 5, '-', '#3b3b3d'], w282799252: ['#5a4334', 5, '-', '#3b3b3d'], w282799158: ['#efece4', 5, '-', '#7c4436'],
  w1032954328: ['#d8d3c6', 5, '-', '#4b4c50'],
  // Jar: Vidars vei and Jarveien.
  w286819463: ['#e6dcbf', 5, '-', '#3b3b3d'], w1032783169: ['#ebe9e3', 5, '-', '#3b3b3d'], w286819374: ['#e3e1da', 6, '-'], w286819395: ['#6a4a38', 5, '-', '#3b3b3d'],
  // Lilleaker: kindergarten in Vestveien.
  w226746622: ['#94483b', 5, '-', '#3b3b3d'],
  // Furulund: terraced houses in Bestumveien and pairs in Vækerøveien, whose other halves the map knows (under 60 m², which has windows only with front 5).
  w223462932: ['#d8d3c6', 5, '-', '#4b4c50'], w1021631959: ['#d8d3c6', 5, '-', '#4b4c50'], w1021631960: ['#d8d3c6', 5, '-', '#4b4c50'], w1021631962: ['#d8d3c6', 5, '-', '#4b4c50'], w223462911: ['#d8d3c6', 5, '-', '#4b4c50'], w1021631961: ['#d8d3c6', 5, '-', '#4b4c50'],
  w222978310: ['#ebe9e3', 5, '-', '#4b4c50'], w222978307: ['#ebe9e3', 5, '-', '#4b4c50'], w1021631329: ['#5f564c', 5, '-', '#38393b'], w1021631400: ['#e3cf9a', 5, '-', '#4b4c50'],
  // Thune and Nobels gate: an office in a garden, and the lodge of a big villa.
  w133466777: ['#dcd6c6', 2, '-', '#4b4c50'], w134055644: ['#e6e1d4', 1, '-', '#4b4c50'],
  // Skillebekk: a house in a yard, and three kindergartens: a long new one, a wooden one, and one in an old villa.
  w134571503: ['#d9cdb2', 5, '-', '#4b4c50'], w134563622: ['#cfc8ba', 2, '-'], w134377663: ['#8f4438', 5, '-', '#3b3b3d'], w669285234: ['#e2d8bf', 9, '-'],
};
/** On the map still, but neither the survey nor a photograph of 2025 shows a house there: at Oslo Hospital. */
const GONE_ALONG = [111556676];
/** Without a window: the round silos of the mill at Bjølsen. */
const BLIND = [113586550];
/** Eaves, rise and form by hand, where a yard, a tower or trees misled the survey. */
const HEIGHTS_ALONG = { w112506343: [170, 40, 0], w90966482: [170, 30, 1], w1039892592: [185, 32, 1], w132844465: [152, 36, 1], w669529759: [230, 0, 0], w112401108: [270, 0, 0], w112237559: [302, 0, 0], w112236681: [150, 30, 1], w1039892581: [10, 0, 0], w111833901: [69, 0, 0], w1055397248: [180, 0, 0], w115013613: [30, 0, 0], w1023061807: [72, 0, 0], w115013636: [117, 25, 1], w1031362566: [42, 0, 0], w1040313751: [32, 0, 0], w59706814: [68, 0, 0],
  w369144228: [390, 0, 0], w711320523: [285, 0, 0], w727490337: [300, 0, 0], w991734542: [33, 0, 0], w991740314: [60, 0, 0], w991735562: [93, 0, 0], w991730685: [64, 21, 2], w991730686: [64, 21, 2], w991730687: [64, 21, 2], w991730688: [64, 21, 2],
  w991738745: [62, 21, 2], w991738809: [62, 20, 2], w991730050: [66, 0, 0], w991730054: [66, 0, 0], w991730053: [70, 0, 0], w991730052: [74, 0, 0], w991740482: [62, 24, 2], w991737523: [62, 18, 2], w824112399: [30, 57, 1], w991739232: [60, 0, 0],
  w115901274: [32, 14, 1], w108257191: [27, 16, 2],
  w107726591: [98, 15, 1], w59869912: [45, 0, 0], w106966395: [52, 34, 2], w106970840: [50, 50, 1], w113875855: [30, 0, 0],
  w669285317: [112, 35, 1], w669285300: [45, 25, 1], w134571502: [26, 10, 2], w137692419: [80, 0, 0], w221951296: [68, 18, 1], w150418072: [55, 0, 0], w1021633365: [27, 0, 0], w415324960: [35, 0, 0],
  w1032782982: [26, 22, 1], w1031919465: [32, 0, 0], w286819358: [62, 26, 2], w286819406: [47, 22, 2], w286819371: [47, 20, 2], w133284092: [140, 28, 3], w133284094: [140, 28, 3], w282781043: [60, 10, 2], w282781038: [60, 10, 2],
  w282799246: [43, 24, 2], w282799210: [44, 24, 2], w282799304: [32, 22, 2], w282799281: [64, 22, 2], w282799283: [64, 22, 2], w282799285: [33, 36, 2], w282799269: [58, 22, 2], w282799231: [59, 26, 2], w1032953959: [59, 26, 2],
  w282799259: [54, 31, 2], w1032953960: [54, 31, 2], w282799151: [55, 29, 2], w1032954528: [55, 29, 2], w282799252: [39, 30, 2], w282799158: [51, 30, 2], w1032954328: [46, 19, 2],
  w286819463: [69, 24, 1], w1032783169: [50, 21, 2], w286819374: [71, 0, 0], w286819395: [29, 34, 2], w226746622: [30, 20, 1],
  w223462932: [79, 10, 2], w1021631959: [79, 10, 2], w1021631960: [79, 10, 2], w1021631962: [79, 10, 2], w223462911: [80, 10, 2], w1021631961: [80, 10, 2],
  w222978310: [70, 26, 2], w222978307: [70, 26, 2], w1021631329: [73, 24, 2], w1021631400: [73, 21, 2],
  w133466777: [62, 10, 1], w134055644: [40, 15, 1], w134571503: [80, 28, 2], w134563622: [88, 0, 0], w134377663: [26, 34, 2], w669285234: [108, 0, 0] };

/** What houses nobody has looked at may be painted, as often as it turns up among those above: old plaster, brick, stone and concrete, flats of the 1930s and later, boards, and sheds. */
const PLASTER = ['#d8cfa0', '#dcd8cc', '#e6ddc6', '#d9cdae', '#e0c88a', '#cfc8c2', '#dcc396', '#d3d1ca', '#e3cb88', '#cfa88a', '#c9c2ae', '#e6e2d4', '#d5c8b0', '#b9b8b2', '#dccba4', '#d99c7a', '#c3cbc4', '#e0d9c2', '#b4b3b1'], BRICK = ['#b5654a', '#a5583f', '#b98a5c', '#c07a5a', '#94503e'];
const STONE = ['#a7a39a', '#cfc3a8', '#9d9a90', '#b3a68f', '#c9b795', '#b1afa9'], CONCRETE = ['#b9b5ab', '#a9a9a2', '#c9c6bc', '#8a7a70', '#d6d4cc', '#7d7f7e'], FLATS = ['#e0d6bc', '#d9cdb0', '#a9705a', '#e6e2d4', '#cbbfa2', '#e0b095', '#cfcbb4', '#b98a6a'], BOARDS = ['#e9e5da', '#d9b56a', '#e3d9bd', '#8f3f33', '#c9cbbd'], SHED = ['#8d877c', '#6b4a39', '#b9b3a6', '#75473b', '#d9d5ca', '#4f5a52'];
const FEET = ['#7c7d7b', '#8a857b', '#6d5b4c', '#a19c8f', '#4f5150', '#b9b2a2'], ROOFS = [SLATE, DARK, TILE, SLATE, '#5f6668', '#7a4638'], LIST = { 1: FLATS, 2: CONCRETE, 3: BRICK, 5: BOARDS, 6: FLATS, 7: BRICK, 8: PLASTER, 9: PLASTER, 10: BRICK, 11: PLASTER, 12: STONE, 13: CONCRETE, 14: PLASTER, 15: CONCRETE };
const SHOPFRONT = ['#2b2f33', '#2f4a3e', '#3a2a24', '#5a2a2a', '#26405a', '#37474a', '#1f1f21', '#6b6458', '#46606e'], CLOTH = ['#7d2433', '#2f5a44', '#e0d8c4', '#2b2d30', '#30506a'], DOOR = ['#6b4a34', '#3f5a48', '#7a3a2e', '#2e3a4a', '#4a4038', '#5a5f60'], GARAGE = ['#e6e3da', '#8f8a80', '#6b4a39', '#4f5a5a', '#b9b3a6'];
/** What a shop has in its windows and what may stand over them (WARES and SIGNS_OF in src/world/houses/streetfront.ts), after tools/lokka.mjs. */
const TRADE = [
  [/^(cafe|coffee|ice_cream|tea)$/, 0, [20, 0]], [/^(bakery|pastry|confectionery|chocolate)$/, 1, [16, 1]], [/^(restaurant|fast_food)$/, 4, [8, 10, 15, 30, 9]], [/^(bar|pub|nightclub)$/, 4, [5, 14]], [/^hairdresser$/, 6, [2, 17, 27]], [/^(beauty|massage|cosmetics|tattoo|perfumery)$/, 6, [28]],
  [/^(clothes|boutique|fashion_accessories|bag|department_store)$/, 7, [31, 7, 19]], [/^shoes$/, 10, [31]], [/^(books|stationery|copyshop)$/, 3, [4]], [/^florist$/, 5, [6, 18]], [/^(supermarket|convenience|greengrocer|deli|butcher|kiosk|seafood|alcohol|health_food)$/, 8, [26, 9, 30]],
  [/^(interior_decoration|furniture|gift|houseware|lighting|kitchen|antiques)$/, 6, [29]], [/^(art|gallery|photo)$/, 6, [21]], [/^optician$/, 9, [13]], [/^(jewelry|watches)$/, 9, [25]], [/^toys$/, 6, [23]], [/^(sewing|tailor|fabric)$/, 2, [24, 7]], [/^(dentist|doctors|clinic|pharmacy|veterinary)$/, 11, [22]],
];

const r1 = (v) => Math.round(v * 10) / 10;
/** A number from 0 to 1 for each question about a house, always the same. */
const luck = (id, k) => { let h = Math.imul((id % 2147483647) + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
/** The sun of the game makes strong colours stronger: bricks and plaster are taken a little towards grey (tools/intown.mjs). */
const faded = (css, much = 0.24) => { const v = [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)), grey = (v[0] * 2 + v[1] * 5 + v[2]) / 8; return `#${v.map((q) => Math.round(q + (grey - q) * much).toString(16).padStart(2, '0')).join('')}`; };
const seg = (x, z, ax, az, bx, bz) => { const l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)); return [Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z), t]; };
const inside = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** The bearing a wall looks to, in degrees from north. */
const bearing = (w) => Math.round((Math.atan2(w.nx, -w.nz) * 180) / Math.PI);

/** Things by squares of 30 m, to find those near a place. */
class Grid {
  cells = new Map();
  add(x0, z0, x1, z1, thing) { for (let i = Math.floor(Math.min(x0, x1) / 30); i <= Math.floor(Math.max(x0, x1) / 30); i++) for (let j = Math.floor(Math.min(z0, z1) / 30); j <= Math.floor(Math.max(z0, z1) / 30); j++) { const k = `${i}_${j}`; if (this.cells.has(k)) this.cells.get(k).push(thing); else this.cells.set(k, [thing]); } }
  *near(x, z, by = 0) { for (let i = -by; i <= by; i++) for (let j = -by; j <= by; j++) yield* this.cells.get(`${Math.floor(x / 30) + i}_${Math.floor(z / 30) + j}`) ?? []; }
}

/** The kind of front a house has by its use and the height of its storeys, where no photograph shows it: until about 1900 they were high, and in the flats of the 1930s and later low. */
function frontOf(id, { eaves, storeys, type, small, size, street, stretch, rise }) {
  const tall = storeys ? eaves / storeys : 3.4, kind = Math.floor(type / 10), flats = type >= 140 && type < 160, work = kind >= 23 && kind < 60, r = luck(id, 2), old = luck(id, 10) < (stretch ? 0.15 : 0.3) ? 10 : 9;
  if (small) return 5;
  if (kind === 67) return eaves > 7 ? 8 : 5;
  if (stretch > 1 && kind === 62 && (type !== 621 || size > 900)) return eaves > 12 ? 13 : 2; // of the university and the hospital
  if (kind === 61 || kind === 62) return eaves < 6.5 ? 5 : tall > 3.6 ? 7 : 2;
  if (size < 360 && eaves < 9 && type < 140) return eaves > 7 ? 9 : 5;
  if (kind === 43) return 2; // a car park
  if (kind === 23 || kind === 24) return r < 0.5 ? 3 : 1;
  if (flats && stretch === 4 && (rise < 1.4 || eaves < 9.2)) return 1; // from Torshov outwards flat roofs and low houses are from after 1920
  if (flats) return !street ? 11 : stretch > 1 && storeys && storeys < 3 ? 1 : tall >= 3.4 || (tall >= 3.1 && storeys < 6) ? old : tall < 2.95 && storeys > 5 && r < 0.4 ? 6 : 1;
  if (!work) return eaves > 8 ? (tall > 3.5 ? 12 : 1) : 2;
  return eaves < 8 ? (r < 0.5 ? 1 : 2) : tall >= 3.75 ? (r < 0.3 ? 12 : old) : tall >= 3.35 ? (r < 0.45 ? 13 : r < 0.75 ? 12 : 1) : r < 0.45 ? 13 : r < 0.8 ? 2 : 1;
}

/** Writes what is known and judged of the houses into the map before it is built. Those in `except` are drawn by hand, and those that another list has a front for are left as they are. The list is that of the houses beside the tracks, or another like it (tools/gronland.mjs). */
export function streetside(index, geo, area, except, { houses, shops, numbers, SEEN, LIKE, HEIGHTS, GONE } = { ...ALONG, SEEN: SEEN_ALONG, LIKE: LIKE_ALONG, HEIGHTS: HEIGHTS_ALONG, GONE: GONE_ALONG }) {
  const built = new Grid(), roads = new Grid(), list = [], count = { seen: 0, judged: 0 };
  for (const e of index.values()) {
    const t = e.tags; if (!t) continue;
    if (t.building && t.building !== 'no') for (const { outer, holes } of geo.polygons(e) ?? []) { const xs = outer.map((p) => p[0]), zs = outer.map((p) => p[1]); built.add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), { e, outer, holes }); }
    if (e.type === 'way' && /^(residential|living_street|tertiary|secondary|primary|unclassified|pedestrian|service)$/.test(t.highway ?? '') && t.tunnel !== 'yes') { const p = geo.line(e), lane = t.highway === 'service'; for (let i = 1; i < p.length; i++) roads.add(...p[i - 1], ...p[i], [...p[i - 1], ...p[i], lane]); }
  }
  const stands = (x, z, not) => { for (const b of built.near(x, z)) if (b.e !== not && inside(x, z, b.outer) && !b.holes.some((h) => inside(x, z, h))) return true; return false; };
  const road = (x, z, lanes = false) => { let d = 1e9; for (const s of roads.near(x, z, 1)) if (lanes || !s[4]) d = Math.min(d, seg(x, z, s[0], s[1], s[2], s[3])[0]); return d; };

  for (const id of GONE) { const e = index.get(`way/${id}`); if (e?.tags) e.tags = { ...e.tags, building: 'no' }; }
  for (const [key, had] of Object.entries(houses)) {
    const id = +key.slice(1), e = index.get(`${key[0] === 'w' ? 'way' : 'relation'}/${id}`), [stretch, , , , levels, type] = had, [eaves, rise, form] = HEIGHTS[key] ?? had.slice(1); if (!e?.tags || except.has(id) || e.tags['x:f']) continue;
    const whole = geo.polygons(e) ?? []; if (!whole.length) continue; let ring = whole[0].outer.slice(); if (Math.hypot(ring[0][0] - ring.at(-1)[0], ring[0][1] - ring.at(-1)[1]) < 0.01) ring.pop();
    if (ring.reduce((a, [x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]; return a + x * v - u * z; }, 0) < 0) ring = ring.reverse(); // out of the wall from p to q is then (dz, -dx)
    const walls = ring.map(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length], l = Math.hypot(bx - ax, bz - az) || 1e-6, nx = (bz - az) / l, nz = -(bx - ax) / l, clear = (t, d) => !stands(ax + (bx - ax) * t + nx * d, az + (bz - az) * t + nz * d, e), mx = (ax + bx) / 2, mz = (az + bz) / 2, here = road(mx, mz), free = clear(0.5, 0.8) && clear(0.5, 3);
      return { ax, az, bx, bz, l, nx, nz, free, street: l > 1.5 && free && here < 20 && road(mx + nx * 3, mz + nz * 3) < here - 1.4 && [2, 4, 6].every((d) => clear(0.5, d)) };
    });
    const size = area(ring); list.push({ key, id, e, t: e.tags, stretch, size, eaves: eaves / 10, rise: rise / 10, form, storeys: levels / 10, type, walls, ring, one: whole.length === 1, small: !(HEIGHTS[key]?.[0] > 45) && (size < 60 || /garage|shed|carport/.test(e.tags.building)), // some small houses are garages on the map
      street: walls.some((w) => w.street && w.l > 3), sold: 0 });
  }

  // Shops first: a house with some of them has shops along its whole foot. Then a door at every house number.
  const fronts = list.flatMap((h) => h.walls.filter((w) => w.street && w.l > 2.1 && !h.small && h.one).map((w) => Object.assign(w, { h, n: Math.max(1, Math.round(w.l / 2.6)), bays: [] })));
  const wallAt = (x, z, reach, least) => { let best, d = reach; for (const w of fronts) { if (w.l < least || Math.abs(w.ax - x) > 90 || Math.abs(w.az - z) > 90) continue; const [far, t] = seg(x, z, w.ax, w.az, w.bx, w.bz), q = inside(x, z, w.h.ring) ? far * 0.5 : far; if (q < d) { d = q; best = { w, i: Math.min(w.n - 1, Math.floor(t * w.n)) }; } } return best; };
  const near = (w, i) => [0, 1, -1, 2, -2, 3, -3].map((d) => i + d).find((k) => k >= 0 && k < w.n && !w.bays[k]);
  shops.forEach(([x, z, what], n) => {
    const f = wallAt(x, z, 16, 2.1), i = f && near(f.w, f.i); if (i === undefined) return; const [, wares, names] = TRADE.find(([q]) => q.test(what)) ?? [0, 11, [-1]], { w } = f, shop = { kind: 1, css: pick(SHOPFRONT, luck(n, 1)), wares, names, cloth: luck(n, 4) < (wares === 0 || wares === 4 ? 0.5 : 0.15) ? pick(CLOTH, luck(n, 5)) : undefined };
    w.h.sold++; const wide = wares === 8 ? 4 : luck(n, 6) < 0.45 ? 3 : 2; for (let k = i; k < i + wide && k < w.n && !w.bays[k]; k++) w.bays[k] = shop;
  });
  for (const [x, z] of numbers) {
    const f = wallAt(x, z, 14, 3.4), i = f && near(f.w, f.i); if (i === undefined || f.w.bays.some((q, k) => q?.kind > 1 && Math.abs(k - i) < 3)) continue;
    f.w.bays[i] = { kind: f.w.n >= 5 && luck(Math.round(x * 7 + z), 1) < 0.25 && !f.w.bays.some((q) => q?.kind === 3) ? 3 : 2, css: pick(DOOR, luck(f.w.h.id, 6)) };
  }

  const hung = [], painted = [], signed = (x, z, names) => { const sign = names.find((n) => n >= 0 && !hung.some((o) => o[2] === n && Math.hypot(o[0] - x, o[1] - z) < 120)) ?? -1; hung.push([x, z, sign]); return sign; };
  for (const h of list.sort((a, b) => (SEEN[b.key] ? 1 : 0) - (SEEN[a.key] ? 1 : 0))) {
    const { id, t, small, type } = h, seen = SEEN[h.key], [wall, front = frontOf(id, h), foot, roof, rail, bays] = seen ?? LIKE[h.key] ?? [], [x, z] = h.ring[0], beside = painted.filter((o) => Math.hypot(o[0] - x, o[1] - z) < 40).map((o) => o[2]); count[seen ? 'seen' : 'judged']++;
    let css = wall; for (let k = 1; !css || (!wall && k < 12 && beside.includes(css)); k++) css = pick(small ? SHED : LIST[front], luck(id, k * 5)); painted.push([x, z, css]);
    const ground = foot ?? (small || !h.street ? '-' : h.sold > 1 || (h.sold && h.stretch === 0) ? (luck(id, 3) < 0.55 ? pick(FEET, luck(id, 4)) : '+') : luck(id, 3) < 0.25 && front !== 9 && front !== 10 ? `-${pick(FEET, luck(id, 4))}` : '-'), tone = /#/.test(ground) ? faded(ground.replace('-', '')) : undefined;
    const kind = Math.floor(type / 10), use = small || BLIND.includes(id) ? 4 : type >= 110 && type < 130 ? 1 : type >= 130 && type < 140 ? 2 : type >= 140 && type < 160 ? 3 : kind >= 20 && kind < 60 ? 5 : kind === 67 ? 8 : kind >= 60 && kind < 90 ? 7 : h.size < 300 && h.eaves < 9 ? 1 : 3; // USE in src/world/houses/roofplan.ts
    const eaves = small ? (h.eaves < 1.2 ? 1 : Math.min(4.5, Math.max(2.2, h.eaves))) : h.eaves, // some garages are built into the ground, and only their lid is seen
      main = h.walls.filter((w) => w.street).sort((a, b) => b.l - a.l)[0], pieces = [], things = [], fine = h.walls.filter((w) => w.h);
    if (small && h.one && (!type || type === 181 || type === 182) && eaves > 2.1 && h.size > 11 && h.size < 260) garage(h, pieces, road);
    if (fine.length && !fine.some((w) => w.bays.some((q) => q?.kind > 1))) { const w = fine.reduce((a, b) => (b.l > a.l ? b : a)), i = near(w, w.n >> 1); if (i !== undefined && w.l > 3.4) w.bays[i] = { kind: 2, css: pick(DOOR, luck(id, 6)) }; } // everybody has a door
    for (const w of fine) {
      const at = (q) => [r1(w.ax + (w.bx - w.ax) * q), r1(w.az + (w.bz - w.az) * q)];
      for (let i = 0; i < w.n; ) { const q = w.bays[i]; let j = i + 1; if (!q) { i = j; continue; } while (j < w.n && w.bays[j] === q) j++; const s = [q.kind, ...at(i / w.n), ...at(j / w.n), q.css]; if (q.kind === 1) { s.push(q.wares, signed(...at((i + j) / 2 / w.n), q.names)); if (q.cloth) s.push(q.cloth); } pieces.push(s); i = j; }
      if (bays && w.l > 9) { const n = Math.max(1, Math.round(w.l / 11)), low = 4.4; for (let i = 0; i < n; i++) things.push([5, ...at((i + 0.5) / n), 2.6, r1(h.eaves - low - 0.9), faded(bays), bearing(w), r1(low - h.eaves)]); }
    }
    const up = h.form !== 0 && h.rise > 0.5;
    h.tags = {
      ...t, height: `${eaves}`, 'building:colour': faded(css), 'x:f': `${front}`, 'x:g': ground[0] === '-' ? '1' : '2', 'x:y': `${use + 10 * [1, 3, 2, 5][h.form]}`, ...(tone && { 'x:gc': tone }), 'x:r': up ? `${h.rise}` : undefined, 'x:rc': up ? roof ?? pick(ROOFS, luck(id, 8)) : undefined, 'x:rs': up && h.form === 2 ? '1' : undefined, // older lists may have guessed a roof
      ...(rail && main && { 'x:b': `${rail},${bearing(main)}` }), ...(things.length && { 'x:t': JSON.stringify(things) }), ...(pieces.length && { 'x:s': JSON.stringify(pieces) }),
    };
  }
  for (const h of list) h.e.tags = h.tags; // when all are done, since the walls ask for each other's houses
  return count;
}

/** Doors in the side of a garage that cars can get to: its narrow side if it is for one car, else as many as there is room for along it. */
function garage(h, pieces, road) {
  const side = h.walls.filter((w) => w.free && w.l > 2.5).map((w) => ({ w, d: road((w.ax + w.bx) / 2 + w.nx * 2, (w.az + w.bz) / 2 + w.nz * 2, true) + (h.size < 32 ? Math.max(0, w.l - 4) * 3 : Math.max(0, 6 - w.l) * 3) })).sort((a, b) => a.d - b.d)[0]?.w; if (!side) return;
  const n = Math.min(8, Math.max(1, Math.floor(side.l / 2.8))), at = (q) => [r1(side.ax + (side.bx - side.ax) * q), r1(side.az + (side.bz - side.az) * q)], css = pick(GARAGE, luck(h.id, 9)); for (let i = 0; i < n; i++) pieces.push([5, ...at(i / n), ...at((i + 1) / n), css]);
}
