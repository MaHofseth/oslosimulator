import type { House } from '../karljohansgate/houses';
import type { Crown, GableKind } from './parts';
import type { Name } from './textures';

type At = readonly [x: number, z: number];
/** A house along line 11. What the plain house of Karl Johans gate does not have is hung on it at the place on the map nearest to its wall. */
export interface Home extends Omit<House, 'names' | 'turret'> {
  turret?: House['turret'];
  /** What the walls are made of, if not painted render or red brick. */
  skin?: 'buff' | 'wood';
  signs?: readonly (readonly [Name, x: number, z: number])[];
  /** Bay window on a corner from the first floor up, how far it goes on over the eaves, and what is on top of it. */
  corners?: readonly (readonly [x: number, z: number, top: Crown, over: number, css: string])[];
  /** The same in the middle of a wall, with its width. */
  bows?: readonly (readonly [x: number, z: number, w: number, top: Crown, over: number, css: string])[];
  /** Gables over the eaves: where, how wide and how high. */
  gables?: readonly (readonly [x: number, z: number, w: number, h: number, kind?: GableKind])[];
  /** Columns of balconies, one on every upper floor: where and how wide, and the colour of the parapet if it is not an iron railing. */
  decks?: readonly (readonly [x: number, z: number, w: number, css?: string, round?: boolean])[];
  doors?: readonly At[];
  /** A roof sloping to all sides, this high, in the colour of `tile`. */
  hip?: number; tile?: string;
  /** Roofs with gables in the house's own frame, seen from the street: left, front, right, back, height, and which way the ridge runs. */
  roofs?: readonly (readonly [u0: number, v0: number, u1: number, v1: number, rise: number, ridge: 'in' | 'along'])[];
}

const SLATE = '#666b70', BLACK = '#26282b', WHITE = '#f3f0e7', COPPER = '#7fa894', CLOTH = '#2c5f46';

/** Bogstadveien: shops below and flats above. Colours and features are from photographs; "guessed" marks what they did not show. */
const SHOPS: readonly Home[] = [
  // Right-hand side on the way to town: the even numbers.
  { id: 129148706, floors: 4, css: '#cb9c50', trim: '#93503d', front: '#8c4636', band: BLACK, letters: '#f3e6c0', signs: [['DEN GAMLE MAJOR', -686, -1133], ['INTEROPTIK', -695, -1138], ['GATE OF INDIA', -708, -1138]], show: ['cafe', 'dim', 'cafe'], awning: BLACK, arches: true, slate: SLATE, dormer: 2, rise: 4, corners: [[-701, -1142, 'gable', 1.6, '#cb9c50']], decks: [[-689, -1135, 2.6], [-711, -1134, 2.6]] },
  { id: 129148703, floors: 5, storey: 3.2, style: 'smooth', css: '#ebe0c6', trim: '#f2ead6', band: '#a83228', letters: '#ffffff', signs: [['LOS TACOS', -672, -1125]], show: ['cafe'], awning: '#b13a2d', pane: 'cross', decks: [[-675, -1127, 2.4, '#e2d7bd'], [-666, -1122, 2.4, '#e2d7bd']] },
  { id: 129148712, floors: 4, css: '#d0705a', trim: WHITE, front: '#a5402f', band: '#8e3527', letters: '#ffffff', signs: [['DIGG PIZZA', -654, -1115]], show: ['cafe', 'bags'], slate: SLATE, dormer: 2, corners: [[-638, -1103, 'dome', 2.2, '#8d9b99']], gables: [[-644, -1109, 4.6, 3.6, 'curved']], decks: [[-655, -1115.5, 2.6]] },
  { id: 129149048, floors: 3, storey: 3.7, css: '#c8cac7', trim: '#e7e7e2', band: '#3b3e41', letters: '#ffffff', signs: [['BELLAS HUS', -614, -1091]], show: ['bags', 'books'], slate: SLATE, dormer: 2, decks: [[-616, -1092, 2.6], [-608, -1087.5, 2.6]] },
  { id: 129149042, floors: 4, css: '#e4c15e', trim: '#f4eedd', front: '#3c3f42', band: '#3c3f42', letters: '#ffffff', signs: [['BRILLELAND', -590, -1077.5], ['SANTA ROSA', -602, -1085]], show: ['jewels', 'cafe'], slate: SLATE, dormer: 2, corners: [[-583, -1071, 'crest', 0.9, WHITE]] },
  { id: 129149791, floors: 4, css: '#efe6d2', trim: '#faf6ea', band: '#f0ece0', letters: '#1c2f6b', signs: [['SYNSAM', -558, -1059]], show: ['jewels', 'dim'], slate: SLATE, dormer: 2, decks: [[-566, -1063, 2.8], [-557, -1058.5, 2.4]] },
  { id: 129149794, floors: 4, css: '#ece1c6', trim: '#b4693f', band: '#7c2f2a', letters: '#ffe9b8', signs: [['SPILLBAREN', -546, -1052]], show: ['cafe', 'dim'], slate: SLATE, rise: 2.6 },
  { id: 1742892, skin: 'buff', floors: 4, storey: 3.7, css: '#f0dab4', trim: '#eadcbe', style: 'pilaster', arches: true, band: '#3a322b', letters: '#f2dfb0', signs: [['GUNNAR ØYE', -529, -1041.5]], slate: '#696e72', dormer: 2, corners: [[-520, -1035, 'spire', 3, COPPER]], bows: [[-536.5, -1045.5, 3.6, 'spire', 2, COPPER]], decks: [[-529, -1041, 5.2]] },
  { id: 129247154, floors: 3, storey: 3.7, css: '#efe1b2', trim: WHITE, band: '#27352e', letters: '#f1d99a', signs: [['THE HIGHBURY PUB', -502, -1009.5], ['LES DEUX', -489, -1010.5], ['BAGORAMA', -484, -1004]], show: ['cafe', 'fashion', 'bags'], slate: SLATE, dormer: 2, rise: 4.2, corners: [[-493, -1015, 'round', 1.2, '#efe1b2']] },
  { id: 129247132, floors: 4, css: '#efe7cf', trim: '#8f4837', band: BLACK, letters: '#ffffff', signs: [['NORRØNA', -479.5, -999], ['KICKS', -471, -988.5]], show: ['fashion', 'jewels'], slate: SLATE, dormer: 2, decks: [[-475, -994, 2.8]] },
  { id: 129247145, floors: 7, storey: 3.05, style: 'smooth', css: '#dfa99d', trim: '#e9c6bb', front: '#7d4034', band: '#6b362c', letters: '#ffffff', signs: [['SMOOTHIE EXCHANGE', -467, -969], ['SAPATOS', -473, -976.5], ['DELI', -461, -961]], show: ['cafe', 'bags', 'kiosk'], decks: [[-474, -977.5, 2.2, '#efe4db'], [-467.5, -969.5, 2.2, '#efe4db'], [-461, -961.5, 2.2, '#efe4db']] },
  { id: 129247135, floors: 4, css: '#d8b59f', trim: '#8f6049', front: '#44474a', band: '#3a3d40', letters: '#ffffff', signs: [['LINDEX', -433, -940], ['VITUSAPOTEK', -439.5, -947.5], ['ARK', -444, -953]], show: ['fashion', 'dim', 'books'], slate: SLATE, dormer: 2, decks: [[-445, -954, 2.6], [-435, -942, 2.6]] },
  { id: 129247161, skin: 'buff', floors: 4, storey: 3.5, style: 'bands', pane: 'ribbon', css: '#e6c186', trim: '#cfa767', band: '#7a5a34', letters: '#ffffff', signs: [['TILBORDS', -436, -923], ['SØSTRENE GRENE', -428, -917]], show: ['bags', 'books', 'slab'] },
  { id: 129247157, floors: 7, storey: 3.05, style: 'smooth', css: '#efbb35', trim: '#f6dc8a', front: '#f1efe8', band: '#f1efe8', letters: '#25282c', signs: [['DRESSMANN', -407.5, -893], ['BOOTS', -414.5, -901.5], ['TELENOR', -421, -910]], show: ['fashion', 'jewels', 'slab'] },
  { id: 9308450, floors: 7, storey: 3.05, style: 'grid', pane: 'cross', css: '#b5c3cc', trim: '#e3e8ea', band: '#2f4a7a', letters: '#ffffff', signs: [['NARVESEN', -375, -851], ['BAKER BRUN', -382, -860], ['NILLE', -390, -870]], show: ['books', 'cafe', 'bags'], bay: 3 },
  { id: 129247315, floors: 5, storey: 3.2, style: 'smooth', css: '#eee3c6', trim: '#d8c79e', band: '#27407f', letters: '#ffffff', signs: [['CLAS OHLSON', -357.5, -829], ['VIC', -369, -843.5]], show: ['slab', 'fashion'], slate: '#7d8486', rise: 2.6, decks: [[-363, -836, 5, '#f6f1e2', true]] },
  { id: 129247323, floors: 3, storey: 3.6, wall: 'brick', css: '#e0b7a2', trim: '#eee2c8', band: '#eee2c8', letters: '#1f2023', signs: [['MATCH', -339, -821.5]], slate: '#696e72', dormer: 2, corners: [[-331, -811, 'round', 1, '#eee2c8']], bows: [[-342, -825.5, 3.2, 'flat', 0, '#eee2c8']] },
  { id: 116386886, floors: 7, storey: 3.05, style: 'smooth', css: '#c99a5c', trim: '#dcb981', band: BLACK, letters: '#ffffff', signs: [['CUBUS', -325, -789], ['CARLINGS', -317, -779]], show: ['fashion'] },
  { id: 116386889, floors: 7, storey: 3.05, style: 'smooth', pane: 'cross', css: '#46507e', trim: '#5d6794', front: '#2b2f45', band: '#2b2f45', letters: '#ffffff', signs: [['THON HOTEL', -311, -770], ['CUTTERS', -304.5, -762], ['EL CAMINO', -299, -754.5]], show: ['slab', 'dim', 'cafe'], decks: [[-297, -752.5, 3, '#d9dde6'], [-309, -768, 2.4, '#d9dde6']] },
  { id: 116386916, floors: 2, storey: 4.3, shop: 5.4, style: 'pilaster', pane: 'tall', css: '#b4b7b4', trim: WHITE, arches: true, band: BLACK, letters: '#ffffff', signs: [['ZARA', -262, -727]], show: ['fashion'], slate: '#5d6365', rise: 2.4, bay: 3.1, gables: [[-262, -727, 9, 3.4]] },
  { id: 116268946, floors: 3, css: '#c9ccca', trim: WHITE, band: '#54585b', letters: '#ffffff', signs: [['FOLLESTAD', -232, -696]], slate: SLATE, dormer: 2, corners: [[-239, -702, 'gable', 1.4, '#e8e9e5']] },
  { id: 116268940, floors: 4, css: '#ecdfbd', trim: '#faf4e2', band: '#efe9d8', letters: '#3a2b22', signs: [['CHANGE', -223, -686], ['EMBLA BUNADER', -221, -671], ['EL AROMA', -230, -657]], show: ['fashion', 'fashion', 'cafe'], slate: SLATE, dormer: 1, rise: 3.2, corners: [[-217, -679, 'tower', 2.6, '#f4eedd']], bows: [[-229.5, -657.5, 3.2, 'flat', 0, '#f4eedd']] },
  // Left-hand side: the odd numbers, and Valkyrie plass.
  { id: 116315837, round: true, floors: 3, storey: 3.7, css: '#ab3d31', trim: '#e6d9c8', front: '#f1efe8', band: '#f1efe8', letters: '#b3262b', signs: [['APOTEK', -673, -1143.5], ['FALAFEL N JUICE', -674, -1158.5]], show: ['slab', 'dim'], slate: '#33403b', dormer: 1, rise: 3.8, corners: [[-681, -1150, 'dome', 1.6, '#33403b']] },
  { id: 116315838, round: true, floors: 3, style: 'bands', pane: 'ribbon', css: '#b7b8b3', trim: '#cfd0ca', band: '#4c5053', letters: '#ffffff', signs: [['NIKITA', -655, -1166]], show: ['slab', 'dim', 'cafe'] },
  { id: 116315829, floors: 2, storey: 5, style: 'pilaster', pane: 'tall', bay: 3.6, css: '#c8c6bf', trim: '#f0eee7', arches: true, band: '#5c6062', letters: '#ffffff', signs: [['BRUN OG BLID', -648, -1128.5]], show: ['dim'], slate: SLATE, rise: 2.8, gables: [[-651, -1130, 10, 3.8]] },
  { id: 116315851, floors: 3, css: '#d9c096', trim: '#f2e7cd', band: '#3f5a45', letters: '#ffffff', signs: [['MAJORSTUEN BLOMSTER', -633, -1120]], show: ['bags', 'books'], slate: SLATE, dormer: 2, corners: [[-625, -1116, 'spire', 1.4, '#5d6468']] }, // colour guessed
  { id: 116315834, round: true, skin: 'buff', floors: 3, css: '#eecb94', trim: '#f1e4c8', band: '#8c2f2a', letters: '#ffffff', signs: [['VALKYRIEN SKO', -594, -1141]], show: ['bags'], slate: SLATE, dormer: 2 },
  { id: 415270740, floors: 0, css: '#3e6a4d', trim: '#3e6a4d', shop: 3.1, front: '#3e6a4d', band: '#2f533b', letters: '#f5ecd0', signs: [['VALKYRIEN GRILL', -546, -1072]], show: ['cafe'] },
  { id: 128799194, round: true, floors: 4, css: '#c2ced6', trim: '#eef0ef', band: '#4b3a30', letters: '#f3e6c0', signs: [['KAFFEBRENNERIET', -535, -1097]], show: ['cafe'], slate: SLATE, dormer: 2, decks: [[-536, -1098, 2.6]] },
  { id: 128799190, round: true, floors: 3, storey: 3.7, css: '#ece1c8', trim: '#f8f2e1', band: '#8b2331', letters: '#ffffff', signs: [['VINMONOPOLET', -521, -1081], ['& OTHER STORIES', -513.5, -1071.5]], show: ['slab', 'fashion'], arches: true, slate: SLATE, rise: 2.6, decks: [[-517, -1076, 2.6]] },
  { id: 128799181, floors: 3, css: '#cfc8ba', trim: '#ddd7ca', shop: 3.6, show: ['dim'] }, // behind the others; colour guessed
  { id: 128799179, floors: 3, css: '#e7c768', trim: WHITE, band: '#f3f0e7', letters: '#24262a', signs: [['ARKET', -503, -1052]], show: ['fashion', 'cafe'], slate: SLATE, dormer: 2, corners: [[-498, -1047, 'gable', 1.4, WHITE]] },
  { id: 128824953, floors: 3, storey: 3.6, css: '#ccccc7', trim: '#e8e7e1', band: '#2b2d30', letters: '#ffffff', signs: [['BIK BOK', -479, -1023], ['GULLBORGEN', -472, -1014]], show: ['fashion', 'jewels'], slate: SLATE, dormer: 2, corners: [[-483, -1029, 'dome', 1.8, '#59544a']] },
  { id: 128824994, floors: 3, storey: 3.6, css: '#c5c8c8', trim: '#e6e7e4', front: '#595e62', band: '#4d5256', letters: '#ffffff', signs: [['ELKJØP', -466, -1006.5], ['SUBWAY', -461, -1000], ["KITCH'N", -456, -993.5]], show: ['slab', 'cafe', 'bags'], slate: SLATE, dormer: 2, corners: [[-453, -990, 'dome', 1.8, '#93b8a9']] },
  { id: 128824949, floors: 6, storey: 3.1, style: 'smooth', css: '#b6b8b4', trim: '#d2d3ce', front: '#3a4a40', band: '#742c28', letters: '#ffffff', signs: [['HAKONE', -437.5, -971], ['LETT', -430, -961.5]], show: ['cafe', 'dim'], decks: [[-437, -970, 8, '#cfd1cc'], [-427.5, -958, 6, '#cfd1cc']] },
  { id: 128824948, floors: 3, storey: 3.6, css: '#edca5f', trim: WHITE, band: '#1d2a44', letters: '#ffffff', signs: [['GANT', -419, -948]], show: ['fashion'], slate: SLATE, dormer: 2, corners: [[-413, -942, 'crest', 0.6, WHITE]] },
  { id: 128824964, floors: 7, storey: 3.05, style: 'smooth', css: '#ecc54c', trim: '#f4dc8e', band: '#3b4a41', letters: '#ffffff', signs: [['RITUALS', -392.5, -915], ['OLIVIERS & CO', -398, -922]], show: ['jewels', 'bags'], awning: CLOTH, decks: [[-401, -925, 4.6, '#f1d678'], [-393.5, -916.5, 7, '#f1d678']] },
  { id: 128824947, floors: 4, storey: 3.2, style: 'smooth', css: '#f0eee7', trim: '#dcdad2', front: BLACK, band: BLACK, letters: '#ffffff', signs: [['LAGERHAUS', -388, -907.5]], show: ['books', 'bags'] },
  { id: 128825366, floors: 3, storey: 3.6, style: 'bands', pane: 'ribbon', css: '#4c4640', trim: '#6a625a', band: '#2a2725', letters: '#ffffff', signs: [['NORLI', -373.5, -889], ['MUSTI', -366, -880]], show: ['books', 'bags'] },
  { id: 671348254, floors: 4, css: '#c99b89', trim: '#f2ece0', style: 'pilaster', band: '#4a2f28', letters: '#f2dfb0', signs: [['FLYING TIGER', -362, -875], ['THE BROKER', -355.5, -866.5]], show: ['books', 'cafe', 'cafe'], slate: SLATE, dormer: 2, gables: [[-359, -871, 6, 3.6, 'curved']] },
  { id: 671348252, floors: 4, css: '#e29d58', trim: WHITE, band: '#f3efe4', letters: '#272a2d', signs: [['TRAKTØREN', -350.5, -859.5], ['BYTIMO', -344.5, -852]], show: ['bags', 'fashion'], slate: SLATE, dormer: 2, corners: [[-340, -847, 'crest', 0.8, WHITE]] },
  { id: 671348242, floors: 3, storey: 3.6, css: '#d1ccc1', trim: '#e8e4da', band: '#1d2e4a', letters: '#ffffff', signs: [['DAVID-ANDERSEN', -325.5, -829.5], ['SAMSONITE', -319, -821]], show: ['jewels', 'bags'], slate: SLATE, dormer: 2, corners: [[-330, -835, 'flat', 0, '#e8e4da']] },
  { id: 128825371, floors: 3, storey: 3.6, css: '#cacbc7', trim: '#ad5941', band: '#e8b3bd', letters: '#1d1d1f', signs: [['VARSITY HEADWEAR', -315, -815], ['JOE & THE JUICE', -307, -805]], show: ['fashion', 'cafe'], slate: SLATE, dormer: 2, corners: [[-302, -801, 'gable', 1, '#cacbc7']] },
  { id: 128825375, floors: 3, storey: 3.6, pane: 'dark', css: '#ebe9e3', trim: '#d4d2cb', band: '#2c2e31', letters: '#ffffff', signs: [['POLARN O. PYRET', -289, -783], ['HESTRA', -281.5, -773.5]], slate: SLATE, dormer: 2 },
  { id: 128825370, floors: 3, storey: 3.6, css: '#b63b30', trim: '#e7c469', band: '#8d2b24', letters: '#f3dc92', signs: [['HEGDEHAUGENS JERNVAREHANDEL', -273, -762]], show: ['books', 'fashion'], slate: SLATE, rise: 2.6 },
  { id: 128825349, floors: 7, storey: 3.05, style: 'smooth', css: '#f1efe9', trim: '#dfddd5', band: '#3c3f6b', letters: '#ffffff', signs: [['KJELL & COMPANY', -263.5, -753.5], ['TELIA', -256, -744.5]], show: ['slab', 'dim'] },
  { id: 128825348, floors: 4, css: '#f1eee5', trim: '#fffdf6', band: '#f1eee5', letters: '#26282b', signs: [['FLEWÉ', -250.5, -738], ['MESSAGE', -243.5, -730.5]], slate: SLATE, dormer: 2, corners: [[-238, -726, 'crest', 0.8, '#eddfb9']] },
  { id: 128825593, floors: 3, storey: 3.8, css: '#efebe1', trim: '#8f4233', slate: '#a5503a', dormer: 1, rise: 5, show: ['dim', 'slab'], gables: [[-212, -698.5, 8.5, 6.4, 'stepped']], turret: [-223.5, -714.5, 3, 4.2, 9, '#7b8487'] },
  { id: 128846247, floors: 3, storey: 3.6, css: '#dccaa6', trim: '#eee2c8', band: BLACK, letters: '#ffffff', signs: [['GINA TRICOT', -180, -673], ['GARBO', -172, -664]], slate: SLATE, dormer: 2, gables: [[-180, -673, 8, 5.6]], bows: [[-172, -664, 3.2, 'flat', 0, '#4b443f']] },
  { id: 116315314, floors: 4, css: '#cfd1ce', trim: '#e9eae7', band: '#2e3a35', letters: '#f1dfae', signs: [['OSLO MIKROBRYGGERI', -215, -653], ['TATLER', -203.5, -664], ['PANDURO', -196, -657]], show: ['cafe', 'fashion', 'books'], slate: SLATE, dormer: 2, corners: [[-206, -666, 'gable', 1.2, '#e9eae7']] },
];

/** Holtegata, Briskebyveien and Riddervolds gate: tenements, most of them with a shop only here and there. */
const FLATS: readonly Home[] = [
  { id: 116315305, home: true, shop: 1, floors: 3, storey: 3.6, css: '#ecdfbf', trim: WHITE, front: '#9c9e9c', slate: SLATE, dormer: 2, corners: [[-239, -608, 'crest', 0.6, WHITE]], doors: [[-228, -631], [-236, -618]] },
  { id: 116268942, home: true, shop: 1.1, floors: 4, css: '#cf9a7e', trim: WHITE, front: '#a5948a', slate: SLATE, dormer: 2, doors: [[-239, -640]], decks: [[-239, -640, 2.6]] }, // colour guessed
  { id: 116268956, home: true, shop: 1.1, floors: 4, css: '#d9c28c', trim: WHITE, front: '#a59f90', slate: SLATE, dormer: 2, doors: [[-249, -623]], bows: [[-252.5, -617, 3.2, 'flat', 0, '#efe5c9']] }, // colour guessed
  { id: 116268949, home: true, shop: 1.1, floors: 4, css: '#c4ccc8', trim: WHITE, front: '#8f9592', slate: SLATE, dormer: 2, corners: [[-257, -611, 'dome', 1.6, '#4c5458']], doors: [[-275, -606]] }, // colour guessed
  { id: 108570400, home: true, shop: 1.1, floors: 4, storey: 3.3, css: '#e2cfa6', trim: '#f6efdd', front: '#a89e8c', slate: SLATE, dormer: 2, corners: [[-250, -594, 'gable', 1, '#f0e4c8']], doors: [[-258, -585]] },
  { id: 668983369, home: true, shop: 1.2, floors: 3, storey: 3.7, css: '#e0b04e', trim: WHITE, front: '#b7b0a2', style: 'pilaster', pane: 'cross', slate: '#3f4346', dormer: 3, rise: 4, decks: [[-268, -574, 3, '#f3f0e7'], [-283, -556, 3, '#f3f0e7']], doors: [[-276, -564]] },
  { id: 108570411, home: true, shop: 1.1, floors: 3, css: '#d8c8a4', trim: '#f4ecd8', front: '#a39a88', slate: SLATE, dormer: 2, doors: [[-347, -478]] }, // colour guessed
  { id: 668983368, home: true, shop: 1.1, floors: 4, storey: 3.3, css: '#cbb48f', trim: '#f2e8d2', front: '#9a8e7a', slate: SLATE, dormer: 2, corners: [[-369, -452, 'spire', 1.2, '#4f575a']], doors: [[-361, -462]] }, // colour guessed
  { id: 116268955, home: true, shop: 1.1, floors: 3, css: '#dcb48f', trim: WHITE, front: '#a08a78', slate: SLATE, dormer: 2, corners: [[-383, -472, 'gable', 1, '#eadac4']], doors: [[-373, -481]] }, // colour guessed
  { id: 129367164, home: true, shop: 1.2, floors: 3, storey: 3.7, wall: 'brick', css: '#f6ddcf', trim: '#e6c88e', front: '#b5a68e', arches: true, slate: '#696e72', rise: 3, corners: [[-395, -458, 'gable', 1.2, '#e6c88e']], gables: [[-403, -448, 6, 3]], doors: [[-408, -442]] },
  { id: 129376623, home: true, shop: 1.1, floors: 4, css: '#d5bb97', trim: '#f2e8d3', front: '#9a8d7c', slate: SLATE, dormer: 2, corners: [[-586, -236, 'dome', 1.8, '#4c5458']], doors: [[-578, -246]], decks: [[-575, -249, 2.6]] }, // colour guessed
  { id: 132876524, floors: 5, storey: 3.1, style: 'smooth', wall: 'brick', css: '#b98a78', trim: '#8b5e50', band: '#4b3630', letters: '#ffffff', signs: [['REMA 1000', -607, -221], ['VINMONOPOLET', -607, -227]], show: ['slab', 'dim'] },
  { id: 132876526, home: true, shop: 1.1, floors: 4, css: '#d7cdb7', trim: WHITE, front: '#a09887', slate: SLATE, dormer: 2 }, // colour guessed
  { id: 132846076, floors: 3, css: '#c98f76', trim: '#f0e6d5', band: '#3a3432', letters: '#f3e6c0', signs: [['PERFECT HAIR', -581, -195]], show: ['dim', 'cafe'], slate: SLATE, dormer: 2, corners: [[-576, -187, 'crest', 0.8, '#f0e6d5']] }, // colour guessed
  { id: 132846075, home: true, shop: 1, floors: 3, storey: 3.3, css: '#e2d3ab', trim: WHITE, front: '#9f9888', slate: '#8a4a38', rise: 2.6, doors: [[-566, -174]] }, // colour guessed
  { id: 132846073, home: true, shop: 1.1, floors: 4, css: '#b9c1bb', trim: WHITE, front: '#8b918c', slate: SLATE, dormer: 2, doors: [[-558, -164]] }, // colour guessed
  { id: 132846080, floors: 4, css: '#e6d6b5', trim: '#f8f1df', band: '#2f3a44', letters: '#f3e6c0', signs: [['VADIO', -552, -153]], show: ['cafe'], slate: SLATE, dormer: 2 },
  { id: 124456523, floors: 5, storey: 3.1, style: 'smooth', css: '#c8c1b0', trim: '#dcd6c8', band: '#1f6b46', letters: '#ffffff', signs: [['JOKER', -537, -126], ['BÁNH MÌ', -544.5, -139]], show: ['slab', 'cafe', 'dim'], decks: [[-541, -133, 2.6, '#e4dfd2'], [-533, -119.5, 2.6, '#e4dfd2']] },
  { id: 132846038, floors: 4, storey: 3.2, style: 'smooth', css: '#eccb63', trim: '#f5e3a0', front: '#d0cdc3', band: '#d0cdc3', letters: '#3a2a20', signs: [['SVERRE SÆTRE', -527, -108], ['MOCCA', -522.5, -100], ['DUGG', -529, -81]], show: ['cafe', 'cafe', 'dim'], decks: [[-527.5, -109, 2, '#f0d77e'], [-523, -101, 2, '#f0d77e'], [-521, -91, 2.4, '#f0d77e']] },
  { id: 124456524, floors: 3, storey: 3.6, css: '#d9c7a2', trim: '#f3e9d2', band: '#2c3f3a', letters: '#f3e6c0', signs: [['FLANEUR', -505, -69]], show: ['cafe', 'books'], slate: SLATE, dormer: 2, corners: [[-510, -76, 'spire', 1, COPPER]] },
  { id: 124456521, home: true, shop: 1.2, floors: 4, css: '#cda07a', trim: '#f0e2cb', front: '#9b8470', slate: SLATE, dormer: 2, corners: [[-487, -35, 'dome', 1.8, COPPER]], gables: [[-493, -47, 6, 3.2, 'curved']], doors: [[-493, -47]] },
  { id: 132841721, floors: 4, css: '#e2cf9f', trim: WHITE, band: '#34414a', letters: '#ffffff', signs: [['BRISKEBY OPTIKK', -443, -42], ['CATHRINE HAMMEL', -460, -37], ['ZENIT', -465, -31]], show: ['jewels', 'fashion'], slate: SLATE, dormer: 2, corners: [[-456, -44, 'dome', 1.8, COPPER]] },
  { id: 668983397, home: true, shop: 1.2, floors: 4, css: '#b9aa98', trim: WHITE, front: '#8f8476', slate: SLATE, dormer: 2, doors: [[-426, -41]] }, // colour guessed
  { id: 132690909, home: true, shop: 1.2, floors: 4, css: '#cf9e77', trim: '#f3e8d6', front: '#9a8470', slate: SLATE, dormer: 2, corners: [[-442, -62, 'dome', 1.8, '#4c5458']], gables: [[-419, -59, 5, 3, 'curved']], doors: [[-419, -59]], bows: [[-430, -59.5, 3, 'crest', 0.4, '#e7cdb1']] }, // colour guessed
  { id: 132690915, home: true, shop: 1.2, floors: 4, css: '#eadfc4', trim: '#fbf6e7', front: '#b3aa96', style: 'pilaster', slate: SLATE, rise: 2.4, gables: [[-397, -56, 9, 2.4]], doors: [[-397, -56]], decks: [[-388, -55.5, 3], [-405, -56.5, 3]] },
  { id: 132841729, home: true, shop: 1.2, floors: 4, css: '#d3c5a8', trim: '#f5eeda', front: '#9f9684', slate: SLATE, dormer: 2, doors: [[-409, -40]], turret: [-396.5, -36.5, 2.4, 1.6, 5, SLATE] }, // colour guessed
  { id: 132841743, home: true, shop: 1.2, floors: 5, storey: 3.1, style: 'smooth', css: '#d8d5cc', trim: '#e9e6de', front: '#8d8b85', decks: [[-357, -26, 4, '#c6c3ba'], [-347, -20, 4, '#c6c3ba']], doors: [[-352, -23]] },
];

/** Houses that stand by themselves in a garden, with roofs of their own; the five of wood are from the 1880s. */
const VILLAS: readonly Home[] = [
  { id: 108522799, home: true, shop: 1.3, floors: 3, storey: 3.7, css: '#ecc765', trim: WHITE, front: '#8f9290', pane: 'cross', hip: 4, tile: SLATE, doors: [[-293, -577]], gables: [[-296, -574, 5, 2.4]], corners: [[-285, -585, 'tower', 1.8, '#ecc765']] },
  { id: 108522794, home: true, shop: 1.2, floors: 3, storey: 3.7, wall: 'brick', css: '#efb597', trim: '#e5cfa5', front: '#b1a38d', pane: 'cross', hip: 4.2, tile: SLATE, doors: [[-310, -555]], gables: [[-306, -561, 6, 3.6]] },
  { id: 108522801, home: true, shop: 1.1, floors: 2, storey: 3.8, css: '#e9c976', trim: WHITE, front: '#a39d8e', pane: 'cross', hip: 3.6, tile: '#696e72', doors: [[-330, -532]], gables: [[-330, -532, 6.4, 3.2, 'curved']] },
  { id: 108522800, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#e0aaa0', trim: WHITE, front: '#b5a79f', pane: 'cross', hip: 3, tile: SLATE, doors: [[-352, -506]], gables: [[-352, -506, 8.4, 2.6]] },
  { id: 108570402, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#efe0aa', trim: WHITE, front: '#aaa390', pane: 'cross', hip: 3.4, tile: '#696e72', doors: [[-304, -527]], bows: [[-300, -532, 4, 'tower', 2.2, '#efe0aa']] },
  { id: 108570399, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#f2f0e9', trim: '#ffffff', front: '#a8a59c', pane: 'cross', hip: 3.6, tile: SLATE, doors: [[-327, -500.5]], decks: [[-322, -506, 3.4]], gables: [[-322, -506, 5, 2.6]] },
  { id: 129367182, home: true, shop: 1, floors: 3, storey: 3, style: 'smooth', css: '#cfe0d0', trim: '#e6eee4', front: '#9aa39b', hip: 2.4, tile: '#6b4a3e', doors: [[-421, -427]], decks: [[-425, -423, 3.4, '#e6eee4']] },
  { id: 129367167, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#cfd2cf', trim: WHITE, front: '#989b98', pane: 'cross', hip: 3.6, tile: SLATE, doors: [[-436, -409]], corners: [[-441, -403, 'tower', 3, '#d8dad6']] },
  { id: 129367177, home: true, skin: 'wood', shop: 1, floors: 2, storey: 3.4, css: '#c4503c', trim: '#5c8a66', front: '#8f8a82', pane: 'cross', bay: 2.3, roofs: [[1.4, 0, 16, 20.5, 7, 'in'], [0, 11, 16.4, 20, 6.2, 'along']], tile: '#696e72', doors: [[-449.5, -392]], decks: [[-456, -385.5, 5, '#4f7a58']] },
  { id: 129367176, home: true, skin: 'wood', shop: 1, floors: 2, storey: 3.5, css: '#8a4a38', trim: '#c0493a', front: '#8f8a82', pane: 'cross', bay: 2.2, roofs: [[0.4, 0, 6.4, 20.9, 5.4, 'in'], [9.2, 0, 14.6, 20.9, 5, 'in'], [0.2, 4, 16.2, 17, 5, 'along']], tile: '#6d8f7c', doors: [[-475, -365]], decks: [[-475, -365, 3, '#c0493a']] },
  { id: 129367162, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#f0e4b6', trim: '#ffffff', front: '#a9a291', slate: SLATE, dormer: 2, rise: 3.4, doors: [[-489, -349]] },
  { id: 129376652, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#a9a3b4', trim: WHITE, front: '#85808c', slate: SLATE, dormer: 2, rise: 3.2, doors: [[-512, -322]] },
  { id: 129376609, home: true, skin: 'wood', shop: 1, floors: 2, storey: 3.4, css: '#a93a2c', trim: '#f2efe6', front: '#8f8a82', pane: 'cross', bay: 2.3, roofs: [[0, 0.9, 17.1, 14.5, 5.6, 'along'], [4.5, 0, 13.4, 9, 5.2, 'in'], [0, 10, 9.7, 21.4, 4.4, 'in']], tile: SLATE, doors: [[-527, -302]], decks: [[-527, -302, 6, '#f2efe6']] },
  { id: 129376631, home: true, skin: 'wood', shop: 1, floors: 2, storey: 3.5, css: '#34383a', trim: '#f3f1ea', front: '#8f8a82', pane: 'cross', bay: 2.2, roofs: [[0, 0, 6.3, 19, 6.4, 'in'], [9.6, 0, 16, 19, 6.4, 'in'], [0, 3.4, 16, 16, 5.4, 'along']], tile: '#6b7073', doors: [[-546, -282]] },
  { id: 129376620, home: true, skin: 'wood', shop: 1, floors: 2, storey: 3.5, css: '#cf9a3f', trim: '#f3efe2', front: '#8f8a82', pane: 'cross', bay: 2.3, roofs: [[0, 0.6, 18.7, 17.4, 5.4, 'along']], tile: SLATE, gables: [[-563.5, -261.5, 6.4, 4.6, 'curved']], doors: [[-563, -262]], bows: [[-566, -256, 4, 'flat', 0, '#2b2e30'], [-558, -266, 4, 'flat', 0, '#2b2e30']] },
  { id: 669210853, home: true, skin: 'wood', shop: 0.4, floors: 1, storey: 2.6, css: '#e9e2cb', trim: '#ffffff', front: '#9a958a', pane: 'cross', bay: 2.2, roofs: [[0, 0, 8, 6.4, 2.6, 'along']], tile: '#a2543c', doors: [[-600, -220]] },
  { id: 129376628, home: true, shop: 1, floors: 2, storey: 3.8, css: '#ddb864', trim: WHITE, front: '#d9d5c8', hip: 3, tile: SLATE },
  // Riddervolds gate and Inkognitogata.
  { id: 132691922, home: true, shop: 1, floors: 2, storey: 3.8, css: '#ead9b0', trim: WHITE, front: '#a89f8c', pane: 'cross', hip: 2.8, tile: '#696e72', doors: [[-343, -40]] },
  { id: 132691934, home: true, shop: 1, floors: 2, storey: 3.8, css: '#dfe0da', trim: WHITE, front: '#9c9c96', pane: 'cross', hip: 2.6, tile: '#696e72', doors: [[-334, -36]] }, // colour guessed
  { id: 132841709, home: true, shop: 1.1, floors: 3, storey: 3.6, css: '#f0e7cd', trim: '#ffffff', front: '#aaa18c', pane: 'cross', slate: SLATE, rise: 3, doors: [[-323, -8]] },
  { id: 13920122, home: true, shop: 1.4, floors: 4, storey: 3.6, css: '#f1efe7', trim: '#ffffff', front: '#c3c0b6', wall: 'stone', style: 'pilaster', pane: 'cross', slate: '#696e72', dormer: 2, rise: 3.4, turret: [-301.5, -23.5, 2.9, 2.4, 7.5, '#51565a'], gables: [[-314, -24, 6, 4.4, 'curved']], bows: [[-322.5, -29.5, 2.8, 'spire', 1, '#51565a']], doors: [[-310, -22]] },
  { id: 132841716, home: true, shop: 1.1, floors: 3, storey: 3.6, css: '#e6d2a6', trim: WHITE, front: '#a89e88', pane: 'cross', slate: SLATE, rise: 2.8, corners: [[-299, 15, 'dome', 1.2, '#53595d']], doors: [[-304, 6]] }, // colour guessed
  { id: 132766140, home: true, shop: 1.3, floors: 3, storey: 4, css: '#e8c98e', trim: '#f7eed8', front: '#b7a88c', pane: 'cross', style: 'pilaster', slate: '#5a6064', rise: 2, doors: [[-285, 32]] },
  { id: 132841720, home: true, shop: 1.1, floors: 3, storey: 3.4, css: '#f1efe8', trim: '#ffffff', front: '#a5a39b', slate: SLATE, dormer: 2, doors: [[-319, 30]] },
  { id: 668983406, home: true, shop: 1.1, floors: 4, storey: 3.3, css: '#eeece4', trim: '#ffffff', front: '#a5a39b', slate: SLATE, dormer: 2, turret: [-328.5, 51, 1.9, 1.4, 5.4, '#4f575a'], doors: [[-326, 44]] },
  { id: 132841764, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#d7c096', trim: WHITE, front: '#a09680', slate: SLATE, dormer: 2, doors: [[-345, 74]], gables: [[-345, 74, 6, 3]] }, // colour guessed
  { id: 132841725, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#c99a7d', trim: WHITE, front: '#a08a7a', slate: SLATE, dormer: 2, doors: [[-361, 94]] }, // colour guessed
  { id: 132766143, home: true, shop: 1.1, floors: 3, storey: 3.2, style: 'smooth', css: '#eeece5', trim: '#b8584a', front: '#a9a69c', pane: 'dark', hip: 2, tile: '#5a5f62' },
  { id: 132766100, home: true, skin: 'wood', shop: 1, floors: 3, storey: 3.2, css: '#d2a14b', trim: '#f2e8cf', front: '#989184', pane: 'cross', hip: 3.2, tile: '#696e72', gables: [[-311, 74, 7, 4.4]], decks: [[-311, 74, 5, '#f2e8cf']] },
  { id: 132766107, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#cfc5ae', trim: WHITE, front: '#9c9585', slate: SLATE, dormer: 2, doors: [[-331, 100]] }, // colour guessed
  { id: 132766113, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#e0aaa4', trim: WHITE, front: '#ab9a94', pane: 'cross', slate: SLATE, rise: 3, bows: [[-348, 120, 3.4, 'tower', 3.4, '#e0aaa4']] },
  { id: 836037901, home: true, shop: 1.2, floors: 3, storey: 3.7, css: '#f3f1ea', trim: '#ffffff', front: '#aeaba1', pane: 'cross', slate: '#3f4447', dormer: 2, rise: 4, gables: [[-381, 148, 7, 5, 'curved']], doors: [[-381, 148]] },
  { id: 132766375, home: true, shop: 1.1, floors: 2, storey: 3.7, css: '#f0e3b0', trim: WHITE, front: '#a9a18d', pane: 'cross', slate: '#8f4c39', rise: 3.2, gables: [[-389, 206, 6, 4]] },
  { id: 132766365, home: true, shop: 1.1, floors: 2, storey: 3.7, css: '#e3d5c0', trim: WHITE, front: '#a39a8a', pane: 'cross', slate: SLATE, rise: 3.2, gables: [[-391, 235, 4.4, 3.2]] }, // colour guessed
  { id: 132766142, home: true, shop: 1.1, floors: 4, css: '#c9a98a', trim: WHITE, front: '#988371', slate: SLATE, dormer: 2, doors: [[-365, 211]] }, // the row of five: colours guessed
  { id: 132766120, home: true, shop: 1.1, floors: 4, css: '#e0cd9e', trim: WHITE, front: '#a39a82', slate: SLATE, dormer: 2, doors: [[-367, 229]], decks: [[-367, 229, 2.8]] },
  { id: 132766122, home: true, shop: 1.1, floors: 4, storey: 3.6, css: '#b6bdb8', trim: WHITE, front: '#888e8a', slate: SLATE, dormer: 2, doors: [[-369, 244]], bows: [[-369.5, 248, 3, 'crest', 0.4, '#dfe2dd']] },
  { id: 132766131, home: true, shop: 1.1, floors: 4, storey: 3.6, css: '#d3a184', trim: WHITE, front: '#9c8272', slate: SLATE, dormer: 2, doors: [[-371, 261]], gables: [[-371, 261, 6, 3, 'curved']] },
  { id: 132766367, home: true, shop: 1.2, floors: 3, storey: 3.6, css: '#dcd3bd', trim: WHITE, front: '#a19a88', pane: 'cross', slate: SLATE, rise: 3.4, gables: [[-396, 277, 7, 3.6]], doors: [[-396, 277]] }, // colour guessed
  { id: 132766125, home: true, shop: 1.1, floors: 4, css: '#e6dcc3', trim: '#fbf7ea', front: '#a69e8b', slate: SLATE, dormer: 2, doors: [[-373, 281]], decks: [[-373, 281, 2.8]] },
  { id: 132766145, home: true, shop: 1.1, floors: 3, css: '#cbb38f', trim: WHITE, front: '#998b75', slate: SLATE, dormer: 2, doors: [[-375, 299]] },
  { id: 132766377, home: true, shop: 1.1, floors: 3, storey: 3.5, css: '#d9dcd6', trim: WHITE, front: '#9a9d97', pane: 'cross', slate: SLATE, rise: 3, corners: [[-398, 307, 'tower', 2, '#d9dcd6']] }, // colour guessed
];

/** Uranienborg skole, 1886 and later: yellow with white bands, its corners a floor higher (see special.ts). */
const SCHOOL: Home = { id: 129376625, home: true, shop: 1.3, floors: 3, storey: 4.3, bay: 2.9, css: '#e3bd62', trim: '#f6f1e2', front: '#eae6da', style: 'pilaster', pane: 'cross', slate: '#696e72', rise: 2.2, doors: [[-556, -189], [-540, -166]] };

export const HOMES: readonly Home[] = [...SHOPS, ...FLATS, ...VILLAS, SCHOOL];
/** The church has a file of its own. */
export const CHURCH = 108570417;
