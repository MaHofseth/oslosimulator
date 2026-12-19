import { nearest } from '../karljohansgate/line';

type Line = readonly (readonly [x: number, z: number])[];
/** The middles of the streets round the houses, from OpenStreetMap, in map metres. The first four are the trams' own: Grensen, Storgata, Prinsens gate and the bend at Wessels plass. */
export const STREETS: readonly Line[] = [
  [[755, 452], [770, 464], [809, 491], [859, 525], [892, 549], [917, 568], [947, 591], [977, 613], [1015, 641]],
  [[1104, 634], [1129, 619], [1173, 592], [1205, 573], [1227, 560], [1262, 536], [1311, 507], [1378, 467], [1423, 436], [1458, 412], [1484, 394], [1544, 349], [1582, 318], [1606, 291], [1629, 257], [1657, 216], [1696, 159], [1721, 121], [1732, 104]],
  [[630, 682], [688, 710], [742, 734], [791, 758], [846, 784], [927, 824], [1036, 877], [1090, 904], [1147, 931], [1193, 954], [1262, 991]],
  [[563, 597], [624, 626], [643, 637], [653, 647], [660, 663], [669, 683], [689, 706]],
  [[670, 746], [689, 706], [709, 668], [746, 604], [796, 531], [819, 497], [848, 447]], // Akersgata
  [[666, 558], [711, 541], [800, 510], [807, 515]], // Lille Grensen
  [[709, 800], [742, 734], [797, 619], [859, 525]], // Øvre Slottsgate
  [[710, 923], [756, 828], [791, 758], [841, 651], [890, 553]], // Nedre Slottsgate
  [[807, 865], [846, 784], [915, 644], [942, 587]], // Kongens gate
  [[892, 894], [927, 824], [950, 774]], // Kirkegata
  [[945, 1067], [1003, 948], [1036, 877], [1137, 669]], // Dronningens gate
  [[1056, 975], [1090, 904], [1141, 795], [1187, 698], [1222, 601], [1229, 576], [1227, 560]], // Skippergata
  [[1111, 1003], [1147, 931], [1185, 854]], // Fred. Olsens gate
  [[1161, 1027], [1200, 958], [1234, 878]], // Strandgata
  [[707, 804], [756, 828], [812, 855], [892, 894], [1003, 948], [1056, 975]], // Tollbugata
  [[1028, 623], [1046, 615], [1104, 634], [1120, 643], [1137, 669], [1152, 683], [1187, 690]], // round Kirkeristen
  [[942, 587], [986, 527]], [[917, 568], [945, 522], [984, 453]], // Møllergata, Grubbegata
  [[1242, 550], [1257, 579], [1290, 637]], [[1172, 468], [1206, 524], [1227, 560]], // Nygata, Pløens gate
  [[1241, 393], [1281, 423], [1312, 449], [1328, 475]], [[1281, 423], [1322, 371], [1379, 324]], // Youngs gate, Calmeyers gate
  [[1288, 345], [1330, 380], [1371, 443], [1378, 467]], [[1378, 467], [1375, 499], [1393, 542]], // Hammersborggata, Lybekkergata
  [[1379, 324], [1432, 407]], [[1426, 460], [1456, 473], [1560, 516]], // Bernt Ankers gate, Brugata
  [[1421, 291], [1484, 394]], [[1466, 254], [1540, 344]], // Ebbells gate, Osterhaus' gate
  [[1545, 189], [1605, 239], [1616, 263], [1638, 279], [1692, 316]], // Hausmanns gate
  [[719, 420], [755, 452], [751, 415]], [[630, 682], [617, 709], [600, 743]], // Professor Aschehougs plass, Nedre Vollgate
];
/** How many of them have trams. */
export const TRAMS = 4;
/** Furthest from the middle of a street that a house can stand and still belong to it. */
const REACH = 21;

/** Which street a wall looks out on, by its middle (x, z) and the way it faces; -1 for yards. A street with trams goes before others. */
export function street(x: number, z: number, nx: number, nz: number, reach = REACH): number {
  let best = -1, least = reach;
  STREETS.forEach((line, i) => {
    const here = Math.abs(nearest(line, x, z).d);
    if (here >= (i < TRAMS ? reach : least) || (best >= 0 && best < TRAMS && i >= TRAMS)) return;
    if (here - Math.abs(nearest(line, x + nx * 2, z + nz * 2).d) > 1.2 && here < least) { best = i; least = here; } // two steps out must bring us towards it
  });
  return best;
}
