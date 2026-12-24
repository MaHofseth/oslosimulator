/**
 * Jernbanetorget: two platforms under Biskop Gunnerus' gate, with a hall for tickets over their western ends and another over the eastern.
 * Escalators run up behind the walls of the platforms. From the western hall one comes up on Europarådets plass by a slope and by stairs,
 * beside Byporten, under a glass roof towards Oslo City, and in Nygata, and through doors into Byporten itself; from the eastern, by the
 * passage under Vaterland to the bus terminal, and through doors into Oslo S. Places are OpenStreetMap's (railway=subway_entrance and the
 * footways with layer -1 and -2). The rails are the map's, which lie deeper than the real ones: the escalators are longer than they are.
 */
import type { StationPlan } from '../laid';
import type { Shell } from '../shells';

export const SHELL: Shell = { station: 'Jernbanetorget', ceiling: 6, roof: false, walls: false, lights: false, furniture: false };
/** The floor of the halls for tickets and the passages. */
export const HALL = 0;

export const PLAN: StationPlan = { station: 'Jernbanetorget', strips: [
  { id: 'concourse', wide: 13, high: 3.1, shut: 'both', path: [[1292.9, 661, HALL], [1286.5, 728.5, HALL]] },
  { id: 'east hall', wide: 9, high: 3, shut: 'both', path: [[1403, 691.5, HALL], [1400.3, 726, HALL]] },
  { id: 'europarådets lobby', wide: 6.8, high: 2.8, shut: 'both', path: [[1252, 714.4, HALL], [1246, 713.75, HALL]] },
  { id: 'vaterland', wide: 4.4, high: 2.8, shut: 'end', path: [[1406.6, 695.4, HALL], [1426, 696, HALL], [1433.5, 695, HALL], [1446.5, 691.2, HALL], [1464.4, 682, HALL]] },
  { id: 'oslo s', wide: 4.4, high: 2.8, shut: 'end', path: [[1404.6, 712, HALL], [1420, 712.6, HALL], [1431.5, 724.5, HALL], [1437, 736.5, HALL]] },
  { id: 'byporten', wide: 3.4, high: 2.7, shut: 'end', path: [[1293.2, 719.5, HALL], [1296.2, 719.8, HALL]] },

  // From the platforms.
  { id: 'north-west escalators', wide: 3.6, high: 2.9, path: [[1324.2, 692.6, -11.62], [1324.5, 689.9, -11.62], [1321.3, 689.5, -11.62], [1301.3, 687.4, HALL, 'escalator'], [1296.4, 686.9, HALL]] },
  { id: 'south-west escalators', wide: 3.6, high: 2.9, path: [[1323.9, 711.5, -11.59], [1323.6, 714.2, -11.59], [1320.5, 713.9, -11.59], [1300.5, 711.8, HALL, 'escalator'], [1294.1, 711.15, HALL]] },
  { id: 'north-east escalators', wide: 3.6, high: 2.9, path: [[1373.9, 697.7, -10.77], [1374.2, 694.95, -10.77], [1377, 695.2, -10.77], [1395.5, 697.15, HALL, 'escalator'], [1398.8, 697.5, HALL]] },
  { id: 'south-east escalators', wide: 3.6, high: 2.9, path: [[1371.2, 716.3, -10.79], [1370.9, 719.05, -10.79], [1373.7, 719.35, -10.79], [1392.3, 721.3, HALL, 'escalator'], [1397, 721.8, HALL]] },

  // To the street.
  { id: 'europarådets passage', wide: 4.4, high: 2.8, path: [[1282.2, 715.8, HALL], [1251.5, 713.9, HALL]] },
  { id: 'europarådets slope', wide: 2.9, high: 2.7, path: [[1246.5, 712, HALL], [1243.9, 711.8, HALL], [1207, 709, 3.31]], mouth: { kind: 'open', name: 'Europarådets plass', sky: 37, lip: 3.56, street: 3.31 } },
  { id: 'europarådets stairs', wide: 2.9, high: 2.7, path: [[1246.5, 715.6, HALL], [1241, 715.2, HALL], [1235.2, 714.75, 3.45, 'stairs']], mouth: { kind: 'open', name: 'Europarådets plass, trappen', sky: 7.1, lip: 3.63, street: 3.45 } },
  { id: 'byporten stairs', wide: 3.2, high: 2.5, path: [[1285, 725.5, HALL], [1281.9, 731, HALL], [1281.1, 732.4, 0.84, 'stairs'], [1277.6, 738.6, 0.84], [1274.3, 738.85, 0.84], [1269.3, 737.7, 3.7, 'stairs']], mouth: { kind: 'open', name: 'Jernbanetorget', sky: 5.2, lip: 3.87, street: 3.7 } },
  { id: 'glass house', wide: 4.6, high: 2.6, path: [[1298.7, 664.6, HALL], [1299.6, 664.7, HALL], [1303.8, 665.2, 2.34, 'stairs'], [1305.2, 665.35, 2.34], [1307.9, 665.7, 3.85, 'stairs']], mouth: { kind: 'housed', name: 'Oslo City', sky: 6.6, lip: 3.82, street: 3.85 } },
  { id: 'nygata', wide: 3, high: 2.6, path: [[1286.9, 663.2, HALL], [1279.6, 661.2, HALL], [1275, 653, HALL], [1277.2, 646.1, 3.9, 'stairs']], mouth: { kind: 'open', name: 'Nygata', sky: 5.6, lip: 3.85, street: 3.9 } },
  { id: 'bussterminalen', wide: 3.4, high: 2.7, path: [[1463.3, 683, HALL], [1462.3, 681.2, HALL], [1458.6, 674, 4.5, 'stairs']], mouth: { kind: 'open', name: 'Bussterminalen', sky: 7.8, lip: 4.6, street: 4.5 } },
] };
