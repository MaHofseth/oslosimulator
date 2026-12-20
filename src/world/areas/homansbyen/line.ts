import { nearest } from '../karljohansgate/line';

type Line = readonly (readonly [x: number, z: number])[];
/** The middles of the streets round the houses, from OpenStreetMap, in map metres. The first two are Josefines gate, all of it, and Thereses gate on to Ullevål. */
export const STREETS: readonly Line[] = [
  [[-406, -288], [-290, -342], [-279, -344], [-154, -459], [-43, -561], [80, -673], [159, -748]],
  [[164, -797], [166, -811], [209, -965], [253, -1130], [300, -1302], [365, -1537], [364, -1564], [379, -1616], [383, -1627], [401, -1691], [396, -1721], [339, -1803]],
  [[-143, -604], [-126, -596], [-112, -573], [-106, -554], [-70, -406], [-55, -344]], // Hegdehaugsveien
  [[176, -653], [159, -732], [159, -756], [154, -792], [67, -914]], [[172, -761], [182, -753], [281, -631]], // Pilestredet, Bislettgata
  [[45, -647], [55, -644], [138, -601], [192, -552]], [[8, -608], [71, -508]], // Homansbakken, Gustavs gate
  [[-124, -593], [6, -675], [130, -782], [152, -788]], [[-72, -418], [-56, -426], [71, -508], [97, -525]], // Underhaugsveien, Oscars gate
  [[-322, -386], [-212, -274]], [[-374, -175], [-358, -198], [-286, -333], [-279, -344]], // Uranienborgveien, Camilla Colletts vei
  [[-322, -386], [-288, -430]], [[-447, -219], [-441, -248], [-406, -288], [-463, -342]], // Uranienborg terrasse, Skovveien and Holtegata
  [[369, -861], [218, -807], [173, -792]], [[31, -815], [81, -894], [198, -975], [211, -975]], // Louises gate, Sporveisgata
  [[211, -975], [266, -962], [432, -916]], [[289, -832], [256, -912], [248, -919], [200, -932]], // Wilhelms gate, Laura Gundersens gate
  [[408, -977], [236, -1024]], [[309, -1079], [451, -1044]], [[388, -1171], [382, -1175], [274, -1205]], // Eugenies gate, Snorres gate, Johannes Bruns gate
  [[274, -1205], [268, -1209], [264, -1221], [237, -1359], [234, -1386], [240, -1437], [249, -1504], [295, -1648]], // Stensgata
  [[354, -1287], [300, -1302]], [[240, -1437], [336, -1410], [388, -1394], [427, -1383]], // Henrik Klausens gate, Brageveien
  [[468, -1289], [462, -1311], [427, -1474], [423, -1482], [340, -1583], [261, -1676]], // Ullevålsveien
];
/** How many of them the houses here belong to. */
export const MAIN = 2;
/** Where the trams turn into Josefines gate, in metres along it. */
export const TURN = 400;
/** Furthest from the middle of a street that a house can stand and still belong to it, unless it has a garden in front. */
const REACH = 21;

/** Which street a wall looks out on, by its middle (x, z) and the way it faces; -1 for yards. Josefines gate and Thereses gate go before others. */
export function street(x: number, z: number, nx: number, nz: number, reach = REACH): number {
  let best = -1, least = reach;
  STREETS.forEach((line, i) => {
    const here = Math.abs(nearest(line, x, z).d), far = i < MAIN ? reach : Math.min(least, REACH);
    if (here >= far || here >= least || (best >= 0 && best < MAIN && i >= MAIN)) return;
    if (here - Math.abs(nearest(line, x + nx * 2, z + nz * 2).d) > 1.2) { best = i; least = here; } // two steps out must bring us towards it
  });
  return best;
}
